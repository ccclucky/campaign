-- Flyway V2: 幂等灌入演示主数据（广告账户、渠道发帖身份、XMP 产品、Pixel 与预置素材）

INSERT INTO ad_accounts (id, platform, name, currency, status) VALUES
  ('acc_tt_us_01', 'tiktok', 'TikTok 北美电商主户 A', 'USD', 'active'),
  ('acc_tt_sea_02', 'tiktok', 'TikTok 东南亚增长户 B', 'USD', 'active'),
  ('acc_meta_us_01', 'meta', 'Meta 全球独立站主户 A', 'USD', 'active'),
  ('acc_meta_eu_02', 'meta', 'Meta 欧洲品牌投放户 B', 'USD', 'active')
ON CONFLICT (id) DO NOTHING;

INSERT INTO identities (id, platform, ad_account_id, name, identity_type) VALUES
  ('id_tt_brand_01', 'tiktok', 'acc_tt_us_01', 'NovaGlow 官方旗舰店', 'tiktok_account'),
  ('id_tt_creator_02', 'tiktok', 'acc_tt_us_01', 'Chloe 测评合作号', 'tiktok_account'),
  ('id_tt_game_03', 'tiktok', 'acc_tt_sea_02', 'StarForge Studio 官方号', 'tiktok_account'),
  ('id_meta_page_01', 'meta', 'acc_meta_us_01', 'NovaGlow Official 主页', 'facebook_page'),
  ('id_meta_page_02', 'meta', 'acc_meta_us_01', 'NovaGlow Lifestyle 主页', 'facebook_page'),
  ('id_meta_page_03', 'meta', 'acc_meta_eu_02', 'NovaGlow Europe 主页', 'facebook_page')
ON CONFLICT (id) DO NOTHING;

INSERT INTO products (id, name, category, default_url) VALUES
  ('prod_glow_serum', 'NovaGlow 修护精华液', '美妆护肤', 'https://shop.novaglow.test/products/serum'),
  ('prod_air_buds', 'PulseAir Pro 蓝牙耳机', '消费电子', 'https://shop.pulseair.test/products/earbuds'),
  ('prod_star_rpg', '星穹纪元海外版', '移动游戏', 'https://play.starforge.test/download'),
  ('prod_fit_band', 'AeroFit 运动手环 S3', '智能穿戴', 'https://shop.aerofit.test/s3')
ON CONFLICT (id) DO NOTHING;

INSERT INTO pixels (id, platform, ad_account_id, name, external_id) VALUES
  ('px_tt_us_01', 'tiktok', 'acc_tt_us_01', 'TikTok 北美转化 Pixel', 'tt-pixel-01'),
  ('px_tt_sea_02', 'tiktok', 'acc_tt_sea_02', 'TikTok 游戏付费 Pixel', 'tt-pixel-02'),
  ('px_meta_us_01', 'meta', 'acc_meta_us_01', 'Meta 独立站转化 Pixel', 'meta-pixel-01'),
  ('px_meta_eu_02', 'meta', 'acc_meta_eu_02', 'Meta 欧洲站结账 Pixel', 'meta-pixel-02')
ON CONFLICT (id) DO NOTHING;

INSERT INTO media_assets (id, user_id, name, type, file_url, cover_url, aspect_ratio, duration_sec) VALUES
  ('asset_v_916_unbox', NULL, '爆款开箱实测 15秒竖屏', 'video', '/assets/preset-video-916-unbox.svg', '/assets/preset-video-916-unbox.svg', '9:16', 15),
  ('asset_v_916_compare', NULL, '前后对比展示 24秒竖屏', 'video', '/assets/preset-video-916-compare.svg', '/assets/preset-video-916-compare.svg', '9:16', 24),
  ('asset_v_916_creator', NULL, '达人口播种草 30秒竖屏', 'video', '/assets/preset-video-916-creator.svg', '/assets/preset-video-916-creator.svg', '9:16', 30),
  ('asset_v_916_long', NULL, '深度测评长视频 75秒竖屏', 'video', '/assets/preset-video-916-long.svg', '/assets/preset-video-916-long.svg', '9:16', 75),
  ('asset_v_169_brand', NULL, '品牌横屏宣传片 20秒', 'video', '/assets/preset-video-169-brand.svg', '/assets/preset-video-169-brand.svg', '16:9', 20),
  ('asset_img_11_promo', NULL, '大促限时折扣方图 1:1', 'image', '/assets/preset-image-11-promo.svg', '/assets/preset-image-11-promo.svg', '1:1', NULL),
  ('asset_img_45_feed', NULL, '信息流种草主图 4:5', 'image', '/assets/preset-image-45-feed.svg', '/assets/preset-image-45-feed.svg', '4:5', NULL),
  ('asset_carousel_multi', NULL, '多卖点轮播图集 1:1', 'carousel', '/assets/preset-carousel-11.svg', '/assets/preset-carousel-11.svg', '1:1', NULL)
ON CONFLICT (id) DO NOTHING;
