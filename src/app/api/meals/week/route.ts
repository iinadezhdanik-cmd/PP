import { NextResponse } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { foodItems, mealEntries } from "@/db/schema";
import { getActiveUser } from "@/lib/auth";
import { getTodayISO, getWeekDatesFrom, isValidDateISO } from "@/lib/date";
import {
  calculateDailyTargets,
  summarizeMeals,
  type MealEntryWithFood,
} from "@/lib/nutrition";

export async function GET(request: Request) {
  try {
    const user = await getActiveUser();
    if (!user) {
      return NextResponse.json({ error: "Требуется вход" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const anchorParam = searchParams.get("anchor");
    const anchor = isValidDateISO(anchorParam) ? anchorParam : getTodayISO();
    const dates = getWeekDatesFrom(anchor);

    const rows = await db
      .select({
        entry: mealEntries,
        food: foodItems,
      })
      .from(mealEntries)
      .innerJoin(foodItems, eq(mealEntries.foodItemId, foodItems.id))
      .where(
        and(eq(mealEntries.userId, user.id), inArray(mealEntries.entryDate, dates))
      );

    const byDate = new Map<string, MealEntryWithFood[]>();
    for (const d of dates) byDate.set(d, []);
    for (const r of rows) {
      const list = byDate.get(r.entry.entryDate);
      if (list) {
        list.push({
          id: r.entry.id,
          entryDate: r.entry.entryDate,
          mealType: r.entry.mealType,
          foodItemId: r.entry.foodItemId,
          portionMultiplier: r.entry.portionMultiplier,
          status: r.entry.status,
          note: r.entry.note,
          food: r.food,
        });
      }
    }

    const targets = calculateDailyTargets({
      gender: user.gender,
      age: user.age,
      heightCm: user.heightCm,
      currentWeightKg: user.currentWeightKg,
      activityLevel: user.activityLevel,
      goal: user.goal,
    });

    const days = dates.map((date) => {
      const list = byDate.get(date) ?? [];
      const summary = summarizeMeals(list, targets, "all");
      return {
        date,
        entriesCount: list.length,
        plannedCount: summary.plannedCount,
        eatenCount: summary.eatenCount,
        kcal: summary.totals.kcal,
        targetKcal: targets.kcal,
        remainingKcal: summary.remaining.kcal,
        balanceScore: summary.balanceScore,
        shares: {
          vegetables_fruits: summary.sectors.vegetables_fruits.sharePct,
          proteins: summary.sectors.proteins.sharePct,
          complex_carbs: summary.sectors.complex_carbs.sharePct,
        },
        hasVeggies: summary.sectors.vegetables_fruits.units > 0,
        hasProteins: summary.sectors.proteins.units > 0,
        hasCarbs: summary.sectors.complex_carbs.units > 0,
      };
    });

    return NextResponse.json({ anchor, dates, targets, days });
  } catch (error) {
    console.error("GET /api/meals/week error:", error);
    return NextResponse.json(
      { error: "Не удалось загрузить обзор недели" },
      { status: 500 }
    );
  }
}
