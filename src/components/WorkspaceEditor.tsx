"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  BookmarkPlus,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  Film,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  Plus,
  Search,
  Tag,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import {
  BID_STRATEGY_VALUES,
  CTA_VALUES,
  OBJECTIVE_VALUES,
  OPTIMIZATION_GOAL_VALUES,
  PACING_VALUES,
  PLACEMENT_VALUES,
  PLATFORM_VALUES,
  PRESET_AGES,
  PRESET_AUDIENCES,
  PRESET_CARRIERS,
  PRESET_COUNTRIES,
  PRESET_COUNTRY_GROUPS,
  PRESET_CREATOR_CATEGORIES,
  PRESET_DEVICE_MODELS,
  PRESET_HASHTAG_INTERACTIONS,
  PRESET_INSTANT_PAGES,
  PRESET_INTERACTIVE_STYLES,
  PRESET_INTERESTS,
  PRESET_ISP_OPTIONS,
  PRESET_LANGUAGES,
  PRESET_NETWORK_TYPES,
  PRESET_OS_VERSIONS,
  PRESET_PANGLE_BLOCK_LISTS,
  PRESET_PANGLE_PACKAGES,
  PRESET_PURCHASE_INTENTS,
  PRESET_REGION_TAGS,
  PRESET_VIDEO_CATEGORIES,
  creativeExtensionsSchema,
  targetingExtensionsSchema,
  type BiddingTab,
  type CreativeTab,
  type InteractiveStyle,
  type Platform,
  type RegionTab,
  type SplitRules,
  type TargetingExtensions,
  type TargetingTab,
} from "@/contracts/ad-creator";
import { compileAdPlan, getAllowedSplitOptions } from "@/domain/compiler";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { CustomSelect } from "@/components/ui/Select";
import { Modal } from "@/components/ui/Modal";
import { Switch } from "@/components/ui/Switch";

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

type BatchModalDomain = "regions" | "targetings" | "biddings" | "creatives" | null;

function genId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

