import type { WorkspaceInitResponse } from "@/api/generated/schema";
import { useWorkspaceStore } from "./useDraftAutosave";

interface CreativeSectionCardProps {
  creatives: WorkspaceInitResponse["packages"]["creatives"];
  titles: WorkspaceInitResponse["packages"]["titles"];
  mediaCount: number;
}

export function CreativeSectionCard({
  creatives,
  titles,
  mediaCount,
}: CreativeSectionCardProps) {
  const { payload, updatePayload } = useWorkspaceStore();
  if (!payload) {
    return null;
  }

  function importCreativePackage(packageId: string) {
    const pkg = creatives.find((c) => c.id === packageId);
    if (!pkg) {
      return;
    }
    updatePayload((prev) => ({
      ...prev,
      creatives: [
        ...prev.creatives,
        {
          id: `cre_${Date.now()}`,
          name: pkg.name,
          assetIds: [...pkg.assetIds],
          adTexts: [...pkg.adTexts],
          landingPageType: pkg.landingPageType as "web" | "app_store",
          landingPageUrl: pkg.landingPageUrl,
          cta: pkg.cta,
          extensions: pkg.extensions
            ? structuredClone(pkg.extensions)
            : undefined,
          sourcePackageId: pkg.id,
        },
      ],
    }));
  }

  function applyTitlePackage(creativeId: string, titlePkgId: string) {
    const titlePkg = titles.find((t) => t.id === titlePkgId);
    if (!titlePkg) {
      return;
    }
    updatePayload((prev) => ({
      ...prev,
      creatives: prev.creatives.map((c) =>
        c.id === creativeId
          ? { ...c, adTexts: [...titlePkg.titles].slice(0, 5) }
          : c
      ),
    }));
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-700">
          9. 创意组页签（{payload.creatives.length} · 可用素材 {mediaCount}）
        </span>
        <select
          aria-label="导入创意组"
          value=""
          onChange={(e) => {
            if (e.target.value) {
              importCreativePackage(e.target.value);
            }
          }}
          className="rounded border border-slate-300 px-2 py-1 text-xs"
        >
          <option value="">+ 导入创意组...</option>
          {creatives.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-2">
        {payload.creatives.map((cre) => (
          <div
            key={cre.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
          >
            <div className="min-w-0">
              <div className="font-medium text-slate-900">{cre.name}</div>
              <div className="truncate text-slate-500">
                {cre.adTexts[0] || "暂无文案"} · {cre.landingPageUrl}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {titles.length > 0 && (
                <select
                  aria-label={`为 ${cre.name} 选文案`}
                  value=""
                  onChange={(e) => {
                    if (e.target.value) {
                      applyTitlePackage(cre.id, e.target.value);
                    }
                  }}
                  className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                >
                  <option value="">选文案...</option>
                  {titles.map((tp) => (
                    <option key={tp.id} value={tp.id}>
                      {tp.name}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={() =>
                  updatePayload((prev) => ({
                    ...prev,
                    creatives: prev.creatives.filter(
                      (item) => item.id !== cre.id
                    ),
                  }))
                }
                className="text-rose-600 hover:underline"
              >
                移除
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
