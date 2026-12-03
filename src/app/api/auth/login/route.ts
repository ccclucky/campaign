import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDbAsync } from "@/db";
import { users } from "@/db/schema";
import {
  hashPassword,
  verifyPassword,
  setSessionCookie,
  serializeUser,
} from "@/lib/auth";
import { AppError, handleRouteError } from "@/lib/errors";

const loginSchema = z.object({
  username: z
    .string()
    .transform((v) => v.trim())
    .pipe(
      z
        .string()
        .min(2, "用户名长度须在 2 到 32 个字符之间")
        .max(32, "用户名长度须在 2 到 32 个字符之间")
    ),
  password: z.string().min(6, "密码长度不能少于 6 个字符"),
});

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object") {
      throw new AppError(422, "VALIDATION_ERROR", "请提供合法的 JSON 请求体");
    }

    const { username, password } = loginSchema.parse(rawBody);
    const db = await getDbAsync();

    const [existing] = await db
      .select()
      .from(users)
      .where(eq(users.username, username))
      .limit(1);

    if (existing) {
      const valid = verifyPassword(password, existing.passwordHash);
      if (!valid) {
        throw new AppError(
          401,
          "INVALID_CREDENTIALS",
          "该用户名已存在，但密码不正确，请重试或点击「一键体验」"
        );
      }

      const response = NextResponse.json({
        user: serializeUser(existing),
        isNewUser: false,
      });
      setSessionCookie(response, existing);
      return response;
    }

    // 自动创建新的独立登录用户（onboarding_completed 默认 false）
    const passwordHash = hashPassword(password);
    let created;
    try {
      [created] = await db
        .insert(users)
        .values({
          username,
          passwordHash,
          monthlyQuota: 300,
          onboardingCompleted: false,
          isGuest: false,
        })
        .returning();
    } catch (insertErr: unknown) {
      const pgCode =
        (insertErr as { code?: string; cause?: { code?: string } })?.code ??
        (insertErr as { cause?: { code?: string } })?.cause?.code;
      if (pgCode === "23505") {
        throw new AppError(
          409,
          "USERNAME_CONFLICT",
          "该用户名刚刚已被注册，请重新输入密码登录"
        );
      }
      throw insertErr;
    }

    const response = NextResponse.json(
      {
        user: serializeUser(created),
        isNewUser: true,
      },
      { status: 201 }
    );
    setSessionCookie(response, created);
    return response;
  } catch (err) {
    return handleRouteError(err);
  }
}
