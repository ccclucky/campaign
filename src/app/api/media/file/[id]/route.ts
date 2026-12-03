import fs from "node:fs";
import { NextRequest, NextResponse } from "next/server";
import { and, eq, isNull, or } from "drizzle-orm";
import { getDbAsync } from "@/db";
import { mediaAssets } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { AppError, handleRouteError } from "@/lib/errors";
import { findLocalMediaFile } from "@/lib/media-storage";

export async function GET(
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
      .where(
        and(
          eq(mediaAssets.id, id),
          or(isNull(mediaAssets.userId), eq(mediaAssets.userId, user.id))
        )
      )
      .limit(1);

    if (!asset || !asset.userId) {
      throw new AppError(404, "NOT_FOUND", "媒体文件不存在");
    }

    const found = findLocalMediaFile(asset.userId, asset.id);
    if (!found) {
      throw new AppError(404, "NOT_FOUND", "本地媒体文件未找到");
    }

    const data = fs.readFileSync(found.filePath);
    return new NextResponse(new Uint8Array(data), {
      status: 200,
      headers: {
        "Content-Type": found.mimeType,
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
