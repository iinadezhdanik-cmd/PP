import crypto from "crypto";
import bcrypt from "bcryptjs";
import { cookies, headers } from "next/headers";

async function isHttpsRequest(): Promise<boolean> {
  const h = await headers();
  const proto = h.get("x-forwarded-proto") || "";
  return proto.split(",")[0]?.trim() === "https";
}
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users, type UserRow } from "@/db/schema";
import { DEMO_USER_EMAIL, ensureSeedData } from "./ensure-seed";

const SESSION_COOKIE = "tarelka_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

function getSecret(): string {
  const fromEnv = process.env.SESSION_SECRET || process.env.AUTH_SECRET || process.env.DATABASE_URL;
  return crypto
    .createHash("sha256")
    .update(fromEnv || "tarelka-harvard-plate-local-secret-key")
    .digest("hex");
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

function signToken(payload: { uid: number; exp: number }): string {
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
}

function verifyToken(token: string): { uid: number; exp: number } | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expected = crypto
    .createHmac("sha256", getSecret())
    .update(data)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as {
      uid?: unknown;
      exp?: unknown;
    };
    if (typeof parsed.uid !== "number" || typeof parsed.exp !== "number") {
      return null;
    }
    if (Date.now() / 1000 > parsed.exp) return null;
    return { uid: parsed.uid, exp: parsed.exp };
  } catch {
    return null;
  }
}

export async function setSessionCookie(userId: number): Promise<void> {
  const [store, secure] = await Promise.all([cookies(), isHttpsRequest()]);
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const token = signToken({ uid: userId, exp });
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function setLoggedOutCookie(): Promise<void> {
  const [store, secure] = await Promise.all([cookies(), isHttpsRequest()]);
  store.set(SESSION_COOKIE, "logged_out", {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export async function getActiveUser(): Promise<UserRow | null> {
  await ensureSeedData();
  const store = await cookies();
  const raw = store.get(SESSION_COOKIE)?.value;

  if (raw === "logged_out") {
    return null;
  }

  if (raw) {
    const payload = verifyToken(raw);
    if (payload) {
      const [found] = await db
        .select()
        .from(users)
        .where(eq(users.id, payload.uid))
        .limit(1);
      if (found) return found;
    }
  }

  // Default seamless demo mode on initial visit
  const [demo] = await db
    .select()
    .from(users)
    .where(eq(users.email, DEMO_USER_EMAIL))
    .limit(1);

  return demo ?? null;
}

export function sanitizeUser(user: UserRow) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    isDemo: user.isDemo,
    gender: user.gender,
    age: user.age,
    heightCm: user.heightCm,
    startWeightKg: user.startWeightKg,
    currentWeightKg: user.currentWeightKg,
    targetWeightKg: user.targetWeightKg,
    activityLevel: user.activityLevel,
    goal: user.goal,
    targetWaterGlasses: user.targetWaterGlasses,
    onboardingCompleted: user.onboardingCompleted,
  };
}
