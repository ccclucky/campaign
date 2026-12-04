package com.campaign.domain.compiler;

import com.campaign.domain.compiler.CompileResult.CompileErrorCode;
import com.campaign.domain.compiler.CompileResult.CompileFormula;
import com.campaign.domain.compiler.CompileResult.CompiledAd;
import com.campaign.domain.compiler.CompileResult.CompiledAdGroup;
import com.campaign.domain.compiler.CompileResult.CompiledCampaign;
import com.campaign.domain.compiler.WorkspaceDraftPayload.BiddingTab;
import com.campaign.domain.compiler.WorkspaceDraftPayload.CreativeTab;
import com.campaign.domain.compiler.WorkspaceDraftPayload.RegionTab;
import com.campaign.domain.compiler.WorkspaceDraftPayload.SplitRules;
import com.campaign.domain.compiler.WorkspaceDraftPayload.TargetCampaignSnapshot;
import com.campaign.domain.compiler.WorkspaceDraftPayload.TargetingTab;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * 唯一权威 3 层笛卡尔积广告编译引擎（纯 Java 17，零框架依赖）。
 */
public final class AdPlanCompiler {

    public static final int MAX_AD_GROUPS_PER_COMPILE = 300;
    public static final int MAX_ADS_PER_COMPILE = 1000;

    private static final DateTimeFormatter UTC_DATE_FMT =
            DateTimeFormatter.ofPattern("yyyyMMdd").withZone(ZoneOffset.UTC);
    private static final Pattern MACRO_PATTERN = Pattern.compile("\\{([^{}]+)}");
    private static final Map<String, String> PLACEMENT_LABELS = Map.of(
            "auto", "自动版位",
            "tiktok_only", "TikTok主站",
            "tiktok_pangle", "TikTok+Pangle"
    );

    private AdPlanCompiler() {
    }

    public static CompileResult compile(WorkspaceDraftPayload draft, Instant now) {
        return compile(draft, now, Set.of());
    }

    public static CompileResult compile(
            WorkspaceDraftPayload draft,
            Instant now,
            Set<String> excludedGroupKeys
    ) {
        EffectivePlan plan = resolveEffectivePlan(draft);
        int rCount = safeSize(draft.regions());
        int tCount = safeSize(draft.targetings());
        int bCount = safeSize(draft.biddings());
        int cCount = safeSize(draft.creatives());

        CompileResult precheck = runPrechecks(draft, plan, rCount, tCount, bCount, cCount);
        if (precheck != null) {
            return precheck;
        }

        SplitRules split = draft.splitRules();
        int totalCampaigns = "append".equals(plan.mode())
                ? 1
                : countCampaignFactor(split, rCount, tCount, bCount, cCount);
        int agPerCampaign = countAdGroupFactor(split, rCount, tCount, bCount, cCount);
        int adsPerAg = "ad".equals(split.creative()) ? cCount : 1;
        int totalAdGroups = totalCampaigns * agPerCampaign;
        int totalAds = totalAdGroups * adsPerAg;

        if (totalAdGroups > MAX_AD_GROUPS_PER_COMPILE) {
            String msg = "本次预计生成 " + totalAdGroups + " 个广告组，已超过单次上限 "
                    + MAX_AD_GROUPS_PER_COMPILE + " 个，请缩减维度或调整拆分规则";
            return CompileResult.failure(
                    CompileErrorCode.CIRCUIT_BREAKER_AD_GROUPS,
                    msg,
                    formula(rCount, tCount, bCount, cCount, totalCampaigns, totalAdGroups, totalAds, 0),
                    plan.effectiveBudgetMode(),
                    plan.mode()
            );
        }
        if (totalAds > MAX_ADS_PER_COMPILE) {
            String msg = "本次预计生成 " + totalAds + " 条广告，已超过单次上限 "
                    + MAX_ADS_PER_COMPILE + " 条，请缩减维度或调整拆分规则";
            return CompileResult.failure(
                    CompileErrorCode.CIRCUIT_BREAKER_ADS,
                    msg,
                    formula(rCount, tCount, bCount, cCount, totalCampaigns, totalAdGroups, totalAds, 0),
                    plan.effectiveBudgetMode(),
                    plan.mode()
            );
        }

        return buildCompiledTree(draft, plan, now, excludedGroupKeys);
    }

