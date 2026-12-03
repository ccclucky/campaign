import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDbAsync } from "@/db";
import { mediaAssets } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { AppError, handleRouteError } from "@/lib/errors";
import { deleteLocalMediaFile } from "@/lib/media-storage";

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth(request);
    const { id } = await context.params;
    const db = await getDbAsync();

    const [asset] = await db
      .select()
      .from(mediaAssets)
      .where(eq(mediaAssets.id, id))
      .limit(1);

    if (!asset) {
      throw new AppError(404, "NOT_FOUND", "素材不存在");
    }

    if (asset.userId === null) {
      throw new AppError(
        403,
        "PRESET_ASSET_PROTECTED",
        "系统预置素材不可删除"
      );
    }

    if (asset.userId !== user.id) {
      throw new AppError(403, "FORBIDDEN", "无权限删除其他用户的素材");
    }

    deleteLocalMediaFile(user.id, asset.id);

    await db
      .delete(mediaAssets)
      .where(and(eq(mediaAssets.id, id), eq(mediaAssets.userId, user.id)));

    return NextResponse.json({ ok: true, id });
  } catch (err) {
    return handleRouteError(err);
  }
}
