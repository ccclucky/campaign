import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { WorkspaceInitResponse } from "@/api/generated/schema";
import { WorkspacePage } from "./WorkspacePage";
import { useWorkspaceStore } from "./useDraftAutosave";

function buildMockWorkspace(): WorkspaceInitResponse {
  return {
    user: {
      id: "u1",
      username: "alice",
      monthlyQuota: 300,
      onboardingCompleted: true,
      isGuest: false,
    },
    masterData: {
      adAccounts: [
        {
          id: "acc_tt_1",
          platform: "tiktok",
          name: "TikTok US",
          currency: "USD",
          status: "active",
        },
      ],
      identities: [
        {
          id: "id_tt_1",
          platform: "tiktok",
          adAccountId: "acc_tt_1",
          name: "Brand Official",
          identityType: "TT_USER",
        },
      ],
      products: [
        {
          id: "prod_1",
          name: "Glow Serum",
          category: "Beauty",
          defaultUrl: "https://shop.novaglow.test/p/1",
        },
      ],
      pixels: [
        {
          id: "px_tt_1",
          platform: "tiktok",
          adAccountId: "acc_tt_1",
          name: "TikTok Pixel",
          externalId: "PX1",
        },
      ],
      mediaAssets: [],
    },
    packages: {
      regions: [
        {
          id: "pkg_reg_1",
          name: "东南亚常用包",
          countries: ["新加坡 (SG)"],
          languages: ["英语"],
          updatedAt: "2026-12-05T00:00:00Z",
        },
      ],
      targetings: [],
      creatives: [],
      titles: [],
    },
    templates: [],
    quota: {
      used: 0,
      limit: 300,
      remaining: 300,
      periodStartUtc: "2026-12-01T00:00:00Z",
    },
    existingCampaigns: [],
    activeDraft: {
      id: "draft_1",
      name: "测试工作草稿",
      version: 1,
      updatedAt: "2026-12-05T00:00:00Z",
      payload: {
        entry: {
          mode: "create",
          targetCampaignId: null,
          targetCampaignSnapshot: null,
          campaignType: "manual",
        },
        basic: {
          platforms: ["tiktok"],
          channelBindings: {
            tiktok: {
              adAccountId: "acc_tt_1",
              identityId: "id_tt_1",
              pixelId: "px_tt_1",
            },
          },
          objective: "销量",
          productId: "prod_1",
          clickTrackingUrl: "",
        },
        campaign: {
          nameTemplate: "{推广目标}_{日期}_{序号}",
          budgetMode: "abo",
          cboBudgetType: "daily",
          cboBudgetAmount: 500,
        },
        delivery: {
          adGroupNameTemplate: "{推广目标}_{序号}",
          optimizationLocation: "landing_page",
        },
        regions: [
          {
            id: "reg_tab_1",
            name: "北美核心区",
            mode: "include",
            countries: ["美国 (US)"],
            languages: ["英语"],
            tags: [],
          },
        ],
        placement: {
          type: "auto",
          pangleBlockList: "none",
          searchAdsEnabled: true,
          commentsEnabled: true,
          videoDownloadEnabled: false,
          videoSharingEnabled: true,
        },
        targetings: [
          {
            id: "tgt_1",
            name: "美妆人群",
            gender: "female",
            ages: ["18-24"],
            os: "all",
            spendingPower: "all",
            interests: [],
          },
        ],
        biddings: [
          {
            id: "bid_1",
            name: "日预算50",
            budgetType: "daily",
            budgetAmount: 50,
            startTime: "2026-12-05T08:00",
            endTime: null,
            optimizationGoal: "conversion",
            bidStrategy: "cost_cap",
            bidAmount: 1.0,
            pacing: "standard",
          },
        ],
        creativeSettings: {
          smartCreativeEnabled: false,
          adNameTemplate: "{创意组}_{序号}",
          sparkAdsEnabled: false,
          customIdentityEnabled: false,
          customIdentityName: "",
          interactiveStyle: "none",
        },
        creatives: [
          {
            id: "cre_1",
            name: "开箱15s",
            assetIds: ["a1"],
            adTexts: ["好物推荐"],
            landingPageType: "web",
            landingPageUrl: "https://shop.novaglow.test/p/1",
            cta: "立即购买",
          },
        ],
        splitRules: {
          region: "ad_group",
          targeting: "ad_group",
          bidding: "ad_group",
          creative: "ad_group",
        },
      },
    },
    features: { blobUploadEnabled: false },
  };
}

describe("WorkspacePage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    useWorkspaceStore.setState({
      draftId: null,
      payload: null,
      saveStatus: "idle",
      conflictMessage: null,
    });
  });

  it("supports copy-on-load region package import without mutating original package", async () => {
    const workspace = buildMockWorkspace();
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: true,
          errorCode: null,
          message: null,
          formula: {
            regionsCount: 2,
            targetingsCount: 1,
            biddingsCount: 1,
            creativesCount: 1,
            campaignsCount: 1,
            adGroupsCount: 2,
            adsCount: 2,
            estimatedDailyBudgetUsd: 100,
            expression: "2 地区组 × 1 定向包 × 1 出价组 × 1 创意组",
          },
          effectiveBudgetMode: "abo",
          mode: "create",
          campaigns: [],
          adGroups: [],
          validationsByGroupKey: {},
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const queryClient = new QueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <WorkspacePage workspace={workspace} />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("测试工作草稿")).toBeTruthy();
    });

    fireEvent.change(screen.getByLabelText("导入地区组常用包"), {
      target: { value: "pkg_reg_1" },
    });

    const importedInput = screen.getByLabelText(
      "地区组名称 东南亚常用包"
    ) as HTMLInputElement;
    fireEvent.change(importedInput, { target: { value: "草稿修改副本" } });

    expect(workspace.packages.regions[0]?.name).toBe("东南亚常用包");
  });
});
