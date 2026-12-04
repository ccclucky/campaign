import type { WorkspaceInitResponse } from "@/api/generated/schema";
import { CreativeSectionCard } from "./CreativeSectionCard";
import { useWorkspaceStore } from "./useDraftAutosave";

interface PackageBuilderSectionProps {
  packages: WorkspaceInitResponse["packages"];
  mediaAssets: WorkspaceInitResponse["masterData"]["mediaAssets"];
}

export function PackageBuilderSection({
  packages,
  mediaAssets,
}: PackageBuilderSectionProps) {
  const { payload, updatePayload } = useWorkspaceStore();
  if (!payload) {
    return null;
  }

  function importRegionPackage(packageId: string) {
    const pkg = packages.regions.find((r) => r.id === packageId);
    if (!pkg) {
      return;
    }
    updatePayload((prev) => ({
      ...prev,
      regions: [
        ...prev.regions,
        {
          id: `reg_${Date.now()}`,
          name: pkg.name,
          mode: "include",
          countries: [...pkg.countries],
          languages: [...pkg.languages],
          tags: [],
          sourcePackageId: pkg.id,
        },
      ],
    }));
  }

  function importTargetingPackage(packageId: string) {
    const pkg = packages.targetings.find((t) => t.id === packageId);
    if (!pkg) {
      return;
    }
    updatePayload((prev) => ({
      ...prev,
      targetings: [
        ...prev.targetings,
        {
          id: `tgt_${Date.now()}`,
          name: pkg.name,
          gender: pkg.gender as "all" | "male" | "female",
          ages: [...pkg.ages],
          os: pkg.os as "all" | "ios" | "android",
          spendingPower: pkg.spendingPower as "all" | "high",
          interests: [...pkg.interests],
          extensions: pkg.extensions
            ? structuredClone(pkg.extensions)
            : undefined,
          sourcePackageId: pkg.id,
        },
      ],
    }));
  }

  return (
    <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="text-sm font-semibold text-slate-900">
        5–9. 常用包积木池（Copy-on-Load）、版位与出价
      </h3>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-700">
            5. 地区组页签（{payload.regions.length}）
          </span>
          <select
            aria-label="导入地区组常用包"
            value=""
            onChange={(e) => {
              if (e.target.value) {
                importRegionPackage(e.target.value);
              }
            }}
            className="rounded border border-slate-300 px-2 py-1 text-xs"
          >
            <option value="">+ 从资产库导入地区组...</option>
            {packages.regions.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {payload.regions.map((reg) => (
            <div
              key={reg.id}
              className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
            >
              <input
                type="text"
                aria-label={`地区组名称 ${reg.name}`}
                value={reg.name}
                onChange={(e) =>
                  updatePayload((prev) => ({
                    ...prev,
                    regions: prev.regions.map((item) =>
                      item.id === reg.id
                        ? { ...item, name: e.target.value }
                        : item
                    ),
                  }))
                }
                className="w-36 rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-900"
              />
              <button
                type="button"
                onClick={() =>
                  updatePayload((prev) => ({
                    ...prev,
                    regions: prev.regions.filter((item) => item.id !== reg.id),
                  }))
                }
                className="text-rose-600 hover:underline"
              >
                移除
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <label className="block space-y-1 text-xs">
          <span className="font-medium text-slate-700">6. 投放版位</span>
          <select
            value={payload.placement.type}
            onChange={(e) =>
              updatePayload((prev) => ({
                ...prev,
                placement: {
                  ...prev.placement,
                  type: e.target.value as
                    | "auto"
                    | "tiktok_only"
                    | "tiktok_pangle",
                },
              }))
            }
            className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm"
          >
            <option value="auto">自动版位</option>
            <option value="tiktok_only">TikTok 主站</option>
            <option value="tiktok_pangle">TikTok + Pangle</option>
          </select>
        </label>

        <div className="space-y-1 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-medium text-slate-700">
              7. 定向包页签（{payload.targetings.length}）
            </span>
            <select
              aria-label="导入定向包"
              value=""
              onChange={(e) => {
                if (e.target.value) {
                  importTargetingPackage(e.target.value);
                }
              }}
              className="rounded border border-slate-300 px-2 py-1 text-xs"
            >
              <option value="">+ 导入定向包...</option>
              {packages.targetings.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {payload.targetings.map((tgt) => (
              <span
                key={tgt.id}
                className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-xs"
              >
                {tgt.name}
                <button
                  type="button"
                  onClick={() =>
                    updatePayload((prev) => ({
                      ...prev,
                      targetings: prev.targetings.filter(
                        (item) => item.id !== tgt.id
                      ),
                    }))
                  }
                  className="text-rose-600"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <div className="text-xs font-medium text-slate-700">
          8. 出价和预算页签（{payload.biddings.length}）
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {payload.biddings.map((bid) => (
            <div
              key={bid.id}
              className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
            >
              <span>
                {bid.name} · ${bid.budgetAmount}/{bid.budgetType}
              </span>
              <span className="text-slate-500">{bid.optimizationGoal}</span>
            </div>
          ))}
        </div>
      </div>

      <CreativeSectionCard
        creatives={packages.creatives}
        titles={packages.titles}
        mediaCount={mediaAssets.length}
      />
    </section>
  );
}
