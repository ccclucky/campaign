import { z } from "zod";

const LOCAL_DEV_DEFAULT_DB_URL = "pglite://local";
const LOCAL_DEV_DEFAULT_AUTH_SECRET =
  "local-dev-bulk-ad-creator-secret-key-min-32-chars";

const serverEnvSchema = z.object({
  DATABASE_URL: z.string().min(1),
  AUTH_SECRET: z
    .string()
    .min(16, "AUTH_SECRET 长度不少于 16 个字符"),
  BLOB_READ_WRITE_TOKEN: z.string().optional(),
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

export function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET?.trim();
  if (secret && secret.length >= 16) {
    return secret;
  }
  if (isProduction()) {
    throw new Error(
      "生产环境必须显式配置长度不少于 16 位的 AUTH_SECRET 环境变量"
    );
  }
  return LOCAL_DEV_DEFAULT_AUTH_SECRET;
}

export function getDatabaseUrl(): string {
  const url = process.env.DATABASE_URL?.trim();
  if (url && url.length > 0) {
    return url;
  }
  return LOCAL_DEV_DEFAULT_DB_URL;
}

export function isBlobConfigured(): boolean {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  return Boolean(token && token.trim().length > 0);
}

export function validateServerEnv(): ServerEnv {
  return serverEnvSchema.parse({
    DATABASE_URL: getDatabaseUrl(),
    AUTH_SECRET: getAuthSecret(),
    BLOB_READ_WRITE_TOKEN: process.env.BLOB_READ_WRITE_TOKEN,
    NODE_ENV: process.env.NODE_ENV ?? "development",
  });
}
