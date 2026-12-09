import { Router, type IRouter } from "express";
import { and, asc, eq } from "drizzle-orm";
import {
  db,
  householdMembersTable,
  householdSettingsTable,
  inventoryLotsTable,
  mealPlanEntriesTable,
  pantryProductsTable,
  type MealIngredientRecord,
} from "@workspace/db";
import {
  ListMealPlanQueryParams,
  CreateMealEntryBody,
  GenerateWeeklyMenuBody,
  GetAiMealSuggestionsBody,
  UpdateMealEntryParams,
  UpdateMealEntryBody,
  DeleteMealEntryParams,
} from "@workspace/api-zod";
import {
  checkBabySafetyWarnings,
  computeDaysUntilExpiry,
  computeLotStatus,
  getMondayOfCurrentWeek,
  RECIPE_CATALOG,
} from "../lib/pantryHelpers";
import { AI_MODEL, getOpenAIClient } from "../lib/aiClient";
import { ensureSeeded } from "../lib/seed";
import { logger } from "../lib/logger";

const router: IRouter = Router();

const DAYS_ORDER = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;

async function getActivePantrySnapshot() {
  const [products, lots] = await Promise.all([
    db.select().from(pantryProductsTable),
    db.select().from(inventoryLotsTable),
  ]);
  const activeNames = new Set<string>();
  const expiringNames = new Set<string>();
  const expiringDetails: Array<{ name: string; quantity: number; unit: string; daysLeft: number; storage: string }> = [];
  const allPantrySummary: Array<{ name: string; quantity: number; unit: string; daysLeft: number | null }> = [];

  for (const p of products) {
    const pLots = lots
      .filter((l) => l.productId === p.id)
      .map((l) => ({
        ...l,
        computedStatus: computeLotStatus(l.status, l.expiresAt, l.quantity),
        daysLeft: computeDaysUntilExpiry(l.expiresAt),
      }))
      .filter((l) => l.computedStatus !== "consumed" && l.computedStatus !== "discarded" && l.quantity > 0)
      .sort((a, b) => a.expiresAt.localeCompare(b.expiresAt));

    if (pLots.length > 0) {
      const totalQty = pLots.reduce((acc, l) => acc + l.quantity, 0);
      activeNames.add(p.name.toLowerCase());
      const nearest = pLots[0];
      allPantrySummary.push({
        name: p.name,
        quantity: Number(totalQty.toFixed(1)),
        unit: p.unit,
        daysLeft: nearest ? nearest.daysLeft : null,
      });
      if (nearest && nearest.daysLeft <= 3) {
        expiringNames.add(p.name.toLowerCase());
        expiringDetails.push({
          name: p.name,
          quantity: Number(totalQty.toFixed(1)),
          unit: p.unit,
          daysLeft: nearest.daysLeft,
          storage: p.storageLocation,
        });
      }
    }
  }
  return { activeNames, expiringNames, expiringDetails, allPantrySummary, products, lots };
}

