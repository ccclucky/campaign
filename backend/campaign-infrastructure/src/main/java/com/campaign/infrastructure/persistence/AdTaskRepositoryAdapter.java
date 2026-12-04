package com.campaign.infrastructure.persistence;

import com.campaign.application.port.AdTaskRepositoryPort;
import com.campaign.domain.adapter.PlatformAdapter.AdapterValidationResult;
import com.campaign.domain.compiler.CompileResult.CompiledAd;
import com.campaign.domain.compiler.CompileResult.CompiledAdGroup;
import com.campaign.domain.compiler.CompileResult.CompiledCampaign;
import com.campaign.domain.compiler.WorkspaceDraftPayload;
import com.campaign.domain.compiler.WorkspaceDraftPayload.ChannelBinding;
import com.campaign.domain.compiler.WorkspaceDraftPayload.SplitRules;
import com.campaign.domain.model.AdTaskModels.AdTaskDetail;
import com.campaign.domain.model.AdTaskModels.AdTaskSummary;
import com.campaign.domain.model.AdTaskModels.TaskAdGroupItem;
import com.campaign.domain.model.AdTaskModels.TaskCampaignItem;
import com.campaign.domain.model.AdTaskModels.TaskDeploymentItem;
import com.campaign.domain.model.UserId;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/**
 * 批量创建任务单事务原子落库与历史任务回看适配器（强制绑定 user_id）。
 */
@Repository
public class AdTaskRepositoryAdapter implements AdTaskRepositoryPort {

    private final JdbcTemplate jdbcTemplate;
    private final ObjectMapper objectMapper;

    public AdTaskRepositoryAdapter(JdbcTemplate jdbcTemplate, ObjectMapper objectMapper) {
        this.jdbcTemplate = jdbcTemplate;
        this.objectMapper = objectMapper;
    }

    @Override
    public Optional<AdTaskSummary> findByOwnerAndClientRequestId(UserId ownerId, String clientRequestId) {
        List<AdTaskSummary> list = jdbcTemplate.query(
                "SELECT id, user_id, client_request_id, mode, target_campaign_id, platforms, split_rules, "
                        + "campaigns_count, ad_groups_count, ads_count, total_deployments_ads_count, "
                        + "status, created_at "
                        + "FROM ad_tasks WHERE user_id = ? AND client_request_id = ? LIMIT 1",
                (rs, rowNum) -> mapSummary(rs),
                ownerId.value(),
                clientRequestId
        );
        return list.stream().findFirst();
    }

    @Override
    public List<AdTaskSummary> listByOwner(UserId ownerId) {
        return jdbcTemplate.query(
                "SELECT id, user_id, client_request_id, mode, target_campaign_id, platforms, split_rules, "
                        + "campaigns_count, ad_groups_count, ads_count, total_deployments_ads_count, "
                        + "status, created_at "
                        + "FROM ad_tasks WHERE user_id = ? ORDER BY created_at DESC",
                (rs, rowNum) -> mapSummary(rs),
                ownerId.value()
        );
    }

