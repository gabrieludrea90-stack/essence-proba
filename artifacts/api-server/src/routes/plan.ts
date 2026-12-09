// Week planning from the family's own recipe book, cooking (which takes food out of stock), recipe import and the baby's next food.
import { Router, type IRouter } from "express";
import { and, asc, eq, inArray } from "drizzle-orm";
import {
  db, groceryItemsTable, householdMembersTable, householdSettingsTable, inventoryLotsTable, mealLogsTable,
  mealPlanEntriesTable, pantryProductsTable, recipesTable, babyAllergenLogsTable, type MealIngredientRecord,
} from "@workspace/db";
import {
  AutofillPlanBody, CopyPlanWeekBody, PlanToListBody, MarkRecipeCookedParams, MarkRecipeCookedBody,
  AiImportRecipeBody, AiNextAllergenBody,
} from "@workspace/api-zod";
import { computeLotStatus, defaultStorageForCategory, todayIsoDate } from "../lib/pantryHelpers";
import { ensureSeeded } from "../lib/seed";
import { claudeAvailable, claudeJson } from "../lib/claude";
import { DAYS, type Day, convert, fastingDays, guessCategory, isoForDay, matches, norm, parseQuantity } from "../lib/kitchenHelpers";
import { aiError, cleanRecipe, inStock, kitchenContext, RECIPE_SHAPE, stockSnapshot, system, withStock } from "./kitchen";

const router: IRouter = Router();
type Recipe = typeof recipesTable.$inferSelect;
type Slot = { day: Day; mealType: "breakfast" | "lunch" | "dinner" };

/** A plan entry made from a recipe: same title, time, servings and ingredients, linked back to the recipe. */
async function entryFromRecipe(r: Recipe, weekStart: string, slot: Slot, memberIds: number[]) {
  const stock = await stockSnapshot();
  const ingredients: MealIngredientRecord[] = r.ingredients.map((i) => {
    const q = parseQuantity(i.quantity);
    return { name: i.name, quantity: q?.n ?? 0, unit: q?.unit ?? "", category: guessCategory(i.name), inPantry: !!inStock(stock, i.name) };
  });
  const expiring = stock.filter((p) => p.nearestDaysUntilExpiry !== null && p.nearestDaysUntilExpiry <= 3);
  return {
    weekStart, dayOfWeek: slot.day, mealType: slot.mealType, title: r.title, description: r.description,
    prepMinutes: r.prepMinutes, servings: r.servings, estimatedCost: 0, caloriesPerServing: 0,
    tags: r.isFasting ? ["post"] : [], ingredients, memberIds, babyAdaptation: r.babyNote || null, babySafetyWarnings: [],
    usesExpiringItems: ingredients.filter((i) => expiring.some((p) => matches(i.name, p.name))).map((i) => i.name),
    isBatchCook: false, isCooked: false, recipeId: r.id,
  };
}

function openSlots(existing: Array<{ dayOfWeek: string; mealType: string }>, mealTypes: Slot["mealType"][], days: Day[]) {
  const taken = new Set(existing.map((e) => `${e.dayOfWeek}:${e.mealType}`));
  const out: Slot[] = [];
  for (const day of days) for (const mealType of mealTypes) if (!taken.has(`${day}:${mealType}`)) out.push({ day, mealType });
  return out;
}

/** Without AI: the recipe that fits the slot, with most at home, not repeated within two days. */
function pickByRules(slots: Slot[], recipes: Array<Recipe & { missing: string[] }>, fasting: Day[]) {
  const used = new Map<number, number>();
  return slots.map((s, i) => {
    const fits = recipes.filter((r) => (s.mealType === "breakfast" ? r.isBreakfast : !r.isBreakfast) && (!fasting.includes(s.day) || r.isFasting));
    const pool = (fits.length ? fits : recipes.filter((r) => !fasting.includes(s.day) || r.isFasting));
    const ranked = [...(pool.length ? pool : recipes)].sort((a, b) =>
      (used.get(a.id) ?? -9) - (used.get(b.id) ?? -9) || a.missing.length - b.missing.length || a.prepMinutes - b.prepMinutes);
    const pick = ranked.find((r) => i - (used.get(r.id) ?? -9) > 3) ?? ranked[0];
    if (pick) used.set(pick.id, i);
    return pick ? { slot: s, recipeId: pick.id } : null;
  }).filter(Boolean) as Array<{ slot: Slot; recipeId: number }>;
}

