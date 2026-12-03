# 跨平台广告批量创建工作台（Bulk Ad Creator）

面向效果广告投放优化师的全栈批量创建工作台：支持 **TikTok Ads + Meta Ads** 跨平台统一编排、9 大区块多 Tab 积木池、三层笛卡尔积拆分编译、分渠道兼容性预检与成品广告组卡片预览、个人资产库/标题包/模板复用，以及零配置本地持久化运行。

---

## 30 秒本地启动（零外部依赖）

无需安装 PostgreSQL，无需配置 `.env`，无需任何云端账号。内置嵌入式 **PGlite（本地 PostgreSQL）** 与本地安全文件存储，启动时自动初始化 16 张表并灌入演示主数据：

```bash
npm install
npm run dev
```

浏览器打开 **http://localhost:3000**，点击登录弹窗中的 **「一键体验」** 即可自动生成独立访客工作区并导入 `2 × 2 × 1 × 2 = 8 个广告组` 跨平台演示配置。

> 本地数据库自动持久化至 `.data/pglite/local`，自传素材持久化至 `.data/uploads/`（均已加入 `.gitignore`，不受 `.next` 缓存清理影响）。

---

## 核心工程与文档索引

本项目按「领域建模 → 架构决策（ADR）→ 规格说明书（Spec）→ 追踪工单（Issues）→ 自动化测试」完整沉淀，建议评审者按以下顺序查阅：

| 文档 | 说明 |
| :--- | :--- |
| [GLOSSARY.md](./GLOSSARY.md) | 领域术语表（对齐原型与广告投放行业规范命名） |
| [docs/specs/bulk-ad-creator/spec.md](./docs/specs/bulk-ad-creator/spec.md) | 完整产品规格说明书（33 条用户故事、16 表模型、编译与适配规则、测试边界） |
| [docs/关键决策.md](./docs/关键决策.md) | 核心产品认知、技术选型权衡与工程基线记录 |
| [docs/adr/0001-canonical-ad-model-and-platform-adapters.md](./docs/adr/0001-canonical-ad-model-and-platform-adapters.md) | ADR-0001：统一标准广告模型（5 大不变量 + JSONB）与跨平台插件适配层 |
| [docs/adr/0002-auto-provisioning-auth.md](./docs/adr/0002-auto-provisioning-auth.md) | ADR-0002：自动开户轻量鉴权与「一键体验」访客工作区隔离 |
| [docs/adr/0003-dual-track-persistence.md](./docs/adr/0003-dual-track-persistence.md) | ADR-0003：活跃草稿单飞乐观锁 + 常用包 Copy-on-Load 双轨持久化 |
| [docs/adr/0004-media-storage-with-vercel-blob-and-preset-assets.md](./docs/adr/0004-media-storage-with-vercel-blob-and-preset-assets.md) | ADR-0004：预置静态素材 + 对象存储/本地双兼容媒体存储方案 |
| [docs/adr/0005-prototype-aligned-canonical-schema-and-local-p1-split.md](./docs/adr/0005-prototype-aligned-canonical-schema-and-local-p1-split.md) | ADR-0005：标题包表、强类型扩展契约与工单 05/06 解耦 |
| [docs/adr/0006-scalable-channel-asset-binding-and-atomic-form-rows.md](./docs/adr/0006-scalable-channel-asset-binding-and-atomic-form-rows.md) | ADR-0006：可扩展分渠道资产绑定与“一设置一行”原子表单排版原则 |
| [docs/adr/0007-local-first-zero-config-embedded-pglite.md](./docs/adr/0007-local-first-zero-config-embedded-pglite.md) | ADR-0007：收敛为本地零配置嵌入式 PGlite 默认运行形态 |

---

## 核心功能闭环

1. **零摩擦隔离工作区**：支持“存在即校验密码、不存在即自动开户”与「一键体验」随机访客入口，数据严格按 `user_id` 隔离。
2. **创建入口与全流程编排**：支持新建推广系列、向已有推广系列追加（Append 锁定原系列属性与拆分约束）、套用广告模板与一键复制历史任务。
3. **9 大区块 1:1 原子化工作台**：
   - **基础设置**：多渠道勾选（TikTok Ads / Meta Ads）+ 分渠道可搜索主体绑定（广告账户、TikTok 登录账户 / Facebook 主页、Pixel）+ 推广目标 + XMP 产品 + 点击监测 URL。
   - **推广系列 & 投放内容**：CBO/ABO 预算联动 + 命名宏通配符一键插入。
   - **地区组 / 版位 / 定向包 / 出价和预算 / 创意设置 / 创意组**：支持多 Tab 增删复制、批量操作、常用包保存与 Copy-on-Load 导入、20 类兴趣与高级设备/网络定向、1–5 条广告文案与标题包管理、本地拖拽上传与自传素材删除。
4. **纯函数编译引擎与「预览演示」成品卡片**：
   - 依据右侧三层拆分规则（Campaign / Ad Group / Ad）实时计算笛卡尔积组合、解析宏变量并执行 300 广告组 / 1000 广告熔断保护。
   - 按已选渠道分 Tab 呈现成品广告组卡片与 `TikTokAdapter` / `MetaAdapter` 实时校验（`pass` / `warning` / `error`），支持逻辑广告组粒度单卡剔除、UTC 自然月配额硬拦截、幂等防重与交互式事务原子落库。
5. **个人资产库与历史任务回看**：独立管理地区组、定向包、创意组、标题包、广告模板与媒体素材，按 `task_id` 精确回看并二次复制历史任务。

---

## 技术栈与质量验证

- **框架与语言**：Next.js 15 (App Router) + React 19 + TypeScript (`strict: true`) + Tailwind CSS v4 + Zustand
- **数据层与校验**：Drizzle ORM + 嵌入式 PGlite（零配置本地落盘，兼容 PostgreSQL / Neon）+ Zod 前后端唯一契约源
- **测试体系**：Vitest（纯函数领域编译/适配单测 + 服务端 Route Handler 集成测试，共 5 套测试套件）

```bash
npm run typecheck   # TypeScript 严格类型检查
npm run lint        # ESLint 规范检查
npm test            # 运行全部单元测试与集成测试
npm run build       # 生产构建验证
```
