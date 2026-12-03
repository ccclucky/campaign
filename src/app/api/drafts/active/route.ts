import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDbAsync } from "@/db";
import { adDrafts } from "@/db/schema";
import { workspaceDraftPayloadSchema } from "@/contracts/ad-creator";
import { requireAuth } from "@/lib/auth";
import { AppError, handleRouteError } from "@/lib/errors";

const saveActiveDraftSchema = z.object({
  version: z.number().int().positive().nullable().optional(),
  name: z.string().min(1).max(100).optional(),
  payload: workspaceDraftPayloadSchema,
});

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    const db = await getDbAsync();

    const [draft] = await db
      .select()
      .from(adDrafts)
      .where(and(eq(adDrafts.userId, user.id), eq(adDrafts.isActive, true)))
      .limit(1);

    return NextResponse.json({
      draft: draft
        ? {
            id: draft.id,
            name: draft.name,
            version: draft.version,
            payload: draft.payload,
            updatedAt: draft.updatedAt.toISOString(),
          }
        : null,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object") {
      throw new AppError(422, "VALIDATION_ERROR", "草稿请求体格式不正确");
    }

    const parsed = saveActiveDraftSchema.parse(rawBody);
    const db = await getDbAsync();

    const [existing] = await db
      .select()
      .from(adDrafts)
      .where(and(eq(adDrafts.userId, user.id), eq(adDrafts.isActive, true)))
      .limit(1);

    if (!existing) {
      const [created] = await db
        .insert(adDrafts)
        .values({
          userId: user.id,
          name: parsed.name ?? "当前工作草稿",
          isActive: true,
          isTemplate: false,
          payload: parsed.payload,
          version: 1,
        })
        .returning();

      return NextResponse.json(
        {
          draft: {
            id: created.id,
            name: created.name,
            version: created.version,
            payload: created.payload,
            updatedAt: created.updatedAt.toISOString(),
          },
        },
        { status: 201 }
      );
    }

    if (parsed.version === undefined || parsed.version === null) {
      throw new AppError(
        409,
        "DRAFT_VERSION_CONFLICT",
        "服务端已存在更新的活跃草稿，请先同步最新草稿",
        {
          latestDraft: {
            id: existing.id,
            name: existing.name,
            version: existing.version,
            payload: existing.payload,
            updatedAt: existing.updatedAt.toISOString(),
          },
        }
      );
    }

    const [updated] = await db
      .update(adDrafts)
      .set({
        payload: parsed.payload,
        name: parsed.name ?? existing.name,
        version: existing.version + 1,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(adDrafts.id, existing.id),
          eq(adDrafts.userId, user.id),
          eq(adDrafts.version, parsed.version)
        )
      )
      .returning();

    if (!updated) {
      const [latest] = await db
        .select()
        .from(adDrafts)
        .where(and(eq(adDrafts.userId, user.id), eq(adDrafts.isActive, true)))
        .limit(1);

      throw new AppError(
        409,
        "DRAFT_VERSION_CONFLICT",
        "检测到草稿在其他终端或标签页被更新，请同步最新版本后再继续编辑",
        {
          latestDraft: latest
            ? {
                id: latest.id,
                name: latest.name,
                version: latest.version,
                payload: latest.payload,
                updatedAt: latest.updatedAt.toISOString(),
              }
            : null,
        }
      );
    }

    return NextResponse.json({
      draft: {
        id: updated.id,
        name: updated.name,
        version: updated.version,
        payload: updated.payload,
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
