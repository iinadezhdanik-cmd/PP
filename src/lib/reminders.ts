import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  bodyMeasurements,
  notifications,
  reminderSettings,
  type NotificationRow,
  type ReminderSettingsRow,
} from "@/db/schema";
import {
  diffDaysISO,
  getNextScheduledDate,
  getTodayISO,
  parseDateISO,
  pluralizeDays,
  WEEKDAYS_FULL,
} from "./date";

export interface ReminderStatusPayload {
  settings: ReminderSettingsRow;
  isDue: boolean;
  isSnoozed: boolean;
  daysSinceLast: number | null;
  lastMeasuredAt: string | null;
  nextScheduledDate: string;
  scheduleSummaryRu: string;
  dueMessage: string | null;
  unreadCount: number;
  notifications: NotificationRow[];
}

export async function getOrCreateReminderSettings(
  userId: number
): Promise<ReminderSettingsRow> {
  const [existing] = await db
    .select()
    .from(reminderSettings)
    .where(eq(reminderSettings.userId, userId))
    .limit(1);

  if (existing) return existing;

  const [created] = await db
    .insert(reminderSettings)
    .values({
      userId,
      enabled: true,
      dayOfWeek: 1, // Понедельник
      timeOfDay: "09:00",
      browserPushEnabled: false,
      snoozedUntil: null,
    })
    .returning();

  return created;
}

export async function evaluateUserReminders(
  userId: number
): Promise<ReminderStatusPayload> {
  const today = getTodayISO();
  const todayWeekday = parseDateISO(today).getUTCDay();
  const settings = await getOrCreateReminderSettings(userId);

  const [latest] = await db
    .select()
    .from(bodyMeasurements)
    .where(eq(bodyMeasurements.userId, userId))
    .orderBy(desc(bodyMeasurements.measuredAt), desc(bodyMeasurements.id))
    .limit(1);

  const lastMeasuredAt = latest?.measuredAt ?? null;
  const daysSinceLast = lastMeasuredAt ? diffDaysISO(lastMeasuredAt, today) : null;

  const isSnoozed = Boolean(settings.snoozedUntil && settings.snoozedUntil > today);

  let rawDue = false;
  if (settings.enabled) {
    if (daysSinceLast === null) {
      rawDue = true;
    } else if (daysSinceLast >= 7) {
      rawDue = true;
    } else if (todayWeekday === settings.dayOfWeek && daysSinceLast >= 5) {
      rawDue = true;
    }
  }

  const isDue = rawDue && !isSnoozed;

  let dueMessage: string | null = null;
  if (isDue) {
    if (daysSinceLast === null) {
      dueMessage =
        "Внесите исходный вес и обхваты тела — так мы сможем бережно показывать вашу динамику каждую неделю.";
    } else {
      dueMessage = `С прошлого замера прошло ${pluralizeDays(daysSinceLast)}. Спокойно обновите вес и объёмы утром натощак.`;
    }

    // Ensure there is one active unread weekly_measurement notification
    const [existingUnread] = await db
      .select()
      .from(notifications)
      .where(
        and(
          eq(notifications.userId, userId),
          eq(notifications.type, "weekly_measurement"),
          eq(notifications.isRead, false)
        )
      )
      .limit(1);

    if (!existingUnread) {
      await db.insert(notifications).values({
        userId,
        type: "weekly_measurement",
        title:
          daysSinceLast === null
            ? "Внесите первые замеры тела"
            : "Пора сделать еженедельный замер",
        body: dueMessage,
        isRead: false,
        dueDate: today,
      });
    }
  }

  const allNotifications = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt), desc(notifications.id))
    .limit(15);

  const unreadCount = allNotifications.filter((n) => !n.isRead).length;
  const nextScheduledDate = isDue
    ? today
    : getNextScheduledDate(settings.dayOfWeek, today);
  const scheduleSummaryRu = `${WEEKDAYS_FULL[settings.dayOfWeek]}, ${settings.timeOfDay}`;

  return {
    settings,
    isDue,
    isSnoozed,
    daysSinceLast,
    lastMeasuredAt,
    nextScheduledDate,
    scheduleSummaryRu,
    dueMessage,
    unreadCount,
    notifications: allNotifications,
  };
}

export async function resolveWeeklyMeasurementAlerts(
  userId: number,
  milestoneNote?: string
): Promise<void> {
  await db
    .update(notifications)
    .set({ isRead: true })
    .where(
      and(
        eq(notifications.userId, userId),
        eq(notifications.type, "weekly_measurement"),
        eq(notifications.isRead, false)
      )
    );

  await db
    .update(reminderSettings)
    .set({ snoozedUntil: null, updatedAt: new Date() })
    .where(eq(reminderSettings.userId, userId));

  if (milestoneNote) {
    await db.insert(notifications).values({
      userId,
      type: "milestone",
      title: "Еженедельный замер записан",
      body: milestoneNote,
      isRead: false,
      dueDate: getTodayISO(),
    });
  }
}
