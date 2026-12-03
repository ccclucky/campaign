"use client";

import React, { useRef, useState } from "react";
import {
  Check,
  Edit3,
  FileText,
  Film,
  FolderKanban,
  Globe2,
  Image as ImageIcon,
  LayoutTemplate,
  Sparkles,
  Trash2,
  UploadCloud,
  Users,
} from "lucide-react";
import {
  CTA_VALUES,
  PRESET_AGES,
  PRESET_COUNTRIES,
  PRESET_INTERESTS,
  PRESET_LANGUAGES,
  type CtaType,
} from "@/contracts/ad-creator";
import { CustomSelect } from "@/components/ui/Select";
import { Modal } from "@/components/ui/Modal";
import {
  useWorkspaceStore,
  type CreativePackageItem,
  type RegionPackageItem,
  type TargetingPackageItem,
  type TitlePackageItem,
} from "@/store/useWorkspaceStore";

type AssetTab =
  | "regions"
  | "targetings"
  | "creatives"
  | "titles"
  | "templates"
  | "media";

interface AssetLibraryViewProps {
  onBackToEditor: () => void;
}

export function AssetLibraryView({ onBackToEditor }: AssetLibraryViewProps) {
  const [activeTab, setActiveTab] = useState<AssetTab>("regions");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  const packages = useWorkspaceStore((s) => s.packages);
  const templates = useWorkspaceStore((s) => s.templates);
  const masterData = useWorkspaceStore((s) => s.masterData);

  const updateRegionPackage = useWorkspaceStore((s) => s.updateRegionPackage);
  const deleteRegionPackage = useWorkspaceStore((s) => s.deleteRegionPackage);
  const updateTargetingPackage = useWorkspaceStore(
    (s) => s.updateTargetingPackage
  );
  const deleteTargetingPackage = useWorkspaceStore(
    (s) => s.deleteTargetingPackage
  );
  const updateCreativePackage = useWorkspaceStore(
    (s) => s.updateCreativePackage
  );
  const deleteCreativePackage = useWorkspaceStore(
    (s) => s.deleteCreativePackage
  );
  const updateTitlePackage = useWorkspaceStore((s) => s.updateTitlePackage);
  const deleteTitlePackage = useWorkspaceStore((s) => s.deleteTitlePackage);
  const applyTemplate = useWorkspaceStore((s) => s.applyTemplate);
  const deleteTemplate = useWorkspaceStore((s) => s.deleteTemplate);
  const uploadMediaAsset = useWorkspaceStore((s) => s.uploadMediaAsset);
  const deleteMediaAsset = useWorkspaceStore((s) => s.deleteMediaAsset);

  // 编辑弹窗状态
  const [editingRegion, setEditingRegion] = useState<RegionPackageItem | null>(
    null
  );
  const [editingTargeting, setEditingTargeting] =
    useState<TargetingPackageItem | null>(null);
  const [editingCreative, setEditingCreative] =
    useState<CreativePackageItem | null>(null);
  const [editingTitle, setEditingTitle] = useState<TitlePackageItem | null>(
    null
  );

  function notify(msg: string) {
    setErrorMessage(null);
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 2600);
  }

  function notifyError(err: unknown) {
    setStatusMessage(null);
    setErrorMessage(err instanceof Error ? err.message : "操作失败，请稍后重试");
  }

  async function handleFileUpload(
    file: File | undefined,
    expectedType?: "video" | "image"
  ) {
    if (!file) return;
    setUploading(true);
    setErrorMessage(null);
    try {
      const created = await uploadMediaAsset(file, { expectedType });
      notify(`素材「${created.name}」已上传至个人资产库`);
    } catch (err) {
      notifyError(err);
    } finally {
      setUploading(false);
      if (videoInputRef.current) videoInputRef.current.value = "";
      if (imageInputRef.current) imageInputRef.current.value = "";
    }
  }

  const tabs: Array<{
    key: AssetTab;
    label: string;
    count: number;
    icon: React.ReactNode;
  }> = [
    {
      key: "regions",
      label: "地区组常用包",
      count: packages.regions.length,
      icon: <Globe2 className="h-3.5 w-3.5" />,
    },
    {
      key: "targetings",
      label: "定向常用包",
      count: packages.targetings.length,
      icon: <Users className="h-3.5 w-3.5" />,
    },
    {
      key: "creatives",
      label: "创意组常用包",
      count: packages.creatives.length,
      icon: <Sparkles className="h-3.5 w-3.5" />,
    },
    {
      key: "titles",
      label: "标题包",
      count: packages.titles.length,
      icon: <FileText className="h-3.5 w-3.5" />,
    },
    {
      key: "templates",
      label: "广告模板",
      count: templates.length,
      icon: <LayoutTemplate className="h-3.5 w-3.5" />,
    },
    {
      key: "media",
      label: "媒体素材库",
      count: masterData?.mediaAssets.length ?? 0,
      icon: <Film className="h-3.5 w-3.5" />,
    },
  ];

  return (
    <div className="mx-auto max-w-[1520px] px-5 pt-4 pb-14">
      {/* 顶部标题栏 */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-5 py-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#1668E3]">
            <FolderKanban className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="text-[15px] font-semibold text-slate-900">
              个人资产与常用包管理
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              独立维护地区组、定向包、创意组、标题包、广告模板与自传素材；修改或删除常用包不会影响已落库的历史广告快照
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onBackToEditor}
          className="h-8 rounded-md bg-[#1668E3] px-4 text-xs font-medium text-white transition hover:bg-[#0F56C4]"
        >
          返回推广工作台
        </button>
      </div>

      {statusMessage && (
        <div className="mb-3 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs text-emerald-700">
          {statusMessage}
        </div>
      )}
      {errorMessage && (
        <div className="mb-3 rounded-md border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700">
          {errorMessage}
        </div>
      )}

      {/* 分类 Tab 栏 */}
      <div className="mb-4 flex flex-wrap gap-2 rounded-lg border border-slate-200 bg-white p-2 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActiveTab(t.key)}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium transition ${
              activeTab === t.key
                ? "bg-[#EFF6FF] text-[#1668E3]"
                : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
            <span className="rounded-full bg-white/80 px-1.5 py-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
              {t.count}
            </span>
          </button>
        ))}
      </div>

      {/* 地区组常用包 */}
      {activeTab === "regions" && (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {packages.regions.length === 0 ? (
            <div className="col-span-full rounded-lg border border-dashed border-slate-300 bg-white p-12 text-center text-xs text-slate-500">
              暂无地区组常用包。可在工作台「地区和语言」区块点击「存为常用包」保存。
            </div>
          ) : (
            packages.regions.map((pkg) => (
              <div
                key={pkg.id}
                className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-[14px] font-semibold text-slate-900">
                      {pkg.name}
                    </h3>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setEditingRegion({ ...pkg })}
                        className="rounded p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-[#1668E3]"
                        title="编辑地区组"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await deleteRegionPackage(pkg.id);
                            notify(`已删除地区组「${pkg.name}」`);
                          } catch (err) {
                            notifyError(err);
                          }
                        }}
                        className="rounded p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                        title="删除地区组"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {pkg.countries.map((c) => (
                      <span
                        key={c}
                        className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-700"
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                  <div className="mt-2 text-xs text-slate-500">
                    语言：{pkg.languages.join("、")}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 定向常用包 */}
      {activeTab === "targetings" && (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {packages.targetings.length === 0 ? (
            <div className="col-span-full rounded-lg border border-dashed border-slate-300 bg-white p-12 text-center text-xs text-slate-500">
              暂无定向常用包。可在工作台「受众定向」区块点击「存为常用包」保存。
            </div>
          ) : (
            packages.targetings.map((pkg) => (
              <div
                key={pkg.id}
                className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-[14px] font-semibold text-slate-900">
                      {pkg.name}
                    </h3>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setEditingTargeting({ ...pkg })}
                        className="rounded p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-[#1668E3]"
                        title="编辑定向包"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await deleteTargetingPackage(pkg.id);
                            notify(`已删除定向包「${pkg.name}」`);
                          } catch (err) {
                            notifyError(err);
                          }
                        }}
                        className="rounded p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                        title="删除定向包"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-2 space-y-1 text-xs text-slate-600">
                    <div>
                      性别：
                      {pkg.gender === "all"
                        ? "不限"
                        : pkg.gender === "male"
                          ? "男"
                          : "女"}{" "}
                      · 系统：{pkg.os.toUpperCase()}
                    </div>
                    <div>年龄：{pkg.ages.join("、")}</div>
                    {pkg.interests.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {pkg.interests.map((item) => (
                          <span
                            key={item}
                            className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] text-slate-700"
                          >
                            {item}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 创意组常用包 */}
      {activeTab === "creatives" && (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {packages.creatives.length === 0 ? (
            <div className="col-span-full rounded-lg border border-dashed border-slate-300 bg-white p-12 text-center text-xs text-slate-500">
              暂无创意组常用包。可在工作台「广告创意」区块点击「存为常用包」保存。
            </div>
          ) : (
            packages.creatives.map((pkg) => (
              <div
                key={pkg.id}
                className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-[14px] font-semibold text-slate-900">
                      {pkg.name}
                    </h3>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setEditingCreative({ ...pkg })}
                        className="rounded p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-[#1668E3]"
                        title="编辑创意组"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await deleteCreativePackage(pkg.id);
                            notify(`已删除创意组「${pkg.name}」`);
                          } catch (err) {
                            notifyError(err);
                          }
                        }}
                        className="rounded p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                        title="删除创意组"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-2 space-y-1 text-xs text-slate-600">
                    <div>
                      素材 {pkg.assetIds.length} 个 · 文案 {pkg.adTexts.length} 条
                    </div>
                    <div className="truncate text-slate-500">
                      目标页：{pkg.landingPageUrl}
                    </div>
                    <div>CTA：{pkg.cta}</div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 标题包 */}
      {activeTab === "titles" && (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {packages.titles.length === 0 ? (
            <div className="col-span-full rounded-lg border border-dashed border-slate-300 bg-white p-12 text-center text-xs text-slate-500">
              暂无标题包。可在工作台「广告创意 → 文案设置」点击「保存为标题包」沉淀高频文案。
            </div>
          ) : (
            packages.titles.map((pkg) => (
              <div
                key={pkg.id}
                className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-[14px] font-semibold text-slate-900">
                      {pkg.name}
                    </h3>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setEditingTitle({ ...pkg })}
                        className="rounded p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-[#1668E3]"
                        title="编辑标题包"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await deleteTitlePackage(pkg.id);
                            notify(`已删除标题包「${pkg.name}」`);
                          } catch (err) {
                            notifyError(err);
                          }
                        }}
                        className="rounded p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                        title="删除标题包"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <ul className="mt-2.5 space-y-1.5 text-xs text-slate-600">
                    {pkg.titles.map((line, i) => (
                      <li
                        key={i}
                        className="rounded border border-slate-100 bg-slate-50 px-2.5 py-1.5"
                      >
                        {line}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 广告模板 */}
      {activeTab === "templates" && (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {templates.length === 0 ? (
            <div className="col-span-full rounded-lg border border-dashed border-slate-300 bg-white p-12 text-center text-xs text-slate-500">
              暂无广告模板。可在工作台底部操作栏点击「保存模板」将整套批量配置存为可复用模板。
            </div>
          ) : (
            templates.map((tpl) => (
              <div
                key={tpl.id}
                className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-[14px] font-semibold text-slate-900">
                      {tpl.name}
                    </h3>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await deleteTemplate(tpl.id);
                          notify(`已删除模板「${tpl.name}」`);
                        } catch (err) {
                          notifyError(err);
                        }
                      }}
                      className="rounded p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                      title="删除模板"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="mt-2 space-y-1 text-xs text-slate-600">
                    <div>
                      渠道：{tpl.payload.basic.platforms.join(" + ").toUpperCase()} ·
                      目标：{tpl.payload.basic.objective}
                    </div>
                    <div className="font-mono text-[11.5px] text-slate-500 tabular-nums">
                      {tpl.payload.regions.length} 地区 ×{" "}
                      {tpl.payload.targetings.length} 定向 ×{" "}
                      {tpl.payload.biddings.length} 出价 ×{" "}
                      {tpl.payload.creatives.length} 创意
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    applyTemplate(tpl);
                    onBackToEditor();
                  }}
                  className="mt-4 h-8 w-full rounded-md border border-[#1668E3] bg-[#EFF6FF] text-xs font-medium text-[#1668E3] transition hover:bg-[#DBEAFE]"
                >
                  套用此模板并进入工作台
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* 媒体素材库 */}
      {activeTab === "media" && (
        <div className="space-y-4">
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void handleFileUpload(e.dataTransfer.files?.[0]);
            }}
            className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-300 bg-white px-6 py-8 text-center transition hover:border-[#1668E3]"
          >
            <UploadCloud className="h-7 w-7 text-[#1668E3]" />
            <div className="mt-2 text-[13px] font-semibold text-slate-900">
              拖拽图片或视频到此处，或点击选择文件上传
            </div>
            <div className="mt-1 text-xs text-slate-500">
              支持 JPG、PNG、WebP、SVG、MP4、WebM，单文件上限 20MB（本地模式自动持久化至安全存储）
            </div>
            <input
              ref={videoInputRef}
              type="file"
              accept="video/mp4,video/webm"
              className="hidden"
              onChange={(e) => void handleFileUpload(e.target.files?.[0], "video")}
            />
            <input
              ref={imageInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/svg+xml"
              className="hidden"
              onChange={(e) => void handleFileUpload(e.target.files?.[0], "image")}
            />
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                disabled={uploading}
                onClick={() => videoInputRef.current?.click()}
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#1668E3] px-4 text-xs font-medium text-white transition hover:bg-[#0F56C4] disabled:opacity-50"
              >
                <Film className="h-3.5 w-3.5" />
                {uploading ? "上传中..." : "上传本地视频"}
              </button>
              <button
                type="button"
                disabled={uploading}
                onClick={() => imageInputRef.current?.click()}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#1668E3] bg-[#EFF6FF] px-4 text-xs font-medium text-[#1668E3] transition hover:bg-[#DBEAFE] disabled:opacity-50"
              >
                <ImageIcon className="h-3.5 w-3.5" />
                {uploading ? "上传中..." : "上传本地图片"}
              </button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {(masterData?.mediaAssets ?? []).map((asset) => {
              const isCustom = Boolean(asset.userId);
              return (
                <div
                  key={asset.id}
                  className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                >
                  <div className="relative h-36 bg-slate-100">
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
                    <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded bg-slate-900/75 px-2 py-0.5 text-[10.5px] font-medium text-white">
                      {asset.type === "video" ? (
                        <Film className="h-3 w-3" />
                      ) : (
                        <ImageIcon className="h-3 w-3" />
                      )}
                      {asset.aspectRatio}
                    </span>
                    <span
                      className={`absolute top-2 right-2 rounded px-2 py-0.5 text-[10.5px] font-medium ${
                        isCustom
                          ? "bg-[#1668E3] text-white"
                          : "bg-white/90 text-slate-700"
                      }`}
                    >
                      {isCustom ? "个人上传" : "系统预置"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                    <div className="truncate text-xs font-medium text-slate-900">
                      {asset.name}
                    </div>
                    {isCustom && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await deleteMediaAsset(asset.id);
                            notify(`已删除自传素材「${asset.name}」`);
                          } catch (err) {
                            notifyError(err);
                          }
                        }}
                        className="rounded p-1 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                        title="删除自传素材"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 编辑地区组弹窗 */}
      <Modal
        open={Boolean(editingRegion)}
        onClose={() => setEditingRegion(null)}
        maxWidthClass="max-w-lg"
      >
        {editingRegion && (
          <div className="p-5">
            <h3 className="text-[15px] font-semibold text-slate-900">
              编辑地区组常用包
            </h3>
            <div className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-medium text-slate-700">
                  名称
                </label>
                <input
                  value={editingRegion.name}
                  onChange={(e) =>
                    setEditingRegion({ ...editingRegion, name: e.target.value })
                  }
                  className="h-8 w-full rounded-md border border-slate-300 px-3"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-slate-700">
                  国家与地区
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_COUNTRIES.map((c) => {
                    const selected = editingRegion.countries.includes(c);
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => {
                          const next = selected
                            ? editingRegion.countries.filter((x) => x !== c)
                            : [...editingRegion.countries, c];
                          if (next.length > 0) {
                            setEditingRegion({ ...editingRegion, countries: next });
                          }
                        }}
                        className={`rounded border px-2 py-1 text-[11px] ${
                          selected
                            ? "border-[#1668E3] bg-[#EFF6FF] text-[#1668E3]"
                            : "border-slate-200 text-slate-600"
                        }`}
                      >
                        {c}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <label className="mb-1 block font-medium text-slate-700">
                  语言
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_LANGUAGES.map((lang) => {
                    const selected = editingRegion.languages.includes(lang);
                    return (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => {
                          const next = selected
                            ? editingRegion.languages.filter((x) => x !== lang)
                            : [...editingRegion.languages, lang];
                          if (next.length > 0) {
                            setEditingRegion({ ...editingRegion, languages: next });
                          }
                        }}
                        className={`rounded border px-2 py-1 text-[11px] ${
                          selected
                            ? "border-[#1668E3] bg-[#EFF6FF] text-[#1668E3]"
                            : "border-slate-200 text-slate-600"
                        }`}
                      >
                        {lang}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingRegion(null)}
                className="h-8 rounded-md border border-slate-300 px-3 text-xs text-slate-700"
              >
                取消
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await updateRegionPackage(editingRegion.id, {
                      name: editingRegion.name,
                      countries: editingRegion.countries,
                      languages: editingRegion.languages,
                    });
                    setEditingRegion(null);
                    notify("地区组常用包已更新");
                  } catch (err) {
                    notifyError(err);
                  }
                }}
                className="inline-flex h-8 items-center gap-1 rounded-md bg-[#1668E3] px-4 text-xs font-medium text-white"
              >
                <Check className="h-3.5 w-3.5" /> 保存修改
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* 编辑定向包弹窗 */}
      <Modal
        open={Boolean(editingTargeting)}
        onClose={() => setEditingTargeting(null)}
        maxWidthClass="max-w-lg"
      >
        {editingTargeting && (
          <div className="p-5">
            <h3 className="text-[15px] font-semibold text-slate-900">
              编辑定向常用包
            </h3>
            <div className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-medium text-slate-700">
                  名称
                </label>
                <input
                  value={editingTargeting.name}
                  onChange={(e) =>
                    setEditingTargeting({
                      ...editingTargeting,
                      name: e.target.value,
                    })
                  }
                  className="h-8 w-full rounded-md border border-slate-300 px-3"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-medium text-slate-700">
                    性别
                  </label>
                  <CustomSelect
                    value={editingTargeting.gender}
                    onChange={(val) =>
                      setEditingTargeting({
                        ...editingTargeting,
                        gender: val as "all" | "male" | "female",
                      })
                    }
                    options={[
                      { value: "all", label: "不限" },
                      { value: "female", label: "女性" },
                      { value: "male", label: "男性" },
                    ]}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-700">
                    操作系统
                  </label>
                  <CustomSelect
                    value={editingTargeting.os}
                    onChange={(val) =>
                      setEditingTargeting({
                        ...editingTargeting,
                        os: val as "all" | "ios" | "android",
                      })
                    }
                    options={[
                      { value: "all", label: "不限" },
                      { value: "ios", label: "iOS" },
                      { value: "android", label: "Android" },
                    ]}
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-medium text-slate-700">
                  年龄段
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_AGES.map((age) => {
                    const selected = editingTargeting.ages.includes(age);
                    return (
                      <button
                        key={age}
                        type="button"
                        onClick={() => {
                          const next = selected
                            ? editingTargeting.ages.filter((x) => x !== age)
                            : [...editingTargeting.ages, age];
                          if (next.length > 0) {
                            setEditingTargeting({ ...editingTargeting, ages: next });
                          }
                        }}
                        className={`rounded border px-2 py-1 text-[11px] ${
                          selected
                            ? "border-[#1668E3] bg-[#EFF6FF] text-[#1668E3]"
                            : "border-slate-200 text-slate-600"
                        }`}
                      >
                        {age}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <label className="mb-1 block font-medium text-slate-700">
                  兴趣分类
                </label>
                <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto">
                  {PRESET_INTERESTS.map((interest) => {
                    const selected =
                      editingTargeting.interests.includes(interest);
                    return (
                      <button
                        key={interest}
                        type="button"
                        onClick={() => {
                          const next = selected
                            ? editingTargeting.interests.filter(
                                (x) => x !== interest
                              )
                            : [...editingTargeting.interests, interest];
                          setEditingTargeting({
                            ...editingTargeting,
                            interests: next,
                          });
                        }}
                        className={`rounded border px-2 py-1 text-[11px] ${
                          selected
                            ? "border-[#1668E3] bg-[#EFF6FF] text-[#1668E3]"
                            : "border-slate-200 text-slate-600"
                        }`}
                      >
                        {interest}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingTargeting(null)}
                className="h-8 rounded-md border border-slate-300 px-3 text-xs text-slate-700"
              >
                取消
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await updateTargetingPackage(editingTargeting.id, {
                      name: editingTargeting.name,
                      gender: editingTargeting.gender,
                      ages: editingTargeting.ages,
                      os: editingTargeting.os,
                      interests: editingTargeting.interests,
                    });
                    setEditingTargeting(null);
                    notify("定向常用包已更新");
                  } catch (err) {
                    notifyError(err);
                  }
                }}
                className="inline-flex h-8 items-center gap-1 rounded-md bg-[#1668E3] px-4 text-xs font-medium text-white"
              >
                <Check className="h-3.5 w-3.5" /> 保存修改
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* 编辑创意组弹窗 */}
      <Modal
        open={Boolean(editingCreative)}
        onClose={() => setEditingCreative(null)}
        maxWidthClass="max-w-lg"
      >
        {editingCreative && (
          <div className="p-5">
            <h3 className="text-[15px] font-semibold text-slate-900">
              编辑创意组常用包
            </h3>
            <div className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-medium text-slate-700">
                  名称
                </label>
                <input
                  value={editingCreative.name}
                  onChange={(e) =>
                    setEditingCreative({
                      ...editingCreative,
                      name: e.target.value,
                    })
                  }
                  className="h-8 w-full rounded-md border border-slate-300 px-3"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-slate-700">
                  目标页 URL
                </label>
                <input
                  value={editingCreative.landingPageUrl}
                  onChange={(e) =>
                    setEditingCreative({
                      ...editingCreative,
                      landingPageUrl: e.target.value,
                    })
                  }
                  className="h-8 w-full rounded-md border border-slate-300 px-3"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-slate-700">
                  行动号召 (CTA)
                </label>
                <CustomSelect
                  value={editingCreative.cta}
                  onChange={(val) =>
                    setEditingCreative({
                      ...editingCreative,
                      cta: val as CtaType,
                    })
                  }
                  options={CTA_VALUES.map((c) => ({ value: c, label: c }))}
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-slate-700">
                  广告文案（每行一条，最多 5 条）
                </label>
                <textarea
                  rows={4}
                  value={editingCreative.adTexts.join("\n")}
                  onChange={(e) =>
                    setEditingCreative({
                      ...editingCreative,
                      adTexts: e.target.value.split("\n").slice(0, 5),
                    })
                  }
                  className="w-full rounded-md border border-slate-300 p-2.5"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingCreative(null)}
                className="h-8 rounded-md border border-slate-300 px-3 text-xs text-slate-700"
              >
                取消
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await updateCreativePackage(editingCreative.id, {
                      name: editingCreative.name,
                      landingPageUrl: editingCreative.landingPageUrl,
                      cta: editingCreative.cta,
                      adTexts: editingCreative.adTexts
                        .map((s) => s.trim())
                        .filter(Boolean),
                    });
                    setEditingCreative(null);
                    notify("创意组常用包已更新");
                  } catch (err) {
                    notifyError(err);
                  }
                }}
                className="inline-flex h-8 items-center gap-1 rounded-md bg-[#1668E3] px-4 text-xs font-medium text-white"
              >
                <Check className="h-3.5 w-3.5" /> 保存修改
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* 编辑标题包弹窗 */}
      <Modal
        open={Boolean(editingTitle)}
        onClose={() => setEditingTitle(null)}
        maxWidthClass="max-w-lg"
      >
        {editingTitle && (
          <div className="p-5">
            <h3 className="text-[15px] font-semibold text-slate-900">
              编辑标题包
            </h3>
            <div className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-medium text-slate-700">
                  标题包名称
                </label>
                <input
                  value={editingTitle.name}
                  onChange={(e) =>
                    setEditingTitle({ ...editingTitle, name: e.target.value })
                  }
                  className="h-8 w-full rounded-md border border-slate-300 px-3"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-slate-700">
                  文案列表（每行一条）
                </label>
                <textarea
                  rows={5}
                  value={editingTitle.titles.join("\n")}
                  onChange={(e) =>
                    setEditingTitle({
                      ...editingTitle,
                      titles: e.target.value.split("\n"),
                    })
                  }
                  className="w-full rounded-md border border-slate-300 p-2.5"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingTitle(null)}
                className="h-8 rounded-md border border-slate-300 px-3 text-xs text-slate-700"
              >
                取消
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await updateTitlePackage(editingTitle.id, {
                      name: editingTitle.name,
                      titles: editingTitle.titles
                        .map((t) => t.trim())
                        .filter(Boolean),
                    });
                    setEditingTitle(null);
                    notify("标题包已更新");
                  } catch (err) {
                    notifyError(err);
                  }
                }}
                className="inline-flex h-8 items-center gap-1 rounded-md bg-[#1668E3] px-4 text-xs font-medium text-white"
              >
                <Check className="h-3.5 w-3.5" /> 保存修改
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
