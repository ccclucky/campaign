import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { apiRequest } from "@/api/client";
import type {
  ActiveDraftDto,
  WorkspaceInitResponse,
} from "@/api/generated/schema";
import { CampaignAndBudgetSection } from "./CampaignAndBudgetSection";
import { ChannelBindingSection } from "./ChannelBindingSection";
import { CompilePreviewPanel } from "./CompilePreviewPanel";
import { PackageBuilderSection } from "./PackageBuilderSection";
import { WorkspaceHeaderBar } from "./WorkspaceHeaderBar";
import { useDraftAutosave, useWorkspaceStore } from "./useDraftAutosave";

interface WorkspacePageProps {
  workspace: WorkspaceInitResponse;
}

export function WorkspacePage({ workspace }: WorkspacePageProps) {
  const {
    payload,
    saveStatus,
    conflictMessage,
    hydrateFromServer,
  } = useWorkspaceStore();
  const {
    saveNow,
    reloadLatestFromServer,
    forceOverwriteLatest,
    isSaving,
  } = useDraftAutosave();

  const activeDraftQuery = useQuery({
    queryKey: ["drafts", "active"],
    queryFn: () => apiRequest<ActiveDraftDto>("/drafts/active"),
    enabled: !workspace.activeDraft,
    retry: false,
  });

  useEffect(() => {
    const draft = workspace.activeDraft ?? activeDraftQuery.data;
    if (draft && !payload) {
      hydrateFromServer(draft);
    }
  }, [workspace.activeDraft, activeDraftQuery.data, payload, hydrateFromServer]);

  if (!payload) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
        正在加载活跃草稿...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <WorkspaceHeaderBar
        templates={workspace.templates}
        onSaveNow={saveNow}
        isSaving={isSaving}
      />

      {saveStatus === "conflict" && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-800"
        >
          <span>
            {conflictMessage ||
              "检测到活跃草稿版本冲突，其他标签页已更新此草稿。"}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void reloadLatestFromServer()}
              className="rounded border border-rose-300 bg-white px-2.5 py-1 font-medium text-rose-700 hover:bg-rose-100"
            >
              加载最新版本
            </button>
            <button
              type="button"
              onClick={() => void forceOverwriteLatest()}
              className="rounded bg-rose-700 px-2.5 py-1 font-medium text-white hover:bg-rose-800"
            >
              强制覆盖保存
            </button>
          </div>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <ChannelBindingSection
            masterData={workspace.masterData}
            existingCampaigns={workspace.existingCampaigns}
          />
          <CampaignAndBudgetSection />
          <PackageBuilderSection
            packages={workspace.packages}
            mediaAssets={workspace.masterData.mediaAssets}
          />
        </div>

        <div className="lg:col-span-5">
          <CompilePreviewPanel quota={workspace.quota} />
        </div>
      </div>
    </div>
  );
}
