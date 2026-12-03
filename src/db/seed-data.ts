import type { AppDb } from "@/db";
import {
  adAccounts,
  identities,
  products,
  pixels,
  mediaAssets,
} from "@/db/schema";

export const SEED_AD_ACCOUNTS = [
  {
    id: "acc_tt_us_01",
    platform: "tiktok",
    name: "TikTok 北美电商主户 A",
    currency: "USD",
    status: "active",
  },
  {
    id: "acc_tt_sea_02",
    platform: "tiktok",
    name: "TikTok 东南亚增长户 B",
    currency: "USD",
    status: "active",
  },
  {
    id: "acc_meta_us_01",
    platform: "meta",
    name: "Meta 全球独立站主户 A",
    currency: "USD",
    status: "active",
  },
  {
    id: "acc_meta_eu_02",
    platform: "meta",
    name: "Meta 欧洲品牌投放户 B",
    currency: "USD",
    status: "active",
  },
] as const;

export const SEED_IDENTITIES = [
  {
    id: "id_tt_brand_01",
    platform: "tiktok",
    adAccountId: "acc_tt_us_01",
    name: "NovaGlow 官方旗舰店",
    identityType: "tiktok_account",
  },
  {
    id: "id_tt_creator_02",
    platform: "tiktok",
    adAccountId: "acc_tt_us_01",
    name: "Chloe 测评合作号",
    identityType: "tiktok_account",
  },
  {
    id: "id_tt_game_03",
    platform: "tiktok",
    adAccountId: "acc_tt_sea_02",
    name: "StarForge Studio 官方号",
    identityType: "tiktok_account",
  },
  {
    id: "id_meta_page_01",
    platform: "meta",
    adAccountId: "acc_meta_us_01",
    name: "NovaGlow Official 主页",
    identityType: "facebook_page",
  },
  {
    id: "id_meta_page_02",
    platform: "meta",
    adAccountId: "acc_meta_us_01",
    name: "NovaGlow Lifestyle 主页",
    identityType: "facebook_page",
  },
  {
    id: "id_meta_page_03",
    platform: "meta",
    adAccountId: "acc_meta_eu_02",
    name: "NovaGlow Europe 主页",
    identityType: "facebook_page",
  },
] as const;

export const SEED_PRODUCTS = [
  {
    id: "prod_glow_serum",
    name: "NovaGlow 修护精华液",
    category: "美妆护肤",
    defaultUrl: "https://shop.novaglow.test/products/serum",
  },
  {
    id: "prod_air_buds",
    name: "PulseAir Pro 蓝牙耳机",
    category: "消费电子",
    defaultUrl: "https://shop.pulseair.test/products/earbuds",
  },
  {
    id: "prod_star_rpg",
    name: "星穹纪元海外版",
    category: "移动游戏",
    defaultUrl: "https://play.starforge.test/download",
  },
  {
    id: "prod_fit_band",
    name: "AeroFit 运动手环 S3",
    category: "智能穿戴",
    defaultUrl: "https://shop.aerofit.test/s3",
  },
] as const;

export const SEED_PIXELS = [
  {
    id: "px_tt_us_01",
    platform: "tiktok",
    adAccountId: "acc_tt_us_01",
    name: "TikTok 北美转化 Pixel",
    externalId: "tt-pixel-01",
  },
  {
    id: "px_tt_sea_02",
    platform: "tiktok",
    adAccountId: "acc_tt_sea_02",
    name: "TikTok 游戏付费 Pixel",
    externalId: "tt-pixel-02",
  },
  {
    id: "px_meta_us_01",
    platform: "meta",
    adAccountId: "acc_meta_us_01",
    name: "Meta 独立站转化 Pixel",
    externalId: "meta-pixel-01",
  },
  {
    id: "px_meta_eu_02",
    platform: "meta",
    adAccountId: "acc_meta_eu_02",
    name: "Meta 欧洲站结账 Pixel",
    externalId: "meta-pixel-02",
  },
] as const;

export const SEED_MEDIA_ASSETS = [
  {
    id: "asset_v_916_unbox",
    userId: null,
    name: "爆款开箱实测 15秒竖屏",
    type: "video",
    fileUrl: "/assets/preset-video-916-unbox.svg",
    coverUrl: "/assets/preset-video-916-unbox.svg",
    aspectRatio: "9:16",
    durationSec: 15,
  },
  {
    id: "asset_v_916_compare",
    userId: null,
    name: "前后对比展示 24秒竖屏",
    type: "video",
    fileUrl: "/assets/preset-video-916-compare.svg",
    coverUrl: "/assets/preset-video-916-compare.svg",
    aspectRatio: "9:16",
    durationSec: 24,
  },
  {
    id: "asset_v_916_creator",
    userId: null,
    name: "达人口播种草 30秒竖屏",
    type: "video",
    fileUrl: "/assets/preset-video-916-creator.svg",
    coverUrl: "/assets/preset-video-916-creator.svg",
    aspectRatio: "9:16",
    durationSec: 30,
  },
  {
    id: "asset_v_916_long",
    userId: null,
    name: "深度测评长视频 75秒竖屏",
    type: "video",
    fileUrl: "/assets/preset-video-916-long.svg",
    coverUrl: "/assets/preset-video-916-long.svg",
    aspectRatio: "9:16",
    durationSec: 75,
  },
  {
    id: "asset_v_169_brand",
    userId: null,
    name: "品牌横屏宣传片 20秒",
    type: "video",
    fileUrl: "/assets/preset-video-169-brand.svg",
    coverUrl: "/assets/preset-video-169-brand.svg",
    aspectRatio: "16:9",
    durationSec: 20,
  },
  {
    id: "asset_img_11_promo",
    userId: null,
    name: "大促限时折扣方图 1:1",
    type: "image",
    fileUrl: "/assets/preset-image-11-promo.svg",
    coverUrl: "/assets/preset-image-11-promo.svg",
    aspectRatio: "1:1",
    durationSec: null,
  },
  {
    id: "asset_img_45_feed",
    userId: null,
    name: "信息流种草主图 4:5",
    type: "image",
    fileUrl: "/assets/preset-image-45-feed.svg",
    coverUrl: "/assets/preset-image-45-feed.svg",
    aspectRatio: "4:5",
    durationSec: null,
  },
  {
    id: "asset_carousel_multi",
    userId: null,
    name: "多卖点轮播图集 1:1",
    type: "carousel",
    fileUrl: "/assets/preset-carousel-11.svg",
    coverUrl: "/assets/preset-carousel-11.svg",
    aspectRatio: "1:1",
    durationSec: null,
  },
] as const;

export async function seedMasterData(db: AppDb): Promise<void> {
  await db
    .insert(adAccounts)
    .values([...SEED_AD_ACCOUNTS])
    .onConflictDoNothing();

  await db
    .insert(identities)
    .values([...SEED_IDENTITIES])
    .onConflictDoNothing();

  await db
    .insert(products)
    .values([...SEED_PRODUCTS])
    .onConflictDoNothing();

  await db
    .insert(pixels)
    .values([...SEED_PIXELS])
    .onConflictDoNothing();

  await db
    .insert(mediaAssets)
    .values([...SEED_MEDIA_ASSETS])
    .onConflictDoNothing();
}
