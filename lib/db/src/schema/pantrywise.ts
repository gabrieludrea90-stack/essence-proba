import {
  pgSchema,
  serial,
  text,
  integer,
  real,
  boolean,
  jsonb,
  timestamp,
} from "drizzle-orm/pg-core";

// All Pantrywise tables live in their own schema, apart from the Essence tables.
export const pantrywise = pgSchema("pantrywise");
const pgTable = pantrywise.table.bind(pantrywise);

export const householdSettingsTable = pgTable("household_settings", {
  id: serial("id").primaryKey(),
  householdName: text("household_name").notNull().default("Campus & Family Kitchen"),
  language: text("language").notNull().default("en"),
  weeklyBudget: real("weekly_budget").notNull().default(120),
  currency: text("currency").notNull().default("USD"),
  defaultPrepTimeMaxMinutes: integer("default_prep_time_max_minutes").notNull().default(25),
  prioritizeExpiring: boolean("prioritize_expiring").notNull().default(true),
  includeBabyMeals: boolean("include_baby_meals").notNull().default(true),
  batchCookDays: jsonb("batch_cook_days").$type<string[]>().notNull().default(["sunday", "wednesday"]),
  principles: text("principles").notNull().default(""),
});

export const householdMembersTable = pgTable("household_members", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  role: text("role").notNull(), // student | adult | child | baby
  avatarColor: text("avatar_color").notNull().default("#4D7C5D"),
  dietaryRestrictions: jsonb("dietary_restrictions").$type<string[]>().notNull().default([]),
  allergies: jsonb("allergies").$type<string[]>().notNull().default([]),
  dislikes: jsonb("dislikes").$type<string[]>().notNull().default([]),
  favoriteCuisines: jsonb("favorite_cuisines").$type<string[]>().notNull().default([]),
  dailyCalorieTarget: integer("daily_calorie_target"),
  scheduleNote: text("schedule_note"),
  babyAgeMonths: integer("baby_age_months"),
  feedingStage: text("feeding_stage"), // purees_6_8m | mashed_finger_9_11m | toddler_table_12_24m | null
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const babyAllergenLogsTable = pgTable("baby_allergen_logs", {
  id: serial("id").primaryKey(),
  memberId: integer("member_id")
    .notNull()
    .references(() => householdMembersTable.id, { onDelete: "cascade" }),
  allergen: text("allergen").notNull(),
  introducedAt: text("introduced_at").notNull(),
  exposureCount: integer("exposure_count").notNull().default(1),
  reactionStatus: text("reaction_status").notNull().default("no_reaction"), // no_reaction | mild_watch | reaction_avoid
  textureServed: text("texture_served").notNull().default("Smooth puree"),
  notes: text("notes"),
});

export const pantryProductsTable = pgTable("pantry_products", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  brand: text("brand"),
  category: text("category").notNull(),
  storageLocation: text("storage_location").notNull(),
  unit: text("unit").notNull(),
  minStockThreshold: real("min_stock_threshold").notNull().default(1),
  estimatedUnitPrice: real("estimated_unit_price").notNull().default(3.5),
  allergens: jsonb("allergens").$type<string[]>().notNull().default([]),
  babySafeMinMonths: integer("baby_safe_min_months"),
  notes: text("notes"),
  // Manual green / yellow / red state set by tapping the circle; null means "work it out from the lots".
  stockState: text("stock_state"),
});

export const inventoryLotsTable = pgTable("inventory_lots", {
  id: serial("id").primaryKey(),
  productId: integer("product_id")
    .notNull()
    .references(() => pantryProductsTable.id, { onDelete: "cascade" }),
  lotCode: text("lot_code").notNull(),
  purchasedAt: text("purchased_at").notNull(),
  expiresAt: text("expires_at").notNull(),
  openedAt: text("opened_at"),
  quantity: real("quantity").notNull(),
  initialQuantity: real("initial_quantity").notNull(),
  status: text("status").notNull().default("fresh"), // fresh | expiring_soon | expired | consumed | discarded
  purchasePrice: real("purchase_price"),
  storeName: text("store_name"),
});

export interface MealIngredientRecord {
  name: string;
  quantity: number;
  unit: string;
  category: string;
  inPantry: boolean;
}

export const mealPlanEntriesTable = pgTable("meal_plan_entries", {
  id: serial("id").primaryKey(),
  weekStart: text("week_start").notNull(),
  dayOfWeek: text("day_of_week").notNull(),
  mealType: text("meal_type").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  prepMinutes: integer("prep_minutes").notNull().default(20),
  servings: integer("servings").notNull().default(2),
  estimatedCost: real("estimated_cost").notNull().default(6),
  caloriesPerServing: integer("calories_per_serving").notNull().default(450),
  tags: jsonb("tags").$type<string[]>().notNull().default([]),
  ingredients: jsonb("ingredients").$type<MealIngredientRecord[]>().notNull().default([]),
  memberIds: jsonb("member_ids").$type<number[]>().notNull().default([]),
  babyAdaptation: text("baby_adaptation"),
  babySafetyWarnings: jsonb("baby_safety_warnings").$type<string[]>().notNull().default([]),
  usesExpiringItems: jsonb("uses_expiring_items").$type<string[]>().notNull().default([]),
  isBatchCook: boolean("is_batch_cook").notNull().default(false),
  isCooked: boolean("is_cooked").notNull().default(false),
  recipeId: integer("recipe_id"),
});

export const groceryItemsTable = pgTable("grocery_items", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  storageLocationHint: text("storage_location_hint").notNull().default("pantry_shelf"),
  quantity: real("quantity").notNull().default(1),
  unit: text("unit").notNull().default("pcs"),
  estimatedPrice: real("estimated_price").notNull().default(3.0),
  checked: boolean("checked").notNull().default(false),
  isAutoGenerated: boolean("is_auto_generated").notNull().default(false),
  neededForMeals: jsonb("needed_for_meals").$type<string[]>().notNull().default([]),
  productId: integer("product_id").references(() => pantryProductsTable.id, { onDelete: "set null" }),
  notes: text("notes"),
});

export const mealLogsTable = pgTable("meal_logs", {
  id: serial("id").primaryKey(),
  date: text("date").notNull(),
  memberId: integer("member_id").notNull().references(() => householdMembersTable.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  mealType: text("meal_type").notNull(), // breakfast | lunch | dinner | snack
  time: text("time").notNull(),
  recipeId: integer("recipe_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type RecipeIngredientRecord = { name: string; quantity: string };

export const recipesTable = pgTable("recipes", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  prepMinutes: integer("prep_minutes").notNull().default(30),
  servings: integer("servings").notNull().default(2),
  isFasting: boolean("is_fasting").notNull().default(false),
  forBaby: boolean("for_baby").notNull().default(false),
  isBreakfast: boolean("is_breakfast").notNull().default(false),
  ingredients: jsonb("ingredients").$type<RecipeIngredientRecord[]>().notNull().default([]),
  steps: jsonb("steps").$type<string[]>().notNull().default([]),
  babyNote: text("baby_note").notNull().default(""),
  source: text("source").notNull().default("book"), // book | ai
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const pushSubscriptionsTable = pgTable("push_subscriptions", {
  id: serial("id").primaryKey(),
  endpoint: text("endpoint").notNull().unique(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  hour: integer("hour").notNull().default(9),
  memberName: text("member_name"),
  lastSentOn: text("last_sent_on"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Keys the server needs (notification keys, the scheduler's secret); readable only by the server. */
export const appSecretsTable = pgTable("app_secrets", {
  name: text("name").primaryKey(),
  value: text("value").notNull(),
});
