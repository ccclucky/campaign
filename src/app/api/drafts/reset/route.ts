import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDbAsync } from "@/db";
import { adDrafts } from "@/db/schema";
import { createDefaultDraftPayload } from "@/contracts/ad-creator";
import { requireAuth } from "@/lib/auth";
import { handleRouteError } from "@/lib/errors";

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    const db = await getDbAsync();
    const freshPayload = createDefaultDraftPayload();

    const [existing] = await db
      .select()
      .from(adDrafts)
      .where(and(eq(adDrafts.userId, user.id), eq(adDrafts.isActive, true)))
      .limit(1);

    if (existing) {
      const [updated] = await db
        .update(adDrafts)
        .set({
          payload: freshPayload,
          version: existing.version + 1,
          updatedAt: new Date(),
        })
        .where(eq(adDrafts.id, existing.id))
        .returning();

      return NextResponse.json({
        draft: {
          id: updated.id,
          name: updated.name,
          version: updated.version,
          payload: updated.payload,
          updatedAt: updated.updatedAt.toISOString(),
        },
      });
    }

    const [created] = await db
      .insert(adDrafts)
      .values({
        userId: user.id,
        name: "当前工作草稿",
        isActive: true,
        isTemplate: false,
        payload: freshPayload,
        version: 1,
      })
      .returning();

    return NextResponse.json({
      draft: {
        id: created.id,
        name: created.name,
        version: created.version,
        payload: created.payload,
        updatedAt: created.updatedAt.toISOString(),
      },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
