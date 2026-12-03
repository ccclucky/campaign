---
status: accepted
---

# 采用“预置静态素材 + Vercel Blob 客户端直传”的媒体存储方案

由于 Vercel Serverless 单次请求体存在 4.5 MB 硬限制且 Neon 定位为关系型元数据存储（不适合存入视频/图片二进制大文件），媒体文件本身绝不写入数据库。系统将 6~10 套预置演示素材存放于 `public/assets/` 由 Vercel CDN 自动托管，用户自主上传的新素材通过 `@vercel/blob` 客户端直传至对象存储，Neon 的 `media_assets` 表仅持久化素材 URL 与元数据（尺寸、时长、封面与所属 `user_id`；`user_id` 为空代表全局预置共享素材）。签发上传 Token 的 Route Handler 严格校验 `HttpOnly` Cookie、单文件体积上限与 MIME 白名单；若环境未配置 `BLOB_READ_WRITE_TOKEN`，则自动降级为仅使用 `public/assets/` 预置素材库，确保本地联调与演示主链路不受阻塞。后续若上线迁移至 Cloudflare R2 或 S3/OSS，仅需替换上传适配器，表结构与前端业务代码零改动。