router.post("/plan/autofill", async (req, res, next) => {
  try {
    await ensureSeeded();
    const p = AutofillPlanBody.safeParse(req.body);
    if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
    const { weekStart } = p.data;
    const mealTypes = (p.data.mealTypes?.length ? p.data.mealTypes : ["lunch", "dinner"]) as Slot["mealType"][];
    const today = todayIsoDate();
    const days = DAYS.filter((d) => !p.data.fromToday || isoForDay(weekStart, d) >= today);
    const [existing, recipeRows, members, settingsRows, stock] = await Promise.all([
      db.select().from(mealPlanEntriesTable).where(eq(mealPlanEntriesTable.weekStart, weekStart)),
      db.select().from(recipesTable).orderBy(asc(recipesTable.title)),
      db.select().from(householdMembersTable),
      db.select().from(householdSettingsTable).limit(1),
      stockSnapshot(),
    ]);
    const slots = openSlots(existing, mealTypes, days);
    if (!slots.length) { res.json({ entries: [], aiUsed: false, newRecipes: 0 }); return; }
    const recipes = recipeRows.map((r) => withStock(r, stock));
    const fasting = fastingDays([settingsRows[0]?.principles ?? "", ...members.map((m) => m.scheduleNote ?? "")]);
    const memberIds = members.map((m) => m.id);

    let picks: Array<{ slot: Slot; recipeId: number }> = [];
    let aiUsed = false, newRecipes = 0;
    if (claudeAvailable()) {
      try {
        const ctx = await kitchenContext();
        const allowNew = p.data.allowNew !== false;
        const out = await claudeJson<{ slots: Array<{ day: string; mealType: string; recipeId?: number; newRecipe?: unknown }> }>(system(ctx), [{ type: "text", text:
          `Completează planul săptămânii pentru locurile libere: ${JSON.stringify(slots)}. Zile de post: ${JSON.stringify(fasting)} (doar preparate de post). ` +
          `Alege din rețetele familiei, după id: ${JSON.stringify(recipes.map((r) => ({ id: r.id, title: r.title, minutes: r.prepMinutes, post: r.isFasting, micDejun: r.isBreakfast, pentruCopil: r.forBaby, lipsesc: r.missing })))}. ` +
          `Folosește întâi ce expiră și ce e acasă, variază (aceeași rețetă cel mult de două ori pe săptămână, nu în zile la rând), iar la micul dejun doar rețete de mic dejun. ` +
          (allowNew ? `Poți propune cel mult 3 rețete noi, potrivite principiilor, doar unde ajută la varietate sau la ce expiră; atunci pui newRecipe în loc de recipeId, cu forma ${RECIPE_SHAPE}. ` : "") +
          `Format: {"slots":[{"day":"monday","mealType":"lunch","recipeId":1}]}` }], 8000);
        for (const s of out?.slots ?? []) {
          const slot = slots.find((x) => x.day === s.day && x.mealType === s.mealType);
          if (!slot || picks.some((x) => x.slot === slot)) continue;
          if (s.recipeId && recipes.some((r) => r.id === s.recipeId)) picks.push({ slot, recipeId: s.recipeId });
          else if (s.newRecipe && allowNew && newRecipes < 3) {
            const draft = cleanRecipe(s.newRecipe);
            const [row] = await db.insert(recipesTable).values({ ...draft, isBreakfast: slot.mealType === "breakfast" || draft.isBreakfast }).returning();
            recipes.push(withStock(row, stock));
            picks.push({ slot, recipeId: row.id });
            newRecipes++;
          }
        }
        aiUsed = picks.length > 0;
      } catch { picks = []; }
    }
    // Rules fill whatever the AI left empty (or everything, without AI).
    const rest = slots.filter((s) => !picks.some((x) => x.slot === s));
    picks.push(...pickByRules(rest, recipes, fasting));

    const created = [];
    for (const pick of picks) {
      const r = recipes.find((x) => x.id === pick.recipeId);
      if (!r) continue;
      const [row] = await db.insert(mealPlanEntriesTable).values(await entryFromRecipe(r, weekStart, pick.slot, memberIds)).returning();
      created.push(row);
    }
    res.json({ entries: created, aiUsed, newRecipes });
  } catch (err) { next(err); }
});