router.get("/meals", async (req, res, next) => {
  try {
    await ensureSeeded();
    const query = ListMealPlanQueryParams.safeParse(req.query);
    const weekStart = query.success && query.data.weekStart ? query.data.weekStart : getMondayOfCurrentWeek();
    const rows = await db
      .select()
      .from(mealPlanEntriesTable)
      .where(eq(mealPlanEntriesTable.weekStart, weekStart))
      .orderBy(asc(mealPlanEntriesTable.id));
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post("/meals", async (req, res, next) => {
  try {
    await ensureSeeded();
    const parsed = CreateMealEntryBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const d = parsed.data;
    const [members, snapshot] = await Promise.all([
      db.select().from(householdMembersTable),
      getActivePantrySnapshot(),
    ]);
    const baby = members.find((m) => m.role === "baby");
    const ingredients: MealIngredientRecord[] = (d.ingredients ?? []).map((ing) => ({
      ...ing,
      inPantry: snapshot.activeNames.has(ing.name.toLowerCase()),
    }));
    const usesExpiringItems = ingredients
      .filter((ing) => snapshot.expiringNames.has(ing.name.toLowerCase()))
      .map((ing) => ing.name);
    const safetyWarnings =
      d.babySafetyWarnings && d.babySafetyWarnings.length > 0
        ? d.babySafetyWarnings
        : checkBabySafetyWarnings(ingredients, baby?.babyAgeMonths ?? null);

    const [created] = await db
      .insert(mealPlanEntriesTable)
      .values({
        weekStart: d.weekStart,
        dayOfWeek: d.dayOfWeek,
        mealType: d.mealType,
        title: d.title,
        description: d.description ?? "",
        prepMinutes: d.prepMinutes ?? 20,
        servings: d.servings ?? 2,
        estimatedCost: d.estimatedCost ?? 6,
        caloriesPerServing: d.caloriesPerServing ?? 450,
        tags: d.tags ?? [],
        ingredients,
        memberIds: d.memberIds ?? members.map((m) => m.id),
        babyAdaptation: d.babyAdaptation ?? null,
        babySafetyWarnings: safetyWarnings,
        usesExpiringItems,
        isBatchCook: d.isBatchCook ?? false,
        isCooked: false,
        recipeId: d.recipeId ?? null,
      })
      .returning();

    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.post("/meals/generate", async (req, res, next) => {
  try {
    await ensureSeeded();
    const parsed = GenerateWeeklyMenuBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const opts = parsed.data;
    const [members, settingsRows, snapshot] = await Promise.all([
      db.select().from(householdMembersTable),
      db.select().from(householdSettingsTable).limit(1),
      getActivePantrySnapshot(),
    ]);
    const settings = settingsRows[0];
    const language = settings?.language === "ro" ? "ro" : "en";
    const baby = members.find((m) => m.role === "baby");
    const nonBabyIds = members.filter((m) => m.role !== "baby").map((m) => m.id);
    const includeBaby = opts.includeBabyMeals ?? Boolean(baby);
    const maxPrep = opts.maxPrepMinutes ?? settings?.defaultPrepTimeMaxMinutes ?? 25;

    let generatedEntries: Array<typeof mealPlanEntriesTable.$inferInsert> = [];
    let aiPowered = false;
    let aiNote: string | null = null;

    const openai = getOpenAIClient();
    if (openai) {
      try {
        const langLabel = language === "ro" ? "Romanian (Română)" : "English";
        const systemPrompt = `You are Pantrywise's expert nutritionist, college-budget chef, and pediatric feeding specialist (6-24 months).
Generate a practical, delicious 7-day meal plan as strict JSON matching the exact schema requested.
Respond in ${langLabel} for titles, descriptions, tags, babyAdaptation, babySafetyWarnings, and aiNote.
Keep ingredient names clean and match pantry item names where possible so inventory matching works.`;

        const userPrompt = `Household members:
${JSON.stringify(
  members.map((m) => ({
    name: m.name,
    role: m.role,
    dietaryRestrictions: m.dietaryRestrictions,
    allergies: m.allergies,
    dislikes: m.dislikes,
    scheduleNote: m.scheduleNote,
    babyAgeMonths: m.babyAgeMonths,
    feedingStage: m.feedingStage,
  })),
  null,
  2,
)}

Expiring soon pantry items (PRIORITIZE THESE FIRST in Monday-Wednesday):
${JSON.stringify(snapshot.expiringDetails)}

All active pantry items:
${JSON.stringify(snapshot.allPantrySummary)}

Constraints:
- Max weeknight prep: ${maxPrep} minutes
- Weekly budget target: ${opts.budgetTarget ?? settings?.weeklyBudget ?? 125} ${settings?.currency ?? "USD"}
- Include dedicated baby_meal entries: ${includeBaby && baby ? `YES for ${baby.name} (${baby.babyAgeMonths ?? 10}m, stage ${baby.feedingStage})` : "NO"}
- Student quick weeknights: ${opts.studentQuickWeeknights ?? true}

Return JSON with shape:
{
  "aiNote": "1-2 sentence summary of how this menu rescues expiring food and fits the family + baby",
  "meals": [
    {
      "dayOfWeek": "monday"|"tuesday"|"wednesday"|"thursday"|"friday"|"saturday"|"sunday",
      "mealType": "breakfast"|"lunch"|"dinner"|"snack"|"baby_meal",
      "title": "string",
      "description": "string",
      "prepMinutes": number,
      "servings": number,
      "estimatedCost": number,
      "caloriesPerServing": number,
      "tags": ["string"],
      "ingredients": [{ "name": "string", "quantity": number, "unit": "g"|"ml"|"pcs"|"tbsp", "category": "produce"|"dairy_eggs"|"meat_fish"|"grains_pasta"|"pantry_staples"|"frozen"|"snacks_drinks"|"baby_food"|"condiments_spices" }],
      "babyAdaptation": "string or null",
      "isBatchCook": boolean
    }
  ]
}
Include 1 breakfast + 1 dinner per day (14 family meals) plus ${includeBaby && baby ? "4 dedicated baby_meal entries across the week" : "0 baby_meal entries"}. Strictly avoid every member's allergies and dislikes, and NEVER include honey for a baby under 12 months.`;

        const completion = await openai.chat.completions.create({
          model: AI_MODEL,
          max_completion_tokens: 8192,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
        });

        const raw = completion.choices[0]?.message?.content;
        if (raw) {
          const parsedAi = JSON.parse(raw) as {
            aiNote?: string;
            meals?: Array<{
              dayOfWeek: string;
              mealType: string;
              title: string;
              description?: string;
              prepMinutes?: number;
              servings?: number;
              estimatedCost?: number;
              caloriesPerServing?: number;
              tags?: string[];
              ingredients?: Array<{ name: string; quantity: number; unit: string; category: string }>;
              babyAdaptation?: string | null;
              isBatchCook?: boolean;
            }>;
          };

          if (Array.isArray(parsedAi.meals) && parsedAi.meals.length >= 7) {
            aiPowered = true;
            aiNote = parsedAi.aiNote ?? null;
            const validDays = new Set<string>(DAYS_ORDER);
            const validTypes = new Set(["breakfast", "lunch", "dinner", "snack", "baby_meal"]);

            generatedEntries = parsedAi.meals
              .filter((m) => validDays.has(m.dayOfWeek) && validTypes.has(m.mealType) && m.title)
              .map((m) => {
                const ingredients: MealIngredientRecord[] = (m.ingredients ?? []).map((ing) => ({
                  name: ing.name,
                  quantity: Number(ing.quantity) || 1,
                  unit: ing.unit || "pcs",
                  category: ing.category || "pantry_staples",
                  inPantry: snapshot.activeNames.has(ing.name.toLowerCase()),
                }));
                const usesExpiringItems = ingredients
                  .filter((ing) => snapshot.expiringNames.has(ing.name.toLowerCase()))
                  .map((ing) => ing.name);
                return {
                  weekStart: opts.weekStart,
                  dayOfWeek: m.dayOfWeek,
                  mealType: m.mealType,
                  title: m.title,
                  description: m.description ?? "",
                  prepMinutes: Math.max(5, Math.min(90, Math.round(Number(m.prepMinutes) || 15))),
                  servings: Math.max(1, Math.round(Number(m.servings) || 2)),
                  estimatedCost: Number((Number(m.estimatedCost) || 5.5).toFixed(2)),
                  caloriesPerServing: Math.round(Number(m.caloriesPerServing) || 420),
                  tags: Array.isArray(m.tags) ? m.tags.slice(0, 4) : [],
                  ingredients,
                  memberIds: m.mealType === "baby_meal" && baby ? [baby.id] : nonBabyIds,
                  babyAdaptation: m.babyAdaptation ?? null,
                  babySafetyWarnings: checkBabySafetyWarnings(ingredients, baby?.babyAgeMonths ?? null),
                  usesExpiringItems,
                  isBatchCook: Boolean(m.isBatchCook),
                  isCooked: false,
                };
              });
          }
        }
      } catch (aiErr) {
        logger.warn({ err: aiErr }, "AI menu generation failed; falling back to smart catalog generator");
      }
    }

    if (generatedEntries.length === 0) {
      const allergies = new Set(members.flatMap((m) => m.allergies.map((a) => a.toLowerCase())));
      const scoreRecipe = (r: (typeof RECIPE_CATALOG)[number]) => {
        let score = 0;
        for (const ing of r.ingredients) {
          if (snapshot.expiringNames.has(ing.name.toLowerCase())) score += 10;
          else if (snapshot.activeNames.has(ing.name.toLowerCase())) score += 3;
        }
        if (r.prepMinutes <= maxPrep) score += 4;
        if (r.allergens.some((a) => allergies.has(a.toLowerCase()))) score -= 100;
        return score;
      };

      const breakfasts = RECIPE_CATALOG.filter((r) => r.mealTypes.includes("breakfast")).sort(
        (a, b) => scoreRecipe(b) - scoreRecipe(a),
      );
      const mains = RECIPE_CATALOG.filter((r) => r.mealTypes.includes("dinner")).sort(
        (a, b) => scoreRecipe(b) - scoreRecipe(a),
      );
      const babyMeals = RECIPE_CATALOG.filter((r) => r.mealTypes.includes("baby_meal")).sort(
        (a, b) => scoreRecipe(b) - scoreRecipe(a),
      );

      for (let i = 0; i < DAYS_ORDER.length; i++) {
        const day = DAYS_ORDER[i]!;
        const bf = breakfasts[i % breakfasts.length];
        const dn = mains[i % mains.length];

        for (const [mealType, tpl] of [
          ["breakfast", bf],
          ["dinner", dn],
        ] as const) {
          if (!tpl) continue;
          const ingredients: MealIngredientRecord[] = tpl.ingredients.map((ing) => ({
            ...ing,
            inPantry: snapshot.activeNames.has(ing.name.toLowerCase()),
          }));
          const usesExpiringItems = ingredients
            .filter((ing) => snapshot.expiringNames.has(ing.name.toLowerCase()))
            .map((ing) => ing.name);
          generatedEntries.push({
            weekStart: opts.weekStart,
            dayOfWeek: day,
            mealType,
            title: tpl.title,
            description: tpl.description,
            prepMinutes: tpl.prepMinutes,
            servings: tpl.servings,
            estimatedCost: tpl.estimatedCost,
            caloriesPerServing: tpl.caloriesPerServing,
            tags: usesExpiringItems.length > 0 ? [...tpl.tags, "Uses Expiring"] : tpl.tags,
            ingredients,
            memberIds: nonBabyIds,
            babyAdaptation: baby ? tpl.babyAdaptation : null,
            babySafetyWarnings: checkBabySafetyWarnings(ingredients, baby?.babyAgeMonths ?? null),
            usesExpiringItems,
            isBatchCook: tpl.dietaryFlags.batchCook,
            isCooked: false,
          });
        }

        if (includeBaby && baby && i % 2 === 0 && babyMeals.length > 0) {
          const bm = babyMeals[(i / 2) % babyMeals.length]!;
          const ingredients: MealIngredientRecord[] = bm.ingredients.map((ing) => ({
            ...ing,
            inPantry: snapshot.activeNames.has(ing.name.toLowerCase()),
          }));
          generatedEntries.push({
            weekStart: opts.weekStart,
            dayOfWeek: day,
            mealType: "baby_meal",
            title: bm.title,
            description: bm.description,
            prepMinutes: bm.prepMinutes,
            servings: bm.servings,
            estimatedCost: bm.estimatedCost,
            caloriesPerServing: bm.caloriesPerServing,
            tags: bm.tags,
            ingredients,
            memberIds: [baby.id],
            babyAdaptation: bm.babyAdaptation,
            babySafetyWarnings: checkBabySafetyWarnings(ingredients, baby.babyAgeMonths ?? 10),
            usesExpiringItems: ingredients
              .filter((ing) => snapshot.expiringNames.has(ing.name.toLowerCase()))
              .map((ing) => ing.name),
            isBatchCook: bm.dietaryFlags.batchCook,
            isCooked: false,
          });
        }
      }
      aiNote =
        language === "ro"
          ? "Meniu generat prioritizând ingredientele care expiră curând și rețetele rapide pentru studenți și bebe."
          : "Generated menu prioritizing expiring-soon ingredients, quick student meals, and baby-safe adaptations.";
    }

    await db
      .delete(mealPlanEntriesTable)
      .where(and(eq(mealPlanEntriesTable.weekStart, opts.weekStart), eq(mealPlanEntriesTable.isCooked, false)));

    const inserted = await db.insert(mealPlanEntriesTable).values(generatedEntries).returning();
    const expiringItemsUsed = Array.from(new Set(inserted.flatMap((m) => m.usesExpiringItems)));
    const estimatedWeeklyCost = Number(
      inserted.reduce((sum, m) => sum + m.estimatedCost, 0).toFixed(2),
    );

    res.json({
      weekStart: opts.weekStart,
      mealsCreated: inserted.length,
      expiringItemsUsed,
      estimatedWeeklyCost,
      aiPowered,
      aiNote,
      meals: inserted,
    });
  } catch (err) {
    next(err);
  }
});

router.post("/meals/ai-suggest", async (req, res, next) => {
  try {
    await ensureSeeded();
    const parsed = GetAiMealSuggestionsBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const { prompt, focus, maxPrepMinutes } = parsed.data;
    const [members, settingsRows, snapshot] = await Promise.all([
      db.select().from(householdMembersTable),
      db.select().from(householdSettingsTable).limit(1),
      getActivePantrySnapshot(),
    ]);
    const settings = settingsRows[0];
    const language = settings?.language === "ro" ? "ro" : "en";
    const baby = members.find((m) => m.role === "baby");
    const openai = getOpenAIClient();

    if (openai) {
      try {
        const langLabel = language === "ro" ? "Romanian (Română)" : "English";
        const completion = await openai.chat.completions.create({
          model: AI_MODEL,
          max_completion_tokens: 8192,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content: `You are Pantrywise AI — a practical meal planner for busy college students and families with babies (6-24 months).
Always respond in ${langLabel}. Output strict JSON only.
Respect every member's dietary restrictions, allergies, dislikes, and baby safety rules (no honey under 12m, no choking hazards, low sodium).`,
            },
            {
              role: "user",
              content: `User request: "${prompt}"
Focus mode: ${focus ?? "custom"}
Max prep minutes: ${maxPrepMinutes ?? settings?.defaultPrepTimeMaxMinutes ?? 25}
Household members: ${JSON.stringify(
                members.map((m) => ({
                  name: m.name,
                  role: m.role,
                  dietaryRestrictions: m.dietaryRestrictions,
                  allergies: m.allergies,
                  dislikes: m.dislikes,
                  scheduleNote: m.scheduleNote,
                  babyAgeMonths: m.babyAgeMonths,
                  feedingStage: m.feedingStage,
                })),
              )}
Expiring pantry items: ${JSON.stringify(snapshot.expiringDetails)}
All pantry items: ${JSON.stringify(snapshot.allPantrySummary)}

Return JSON with shape:
{
  "summary": "Brief helpful 1-2 sentence advice tailored to this household and expiring pantry items",
  "ideas": [
    {
      "title": "string",
      "description": "string",
      "prepMinutes": number,
      "estimatedCost": number,
      "caloriesPerServing": number,
      "mealType": "breakfast"|"lunch"|"dinner"|"snack"|"baby_meal",
      "tags": ["string"],
      "ingredients": [{ "name": "string", "quantity": number, "unit": "g"|"ml"|"pcs"|"tbsp", "category": "produce"|"dairy_eggs"|"meat_fish"|"grains_pasta"|"pantry_staples"|"frozen"|"snacks_drinks"|"baby_food"|"condiments_spices" }],
      "babyAdaptation": "string or null"
    }
  ]
}
Provide 3 distinct, actionable meal ideas.`,
            },
          ],
        });

        const raw = completion.choices[0]?.message?.content;
        if (raw) {
          const parsedAi = JSON.parse(raw) as {
            summary?: string;
            ideas?: Array<{
              title: string;
              description?: string;
              prepMinutes?: number;
              estimatedCost?: number;
              caloriesPerServing?: number;
              mealType?: string;
              tags?: string[];
              ingredients?: Array<{ name: string; quantity: number; unit: string; category: string }>;
              babyAdaptation?: string | null;
            }>;
          };

          if (Array.isArray(parsedAi.ideas) && parsedAi.ideas.length > 0) {
            const validTypes = new Set(["breakfast", "lunch", "dinner", "snack", "baby_meal"]);
            const ideas = parsedAi.ideas.slice(0, 4).map((idea) => {
              const ingredients: MealIngredientRecord[] = (idea.ingredients ?? []).map((ing) => ({
                name: ing.name,
                quantity: Number(ing.quantity) || 1,
                unit: ing.unit || "pcs",
                category: ing.category || "pantry_staples",
                inPantry: snapshot.activeNames.has(ing.name.toLowerCase()),
              }));
              const usesExpiringItems = ingredients
                .filter((ing) => snapshot.expiringNames.has(ing.name.toLowerCase()))
                .map((ing) => ing.name);
              return {
                title: idea.title,
                description: idea.description ?? "",
                prepMinutes: Math.max(5, Math.min(90, Math.round(Number(idea.prepMinutes) || 15))),
                estimatedCost: Number((Number(idea.estimatedCost) || 5).toFixed(2)),
                caloriesPerServing: Math.round(Number(idea.caloriesPerServing) || 400),
                mealType: (validTypes.has(idea.mealType ?? "") ? idea.mealType : "dinner") as
                  | "breakfast"
                  | "lunch"
                  | "dinner"
                  | "snack"
                  | "baby_meal",
                tags: Array.isArray(idea.tags) ? idea.tags.slice(0, 4) : [],
                ingredients,
                usesExpiringItems,
                babyAdaptation: idea.babyAdaptation ?? null,
                babySafetyWarnings: checkBabySafetyWarnings(ingredients, baby?.babyAgeMonths ?? null),
              };
            });

            res.json({
              summary:
                parsedAi.summary ??
                (language === "ro"
                  ? "Iată 3 idei personalizate pentru familia ta și ingredientele din cămară."
                  : "Here are 3 tailored meal ideas based on your household profiles and expiring pantry stock."),
              aiPowered: true,
              ideas,
            });
            return;
          }
        }
      } catch (aiErr) {
        logger.warn({ err: aiErr }, "AI suggestion request failed; falling back to smart catalog");
      }
    }

    const fallbackIdeas = RECIPE_CATALOG.slice(0, 3).map((r) => {
      const ingredients: MealIngredientRecord[] = r.ingredients.map((ing) => ({
        ...ing,
        inPantry: snapshot.activeNames.has(ing.name.toLowerCase()),
      }));
      return {
        title: r.title,
        description: r.description,
        prepMinutes: r.prepMinutes,
        estimatedCost: r.estimatedCost,
        caloriesPerServing: r.caloriesPerServing,
        mealType: r.mealTypes[0] ?? "dinner",
        tags: r.tags,
        ingredients,
        usesExpiringItems: ingredients
          .filter((ing) => snapshot.expiringNames.has(ing.name.toLowerCase()))
          .map((ing) => ing.name),
        babyAdaptation: baby ? r.babyAdaptation : null,
        babySafetyWarnings: checkBabySafetyWarnings(ingredients, baby?.babyAgeMonths ?? null),
      };
    });

    res.json({
      summary:
        language === "ro"
          ? "Sugestii rapide bazate pe ingredientele disponibile și preferințele familiei."
          : "Quick meal ideas matched to your current pantry stock and household profiles.",
      aiPowered: false,
      ideas: fallbackIdeas,
    });
  } catch (err) {
    next(err);
  }
});

router.get("/meals/cook-now", async (_req, res, next) => {
  try {
    await ensureSeeded();
    const [members, snapshot] = await Promise.all([
      db.select().from(householdMembersTable),
      getActivePantrySnapshot(),
    ]);
    const baby = members.find((m) => m.role === "baby");

    const ranked = RECIPE_CATALOG.map((r) => {
      const rescuedItems = r.ingredients
        .filter((i) => snapshot.expiringNames.has(i.name.toLowerCase()))
        .map((i) => i.name);
      const missingIngredients = r.ingredients
        .filter((i) => !snapshot.activeNames.has(i.name.toLowerCase()))
        .map((i) => i.name);
      const score = rescuedItems.length * 10 - missingIngredients.length * 2 + (r.prepMinutes <= 15 ? 3 : 0);
      return {
        id: r.id,
        title: r.title,
        description: r.description,
        prepMinutes: r.prepMinutes,
        estimatedCost: r.estimatedCost,
        rescuedItems,
        missingIngredients,
        babyAdaptation: baby ? r.babyAdaptation : null,
        tags: r.tags,
        _score: score,
      };
    })
      .sort((a, b) => b._score - a._score)
      .slice(0, 5)
      .map(({ _score: _s, ...item }) => item);

    res.json(ranked);
  } catch (err) {
    next(err);
  }
});

router.patch("/meals/:id", async (req, res, next) => {
  try {
    await ensureSeeded();
    const params = UpdateMealEntryParams.safeParse({ id: Number(req.params.id) });
    const parsed = UpdateMealEntryBody.safeParse(req.body);
    if (!params.success || !parsed.success) {
      res.status(400).json({ error: "Invalid meal update" });
      return;
    }

    const { deductFromPantry, ...updateFields } = parsed.data;
    const [existing] = await db
      .select()
      .from(mealPlanEntriesTable)
      .where(eq(mealPlanEntriesTable.id, params.data.id));
    if (!existing) {
      res.status(404).json({ error: "Meal not found" });
      return;
    }

    const [updated] = await db
      .update(mealPlanEntriesTable)
      .set(updateFields)
      .where(eq(mealPlanEntriesTable.id, params.data.id))
      .returning();

    if (deductFromPantry && updateFields.isCooked && !existing.isCooked) {
      const [products, lots] = await Promise.all([
        db.select().from(pantryProductsTable),
        db.select().from(inventoryLotsTable).orderBy(asc(inventoryLotsTable.expiresAt)),
      ]);
      for (const ing of updated.ingredients) {
        const product = products.find((p) => p.name.toLowerCase() === ing.name.toLowerCase());
        if (!product) continue;
        let remainingToDeduct = ing.quantity;
        const activeLots = lots.filter(
          (l) =>
            l.productId === product.id &&
            l.status !== "consumed" &&
            l.status !== "discarded" &&
            l.quantity > 0,
        );
        for (const lot of activeLots) {
          if (remainingToDeduct <= 0) break;
          const used = Math.min(lot.quantity, remainingToDeduct);
          const nextQty = Number((lot.quantity - used).toFixed(2));
          remainingToDeduct -= used;
          const nextStatus = computeLotStatus(lot.status, lot.expiresAt, nextQty);
          await db
            .update(inventoryLotsTable)
            .set({ quantity: nextQty, status: nextStatus })
            .where(eq(inventoryLotsTable.id, lot.id));
        }
      }
    }

    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete("/meals/:id", async (req, res, next) => {
  try {
    await ensureSeeded();
    const params = DeleteMealEntryParams.safeParse({ id: Number(req.params.id) });
    if (!params.success) {
      res.status(400).json({ error: "Invalid meal id" });
      return;
    }
    await db.delete(mealPlanEntriesTable).where(eq(mealPlanEntriesTable.id, params.data.id));
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export default router;
