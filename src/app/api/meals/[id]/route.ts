import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { mealEntries } from "@/db/schema";
import { getActiveUser } from "@/lib/auth";
import { getDayDashboardPayload } from "@/lib/day-data";

const patchMealSchema = z.object({
  status: z.enum(["planned", "eaten"]).optional(),
  portionMultiplier: z.number().min(0.25).max(5).optional(),
  mealType: z.enum(["breakfast", "lunch", "dinner", "snack"]).optional(),
  entryDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  note: z.string().trim().max(240).nullable().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getActiveUser();
    if (!user) {
      return NextResponse.json({ error: "Требуется вход" }, { status: 401 });
    }

    const { id } = await context.params;
    const entryId = Number(id);
    if (!Number.isInteger(entryId) || entryId <= 0) {
      return NextResponse.json({ error: "Некорректный ID записи" }, { status: 400 });
    }

    const [existing] = await db
      .select()
      .from(mealEntries)
      .where(and(eq(mealEntries.id, entryId), eq(mealEntries.userId, user.id)))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "Запись не найдена" }, { status: 404 });
    }

    const raw = await request.json();
    const parsed = patchMealSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: "Некорректные данные" }, { status: 400 });
    }

    const d = parsed.data;
    const [updated] = await db
      .update(mealEntries)
      .set({
        status: d.status ?? existing.status,
        portionMultiplier: d.portionMultiplier ?? existing.portionMultiplier,
        mealType: d.mealType ?? existing.mealType,
        entryDate: d.entryDate ?? existing.entryDate,
        note: d.note === undefined ? existing.note : d.note,
      })
      .where(and(eq(mealEntries.id, entryId), eq(mealEntries.userId, user.id)))
      .returning();

    const day = await getDayDashboardPayload(user, existing.entryDate);
    return NextResponse.json({ entry: updated, day });
  } catch (error) {
    console.error("PATCH /api/meals/[id] error:", error);
    return NextResponse.json(
      { error: "Не удалось обновить блюдо" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getActiveUser();
    if (!user) {
      return NextResponse.json({ error: "Требуется вход" }, { status: 401 });
    }

    const { id } = await context.params;
    const entryId = Number(id);
    if (!Number.isInteger(entryId) || entryId <= 0) {
      return NextResponse.json({ error: "Некорректный ID записи" }, { status: 400 });
    }

    const [deleted] = await db
      .delete(mealEntries)
      .where(and(eq(mealEntries.id, entryId), eq(mealEntries.userId, user.id)))
      .returning();

    if (!deleted) {
      return NextResponse.json({ error: "Запись не найдена" }, { status: 404 });
    }

    const day = await getDayDashboardPayload(user, deleted.entryDate);
    return NextResponse.json({ ok: true, deletedId: deleted.id, day });
  } catch (error) {
    console.error("DELETE /api/meals/[id] error:", error);
    return NextResponse.json(
      { error: "Не удалось удалить блюдо" },
      { status: 500 }
    );
  }
}