router.post("/plan/copy-week", async (req, res, next) => {
  try {
    const p = CopyPlanWeekBody.safeParse(req.body);
    if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
    const [from, to] = await Promise.all([
      db.select().from(mealPlanEntriesTable).where(eq(mealPlanEntriesTable.weekStart, p.data.fromWeek)),
      db.select().from(mealPlanEntriesTable).where(eq(mealPlanEntriesTable.weekStart, p.data.toWeek)),
    ]);
    const taken = new Set(to.map((e) => `${e.dayOfWeek}:${e.mealType}`));
    const created = [];
    for (const e of from) {
      if (taken.has(`${e.dayOfWeek}:${e.mealType}`)) continue;
      const { id: _id, ...rest } = e;
      const [row] = await db.insert(mealPlanEntriesTable).values({ ...rest, weekStart: p.data.toWeek, isCooked: false }).returning();
      created.push(row);
    }
    res.json(created);
  } catch (err) { next(err); }
});

router.post("/plan/to-list", async (req, res, next) => {
  try {
    const p = PlanToListBody.safeParse(req.body);
    if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
    const today = todayIsoDate();
    const [entries, recipes, list, stock] = await Promise.all([
      db.select().from(mealPlanEntriesTable).where(and(eq(mealPlanEntriesTable.weekStart, p.data.weekStart), eq(mealPlanEntriesTable.isCooked, false))),
      db.select().from(recipesTable),
      db.select().from(groceryItemsTable),
      stockSnapshot(),
    ]);
    const need = new Map<string, { name: string; meals: Set<string>; n: number; unit: string }>();
    for (const e of entries) {
      if (isoForDay(e.weekStart, e.dayOfWeek as Day) < today) continue;
      const r = e.recipeId ? recipes.find((x) => x.id === e.recipeId) : undefined;
      const ings = r ? r.ingredients.map((i) => ({ name: i.name, q: parseQuantity(i.quantity) })) : e.ingredients.map((i) => ({ name: i.name, q: i.quantity ? { n: i.quantity, unit: i.unit } : null }));
      for (const i of ings) {
        if (inStock(stock, i.name) || list.some((g) => matches(g.name, i.name))) continue;
        const key = norm(i.name);
        const cur = need.get(key) ?? { name: i.name, meals: new Set<string>(), n: 0, unit: i.q?.unit ?? "buc" };
        cur.meals.add(e.title);
        if (i.q && (cur.unit === i.q.unit || cur.n === 0)) { cur.n += i.q.n; cur.unit = i.q.unit; }
        need.set(key, cur);
      }
    }
    const added: string[] = [];
    for (const n of need.values()) {
      const category = guessCategory(n.name);
      await db.insert(groceryItemsTable).values({
        name: n.name, category, storageLocationHint: defaultStorageForCategory(category), quantity: n.n > 0 ? Number(n.n.toFixed(2)) : 1,
        unit: n.n > 0 ? n.unit : "buc", estimatedPrice: 0, checked: false, isAutoGenerated: true, neededForMeals: [...n.meals], productId: null, notes: null,
      });
      added.push(n.name);
    }
    res.json({ added });
  } catch (err) { next(err); }
});

