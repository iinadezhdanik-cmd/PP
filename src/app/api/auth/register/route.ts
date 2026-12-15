import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { bodyMeasurements, notifications, reminderSettings, users } from "@/db/schema";
import { hashPassword, sanitizeUser, setSessionCookie } from "@/lib/auth";
import { getTodayISO } from "@/lib/date";
import { ensureSeedData } from "@/lib/ensure-seed";
import { calculateDailyTargets } from "@/lib/nutrition";

const optionalPositive = z
  .number()
  .positive()
  .max(300)
  .nullable()
  .optional()
  .transform((v) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v * 10) / 10 : null));

const registerSchema = z.object({
  name: z.string().trim().min(1, "Введите имя").max(120),
  email: z.string().trim().email("Введите корректный email").max(255),
  password: z.string().min(6, "Пароль должен быть не короче 6 символов").max(128),
  gender: z.enum(["female", "male"]).default("female"),
  age: z.number().int().min(14).max(100).default(30),
  heightCm: z.number().min(120).max(230).default(168),
  weightKg: z.number().min(35).max(250).default(65),
  targetWeightKg: optionalPositive,
  activityLevel: z
    .enum(["sedentary", "light", "moderate", "active", "very_active"])
    .default("moderate"),
  goal: z.enum(["lose", "maintain", "gain"]).default("maintain"),
  waistCm: optionalPositive,
  hipsCm: optionalPositive,
  chestCm: optionalPositive,
  armCm: optionalPositive,
  thighCm: optionalPositive,
  reminderDayOfWeek: z.number().int().min(0).max(6).default(1),
  reminderTimeOfDay: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .default("09:00"),
});

export async function POST(request: Request) {
  try {
    await ensureSeedData();
    const raw = await request.json();
    const parsed = registerSchema.safeParse(raw);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Проверьте введённые данные" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const normalizedEmail = data.email.toLowerCase();

    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);

    if (existing) {
      return NextResponse.json(
        { error: "Пользователь с таким email уже зарегистрирован" },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(data.password);
    const weight = Math.round(data.weightKg * 10) / 10;

    const [created] = await db
      .insert(users)
      .values({
        email: normalizedEmail,
        passwordHash,
        name: data.name,
        isDemo: false,
        gender: data.gender,
        age: data.age,
        heightCm: Math.round(data.heightCm * 10) / 10,
        startWeightKg: weight,
        currentWeightKg: weight,
        targetWeightKg: data.targetWeightKg,
        activityLevel: data.activityLevel,
        goal: data.goal,
        targetWaterGlasses: 8,
        onboardingCompleted: true,
      })
      .returning();

    const today = getTodayISO();

    await db.insert(bodyMeasurements).values({
      userId: created.id,
      measuredAt: today,
      weightKg: weight,
      waistCm: data.waistCm,
      hipsCm: data.hipsCm,
      chestCm: data.chestCm,
      armCm: data.armCm,
      thighCm: data.thighCm,
      note: "Исходные замеры при создании профиля",
    });

    await db.insert(reminderSettings).values({
      userId: created.id,
      enabled: true,
      dayOfWeek: data.reminderDayOfWeek,
      timeOfDay: data.reminderTimeOfDay,
      browserPushEnabled: false,
      snoozedUntil: null,
    });

    const targets = calculateDailyTargets({
      gender: created.gender,
      age: created.age,
      heightCm: created.heightCm,
      currentWeightKg: created.currentWeightKg,
      activityLevel: created.activityLevel,
      goal: created.goal,
    });

    await db.insert(notifications).values({
      userId: created.id,
      type: "milestone",
      title: `Добро пожаловать, ${created.name}!`,
      body: `Ваш ориентир рассчитан: ~${targets.kcal} ккал (${targets.proteinG} г Б · ${targets.fatG} г Ж · ${targets.carbsG} г У). Мы напомним о следующем замере через неделю.`,
      isRead: false,
      dueDate: today,
    });

    await setSessionCookie(created.id);

    return NextResponse.json(
      { user: sanitizeUser(created), targets },
      { status: 201 }
    );
  } catch (error) {
    console.error("Register error:", error);
    return NextResponse.json(
      { error: "Не удалось создать профиль" },
      { status: 500 }
    );
  }
}
