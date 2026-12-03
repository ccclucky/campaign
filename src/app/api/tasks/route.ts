import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { getDbAsync } from "@/db";
import { adTasks } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { handleRouteError } from "@/lib/errors";

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    const db = await getDbAsync();

    const rows = await db
      .select()
      .from(adTasks)
      .where(eq(adTasks.userId, user.id))
      .orderBy(desc(adTasks.createdAt));

    return NextResponse.json({
      tasks: rows.map((t) => ({
        ...t,
        createdAt: t.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
