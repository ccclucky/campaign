import path from "path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import * as schema from "@/db/schema";
import { CREATE_TABLES_SQL } from "@/db/schema-sql";
import { seedMasterData } from "@/db/seed-data";
import type { AppDb } from "@/db";

const globalForPglite = globalThis as unknown as {
  __localPglitePromise?: Promise<AppDb>;
};

export function isLocalPgliteUrl(url: string): boolean {
  return url.startsWith("pglite://");
}

export async function getLocalPgliteDb(url: string): Promise<AppDb> {
  if (!globalForPglite.__localPglitePromise) {
    globalForPglite.__localPglitePromise = (async () => {
      const subPath = url.replace("pglite://", "").trim() || "local";
      const dataDir = path.resolve(process.cwd(), ".next", "pglite", subPath);
      const client = new PGlite(dataDir);
      await client.exec(CREATE_TABLES_SQL);
      const db = drizzle(client, { schema }) as unknown as AppDb;
      await seedMasterData(db);
      return db;
    })();
  }
  return globalForPglite.__localPglitePromise;
}
