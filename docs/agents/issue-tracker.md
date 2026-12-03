# 问题与规格追踪器：本地 Markdown（`docs/specs/`）

本仓库的需求规格与任务单统一以本地 Markdown 文件形式存放在 `docs/specs/` 目录下（不使用 GitHub Issues），使规格文档、架构决策与业务代码在同一 Git 仓库中协同做版本管理。

## 命名与目录约定

- 每个功能独立一个目录：`docs/specs/<feature-slug>/`
- 需求规格说明书：`docs/specs/<feature-slug>/spec.md`
- 拆分后的子任务单：`docs/specs/<feature-slug>/issues/<NN>-<slug>.md`（从 `01` 开始顺序编号，严格一任务一文件，不合并为单文件）
- 讨论记录与进展统一追加在文件末尾的 `## 评论与进展` 标题下

## 当技能要求“发布到 Issue Tracker”时

在 `docs/specs/<feature-slug>/` 下新建对应的 Markdown 文件（若目录不存在则自动创建），并全部使用中文撰写。

## 当技能要求“读取相关任务单”时

直接读取引用路径对应的本地 Markdown 文件（用户通常会直接给出文件路径或任务编号）。

## 探索与路线图约定（Wayfinding）

供探索类技能使用，由一份主地图文件与若干子任务单组成：

- **主地图**：`docs/specs/<effort>/map.md`（记录背景笔记、已确认决策与待解迷雾）。
- **子任务单**：`docs/specs/<effort>/issues/NN-<slug>.md`（从 `01` 编号），正文描述具体问题；顶部使用 `Type:` 标记类型（`research` / `prototype` / `grilling` / `task`），使用 `Status:` 标记状态（`claimed` / `resolved`）。
- **依赖阻塞**：顶部使用 `Blocked by: NN, NN` 标记前置依赖，当所有前置文件状态均为 `resolved` 时视为解除阻塞。
- **前沿队列（Frontier）**：扫描 `docs/specs/<effort>/issues/` 中处于未解决、无阻塞且未认领的文件，按编号从小到大优先处理。
- **认领与完结**：开始处理前将 `Status:` 设为 `claimed` 并保存；完成后在文件末尾追加 `## 结论` 小节，将 `Status:` 设为 `resolved`，并把摘要与链接回写至 `map.md` 的已确认决策区。
