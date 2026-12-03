import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDbAsync } from "@/db";
import { creativeGroups } from "@/db/schema";
import {
  creativeExtensionsSchema,
  ctaSchema,
} from "@/contracts/ad-creator";
import { requireAuth } from "@/lib/auth";
import { AppError, handleRouteError } from "@/lib/errors";

const createCreativePackageSchema = z.object({
  name: z.string().trim().min(1, "创意组名称不能为空").max(80),
  assetIds: z.array(z.string().min(1)).min(1, "至少关联一个素材").max(50),
  adTexts: z
    .array(z.string().trim().min(1))
    .min(1, "至少包含一条非空广告文案")
    .max(5),
  landingPageType: z.enum(["web", "app_store"]).default("web"),
  landingPageUrl: z.string().trim().min(1, "目标页 URL 不能为空"),
  cta: ctaSchema.default("查看详情"),
  extensions: creativeExtensionsSchema.default({}),
});

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    const db = await getDbAsync();
    const rows = await db
      .select()
      .from(creativeGroups)
      .where(eq(creativeGroups.userId, user.id))
      .orderBy(desc(creativeGroups.updatedAt));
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
    const parsed = createCreativePackageSchema.parse(rawBody);
    const db = await getDbAsync();
    const [created] = await db
      .insert(creativeGroups)
      .values({
        userId: user.id,
        name: parsed.name,
        assetIds: parsed.assetIds,
        adTexts: parsed.adTexts,
        landingPageType: parsed.landingPageType,
        landingPageUrl: parsed.landingPageUrl,
        cta: parsed.cta,
        extensions: parsed.extensions,
      })
      .returning();

    return NextResponse.json({ item: created }, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
}
