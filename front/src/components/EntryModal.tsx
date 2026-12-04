import { useEffect, useState } from "react";
import { Copy, LayoutTemplate, X } from "lucide-react";
import {
  CAMPAIGN_TYPE_VALUES,
  OBJECTIVE_VALUES,
  type CampaignType,
  type Objective,
} from "@/contracts/ad-creator";
import type {
  ExistingCampaignOption,
  TemplateItem,
} from "@/store/useWorkspaceStore";
import { apiFetch } from "@/lib/api-client";
import { Modal } from "@/components/ui/Modal";

interface HistoryTaskSummary {
  id: string;
  mode: "create" | "append";
  platforms?: string[];
  campaignsCount: number;
  adGroupsCount: number;
  adsCount: number;
  createdAt: string;
}

interface EntryModalProps {
  open: boolean;
  hasActiveDraft: boolean;
  existingCampaigns: ExistingCampaignOption[];
  templates: TemplateItem[];
  quota: { used: number; limit: number };
  onClose: () => void;
  onStartCreate: (params: {
    objective: Objective;
    campaignType: CampaignType;
  }) => void;
  onStartAppend: (campaign: ExistingCampaignOption) => void;
  onApplyTemplate: (template: TemplateItem) => void;
  onCloneTask: (taskId: string) => Promise<void>;
  onResumeLastDraft: () => void;
}

const CAMPAIGN_TYPE_LABELS: Record<CampaignType, string> = {
  manual: "手动推广系列",
  smart_plus: "Smart+ 推广系列",
  smart_plus_v2: "升级版 Smart+ 推广系列",
};