    @Override
    public Optional<AdTaskDetail> findDetailByIdAndOwner(UUID taskId, UserId ownerId) {
        List<AdTaskSummary> summaries = jdbcTemplate.query(
                "SELECT id, user_id, client_request_id, mode, target_campaign_id, platforms, split_rules, "
                        + "campaigns_count, ad_groups_count, ads_count, total_deployments_ads_count, "
                        + "status, created_at "
                        + "FROM ad_tasks WHERE id = ? AND user_id = ? LIMIT 1",
                (rs, rowNum) -> mapSummary(rs),
                taskId,
                ownerId.value()
        );
        if (summaries.isEmpty()) {
            return Optional.empty();
        }
        AdTaskSummary summary = summaries.get(0);
        List<TaskCampaignItem> campaigns = jdbcTemplate.query(
                "SELECT id, name, objective, campaign_type, budget_mode, cbo_budget_type, cbo_budget_amount "
                        + "FROM campaigns WHERE task_id = ? AND user_id = ? ORDER BY created_at ASC",
                (rs, rowNum) -> new TaskCampaignItem(
                        rs.getObject("id", UUID.class),
                        rs.getString("name"),
                        rs.getString("objective"),
                        rs.getString("campaign_type"),
                        rs.getString("budget_mode"),
                        rs.getString("cbo_budget_type"),
                        rs.getObject("cbo_budget_amount") != null ? rs.getDouble("cbo_budget_amount") : null
                ),
                taskId, ownerId.value()
        );
        List<TaskAdGroupItem> adGroups = jdbcTemplate.query(
                "SELECT id, campaign_id, name, budget_masked_by_cbo, effective_budget_type, "
                        + "effective_budget_amount "
                        + "FROM ad_groups WHERE task_id = ? AND user_id = ? ORDER BY created_at ASC",
                (rs, rowNum) -> new TaskAdGroupItem(
                        rs.getObject("id", UUID.class),
                        rs.getObject("campaign_id", UUID.class),
                        rs.getString("name"),
                        rs.getBoolean("budget_masked_by_cbo"),
                        rs.getString("effective_budget_type"),
                        rs.getObject("effective_budget_amount") != null
                                ? rs.getDouble("effective_budget_amount")
                                : null
                ),
                taskId, ownerId.value()
        );
        List<TaskDeploymentItem> deployments = jdbcTemplate.query(
                "SELECT id, ad_group_id, platform, ad_account_id, identity_id, pixel_id, ad_count, "
                        + "validation_status, validation_messages "
                        + "FROM platform_deployments WHERE task_id = ? AND user_id = ? ORDER BY deployed_at ASC",
                (rs, rowNum) -> new TaskDeploymentItem(
                        rs.getObject("id", UUID.class),
                        rs.getObject("ad_group_id", UUID.class),
                        rs.getString("platform"),
                        rs.getString("ad_account_id"),
                        rs.getString("identity_id"),
                        rs.getString("pixel_id"),
                        rs.getInt("ad_count"),
                        rs.getString("validation_status"),
                        readJson(rs.getString("validation_messages"), new TypeReference<>() {})
                ),
                taskId, ownerId.value()
        );
        String cloneJson = findCloneSnapshot(taskId, ownerId);
        return Optional.of(new AdTaskDetail(summary, campaigns, adGroups, deployments, cloneJson));
    }

    @Override
    public AdTaskSummary saveSubmittedTaskAtomically(UserId ownerId, SubmitPersistenceCommand cmd) {
        UUID taskId = UUID.randomUUID();
        Instant now = Instant.now();
        WorkspaceDraftPayload draft = cmd.draftPayload();
        UUID targetCampaignId = parseUuidOrNull(draft.entry().targetCampaignId());

        jdbcTemplate.update(
                "INSERT INTO ad_tasks (id, user_id, client_request_id, mode, target_campaign_id, platforms, "
                        + "split_rules, campaigns_count, ad_groups_count, ads_count, "
                        + "total_deployments_ads_count, status, created_at) "
                        + "VALUES (?, ?, ?, ?, ?, ?::jsonb, ?::jsonb, ?, ?, ?, ?, ?, ?)",
                taskId,
                ownerId.value(),
                cmd.clientRequestId(),
                cmd.compileResult().mode(),
                targetCampaignId,
                writeJson(draft.basic().platforms()),
                writeJson(draft.splitRules()),
                cmd.compileResult().campaigns().size(),
                cmd.compileResult().adGroups().size(),
                cmd.compileResult().formula().adsCount(),
                cmd.totalDeploymentsAdsCount(),
                "completed",
                Timestamp.from(now)
        );

        for (CompiledCampaign cmp : cmd.compileResult().campaigns()) {
            UUID cmpId = UUID.randomUUID();
            jdbcTemplate.update(
                    "INSERT INTO campaigns (id, user_id, task_id, name, objective, campaign_type, "
                            + "budget_mode, cbo_budget_type, cbo_budget_amount, extensions, created_at) "
                            + "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?::jsonb, ?)",
                    cmpId, ownerId.value(), taskId, cmp.name(), cmp.objective(), cmp.campaignType(),
                    cmp.budgetMode(), cmp.cboBudgetType(), cmp.cboBudgetAmount(),
                    writeJson(Map.of("draftSnapshot", draft)),
                    Timestamp.from(now)
            );
            insertAdGroupsAndDeployments(ownerId, taskId, cmpId, cmp, cmd, now);
        }

        return new AdTaskSummary(
                taskId, ownerId, cmd.clientRequestId(), cmd.compileResult().mode(), targetCampaignId,
                draft.basic().platforms(), draft.splitRules(),
                cmd.compileResult().campaigns().size(), cmd.compileResult().adGroups().size(),
                cmd.compileResult().formula().adsCount(), cmd.totalDeploymentsAdsCount(), "completed", now
        );
    }

