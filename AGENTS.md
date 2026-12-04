# AGENTS.md — 跨平台广告批量创建工作台（Monorepo 根级规范）

本文件为所有接入本仓库的 AI Coding Agent 与工程师的顶层行动准则。修改任何子模块前，请同步阅读对应目录的 `AGENTS.md`（`backend/AGENTS.md` / `front/AGENTS.md`）。

## 1. 最高红线（不可违背）

1. **严禁触碰 `main` 分支**：当前架构演进在独立分支（`refactor/java-react-monorepo` 及衍生功能分支）进行，**严禁向 `main` 分支提交、合并（merge/rebase）或推送**。
2. **全中文文档约束**：本项目的所有文档（`README.md`、`GLOSSARY.md`、`docs/adr/`、`docs/architecture/`、`docs/specs/`、`docs/agents/` 及各层 `AGENTS.md`）**必须全部使用中文编写**（代码标识符、表名、HTTP 方法与行业通用缩写如 CBO/ABO/UUID/JSONB 除外）。
3. **双轨文档分工**：
   - 给人类评审看的设计文档（`README.md`、`docs/architecture/SYSTEM_DESIGN.md`、`docs/adr/`）必须简洁清晰、带架构图与设计权衡说明；
   - 给 Agent 看的约束集中在各级 `AGENTS.md` 与 `docs/architecture/invariants.md`，不得向人类设计文档倾倒冗长的执行指令。
4. **严格遵守领域术语**：所有命名、注释与文档必须严格使用根目录 `GLOSSARY.md` 中定义的标准词汇（如 `登录用户`、`广告账户`、`渠道发帖身份`、`常用包`、`标题包`、`草稿页签`、`拆分规则`、`渠道分发记录`、`月度配额`）。

## 2. 仓库拓扑与技术基线

- `front/`：纯 React 19 + Vite 6 + TypeScript (`strict`) + Tailwind CSS v4 + TanStack Query v5 + Zustand v5（已彻底移除 Next.js）。
- `backend/`：Java 17 + Spring Boot 3 + Maven 4 模块（`campaign-domain` / `campaign-application` / `campaign-infrastructure` / `campaign-api-web`）+ MyBatis-Plus + Alibaba Druid + Flyway + PGlite Socket（生产兼容标准 PostgreSQL）。
- `contracts/`：OpenAPI 3.1 唯一契约源（`contracts/openapi/campaign-api.yaml`）与编译器黄金回归用例集（`contracts/fixtures/compiler-golden-cases.json`）。
- `docs/`：人类可读架构设计（`docs/architecture/`）、架构决策记录（`docs/adr/`）、本地规格与任务单（`docs/specs/`）。

## 3. 标准开发工作流

1. **阅读前置文档**：开始任务前必读 `GLOSSARY.md`、`docs/architecture/invariants.md` 及相关 `docs/adr/`；若需求与既有 ADR 冲突，必须显式提出，不得静默覆盖。
2. **契约先行（OpenAPI-First）**：凡涉及新增或修改 API，必须先更新 `contracts/openapi/campaign-api.yaml` 并执行 `make gen` 生成后端接口与前端 TypeScript 类型，严禁手改自动生成目录。
3. **遵循黄金样本**：新增业务切片时，严格复刻 `region_groups` 黄金样本的分层结构、租户隔离写法与测试组织方式。
4. **交付前零信任验证**：完成代码改动后，必须运行 `make verify`（契约一致性 + Maven 编译/Spotless/Checkstyle/ArchUnit/单测集成测试 + 前端 TypeScript/ESLint/Vitest），全部通过后方可交付。

## 4. 本地 Issue Tracker 与领域文档索引

- 规格与任务单存放在 `docs/specs/<feature-slug>/`（不使用 GitHub Issues），详见 `docs/agents/issue-tracker.md`。
- 领域文档消费与 ADR 规范详见 `docs/agents/domain.md`。
