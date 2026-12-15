import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { dailyHydration } from "@/db/schema";
import { getActiveUser } from "@/lib/auth";

const hydrationSchema = z.object({
  entryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  glasses: z.number().int().min(0).max(16),
});

export async function PUT(request: Request) {
  try {
    const user = await getActiveUser();
    if (!user) {
      return NextResponse.json({ error: "Требуется вход" }, { status: 401 });
    }

    const raw = await request.json();
    const parsed = hydrationSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: "Некорректное значение" }, { status: 400 });
    }

    const { entryDate, glasses } = parsed.data;
    await db
      .insert(dailyHydration)
      .values({
        userId: user.id,
        entryDate,
        glasses,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [dailyHydration.userId, dailyHydration.entryDate],
        set: { glasses, updatedAt: new Date() },
      });

    return NextResponse.json({
      entryDate,
      glasses,
      target: user.targetWaterGlasses,
    });
  } catch (error) {
    console.error("PUT /api/hydration error:", error);
    return NextResponse.json(
      { error: "Не удалось сохранить воду" },
      { status: 500 }
    );
  }
}
