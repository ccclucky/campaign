import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDbAsync } from "@/db";
import { regionGroups } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { AppError, handleRouteError } from "@/lib/errors";

const createRegionPackageSchema = z.object({
  name: z.string().trim().min(1, "地区组名称不能为空").max(80),
  countries: z.array(z.string().min(1)).min(1, "至少选择一个投放国家或地区"),
  languages: z.array(z.string().min(1)).default(["不限"]),
});

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    const db = await getDbAsync();
    const rows = await db
      .select()
      .from(regionGroups)
      .where(eq(regionGroups.userId, user.id))
      .orderBy(desc(regionGroups.updatedAt));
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
    const parsed = createRegionPackageSchema.parse(rawBody);
    const db = await getDbAsync();
    const [created] = await db
      .insert(regionGroups)
      .values({
        userId: user.id,
        name: parsed.name,
        countries: parsed.countries,
        languages: parsed.languages,
      })
      .returning();

    return NextResponse.json({ item: created }, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
}
