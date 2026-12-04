# 跨平台广告批量创建工作台（Bulk Ad Creator）

面向效果广告投放优化师的跨平台批量创建工作台，采用 **Java 17（Spring Boot 3.4.5 + Maven 4 模块 + MyBatis-Plus + Alibaba Druid + Flyway + PGlite/PostgreSQL）+ React 19 SPA（Vite 6 + TypeScript strict + Tailwind CSS v4 + TanStack Query v5 + Zustand v5）** Monorepo 架构。

---

## 1. 仓库拓扑

```text
campaign/
├── contracts/openapi/campaign-api.yaml   # OpenAPI 3.1 唯一接口契约真相源
├── backend/                              # Java 17 + Spring Boot 3 多模块后端
│   ├── campaign-domain/                  # 纯 Java 领域模型、3 层笛卡尔积编译器、TikTok/Meta 适配器（零框架依赖）
│   ├── campaign-application/             # UseCase 用例编排、@Transactional 事务边界与出入站 Port
│   ├── campaign-infrastructure/          # MyBatis-Plus PO/Mapper、PgJsonb/UuidTypeHandler、Druid、Flyway SQL
│   └── campaign-api-web/                 # REST Controller、RFC 9457 全局异常、HttpOnly Cookie 鉴权、ArchUnit 守护
├── front/                                # 纯 React 19 + Vite 6 SPA 前端
│   └── src/features/                     # auth / workspace / assets / tasks / health 垂直切片
├── docs/                                 # 中文架构设计、ADR 决策记录、黄金切片指南与规格工单
├── scripts/                              # PGlite Socket 启动脚本与全栈零信任门禁脚本
└── Makefile                              # 一键启动与全栈校验入口
```

---

## 2. 本地零配置一键启动

无需手工安装 PostgreSQL 或配置复杂环境变量，使用内置 **PGlite Socket**（`127.0.0.1:5432`）配合 Spring Boot `local` Profile 与 Flyway 自动建表：

```bash
# 1. 启动本地 PGlite Socket + Java 后端 (8080) + React 前端 (5173)
make dev
```

浏览器打开 **http://localhost:5173**，点击 **「一键体验」** 即可自动生成隔离访客工作区并导入 `2 × 2 × 1 × 2 = 8 个广告组` 跨平台演示配置。

> 生产环境切换至标准 PostgreSQL 时，仅需启用 `prod` Profile 并注入标准数据库连接参数，业务代码零改动。

---

## 3. 核心架构与工程文档索引

| 文档 | 说明 |
| :--- | :--- |
| [GLOSSARY.md](./GLOSSARY.md) | 领域术语表（登录用户、广告账户、渠道发帖身份、常用包、标题包等） |
| [docs/architecture/SYSTEM_DESIGN.md](./docs/architecture/SYSTEM_DESIGN.md) | 系统架构全景图与核心技术权衡 |
| [docs/architecture/invariants.md](./docs/architecture/invariants.md) | 10 条不可违背的工程铁律（由 ArchUnit / Checkstyle / ESLint 硬拦截） |
| [docs/architecture/golden-slice-guide.md](./docs/architecture/golden-slice-guide.md) | 黄金垂直切片开发指南（以 `region_groups` 为全仓范本） |
| [docs/adr/0008-java-react-monorepo-architecture.md](./docs/adr/0008-java-react-monorepo-architecture.md) | ADR-0008：Java 17 + Spring Boot 3 + React 19 SPA Monorepo 架构演进 |
| [docs/adr/0009-agent-governance-and-human-readable-docs.md](./docs/adr/0009-agent-governance-and-human-readable-docs.md) | ADR-0009：Agent 治理规范与中文双轨文档体系 |
| [docs/specs/java-react-monorepo/spec.md](./docs/specs/java-react-monorepo/spec.md) | 重构规格说明书与 01–04 号追踪工单 |

---

## 4. 全栈零信任验证门禁

```bash
make verify
# 等价于依次执行：
# 1. 分支保护检查（严禁在 main 分支操作）
# 2. cd backend && mvn test checkstyle:check   （纯领域/用例单测 + ArchUnit + Checkstyle）
# 3. cd front && npm run typecheck && npm run lint && npm test
```
