import { db } from "@workspace/db";
import {
  householdSettingsTable,
  householdMembersTable,
  recipesTable,
  babyAllergenLogsTable,
  pantryProductsTable,
  inventoryLotsTable,
  mealPlanEntriesTable,
  groceryItemsTable,
} from "@workspace/db";
import { addDaysIso, getMondayOfCurrentWeek, todayIsoDate } from "./pantryHelpers";
import { logger } from "./logger";

let seededPromise: Promise<void> | null = null;

export function ensureSeeded(): Promise<void> {
  if (!seededPromise) {
    seededPromise = runSeed().catch((err) => {
      seededPromise = null;
      logger.error({ err }, "Failed to seed initial Pantrywise data");
      throw err;
    });
  }
  return seededPromise;
}

const PRINCIPLES = "Puțin zahăr; gluten și carbohidrați reduși (pâine integrală cu maia, o felie la masă). Fără prăjeli și uleiuri rafinate, fără mezeluri. Pește cu puțin mercur (păstrăv, doradă, cod, sardine). Zile de post miercurea și vinerea. Iosif are puțin peste un an: bucăți moi și piureuri, fără sare, fără zahăr, fără miere.";

const R = (title: string, description: string, prepMinutes: number, servings: number, isFasting: boolean, forBaby: boolean, isBreakfast: boolean, ingredients: Array<[string, string]>, steps: string[], babyNote = "") =>
  ({ title, description, prepMinutes, servings, isFasting, forBaby, isBreakfast, ingredients: ingredients.map(([name, quantity]) => ({ name, quantity })), steps, babyNote, source: "book" });
const BOOK = [
  R("Linte roșie cu morcov și cartof", "Tocăniță caldă de post, într-o singură oală.", 35, 4, true, true, false,
    [["linte roșie", "250 g"], ["morcovi", "2"], ["cartofi", "2"], ["ceapă", "1"]],
    ["Spală lintea.", "Călește ușor ceapa tocată în puțină apă și un fir de ulei.", "Adaugă morcovii și cartofii tăiați cubulețe, apoi lintea și 1 l apă.", "Fierbe la foc mic 25 de minute.", "Scoate porția lui Iosif, apoi potrivește de sare."],
    "Scoate porția lui înainte de sare și pasează după cât îi place."),
  R("Bulgur cu pui și broccoli", "Masă completă, gata în jumătate de oră.", 30, 4, false, true, false,
    [["bulgur", "250 g"], ["piept de pui", "400 g"], ["broccoli", "1"], ["ceapă", "1"]],
    ["Taie pieptul de pui cubulețe.", "Gătește puiul cu ceapa 8 minute.", "Adaugă bulgurul și 500 ml apă.", "După 10 minute pune broccoli și mai lasă 8 minute."],
    "Puiul mărunțit fin, broccoli moale, fără sare."),
  R("Omletă cu spanac", "Mic dejun rapid, cu ce e în frigider.", 10, 2, false, true, true,
    [["ouă", "4"], ["spanac", "100 g"], ["ceapă", "1/2"]],
    ["Bate ouăle.", "Călește spanacul și ceapa 3 minute.", "Toarnă ouăle și gătește la foc mic, cu capac, 5 minute."],
    "Fâșii moi de omletă, fără sare."),
  R("Păstrăv la cuptor cu cartofi dulci", "Pește cu puțin mercur, copt cu lămâie.", 40, 3, false, true, false,
    [["păstrăv", "2"], ["cartofi dulci", "500 g"], ["lămâie", "1"]],
    ["Încinge cuptorul la 200°C.", "Coace cartofii dulci felii 15 minute.", "Adaugă păstrăvul cu felii de lămâie și mai coace 20 de minute."],
    "Verifică atent oasele; fulgi de pește cu piure de cartof dulce."),
  R("Supă cremă de dovleac", "Cremoasă și dulce de la natură.", 30, 4, true, true, false,
    [["dovleac", "600 g"], ["cartofi", "2"], ["ceapă", "1"]],
    ["Fierbe legumele în 1 l apă, 20 de minute.", "Pasează până devine cremos.", "Servește cu semințe de dovleac."],
    "Porția lui fără semințe."),
  R("Iaurt cu banană și ovăz", "Fără gătit, pentru dimineți grăbite.", 5, 3, false, true, true,
    [["iaurt grecesc", "300 g"], ["fulgi de ovăz", "4 linguri"], ["banane", "1"]],
    ["Pune iaurtul în boluri.", "Adaugă felii de banană și fulgii de ovăz."],
    "Banana pasată, ovăzul înmuiat în iaurt."),
  R("Fasole bătută cu ceapă roșie", "Clasic de post, cu ceapă călită.", 25, 4, true, false, false,
    [["fasole", "400 g"], ["ceapă", "2"], ["usturoi", "3 căței"]],
    ["Fierbe fasolea înmuiată până se înmoaie.", "Pasează cu usturoi și puțin ulei.", "Servește cu ceapă roșie călită."]),
  R("Paste integrale cu roșii", "Sos simplu de roșii cu usturoi.", 20, 3, true, false, false,
    [["paste integrale", "300 g"], ["sos de roșii", "400 g"], ["usturoi", "2 căței"]],
    ["Fierbe pastele.", "Încălzește sosul cu usturoi 5 minute.", "Amestecă pastele cu sosul."]),
];

