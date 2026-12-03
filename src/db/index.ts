import { neon, Pool } from "@neondatabase/serverless";
import { drizzle as drizzleHttp } from "drizzle-orm/neon-http";
import { drizzle as drizzleServerless } from "drizzle-orm/neon-serverless";
import * as schema from "./schema";
import { getDatabaseUrl } from "@/lib/env";

type HttpDb = ReturnType<typeof drizzleHttp<typeof schema>>;
type ServerlessDb = ReturnType<typeof drizzleServerless<typeof schema>>;
export type AppDb = HttpDb | ServerlessDb;

// 测试环境注入的 Drizzle 数据库实例（如 PGlite），仅在测试中使用
let injectedTestDb: AppDb | null = null;
let cachedHttpDb: HttpDb | null = null;
let cachedHttpUrl: string | null = null;

export function setTestDb(db: unknown): void {
  injectedTestDb = db as AppDb;
}

export function resetTestDb(): void {
  injectedTestDb = null;
}

/**
 * 普通单语句读写：使用无连接状态的 drizzle-orm/neon-http
 */
export function getDb(): AppDb {
  if (injectedTestDb) {
    return injectedTestDb;
  }
  const url = getDatabaseUrl();
  if (cachedHttpDb && cachedHttpUrl === url) {
    return cachedHttpDb;
  }
  const sql = neon(url);
  cachedHttpDb = drizzleHttp(sql, { schema });
  cachedHttpUrl = url;
  return cachedHttpDb;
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
  const pool = new Pool({ connectionString: getDatabaseUrl() });
  try {
    const db = drizzleServerless(pool, { schema });
    return await db.transaction(fn);
  } finally {
    await pool.end();
  }
}
