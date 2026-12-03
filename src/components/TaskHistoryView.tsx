"use client";

import React, { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";

interface TaskItem {
  id: string;
  mode: "create" | "append";
  platforms: string[];
  campaignsCount: number;
  adGroupsCount: number;
  adsCount: number;
  totalDeploymentsAdsCount: number;
  status: string;
  createdAt: string;
}

interface TaskDetailResponse {
  task: TaskItem;
  campaigns: Array<{
    id: string;
    name: string;
    objective: string;
    budgetMode: string;
    campaignType: string;
  }>;
  adGroups: Array<{
    id: string;
    campaignId: string;
    name: string;
    budgetMaskedByCbo: boolean;
    effectiveBudgetType: string | null;
    effectiveBudgetAmount: number | null;
  }>;
  ads: Array<{
    id: string;
    adGroupId: string;
    name: string;
  }>;
  deployments: Array<{
    id: string;
    adGroupId: string;
    platform: string;
    adAccountId: string;
    adCount: number;
    validationStatus: string;
  }>;
}

interface TaskHistoryViewProps {
  initialSelectedTaskId?: string | null;
  onBackToEditor: () => void;
}

export function TaskHistoryView({
  initialSelectedTaskId,
  onBackToEditor,
}: TaskHistoryViewProps) {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(
    initialSelectedTaskId ?? null
  );
  const [detail, setDetail] = useState<TaskDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiFetch<{ tasks: TaskItem[] }>("/api/tasks")
      .then((res) => {
        if (!active) return;
        setTasks(res.tasks);
        const firstId = initialSelectedTaskId ?? res.tasks[0]?.id ?? null;
        setSelectedTaskId(firstId);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initialSelectedTaskId]);

  useEffect(() => {
    if (!selectedTaskId) {
      setDetail(null);
      return;
    }
    let active = true;
    setDetailLoading(true);
    apiFetch<TaskDetailResponse>(`/api/tasks/${selectedTaskId}`)
      .then((res) => {
        if (active) setDetail(res);
      })
      .finally(() => {
        if (active) setDetailLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedTaskId]);

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 lg:px-6">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">历史批量创建任务</h2>
          <p className="text-xs text-slate-500">
            按任务 ID 精确回看本任务落库的推广系列、广告组与跨平台分发记录
          </p>
        </div>
        <button
          type="button"
          onClick={onBackToEditor}
          className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          返回工作台继续创建
        </button>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          正在加载历史任务...
        </div>
      ) : tasks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
          暂无已提交的历史任务。请先在工作台配置并进入「预览演示」点击「确认创建并保存」。
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
          {/* 左侧任务列表 */}
          <div className="space-y-2.5">
            {tasks.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedTaskId(t.id)}
                className={`w-full rounded-2xl border p-4 text-left transition ${
                  selectedTaskId === t.id
                    ? "border-indigo-600 bg-indigo-50/70"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-medium text-white">
                    {t.mode === "append" ? "追加模式" : "新建模式"}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {new Date(t.createdAt).toLocaleString()}
                  </span>
                </div>
                <div className="mt-2 text-sm font-semibold text-slate-900">
                  {t.campaignsCount} 系列 · {t.adGroupsCount} 广告组 ·{" "}
                  {t.adsCount} 广告
                </div>
                <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
                  <span>渠道：{t.platforms.join(" + ").toUpperCase()}</span>
                  <span>消耗配额：{t.totalDeploymentsAdsCount}</span>
                </div>
              </button>
            ))}
          </div>

          {/* 右侧精确详情 */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            {detailLoading || !detail ? (
              <div className="py-10 text-center text-sm text-slate-500">
                正在加载任务详情...
              </div>
            ) : (
              <div className="space-y-6">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    关联推广系列（{detail.campaigns.length}）
                  </h3>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {detail.campaigns.map((cmp) => (
                      <div
                        key={cmp.id}
                        className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs"
                      >
                        <div className="font-semibold text-slate-900">
                          {cmp.name}
                        </div>
                        <div className="mt-1 text-slate-600">
                          目标：{cmp.objective} · 模式：
                          {cmp.budgetMode.toUpperCase()} · {cmp.campaignType}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    本任务创建的广告组（{detail.adGroups.length}）
                  </h3>
                  <div className="mt-3 space-y-2.5">
                    {detail.adGroups.map((ag) => {
                      const agAds = detail.ads.filter(
                        (a) => a.adGroupId === ag.id
                      );
                      const agDeps = detail.deployments.filter(
                        (d) => d.adGroupId === ag.id
                      );
                      return (
                        <div
                          key={ag.id}
                          className="rounded-xl border border-slate-200 p-4 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-slate-900">
                              {ag.name}
                            </span>
                            <div className="flex gap-1.5">
                              {agDeps.map((dep) => (
                                <span
                                  key={dep.id}
                                  className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                    dep.validationStatus === "pass"
                                      ? "bg-emerald-50 text-emerald-700"
                                      : "bg-amber-50 text-amber-700"
                                  }`}
                                >
                                  {dep.platform.toUpperCase()} ({dep.adCount} 广告 ·{" "}
                                  {dep.validationStatus})
                                </span>
                              ))}
                            </div>
                          </div>
                          <div className="mt-1.5 text-slate-600">
                            预算：
                            {ag.budgetMaskedByCbo
                              ? "CBO 统一托管"
                              : `$${ag.effectiveBudgetAmount} (${ag.effectiveBudgetType})`}
                            {" · "}包含广告：{agAds.map((a) => a.name).join("、")}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
