import { sql } from "drizzle-orm";
import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  doublePrecision,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import type {
  Platform,
  SplitRules,
  WorkspaceDraftPayload,
} from "@/contracts/ad-creator";
import type { ValidationMessage } from "@/domain/adapters/types";

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  monthlyQuota: integer("monthly_quota").notNull().default(300),
  onboardingCompleted: boolean("onboarding_completed").notNull().default(false),
  isGuest: boolean("is_guest").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const adAccounts = pgTable("ad_accounts", {
  id: text("id").primaryKey(),
  platform: text("platform").notNull(), // 'tiktok' | 'meta'
  name: text("name").notNull(),
  currency: text("currency").notNull().default("USD"),
  status: text("status").notNull().default("active"),
});

export const identities = pgTable("identities", {
  id: text("id").primaryKey(),
  platform: text("platform").notNull(), // 'tiktok' | 'meta'
  adAccountId: text("ad_account_id")
    .notNull()
    .references(() => adAccounts.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  identityType: text("identity_type").notNull(), // 'tiktok_account' | 'facebook_page'
});

export const products = pgTable("products", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  defaultUrl: text("default_url").notNull(),
});

export const pixels = pgTable("pixels", {
  id: text("id").primaryKey(),
  platform: text("platform").notNull(), // 'tiktok' | 'meta'
  adAccountId: text("ad_account_id")
    .notNull()
    .references(() => adAccounts.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  externalId: text("external_id").notNull(),
});

export const mediaAssets = pgTable("media_assets", {
  id: text("id").primaryKey(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  type: text("type").notNull(), // 'video' | 'image' | 'carousel'
  fileUrl: text("file_url").notNull(),
  coverUrl: text("cover_url").notNull(),
  aspectRatio: text("aspect_ratio").notNull(), // '9:16' | '1:1' | '16:9' | '4:5'
  durationSec: integer("duration_sec"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// ================= 用户级独立常用包层（按 user_id 隔离、平台无关） =================

export const regionGroups = pgTable("region_groups", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  countries: jsonb("countries").$type<string[]>().notNull(),
  languages: jsonb("languages").$type<string[]>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const targetingPackages = pgTable("targeting_packages", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  gender: text("gender").notNull().default("all"),
  ages: jsonb("ages").$type<string[]>().notNull(),
  os: text("os").notNull().default("all"),
  spendingPower: text("spending_power").notNull().default("all"),
  interests: jsonb("interests").$type<string[]>().notNull(),
  extensions: jsonb("extensions")
    .$type<Record<string, unknown>>()
    .notNull()
    .default({}),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const creativeGroups = pgTable("creative_groups", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  assetIds: jsonb("asset_ids").$type<string[]>().notNull(),
  adTexts: jsonb("ad_texts").$type<string[]>().notNull(),
  landingPageType: text("landing_page_type").notNull().default("web"),
  landingPageUrl: text("landing_page_url").notNull(),
  cta: text("cta").notNull().default("查看详情"),
  extensions: jsonb("extensions")
    .$type<Record<string, unknown>>()
    .notNull()
    .default({}),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const adTitlePackages = pgTable("ad_title_packages", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  titles: jsonb("titles").$type<string[]>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// ================= 活跃草稿层（单用户至多 1 条活跃草稿 + 乐观锁） =================

export const adDrafts = pgTable(
  "ad_drafts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull().default("当前工作草稿"),
    isActive: boolean("is_active").notNull().default(true),
    isTemplate: boolean("is_template").notNull().default(false),
    payload: jsonb("payload").$type<WorkspaceDraftPayload>().notNull(),
    version: integer("version").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("ad_drafts_one_active_per_user_idx")
      .on(table.userId)
      .where(sql`${table.isActive} = true`),
  ]
);

// ================= 正式批量任务、广告三层与跨平台分发五表 =================

export const adTasks = pgTable(
  "ad_tasks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    clientRequestId: text("client_request_id").notNull(),
    mode: text("mode").notNull(), // 'create' | 'append'
    targetCampaignId: uuid("target_campaign_id"),
    platforms: jsonb("platforms").$type<Platform[]>().notNull(),
    splitRules: jsonb("split_rules").$type<SplitRules>().notNull(),
    campaignsCount: integer("campaigns_count").notNull(),
    adGroupsCount: integer("ad_groups_count").notNull(),
    adsCount: integer("ads_count").notNull(),
    totalDeploymentsAdsCount: integer("total_deployments_ads_count").notNull(),
    status: text("status").notNull().default("completed"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("ad_tasks_user_client_request_idx").on(
      table.userId,
      table.clientRequestId
    ),
  ]
);

export const campaigns = pgTable("campaigns", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  taskId: uuid("task_id")
    .notNull()
    .references(() => adTasks.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  objective: text("objective").notNull(),
  campaignType: text("campaign_type").notNull(),
  budgetMode: text("budget_mode").notNull(), // 'cbo' | 'abo'
  cboBudgetType: text("cbo_budget_type"),
  cboBudgetAmount: doublePrecision("cbo_budget_amount"),
  extensions: jsonb("extensions")
    .$type<Record<string, unknown>>()
    .notNull()
    .default({}),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const adGroups = pgTable("ad_groups", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  taskId: uuid("task_id")
    .notNull()
    .references(() => adTasks.id, { onDelete: "cascade" }),
  campaignId: uuid("campaign_id")
    .notNull()
    .references(() => campaigns.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  regionSnapshot: jsonb("region_snapshot")
    .$type<Record<string, unknown>>()
    .notNull(),
  targetingSnapshot: jsonb("targeting_snapshot")
    .$type<Record<string, unknown>>()
    .notNull(),
  placementSnapshot: jsonb("placement_snapshot")
    .$type<Record<string, unknown>>()
    .notNull(),
  biddingSnapshot: jsonb("bidding_snapshot")
    .$type<Record<string, unknown>>()
    .notNull(),
  budgetMaskedByCbo: boolean("budget_masked_by_cbo").notNull().default(false),
  effectiveBudgetType: text("effective_budget_type"),
  effectiveBudgetAmount: doublePrecision("effective_budget_amount"),
  extensions: jsonb("extensions")
    .$type<Record<string, unknown>>()
    .notNull()
    .default({}),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const ads = pgTable("ads", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  taskId: uuid("task_id")
    .notNull()
    .references(() => adTasks.id, { onDelete: "cascade" }),
  adGroupId: uuid("ad_group_id")
    .notNull()
    .references(() => adGroups.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  creativeSnapshot: jsonb("creative_snapshot")
    .$type<Record<string, unknown>>()
    .notNull(),
  trackingSnapshot: jsonb("tracking_snapshot")
    .$type<Record<string, unknown>>()
    .notNull(),
  extensions: jsonb("extensions")
    .$type<Record<string, unknown>>()
    .notNull()
    .default({}),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const platformDeployments = pgTable("platform_deployments", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  taskId: uuid("task_id")
    .notNull()
    .references(() => adTasks.id, { onDelete: "cascade" }),
  adGroupId: uuid("ad_group_id")
    .notNull()
    .references(() => adGroups.id, { onDelete: "cascade" }),
  platform: text("platform").notNull(), // 'tiktok' | 'meta'
  adAccountId: text("ad_account_id").notNull(),
  identityId: text("identity_id").notNull(),
  pixelId: text("pixel_id"),
  adCount: integer("ad_count").notNull(),
  validationStatus: text("validation_status").notNull(), // 'pass' | 'warning' | 'error'
  validationMessages: jsonb("validation_messages")
    .$type<ValidationMessage[]>()
    .notNull()
    .default([]),
  deployedAt: timestamp("deployed_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export type UserRecord = typeof users.$inferSelect;
export type AdAccountRecord = typeof adAccounts.$inferSelect;
export type IdentityRecord = typeof identities.$inferSelect;
export type ProductRecord = typeof products.$inferSelect;
export type PixelRecord = typeof pixels.$inferSelect;
export type MediaAssetRecord = typeof mediaAssets.$inferSelect;
export type RegionGroupRecord = typeof regionGroups.$inferSelect;
export type TargetingPackageRecord = typeof targetingPackages.$inferSelect;
export type CreativeGroupRecord = typeof creativeGroups.$inferSelect;
export type AdTitlePackageRecord = typeof adTitlePackages.$inferSelect;
export type AdDraftRecord = typeof adDrafts.$inferSelect;
export type AdTaskRecord = typeof adTasks.$inferSelect;
export type CampaignRecord = typeof campaigns.$inferSelect;
export type AdGroupRecord = typeof adGroups.$inferSelect;
export type AdRecord = typeof ads.$inferSelect;
export type PlatformDeploymentRecord = typeof platformDeployments.$inferSelect;
