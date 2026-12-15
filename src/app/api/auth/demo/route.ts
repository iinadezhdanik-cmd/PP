import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { clearSessionCookie, sanitizeUser, setSessionCookie } from "@/lib/auth";
import { DEMO_USER_EMAIL, ensureSeedData, resetDemoProfile } from "@/lib/ensure-seed";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const shouldReset = Boolean(body?.reset);

    if (shouldReset) {
      const demoId = await resetDemoProfile();
      await setSessionCookie(demoId);
      const [demo] = await db
        .select()
        .from(users)
        .where(eq(users.id, demoId))
        .limit(1);
      return NextResponse.json({ user: demo ? sanitizeUser(demo) : null, reset: true });
    }

    await ensureSeedData();
    await clearSessionCookie();
    const [demo] = await db
      .select()
      .from(users)
      .where(eq(users.email, DEMO_USER_EMAIL))
      .limit(1);

    if (demo) {
      await setSessionCookie(demo.id);
    }

    return NextResponse.json({ user: demo ? sanitizeUser(demo) : null });
  } catch (error) {
    console.error("Demo auth error:", error);
    return NextResponse.json(
      { error: "Не удалось открыть демо-профиль" },
      { status: 500 }
    );
  }
}
