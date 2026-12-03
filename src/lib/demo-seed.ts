import { and, eq } from "drizzle-orm";
import { getDbAsync } from "@/db";
import {
  adDrafts,
  creativeGroups,
  regionGroups,
  targetingPackages,
} from "@/db/schema";
import { createDemoDraftPayload } from "@/contracts/ad-creator";

export interface DemoImportSummary {
  regionGroups: number;
  targetingPackages: number;
  biddingTabs: number;
  creativeGroups: number;
  estimatedAdGroups: number;
  presetConfig: {
    dimensions: {
      regions: number;
      targetings: number;
      biddings: number;
      creatives: number;
    };
  };
}

/**
 * 为新登录用户或「一键体验」访客写入一套 2×2×1×2 演示常用包与活跃工作草稿。
 */
export async function importDemoDataForUser(
  userId: string
): Promise<DemoImportSummary> {
  const db = await getDbAsync();
  const demoPayload = createDemoDraftPayload();

  // 写入常用包
  await db.insert(regionGroups).values(
    demoPayload.regions.map((r) => ({
      userId,
      name: r.name,
      countries: r.countries,
      languages: r.languages,
    }))
  );

  await db.insert(targetingPackages).values(
    demoPayload.targetings.map((t) => ({
      userId,
      name: t.name,
      gender: t.gender,
      ages: t.ages,
      os: t.os,
      spendingPower: t.spendingPower,
      interests: t.interests,
      extensions: t.extensions,
    }))
  );

  await db.insert(creativeGroups).values(
    demoPayload.creatives.map((c) => ({
      userId,
      name: c.name,
      assetIds: c.assetIds,
      adTexts: c.adTexts,
      landingPageType: c.landingPageType,
      landingPageUrl: c.landingPageUrl,
      cta: c.cta,
      extensions: c.extensions,
    }))
  );

  // 写入或更新当前活跃草稿
  const [existing] = await db
    .select()
    .from(adDrafts)
    .where(and(eq(adDrafts.userId, userId), eq(adDrafts.isActive, true)))
    .limit(1);

  if (existing) {
    await db
      .update(adDrafts)
      .set({
        payload: demoPayload,
        version: existing.version + 1,
        updatedAt: new Date(),
      })
      .where(eq(adDrafts.id, existing.id));
  } else {
    await db.insert(adDrafts).values({
      userId,
      name: "演示工作草稿 (2×2×1×2)",
      isActive: true,
      isTemplate: false,
      payload: demoPayload,
      version: 1,
    });
  }

  return {
    regionGroups: demoPayload.regions.length,
    targetingPackages: demoPayload.targetings.length,
    biddingTabs: demoPayload.biddings.length,
    creativeGroups: demoPayload.creatives.length,
    estimatedAdGroups:
      demoPayload.regions.length *
      demoPayload.targetings.length *
      demoPayload.biddings.length *
      demoPayload.creatives.length,
    presetConfig: {
      dimensions: {
        regions: demoPayload.regions.length,
        targetings: demoPayload.targetings.length,
        biddings: demoPayload.biddings.length,
        creatives: demoPayload.creatives.length,
      },
    },
  };
}
