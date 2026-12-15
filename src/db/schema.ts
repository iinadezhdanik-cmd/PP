import {
  pgTable,
  serial,
  varchar,
  text,
  integer,
  real,
  boolean,
  timestamp,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

export type Gender = "female" | "male";
export type ActivityLevel =
  | "sedentary"
  | "light"
  | "moderate"
  | "active"
  | "very_active";
export type GoalType = "lose" | "maintain" | "gain";
export type PlateCategory =
  | "vegetables_fruits"
  | "proteins"
  | "complex_carbs"
  | "healthy_fats";
export type MealType = "breakfast" | "lunch" | "dinner" | "snack";
export type MealStatus = "planned" | "eaten";
export type NotificationType =
  | "weekly_measurement"
  | "balance_tip"
  | "milestone";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  name: varchar("name", { length: 120 }).notNull(),
  isDemo: boolean("is_demo").notNull().default(false),
  gender: varchar("gender", { length: 16 }).$type<Gender>().notNull().default("female"),
  age: integer("age").notNull().default(30),
  heightCm: real("height_cm").notNull().default(168),
  startWeightKg: real("start_weight_kg").notNull().default(68),
  currentWeightKg: real("current_weight_kg").notNull().default(65.8),
  targetWeightKg: real("target_weight_kg"),
  activityLevel: varchar("activity_level", { length: 24 })
    .$type<ActivityLevel>()
    .notNull()
    .default("moderate"),
  goal: varchar("goal", { length: 16 }).$type<GoalType>().notNull().default("lose"),
  targetWaterGlasses: integer("target_water_glasses").notNull().default(8),
  onboardingCompleted: boolean("onboarding_completed").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const foodItems = pgTable(
  "food_items",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
    slug: varchar("slug", { length: 120 }).unique(),
    nameRu: varchar("name_ru", { length: 160 }).notNull(),
    category: varchar("category", { length: 32 }).$type<PlateCategory>().notNull(),
    icon: varchar("icon", { length: 16 }).notNull().default("🥗"),
    portionUnitRu: varchar("portion_unit_ru", { length: 80 }).notNull(),
    portionHintRu: varchar("portion_hint_ru", { length: 140 }).notNull(),
    plateUnits: real("plate_units").notNull().default(1),
    kcalPerPortion: integer("kcal_per_portion").notNull(),
    proteinG: real("protein_g").notNull(),
    fatG: real("fat_g").notNull(),
    carbsG: real("carbs_g").notNull(),
    fiberG: real("fiber_g").notNull().default(0),
    mealHints: varchar("meal_hints", { length: 120 })
      .notNull()
      .default("breakfast,lunch,dinner,snack"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("food_items_category_idx").on(table.category)]
);

export const mealEntries = pgTable(
  "meal_entries",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    entryDate: varchar("entry_date", { length: 10 }).notNull(),
    mealType: varchar("meal_type", { length: 16 }).$type<MealType>().notNull(),
    foodItemId: integer("food_item_id")
      .notNull()
      .references(() => foodItems.id, { onDelete: "cascade" }),
    portionMultiplier: real("portion_multiplier").notNull().default(1),
    status: varchar("status", { length: 16 })
      .$type<MealStatus>()
      .notNull()
      .default("planned"),
    note: varchar("note", { length: 240 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("meal_entries_user_date_idx").on(table.userId, table.entryDate),
  ]
);

export const dailyHydration = pgTable(
  "daily_hydration",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    entryDate: varchar("entry_date", { length: 10 }).notNull(),
    glasses: integer("glasses").notNull().default(0),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("daily_hydration_user_date_uniq").on(
      table.userId,
      table.entryDate
    ),
  ]
);

export const bodyMeasurements = pgTable(
  "body_measurements",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    measuredAt: varchar("measured_at", { length: 10 }).notNull(),
    weightKg: real("weight_kg").notNull(),
    waistCm: real("waist_cm"),
    hipsCm: real("hips_cm"),
    chestCm: real("chest_cm"),
    armCm: real("arm_cm"),
    thighCm: real("thigh_cm"),
    note: varchar("note", { length: 280 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("body_measurements_user_date_idx").on(table.userId, table.measuredAt),
  ]
);

export const reminderSettings = pgTable("reminder_settings", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: "cascade" }),
  enabled: boolean("enabled").notNull().default(true),
  dayOfWeek: integer("day_of_week").notNull().default(1), // 0=Вс, 1=Пн ... 6=Сб
  timeOfDay: varchar("time_of_day", { length: 5 }).notNull().default("09:00"),
  browserPushEnabled: boolean("browser_push_enabled").notNull().default(false),
  snoozedUntil: varchar("snoozed_until", { length: 10 }),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const notifications = pgTable(
  "notifications",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: varchar("type", { length: 32 }).$type<NotificationType>().notNull(),
    title: varchar("title", { length: 160 }).notNull(),
    body: text("body").notNull(),
    isRead: boolean("is_read").notNull().default(false),
    dueDate: varchar("due_date", { length: 10 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("notifications_user_read_idx").on(table.userId, table.isRead),
  ]
);

export type UserRow = typeof users.$inferSelect;
export type FoodItemRow = typeof foodItems.$inferSelect;
export type MealEntryRow = typeof mealEntries.$inferSelect;
export type BodyMeasurementRow = typeof bodyMeasurements.$inferSelect;
export type ReminderSettingsRow = typeof reminderSettings.$inferSelect;
export type NotificationRow = typeof notifications.$inferSelect;