    private static CompileResult runPrechecks(
            WorkspaceDraftPayload draft,
            EffectivePlan plan,
            int rCount,
            int tCount,
            int bCount,
            int cCount
    ) {
        if ("append".equals(plan.mode())
                && (isBlank(draft.entry().targetCampaignId()) || draft.entry().targetCampaignSnapshot() == null)) {
            return CompileResult.failure(
                    CompileErrorCode.MISSING_TARGET_CAMPAIGN,
                    "追加模式下必须先选择一个已有的推广系列",
                    formula(rCount, tCount, bCount, cCount, 0, 0, 0, 0),
                    plan.effectiveBudgetMode(),
                    plan.mode()
            );
        }

        if (rCount == 0 || tCount == 0 || bCount == 0 || cCount == 0) {
            List<String> missing = new ArrayList<>();
            if (rCount == 0) {
                missing.add("地区组");
            }
            if (tCount == 0) {
                missing.add("定向包");
            }
            if (bCount == 0) {
                missing.add("出价和预算");
            }
            if (cCount == 0) {
                missing.add("创意组");
            }
            return CompileResult.failure(
                    CompileErrorCode.EMPTY_DIMENSION,
                    "以下必填维度不能为空：" + String.join("、", missing),
                    formula(rCount, tCount, bCount, cCount, 0, 0, 0, 0),
                    plan.effectiveBudgetMode(),
                    plan.mode()
            );
        }

        SplitRules split = draft.splitRules();
        if ("append".equals(plan.mode()) && anyCampaignSplit(split)) {
            return CompileResult.failure(
                    CompileErrorCode.INVALID_SPLIT_RULE,
                    "选择已有推广系列（Append）模式下，禁止任何维度按推广系列（Campaign）拆分",
                    formula(rCount, tCount, bCount, cCount, 0, 0, 0, 0),
                    plan.effectiveBudgetMode(),
                    plan.mode()
            );
        }
        if ("cbo".equals(plan.effectiveBudgetMode()) && "campaign".equals(split.bidding())) {
            return CompileResult.failure(
                    CompileErrorCode.INVALID_SPLIT_RULE,
                    "开启推广系列预算优化（CBO）时，禁止将「出价和预算」按推广系列（Campaign）拆分",
                    formula(rCount, tCount, bCount, cCount, 0, 0, 0, 0),
                    plan.effectiveBudgetMode(),
                    plan.mode()
            );
        }
        return null;
    }

    private static CompileResult buildCompiledTree(
            WorkspaceDraftPayload draft,
            EffectivePlan plan,
            Instant now,
            Set<String> excludedGroupKeys
    ) {
        String dateUtc = UTC_DATE_FMT.format(now != null ? now : Instant.now());
        String placementType = draft.placement().type();
        String placementLabel = PLACEMENT_LABELS.getOrDefault(placementType, placementType);

        List<DimKey> campaignDims = new ArrayList<>();
        List<DimKey> adGroupDims = new ArrayList<>();
        classifyDims(draft.splitRules(), campaignDims, adGroupDims);

        List<List<Object>> campaignCombos = "append".equals(plan.mode())
                ? List.of(List.of())
                : cartesian(campaignDims, draft);
        List<List<Object>> adGroupCombos = cartesian(adGroupDims, draft);

        List<CompiledCampaign> campaigns = new ArrayList<>();
        List<CompiledAdGroup> flatAdGroups = new ArrayList<>();
        Map<String, Integer> campaignSeenNames = new HashMap<>();
        BuildTreeContext treeCtx = new BuildTreeContext(
                draft, plan, placementLabel, dateUtc, excludedGroupKeys, adGroupDims, adGroupCombos
        );

        int globalAdGroupIdx = 0;
        for (int cIdx = 0; cIdx < campaignCombos.size(); cIdx++) {
            Map<DimKey, Object> cMap = toDimMap(campaignDims, campaignCombos.get(cIdx));
            CompiledCampaign compiled = compileSingleCampaign(
                    treeCtx, cMap, cIdx + 1, campaignSeenNames, globalAdGroupIdx, flatAdGroups
            );
            if (compiled != null) {
                globalAdGroupIdx += compiled.adGroups().size();
                campaigns.add(compiled);
            }
        }

        int finalAdsCount = flatAdGroups.stream().mapToInt(ag -> ag.ads().size()).sum();
        double dailyBudget = computeDailyBudget(plan, campaigns, flatAdGroups);
        CompileFormula f = formula(
                draft.regions().size(), draft.targetings().size(),
                draft.biddings().size(), draft.creatives().size(),
                campaigns.size(), flatAdGroups.size(), finalAdsCount, dailyBudget
        );
        return CompileResult.success(
                List.copyOf(campaigns), List.copyOf(flatAdGroups), f, plan.effectiveBudgetMode(), plan.mode()
        );
    }

