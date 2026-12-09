ALTER TABLE "pantrywise"."meal_plan_entries" ADD COLUMN IF NOT EXISTS "recipe_id" integer;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "pantrywise"."push_subscriptions" (
	"id" serial PRIMARY KEY NOT NULL,
	"endpoint" text NOT NULL UNIQUE,
	"p256dh" text NOT NULL,
	"auth" text NOT NULL,
	"hour" integer DEFAULT 9 NOT NULL,
	"member_name" text,
	"last_sent_on" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
