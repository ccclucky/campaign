import { create } from "zustand";
import {
  createDefaultDraftPayload,
  type CreativeTab,
  type RegionTab,
  type TargetingTab,
  type WorkspaceDraftPayload,
} from "@/contracts/ad-creator";
import { apiFetch, ApiClientError } from "@/lib/api-client";

export interface MediaAssetItem {
  id: string;
  userId?: string | null;
  isPreset?: boolean;
  name: string;
  type: string;
  fileUrl: string;
  coverUrl: string;
  aspectRatio: string;
  durationSec: number | null;
}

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
  mediaAssets: MediaAssetItem[];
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

export interface TitlePackageItem {
  id: string;
  name: string;
  titles: string[];
}

export interface TemplateItem {
  id: string;
  name: string;
  payload: WorkspaceDraftPayload;
  createdAt: string;
  updatedAt: string;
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

function unwrapDraft(
  res: ActiveDraftEnvelope | { draft: ActiveDraftEnvelope }
): ActiveDraftEnvelope {
  return "draft" in res ? res.draft : res;
}

function unwrapItem<T>(res: T | { item: T }): T {
  return typeof res === "object" && res !== null && "item" in res
    ? (res as { item: T }).item
    : (res as T);
}

interface WorkspaceState {
  masterData: MasterData | null;
  packages: {
    regions: RegionPackageItem[];
    targetings: TargetingPackageItem[];
    creatives: CreativePackageItem[];
    titles: TitlePackageItem[];
  };
  templates: TemplateItem[];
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
      titles?: TitlePackageItem[];
    };
    templates?: TemplateItem[];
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
  updateRegionPackage: (
    id: string,
    patch: Partial<Pick<RegionPackageItem, "name" | "countries" | "languages">>
  ) => Promise<void>;
  deleteRegionPackage: (id: string) => Promise<void>;

  saveTargetingAsPackage: (tab: TargetingTab) => Promise<void>;
  updateTargetingPackage: (
    id: string,
    patch: Partial<Omit<TargetingPackageItem, "id">>
  ) => Promise<void>;
  deleteTargetingPackage: (id: string) => Promise<void>;

  saveCreativeAsPackage: (tab: CreativeTab) => Promise<void>;
  updateCreativePackage: (
    id: string,
    patch: Partial<Omit<CreativePackageItem, "id">>
  ) => Promise<void>;
  deleteCreativePackage: (id: string) => Promise<void>;

  saveTitleAsPackage: (name: string, titles: string[]) => Promise<void>;
  updateTitlePackage: (
    id: string,
    patch: Partial<Pick<TitlePackageItem, "name" | "titles">>
  ) => Promise<void>;
  deleteTitlePackage: (id: string) => Promise<void>;

  importRegionPackage: (pkg: RegionPackageItem, targetTabId: string) => void;
  importTargetingPackage: (
    pkg: TargetingPackageItem,
    targetTabId: string
  ) => void;
  importCreativePackage: (
    pkg: CreativePackageItem,
    targetTabId: string
  ) => void;

  uploadMediaAsset: (
    file: File,
    options?: {
      name?: string;
      aspectRatio?: string;
      expectedType?: "video" | "image";
    }
  ) => Promise<MediaAssetItem>;
  deleteMediaAsset: (id: string) => Promise<void>;

  saveAsTemplate: (name: string) => Promise<TemplateItem>;
  applyTemplate: (template: TemplateItem) => void;
  deleteTemplate: (id: string) => Promise<void>;
  cloneTaskToDraft: (taskId: string) => Promise<void>;
}

