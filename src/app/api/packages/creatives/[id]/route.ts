import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDbAsync } from "@/db";
import { creativeGroups } from "@/db/schema";
import { creativeExtensionsSchema, ctaSchema } from "@/contracts/ad-creator";
import { requireAuth } from "@/lib/auth";
import { AppError, handleRouteError } from "@/lib/errors";

const updateCreativePackageSchema = z.object({
  name: z.string().trim().min(1, "创意组名称不能为空").max(80).optional(),
  assetIds: z.array(z.string().min(1)).min(1).max(50).optional(),
  adTexts: z.array(z.string().trim().min(1)).min(1).max(5).optional(),
  landingPageType: z.enum(["web", "app_store"]).optional(),
  landingPageUrl: z.string().trim().min(1).optional(),
  cta: ctaSchema.optional(),
  extensions: creativeExtensionsSchema.optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth(request);
    const { id } = await context.params;
    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object") {
      throw new AppError(422, "VALIDATION_ERROR", "请求体格式不正确");
    }
    const parsed = updateCreativePackageSchema.parse(rawBody);
    const db = await getDbAsync();

    const updateFields: Record<string, unknown> = {
      updatedAt: new Date(),
    };
    if (parsed.name !== undefined) updateFields.name = parsed.name;
    if (parsed.assetIds !== undefined) updateFields.assetIds = parsed.assetIds;
    if (parsed.adTexts !== undefined) updateFields.adTexts = parsed.adTexts;
    if (parsed.landingPageType !== undefined)
      updateFields.landingPageType = parsed.landingPageType;
    if (parsed.landingPageUrl !== undefined)
      updateFields.landingPageUrl = parsed.landingPageUrl;
    if (parsed.cta !== undefined) updateFields.cta = parsed.cta;
    if (parsed.extensions !== undefined)
      updateFields.extensions = parsed.extensions;

    const [updated] = await db
      .update(creativeGroups)
      .set(updateFields)
      .where(
        and(eq(creativeGroups.id, id), eq(creativeGroups.userId, user.id))
      )
      .returning();

    if (!updated) {
      throw new AppError(404, "NOT_FOUND", "创意组常用包不存在或无权限修改");
    }

    return NextResponse.json({ item: updated });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth(request);
    const { id } = await context.params;
    const db = await getDbAsync();

    const deleted = await db
      .delete(creativeGroups)
      .where(
        and(eq(creativeGroups.id, id), eq(creativeGroups.userId, user.id))
      )
      .returning({ id: creativeGroups.id });

    if (deleted.length === 0) {
      throw new AppError(404, "NOT_FOUND", "创意组常用包不存在或无权限删除");
    }

    return NextResponse.json({ ok: true, id });
  } catch (err) {
    return handleRouteError(err);
  }
}
