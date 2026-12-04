package com.campaign.application.port;

import com.campaign.domain.model.CampaignSummary;
import com.campaign.domain.model.MasterDataBundle;
import com.campaign.domain.model.UserId;
import java.time.Instant;
import java.util.List;

/**
 * 工作区初始化只读聚合查询端口。
 */
public interface WorkspaceQueryPort {

    MasterDataBundle loadMasterData();

    List<CampaignSummary> listExistingCampaignsByOwner(UserId ownerId);

    int sumMonthlyUsedQuota(UserId ownerId, Instant utcMonthStart);
}