function FormRow({
  label,
  required,
  hint,
  alignTop = false,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  alignTop?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`grid grid-cols-1 gap-3 sm:grid-cols-[136px_1fr] ${
        alignTop ? "items-start" : "items-center"
      }`}
    >
      <div
        className={`text-[13px] font-medium text-slate-600 ${
          alignTop ? "pt-1.5" : ""
        }`}
      >
        <div>
          {label}
          {required && <span className="ml-0.5 text-red-500">*</span>}
        </div>
        {hint && (
          <div className="mt-0.5 font-mono text-[11px] font-normal text-slate-400 tabular-nums">
            {hint}
          </div>
        )}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function MacroBar({ onInsert }: { onInsert: (macro: string) => void }) {
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
      <span className="text-[11.5px] text-slate-400">点击插入通配符：</span>
      {NAMING_MACROS.map((macro) => (
        <button
          key={macro}
          type="button"
          onClick={() => onInsert(macro)}
          className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-600 transition hover:border-[#BFDBFE] hover:bg-[#EFF6FF] hover:text-[#1668E3]"
        >
          + {macro}
        </button>
      ))}
    </div>
  );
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
    saveTitleAsPackage,
    importRegionPackage,
    importTargetingPackage,
    importCreativePackage,
    uploadMediaAsset,
    deleteMediaAsset,
    saveAsTemplate,
  } = useWorkspaceStore();

  const [activeAnchor, setActiveAnchor] = useState<string>("sec-basic");
  const [activeBasicChannel, setActiveBasicChannel] = useState<Platform>("tiktok");
  const [activeRegionIdx, setActiveRegionIdx] = useState(0);
  const [activeTargetingIdx, setActiveTargetingIdx] = useState(0);
  const [activeBiddingIdx, setActiveBiddingIdx] = useState(0);
  const [activeCreativeIdx, setActiveCreativeIdx] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);

  // 地区组辅助输入
  const [countrySearch, setCountrySearch] = useState("");
  const [regionTagInput, setRegionTagInput] = useState("");

  // 定向包高级面板与筛选
  const [advancedTargetingOpen, setAdvancedTargetingOpen] = useState(false);
  const [interestSearch, setInterestSearch] = useState("");
  const [keywordInput, setKeywordInput] = useState("");

  // 创意素材与文案/标题包弹窗（按原型严格区分视频与图片上传）
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const [batchTextModalOpen, setBatchTextModalOpen] = useState(false);
  const [batchTextInput, setBatchTextInput] = useState("");
  const [saveTitleModalOpen, setSaveTitleModalOpen] = useState(false);
  const [titlePkgName, setTitlePkgName] = useState("");
  const [importTitleModalOpen, setImportTitleModalOpen] = useState(false);

  // 模板保存弹窗
  const [saveTemplateModalOpen, setSaveTemplateModalOpen] = useState(false);
  const [templateName, setTemplateName] = useState("");

  // 批量操作弹窗
  const [batchModal, setBatchModal] = useState<BatchModalDomain>(null);
  const [batchPrefix, setBatchPrefix] = useState("");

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

  const safeBasicChannel: Platform = draft.basic.platforms.includes(
    activeBasicChannel
  )
    ? activeBasicChannel
    : draft.basic.platforms[0] ?? "tiktok";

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
    if (!draft.basic.platforms.includes(platform)) {
      setActiveBasicChannel(platform);
    }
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

  // 当前基础设置渠道的绑定与候选项
  const activeBinding = draft.basic.channelBindings[safeBasicChannel];
  const activeChannelAccounts = masterData.adAccounts.filter(
    (a) => a.platform === safeBasicChannel
  );
  const activeChannelIdentities = masterData.identities.filter(
    (i) =>
      i.platform === safeBasicChannel &&
      (!activeBinding.adAccountId || i.adAccountId === activeBinding.adAccountId)
  );
  const activeChannelPixels = masterData.pixels.filter(
    (p) =>
      p.platform === safeBasicChannel &&
      (!activeBinding.adAccountId || p.adAccountId === activeBinding.adAccountId)
  );

  return (
    <>
      {toast && (
        <div className="fixed top-16 left-1/2 z-50 -translate-x-1/2 rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white shadow-lg">
          {toast}
        </div>
      )}

      <div className="mx-auto flex max-w-[1520px] items-start gap-4 px-5 pt-4 pb-20">
        {/* 左侧 152px 锚点导航 */}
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

        {/* 中间 9 大区块表单主体 */}
        <div className="min-w-0 flex-1 space-y-3.5">
          {/* ==================== 1. 基础设置 ==================== */}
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

            <div className="space-y-4">
              <FormRow label="目标渠道" required>
                <div className="flex flex-wrap items-center gap-2">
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
                          className={`inline-flex h-3.5 w-3.5 items-center justify-center rounded-[3px] border ${
                            checked
                              ? "border-[#1668E3] bg-[#1668E3] text-white"
                              : "border-slate-300 bg-white"
                          }`}
                        >
                          {checked && (
                            <Check className="h-2.5 w-2.5" strokeWidth={3} />
                          )}
                        </span>
                        {plat === "tiktok" ? "TikTok Ads" : "Meta Ads"}
                      </button>
                    );
                  })}
                  <span className="ml-1 text-xs text-slate-400">
                    支持多渠道一次配置、分渠道绑定主体账户与校验
                  </span>
                </div>
              </FormRow>

              {/* 可扩展的分渠道主体资产配置面板（替代固定双卡片，支持多主体账户快速检索） */}
              <div className="rounded-lg border border-slate-200/90 bg-slate-50/50">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-white/80 px-4 py-2 rounded-t-lg">
                  <div className="flex items-center gap-1.5">
                    {draft.basic.platforms.map((plat) => {
                      const isCurrent = plat === safeBasicChannel;
                      const b = draft.basic.channelBindings[plat];
                      const accObj = masterData.adAccounts.find(
                        (a) => a.id === b.adAccountId
                      );
                      const ready = Boolean(b.adAccountId && b.identityId);
                      return (
                        <button
                          key={plat}
                          type="button"
                          onClick={() => setActiveBasicChannel(plat)}
                          className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                            isCurrent
                              ? "bg-[#EFF6FF] text-[#1668E3] ring-1 ring-[#BFDBFE]"
                              : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              ready ? "bg-emerald-500" : "bg-amber-400"
                            }`}
                          />
                          <span>
                            {plat === "tiktok" ? "TikTok Ads" : "Meta Ads"}
                          </span>
                          {accObj && (
                            <span className="hidden max-w-[140px] truncate text-[11px] font-normal text-slate-400 sm:inline">
                              · {accObj.name}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <span className="text-[11px] text-slate-400">
                    已选 {draft.basic.platforms.length} 个渠道 · 支持按账户名或 ID 检索
                  </span>
                </div>

                <div className="space-y-3.5 px-4 py-3.5">
                  <FormRow label="广告账户" required>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <CustomSelect
                        aria-label={`${safeBasicChannel} 广告账户`}
                        searchable
                        searchPlaceholder="搜索广告账户名称或账户 ID..."
                        className="w-full max-w-[420px]"
                        value={activeBinding.adAccountId}
                        onChange={(val) =>
                          updateChannelBinding(safeBasicChannel, {
                            adAccountId: val,
                          })
                        }
                        placeholder="请选择广告账户（必填）"
                        options={activeChannelAccounts.map((acc) => ({
                          value: acc.id,
                          label: acc.name,
                          description: `${acc.currency} · ${acc.id}`,
                        }))}
                      />
                      {activeBinding.adAccountId && (
                        <span className="font-mono text-[11.5px] text-slate-400">
                          ID: {activeBinding.adAccountId}
                        </span>
                      )}
                    </div>
                  </FormRow>

                  <FormRow
                    label={
                      safeBasicChannel === "tiktok"
                        ? "TikTok 登录账户"
                        : "Facebook 主页"
                    }
                    required
                  >
                    <CustomSelect
                      aria-label={
                        safeBasicChannel === "tiktok"
                          ? "TikTok 登录账户"
                          : "Facebook 主页"
                      }
                      searchable
                      searchPlaceholder="搜索登录账户或主页名称..."
                      className="w-full max-w-[420px]"
                      value={activeBinding.identityId}
                      onChange={(val) =>
                        updateChannelBinding(safeBasicChannel, {
                          identityId: val,
                        })
                      }
                      placeholder={
                        safeBasicChannel === "tiktok"
                          ? "请选择 TikTok 登录账户（必填）"
                          : "请选择 Facebook 主页（必填）"
                      }
                      options={activeChannelIdentities.map((id) => ({
                        value: id.id,
                        label: id.name,
                        description:
                          id.identityType === "tiktok_account"
                            ? "TikTok 官方/达人登录账户"
                            : "Facebook 公共主页",
                      }))}
                    />
                  </FormRow>

                  <FormRow label="Pixel">
                    <CustomSelect
                      aria-label={`${safeBasicChannel} Pixel`}
                      searchable
                      searchPlaceholder="搜索 Pixel 名称或 ID..."
                      className="w-full max-w-[420px]"
                      value={activeBinding.pixelId ?? ""}
                      onChange={(val) =>
                        updateChannelBinding(safeBasicChannel, {
                          pixelId: val || null,
                        })
                      }
                      placeholder="不绑定 Pixel"
                      options={[
                        {
                          value: "",
                          label: "不绑定 Pixel",
                          description: "仅浏览/点击目标可选",
                        },
                        ...activeChannelPixels.map((px) => ({
                          value: px.id,
                          label: px.name,
                          description: px.externalId,
                        })),
                      ]}
                    />
                  </FormRow>
                </div>
              </div>

              <FormRow label="推广目标" required>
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
              </FormRow>

              <FormRow label="XMP 产品" required>
                <CustomSelect
                  aria-label="XMP 产品"
                  searchable
                  searchPlaceholder="搜索 XMP 产品名称或品类..."
                  className="w-full max-w-[420px]"
                  value={draft.basic.productId}
                  onChange={(val) =>
                    updateDraft((prev) => ({
                      ...prev,
                      basic: { ...prev.basic, productId: val },
                    }))
                  }
                  placeholder="请选择 XMP 产品"
                  options={masterData.products.map((p) => ({
                    value: p.id,
                    label: p.name,
                    description: p.category,
                  }))}
                />
              </FormRow>

              <FormRow label="点击监测 URL">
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
                  placeholder="可选，输入第三方归因点击监测链接（https://...）"
                  className="h-8 w-full max-w-[540px] rounded-md border border-slate-300 bg-white px-3 text-[12.5px] text-slate-800 outline-none transition focus:border-[#1668E3] focus:ring-2 focus:ring-[#1668E3]/12"
                />
              </FormRow>
            </div>
          </section>

          {/* ==================== 2. 推广系列 ==================== */}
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
                  <div className="text-slate-500">推广目标 / 系列设置</div>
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
              <div className="space-y-4">
                <FormRow label="推广系列名称" required alignTop>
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
                    className="h-8 w-full rounded-md border border-slate-300 bg-white px-3 text-[12.5px] text-slate-800 outline-none transition focus:border-[#1668E3] focus:ring-2 focus:ring-[#1668E3]/12"
                  />
                  <MacroBar
                    onInsert={(macro) =>
                      updateDraft((prev) => ({
                        ...prev,
                        campaign: {
                          ...prev.campaign,
                          nameTemplate: `${prev.campaign.nameTemplate}_${macro}`,
                        },
                      }))
                    }
                  />
                </FormRow>

                <FormRow label="推广系列预算优化">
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
                </FormRow>

                {draft.campaign.budgetMode === "cbo" && (
                  <FormRow label="系列总预算" required>
                    <div className="flex flex-wrap items-center gap-2">
                      <CustomSelect
                        aria-label="CBO 预算类型"
                        className="w-28"
                        value={draft.campaign.cboBudgetType}
                        onChange={(val) =>
                          updateDraft((prev) => ({
                            ...prev,
                            campaign: {
                              ...prev.campaign,
                              cboBudgetType: val as "daily" | "lifetime",
                            },
                          }))
                        }
                        options={[
                          { value: "daily", label: "日预算" },
                          { value: "lifetime", label: "总预算" },
                        ]}
                      />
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
                        className="h-8 w-36 rounded-md border border-slate-300 bg-white px-3 font-mono text-[13px] text-slate-800 tabular-nums outline-none focus:border-[#1668E3]"
                      />
                      <span className="text-xs text-slate-400">
                        USD（&ge; 20）
                      </span>
                    </div>
                  </FormRow>
                )}
              </div>
            )}
          </section>

          {/* ==================== 3. 投放内容 ==================== */}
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

            <div className="space-y-4">
              <FormRow label="广告组名称" required alignTop>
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
                  className="h-8 w-full rounded-md border border-slate-300 bg-white px-3 text-[12.5px] text-slate-800 outline-none focus:border-[#1668E3]"
                />
                <MacroBar
                  onInsert={(macro) =>
                    updateDraft((prev) => ({
                      ...prev,
                      delivery: {
                        ...prev.delivery,
                        adGroupNameTemplate: `${prev.delivery.adGroupNameTemplate}_${macro}`,
                      },
                    }))
                  }
                />
              </FormRow>

              <FormRow label="优化位置">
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
              </FormRow>
            </div>
          </section>

          {/* ==================== 4. 地区组 ==================== */}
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
                <button
                  type="button"
                  onClick={() => {
                    setBatchPrefix("");
                    setBatchModal("regions");
                  }}
                  className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 transition hover:border-[#1668E3] hover:text-[#1668E3]"
                >
                  <Layers className="h-3 w-3" />
                  批量操作
                </button>

                <CustomSelect
                  aria-label="选择已有地区组常用包"
                  size="sm"
                  className="w-44"
                  value=""
                  onChange={(pkgId) => {
                    const pkg = packages.regions.find((p) => p.id === pkgId);
                    if (pkg && currentRegion) {
                      importRegionPackage(pkg, currentRegion.id);
                      showToast(`已复制导入地区组「${pkg.name}」`);
                    }
                  }}
                  placeholder={`导入常用地区组 (${packages.regions.length})`}
                  options={packages.regions.map((pkg) => ({
                    value: pkg.id,
                    label: pkg.name,
                    description: `${pkg.countries.length} 个国家/地区`,
                  }))}
                />

                {currentRegion && (
                  <>
                    <button
                      type="button"
                      onClick={async () => {
                        await saveRegionAsPackage(currentRegion);
                        showToast(`已保存「${currentRegion.name}」至常用包`);
                      }}
                      className="h-7 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 transition hover:border-[#1668E3] hover:text-[#1668E3]"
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
                          tags: [...(currentRegion.tags ?? [])],
                        };
                        updateDraft((prev) => ({
                          ...prev,
                          regions: [...prev.regions, copy],
                        }));
                        setActiveRegionIdx(draft.regions.length);
                      }}
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 transition hover:border-[#1668E3] hover:text-[#1668E3]"
                    >
                      <Copy className="h-3 w-3" />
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
                      mode: "include",
                      countries: ["美国 (US)"],
                      languages: ["不限"],
                      tags: [],
                      sourcePackageId: null,
                    };
                    updateDraft((prev) => ({
                      ...prev,
                      regions: [...prev.regions, next],
                    }));
                    setActiveRegionIdx(draft.regions.length);
                  }}
                  className="inline-flex h-7 items-center gap-1 rounded-md bg-[#1668E3] px-2.5 text-xs font-medium text-white transition hover:bg-[#0F56C4]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  新增地区组
                </button>
              </div>
            </div>

            <div className="mb-4 flex flex-wrap items-center gap-1.5 border-b border-dashed border-slate-200 pb-2.5">
              {draft.regions.map((tab, idx) => (
                <div
                  key={tab.id}
                  onClick={() => setActiveRegionIdx(idx)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition ${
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
                      className="inline-flex h-4 w-4 items-center justify-center rounded opacity-75 hover:bg-black/15 hover:opacity-100"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {currentRegion && (
              <div className="space-y-4">
                <FormRow label="地区组名称" required>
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
                    placeholder="如：北美核心区 / 欧洲高客单区"
                    className="h-8 w-full max-w-[380px] rounded-md border border-slate-300 bg-white px-3 text-[12.5px] text-slate-800 outline-none focus:border-[#1668E3]"
                  />
                </FormRow>

                <FormRow label="地区选择模式">
                  <div className="flex flex-wrap items-center gap-2">
                    {(
                      [
                        ["include", "定向投放所选地区"],
                        ["exclude", "排除所选地区（投放其余全球地区）"],
                      ] as const
                    ).map(([mVal, mLabel]) => (
                      <button
                        key={mVal}
                        type="button"
                        onClick={() =>
                          updateDraft((prev) => ({
                            ...prev,
                            regions: prev.regions.map((r, i) =>
                              i === safeRegionIdx ? { ...r, mode: mVal } : r
                            ),
                          }))
                        }
                        className={`h-8 rounded-md border px-3 text-xs font-medium transition ${
                          (currentRegion.mode ?? "include") === mVal
                            ? "border-[#1668E3] bg-[#EFF6FF] font-semibold text-[#1668E3]"
                            : "border-slate-300 bg-white text-slate-600 hover:border-[#1668E3]"
                        }`}
                      >
                        {mLabel}
                      </button>
                    ))}
                  </div>
                </FormRow>

                <FormRow label="投放国家/地区" required alignTop>
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative">
                        <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          value={countrySearch}
                          onChange={(e) => setCountrySearch(e.target.value)}
                          placeholder="搜索国家或代码..."
                          className="h-7 w-44 rounded-md border border-slate-300 bg-white pr-2.5 pl-8 text-xs outline-none focus:border-[#1668E3]"
                        />
                      </div>
                      <span className="text-[11px] text-slate-400">快捷大区：</span>
                      {PRESET_COUNTRY_GROUPS.map((grp) => (
                        <button
                          key={grp.label}
                          type="button"
                          onClick={() =>
                            updateDraft((prev) => ({
                              ...prev,
                              regions: prev.regions.map((r, i) =>
                                i === safeRegionIdx
                                  ? {
                                      ...r,
                                      countries: Array.from(
                                        new Set([...r.countries, ...grp.countries])
                                      ),
                                    }
                                  : r
                              ),
                            }))
                          }
                          className="h-7 rounded border border-slate-200 bg-slate-50 px-2 text-[11px] font-medium text-slate-600 transition hover:border-[#BFDBFE] hover:bg-[#EFF6FF] hover:text-[#1668E3]"
                        >
                          + {grp.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {PRESET_COUNTRIES.filter(
                        (c) =>
                          !countrySearch.trim() ||
                          c
                            .toLowerCase()
                            .includes(countrySearch.trim().toLowerCase())
                      ).map((country) => {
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
                            className={`rounded-md border px-2.5 py-1 text-xs transition ${
                              active
                                ? (currentRegion.mode ?? "include") === "exclude"
                                  ? "border-red-300 bg-red-50 font-semibold text-red-700"
                                  : "border-[#1668E3] bg-[#EFF6FF] font-semibold text-[#1668E3]"
                                : "border-slate-200 bg-white text-slate-600 hover:border-[#BFDBFE]"
                            }`}
                          >
                            {country}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </FormRow>

                <FormRow label="受众语言" alignTop>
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
                          className={`rounded-md border px-2.5 py-1 text-xs transition ${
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
                </FormRow>

                <FormRow label="地区组标签" alignTop>
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={regionTagInput}
                        onChange={(e) => setRegionTagInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && regionTagInput.trim()) {
                            e.preventDefault();
                            const tag = regionTagInput.trim();
                            updateDraft((prev) => ({
                              ...prev,
                              regions: prev.regions.map((r, i) => {
                                if (i !== safeRegionIdx) return r;
                                const curTags = r.tags ?? [];
                                if (curTags.includes(tag)) return r;
                                return { ...r, tags: [...curTags, tag] };
                              }),
                            }));
                            setRegionTagInput("");
                          }
                        }}
                        placeholder="输入自定义标签按回车添加..."
                        className="h-7 w-52 rounded-md border border-slate-300 bg-white px-2.5 text-xs outline-none focus:border-[#1668E3]"
                      />
                      {PRESET_REGION_TAGS.map((tag) => {
                        const active = (currentRegion.tags ?? []).includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() =>
                              updateDraft((prev) => ({
                                ...prev,
                                regions: prev.regions.map((r, i) => {
                                  if (i !== safeRegionIdx) return r;
                                  const curTags = r.tags ?? [];
                                  return {
                                    ...r,
                                    tags: curTags.includes(tag)
                                      ? curTags.filter((x) => x !== tag)
                                      : [...curTags, tag],
                                  };
                                }),
                              }))
                            }
                            className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] transition ${
                              active
                                ? "border-[#1668E3] bg-[#EFF6FF] font-medium text-[#1668E3]"
                                : "border-slate-200 bg-white text-slate-600 hover:border-[#BFDBFE]"
                            }`}
                          >
                            <Tag className="h-2.5 w-2.5" />
                            {tag}
                          </button>
                        );
                      })}
                    </div>
                    {(currentRegion.tags ?? []).length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {(currentRegion.tags ?? []).map((tag) => (
                          <span
                            key={tag}
                            className="inline-flex items-center gap-1 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-medium text-[#1668E3]"
                          >
                            {tag}
                            <button
                              type="button"
                              onClick={() =>
                                updateDraft((prev) => ({
                                  ...prev,
                                  regions: prev.regions.map((r, i) =>
                                    i === safeRegionIdx
                                      ? {
                                          ...r,
                                          tags: (r.tags ?? []).filter(
                                            (x) => x !== tag
                                          ),
                                        }
                                      : r
                                  ),
                                }))
                              }
                            >
                              <X className="h-2.5 w-2.5" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </FormRow>
              </div>
            )}
          </section>

          {/* ==================== 5. 版位（每项独立成行，严禁聚合） ==================== */}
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

            <div className="space-y-4">
              <FormRow label="版位选择">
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
              </FormRow>

              <FormRow label="Pangle 媒体屏蔽列表">
                <div className="flex flex-wrap items-center gap-2.5">
                  <CustomSelect
                    aria-label="Pangle 媒体屏蔽列表"
                    className="w-full max-w-[420px]"
                    value={draft.placement.pangleBlockList ?? "none"}
                    onChange={(val) =>
                      updateDraft((prev) => ({
                        ...prev,
                        placement: { ...prev.placement, pangleBlockList: val },
                      }))
                    }
                    options={PRESET_PANGLE_BLOCK_LISTS.map((item) => ({
                      value: item.value,
                      label: item.label,
                    }))}
                  />
                  <span className="text-[11.5px] text-slate-400">
                    在自动版位或包含 Pangle 联盟流量时生效
                  </span>
                </div>
              </FormRow>

              <FormRow label="搜索广告">
                <div className="flex items-center gap-3">
                  <Switch
                    aria-label="搜索广告"
                    checked={draft.placement.searchAdsEnabled}
                    onChange={(checked) =>
                      updateDraft((prev) => ({
                        ...prev,
                        placement: {
                          ...prev.placement,
                          searchAdsEnabled: checked,
                        },
                      }))
                    }
                  />
                  <span className="text-xs text-slate-600">
                    {draft.placement.searchAdsEnabled
                      ? "已开启：允许广告展示在 TikTok 搜索结果页中，获取高意向搜索流量"
                      : "已关闭：仅在推荐信息流展示，不参与搜索结果竞价"}
                  </span>
                </div>
              </FormRow>

              <FormRow label="用户评论">
                <div className="flex items-center gap-3">
                  <Switch
                    aria-label="用户评论"
                    checked={draft.placement.commentsEnabled}
                    onChange={(checked) =>
                      updateDraft((prev) => ({
                        ...prev,
                        placement: {
                          ...prev.placement,
                          commentsEnabled: checked,
                        },
                      }))
                    }
                  />
                  <span className="text-xs text-slate-600">
                    {draft.placement.commentsEnabled
                      ? "已开启：允许用户在广告视频下方发表评论互动"
                      : "已关闭：隐藏广告评论区"}
                  </span>
                </div>
              </FormRow>

              <FormRow label="视频下载">
                <div className="flex items-center gap-3">
                  <Switch
                    aria-label="视频下载"
                    checked={draft.placement.videoDownloadEnabled}
                    onChange={(checked) =>
                      updateDraft((prev) => ({
                        ...prev,
                        placement: {
                          ...prev.placement,
                          videoDownloadEnabled: checked,
                        },
                      }))
                    }
                  />
                  <span className="text-xs text-slate-600">
                    {draft.placement.videoDownloadEnabled
                      ? "已开启：允许用户将广告视频保存至本地设备"
                      : "已关闭：禁止下载广告视频素材，保护原创创意"}
                  </span>
                </div>
              </FormRow>

              <FormRow label="视频共享">
                <div className="flex items-center gap-3">
                  <Switch
                    aria-label="视频共享"
                    checked={draft.placement.videoSharingEnabled}
                    onChange={(checked) =>
                      updateDraft((prev) => ({
                        ...prev,
                        placement: {
                          ...prev.placement,
                          videoSharingEnabled: checked,
                        },
                      }))
                    }
                  />
                  <span className="text-xs text-slate-600">
                    {draft.placement.videoSharingEnabled
                      ? "已开启：允许用户将广告视频转发或分享给好友"
                      : "已关闭：关闭站内转发与外部链接分享入口"}
                  </span>
                </div>
              </FormRow>
            </div>
          </section>

          {/* ==================== 6. 定向包（每项独立成行 + 批量操作） ==================== */}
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
                <button
                  type="button"
                  onClick={() => {
                    setBatchPrefix("");
                    setBatchModal("targetings");
                  }}
                  className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 transition hover:border-[#1668E3] hover:text-[#1668E3]"
                >
                  <Layers className="h-3 w-3" />
                  批量操作
                </button>

                <CustomSelect
                  aria-label="选择已有定向包"
                  size="sm"
                  className="w-44"
                  value=""
                  onChange={(pkgId) => {
                    const pkg = packages.targetings.find((p) => p.id === pkgId);
                    if (pkg && currentTargeting) {
                      importTargetingPackage(pkg, currentTargeting.id);
                      showToast(`已复制导入定向包「${pkg.name}」`);
                    }
                  }}
                  placeholder={`导入常用定向包 (${packages.targetings.length})`}
                  options={packages.targetings.map((pkg) => ({
                    value: pkg.id,
                    label: pkg.name,
                    description: `${pkg.os.toUpperCase()} · ${pkg.ages.join(",")}`,
                  }))}
                />

                {currentTargeting && (
                  <>
                    <button
                      type="button"
                      onClick={async () => {
                        await saveTargetingAsPackage(currentTargeting);
                        showToast(`已保存「${currentTargeting.name}」至常用包`);
                      }}
                      className="h-7 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 transition hover:border-[#1668E3] hover:text-[#1668E3]"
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
                          extensions: structuredClone(currentTargeting.extensions),
                        };
                        updateDraft((prev) => ({
                          ...prev,
                          targetings: [...prev.targetings, copy],
                        }));
                        setActiveTargetingIdx(draft.targetings.length);
                      }}
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 transition hover:border-[#1668E3] hover:text-[#1668E3]"
                    >
                      <Copy className="h-3 w-3" />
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
                      extensions: targetingExtensionsSchema.parse({}),
                      sourcePackageId: null,
                    };
                    updateDraft((prev) => ({
                      ...prev,
                      targetings: [...prev.targetings, next],
                    }));
                    setActiveTargetingIdx(draft.targetings.length);
                  }}
                  className="inline-flex h-7 items-center gap-1 rounded-md bg-[#1668E3] px-2.5 text-xs font-medium text-white transition hover:bg-[#0F56C4]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  新增定向包
                </button>
              </div>
            </div>

            <div className="mb-4 flex flex-wrap items-center gap-1.5 border-b border-dashed border-slate-200 pb-2.5">
              {draft.targetings.map((tab, idx) => (
                <div
                  key={tab.id}
                  onClick={() => setActiveTargetingIdx(idx)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition ${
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
                      className="inline-flex h-4 w-4 items-center justify-center rounded opacity-75 hover:bg-black/15 hover:opacity-100"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {currentTargeting && (() => {
              const ext = targetingExtensionsSchema.parse(
                currentTargeting.extensions ?? {}
              );
              const updateExt = (patch: Partial<TargetingExtensions>) => {
                updateDraft((prev) => ({
                  ...prev,
                  targetings: prev.targetings.map((t, i) =>
                    i === safeTargetingIdx
                      ? {
                          ...t,
                          extensions: {
                            ...targetingExtensionsSchema.parse(
                              t.extensions ?? {}
                            ),
                            ...patch,
                          },
                        }
                      : t
                  ),
                }));
              };
              const toggleExtArr = (
                key:
                  | "includeAudiences"
                  | "excludeAudiences"
                  | "purchaseIntents"
                  | "videoCategories"
                  | "creatorCategories"
                  | "hashtagInteractions"
                  | "deviceModels"
                  | "networkTypes"
                  | "carriers",
                val: string
              ) => {
                const arr = ext[key];
                updateExt({
                  [key]: arr.includes(val)
                    ? arr.filter((x) => x !== val)
                    : [...arr, val],
                });
              };

              return (
                <div className="space-y-4">
                  <FormRow label="定向包名称" required>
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
                      className="h-8 w-full max-w-[380px] rounded-md border border-slate-300 bg-white px-3 text-[12.5px] text-slate-800 outline-none focus:border-[#1668E3]"
                    />
                  </FormRow>

                  <FormRow label="自定义人群" alignTop>
                    <div className="space-y-2">
                      <div className="flex gap-1.5">
                        {(
                          [
                            ["all", "不限"],
                            ["custom", "指定人群 (包含/排除)"],
                          ] as const
                        ).map(([modeVal, label]) => (
                          <button
                            key={modeVal}
                            type="button"
                            onClick={() => updateExt({ audienceMode: modeVal })}
                            className={`h-8 rounded-md border px-3 text-xs font-medium transition ${
                              ext.audienceMode === modeVal
                                ? "border-[#1668E3] bg-[#EFF6FF] font-semibold text-[#1668E3]"
                                : "border-slate-300 bg-white text-slate-600 hover:border-[#1668E3]"
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      {ext.audienceMode === "custom" && (
                        <div className="grid gap-3 rounded-md border border-slate-200 bg-slate-50/60 p-3 sm:grid-cols-2">
                          <div>
                            <div className="mb-1.5 text-[11.5px] font-medium text-slate-600">
                              包含人群
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {PRESET_AUDIENCES.map((aud) => (
                                <button
                                  key={aud}
                                  type="button"
                                  onClick={() =>
                                    toggleExtArr("includeAudiences", aud)
                                  }
                                  className={`rounded border px-2 py-0.5 text-[11px] transition ${
                                    ext.includeAudiences.includes(aud)
                                      ? "border-[#1668E3] bg-[#EFF6FF] font-medium text-[#1668E3]"
                                      : "border-slate-200 bg-white text-slate-600"
                                  }`}
                                >
                                  {aud}
                                </button>
                              ))}
                            </div>
                          </div>
                          <div>
                            <div className="mb-1.5 text-[11.5px] font-medium text-slate-600">
                              排除人群
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {PRESET_AUDIENCES.map((aud) => (
                                <button
                                  key={aud}
                                  type="button"
                                  onClick={() =>
                                    toggleExtArr("excludeAudiences", aud)
                                  }
                                  className={`rounded border px-2 py-0.5 text-[11px] transition ${
                                    ext.excludeAudiences.includes(aud)
                                      ? "border-red-300 bg-red-50 font-medium text-red-700"
                                      : "border-slate-200 bg-white text-slate-600"
                                  }`}
                                >
                                  {aud}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </FormRow>

                  {/* 性别：独立成行 */}
                  <FormRow label="性别">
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
                          className={`h-8 rounded-md border px-3.5 text-xs font-medium transition ${
                            currentTargeting.gender === val
                              ? "border-[#1668E3] bg-[#EFF6FF] font-semibold text-[#1668E3]"
                              : "border-slate-300 bg-white text-slate-600 hover:border-[#1668E3]"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </FormRow>

                  {/* 年龄：独立成行 */}
                  <FormRow label="年龄" alignTop>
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
                            className={`rounded-md border px-2.5 py-1 text-xs transition ${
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
                  </FormRow>

                  {/* 消费能力：独立成行，不再与性别聚合 */}
                  <FormRow label="消费能力">
                    <div className="flex gap-1.5">
                      {(
                        [
                          ["all", "不限"],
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
                          className={`h-8 rounded-md border px-3.5 text-xs font-medium transition ${
                            currentTargeting.spendingPower === val
                              ? "border-[#1668E3] bg-[#EFF6FF] font-semibold text-[#1668E3]"
                              : "border-slate-300 bg-white text-slate-600 hover:border-[#1668E3]"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </FormRow>

                  {/* 操作系统：独立成行 */}
                  <FormRow label="操作系统">
                    <div className="flex gap-1.5">
                      {(
                        [
                          ["all", "不限"],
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
                          className={`h-8 rounded-md border px-3.5 text-xs font-medium transition ${
                            currentTargeting.os === val
                              ? "border-[#1668E3] bg-[#EFF6FF] font-semibold text-[#1668E3]"
                              : "border-slate-300 bg-white text-slate-600 hover:border-[#1668E3]"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </FormRow>

                  {/* 兴趣分类：独立成行 */}
                  <FormRow label="兴趣分类" alignTop>
                    <div className="space-y-2">
                      <div className="relative w-60">
                        <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          value={interestSearch}
                          onChange={(e) => setInterestSearch(e.target.value)}
                          placeholder="筛选 20 大类兴趣分类..."
                          className="h-7 w-full rounded-md border border-slate-300 bg-white pr-2.5 pl-8 text-xs outline-none focus:border-[#1668E3]"
                        />
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {PRESET_INTERESTS.filter(
                          (item) =>
                            !interestSearch.trim() ||
                            item
                              .toLowerCase()
                              .includes(interestSearch.trim().toLowerCase())
                        ).map((interest) => {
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
                                    const exists =
                                      t.interests.includes(interest);
                                    return {
                                      ...t,
                                      interests: exists
                                        ? t.interests.filter(
                                            (x) => x !== interest
                                          )
                                        : [...t.interests, interest],
                                    };
                                  }),
                                }))
                              }
                              className={`rounded-md border px-2.5 py-1 text-xs transition ${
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
                  </FormRow>

                  {/* 兴趣关键词：独立成行 */}
                  <FormRow label="兴趣关键词" alignTop>
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={keywordInput}
                        onChange={(e) => setKeywordInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && keywordInput.trim()) {
                            e.preventDefault();
                            const kw = keywordInput.trim();
                            if (!ext.interestKeywords.includes(kw)) {
                              updateExt({
                                interestKeywords: [...ext.interestKeywords, kw],
                              });
                            }
                            setKeywordInput("");
                          }
                        }}
                        placeholder="输入兴趣关键词按回车添加（如 skincare、makeup）"
                        className="h-8 w-full max-w-[380px] rounded-md border border-slate-300 bg-white px-3 text-xs outline-none focus:border-[#1668E3]"
                      />
                      {ext.interestKeywords.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {ext.interestKeywords.map((kw) => (
                            <span
                              key={kw}
                              className="inline-flex items-center gap-1 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-medium text-[#1668E3]"
                            >
                              #{kw}
                              <button
                                type="button"
                                onClick={() =>
                                  updateExt({
                                    interestKeywords:
                                      ext.interestKeywords.filter(
                                        (x) => x !== kw
                                      ),
                                  })
                                }
                              >
                                <X className="h-2.5 w-2.5" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </FormRow>

                  {/* 折叠式高级行为与设备环境定向（展开后同样严格每项独立成行） */}
                  <div className="border-t border-dashed border-slate-200 pt-3">
                    <button
                      type="button"
                      onClick={() => setAdvancedTargetingOpen((v) => !v)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1668E3] hover:underline"
                    >
                      {advancedTargetingOpen ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                      {advancedTargetingOpen
                        ? "收起高级行为与设备环境定向"
                        : "展开高级行为与设备环境定向（购买意向 / 视频类别 / 创作者 / 话题 / Pangle / 系统 / 机型 / 网络 / 运营商 / ISP / 价格）"}
                    </button>

                    {advancedTargetingOpen && (
                      <div className="mt-3.5 space-y-3.5 rounded-lg border border-slate-200 bg-slate-50/50 p-4">
                        <FormRow label="购买意向" alignTop>
                          <div className="flex flex-wrap gap-1.5">
                            {PRESET_PURCHASE_INTENTS.map((item) => (
                              <button
                                key={item}
                                type="button"
                                onClick={() =>
                                  toggleExtArr("purchaseIntents", item)
                                }
                                className={`rounded border px-2.5 py-1 text-xs ${
                                  ext.purchaseIntents.includes(item)
                                    ? "border-[#1668E3] bg-[#EFF6FF] font-medium text-[#1668E3]"
                                    : "border-slate-200 bg-white text-slate-600"
                                }`}
                              >
                                {item}
                              </button>
                            ))}
                          </div>
                        </FormRow>

                        <FormRow label="视频类别" alignTop>
                          <div className="flex flex-wrap gap-1.5">
                            {PRESET_VIDEO_CATEGORIES.map((item) => (
                              <button
                                key={item}
                                type="button"
                                onClick={() =>
                                  toggleExtArr("videoCategories", item)
                                }
                                className={`rounded border px-2.5 py-1 text-xs ${
                                  ext.videoCategories.includes(item)
                                    ? "border-[#1668E3] bg-[#EFF6FF] font-medium text-[#1668E3]"
                                    : "border-slate-200 bg-white text-slate-600"
                                }`}
                              >
                                {item}
                              </button>
                            ))}
                          </div>
                        </FormRow>

                        <FormRow label="创作者类别" alignTop>
                          <div className="flex flex-wrap gap-1.5">
                            {PRESET_CREATOR_CATEGORIES.map((item) => (
                              <button
                                key={item}
                                type="button"
                                onClick={() =>
                                  toggleExtArr("creatorCategories", item)
                                }
                                className={`rounded border px-2.5 py-1 text-xs ${
                                  ext.creatorCategories.includes(item)
                                    ? "border-[#1668E3] bg-[#EFF6FF] font-medium text-[#1668E3]"
                                    : "border-slate-200 bg-white text-slate-600"
                                }`}
                              >
                                {item}
                              </button>
                            ))}
                          </div>
                        </FormRow>

                        <FormRow label="话题互动" alignTop>
                          <div className="flex flex-wrap gap-1.5">
                            {PRESET_HASHTAG_INTERACTIONS.map((tag) => (
                              <button
                                key={tag}
                                type="button"
                                onClick={() =>
                                  toggleExtArr("hashtagInteractions", tag)
                                }
                                className={`rounded border px-2.5 py-1 text-xs ${
                                  ext.hashtagInteractions.includes(tag)
                                    ? "border-[#1668E3] bg-[#EFF6FF] font-medium text-[#1668E3]"
                                    : "border-slate-200 bg-white text-slate-600"
                                }`}
                              >
                                {tag}
                              </button>
                            ))}
                          </div>
                        </FormRow>

                        <FormRow label="Pangle 流量包">
                          <CustomSelect
                            aria-label="Pangle 流量包"
                            size="sm"
                            className="w-60"
                            value={ext.pangleTrafficPackage}
                            onChange={(val) =>
                              updateExt({
                                pangleTrafficPackage:
                                  val as TargetingExtensions["pangleTrafficPackage"],
                              })
                            }
                            options={PRESET_PANGLE_PACKAGES.map((p) => ({
                              value: p.value,
                              label: p.label,
                            }))}
                          />
                        </FormRow>

                        <FormRow label="系统版本">
                          <CustomSelect
                            aria-label="系统版本"
                            size="sm"
                            className="w-48"
                            value={ext.osVersion}
                            onChange={(val) => updateExt({ osVersion: val })}
                            options={PRESET_OS_VERSIONS.map((v) => ({
                              value: v,
                              label: v,
                            }))}
                          />
                        </FormRow>

                        <FormRow label="设备机型" alignTop>
                          <div className="flex flex-wrap gap-1.5">
                            {PRESET_DEVICE_MODELS.map((m) => (
                              <button
                                key={m}
                                type="button"
                                onClick={() => toggleExtArr("deviceModels", m)}
                                className={`rounded border px-2.5 py-1 text-xs ${
                                  ext.deviceModels.includes(m)
                                    ? "border-[#1668E3] bg-[#EFF6FF] font-medium text-[#1668E3]"
                                    : "border-slate-200 bg-white text-slate-600"
                                }`}
                              >
                                {m}
                              </button>
                            ))}
                          </div>
                        </FormRow>

                        <FormRow label="网络环境">
                          <div className="flex flex-wrap gap-1.5">
                            {PRESET_NETWORK_TYPES.map((net) => (
                              <button
                                key={net}
                                type="button"
                                onClick={() => toggleExtArr("networkTypes", net)}
                                className={`rounded border px-2.5 py-1 font-mono text-xs ${
                                  ext.networkTypes.includes(net)
                                    ? "border-[#1668E3] bg-[#EFF6FF] font-medium text-[#1668E3]"
                                    : "border-slate-200 bg-white text-slate-600"
                                }`}
                              >
                                {net}
                              </button>
                            ))}
                          </div>
                        </FormRow>

                        <FormRow label="运营商" alignTop>
                          <div className="flex flex-wrap gap-1.5">
                            {PRESET_CARRIERS.map((car) => (
                              <button
                                key={car}
                                type="button"
                                onClick={() => toggleExtArr("carriers", car)}
                                className={`rounded border px-2.5 py-1 text-xs ${
                                  ext.carriers.includes(car)
                                    ? "border-[#1668E3] bg-[#EFF6FF] font-medium text-[#1668E3]"
                                    : "border-slate-200 bg-white text-slate-600"
                                }`}
                              >
                                {car}
                              </button>
                            ))}
                          </div>
                        </FormRow>

                        <FormRow label="互联网服务提供商">
                          <CustomSelect
                            aria-label="互联网服务提供商"
                            size="sm"
                            className="w-48"
                            value={ext.isp}
                            onChange={(val) => updateExt({ isp: val })}
                            options={PRESET_ISP_OPTIONS.map((v) => ({
                              value: v,
                              label: v,
                            }))}
                          />
                        </FormRow>

                        <FormRow label="设备价格">
                          <div className="flex flex-wrap items-center gap-2">
                            {(
                              [
                                ["all", "不限"],
                                ["custom", "特定区间"],
                              ] as const
                            ).map(([val, label]) => (
                              <button
                                key={val}
                                type="button"
                                onClick={() =>
                                  updateExt({ devicePriceMode: val })
                                }
                                className={`h-7 rounded border px-3 text-xs ${
                                  ext.devicePriceMode === val
                                    ? "border-[#1668E3] bg-[#EFF6FF] font-medium text-[#1668E3]"
                                    : "border-slate-200 bg-white text-slate-600"
                                }`}
                              >
                                {label}
                              </button>
                            ))}
                            {ext.devicePriceMode === "custom" && (
                              <div className="flex items-center gap-1.5 text-xs">
                                <input
                                  type="number"
                                  min={0}
                                  value={ext.devicePriceRange.min}
                                  onChange={(e) =>
                                    updateExt({
                                      devicePriceRange: {
                                        ...ext.devicePriceRange,
                                        min: Math.max(
                                          0,
                                          Number(e.target.value) || 0
                                        ),
                                      },
                                    })
                                  }
                                  className="h-7 w-20 rounded border border-slate-300 bg-white px-2 font-mono text-xs"
                                />
                                <span>-</span>
                                <input
                                  type="number"
                                  min={0}
                                  value={ext.devicePriceRange.max}
                                  onChange={(e) =>
                                    updateExt({
                                      devicePriceRange: {
                                        ...ext.devicePriceRange,
                                        max: Math.max(
                                          0,
                                          Number(e.target.value) || 0
                                        ),
                                      },
                                    })
                                  }
                                  className="h-7 w-20 rounded border border-slate-300 bg-white px-2 font-mono text-xs"
                                />
                                <span className="text-slate-400">USD</span>
                              </div>
                            )}
                          </div>
                        </FormRow>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}
          </section>

          {/* ==================== 7. 出价和预算（每项独立成行 + 批量操作） ==================== */}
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
                    CBO 已开启：广告组预算由系列统一托管，排期与出价保留
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setBatchPrefix("");
                    setBatchModal("biddings");
                  }}
                  className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 transition hover:border-[#1668E3] hover:text-[#1668E3]"
                >
                  <Layers className="h-3 w-3" />
                  批量操作
                </button>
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
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 transition hover:border-[#1668E3] hover:text-[#1668E3]"
                  >
                    <Copy className="h-3 w-3" />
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
                  className="inline-flex h-7 items-center gap-1 rounded-md bg-[#1668E3] px-2.5 text-xs font-medium text-white transition hover:bg-[#0F56C4]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  新增出价和预算
                </button>
              </div>
            </div>

            <div className="mb-4 flex flex-wrap items-center gap-1.5 border-b border-dashed border-slate-200 pb-2.5">
              {draft.biddings.map((tab, idx) => (
                <div
                  key={tab.id}
                  onClick={() => setActiveBiddingIdx(idx)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition ${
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
                      className="inline-flex h-4 w-4 items-center justify-center rounded opacity-75 hover:bg-black/15 hover:opacity-100"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {currentBidding && (
              <div className="space-y-4">
                <FormRow label="出价组名称" required>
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
                    className="h-8 w-full max-w-[380px] rounded-md border border-slate-300 bg-white px-3 text-[12.5px] text-slate-800 outline-none focus:border-[#1668E3]"
                  />
                </FormRow>

                {!isCbo && (
                  <FormRow label="预算" required>
                    <div className="flex flex-wrap items-center gap-2">
                      <CustomSelect
                        aria-label="广告组预算类型"
                        className="w-28"
                        value={currentBidding.budgetType}
                        onChange={(val) =>
                          updateDraft((prev) => ({
                            ...prev,
                            biddings: prev.biddings.map((b, i) =>
                              i === safeBiddingIdx
                                ? {
                                    ...b,
                                    budgetType: val as "daily" | "lifetime",
                                  }
                                : b
                            ),
                          }))
                        }
                        options={[
                          { value: "daily", label: "单日预算" },
                          { value: "lifetime", label: "总预算" },
                        ]}
                      />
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
                        className="h-8 w-36 rounded-md border border-slate-300 bg-white px-3 font-mono text-[13px] text-slate-800 tabular-nums outline-none focus:border-[#1668E3]"
                      />
                      <span className="text-xs text-slate-400">USD</span>
                    </div>
                  </FormRow>
                )}

                <FormRow label="投放排期">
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
                      className="h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-800 outline-none focus:border-[#1668E3]"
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
                      className="h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-800 outline-none focus:border-[#1668E3]"
                    />
                    <span className="text-[11px] text-slate-400">
                      留空表示长期投放
                    </span>
                  </div>
                </FormRow>

                <FormRow label="优化目标">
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
                        className={`h-8 rounded-md border px-3.5 text-xs font-medium transition ${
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
                </FormRow>

                <FormRow label="竞价策略">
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
                        className={`h-8 rounded-md border px-3.5 text-xs font-medium transition ${
                          currentBidding.bidStrategy === st
                            ? "border-[#1668E3] bg-[#EFF6FF] font-semibold text-[#1668E3]"
                            : "border-slate-300 bg-white text-slate-600 hover:border-[#1668E3]"
                        }`}
                      >
                        {st === "cost_cap" ? "成本上限" : "最大投放量"}
                      </button>
                    ))}
                  </div>
                </FormRow>

                <FormRow label="出价金额">
                  <div className="flex items-center gap-2">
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
                      className="h-8 w-32 rounded-md border border-slate-300 bg-white px-3 font-mono text-[13px] text-slate-800 tabular-nums outline-none focus:border-[#1668E3]"
                    />
                    <span className="text-xs text-slate-400">USD</span>
                  </div>
                </FormRow>

                <FormRow label="投放速度">
                  <div className="flex gap-1.5">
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
                        className={`h-8 rounded-md border px-3.5 text-xs font-medium transition ${
                          currentBidding.pacing === pace
                            ? "border-[#1668E3] bg-[#EFF6FF] font-semibold text-[#1668E3]"
                            : "border-slate-300 bg-white text-slate-600 hover:border-[#1668E3]"
                        }`}
                      >
                        {pace === "standard" ? "标准投放" : "加速投放"}
                      </button>
                    ))}
                  </div>
                </FormRow>
              </div>
            )}
          </section>

          {/* ==================== 8. 创意设置 ==================== */}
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

            <div className="space-y-4">
              <FormRow label="智能创意广告">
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
              </FormRow>

              <FormRow label="广告名称" required alignTop>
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
                  className="h-8 w-full rounded-md border border-slate-300 bg-white px-3 text-[12.5px] text-slate-800 outline-none focus:border-[#1668E3]"
                />
                <MacroBar
                  onInsert={(macro) =>
                    updateDraft((prev) => ({
                      ...prev,
                      creativeSettings: {
                        ...prev.creativeSettings,
                        adNameTemplate: `${prev.creativeSettings.adNameTemplate}_${macro}`,
                      },
                    }))
                  }
                />
              </FormRow>

              <FormRow label="Spark Ads">
                <div className="flex gap-1.5">
                  {[
                    [false, "关闭"],
                    [true, "使用 TikTok 账号投放 Spark Ads"],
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
              </FormRow>

              <FormRow label="设置自定义身份">
                <div className="flex flex-wrap items-center gap-2">
                  {[
                    [false, "使用绑定登录账户"],
                    [true, "自定义展示身份"],
                  ].map(([val, label]) => (
                    <button
                      key={String(val)}
                      type="button"
                      onClick={() =>
                        updateDraft((prev) => ({
                          ...prev,
                          creativeSettings: {
                            ...prev.creativeSettings,
                            customIdentityEnabled: Boolean(val),
                          },
                        }))
                      }
                      className={`h-8 rounded-md border px-3.5 text-[12.5px] font-medium transition ${
                        draft.creativeSettings.customIdentityEnabled === val
                          ? "border-[#1668E3] bg-[#EFF6FF] font-semibold text-[#1668E3]"
                          : "border-slate-300 bg-white text-slate-600 hover:border-[#1668E3]"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                  {draft.creativeSettings.customIdentityEnabled && (
                    <input
                      type="text"
                      value={draft.creativeSettings.customIdentityName}
                      onChange={(e) =>
                        updateDraft((prev) => ({
                          ...prev,
                          creativeSettings: {
                            ...prev.creativeSettings,
                            customIdentityName: e.target.value,
                          },
                        }))
                      }
                      placeholder="输入自定义身份名称（如 NovaGlow Official）"
                      className="h-8 min-w-[240px] flex-1 rounded-md border border-slate-300 bg-white px-3 text-[12.5px] text-slate-800 outline-none focus:border-[#1668E3]"
                    />
                  )}
                </div>
              </FormRow>

              <FormRow label="创新互动样式">
                <CustomSelect
                  aria-label="创新互动样式"
                  className="w-full max-w-[380px]"
                  value={draft.creativeSettings.interactiveStyle}
                  onChange={(val) =>
                    updateDraft((prev) => ({
                      ...prev,
                      creativeSettings: {
                        ...prev.creativeSettings,
                        interactiveStyle: val as InteractiveStyle,
                      },
                    }))
                  }
                  options={PRESET_INTERACTIVE_STYLES.map((item) => ({
                    value: item.value,
                    label: item.label,
                  }))}
                />
              </FormRow>
            </div>
          </section>

          {/* ==================== 9. 创意组（每项独立成行 + 批量操作） ==================== */}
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
                <button
                  type="button"
                  onClick={() => {
                    setBatchPrefix("");
                    setBatchModal("creatives");
                  }}
                  className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 transition hover:border-[#1668E3] hover:text-[#1668E3]"
                >
                  <Layers className="h-3 w-3" />
                  批量操作
                </button>

                <CustomSelect
                  aria-label="选择已有创意组"
                  size="sm"
                  className="w-44"
                  value=""
                  onChange={(pkgId) => {
                    const pkg = packages.creatives.find((p) => p.id === pkgId);
                    if (pkg && currentCreative) {
                      importCreativePackage(pkg, currentCreative.id);
                      showToast(`已复制导入创意组「${pkg.name}」`);
                    }
                  }}
                  placeholder={`导入常用创意组 (${packages.creatives.length})`}
                  options={packages.creatives.map((pkg) => ({
                    value: pkg.id,
                    label: pkg.name,
                    description: `${pkg.assetIds.length} 素材 · ${pkg.cta}`,
                  }))}
                />

                {currentCreative && (
                  <>
                    <button
                      type="button"
                      onClick={async () => {
                        await saveCreativeAsPackage(currentCreative);
                        showToast(`已保存「${currentCreative.name}」至常用包`);
                      }}
                      className="h-7 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 transition hover:border-[#1668E3] hover:text-[#1668E3]"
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
                          extensions: structuredClone(currentCreative.extensions),
                        };
                        updateDraft((prev) => ({
                          ...prev,
                          creatives: [...prev.creatives, copy],
                        }));
                        setActiveCreativeIdx(draft.creatives.length);
                      }}
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 transition hover:border-[#1668E3] hover:text-[#1668E3]"
                    >
                      <Copy className="h-3 w-3" />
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
                      extensions: creativeExtensionsSchema.parse({}),
                      sourcePackageId: null,
                    };
                    updateDraft((prev) => ({
                      ...prev,
                      creatives: [...prev.creatives, next],
                    }));
                    setActiveCreativeIdx(draft.creatives.length);
                  }}
                  className="inline-flex h-7 items-center gap-1 rounded-md bg-[#1668E3] px-2.5 text-xs font-medium text-white transition hover:bg-[#0F56C4]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  新增创意组
                </button>
              </div>
            </div>

            <div className="mb-4 flex flex-wrap items-center gap-1.5 border-b border-dashed border-slate-200 pb-2.5">
              {draft.creatives.map((tab, idx) => (
                <div
                  key={tab.id}
                  onClick={() => setActiveCreativeIdx(idx)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition ${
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
                      className="inline-flex h-4 w-4 items-center justify-center rounded opacity-75 hover:bg-black/15 hover:opacity-100"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {currentCreative && (() => {
              const cExt = creativeExtensionsSchema.parse(
                currentCreative.extensions ?? {}
              );
              const updateCreativeExt = (patch: Partial<typeof cExt>) => {
                updateDraft((prev) => ({
                  ...prev,
                  creatives: prev.creatives.map((c, i) =>
                    i === safeCreativeIdx
                      ? {
                          ...c,
                          extensions: {
                            ...creativeExtensionsSchema.parse(
                              c.extensions ?? {}
                            ),
                            ...patch,
                          },
                        }
                      : c
                  ),
                }));
              };

              return (
                <div className="space-y-4">
                  <FormRow label="创意组名称" required>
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
                      className="h-8 w-full max-w-[380px] rounded-md border border-slate-300 bg-white px-3 text-[12.5px] text-slate-800 outline-none focus:border-[#1668E3]"
                    />
                  </FormRow>

                  {(() => {
                    const videoAssets = masterData.mediaAssets.filter(
                      (a) => a.type === "video"
                    );
                    const imageAssets = masterData.mediaAssets.filter(
                      (a) => a.type === "image"
                    );
                    const selectedVideoCount = currentCreative.assetIds.filter(
                      (id) => videoAssets.some((v) => v.id === id)
                    ).length;
                    const selectedImageCount = currentCreative.assetIds.filter(
                      (id) => imageAssets.some((img) => img.id === id)
                    ).length;

                    const toggleAssetSelection = (assetId: string) => {
                      updateDraft((prev) => ({
                        ...prev,
                        creatives: prev.creatives.map((c, i) => {
                          if (i !== safeCreativeIdx) return c;
                          const exists = c.assetIds.includes(assetId);
                          if (!exists && c.assetIds.length >= 50) {
                            showToast("视频、图片总共最多选择 50 个素材");
                            return c;
                          }
                          return {
                            ...c,
                            assetIds: exists
                              ? c.assetIds.filter((id) => id !== assetId)
                              : [...c.assetIds, assetId],
                          };
                        }),
                      }));
                    };

                    const renderAssetGrid = (
                      items: typeof masterData.mediaAssets,
                      emptyHint: string
                    ) =>
                      items.length === 0 ? (
                        <div className="rounded-md border border-dashed border-slate-200 bg-slate-50/50 py-6 text-center text-xs text-slate-400">
                          {emptyHint}
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                          {items.map((asset) => {
                            const selected = currentCreative.assetIds.includes(
                              asset.id
                            );
                            const isCustom = Boolean(asset.userId);
                            return (
                              <div
                                key={asset.id}
                                onClick={() => toggleAssetSelection(asset.id)}
                                className={`cursor-pointer overflow-hidden rounded-md border bg-white text-left transition ${
                                  selected
                                    ? "border-[#1668E3] ring-1 ring-[#1668E3]"
                                    : "border-slate-200 hover:border-slate-300"
                                }`}
                              >
                                <div className="relative h-20 w-full bg-slate-100">
                                  {asset.type === "video" && isCustom ? (
                                    <video
                                      src={asset.fileUrl}
                                      muted
                                      playsInline
                                      preload="metadata"
                                      className="h-full w-full object-cover"
                                    />
                                  ) : (
                                    /* eslint-disable-next-line @next/next/no-img-element */
                                    <img
                                      src={asset.coverUrl}
                                      alt={asset.name}
                                      className="h-full w-full object-cover"
                                    />
                                  )}
                                  <span className="absolute top-1.5 left-1.5 rounded bg-black/60 px-1.5 py-0.5 font-mono text-[10px] font-medium text-white">
                                    {asset.aspectRatio}
                                    {asset.durationSec
                                      ? ` · ${asset.durationSec}s`
                                      : ""}
                                  </span>
                                  {isCustom && (
                                    <button
                                      type="button"
                                      aria-label={`删除自传素材 ${asset.name}`}
                                      onClick={async (e) => {
                                        e.stopPropagation();
                                        try {
                                          await deleteMediaAsset(asset.id);
                                          updateDraft((prev) => ({
                                            ...prev,
                                            creatives: prev.creatives.map(
                                              (c) => ({
                                                ...c,
                                                assetIds: c.assetIds.filter(
                                                  (id) => id !== asset.id
                                                ),
                                              })
                                            ),
                                          }));
                                          showToast(
                                            `已删除自传素材「${asset.name}」`
                                          );
                                        } catch (err) {
                                          showToast(
                                            err instanceof Error
                                              ? err.message
                                              : "删除失败"
                                          );
                                        }
                                      }}
                                      className="absolute top-1.5 right-1.5 rounded bg-black/60 p-1 text-white hover:bg-red-600"
                                    >
                                      <Trash2 className="h-3 w-3" />
                                    </button>
                                  )}
                                </div>
                                <div className="flex items-center justify-between gap-1.5 px-2 py-1.5">
                                  <span className="truncate text-[11.5px] font-medium text-slate-800">
                                    {asset.name}
                                  </span>
                                  <span
                                    className={`inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[3px] border ${
                                      selected
                                        ? "border-[#1668E3] bg-[#1668E3] text-white"
                                        : "border-slate-300 bg-white"
                                    }`}
                                  >
                                    {selected && (
                                      <Check
                                        className="h-2.5 w-2.5"
                                        strokeWidth={3}
                                      />
                                    )}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      );

                    return (
                      <>
                        <div className="rounded-md border border-slate-200/80 bg-slate-50/70 px-3.5 py-2 text-[11.5px] leading-relaxed text-slate-500">
                          <div>
                            视频、图片和轮播图组总共最多上传 50 个，当前已选（
                            <strong className="font-mono text-slate-800 tabular-nums">
                              {currentCreative.assetIds.length} / 50
                            </strong>
                            ）个
                          </div>
                          <div className="mt-0.5 text-slate-400">
                            如果选中的视频宽高比或者分辨率不符合 TikTok 的要求，系统会自动修复，但会默认选第一个封面且需要一些修复时间
                          </div>
                        </div>

                        <FormRow
                          label="视频"
                          required
                          hint={`已选 ${selectedVideoCount} 个`}
                          alignTop
                        >
                          <div className="space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                                <Film className="h-3.5 w-3.5 text-slate-400" />
                                支持 MP4、WebM 格式本地视频（上限 20MB）
                              </span>
                              <div>
                                <input
                                  ref={videoInputRef}
                                  type="file"
                                  accept="video/mp4,video/webm"
                                  className="hidden"
                                  onChange={async (e) => {
                                    const file = e.target.files?.[0];
                                    if (!file) return;
                                    setUploadingVideo(true);
                                    try {
                                      const uploaded = await uploadMediaAsset(
                                        file,
                                        { expectedType: "video" }
                                      );
                                      updateDraft((prev) => ({
                                        ...prev,
                                        creatives: prev.creatives.map((c, i) =>
                                          i === safeCreativeIdx &&
                                          c.assetIds.length < 50
                                            ? {
                                                ...c,
                                                assetIds: [
                                                  ...c.assetIds,
                                                  uploaded.id,
                                                ],
                                              }
                                            : c
                                        ),
                                      }));
                                      showToast(
                                        `视频「${uploaded.name}」已上传并选中`
                                      );
                                    } catch (err) {
                                      showToast(
                                        err instanceof Error
                                          ? err.message
                                          : "视频上传失败"
                                      );
                                    } finally {
                                      setUploadingVideo(false);
                                      if (videoInputRef.current)
                                        videoInputRef.current.value = "";
                                    }
                                  }}
                                />
                                <button
                                  type="button"
                                  disabled={uploadingVideo}
                                  onClick={() => videoInputRef.current?.click()}
                                  className="inline-flex h-7 items-center gap-1 rounded-md border border-[#1668E3] bg-[#EFF6FF] px-2.5 text-xs font-medium text-[#1668E3] transition hover:bg-[#DBEAFE] disabled:opacity-50"
                                >
                                  <UploadCloud className="h-3.5 w-3.5" />
                                  {uploadingVideo ? "上传视频中..." : "添加视频素材"}
                                </button>
                              </div>
                            </div>
                            {renderAssetGrid(
                              videoAssets,
                              "暂无视频素材，请点击「添加视频素材」上传本地视频"
                            )}
                          </div>
                        </FormRow>

                        <FormRow
                          label="图片"
                          hint={`已选 ${selectedImageCount} 个`}
                          alignTop
                        >
                          <div className="space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                                <ImageIcon className="h-3.5 w-3.5 text-slate-400" />
                                支持 JPG、PNG、WebP、SVG 格式本地图片（上限 20MB）
                              </span>
                              <div>
                                <input
                                  ref={imageInputRef}
                                  type="file"
                                  accept="image/jpeg,image/png,image/webp,image/svg+xml"
                                  className="hidden"
                                  onChange={async (e) => {
                                    const file = e.target.files?.[0];
                                    if (!file) return;
                                    setUploadingImage(true);
                                    try {
                                      const uploaded = await uploadMediaAsset(
                                        file,
                                        { expectedType: "image" }
                                      );
                                      updateDraft((prev) => ({
                                        ...prev,
                                        creatives: prev.creatives.map((c, i) =>
                                          i === safeCreativeIdx &&
                                          c.assetIds.length < 50
                                            ? {
                                                ...c,
                                                assetIds: [
                                                  ...c.assetIds,
                                                  uploaded.id,
                                                ],
                                              }
                                            : c
                                        ),
                                      }));
                                      showToast(
                                        `图片「${uploaded.name}」已上传并选中`
                                      );
                                    } catch (err) {
                                      showToast(
                                        err instanceof Error
                                          ? err.message
                                          : "图片上传失败"
                                      );
                                    } finally {
                                      setUploadingImage(false);
                                      if (imageInputRef.current)
                                        imageInputRef.current.value = "";
                                    }
                                  }}
                                />
                                <button
                                  type="button"
                                  disabled={uploadingImage}
                                  onClick={() => imageInputRef.current?.click()}
                                  className="inline-flex h-7 items-center gap-1 rounded-md border border-[#1668E3] bg-[#EFF6FF] px-2.5 text-xs font-medium text-[#1668E3] transition hover:bg-[#DBEAFE] disabled:opacity-50"
                                >
                                  <UploadCloud className="h-3.5 w-3.5" />
                                  {uploadingImage ? "上传图片中..." : "添加图片素材"}
                                </button>
                              </div>
                            </div>
                            {renderAssetGrid(
                              imageAssets,
                              "暂无图片素材，请点击「添加图片素材」上传本地图片"
                            )}
                          </div>
                        </FormRow>
                      </>
                    );
                  })()}

                  <FormRow
                    label="文案设置"
                    required
                    hint={`(${currentCreative.adTexts.length} / 5)`}
                    alignTop
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={currentCreative.adTexts.length >= 5}
                          onClick={() =>
                            updateDraft((prev) => ({
                              ...prev,
                              creatives: prev.creatives.map((c, i) =>
                                i === safeCreativeIdx && c.adTexts.length < 5
                                  ? { ...c, adTexts: [...c.adTexts, ""] }
                                  : c
                              ),
                            }))
                          }
                          className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:border-[#1668E3] hover:text-[#1668E3] disabled:opacity-45"
                        >
                          <Plus className="h-3 w-3" />
                          新增标题
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setBatchTextInput(
                              currentCreative.adTexts.join("\n")
                            );
                            setBatchTextModalOpen(true);
                          }}
                          className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:border-[#1668E3] hover:text-[#1668E3]"
                        >
                          批量添加文案
                        </button>
                        <button
                          type="button"
                          onClick={() => setImportTitleModalOpen(true)}
                          className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:border-[#1668E3] hover:text-[#1668E3]"
                        >
                          <FileText className="h-3 w-3" />
                          选文案 ({packages.titles.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTitlePkgName(`${currentCreative.name}-标题包`);
                            setSaveTitleModalOpen(true);
                          }}
                          className="inline-flex h-7 items-center gap-1 rounded-md border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 text-xs font-medium text-[#1668E3] hover:bg-[#DBEAFE]"
                        >
                          <BookmarkPlus className="h-3 w-3" />
                          保存为标题包
                        </button>
                      </div>

                      <div className="space-y-1.5">
                        {currentCreative.adTexts.map((txt, txtIdx) => (
                          <div key={txtIdx} className="flex items-center gap-2">
                            <span className="w-5 font-mono text-[11px] text-slate-400 tabular-nums">
                              #{txtIdx + 1}
                            </span>
                            <input
                              type="text"
                              value={txt}
                              onChange={(e) =>
                                updateDraft((prev) => ({
                                  ...prev,
                                  creatives: prev.creatives.map((c, i) =>
                                    i === safeCreativeIdx
                                      ? {
                                          ...c,
                                          adTexts: c.adTexts.map((old, ti) =>
                                            ti === txtIdx ? e.target.value : old
                                          ),
                                        }
                                      : c
                                  ),
                                }))
                              }
                              placeholder="输入广告文案（TikTok 建议 ≤100 字，Meta 建议 ≤125 字）"
                              className="h-8 flex-1 rounded-md border border-slate-300 bg-white px-3 text-[12.5px] text-slate-800 outline-none focus:border-[#1668E3]"
                            />
                            <span className="w-14 text-right font-mono text-[11px] text-slate-400 tabular-nums">
                              {txt.length} chars
                            </span>
                            {currentCreative.adTexts.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateDraft((prev) => ({
                                    ...prev,
                                    creatives: prev.creatives.map((c, i) =>
                                      i === safeCreativeIdx
                                        ? {
                                            ...c,
                                            adTexts: c.adTexts.filter(
                                              (_, ti) => ti !== txtIdx
                                            ),
                                          }
                                        : c
                                    ),
                                  }))
                                }
                                className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  </FormRow>

                  <FormRow label="目标页类型">
                    <div className="flex flex-wrap items-center gap-2">
                      <CustomSelect
                        aria-label="落地页类型"
                        className="w-36"
                        value={currentCreative.landingPageType}
                        onChange={(val) =>
                          updateDraft((prev) => ({
                            ...prev,
                            creatives: prev.creatives.map((c, i) =>
                              i === safeCreativeIdx
                                ? {
                                    ...c,
                                    landingPageType: val as "web" | "app_store",
                                  }
                                : c
                            ),
                          }))
                        }
                        options={[
                          { value: "web", label: "独立站网页" },
                          { value: "app_store", label: "应用商店" },
                        ]}
                      />
                      <CustomSelect
                        aria-label="目标页子类型"
                        className="w-48"
                        value={cExt.landingPageSubtype}
                        onChange={(val) =>
                          updateCreativeExt({
                            landingPageSubtype: val as
                              | "website"
                              | "tiktok_instant_page",
                          })
                        }
                        options={[
                          { value: "website", label: "网站 URL" },
                          {
                            value: "tiktok_instant_page",
                            label: "TikTok 即时体验页面",
                          },
                        ]}
                      />
                      <div className="ml-1 flex items-center gap-2">
                        <Switch
                          aria-label="直达链接优先"
                          checked={cExt.deeplinkPriority}
                          onChange={(checked) =>
                            updateCreativeExt({ deeplinkPriority: checked })
                          }
                        />
                        <span className="text-xs text-slate-600">
                          直达链接优先
                        </span>
                      </div>
                    </div>
                  </FormRow>

                  <FormRow label="目标页地址" required>
                    {cExt.landingPageSubtype === "tiktok_instant_page" ? (
                      <CustomSelect
                        aria-label="选择即时体验页"
                        className="w-full max-w-[460px]"
                        value={cExt.instantPageId}
                        onChange={(val) =>
                          updateCreativeExt({ instantPageId: val })
                        }
                        placeholder="请选择 TikTok 即时体验页面"
                        options={PRESET_INSTANT_PAGES.map((p) => ({
                          value: p.value,
                          label: p.label,
                        }))}
                      />
                    ) : (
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
                        className="h-8 w-full max-w-[540px] rounded-md border border-slate-300 bg-white px-3 text-[12.5px] text-slate-800 outline-none focus:border-[#1668E3]"
                      />
                    )}
                  </FormRow>

                  <FormRow label="行动号召 (CTA)">
                    <div className="flex flex-wrap items-center gap-2">
                      <CustomSelect
                        aria-label="CTA 模式"
                        className="w-36"
                        value={cExt.ctaMode}
                        onChange={(val) =>
                          updateCreativeExt({
                            ctaMode: val as "fixed" | "dynamic",
                          })
                        }
                        options={[
                          { value: "fixed", label: "固定行动号召" },
                          { value: "dynamic", label: "动态优选 CTA" },
                        ]}
                      />
                      <CustomSelect
                        aria-label="行动号召 CTA"
                        className="w-32"
                        value={currentCreative.cta}
                        onChange={(val) =>
                          updateDraft((prev) => ({
                            ...prev,
                            creatives: prev.creatives.map((c, i) =>
                              i === safeCreativeIdx
                                ? {
                                    ...c,
                                    cta: val as (typeof CTA_VALUES)[number],
                                  }
                                : c
                            ),
                          }))
                        }
                        options={CTA_VALUES.map((cta) => ({
                          value: cta,
                          label: cta,
                        }))}
                      />
                    </div>
                  </FormRow>

                  <FormRow label="展示监测 URL">
                    <input
                      type="url"
                      value={cExt.impressionTrackingUrl}
                      onChange={(e) =>
                        updateCreativeExt({
                          impressionTrackingUrl: e.target.value,
                        })
                      }
                      placeholder="可选，输入第三方展示监测链接（https://...）"
                      className="h-8 w-full max-w-[540px] rounded-md border border-slate-300 bg-white px-3 text-[12.5px] text-slate-800 outline-none focus:border-[#1668E3]"
                    />
                  </FormRow>

                  <FormRow label="视频自动修复">
                    <div className="flex items-center gap-3">
                      <Switch
                        aria-label="视频宽高比与分辨率自动修复"
                        checked={cExt.autoFixVideo}
                        onChange={(checked) =>
                          updateCreativeExt({ autoFixVideo: checked })
                        }
                      />
                      <span className="text-xs text-slate-600">
                        当素材宽高比或分辨率不符合渠道规范时，自动启用安全裁剪与清晰度补全提示
                      </span>
                    </div>
                  </FormRow>
                </div>
              );
            })()}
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
                    <CustomSelect
                      aria-label="地区组拆分规则"
                      size="sm"
                      value={draft.splitRules.region}
                      onChange={(val) =>
                        updateSplitRule(
                          "region",
                          val as "campaign" | "ad_group"
                        )
                      }
                      options={[
                        {
                          value: "ad_group",
                          label: "按广告组拆分",
                          disabled: !allowedSplits.region.includes("ad_group"),
                        },
                        {
                          value: "campaign",
                          label: "按推广系列拆分",
                          disabled: !allowedSplits.region.includes("campaign"),
                        },
                      ]}
                    />
                  </td>
                </tr>
                <tr>
                  <td className="py-2 font-medium text-slate-800">定向包</td>
                  <td className="py-2 text-center font-mono text-slate-600 tabular-nums">
                    {draft.targetings.length}
                  </td>
                  <td className="py-1.5">
                    <CustomSelect
                      aria-label="定向包拆分规则"
                      size="sm"
                      value={draft.splitRules.targeting}
                      onChange={(val) =>
                        updateSplitRule(
                          "targeting",
                          val as "campaign" | "ad_group"
                        )
                      }
                      options={[
                        {
                          value: "ad_group",
                          label: "按广告组拆分",
                          disabled:
                            !allowedSplits.targeting.includes("ad_group"),
                        },
                        {
                          value: "campaign",
                          label: "按推广系列拆分",
                          disabled:
                            !allowedSplits.targeting.includes("campaign"),
                        },
                      ]}
                    />
                  </td>
                </tr>
                <tr>
                  <td className="py-2 font-medium text-slate-800">出价预算</td>
                  <td className="py-2 text-center font-mono text-slate-600 tabular-nums">
                    {draft.biddings.length}
                  </td>
                  <td className="py-1.5">
                    <CustomSelect
                      aria-label="出价和预算拆分规则"
                      size="sm"
                      value={draft.splitRules.bidding}
                      onChange={(val) =>
                        updateSplitRule(
                          "bidding",
                          val as "campaign" | "ad_group"
                        )
                      }
                      options={[
                        {
                          value: "ad_group",
                          label: "按广告组拆分",
                          disabled: !allowedSplits.bidding.includes("ad_group"),
                        },
                        {
                          value: "campaign",
                          label: "按推广系列拆分",
                          disabled: !allowedSplits.bidding.includes("campaign"),
                        },
                      ]}
                    />
                  </td>
                </tr>
                <tr>
                  <td className="py-2 font-medium text-slate-800">创意组</td>
                  <td className="py-2 text-center font-mono text-slate-600 tabular-nums">
                    {draft.creatives.length}
                  </td>
                  <td className="py-1.5">
                    <CustomSelect
                      aria-label="创意组拆分规则"
                      size="sm"
                      value={draft.splitRules.creative}
                      onChange={(val) =>
                        updateSplitRule(
                          "creative",
                          val as "campaign" | "ad_group" | "ad"
                        )
                      }
                      options={[
                        {
                          value: "ad_group",
                          label: "按广告组拆分",
                          disabled:
                            !allowedSplits.creative.includes("ad_group"),
                        },
                        {
                          value: "ad",
                          label: "按广告拆分 (合并)",
                          disabled: !allowedSplits.creative.includes("ad"),
                        },
                        {
                          value: "campaign",
                          label: "按推广系列拆分",
                          disabled:
                            !allowedSplits.creative.includes("campaign"),
                        },
                      ]}
                    />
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

      {/* 底部 56px 固定全局操作栏 */}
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
            onClick={() => {
              setTemplateName(
                `${draft.basic.objective}批量模板_${new Date().toISOString().slice(5, 10)}`
              );
              setSaveTemplateModalOpen(true);
            }}
            className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 transition hover:border-[#1668E3] hover:text-[#1668E3]"
          >
            <LayoutTemplate className="h-3.5 w-3.5" />
            保存模板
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

      {/* 批量操作弹窗（支持地区组 / 定向包 / 出价和预算 / 创意组） */}
      <Modal
        open={Boolean(batchModal)}
        onClose={() => setBatchModal(null)}
        maxWidthClass="max-w-lg"
      >
        {batchModal && (
          <div className="p-5">
            <h3 className="text-[15px] font-semibold text-slate-900">
              {batchModal === "regions" && "地区组 · 批量操作"}
              {batchModal === "targetings" && "定向包 · 批量操作"}
              {batchModal === "biddings" && "出价和预算 · 批量操作"}
              {batchModal === "creatives" && "创意组 · 批量操作"}
            </h3>

            <div className="mt-4 space-y-3 text-xs">
              <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3">
                <div className="font-medium text-slate-800">
                  1. 批量添加名称前缀
                </div>
                <div className="mt-2 flex gap-2">
                  <input
                    type="text"
                    value={batchPrefix}
                    onChange={(e) => setBatchPrefix(e.target.value)}
                    placeholder="如：Q4黑五_"
                    className="h-8 flex-1 rounded-md border border-slate-300 bg-white px-2.5"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!batchPrefix.trim()) return;
                      const p = batchPrefix.trim();
                      updateDraft((prev) => ({
                        ...prev,
                        [batchModal]: prev[batchModal].map((item) => ({
                          ...item,
                          name: item.name.startsWith(p)
                            ? item.name
                            : `${p}${item.name}`,
                        })),
                      }));
                      setBatchModal(null);
                      showToast(`已为全部页签添加前缀「${p}」`);
                    }}
                    className="h-8 rounded-md bg-[#1668E3] px-3 font-medium text-white hover:bg-[#0F56C4]"
                  >
                    应用前缀
                  </button>
                </div>
              </div>

              {batchModal === "regions" && currentRegion && (
                <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50/70 p-3">
                  <div className="font-medium text-slate-800">
                    2. 快捷批量配置
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        updateDraft((prev) => ({
                          ...prev,
                          regions: prev.regions.map((r) => ({
                            ...r,
                            languages: [...currentRegion.languages],
                          })),
                        }));
                        setBatchModal(null);
                        showToast("已将当前语言同步到全部地区组");
                      }}
                      className="h-7 rounded border border-slate-300 bg-white px-2.5 font-medium text-slate-700 hover:border-[#1668E3] hover:text-[#1668E3]"
                    >
                      将当前语言同步至全部地区组
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const batchAdd: RegionTab[] = [
                          {
                            id: genId("reg"),
                            name: "北美核心区",
                            mode: "include",
                            countries: ["美国 (US)", "加拿大 (CA)"],
                            languages: ["英语"],
                            tags: ["T1核心市场"],
                            sourcePackageId: null,
                          },
                          {
                            id: genId("reg"),
                            name: "西欧重点区",
                            mode: "include",
                            countries: ["英国 (GB)", "德国 (DE)", "法国 (FR)"],
                            languages: ["英语", "德语", "法语"],
                            tags: ["高客单区"],
                            sourcePackageId: null,
                          },
                          {
                            id: genId("reg"),
                            name: "东南亚增长区",
                            mode: "include",
                            countries: ["新加坡 (SG)", "马来西亚 (MY)", "泰国 (TH)"],
                            languages: ["英语"],
                            tags: ["东南亚新兴"],
                            sourcePackageId: null,
                          },
                        ];
                        updateDraft((prev) => ({
                          ...prev,
                          regions: [...prev.regions, ...batchAdd].slice(0, 50),
                        }));
                        setBatchModal(null);
                        showToast("已一键批量追加 3 个常用大区地区组");
                      }}
                      className="h-7 rounded border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 font-medium text-[#1668E3] hover:bg-[#DBEAFE]"
                    >
                      + 批量生成北美/西欧/东南亚 3 个地区组
                    </button>
                  </div>
                </div>
              )}

              {batchModal === "targetings" && currentTargeting && (
                <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50/70 p-3">
                  <div className="font-medium text-slate-800">
                    2. 快捷批量同步
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        updateDraft((prev) => ({
                          ...prev,
                          targetings: prev.targetings.map((t) => ({
                            ...t,
                            gender: currentTargeting.gender,
                            ages: [...currentTargeting.ages],
                            os: currentTargeting.os,
                            spendingPower: currentTargeting.spendingPower,
                          })),
                        }));
                        setBatchModal(null);
                        showToast("已将当前性别/年龄/消费力/OS 同步至全部定向包");
                      }}
                      className="h-7 rounded border border-slate-300 bg-white px-2.5 font-medium text-slate-700 hover:border-[#1668E3] hover:text-[#1668E3]"
                    >
                      同步当前基础人口属性至全部定向包
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        updateDraft((prev) => ({
                          ...prev,
                          targetings: prev.targetings.map((t) => ({
                            ...t,
                            interests: [],
                          })),
                        }));
                        setBatchModal(null);
                        showToast("已清空全部定向包的兴趣分类");
                      }}
                      className="h-7 rounded border border-red-200 bg-red-50 px-2.5 font-medium text-red-700 hover:bg-red-100"
                    >
                      清空全部定向包兴趣分类
                    </button>
                  </div>
                </div>
              )}

              {batchModal === "biddings" && currentBidding && (
                <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50/70 p-3">
                  <div className="font-medium text-slate-800">
                    2. 快捷批量同步
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      updateDraft((prev) => ({
                        ...prev,
                        biddings: prev.biddings.map((b) => ({
                          ...b,
                          budgetType: currentBidding.budgetType,
                          budgetAmount: currentBidding.budgetAmount,
                          bidStrategy: currentBidding.bidStrategy,
                          bidAmount: currentBidding.bidAmount,
                        })),
                      }));
                      setBatchModal(null);
                      showToast("已将当前预算与出价同步至全部出价组");
                    }}
                    className="h-7 rounded border border-slate-300 bg-white px-2.5 font-medium text-slate-700 hover:border-[#1668E3] hover:text-[#1668E3]"
                  >
                    同步当前预算金额与出价至全部出价组
                  </button>
                </div>
              )}

              {batchModal === "creatives" && currentCreative && (
                <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50/70 p-3">
                  <div className="font-medium text-slate-800">
                    2. 快捷批量同步
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      updateDraft((prev) => ({
                        ...prev,
                        creatives: prev.creatives.map((c) => ({
                          ...c,
                          landingPageUrl: currentCreative.landingPageUrl,
                          cta: currentCreative.cta,
                        })),
                      }));
                      setBatchModal(null);
                      showToast("已将当前目标页 URL 与 CTA 同步至全部创意组");
                    }}
                    className="h-7 rounded border border-slate-300 bg-white px-2.5 font-medium text-slate-700 hover:border-[#1668E3] hover:text-[#1668E3]"
                  >
                    同步当前目标页 URL 与 CTA 至全部创意组
                  </button>
                </div>
              )}
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setBatchModal(null)}
                className="h-8 rounded-md border border-slate-300 px-3 text-xs text-slate-700"
              >
                关闭
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* 批量添加文案弹窗 */}
      <Modal
        open={batchTextModalOpen}
        onClose={() => setBatchTextModalOpen(false)}
        maxWidthClass="max-w-lg"
      >
        <div className="p-5">
          <h3 className="text-[15px] font-semibold text-slate-900">
            批量添加广告文案
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            每行一条文案，最多保留 5 条（将替换当前创意组文案列表）
          </p>
          <textarea
            rows={5}
            value={batchTextInput}
            onChange={(e) => setBatchTextInput(e.target.value)}
            className="mt-3 w-full rounded-md border border-slate-300 p-2.5 text-xs outline-none focus:border-[#1668E3]"
          />
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setBatchTextModalOpen(false)}
              className="h-8 rounded-md border border-slate-300 px-3 text-xs text-slate-700"
            >
              取消
            </button>
            <button
              type="button"
              onClick={() => {
                const lines = batchTextInput
                  .split("\n")
                  .map((l) => l.trim())
                  .filter(Boolean)
                  .slice(0, 5);
                if (lines.length > 0) {
                  updateDraft((prev) => ({
                    ...prev,
                    creatives: prev.creatives.map((c, i) =>
                      i === safeCreativeIdx ? { ...c, adTexts: lines } : c
                    ),
                  }));
                }
                setBatchTextModalOpen(false);
              }}
              className="h-8 rounded-md bg-[#1668E3] px-4 text-xs font-medium text-white"
            >
              确认导入
            </button>
          </div>
        </div>
      </Modal>

      {/* 保存为标题包弹窗 */}
      <Modal
        open={saveTitleModalOpen}
        onClose={() => setSaveTitleModalOpen(false)}
        maxWidthClass="max-w-md"
      >
        <div className="p-5">
          <h3 className="text-[15px] font-semibold text-slate-900">
            保存为标题包
          </h3>
          <input
            type="text"
            value={titlePkgName}
            onChange={(e) => setTitlePkgName(e.target.value)}
            placeholder="输入标题包名称"
            className="mt-3 h-8 w-full rounded-md border border-slate-300 px-3 text-xs outline-none focus:border-[#1668E3]"
          />
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSaveTitleModalOpen(false)}
              className="h-8 rounded-md border border-slate-300 px-3 text-xs text-slate-700"
            >
              取消
            </button>
            <button
              type="button"
              onClick={async () => {
                if (!currentCreative || !titlePkgName.trim()) return;
                try {
                  await saveTitleAsPackage(
                    titlePkgName,
                    currentCreative.adTexts
                  );
                  setSaveTitleModalOpen(false);
                  showToast(`已保存标题包「${titlePkgName.trim()}」`);
                } catch (err) {
                  showToast(err instanceof Error ? err.message : "保存失败");
                }
              }}
              className="h-8 rounded-md bg-[#1668E3] px-4 text-xs font-medium text-white"
            >
              保存
            </button>
          </div>
        </div>
      </Modal>

      {/* 选文案（从标题包导入）弹窗 */}
      <Modal
        open={importTitleModalOpen}
        onClose={() => setImportTitleModalOpen(false)}
        maxWidthClass="max-w-lg"
      >
        <div className="p-5">
          <h3 className="text-[15px] font-semibold text-slate-900">
            从标题包选择文案
          </h3>
          {packages.titles.length === 0 ? (
            <div className="mt-4 rounded-md border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
              暂无标题包，请先填写文案后点击「保存为标题包」。
            </div>
          ) : (
            <div className="mt-3 max-h-72 space-y-2 overflow-y-auto">
              {packages.titles.map((tp) => (
                <button
                  key={tp.id}
                  type="button"
                  onClick={() => {
                    updateDraft((prev) => ({
                      ...prev,
                      creatives: prev.creatives.map((c, i) =>
                        i === safeCreativeIdx
                          ? { ...c, adTexts: tp.titles.slice(0, 5) }
                          : c
                      ),
                    }));
                    setImportTitleModalOpen(false);
                    showToast(`已导入标题包「${tp.name}」`);
                  }}
                  className="w-full rounded-md border border-slate-200 p-3 text-left transition hover:border-[#1668E3] hover:bg-[#EFF6FF]/40"
                >
                  <div className="text-xs font-semibold text-slate-900">
                    {tp.name} ({tp.titles.length} 条)
                  </div>
                  <div className="mt-1 truncate text-[11px] text-slate-500">
                    {tp.titles.join(" / ")}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </Modal>

      {/* 保存广告模板弹窗 */}
      <Modal
        open={saveTemplateModalOpen}
        onClose={() => setSaveTemplateModalOpen(false)}
        maxWidthClass="max-w-md"
      >
        <div className="p-5">
          <h3 className="text-[15px] font-semibold text-slate-900">
            保存为广告模板
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            将当前工作台全量配置保存为可复用模板，可在创建入口「选择模版」或「资产管理」中一键套用
          </p>
          <input
            type="text"
            value={templateName}
            onChange={(e) => setTemplateName(e.target.value)}
            placeholder="输入模板名称"
            className="mt-3 h-8 w-full rounded-md border border-slate-300 px-3 text-xs outline-none focus:border-[#1668E3]"
          />
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSaveTemplateModalOpen(false)}
              className="h-8 rounded-md border border-slate-300 px-3 text-xs text-slate-700"
            >
              取消
            </button>
            <button
              type="button"
              onClick={async () => {
                if (!templateName.trim()) return;
                try {
                  await saveAsTemplate(templateName);
                  setSaveTemplateModalOpen(false);
                  showToast(`已保存模板「${templateName.trim()}」`);
                } catch (err) {
                  showToast(err instanceof Error ? err.message : "保存失败");
                }
              }}
              className="h-8 rounded-md bg-[#1668E3] px-4 text-xs font-medium text-white"
            >
              确认保存
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
