import { z } from "zod";

const serverEnvSchema = z.object({
  DATABASE_URL: z
    .string()
    .min(1, "DATABASE_URL 未配置，请设置 Neon PostgreSQL 连接串"),
  AUTH_SECRET: z
    .string()
    .min(16, "AUTH_SECRET 必须配置且长度不少于 16 个字符，严禁硬编码或随机生成"),
  BLOB_READ_WRITE_TOKEN: z.string().optional(),
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.trim().length < 16) {
    throw new Error(
      "环境变量 AUTH_SECRET 未配置或长度不足 16 位，请先在环境变量中显式配置"
    );
  }
  return secret;
}

export function getDatabaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url || url.trim().length === 0) {
    throw new Error("环境变量 DATABASE_URL 未配置，请配置 Neon PostgreSQL 连接串");
  }
  return url;
}

export function isBlobConfigured(): boolean {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  return Boolean(token && token.trim().length > 0);
}

export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

export function validateServerEnv(): ServerEnv {
  return serverEnvSchema.parse({
    DATABASE_URL: process.env.DATABASE_URL,
    AUTH_SECRET: process.env.AUTH_SECRET,
    BLOB_READ_WRITE_TOKEN: process.env.BLOB_READ_WRITE_TOKEN,
    NODE_ENV: process.env.NODE_ENV ?? "development",
  });
}
