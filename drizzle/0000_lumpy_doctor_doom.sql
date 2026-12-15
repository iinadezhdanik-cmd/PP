CREATE TABLE "body_measurements" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"measured_at" varchar(10) NOT NULL,
	"weight_kg" real NOT NULL,
	"waist_cm" real,
	"hips_cm" real,
	"chest_cm" real,
	"arm_cm" real,
	"thigh_cm" real,
	"note" varchar(280),
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "daily_hydration" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"entry_date" varchar(10) NOT NULL,
	"glasses" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "food_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer,
	"slug" varchar(120),
	"name_ru" varchar(160) NOT NULL,
	"category" varchar(32) NOT NULL,
	"icon" varchar(16) DEFAULT '🥗' NOT NULL,
	"portion_unit_ru" varchar(80) NOT NULL,
	"portion_hint_ru" varchar(140) NOT NULL,
	"plate_units" real DEFAULT 1 NOT NULL,
	"kcal_per_portion" integer NOT NULL,
	"protein_g" real NOT NULL,
	"fat_g" real NOT NULL,
	"carbs_g" real NOT NULL,
	"fiber_g" real DEFAULT 0 NOT NULL,
	"meal_hints" varchar(120) DEFAULT 'breakfast,lunch,dinner,snack' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "food_items_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "meal_entries" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"entry_date" varchar(10) NOT NULL,
	"meal_type" varchar(16) NOT NULL,
	"food_item_id" integer NOT NULL,
	"portion_multiplier" real DEFAULT 1 NOT NULL,
	"status" varchar(16) DEFAULT 'planned' NOT NULL,
	"note" varchar(240),
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"type" varchar(32) NOT NULL,
	"title" varchar(160) NOT NULL,
	"body" text NOT NULL,
	"is_read" boolean DEFAULT false NOT NULL,
	"due_date" varchar(10),
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reminder_settings" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"day_of_week" integer DEFAULT 1 NOT NULL,
	"time_of_day" varchar(5) DEFAULT '09:00' NOT NULL,
	"browser_push_enabled" boolean DEFAULT false NOT NULL,
	"snoozed_until" varchar(10),
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "reminder_settings_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"email" varchar(255) NOT NULL,
	"password_hash" text NOT NULL,
	"name" varchar(120) NOT NULL,
	"is_demo" boolean DEFAULT false NOT NULL,
	"gender" varchar(16) DEFAULT 'female' NOT NULL,
	"age" integer DEFAULT 30 NOT NULL,
	"height_cm" real DEFAULT 168 NOT NULL,
	"start_weight_kg" real DEFAULT 68 NOT NULL,
	"current_weight_kg" real DEFAULT 65.8 NOT NULL,
	"target_weight_kg" real,
	"activity_level" varchar(24) DEFAULT 'moderate' NOT NULL,
	"goal" varchar(16) DEFAULT 'lose' NOT NULL,
	"target_water_glasses" integer DEFAULT 8 NOT NULL,
	"onboarding_completed" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "body_measurements" ADD CONSTRAINT "body_measurements_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_hydration" ADD CONSTRAINT "daily_hydration_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "food_items" ADD CONSTRAINT "food_items_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meal_entries" ADD CONSTRAINT "meal_entries_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meal_entries" ADD CONSTRAINT "meal_entries_food_item_id_food_items_id_fk" FOREIGN KEY ("food_item_id") REFERENCES "public"."food_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reminder_settings" ADD CONSTRAINT "reminder_settings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "body_measurements_user_date_idx" ON "body_measurements" USING btree ("user_id","measured_at");--> statement-breakpoint
CREATE UNIQUE INDEX "daily_hydration_user_date_uniq" ON "daily_hydration" USING btree ("user_id","entry_date");--> statement-breakpoint
CREATE INDEX "food_items_category_idx" ON "food_items" USING btree ("category");--> statement-breakpoint
CREATE INDEX "meal_entries_user_date_idx" ON "meal_entries" USING btree ("user_id","entry_date");--> statement-breakpoint
CREATE INDEX "notifications_user_read_idx" ON "notifications" USING btree ("user_id","is_read");