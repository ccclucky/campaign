---
status: accepted
---

# 采用“单飞防抖自动存草稿 + 单模块独立资产包”的双轨持久化机制

为了既彻底消除大表单数据暂存在浏览器内存中的丢失风险，又避免强迫投放优化师在 9 个模块上逐个手动点击“确定”造成操作割裂，系统采用业内标准的双轨持久化方案：每个登录用户维护一条 `is_active = true` 的活跃草稿（数据库层通过部分唯一索引 `UNIQUE (user_id) WHERE is_active = true` 强制唯一），任意模块编辑后 1 秒防抖写入 Neon PostgreSQL 的 `ad_drafts`（前端采用严格的**单飞串行队列**——不对写请求使用 `AbortController` 强行取消，避免服务端已递增 `version` 而前端丢弃响应导致虚假 `409`——配合表内递增 `version` 乐观锁防多端竞态，遇 `409` 提示同步）；地区组、定向包、创意组各自保留独立的「保存为常用包」动作写入独立常用包表供跨任务复用（导入时采用 Copy-on-Load）。仅当用户在「预览演示」卡片页点击「确认创建并保存」时，才通过 Neon WebSocket 短生命周期连接池交互式事务（含 `users` 行锁防配额超卖）与 `client_request_id` 幂等键冻结写入 `ad_tasks`、`campaigns`、`ad_groups`（含 `task_id`）、`ads` 与 `platform_deployments`。
