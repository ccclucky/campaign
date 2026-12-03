import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDbAsync } from "@/db";
import { targetingPackages } from "@/db/schema";
import { targetingExtensionsSchema } from "@/contracts/ad-creator";
import { requireAuth } from "@/lib/auth";
import { AppError, handleRouteError } from "@/lib/errors";

const updateTargetingPackageSchema = z.object({
  name: z.string().trim().min(1, "定向包名称不能为空").max(80).optional(),
  gender: z.enum(["all", "male", "female"]).optional(),
  ages: z.array(z.string()).optional(),
  os: z.enum(["all", "ios", "android"]).optional(),
  spendingPower: z.enum(["all", "high"]).optional(),
  interests: z.array(z.string()).optional(),
  extensions: targetingExtensionsSchema.optional(),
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
    const parsed = updateTargetingPackageSchema.parse(rawBody);
    const db = await getDbAsync();

    const updateFields: Record<string, unknown> = {
      updatedAt: new Date(),
    };
    if (parsed.name !== undefined) updateFields.name = parsed.name;
    if (parsed.gender !== undefined) updateFields.gender = parsed.gender;
    if (parsed.ages !== undefined) updateFields.ages = parsed.ages;
    if (parsed.os !== undefined) updateFields.os = parsed.os;
    if (parsed.spendingPower !== undefined)
      updateFields.spendingPower = parsed.spendingPower;
    if (parsed.interests !== undefined) updateFields.interests = parsed.interests;
    if (parsed.extensions !== undefined)
      updateFields.extensions = parsed.extensions;

    const [updated] = await db
      .update(targetingPackages)
      .set(updateFields)
      .where(
        and(
          eq(targetingPackages.id, id),
          eq(targetingPackages.userId, user.id)
        )
      )
      .returning();

    if (!updated) {
      throw new AppError(404, "NOT_FOUND", "定向常用包不存在或无权限修改");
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
      .delete(targetingPackages)
      .where(
        and(
          eq(targetingPackages.id, id),
          eq(targetingPackages.userId, user.id)
        )
      )
      .returning({ id: targetingPackages.id });

    if (deleted.length === 0) {
      throw new AppError(404, "NOT_FOUND", "定向常用包不存在或无权限删除");
    }

    return NextResponse.json({ ok: true, id });
  } catch (err) {
    return handleRouteError(err);
  }
}
