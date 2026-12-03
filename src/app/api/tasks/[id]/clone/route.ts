import { NextRequest, NextResponse } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDbAsync } from "@/db";
import {
  adDrafts,
  adGroups,
  ads,
  adTasks,
  campaigns,
  platformDeployments,
} from "@/db/schema";
import {
  createDefaultDraftPayload,
  creativeExtensionsSchema,
  targetingExtensionsSchema,
  workspaceDraftPayloadSchema,
  type BiddingTab,
  type CreativeTab,
  type RegionTab,
  type TargetingTab,
} from "@/contracts/ad-creator";
import { requireAuth } from "@/lib/auth";
import { AppError, handleRouteError } from "@/lib/errors";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth(request);
    const { id } = await context.params;
    if (!z.string().uuid().safeParse(id).success) {
      throw new AppError(404, "TASK_NOT_FOUND", "任务不存在或无权访问");
    }

    const db = await getDbAsync();
    const [task] = await db
      .select()
      .from(adTasks)
      .where(and(eq(adTasks.id, id), eq(adTasks.userId, user.id)))
      .limit(1);

    if (!task) {
      throw new AppError(404, "TASK_NOT_FOUND", "任务不存在或无权访问");
    }

    const [taskAdGroups, taskAds, taskDeployments] = await Promise.all([
      db
        .select()
        .from(adGroups)
        .where(and(eq(adGroups.taskId, task.id), eq(adGroups.userId, user.id))),
      db
        .select()
        .from(ads)
        .where(and(eq(ads.taskId, task.id), eq(ads.userId, user.id))),
      db
        .select()
        .from(platformDeployments)
        .where(
          and(
            eq(platformDeployments.taskId, task.id),
            eq(platformDeployments.userId, user.id)
          )
        ),
    ]);

    const relatedCampaignIds = Array.from(
      new Set([
        ...taskAdGroups.map((ag) => ag.campaignId),
        ...(task.targetCampaignId ? [task.targetCampaignId] : []),
      ])
    );

    const relatedCampaigns =
      relatedCampaignIds.length > 0
        ? await db
            .select()
            .from(campaigns)
            .where(
              and(
                eq(campaigns.userId, user.id),
                inArray(campaigns.id, relatedCampaignIds)
              )
            )
        : [];

    const base = createDefaultDraftPayload();
    const firstCampaign = relatedCampaigns[0] ?? null;
    const firstAdGroup = taskAdGroups[0] ?? null;
    const firstAd = taskAds[0] ?? null;

    const tiktokDep = taskDeployments.find((d) => d.platform === "tiktok");
    const metaDep = taskDeployments.find((d) => d.platform === "meta");

    const regionMap = new Map<string, RegionTab>();
    const targetingMap = new Map<string, TargetingTab>();
    const biddingMap = new Map<string, BiddingTab>();

    taskAdGroups.forEach((ag, idx) => {
      const reg = ag.regionSnapshot as Record<string, unknown>;
      const regName = String(reg.name ?? `地区组-${idx + 1}`);
      if (!regionMap.has(regName)) {
        regionMap.set(regName, {
          id: `reg_clone_${regionMap.size + 1}`,
          name: regName,
          mode: reg.mode === "exclude" ? "exclude" : "include",
          countries: Array.isArray(reg.countries)
            ? (reg.countries as string[])
            : base.regions[0].countries,
          languages: Array.isArray(reg.languages)
            ? (reg.languages as string[])
            : ["不限"],
          tags: Array.isArray(reg.tags) ? (reg.tags as string[]) : [],
          sourcePackageId: null,
        });
      }

      const tgt = ag.targetingSnapshot as Record<string, unknown>;
      const tgtName = String(tgt.name ?? `定向包-${idx + 1}`);
      if (!targetingMap.has(tgtName)) {
        targetingMap.set(tgtName, {
          id: `tgt_clone_${targetingMap.size + 1}`,
          name: tgtName,
          gender:
            tgt.gender === "male" || tgt.gender === "female"
              ? tgt.gender
              : "all",
          ages: Array.isArray(tgt.ages)
            ? (tgt.ages as string[])
            : ["18-24", "25-34"],
          os:
            tgt.os === "ios" || tgt.os === "android" ? tgt.os : "all",
          spendingPower: tgt.spendingPower === "high" ? "high" : "all",
          interests: Array.isArray(tgt.interests)
            ? (tgt.interests as string[])
            : [],
          extensions: targetingExtensionsSchema.parse(tgt.extensions ?? {}),
          sourcePackageId: null,
        });
      }

      const bid = ag.biddingSnapshot as Record<string, unknown>;
      const bidName = String(bid.name ?? `出价组-${idx + 1}`);
      if (!biddingMap.has(bidName)) {
        biddingMap.set(bidName, {
          id: `bid_clone_${biddingMap.size + 1}`,
          name: bidName,
          budgetType: bid.budgetType === "lifetime" ? "lifetime" : "daily",
          budgetAmount:
            typeof bid.budgetAmount === "number" && bid.budgetAmount >= 20
              ? bid.budgetAmount
              : 50,
          startTime:
            typeof bid.startTime === "string" && bid.startTime
              ? bid.startTime
              : base.biddings[0].startTime,
          endTime: typeof bid.endTime === "string" ? bid.endTime : null,
          optimizationGoal:
            bid.optimizationGoal === "click" ||
            bid.optimizationGoal === "lp_view" ||
            bid.optimizationGoal === "conversion"
              ? bid.optimizationGoal
              : "conversion",
          bidStrategy:
            bid.bidStrategy === "max_delivery" ? "max_delivery" : "cost_cap",
          bidAmount:
            typeof bid.bidAmount === "number" && bid.bidAmount > 0
              ? bid.bidAmount
              : 0.5,
          pacing: bid.pacing === "accelerated" ? "accelerated" : "standard",
        });
      }
    });

    const creativeMap = new Map<string, CreativeTab>();
    taskAds.forEach((ad, idx) => {
      const cre = ad.creativeSnapshot as Record<string, unknown>;
      const creName = String(cre.name ?? `创意组-${idx + 1}`);
      if (!creativeMap.has(creName)) {
        creativeMap.set(creName, {
          id: `cre_clone_${creativeMap.size + 1}`,
          name: creName,
          assetIds: Array.isArray(cre.assetIds)
            ? (cre.assetIds as string[])
            : [],
          adTexts: Array.isArray(cre.adTexts)
            ? (cre.adTexts as string[])
            : [""],
          landingPageType:
            cre.landingPageType === "app_store" ? "app_store" : "web",
          landingPageUrl:
            typeof cre.landingPageUrl === "string" ? cre.landingPageUrl : "",
          cta:
            cre.cta === "立即购买" ||
            cre.cta === "立即下载" ||
            cre.cta === "了解更多"
              ? cre.cta
              : "查看详情",
          extensions: creativeExtensionsSchema.parse(cre.extensions ?? {}),
          sourcePackageId: null,
        });
      }
    });

    const placementSnap = (firstAdGroup?.placementSnapshot ?? {}) as Record<
      string,
      unknown
    >;
    const trackingSnap = (firstAd?.trackingSnapshot ?? {}) as Record<
      string,
      unknown
    >;

    const reconstructed = workspaceDraftPayloadSchema.parse({
      ...base,
      entry: {
        mode: task.mode === "append" ? "append" : "create",
        targetCampaignId:
          task.mode === "append" ? task.targetCampaignId : null,
        targetCampaignSnapshot:
          task.mode === "append" && firstCampaign
            ? {
                id: firstCampaign.id,
                name: firstCampaign.name,
                objective: firstCampaign.objective,
                campaignType: firstCampaign.campaignType,
                budgetMode: firstCampaign.budgetMode,
                cboBudgetType: firstCampaign.cboBudgetType,
                cboBudgetAmount: firstCampaign.cboBudgetAmount,
              }
            : null,
        campaignType: firstCampaign?.campaignType ?? "manual",
      },
      basic: {
        ...base.basic,
        platforms: task.platforms,
        channelBindings: {
          tiktok: tiktokDep
            ? {
                adAccountId: tiktokDep.adAccountId,
                identityId: tiktokDep.identityId,
                pixelId: tiktokDep.pixelId ?? null,
              }
            : base.basic.channelBindings.tiktok,
          meta: metaDep
            ? {
                adAccountId: metaDep.adAccountId,
                identityId: metaDep.identityId,
                pixelId: metaDep.pixelId ?? null,
              }
            : base.basic.channelBindings.meta,
        },
        objective: firstCampaign?.objective ?? base.basic.objective,
        clickTrackingUrl:
          typeof trackingSnap.clickTrackingUrl === "string"
            ? trackingSnap.clickTrackingUrl
            : "",
      },
      campaign: {
        ...base.campaign,
        budgetMode: firstCampaign?.budgetMode ?? base.campaign.budgetMode,
        cboBudgetType:
          firstCampaign?.cboBudgetType === "lifetime" ? "lifetime" : "daily",
        cboBudgetAmount:
          typeof firstCampaign?.cboBudgetAmount === "number" &&
          firstCampaign.cboBudgetAmount >= 20
            ? firstCampaign.cboBudgetAmount
            : base.campaign.cboBudgetAmount,
      },
      placement: {
        type:
          placementSnap.type === "tiktok_only" ||
          placementSnap.type === "tiktok_pangle"
            ? placementSnap.type
            : "auto",
        pangleBlockList:
          typeof placementSnap.pangleBlockList === "string"
            ? placementSnap.pangleBlockList
            : "none",
        searchAdsEnabled:
          typeof placementSnap.searchAdsEnabled === "boolean"
            ? placementSnap.searchAdsEnabled
            : true,
        commentsEnabled:
          typeof placementSnap.commentsEnabled === "boolean"
            ? placementSnap.commentsEnabled
            : true,
        videoDownloadEnabled:
          typeof placementSnap.videoDownloadEnabled === "boolean"
            ? placementSnap.videoDownloadEnabled
            : false,
        videoSharingEnabled:
          typeof placementSnap.videoSharingEnabled === "boolean"
            ? placementSnap.videoSharingEnabled
            : true,
      },
      regions: regionMap.size > 0 ? Array.from(regionMap.values()) : base.regions,
      targetings:
        targetingMap.size > 0
          ? Array.from(targetingMap.values())
          : base.targetings,
      biddings:
        biddingMap.size > 0 ? Array.from(biddingMap.values()) : base.biddings,
      creatives:
        creativeMap.size > 0
          ? Array.from(creativeMap.values())
          : base.creatives,
      splitRules: task.splitRules,
    });

    const [existingDraft] = await db
      .select()
      .from(adDrafts)
      .where(and(eq(adDrafts.userId, user.id), eq(adDrafts.isActive, true)))
      .limit(1);

    if (existingDraft) {
      const [updated] = await db
        .update(adDrafts)
        .set({
          payload: reconstructed,
          name: `复制任务_${id.slice(0, 8)}`,
          version: existingDraft.version + 1,
          updatedAt: new Date(),
        })
        .where(eq(adDrafts.id, existingDraft.id))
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
        name: `复制任务_${id.slice(0, 8)}`,
        isActive: true,
        isTemplate: false,
        payload: reconstructed,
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