    private static CompiledCampaign compileSingleCampaign(
            BuildTreeContext ctx,
            Map<DimKey, Object> cMap,
            int campaignSeq,
            Map<String, Integer> campaignSeenNames,
            int startGlobalIdx,
            List<CompiledAdGroup> flatAdGroups
    ) {
        WorkspaceDraftPayload draft = ctx.draft();
        EffectivePlan plan = ctx.plan();
        String campaignName = resolveCampaignName(
                draft, plan, cMap, ctx.placementLabel(), ctx.dateUtc(), campaignSeq, campaignSeenNames
        );
        String campaignKey = "append".equals(plan.mode())
                ? "append_" + draft.entry().targetCampaignId()
                : "cmp_" + padTwo(campaignSeq);

        List<CompiledAdGroup> adGroupsForCampaign = new ArrayList<>();
        Map<String, Integer> agSeenNames = new HashMap<>();
        int globalIdx = startGlobalIdx;

        for (int agIdx = 0; agIdx < ctx.adGroupCombos().size(); agIdx++) {
            Map<DimKey, Object> agMap = new HashMap<>(cMap);
            agMap.putAll(toDimMap(ctx.adGroupDims(), ctx.adGroupCombos().get(agIdx)));
            int agSeq = agIdx + 1;
            String adGroupKey = campaignKey + "__ag_" + padTwo(agSeq);
            if (ctx.excludedGroupKeys() != null && ctx.excludedGroupKeys().contains(adGroupKey)) {
                continue;
            }
            globalIdx += 1;
            AdGroupMeta meta = new AdGroupMeta(campaignKey, campaignName, adGroupKey, globalIdx, agSeq);
            CompiledAdGroup ag = buildAdGroup(ctx, agMap, meta, agSeenNames);
            adGroupsForCampaign.add(ag);
            flatAdGroups.add(ag);
        }

        if (adGroupsForCampaign.isEmpty()) {
            return null;
        }
        return new CompiledCampaign(
                campaignKey, campaignSeq, campaignName, plan.mode(),
                "append".equals(plan.mode()) ? draft.entry().targetCampaignId() : null,
                plan.objective(), plan.campaignType(), plan.effectiveBudgetMode(),
                plan.cboBudgetType(), plan.cboBudgetAmount(), List.copyOf(adGroupsForCampaign)
        );
    }

