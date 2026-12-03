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

const CAMPAIGN_TYPE_LABELS: Record<
  CampaignType,
  { title: string; desc: string }
> = {
  manual: {
    title: "手动推广系列",
    desc: "完全自主配置定向、版位、出价与创意组合",
  },
  smart_plus: {
    title: "Smart+ 智能推广",
    desc: "借助自动化算法探索高转化受众与版位",
  },
  smart_plus_v2: {
    title: "升级版 Smart+",
    desc: "支持更细粒度的跨维度拆分与预算控制",
  },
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

  const quotaPercent = Math.min(
    100,
    Math.round((quota.used / Math.max(1, quota.limit)) * 100)
  );

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="entry-modal-title"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2
              id="entry-modal-title"
              className="text-lg font-semibold text-slate-900"
            >
              批量创建广告入口
            </h2>
            <p className="text-xs text-slate-500">
              选择新建推广系列或向已有推广系列追加广告组与广告
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-sm text-slate-500 hover:bg-slate-100 hover:text-slate-700"
          >
            关闭
          </button>
        </div>

        <div className="p-6">
          <div className="mb-5 flex gap-2 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setTab("create")}
              className={`flex-1 rounded-lg px-4 py-2 text-sm font-medium transition ${
                tab === "create"
                  ? "bg-white text-indigo-600 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              新建推广系列
            </button>
            <button
              type="button"
              onClick={() => setTab("append")}
              className={`flex-1 rounded-lg px-4 py-2 text-sm font-medium transition ${
                tab === "append"
                  ? "bg-white text-indigo-600 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              选择已有推广系列（{existingCampaigns.length}）
            </button>
          </div>

          {tab === "create" ? (
            <div className="space-y-5">
              <div>
                <div className="mb-2 text-sm font-medium text-slate-700">
                  推广目标
                </div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {OBJECTIVE_VALUES.map((obj) => (
                    <button
                      key={obj}
                      type="button"
                      onClick={() => setObjective(obj)}
                      className={`rounded-xl border px-3 py-2.5 text-sm font-medium transition ${
                        objective === obj
                          ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                      }`}
                    >
                      {obj}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 text-sm font-medium text-slate-700">
                  推广系列设置
                </div>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {CAMPAIGN_TYPE_VALUES.map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setCampaignType(type)}
                      className={`rounded-xl border p-3 text-left transition ${
                        campaignType === type
                          ? "border-indigo-600 bg-indigo-50"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <div className="text-sm font-semibold text-slate-900">
                        {CAMPAIGN_TYPE_LABELS[type].title}
                      </div>
                      <div className="mt-1 text-xs text-slate-500">
                        {CAMPAIGN_TYPE_LABELS[type].desc}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {existingCampaigns.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-500">
                  暂无已落库的推广系列。请先通过「新建推广系列」完成一次批量创建，之后即可在此选择追加。
                </div>
              ) : (
                <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                  {existingCampaigns.map((cmp) => (
                    <button
                      key={cmp.id}
                      type="button"
                      onClick={() => setSelectedCampaignId(cmp.id)}
                      className={`flex w-full items-center justify-between rounded-xl border p-3.5 text-left transition ${
                        selectedCampaign?.id === cmp.id
                          ? "border-indigo-600 bg-indigo-50"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <div>
                        <div className="text-sm font-semibold text-slate-900">
                          {cmp.name}
                        </div>
                        <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                          <span>目标：{cmp.objective}</span>
                          <span>·</span>
                          <span>
                            模式：{cmp.budgetMode.toUpperCase()}
                            {cmp.budgetMode === "cbo" && cmp.cboBudgetAmount
                              ? ` ($${cmp.cboBudgetAmount})`
                              : ""}
                          </span>
                        </div>
                      </div>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                        {CAMPAIGN_TYPE_LABELS[cmp.campaignType].title}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="border-t border-slate-200 bg-slate-50 px-6 py-4">
          <div className="mb-3 flex items-center justify-between text-xs text-slate-600">
            <span>
              本月已创建广告{" "}
              <strong className="font-semibold text-slate-900">
                {quota.used}
              </strong>{" "}
              个，上限 {quota.limit} 个（UTC）
            </span>
            <span>{quotaPercent}%</span>
          </div>
          <div className="mb-4 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className={`h-full rounded-full transition-all ${
                quotaPercent >= 90 ? "bg-rose-500" : "bg-indigo-600"
              }`}
              style={{ width: `${quotaPercent}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            {hasActiveDraft ? (
              <button
                type="button"
                onClick={onResumeLastDraft}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                进入上次编辑
              </button>
            ) : (
              <span className="text-xs text-slate-400">暂无上次编辑草稿</span>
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
              className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-50"
            >
              {tab === "create" ? "进入工作台配置" : "向该推广系列追加"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