let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let inFlight = false;
let pendingAfterInFlight = false;

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  masterData: null,
  packages: {
    regions: [],
    targetings: [],
    creatives: [],
    titles: [],
  },
  templates: [],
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
      packages: {
        regions: data.packages.regions,
        targetings: data.packages.targetings,
        creatives: data.packages.creatives,
        titles: data.packages.titles ?? [],
      },
      templates: data.templates ?? [],
      quota: data.quota,
      existingCampaigns: data.existingCampaigns,
      draft: data.activeDraft
        ? data.activeDraft.payload
        : createDefaultDraftPayload(),
      draftId: data.activeDraft?.id ?? null,
      draftVersion: data.activeDraft?.version ?? 1,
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
      pendingAfterInFlight = true;
      return;
    }

    inFlight = true;
    set({ saveStatus: "saving", saveError: null });

    try {
      const state = get();
      const raw = await apiFetch<
        ActiveDraftEnvelope | { draft: ActiveDraftEnvelope }
      >("/api/drafts/active", {
        method: "PUT",
        body: JSON.stringify({
          version: state.draftVersion ?? 1,
          payload: state.draft,
        }),
      });
      const saved = unwrapDraft(raw);

      set({
        draftId: saved.id,
        draftVersion: saved.version,
        lastSavedAt: saved.updatedAt,
        saveStatus: pendingAfterInFlight ? "dirty" : "saved",
        conflictLatestDraft: null,
      });
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 409) {
        const latest = await apiFetch<
          ActiveDraftEnvelope | { draft: ActiveDraftEnvelope }
        >("/api/drafts/active")
          .then(unwrapDraft)
          .catch(() => null);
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
    const raw = await apiFetch<
      ActiveDraftEnvelope | { draft: ActiveDraftEnvelope }
    >("/api/drafts/reset", { method: "POST" });
    const reset = unwrapDraft(raw);
    set({
      draft: reset.payload,
      draftId: reset.id,
      draftVersion: reset.version,
      lastSavedAt: reset.updatedAt,
      saveStatus: "saved",
      saveError: null,
      conflictLatestDraft: null,
    });
  },

  async saveRegionAsPackage(tab) {
    const raw = await apiFetch<RegionPackageItem | { item: RegionPackageItem }>(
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
    const item = unwrapItem(raw);
    set((s) => ({
      packages: {
        ...s.packages,
        regions: [item, ...s.packages.regions],
      },
    }));
  },

  async updateRegionPackage(id, patch) {
    const existing = get().packages.regions.find((r) => r.id === id);
    const raw = await apiFetch<RegionPackageItem | { item: RegionPackageItem }>(
      `/api/packages/regions/${id}`,
      {
        method: "PUT",
        body: JSON.stringify({
          name: patch.name ?? existing?.name ?? "",
          countries: patch.countries ?? existing?.countries ?? [],
          languages: patch.languages ?? existing?.languages ?? ["不限"],
        }),
      }
    );
    const item = unwrapItem(raw);
    set((s) => ({
      packages: {
        ...s.packages,
        regions: s.packages.regions.map((r) => (r.id === id ? item : r)),
      },
    }));
  },

  async deleteRegionPackage(id) {
    await apiFetch(`/api/packages/regions/${id}`, { method: "DELETE" });
    set((s) => ({
      packages: {
        ...s.packages,
        regions: s.packages.regions.filter((item) => item.id !== id),
      },
    }));
  },

  async saveTargetingAsPackage(tab) {
    const raw = await apiFetch<
      TargetingPackageItem | { item: TargetingPackageItem }
    >("/api/packages/targetings", {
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
    });
    const item = unwrapItem(raw);
    set((s) => ({
      packages: {
        ...s.packages,
        targetings: [item, ...s.packages.targetings],
      },
    }));
  },

  async updateTargetingPackage(id, patch) {
    const existing = get().packages.targetings.find((t) => t.id === id);
    const raw = await apiFetch<
      TargetingPackageItem | { item: TargetingPackageItem }
    >(`/api/packages/targetings/${id}`, {
      method: "PUT",
      body: JSON.stringify({ ...existing, ...patch }),
    });
    const item = unwrapItem(raw);
    set((s) => ({
      packages: {
        ...s.packages,
        targetings: s.packages.targetings.map((t) => (t.id === id ? item : t)),
      },
    }));
  },

  async deleteTargetingPackage(id) {
    await apiFetch(`/api/packages/targetings/${id}`, { method: "DELETE" });
    set((s) => ({
      packages: {
        ...s.packages,
        targetings: s.packages.targetings.filter((item) => item.id !== id),
      },
    }));
  },

  async saveCreativeAsPackage(tab) {
    const raw = await apiFetch<
      CreativePackageItem | { item: CreativePackageItem }
    >("/api/packages/creatives", {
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
    });
    const item = unwrapItem(raw);
    set((s) => ({
      packages: {
        ...s.packages,
        creatives: [item, ...s.packages.creatives],
      },
    }));
  },

  async updateCreativePackage(id, patch) {
    const existing = get().packages.creatives.find((c) => c.id === id);
    const raw = await apiFetch<
      CreativePackageItem | { item: CreativePackageItem }
    >(`/api/packages/creatives/${id}`, {
      method: "PUT",
      body: JSON.stringify({ ...existing, ...patch }),
    });
    const item = unwrapItem(raw);
    set((s) => ({
      packages: {
        ...s.packages,
        creatives: s.packages.creatives.map((c) => (c.id === id ? item : c)),
      },
    }));
  },

  async deleteCreativePackage(id) {
    await apiFetch(`/api/packages/creatives/${id}`, { method: "DELETE" });
    set((s) => ({
      packages: {
        ...s.packages,
        creatives: s.packages.creatives.filter((item) => item.id !== id),
      },
    }));
  },

  async saveTitleAsPackage(name, titles) {
    const cleanTitles = titles.map((t) => t.trim()).filter(Boolean);
    const raw = await apiFetch<TitlePackageItem | { item: TitlePackageItem }>(
      "/api/packages/titles",
      {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          titles: cleanTitles,
        }),
      }
    );
    const item = unwrapItem(raw);
    set((s) => ({
      packages: {
        ...s.packages,
        titles: [item, ...s.packages.titles],
      },
    }));
  },

  async updateTitlePackage(id, patch) {
    const existing = get().packages.titles.find((t) => t.id === id);
    const raw = await apiFetch<TitlePackageItem | { item: TitlePackageItem }>(
      `/api/packages/titles/${id}`,
      {
        method: "PUT",
        body: JSON.stringify({
          name: patch.name ?? existing?.name ?? "",
          titles: patch.titles ?? existing?.titles ?? [],
        }),
      }
    );
    const item = unwrapItem(raw);
    set((s) => ({
      packages: {
        ...s.packages,
        titles: s.packages.titles.map((t) => (t.id === id ? item : t)),
      },
    }));
  },

  async deleteTitlePackage(id) {
    await apiFetch(`/api/packages/titles/${id}`, { method: "DELETE" });
    set((s) => ({
      packages: {
        ...s.packages,
        titles: s.packages.titles.filter((item) => item.id !== id),
      },
    }));
  },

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
              extensions: structuredClone(
                pkg.extensions ?? {}
              ) as TargetingTab["extensions"],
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
              extensions: structuredClone(
                pkg.extensions ?? {}
              ) as CreativeTab["extensions"],
              sourcePackageId: pkg.id,
            }
          : tab
      ),
    }));
  },

  async uploadMediaAsset(file, options) {
    const formData = new FormData();
    formData.append("file", file);
    if (options?.name) formData.append("name", options.name);
    if (options?.aspectRatio) formData.append("aspectRatio", options.aspectRatio);
    if (options?.expectedType) formData.append("expectedType", options.expectedType);

    const raw = await apiFetch<MediaAssetItem | { item: MediaAssetItem }>(
      "/api/media/upload",
      {
        method: "POST",
        body: formData,
      }
    );
    const uploaded = unwrapItem(raw);
    const normalized: MediaAssetItem = {
      ...uploaded,
      userId: uploaded.isPreset ? null : uploaded.userId ?? "self",
    };

    set((s) => ({
      masterData: s.masterData
        ? {
            ...s.masterData,
            mediaAssets: [normalized, ...s.masterData.mediaAssets],
          }
        : s.masterData,
    }));
    return normalized;
  },

  async deleteMediaAsset(id) {
    await apiFetch(`/api/media/${id}`, { method: "DELETE" });
    set((s) => ({
      masterData: s.masterData
        ? {
            ...s.masterData,
            mediaAssets: s.masterData.mediaAssets.filter((m) => m.id !== id),
          }
        : s.masterData,
    }));
  },

  async saveAsTemplate(name) {
    const raw = await apiFetch<TemplateItem | { item: TemplateItem }>(
      "/api/templates",
      {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          payload: get().draft,
        }),
      }
    );
    const item = unwrapItem(raw);
    set((s) => ({
      templates: [item, ...s.templates],
    }));
    return item;
  },

  applyTemplate(template) {
    get().updateDraft(() => structuredClone(template.payload));
  },

  async deleteTemplate(id) {
    await apiFetch(`/api/templates/${id}`, { method: "DELETE" });
    set((s) => ({
      templates: s.templates.filter((t) => t.id !== id),
    }));
  },

  async cloneTaskToDraft(taskId) {
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    pendingAfterInFlight = false;
    const raw = await apiFetch<
      ActiveDraftEnvelope | { draft: ActiveDraftEnvelope }
    >(`/api/tasks/${taskId}/clone`, { method: "POST" });
    const cloned = unwrapDraft(raw);
    set({
      draft: cloned.payload,
      draftId: cloned.id,
      draftVersion: cloned.version,
      lastSavedAt: cloned.updatedAt,
      saveStatus: "saved",
      saveError: null,
      conflictLatestDraft: null,
    });
  },
}));
