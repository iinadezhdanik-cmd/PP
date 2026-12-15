import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { bodyMeasurements, users } from "@/db/schema";
import { getActiveUser, sanitizeUser } from "@/lib/auth";
import { getTodayISO } from "@/lib/date";
import { calculateDailyTargets } from "@/lib/nutrition";
import { resolveWeeklyMeasurementAlerts } from "@/lib/reminders";

const optionalPositive = z
  .number()
  .positive()
  .max(300)
  .nullable()
  .optional()
  .transform((v) =>
    typeof v === "number" && Number.isFinite(v) ? Math.round(v * 10) / 10 : v
  );

const updateProfileSchema = z.object({
  name: z.string().trim().min(1, "Введите имя").max(120),
  gender: z.enum(["female", "male"]),
  age: z.number().int().min(14).max(100),
  heightCm: z.number().min(120).max(230),
  startWeightKg: z.number().min(35).max(250).optional(),
  currentWeightKg: z.number().min(35).max(250),
  targetWeightKg: optionalPositive,
  activityLevel: z.enum([
    "sedentary",
    "light",
    "moderate",
    "active",
    "very_active",
  ]),
  goal: z.enum(["lose", "maintain", "gain"]),
  targetWaterGlasses: z.number().int().min(3).max(16).default(8),
  recordInitialMeasurement: z.boolean().optional(),
  waistCm: optionalPositive,
  hipsCm: optionalPositive,
  chestCm: optionalPositive,
  armCm: optionalPositive,
  thighCm: optionalPositive,
});

export async function GET() {
  try {
    const user = await getActiveUser();
    if (!user) {
      return NextResponse.json({ error: "Требуется вход" }, { status: 401 });
    }

    const [latestMeasurement] = await db
      .select()
      .from(bodyMeasurements)
      .where(eq(bodyMeasurements.userId, user.id))
      .orderBy(desc(bodyMeasurements.measuredAt), desc(bodyMeasurements.id))
      .limit(1);

    const targets = calculateDailyTargets({
      gender: user.gender,
      age: user.age,
      heightCm: user.heightCm,
      currentWeightKg: user.currentWeightKg,
      activityLevel: user.activityLevel,
      goal: user.goal,
    });

    return NextResponse.json({
      user: sanitizeUser(user),
      targets,
      latestMeasurement: latestMeasurement ?? null,
    });
  } catch (error) {
    console.error("GET /api/profile error:", error);
    return NextResponse.json(
      { error: "Не удалось загрузить профиль" },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const user = await getActiveUser();
    if (!user) {
      return NextResponse.json({ error: "Требуется вход" }, { status: 401 });
    }

    const raw = await request.json();
    const parsed = updateProfileSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Проверьте параметры профиля" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const currentW = Math.round(d.currentWeightKg * 10) / 10;
    const startW =
      typeof d.startWeightKg === "number"
        ? Math.round(d.startWeightKg * 10) / 10
        : user.startWeightKg;

    const [updated] = await db
      .update(users)
      .set({
        name: d.name,
        gender: d.gender,
        age: d.age,
        heightCm: Math.round(d.heightCm * 10) / 10,
        startWeightKg: startW,
        currentWeightKg: currentW,
        targetWeightKg: d.targetWeightKg === undefined ? user.targetWeightKg : d.targetWeightKg,
        activityLevel: d.activityLevel,
        goal: d.goal,
        targetWaterGlasses: d.targetWaterGlasses,
        onboardingCompleted: true,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id))
      .returning();

    if (d.recordInitialMeasurement) {
      await db.insert(bodyMeasurements).values({
        userId: user.id,
        measuredAt: getTodayISO(),
        weightKg: currentW,
        waistCm: d.waistCm ?? null,
        hipsCm: d.hipsCm ?? null,
        chestCm: d.chestCm ?? null,
        armCm: d.armCm ?? null,
        thighCm: d.thighCm ?? null,
        note: "Обновлённые параметры из анкеты",
      });
      await resolveWeeklyMeasurementAlerts(
        user.id,
        `Параметры обновлены: вес ${currentW} кг. Суточные цели КБЖУ пересчитаны.`
      );
    }

    const targets = calculateDailyTargets({
      gender: updated.gender,
      age: updated.age,
      heightCm: updated.heightCm,
      currentWeightKg: updated.currentWeightKg,
      activityLevel: updated.activityLevel,
      goal: updated.goal,
    });

    return NextResponse.json({
      user: sanitizeUser(updated),
      targets,
    });
  } catch (error) {
    console.error("PUT /api/profile error:", error);
    return NextResponse.json(
      { error: "Не удалось сохранить профиль" },
      { status: 500 }
    );
  }
}
