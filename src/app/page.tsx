"use client";

import React, { useCallback, useEffect, useState } from "react";
import { apiFetch, onUnauthorized } from "@/lib/api-client";
import { AuthModal, type AuthUser } from "@/components/AuthModal";
import { OnboardingModal } from "@/components/OnboardingModal";
import { EntryModal } from "@/components/EntryModal";
import { WorkspaceEditor } from "@/components/WorkspaceEditor";
import { SplitRulesModal } from "@/components/SplitRulesModal";
import { PreviewDemoView } from "@/components/PreviewDemoView";
import { TaskHistoryView } from "@/components/TaskHistoryView";
import { AssetLibraryView } from "@/components/AssetLibraryView";
import {
  useWorkspaceStore,
  type ActiveDraftEnvelope,
  type CreativePackageItem,
  type ExistingCampaignOption,
  type MasterData,
  type RegionPackageItem,
  type TargetingPackageItem,
  type TemplateItem,
  type TitlePackageItem,
} from "@/store/useWorkspaceStore";

interface WorkspaceInitResponse {
  user: AuthUser;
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
  features: {
    blobUploadEnabled: boolean;
  };
}

export default function HomePage() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [splitModalOpen, setSplitModalOpen] = useState(false);
  const [activeView, setActiveView] = useState<
    "workspace" | "preview" | "history" | "assets"
  >("workspace");
  const [lastCreatedTaskId, setLastCreatedTaskId] = useState<string | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [hasServerDraft, setHasServerDraft] = useState(false);

  const hydrate = useWorkspaceStore((s) => s.hydrate);
  const quota = useWorkspaceStore((s) => s.quota);
  const draft = useWorkspaceStore((s) => s.draft);
  const templates = useWorkspaceStore((s) => s.templates);
  const existingCampaigns = useWorkspaceStore((s) => s.existingCampaigns);
  const updateDraft = useWorkspaceStore((s) => s.updateDraft);
  const applyTemplate = useWorkspaceStore((s) => s.applyTemplate);
  const cloneTaskToDraft = useWorkspaceStore((s) => s.cloneTaskToDraft);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch<WorkspaceInitResponse>("/api/workspace/init");
      setUser(data.user);
      setHasServerDraft(Boolean(data.activeDraft));
      hydrate({
        masterData: data.masterData,
        packages: data.packages,
        templates: data.templates ?? [],
        quota: data.quota,
        existingCampaigns: data.existingCampaigns,
        activeDraft: data.activeDraft,
      });
      setAuthModalOpen(false);
    } catch {
      setUser(null);
      setAuthModalOpen(true);
    } finally {
      setLoading(false);
    }
  }, [hydrate]);

  useEffect(() => {
    const unsubscribe = onUnauthorized(() => {
      setUser(null);
      setAuthModalOpen(true);
    });
    void loadWorkspace();
    return unsubscribe;
  }, [loadWorkspace]);

  async function handleLogout() {
    await apiFetch("/api/auth/logout", {
      method: "POST",
      suppressUnauthorizedEvent: true,
    });
    setUser(null);
    setActiveView("workspace");
    setAuthModalOpen(true);
  }

  const effectiveBudgetMode =
    draft.entry.mode === "append" && draft.entry.targetCampaignSnapshot
      ? draft.entry.targetCampaignSnapshot.budgetMode
      : draft.campaign.budgetMode;

  return (
    <div className="min-h-screen bg-[#F5F6F8]">
      {/* 52px 精密顶部导航栏（对齐原型 topbar） */}
      <header className="sticky top-0 z-30 h-[52px] border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-full max-w-[1520px] items-center justify-between px-5">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveView("workspace")}
              className="flex items-center gap-2 text-left"
            >
              <span className="text-[16px] font-bold tracking-tight text-slate-900">
                XMP
              </span>
              <span className="rounded bg-[#1668E3] px-1.5 py-0.5 text-[11px] font-semibold text-white">
                批量创建
              </span>
            </button>

            {user && (
              <nav className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setActiveView("workspace")}
                  className={`rounded-md px-3 py-1.5 text-[13px] font-medium transition ${
                    activeView === "workspace" || activeView === "preview"
                      ? "bg-[#EFF6FF] text-[#1668E3]"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  推广工作台
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView("assets")}
                  className={`rounded-md px-3 py-1.5 text-[13px] font-medium transition ${
                    activeView === "assets"
                      ? "bg-[#EFF6FF] text-[#1668E3]"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  资产管理
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView("history")}
                  className={`rounded-md px-3 py-1.5 text-[13px] font-medium transition ${
                    activeView === "history"
                      ? "bg-[#EFF6FF] text-[#1668E3]"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  历史任务
                </button>
                <button
                  type="button"
                  onClick={() => setEntryModalOpen(true)}
                  className="rounded-md px-3 py-1.5 text-[13px] font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
                >
                  切换创建入口
                </button>
              </nav>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {user ? (
              <>
                <span className="hidden rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11.5px] font-medium text-slate-700 tabular-nums sm:inline-flex">
                  配额 {quota.used}/{quota.limit}
                </span>
                <span className="rounded-full bg-slate-900 px-2.5 py-1 text-[11.5px] font-medium text-white">
                  {draft.basic.platforms.map((p) => p.toUpperCase()).join(" + ")}
                </span>
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11.5px] font-medium text-slate-700">
                  {user.username}
                  {user.isGuest ? " (访客)" : ""}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="h-7 rounded-[5px] border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-600 transition hover:border-slate-400 hover:text-slate-900"
                >
                  退出
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="h-8 rounded-md bg-[#1668E3] px-3.5 text-xs font-medium text-white hover:bg-[#0F56C4]"
              >
                登录工作区
              </button>
            )}
          </div>
        </div>
      </header>

      <main>
        {loading ? (
          <div className="mx-auto max-w-4xl px-6 py-16 text-center text-xs text-slate-500">
            正在加载独立工作区与活跃草稿...
          </div>
        ) : user ? (
          activeView === "preview" ? (
            <PreviewDemoView
              onBackToEditor={() => setActiveView("workspace")}
              onSubmitSuccess={(taskId) => {
                setLastCreatedTaskId(taskId);
                setActiveView("history");
                void loadWorkspace();
              }}
            />
          ) : activeView === "history" ? (
            <TaskHistoryView
              initialSelectedTaskId={lastCreatedTaskId}
              onBackToEditor={() => setActiveView("workspace")}
            />
          ) : activeView === "assets" ? (
            <AssetLibraryView
              onBackToEditor={() => setActiveView("workspace")}
            />
          ) : (
            <WorkspaceEditor
              onOpenEntryModal={() => setEntryModalOpen(true)}
              onOpenSplitModal={() => setSplitModalOpen(true)}
              onEnterPreview={() => setActiveView("preview")}
              onOpenHistory={() => setActiveView("history")}
            />
          )
        ) : null}
      </main>

      <AuthModal
        open={authModalOpen}
        onAuthenticated={() => {
          void loadWorkspace();
        }}
      />

      <OnboardingModal
        open={Boolean(user && !user.onboardingCompleted)}
        onCompleted={(updatedUser) => {
          setUser(updatedUser);
          void loadWorkspace();
        }}
      />

      <EntryModal
        open={entryModalOpen}
        hasActiveDraft={hasServerDraft}
        existingCampaigns={existingCampaigns}
        templates={templates}
        quota={quota}
        onClose={() => setEntryModalOpen(false)}
        onResumeLastDraft={() => {
          setEntryModalOpen(false);
          setActiveView("workspace");
        }}
        onStartCreate={({ objective, campaignType }) => {
          updateDraft((prev) => ({
            ...prev,
            entry: {
              mode: "create",
              targetCampaignId: null,
              targetCampaignSnapshot: null,
              campaignType,
            },
            basic: {
              ...prev.basic,
              objective,
            },
          }));
          setEntryModalOpen(false);
          setActiveView("workspace");
        }}
        onStartAppend={(campaign) => {
          updateDraft((prev) => ({
            ...prev,
            entry: {
              mode: "append",
              targetCampaignId: campaign.id,
              targetCampaignSnapshot: campaign,
              campaignType: campaign.campaignType,
            },
            basic: {
              ...prev.basic,
              objective: campaign.objective,
            },
            splitRules: {
              region: "ad_group",
              targeting: "ad_group",
              bidding: "ad_group",
              creative:
                prev.splitRules.creative === "ad" ? "ad" : "ad_group",
            },
          }));
          setEntryModalOpen(false);
          setActiveView("workspace");
        }}
        onApplyTemplate={(tpl) => {
          applyTemplate(tpl);
          setEntryModalOpen(false);
          setActiveView("workspace");
        }}
        onCloneTask={async (taskId) => {
          await cloneTaskToDraft(taskId);
          setEntryModalOpen(false);
          setActiveView("workspace");
        }}
      />

      <SplitRulesModal
        open={splitModalOpen}
        mode={draft.entry.mode}
        effectiveBudgetMode={effectiveBudgetMode}
        splitRules={draft.splitRules}
        onClose={() => setSplitModalOpen(false)}
        onSave={(nextRules) => {
          updateDraft((prev) => ({
            ...prev,
            splitRules: nextRules,
          }));
        }}
      />
    </div>
  );
}