async function runSeed(): Promise<void> {
  const existingSettings = await db.select().from(householdSettingsTable).limit(1);
  if (existingSettings.length === 0) {
    await db.insert(householdSettingsTable).values({
      householdName: "Bucătăria noastră",
      language: "ro",
      weeklyBudget: 500,
      currency: "RON",
      defaultPrepTimeMaxMinutes: 30,
      prioritizeExpiring: true,
      includeBabyMeals: true,
      batchCookDays: ["sunday", "wednesday"],
      principles: PRINCIPLES,
    });
  }

  const existingRecipes = await db.select().from(recipesTable).limit(1);
  if (existingRecipes.length === 0) await db.insert(recipesTable).values(BOOK);

  const existingMembers = await db.select().from(householdMembersTable).limit(1);
  if (existingMembers.length > 0) {
    return;
  }

  const today = todayIsoDate();
  const weekStart = getMondayOfCurrentWeek();

  const [gabriel, catalina, iosif] = await db
    .insert(householdMembersTable)
    .values([
      {
        name: "Gabriel", role: "adult", avatarColor: "#3D6B52",
        dietaryRestrictions: ["Puțin zahăr", "Fără prăjeli", "Fără mezeluri"], allergies: [], dislikes: [],
        favoriteCuisines: ["Românească", "Mediteraneană"], dailyCalorieTarget: null,
        scheduleNote: "Zi de post miercurea și vinerea", babyAgeMonths: null, feedingStage: null,
      },
      {
        name: "Cătălina", role: "adult", avatarColor: "#B54F78",
        dietaryRestrictions: ["Puțin zahăr", "Fără prăjeli", "Fără mezeluri"], allergies: [], dislikes: [],
        favoriteCuisines: ["Românească", "Supe și ciorbe"], dailyCalorieTarget: null,
        scheduleNote: "Zi de post miercurea și vinerea", babyAgeMonths: null, feedingStage: null,
      },
      {
        name: "Iosif", role: "baby", avatarColor: "#D99B38",
        dietaryRestrictions: ["Fără sare", "Fără zahăr", "Fără miere"], allergies: [], dislikes: [],
        favoriteCuisines: ["Piureuri", "Bucăți moi"], dailyCalorieTarget: null,
        scheduleNote: "Prânz pe la 12, înainte de somn", babyAgeMonths: 14, feedingStage: "toddler_table_12_24m",
      },
    ])
    .returning();

  if (iosif) {
    await db.insert(babyAllergenLogsTable).values([
      { memberId: iosif.id, allergen: "Ou", introducedAt: addDaysIso(today, -90), exposureCount: 8, reactionStatus: "no_reaction", textureServed: "Omletă în fâșii moi", notes: "Fără nicio reacție." },
      { memberId: iosif.id, allergen: "Lactate (iaurt)", introducedAt: addDaysIso(today, -120), exposureCount: 12, reactionStatus: "no_reaction", textureServed: "Iaurt simplu, gras", notes: "Cu banană pasată." },
      { memberId: iosif.id, allergen: "Pește", introducedAt: addDaysIso(today, -40), exposureCount: 3, reactionStatus: "no_reaction", textureServed: "Păstrăv fulgi, fără oase", notes: null },
    ]);
  }

  const P = (name: string, brand: string | null, category: string, storageLocation: string, unit: string, minStockThreshold: number, estimatedUnitPrice: number, allergens: string[], notes: string | null) =>
    ({ name, brand, category, storageLocation, unit, minStockThreshold, estimatedUnitPrice, allergens, babySafeMinMonths: 6, notes });
  const products = await db
    .insert(pantryProductsTable)
    .values([
      P("Spanac", null, "produce", "fridge_crisper", "g", 100, 9, [], "Ține un șervețel uscat în cutie, rezistă mai mult."),
      P("Ouă", null, "dairy_eggs", "fridge_middle", "pcs", 6, 1.2, ["egg"], "Pe raftul din mijloc, nu în ușă."),
      P("Iaurt grecesc", null, "dairy_eggs", "fridge_middle", "g", 200, 14, ["dairy"], "Simplu, gras: îl mănâncă și Iosif."),
      P("Cartofi dulci", null, "produce", "pantry_shelf", "g", 300, 9, [], "Loc răcoros și întunecat, nu în frigider."),
      P("Roșii cherry", null, "produce", "counter", "g", 150, 12, [], "Pentru Iosif, tăiate în sferturi pe lungime."),
      P("Linte roșie", null, "pantry_staples", "pantry_shelf", "g", 250, 8, [], null),
      P("Fulgi de ovăz", null, "grains_pasta", "pantry_shelf", "g", 200, 6, [], null),
      P("Păstrăv", null, "frozen", "freezer", "g", 300, 35, ["fish"], "Porții de câte 150 g, se dezgheață repede."),
    ])
    .returning();

  const byName = new Map(products.map((p) => [p.name, p]));
  const L = (n: string, code: string, bought: number, exp: number, opened: number | null, q: number, init: number, status: string, price: number, store: string) => ({
    productId: byName.get(n)!.id, lotCode: code, purchasedAt: addDaysIso(today, bought), expiresAt: addDaysIso(today, exp),
    openedAt: opened === null ? null : addDaysIso(today, opened), quantity: q, initialQuantity: init, status, purchasePrice: price, storeName: store,
  });
  await db.insert(inventoryLotsTable).values([
    L("Spanac", "SP-1", -4, 1, -2, 140, 200, "expiring_soon", 9, "Kaufland"),
    L("Ouă", "OU-1", -12, 2, -10, 4, 10, "expiring_soon", 12, "Carrefour"),
    L("Ouă", "OU-2", -2, 18, null, 10, 10, "fresh", 12, "Kaufland"),
    L("Iaurt grecesc", "IA-1", -8, 2, -5, 220, 400, "expiring_soon", 14, "Kaufland"),
    L("Cartofi dulci", "CD-1", -6, 12, null, 650, 800, "fresh", 9, "Auchan"),
    L("Roșii cherry", "RC-1", -3, 2, -1, 250, 300, "expiring_soon", 12, "Kaufland"),
    L("Linte roșie", "LR-1", -40, 300, null, 500, 500, "fresh", 8, "Auchan"),
    L("Fulgi de ovăz", "FO-1", -20, 120, -15, 300, 500, "fresh", 6, "Carrefour"),
    L("Păstrăv", "PA-1", -20, 70, null, 450, 600, "fresh", 35, "Kaufland"),
  ]);

  const adults = [gabriel?.id, catalina?.id].filter((id): id is number => typeof id === "number");
  const baby = iosif ? [iosif.id] : [];
  const I = (name: string, quantity: number, unit: string, category: string, inPantry: boolean) => ({ name, quantity, unit, category, inPantry });
  await db.insert(mealPlanEntriesTable).values([
    { weekStart, dayOfWeek: "monday", mealType: "breakfast", title: "Omletă cu spanac", description: "Ouă moi cu spanac călit, gata în 10 minute.", prepMinutes: 10, servings: 2, estimatedCost: 9, caloriesPerServing: 320, tags: ["Rapid", "Folosește ce expiră"],
      ingredients: [I("Ouă", 4, "pcs", "dairy_eggs", true), I("Spanac", 100, "g", "produce", true)], memberIds: adults,
      babyAdaptation: "Fâșii moi de omletă cu spanac tocat mărunt, fără sare.", babySafetyWarnings: [], usesExpiringItems: ["Spanac", "Ouă"], isBatchCook: false, isCooked: true },
    { weekStart, dayOfWeek: "wednesday", mealType: "dinner", title: "Linte roșie cu roșii și spanac", description: "Tocăniță de post, într-o singură oală, cu ce expiră azi.", prepMinutes: 25, servings: 4, estimatedCost: 14, caloriesPerServing: 410, tags: ["De post", "O singură oală", "Folosește ce expiră"],
      ingredients: [I("Linte roșie", 250, "g", "pantry_staples", true), I("Roșii cherry", 200, "g", "produce", true), I("Spanac", 100, "g", "produce", true), I("Ceapă", 1, "pcs", "produce", false)], memberIds: adults,
      babyAdaptation: "Scoate porția lui Iosif înainte de sare și pasează.", babySafetyWarnings: [], usesExpiringItems: ["Spanac", "Roșii cherry"], isBatchCook: true, isCooked: false },
    { weekStart, dayOfWeek: "wednesday", mealType: "baby_meal", title: "Iosif: cartof dulce cu ovăz", description: "Piure cald de cartof dulce cu fulgi de ovăz fierți.", prepMinutes: 15, servings: 2, estimatedCost: 4, caloriesPerServing: 170, tags: ["Piure", "Fier"],
      ingredients: [I("Cartofi dulci", 150, "g", "produce", true), I("Fulgi de ovăz", 30, "g", "grains_pasta", true)], memberIds: baby,
      babyAdaptation: "Pasat cu furculița, cu bucățele moi.", babySafetyWarnings: [], usesExpiringItems: [], isBatchCook: true, isCooked: false },
    { weekStart, dayOfWeek: "thursday", mealType: "dinner", title: "Păstrăv la cuptor cu cartofi dulci", description: "Păstrăv cu lămâie și cartofi dulci copți.", prepMinutes: 35, servings: 3, estimatedCost: 30, caloriesPerServing: 480, tags: ["Omega-3"],
      ingredients: [I("Păstrăv", 300, "g", "frozen", true), I("Cartofi dulci", 300, "g", "produce", true), I("Lămâie", 1, "pcs", "produce", false)], memberIds: [...adults, ...baby],
      babyAdaptation: "Verifică oasele; fulgi de pește cu piure de cartof dulce.", babySafetyWarnings: [], usesExpiringItems: [], isBatchCook: false, isCooked: false },
    { weekStart, dayOfWeek: "friday", mealType: "breakfast", title: "Iaurt cu ovăz și banană", description: "Fără gătit; folosește iaurtul deschis.", prepMinutes: 5, servings: 3, estimatedCost: 8, caloriesPerServing: 300, tags: ["Fără gătit", "Folosește ce expiră"],
      ingredients: [I("Iaurt grecesc", 200, "g", "dairy_eggs", true), I("Fulgi de ovăz", 80, "g", "grains_pasta", true), I("Banane", 2, "pcs", "produce", false)], memberIds: [...adults, ...baby],
      babyAdaptation: "Porția lui Iosif fără adaosuri crocante, cu banana pasată.", babySafetyWarnings: [], usesExpiringItems: ["Iaurt grecesc"], isBatchCook: false, isCooked: false },
  ]);

  await db.insert(groceryItemsTable).values([
    { name: "Ceapă", category: "produce", storageLocationHint: "pantry_shelf", quantity: 1, unit: "kg", estimatedPrice: 4, checked: false, isAutoGenerated: true, neededForMeals: ["Linte roșie cu roșii și spanac"], productId: null, notes: null },
    { name: "Lămâie", category: "produce", storageLocationHint: "counter", quantity: 2, unit: "pcs", estimatedPrice: 3, checked: false, isAutoGenerated: true, neededForMeals: ["Păstrăv la cuptor cu cartofi dulci"], productId: null, notes: null },
    { name: "Banane", category: "produce", storageLocationHint: "counter", quantity: 6, unit: "pcs", estimatedPrice: 7, checked: true, isAutoGenerated: true, neededForMeals: ["Iaurt cu ovăz și banană"], productId: null, notes: null },
  ]);

  logger.info("Seeded Pantrywise with a Romanian starter household");
}
