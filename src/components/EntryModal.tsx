"use client";

import React, { useState } from "react";
import {
  CAMPAIGN_TYPE_VALUES,
  OBJECTIVE_VALUES,
  type CampaignType,
  type Objective,
} from "@/contracts/ad-creator";
import type { ExistingCampaignOption } from "@/store/useWorkspaceStore";

interface EntryModalProps {
  open: boolean;
  hasActiveDraft: boolean;
  existingCampaigns: ExistingCampaignOption[];
  quota: { used: number; limit: number };
  onClose: () => void;
  onStartCreate: (params: {
    objective: Objective;
    campaignType: CampaignType;
  }) => void;
  onStartAppend: (campaign: ExistingCampaignOption) => void;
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
  quota,
  onClose,
  onStartCreate,
  onStartAppend,
  onResumeLastDraft,
}: EntryModalProps) {
  const [tab, setTab] = useState<"create" | "append">("create");
  const [objective, setObjective] = useState<Objective>("销量");
  const [campaignType, setCampaignType] = useState<CampaignType>("manual");
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>(
    existingCampaigns[0]?.id ?? ""
  );

  if (!open) return null;

  const selectedCampaign =
    existingCampaigns.find((c) => c.id === selectedCampaignId) ??
    existingCampaigns[0] ??
    null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="entry-modal-title"
    >
      <div className="flex w-full max-w-[780px] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        {/* 顶部下划线 Tab 栏（对齐创建入口截图规范） */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6">
          <div className="flex items-center gap-6" id="entry-modal-title">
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
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭入口弹窗"
            className="rounded-md px-2 py-1 text-sm text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            ✕
          </button>
        </div>

        {/* 主体横向对齐表单行 */}
        <div className="min-h-[260px] bg-white px-7 py-6">
          {tab === "create" ? (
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
          ) : (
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
        </div>

        {/* 底部栏：左侧月度配额文案 + 右侧 进入上次编辑 & 继续 */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/80 px-6 py-3.5">
          <div className="text-xs text-slate-500 tabular-nums">
            本月已创建广告{" "}
            <strong className="font-semibold text-slate-900">
              {quota.used}
            </strong>{" "}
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
              disabled={tab === "append" && !selectedCampaign}
              onClick={() => {
                if (tab === "create") {
                  onStartCreate({ objective, campaignType });
                } else if (selectedCampaign) {
                  onStartAppend(selectedCampaign);
                }
              }}
              className="h-8 rounded-md bg-[#1668E3] px-5 text-[13px] font-medium text-white transition hover:bg-[#0F56C4] disabled:opacity-50"
            >
              继续
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
