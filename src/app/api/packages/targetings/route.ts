import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDbAsync } from "@/db";
import { targetingPackages } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { AppError, handleRouteError } from "@/lib/errors";

import { targetingExtensionsSchema } from "@/contracts/ad-creator";

const createTargetingPackageSchema = z.object({
  name: z.string().trim().min(1, "定向包名称不能为空").max(80),
  gender: z.enum(["all", "male", "female"]).default("all"),
  ages: z.array(z.string()).default(["18-24", "25-34"]),
  os: z.enum(["all", "ios", "android"]).default("all"),
  spendingPower: z.enum(["all", "high"]).default("all"),
  interests: z.array(z.string()).default([]),
  extensions: targetingExtensionsSchema.default({}),
});

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    const db = await getDbAsync();
    const rows = await db
      .select()
      .from(targetingPackages)
      .where(eq(targetingPackages.userId, user.id))
      .orderBy(desc(targetingPackages.updatedAt));
    return NextResponse.json({ items: rows });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object") {
      throw new AppError(422, "VALIDATION_ERROR", "请求体格式不正确");
    }
    const parsed = createTargetingPackageSchema.parse(rawBody);
    const db = await getDbAsync();
    const [created] = await db
      .insert(targetingPackages)
      .values({
        userId: user.id,
        name: parsed.name,
        gender: parsed.gender,
        ages: parsed.ages,
        os: parsed.os,
        spendingPower: parsed.spendingPower,
        interests: parsed.interests,
        extensions: parsed.extensions,
      })
      .returning();

    return NextResponse.json({ item: created }, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
}
