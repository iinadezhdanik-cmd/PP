import { NextResponse } from "next/server";
import { getActiveUser } from "@/lib/auth";
import { getTodayISO, isValidDateISO } from "@/lib/date";
import { getDayDashboardPayload } from "@/lib/day-data";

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
    return NextResponse.json({
      date: payload.date,
      remaining: payload.summaryAll.remaining,
      balanceScore: payload.summaryAll.balanceScore,
      recommendations: payload.recommendations,
    });
  } catch (error) {
    console.error("GET /api/recommendations error:", error);
    return NextResponse.json(
      { error: "Не удалось рассчитать подсказки" },
      { status: 500 }
    );
  }
}
