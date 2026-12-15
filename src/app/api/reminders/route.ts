import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { notifications, reminderSettings } from "@/db/schema";
import { getActiveUser } from "@/lib/auth";
import { addDaysISO, getTodayISO, WEEKDAYS_FULL } from "@/lib/date";
import {
  evaluateUserReminders,
  getOrCreateReminderSettings,
} from "@/lib/reminders";

const updateReminderSchema = z.object({
  enabled: z.boolean().optional(),
  dayOfWeek: z.number().int().min(0).max(6).optional(),
  timeOfDay: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .optional(),
  browserPushEnabled: z.boolean().optional(),
  snoozeDays: z.number().int().min(1).max(7).optional(),
  clearSnooze: z.boolean().optional(),
  sendTestNotification: z.boolean().optional(),
});

export async function GET() {
  try {
    const user = await getActiveUser();
    if (!user) {
      return NextResponse.json({ error: "Требуется вход" }, { status: 401 });
    }

    const status = await evaluateUserReminders(user.id);
    return NextResponse.json(status);
  } catch (error) {
    console.error("GET /api/reminders error:", error);
    return NextResponse.json(
      { error: "Не удалось проверить напоминания" },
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
    const parsed = updateReminderSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Проверьте настройки напоминаний" },
        { status: 400 }
      );
    }

    const current = await getOrCreateReminderSettings(user.id);
    const d = parsed.data;
    const today = getTodayISO();

    let nextSnoozed = current.snoozedUntil;
    if (typeof d.snoozeDays === "number") {
      nextSnoozed = addDaysISO(today, d.snoozeDays);
    } else if (d.clearSnooze) {
      nextSnoozed = null;
    }

    const nextDay = d.dayOfWeek ?? current.dayOfWeek;
    const nextTime = d.timeOfDay ?? current.timeOfDay;

    await db
      .update(reminderSettings)
      .set({
        enabled: d.enabled ?? current.enabled,
        dayOfWeek: nextDay,
        timeOfDay: nextTime,
        browserPushEnabled: d.browserPushEnabled ?? current.browserPushEnabled,
        snoozedUntil: nextSnoozed,
        updatedAt: new Date(),
      })
      .where(eq(reminderSettings.userId, user.id));

    if (d.sendTestNotification) {
      await db.insert(notifications).values({
        userId: user.id,
        type: "weekly_measurement",
        title: "Тестовое напоминание о замерах",
        body: `Еженедельное уведомление настроено на: ${WEEKDAYS_FULL[nextDay].toLowerCase()} в ${nextTime}. Так будет выглядеть ваше напоминание.`,
        isRead: false,
        dueDate: today,
      });
    }

    const status = await evaluateUserReminders(user.id);
    return NextResponse.json(status);
  } catch (error) {
    console.error("PUT /api/reminders error:", error);
    return NextResponse.json(
      { error: "Не удалось обновить напоминания" },
      { status: 500 }
    );
  }
}