    private static CompiledAdGroup buildAdGroup(
            BuildTreeContext ctx,
            Map<DimKey, Object> agMap,
            AdGroupMeta meta,
            Map<String, Integer> agSeenNames
    ) {
        WorkspaceDraftPayload draft = ctx.draft();
        EffectivePlan plan = ctx.plan();
        RegionTab region = (RegionTab) agMap.get(DimKey.REGION);
        TargetingTab targeting = (TargetingTab) agMap.get(DimKey.TARGETING);
        BiddingTab bidding = (BiddingTab) agMap.get(DimKey.BIDDING);
        boolean adSplit = "ad".equals(draft.splitRules().creative());
        List<CreativeTab> creativesForAg = adSplit
                ? draft.creatives()
                : List.of((CreativeTab) agMap.get(DimKey.CREATIVE));

        String creativeLabel = adSplit ? creativesForAg.size() + "创意组合" : creativesForAg.get(0).name();
        String rawAgName = resolveNamingTemplate(
                draft.delivery().adGroupNameTemplate(),
                new MacroContext(
                        plan.objective(), region.name(), targeting.name(), bidding.name(),
                        creativeLabel, ctx.placementLabel(), ctx.dateUtc(), padTwo(meta.agSeq())
                )
        );
        String adGroupName = deduplicateName(rawAgName, agSeenNames);

        List<CompiledAd> ads = new ArrayList<>();
        Map<String, Integer> adSeenNames = new HashMap<>();
        for (int i = 0; i < creativesForAg.size(); i++) {
            CreativeTab creative = creativesForAg.get(i);
            int adSeq = i + 1;
            String rawAdName = resolveNamingTemplate(
                    draft.creativeSettings().adNameTemplate(),
                    new MacroContext(
                            plan.objective(), region.name(), targeting.name(), bidding.name(),
                            creative.name(), ctx.placementLabel(), ctx.dateUtc(), padTwo(adSeq)
                    )
            );
            String adName = deduplicateName(rawAdName, adSeenNames);
            ads.add(new CompiledAd(
                    meta.adGroupKey() + "__ad_" + padTwo(adSeq),
                    adSeq,
                    adName,
                    creative.id(),
                    creative.name(),
                    creative,
                    draft.creativeSettings().smartCreativeEnabled(),
                    draft.creativeSettings().sparkAdsEnabled()
            ));
        }

        boolean masked = "cbo".equals(plan.effectiveBudgetMode());
        return new CompiledAdGroup(
                meta.adGroupKey(),
                meta.globalAdGroupIdx(),
                meta.agSeq(),
                meta.campaignKey(),
                meta.campaignName(),
                adGroupName,
                region.id(),
                targeting.id(),
                bidding.id(),
                creativesForAg.stream().map(CreativeTab::id).toList(),
                region,
                targeting,
                bidding,
                masked,
                masked ? null : bidding.budgetType(),
                masked ? null : bidding.budgetAmount(),
                draft.placement(),
                draft.delivery().optimizationLocation(),
                List.copyOf(ads)
        );
    }

    public static String resolveNamingTemplate(String template, MacroContext ctx) {
        if (template == null) {
            return "";
        }
        Matcher matcher = MACRO_PATTERN.matcher(template);
        StringBuilder sb = new StringBuilder();
        while (matcher.find()) {
            String key = matcher.group(1);
            String replacement = switch (key) {
                case "推广目标" -> safeStr(ctx.objective());
                case "地区组" -> safeStr(ctx.region());
                case "定向包" -> safeStr(ctx.targeting());
                case "出价组" -> safeStr(ctx.bidding());
                case "创意组" -> safeStr(ctx.creative());
                case "版位" -> safeStr(ctx.placement());
                case "日期" -> safeStr(ctx.dateUtc());
                case "序号" -> safeStr(ctx.seq());
                default -> matcher.group(0);
            };
            matcher.appendReplacement(sb, Matcher.quoteReplacement(replacement));
        }
        matcher.appendTail(sb);
        return sb.toString().trim();
    }

    private static String deduplicateName(String rawName, Map<String, Integer> seenCounts) {
        String trimmed = rawName == null ? "" : rawName.trim();
        if (trimmed.isEmpty()) {
            int emptyCount = seenCounts.getOrDefault("__EMPTY__", 0) + 1;
            seenCounts.put("__EMPTY__", emptyCount);
            return "未命名-" + padTwo(emptyCount);
        }
        int count = seenCounts.getOrDefault(trimmed, 0);
        if (count == 0) {
            seenCounts.put(trimmed, 1);
            return trimmed;
        }
        int suffixIdx = count;
        String candidate = trimmed + "-" + padTwo(suffixIdx);
        while (seenCounts.containsKey(candidate)) {
            suffixIdx += 1;
            candidate = trimmed + "-" + padTwo(suffixIdx);
        }
        seenCounts.put(trimmed, suffixIdx + 1);
        seenCounts.put(candidate, 1);
        return candidate;
    }

