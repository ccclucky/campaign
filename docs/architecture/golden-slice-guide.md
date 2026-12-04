# 黄金垂直切片开发指南（以 `region_groups` 地区组常用包为例）

本指南以「地区组常用包（`region_groups`）」的端到端实现为全仓标准范本，供后续新增常用包、草稿、任务等垂直业务切片直接复刻。所有设计严格遵循 `docs/architecture/invariants.md` 中的 10 条架构铁律。

## 1. 全栈分层链路总览

```text
OpenAPI 契约 (contracts/openapi/campaign-api.yaml)
   ├──▶ 前端契约类型 (front/src/api/generated/schema.d.ts)
   │       └──▶ React Feature 组件 + TanStack Query (front/src/features/assets/RegionGroupPanel.tsx)
   └──▶ 后端四模块单向依赖链路：
           campaign-api-web (RegionGroupController, @CurrentUser, RFC 9457)
              └──▶ campaign-application (RegionGroupUseCase @Transactional + RegionGroupRepositoryPort)
                      ├──▶ campaign-domain (RegionGroup 纯 Java Record + UserId + DomainException)
                      └──▶ campaign-infrastructure (RegionGroupRepositoryAdapter + RegionGroupMapper + PgStringListTypeHandler)
```

## 2. 后端四模块实现规范

### 2.1 领域层（`campaign-domain`）
- **文件**：`backend/campaign-domain/src/main/java/com/campaign/domain/model/RegionGroup.java`
- **铁律**：零框架依赖，仅使用 Java 17 标准库 `record` 与 `UserId` 值对象；业务异常统一抛出 `DomainException(ErrorCode, message)`。

### 2.2 应用层（`campaign-application`）
- **Port 接口**：`backend/campaign-application/src/main/java/com/campaign/application/port/RegionGroupRepositoryPort.java`
  - **强隔离规范**：所有读写方法（`listByOwner`、`findByIdAndOwner`、`insert`、`updateByOwner`、`deleteByIdAndOwner`）必须显式接收 `UserId ownerId`，严禁提供仅凭主键 `UUID id` 的查询或删除方法。
- **UseCase 用例**：`backend/campaign-application/src/main/java/com/campaign/application/usecase/RegionGroupUseCase.java`
  - 使用构造器注入，严禁字段注入。
  - `@Transactional` 与 `@Transactional(readOnly = true)` 事务边界收敛在 UseCase 层。
  - 参数校验失败抛出 `ErrorCode.INVALID_ARGUMENT`，归属权不匹配或记录不存在统一抛出 `ErrorCode.RESOURCE_NOT_FOUND`。

### 2.3 基础设施层（`campaign-infrastructure`）
- **PO 与 TypeHandler**：`RegionGroupPo` 将 PostgreSQL `JSONB` 数组列（`countries`、`languages`）映射为强类型 `List<String>`，通过 `PgStringListTypeHandler` 读写，**严禁使用 `Map<String, Object>` 透传 `JSONB`**。
- **仓储适配器**：`backend/campaign-infrastructure/src/main/java/com/campaign/infrastructure/persistence/RegionGroupRepositoryAdapter.java`
  - 每条 MyBatis-Plus `LambdaQueryWrapper` / `LambdaUpdateWrapper` 必须同时绑定 `id` 与 `user_id` 条件（`.eq(RegionGroupPo::getUserId, ownerId.value())`）。

### 2.4 Web 接入层（`campaign-api-web`）
- **控制器**：`backend/campaign-api-web/src/main/java/com/campaign/web/controller/RegionGroupController.java`
  - 仅注入 `RegionGroupUseCase`，严禁直接注入 `*Mapper` 或标注 `@Transactional`（由 `ArchitectureGuardTest` 硬拦截）。
  - 通过 `@CurrentUser UserId userId` 从 `HttpOnly Cookie (bac_session)` 解析当前登录用户。
  - 提供静态 `toDto(RegionGroup)` 方法供 `WorkspaceController` 等聚合接口复用。
  - 异常不吞不包，交由 `GlobalExceptionHandler` 自动转换为 RFC 9457 `ProblemDetail`。

## 3. 前端切片实现规范（`front/`）

- **契约类型唯一来源**：所有请求与响应类型直接从 `@/api/generated/schema` 导入（如 `RegionGroupDto`、`RegionGroupUpsertRequest`），禁止在 Feature 内重复手写接口类型。
- **服务端状态与 UI 状态分离**：
  - 列表查询使用 `useQuery({ queryKey: ["workspace", "init"] })` 或独立切片 queryKey；
  - 新增/更新/删除使用 `useMutation`，成功后通过 `queryClient.invalidateQueries` 刷新缓存，不向 Zustand 同步服务端列表。
- **组件规模控制**：`RegionGroupPanel.tsx` 仅负责地区组展示与表单提交，与 `AssetUploadCard.tsx`、`AssetLibraryPage.tsx` 拆分为独立中小组件，单文件严格控制在 300 行以内。

## 4. 复刻检查清单（新增切片必做）

1. 更新 `contracts/openapi/campaign-api.yaml` 并同步前端 `schema.d.ts`。
2. 在 `campaign-domain` 定义强类型 `record` 与扩展配置（如有 `JSONB` 字段）。
3. 在 `campaign-application` 定义显式传入 `UserId ownerId` 的 `*RepositoryPort` 与 `@Transactional` UseCase。
4. 在 `campaign-infrastructure` 实现 PO、Mapper、强类型 `TypeHandler` 与绑定 `user_id` 的适配器。
5. 在 `campaign-api-web` 编写只依赖 UseCase 的 REST Controller，并补充纯内存 JUnit 5 单元测试。
6. 在 `front/src/features/<domain>/` 实现不超过 300 行的 React 组件与 Vitest + Testing Library 单测，运行 `mvn test checkstyle:check` 与 `npm run typecheck && npm run lint && npm test` 全绿后提交。
