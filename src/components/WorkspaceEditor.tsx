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
  type TargetingTab,
} from "@/contracts/ad-creator";
import { compileAdPlan } from "@/domain/compiler";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";

const STEPS = [
  { id: "sec-basic", num: 1, title: "基础设置" },
  { id: "sec-campaign", num: 2, title: "推广系列" },
  { id: "sec-delivery", num: 3, title: "投放内容" },
  { id: "sec-regions", num: 4, title: "地区组" },
  { id: "sec-placement", num: 5, title: "版位" },
  { id: "sec-targetings", num: 6, title: "定向包" },
  { id: "sec-biddings", num: 7, title: "出价和预算" },
  { id: "sec-creative-settings", num: 8, title: "创意设置" },
  { id: "sec-creatives", num: 9, title: "创意组" },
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
        return prev; // 至少保留一个目标渠道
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
      // 切换广告账户时自动级联更新默认发帖身份与 Pixel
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

  async function handleReset() {
    setResetting(true);
    try {
      await resetDraft();
      setActiveRegionIdx(0);
      setActiveTargetingIdx(0);
      setActiveBiddingIdx(0);
      setActiveCreativeIdx(0);
      showToast("活跃草稿已重置为默认配置");
    } finally {
      setResetting(false);
    }
  }

  if (!masterData) return null;

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 lg:px-6">
      {/* 顶部草稿状态与快捷操作栏 */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            {isAppend
              ? `追加模式 · ${targetSnap?.name ?? "已有推广系列"}`
              : `新建模式 · ${draft.basic.objective}`}
          </span>
          <button
            type="button"
            onClick={onOpenEntryModal}
            className="text-xs font-medium text-indigo-600 hover:underline"
          >
            切换创建入口
          </button>
          <span className="text-slate-300">|</span>
          <span className="text-xs text-slate-600">
            {saveStatus === "saving" && "正在自动保存草稿..."}
            {saveStatus === "dirty" && "有未保存修改（1 秒后自动落库）"}
            {saveStatus === "saved" &&
              `草稿已自动保存${
                lastSavedAt
                  ? `（${new Date(lastSavedAt).toLocaleTimeString()}）`
                  : ""
              }`}
            {saveStatus === "idle" && "就绪"}
            {saveStatus === "error" && (
              <span className="text-rose-600">保存失败：{saveError}</span>
            )}
            {saveStatus === "conflict" && (
              <span className="font-medium text-amber-700">
                草稿版本冲突（409）：其他标签页已更新
              </span>
            )}
          </span>
          {saveStatus === "conflict" && (
            <button
              type="button"
              onClick={acceptConflictLatest}
              className="rounded-md bg-amber-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-amber-700"
            >
              同步最新草稿
            </button>
          )}
          {saveStatus === "error" && (
            <button
              type="button"
              onClick={() => void flushSave()}
              className="rounded-md bg-rose-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-700"
            >
              重试保存
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {toast && (
            <span className="rounded-lg bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
              {toast}
            </span>
          )}
          <button
            type="button"
            disabled={resetting}
            onClick={handleReset}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {resetting ? "重置中..." : "重置草稿"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[200px_1fr_300px]">
        {/* 左侧 9 步锚点导航 */}
        <aside className="hidden lg:block">
          <nav className="sticky top-20 space-y-1 rounded-2xl border border-slate-200 bg-white p-3">
            <div className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
              9 步配置导航
            </div>
            {STEPS.map((step) => (
              <a
                key={step.id}
                href={`#${step.id}`}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-indigo-50 hover:text-indigo-700"
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">
                  {step.num}
                </span>
                <span>{step.title}</span>
              </a>
            ))}
          </nav>
        </aside>

        {/* 中间 9 大区块表单主体 */}
        <div className="space-y-6">
          {/* 1. 基础设置 */}
          <section
            id="sec-basic"
            className="scroll-mt-20 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <h2 className="text-base font-semibold text-slate-900">
              1. 基础设置（跨平台渠道与账户 1:1 前置绑定）
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              在此一次性勾选目标渠道并绑定各渠道专属广告账户、发帖身份与 Pixel，后续 8 步保持完全平台无关。
            </p>

            <div className="mt-4 space-y-4">
              <div>
                <div className="mb-2 text-sm font-medium text-slate-700">
                  目标投放渠道（至少勾选 1 个）
                </div>
                <div className="flex flex-wrap gap-3">
                  {PLATFORM_VALUES.map((plat) => {
                    const checked = draft.basic.platforms.includes(plat);
                    return (
                      <label
                        key={plat}
                        className={`flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2 text-sm font-medium transition ${
                          checked
                            ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                            : "border-slate-200 bg-white text-slate-700"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => togglePlatform(plat)}
                          className="accent-indigo-600"
                        />
                        {plat === "tiktok" ? "TikTok Ads" : "Meta Ads"}
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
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
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                    >
                      <div className="mb-3 flex items-center justify-between">
                        <span className="text-sm font-semibold text-slate-900">
                          {plat === "tiktok" ? "TikTok 渠道绑定" : "Meta 渠道绑定"}
                        </span>
                        <span className="rounded-full bg-white px-2 py-0.5 text-xs font-medium text-slate-500">
                          1:1 专属资产
                        </span>
                      </div>

                      <div className="space-y-3">
                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-600">
                            广告账户（必填）
                          </label>
                          <select
                            value={binding.adAccountId}
                            onChange={(e) =>
                              updateChannelBinding(plat, {
                                adAccountId: e.target.value,
                              })
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                          >
                            <option value="">请选择广告账户</option>
                            {platAccounts.map((acc) => (
                              <option key={acc.id} value={acc.id}>
                                {acc.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-600">
                            发帖身份（必填，按广告账户级联）
                          </label>
                          <select
                            value={binding.identityId}
                            onChange={(e) =>
                              updateChannelBinding(plat, {
                                identityId: e.target.value,
                              })
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                          >
                            <option value="">请选择发帖身份</option>
                            {platIdentities.map((id) => (
                              <option key={id.id} value={id.id}>
                                {id.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-600">
                            归因监测 Pixel（转化目标必填）
                          </label>
                          <select
                            value={binding.pixelId ?? ""}
                            onChange={(e) =>
                              updateChannelBinding(plat, {
                                pixelId: e.target.value || null,
                              })
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                          >
                            <option value="">不绑定 Pixel</option>
                            {platPixels.map((px) => (
                              <option key={px.id} value={px.id}>
                                {px.name} ({px.externalId})
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    推广目标 {isAppend && "（Append 模式锁定）"}
                  </label>
                  <select
                    disabled={isAppend}
                    value={
                      isAppend && targetSnap
                        ? targetSnap.objective
                        : draft.basic.objective
                    }
                    onChange={(e) =>
                      updateDraft((prev) => ({
                        ...prev,
                        basic: {
                          ...prev.basic,
                          objective: e.target.value as (typeof OBJECTIVE_VALUES)[number],
                        },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100 disabled:text-slate-500"
                  >
                    {OBJECTIVE_VALUES.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    推广产品（必填）
                  </label>
                  <select
                    value={draft.basic.productId}
                    onChange={(e) =>
                      updateDraft((prev) => ({
                        ...prev,
                        basic: { ...prev.basic, productId: e.target.value },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">请选择产品</option>
                    {masterData.products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} · {p.category}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    点击监测 URL（可选）
                  </label>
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
                    placeholder="https://track.example.com/click"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* 2. 推广系列 */}
          <section
            id="sec-campaign"
            className="scroll-mt-20 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                2. 推广系列
              </h2>
              {isAppend && (
                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700">
                  已锁定为既有推广系列（只读）
                </span>
              )}
            </div>

            {isAppend && targetSnap ? (
              <div className="mt-4 grid gap-3 rounded-xl border border-amber-200 bg-amber-50/50 p-4 text-sm sm:grid-cols-3">
                <div>
                  <div className="text-xs text-slate-500">推广系列名称</div>
                  <div className="mt-0.5 font-semibold text-slate-900">
                    {targetSnap.name}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">推广目标 / 类型</div>
                  <div className="mt-0.5 font-medium text-slate-800">
                    {targetSnap.objective} · {targetSnap.campaignType}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">预算模式</div>
                  <div className="mt-0.5 font-medium text-slate-800">
                    {targetSnap.budgetMode.toUpperCase()}
                    {targetSnap.budgetMode === "cbo" &&
                    targetSnap.cboBudgetAmount
                      ? ` ($${targetSnap.cboBudgetAmount} ${
                          targetSnap.cboBudgetType === "lifetime"
                            ? "总预算"
                            : "日预算"
                        })`
                      : ""}
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    推广系列名称模板（支持命名宏）
                  </label>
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
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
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
                        className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600 hover:bg-indigo-50 hover:text-indigo-700"
                      >
                        + {macro}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      预算模式（CBO / ABO）
                    </label>
                    <select
                      value={draft.campaign.budgetMode}
                      onChange={(e) => {
                        const nextMode = e.target.value as "abo" | "cbo";
                        updateDraft((prev) => ({
                          ...prev,
                          campaign: { ...prev.campaign, budgetMode: nextMode },
                          splitRules:
                            nextMode === "cbo" &&
                            prev.splitRules.bidding === "campaign"
                              ? { ...prev.splitRules, bidding: "ad_group" }
                              : prev.splitRules,
                        }));
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="abo">广告组预算优化（ABO）</option>
                      <option value="cbo">推广系列预算优化（CBO）</option>
                    </select>
                  </div>

                  {draft.campaign.budgetMode === "cbo" && (
                    <>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">
                          CBO 预算类型
                        </label>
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
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        >
                          <option value="daily">日预算</option>
                          <option value="lifetime">总预算</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">
                          CBO 预算金额（USD，&ge;20）
                        </label>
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
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                        />
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* 3. 投放内容 */}
          <section
            id="sec-delivery"
            className="scroll-mt-20 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <h2 className="text-base font-semibold text-slate-900">
              3. 投放内容
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  广告组名称模板（支持命名宏）
                </label>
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
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  优化位置
                </label>
                <select
                  value={draft.delivery.optimizationLocation}
                  onChange={(e) =>
                    updateDraft((prev) => ({
                      ...prev,
                      delivery: {
                        ...prev.delivery,
                        optimizationLocation: e.target.value as
                          | "landing_page"
                          | "app",
                      },
                    }))
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="landing_page">落地页（Landing Page）</option>
                  <option value="app">应用（App）</option>
                </select>
              </div>
            </div>
          </section>

          {/* 4. 地区组（多 Tab + 常用包） */}
          <section
            id="sec-regions"
            className="scroll-mt-20 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                4. 地区组（{draft.regions.length} 个页签）
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="选择已有地区组常用包"
                  defaultValue=""
                  onChange={(e) => {
                    const pkg = packages.regions.find(
                      (p) => p.id === e.target.value
                    );
                    if (pkg && currentRegion) {
                      importRegionPackage(pkg, currentRegion.id);
                      showToast(`已复制导入地区组常用包「${pkg.name}」`);
                    }
                    e.target.value = "";
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                >
                  <option value="">选择已有地区组（{packages.regions.length}）</option>
                  {packages.regions.map((pkg) => (
                    <option key={pkg.id} value={pkg.id}>
                      {pkg.name} ({pkg.countries.length}国)
                    </option>
                  ))}
                </select>
                {currentRegion && (
                  <button
                    type="button"
                    onClick={async () => {
                      await saveRegionAsPackage(currentRegion);
                      showToast(`已保存地区组「${currentRegion.name}」到常用包库`);
                    }}
                    className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                  >
                    保存为常用包
                  </button>
                )}
              </div>
            </div>

            {/* Tab 条 */}
            <div className="mt-4 flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
              {draft.regions.map((tab, idx) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveRegionIdx(idx)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    idx === safeRegionIdx
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {tab.name || `地区组 ${idx + 1}`}
                </button>
              ))}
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
                className="rounded-lg border border-dashed border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 hover:border-indigo-400 hover:text-indigo-600"
              >
                + 新增页签
              </button>
              {currentRegion && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const copy: RegionTab = {
                        ...currentRegion,
                        id: genId("reg"),
                        name: `${currentRegion.name}-副本`,
                        countries: [...currentRegion.countries],
                        languages: [...currentRegion.languages],
                      };
                      updateDraft((prev) => ({
                        ...prev,
                        regions: [...prev.regions, copy],
                      }));
                      setActiveRegionIdx(draft.regions.length);
                    }}
                    className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-50"
                  >
                    复制当前
                  </button>
                  {draft.regions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        updateDraft((prev) => ({
                          ...prev,
                          regions: prev.regions.filter(
                            (_, i) => i !== safeRegionIdx
                          ),
                        }));
                        setActiveRegionIdx(Math.max(0, safeRegionIdx - 1));
                      }}
                      className="rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs text-rose-600 hover:bg-rose-50"
                    >
                      删除当前
                    </button>
                  )}
                </>
              )}
            </div>

            {currentRegion && (
              <div className="mt-4 space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    地区组名称
                  </label>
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
                    className="w-full max-w-md rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <div className="mb-1.5 text-xs font-medium text-slate-700">
                    投放国家/地区（至少选 1 个）
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {PRESET_COUNTRIES.map((country) => {
                      const active = currentRegion.countries.includes(country);
                      return (
                        <button
                          key={country}
                          type="button"
                          onClick={() => {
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
                            }));
                          }}
                          className={`rounded-full border px-3 py-1 text-xs transition ${
                            active
                              ? "border-indigo-600 bg-indigo-50 font-medium text-indigo-700"
                              : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                          }`}
                        >
                          {country}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 text-xs font-medium text-slate-700">
                    受众语言
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {PRESET_LANGUAGES.map((lang) => {
                      const active = currentRegion.languages.includes(lang);
                      return (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => {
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
                            }));
                          }}
                          className={`rounded-full border px-3 py-1 text-xs transition ${
                            active
                              ? "border-indigo-600 bg-indigo-50 font-medium text-indigo-700"
                              : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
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
            className="scroll-mt-20 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <h2 className="text-base font-semibold text-slate-900">5. 版位</h2>
            <div className="mt-4 space-y-4">
              <div className="flex flex-wrap gap-3">
                {PLACEMENT_VALUES.map((p) => (
                  <label
                    key={p}
                    className={`flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2 text-sm ${
                      draft.placement.type === p
                        ? "border-indigo-600 bg-indigo-50 font-medium text-indigo-700"
                        : "border-slate-200 bg-white text-slate-700"
                    }`}
                  >
                    <input
                      type="radio"
                      name="placement-type"
                      checked={draft.placement.type === p}
                      onChange={() =>
                        updateDraft((prev) => ({
                          ...prev,
                          placement: { ...prev.placement, type: p },
                        }))
                      }
                    />
                    {p === "auto"
                      ? "自动版位（推荐）"
                      : p === "tiktok_only"
                        ? "指定 TikTok 主站"
                        : "TikTok 主站 + Pangle 联盟"}
                  </label>
                ))}
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {(
                  [
                    ["searchAdsEnabled", "搜索广告"],
                    ["commentsEnabled", "允许用户评论"],
                    ["videoDownloadEnabled", "允许视频下载"],
                    ["videoSharingEnabled", "允许视频共享"],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-medium text-slate-700"
                  >
                    <span>{label}</span>
                    <input
                      type="checkbox"
                      checked={draft.placement[key]}
                      onChange={(e) =>
                        updateDraft((prev) => ({
                          ...prev,
                          placement: {
                            ...prev.placement,
                            [key]: e.target.checked,
                          },
                        }))
                      }
                      className="accent-indigo-600"
                    />
                  </label>
                ))}
              </div>
            </div>
          </section>

          {/* 6. 定向包（多 Tab + 常用包） */}
          <section
            id="sec-targetings"
            className="scroll-mt-20 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                6. 定向包（{draft.targetings.length} 个页签）
              </h2>
              <div className="flex flex-wrap items-center gap-2">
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
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                >
                  <option value="">
                    选择已有定向包（{packages.targetings.length}）
                  </option>
                  {packages.targetings.map((pkg) => (
                    <option key={pkg.id} value={pkg.id}>
                      {pkg.name}
                    </option>
                  ))}
                </select>
                {currentTargeting && (
                  <button
                    type="button"
                    onClick={async () => {
                      await saveTargetingAsPackage(currentTargeting);
                      showToast(
                        `已保存定向包「${currentTargeting.name}」到常用包库`
                      );
                    }}
                    className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                  >
                    保存为常用包
                  </button>
                )}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
              {draft.targetings.map((tab, idx) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTargetingIdx(idx)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    idx === safeTargetingIdx
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {tab.name || `定向包 ${idx + 1}`}
                </button>
              ))}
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
                className="rounded-lg border border-dashed border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 hover:border-indigo-400 hover:text-indigo-600"
              >
                + 新增页签
              </button>
              {currentTargeting && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const copy: TargetingTab = {
                        ...currentTargeting,
                        id: genId("tgt"),
                        name: `${currentTargeting.name}-副本`,
                        ages: [...currentTargeting.ages],
                        interests: [...currentTargeting.interests],
                      };
                      updateDraft((prev) => ({
                        ...prev,
                        targetings: [...prev.targetings, copy],
                      }));
                      setActiveTargetingIdx(draft.targetings.length);
                    }}
                    className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-50"
                  >
                    复制当前
                  </button>
                  {draft.targetings.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        updateDraft((prev) => ({
                          ...prev,
                          targetings: prev.targetings.filter(
                            (_, i) => i !== safeTargetingIdx
                          ),
                        }));
                        setActiveTargetingIdx(Math.max(0, safeTargetingIdx - 1));
                      }}
                      className="rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs text-rose-600 hover:bg-rose-50"
                    >
                      删除当前
                    </button>
                  )}
                </>
              )}
            </div>

            {currentTargeting && (
              <div className="mt-4 space-y-4">
                <div className="grid gap-4 sm:grid-cols-4">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      定向包名称
                    </label>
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
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      性别
                    </label>
                    <select
                      value={currentTargeting.gender}
                      onChange={(e) =>
                        updateDraft((prev) => ({
                          ...prev,
                          targetings: prev.targetings.map((t, i) =>
                            i === safeTargetingIdx
                              ? {
                                  ...t,
                                  gender: e.target.value as
                                    | "all"
                                    | "male"
                                    | "female",
                                }
                              : t
                          ),
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="all">不限</option>
                      <option value="female">女性</option>
                      <option value="male">男性</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      操作系统 / 消费力
                    </label>
                    <div className="flex gap-2">
                      <select
                        value={currentTargeting.os}
                        onChange={(e) =>
                          updateDraft((prev) => ({
                            ...prev,
                            targetings: prev.targetings.map((t, i) =>
                              i === safeTargetingIdx
                                ? {
                                    ...t,
                                    os: e.target.value as
                                      | "all"
                                      | "ios"
                                      | "android",
                                  }
                                : t
                            ),
                          }))
                        }
                        className="w-1/2 rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs"
                      >
                        <option value="all">OS不限</option>
                        <option value="ios">iOS</option>
                        <option value="android">Android</option>
                      </select>
                      <select
                        value={currentTargeting.spendingPower}
                        onChange={(e) =>
                          updateDraft((prev) => ({
                            ...prev,
                            targetings: prev.targetings.map((t, i) =>
                              i === safeTargetingIdx
                                ? {
                                    ...t,
                                    spendingPower: e.target.value as
                                      | "all"
                                      | "high",
                                  }
                                : t
                            ),
                          }))
                        }
                        className="w-1/2 rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs"
                      >
                        <option value="all">消费力不限</option>
                        <option value="high">高消费力</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 text-xs font-medium text-slate-700">
                    年龄段
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {PRESET_AGES.map((age) => {
                      const active = currentTargeting.ages.includes(age);
                      return (
                        <button
                          key={age}
                          type="button"
                          onClick={() => {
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
                            }));
                          }}
                          className={`rounded-full border px-3 py-1 text-xs ${
                            active
                              ? "border-indigo-600 bg-indigo-50 font-medium text-indigo-700"
                              : "border-slate-200 bg-white text-slate-600"
                          }`}
                        >
                          {age}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 text-xs font-medium text-slate-700">
                    兴趣分类
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {PRESET_INTERESTS.map((interest) => {
                      const active = currentTargeting.interests.includes(interest);
                      return (
                        <button
                          key={interest}
                          type="button"
                          onClick={() => {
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
                            }));
                          }}
                          className={`rounded-full border px-3 py-1 text-xs ${
                            active
                              ? "border-indigo-600 bg-indigo-50 font-medium text-indigo-700"
                              : "border-slate-200 bg-white text-slate-600"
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

          {/* 7. 出价和预算（多 Tab，CBO 隐藏预算但保留排期与出价） */}
          <section
            id="sec-biddings"
            className="scroll-mt-20 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                7. 出价和预算（{draft.biddings.length} 个页签）
              </h2>
              {isCbo && (
                <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
                  CBO 已开启：广告组预算已自动隐藏，排期与出价保留
                </span>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
              {draft.biddings.map((tab, idx) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveBiddingIdx(idx)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    idx === safeBiddingIdx
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {tab.name || `出价组 ${idx + 1}`}
                </button>
              ))}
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
                className="rounded-lg border border-dashed border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 hover:border-indigo-400 hover:text-indigo-600"
              >
                + 新增页签
              </button>
              {currentBidding && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const copy: BiddingTab = {
                        ...currentBidding,
                        id: genId("bid"),
                        name: `${currentBidding.name}-副本`,
                      };
                      updateDraft((prev) => ({
                        ...prev,
                        biddings: [...prev.biddings, copy],
                      }));
                      setActiveBiddingIdx(draft.biddings.length);
                    }}
                    className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-50"
                  >
                    复制当前
                  </button>
                  {draft.biddings.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        updateDraft((prev) => ({
                          ...prev,
                          biddings: prev.biddings.filter(
                            (_, i) => i !== safeBiddingIdx
                          ),
                        }));
                        setActiveBiddingIdx(Math.max(0, safeBiddingIdx - 1));
                      }}
                      className="rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs text-rose-600 hover:bg-rose-50"
                    >
                      删除当前
                    </button>
                  )}
                </>
              )}
            </div>

            {currentBidding && (
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    出价组名称
                  </label>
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
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                {!isCbo && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        广告组预算类型
                      </label>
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
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      >
                        <option value="daily">日预算</option>
                        <option value="lifetime">总预算</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        广告组预算金额（USD，&ge;20）
                      </label>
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
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    排期开始时间
                  </label>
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
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    排期结束时间（留空表示长期投放）
                  </label>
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
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    优化目标
                  </label>
                  <select
                    value={currentBidding.optimizationGoal}
                    onChange={(e) =>
                      updateDraft((prev) => ({
                        ...prev,
                        biddings: prev.biddings.map((b, i) =>
                          i === safeBiddingIdx
                            ? {
                                ...b,
                                optimizationGoal: e.target.value as (typeof OPTIMIZATION_GOAL_VALUES)[number],
                              }
                            : b
                        ),
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="click">点击数（click）</option>
                    <option value="lp_view">落地页浏览（lp_view）</option>
                    <option value="conversion">转化（conversion）</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    竞价策略
                  </label>
                  <select
                    value={currentBidding.bidStrategy}
                    onChange={(e) =>
                      updateDraft((prev) => ({
                        ...prev,
                        biddings: prev.biddings.map((b, i) =>
                          i === safeBiddingIdx
                            ? {
                                ...b,
                                bidStrategy: e.target.value as (typeof BID_STRATEGY_VALUES)[number],
                              }
                            : b
                        ),
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="cost_cap">成本上限（cost_cap）</option>
                    <option value="max_delivery">最大投放量（max_delivery）</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    出价金额（USD，&gt;0）
                  </label>
                  <input
                    type="number"
                    step="0.1"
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
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    投放速度
                  </label>
                  <select
                    value={currentBidding.pacing}
                    onChange={(e) =>
                      updateDraft((prev) => ({
                        ...prev,
                        biddings: prev.biddings.map((b, i) =>
                          i === safeBiddingIdx
                            ? {
                                ...b,
                                pacing: e.target.value as (typeof PACING_VALUES)[number],
                              }
                            : b
                        ),
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="standard">标准投放</option>
                    <option value="accelerated">加速投放</option>
                  </select>
                </div>
              </div>
            )}
          </section>

          {/* 8. 创意设置 */}
          <section
            id="sec-creative-settings"
            className="scroll-mt-20 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <h2 className="text-base font-semibold text-slate-900">
              8. 创意设置
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  广告名称模板（支持命名宏）
                </label>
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
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-700">
                <span>智能创意广告</span>
                <input
                  type="checkbox"
                  checked={draft.creativeSettings.smartCreativeEnabled}
                  onChange={(e) =>
                    updateDraft((prev) => ({
                      ...prev,
                      creativeSettings: {
                        ...prev.creativeSettings,
                        smartCreativeEnabled: e.target.checked,
                      },
                    }))
                  }
                  className="accent-indigo-600"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-700">
                <span>Spark Ads 标志</span>
                <input
                  type="checkbox"
                  checked={draft.creativeSettings.sparkAdsEnabled}
                  onChange={(e) =>
                    updateDraft((prev) => ({
                      ...prev,
                      creativeSettings: {
                        ...prev.creativeSettings,
                        sparkAdsEnabled: e.target.checked,
                      },
                    }))
                  }
                  className="accent-indigo-600"
                />
              </label>
            </div>
          </section>

          {/* 9. 创意组（多 Tab + 预置素材库 + 常用包） */}
          <section
            id="sec-creatives"
            className="scroll-mt-20 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                9. 创意组（{draft.creatives.length} 个页签）
              </h2>
              <div className="flex flex-wrap items-center gap-2">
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
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                >
                  <option value="">
                    选择已有创意组（{packages.creatives.length}）
                  </option>
                  {packages.creatives.map((pkg) => (
                    <option key={pkg.id} value={pkg.id}>
                      {pkg.name}
                    </option>
                  ))}
                </select>
                {currentCreative && (
                  <button
                    type="button"
                    onClick={async () => {
                      await saveCreativeAsPackage(currentCreative);
                      showToast(
                        `已保存创意组「${currentCreative.name}」到常用包库`
                      );
                    }}
                    className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                  >
                    保存为常用包
                  </button>
                )}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
              {draft.creatives.map((tab, idx) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveCreativeIdx(idx)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    idx === safeCreativeIdx
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {tab.name || `创意组 ${idx + 1}`}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  const next: CreativeTab = {
                    id: genId("cre"),
                    name: `创意组 ${draft.creatives.length + 1}`,
                    assetIds: [masterData.mediaAssets[0]?.id ?? "asset_v_916_unbox"],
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
                className="rounded-lg border border-dashed border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 hover:border-indigo-400 hover:text-indigo-600"
              >
                + 新增页签
              </button>
              {currentCreative && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const copy: CreativeTab = {
                        ...currentCreative,
                        id: genId("cre"),
                        name: `${currentCreative.name}-副本`,
                        assetIds: [...currentCreative.assetIds],
                        adTexts: [...currentCreative.adTexts],
                      };
                      updateDraft((prev) => ({
                        ...prev,
                        creatives: [...prev.creatives, copy],
                      }));
                      setActiveCreativeIdx(draft.creatives.length);
                    }}
                    className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-50"
                  >
                    复制当前
                  </button>
                  {draft.creatives.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        updateDraft((prev) => ({
                          ...prev,
                          creatives: prev.creatives.filter(
                            (_, i) => i !== safeCreativeIdx
                          ),
                        }));
                        setActiveCreativeIdx(Math.max(0, safeCreativeIdx - 1));
                      }}
                      className="rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs text-rose-600 hover:bg-rose-50"
                    >
                      删除当前
                    </button>
                  )}
                </>
              )}
            </div>

            {currentCreative && (
              <div className="mt-4 space-y-4">
                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      创意组名称
                    </label>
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
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      落地页类型
                    </label>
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
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="web">独立站网页（Web）</option>
                      <option value="app_store">应用商店（App Store）</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      行动号召（CTA）
                    </label>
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
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      {CTA_VALUES.map((cta) => (
                        <option key={cta} value={cta}>
                          {cta}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    目标页 URL（须以 https:// 开头）
                  </label>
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
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    广告文案（首条文案用于卡片预览，建议 TikTok &le;100 字 / Meta &le;125 字）
                  </label>
                  <textarea
                    rows={2}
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
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  <div className="mt-1 text-right text-xs text-slate-400">
                    当前 {(currentCreative.adTexts[0] ?? "").length} 字符
                  </div>
                </div>

                <div>
                  <div className="mb-2 text-xs font-medium text-slate-700">
                    选择素材（从预置素材库勾选，至少 1 个）
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {masterData.mediaAssets.map((asset) => {
                      const selected = currentCreative.assetIds.includes(
                        asset.id
                      );
                      return (
                        <button
                          key={asset.id}
                          type="button"
                          onClick={() => {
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
                            }));
                          }}
                          className={`overflow-hidden rounded-xl border text-left transition ${
                            selected
                              ? "border-indigo-600 ring-2 ring-indigo-200"
                              : "border-slate-200 hover:border-slate-300"
                          }`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={asset.coverUrl}
                            alt={asset.name}
                            className="h-24 w-full object-cover"
                          />
                          <div className="p-2">
                            <div className="truncate text-xs font-medium text-slate-800">
                              {asset.name}
                            </div>
                            <div className="mt-0.5 text-[11px] text-slate-500">
                              {asset.aspectRatio}
                              {asset.durationSec ? ` · ${asset.durationSec}s` : ""}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* 右侧实时组合统计与拆分规则侧栏 */}
        <aside>
          <div className="sticky top-20 space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                实时组合统计
              </h3>
              {onOpenSplitModal && (
                <button
                  type="button"
                  onClick={onOpenSplitModal}
                  className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                >
                  编辑拆分规则
                </button>
              )}
            </div>

            <div className="space-y-2 rounded-xl bg-slate-50 p-3.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">地区组</span>
                <span className="font-medium text-slate-800">
                  {draft.regions.length} 个 · 按{" "}
                  {draft.splitRules.region === "campaign" ? "Campaign" : "Ad Group"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">定向包</span>
                <span className="font-medium text-slate-800">
                  {draft.targetings.length} 个 · 按{" "}
                  {draft.splitRules.targeting === "campaign"
                    ? "Campaign"
                    : "Ad Group"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">出价和预算</span>
                <span className="font-medium text-slate-800">
                  {draft.biddings.length} 个 · 按{" "}
                  {draft.splitRules.bidding === "campaign"
                    ? "Campaign"
                    : "Ad Group"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">创意组</span>
                <span className="font-medium text-slate-800">
                  {draft.creatives.length} 个 · 按{" "}
                  {draft.splitRules.creative === "campaign"
                    ? "Campaign"
                    : draft.splitRules.creative === "ad"
                      ? "Ad"
                      : "Ad Group"}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl border border-slate-200 p-2.5">
                <div className="text-lg font-bold text-slate-900">
                  {compilePreview.formula.campaignsCount}
                </div>
                <div className="text-[11px] text-slate-500">推广系列</div>
              </div>
              <div className="rounded-xl border border-slate-200 p-2.5">
                <div className="text-lg font-bold text-indigo-600">
                  {compilePreview.formula.adGroupsCount}
                </div>
                <div className="text-[11px] text-slate-500">广告组</div>
              </div>
              <div className="rounded-xl border border-slate-200 p-2.5">
                <div className="text-lg font-bold text-slate-900">
                  {compilePreview.formula.adsCount}
                </div>
                <div className="text-[11px] text-slate-500">广告</div>
              </div>
            </div>

            <div className="text-xs text-slate-500">
              <div>公式：{compilePreview.formula.expression}</div>
              <div className="mt-1">
                已选渠道：{draft.basic.platforms.join(" + ").toUpperCase()}（配额增量{" "}
                <strong className="text-slate-900">
                  {compilePreview.formula.adsCount *
                    draft.basic.platforms.length}
                </strong>
                ）
              </div>
              <div className="mt-1">
                预计总日预算：
                <strong className="text-slate-900">
                  ${compilePreview.formula.estimatedDailyBudgetUsd}
                </strong>
              </div>
            </div>

            {!compilePreview.ok && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                {compilePreview.message}
              </div>
            )}

            {onEnterPreview && (
              <button
                type="button"
                disabled={!compilePreview.ok}
                onClick={onEnterPreview}
                className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                预览演示（{compilePreview.formula.adGroupsCount} 组卡片）
              </button>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
