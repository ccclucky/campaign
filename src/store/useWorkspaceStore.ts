"use client";

import { create } from "zustand";
import {
  createDefaultDraftPayload,
  type CreativeTab,
  type RegionTab,
  type TargetingTab,
  type WorkspaceDraftPayload,
} from "@/contracts/ad-creator";
import { apiFetch, ApiClientError } from "@/lib/api-client";

export interface MasterData {
  adAccounts: Array<{ id: string; platform: string; name: string; currency: string }>;
  identities: Array<{
    id: string;
    platform: string;
    adAccountId: string;
    name: string;
    identityType: string;
  }>;
  products: Array<{
    id: string;
    name: string;
    category: string;
    defaultUrl: string;
  }>;
  pixels: Array<{
    id: string;
    platform: string;
    adAccountId: string;
    name: string;
    externalId: string;
  }>;
  mediaAssets: Array<{
    id: string;
    name: string;
    type: string;
    fileUrl: string;
    coverUrl: string;
    aspectRatio: string;
    durationSec: number | null;
  }>;
}

export interface RegionPackageItem {
  id: string;
  name: string;
  countries: string[];
  languages: string[];
}

export interface TargetingPackageItem {
  id: string;
  name: string;
  gender: "all" | "male" | "female";
  ages: string[];
  os: "all" | "ios" | "android";
  spendingPower: "all" | "high";
  interests: string[];
  extensions: Record<string, unknown>;
}

export interface CreativePackageItem {
  id: string;
  name: string;
  assetIds: string[];
  adTexts: string[];
  landingPageType: "web" | "app_store";
  landingPageUrl: string;
  cta: "查看详情" | "立即购买" | "立即下载" | "了解更多";
  extensions: Record<string, unknown>;
}

export interface ExistingCampaignOption {
  id: string;
  name: string;
  objective: "应用推广" | "访问量" | "销量" | "线索收集";
  campaignType: "manual" | "smart_plus" | "smart_plus_v2";
  budgetMode: "abo" | "cbo";
  cboBudgetType: "daily" | "lifetime" | null;
  cboBudgetAmount: number | null;
}

export interface ActiveDraftEnvelope {
  id: string;
  name: string;
  version: number;
  payload: WorkspaceDraftPayload;
  updatedAt: string;
}

export type SaveStatus =
  | "idle"
  | "dirty"
  | "saving"
  | "saved"
  | "conflict"
  | "error";

interface WorkspaceState {
  masterData: MasterData | null;
  packages: {
    regions: RegionPackageItem[];
    targetings: TargetingPackageItem[];
    creatives: CreativePackageItem[];
  };
  quota: {
    used: number;
    limit: number;
    remaining: number;
    periodStartUtc: string;
  };
  existingCampaigns: ExistingCampaignOption[];
  draft: WorkspaceDraftPayload;
  draftId: string | null;
  draftVersion: number | null;
  lastSavedAt: string | null;
  saveStatus: SaveStatus;
  saveError: string | null;
  conflictLatestDraft: ActiveDraftEnvelope | null;

  hydrate: (data: {
    masterData: MasterData;
    packages: {
      regions: RegionPackageItem[];
      targetings: TargetingPackageItem[];
      creatives: CreativePackageItem[];
    };
    quota: {
      used: number;
      limit: number;
      remaining: number;
      periodStartUtc: string;
    };
    existingCampaigns: ExistingCampaignOption[];
    activeDraft: ActiveDraftEnvelope | null;
  }) => void;
  updateDraft: (
    updater: (prev: WorkspaceDraftPayload) => WorkspaceDraftPayload
  ) => void;
  flushSave: () => Promise<void>;
  acceptConflictLatest: () => void;
  resetDraft: () => Promise<void>;
  saveRegionAsPackage: (tab: RegionTab) => Promise<void>;
  saveTargetingAsPackage: (tab: TargetingTab) => Promise<void>;
  saveCreativeAsPackage: (tab: CreativeTab) => Promise<void>;
  importRegionPackage: (pkg: RegionPackageItem, targetTabId: string) => void;
  importTargetingPackage: (
    pkg: TargetingPackageItem,
    targetTabId: string
  ) => void;
  importCreativePackage: (
    pkg: CreativePackageItem,
    targetTabId: string
  ) => void;
}

