import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ApiProblemError, apiRequest } from "@/api/client";
import type {
  AdTaskSummaryDto,
  CompilePreviewResponse,
  QuotaSnapshot,
  SplitRules,
  WorkspaceDraftPayload,
} from "@/api/generated/schema";
import { useWorkspaceStore } from "./useDraftAutosave";

interface CompilePreviewPanelProps {
  quota: QuotaSnapshot;
  onSubmitted?: () => void;
}

export function CompilePreviewPanel({
  quota,
  onSubmitted,
}: CompilePreviewPanelProps) {
  const queryClient = useQueryClient();
  const {
    payload,
    excludedGroupKeys,
    toggleExcludedGroupKey,
    clearExcludedGroupKeys,
    updatePayload,
  } = useWorkspaceStore();
  const [debouncedPayload, setDebouncedPayload] =
    useState<WorkspaceDraftPayload | null>(payload);
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedPayload(payload);
    }, 300);
    return () => clearTimeout(timer);
  }, [payload]);

  const previewQuery = useQuery({
    queryKey: ["drafts", "compile-preview", debouncedPayload, excludedGroupKeys],
    queryFn: () =>
      apiRequest<CompilePreviewResponse>("/drafts/active/compile-preview", {
        method: "POST",
        body: JSON.stringify({
          payload: debouncedPayload,
          excludedGroupKeys,
        }),
      }),
    enabled: Boolean(debouncedPayload),
    retry: false,
  });

  const submitMutation = useMutation({
    mutationFn: () =>
      apiRequest<AdTaskSummaryDto>("/tasks/submit", {
        method: "POST",
        body: JSON.stringify({
          clientRequestId: crypto.randomUUID(),
          excludedGroupKeys,
        }),
      }),
    onSuccess: async (summary) => {
      setSubmitError(null);
      setSubmitMessage(
        `批量提交成功：生成 ${summary.campaignsCount} 个推广系列、${summary.adGroupsCount} 个广告组，扣减配额 ${summary.totalDeploymentsAdsCount}。`
      );
      clearExcludedGroupKeys();
      await queryClient.invalidateQueries({ queryKey: ["workspace", "init"] });
      await queryClient.invalidateQueries({ queryKey: ["tasks", "list"] });
      onSubmitted?.();
    },
    onError: (err) => {
      setSubmitMessage(null);
      setSubmitError(
        err instanceof ApiProblemError ? err.message : "批量提交失败，请重试"
      );
    },
  });

  if (!payload) {
    return null;
  }

  const isAppend = payload.entry.mode === "append";
  const isCbo = payload.campaign.budgetMode === "cbo";
  const preview = previewQuery.data;
  const platformCount = Math.max(1, payload.basic.platforms.length);
  const pendingQuota = preview?.ok
    ? preview.formula.adsCount * platformCount
    : 0;
  const quotaExceeded = pendingQuota > quota.remaining;

  function updateSplitRule<K extends keyof SplitRules>(
    key: K,
    value: SplitRules[K]
  ) {
    updatePayload((prev) => ({
      ...prev,
      splitRules: { ...prev.splitRules, [key]: value },
    }));
  }

  return (
    <aside className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div>
        <h3 className="text-sm font-semibold text-slate-900">
          拆分规则与服务端编译预演
        </h3>
        <p className="text-xs text-slate-500">
          由 Java `AdPlanCompiler` 实时计算 3 层笛卡尔积与 TikTok/Meta 适配校验。
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs">
        <label className="space-y-1">
          <span className="text-slate-600">地区组拆分</span>
          <select
            disabled={isAppend}
            value={payload.splitRules.region}
            onChange={(e) =>
              updateSplitRule(
                "region",
                e.target.value as "campaign" | "ad_group"
              )
            }
            className="w-full rounded border border-slate-300 px-2 py-1 disabled:bg-slate-100"
          >
            <option value="ad_group">拆分为广告组</option>
            <option value="campaign">拆分为推广系列</option>
          </select>
        </label>

        <label className="space-y-1">
          <span className="text-slate-600">定向包拆分</span>
          <select
            disabled={isAppend}
            value={payload.splitRules.targeting}
            onChange={(e) =>
              updateSplitRule(
                "targeting",
                e.target.value as "campaign" | "ad_group"
              )
            }
            className="w-full rounded border border-slate-300 px-2 py-1 disabled:bg-slate-100"
          >
            <option value="ad_group">拆分为广告组</option>
            <option value="campaign">拆分为推广系列</option>
          </select>
        </label>

        <label className="space-y-1">
          <span className="text-slate-600">出价与预算拆分</span>
          <select
            disabled={isAppend || isCbo}
            value={payload.splitRules.bidding}
            onChange={(e) =>
              updateSplitRule(
                "bidding",
                e.target.value as "campaign" | "ad_group"
              )
            }
            className="w-full rounded border border-slate-300 px-2 py-1 disabled:bg-slate-100"
          >
            <option value="ad_group">拆分为广告组</option>
            <option value="campaign">拆分为推广系列</option>
          </select>
        </label>

        <label className="space-y-1">
          <span className="text-slate-600">创意组拆分</span>
          <select
            value={payload.splitRules.creative}
            onChange={(e) =>
              updateSplitRule(
                "creative",
                e.target.value as "campaign" | "ad_group" | "ad"
              )
            }
            className="w-full rounded border border-slate-300 px-2 py-1"
          >
            <option value="ad_group">拆分为广告组</option>
            <option value="ad">合并为广告组下多广告</option>
            {!isAppend && <option value="campaign">拆分为推广系列</option>}
          </select>
        </label>
      </div>

      {previewQuery.isLoading && (
        <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
          正在执行服务端编译预演...
        </div>
      )}

      {preview && !preview.ok && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
        >
          {preview.message}
        </div>
      )}

      {preview && preview.ok && (
        <div className="space-y-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
            <div className="font-medium text-slate-900">
              {preview.formula.expression}
            </div>
            <div className="mt-1 text-slate-600">
              推广系列 {preview.formula.campaignsCount} · 广告组{" "}
              {preview.formula.adGroupsCount} · 广告 {preview.formula.adsCount}{" "}
              · 预计日预算 ${preview.formula.estimatedDailyBudgetUsd}
            </div>
            <div
              className={`mt-1 font-medium ${
                quotaExceeded ? "text-rose-700" : "text-slate-700"
              }`}
            >
              预计扣减月度配额：{pendingQuota}（当前剩余：{quota.remaining}）
            </div>
          </div>

          <ul className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {preview.adGroups.map((ag) => {
              const validations = preview.validationsByGroupKey[ag.key] ?? {};
              const excluded = excludedGroupKeys.includes(ag.key);
              return (
                <li
                  key={ag.key}
                  className="rounded-lg border border-slate-200 p-2.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate font-medium text-slate-900">
                        #{ag.globalIndex} {ag.name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        所属系列：{ag.campaignName} · 广告数：{ag.ads.length}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleExcludedGroupKey(ag.key)}
                      className="shrink-0 rounded border border-slate-200 px-1.5 py-0.5 text-[11px] text-slate-600 hover:bg-slate-50"
                    >
                      {excluded ? "恢复" : "剔除"}
                    </button>
                  </div>

                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {Object.values(validations).map((v) => (
                      <span
                        key={`${ag.key}-${v.platform}`}
                        className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
                          v.status === "pass"
                            ? "bg-emerald-50 text-emerald-700"
                            : v.status === "warning"
                              ? "bg-amber-50 text-amber-700"
                              : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {v.platform.toUpperCase()}: {v.status}
                      </span>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>

          <button
            type="button"
            disabled={
              submitMutation.isPending ||
              quotaExceeded ||
              preview.adGroups.length === 0
            }
            onClick={() => submitMutation.mutate()}
            className="w-full rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {submitMutation.isPending
              ? "正在幂等提交并原子落库..."
              : "提交批量创建任务"}
          </button>
        </div>
      )}

      {submitMessage && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
          {submitMessage}
        </div>
      )}
      {submitError && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
        >
          {submitError}
        </div>
      )}
    </aside>
  );
}
