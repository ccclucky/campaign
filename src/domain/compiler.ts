import type {
  BiddingTab,
  BudgetMode,
  BudgetType,
  CampaignType,
  CreativeTab,
  Objective,
  PlacementType,
  RegionTab,
  SplitRules,
  TargetingTab,
  WorkspaceDraftPayload,
} from "@/contracts/ad-creator";

export const MAX_AD_GROUPS_PER_COMPILE = 300;
export const MAX_ADS_PER_COMPILE = 1000;

export interface CompiledAd {
  key: string;
  index: number;
  name: string;
  creativeTabId: string;
  creativeName: string;
  creative: CreativeTab;
  smartCreativeEnabled: boolean;
  sparkAdsEnabled: boolean;
}

export interface CompiledAdGroup {
  key: string;
  globalIndex: number; // 1-based 全局卡片序号
  indexInCampaign: number; // 1-based 父推广系列内序号
  campaignKey: string;
  campaignName: string;
  name: string;
  regionTabId: string;
  targetingTabId: string;
  biddingTabId: string;
  creativeTabIds: string[];
  region: RegionTab;
  targeting: TargetingTab;
  bidding: BiddingTab;
  budgetMaskedByCbo: boolean;
  effectiveBudgetType: BudgetType | null;
  effectiveBudgetAmount: number | null;
  placement: WorkspaceDraftPayload["placement"];
  optimizationLocation: WorkspaceDraftPayload["delivery"]["optimizationLocation"];
  ads: CompiledAd[];
}

export interface CompiledCampaign {
  key: string;
  index: number; // 1-based 批次内序号
  name: string;
  mode: "create" | "append";
  existingCampaignId: string | null;
  objective: Objective;
  campaignType: CampaignType;
  budgetMode: BudgetMode;
  cboBudgetType: BudgetType | null;
  cboBudgetAmount: number | null;
  adGroups: CompiledAdGroup[];
}

export interface CompileFormula {
  regionsCount: number;
  targetingsCount: number;
  biddingsCount: number;
  creativesCount: number;
  campaignsCount: number;
  adGroupsCount: number;
  adsCount: number;
  estimatedDailyBudgetUsd: number;
  expression: string;
}

export type CompileErrorCode =
  | "EMPTY_DIMENSION"
  | "INVALID_SPLIT_RULE"
  | "MISSING_TARGET_CAMPAIGN"
  | "CIRCUIT_BREAKER_AD_GROUPS"
  | "CIRCUIT_BREAKER_ADS";

export type CompileResult =
  | {
      ok: true;
      campaigns: CompiledCampaign[];
      adGroups: CompiledAdGroup[];
      formula: CompileFormula;
      effectiveBudgetMode: BudgetMode;
      mode: "create" | "append";
    }
  | {
      ok: false;
      errorCode: CompileErrorCode;
      message: string;
      formula: CompileFormula;
    };

const PLACEMENT_LABELS: Record<PlacementType, string> = {
  auto: "自动版位",
  tiktok_only: "TikTok主站",
  tiktok_pangle: "TikTok+Pangle",
};

