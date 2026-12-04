# front/AGENTS.md — React SPA 前端工程规范

本文件约束 `front/`（React 19 + Vite 6 + TypeScript strict + Tailwind CSS v4 + TanStack Query v5 + Zustand v5）的全部开发行为，与根目录 `AGENTS.md` 及 `docs/architecture/invariants.md` 共同生效。

## 1. 目录与模块边界

- `src/api/generated/`：由 `contracts/openapi/campaign-api.yaml` 自动生成，**严禁手工编辑**。
- `src/features/<domain>/`：按业务垂直切片组织（`health`、`auth`、`workspace`、`assets`、`packages`、`tasks`），跨 Feature 禁止直接引用对方内部私有组件，仅允许通过入口导出交互。
- `src/shared/`：纯展示型通用 UI 原子组件、Tailwind 主题与无状态工具函数，禁止反向依赖 `src/features/`。

## 2. 前端强制红线

1. **彻底告别 Next.js**：严禁引入任何 `next/*` 依赖或 `'use client'` 指令（由 ESLint 硬拦截）。
2. **状态职责严格分离**：
   - 所有服务端数据（工作区初始化、常用包、标题包、模板、媒体素材、草稿拉取、历史任务）必须使用 **TanStack Query** 管理；
   - **Zustand** 仅保存未提交的编辑器表单草稿态、当前选中渠道/Tab 与弹窗开关。
3. **禁止手写重复 API 类型**：所有接口入参和出参类型必须引用 `src/api/generated/schema.d.ts`。
4. **严控组件规模**：单个 `.ts` / `.tsx` 文件上限 **300 行**（由 ESLint `max-lines` 强制校验），杜绝再次出现巨型单体组件。
5. **遵循术语表**：页面文案、类型命名与测试断言严格对齐根目录 `GLOSSARY.md`。

## 3. 交付前必跑验证

```bash
cd front && npm run typecheck && npm run lint && npm test
```
