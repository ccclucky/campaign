import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDbAsync } from "@/db";
import { users, type UserRecord } from "@/db/schema";
import { getAuthSecret, isProduction } from "@/lib/env";
import { AppError } from "@/lib/errors";

export const SESSION_COOKIE_NAME = "bac_session";
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 天

export interface SessionPayload {
  sub: string; // user_id
  username: string;
  exp: number; // unix seconds
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function base64UrlEncode(input: string): string {
  return Buffer.from(input, "utf8").toString("base64url");
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, "base64url").toString("utf8");
}

function signHmac(data: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(data).digest("base64url");
}

export function signSessionToken(payload: SessionPayload): string {
  const secret = getAuthSecret();
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signature = signHmac(encodedPayload, secret);
  return `${encodedPayload}.${signature}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [encodedPayload, signature] = parts;
    if (!encodedPayload || !signature) return null;

    const secret = getAuthSecret();
    const expectedSig = signHmac(encodedPayload, secret);
    const sigBuf = Buffer.from(signature);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length) return null;
    if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

    const parsed = JSON.parse(base64UrlDecode(encodedPayload)) as SessionPayload;
    if (
      typeof parsed.sub !== "string" ||
      typeof parsed.username !== "string" ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }
    const nowSec = Math.floor(Date.now() / 1000);
    if (parsed.exp <= nowSec) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function createSessionCookieHeader(user: Pick<UserRecord, "id" | "username">): {
  name: string;
  value: string;
  httpOnly: true;
  sameSite: "lax";
  secure: boolean;
  path: "/";
  maxAge: number;
} {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const token = signSessionToken({
    sub: user.id,
    username: user.username,
    exp,
  });
  return {
    name: SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    secure: isProduction(),
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}

export function setSessionCookie(
  response: NextResponse,
  user: Pick<UserRecord, "id" | "username">
): void {
  const cookie = createSessionCookieHeader(user);
  response.cookies.set(cookie.name, cookie.value, {
    httpOnly: cookie.httpOnly,
    sameSite: cookie.sameSite,
    secure: cookie.secure,
    path: cookie.path,
    maxAge: cookie.maxAge,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isProduction(),
    path: "/",
    maxAge: 0,
  });
}

function extractCookieToken(request: Request | NextRequest): string | null {
  if ("cookies" in request && typeof request.cookies?.get === "function") {
    const val = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    if (val) return val;
  }
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(";");
  for (const pair of pairs) {
    const idx = pair.indexOf("=");
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    if (key === SESSION_COOKIE_NAME) {
      return decodeURIComponent(pair.slice(idx + 1).trim());
    }
  }
  return null;
}

export async function getSessionUser(
  request: Request | NextRequest
): Promise<UserRecord | null> {
  const token = extractCookieToken(request);
  if (!token) return null;
  const payload = verifySessionToken(token);
  if (!payload) return null;

  const db = await getDbAsync();
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, payload.sub))
    .limit(1);

  return user ?? null;
}

export async function requireAuth(
  request: Request | NextRequest
): Promise<UserRecord> {
  const user = await getSessionUser(request);
  if (!user) {
    throw new AppError(401, "UNAUTHORIZED", "请先登录后再继续操作");
  }
  return user;
}

export function serializeUser(user: UserRecord) {
  return {
    id: user.id,
    username: user.username,
    monthlyQuota: user.monthlyQuota,
    onboardingCompleted: user.onboardingCompleted,
    isGuest: user.isGuest,
    createdAt: user.createdAt.toISOString(),
  };
}
