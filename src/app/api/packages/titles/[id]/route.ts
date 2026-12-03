import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDbAsync } from "@/db";
import { adTitlePackages } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { AppError, handleRouteError } from "@/lib/errors";

const updateTitlePackageSchema = z.object({
  name: z.string().trim().min(1, "标题包名称不能为空").max(80).optional(),
  titles: z
    .array(z.string().trim().min(1, "文案不能为空"))
    .min(1, "至少包含一条广告文案")
    .max(20)
    .optional(),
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
    const parsed = updateTitlePackageSchema.parse(rawBody);
    const db = await getDbAsync();

    const updateFields: Record<string, unknown> = {
      updatedAt: new Date(),
    };
    if (parsed.name !== undefined) updateFields.name = parsed.name;
    if (parsed.titles !== undefined) updateFields.titles = parsed.titles;

    const [updated] = await db
      .update(adTitlePackages)
      .set(updateFields)
      .where(
        and(eq(adTitlePackages.id, id), eq(adTitlePackages.userId, user.id))
      )
      .returning();

    if (!updated) {
      throw new AppError(404, "NOT_FOUND", "标题包不存在或无权限修改");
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
      .delete(adTitlePackages)
      .where(
        and(eq(adTitlePackages.id, id), eq(adTitlePackages.userId, user.id))
      )
      .returning({ id: adTitlePackages.id });

    if (deleted.length === 0) {
      throw new AppError(404, "NOT_FOUND", "标题包不存在或无权限删除");
    }

    return NextResponse.json({ ok: true, id });
  } catch (err) {
    return handleRouteError(err);
  }
}
