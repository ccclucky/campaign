import { neon, Pool } from "@neondatabase/serverless";
import { drizzle as drizzleHttp } from "drizzle-orm/neon-http";
import { drizzle as drizzleServerless } from "drizzle-orm/neon-serverless";
import * as schema from "./schema";
import { getDatabaseUrl } from "@/lib/env";
import { getLocalPgliteDb, isLocalPgliteUrl } from "@/db/local-pglite";

type HttpDb = ReturnType<typeof drizzleHttp<typeof schema>>;
type ServerlessDb = ReturnType<typeof drizzleServerless<typeof schema>>;
export type AppDb = HttpDb | ServerlessDb;

// 测试环境注入的 Drizzle 数据库实例（如 PGlite），仅在测试中使用
let injectedTestDb: AppDb | null = null;
let cachedHttpDb: AppDb | null = null;
let cachedHttpUrl: string | null = null;

export function setTestDb(db: unknown): void {
  injectedTestDb = db as AppDb;
}

export function resetTestDb(): void {
  injectedTestDb = null;
}

/**
 * 获取数据库实例（同步用于 Neon HTTP；若本地使用 pglite://，由 ensureDbReady 预热或异步获取）。
 */
export function getDb(): AppDb {
  if (injectedTestDb) {
    return injectedTestDb;
  }
  if (cachedHttpDb) {
    return cachedHttpDb;
  }
  const url = getDatabaseUrl();
  if (isLocalPgliteUrl(url)) {
    throw new Error(
      "本地 PGlite 尚未初始化，请使用 await getDbAsync() 或先调用 ensureDbReady()"
    );
  }
  const sql = neon(url);
  cachedHttpDb = drizzleHttp(sql, { schema });
  cachedHttpUrl = url;
  return cachedHttpDb;
}

export async function getDbAsync(): Promise<AppDb> {
  if (injectedTestDb) {
    return injectedTestDb;
  }
  const url = getDatabaseUrl();
  if (isLocalPgliteUrl(url)) {
    if (cachedHttpDb && cachedHttpUrl === url) {
      return cachedHttpDb;
    }
    const localDb = await getLocalPgliteDb(url);
    cachedHttpDb = localDb;
    cachedHttpUrl = url;
    return localDb;
  }
  return getDb();
}

/**
 * 交互式事务链路：按请求创建短生命周期 Neon WebSocket Pool，
 * 执行完毕在 finally 中显式调用 pool.end() 释放连接。
 */
export async function withTransaction<T>(
  fn: (tx: Parameters<Parameters<ServerlessDb["transaction"]>[0]>[0]) => Promise<T>
): Promise<T> {
  if (injectedTestDb) {
    const testDb = injectedTestDb as ServerlessDb;
    return testDb.transaction(fn);
  }
  const url = getDatabaseUrl();
  if (isLocalPgliteUrl(url)) {
    const localDb = (await getLocalPgliteDb(url)) as unknown as ServerlessDb;
    return localDb.transaction(fn);
  }
  const pool = new Pool({ connectionString: url });
  try {
    const db = drizzleServerless(pool, { schema });
    return await db.transaction(fn);
  } finally {
    await pool.end();
  }
}
