import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import * as schema from "@/db/schema";
import { setTestDb, resetTestDb, type AppDb } from "@/db";
import { seedMasterData } from "@/db/seed-data";
import { CREATE_TABLES_SQL } from "@/db/schema-sql";

export interface TestDbContext {
  client: PGlite;
  db: AppDb;
  cleanup: () => Promise<void>;
}

export async function createTestDb(): Promise<TestDbContext> {
  const client = new PGlite();
  await client.exec(CREATE_TABLES_SQL);
  const db = drizzle(client, { schema }) as unknown as AppDb;
  setTestDb(db);
  await seedMasterData(db);

  return {
    client,
    db,
    cleanup: async () => {
      resetTestDb();
      await client.close();
    },
  };
}
