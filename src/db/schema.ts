import { sql } from "drizzle-orm";
import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import type { WorkspaceDraftPayload } from "@/contracts/ad-creator";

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

export type UserRecord = typeof users.$inferSelect;
export type AdAccountRecord = typeof adAccounts.$inferSelect;
export type IdentityRecord = typeof identities.$inferSelect;
export type ProductRecord = typeof products.$inferSelect;
export type PixelRecord = typeof pixels.$inferSelect;
export type MediaAssetRecord = typeof mediaAssets.$inferSelect;
export type RegionGroupRecord = typeof regionGroups.$inferSelect;
export type TargetingPackageRecord = typeof targetingPackages.$inferSelect;
export type CreativeGroupRecord = typeof creativeGroups.$inferSelect;
export type AdDraftRecord = typeof adDrafts.$inferSelect;
