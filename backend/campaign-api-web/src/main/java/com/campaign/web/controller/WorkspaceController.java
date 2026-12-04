package com.campaign.web.controller;

import com.campaign.application.usecase.InitWorkspaceUseCase;
import com.campaign.application.usecase.InitWorkspaceUseCase.QuotaSnapshot;
import com.campaign.application.usecase.InitWorkspaceUseCase.WorkspaceInitSnapshot;
import com.campaign.domain.model.AdDraft;
import com.campaign.domain.model.CampaignSummary;
import com.campaign.domain.model.MasterDataBundle;
import com.campaign.domain.model.MediaAsset;
import com.campaign.domain.model.UserId;
import com.campaign.web.controller.AuthController.AuthUserDto;
import com.campaign.web.controller.CreativeGroupController.CreativeGroupDto;
import com.campaign.web.controller.RegionGroupController.RegionGroupDto;
import com.campaign.web.controller.TargetingPackageController.TargetingPackageDto;
import com.campaign.web.controller.TitlePackageController.TitlePackageDto;
import com.campaign.web.security.CurrentUser;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 工作区初始化聚合接口。
 */
@RestController
@RequestMapping("/api/workspace")
public class WorkspaceController {

    private static final ObjectMapper OBJECT_MAPPER = new ObjectMapper();
    private final InitWorkspaceUseCase initWorkspaceUseCase;

    public WorkspaceController(InitWorkspaceUseCase initWorkspaceUseCase) {
        this.initWorkspaceUseCase = initWorkspaceUseCase;
    }

    @GetMapping("/init")
    public WorkspaceInitDto init(@CurrentUser UserId userId) {
        WorkspaceInitSnapshot snap = initWorkspaceUseCase.execute(userId);
        MasterDataDto masterData = new MasterDataDto(
                snap.masterData().adAccounts(),
                snap.masterData().identities(),
                snap.masterData().products(),
                snap.masterData().pixels(),
                snap.mediaAssets()
        );
        PackagesDto packages = new PackagesDto(
                snap.regions().stream().map(RegionGroupController::toDto).toList(),
                snap.targetings().stream().map(TargetingPackageController::toDto).toList(),
                snap.creatives().stream().map(CreativeGroupController::toDto).toList(),
                snap.titles().stream().map(TitlePackageController::toDto).toList()
        );
        List<TemplateItemDto> templates = snap.templates().stream()
                .map(t -> new TemplateItemDto(
                        t.id().toString(),
                        t.name(),
                        parseJson(t.payloadJson()),
                        t.createdAt(),
                        t.updatedAt()
                ))
                .toList();
        return new WorkspaceInitDto(
                AuthController.toUserDto(snap.user()),
                masterData,
                packages,
                templates,
                snap.quota(),
                snap.existingCampaigns(),
                toActiveDraftDto(snap.activeDraft()),
                new FeatureFlagsDto(false)
        );
    }

    private ActiveDraftDto toActiveDraftDto(AdDraft draft) {
        if (draft == null) {
            return null;
        }
        return new ActiveDraftDto(
                draft.id().toString(),
                draft.name(),
                draft.version(),
                parseJson(draft.payloadJson()),
                draft.updatedAt()
        );
    }

    private JsonNode parseJson(String raw) {
        try {
            return OBJECT_MAPPER.readTree(raw);
        } catch (Exception ex) {
            return OBJECT_MAPPER.createObjectNode();
        }
    }

    public record MasterDataDto(
            List<MasterDataBundle.AdAccountInfo> adAccounts,
            List<MasterDataBundle.IdentityInfo> identities,
            List<MasterDataBundle.ProductInfo> products,
            List<MasterDataBundle.PixelInfo> pixels,
            List<MediaAsset> mediaAssets
    ) {
    }

    public record PackagesDto(
            List<RegionGroupDto> regions,
            List<TargetingPackageDto> targetings,
            List<CreativeGroupDto> creatives,
            List<TitlePackageDto> titles
    ) {
    }

    public record TemplateItemDto(String id, String name, JsonNode payload, Instant createdAt, Instant updatedAt) {
    }

    public record ActiveDraftDto(String id, String name, int version, JsonNode payload, Instant updatedAt) {
    }

    public record FeatureFlagsDto(boolean blobUploadEnabled) {
    }

    public record WorkspaceInitDto(
            AuthUserDto user,
            MasterDataDto masterData,
            PackagesDto packages,
            List<TemplateItemDto> templates,
            QuotaSnapshot quota,
            List<CampaignSummary> existingCampaigns,
            ActiveDraftDto activeDraft,
            FeatureFlagsDto features
    ) {
    }
}
