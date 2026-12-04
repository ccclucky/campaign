# 系统架构与设计说明（System Design）

本文档面向技术评审人与项目研发成员，系统阐述「跨平台广告批量创建工作台（Bulk Ad Creator）」在演进为 **Java 17 (Spring Boot 3) + 纯 React 19 SPA + Monorepo** 后的整体架构设计、核心领域模型、关键一致性链路以及工程化治理体系。

## 1. 设计目标与核心挑战

效果广告投放优化师在日常工作中需要同时向 **TikTok Ads** 与 **Meta Ads** 批量创建数十至数百个广告组，核心工程挑战集中在四点：

1. **跨平台差异收敛**：不同渠道的账户主体、版位、定向字段与校验规则差异巨大，系统必须通过统一标准模型抽象共性，并用可插拔适配器吸收渠道差异。
2. **组合爆炸与强规则约束**：地区组、定向包、出价和预算、创意组在三层拆分规则下产生笛卡尔积组合，叠加 CBO/ABO 预算联动、追加已有推广系列（Append）锁定与命名宏变量解析，必须保证编译逻辑唯一且可预测。
3. **高一致性写链路**：工作台支持自动保存草稿与批量提交，必须防并发覆盖（单飞乐观锁）、防重复提交（幂等键）、防超额投放（UTC 月度配额硬拦截）以及多表原子落库。
4. **可持续演进的工程边界**：后端切换为 Java 后，必须通过编译期模块隔离与架构测试防止分层腐化；前端必须拆解存量巨型组件（原 `WorkspaceEditor.tsx` 达 199KB），并建立面向人类与 AI Coding Agent 的双轨规范体系。

## 2. 系统全景与 Monorepo 架构

项目采用 `front/` + `backend/` 双核心目录的 Polyglot Monorepo 结构，前后端通过 **OpenAPI 3.1 契约**解耦并双向生成强类型代码，彻底消除手写接口定义导致的前后端漂移。

```mermaid
flowchart TB
    subgraph Client["front/ (React 19 + Vite + TypeScript)"]
        UI["工作台 / 资产库 / 预览演示 / 历史任务"]
        TQ["TanStack Query (服务端状态)"]
        ZS["Zustand (纯 UI 交互态)"]
        GenTS["OpenAPI 生成 TS 客户端"]
        UI --> TQ --> GenTS
        UI --> ZS
    end

    subgraph Contract["contracts/ (唯一契约真相源)"]
        OAS["openapi/campaign-api.yaml"]
        Golden["fixtures/compiler-golden-cases.json"]
    end

    subgraph Server["backend/ (Java 17 + Spring Boot 3 + Maven)"]
        Web["campaign-api-web (REST Controller / 全局异常 / ArchUnit)"]
        App["campaign-application (UseCase / 事务 / 配额 / Port)"]
        Domain["campaign-domain (纯 Java: 编译器 + TikTok/Meta 适配器)"]
        Infra["campaign-infrastructure (MyBatis-Plus / Druid / Flyway / 媒体存储)"]
        Web --> App
        Web --> Infra
        App --> Domain
        Infra --> Domain
        Infra --> App
    end

    subgraph Storage["数据与存储层"]
        PGlite["本地默认: PGlite Socket (127.0.0.1:5432)"]
        PG["生产/测试: PostgreSQL 16"]
        Media["本地 .data/uploads/ 或对象存储"]
    end

    GenTS -->|"/api (开发期 Vite Proxy / 生产期同源网关)"| Web
    OAS -.->|"代码生成"| GenTS
    OAS -.->|"生成 API 接口"| Web
    Infra --> PGlite
    Infra -.->|"切换 Profile 零改动"| PG
    Infra --> Media
```

## 3. 后端工程化设计（Java 17 + Spring Boot 3 + Maven 4 模块）

为了避免 Java 项目随需求叠加退化为“贫血脚本 + Controller 直连 Mapper”，`backend/` 在 Maven 层面强制拆分为 4 个物理子模块，依赖方向严格单向收敛：

