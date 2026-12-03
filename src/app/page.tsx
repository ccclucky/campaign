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
import {
  useWorkspaceStore,
  type ActiveDraftEnvelope,
  type CreativePackageItem,
  type ExistingCampaignOption,
  type MasterData,
  type RegionPackageItem,
  type TargetingPackageItem,
} from "@/store/useWorkspaceStore";

interface WorkspaceInitResponse {
  user: AuthUser;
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
    "workspace" | "preview" | "history"
  >("workspace");
  const [lastCreatedTaskId, setLastCreatedTaskId] = useState<string | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [hasServerDraft, setHasServerDraft] = useState(false);

  const hydrate = useWorkspaceStore((s) => s.hydrate);
  const quota = useWorkspaceStore((s) => s.quota);
  const draft = useWorkspaceStore((s) => s.draft);
  const existingCampaigns = useWorkspaceStore((s) => s.existingCampaigns);
  const updateDraft = useWorkspaceStore((s) => s.updateDraft);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch<WorkspaceInitResponse>("/api/workspace/init");
      setUser(data.user);
      setHasServerDraft(Boolean(data.activeDraft));
      hydrate({
        masterData: data.masterData,
        packages: data.packages,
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
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between px-4 py-3 lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setActiveView("workspace")}
              className="flex items-center gap-3 text-left"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
                BA
              </div>
              <div>
                <h1 className="text-base font-semibold text-slate-900">
                  跨平台广告批量创建工作台
                </h1>
                <p className="text-xs text-slate-500">
                  Bulk Ad Creator · TikTok &amp; Meta
                </p>
              </div>
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            {user && (
              <>
                <button
                  type="button"
                  onClick={() => setEntryModalOpen(true)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  创建入口
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setActiveView(
                      activeView === "history" ? "workspace" : "history"
                    )
                  }
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                    activeView === "history"
                      ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                      : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  历史任务
                </button>
                <div className="hidden rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700 sm:block">
                  本月配额{" "}
                  <strong className="font-semibold text-slate-900">
                    {quota.used}
                  </strong>{" "}
                  / {quota.limit}
                </div>
                <span className="text-sm font-medium text-slate-700">
                  {user.username}
                  {user.isGuest ? "（访客）" : ""}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
                >
                  退出
                </button>
              </>
            )}
            {!user && (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
              >
                登录工作区
              </button>
            )}
          </div>
        </div>
      </header>

      <main>
        {loading ? (
          <div className="mx-auto max-w-4xl px-6 py-16 text-center text-sm text-slate-500">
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
