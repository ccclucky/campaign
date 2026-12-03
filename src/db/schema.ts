import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
} from "drizzle-orm/pg-core";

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

export type UserRecord = typeof users.$inferSelect;
export type AdAccountRecord = typeof adAccounts.$inferSelect;
export type IdentityRecord = typeof identities.$inferSelect;
export type ProductRecord = typeof products.$inferSelect;
export type PixelRecord = typeof pixels.$inferSelect;
export type MediaAssetRecord = typeof mediaAssets.$inferSelect;