    private static String resolveCampaignName(
            WorkspaceDraftPayload draft,
            EffectivePlan plan,
            Map<DimKey, Object> cMap,
            String placementLabel,
            String dateUtc,
            int campaignSeq,
            Map<String, Integer> seenNames
    ) {
        if ("append".equals(plan.mode()) && draft.entry().targetCampaignSnapshot() != null) {
            return draft.entry().targetCampaignSnapshot().name();
        }
        RegionTab r = (RegionTab) cMap.get(DimKey.REGION);
        TargetingTab t = (TargetingTab) cMap.get(DimKey.TARGETING);
        BiddingTab b = (BiddingTab) cMap.get(DimKey.BIDDING);
        CreativeTab c = (CreativeTab) cMap.get(DimKey.CREATIVE);
        String resolved = resolveNamingTemplate(
                draft.campaign().nameTemplate(),
                new MacroContext(
                        plan.objective(),
                        r != null ? r.name() : "",
                        t != null ? t.name() : "",
                        b != null ? b.name() : "",
                        c != null ? c.name() : "",
                        placementLabel,
                        dateUtc,
                        padTwo(campaignSeq)
                )
        );
        return deduplicateName(resolved, seenNames);
    }

    private static void classifyDims(SplitRules split, List<DimKey> campaignDims, List<DimKey> adGroupDims) {
        if ("campaign".equals(split.region())) {
            campaignDims.add(DimKey.REGION);
        } else {
            adGroupDims.add(DimKey.REGION);
        }
        if ("campaign".equals(split.targeting())) {
            campaignDims.add(DimKey.TARGETING);
        } else {
            adGroupDims.add(DimKey.TARGETING);
        }
        if ("campaign".equals(split.bidding())) {
            campaignDims.add(DimKey.BIDDING);
        } else {
            adGroupDims.add(DimKey.BIDDING);
        }
        if ("campaign".equals(split.creative())) {
            campaignDims.add(DimKey.CREATIVE);
        } else if ("ad_group".equals(split.creative())) {
            adGroupDims.add(DimKey.CREATIVE);
        }
    }

    private static List<List<Object>> cartesian(List<DimKey> dims, WorkspaceDraftPayload draft) {
        List<List<Object>> acc = new ArrayList<>();
        acc.add(List.of());
        for (DimKey dim : dims) {
            List<?> items = switch (dim) {
                case REGION -> draft.regions();
                case TARGETING -> draft.targetings();
                case BIDDING -> draft.biddings();
                case CREATIVE -> draft.creatives();
            };
            List<List<Object>> next = new ArrayList<>();
            for (List<Object> prev : acc) {
                for (Object item : items) {
                    List<Object> combined = new ArrayList<>(prev);
                    combined.add(item);
                    next.add(combined);
                }
            }
            acc = next;
        }
        return acc;
    }

    private static Map<DimKey, Object> toDimMap(List<DimKey> dims, List<Object> values) {
        Map<DimKey, Object> map = new HashMap<>();
        for (int i = 0; i < dims.size(); i++) {
            map.put(dims.get(i), values.get(i));
        }
        return map;
    }

