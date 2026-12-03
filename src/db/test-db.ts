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

CREATE TABLE IF NOT EXISTS region_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  countries jsonb NOT NULL,
  languages jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS targeting_packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  gender text NOT NULL DEFAULT 'all',
  ages jsonb NOT NULL,
  os text NOT NULL DEFAULT 'all',
  spending_power text NOT NULL DEFAULT 'all',
  interests jsonb NOT NULL,
  extensions jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS creative_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  asset_ids jsonb NOT NULL,
  ad_texts jsonb NOT NULL,
  landing_page_type text NOT NULL DEFAULT 'web',
  landing_page_url text NOT NULL,
  cta text NOT NULL DEFAULT '查看详情',
  extensions jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ad_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL DEFAULT '当前工作草稿',
  is_active boolean NOT NULL DEFAULT true,
  is_template boolean NOT NULL DEFAULT false,
  payload jsonb NOT NULL,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS ad_drafts_one_active_per_user_idx
  ON ad_drafts (user_id)
  WHERE is_active = true;

CREATE TABLE IF NOT EXISTS ad_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  client_request_id text NOT NULL,
  mode text NOT NULL,
  target_campaign_id uuid,
  platforms jsonb NOT NULL,
  split_rules jsonb NOT NULL,
  campaigns_count integer NOT NULL,
  ad_groups_count integer NOT NULL,
  ads_count integer NOT NULL,
  total_deployments_ads_count integer NOT NULL,
  status text NOT NULL DEFAULT 'completed',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS ad_tasks_user_client_request_idx
  ON ad_tasks (user_id, client_request_id);

CREATE TABLE IF NOT EXISTS campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  task_id uuid NOT NULL REFERENCES ad_tasks(id) ON DELETE CASCADE,
  name text NOT NULL,
  objective text NOT NULL,
  campaign_type text NOT NULL,
  budget_mode text NOT NULL,
  cbo_budget_type text,
  cbo_budget_amount double precision,
  extensions jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ad_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  task_id uuid NOT NULL REFERENCES ad_tasks(id) ON DELETE CASCADE,
  campaign_id uuid NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  name text NOT NULL,
  region_snapshot jsonb NOT NULL,
  targeting_snapshot jsonb NOT NULL,
  placement_snapshot jsonb NOT NULL,
  bidding_snapshot jsonb NOT NULL,
  budget_masked_by_cbo boolean NOT NULL DEFAULT false,
  effective_budget_type text,
  effective_budget_amount double precision,
  extensions jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  task_id uuid NOT NULL REFERENCES ad_tasks(id) ON DELETE CASCADE,
  ad_group_id uuid NOT NULL REFERENCES ad_groups(id) ON DELETE CASCADE,
  name text NOT NULL,
  creative_snapshot jsonb NOT NULL,
  tracking_snapshot jsonb NOT NULL,
  extensions jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS platform_deployments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  task_id uuid NOT NULL REFERENCES ad_tasks(id) ON DELETE CASCADE,
  ad_group_id uuid NOT NULL REFERENCES ad_groups(id) ON DELETE CASCADE,
  platform text NOT NULL,
  ad_account_id text NOT NULL,
  identity_id text NOT NULL,
  pixel_id text,
  ad_count integer NOT NULL,
  validation_status text NOT NULL,
  validation_messages jsonb NOT NULL DEFAULT '[]'::jsonb,
  deployed_at timestamptz NOT NULL DEFAULT now()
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