export function EntryModal({
  open,
  hasActiveDraft,
  existingCampaigns,
  templates,
  quota,
  onClose,
  onStartCreate,
  onStartAppend,
  onApplyTemplate,
  onCloneTask,
  onResumeLastDraft,
}: EntryModalProps) {
  const [tab, setTab] = useState<"create" | "append" | "template" | "clone">(
    "create"
  );
  const [objective, setObjective] = useState<Objective>("销量");
  const [campaignType, setCampaignType] = useState<CampaignType>("manual");
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>(
    existingCampaigns[0]?.id ?? ""
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    templates[0]?.id ?? ""
  );
  const [historyTasks, setHistoryTasks] = useState<HistoryTaskSummary[]>([]);
  const [selectedTaskId, setSelectedTaskId] = useState<string>("");
  const [cloning, setCloning] = useState(false);

  useEffect(() => {
    if (!open || tab !== "clone") return;
    let active = true;
    apiFetch<HistoryTaskSummary[] | { tasks: HistoryTaskSummary[] }>(
      "/api/tasks"
    )
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res) ? res : res.tasks ?? [];
        setHistoryTasks(list);
        if (list[0]) setSelectedTaskId(list[0].id);
      })
      .catch(() => {
        // ignore
      });
    return () => {
      active = false;
    };
  }, [open, tab]);

  const selectedCampaign =
    existingCampaigns.find((c) => c.id === selectedCampaignId) ??
    existingCampaigns[0] ??
    null;

  const selectedTemplate =
    templates.find((t) => t.id === selectedTemplateId) ?? templates[0] ?? null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      maxWidthClass="max-w-[820px]"
      ariaLabelledBy="entry-modal-title"
    >
      <div className="flex items-center justify-between border-b border-slate-200 px-6">
        <div className="flex flex-wrap items-center gap-6" id="entry-modal-title">
          <button
            type="button"
            onClick={() => setTab("create")}
            className={`border-b-2 py-3.5 text-sm font-medium transition ${
              tab === "create"
                ? "border-[#1668E3] text-[#1668E3]"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            新建推广系列
          </button>
          <button
            type="button"
            onClick={() => setTab("append")}
            className={`border-b-2 py-3.5 text-sm font-medium transition ${
              tab === "append"
                ? "border-[#1668E3] text-[#1668E3]"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            选择已有
            <span className="ml-1.5 rounded-full bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600 tabular-nums">
              {existingCampaigns.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setTab("template")}
            className={`border-b-2 py-3.5 text-sm font-medium transition ${
              tab === "template"
                ? "border-[#1668E3] text-[#1668E3]"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            选择模版
            <span className="ml-1.5 rounded-full bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600 tabular-nums">
              {templates.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setTab("clone")}
            className={`border-b-2 py-3.5 text-sm font-medium transition ${
              tab === "clone"
                ? "border-[#1668E3] text-[#1668E3]"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            复制历史任务
          </button>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭入口弹窗"
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="min-h-[240px] bg-white px-7 py-6">
        {tab === "create" && (
          <div className="space-y-5">
            <div className="grid grid-cols-[112px_1fr] items-center gap-4">
              <div className="text-[13px] font-medium text-slate-600">
                推广目标
              </div>
              <div className="flex flex-wrap gap-2">
                {OBJECTIVE_VALUES.map((obj) => (
                  <button
                    key={obj}
                    type="button"
                    onClick={() => setObjective(obj)}
                    className={`h-8 rounded-md border px-3.5 text-[13px] font-medium transition ${
                      objective === obj
                        ? "border-[#1668E3] bg-[#EFF6FF] text-[#1668E3]"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                    }`}
                  >
                    {obj}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-[112px_1fr] items-center gap-4">
              <div className="text-[13px] font-medium text-slate-600">
                推广系列设置
              </div>
              <div className="flex flex-wrap gap-2">
                {CAMPAIGN_TYPE_VALUES.map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setCampaignType(type)}
                    className={`h-8 rounded-md border px-3.5 text-[13px] font-medium transition ${
                      campaignType === type
                        ? "border-[#1668E3] bg-[#EFF6FF] text-[#1668E3]"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                    }`}
                  >
                    {CAMPAIGN_TYPE_LABELS[type]}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-[112px_1fr] items-start gap-4">
              <div className="pt-1 text-[13px] font-medium text-slate-600">
                流程说明
              </div>
              <div className="rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600">
                点击「继续」进入主工作台后，可在第 1 步「基础设置」统一勾选 TikTok / Meta 目标渠道并 1:1 绑定广告账户、发帖身份与 Pixel。
              </div>
            </div>
          </div>
        )}

        {tab === "append" && (
          <div className="space-y-3">
            {existingCampaigns.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-10 text-center text-xs text-slate-500">
                当前工作区尚无已落库的推广系列。请先通过「新建推广系列」完成一次批量创建，之后即可在此选择追加广告组与广告。
              </div>
            ) : (
              <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                {existingCampaigns.map((cmp) => (
                  <button
                    key={cmp.id}
                    type="button"
                    onClick={() => setSelectedCampaignId(cmp.id)}
                    className={`flex w-full items-center justify-between rounded-lg border px-4 py-3 text-left transition ${
                      selectedCampaign?.id === cmp.id
                        ? "border-[#1668E3] bg-[#EFF6FF]/60"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div>
                      <div className="text-[13px] font-semibold text-slate-900">
                        {cmp.name}
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                        <span>目标：{cmp.objective}</span>
                        <span>·</span>
                        <span className="font-mono">
                          {cmp.budgetMode.toUpperCase()}
                          {cmp.budgetMode === "cbo" && cmp.cboBudgetAmount
                            ? ` $${cmp.cboBudgetAmount}`
                            : ""}
                        </span>
                      </div>
                    </div>
                    <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                      {CAMPAIGN_TYPE_LABELS[cmp.campaignType]}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === "template" && (
          <div className="space-y-3">
            {templates.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-10 text-center text-xs text-slate-500">
                暂无已保存的广告模板。可在工作台底部点击「保存模板」后，在此直接选择复用。
              </div>
            ) : (
              <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                {templates.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setSelectedTemplateId(tpl.id)}
                    className={`flex w-full items-center justify-between rounded-lg border px-4 py-3 text-left transition ${
                      selectedTemplate?.id === tpl.id
                        ? "border-[#1668E3] bg-[#EFF6FF]/60"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <LayoutTemplate className="h-4 w-4 text-[#1668E3]" />
                      <div>
                        <div className="text-[13px] font-semibold text-slate-900">
                          {tpl.name}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {tpl.payload.basic.platforms.join(" + ").toUpperCase()}{" "}
                          · {tpl.payload.basic.objective} ·{" "}
                          {tpl.payload.regions.length} 地区 ×{" "}
                          {tpl.payload.targetings.length} 定向 ×{" "}
                          {tpl.payload.creatives.length} 创意
                        </div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === "clone" && (
          <div className="space-y-3">
            {historyTasks.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-10 text-center text-xs text-slate-500">
                暂无历史任务可复制。完成一次批量创建后，可在此一键复制历史任务为新草稿。
              </div>
            ) : (
              <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                {historyTasks.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTaskId(t.id)}
                    className={`flex w-full items-center justify-between rounded-lg border px-4 py-3 text-left transition ${
                      selectedTaskId === t.id
                        ? "border-[#1668E3] bg-[#EFF6FF]/60"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Copy className="h-4 w-4 text-[#1668E3]" />
                      <div>
                        <div className="font-mono text-[13px] font-semibold text-slate-900 tabular-nums">
                          {t.campaignsCount} 系列 · {t.adGroupsCount} 广告组 ·{" "}
                          {t.adsCount} 广告
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {(t.platforms ?? ["tiktok"])
                            .join(" + ")
                            .toUpperCase()}{" "}
                          · {t.mode === "append" ? "追加模式" : "新建模式"} ·{" "}
                          {new Date(t.createdAt).toLocaleString()}
                        </div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/80 px-6 py-3.5">
        <div className="text-xs text-slate-500 tabular-nums">
          本月已创建广告{" "}
          <strong className="font-semibold text-slate-900">{quota.used}</strong>{" "}
          个，上限 {quota.limit} 个（UTC 自然月统计）。
        </div>

        <div className="flex items-center gap-2.5">
          {hasActiveDraft && (
            <button
              type="button"
              onClick={onResumeLastDraft}
              className="h-8 rounded-md border border-slate-300 bg-white px-3.5 text-[13px] font-medium text-slate-700 transition hover:border-slate-400 hover:bg-slate-50"
            >
              进入上次编辑
            </button>
          )}
          <button
            type="button"
            disabled={
              cloning ||
              (tab === "append" && !selectedCampaign) ||
              (tab === "template" && !selectedTemplate) ||
              (tab === "clone" && !selectedTaskId)
            }
            onClick={async () => {
              if (tab === "create") {
                onStartCreate({ objective, campaignType });
              } else if (tab === "append" && selectedCampaign) {
                onStartAppend(selectedCampaign);
              } else if (tab === "template" && selectedTemplate) {
                onApplyTemplate(selectedTemplate);
              } else if (tab === "clone" && selectedTaskId) {
                setCloning(true);
                try {
                  await onCloneTask(selectedTaskId);
                } finally {
                  setCloning(false);
                }
              }
            }}
            className="h-8 rounded-md bg-[#1668E3] px-5 text-[13px] font-medium text-white transition hover:bg-[#0F56C4] disabled:opacity-50"
          >
            {cloning ? "复制中..." : "继续"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