    private static EffectivePlan resolveEffectivePlan(WorkspaceDraftPayload draft) {
        String mode = draft.entry().mode();
        TargetCampaignSnapshot snap = draft.entry().targetCampaignSnapshot();
        boolean isAppend = "append".equals(mode) && snap != null;

        String objective = isAppend ? snap.objective() : draft.basic().objective();
        String campaignType = isAppend ? snap.campaignType() : draft.entry().campaignType();
        String budgetMode = isAppend ? snap.budgetMode() : draft.campaign().budgetMode();
        String cboType = null;
        Double cboAmount = null;
        if ("cbo".equals(budgetMode)) {
            cboType = isAppend ? (snap.cboBudgetType() != null ? snap.cboBudgetType() : "daily")
                    : draft.campaign().cboBudgetType();
            cboAmount = isAppend ? (snap.cboBudgetAmount() != null ? snap.cboBudgetAmount() : 500.0)
                    : draft.campaign().cboBudgetAmount();
        }
        return new EffectivePlan(mode, objective, campaignType, budgetMode, cboType, cboAmount);
    }

    private static double computeDailyBudget(
            EffectivePlan plan,
            List<CompiledCampaign> campaigns,
            List<CompiledAdGroup> adGroups
    ) {
        double total = 0.0;
        if ("cbo".equals(plan.effectiveBudgetMode())) {
            if ("daily".equals(plan.cboBudgetType()) && plan.cboBudgetAmount() != null) {
                total = campaigns.size() * plan.cboBudgetAmount();
            }
        } else {
            for (CompiledAdGroup ag : adGroups) {
                if ("daily".equals(ag.effectiveBudgetType()) && ag.effectiveBudgetAmount() != null) {
                    total += ag.effectiveBudgetAmount();
                }
            }
        }
        return Math.round(total * 100.0) / 100.0;
    }

    private static boolean anyCampaignSplit(SplitRules split) {
        return "campaign".equals(split.region())
                || "campaign".equals(split.targeting())
                || "campaign".equals(split.bidding())
                || "campaign".equals(split.creative());
    }

    private static int countCampaignFactor(SplitRules split, int r, int t, int b, int c) {
        return ("campaign".equals(split.region()) ? r : 1)
                * ("campaign".equals(split.targeting()) ? t : 1)
                * ("campaign".equals(split.bidding()) ? b : 1)
                * ("campaign".equals(split.creative()) ? c : 1);
    }

    private static int countAdGroupFactor(SplitRules split, int r, int t, int b, int c) {
        return ("ad_group".equals(split.region()) ? r : 1)
                * ("ad_group".equals(split.targeting()) ? t : 1)
                * ("ad_group".equals(split.bidding()) ? b : 1)
                * ("ad_group".equals(split.creative()) ? c : 1);
    }

    private static CompileFormula formula(
            int r, int t, int b, int c, int campaigns, int adGroups, int ads, double dailyBudget
    ) {
        String expr = r + " 地区组 × " + t + " 定向包 × " + b + " 出价组 × " + c + " 创意组";
        return new CompileFormula(r, t, b, c, campaigns, adGroups, ads, dailyBudget, expr);
    }

    private static int safeSize(List<?> list) {
        return list == null ? 0 : list.size();
    }

    private static boolean isBlank(String val) {
        return val == null || val.isBlank();
    }

    private static String safeStr(String val) {
        return val == null ? "" : val;
    }

    private static String padTwo(int num) {
        return num < 10 ? "0" + num : String.valueOf(num);
    }

    private enum DimKey {
        REGION, TARGETING, BIDDING, CREATIVE
    }

    private record EffectivePlan(
            String mode,
            String objective,
            String campaignType,
            String effectiveBudgetMode,
            String cboBudgetType,
            Double cboBudgetAmount
    ) {
    }

    private record BuildTreeContext(
            WorkspaceDraftPayload draft,
            EffectivePlan plan,
            String placementLabel,
            String dateUtc,
            Set<String> excludedGroupKeys,
            List<DimKey> adGroupDims,
            List<List<Object>> adGroupCombos
    ) {
    }

    private record AdGroupMeta(
            String campaignKey,
            String campaignName,
            String adGroupKey,
            int globalAdGroupIdx,
            int agSeq
    ) {
    }

    public record MacroContext(
            String objective,
            String region,
            String targeting,
            String bidding,
            String creative,
            String placement,
            String dateUtc,
            String seq
    ) {
    }
}
