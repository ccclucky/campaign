import { NextRequest, NextResponse } from "next/server";
import { and, eq, gte, isNull, or, sql } from "drizzle-orm";
import { z } from "zod";
import { getDbAsync, withTransaction } from "@/db";
import {
  adGroups,
  ads,
  adTasks,
  campaigns,
  mediaAssets,
  platformDeployments,
  users,
} from "@/db/schema";
import {
  workspaceDraftPayloadSchema,
  type Platform,
} from "@/contracts/ad-creator";
import { compileAdPlan, type CompiledAdGroup } from "@/domain/compiler";
import {
  validateAdGroupAcrossPlatforms,
  type AdapterMediaAssetInfo,
  type AdapterValidationResult,
} from "@/domain/adapters";
import { requireAuth } from "@/lib/auth";
import { AppError, handleRouteError } from "@/lib/errors";
import { getUtcMonthStart } from "@/lib/quota";

const submitTaskSchema = z.object({
  clientRequestId: z.string().trim().min(1, "缺少幂等请求标识 clientRequestId").max(128),
  payload: workspaceDraftPayloadSchema,
  excludedAdGroupKeys: z.array(z.string()).default([]),
});

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object") {
      throw new AppError(422, "VALIDATION_ERROR", "请求体格式不正确");
    }

    const { clientRequestId, payload, excludedAdGroupKeys } =
      submitTaskSchema.parse(rawBody);

    // 0. Append 模式下先从数据库读取真实的目标推广系列并强制覆写快照，防止客户端伪造或过期快照绕过 CBO/目标锁定
    let effectivePayload = payload;
    if (payload.entry.mode === "append") {
      const targetId = payload.entry.targetCampaignId;
      if (!targetId || !z.string().uuid().safeParse(targetId).success) {
        throw new AppError(
          422,
          "MISSING_TARGET_CAMPAIGN",
          "追加模式下必须指定合法的已有推广系列"
        );
      }
      const readDbPre = await getDbAsync();
      const [dbTargetCampaign] = await readDbPre
        .select()
        .from(campaigns)
        .where(and(eq(campaigns.id, targetId), eq(campaigns.userId, user.id)))
        .limit(1);

      if (!dbTargetCampaign) {
        throw new AppError(
          404,
          "TARGET_CAMPAIGN_NOT_FOUND",
          "目标推广系列不存在或不属于当前登录用户"
        );
      }

      effectivePayload = {
        ...payload,
        entry: {
          ...payload.entry,
          targetCampaignSnapshot: {
            id: dbTargetCampaign.id,
            name: dbTargetCampaign.name,
            objective: dbTargetCampaign.objective as typeof payload.basic.objective,
            campaignType: dbTargetCampaign.campaignType as typeof payload.entry.campaignType,
            budgetMode: dbTargetCampaign.budgetMode as "abo" | "cbo",
            cboBudgetType: dbTargetCampaign.cboBudgetType as "daily" | "lifetime" | null,
            cboBudgetAmount: dbTargetCampaign.cboBudgetAmount,
          },
        },
      };
    }

    // 1. 服务端重新执行纯函数编译，绝不信任客户端传入的计数或编译结果
    const compiled = compileAdPlan(effectivePayload);
    if (!compiled.ok) {
      throw new AppError(422, compiled.errorCode, compiled.message, {
        formula: compiled.formula,
      });
    }

    const excludedSet = new Set(excludedAdGroupKeys);
    const retainedAdGroups: CompiledAdGroup[] = compiled.adGroups.filter(
      (ag) => !excludedSet.has(ag.key)
    );

    if (retainedAdGroups.length === 0) {
      throw new AppError(
        422,
        "NO_ACTIVE_AD_GROUPS",
        "当前所有广告组均已被剔除，请至少保留 1 个广告组后再提交"
      );
    }

    // 2. 拉取当前登录用户可见素材并执行双平台适配器校验
    const readDb = await getDbAsync();
    const visibleAssets = await readDb
      .select()
      .from(mediaAssets)
      .where(or(isNull(mediaAssets.userId), eq(mediaAssets.userId, user.id)));

    const assetsById = new Map<string, AdapterMediaAssetInfo>(
      visibleAssets.map((a) => [
        a.id,
        {
          id: a.id,
          name: a.name,
          type: a.type,
          aspectRatio: a.aspectRatio,
          durationSec: a.durationSec,
        },
      ])
    );

    const platforms: Platform[] = payload.basic.platforms;
    const validationByAdGroup = new Map<
      string,
      Record<Platform, AdapterValidationResult>
    >();
    const errorCards: Array<{
      adGroupKey: string;
      adGroupName: string;
      platform: Platform;
      messages: AdapterValidationResult["messages"];
    }> = [];

    for (const ag of retainedAdGroups) {
      const results = validateAdGroupAcrossPlatforms(
        ag,
        platforms,
        payload.basic.channelBindings,
        assetsById
      );
      validationByAdGroup.set(ag.key, results);
      for (const plat of platforms) {
        if (results[plat].status === "error") {
          errorCards.push({
            adGroupKey: ag.key,
            adGroupName: ag.name,
            platform: plat,
            messages: results[plat].messages,
          });
        }
      }
    }

    if (errorCards.length > 0) {
      throw new AppError(
        422,
        "ADAPTER_VALIDATION_ERROR",
        `存在 ${errorCards.length} 条未剔除的渠道兼容性错误，请修复或剔除对应卡片后再提交`,
        { errorCards }
      );
    }

    const retainedAdsCount = retainedAdGroups.reduce(
      (sum, ag) => sum + ag.ads.length,
      0
    );
    const totalDeploymentsAdsCount = retainedAdsCount * platforms.length;

    // 保留下来的推广系列集合（仅保留至少含 1 个未剔除广告组的推广系列）
    const retainedCampaigns = compiled.campaigns
      .map((c) => ({
        ...c,
        adGroups: c.adGroups.filter((ag) => !excludedSet.has(ag.key)),
      }))
      .filter((c) => c.adGroups.length > 0);

    const utcMonthStart = getUtcMonthStart(new Date());

    // 3. 短生命周期 Neon WebSocket 连接池交互式事务（用户行锁 + 幂等重放 + UTC 配额复核 + 五表原子落库）
    const txResult = await withTransaction(async (tx) => {
      // 行锁串行化同一登录用户的并发提交，彻底防止配额超卖
      const lockedUsers = await tx
        .select({
          id: users.id,
          monthlyQuota: users.monthlyQuota,
        })
        .from(users)
        .where(eq(users.id, user.id))
        .for("update");

      const lockedUser = lockedUsers[0];
      if (!lockedUser) {
        throw new AppError(401, "UNAUTHORIZED", "登录用户不存在或已失效");
      }

      // 幂等校验：相同 (user_id, client_request_id) 直接重放，不重复落库与扣额
      const [existingTask] = await tx
        .select()
        .from(adTasks)
        .where(
          and(
            eq(adTasks.userId, user.id),
            eq(adTasks.clientRequestId, clientRequestId)
          )
        )
        .limit(1);

      if (existingTask) {
        const [quotaRow] = await tx
          .select({
            used: sql<number>`coalesce(sum(${platformDeployments.adCount}), 0)::int`,
          })
          .from(platformDeployments)
          .where(
            and(
              eq(platformDeployments.userId, user.id),
              gte(platformDeployments.deployedAt, utcMonthStart)
            )
          );
        const currentUsed = Number(quotaRow?.used ?? 0);
        return {
          idempotentReplay: true,
          task: existingTask,
          quota: {
            used: currentUsed,
            limit: lockedUser.monthlyQuota,
            remaining: Math.max(0, lockedUser.monthlyQuota - currentUsed),
          },
        };
      }

      // Append 模式校验目标推广系列归属
      let appendTargetCampaignId: string | null = null;
      if (compiled.mode === "append") {
        const targetId = payload.entry.targetCampaignId;
        if (!targetId) {
          throw new AppError(
            422,
            "MISSING_TARGET_CAMPAIGN",
            "追加模式下必须指定已有的推广系列"
          );
        }
        const [targetCampaign] = await tx
          .select()
          .from(campaigns)
          .where(
            and(eq(campaigns.id, targetId), eq(campaigns.userId, user.id))
          )
          .limit(1);

        if (!targetCampaign) {
          throw new AppError(
            404,
            "TARGET_CAMPAIGN_NOT_FOUND",
            "目标推广系列不存在或不属于当前登录用户"
          );
        }
        appendTargetCampaignId = targetCampaign.id;
      }

      // UTC 自然月配额精确复核
      const [quotaRow] = await tx
        .select({
          used: sql<number>`coalesce(sum(${platformDeployments.adCount}), 0)::int`,
        })
        .from(platformDeployments)
        .where(
          and(
            eq(platformDeployments.userId, user.id),
            gte(platformDeployments.deployedAt, utcMonthStart)
          )
        );
      const currentUsed = Number(quotaRow?.used ?? 0);

      if (currentUsed + totalDeploymentsAdsCount > lockedUser.monthlyQuota) {
        throw new AppError(
          422,
          "MONTHLY_QUOTA_EXCEEDED",
          `当月已用配额 ${currentUsed} + 本次需消耗 ${totalDeploymentsAdsCount}，超出月度上限 ${lockedUser.monthlyQuota}，请剔除部分卡片或缩减维度`,
          {
            used: currentUsed,
            requested: totalDeploymentsAdsCount,
            limit: lockedUser.monthlyQuota,
          }
        );
      }

      // 原子写入表 1：ad_tasks
      const [createdTask] = await tx
        .insert(adTasks)
        .values({
          userId: user.id,
          clientRequestId,
          mode: compiled.mode,
          targetCampaignId: appendTargetCampaignId,
          platforms,
          splitRules: payload.splitRules,
          campaignsCount: retainedCampaigns.length,
          adGroupsCount: retainedAdGroups.length,
          adsCount: retainedAdsCount,
          totalDeploymentsAdsCount,
          status: "completed",
        })
        .returning();

      // 原子写入表 2~5：campaigns -> ad_groups (含 task_id) -> ads -> platform_deployments (含 ad_count)
      for (const cmp of retainedCampaigns) {
        let campaignId: string;
        if (compiled.mode === "append" && appendTargetCampaignId) {
          campaignId = appendTargetCampaignId;
        } else {
          const [createdCampaign] = await tx
            .insert(campaigns)
            .values({
              userId: user.id,
              taskId: createdTask.id,
              name: cmp.name,
              objective: cmp.objective,
              campaignType: cmp.campaignType,
              budgetMode: cmp.budgetMode,
              cboBudgetType: cmp.cboBudgetType,
              cboBudgetAmount: cmp.cboBudgetAmount,
              extensions: { productId: payload.basic.productId },
            })
            .returning();
          campaignId = createdCampaign.id;
        }

        for (const ag of cmp.adGroups) {
          const [createdAdGroup] = await tx
            .insert(adGroups)
            .values({
              userId: user.id,
              taskId: createdTask.id,
              campaignId,
              name: ag.name,
              regionSnapshot: ag.region as unknown as Record<string, unknown>,
              targetingSnapshot: ag.targeting as unknown as Record<
                string,
                unknown
              >,
              placementSnapshot: ag.placement as unknown as Record<
                string,
                unknown
              >,
              biddingSnapshot: ag.bidding as unknown as Record<string, unknown>,
              budgetMaskedByCbo: ag.budgetMaskedByCbo,
              effectiveBudgetType: ag.effectiveBudgetType,
              effectiveBudgetAmount: ag.effectiveBudgetAmount,
              extensions: {
                optimizationLocation: ag.optimizationLocation,
              },
            })
            .returning();

          if (ag.ads.length > 0) {
            await tx.insert(ads).values(
              ag.ads.map((ad) => ({
                userId: user.id,
                taskId: createdTask.id,
                adGroupId: createdAdGroup.id,
                name: ad.name,
                creativeSnapshot: ad.creative as unknown as Record<
                  string,
                  unknown
                >,
                trackingSnapshot: {
                  clickTrackingUrl: payload.basic.clickTrackingUrl,
                },
                extensions: {
                  smartCreativeEnabled: ad.smartCreativeEnabled,
                  sparkAdsEnabled: ad.sparkAdsEnabled,
                },
              }))
            );
          }

          const platResults = validationByAdGroup.get(ag.key)!;
          await tx.insert(platformDeployments).values(
            platforms.map((plat) => {
              const binding = payload.basic.channelBindings[plat];
              const vResult = platResults[plat];
              return {
                userId: user.id,
                taskId: createdTask.id,
                adGroupId: createdAdGroup.id,
                platform: plat,
                adAccountId: binding.adAccountId,
                identityId: binding.identityId,
                pixelId: binding.pixelId,
                adCount: ag.ads.length,
                validationStatus: vResult.status,
                validationMessages: vResult.messages,
              };
            })
          );
        }
      }

      const nextUsed = currentUsed + totalDeploymentsAdsCount;
      return {
        idempotentReplay: false,
        task: createdTask,
        quota: {
          used: nextUsed,
          limit: lockedUser.monthlyQuota,
          remaining: Math.max(0, lockedUser.monthlyQuota - nextUsed),
        },
      };
    });

    return NextResponse.json(
      {
        idempotentReplay: txResult.idempotentReplay,
        task: {
          ...txResult.task,
          createdAt: txResult.task.createdAt.toISOString(),
        },
        quota: txResult.quota,
      },
      { status: txResult.idempotentReplay ? 200 : 201 }
    );
  } catch (err) {
    return handleRouteError(err);
  }
}
