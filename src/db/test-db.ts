import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import * as schema from "@/db/schema";
import { setTestDb, resetTestDb, type AppDb } from "@/db";
import { seedMasterData } from "@/db/seed-data";

export interface TestDbContext {
  client: PGlite;
  db: AppDb;
  cleanup: () => Promise<void>;
}

const CREATE_TABLES_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  monthly_quota integer NOT NULL DEFAULT 300,
  onboarding_completed boolean NOT NULL DEFAULT false,
  is_guest boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ad_accounts (
  id text PRIMARY KEY,
  platform text NOT NULL,
  name text NOT NULL,
  currency text NOT NULL DEFAULT 'USD',
  status text NOT NULL DEFAULT 'active'
);

CREATE TABLE IF NOT EXISTS identities (
  id text PRIMARY KEY,
  platform text NOT NULL,
  ad_account_id text NOT NULL REFERENCES ad_accounts(id) ON DELETE CASCADE,
  name text NOT NULL,
  identity_type text NOT NULL
);

CREATE TABLE IF NOT EXISTS products (
  id text PRIMARY KEY,
  name text NOT NULL,
  category text NOT NULL,
  default_url text NOT NULL
);

CREATE TABLE IF NOT EXISTS pixels (
  id text PRIMARY KEY,
  platform text NOT NULL,
  ad_account_id text NOT NULL REFERENCES ad_accounts(id) ON DELETE CASCADE,
  name text NOT NULL,
  external_id text NOT NULL
);

CREATE TABLE IF NOT EXISTS media_assets (
  id text PRIMARY KEY,
  user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  type text NOT NULL,
  file_url text NOT NULL,
  cover_url text NOT NULL,
  aspect_ratio text NOT NULL,
  duration_sec integer,
  created_at timestamptz NOT NULL DEFAULT now()
);
`;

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
