"use client";

import React, { useMemo, useState } from "react";
import type { Platform } from "@/contracts/ad-creator";
import { compileAdPlan } from "@/domain/compiler";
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
  // 逻辑广告组粒度单卡剔除集合（跨渠道同步生效，返回编辑重编译时自动重置）
  const [excludedKeys, setExcludedKeys] = useState<Set<string>>(new Set());
  const [filterRegionId, setFilterRegionId] = useState<string>("all");
  const [filterTargetingId, setFilterTargetingId] = useState<string>("all");
  const [filterCreativeId, setFilterCreativeId] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<
    "all" | "pass" | "warning" | "error"
  >("all");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  // 当前预览会话内固定幂等键，防止重复点击造成重复落库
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
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-800">
          <h2 className="text-base font-semibold">无法进入预览演示</h2>
          <p className="mt-2 text-sm">{compiled.message}</p>
          <button
            type="button"
            onClick={onBackToEditor}
            className="mt-4 rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700"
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

  // 检查任一已选渠道是否存在未剔除的 error 卡片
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

  const visibleAdGroups = compiled.adGroups.filter((ag) => {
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

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 lg:px-6">
      {/* 顶部三层汇总与配额进度条 */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              预览演示 · 所见即所得成品卡片
            </div>
            <h2 className="mt-2 text-xl font-bold text-slate-900">
              {retainedCampaignKeys.size} 个推广系列 · {retainedAdGroups.length}{" "}
              个广告组 · {retainedAdsCount} 条广告
              {excludedKeys.size > 0 && (
                <span className="ml-2 text-sm font-normal text-slate-500">
                  （已剔除 {excludedKeys.size} 个逻辑广告组，跨渠道同步生效）
                </span>
              )}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              笛卡尔积公式溯源：{compiled.formula.expression} · 本次分发渠道：
              {platforms.map((p) => p.toUpperCase()).join(" + ")}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onBackToEditor}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              返回继续编辑
            </button>
            <button
              type="button"
              disabled={!canSubmit}
              onClick={handleConfirmSubmit}
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting
                ? "事务提交落库中..."
                : `确认创建并保存（消耗 ${quotaDelta} 配额）`}
            </button>
          </div>
        </div>

        {/* 月度配额进度与阻断提示 */}
        <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-700">
              月度配额占用预估：当月已用{" "}
              <strong>{quota.used}</strong> + 本次（{retainedAdsCount} 广告 ×{" "}
              {platforms.length} 渠道 = <strong>{quotaDelta}</strong>）={" "}
              <strong
                className={quotaExceeded ? "text-rose-600" : "text-indigo-700"}
              >
                {projectedUsed} / {quota.limit}
              </strong>
            </span>
            {quotaExceeded && (
              <span className="font-semibold text-rose-600">
                已超出月度上限 {quota.limit}，请剔除部分卡片或返回缩减维度
              </span>
            )}
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className={`h-full rounded-full transition-all ${
                quotaExceeded ? "bg-rose-500" : "bg-indigo-600"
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
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
            存在 <strong>{unexcludedErrorCount}</strong>{" "}
            项未剔除的平台适配器硬性错误（Error），请返回修复配置或直接剔除对应卡片后再提交。
          </div>
        )}

        {submitError && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
            提交失败：{submitError}
          </div>
        )}
      </div>

      {/* 渠道 Tab 切换与维度筛选栏 */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-xs">
        <div className="flex items-center gap-2">
          {platforms.map((plat) => (
            <button
              key={plat}
              type="button"
              onClick={() => setActivePlatform(plat)}
              className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                currentPlatform === plat
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {plat === "tiktok" ? "TikTok Ads 预览" : "Meta Ads 预览"}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={filterRegionId}
            onChange={(e) => setFilterRegionId(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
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
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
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
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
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
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
          >
            <option value="all">全部校验状态</option>
            <option value="pass">通过（Pass）</option>
            <option value="warning">提醒（Warning）</option>
            <option value="error">阻断错误（Error）</option>
          </select>
        </div>
      </div>

      {/* 成品广告组卡片网格 */}
      <div className="mt-5 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {visibleAdGroups.map((ag) => {
          const excluded = excludedKeys.has(ag.key);
          const validation = validationsByKey.get(ag.key)?.[currentPlatform];
          const firstAd = ag.ads[0];
          const firstAssetId = firstAd?.creative.assetIds[0];
          const coverUrl = firstAssetId
            ? assetCoverById.get(firstAssetId)
            : undefined;

          return (
            <article
              key={`${currentPlatform}-${ag.key}`}
              className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-xs transition ${
                excluded
                  ? "border-slate-200 opacity-50"
                  : validation?.status === "error"
                    ? "border-rose-300 ring-1 ring-rose-100"
                    : validation?.status === "warning"
                      ? "border-amber-300"
                      : "border-slate-200"
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-slate-900 px-2 py-0.5 text-xs font-bold text-white">
                      #{String(ag.globalIndex).padStart(2, "0")}
                    </span>
                    <span className="truncate rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-medium text-indigo-700">
                      {ag.campaignName}
                    </span>
                  </div>

                  {validation && (
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        validation.status === "pass"
                          ? "bg-emerald-50 text-emerald-700"
                          : validation.status === "warning"
                            ? "bg-amber-50 text-amber-700"
                            : "bg-rose-50 text-rose-700"
                      }`}
                    >
                      {validation.status === "pass"
                        ? "校验通过"
                        : validation.status === "warning"
                          ? "存在提醒"
                          : "阻断错误"}
                    </span>
                  )}
                </div>

                <h3 className="mt-3 break-all text-sm font-semibold text-slate-900">
                  {ag.name}
                </h3>

                {/* 创意封面与首条文案 */}
                <div className="mt-3 flex gap-3 rounded-xl bg-slate-50 p-3">
                  {coverUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={coverUrl}
                      alt={firstAd?.creativeName ?? "素材封面"}
                      className="h-20 w-16 shrink-0 rounded-lg object-cover"
                    />
                  ) : (
                    <div className="flex h-20 w-16 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-[10px] text-slate-500">
                      无素材
                    </div>
                  )}
                  <div className="min-w-0 flex-1 text-xs">
                    <div className="font-medium text-slate-800">
                      {ag.ads.length} 条广告 · CTA：{firstAd?.creative.cta}
                    </div>
                    <p className="mt-1 line-clamp-2 text-slate-600">
                      {firstAd?.creative.adTexts[0] || "（未填写文案）"}
                    </p>
                    <div className="mt-1 truncate text-[11px] text-indigo-600">
                      {firstAd?.creative.landingPageUrl || "（未填写落地页）"}
                    </div>
                  </div>
                </div>

                {/* 地区 / 定向 / 预算摘要 */}
                <dl className="mt-3 space-y-1.5 text-xs text-slate-600">
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-400">地区与语言</dt>
                    <dd className="truncate text-right font-medium text-slate-800">
                      {ag.region.countries.join("、")}（
                      {ag.region.languages.join("/")}）
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-400">定向画像</dt>
                    <dd className="truncate text-right font-medium text-slate-800">
                      {ag.targeting.gender} · {ag.targeting.ages.join(",")} ·{" "}
                      {ag.targeting.os.toUpperCase()}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-400">预算与出价</dt>
                    <dd className="truncate text-right font-medium text-slate-800">
                      {ag.budgetMaskedByCbo
                        ? `CBO 统一托管 · ${ag.bidding.bidStrategy} $${ag.bidding.bidAmount}`
                        : `${
                            ag.effectiveBudgetType === "lifetime"
                              ? "总预算"
                              : "日预算"
                          } $${ag.effectiveBudgetAmount} · ${
                            ag.bidding.bidStrategy
                          } $${ag.bidding.bidAmount}`}
                    </dd>
                  </div>
                </dl>

                {/* 平台适配器校验提示列表 */}
                {validation && validation.messages.length > 0 && (
                  <ul className="mt-3 space-y-1 rounded-xl bg-slate-50 p-2.5 text-[11px]">
                    {validation.messages.map((m, idx) => (
                      <li
                        key={`${m.code}-${idx}`}
                        className={
                          m.level === "error"
                            ? "font-medium text-rose-700"
                            : "text-amber-700"
                        }
                      >
                        • [{m.level.toUpperCase()}] {m.message}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                <span className="text-[11px] text-slate-400">
                  {excluded ? "已从本次提交中剔除" : "将随本次任务落库"}
                </span>
                <button
                  type="button"
                  onClick={() => toggleExclude(ag.key)}
                  className={`rounded-lg px-3 py-1 text-xs font-medium transition ${
                    excluded
                      ? "bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                      : "border border-slate-300 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {excluded ? "恢复此卡片" : "剔除此卡片"}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
