import { useState } from "react";
import type { WorkspaceInitResponse } from "@/api/generated/schema";
import { AssetUploadCard } from "./AssetUploadCard";
import { RegionGroupPanel } from "./RegionGroupPanel";

type AssetTab = "regions" | "media" | "packages";

interface AssetLibraryPageProps {
  workspace: WorkspaceInitResponse;
}

export function AssetLibraryPage({ workspace }: AssetLibraryPageProps) {
  const [activeTab, setActiveTab] = useState<AssetTab>("regions");
  const { packages, templates, masterData } = workspace;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">个人资产库</h2>
          <p className="text-xs text-slate-500">
            统一管理地区组常用包、定向包、创意组、标题包、广告模板与媒体素材。
          </p>
        </div>

        <div className="flex gap-2">
          <TabButton
            active={activeTab === "regions"}
            onClick={() => setActiveTab("regions")}
            label={`地区组 (${packages.regions.length})`}
          />
          <TabButton
            active={activeTab === "media"}
            onClick={() => setActiveTab("media")}
            label={`媒体素材 (${masterData.mediaAssets.length})`}
          />
          <TabButton
            active={activeTab === "packages"}
            onClick={() => setActiveTab("packages")}
            label={`其他资产包 (${packages.targetings.length + packages.creatives.length + packages.titles.length})`}
          />
        </div>
      </div>

      {activeTab === "regions" && (
        <RegionGroupPanel regions={packages.regions} />
      )}

      {activeTab === "media" && (
        <AssetUploadCard assets={masterData.mediaAssets} />
      )}

      {activeTab === "packages" && (
        <section className="grid gap-4 md:grid-cols-2">
          <SummaryCard
            title="定向包"
            items={packages.targetings.map(
              (item) => `${item.name}（${item.gender} · ${item.os}）`
            )}
          />
          <SummaryCard
            title="创意组"
            items={packages.creatives.map(
              (item) => `${item.name}（${item.assetIds.length} 个素材）`
            )}
          />
          <SummaryCard
            title="标题包"
            items={packages.titles.map(
              (item) => `${item.name}（${item.titles.length} 条文案）`
            )}
          />
          <SummaryCard
            title="广告模板"
            items={templates.map((item) => item.name)}
          />
        </section>
      )}
    </div>
  );
}

function TabButton({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
        active
          ? "bg-[#EFF6FF] text-[#1668E3]"
          : "bg-slate-100 text-slate-700 hover:bg-slate-200"
      }`}
    >
      {label}
    </button>
  );
}

function SummaryCard({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <h3 className="text-sm font-semibold text-slate-900">
        {title}（{items.length}）
      </h3>
      {items.length === 0 ? (
        <p className="mt-2 text-xs text-slate-400">暂无数据</p>
      ) : (
        <ul className="mt-2 space-y-1 text-xs text-slate-600">
          {items.map((text, idx) => (
            <li key={`${title}-${idx}`} className="truncate">
              · {text}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
