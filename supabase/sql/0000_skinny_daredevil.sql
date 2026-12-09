CREATE SCHEMA "pantrywise";
--> statement-breakpoint
CREATE TABLE "pantrywise"."baby_allergen_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"member_id" integer NOT NULL,
	"allergen" text NOT NULL,
	"introduced_at" text NOT NULL,
	"exposure_count" integer DEFAULT 1 NOT NULL,
	"reaction_status" text DEFAULT 'no_reaction' NOT NULL,
	"texture_served" text DEFAULT 'Smooth puree' NOT NULL,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE "pantrywise"."grocery_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"category" text NOT NULL,
	"storage_location_hint" text DEFAULT 'pantry_shelf' NOT NULL,
	"quantity" real DEFAULT 1 NOT NULL,
	"unit" text DEFAULT 'pcs' NOT NULL,
	"estimated_price" real DEFAULT 3 NOT NULL,
	"checked" boolean DEFAULT false NOT NULL,
	"is_auto_generated" boolean DEFAULT false NOT NULL,
	"needed_for_meals" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"product_id" integer,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE "pantrywise"."household_members" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"role" text NOT NULL,
	"avatar_color" text DEFAULT '#4D7C5D' NOT NULL,
	"dietary_restrictions" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"allergies" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"dislikes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"favorite_cuisines" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"daily_calorie_target" integer,
	"schedule_note" text,
	"baby_age_months" integer,
	"feeding_stage" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pantrywise"."household_settings" (
	"id" serial PRIMARY KEY NOT NULL,
	"household_name" text DEFAULT 'Campus & Family Kitchen' NOT NULL,
	"language" text DEFAULT 'en' NOT NULL,
	"weekly_budget" real DEFAULT 120 NOT NULL,
	"currency" text DEFAULT 'USD' NOT NULL,
	"default_prep_time_max_minutes" integer DEFAULT 25 NOT NULL,
	"prioritize_expiring" boolean DEFAULT true NOT NULL,
	"include_baby_meals" boolean DEFAULT true NOT NULL,
	"batch_cook_days" jsonb DEFAULT '["sunday","wednesday"]'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pantrywise"."inventory_lots" (
	"id" serial PRIMARY KEY NOT NULL,
	"product_id" integer NOT NULL,
	"lot_code" text NOT NULL,
	"purchased_at" text NOT NULL,
	"expires_at" text NOT NULL,
	"opened_at" text,
	"quantity" real NOT NULL,
	"initial_quantity" real NOT NULL,
	"status" text DEFAULT 'fresh' NOT NULL,
	"purchase_price" real,
	"store_name" text
);
--> statement-breakpoint
CREATE TABLE "pantrywise"."meal_plan_entries" (
	"id" serial PRIMARY KEY NOT NULL,
	"week_start" text NOT NULL,
	"day_of_week" text NOT NULL,
	"meal_type" text NOT NULL,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"prep_minutes" integer DEFAULT 20 NOT NULL,
	"servings" integer DEFAULT 2 NOT NULL,
	"estimated_cost" real DEFAULT 6 NOT NULL,
	"calories_per_serving" integer DEFAULT 450 NOT NULL,
	"tags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"ingredients" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"member_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"baby_adaptation" text,
	"baby_safety_warnings" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"uses_expiring_items" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"is_batch_cook" boolean DEFAULT false NOT NULL,
	"is_cooked" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pantrywise"."pantry_products" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"brand" text,
	"category" text NOT NULL,
	"storage_location" text NOT NULL,
	"unit" text NOT NULL,
	"min_stock_threshold" real DEFAULT 1 NOT NULL,
	"estimated_unit_price" real DEFAULT 3.5 NOT NULL,
	"allergens" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"baby_safe_min_months" integer,
	"notes" text
);
--> statement-breakpoint
ALTER TABLE "pantrywise"."baby_allergen_logs" ADD CONSTRAINT "baby_allergen_logs_member_id_household_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "pantrywise"."household_members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pantrywise"."grocery_items" ADD CONSTRAINT "grocery_items_product_id_pantry_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "pantrywise"."pantry_products"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pantrywise"."inventory_lots" ADD CONSTRAINT "inventory_lots_product_id_pantry_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "pantrywise"."pantry_products"("id") ON DELETE cascade ON UPDATE no action;