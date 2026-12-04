package com.campaign.application.usecase;

import com.campaign.application.port.AdDraftRepositoryPort;
import com.campaign.application.port.CreativeGroupRepositoryPort;
import com.campaign.application.port.RegionGroupRepositoryPort;
import com.campaign.application.port.TargetingPackageRepositoryPort;
import com.campaign.domain.model.CreativeExtensions;
import com.campaign.domain.model.TargetingExtensions;
import com.campaign.domain.model.UserId;
import java.time.Instant;
import java.util.List;

/**
 * 为「一键体验」访客导入 2×2×1×2 演示常用包与活跃工作草稿。
 */
public final class DemoSeedSupport {

    private DemoSeedSupport() {
    }

    static DemoImportSummary importForGuest(
            UserId userId,
            RegionGroupRepositoryPort regionRepo,
            TargetingPackageRepositoryPort targetingRepo,
            CreativeGroupRepositoryPort creativeRepo,
            AdDraftRepositoryPort draftRepo
    ) {
        regionRepo.insert(userId, "北美核心区", List.of("美国 (US)", "加拿大 (CA)"), List.of("英语"));
        regionRepo.insert(
                userId,
                "西欧高客单区",
                List.of("英国 (GB)", "德国 (DE)", "法国 (FR)"),
                List.of("英语", "德语", "法语")
        );

        TargetingExtensions beautyExt = new TargetingExtensions(
                "all", List.of(), List.of(), List.of(), List.of(),
                List.of(), List.of(), List.of(), "all", "不限",
                List.of(), List.of("WIFI", "5G"), List.of(), "不限",
                "all", new TargetingExtensions.DevicePriceRange(200, 1500)
        );
        targetingRepo.insert(
                userId,
                "18-34美妆核心人群",
                "female",
                List.of("18-24", "25-34"),
                "ios",
                "high",
                List.of("美妆护肤护理", "服饰鞋帽箱包"),
                beautyExt
        );
        targetingRepo.insert(
                userId,
                "25-44泛人群放量包",
                "all",
                List.of("25-34", "35-44"),
                "all",
                "all",
                List.of("家居日用品"),
                TargetingExtensions.empty()
        );

        creativeRepo.insert(
                userId,
                "爆款开箱15s竖屏",
                List.of("asset_v_916_unbox"),
                List.of("3 秒焕亮水光肌，秋冬修护口碑爆款，限时买一赠小样！"),
                "web",
                "https://shop.novaglow.test/products/serum",
                "立即购买",
                CreativeExtensions.empty()
        );
        creativeRepo.insert(
                userId,
                "前后对比24s竖屏",
                List.of("asset_v_916_compare"),
                List.of("连续使用 7 天真实对比，敏感肌也能安心入的修护精华！"),
                "web",
                "https://shop.novaglow.test/products/serum",
                "查看详情",
                CreativeExtensions.empty()
        );

        draftRepo.insertActiveDraft(userId, "演示工作草稿 (2×2×1×2)", buildDemoDraftJson());
        return new DemoImportSummary(2, 2, 1, 2, 8);
    }

    private static String buildDemoDraftJson() {
        String nowIso = Instant.now().toString().substring(0, 16);
        return """
                {
                  "entry":{
                    "mode":"create","targetCampaignId":null,
                    "targetCampaignSnapshot":null,"campaignType":"manual"
                  },
                  "basic":{
                    "platforms":["tiktok","meta"],
                    "channelBindings":{
                      "tiktok":{
                        "adAccountId":"acc_tt_us_01",
                        "identityId":"id_tt_brand_01",
                        "pixelId":"px_tt_us_01"
                      },
                      "meta":{
                        "adAccountId":"acc_meta_us_01",
                        "identityId":"id_meta_page_01",
                        "pixelId":"px_meta_us_01"
                      }
                    },
                    "objective":"销量","productId":"prod_glow_serum","clickTrackingUrl":""
                  },
                  "campaign":{
                    "nameTemplate":"{推广目标}_{日期}_{序号}","budgetMode":"abo",
                    "cboBudgetType":"daily","cboBudgetAmount":500
                  },
                  "delivery":{
                    "adGroupNameTemplate":"{推广目标}_{地区组}_{定向包}_{出价组}_{创意组}",
                    "optimizationLocation":"landing_page"
                  },
                  "regions":[
                    {"id":"reg_demo_us","name":"北美核心区","mode":"include",
                     "countries":["美国 (US)","加拿大 (CA)"],"languages":["英语"],"tags":["T1核心市场"]},
                    {"id":"reg_demo_eu","name":"西欧高客单区","mode":"include",
                     "countries":["英国 (GB)","德国 (DE)","法国 (FR)"],
                     "languages":["英语","德语","法语"],"tags":["高客单区"]}
                  ],
                  "placement":{
                    "type":"auto","pangleBlockList":"none","searchAdsEnabled":true,
                    "commentsEnabled":true,"videoDownloadEnabled":false,"videoSharingEnabled":true
                  },
                  "targetings":[
                    {"id":"tgt_demo_beauty","name":"18-34美妆核心人群","gender":"female",
                     "ages":["18-24","25-34"],"os":"ios","spendingPower":"high",
                     "interests":["美妆护肤护理","服饰鞋帽箱包"]},
                    {"id":"tgt_demo_broad","name":"25-44泛人群放量包","gender":"all",
                     "ages":["25-34","35-44"],"os":"all","spendingPower":"all","interests":["家居日用品"]}
                  ],
                  "biddings":[
                    {"id":"bid_demo_conv","name":"转化出价-日预算80USD","budgetType":"daily","budgetAmount":80,
                     "startTime":"%s","endTime":null,"optimizationGoal":"conversion",
                     "bidStrategy":"cost_cap","bidAmount":1.2,"pacing":"standard"}
                  ],
                  "creativeSettings":{
                    "smartCreativeEnabled":false,"adNameTemplate":"{创意组}_{序号}",
                    "sparkAdsEnabled":false,"customIdentityEnabled":false,
                    "customIdentityName":"","interactiveStyle":"none"
                  },
                  "creatives":[
                    {"id":"cre_demo_unbox","name":"爆款开箱15s竖屏","assetIds":["asset_v_916_unbox"],
                     "adTexts":["3 秒焕亮水光肌，秋冬修护口碑爆款，限时买一赠小样！"],
                     "landingPageType":"web",
                     "landingPageUrl":"https://shop.novaglow.test/products/serum","cta":"立即购买"},
                    {"id":"cre_demo_compare","name":"前后对比24s竖屏","assetIds":["asset_v_916_compare"],
                     "adTexts":["连续使用 7 天真实对比，敏感肌也能安心入的修护精华！"],
                     "landingPageType":"web",
                     "landingPageUrl":"https://shop.novaglow.test/products/serum","cta":"查看详情"}
                  ],
                  "splitRules":{"region":"ad_group","targeting":"ad_group","bidding":"ad_group","creative":"ad_group"}
                }
                """.formatted(nowIso);
    }

    public record DemoImportSummary(
            int regionGroups,
            int targetingPackages,
            int biddingTabs,
            int creativeGroups,
            int estimatedAdGroups
    ) {
    }
}
