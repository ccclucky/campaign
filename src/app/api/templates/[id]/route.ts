import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDbAsync } from "@/db";
import { adDrafts } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { AppError, handleRouteError } from "@/lib/errors";

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth(request);
    const { id } = await context.params;
    const db = await getDbAsync();

    const deleted = await db
      .delete(adDrafts)
      .where(
        and(
          eq(adDrafts.id, id),
          eq(adDrafts.userId, user.id),
          eq(adDrafts.isTemplate, true)
        )
      )
      .returning({ id: adDrafts.id });

    if (deleted.length === 0) {
      throw new AppError(404, "NOT_FOUND", "模板不存在或无权限删除");
    }

    return NextResponse.json({ ok: true, id });
  } catch (err) {
    return handleRouteError(err);
  }
}
