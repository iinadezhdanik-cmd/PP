import bcrypt from "bcryptjs";
import { eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import {
  bodyMeasurements,
  dailyHydration,
  foodItems,
  mealEntries,
  notifications,
  reminderSettings,
  users,
} from "@/db/schema";
import { INITIAL_FOOD_CATALOG } from "./catalog-data";
import { addDaysISO, getTodayISO } from "./date";

export const DEMO_USER_EMAIL = "anna@tarelka.app";

let seedPromise: Promise<void> | null = null;

async function populateDemoDataForUser(userId: number) {
  const today = getTodayISO();
  const tomorrow = addDaysISO(today, 1);
  const yesterday = addDaysISO(today, -1);

  const catalog = await db.select().from(foodItems).where(isNull(foodItems.userId));
  const bySlug = new Map(catalog.map((f) => [f.slug, f.id]));

  const makeEntry = (
    entryDate: string,
    mealType: "breakfast" | "lunch" | "dinner" | "snack",
    slug: string,
    portionMultiplier: number,
    status: "planned" | "eaten"
  ) => {
    const foodItemId = bySlug.get(slug);
    if (!foodItemId) return null;
    return {
      userId,
      entryDate,
      mealType,
      foodItemId,
      portionMultiplier,
      status,
    };
  };

  // Thoughtful Today sample: Завтрак eaten + Обед planned -> clear gap in veggies & dinner protein so live recommendations shine immediately!
  const seedEntries = [
    // Today
    makeEntry(today, "breakfast", "oatmeal-whole", 1, "eaten"),
    makeEntry(today, "breakfast", "greek-yogurt", 1, "eaten"),
    makeEntry(today, "breakfast", "seasonal-berries", 1, "eaten"),
    makeEntry(today, "breakfast", "raw-nuts-mix", 0.5, "eaten"),
    makeEntry(today, "lunch", "turkey-fillet", 1, "planned"),
    makeEntry(today, "lunch", "buckwheat", 1, "planned"),
    makeEntry(today, "lunch", "fresh-garden-salad", 1, "planned"),
    makeEntry(today, "lunch", "olive-oil", 1, "planned"),
    makeEntry(today, "snack", "green-apple", 1, "planned"),

    // Tomorrow (preliminary plan draft)
    makeEntry(tomorrow, "breakfast", "eggs-two", 1, "planned"),
    makeEntry(tomorrow, "breakfast", "wholegrain-bread", 1, "planned"),
    makeEntry(tomorrow, "breakfast", "avocado-half", 1, "planned"),
    makeEntry(tomorrow, "breakfast", "cherry-tomatoes", 1, "planned"),
    makeEntry(tomorrow, "lunch", "baked-salmon", 1, "planned"),
    makeEntry(tomorrow, "lunch", "quinoa-golden", 1, "planned"),

    // Yesterday (balanced complete day)
    makeEntry(yesterday, "breakfast", "cottage-cheese-5", 1, "eaten"),
    makeEntry(yesterday, "breakfast", "seasonal-berries", 1, "eaten"),
    makeEntry(yesterday, "breakfast", "wholegrain-bread", 1, "eaten"),
    makeEntry(yesterday, "lunch", "chicken-breast", 1, "eaten"),
    makeEntry(yesterday, "lunch", "bulgur", 1, "eaten"),
    makeEntry(yesterday, "lunch", "roasted-broccoli", 1.5, "eaten"),
    makeEntry(yesterday, "lunch", "olive-oil", 1, "eaten"),
    makeEntry(yesterday, "dinner", "white-fish-cod", 1, "eaten"),
    makeEntry(yesterday, "dinner", "grilled-veggies", 1.5, "eaten"),
    makeEntry(yesterday, "dinner", "arugula-spinach", 1, "eaten"),
    makeEntry(yesterday, "dinner", "pumpkin-flax-seeds", 1, "eaten"),
  ].filter((x): x is NonNullable<typeof x> => x !== null);

  if (seedEntries.length > 0) {
    await db.insert(mealEntries).values(seedEntries);
  }

  await db
    .insert(dailyHydration)
    .values([
      { userId, entryDate: today, glasses: 5 },
      { userId, entryDate: yesterday, glasses: 8 },
    ])
    .onConflictDoNothing();

  // 5 realistic weekly body check-ins ending 8 days ago -> triggers active weekly reminder on first visit!
  await db.insert(bodyMeasurements).values([
    {
      userId,
      measuredAt: addDaysISO(today, -36),
      weightKg: 68.4,
      waistCm: 76.2,
      hipsCm: 101.0,
      chestCm: 93.0,
      armCm: 29.4,
      thighCm: 58.6,
      note: "Исходные замеры — начинаю мягко питаться по методу тарелки без весов",
    },
    {
      userId,
      measuredAt: addDaysISO(today, -29),
      weightKg: 67.7,
      waistCm: 75.3,
      hipsCm: 100.4,
      chestCm: 92.8,
      armCm: 29.2,
      thighCm: 58.1,
      note: "Добавила больше зелени в обед и ужин, стало меньше тянуть на сладкое",
    },
    {
      userId,
      measuredAt: addDaysISO(today, -22),
      weightKg: 67.1,
      waistCm: 74.6,
      hipsCm: 99.8,
      chestCm: 92.5,
      armCm: 29.0,
      thighCm: 57.7,
      note: "Комфортная неделя, планировала меню заранее на 2 дня",
    },
    {
      userId,
      measuredAt: addDaysISO(today, -15),
      weightKg: 66.4,
      waistCm: 73.7,
      hipsCm: 99.1,
      chestCm: 92.2,
      armCm: 28.8,
      thighCm: 57.2,
      note: "Появилось больше энергии днём, 3 прогулки по парку",
    },
    {
      userId,
      measuredAt: addDaysISO(today, -8),
      weightKg: 65.8,
      waistCm: 72.8,
      hipsCm: 98.4,
      chestCm: 92.0,
      armCm: 28.6,
      thighCm: 56.8,
      note: "Минус 2,6 кг за месяц без единого взвешивания продуктов",
    },
  ]);

  await db
    .insert(reminderSettings)
    .values({
      userId,
      enabled: true,
      dayOfWeek: new Date().getDay(), // matches today as friendly weekly check-in anchor
      timeOfDay: "09:00",
      browserPushEnabled: false,
      snoozedUntil: null,
    })
    .onConflictDoNothing();

  await db.insert(notifications).values([
    {
      userId,
      type: "milestone",
      title: "Отличная динамика за месяц",
      body: "Талия уменьшилась на 3,4 см, а вес мягко снизился с 68,4 до 65,8 кг. Продолжайте в комфортном темпе.",
      isRead: false,
      dueDate: addDaysISO(today, -8),
    },
    {
      userId,
      type: "balance_tip",
      title: "Подсказка по методу тарелки",
      body: "Планируйте ужин уже утром — так в течение дня сразу видно, сколько белка и овощей осталось добрать.",
      isRead: true,
      dueDate: yesterday,
    },
  ]);
}

async function runEnsureSeed() {
  // 1. Seed shared Russian catalog idempotently
  await db
    .insert(foodItems)
    .values(
      INITIAL_FOOD_CATALOG.map((item) => ({
        ...item,
        userId: null,
      }))
    )
    .onConflictDoNothing({ target: foodItems.slug });

  // 2. Ensure demo profile exists
  const [existingDemo] = await db
    .select()
    .from(users)
    .where(eq(users.email, DEMO_USER_EMAIL))
    .limit(1);

  if (!existingDemo) {
    const passwordHash = await bcrypt.hash("tarelka2026", 10);
    const [created] = await db
      .insert(users)
      .values({
        email: DEMO_USER_EMAIL,
        passwordHash,
        name: "Анна Морозова",
        isDemo: true,
        gender: "female",
        age: 31,
        heightCm: 168,
        startWeightKg: 68.4,
        currentWeightKg: 65.8,
        targetWeightKg: 62.0,
        activityLevel: "moderate",
        goal: "lose",
        targetWaterGlasses: 8,
        onboardingCompleted: true,
      })
      .returning();

    if (created) {
      await populateDemoDataForUser(created.id);
    }
  }
}

export async function ensureSeedData(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runEnsureSeed().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  await seedPromise;
}

export async function resetDemoProfile(): Promise<number> {
  seedPromise = null;
  await db
    .insert(foodItems)
    .values(INITIAL_FOOD_CATALOG.map((item) => ({ ...item, userId: null })))
    .onConflictDoNothing({ target: foodItems.slug });

  const [existingDemo] = await db
    .select()
    .from(users)
    .where(eq(users.email, DEMO_USER_EMAIL))
    .limit(1);

  if (existingDemo) {
    await db.delete(mealEntries).where(eq(mealEntries.userId, existingDemo.id));
    await db.delete(dailyHydration).where(eq(dailyHydration.userId, existingDemo.id));
    await db.delete(bodyMeasurements).where(eq(bodyMeasurements.userId, existingDemo.id));
    await db.delete(notifications).where(eq(notifications.userId, existingDemo.id));
    await db.delete(reminderSettings).where(eq(reminderSettings.userId, existingDemo.id));
    await db.delete(foodItems).where(eq(foodItems.userId, existingDemo.id));

    await db
      .update(users)
      .set({
        name: "Анна Морозова",
        gender: "female",
        age: 31,
        heightCm: 168,
        startWeightKg: 68.4,
        currentWeightKg: 65.8,
        targetWeightKg: 62.0,
        activityLevel: "moderate",
        goal: "lose",
        targetWaterGlasses: 8,
        onboardingCompleted: true,
        updatedAt: new Date(),
      })
      .where(eq(users.id, existingDemo.id));

    await populateDemoDataForUser(existingDemo.id);
    return existingDemo.id;
  }

  await ensureSeedData();
  const [fresh] = await db
    .select()
    .from(users)
    .where(eq(users.email, DEMO_USER_EMAIL))
    .limit(1);
  return fresh.id;
}
