# backend/AGENTS.md — Java 后端工程规范

本文件约束 `backend/`（Java 17 + Spring Boot 3 + Maven + MyBatis-Plus + Alibaba Druid + Flyway）的全部开发行为，与根目录 `AGENTS.md` 及 `docs/architecture/invariants.md` 共同生效。

## 1. 四模块物理分层与依赖铁律

| 模块 | 允许职责 | 严禁依赖 / 行为 |
| :--- | :--- | :--- |
| `campaign-domain` | 纯 Java 17 领域模型、3 层笛卡尔积编译器、命名宏、熔断、TikTok/Meta 渠道适配器 | **零框架依赖**：严禁引入任何 `spring-*`、MyBatis-Plus、Jackson、Servlet、JDBC |
| `campaign-application` | UseCase 用例编排、`@Transactional` 事务边界、月度配额校验、出入站 Port 接口 | 禁止依赖 Web Controller、HTTP Servlet 或底层 `*Mapper` |
| `campaign-infrastructure` | MyBatis-Plus Mapper/PO、`PgJsonbTypeHandler` / `PgUuidTypeHandler`、Druid、Flyway SQL、媒体存储与会话实现 | 禁止反向承载复杂业务规则；禁止省略 `user_id` 租户条件 |
| `campaign-api-web` | REST Controller、DTO <-> Domain 映射、RFC 9457 全局异常、Spring Security、ArchUnit 守护测试 | 禁止直接注入 `*Mapper`；禁止在 Controller 标注 `@Transactional` |

## 2. Java / MyBatis-Plus / Druid 强制红线

1. **构造器注入唯一**：所有 Spring Bean 强制使用构造器注入，严禁 `@Autowired` / `@Resource` 字段注入（由 ArchUnit 拦截）。
2. **多租户 `user_id` 显式传参**：所有私有资产/草稿/任务/推广系列相关 Port 与查询方法必须显式接收 `UserId ownerId`，禁止仅按主键查询。
3. **禁止 `Map<String, Object>` 透传 `JSONB`**：所有 PostgreSQL `JSONB` 列必须映射强类型 Java Record/DTO 并走 `PgJsonbTypeHandler`。
4. **乐观锁与迁移受控**：`ad_drafts.version` 必须走 MyBatis-Plus `OptimisticLockerInnerInterceptor`；任何表结构变更必须通过 Flyway 增量 SQL 完成。
5. **PGlite 与标准 PostgreSQL Profile 隔离**：`application-local.yml` 保持 Druid 单连接安全配置适配 PGlite Socket，`application-prod.yml` 使用标准 PostgreSQL 并发连接池，业务代码不得出现环境分支判断。

## 3. 交付前必跑验证

```bash
cd backend && mvn test checkstyle:check
```
