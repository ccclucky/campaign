"use client";

import React, { useMemo, useState } from "react";
import {
  BID_STRATEGY_VALUES,
  CTA_VALUES,
  OBJECTIVE_VALUES,
  OPTIMIZATION_GOAL_VALUES,
  PACING_VALUES,
  PLACEMENT_VALUES,
  PLATFORM_VALUES,
  PRESET_AGES,
  PRESET_COUNTRIES,
  PRESET_INTERESTS,
  PRESET_LANGUAGES,
  type BiddingTab,
  type CreativeTab,
  type Platform,
  type RegionTab,
  type SplitRules,
  type TargetingTab,
} from "@/contracts/ad-creator";
import { compileAdPlan, getAllowedSplitOptions } from "@/domain/compiler";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";

const STEPS = [
  { id: "sec-basic", title: "基础设置", countKey: null },
  { id: "sec-campaign", title: "推广系列", countKey: null },
  { id: "sec-delivery", title: "投放内容", countKey: null },
  { id: "sec-regions", title: "地区组", countKey: "regions" },
  { id: "sec-placement", title: "版位", countKey: null },
  { id: "sec-targetings", title: "定向包", countKey: "targetings" },
  { id: "sec-biddings", title: "出价和预算", countKey: "biddings" },
  { id: "sec-creative-settings", title: "创意设置", countKey: null },
  { id: "sec-creatives", title: "创意组", countKey: "creatives" },
] as const;

const NAMING_MACROS = [
  "{推广目标}",
  "{地区组}",
  "{定向包}",
  "{出价组}",
  "{创意组}",
  "{版位}",
  "{日期}",
  "{序号}",
] as const;

interface WorkspaceEditorProps {
  onOpenEntryModal: () => void;
  onOpenSplitModal?: () => void;
  onEnterPreview?: () => void;
  onOpenHistory?: () => void;
}

function genId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

