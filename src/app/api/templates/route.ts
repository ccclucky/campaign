import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDbAsync } from "@/db";
import { adDrafts } from "@/db/schema";
import { workspaceDraftPayloadSchema } from "@/contracts/ad-creator";
import { requireAuth } from "@/lib/auth";
import { AppError, handleRouteError } from "@/lib/errors";

const createTemplateSchema = z.object({
  name: z.string().trim().min(1, "模板名称不能为空").max(80),
  payload: workspaceDraftPayloadSchema,
});

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    const db = await getDbAsync();
    const rows = await db
      .select()
      .from(adDrafts)
      .where(and(eq(adDrafts.userId, user.id), eq(adDrafts.isTemplate, true)))
      .orderBy(desc(adDrafts.updatedAt));

    return NextResponse.json({
      items: rows.map((row) => ({
        id: row.id,
        name: row.name,
        payload: row.payload,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      })),
    });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object") {
      throw new AppError(422, "VALIDATION_ERROR", "请求体格式不正确");
    }
    const parsed = createTemplateSchema.parse(rawBody);
    const db = await getDbAsync();

    const [created] = await db
      .insert(adDrafts)
      .values({
        userId: user.id,
        name: parsed.name,
        isActive: false,
        isTemplate: true,
        payload: parsed.payload,
        version: 1,
      })
      .returning();

    return NextResponse.json(
      {
        item: {
          id: created.id,
          name: created.name,
          payload: created.payload,
          createdAt: created.createdAt.toISOString(),
          updatedAt: created.updatedAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return handleRouteError(err);
  }
}