// ---------- cooking takes food out of stock ----------
router.post("/recipes/:id/cooked", async (req, res, next) => {
  try {
    const id = MarkRecipeCookedParams.safeParse({ id: Number(req.params.id) });
    const p = MarkRecipeCookedBody.safeParse(req.body);
    if (!id.success || !p.success) { res.status(400).json({ error: "Invalid input" }); return; }
    const [recipe] = await db.select().from(recipesTable).where(eq(recipesTable.id, id.data.id));
    if (!recipe) { res.status(404).json({ error: "Not found" }); return; }
    const date = p.data.date || todayIsoDate();
    const time = p.data.time || new Date().toISOString().slice(11, 16);
    for (const memberId of p.data.memberIds) {
      await db.insert(mealLogsTable).values({ date, memberId, title: recipe.title, mealType: p.data.mealType, time, recipeId: recipe.id });
    }
    if (p.data.entryId) await db.update(mealPlanEntriesTable).set({ isCooked: true }).where(eq(mealPlanEntriesTable.id, p.data.entryId));

    const scale = (p.data.servings ?? recipe.servings) / Math.max(1, recipe.servings);
    const [products, lots] = await Promise.all([
      db.select().from(pantryProductsTable),
      db.select().from(inventoryLotsTable).orderBy(asc(inventoryLotsTable.expiresAt)),
    ]);
    const deducted: Array<{ productId: number; name: string; amount: number; unit: string; left: number }> = [];
    const unmatched: string[] = [];
    const touched = new Set<number>();
    for (const ing of recipe.ingredients) {
      const product = products.find((x) => x.stockState !== "r" && matches(ing.name, x.name));
      const q = parseQuantity(ing.quantity);
      const amount = product && q ? convert(q.n * scale, q.unit, product.unit) : null;
      if (!product || amount === null) { if (product) unmatched.push(ing.name); continue; }
      let rest = amount;
      for (const lot of lots.filter((l) => l.productId === product.id && l.quantity > 0 && l.status !== "consumed" && l.status !== "discarded")) {
        if (rest <= 0) break;
        const used = Math.min(lot.quantity, rest);
        rest -= used;
        const qty = Number((lot.quantity - used).toFixed(2));
        lot.quantity = qty;
        await db.update(inventoryLotsTable).set({ quantity: qty, status: computeLotStatus(qty <= 0 ? "consumed" : lot.status, lot.expiresAt, qty) }).where(eq(inventoryLotsTable.id, lot.id));
      }
      const left = lots.filter((l) => l.productId === product.id && l.status !== "consumed" && l.status !== "discarded").reduce((a, l) => a + Math.max(0, l.quantity), 0);
      if (product.stockState) await db.update(pantryProductsTable).set({ stockState: null }).where(eq(pantryProductsTable.id, product.id));
      deducted.push({ productId: product.id, name: product.name, amount: Number((amount - Math.max(0, rest)).toFixed(2)), unit: product.unit, left: Number(left.toFixed(2)) });
      touched.add(product.id);
    }
    // Whatever ran out goes on the list, like turning it red by hand.
    const stock = await stockSnapshot();
    const list = await db.select().from(groceryItemsTable).where(eq(groceryItemsTable.checked, false));
    for (const s of stock.filter((x) => touched.has(x.id) && x.stockState === "r")) {
      if (list.some((g) => matches(g.name, s.name))) continue;
      await db.insert(groceryItemsTable).values({ name: s.name, category: s.category, storageLocationHint: s.storageLocation, quantity: 1, unit: s.unit, estimatedPrice: s.estimatedUnitPrice, checked: false, isAutoGenerated: true, neededForMeals: [], productId: s.id, notes: null });
    }
    res.json({ deducted, unmatched, products: stock.filter((x) => touched.has(x.id)) });
  } catch (err) { next(err); }
});

