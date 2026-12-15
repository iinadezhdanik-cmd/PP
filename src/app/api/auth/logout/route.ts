import { NextResponse } from "next/server";
import { setLoggedOutCookie } from "@/lib/auth";

export async function POST() {
  await setLoggedOutCookie();
  return NextResponse.json({ ok: true });
}
