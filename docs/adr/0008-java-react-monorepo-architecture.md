---
status: accepted
---

# 演进为 Java 17 (Spring Boot 3) + 纯 React SPA 的 `front/` + `backend/` Monorepo 架构

## 背景与动因

现有实现基于 Next.js 15 全栈一体架构（Route Handler + Drizzle ORM + 嵌入式 PGlite），在原型验证阶段具备极快的交付效率，但在工程化演进与企业级评审场景下面临三项核心诉求：

1. **后端技术栈切换为 Java 企业级生态**：需要以 Java 17 + Spring Boot 3 构建结构清晰、分层严谨、具备编译期架构约束的独立后端服务，满足多模块工程化管理与团队协作标准。
2. **前后端彻底分离**：后端迁出至 Java 后，前端继续保留 Next.js（App Router / SSR / Server Actions）只会引入无谓的框架复杂度与构建负担，切换为纯 React 19 + Vite SPA 更加轻量且边界清晰。
3. **单仓库多语言协同（Monorepo）与分支隔离**：将前端（`front/`）与后端（`backend/`）统一纳入同一仓库管理，共享 OpenAPI 契约与领域文档，且全程在独立分支演进，严禁合并至 `main` 主分支。

## 与既有 ADR 的关系说明

- **延续 ADR-0001（跨平台领域不变量模型）**：完整保留 5 大核心不变量（推广系列、广告组、广告、渠道分发记录、平台无关配置）及 PostgreSQL `JSONB` 扩展设计，将原 TypeScript 编译引擎与 `TikTokAdapter` / `MetaAdapter` 迁移至 Java 纯领域模块作为唯一权威实现。
- **延续 ADR-0002 / ADR-0003 / ADR-0005 / ADR-0006**：自动开户轻量鉴权（HttpOnly Cookie 会话）、活跃草稿单飞乐观锁（`ad_drafts.version`）、常用包 Copy-on-Load、标题包及分渠道主体绑定语义保持 100% 一致。
- **演进 ADR-0004（媒体存储）**：由于后端迁移至 Java，移除 `@vercel/blob` 依赖，改为在基础设施层定义 `MediaStoragePort`，默认落盘至本地 `.data/uploads/<userId>/`，并预留标准对象存储（S3/OSS）适配扩展点。
- **演进 ADR-0007（本地零配置嵌入式 PGlite）**：保留“零 Docker、零外部云账号、本地一键启动 PGlite”的核心体验，但由 Node 进程直连改为通过官方 `@electric-sql/pglite-socket` 暴露本地 PostgreSQL TCP 协议端口，使 Java JDBC 与 Druid 连接池能够无缝连接同一套 `.data/pglite/local` 数据目录。

## 核心架构决策

1. **仓库顶层收拢为 `front/` + `backend/` Monorepo**
   - `front/`：纯 React 19 + Vite 6 + TypeScript（strict）+ Tailwind CSS v4 + TanStack Query v5 + Zustand v5；开发期通过 Vite Proxy 将 `/api` 转发至后端 `8080` 端口。
   - `backend/`：Java 17 + Spring Boot 3.4/3.5 + Maven 多模块工程，按六边形/整洁架构物理拆分为 4 个子模块：`campaign-domain`（纯 Java 领域层，零框架依赖）、`campaign-application`（用例与事务边界）、`campaign-infrastructure`（持久化与外部适配）、`campaign-api-web`（REST 控制器与启动组装）。
   - `contracts/`：存放 OpenAPI 3.1 契约与跨端编译器黄金回归用例，作为前后端接口唯一真相源。
2. **数据访问层锁定 MyBatis-Plus + Druid + Flyway + PGlite**
   - **ORM**：采用 MyBatis-Plus 3.5.x，统一封装 `PgJsonbTypeHandler` / `PgUuidTypeHandler` 映射强类型 Java 对象（严禁使用 `Map<String, Object>` 透传 `JSONB`），启用 `OptimisticLockerInnerInterceptor` 接管 `ad_drafts.version` 单飞乐观锁。
   - **连接池与驱动**：采用 Alibaba Druid（`druid-spring-boot-3-starter`）+ PostgreSQL JDBC Driver。
   - **PGlite 本地连接适配与 Profile 隔离**：由于 PGlite 本质为单连接 WASM PostgreSQL，在 `local` Profile 下通过 `@electric-sql/pglite-socket` 暴露本地端口，并将 Druid 连接池收紧为单连接安全配置（`initial-size: 1`、`max-active: 1`）；在 `prod` Profile 下无缝切换至标准 PostgreSQL 与常规并发连接池参数，业务代码零改动。
   - **Schema 迁移**：采用 Flyway 维护 16 张表的版本化 SQL，严禁手工改表或隐式自动建表。
3. **领域编译引擎归属（后端唯一权威）**
   - 3 层笛卡尔积拆分编译、命名宏解析、CBO/ABO 预算联动、Append 锁定、300 广告组熔断与渠道兼容性校验统一收口至 Java `campaign-domain` 模块，对外提供防抖预演接口与原子提交接口，避免前后端双语言实现造成规则漂移。

## 后果与权衡

- **收益**：彻底建立企业级 Java 工程分层边界，编译期即可物理阻断领域层污染；前后端共享 OpenAPI 契约杜绝接口漂移；本地继续维持零 Docker 的 PGlite 轻量复现体验。
- **代价**：本地开发需同时拉起 PGlite Socket、Spring Boot 与 Vite 三个进程（通过根级 `Makefile` 一键编排屏蔽复杂度）；PGlite 单连接模式不适用于本地高并发压测，并发乐观锁与高并发集成测试需在标准 PostgreSQL / Testcontainers 环境下验证。
