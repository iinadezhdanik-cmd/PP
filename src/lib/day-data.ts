import { and, asc, eq, isNull, or } from "drizzle-orm";
import { db } from "@/db";
import {
  dailyHydration,
  foodItems,
  mealEntries,
  type UserRow,
} from "@/db/schema";
import {
  calculateDailyTargets,
  generateSmartRecommendations,
  summarizeMeals,
  type MealEntryWithFood,
} from "./nutrition";

export async function getUserCatalog(userId: number) {
  return db
    .select()
    .from(foodItems)
    .where(or(isNull(foodItems.userId), eq(foodItems.userId, userId)))
    .orderBy(asc(foodItems.category), asc(foodItems.id));
}

export async function getMealEntriesForDate(
  userId: number,
  entryDate: string
): Promise<MealEntryWithFood[]> {
  const rows = await db
    .select({
      entry: mealEntries,
      food: foodItems,
    })
    .from(mealEntries)
    .innerJoin(foodItems, eq(mealEntries.foodItemId, foodItems.id))
    .where(
      and(eq(mealEntries.userId, userId), eq(mealEntries.entryDate, entryDate))
    )
    .orderBy(asc(mealEntries.createdAt), asc(mealEntries.id));

  return rows.map((r) => ({
    id: r.entry.id,
    entryDate: r.entry.entryDate,
    mealType: r.entry.mealType,
    foodItemId: r.entry.foodItemId,
    portionMultiplier: r.entry.portionMultiplier,
    status: r.entry.status,
    note: r.entry.note,
    food: r.food,
  }));
}

export async function getDayDashboardPayload(user: UserRow, entryDate: string) {
  const [entries, catalog, hydrationRows] = await Promise.all([
    getMealEntriesForDate(user.id, entryDate),
    getUserCatalog(user.id),
    db
      .select()
      .from(dailyHydration)
      .where(
        and(
          eq(dailyHydration.userId, user.id),
          eq(dailyHydration.entryDate, entryDate)
        )
      )
      .limit(1),
  ]);

  const targets = calculateDailyTargets({
    gender: user.gender,
    age: user.age,
    heightCm: user.heightCm,
    currentWeightKg: user.currentWeightKg,
    activityLevel: user.activityLevel,
    goal: user.goal,
  });

  const summaryAll = summarizeMeals(entries, targets, "all");
  const summaryEaten = summarizeMeals(entries, targets, "eaten");
  const recommendations = generateSmartRecommendations(entries, targets, catalog);

  return {
    date: entryDate,
    targets,
    entries,
    summaryAll,
    summaryEaten,
    recommendations,
    hydration: {
      glasses: hydrationRows[0]?.glasses ?? 0,
      target: user.targetWaterGlasses,
    },
  };
}
