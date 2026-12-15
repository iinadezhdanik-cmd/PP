import { NextResponse } from "next/server";
import { and, eq, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { foodItems, mealEntries } from "@/db/schema";
import { getActiveUser } from "@/lib/auth";
import { DAY_MEAL_TEMPLATES } from "@/lib/catalog-data";
import { getTodayISO, isValidDateISO } from "@/lib/date";
import { getDayDashboardPayload } from "@/lib/day-data";

const singleEntrySchema = z.object({
  entryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  mealType: z.enum(["breakfast", "lunch", "dinner", "snack"]),
  foodItemId: z.number().int().positive(),
  portionMultiplier: z.number().min(0.25).max(5).default(1),
  status: z.enum(["planned", "eaten"]).default("planned"),
  note: z.string().trim().max(240).optional(),
});

const applyTemplateSchema = z.object({
  entryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  templateId: z.string().min(1),
  replaceExisting: z.boolean().optional(),
});

const copyDaySchema = z.object({
  entryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  copyFromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  replaceExisting: z.boolean().optional(),
});

export async function GET(request: Request) {
  try {
    const user = await getActiveUser();
    if (!user) {
      return NextResponse.json({ error: "Требуется вход" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const dateParam = searchParams.get("date");
    const entryDate = isValidDateISO(dateParam) ? dateParam : getTodayISO();

    const payload = await getDayDashboardPayload(user, entryDate);
    return NextResponse.json(payload);
  } catch (error) {
    console.error("GET /api/meals error:", error);
    return NextResponse.json(
      { error: "Не удалось загрузить рацион на день" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getActiveUser();
    if (!user) {
      return NextResponse.json({ error: "Требуется вход" }, { status: 401 });
    }

    const raw = await request.json();

    // Case 1: Apply curated balanced Harvard template
    if (raw && typeof raw.templateId === "string") {
      const parsed = applyTemplateSchema.safeParse(raw);
      if (!parsed.success) {
        return NextResponse.json({ error: "Некорректный шаблон" }, { status: 400 });
      }
      const template = DAY_MEAL_TEMPLATES.find((t) => t.id === parsed.data.templateId);
      if (!template) {
        return NextResponse.json({ error: "Шаблон не найден" }, { status: 404 });
      }

      const catalog = await db
        .select()
        .from(foodItems)
        .where(isNull(foodItems.userId));
      const bySlug = new Map(catalog.map((c) => [c.slug, c.id]));

      if (parsed.data.replaceExisting) {
        await db
          .delete(mealEntries)
          .where(
            and(
              eq(mealEntries.userId, user.id),
              eq(mealEntries.entryDate, parsed.data.entryDate)
            )
          );
      }

      const toInsert = template.items
        .map((item) => {
          const foodItemId = bySlug.get(item.slug);
          if (!foodItemId) return null;
          return {
            userId: user.id,
            entryDate: parsed.data.entryDate,
            mealType: item.mealType,
            foodItemId,
            portionMultiplier: item.portionMultiplier,
            status: "planned" as const,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      if (toInsert.length > 0) {
        await db.insert(mealEntries).values(toInsert);
      }

      const day = await getDayDashboardPayload(user, parsed.data.entryDate);
      return NextResponse.json({ ok: true, added: toInsert.length, day }, { status: 201 });
    }

    // Case 2: Copy menu from another day
    if (raw && typeof raw.copyFromDate === "string") {
      const parsed = copyDaySchema.safeParse(raw);
      if (!parsed.success) {
        return NextResponse.json({ error: "Некорректные даты" }, { status: 400 });
      }
      if (parsed.data.copyFromDate === parsed.data.entryDate) {
        return NextResponse.json(
          { error: "Выберите другую дату для копирования" },
          { status: 400 }
        );
      }

      const sourceEntries = await db
        .select()
        .from(mealEntries)
        .where(
          and(
            eq(mealEntries.userId, user.id),
            eq(mealEntries.entryDate, parsed.data.copyFromDate)
          )
        );

      if (sourceEntries.length === 0) {
        return NextResponse.json(
          { error: "В выбранном дне пока нет блюд" },
          { status: 400 }
        );
      }

      if (parsed.data.replaceExisting) {
        await db
          .delete(mealEntries)
          .where(
            and(
              eq(mealEntries.userId, user.id),
              eq(mealEntries.entryDate, parsed.data.entryDate)
            )
          );
      }

      await db.insert(mealEntries).values(
        sourceEntries.map((s) => ({
          userId: user.id,
          entryDate: parsed.data.entryDate,
          mealType: s.mealType,
          foodItemId: s.foodItemId,
          portionMultiplier: s.portionMultiplier,
          status: "planned" as const,
          note: s.note,
        }))
      );

      const day = await getDayDashboardPayload(user, parsed.data.entryDate);
      return NextResponse.json(
        { ok: true, added: sourceEntries.length, day },
        { status: 201 }
      );
    }

    // Case 3: Single food item entry
    const parsed = singleEntrySchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Проверьте данные блюда" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const [food] = await db
      .select()
      .from(foodItems)
      .where(
        and(
          eq(foodItems.id, d.foodItemId),
          or(isNull(foodItems.userId), eq(foodItems.userId, user.id))
        )
      )
      .limit(1);

    if (!food) {
      return NextResponse.json({ error: "Продукт не найден" }, { status: 404 });
    }

    const [created] = await db
      .insert(mealEntries)
      .values({
        userId: user.id,
        entryDate: d.entryDate,
        mealType: d.mealType,
        foodItemId: d.foodItemId,
        portionMultiplier: d.portionMultiplier,
        status: d.status,
        note: d.note ?? null,
      })
      .returning();

    const day = await getDayDashboardPayload(user, d.entryDate);
    return NextResponse.json({ entry: created, day }, { status: 201 });
  } catch (error) {
    console.error("POST /api/meals error:", error);
    return NextResponse.json(
      { error: "Не удалось добавить блюдо" },
      { status: 500 }
    );
  }
}
