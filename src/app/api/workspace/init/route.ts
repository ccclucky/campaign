import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, gte, isNull, or, sql } from "drizzle-orm";
import { getDbAsync } from "@/db";
import {
  adAccounts,
  adDrafts,
  adTitlePackages,
  campaigns,
  creativeGroups,
  identities,
  mediaAssets,
  pixels,
  platformDeployments,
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
    const db = await getDbAsync();
    const utcMonthStart = getUtcMonthStart(new Date());

    const [
      accountRows,
      identityRows,
      productRows,
      pixelRows,
      assetRows,
      activeDraftRows,
      templateRows,
      regionPkgRows,
      targetingPkgRows,
      creativePkgRows,
      titlePkgRows,
      existingCampaignRows,
      quotaAggRows,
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
        .from(adDrafts)
        .where(and(eq(adDrafts.userId, user.id), eq(adDrafts.isTemplate, true)))
        .orderBy(desc(adDrafts.updatedAt)),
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
      db
        .select()
        .from(adTitlePackages)
        .where(eq(adTitlePackages.userId, user.id))
        .orderBy(desc(adTitlePackages.updatedAt)),
      db
        .select()
        .from(campaigns)
        .where(eq(campaigns.userId, user.id))
        .orderBy(desc(campaigns.createdAt)),
      db
        .select({
          used: sql<number>`coalesce(sum(${platformDeployments.adCount}), 0)::int`,
        })
        .from(platformDeployments)
        .where(
          and(
            eq(platformDeployments.userId, user.id),
            gte(platformDeployments.deployedAt, utcMonthStart)
          )
        ),
    ]);

    const usedQuota = Number(quotaAggRows[0]?.used ?? 0);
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
        titles: titlePkgRows,
      },
      templates: templateRows.map((t) => ({
        id: t.id,
        name: t.name,
        payload: t.payload,
        createdAt: t.createdAt.toISOString(),
        updatedAt: t.updatedAt.toISOString(),
      })),
      quota: {
        used: usedQuota,
        limit: user.monthlyQuota,
        remaining: Math.max(0, user.monthlyQuota - usedQuota),
        periodStartUtc: utcMonthStart.toISOString(),
      },
      existingCampaigns: existingCampaignRows.map((c) => ({
        id: c.id,
        name: c.name,
        objective: c.objective,
        campaignType: c.campaignType,
        budgetMode: c.budgetMode,
        cboBudgetType: c.cboBudgetType,
        cboBudgetAmount: c.cboBudgetAmount,
      })),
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