| Maven 子模块 | 核心职责 | 严禁出现的依赖或行为 |
| :--- | :--- | :--- |
| `campaign-domain` | 标准广告领域模型、3 层笛卡尔积编译器、命名宏解析、300 广告组熔断、`ChannelAdapter`（TikTok / Meta） | **零框架依赖**：禁止引入任何 `spring-*`、MyBatis-Plus、Jackson 或 JDBC |
| `campaign-application` | 按业务用例拆分的 Command/Query Service、事务边界、月度配额校验、出入站 Port 接口 | 不感知 HTTP Servlet、不依赖底层 Mapper 或 SQL 细节 |
| `campaign-infrastructure` | MyBatis-Plus Mapper/PO、`PgJsonbTypeHandler` / `PgUuidTypeHandler`、Druid 数据源、Flyway SQL、媒体与会话实现 | 禁止反向承载业务编排规则；禁止省略 `user_id` 租户条件 |
| `campaign-api-web` | 实现 OpenAPI 生成接口的 Controller、DTO <-> Domain 显式映射、RFC 9457 全局异常、Spring Security、ArchUnit 守护测试 | 禁止直接注入 `*Mapper`；禁止在 Controller 标注 `@Transactional` |

### 3.1 数据访问层与 PGlite / PostgreSQL 双形态兼容

- **MyBatis-Plus 工程化封装**：
  - 所有 PostgreSQL `JSONB` 列通过强类型 Java Record + `PgJsonbTypeHandler` 映射，禁止使用 `Map<String, Object>` 透传业务载荷。
  - 启用 `OptimisticLockerInnerInterceptor` 接管 `ad_drafts.version` 乐观锁；数据库结构变更完全由 **Flyway** 版本化 SQL 管理（`V1__init_schema.sql` 完整迁移 16 张表）。
- **Druid + PGlite 本地零配置方案**：
  - 本地开发通过官方 `@electric-sql/pglite-socket` 将 `.data/pglite/local` 暴露为标准 PostgreSQL TCP 端口，Java 侧照常使用 PostgreSQL JDBC + `druid-spring-boot-3-starter` 连接，延续**零 Docker 一键启动**体验。
  - 通过 Spring Profile 隔离连接池策略：`local` 环境针对 PGlite 单连接特性将 Druid 收紧为单连接安全模式（`initial-size: 1`, `max-active: 1`）；`prod` 环境无缝切换至标准 PostgreSQL 与高并发连接池参数，业务代码零改动。

### 3.2 多租户隔离与统一错误协议

- **强类型租户隔离**：鉴权过滤器从 HttpOnly Cookie 解析出不可变 `AuthenticatedUser(UserId)`，所有仓储 Port 方法签名强制显式传入 `UserId ownerId`，并通过 ArchUnit 静态校验，彻底杜绝越权访问他人草稿、常用包或任务。
- **统一异常响应**：全局 `@RestControllerAdvice` 将业务异常映射为标准 RFC 9457 `ProblemDetail`（含 `code`、`message`、`traceId`、`fieldErrors`），覆盖 `DRAFT_VERSION_CONFLICT (409)`、`IDEMPOTENCY_KEY_CONFLICT (409)`、`AD_GROUP_LIMIT_EXCEEDED (422)`、`QUOTA_EXCEEDED (422)` 等稳定错误码。

## 4. 核心领域模型与 16 张库表关系

数据模型严格延续 ADR-0001 的「5 大平台无关不变量 + JSONB 扩展」设计，共 16 张 PostgreSQL 表，按职责分为四组：主数据（`ad_accounts`、`identities`、`products`、`pixels`）、个人资产库（`media_assets`、`region_groups`、`targeting_packages`、`creative_groups`、`ad_title_packages`）、工作态草稿（`ad_drafts`）以及发布任务与三层结果（`ad_tasks`、`campaigns`、`ad_groups`、`ads`、`platform_deployments`）。

```mermaid
erDiagram
    users ||--o{ ad_drafts : "活跃草稿(单飞唯一)与模板"
    users ||--o{ region_groups : "常用地区组"
    users ||--o{ targeting_packages : "常用定向包"
    users ||--o{ creative_groups : "常用创意组"
    users ||--o{ ad_title_packages : "常用标题包"
    users ||--o{ media_assets : "自传素材"
    users ||--o{ ad_tasks : "批量创建任务"

    ad_tasks ||--o{ campaigns : "生成推广系列"
    campaigns ||--o{ ad_groups : "包含广告组"
    ad_groups ||--o{ ads : "包含广告"
    ad_groups ||--o{ platform_deployments : "分发至各渠道"

    ad_accounts ||--o{ identities : "挂载发帖身份"
    ad_accounts ||--o{ pixels : "挂载 Pixel"
    ad_accounts ||--o{ platform_deployments : "绑定投放账户"
```

## 5. 核心高一致性链路设计

### 5.1 领域编译引擎与多渠道插件适配

