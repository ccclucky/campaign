package com.campaign.infrastructure.persistence;

import com.campaign.application.port.WorkspaceQueryPort;
import com.campaign.domain.model.CampaignSummary;
import com.campaign.domain.model.MasterDataBundle;
import com.campaign.domain.model.MasterDataBundle.AdAccountInfo;
import com.campaign.domain.model.MasterDataBundle.IdentityInfo;
import com.campaign.domain.model.MasterDataBundle.PixelInfo;
import com.campaign.domain.model.MasterDataBundle.ProductInfo;
import com.campaign.domain.model.UserId;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/**
 * 工作区初始化只读聚合查询适配器。
 */
@Repository
public class WorkspaceQueryAdapter implements WorkspaceQueryPort {

    private final JdbcTemplate jdbcTemplate;

    public WorkspaceQueryAdapter(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public MasterDataBundle loadMasterData() {
        List<AdAccountInfo> accounts = jdbcTemplate.query(
                "SELECT id, platform, name, currency, status FROM ad_accounts ORDER BY id",
                (rs, rowNum) -> new AdAccountInfo(
                        rs.getString("id"),
                        rs.getString("platform"),
                        rs.getString("name"),
                        rs.getString("currency"),
                        rs.getString("status")
                )
        );
        List<IdentityInfo> identities = jdbcTemplate.query(
                "SELECT id, platform, ad_account_id, name, identity_type FROM identities ORDER BY id",
                (rs, rowNum) -> new IdentityInfo(
                        rs.getString("id"),
                        rs.getString("platform"),
                        rs.getString("ad_account_id"),
                        rs.getString("name"),
                        rs.getString("identity_type")
                )
        );
        List<ProductInfo> products = jdbcTemplate.query(
                "SELECT id, name, category, default_url FROM products ORDER BY id",
                (rs, rowNum) -> new ProductInfo(
                        rs.getString("id"),
                        rs.getString("name"),
                        rs.getString("category"),
                        rs.getString("default_url")
                )
        );
        List<PixelInfo> pixels = jdbcTemplate.query(
                "SELECT id, platform, ad_account_id, name, external_id FROM pixels ORDER BY id",
                (rs, rowNum) -> new PixelInfo(
                        rs.getString("id"),
                        rs.getString("platform"),
                        rs.getString("ad_account_id"),
                        rs.getString("name"),
                        rs.getString("external_id")
                )
        );
        return new MasterDataBundle(accounts, identities, products, pixels);
    }

    @Override
    public List<CampaignSummary> listExistingCampaignsByOwner(UserId ownerId) {
        return jdbcTemplate.query(
                "SELECT id, name, objective, campaign_type, budget_mode, cbo_budget_type, cbo_budget_amount "
                        + "FROM campaigns WHERE user_id = ? ORDER BY created_at DESC",
                (rs, rowNum) -> new CampaignSummary(
                        rs.getObject("id", UUID.class),
                        rs.getString("name"),
                        rs.getString("objective"),
                        rs.getString("campaign_type"),
                        rs.getString("budget_mode"),
                        rs.getString("cbo_budget_type"),
                        rs.getObject("cbo_budget_amount") != null ? rs.getDouble("cbo_budget_amount") : null
                ),
                ownerId.value()
        );
    }

    @Override
    public int sumMonthlyUsedQuota(UserId ownerId, Instant utcMonthStart) {
        Integer total = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(ad_count), 0) FROM platform_deployments "
                        + "WHERE user_id = ? AND deployed_at >= ?",
                Integer.class,
                ownerId.value(),
                Timestamp.from(utcMonthStart)
        );
        return total != null ? total : 0;
    }
}
