package com.campaign.application.usecase;

import java.time.Instant;

/**
 * 默认活跃草稿载荷工厂，与前端 9 大区块初始结构保持一致。
 */
public final class DefaultDraftSupport {

    private DefaultDraftSupport() {
    }

    public static String buildDefaultDraftJson() {
        String nowIso = Instant.now().toString().substring(0, 16);
        return """
                {
                  "entry":{
                    "mode":"create","targetCampaignId":null,
                    "targetCampaignSnapshot":null,"campaignType":"manual"
                  },
                  "basic":{
                    "platforms":["tiktok"],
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
                    {"id":"reg_default_1","name":"北美核心区","mode":"include",
                     "countries":["美国 (US)","加拿大 (CA)"],"languages":["英语"],"tags":["T1核心市场"]}
                  ],
                  "placement":{
                    "type":"auto","pangleBlockList":"none","searchAdsEnabled":true,
                    "commentsEnabled":true,"videoDownloadEnabled":false,"videoSharingEnabled":true
                  },
                  "targetings":[
                    {"id":"tgt_default_1","name":"18-34美妆高频人群","gender":"female",
                     "ages":["18-24","25-34"],"os":"all","spendingPower":"all",
                     "interests":["美妆护肤护理"]}
                  ],
                  "biddings":[
                    {"id":"bid_default_1","name":"转化成本上限-50刀","budgetType":"daily","budgetAmount":50,
                     "startTime":"%s","endTime":null,"optimizationGoal":"conversion",
                     "bidStrategy":"cost_cap","bidAmount":0.5,"pacing":"standard"}
                  ],
                  "creativeSettings":{
                    "smartCreativeEnabled":false,"adNameTemplate":"{创意组}_{序号}",
                    "sparkAdsEnabled":false,"customIdentityEnabled":false,
                    "customIdentityName":"","interactiveStyle":"none"
                  },
                  "creatives":[
                    {"id":"cre_default_1","name":"爆款开箱15s","assetIds":["asset_v_916_unbox"],
                     "adTexts":["3 秒焕亮水光肌，限时 7 折立即抢购！"],
                     "landingPageType":"web",
                     "landingPageUrl":"https://shop.novaglow.test/products/serum","cta":"立即购买"}
                  ],
                  "splitRules":{"region":"ad_group","targeting":"ad_group","bidding":"ad_group","creative":"ad_group"}
                }
                """.formatted(nowIso);
    }
}
