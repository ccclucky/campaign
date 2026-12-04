package com.campaign.domain.model;

import java.util.List;

/**
 * 广告投放主数据聚合（广告账户、渠道发帖身份、XMP 产品、Pixel）。
 */
public record MasterDataBundle(
        List<AdAccountInfo> adAccounts,
        List<IdentityInfo> identities,
        List<ProductInfo> products,
        List<PixelInfo> pixels
) {

    public record AdAccountInfo(String id, String platform, String name, String currency, String status) {
    }

    public record IdentityInfo(
            String id,
            String platform,
            String adAccountId,
            String name,
            String identityType
    ) {
    }

    public record ProductInfo(String id, String name, String category, String defaultUrl) {
    }

    public record PixelInfo(
            String id,
            String platform,
            String adAccountId,
            String name,
            String externalId
    ) {
    }
}
