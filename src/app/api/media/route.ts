import { NextRequest, NextResponse } from "next/server";
import { eq, isNull, or } from "drizzle-orm";
import { getDbAsync } from "@/db";
import { mediaAssets } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { handleRouteError } from "@/lib/errors";

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    const db = await getDbAsync();

    const rows = await db
      .select()
      .from(mediaAssets)
      .where(or(isNull(mediaAssets.userId), eq(mediaAssets.userId, user.id)));

    return NextResponse.json({
      mediaAssets: rows,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