// 单飞串行队列控制变量（严禁对写请求使用 AbortController）
let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let inFlight = false;
let pendingAfterInFlight = false;

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  masterData: null,
  packages: {
    regions: [],
    targetings: [],
    creatives: [],
  },
  quota: {
    used: 0,
    limit: 300,
    remaining: 300,
    periodStartUtc: new Date().toISOString(),
  },
  existingCampaigns: [],
  draft: createDefaultDraftPayload(),
  draftId: null,
  draftVersion: null,
  lastSavedAt: null,
  saveStatus: "idle",
  saveError: null,
  conflictLatestDraft: null,

  hydrate(data) {
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    inFlight = false;
    pendingAfterInFlight = false;

    set({
      masterData: data.masterData,
      packages: data.packages,
      quota: data.quota,
      existingCampaigns: data.existingCampaigns,
      draft: data.activeDraft
        ? data.activeDraft.payload
        : createDefaultDraftPayload(),
      draftId: data.activeDraft?.id ?? null,
      draftVersion: data.activeDraft?.version ?? null,
      lastSavedAt: data.activeDraft?.updatedAt ?? null,
      saveStatus: data.activeDraft ? "saved" : "idle",
      saveError: null,
      conflictLatestDraft: null,
    });
  },

  updateDraft(updater) {
    const nextDraft = updater(get().draft);
    set({
      draft: nextDraft,
      saveStatus: "dirty",
      saveError: null,
    });

    if (debounceTimer) {
      clearTimeout(debounceTimer);
    }
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      void get().flushSave();
    }, 1000);
  },

  async flushSave() {
    if (inFlight) {
      // 请求进行中产生的新编辑仅置脏，绝不使用 AbortController 取消在途写请求
      pendingAfterInFlight = true;
      return;
    }

    inFlight = true;
    set({ saveStatus: "saving", saveError: null });

    try {
      const state = get();
      const res = await apiFetch<{ draft: ActiveDraftEnvelope }>(
        "/api/drafts/active",
        {
          method: "PUT",
          body: JSON.stringify({
            version: state.draftVersion,
            payload: state.draft,
          }),
        }
      );

      set({
        draftId: res.draft.id,
        draftVersion: res.draft.version,
        lastSavedAt: res.draft.updatedAt,
        saveStatus: pendingAfterInFlight ? "dirty" : "saved",
        conflictLatestDraft: null,
      });
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 409) {
        const latest =
          (err.details as { latestDraft?: ActiveDraftEnvelope } | undefined)
            ?.latestDraft ?? null;
        pendingAfterInFlight = false;
        set({
          saveStatus: "conflict",
          saveError: err.message,
          conflictLatestDraft: latest,
        });
        return;
      }
      set({
        saveStatus: "error",
        saveError:
          err instanceof Error ? err.message : "自动保存失败，请稍后重试",
      });
      return;
    } finally {
      inFlight = false;
    }

    if (pendingAfterInFlight) {
      pendingAfterInFlight = false;
      void get().flushSave();
    }
  },

  acceptConflictLatest() {
    const latest = get().conflictLatestDraft;
    if (!latest) return;
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    pendingAfterInFlight = false;
    set({
      draft: latest.payload,
      draftId: latest.id,
      draftVersion: latest.version,
      lastSavedAt: latest.updatedAt,
      saveStatus: "saved",
      saveError: null,
      conflictLatestDraft: null,
    });
  },

  async resetDraft() {
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    pendingAfterInFlight = false;
    const res = await apiFetch<{ draft: ActiveDraftEnvelope }>(
      "/api/drafts/reset",
      { method: "POST" }
    );
    set({
      draft: res.draft.payload,
      draftId: res.draft.id,
      draftVersion: res.draft.version,
      lastSavedAt: res.draft.updatedAt,
      saveStatus: "saved",
      saveError: null,
      conflictLatestDraft: null,
    });
  },

  async saveRegionAsPackage(tab) {
    const res = await apiFetch<{ item: RegionPackageItem }>(
      "/api/packages/regions",
      {
        method: "POST",
        body: JSON.stringify({
          name: tab.name,
          countries: tab.countries,
          languages: tab.languages,
        }),
      }
    );
    set((s) => ({
      packages: {
        ...s.packages,
        regions: [res.item, ...s.packages.regions],
      },
    }));
  },

  async saveTargetingAsPackage(tab) {
    const res = await apiFetch<{ item: TargetingPackageItem }>(
      "/api/packages/targetings",
      {
        method: "POST",
        body: JSON.stringify({
          name: tab.name,
          gender: tab.gender,
          ages: tab.ages,
          os: tab.os,
          spendingPower: tab.spendingPower,
          interests: tab.interests,
          extensions: tab.extensions,
        }),
      }
    );
    set((s) => ({
      packages: {
        ...s.packages,
        targetings: [res.item, ...s.packages.targetings],
      },
    }));
  },

  async saveCreativeAsPackage(tab) {
    const res = await apiFetch<{ item: CreativePackageItem }>(
      "/api/packages/creatives",
      {
        method: "POST",
        body: JSON.stringify({
          name: tab.name,
          assetIds: tab.assetIds,
          adTexts: tab.adTexts,
          landingPageType: tab.landingPageType,
          landingPageUrl: tab.landingPageUrl,
          cta: tab.cta,
          extensions: tab.extensions,
        }),
      }
    );
    set((s) => ({
      packages: {
        ...s.packages,
        creatives: [res.item, ...s.packages.creatives],
      },
    }));
  },

  // Copy-on-Load：导入时深拷贝副本，修改草稿页签绝不反向污染常用包原包
  importRegionPackage(pkg, targetTabId) {
    get().updateDraft((prev) => ({
      ...prev,
      regions: prev.regions.map((tab) =>
        tab.id === targetTabId
          ? {
              ...tab,
              name: pkg.name,
              countries: [...pkg.countries],
              languages: [...pkg.languages],
              sourcePackageId: pkg.id,
            }
          : tab
      ),
    }));
  },

  importTargetingPackage(pkg, targetTabId) {
    get().updateDraft((prev) => ({
      ...prev,
      targetings: prev.targetings.map((tab) =>
        tab.id === targetTabId
          ? {
              ...tab,
              name: pkg.name,
              gender: pkg.gender,
              ages: [...pkg.ages],
              os: pkg.os,
              spendingPower: pkg.spendingPower,
              interests: [...pkg.interests],
              extensions: structuredClone(pkg.extensions ?? {}),
              sourcePackageId: pkg.id,
            }
          : tab
      ),
    }));
  },

  importCreativePackage(pkg, targetTabId) {
    get().updateDraft((prev) => ({
      ...prev,
      creatives: prev.creatives.map((tab) =>
        tab.id === targetTabId
          ? {
              ...tab,
              name: pkg.name,
              assetIds: [...pkg.assetIds],
              adTexts: [...pkg.adTexts],
              landingPageType: pkg.landingPageType,
              landingPageUrl: pkg.landingPageUrl,
              cta: pkg.cta,
              extensions: structuredClone(pkg.extensions ?? {}),
              sourcePackageId: pkg.id,
            }
          : tab
      ),
    }));
  },
}));
