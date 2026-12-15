import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { bodyMeasurements, users } from "@/db/schema";
import { getActiveUser } from "@/lib/auth";

const optionalCm = z
  .number()
  .positive()
  .max(260)
  .nullable()
  .optional()
  .transform((v) =>
    typeof v === "number" && Number.isFinite(v) ? Math.round(v * 10) / 10 : v
  );

const patchMeasurementSchema = z.object({
  measuredAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  weightKg: z.number().min(30).max(260).optional(),
  waistCm: optionalCm,
  hipsCm: optionalCm,
  chestCm: optionalCm,
  armCm: optionalCm,
  thighCm: optionalCm,
  note: z.string().trim().max(280).nullable().optional(),
});

async function resyncUserWeight(userId: number) {
  const [newest] = await db
    .select()
    .from(bodyMeasurements)
    .where(eq(bodyMeasurements.userId, userId))
    .orderBy(desc(bodyMeasurements.measuredAt), desc(bodyMeasurements.id))
    .limit(1);

  if (newest) {
    await db
      .update(users)
      .set({ currentWeightKg: newest.weightKg, updatedAt: new Date() })
      .where(eq(users.id, userId));
  }
}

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
    const itemId = Number(id);
    if (!Number.isInteger(itemId) || itemId <= 0) {
      return NextResponse.json({ error: "Некорректный ID" }, { status: 400 });
    }

    const [existing] = await db
      .select()
      .from(bodyMeasurements)
      .where(
        and(eq(bodyMeasurements.id, itemId), eq(bodyMeasurements.userId, user.id))
      )
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "Замер не найден" }, { status: 404 });
    }

    const raw = await request.json();
    const parsed = patchMeasurementSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: "Проверьте значения" }, { status: 400 });
    }

    const d = parsed.data;
    const [updated] = await db
      .update(bodyMeasurements)
      .set({
        measuredAt: d.measuredAt ?? existing.measuredAt,
        weightKg:
          typeof d.weightKg === "number"
            ? Math.round(d.weightKg * 10) / 10
            : existing.weightKg,
        waistCm: d.waistCm === undefined ? existing.waistCm : d.waistCm,
        hipsCm: d.hipsCm === undefined ? existing.hipsCm : d.hipsCm,
        chestCm: d.chestCm === undefined ? existing.chestCm : d.chestCm,
        armCm: d.armCm === undefined ? existing.armCm : d.armCm,
        thighCm: d.thighCm === undefined ? existing.thighCm : d.thighCm,
        note: d.note === undefined ? existing.note : d.note,
      })
      .where(
        and(eq(bodyMeasurements.id, itemId), eq(bodyMeasurements.userId, user.id))
      )
      .returning();

    await resyncUserWeight(user.id);
    return NextResponse.json({ item: updated });
  } catch (error) {
    console.error("PATCH /api/measurements/[id] error:", error);
    return NextResponse.json(
      { error: "Не удалось обновить замер" },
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
    const itemId = Number(id);
    if (!Number.isInteger(itemId) || itemId <= 0) {
      return NextResponse.json({ error: "Некорректный ID" }, { status: 400 });
    }

    const [deleted] = await db
      .delete(bodyMeasurements)
      .where(
        and(eq(bodyMeasurements.id, itemId), eq(bodyMeasurements.userId, user.id))
      )
      .returning();

    if (!deleted) {
      return NextResponse.json({ error: "Замер не найден" }, { status: 404 });
    }

    await resyncUserWeight(user.id);
    return NextResponse.json({ ok: true, deletedId: deleted.id });
  } catch (error) {
    console.error("DELETE /api/measurements/[id] error:", error);
    return NextResponse.json(
      { error: "Не удалось удалить замер" },
      { status: 500 }
    );
  }
}