// ---------- import a recipe from a link, text or a photo ----------
function textFromHtml(html: string) {
  const ld = [...html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]).join("\n");
  if (/"@type"\s*:\s*"?(Recipe|\[[^\]]*Recipe)/i.test(ld)) return ld.slice(0, 30000);
  return html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").slice(0, 30000);
}

router.post("/ai/import-recipe", async (req, res, next) => {
  try {
    const p = AiImportRecipeBody.safeParse(req.body ?? {});
    if (!p.success || (!p.data.url && !p.data.text?.trim() && !p.data.imageBase64)) { res.status(400).json({ error: "Pune un link, un text sau o poză." }); return; }
    let source = p.data.text ?? "";
    if (p.data.url) {
      try {
        const r = await fetch(p.data.url, { headers: { "user-agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1", accept: "text/html" }, redirect: "follow" });
        if (!r.ok) throw new Error(String(r.status));
        source = textFromHtml(await r.text()) + "\n" + source;
      } catch { res.status(422).json({ error: "link_unreachable" }); return; }
    }
    const ctx = await kitchenContext();
    const parts: any[] = [];
    if (p.data.imageBase64) parts.push({ type: "image", source: { type: "base64", media_type: p.data.imageType || "image/jpeg", data: p.data.imageBase64 } });
    parts.push({ type: "text", text: `Transformă ${p.data.imageBase64 ? "rețeta din poză" : "rețeta de mai jos"} într-o rețetă a familiei, în română. Păstrează ingredientele și pașii originalului (traduși, cu măsuri metrice), nu inventa. La babyNote spune cum se adaptează pentru copilul mic, după principiile familiei. Marchează isFasting doar dacă nu are produse de origine animală. Format: ${RECIPE_SHAPE}\n\n${source}` });
    const out = await claudeJson<unknown>(system(ctx), parts, 4000);
    if (!out) { aiError(res, null); return; }
    res.json(cleanRecipe(out));
  } catch (err) { if ((err as Error).message?.startsWith("ai_")) aiError(res, err); else next(err); }
});

// ---------- the baby's next food ----------
router.post("/ai/next-allergen", async (req, res, next) => {
  try {
    const p = AiNextAllergenBody.safeParse(req.body);
    if (!p.success) { res.status(400).json({ error: p.error.message }); return; }
    const [member] = await db.select().from(householdMembersTable).where(eq(householdMembersTable.id, p.data.memberId));
    if (!member) { res.status(404).json({ error: "Not found" }); return; }
    const logs = await db.select().from(babyAllergenLogsTable).where(inArray(babyAllergenLogsTable.memberId, [member.id]));
    const ctx = await kitchenContext();
    const out = await claudeJson<{ suggestions: Array<{ allergen: string; how: string }> }>(system(ctx), [{ type: "text", text:
      `${member.name} are ${member.babyAgeMonths ?? "?"} luni. Alergenii introduși până acum: ${JSON.stringify(logs.map((l) => ({ alergen: l.allergen, expuneri: l.exposureCount, reactie: l.reactionStatus })))}. ` +
      `Dintre cei 9 alergeni principali (lapte, ou, arahide, nuci, soia, grâu, pește, crustacee, susan), propune următorii 2 de introdus sau de continuat (unul cu puține expuneri se continuă înaintea unuia nou; cu reacție, nu). Pentru fiecare: cum îl dai concret, cu ce aveți acasă, în textura potrivită vârstei, într-o propoziție. Format: {"suggestions":[{"allergen":"","how":""}]}` }], 1500);
    if (!out) { aiError(res, null); return; }
    res.json({ suggestions: (out.suggestions ?? []).filter((s) => s?.allergen).slice(0, 2).map((s) => ({ allergen: String(s.allergen), how: String(s.how ?? "") })) });
  } catch (err) { if ((err as Error).message?.startsWith("ai_")) aiError(res, err); else next(err); }
});

export default router;
