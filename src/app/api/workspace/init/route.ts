import { NextRequest, NextResponse } from "next/server";
import { eq, isNull, or } from "drizzle-orm";
import { getDb } from "@/db";
import {
  adAccounts,
  identities,
  products,
  pixels,
  mediaAssets,
} from "@/db/schema";
import { requireAuth, serializeUser } from "@/lib/auth";
import { isBlobConfigured } from "@/lib/env";
import { handleRouteError } from "@/lib/errors";
import { getUtcMonthStart } from "@/lib/quota";

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    const db = getDb();

    const [
      accountRows,
      identityRows,
      productRows,
      pixelRows,
      assetRows,
    ] = await Promise.all([
      db.select().from(adAccounts),
      db.select().from(identities),
      db.select().from(products),
      db.select().from(pixels),
      db
        .select()
        .from(mediaAssets)
        .where(
          or(isNull(mediaAssets.userId), eq(mediaAssets.userId, user.id))
        ),
    ]);

    const utcMonthStart = getUtcMonthStart(new Date());

    return NextResponse.json({
      user: serializeUser(user),
      masterData: {
        adAccounts: accountRows,
        identities: identityRows,
        products: productRows,
        pixels: pixelRows,
        mediaAssets: assetRows,
      },
      quota: {
        used: 0,
        limit: user.monthlyQuota,
        remaining: user.monthlyQuota,
        periodStartUtc: utcMonthStart.toISOString(),
      },
      existingCampaigns: [],
      activeDraft: null,
      features: {
        blobUploadEnabled: isBlobConfigured(),
      },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
