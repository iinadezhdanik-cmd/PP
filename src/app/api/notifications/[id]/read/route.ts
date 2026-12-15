import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { getActiveUser } from "@/lib/auth";

export async function PATCH(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getActiveUser();
    if (!user) {
      return NextResponse.json({ error: "Требуется вход" }, { status: 401 });
    }

    const { id } = await context.params;
    if (id === "all") {
      await db
        .update(notifications)
        .set({ isRead: true })
        .where(eq(notifications.userId, user.id));
      return NextResponse.json({ ok: true });
    }

    const notifId = Number(id);
    if (!Number.isInteger(notifId) || notifId <= 0) {
      return NextResponse.json({ error: "Некорректный ID" }, { status: 400 });
    }

    await db
      .update(notifications)
      .set({ isRead: true })
      .where(
        and(eq(notifications.id, notifId), eq(notifications.userId, user.id))
      );

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("PATCH /api/notifications/[id]/read error:", error);
    return NextResponse.json(
      { error: "Не удалось отметить уведомление" },
      { status: 500 }
    );
  }
}
