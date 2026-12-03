import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, isNull, or } from "drizzle-orm";
import { getDb } from "@/db";
import {
  adAccounts,
  adDrafts,
  creativeGroups,
  identities,
  mediaAssets,
  pixels,
  products,
  regionGroups,
  targetingPackages,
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
      activeDraftRows,
      regionPkgRows,
      targetingPkgRows,
      creativePkgRows,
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
      db
        .select()
        .from(adDrafts)
        .where(and(eq(adDrafts.userId, user.id), eq(adDrafts.isActive, true)))
        .limit(1),
      db
        .select()
        .from(regionGroups)
        .where(eq(regionGroups.userId, user.id))
        .orderBy(desc(regionGroups.updatedAt)),
      db
        .select()
        .from(targetingPackages)
        .where(eq(targetingPackages.userId, user.id))
        .orderBy(desc(targetingPackages.updatedAt)),
      db
        .select()
        .from(creativeGroups)
        .where(eq(creativeGroups.userId, user.id))
        .orderBy(desc(creativeGroups.updatedAt)),
    ]);

    const utcMonthStart = getUtcMonthStart(new Date());
    const activeDraft = activeDraftRows[0] ?? null;

    return NextResponse.json({
      user: serializeUser(user),
      masterData: {
        adAccounts: accountRows,
        identities: identityRows,
        products: productRows,
        pixels: pixelRows,
        mediaAssets: assetRows,
      },
      packages: {
        regions: regionPkgRows,
        targetings: targetingPkgRows,
        creatives: creativePkgRows,
      },
      quota: {
        used: 0,
        limit: user.monthlyQuota,
        remaining: user.monthlyQuota,
        periodStartUtc: utcMonthStart.toISOString(),
      },
      existingCampaigns: [],
      activeDraft: activeDraft
        ? {
            id: activeDraft.id,
            name: activeDraft.name,
            version: activeDraft.version,
            payload: activeDraft.payload,
            updatedAt: activeDraft.updatedAt.toISOString(),
          }
        : null,
      features: {
        blobUploadEnabled: isBlobConfigured(),
      },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
