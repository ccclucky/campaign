"use client";

import React, { useMemo, useState } from "react";
import type { Platform } from "@/contracts/ad-creator";
import { compileAdPlan, type CompiledAdGroup } from "@/domain/compiler";
import {
  validateAdGroupAcrossPlatforms,
  type AdapterMediaAssetInfo,
  type AdapterValidationResult,
} from "@/domain/adapters";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";

interface PreviewDemoViewProps {
  onBackToEditor: () => void;
  onSubmitSuccess: (taskId: string) => void;
}

function createRequestId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `req_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function PreviewDemoView({
  onBackToEditor,
  onSubmitSuccess,
}: PreviewDemoViewProps) {
  const { draft, masterData, quota } = useWorkspaceStore();

  const platforms = draft.basic.platforms;
  const [activePlatform, setActivePlatform] = useState<Platform>(
    platforms[0] ?? "tiktok"
  );
  const [viewMode, setViewMode] = useState<"flat" | "tree">("flat");
  const [excludedKeys, setExcludedKeys] = useState<Set<string>>(new Set());
  const [keyword, setKeyword] = useState("");
  const [filterRegionId, setFilterRegionId] = useState<string>("all");
  const [filterTargetingId, setFilterTargetingId] = useState<string>("all");
  const [filterCreativeId, setFilterCreativeId] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<
    "all" | "pass" | "warning" | "error"
  >("all");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [clientRequestId] = useState<string>(() => createRequestId());

  const compiled = useMemo(() => compileAdPlan(draft), [draft]);

  const assetsById = useMemo(() => {
    const map = new Map<string, AdapterMediaAssetInfo>();
    if (masterData) {
      for (const a of masterData.mediaAssets) {
        map.set(a.id, {
          id: a.id,
          name: a.name,
          type: a.type,
          aspectRatio: a.aspectRatio,
          durationSec: a.durationSec,
        });
      }
    }
    return map;
  }, [masterData]);

  const assetCoverById = useMemo(() => {
    const map = new Map<string, string>();
    if (masterData) {
      for (const a of masterData.mediaAssets) {
        map.set(a.id, a.coverUrl);
      }
    }
    return map;
  }, [masterData]);

  const validationsByKey = useMemo(() => {
    const map = new Map<string, Record<Platform, AdapterValidationResult>>();
    if (!compiled.ok) return map;
    for (const ag of compiled.adGroups) {
      map.set(
        ag.key,
        validateAdGroupAcrossPlatforms(
          ag,
          platforms,
          draft.basic.channelBindings,
          assetsById
        )
      );
    }
    return map;
  }, [compiled, platforms, draft.basic.channelBindings, assetsById]);

  if (!compiled.ok) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-12">
        <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-red-800">
          <h2 className="text-base font-semibold">无法进入预览演示</h2>
          <p className="mt-2 text-xs">{compiled.message}</p>
          <button
            type="button"
            onClick={onBackToEditor}
            className="mt-4 h-8 rounded-md bg-red-600 px-4 text-xs font-medium text-white hover:bg-red-700"
          >
            返回工作台调整配置
          </button>
        </div>
      </div>
    );
  }

  const currentPlatform: Platform = platforms.includes(activePlatform)
    ? activePlatform
    : platforms[0];

  const retainedAdGroups = compiled.adGroups.filter(
    (ag) => !excludedKeys.has(ag.key)
  );
  const retainedCampaignKeys = new Set(
    retainedAdGroups.map((ag) => ag.campaignKey)
  );
  const retainedAdsCount = retainedAdGroups.reduce(
    (sum, ag) => sum + ag.ads.length,
    0
  );
  const quotaDelta = retainedAdsCount * platforms.length;
  const projectedUsed = quota.used + quotaDelta;
  const quotaExceeded = projectedUsed > quota.limit;

  let unexcludedErrorCount = 0;
  for (const ag of retainedAdGroups) {
    const res = validationsByKey.get(ag.key);
    if (!res) continue;
    for (const plat of platforms) {
      if (res[plat]?.status === "error") {
        unexcludedErrorCount += 1;
      }
    }
  }

  const canSubmit =
    !submitting &&
    retainedAdGroups.length > 0 &&
    unexcludedErrorCount === 0 &&
    !quotaExceeded;

  function toggleExclude(key: string) {
    setExcludedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  const kw = keyword.trim().toLowerCase();
  const visibleAdGroups = compiled.adGroups.filter((ag) => {
    if (
      kw &&
      !ag.name.toLowerCase().includes(kw) &&
      !ag.campaignName.toLowerCase().includes(kw)
    ) {
      return false;
    }
    if (filterRegionId !== "all" && ag.regionTabId !== filterRegionId)
      return false;
    if (filterTargetingId !== "all" && ag.targetingTabId !== filterTargetingId)
      return false;
    if (
      filterCreativeId !== "all" &&
      !ag.creativeTabIds.includes(filterCreativeId)
    )
      return false;
    if (filterStatus !== "all") {
      const st = validationsByKey.get(ag.key)?.[currentPlatform]?.status;
      if (st !== filterStatus) return false;
    }
    return true;
  });

  async function handleConfirmSubmit() {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await apiFetch<{
        task: { id: string };
        idempotentReplay: boolean;
      }>("/api/tasks/submit", {
        method: "POST",
        body: JSON.stringify({
          clientRequestId,
          payload: draft,
          excludedAdGroupKeys: Array.from(excludedKeys),
        }),
      });
      onSubmitSuccess(res.task.id);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setSubmitError(err.message);
      } else {
        setSubmitError("提交创建失败，请稍后重试");
      }
    } finally {
      setSubmitting(false);
    }
  }

  function renderCard(ag: CompiledAdGroup) {
    const excluded = excludedKeys.has(ag.key);
    const validation = validationsByKey.get(ag.key)?.[currentPlatform];
    const firstAd = ag.ads[0];
    const firstAssetId = firstAd?.creative.assetIds[0];
    const coverUrl = firstAssetId ? assetCoverById.get(firstAssetId) : undefined;

    return (
      <article
        key={`${currentPlatform}-${ag.key}`}
        className={`flex flex-col justify-between rounded-lg border bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition ${
          excluded
            ? "border-dashed border-slate-300 bg-slate-50 opacity-50"
            : validation?.status === "error"
              ? "border-red-300 ring-1 ring-red-100"
              : validation?.status === "warning"
                ? "border-amber-300"
                : "border-slate-200"
        }`}
      >
        <div>
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="shrink-0 rounded bg-[#EFF6FF] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#1668E3] tabular-nums">
                #{String(ag.globalIndex).padStart(2, "0")}
              </span>
              <span className="truncate text-[11.5px] font-medium text-slate-500">
                {ag.campaignName}
              </span>
            </div>

            {validation && (
              <span
                className={`shrink-0 rounded px-2 py-0.5 text-[11px] font-semibold ${
                  validation.status === "pass"
                    ? "bg-emerald-50 text-emerald-700"
                    : validation.status === "warning"
                      ? "bg-amber-50 text-amber-700"
                      : "bg-red-50 text-red-700"
                }`}
              >
                {validation.status === "pass"
                  ? "Pass"
                  : validation.status === "warning"
                    ? "Warning"
                    : "Error"}
              </span>
            )}
          </div>

          <h3 className="mt-2 break-all text-[13px] font-semibold text-slate-900">
            {ag.name}
          </h3>

          <div className="mt-2.5 grid grid-cols-3 gap-2 rounded-md border border-slate-100 bg-slate-50 p-2.5 text-[11.5px]">
            <div>
              <div className="text-[10.5px] text-slate-400">地区与语言</div>
              <div className="mt-0.5 truncate font-medium text-slate-800">
                {ag.region.countries.join("、")}
              </div>
            </div>
            <div>
              <div className="text-[10.5px] text-slate-400">定向画像</div>
              <div className="mt-0.5 truncate font-medium text-slate-800">
                {ag.targeting.gender} · {ag.targeting.ages.join(",")}
              </div>
            </div>
            <div>
              <div className="text-[10.5px] text-slate-400">预算与出价</div>
              <div className="mt-0.5 truncate font-mono font-medium text-slate-800 tabular-nums">
                {ag.budgetMaskedByCbo
                  ? `CBO · $${ag.bidding.bidAmount}`
                  : `$${ag.effectiveBudgetAmount} · $${ag.bidding.bidAmount}`}
              </div>
            </div>
          </div>

          <div className="mt-2.5 flex gap-2.5 rounded-md border border-slate-100 bg-white p-2">
            {coverUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={coverUrl}
                alt={firstAd?.creativeName ?? "素材封面"}
                className="h-14 w-11 shrink-0 rounded object-cover"
              />
            ) : (
              <div className="flex h-14 w-11 shrink-0 items-center justify-center rounded bg-slate-100 text-[10px] text-slate-400">
                无素材
              </div>
            )}
            <div className="min-w-0 flex-1 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-slate-800">
                  {ag.ads.length} 条广告 · {firstAd?.creative.cta}
                </span>
              </div>
              <p className="mt-0.5 line-clamp-1 text-[11.5px] text-slate-600">
                {firstAd?.creative.adTexts[0] || "（未填写文案）"}
              </p>
              <div className="mt-0.5 truncate font-mono text-[10.5px] text-[#1668E3]">
                {firstAd?.creative.landingPageUrl || "（未填写落地页）"}
              </div>
            </div>
          </div>

          {validation && validation.messages.length > 0 && (
            <ul className="mt-2.5 space-y-1 rounded-md bg-slate-50 p-2 text-[11px]">
              {validation.messages.map((m, idx) => (
                <li
                  key={`${m.code}-${idx}`}
                  className={
                    m.level === "error"
                      ? "font-medium text-red-700"
                      : "text-amber-700"
                  }
                >
                  • [{m.level.toUpperCase()}] {m.message}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
          <span className="text-[11px] text-slate-400">
            {excluded ? "已从提交列表剔除" : "随本次任务原子落库"}
          </span>
          <button
            type="button"
            onClick={() => toggleExclude(ag.key)}
            className={`h-6 rounded border px-2.5 text-[11px] font-medium transition ${
              excluded
                ? "border-[#BFDBFE] bg-[#EFF6FF] text-[#1668E3]"
                : "border-slate-300 bg-white text-slate-600 hover:border-red-300 hover:text-red-600"
            }`}
          >
            {excluded ? "恢复" : "剔除"}
          </button>
        </div>
      </article>
    );
  }

  return (
    <div className="mx-auto max-w-[1520px] px-5 pt-4 pb-20">
      {/* 顶部三层汇总与配额进度面板 */}
      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-semibold text-[#1668E3]">
                预览演示
              </span>
              <span className="font-mono text-xs text-slate-500">
                {compiled.formula.expression}
              </span>
            </div>
            <h2 className="mt-2 font-mono text-lg font-bold text-slate-900 tabular-nums">
              {retainedCampaignKeys.size} 个推广系列 · {retainedAdGroups.length}{" "}
              个广告组 · {retainedAdsCount} 条广告
              {excludedKeys.size > 0 && (
                <span className="ml-2 font-sans text-xs font-normal text-slate-500">
                  （已剔除 {excludedKeys.size} 个逻辑广告组，跨渠道同步生效）
                </span>
              )}
            </h2>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onBackToEditor}
              className="h-8 rounded-md border border-slate-300 bg-white px-4 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              返回修改配置
            </button>
            <button
              type="button"
              disabled={!canSubmit}
              onClick={handleConfirmSubmit}
              className="h-8 rounded-md bg-[#1668E3] px-4 text-xs font-semibold text-white transition hover:bg-[#0F56C4] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting
                ? "事务提交中..."
                : `确认创建并保存（消耗 ${quotaDelta} 配额）`}
            </button>
          </div>
        </div>

        <div className="mt-4 rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
            <span className="text-slate-600">
              月度配额占用预估：已用{" "}
              <strong className="font-mono text-slate-900">{quota.used}</strong>{" "}
              + 本次（{retainedAdsCount} 广告 × {platforms.length} 渠道 ={" "}
              <strong className="font-mono text-slate-900">{quotaDelta}</strong>
              ）={" "}
              <strong
                className={`font-mono ${
                  quotaExceeded ? "text-red-600" : "text-[#1668E3]"
                }`}
              >
                {projectedUsed} / {quota.limit}
              </strong>
            </span>
            {quotaExceeded && (
              <span className="font-semibold text-red-600">
                超出月度上限 {quota.limit}，请剔除部分卡片或缩减维度
              </span>
            )}
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className={`h-full rounded-full transition-all ${
                quotaExceeded ? "bg-red-500" : "bg-[#1668E3]"
              }`}
              style={{
                width: `${Math.min(
                  100,
                  Math.round((projectedUsed / Math.max(1, quota.limit)) * 100)
                )}%`,
              }}
            />
          </div>
        </div>

        {unexcludedErrorCount > 0 && (
          <div className="mt-3 rounded-md border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700">
            存在 <strong>{unexcludedErrorCount}</strong> 项未剔除的平台适配器
            Error 错误，请返回修复或剔除对应卡片后再提交。
          </div>
        )}
        {submitError && (
          <div className="mt-3 rounded-md border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700">
            提交失败：{submitError}
          </div>
        )}
      </div>

      {/* 工具栏：渠道 Tab + 平铺/树状视图切换 + 筛选 */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-md border border-slate-200 bg-slate-50 p-0.5">
            {platforms.map((plat) => (
              <button
                key={plat}
                type="button"
                onClick={() => setActivePlatform(plat)}
                className={`h-7 rounded px-3 text-xs font-semibold transition ${
                  currentPlatform === plat
                    ? "bg-white text-[#1668E3] shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {plat === "tiktok" ? "TikTok Ads" : "Meta Ads"}
              </button>
            ))}
          </div>

          <div className="flex rounded-md border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("flat")}
              className={`h-7 rounded px-2.5 text-xs font-medium transition ${
                viewMode === "flat"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600"
              }`}
            >
              平铺卡片视图
            </button>
            <button
              type="button"
              onClick={() => setViewMode("tree")}
              className={`h-7 rounded px-2.5 text-xs font-medium transition ${
                viewMode === "tree"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600"
              }`}
            >
              推广系列树状视图
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="搜索广告组或系列名称..."
            className="h-7 w-40 rounded-[5px] border border-slate-300 bg-white px-2.5 text-xs outline-none focus:border-[#1668E3]"
          />
          <select
            value={filterRegionId}
            onChange={(e) => setFilterRegionId(e.target.value)}
            className="h-7 rounded-[5px] border border-slate-300 bg-white px-2"
          >
            <option value="all">全部地区组</option>
            {draft.regions.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
          <select
            value={filterTargetingId}
            onChange={(e) => setFilterTargetingId(e.target.value)}
            className="h-7 rounded-[5px] border border-slate-300 bg-white px-2"
          >
            <option value="all">全部定向包</option>
            {draft.targetings.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <select
            value={filterCreativeId}
            onChange={(e) => setFilterCreativeId(e.target.value)}
            className="h-7 rounded-[5px] border border-slate-300 bg-white px-2"
          >
            <option value="all">全部创意组</option>
            {draft.creatives.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={filterStatus}
            onChange={(e) =>
              setFilterStatus(
                e.target.value as "all" | "pass" | "warning" | "error"
              )
            }
            className="h-7 rounded-[5px] border border-slate-300 bg-white px-2"
          >
            <option value="all">全部校验</option>
            <option value="pass">Pass</option>
            <option value="warning">Warning</option>
            <option value="error">Error</option>
          </select>
          {excludedKeys.size > 0 && (
            <button
              type="button"
              onClick={() => setExcludedKeys(new Set())}
              className="h-7 rounded-[5px] border border-slate-300 bg-white px-2.5 text-xs text-slate-600 hover:text-[#1668E3]"
            >
              恢复全部剔除
            </button>
          )}
        </div>
      </div>

      {/* 卡片展示区：平铺 vs 推广系列树状 */}
      {viewMode === "flat" ? (
        <div className="mt-4 grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {visibleAdGroups.map((ag) => renderCard(ag))}
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          {compiled.campaigns.map((cmp) => {
            const cmpVisible = cmp.adGroups.filter((ag) =>
              visibleAdGroups.some((v) => v.key === ag.key)
            );
            if (cmpVisible.length === 0) return null;
            return (
              <div
                key={cmp.key}
                className="overflow-hidden rounded-lg border border-slate-200 bg-white"
              >
                <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-800">
                  <span>
                    推广系列：{cmp.name}（{cmp.objective} ·{" "}
                    {cmp.budgetMode.toUpperCase()}）
                  </span>
                  <span className="font-mono text-slate-500 tabular-nums">
                    {cmpVisible.length} 个广告组
                  </span>
                </div>
                <div className="grid gap-3.5 p-4 md:grid-cols-2 xl:grid-cols-3">
                  {cmpVisible.map((ag) => renderCard(ag))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
