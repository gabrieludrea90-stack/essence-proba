CREATE TABLE "pantrywise"."meal_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"date" text NOT NULL,
	"member_id" integer NOT NULL,
	"title" text NOT NULL,
	"meal_type" text NOT NULL,
	"time" text NOT NULL,
	"recipe_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pantrywise"."recipes" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"prep_minutes" integer DEFAULT 30 NOT NULL,
	"servings" integer DEFAULT 2 NOT NULL,
	"is_fasting" boolean DEFAULT false NOT NULL,
	"for_baby" boolean DEFAULT false NOT NULL,
	"is_breakfast" boolean DEFAULT false NOT NULL,
	"ingredients" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"steps" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"baby_note" text DEFAULT '' NOT NULL,
	"source" text DEFAULT 'book' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "pantrywise"."household_settings" ADD COLUMN "principles" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "pantrywise"."pantry_products" ADD COLUMN "stock_state" text;--> statement-breakpoint
ALTER TABLE "pantrywise"."meal_logs" ADD CONSTRAINT "meal_logs_member_id_household_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "pantrywise"."household_members"("id") ON DELETE cascade ON UPDATE no action;