    private void insertAdGroupsAndDeployments(
            UserId ownerId,
            UUID taskId,
            UUID cmpId,
            CompiledCampaign cmp,
            SubmitPersistenceCommand cmd,
            Instant now
    ) {
        WorkspaceDraftPayload draft = cmd.draftPayload();
        for (CompiledAdGroup ag : cmp.adGroups()) {
            UUID agId = UUID.randomUUID();
            jdbcTemplate.update(
                    "INSERT INTO ad_groups (id, user_id, task_id, campaign_id, name, region_snapshot, "
                            + "targeting_snapshot, placement_snapshot, bidding_snapshot, budget_masked_by_cbo, "
                            + "effective_budget_type, effective_budget_amount, extensions, created_at) "
                            + "VALUES (?, ?, ?, ?, ?, ?::jsonb, ?::jsonb, ?::jsonb, ?::jsonb, ?, ?, ?, "
                            + "'{}'::jsonb, ?)",
                    agId, ownerId.value(), taskId, cmpId, ag.name(),
                    writeJson(ag.region()), writeJson(ag.targeting()),
                    writeJson(ag.placement()), writeJson(ag.bidding()),
                    ag.budgetMaskedByCbo(), ag.effectiveBudgetType(), ag.effectiveBudgetAmount(),
                    Timestamp.from(now)
            );

            for (CompiledAd ad : ag.ads()) {
                jdbcTemplate.update(
                        "INSERT INTO ads (id, user_id, task_id, ad_group_id, name, creative_snapshot, "
                                + "tracking_snapshot, extensions, created_at) "
                                + "VALUES (?, ?, ?, ?, ?, ?::jsonb, ?::jsonb, '{}'::jsonb, ?)",
                        UUID.randomUUID(), ownerId.value(), taskId, agId, ad.name(),
                        writeJson(ad.creative()),
                        writeJson(Map.of("clickTrackingUrl", draft.basic().clickTrackingUrl())),
                        Timestamp.from(now)
                );
            }

            Map<String, AdapterValidationResult> validations = cmd.validationsByGroupKey().getOrDefault(
                    ag.key(), Map.of()
            );
            for (String platform : draft.basic().platforms()) {
                ChannelBinding binding = draft.basic().channelBindings().get(platform);
                AdapterValidationResult valRes = validations.get(platform);
                jdbcTemplate.update(
                        "INSERT INTO platform_deployments (id, user_id, task_id, ad_group_id, platform, "
                                + "ad_account_id, identity_id, pixel_id, ad_count, validation_status, "
                                + "validation_messages, deployed_at) "
                                + "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?::jsonb, ?)",
                        UUID.randomUUID(), ownerId.value(), taskId, agId, platform,
                        binding != null ? binding.adAccountId() : "",
                        binding != null ? binding.identityId() : "",
                        binding != null ? binding.pixelId() : null,
                        ag.ads().size(),
                        valRes != null ? valRes.status() : "pass",
                        writeJson(valRes != null ? valRes.messages() : List.of()),
                        Timestamp.from(now)
                );
            }
        }
    }

    private String findCloneSnapshot(UUID taskId, UserId ownerId) {
        List<String> list = jdbcTemplate.query(
                "SELECT extensions->>'draftSnapshot' AS snap FROM campaigns "
                        + "WHERE task_id = ? AND user_id = ? LIMIT 1",
                (rs, rowNum) -> rs.getString("snap"),
                taskId, ownerId.value()
        );
        return list.stream().findFirst().orElse(null);
    }

    private AdTaskSummary mapSummary(java.sql.ResultSet rs) throws java.sql.SQLException {
        return new AdTaskSummary(
                rs.getObject("id", UUID.class),
                new UserId(rs.getObject("user_id", UUID.class)),
                rs.getString("client_request_id"),
                rs.getString("mode"),
                rs.getObject("target_campaign_id", UUID.class),
                readJson(rs.getString("platforms"), new TypeReference<>() {}),
                readJson(rs.getString("split_rules"), new TypeReference<SplitRules>() {}),
                rs.getInt("campaigns_count"),
                rs.getInt("ad_groups_count"),
                rs.getInt("ads_count"),
                rs.getInt("total_deployments_ads_count"),
                rs.getString("status"),
                rs.getTimestamp("created_at").toInstant()
        );
    }

    private UUID parseUuidOrNull(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        try {
            return UUID.fromString(raw);
        } catch (IllegalArgumentException ex) {
            return null;
        }
    }

    private String writeJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (Exception ex) {
            throw new IllegalStateException("JSON 序列化失败", ex);
        }
    }

    private <T> T readJson(String raw, TypeReference<T> ref) {
        try {
            return objectMapper.readValue(raw, ref);
        } catch (Exception ex) {
            throw new IllegalStateException("JSON 反序列化失败", ex);
        }
    }
}