function formatUtcDateYYYYMMDD(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}${m}${d}`;
}

function padTwo(num: number): string {
  return String(num).padStart(2, "0");
}

interface MacroContext {
  objective: string;
  region?: string;
  targeting?: string;
  bidding?: string;
  creative?: string;
  placement: string;
  dateUtc: string;
  seq: string;
}

const MACRO_WHITELIST: Record<string, keyof MacroContext> = {
  推广目标: "objective",
  地区组: "region",
  定向包: "targeting",
  出价组: "bidding",
  创意组: "creative",
  版位: "placement",
  日期: "dateUtc",
  序号: "seq",
};

export function resolveNamingTemplate(
  template: string,
  ctx: MacroContext
): string {
  return template
    .replace(/\{([^{}]+)\}/g, (fullMatch, key: string) => {
      const mapped = MACRO_WHITELIST[key];
      if (!mapped) {
        return fullMatch; // 未知占位符原样保留
      }
      const val = ctx[mapped];
      return val !== undefined ? val : "";
    })
    .trim();
}

function deduplicateName(rawName: string, seenCounts: Map<string, number>): string {
  const trimmed = rawName.trim();
  if (trimmed.length === 0) {
    const emptyCount = (seenCounts.get("__EMPTY__") ?? 0) + 1;
    seenCounts.set("__EMPTY__", emptyCount);
    return `未命名-${padTwo(emptyCount)}`;
  }

  const count = seenCounts.get(trimmed) ?? 0;
  if (count === 0) {
    seenCounts.set(trimmed, 1);
    return trimmed;
  }

  let suffixIndex = count;
  let candidate = `${trimmed}-${padTwo(suffixIndex)}`;
  while (seenCounts.has(candidate)) {
    suffixIndex += 1;
    candidate = `${trimmed}-${padTwo(suffixIndex)}`;
  }
  seenCounts.set(trimmed, suffixIndex + 1);
  seenCounts.set(candidate, 1);
  return candidate;
}

function cartesian<T>(arrays: T[][]): T[][] {
  if (arrays.length === 0) return [[]];
  return arrays.reduce<T[][]>(
    (acc, curr) => acc.flatMap((prev) => curr.map((item) => [...prev, item])),
    [[]]
  );
}

export function getAllowedSplitOptions(params: {
  mode: "create" | "append";
  effectiveBudgetMode: BudgetMode;
}): {
  region: Array<"campaign" | "ad_group">;
  targeting: Array<"campaign" | "ad_group">;
  bidding: Array<"campaign" | "ad_group">;
  creative: Array<"campaign" | "ad_group" | "ad">;
} {
  if (params.mode === "append") {
    return {
      region: ["ad_group"],
      targeting: ["ad_group"],
      bidding: ["ad_group"],
      creative: ["ad_group", "ad"],
    };
  }
  return {
    region: ["campaign", "ad_group"],
    targeting: ["campaign", "ad_group"],
    bidding:
      params.effectiveBudgetMode === "cbo"
        ? ["ad_group"]
        : ["campaign", "ad_group"],
    creative: ["campaign", "ad_group", "ad"],
  };
}

export function compileAdPlan(
  draft: WorkspaceDraftPayload,
  options?: { now?: Date }
): CompileResult {
  const now = options?.now ?? new Date();
  const dateUtc = formatUtcDateYYYYMMDD(now);

  const mode = draft.entry.mode;
  const targetSnap = draft.entry.targetCampaignSnapshot;

  const effectiveObjective: Objective =
    mode === "append" && targetSnap
      ? targetSnap.objective
      : draft.basic.objective;
  const effectiveCampaignType: CampaignType =
    mode === "append" && targetSnap
      ? targetSnap.campaignType
      : draft.entry.campaignType;
  const effectiveBudgetMode: BudgetMode =
    mode === "append" && targetSnap
      ? targetSnap.budgetMode
      : draft.campaign.budgetMode;
  const effectiveCboBudgetType: BudgetType | null =
    effectiveBudgetMode === "cbo"
      ? mode === "append" && targetSnap
        ? targetSnap.cboBudgetType ?? "daily"
        : draft.campaign.cboBudgetType
      : null;
  const effectiveCboBudgetAmount: number | null =
    effectiveBudgetMode === "cbo"
      ? mode === "append" && targetSnap
        ? targetSnap.cboBudgetAmount ?? 500
        : draft.campaign.cboBudgetAmount
      : null;

  const rCount = draft.regions.length;
  const tCount = draft.targetings.length;
  const bCount = draft.biddings.length;
  const cCount = draft.creatives.length;
  const split: SplitRules = draft.splitRules;

  const baseFormula = (
    campaignsCount: number,
    adGroupsCount: number,
    adsCount: number,
    estimatedDailyBudgetUsd: number
  ): CompileFormula => ({
    regionsCount: rCount,
    targetingsCount: tCount,
    biddingsCount: bCount,
    creativesCount: cCount,
    campaignsCount,
    adGroupsCount,
    adsCount,
    estimatedDailyBudgetUsd,
    expression: `${rCount} 地区组 × ${tCount} 定向包 × ${bCount} 出价组 × ${cCount} 创意组`,
  });

  if (mode === "append" && (!draft.entry.targetCampaignId || !targetSnap)) {
    return {
      ok: false,
      errorCode: "MISSING_TARGET_CAMPAIGN",
      message: "追加模式下必须先选择一个已有的推广系列",
      formula: baseFormula(0, 0, 0, 0),
    };
  }

  // 校验必填维度非空
  if (rCount === 0 || tCount === 0 || bCount === 0 || cCount === 0) {
    const missing: string[] = [];
    if (rCount === 0) missing.push("地区组");
    if (tCount === 0) missing.push("定向包");
    if (bCount === 0) missing.push("出价和预算");
    if (cCount === 0) missing.push("创意组");
    return {
      ok: false,
      errorCode: "EMPTY_DIMENSION",
      message: `以下必填维度不能为空：${missing.join("、")}`,
      formula: baseFormula(0, 0, 0, 0),
    };
  }

  // 校验 Append 模式与 CBO 模式的拆分规则约束
  if (mode === "append") {
    if (
      split.region === "campaign" ||
      split.targeting === "campaign" ||
      split.bidding === "campaign" ||
      split.creative === "campaign"
    ) {
      return {
        ok: false,
        errorCode: "INVALID_SPLIT_RULE",
        message: "选择已有推广系列（Append）模式下，禁止任何维度按推广系列（Campaign）拆分",
        formula: baseFormula(0, 0, 0, 0),
      };
    }
  }

  if (effectiveBudgetMode === "cbo" && split.bidding === "campaign") {
    return {
      ok: false,
      errorCode: "INVALID_SPLIT_RULE",
      message: "开启推广系列预算优化（CBO）时，禁止将「出价和预算」按推广系列（Campaign）拆分",
      formula: baseFormula(0, 0, 0, 0),
    };
  }

  // 预先精确计算三层数量以便在生成大数组前立即触发熔断
  const campaignFactor =
    (split.region === "campaign" ? rCount : 1) *
    (split.targeting === "campaign" ? tCount : 1) *
    (split.bidding === "campaign" ? bCount : 1) *
    (split.creative === "campaign" ? cCount : 1);

  const adGroupFactorPerCampaign =
    (split.region === "ad_group" ? rCount : 1) *
    (split.targeting === "ad_group" ? tCount : 1) *
    (split.bidding === "ad_group" ? bCount : 1) *
    (split.creative === "ad_group" ? cCount : 1);

  const adsPerAdGroup = split.creative === "ad" ? cCount : 1;

  const totalCampaigns = mode === "append" ? 1 : campaignFactor;
  const totalAdGroups = totalCampaigns * adGroupFactorPerCampaign;
  const totalAds = totalAdGroups * adsPerAdGroup;

  if (totalAdGroups > MAX_AD_GROUPS_PER_COMPILE) {
    return {
      ok: false,
      errorCode: "CIRCUIT_BREAKER_AD_GROUPS",
      message: `本次预计生成 ${totalAdGroups} 个广告组，已超过单次上限 ${MAX_AD_GROUPS_PER_COMPILE} 个，请缩减维度或调整拆分规则`,
      formula: baseFormula(totalCampaigns, totalAdGroups, totalAds, 0),
    };
  }

  if (totalAds > MAX_ADS_PER_COMPILE) {
    return {
      ok: false,
      errorCode: "CIRCUIT_BREAKER_ADS",
      message: `本次预计生成 ${totalAds} 条广告，已超过单次上限 ${MAX_ADS_PER_COMPILE} 条，请缩减维度或调整拆分规则`,
      formula: baseFormula(totalCampaigns, totalAdGroups, totalAds, 0),
    };
  }

  const placementLabel = PLACEMENT_LABELS[draft.placement.type] ?? draft.placement.type;

  type DimKey = "region" | "targeting" | "bidding" | "creative";
  const campaignDims: DimKey[] = [];
  const adGroupDims: DimKey[] = [];

  if (split.region === "campaign") campaignDims.push("region");
  else adGroupDims.push("region");

  if (split.targeting === "campaign") campaignDims.push("targeting");
  else adGroupDims.push("targeting");

  if (split.bidding === "campaign") campaignDims.push("bidding");
  else adGroupDims.push("bidding");

  if (split.creative === "campaign") campaignDims.push("creative");
  else if (split.creative === "ad_group") adGroupDims.push("creative");

  const getDimItems = (dim: DimKey): Array<RegionTab | TargetingTab | BiddingTab | CreativeTab> => {
    switch (dim) {
      case "region":
        return draft.regions;
      case "targeting":
        return draft.targetings;
      case "bidding":
        return draft.biddings;
      case "creative":
        return draft.creatives;
    }
  };

  const campaignCombos =
    mode === "append"
      ? [[]]
      : cartesian(campaignDims.map((d) => getDimItems(d)));
  const adGroupCombos = cartesian(adGroupDims.map((d) => getDimItems(d)));

  const campaigns: CompiledCampaign[] = [];
  const flatAdGroups: CompiledAdGroup[] = [];
  const campaignSeenNames = new Map<string, number>();

  let globalAdGroupIdx = 0;

  for (let cIdx = 0; cIdx < campaignCombos.length; cIdx++) {
    const cCombo = campaignCombos[cIdx];
    const cMap: Partial<{
      region: RegionTab;
      targeting: TargetingTab;
      bidding: BiddingTab;
      creative: CreativeTab;
    }> = {};
    campaignDims.forEach((dim, idx) => {
      cMap[dim] = cCombo[idx] as never;
    });

    const campaignSeq = cIdx + 1;
    let campaignName: string;
    if (mode === "append" && targetSnap) {
      campaignName = targetSnap.name;
    } else {
      const resolvedCampaignName = resolveNamingTemplate(
        draft.campaign.nameTemplate,
        {
          objective: effectiveObjective,
          region: cMap.region?.name,
          targeting: cMap.targeting?.name,
          bidding: cMap.bidding?.name,
          creative: cMap.creative?.name,
          placement: placementLabel,
          dateUtc,
          seq: padTwo(campaignSeq),
        }
      );
      campaignName = deduplicateName(resolvedCampaignName, campaignSeenNames);
    }

    const campaignKey =
      mode === "append" && draft.entry.targetCampaignId
        ? `append_${draft.entry.targetCampaignId}`
        : `cmp_${padTwo(campaignSeq)}`;

    const adGroupsForCampaign: CompiledAdGroup[] = [];
    const adGroupSeenNames = new Map<string, number>();

    for (let agIdx = 0; agIdx < adGroupCombos.length; agIdx++) {
      const agCombo = adGroupCombos[agIdx];
      const agMap: Partial<{
        region: RegionTab;
        targeting: TargetingTab;
        bidding: BiddingTab;
        creative: CreativeTab;
      }> = { ...cMap };

      adGroupDims.forEach((dim, idx) => {
        agMap[dim] = agCombo[idx] as never;
      });

      const region = agMap.region!;
      const targeting = agMap.targeting!;
      const bidding = agMap.bidding!;
      const creativesForAdGroup: CreativeTab[] =
        split.creative === "ad" ? draft.creatives : [agMap.creative!];

      globalAdGroupIdx += 1;
      const agSeqInCampaign = agIdx + 1;

      const resolvedAgName = resolveNamingTemplate(
        draft.delivery.adGroupNameTemplate,
        {
          objective: effectiveObjective,
          region: region.name,
          targeting: targeting.name,
          bidding: bidding.name,
          creative:
            split.creative === "ad"
              ? `${creativesForAdGroup.length}创意组合`
              : creativesForAdGroup[0].name,
          placement: placementLabel,
          dateUtc,
          seq: padTwo(agSeqInCampaign),
        }
      );
      const adGroupName = deduplicateName(resolvedAgName, adGroupSeenNames);

      const adGroupKey = `${campaignKey}__ag_${padTwo(agSeqInCampaign)}`;
      const adSeenNames = new Map<string, number>();

      const ads: CompiledAd[] = creativesForAdGroup.map((creative, adIdx) => {
        const adSeq = adIdx + 1;
        const resolvedAdName = resolveNamingTemplate(
          draft.creativeSettings.adNameTemplate,
          {
            objective: effectiveObjective,
            region: region.name,
            targeting: targeting.name,
            bidding: bidding.name,
            creative: creative.name,
            placement: placementLabel,
            dateUtc,
            seq: padTwo(adSeq),
          }
        );
        const adName = deduplicateName(resolvedAdName, adSeenNames);
        return {
          key: `${adGroupKey}__ad_${padTwo(adSeq)}`,
          index: adSeq,
          name: adName,
          creativeTabId: creative.id,
          creativeName: creative.name,
          creative,
          smartCreativeEnabled: draft.creativeSettings.smartCreativeEnabled,
          sparkAdsEnabled: draft.creativeSettings.sparkAdsEnabled,
        };
      });

      const budgetMaskedByCbo = effectiveBudgetMode === "cbo";
      const compiledAdGroup: CompiledAdGroup = {
        key: adGroupKey,
        globalIndex: globalAdGroupIdx,
        indexInCampaign: agSeqInCampaign,
        campaignKey,
        campaignName,
        name: adGroupName,
        regionTabId: region.id,
        targetingTabId: targeting.id,
        biddingTabId: bidding.id,
        creativeTabIds: creativesForAdGroup.map((c) => c.id),
        region,
        targeting,
        bidding,
        budgetMaskedByCbo,
        effectiveBudgetType: budgetMaskedByCbo ? null : bidding.budgetType,
        effectiveBudgetAmount: budgetMaskedByCbo ? null : bidding.budgetAmount,
        placement: draft.placement,
        optimizationLocation: draft.delivery.optimizationLocation,
        ads,
      };

      adGroupsForCampaign.push(compiledAdGroup);
      flatAdGroups.push(compiledAdGroup);
    }

    campaigns.push({
      key: campaignKey,
      index: campaignSeq,
      name: campaignName,
      mode,
      existingCampaignId: mode === "append" ? draft.entry.targetCampaignId : null,
      objective: effectiveObjective,
      campaignType: effectiveCampaignType,
      budgetMode: effectiveBudgetMode,
      cboBudgetType: effectiveCboBudgetType,
      cboBudgetAmount: effectiveCboBudgetAmount,
      adGroups: adGroupsForCampaign,
    });
  }

  // 计算预计总日预算（USD）
  let estimatedDailyBudgetUsd = 0;
  if (effectiveBudgetMode === "cbo") {
    if (effectiveCboBudgetType === "daily" && effectiveCboBudgetAmount) {
      estimatedDailyBudgetUsd = campaigns.length * effectiveCboBudgetAmount;
    }
  } else {
    for (const ag of flatAdGroups) {
      if (ag.effectiveBudgetType === "daily" && ag.effectiveBudgetAmount) {
        estimatedDailyBudgetUsd += ag.effectiveBudgetAmount;
      }
    }
  }

  return {
    ok: true,
    campaigns,
    adGroups: flatAdGroups,
    formula: baseFormula(
      campaigns.length,
      flatAdGroups.length,
      totalAds,
      Number(estimatedDailyBudgetUsd.toFixed(2))
    ),
    effectiveBudgetMode,
    mode,
  };
}
