# 系统架构不变量（Architectural Invariants）

本清单定义本项目**不可违背的 10 条工程铁律**。任何人类开发者或 Coding Agent 在编写、重构或评审代码前必须核对以下条目；绝大多数条目均配有对应的自动化门禁（ArchUnit / ESLint / Git Hook / OpenAPI 校验）。

## 1. 分支保护铁律

1. **严禁合并至 `main` 主分支**：本 Monorepo 重构与后续功能演进一律在独立分支进行，禁止向 `main` 直接提交、合并或推送。

## 2. 契约与接口铁律

2. **OpenAPI 为唯一契约真相源**：新增或修改任何 HTTP 接口，必须先修改 `contracts/openapi/campaign-api.yaml` 并运行 `make gen` 同步生成后端接口与前端 TypeScript 客户端；禁止手改自动生成目录。
3. **统一 RFC 9457 错误协议**：所有非 2xx 业务错误必须映射为集中式 `ErrorCode` 枚举并由全局异常处理器输出标准 `ProblemDetail` 结构，禁止在 Controller 中吞异常或返回裸字符串。

## 3. 后端分层与领域铁律（`backend/`）

4. **领域层零框架污染**：`campaign-domain` 模块只允许使用纯 Java 17 标准库，严禁引入 Spring、MyBatis-Plus、Jackson、Servlet 或 JDBC 依赖。
5. **严格单向模块依赖**：`campaign-api-web` 不得直接注入 MyBatis-Plus `*Mapper` 或标注 `@Transactional`；所有写操作事务边界必须收敛在 `campaign-application` 的 UseCase 中。
6. **强制构造器注入**：后端所有 Bean 必须使用构造器注入，严禁在字段上使用 `@Autowired` 或 `@Resource`。
7. **多租户 `user_id` 强隔离**：所有涉及登录用户私有数据（草稿、常用包、标题包、模板、自传素材、任务、推广系列/广告组/广告/渠道分发记录）的仓储查询与写入方法，必须显式传入 `UserId ownerId` 并在 SQL 中绑定 `user_id` 条件，禁止仅凭主键查询。
8. **强类型持久化与受控迁移**：MyBatis-Plus 映射 `JSONB` 必须使用强类型 Java 对象 + 自定义 `PgJsonbTypeHandler`，禁止使用 `Map<String, Object>`；所有表结构变更必须通过 Flyway 增量 SQL 脚本完成，禁止手工改表。

## 4. 前端工程与领域边界铁律（`front/`）

9. **状态分层与组件规模控制**：服务端数据（初始化、资产库、草稿、任务历史）必须由 TanStack Query 管理，Zustand 仅存纯 UI 交互态；单组件文件上限 300 行，禁止再次堆积巨型单文件组件，禁止引入任何 `next/*` 依赖。

## 5. 业务核心一致性铁律

10. **服务端权威编译、单飞乐观锁与幂等提交**：
    - 3 层笛卡尔积编译、300 广告组熔断与 TikTok/Meta 渠道适配校验以 Java `campaign-domain` 为唯一权威，提交时必须服务端重算，绝不信任客户端预演结果。
    - 活跃草稿保存必须校验 `ad_drafts.version`，冲突返回 HTTP `409`。
    - 批量提交必须基于 `(user_id, client_request_id)` 实现幂等，并在单一事务内完成月度配额硬拦截与多表原子落库。
