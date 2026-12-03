# 06: Neon 生产库同步、Vercel 环境变量与 Blob 部署初始化（Ops · 可选）

**构建内容：** 当需要将本项目发布至公网 Vercel 环境时，完成云端 Neon PostgreSQL Schema 推送与主数据 Seed、Vercel 环境变量配置、Vercel Blob 对象存储生产通道校验及线上全链路冒烟测试。

**Blocked by:** 05: 原型全量对齐（定向包/创意/标题包）、本地媒体上传、常用包管理与模板复用（P1）

**Status:** deferred (参见 [ADR-0007](../../../adr/0007-local-first-zero-config-embedded-pglite.md)：当前交付收敛为本地零配置嵌入式 PGlite 形态，无需强制部署至 Vercel；如需上云按本清单执行即可)

- [ ] **Neon 生产数据库初始化**：配置生产 `DATABASE_URL`，执行 `npm run db:push` 同步全部 16 张表与部分唯一索引/联合唯一索引，并执行 `npm run db:seed` 完成全局主数据与预置素材幂等写入
- [ ] **Vercel 环境变量与 Blob Store 绑定**：在 Vercel 项目中配置 `DATABASE_URL`、`AUTH_SECRET`（独立生产强随机密钥）与 `BLOB_READ_WRITE_TOKEN`（绑定 Vercel Blob Store）
- [ ] **生产构建与部署**：执行 `vercel deploy --prod` 完成 Vercel Serverless 生产环境部署
- [ ] **线上探活与冒烟验收**：验证 `GET /api/health` 返回 `database.connected = true` 且 `blob.configured = true`（`mode = "vercel_blob"`）；在生产域名完成「一键体验」、编辑自动保存、媒体直传、预览校验、事务提交与历史任务回看全链路冒烟