export function WorkspaceEditor({
  onOpenEntryModal,
  onOpenSplitModal,
  onEnterPreview,
}: WorkspaceEditorProps) {
  const {
    masterData,
    packages,
    quota,
    draft,
    saveStatus,
    saveError,
    lastSavedAt,
    updateDraft,
    flushSave,
    acceptConflictLatest,
    resetDraft,
    saveRegionAsPackage,
    saveTargetingAsPackage,
    saveCreativeAsPackage,
    importRegionPackage,
    importTargetingPackage,
    importCreativePackage,
  } = useWorkspaceStore();

  const [activeAnchor, setActiveAnchor] = useState<string>("sec-basic");
  const [activeRegionIdx, setActiveRegionIdx] = useState(0);
  const [activeTargetingIdx, setActiveTargetingIdx] = useState(0);
  const [activeBiddingIdx, setActiveBiddingIdx] = useState(0);
  const [activeCreativeIdx, setActiveCreativeIdx] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);

  const isAppend = draft.entry.mode === "append";
  const targetSnap = draft.entry.targetCampaignSnapshot;
  const effectiveBudgetMode =
    isAppend && targetSnap ? targetSnap.budgetMode : draft.campaign.budgetMode;
  const isCbo = effectiveBudgetMode === "cbo";

  const compilePreview = useMemo(() => compileAdPlan(draft), [draft]);
  const allowedSplits = useMemo(
    () =>
      getAllowedSplitOptions({
        mode: draft.entry.mode,
        effectiveBudgetMode,
      }),
    [draft.entry.mode, effectiveBudgetMode]
  );

  const safeRegionIdx = Math.min(
    activeRegionIdx,
    Math.max(0, draft.regions.length - 1)
  );
  const safeTargetingIdx = Math.min(
    activeTargetingIdx,
    Math.max(0, draft.targetings.length - 1)
  );
  const safeBiddingIdx = Math.min(
    activeBiddingIdx,
    Math.max(0, draft.biddings.length - 1)
  );
  const safeCreativeIdx = Math.min(
    activeCreativeIdx,
    Math.max(0, draft.creatives.length - 1)
  );

  const currentRegion: RegionTab | undefined = draft.regions[safeRegionIdx];
  const currentTargeting: TargetingTab | undefined =
    draft.targetings[safeTargetingIdx];
  const currentBidding: BiddingTab | undefined = draft.biddings[safeBiddingIdx];
  const currentCreative: CreativeTab | undefined =
    draft.creatives[safeCreativeIdx];

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3000);
  }

  function togglePlatform(platform: Platform) {
    updateDraft((prev) => {
      const exists = prev.basic.platforms.includes(platform);
      if (exists && prev.basic.platforms.length === 1) {
        return prev;
      }
      const nextPlatforms = exists
        ? prev.basic.platforms.filter((p) => p !== platform)
        : [...prev.basic.platforms, platform];
      return {
        ...prev,
        basic: {
          ...prev.basic,
          platforms: nextPlatforms,
        },
      };
    });
  }

  function updateChannelBinding(
    platform: Platform,
    patch: { adAccountId?: string; identityId?: string; pixelId?: string | null }
  ) {
    updateDraft((prev) => {
      const prevBinding = prev.basic.channelBindings[platform];
      let nextBinding = { ...prevBinding, ...patch };
      if (patch.adAccountId && masterData) {
        const matchedId = masterData.identities.find(
          (i) => i.platform === platform && i.adAccountId === patch.adAccountId
        );
        const matchedPx = masterData.pixels.find(
          (p) => p.platform === platform && p.adAccountId === patch.adAccountId
        );
        nextBinding = {
          adAccountId: patch.adAccountId,
          identityId: matchedId?.id ?? "",
          pixelId: matchedPx?.id ?? null,
        };
      }
      return {
        ...prev,
        basic: {
          ...prev.basic,
          channelBindings: {
            ...prev.basic.channelBindings,
            [platform]: nextBinding,
          },
        },
      };
    });
  }

  function updateSplitRule<K extends keyof SplitRules>(
    key: K,
    value: SplitRules[K]
  ) {
    updateDraft((prev) => ({
      ...prev,
      splitRules: {
        ...prev.splitRules,
        [key]: value,
      },
    }));
  }

  async function handleReset() {
    setResetting(true);
    try {
      await resetDraft();
      setActiveRegionIdx(0);
      setActiveTargetingIdx(0);
      setActiveBiddingIdx(0);
      setActiveCreativeIdx(0);
      showToast("已重置为默认配置");
    } finally {
      setResetting(false);
    }
  }

  if (!masterData) return null;

  const countMap = {
    regions: draft.regions.length,
    targetings: draft.targetings.length,
    biddings: draft.biddings.length,
    creatives: draft.creatives.length,
  };

  return (
    <>
      {toast && (
        <div className="fixed top-16 left-1/2 z-50 -translate-x-1/2 rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white shadow-lg">
          {toast}
        </div>
      )}

      <div className="mx-auto flex max-w-[1520px] items-start gap-4 px-5 pt-4 pb-20">
        {/* 左侧 152px 锚点导航（带维度数量角标） */}
        <aside className="sticky top-[68px] hidden w-[152px] shrink-0 rounded-lg border border-slate-200 bg-white p-2 shadow-[0_1px_2px_rgba(15,23,42,0.03)] lg:block">
          <nav className="space-y-0.5">
            {STEPS.map((step) => {
              const active = activeAnchor === step.id;
              const badgeCount = step.countKey ? countMap[step.countKey] : null;
              return (
                <a
                  key={step.id}
                  href={`#${step.id}`}
                  onClick={() => setActiveAnchor(step.id)}
                  className={`flex items-center justify-between rounded-md px-2.5 py-2 text-[12.5px] font-medium transition ${
                    active
                      ? "bg-[#EFF6FF] font-semibold text-[#1668E3]"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  <span>{step.title}</span>
                  {badgeCount !== null && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 font-mono text-[11px] font-semibold leading-none tabular-nums ${
                        active
                          ? "bg-[#DBEAFE] text-[#1668E3]"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {badgeCount}
                    </span>
                  )}
                </a>
              );
            })}
          </nav>
        </aside>

        {/* 中间 9 大区块表单主体（高密度横向 form-row） */}
        <div className="min-w-0 flex-1 space-y-3.5">
          {/* 1. 基础设置 */}
          <section
            id="sec-basic"
            className="scroll-mt-[68px] rounded-lg border border-slate-200 bg-white px-5 py-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2 text-[14.5px] font-semibold text-slate-900">
                <span className="inline-block h-3.5 w-[3px] rounded-xs bg-[#1668E3]" />
                <span>基础设置</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11.5px] font-medium text-slate-600">
                  {isAppend
                    ? `追加至 · ${targetSnap?.name ?? "已有推广系列"}`
                    : `${draft.entry.campaignType} · ${draft.basic.objective}`}
                </span>
                <button
                  type="button"
                  onClick={onOpenEntryModal}
                  className="text-xs font-medium text-[#1668E3] hover:underline"
                >
                  切换创建入口
                </button>
              </div>
            </div>

            <div className="space-y-3.5">
              <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[120px_1fr]">
                <div className="pt-1 text-[13px] font-medium text-slate-600">
                  目标渠道 <span className="text-red-500">*</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {PLATFORM_VALUES.map((plat) => {
                    const checked = draft.basic.platforms.includes(plat);
                    return (
                      <button
                        key={plat}
                        type="button"
                        onClick={() => togglePlatform(plat)}
                        className={`inline-flex h-8 items-center gap-2 rounded-md border px-3.5 text-[12.5px] font-medium transition ${
                          checked
                            ? "border-[#1668E3] bg-[#EFF6FF] font-semibold text-[#1668E3]"
                            : "border-slate-300 bg-white text-slate-600 hover:border-slate-400"
                        }`}
                      >
                        <span
                          className={`inline-flex h-3.5 w-3.5 items-center justify-center rounded-[3px] border text-[10px] ${
                            checked
                              ? "border-[#1668E3] bg-[#1668E3] text-white"
                              : "border-slate-300 bg-white"
                          }`}
                        >
                          {checked ? "✓" : ""}
                        </span>
                        {plat === "tiktok" ? "TikTok Ads" : "Meta Ads"}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[120px_1fr]">
                <div className="pt-1 text-[13px] font-medium text-slate-600">
                  渠道资产绑定 <span className="text-red-500">*</span>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  {draft.basic.platforms.map((plat) => {
                    const binding = draft.basic.channelBindings[plat];
                    const platAccounts = masterData.adAccounts.filter(
                      (a) => a.platform === plat
                    );
                    const platIdentities = masterData.identities.filter(
                      (i) =>
                        i.platform === plat &&
                        (!binding.adAccountId ||
                          i.adAccountId === binding.adAccountId)
                    );
                    const platPixels = masterData.pixels.filter(
                      (p) =>
                        p.platform === plat &&
                        (!binding.adAccountId ||
                          p.adAccountId === binding.adAccountId)
                    );

                    return (
                      <div
                        key={plat}
                        className="rounded-md border border-slate-200 bg-slate-50/70 p-3"
                      >
                        <div className="mb-2.5 flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                            <span
                              className={`inline-flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold text-white ${
                                plat === "tiktok" ? "bg-slate-900" : "bg-[#1668E3]"
                              }`}
                            >
                              {plat === "tiktok" ? "TT" : "M"}
                            </span>
                            {plat === "tiktok" ? "TikTok 渠道资产" : "Meta 渠道资产"}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            1:1 绑定
                          </span>
                        </div>

                        <div className="space-y-2">
                          <select
                            aria-label={`${plat} 广告账户`}
                            value={binding.adAccountId}
                            onChange={(e) =>
                              updateChannelBinding(plat, {
                                adAccountId: e.target.value,
                              })
                            }
                            className="h-8 w-full rounded-[5px] border border-slate-300 bg-white px-2.5 text-xs text-slate-800 outline-none focus:border-[#1668E3]"
                          >
                            <option value="">请选择广告账户（必填）</option>
                            {platAccounts.map((acc) => (
                              <option key={acc.id} value={acc.id}>
                                {acc.name}
                              </option>
                            ))}
                          </select>

                          <select
                            aria-label={`${plat} 发帖身份`}
                            value={binding.identityId}
                            onChange={(e) =>
                              updateChannelBinding(plat, {
                                identityId: e.target.value,
                              })
                            }
                            className="h-8 w-full rounded-[5px] border border-slate-300 bg-white px-2.5 text-xs text-slate-800 outline-none focus:border-[#1668E3]"
                          >
                            <option value="">请选择发帖身份（必填）</option>
                            {platIdentities.map((id) => (
                              <option key={id.id} value={id.id}>
                                {id.name}
                              </option>
                            ))}
                          </select>

                          <select
                            aria-label={`${plat} Pixel`}
                            value={binding.pixelId ?? ""}
                            onChange={(e) =>
                              updateChannelBinding(plat, {
                                pixelId: e.target.value || null,
                              })
                            }
                            className="h-8 w-full rounded-[5px] border border-slate-300 bg-white px-2.5 text-xs text-slate-800 outline-none focus:border-[#1668E3]"
                          >
                            <option value="">不绑定 Pixel（转化目标必填）</option>
                            {platPixels.map((px) => (
                              <option key={px.id} value={px.id}>
                                {px.name} ({px.externalId})
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[120px_1fr]">
                <div className="text-[13px] font-medium text-slate-600">
                  推广目标 <span className="text-red-500">*</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {OBJECTIVE_VALUES.map((o) => {
                    const currentObj =
                      isAppend && targetSnap
                        ? targetSnap.objective
                        : draft.basic.objective;
                    return (
                      <button
                        key={o}
                        type="button"
                        disabled={isAppend}
                        onClick={() =>
                          updateDraft((prev) => ({
                            ...prev,
                            basic: { ...prev.basic, objective: o },
                          }))
                        }
                        className={`h-8 rounded-md border px-3.5 text-[12.5px] font-medium transition ${
                          currentObj === o
                            ? "border-[#1668E3] bg-[#EFF6FF] font-semibold text-[#1668E3]"
                            : "border-slate-300 bg-white text-slate-600 hover:border-[#1668E3] hover:text-[#1668E3]"
                        } disabled:cursor-not-allowed disabled:opacity-65`}
                      >
                        {o}
                      </button>
                    );
                  })}
                  {isAppend && (
                    <span className="ml-2 text-xs text-amber-700">
                      追加模式锁定
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[120px_1fr]">
                <div className="text-[13px] font-medium text-slate-600">
                  推广产品 <span className="text-red-500">*</span>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    value={draft.basic.productId}
                    onChange={(e) =>
                      updateDraft((prev) => ({
                        ...prev,
                        basic: { ...prev.basic, productId: e.target.value },
                      }))
                    }
                    className="h-8 w-full max-w-[340px] rounded-[5px] border border-slate-300 bg-white px-2.5 text-[13px] text-slate-800 outline-none focus:border-[#1668E3]"
                  >
                    <option value="">请选择产品</option>
                    {masterData.products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} · {p.category}
                      </option>
                    ))}
                  </select>
                  <input
                    type="url"
                    value={draft.basic.clickTrackingUrl}
                    onChange={(e) =>
                      updateDraft((prev) => ({
                        ...prev,
                        basic: {
                          ...prev.basic,
                          clickTrackingUrl: e.target.value,
                        },
                      }))
                    }
                    placeholder="点击监测 URL（可选，https://...）"
                    className="h-8 min-w-[240px] flex-1 rounded-[5px] border border-slate-300 bg-white px-2.5 text-[13px] text-slate-800 outline-none focus:border-[#1668E3]"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* 2. 推广系列 */}
          <section
            id="sec-campaign"
            className="scroll-mt-[68px] rounded-lg border border-slate-200 bg-white px-5 py-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2 text-[14.5px] font-semibold text-slate-900">
                <span className="inline-block h-3.5 w-[3px] rounded-xs bg-[#1668E3]" />
                <span>推广系列</span>
              </div>
              {isAppend && (
                <span className="rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                  已锁定为既有推广系列（只读）
                </span>
              )}
            </div>

            {isAppend && targetSnap ? (
              <div className="grid gap-3 rounded-md border border-amber-200 bg-amber-50/40 p-3.5 text-xs sm:grid-cols-3">
                <div>
                  <div className="text-slate-500">推广系列名称</div>
                  <div className="mt-0.5 font-semibold text-slate-900">
                    {targetSnap.name}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">目标 / 系列设置</div>
                  <div className="mt-0.5 font-medium text-slate-800">
                    {targetSnap.objective} · {targetSnap.campaignType}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">预算模式</div>
                  <div className="mt-0.5 font-mono font-medium text-slate-800">
                    {targetSnap.budgetMode.toUpperCase()}
                    {targetSnap.budgetMode === "cbo" &&
                    targetSnap.cboBudgetAmount
                      ? ` $${targetSnap.cboBudgetAmount} (${
                          targetSnap.cboBudgetType === "lifetime"
                            ? "总预算"
                            : "日预算"
                        })`
                      : ""}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3.5">
                <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[120px_1fr]">
                  <div className="pt-1.5 text-[13px] font-medium text-slate-600">
                    推广系列名称 <span className="text-red-500">*</span>
                  </div>
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={draft.campaign.nameTemplate}
                      onChange={(e) =>
                        updateDraft((prev) => ({
                          ...prev,
                          campaign: {
                            ...prev.campaign,
                            nameTemplate: e.target.value,
                          },
                        }))
                      }
                      className="h-8 w-full rounded-[5px] border border-slate-300 bg-white px-2.5 text-[13px] text-slate-800 outline-none focus:border-[#1668E3]"
                    />
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11.5px] text-slate-400">
                        插入通配符：
                      </span>
                      {NAMING_MACROS.map((macro) => (
                        <button
                          key={macro}
                          type="button"
                          onClick={() =>
                            updateDraft((prev) => ({
                              ...prev,
                              campaign: {
                                ...prev.campaign,
                                nameTemplate: `${prev.campaign.nameTemplate}_${macro}`,
                              },
                            }))
                          }
                          className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-600 transition hover:border-[#BFDBFE] hover:bg-[#EFF6FF] hover:text-[#1668E3]"
                        >
                          + {macro}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[120px_1fr]">
                  <div className="pt-1.5 text-[13px] font-medium text-slate-600">
                    预算优化模式
                  </div>
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          ["abo", "关闭 (ABO · 广告组预算)"],
                          ["cbo", "开启 (CBO · 系列总预算)"],
                        ] as const
                      ).map(([modeVal, label]) => (
                        <button
                          key={modeVal}
                          type="button"
                          onClick={() =>
                            updateDraft((prev) => ({
                              ...prev,
                              campaign: {
                                ...prev.campaign,
                                budgetMode: modeVal,
                              },
                              splitRules:
                                modeVal === "cbo" &&
                                prev.splitRules.bidding === "campaign"
                                  ? { ...prev.splitRules, bidding: "ad_group" }
                                  : prev.splitRules,
                            }))
                          }
                          className={`h-8 rounded-md border px-3.5 text-[12.5px] font-medium transition ${
                            draft.campaign.budgetMode === modeVal
                              ? "border-[#1668E3] bg-[#EFF6FF] font-semibold text-[#1668E3]"
                              : "border-slate-300 bg-white text-slate-600 hover:border-[#1668E3]"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    {draft.campaign.budgetMode === "cbo" && (
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={draft.campaign.cboBudgetType}
                          onChange={(e) =>
                            updateDraft((prev) => ({
                              ...prev,
                              campaign: {
                                ...prev.campaign,
                                cboBudgetType: e.target.value as
                                  | "daily"
                                  | "lifetime",
                              },
                            }))
                          }
                          className="h-8 w-28 rounded-[5px] border border-slate-300 bg-white px-2.5 text-xs text-slate-800"
                        >
                          <option value="daily">日预算</option>
                          <option value="lifetime">总预算</option>
                        </select>
                        <input
                          type="number"
                          min={20}
                          value={draft.campaign.cboBudgetAmount}
                          onChange={(e) =>
                            updateDraft((prev) => ({
                              ...prev,
                              campaign: {
                                ...prev.campaign,
                                cboBudgetAmount: Math.max(
                                  20,
                                  Number(e.target.value) || 20
                                ),
                              },
                            }))
                          }
                          className="h-8 w-36 rounded-[5px] border border-slate-300 bg-white px-2.5 font-mono text-[13px] text-slate-800 tabular-nums"
                        />
                        <span className="text-xs text-slate-400">
                          USD（&ge; 20）
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* 3. 投放内容 */}
          <section
            id="sec-delivery"
            className="scroll-mt-[68px] rounded-lg border border-slate-200 bg-white px-5 py-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2 text-[14.5px] font-semibold text-slate-900">
                <span className="inline-block h-3.5 w-[3px] rounded-xs bg-[#1668E3]" />
                <span>投放内容</span>
              </div>
            </div>

            <div className="space-y-3.5">
              <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[120px_1fr]">
                <div className="text-[13px] font-medium text-slate-600">
                  广告组名称 <span className="text-red-500">*</span>
                </div>
                <input
                  type="text"
                  value={draft.delivery.adGroupNameTemplate}
                  onChange={(e) =>
                    updateDraft((prev) => ({
                      ...prev,
                      delivery: {
                        ...prev.delivery,
                        adGroupNameTemplate: e.target.value,
                      },
                    }))
                  }
                  className="h-8 w-full rounded-[5px] border border-slate-300 bg-white px-2.5 text-[13px] text-slate-800 outline-none focus:border-[#1668E3]"
                />
              </div>

              <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[120px_1fr]">
                <div className="text-[13px] font-medium text-slate-600">
                  优化位置
                </div>
                <div className="flex gap-1.5">
                  {(
                    [
                      ["landing_page", "落地页 (Landing Page)"],
                      ["app", "应用 (App)"],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() =>
                        updateDraft((prev) => ({
                          ...prev,
                          delivery: {
                            ...prev.delivery,
                            optimizationLocation: val,
                          },
                        }))
                      }
                      className={`h-8 rounded-md border px-3.5 text-[12.5px] font-medium transition ${
                        draft.delivery.optimizationLocation === val
                          ? "border-[#1668E3] bg-[#EFF6FF] font-semibold text-[#1668E3]"
                          : "border-slate-300 bg-white text-slate-600 hover:border-[#1668E3]"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* 4. 地区组 */}
          <section
            id="sec-regions"
            className="scroll-mt-[68px] rounded-lg border border-slate-200 bg-white px-5 py-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
          >
            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2 text-[14.5px] font-semibold text-slate-900">
                <span className="inline-block h-3.5 w-[3px] rounded-xs bg-[#1668E3]" />
                <span>地区组</span>
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600 tabular-nums">
                  {draft.regions.length} / 50
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <select
                  aria-label="选择已有地区组常用包"
                  defaultValue=""
                  onChange={(e) => {
                    const pkg = packages.regions.find(
                      (p) => p.id === e.target.value
                    );
                    if (pkg && currentRegion) {
                      importRegionPackage(pkg, currentRegion.id);
                      showToast(`已复制导入地区组「${pkg.name}」`);
                    }
                    e.target.value = "";
                  }}
                  className="h-7 rounded-[5px] border border-slate-300 bg-white px-2 text-xs text-slate-700"
                >
                  <option value="">
                    + 选择已有地区组（{packages.regions.length}）
                  </option>
                  {packages.regions.map((pkg) => (
                    <option key={pkg.id} value={pkg.id}>
                      {pkg.name} ({pkg.countries.length}国)
                    </option>
                  ))}
                </select>

                {currentRegion && (
                  <>
                    <button
                      type="button"
                      onClick={async () => {
                        await saveRegionAsPackage(currentRegion);
                        showToast(`已保存「${currentRegion.name}」至常用包`);
                      }}
                      className="h-7 rounded-[5px] border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:border-[#1668E3] hover:text-[#1668E3]"
                    >
                      保存为常用包
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const copy: RegionTab = {
                          ...currentRegion,
                          id: genId("reg"),
                          name: `${currentRegion.name}_副本`,
                          countries: [...currentRegion.countries],
                          languages: [...currentRegion.languages],
                        };
                        updateDraft((prev) => ({
                          ...prev,
                          regions: [...prev.regions, copy],
                        }));
                        setActiveRegionIdx(draft.regions.length);
                      }}
                      className="h-7 rounded-[5px] border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:border-[#1668E3] hover:text-[#1668E3]"
                    >
                      复制当前
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const next: RegionTab = {
                      id: genId("reg"),
                      name: `地区组 ${draft.regions.length + 1}`,
                      countries: ["美国 (US)"],
                      languages: ["不限"],
                      sourcePackageId: null,
                    };
                    updateDraft((prev) => ({
                      ...prev,
                      regions: [...prev.regions, next],
                    }));
                    setActiveRegionIdx(draft.regions.length);
                  }}
                  className="h-7 rounded-[5px] bg-[#1668E3] px-2.5 text-xs font-medium text-white hover:bg-[#0F56C4]"
                >
                  + 新增地区组
                </button>
              </div>
            </div>

            <div className="mb-3.5 flex flex-wrap items-center gap-1.5 border-b border-dashed border-slate-200 pb-2.5">
              {draft.regions.map((tab, idx) => (
                <div
                  key={tab.id}
                  onClick={() => setActiveRegionIdx(idx)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-[5px] border px-2.5 py-1 text-xs font-medium transition ${
                    idx === safeRegionIdx
                      ? "border-[#1668E3] bg-[#1668E3] text-white"
                      : "border-slate-200 bg-slate-50 text-slate-600 hover:border-[#BFDBFE] hover:text-[#1668E3]"
                  }`}
                >
                  <span>{tab.name || `地区组 ${idx + 1}`}</span>
                  {draft.regions.length > 1 && (
                    <button
                      type="button"
                      aria-label={`删除 ${tab.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        updateDraft((prev) => ({
                          ...prev,
                          regions: prev.regions.filter((_, i) => i !== idx),
                        }));
                        setActiveRegionIdx(Math.max(0, safeRegionIdx - 1));
                      }}
                      className="rounded px-0.5 leading-none opacity-75 hover:bg-black/15 hover:opacity-100"
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}
            </div>

            {currentRegion && (
              <div className="space-y-3.5">
                <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[120px_1fr]">
                  <div className="text-[13px] font-medium text-slate-600">
                    地区组名称 <span className="text-red-500">*</span>
                  </div>
                  <input
                    type="text"
                    value={currentRegion.name}
                    onChange={(e) =>
                      updateDraft((prev) => ({
                        ...prev,
                        regions: prev.regions.map((r, i) =>
                          i === safeRegionIdx
                            ? { ...r, name: e.target.value }
                            : r
                        ),
                      }))
                    }
                    className="h-8 w-full max-w-[340px] rounded-[5px] border border-slate-300 bg-white px-2.5 text-[13px] text-slate-800 outline-none focus:border-[#1668E3]"
                  />
                </div>

                <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[120px_1fr]">
                  <div className="pt-1 text-[13px] font-medium text-slate-600">
                    投放国家/地区 <span className="text-red-500">*</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {PRESET_COUNTRIES.map((country) => {
                      const active = currentRegion.countries.includes(country);
                      return (
                        <button
                          key={country}
                          type="button"
                          onClick={() =>
                            updateDraft((prev) => ({
                              ...prev,
                              regions: prev.regions.map((r, i) => {
                                if (i !== safeRegionIdx) return r;
                                const exists = r.countries.includes(country);
                                if (exists && r.countries.length === 1)
                                  return r;
                                return {
                                  ...r,
                                  countries: exists
                                    ? r.countries.filter((c) => c !== country)
                                    : [...r.countries, country],
                                };
                              }),
                            }))
                          }
                          className={`rounded-[5px] border px-2.5 py-1 text-xs transition ${
                            active
                              ? "border-[#1668E3] bg-[#EFF6FF] font-semibold text-[#1668E3]"
                              : "border-slate-200 bg-white text-slate-600 hover:border-[#BFDBFE]"
                          }`}
                        >
                          {country}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[120px_1fr]">
                  <div className="pt-1 text-[13px] font-medium text-slate-600">
                    受众语言
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {PRESET_LANGUAGES.map((lang) => {
                      const active = currentRegion.languages.includes(lang);
                      return (
                        <button
                          key={lang}
                          type="button"
                          onClick={() =>
                            updateDraft((prev) => ({
                              ...prev,
                              regions: prev.regions.map((r, i) => {
                                if (i !== safeRegionIdx) return r;
                                const exists = r.languages.includes(lang);
                                if (exists && r.languages.length === 1)
                                  return r;
                                return {
                                  ...r,
                                  languages: exists
                                    ? r.languages.filter((l) => l !== lang)
                                    : [...r.languages, lang],
                                };
                              }),
                            }))
                          }
                          className={`rounded-[5px] border px-2.5 py-1 text-xs transition ${
                            active
                              ? "border-[#1668E3] bg-[#EFF6FF] font-semibold text-[#1668E3]"
                              : "border-slate-200 bg-white text-slate-600 hover:border-[#BFDBFE]"
                          }`}
                        >
                          {lang}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* 5. 版位 */}
          <section
            id="sec-placement"
            className="scroll-mt-[68px] rounded-lg border border-slate-200 bg-white px-5 py-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2 text-[14.5px] font-semibold text-slate-900">
                <span className="inline-block h-3.5 w-[3px] rounded-xs bg-[#1668E3]" />
                <span>版位</span>
              </div>
            </div>

            <div className="space-y-3.5">
              <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[120px_1fr]">
                <div className="text-[13px] font-medium text-slate-600">
                  版位选择
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {PLACEMENT_VALUES.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() =>
                        updateDraft((prev) => ({
                          ...prev,
                          placement: { ...prev.placement, type: p },
                        }))
                      }
                      className={`h-8 rounded-md border px-3.5 text-[12.5px] font-medium transition ${
                        draft.placement.type === p
                          ? "border-[#1668E3] bg-[#EFF6FF] font-semibold text-[#1668E3]"
                          : "border-slate-300 bg-white text-slate-600 hover:border-[#1668E3]"
                      }`}
                    >
                      {p === "auto"
                        ? "自动版位"
                        : p === "tiktok_only"
                          ? "指定版位 (TikTok)"
                          : "指定版位 (TikTok + Pangle)"}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[120px_1fr]">
                <div className="text-[13px] font-medium text-slate-600">
                  互动与安全
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ["searchAdsEnabled", "搜索广告"],
                      ["commentsEnabled", "用户评论"],
                      ["videoDownloadEnabled", "视频下载"],
                      ["videoSharingEnabled", "视频共享"],
                    ] as const
                  ).map(([key, label]) => {
                    const enabled = draft.placement[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() =>
                          updateDraft((prev) => ({
                            ...prev,
                            placement: {
                              ...prev.placement,
                              [key]: !prev.placement[key],
                            },
                          }))
                        }
                        className={`rounded-[5px] border px-2.5 py-1 text-xs transition ${
                          enabled
                            ? "border-[#1668E3] bg-[#EFF6FF] font-semibold text-[#1668E3]"
                            : "border-slate-200 bg-white text-slate-600 hover:border-[#BFDBFE]"
                        }`}
                      >
                        {label}: {enabled ? "开启" : "关闭"}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* 6. 定向包 */}
          <section
            id="sec-targetings"
            className="scroll-mt-[68px] rounded-lg border border-slate-200 bg-white px-5 py-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
          >
            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2 text-[14.5px] font-semibold text-slate-900">
                <span className="inline-block h-3.5 w-[3px] rounded-xs bg-[#1668E3]" />
                <span>定向包</span>
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600 tabular-nums">
                  {draft.targetings.length} / 20
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <select
                  aria-label="选择已有定向包"
                  defaultValue=""
                  onChange={(e) => {
                    const pkg = packages.targetings.find(
                      (p) => p.id === e.target.value
                    );
                    if (pkg && currentTargeting) {
                      importTargetingPackage(pkg, currentTargeting.id);
                      showToast(`已复制导入定向包「${pkg.name}」`);
                    }
                    e.target.value = "";
                  }}
                  className="h-7 rounded-[5px] border border-slate-300 bg-white px-2 text-xs text-slate-700"
                >
                  <option value="">
                    + 选择已有定向包（{packages.targetings.length}）
                  </option>
                  {packages.targetings.map((pkg) => (
                    <option key={pkg.id} value={pkg.id}>
                      {pkg.name}
                    </option>
                  ))}
                </select>

                {currentTargeting && (
                  <>
                    <button
                      type="button"
                      onClick={async () => {
                        await saveTargetingAsPackage(currentTargeting);
                        showToast(`已保存「${currentTargeting.name}」至常用包`);
                      }}
                      className="h-7 rounded-[5px] border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:border-[#1668E3] hover:text-[#1668E3]"
                    >
                      保存为常用包
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const copy: TargetingTab = {
                          ...currentTargeting,
                          id: genId("tgt"),
                          name: `${currentTargeting.name}_副本`,
                          ages: [...currentTargeting.ages],
                          interests: [...currentTargeting.interests],
                        };
                        updateDraft((prev) => ({
                          ...prev,
                          targetings: [...prev.targetings, copy],
                        }));
                        setActiveTargetingIdx(draft.targetings.length);
                      }}
                      className="h-7 rounded-[5px] border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:border-[#1668E3] hover:text-[#1668E3]"
                    >
                      复制当前
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const next: TargetingTab = {
                      id: genId("tgt"),
                      name: `定向包 ${draft.targetings.length + 1}`,
                      gender: "all",
                      ages: ["18-24", "25-34"],
                      os: "all",
                      spendingPower: "all",
                      interests: [],
                      extensions: {},
                      sourcePackageId: null,
                    };
                    updateDraft((prev) => ({
                      ...prev,
                      targetings: [...prev.targetings, next],
                    }));
                    setActiveTargetingIdx(draft.targetings.length);
                  }}
                  className="h-7 rounded-[5px] bg-[#1668E3] px-2.5 text-xs font-medium text-white hover:bg-[#0F56C4]"
                >
                  + 新增定向包
                </button>
              </div>
            </div>

            <div className="mb-3.5 flex flex-wrap items-center gap-1.5 border-b border-dashed border-slate-200 pb-2.5">
              {draft.targetings.map((tab, idx) => (
                <div
                  key={tab.id}
                  onClick={() => setActiveTargetingIdx(idx)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-[5px] border px-2.5 py-1 text-xs font-medium transition ${
                    idx === safeTargetingIdx
                      ? "border-[#1668E3] bg-[#1668E3] text-white"
                      : "border-slate-200 bg-slate-50 text-slate-600 hover:border-[#BFDBFE] hover:text-[#1668E3]"
                  }`}
                >
                  <span>{tab.name || `定向包 ${idx + 1}`}</span>
                  {draft.targetings.length > 1 && (
                    <button
                      type="button"
                      aria-label={`删除 ${tab.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        updateDraft((prev) => ({
                          ...prev,
                          targetings: prev.targetings.filter(
                            (_, i) => i !== idx
                          ),
                        }));
                        setActiveTargetingIdx(Math.max(0, safeTargetingIdx - 1));
                      }}
                      className="rounded px-0.5 leading-none opacity-75 hover:bg-black/15 hover:opacity-100"
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}
            </div>

            {currentTargeting && (
              <div className="space-y-3.5">
                <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[120px_1fr]">
                  <div className="text-[13px] font-medium text-slate-600">
                    定向包名称 <span className="text-red-500">*</span>
                  </div>
                  <input
                    type="text"
                    value={currentTargeting.name}
                    onChange={(e) =>
                      updateDraft((prev) => ({
                        ...prev,
                        targetings: prev.targetings.map((t, i) =>
                          i === safeTargetingIdx
                            ? { ...t, name: e.target.value }
                            : t
                        ),
                      }))
                    }
                    className="h-8 w-full max-w-[340px] rounded-[5px] border border-slate-300 bg-white px-2.5 text-[13px] text-slate-800 outline-none focus:border-[#1668E3]"
                  />
                </div>

                <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[120px_1fr]">
                  <div className="text-[13px] font-medium text-slate-600">
                    性别与消费力
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex gap-1.5">
                      {(
                        [
                          ["all", "不限"],
                          ["male", "男性"],
                          ["female", "女性"],
                        ] as const
                      ).map(([val, label]) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() =>
                            updateDraft((prev) => ({
                              ...prev,
                              targetings: prev.targetings.map((t, i) =>
                                i === safeTargetingIdx
                                  ? { ...t, gender: val }
                                  : t
                              ),
                            }))
                          }
                          className={`h-8 rounded-md border px-3 text-xs font-medium transition ${
                            currentTargeting.gender === val
                              ? "border-[#1668E3] bg-[#EFF6FF] font-semibold text-[#1668E3]"
                              : "border-slate-300 bg-white text-slate-600 hover:border-[#1668E3]"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    <div className="flex gap-1.5">
                      {(
                        [
                          ["all", "消费力不限"],
                          ["high", "高消费能力"],
                        ] as const
                      ).map(([val, label]) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() =>
                            updateDraft((prev) => ({
                              ...prev,
                              targetings: prev.targetings.map((t, i) =>
                                i === safeTargetingIdx
                                  ? { ...t, spendingPower: val }
                                  : t
                              ),
                            }))
                          }
                          className={`h-8 rounded-md border px-3 text-xs font-medium transition ${
                            currentTargeting.spendingPower === val
                              ? "border-[#1668E3] bg-[#EFF6FF] font-semibold text-[#1668E3]"
                              : "border-slate-300 bg-white text-slate-600 hover:border-[#1668E3]"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[120px_1fr]">
                  <div className="pt-1 text-[13px] font-medium text-slate-600">
                    年龄与系统
                  </div>
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-1.5">
                      {PRESET_AGES.map((age) => {
                        const active = currentTargeting.ages.includes(age);
                        return (
                          <button
                            key={age}
                            type="button"
                            onClick={() =>
                              updateDraft((prev) => ({
                                ...prev,
                                targetings: prev.targetings.map((t, i) => {
                                  if (i !== safeTargetingIdx) return t;
                                  const exists = t.ages.includes(age);
                                  return {
                                    ...t,
                                    ages: exists
                                      ? t.ages.filter((a) => a !== age)
                                      : [...t.ages, age],
                                  };
                                }),
                              }))
                            }
                            className={`rounded-[5px] border px-2.5 py-1 text-xs transition ${
                              active
                                ? "border-[#1668E3] bg-[#EFF6FF] font-semibold text-[#1668E3]"
                                : "border-slate-200 bg-white text-slate-600 hover:border-[#BFDBFE]"
                            }`}
                          >
                            {age}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex gap-1.5">
                      {(
                        [
                          ["all", "OS 不限"],
                          ["ios", "iOS"],
                          ["android", "Android"],
                        ] as const
                      ).map(([val, label]) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() =>
                            updateDraft((prev) => ({
                              ...prev,
                              targetings: prev.targetings.map((t, i) =>
                                i === safeTargetingIdx ? { ...t, os: val } : t
                              ),
                            }))
                          }
                          className={`h-7 rounded-md border px-3 text-xs font-medium transition ${
                            currentTargeting.os === val
                              ? "border-[#1668E3] bg-[#EFF6FF] font-semibold text-[#1668E3]"
                              : "border-slate-300 bg-white text-slate-600 hover:border-[#1668E3]"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[120px_1fr]">
                  <div className="pt-1 text-[13px] font-medium text-slate-600">
                    兴趣分类
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {PRESET_INTERESTS.map((interest) => {
                      const active =
                        currentTargeting.interests.includes(interest);
                      return (
                        <button
                          key={interest}
                          type="button"
                          onClick={() =>
                            updateDraft((prev) => ({
                              ...prev,
                              targetings: prev.targetings.map((t, i) => {
                                if (i !== safeTargetingIdx) return t;
                                const exists = t.interests.includes(interest);
                                return {
                                  ...t,
                                  interests: exists
                                    ? t.interests.filter((x) => x !== interest)
                                    : [...t.interests, interest],
                                };
                              }),
                            }))
                          }
                          className={`rounded-[5px] border px-2.5 py-1 text-xs transition ${
                            active
                              ? "border-[#1668E3] bg-[#EFF6FF] font-semibold text-[#1668E3]"
                              : "border-slate-200 bg-white text-slate-600 hover:border-[#BFDBFE]"
                          }`}
                        >
                          {interest}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* 7. 出价和预算 */}
          <section
            id="sec-biddings"
            className="scroll-mt-[68px] rounded-lg border border-slate-200 bg-white px-5 py-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
          >
            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2 text-[14.5px] font-semibold text-slate-900">
                <span className="inline-block h-3.5 w-[3px] rounded-xs bg-[#1668E3]" />
                <span>出价和预算</span>
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600 tabular-nums">
                  {draft.biddings.length} / 20
                </span>
                {isCbo && (
                  <span className="rounded border border-blue-200 bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-medium text-[#1668E3]">
                    CBO 已开启：广告组预算已隐藏，排期与出价保留
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {currentBidding && (
                  <button
                    type="button"
                    onClick={() => {
                      const copy: BiddingTab = {
                        ...currentBidding,
                        id: genId("bid"),
                        name: `${currentBidding.name}_副本`,
                      };
                      updateDraft((prev) => ({
                        ...prev,
                        biddings: [...prev.biddings, copy],
                      }));
                      setActiveBiddingIdx(draft.biddings.length);
                    }}
                    className="h-7 rounded-[5px] border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:border-[#1668E3] hover:text-[#1668E3]"
                  >
                    复制当前
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const next: BiddingTab = {
                      id: genId("bid"),
                      name: `出价组 ${draft.biddings.length + 1}`,
                      budgetType: "daily",
                      budgetAmount: 50,
                      startTime: new Date().toISOString().slice(0, 16),
                      endTime: null,
                      optimizationGoal: "click",
                      bidStrategy: "cost_cap",
                      bidAmount: 0.5,
                      pacing: "standard",
                    };
                    updateDraft((prev) => ({
                      ...prev,
                      biddings: [...prev.biddings, next],
                    }));
                    setActiveBiddingIdx(draft.biddings.length);
                  }}
                  className="h-7 rounded-[5px] bg-[#1668E3] px-2.5 text-xs font-medium text-white hover:bg-[#0F56C4]"
                >
                  + 新增出价和预算
                </button>
              </div>
            </div>

            <div className="mb-3.5 flex flex-wrap items-center gap-1.5 border-b border-dashed border-slate-200 pb-2.5">
              {draft.biddings.map((tab, idx) => (
                <div
                  key={tab.id}
                  onClick={() => setActiveBiddingIdx(idx)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-[5px] border px-2.5 py-1 text-xs font-medium transition ${
                    idx === safeBiddingIdx
                      ? "border-[#1668E3] bg-[#1668E3] text-white"
                      : "border-slate-200 bg-slate-50 text-slate-600 hover:border-[#BFDBFE] hover:text-[#1668E3]"
                  }`}
                >
                  <span>{tab.name || `出价组 ${idx + 1}`}</span>
                  {draft.biddings.length > 1 && (
                    <button
                      type="button"
                      aria-label={`删除 ${tab.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        updateDraft((prev) => ({
                          ...prev,
                          biddings: prev.biddings.filter((_, i) => i !== idx),
                        }));
                        setActiveBiddingIdx(Math.max(0, safeBiddingIdx - 1));
                      }}
                      className="rounded px-0.5 leading-none opacity-75 hover:bg-black/15 hover:opacity-100"
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}
            </div>

            {currentBidding && (
              <div className="space-y-3.5">
                <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[120px_1fr]">
                  <div className="text-[13px] font-medium text-slate-600">
                    出价组名称 <span className="text-red-500">*</span>
                  </div>
                  <input
                    type="text"
                    value={currentBidding.name}
                    onChange={(e) =>
                      updateDraft((prev) => ({
                        ...prev,
                        biddings: prev.biddings.map((b, i) =>
                          i === safeBiddingIdx
                            ? { ...b, name: e.target.value }
                            : b
                        ),
                      }))
                    }
                    className="h-8 w-full max-w-[340px] rounded-[5px] border border-slate-300 bg-white px-2.5 text-[13px] text-slate-800 outline-none focus:border-[#1668E3]"
                  />
                </div>

                {!isCbo && (
                  <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[120px_1fr]">
                    <div className="text-[13px] font-medium text-slate-600">
                      预算 <span className="text-red-500">*</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={currentBidding.budgetType}
                        onChange={(e) =>
                          updateDraft((prev) => ({
                            ...prev,
                            biddings: prev.biddings.map((b, i) =>
                              i === safeBiddingIdx
                                ? {
                                    ...b,
                                    budgetType: e.target.value as
                                      | "daily"
                                      | "lifetime",
                                  }
                                : b
                            ),
                          }))
                        }
                        className="h-8 w-28 rounded-[5px] border border-slate-300 bg-white px-2.5 text-xs text-slate-800"
                      >
                        <option value="daily">单日预算</option>
                        <option value="lifetime">总预算</option>
                      </select>
                      <input
                        type="number"
                        min={20}
                        value={currentBidding.budgetAmount}
                        onChange={(e) =>
                          updateDraft((prev) => ({
                            ...prev,
                            biddings: prev.biddings.map((b, i) =>
                              i === safeBiddingIdx
                                ? {
                                    ...b,
                                    budgetAmount: Math.max(
                                      20,
                                      Number(e.target.value) || 20
                                    ),
                                  }
                                : b
                            ),
                          }))
                        }
                        className="h-8 w-36 rounded-[5px] border border-slate-300 bg-white px-2.5 font-mono text-[13px] text-slate-800 tabular-nums"
                      />
                      <span className="text-xs text-slate-400">USD</span>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[120px_1fr]">
                  <div className="text-[13px] font-medium text-slate-600">
                    投放排期
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="datetime-local"
                      value={currentBidding.startTime}
                      onChange={(e) =>
                        updateDraft((prev) => ({
                          ...prev,
                          biddings: prev.biddings.map((b, i) =>
                            i === safeBiddingIdx
                              ? { ...b, startTime: e.target.value }
                              : b
                          ),
                        }))
                      }
                      className="h-8 rounded-[5px] border border-slate-300 bg-white px-2.5 text-xs text-slate-800"
                    />
                    <span className="text-xs text-slate-400">至</span>
                    <input
                      type="datetime-local"
                      value={currentBidding.endTime ?? ""}
                      onChange={(e) =>
                        updateDraft((prev) => ({
                          ...prev,
                          biddings: prev.biddings.map((b, i) =>
                            i === safeBiddingIdx
                              ? { ...b, endTime: e.target.value || null }
                              : b
                          ),
                        }))
                      }
                      className="h-8 rounded-[5px] border border-slate-300 bg-white px-2.5 text-xs text-slate-800"
                    />
                    <span className="text-[11px] text-slate-400">
                      留空表示长期投放
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[120px_1fr]">
                  <div className="text-[13px] font-medium text-slate-600">
                    优化目标与竞价
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex gap-1.5">
                      {OPTIMIZATION_GOAL_VALUES.map((goal) => (
                        <button
                          key={goal}
                          type="button"
                          onClick={() =>
                            updateDraft((prev) => ({
                              ...prev,
                              biddings: prev.biddings.map((b, i) =>
                                i === safeBiddingIdx
                                  ? { ...b, optimizationGoal: goal }
                                  : b
                              ),
                            }))
                          }
                          className={`h-8 rounded-md border px-3 text-xs font-medium transition ${
                            currentBidding.optimizationGoal === goal
                              ? "border-[#1668E3] bg-[#EFF6FF] font-semibold text-[#1668E3]"
                              : "border-slate-300 bg-white text-slate-600 hover:border-[#1668E3]"
                          }`}
                        >
                          {goal === "click"
                            ? "点击数"
                            : goal === "lp_view"
                              ? "落地页浏览"
                              : "转化"}
                        </button>
                      ))}
                    </div>

                    <div className="flex gap-1.5">
                      {BID_STRATEGY_VALUES.map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() =>
                            updateDraft((prev) => ({
                              ...prev,
                              biddings: prev.biddings.map((b, i) =>
                                i === safeBiddingIdx
                                  ? { ...b, bidStrategy: st }
                                  : b
                              ),
                            }))
                          }
                          className={`h-8 rounded-md border px-3 text-xs font-medium transition ${
                            currentBidding.bidStrategy === st
                              ? "border-[#1668E3] bg-[#EFF6FF] font-semibold text-[#1668E3]"
                              : "border-slate-300 bg-white text-slate-600 hover:border-[#1668E3]"
                          }`}
                        >
                          {st === "cost_cap" ? "成本上限" : "最大投放量"}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[120px_1fr]">
                  <div className="text-[13px] font-medium text-slate-600">
                    出价 &amp; 投放速度
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <input
                      type="number"
                      step="0.05"
                      min={0.01}
                      value={currentBidding.bidAmount}
                      onChange={(e) =>
                        updateDraft((prev) => ({
                          ...prev,
                          biddings: prev.biddings.map((b, i) =>
                            i === safeBiddingIdx
                              ? {
                                  ...b,
                                  bidAmount: Math.max(
                                    0.01,
                                    Number(e.target.value) || 0.1
                                  ),
                                }
                              : b
                          ),
                        }))
                      }
                      className="h-8 w-28 rounded-[5px] border border-slate-300 bg-white px-2.5 font-mono text-[13px] text-slate-800 tabular-nums"
                    />
                    <span className="text-xs text-slate-400">USD</span>
                    <div className="ml-2 flex gap-1.5">
                      {PACING_VALUES.map((pace) => (
                        <button
                          key={pace}
                          type="button"
                          onClick={() =>
                            updateDraft((prev) => ({
                              ...prev,
                              biddings: prev.biddings.map((b, i) =>
                                i === safeBiddingIdx ? { ...b, pacing: pace } : b
                              ),
                            }))
                          }
                          className={`h-8 rounded-md border px-3 text-xs font-medium transition ${
                            currentBidding.pacing === pace
                              ? "border-[#1668E3] bg-[#EFF6FF] font-semibold text-[#1668E3]"
                              : "border-slate-300 bg-white text-slate-600 hover:border-[#1668E3]"
                          }`}
                        >
                          {pace === "standard" ? "标准" : "加速"}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* 8. 创意设置 */}
          <section
            id="sec-creative-settings"
            className="scroll-mt-[68px] rounded-lg border border-slate-200 bg-white px-5 py-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2 text-[14.5px] font-semibold text-slate-900">
                <span className="inline-block h-3.5 w-[3px] rounded-xs bg-[#1668E3]" />
                <span>创意设置</span>
              </div>
            </div>

            <div className="space-y-3.5">
              <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[120px_1fr]">
                <div className="text-[13px] font-medium text-slate-600">
                  智能创意广告
                </div>
                <div className="flex gap-1.5">
                  {[
                    [false, "关闭"],
                    [true, "开启"],
                  ].map(([val, label]) => (
                    <button
                      key={String(val)}
                      type="button"
                      onClick={() =>
                        updateDraft((prev) => ({
                          ...prev,
                          creativeSettings: {
                            ...prev.creativeSettings,
                            smartCreativeEnabled: Boolean(val),
                          },
                        }))
                      }
                      className={`h-8 rounded-md border px-3.5 text-[12.5px] font-medium transition ${
                        draft.creativeSettings.smartCreativeEnabled === val
                          ? "border-[#1668E3] bg-[#EFF6FF] font-semibold text-[#1668E3]"
                          : "border-slate-300 bg-white text-slate-600 hover:border-[#1668E3]"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[120px_1fr]">
                <div className="text-[13px] font-medium text-slate-600">
                  广告名称 <span className="text-red-500">*</span>
                </div>
                <input
                  type="text"
                  value={draft.creativeSettings.adNameTemplate}
                  onChange={(e) =>
                    updateDraft((prev) => ({
                      ...prev,
                      creativeSettings: {
                        ...prev.creativeSettings,
                        adNameTemplate: e.target.value,
                      },
                    }))
                  }
                  className="h-8 w-full rounded-[5px] border border-slate-300 bg-white px-2.5 text-[13px] text-slate-800 outline-none focus:border-[#1668E3]"
                />
              </div>

              <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[120px_1fr]">
                <div className="text-[13px] font-medium text-slate-600">
                  Spark Ads
                </div>
                <div className="flex gap-1.5">
                  {[
                    [false, "关闭"],
                    [true, "使用授权账号投放"],
                  ].map(([val, label]) => (
                    <button
                      key={String(val)}
                      type="button"
                      onClick={() =>
                        updateDraft((prev) => ({
                          ...prev,
                          creativeSettings: {
                            ...prev.creativeSettings,
                            sparkAdsEnabled: Boolean(val),
                          },
                        }))
                      }
                      className={`h-8 rounded-md border px-3.5 text-[12.5px] font-medium transition ${
                        draft.creativeSettings.sparkAdsEnabled === val
                          ? "border-[#1668E3] bg-[#EFF6FF] font-semibold text-[#1668E3]"
                          : "border-slate-300 bg-white text-slate-600 hover:border-[#1668E3]"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* 9. 创意组 */}
          <section
            id="sec-creatives"
            className="scroll-mt-[68px] rounded-lg border border-slate-200 bg-white px-5 py-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
          >
            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2 text-[14.5px] font-semibold text-slate-900">
                <span className="inline-block h-3.5 w-[3px] rounded-xs bg-[#1668E3]" />
                <span>创意组</span>
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600 tabular-nums">
                  {draft.creatives.length} / 50
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <select
                  aria-label="选择已有创意组"
                  defaultValue=""
                  onChange={(e) => {
                    const pkg = packages.creatives.find(
                      (p) => p.id === e.target.value
                    );
                    if (pkg && currentCreative) {
                      importCreativePackage(pkg, currentCreative.id);
                      showToast(`已复制导入创意组「${pkg.name}」`);
                    }
                    e.target.value = "";
                  }}
                  className="h-7 rounded-[5px] border border-slate-300 bg-white px-2 text-xs text-slate-700"
                >
                  <option value="">
                    + 选择已有创意组（{packages.creatives.length}）
                  </option>
                  {packages.creatives.map((pkg) => (
                    <option key={pkg.id} value={pkg.id}>
                      {pkg.name}
                    </option>
                  ))}
                </select>

                {currentCreative && (
                  <>
                    <button
                      type="button"
                      onClick={async () => {
                        await saveCreativeAsPackage(currentCreative);
                        showToast(`已保存「${currentCreative.name}」至常用包`);
                      }}
                      className="h-7 rounded-[5px] border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:border-[#1668E3] hover:text-[#1668E3]"
                    >
                      保存为常用包
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const copy: CreativeTab = {
                          ...currentCreative,
                          id: genId("cre"),
                          name: `${currentCreative.name}_副本`,
                          assetIds: [...currentCreative.assetIds],
                          adTexts: [...currentCreative.adTexts],
                        };
                        updateDraft((prev) => ({
                          ...prev,
                          creatives: [...prev.creatives, copy],
                        }));
                        setActiveCreativeIdx(draft.creatives.length);
                      }}
                      className="h-7 rounded-[5px] border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:border-[#1668E3] hover:text-[#1668E3]"
                    >
                      复制当前
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const next: CreativeTab = {
                      id: genId("cre"),
                      name: `创意组 ${draft.creatives.length + 1}`,
                      assetIds: [
                        masterData.mediaAssets[0]?.id ?? "asset_v_916_unbox",
                      ],
                      adTexts: ["限时优惠活动开启，点击了解更多！"],
                      landingPageType: "web",
                      landingPageUrl:
                        masterData.products[0]?.defaultUrl ??
                        "https://shop.novaglow.test/products/serum",
                      cta: "查看详情",
                      extensions: {},
                      sourcePackageId: null,
                    };
                    updateDraft((prev) => ({
                      ...prev,
                      creatives: [...prev.creatives, next],
                    }));
                    setActiveCreativeIdx(draft.creatives.length);
                  }}
                  className="h-7 rounded-[5px] bg-[#1668E3] px-2.5 text-xs font-medium text-white hover:bg-[#0F56C4]"
                >
                  + 新增创意组
                </button>
              </div>
            </div>

            <div className="mb-3.5 flex flex-wrap items-center gap-1.5 border-b border-dashed border-slate-200 pb-2.5">
              {draft.creatives.map((tab, idx) => (
                <div
                  key={tab.id}
                  onClick={() => setActiveCreativeIdx(idx)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-[5px] border px-2.5 py-1 text-xs font-medium transition ${
                    idx === safeCreativeIdx
                      ? "border-[#1668E3] bg-[#1668E3] text-white"
                      : "border-slate-200 bg-slate-50 text-slate-600 hover:border-[#BFDBFE] hover:text-[#1668E3]"
                  }`}
                >
                  <span>{tab.name || `创意组 ${idx + 1}`}</span>
                  {draft.creatives.length > 1 && (
                    <button
                      type="button"
                      aria-label={`删除 ${tab.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        updateDraft((prev) => ({
                          ...prev,
                          creatives: prev.creatives.filter((_, i) => i !== idx),
                        }));
                        setActiveCreativeIdx(Math.max(0, safeCreativeIdx - 1));
                      }}
                      className="rounded px-0.5 leading-none opacity-75 hover:bg-black/15 hover:opacity-100"
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}
            </div>

            {currentCreative && (
              <div className="space-y-3.5">
                <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[120px_1fr]">
                  <div className="text-[13px] font-medium text-slate-600">
                    创意组名称 <span className="text-red-500">*</span>
                  </div>
                  <input
                    type="text"
                    value={currentCreative.name}
                    onChange={(e) =>
                      updateDraft((prev) => ({
                        ...prev,
                        creatives: prev.creatives.map((c, i) =>
                          i === safeCreativeIdx
                            ? { ...c, name: e.target.value }
                            : c
                        ),
                      }))
                    }
                    className="h-8 w-full max-w-[340px] rounded-[5px] border border-slate-300 bg-white px-2.5 text-[13px] text-slate-800 outline-none focus:border-[#1668E3]"
                  />
                </div>

                <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[120px_1fr]">
                  <div className="pt-1 text-[13px] font-medium text-slate-600">
                    选择素材 <span className="text-red-500">*</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {masterData.mediaAssets.map((asset) => {
                      const selected = currentCreative.assetIds.includes(
                        asset.id
                      );
                      return (
                        <button
                          key={asset.id}
                          type="button"
                          onClick={() =>
                            updateDraft((prev) => ({
                              ...prev,
                              creatives: prev.creatives.map((c, i) => {
                                if (i !== safeCreativeIdx) return c;
                                const exists = c.assetIds.includes(asset.id);
                                return {
                                  ...c,
                                  assetIds: exists
                                    ? c.assetIds.filter((id) => id !== asset.id)
                                    : [...c.assetIds, asset.id],
                                };
                              }),
                            }))
                          }
                          className={`overflow-hidden rounded-md border bg-white text-left transition ${
                            selected
                              ? "border-[#1668E3] ring-1 ring-[#1668E3]"
                              : "border-slate-200 hover:border-slate-300"
                          }`}
                        >
                          <div className="relative h-20 w-full bg-slate-100">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={asset.coverUrl}
                              alt={asset.name}
                              className="h-full w-full object-cover"
                            />
                            <span className="absolute top-1.5 left-1.5 rounded bg-black/60 px-1.5 py-0.5 font-mono text-[10px] font-medium text-white">
                              {asset.aspectRatio}
                              {asset.durationSec
                                ? ` · ${asset.durationSec}s`
                                : ""}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-1.5 px-2 py-1.5">
                            <span className="truncate text-[11.5px] font-medium text-slate-800">
                              {asset.name}
                            </span>
                            <input
                              type="checkbox"
                              readOnly
                              checked={selected}
                              className="pointer-events-none accent-[#1668E3]"
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[120px_1fr]">
                  <div className="pt-1.5 text-[13px] font-medium text-slate-600">
                    广告文案 <span className="text-red-500">*</span>
                  </div>
                  <div>
                    <input
                      type="text"
                      value={currentCreative.adTexts[0] ?? ""}
                      onChange={(e) =>
                        updateDraft((prev) => ({
                          ...prev,
                          creatives: prev.creatives.map((c, i) =>
                            i === safeCreativeIdx
                              ? { ...c, adTexts: [e.target.value] }
                              : c
                          ),
                        }))
                      }
                      className="h-8 w-full rounded-[5px] border border-slate-300 bg-white px-2.5 text-[13px] text-slate-800 outline-none focus:border-[#1668E3]"
                    />
                    <div className="mt-1 flex justify-between text-[11px] text-slate-400">
                      <span>TikTok 建议 &le;100 字 · Meta 建议 &le;125 字</span>
                      <span className="font-mono tabular-nums">
                        {(currentCreative.adTexts[0] ?? "").length} chars
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[120px_1fr]">
                  <div className="text-[13px] font-medium text-slate-600">
                    目标页 &amp; CTA
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={currentCreative.landingPageType}
                      onChange={(e) =>
                        updateDraft((prev) => ({
                          ...prev,
                          creatives: prev.creatives.map((c, i) =>
                            i === safeCreativeIdx
                              ? {
                                  ...c,
                                  landingPageType: e.target.value as
                                    | "web"
                                    | "app_store",
                                }
                              : c
                          ),
                        }))
                      }
                      className="h-8 w-32 rounded-[5px] border border-slate-300 bg-white px-2 text-xs text-slate-800"
                    >
                      <option value="web">独立站网页</option>
                      <option value="app_store">应用商店</option>
                    </select>
                    <input
                      type="url"
                      value={currentCreative.landingPageUrl}
                      onChange={(e) =>
                        updateDraft((prev) => ({
                          ...prev,
                          creatives: prev.creatives.map((c, i) =>
                            i === safeCreativeIdx
                              ? { ...c, landingPageUrl: e.target.value }
                              : c
                          ),
                        }))
                      }
                      placeholder="https://..."
                      className="h-8 min-w-[220px] flex-1 rounded-[5px] border border-slate-300 bg-white px-2.5 text-[13px] text-slate-800 outline-none focus:border-[#1668E3]"
                    />
                    <select
                      value={currentCreative.cta}
                      onChange={(e) =>
                        updateDraft((prev) => ({
                          ...prev,
                          creatives: prev.creatives.map((c, i) =>
                            i === safeCreativeIdx
                              ? {
                                  ...c,
                                  cta: e.target.value as (typeof CTA_VALUES)[number],
                                }
                              : c
                          ),
                        }))
                      }
                      className="h-8 w-28 rounded-[5px] border border-slate-300 bg-white px-2 text-xs text-slate-800"
                    >
                      {CTA_VALUES.map((cta) => (
                        <option key={cta} value={cta}>
                          {cta}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* 右侧 348px 粘性组合预估 & 拆分规则矩阵台 */}
        <aside className="sticky top-[68px] w-full shrink-0 space-y-3 lg:w-[348px]">
          <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-[14px] font-semibold text-slate-900">
                组合预估与拆分规则
              </h3>
              {onOpenSplitModal && (
                <button
                  type="button"
                  onClick={onOpenSplitModal}
                  className="text-xs font-medium text-[#1668E3] hover:underline"
                >
                  编辑拆分规则
                </button>
              )}
            </div>

            <div className="mb-3 grid grid-cols-3 gap-2">
              <div className="rounded-md border border-slate-100 bg-slate-50 px-2 py-2 text-center">
                <div className="font-mono text-[19px] font-bold leading-tight text-[#1668E3] tabular-nums">
                  {compilePreview.formula.campaignsCount}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">推广系列</div>
              </div>
              <div className="rounded-md border border-slate-100 bg-slate-50 px-2 py-2 text-center">
                <div className="font-mono text-[19px] font-bold leading-tight text-[#1668E3] tabular-nums">
                  {compilePreview.formula.adGroupsCount}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">广告组</div>
              </div>
              <div className="rounded-md border border-slate-100 bg-slate-50 px-2 py-2 text-center">
                <div className="font-mono text-[19px] font-bold leading-tight text-[#1668E3] tabular-nums">
                  {compilePreview.formula.adsCount}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">广告数</div>
              </div>
            </div>

            {/* 紧凑 4 行拆分规则内联表 */}
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-left text-[11px] font-medium text-slate-400">
                  <th className="py-1.5">属性</th>
                  <th className="py-1.5 text-center">数量</th>
                  <th className="py-1.5">拆分规则</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="py-2 font-medium text-slate-800">地区组</td>
                  <td className="py-2 text-center font-mono text-slate-600 tabular-nums">
                    {draft.regions.length}
                  </td>
                  <td className="py-1.5">
                    <select
                      aria-label="地区组拆分规则"
                      value={draft.splitRules.region}
                      onChange={(e) =>
                        updateSplitRule(
                          "region",
                          e.target.value as "campaign" | "ad_group"
                        )
                      }
                      className="h-7 w-full rounded border border-slate-300 bg-white px-1.5 text-[11.5px] text-slate-800"
                    >
                      <option
                        value="ad_group"
                        disabled={!allowedSplits.region.includes("ad_group")}
                      >
                        按广告组拆分
                      </option>
                      <option
                        value="campaign"
                        disabled={!allowedSplits.region.includes("campaign")}
                      >
                        按推广系列拆分
                      </option>
                    </select>
                  </td>
                </tr>
                <tr>
                  <td className="py-2 font-medium text-slate-800">定向包</td>
                  <td className="py-2 text-center font-mono text-slate-600 tabular-nums">
                    {draft.targetings.length}
                  </td>
                  <td className="py-1.5">
                    <select
                      aria-label="定向包拆分规则"
                      value={draft.splitRules.targeting}
                      onChange={(e) =>
                        updateSplitRule(
                          "targeting",
                          e.target.value as "campaign" | "ad_group"
                        )
                      }
                      className="h-7 w-full rounded border border-slate-300 bg-white px-1.5 text-[11.5px] text-slate-800"
                    >
                      <option
                        value="ad_group"
                        disabled={!allowedSplits.targeting.includes("ad_group")}
                      >
                        按广告组拆分
                      </option>
                      <option
                        value="campaign"
                        disabled={!allowedSplits.targeting.includes("campaign")}
                      >
                        按推广系列拆分
                      </option>
                    </select>
                  </td>
                </tr>
                <tr>
                  <td className="py-2 font-medium text-slate-800">出价预算</td>
                  <td className="py-2 text-center font-mono text-slate-600 tabular-nums">
                    {draft.biddings.length}
                  </td>
                  <td className="py-1.5">
                    <select
                      aria-label="出价和预算拆分规则"
                      value={draft.splitRules.bidding}
                      onChange={(e) =>
                        updateSplitRule(
                          "bidding",
                          e.target.value as "campaign" | "ad_group"
                        )
                      }
                      className="h-7 w-full rounded border border-slate-300 bg-white px-1.5 text-[11.5px] text-slate-800"
                    >
                      <option
                        value="ad_group"
                        disabled={!allowedSplits.bidding.includes("ad_group")}
                      >
                        按广告组拆分
                      </option>
                      <option
                        value="campaign"
                        disabled={!allowedSplits.bidding.includes("campaign")}
                      >
                        按推广系列拆分
                      </option>
                    </select>
                  </td>
                </tr>
                <tr>
                  <td className="py-2 font-medium text-slate-800">创意组</td>
                  <td className="py-2 text-center font-mono text-slate-600 tabular-nums">
                    {draft.creatives.length}
                  </td>
                  <td className="py-1.5">
                    <select
                      aria-label="创意组拆分规则"
                      value={draft.splitRules.creative}
                      onChange={(e) =>
                        updateSplitRule(
                          "creative",
                          e.target.value as "campaign" | "ad_group" | "ad"
                        )
                      }
                      className="h-7 w-full rounded border border-slate-300 bg-white px-1.5 text-[11.5px] text-slate-800"
                    >
                      <option
                        value="ad_group"
                        disabled={!allowedSplits.creative.includes("ad_group")}
                      >
                        按广告组拆分
                      </option>
                      <option
                        value="ad"
                        disabled={!allowedSplits.creative.includes("ad")}
                      >
                        按广告拆分 (组内多创意)
                      </option>
                      <option
                        value="campaign"
                        disabled={!allowedSplits.creative.includes("campaign")}
                      >
                        按推广系列拆分
                      </option>
                    </select>
                  </td>
                </tr>
              </tbody>
            </table>

            <div className="mt-3 rounded-md border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-[11.5px] leading-relaxed text-slate-600">
              <div className="font-semibold text-slate-700">笛卡尔积公式：</div>
              <div className="font-mono tabular-nums">
                {compilePreview.formula.expression} ={" "}
                <strong className="text-slate-900">
                  {compilePreview.formula.adGroupsCount} 个广告组
                </strong>
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                渠道：{draft.basic.platforms.join(" + ").toUpperCase()} · 预计消耗配额{" "}
                {compilePreview.formula.adsCount * draft.basic.platforms.length}
              </div>
            </div>

            {!compilePreview.ok && (
              <div className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {compilePreview.message}
              </div>
            )}
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-medium text-slate-700">
                预计总日预算
              </span>
              <span className="font-mono text-base font-bold text-slate-900 tabular-nums">
                ${compilePreview.formula.estimatedDailyBudgetUsd.toLocaleString()}{" "}
                USD
              </span>
            </div>
            <p className="mt-1.5 text-[11.5px] text-slate-400">
              调整上方拆分规则可实时观察广告组与推广系列数量变化。
            </p>
            {onEnterPreview && (
              <button
                type="button"
                disabled={!compilePreview.ok}
                onClick={onEnterPreview}
                className="mt-3 h-9 w-full rounded-md bg-[#1668E3] px-4 text-[13px] font-medium text-white transition hover:bg-[#0F56C4] disabled:cursor-not-allowed disabled:opacity-50"
              >
                预览演示（{compilePreview.formula.adGroupsCount} 个广告组）
              </button>
            )}
          </div>
        </aside>
      </div>

      {/* 底部 56px 固定全局操作栏（对齐原型 bottom-bar） */}
      <footer className="fixed right-0 bottom-0 left-0 z-30 flex h-14 items-center justify-between border-t border-slate-200 bg-white/95 px-6 shadow-[0_-2px_10px_rgba(15,23,42,0.04)] backdrop-blur-xs">
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
          <span className="tabular-nums">
            本月已创建广告{" "}
            <strong className="font-mono font-semibold text-slate-900">
              {quota.used}
            </strong>{" "}
            个，上限 {quota.limit} 个
          </span>
          <span className="text-slate-300">|</span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className={`h-2 w-2 rounded-full ${
                saveStatus === "saving" || saveStatus === "dirty"
                  ? "bg-amber-500"
                  : saveStatus === "error" || saveStatus === "conflict"
                    ? "bg-red-500"
                    : "bg-emerald-500"
              }`}
            />
            {saveStatus === "saving" && "正在自动保存..."}
            {saveStatus === "dirty" && "有未保存修改（1秒后自动保存）"}
            {saveStatus === "saved" &&
              `已自动保存${
                lastSavedAt
                  ? ` ${new Date(lastSavedAt).toLocaleTimeString()}`
                  : ""
              }`}
            {saveStatus === "idle" && "草稿就绪"}
            {saveStatus === "error" && (
              <span className="text-red-600">保存失败：{saveError}</span>
            )}
            {saveStatus === "conflict" && (
              <span className="font-medium text-amber-700">
                检测到草稿版本冲突 (409)
              </span>
            )}
          </span>
          {saveStatus === "conflict" && (
            <button
              type="button"
              onClick={acceptConflictLatest}
              className="rounded bg-amber-600 px-2 py-0.5 text-[11px] font-medium text-white hover:bg-amber-700"
            >
              同步最新草稿
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={resetting}
            onClick={handleReset}
            className="h-8 rounded-md border border-slate-300 bg-white px-3.5 text-xs font-medium text-slate-700 transition hover:border-slate-400 hover:bg-slate-50 disabled:opacity-50"
          >
            {resetting ? "重置中..." : "重置"}
          </button>
          <button
            type="button"
            onClick={() => void flushSave()}
            className="h-8 rounded-md border border-slate-300 bg-white px-3.5 text-xs font-medium text-slate-700 transition hover:border-[#1668E3] hover:text-[#1668E3]"
          >
            立即保存草稿
          </button>
          {onEnterPreview && (
            <button
              type="button"
              disabled={!compilePreview.ok}
              onClick={onEnterPreview}
              className="h-8 rounded-md bg-[#1668E3] px-4 text-xs font-medium text-white transition hover:bg-[#0F56C4] disabled:cursor-not-allowed disabled:opacity-50"
            >
              预览演示
            </button>
          )}
        </div>
      </footer>
    </>
  );
}
