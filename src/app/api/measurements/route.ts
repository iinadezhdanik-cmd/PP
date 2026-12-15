import { NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { bodyMeasurements, users } from "@/db/schema";
import { getActiveUser } from "@/lib/auth";
import { getTodayISO } from "@/lib/date";
import { calculateDailyTargets } from "@/lib/nutrition";
import { resolveWeeklyMeasurementAlerts } from "@/lib/reminders";

const optionalCm = z
  .number()
  .positive()
  .max(260)
  .nullable()
  .optional()
  .transform((v) =>
    typeof v === "number" && Number.isFinite(v) ? Math.round(v * 10) / 10 : null
  );

const createMeasurementSchema = z.object({
  measuredAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .default(getTodayISO()),
  weightKg: z.number().min(30, "Проверьте вес").max(260, "Проверьте вес"),
  waistCm: optionalCm,
  hipsCm: optionalCm,
  chestCm: optionalCm,
  armCm: optionalCm,
  thighCm: optionalCm,
  note: z
    .string()
    .trim()
    .max(280)
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function computeDelta(
  current: number | null | undefined,
  reference: number | null | undefined
): number | null {
  if (typeof current !== "number" || typeof reference !== "number") return null;
  return round1(current - reference);
}

export async function GET() {
  try {
    const user = await getActiveUser();
    if (!user) {
      return NextResponse.json({ error: "Требуется вход" }, { status: 401 });
    }

    const rows = await db
      .select()
      .from(bodyMeasurements)
      .where(eq(bodyMeasurements.userId, user.id))
      .orderBy(asc(bodyMeasurements.measuredAt), asc(bodyMeasurements.id));

    const first = rows[0] ?? null;
    const latest = rows[rows.length - 1] ?? null;
    const previous = rows.length >= 2 ? rows[rows.length - 2] : null;

    const metrics = {
      weightKg: {
        start: first?.weightKg ?? user.startWeightKg,
        current: latest?.weightKg ?? user.currentWeightKg,
        target: user.targetWeightKg,
        totalDelta: computeDelta(latest?.weightKg, first?.weightKg),
        weekDelta: computeDelta(latest?.weightKg, previous?.weightKg),
      },
      waistCm: {
        start: rows.find((r) => r.waistCm !== null)?.waistCm ?? null,
        current: [...rows].reverse().find((r) => r.waistCm !== null)?.waistCm ?? null,
        totalDelta: computeDelta(
          [...rows].reverse().find((r) => r.waistCm !== null)?.waistCm,
          rows.find((r) => r.waistCm !== null)?.waistCm
        ),
        weekDelta: computeDelta(latest?.waistCm, previous?.waistCm),
      },
      hipsCm: {
        start: rows.find((r) => r.hipsCm !== null)?.hipsCm ?? null,
        current: [...rows].reverse().find((r) => r.hipsCm !== null)?.hipsCm ?? null,
        totalDelta: computeDelta(
          [...rows].reverse().find((r) => r.hipsCm !== null)?.hipsCm,
          rows.find((r) => r.hipsCm !== null)?.hipsCm
        ),
        weekDelta: computeDelta(latest?.hipsCm, previous?.hipsCm),
      },
      chestCm: {
        start: rows.find((r) => r.chestCm !== null)?.chestCm ?? null,
        current: [...rows].reverse().find((r) => r.chestCm !== null)?.chestCm ?? null,
        totalDelta: computeDelta(
          [...rows].reverse().find((r) => r.chestCm !== null)?.chestCm,
          rows.find((r) => r.chestCm !== null)?.chestCm
        ),
        weekDelta: computeDelta(latest?.chestCm, previous?.chestCm),
      },
      armCm: {
        start: rows.find((r) => r.armCm !== null)?.armCm ?? null,
        current: [...rows].reverse().find((r) => r.armCm !== null)?.armCm ?? null,
        totalDelta: computeDelta(
          [...rows].reverse().find((r) => r.armCm !== null)?.armCm,
          rows.find((r) => r.armCm !== null)?.armCm
        ),
        weekDelta: computeDelta(latest?.armCm, previous?.armCm),
      },
      thighCm: {
        start: rows.find((r) => r.thighCm !== null)?.thighCm ?? null,
        current: [...rows].reverse().find((r) => r.thighCm !== null)?.thighCm ?? null,
        totalDelta: computeDelta(
          [...rows].reverse().find((r) => r.thighCm !== null)?.thighCm,
          rows.find((r) => r.thighCm !== null)?.thighCm
        ),
        weekDelta: computeDelta(latest?.thighCm, previous?.thighCm),
      },
    };

    return NextResponse.json({
      items: rows, // ascending for Recharts
      latest,
      previous,
      first,
      metrics,
    });
  } catch (error) {
    console.error("GET /api/measurements error:", error);
    return NextResponse.json(
      { error: "Не удалось загрузить историю замеров" },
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
    const parsed = createMeasurementSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Проверьте значения замеров" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const weight = round1(d.weightKg);

    const [prevLatest] = await db
      .select()
      .from(bodyMeasurements)
      .where(eq(bodyMeasurements.userId, user.id))
      .orderBy(desc(bodyMeasurements.measuredAt), desc(bodyMeasurements.id))
      .limit(1);

    const [created] = await db
      .insert(bodyMeasurements)
      .values({
        userId: user.id,
        measuredAt: d.measuredAt,
        weightKg: weight,
        waistCm: d.waistCm,
        hipsCm: d.hipsCm,
        chestCm: d.chestCm,
        armCm: d.armCm,
        thighCm: d.thighCm,
        note: d.note,
      })
      .returning();

    // Update user's currentWeightKg from latest measurement date
    const [newest] = await db
      .select()
      .from(bodyMeasurements)
      .where(eq(bodyMeasurements.userId, user.id))
      .orderBy(desc(bodyMeasurements.measuredAt), desc(bodyMeasurements.id))
      .limit(1);

    const latestWeight = newest?.weightKg ?? weight;
    await db
      .update(users)
      .set({
        currentWeightKg: latestWeight,
        startWeightKg: prevLatest ? user.startWeightKg : weight,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id));

    const parts: string[] = [`Вес: ${weight} кг`];
    if (prevLatest) {
      const wd = round1(weight - prevLatest.weightKg);
      if (wd !== 0) {
        parts[0] = `Вес: ${weight} кг (${wd > 0 ? "+" : ""}${wd} кг)`;
      }
      if (typeof d.waistCm === "number" && typeof prevLatest.waistCm === "number") {
        const waistD = round1(d.waistCm - prevLatest.waistCm);
        parts.push(
          `талия: ${d.waistCm} см${waistD !== 0 ? ` (${waistD > 0 ? "+" : ""}${waistD} см)` : ""}`
        );
      }
    }

    const targets = calculateDailyTargets({
      gender: user.gender,
      age: user.age,
      heightCm: user.heightCm,
      currentWeightKg: latestWeight,
      activityLevel: user.activityLevel,
      goal: user.goal,
    });

    const summaryNote = `${parts.join(", ")}. Норма КБЖУ обновлена: ~${targets.kcal} ккал.`;
    await resolveWeeklyMeasurementAlerts(user.id, summaryNote);

    return NextResponse.json(
      { item: created, summaryNote, targets },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/measurements error:", error);
    return NextResponse.json(
      { error: "Не удалось сохранить замер" },
      { status: 500 }
    );
  }
}
