# 跨平台广告批量创建工作台（Bulk Ad Creator）

面向效果广告投放优化师的跨平台批量创建工作台，采用 **Java 17（Spring Boot 3.4.5 + Maven 4 模块 + MyBatis-Plus + Alibaba Druid + Flyway + 内嵌/标准 PostgreSQL）+ React 19 SPA（Vite 6 + TypeScript strict + Tailwind CSS v4 + TanStack Query v5 + Zustand v5）** 纯双服务 Monorepo 架构。

---

## 1. 仓库拓扑（仅前端 + 后端两个服务）

```text
campaign/
├── backend/                              # Java 17 + Spring Boot 3 多模块后端（8080）
│   ├── campaign-domain/                  # 纯 Java 领域模型、3 层笛卡尔积编译器、TikTok/Meta 适配器（零框架依赖）
│   ├── campaign-application/             # UseCase 用例编排、@Transactional 事务边界与出入站 Port
│   ├── campaign-infrastructure/          # MyBatis-Plus PO/Mapper、JSONB/UUID TypeHandler、Druid、内嵌 PG、Flyway
│   └── campaign-api-web/                 # REST Controller、RFC 9457 全局异常、HttpOnly Cookie 鉴权、ArchUnit 守护
├── front/                                # 纯 React 19 + Vite 6 SPA 前端（5173）
│   └── src/features/                     # auth / workspace / assets / tasks / health 垂直切片
├── contracts/openapi/campaign-api.yaml   # OpenAPI 3.1 唯一接口契约真相源
├── docs/                                 # 中文人类可读架构设计、ADR 决策记录、黄金切片指南与规格工单
└── Makefile                              # 便捷启动与全栈校验入口
```

---

## 2. 本地零配置启动（仅需启动后端 + 前端）

无需安装 PostgreSQL，无需 Docker，无需启动第三服务。Java 后端在默认 `local` Profile 下启动时**自动内置拉起 PostgreSQL 并由 Flyway 自动完成 16 张表结构建表与主数据初始化**：

### 方式一：分别启动两个服务（推荐）

```bash
# 终端 1：启动 Java 后端（8080，自动内置启动 PostgreSQL + Flyway 初始化）
cd backend && mvn install -DskipTests -q && mvn -pl campaign-api-web spring-boot:run

# 终端 2：启动 React 前端（5173，首次运行前执行一次 npm install）
cd front && npm install && npm run dev
```
> 也可以直接在 IntelliJ IDEA 中运行 `CampaignApplication` 主类启动后端。

### 方式二：一键并行启动

```bash
make dev
```

浏览器打开 **http://localhost:5173**，点击 **「一键体验」** 即可自动生成隔离访客工作区并导入 `2 × 2 × 1 × 2 = 8 个广告组` 跨平台演示配置。

> 本地数据库自动持久化至 `.data/pg-local`，自传素材持久化至 `.data/uploads/`。生产环境启用 `prod` Profile 并注入标准 PostgreSQL 连接参数即可无缝切换，业务代码零改动。

---

## 3. 架构设计与决策文档索引（面向评审人）

所有设计文档与决策记录全部使用中文编写并沉淀在根目录与 `docs/` 下，推荐按以下顺序阅读：

| 文档 | 核心内容 |
| :--- | :--- |
| [docs/architecture/SYSTEM_DESIGN.md](./docs/architecture/SYSTEM_DESIGN.md) | **系统架构全景图（Mermaid）**、Java 四模块分层、16 表 ER 图、编译/乐观锁/幂等提交时序与设计权衡 |
| [docs/关键决策.md](./docs/关键决策.md) | 产品认知、核心技术选型权衡与演进基线记录 |
| [GLOSSARY.md](./GLOSSARY.md) | 领域术语表（对齐广告投放行业标准词汇，前后端与文档唯一命名源） |
| [docs/architecture/invariants.md](./docs/architecture/invariants.md) | 10 条不可违背的工程铁律（由 ArchUnit / Checkstyle / ESLint 机器硬拦截） |
| [docs/architecture/golden-slice-guide.md](./docs/architecture/golden-slice-guide.md) | 黄金垂直切片开发指南（以 `region_groups` 演示全栈分层与租户隔离范本） |
| [docs/adr/0008-java-react-monorepo-architecture.md](./docs/adr/0008-java-react-monorepo-architecture.md) | ADR-0008：为什么选择 Java 17 + Spring Boot 3 四模块 + 纯 React SPA |
| [docs/adr/0009-agent-governance-and-human-readable-docs.md](./docs/adr/0009-agent-governance-and-human-readable-docs.md) | ADR-0009：人类可读文档与 AI Coding Agent 双轨治理体系 |
| [docs/adr/0001–0007](./docs/adr/) | 标准广告模型、自动开户鉴权、双轨持久化、媒体存储、分渠道绑定等历史关键 ADR |
| [docs/specs/java-react-monorepo/spec.md](./docs/specs/java-react-monorepo/spec.md) | 重构规格说明书与 01–04 号全闭环追踪工单 |

---

## 4. 全栈零信任验证门禁

```bash
make verify
# 等价于依次执行：
# 1. 分支保护检查（严禁在 main 分支操作）
# 2. cd backend && mvn test checkstyle:check   （纯领域/用例单测 + ArchUnit + Checkstyle）
# 3. cd front && npm run typecheck && npm run lint && npm test
```
