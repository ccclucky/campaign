import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { apiRequest } from "@/api/client";
import type {
  ActiveDraftDto,
  TemplateDto,
  WorkspaceDraftPayload,
} from "@/api/generated/schema";
import { useWorkspaceStore } from "./useDraftAutosave";

interface WorkspaceHeaderBarProps {
  templates: TemplateDto[];
  onSaveNow: () => void;
  isSaving: boolean;
}

const STATUS_LABELS: Record<string, string> = {
  idle: "就绪",
  dirty: "有未保存修改",
  saving: "正在保存...",
  saved: "已自动保存",
  conflict: "版本冲突",
};

export function WorkspaceHeaderBar({
  templates,
  onSaveNow,
  isSaving,
}: WorkspaceHeaderBarProps) {
  const queryClient = useQueryClient();
  const {
    draftName,
    version,
    saveStatus,
    payload,
    hydrateFromServer,
    updatePayload,
  } = useWorkspaceStore();
  const [templateName, setTemplateName] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState("");

  const resetMutation = useMutation({
    mutationFn: () =>
      apiRequest<ActiveDraftDto>("/drafts/reset", { method: "POST" }),
    onSuccess: (resetDraft) => {
      hydrateFromServer(resetDraft);
    },
  });

  const saveTemplateMutation = useMutation({
    mutationFn: (name: string) =>
      apiRequest<TemplateDto>("/templates", {
        method: "POST",
        body: JSON.stringify({ name, payload }),
      }),
    onSuccess: async () => {
      setTemplateName("");
      await queryClient.invalidateQueries({ queryKey: ["workspace", "init"] });
    },
  });

  function applySelectedTemplate() {
    const found = templates.find((t) => t.id === selectedTemplateId);
    if (!found) {
      return;
    }
    const tplPayload = found.payload as unknown as WorkspaceDraftPayload;
    if (!tplPayload || !tplPayload.regions) {
      return;
    }
    updatePayload(() => structuredClone(tplPayload));
  }

  return (
    <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5 shadow-sm">
      <div className="flex items-center gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-slate-900">
              {draftName}
            </h2>
            <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
              v{version}
            </span>
            <span
              className={`rounded px-2 py-0.5 text-xs font-medium ${
                saveStatus === "conflict"
                  ? "bg-rose-100 text-rose-700"
                  : saveStatus === "saved"
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-amber-50 text-amber-700"
              }`}
            >
              {STATUS_LABELS[saveStatus] ?? saveStatus}
            </span>
          </div>
          <p className="text-xs text-slate-500">
            单飞乐观锁自动保存 · 9 大区块配置副本独立于个人资产库
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="选择广告模板"
          value={selectedTemplateId}
          onChange={(e) => setSelectedTemplateId(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
        >
          <option value="">套用广告模板...</option>
          {templates.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={!selectedTemplateId}
          onClick={applySelectedTemplate}
          className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
        >
          套用模板
        </button>

        <input
          type="text"
          value={templateName}
          onChange={(e) => setTemplateName(e.target.value)}
          placeholder="新模板名称"
          className="w-28 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
        />
        <button
          type="button"
          disabled={
            !templateName.trim() || !payload || saveTemplateMutation.isPending
          }
          onClick={() => saveTemplateMutation.mutate(templateName.trim())}
          className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
        >
          存为模板
        </button>

        <button
          type="button"
          disabled={isSaving}
          onClick={onSaveNow}
          className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          立即保存
        </button>
        <button
          type="button"
          disabled={resetMutation.isPending}
          onClick={() => resetMutation.mutate()}
          className="rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
        >
          重置草稿
        </button>
      </div>
    </section>
  );
}
