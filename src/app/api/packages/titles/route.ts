import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDbAsync } from "@/db";
import { adTitlePackages } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { AppError, handleRouteError } from "@/lib/errors";

const createTitlePackageSchema = z.object({
  name: z.string().trim().min(1, "标题包名称不能为空").max(80),
  titles: z
    .array(z.string().trim().min(1, "文案不能为空"))
    .min(1, "至少包含一条广告文案")
    .max(20, "单个标题包最多包含 20 条文案"),
});

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    const db = await getDbAsync();
    const rows = await db
      .select()
      .from(adTitlePackages)
      .where(eq(adTitlePackages.userId, user.id))
      .orderBy(desc(adTitlePackages.updatedAt));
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
    const parsed = createTitlePackageSchema.parse(rawBody);
    const db = await getDbAsync();
    const [created] = await db
      .insert(adTitlePackages)
      .values({
        userId: user.id,
        name: parsed.name,
        titles: parsed.titles,
      })
      .returning();

    return NextResponse.json({ item: created }, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
}