- **后端唯一权威**：将原 `compiler.ts` 与 `TikTokAdapter` / `MetaAdapter` 完整沉淀至 `campaign-domain`，对外暴露两个入口：
  1. `POST /api/drafts/active/compile-preview`（前端防抖 250ms 调用，实时返回成品广告组卡片树、宏解析结果、熔断状态与分渠道 `pass / warning / error` 校验明细）。
  2. `POST /api/tasks/submit`（提交前在服务端重新执行完整编译与适配校验，绝不信任客户端传入的预览结果）。
- **扩展性**：新增广告渠道（如 Google Ads / Snap Ads）只需在 `campaign-domain` 新增一个 `ChannelAdapter` 实现并注册，核心编译器与三层落库逻辑零修改。

### 5.2 草稿单飞乐观锁与幂等批量提交时序

```mermaid
sequenceDiagram
    actor User as 投放优化师
    participant Front as front/ (React SPA)
    participant API as backend/ (UseCase + Domain)
    participant DB as PostgreSQL / PGlite

    Note over User,DB: 链路一：活跃草稿单飞乐观锁保存
    User->>Front: 编辑工作台配置
    Front->>API: PUT /api/drafts/active (payload, version=N)
    API->>DB: UPDATE ad_drafts SET payload=?, version=N+1 WHERE user_id=? AND is_active=true AND version=N
    alt 影响行数 = 1
        DB-->>API: 更新成功 (version=N+1)
        API-->>Front: 200 OK (version=N+1)
    else 影响行数 = 0 (多标签页并发冲突)
        DB-->>API: 冲突
        API-->>Front: 409 DRAFT_VERSION_CONFLICT
        Front-->>User: 弹出版本冲突提示，避免静默覆盖
    end

    Note over User,DB: 链路二：幂等防重 + 配额校验 + 原子批量落库
    User->>Front: 点击「提交创建」
    Front->>API: POST /api/tasks/submit (client_request_id, excludedGroupKeys)
    API->>DB: 开启事务：查询 (user_id, client_request_id) 是否已存在
    alt 幂等重放命中
        DB-->>API: 返回已有 ad_tasks 快照
        API-->>Front: 200 OK (幂等返回，不重复扣减配额)
    else 首次提交
        API->>API: BulkAdCompiler 编译 + 300 广告组熔断 + 渠道适配校验
        API->>DB: 统计当月 platform_deployments.ad_count 校验月度配额
        API->>DB: 批量原子写入 ad_tasks -> campaigns -> ad_groups -> ads -> platform_deployments
        DB-->>API: 事务提交成功
        API-->>Front: 201 Created (task_id 与汇总统计)
    end
```

## 6. 前端工程化设计（`front/`）

- **状态职责严格切分**：TanStack Query 接管全部服务端数据缓存、失效刷新与竞态取消；Zustand 仅保留未提交的编辑器表单草稿、选中渠道/Tab 与弹窗状态。
- **巨型组件领域拆分**：将存量 199KB 的 `WorkspaceEditor.tsx` 拆分为 7 个内聚子模块（顶层容器、头部动作栏、渠道与主体绑定区、推广系列与预算宏区、常用包积木池区、编译预演卡片区、单飞乐观锁自动保存 Hook），ESLint 强制单组件文件不超过 300 行，兼顾人类可读性与 AI Agent 精准修改窗口。
- **类型零手写**：前端所有接口请求与响应类型全部从 `contracts/openapi/campaign-api.yaml` 自动生成至 `front/src/api/generated/`，禁止手写重复 DTO。

## 7. 工程规范与 AI Coding Agent 治理

为保证后续任何研发人员或 Coding Agent 介入都能严格遵守本架构，系统采用**“软引导 + 硬拦截”双保险**：

1. **软引导（分层文档）**：根目录 `AGENTS.md` + `backend/AGENTS.md` + `front/AGENTS.md` 明确各层红线；`docs/architecture/invariants.md` 固化 10 条系统铁律；通过 `region_groups` 端到端垂直切片沉淀黄金样本。
2. **硬拦截（自动化门禁 `make verify`）**：
   - **Git Hook**：阻断在 `main` 分支的任何提交、合并与推送。
   - **契约门禁**：OpenAPI 变更后自动校验生成代码与接口实现无漂移。
   - **后端门禁**：Maven 4 模块编译隔离 + **ArchUnit** 架构单测 + Spotless/Checkstyle + JUnit 5/Testcontainers。
   - **前端门禁**：TypeScript `strict` + ESLint（`max-lines` 与 Feature 边界规则）+ Vitest。
