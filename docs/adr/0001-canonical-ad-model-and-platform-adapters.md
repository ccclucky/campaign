---
status: accepted
---

# 采用跨平台领域不变量模型、前置渠道绑定及平台插件适配架构

我们将推广系列、广告组与广告的核心表结构收敛为 5 个跨平台领域不变量（预算与排期、地域与人群、素材与文案、三层层级结构、归因监测），把平台特有属性统一沉淀到 PostgreSQL 的 `jsonb` `extensions` 字段中，而不是按广告平台分别建表或拆多套操作界面。在交互流上采用“渠道与账户统一前置”模式：用户在主工作台第 1 步「基础设置」中一次性勾选目标渠道并 1:1 绑定各自的广告账户（`ad_account_id`）、发帖身份（`identity_id`）与监测（`pixel_id`），预览页不再二次选账户，而是直接按已选渠道分 Tab 展示卡片并由可插拔的 `PlatformAdapter`（首期实现 `TikTokAdapter` 与 `MetaAdapter`）执行兼容性校验，最终通过 `platform_deployments`（含 `ad_count`）落库。
