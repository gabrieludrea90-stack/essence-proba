import type { MealIngredientRecord } from "@workspace/db";

export type Category =
  | "produce"
  | "dairy_eggs"
  | "meat_fish"
  | "grains_pasta"
  | "pantry_staples"
  | "frozen"
  | "snacks_drinks"
  | "baby_food"
  | "condiments_spices"
  | "leftovers";

export type StorageLocation =
  | "fridge_top"
  | "fridge_middle"
  | "fridge_crisper"
  | "fridge_door"
  | "freezer"
  | "pantry_shelf"
  | "counter"
  | "baby_station";

export type LotStatus =
  | "fresh"
  | "expiring_soon"
  | "expired"
  | "consumed"
  | "discarded";

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysIso(baseDate: string, days: number): string {
  const d = new Date(`${baseDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function getMondayOfCurrentWeek(): string {
  const now = new Date();
  const day = now.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + diff));
  return monday.toISOString().slice(0, 10);
}

export function getTodayDayOfWeek():
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday"
  | "saturday"
  | "sunday" {
  const names = [
    "sunday",
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
  ] as const;
  return names[new Date().getDay()] ?? "monday";
}

export function computeDaysUntilExpiry(expiresAt: string): number {
  const today = new Date(`${todayIsoDate()}T00:00:00Z`).getTime();
  const exp = new Date(`${expiresAt.slice(0, 10)}T00:00:00Z`).getTime();
  return Math.round((exp - today) / (1000 * 60 * 60 * 24));
}

export function computeLotStatus(rawStatus: string, expiresAt: string, quantity: number): LotStatus {
  if (rawStatus === "consumed" || rawStatus === "discarded") {
    return rawStatus;
  }
  if (quantity <= 0) {
    return "consumed";
  }
  const days = computeDaysUntilExpiry(expiresAt);
  if (days < 0) return "expired";
  if (days <= 3) return "expiring_soon";
  return "fresh";
}

export function generateLotCode(dateStr?: string): string {
  const compact = (dateStr ?? todayIsoDate()).replace(/-/g, "");
  const suffix = Math.random().toString(36).substring(2, 5).toUpperCase();
  return `LOT-${compact}-${suffix}`;
}

export function defaultExpiryDaysForCategory(category: string): number {
  switch (category) {
    case "produce":
      return 6;
    case "dairy_eggs":
      return 10;
    case "meat_fish":
      return 4;
    case "leftovers":
      return 3;
    case "baby_food":
      return 14;
    case "frozen":
      return 90;
    case "grains_pasta":
      return 180;
    case "pantry_staples":
      return 120;
    case "condiments_spices":
      return 180;
    case "snacks_drinks":
      return 45;
    default:
      return 14;
  }
}

export function defaultStorageForCategory(category: string): StorageLocation {
  switch (category) {
    case "produce":
      return "fridge_crisper";
    case "dairy_eggs":
      return "fridge_middle";
    case "meat_fish":
      return "fridge_top";
    case "leftovers":
      return "fridge_top";
    case "frozen":
      return "freezer";
    case "baby_food":
      return "baby_station";
    case "condiments_spices":
      return "fridge_door";
    case "snacks_drinks":
      return "counter";
    default:
      return "pantry_shelf";
  }
}

export function checkBabySafetyWarnings(
  ingredients: MealIngredientRecord[],
  babyAgeMonths: number | null,
): string[] {
  if (babyAgeMonths === null) return [];
  const warnings: string[] = [];
  const lowerNames = ingredients.map((i) => i.name.toLowerCase());

  if (babyAgeMonths < 12 && lowerNames.some((n) => n.includes("honey"))) {
    warnings.push("Avoid honey for babies under 12 months (botulism risk).");
  }
  if (babyAgeMonths < 12 && lowerNames.some((n) => n.includes("whole milk") || n === "milk")) {
    warnings.push("Avoid whole cow's milk as a main drink under 12 months; small amounts in cooking are fine.");
  }
  if (lowerNames.some((n) => n.includes("whole nut") || n.includes("popcorn") || n.includes("raw carrot"))) {
    warnings.push("Choking hazard: grind nuts into thin butter and steam vegetables until soft.");
  }
  if (lowerNames.some((n) => n.includes("soy sauce") || n.includes("bacon") || n.includes("sausage"))) {
    warnings.push("High sodium: set aside baby's portion before adding salty sauces or cured meats.");
  }
  return warnings;
}

export interface RecipeTemplate {
  id: string;
  title: string;
  description: string;
  mealTypes: Array<"breakfast" | "lunch" | "dinner" | "snack" | "baby_meal">;
  prepMinutes: number;
  servings: number;
  estimatedCost: number;
  caloriesPerServing: number;
  tags: string[];
  dietaryFlags: {
    vegetarian: boolean;
    vegan: boolean;
    glutenFree: boolean;
    dairyFree: boolean;
    highProtein: boolean;
    studentQuick: boolean;
    batchCook: boolean;
  };
  allergens: string[];
  ingredients: Array<{ name: string; quantity: number; unit: string; category: Category }>;
  babyAdaptation: string;
  babyMinMonths?: number;
}

export const RECIPE_CATALOG: RecipeTemplate[] = [
  {
    id: "spinach-feta-egg-wraps",
    title: "10-Min Spinach & Egg Breakfast Wraps",
    description: "Fluffy scrambled eggs folded with wilted baby spinach in warm whole-wheat tortillas — fast enough before an 8am lecture.",
    mealTypes: ["breakfast"],
    prepMinutes: 10,
    servings: 2,
    estimatedCost: 4.5,
    caloriesPerServing: 390,
    tags: ["Quick 10m", "High Protein", "Student Friendly"],
    dietaryFlags: { vegetarian: true, vegan: false, glutenFree: false, dairyFree: true, highProtein: true, studentQuick: true, batchCook: false },
    allergens: ["egg", "wheat"],
    ingredients: [
      { name: "Eggs", quantity: 4, unit: "pcs", category: "dairy_eggs" },
      { name: "Baby Spinach", quantity: 100, unit: "g", category: "produce" },
      { name: "Whole Wheat Tortillas", quantity: 2, unit: "pcs", category: "grains_pasta" },
      { name: "Olive Oil", quantity: 1, unit: "tbsp", category: "pantry_staples" },
    ],
    babyAdaptation: "Serve soft scrambled egg strips with finely chopped wilted spinach (no salt).",
  },
  {
    id: "overnight-oats-berries",
    title: "Banana & Oat Dorm Overnight Jars",
    description: "Prep in 5 minutes the night before with rolled oats, mashed ripe banana, chia seeds, and Greek yogurt.",
    mealTypes: ["breakfast"],
    prepMinutes: 5,
    servings: 2,
    estimatedCost: 3.2,
    caloriesPerServing: 360,
    tags: ["No-Cook", "Make Ahead", "Budget"],
    dietaryFlags: { vegetarian: true, vegan: false, glutenFree: true, dairyFree: false, highProtein: true, studentQuick: true, batchCook: true },
    allergens: ["dairy"],
    ingredients: [
      { name: "Rolled Oats", quantity: 120, unit: "g", category: "grains_pasta" },
      { name: "Bananas", quantity: 2, unit: "pcs", category: "produce" },
      { name: "Greek Yogurt", quantity: 150, unit: "g", category: "dairy_eggs" },
      { name: "Oat Milk", quantity: 200, unit: "ml", category: "dairy_eggs" },
    ],
    babyAdaptation: "Scoop out a soft oat-banana-yogurt portion before adding any toppings; thin with extra oat milk for 6-8m.",
  },
  {
    id: "avocado-egg-toast",
    title: "Smashed Avocado & Soft-Boiled Egg Toast",
    description: "Creamy avocado with lemon and 7-minute jammy eggs on sourdough — high-energy study fuel.",
    mealTypes: ["breakfast"],
    prepMinutes: 12,
    servings: 2,
    estimatedCost: 5.0,
    caloriesPerServing: 410,
    tags: ["Quick 12m", "Healthy Fats"],
    dietaryFlags: { vegetarian: true, vegan: false, glutenFree: false, dairyFree: true, highProtein: true, studentQuick: true, batchCook: false },
    allergens: ["egg", "wheat"],
    ingredients: [
      { name: "Avocados", quantity: 1, unit: "pcs", category: "produce" },
      { name: "Eggs", quantity: 2, unit: "pcs", category: "dairy_eggs" },
      { name: "Sourdough Bread", quantity: 4, unit: "pcs", category: "grains_pasta" },
    ],
    babyAdaptation: "Spread mashed avocado thinly on lightly toasted bread strips with quartered well-cooked egg.",
  },
  {
    id: "chickpea-tomato-skillet",
    title: "15-Min Garlic Chickpea & Spinach Skillet",
    description: "Pantry chickpeas simmered in crushed tomatoes with baby spinach over quick brown rice. Budget-friendly and zero fuss.",
    mealTypes: ["lunch", "dinner"],
    prepMinutes: 15,
    servings: 3,
    estimatedCost: 5.8,
    caloriesPerServing: 480,
    tags: ["Quick 15m", "Budget", "One-Pan", "Plant-Based"],
    dietaryFlags: { vegetarian: true, vegan: true, glutenFree: true, dairyFree: true, highProtein: true, studentQuick: true, batchCook: true },
    allergens: [],
    ingredients: [
      { name: "Chickpeas (Canned)", quantity: 400, unit: "g", category: "pantry_staples" },
      { name: "Baby Spinach", quantity: 120, unit: "g", category: "produce" },
      { name: "Cherry Tomatoes", quantity: 200, unit: "g", category: "produce" },
      { name: "Brown Rice", quantity: 200, unit: "g", category: "grains_pasta" },
    ],
    babyAdaptation: "Flatten chickpeas with a fork (prevents choking) and mash with soft tomato-spinach rice before seasoning.",
  },
  {
    id: "sheet-pan-sweet-potato-chicken",
    title: "Sheet-Pan Honey-Free Paprika Chicken & Sweet Potato",
    description: "One-tray roasted chicken breast, cubed sweet potatoes, and broccoli florets — doubles as next-day lunch bowls.",
    mealTypes: ["dinner", "lunch"],
    prepMinutes: 25,
    servings: 4,
    estimatedCost: 11.5,
    caloriesPerServing: 540,
    tags: ["Batch Cook", "High Protein", "Sheet Pan"],
    dietaryFlags: { vegetarian: false, vegan: false, glutenFree: true, dairyFree: true, highProtein: true, studentQuick: false, batchCook: true },
    allergens: [],
    ingredients: [
      { name: "Chicken Breast", quantity: 500, unit: "g", category: "meat_fish" },
      { name: "Sweet Potatoes", quantity: 400, unit: "g", category: "produce" },
      { name: "Broccoli", quantity: 250, unit: "g", category: "produce" },
      { name: "Olive Oil", quantity: 2, unit: "tbsp", category: "pantry_staples" },
    ],
    babyAdaptation: "Pull unsalted roasted sweet potato cubes, soft broccoli trees, and shredded moist chicken for baby.",
  },
  {
    id: "red-lentil-pasta-marinara",
    title: "High-Protein Red Lentil Pasta & Veggie Marinara",
    description: "15-minute protein-packed pasta tossed with zucchini, cherry tomatoes, and olive oil.",
    mealTypes: ["dinner", "lunch"],
    prepMinutes: 15,
    servings: 3,
    estimatedCost: 6.4,
    caloriesPerServing: 490,
    tags: ["Quick 15m", "High Protein", "Vegetarian"],
    dietaryFlags: { vegetarian: true, vegan: true, glutenFree: true, dairyFree: true, highProtein: true, studentQuick: true, batchCook: true },
    allergens: [],
    ingredients: [
      { name: "Red Lentil Pasta", quantity: 250, unit: "g", category: "grains_pasta" },
      { name: "Cherry Tomatoes", quantity: 250, unit: "g", category: "produce" },
      { name: "Zucchini", quantity: 200, unit: "g", category: "produce" },
      { name: "Olive Oil", quantity: 2, unit: "tbsp", category: "pantry_staples" },
    ],
    babyAdaptation: "Overcook a handful of pasta until very soft and toss with mashed roasted tomatoes and steamed zucchini.",
  },
  {
    id: "salmon-rice-avocado-bowl",
    title: "15-Min Flaked Salmon, Rice & Avocado Bowls",
    description: "Pan-seared salmon over warm rice with cucumber and creamy avocado — omega-3 rich for students and baby alike.",
    mealTypes: ["dinner", "lunch"],
    prepMinutes: 15,
    servings: 2,
    estimatedCost: 10.5,
    caloriesPerServing: 560,
    tags: ["Omega-3", "Quick 15m", "Dairy-Free"],
    dietaryFlags: { vegetarian: false, vegan: false, glutenFree: true, dairyFree: true, highProtein: true, studentQuick: true, batchCook: false },
    allergens: ["fish"],
    ingredients: [
      { name: "Salmon Fillets", quantity: 300, unit: "g", category: "meat_fish" },
      { name: "Brown Rice", quantity: 180, unit: "g", category: "grains_pasta" },
      { name: "Avocados", quantity: 1, unit: "pcs", category: "produce" },
    ],
    babyAdaptation: "Check carefully for pin bones; flake plain cooked salmon with mashed avocado and soft rice.",
  },
  {
    id: "peanut-tofu-noodle-stirfry",
    title: "20-Min Sesame Tofu & Broccoli Rice Bowls",
    description: "Crispy pan-seared tofu and tender broccoli in a light ginger-sesame glaze over rice.",
    mealTypes: ["dinner", "lunch"],
    prepMinutes: 20,
    servings: 3,
    estimatedCost: 7.2,
    caloriesPerServing: 470,
    tags: ["Plant-Based", "Batch Cook", "Budget"],
    dietaryFlags: { vegetarian: true, vegan: true, glutenFree: true, dairyFree: true, highProtein: true, studentQuick: true, batchCook: true },
    allergens: ["soy", "sesame"],
    ingredients: [
      { name: "Firm Tofu", quantity: 350, unit: "g", category: "meat_fish" },
      { name: "Broccoli", quantity: 250, unit: "g", category: "produce" },
      { name: "Brown Rice", quantity: 200, unit: "g", category: "grains_pasta" },
    ],
    babyAdaptation: "Reserve plain steamed tofu strips and very soft broccoli florets before adding soy/sesame glaze.",
  },
  {
    id: "greek-yogurt-apple-snack",
    title: "Cinnamon Yogurt Dip & Soft Apple Slices",
    description: "Quick study snack with protein-rich Greek yogurt and a pinch of cinnamon.",
    mealTypes: ["snack"],
    prepMinutes: 5,
    servings: 2,
    estimatedCost: 2.5,
    caloriesPerServing: 210,
    tags: ["5-Min Snack", "High Protein"],
    dietaryFlags: { vegetarian: true, vegan: false, glutenFree: true, dairyFree: false, highProtein: true, studentQuick: true, batchCook: false },
    allergens: ["dairy"],
    ingredients: [
      { name: "Greek Yogurt", quantity: 150, unit: "g", category: "dairy_eggs" },
      { name: "Apples", quantity: 2, unit: "pcs", category: "produce" },
    ],
    babyAdaptation: "Steam peeled apple slices until fork-tender (never serve raw hard apple to babies) and swirl into plain yogurt.",
  },
  {
    id: "baby-sweet-potato-lentil-mash",
    title: "Baby: Sweet Potato, Red Lentil & Olive Oil Mash",
    description: "Iron-rich steamed sweet potato and red lentils drizzled with cold-pressed olive oil — zero added salt.",
    mealTypes: ["baby_meal"],
    prepMinutes: 15,
    servings: 3,
    estimatedCost: 2.2,
    caloriesPerServing: 180,
    tags: ["Iron-Rich", "6-24m Safe", "Batch Freezer"],
    dietaryFlags: { vegetarian: true, vegan: true, glutenFree: true, dairyFree: true, highProtein: true, studentQuick: true, batchCook: true },
    allergens: [],
    ingredients: [
      { name: "Sweet Potatoes", quantity: 150, unit: "g", category: "produce" },
      { name: "Baby Oat Cereal", quantity: 30, unit: "g", category: "baby_food" },
      { name: "Olive Oil", quantity: 1, unit: "tbsp", category: "pantry_staples" },
    ],
    babyAdaptation: "6-8m: blend smooth with warm water. 9-11m: fork-mash with soft texture. 12-24m: serve as soft roasted cubes.",
    babyMinMonths: 6,
  },
  {
    id: "baby-avocado-banana-oats",
    title: "Baby: Avocado, Banana & Iron-Fortified Oat Bowl",
    description: "Creamy brain-boosting healthy fats paired with iron-fortified baby oats and ripe mashed banana.",
    mealTypes: ["baby_meal"],
    prepMinutes: 5,
    servings: 2,
    estimatedCost: 1.8,
    caloriesPerServing: 165,
    tags: ["5-Min", "Iron-Fortified", "No Added Sugar"],
    dietaryFlags: { vegetarian: true, vegan: true, glutenFree: true, dairyFree: true, highProtein: false, studentQuick: true, batchCook: false },
    allergens: [],
    ingredients: [
      { name: "Avocados", quantity: 0.5, unit: "pcs", category: "produce" },
      { name: "Bananas", quantity: 1, unit: "pcs", category: "produce" },
      { name: "Baby Oat Cereal", quantity: 40, unit: "g", category: "baby_food" },
    ],
    babyAdaptation: "6-8m: smooth puree on pre-loaded spoon. 9-11m: lumpy mash + banana spears rolled in oats. 12-24m: spoonable bowl.",
    babyMinMonths: 6,
  },
  {
    id: "baby-egg-spinach-mini-bites",
    title: "Baby: Soft Egg, Spinach & Sweet Potato Finger Strips",
    description: "Easy-to-grip tender omelet strips with finely minced spinach for pincer grasp practice and allergen maintenance.",
    mealTypes: ["baby_meal"],
    prepMinutes: 10,
    servings: 2,
    estimatedCost: 1.9,
    caloriesPerServing: 150,
    tags: ["Allergen Maintenance", "BLW Friendly", "Iron & Choline"],
    dietaryFlags: { vegetarian: true, vegan: false, glutenFree: true, dairyFree: true, highProtein: true, studentQuick: true, batchCook: false },
    allergens: ["egg"],
    ingredients: [
      { name: "Eggs", quantity: 2, unit: "pcs", category: "dairy_eggs" },
      { name: "Baby Spinach", quantity: 40, unit: "g", category: "produce" },
    ],
    babyAdaptation: "Cut into two-finger-wide strips for 6-9m or bite-sized pea pieces for 10-24m pincer grasp.",
    babyMinMonths: 6,
  },
];
