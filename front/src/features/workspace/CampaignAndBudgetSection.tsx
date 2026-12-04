import { useWorkspaceStore } from "./useDraftAutosave";

const CAMPAIGN_MACROS = [
  "{推广目标}",
  "{日期}",
  "{序号}",
  "{地区组}",
  "{版位}",
] as const;

export function CampaignAndBudgetSection() {
  const { payload, updatePayload } = useWorkspaceStore();
  if (!payload) {
    return null;
  }

  const isAppend = payload.entry.mode === "append";
  const effectiveBudgetMode =
    isAppend && payload.entry.targetCampaignSnapshot
      ? payload.entry.targetCampaignSnapshot.budgetMode
      : payload.campaign.budgetMode;

  function appendMacro(macro: string) {
    updatePayload((prev) => ({
      ...prev,
      campaign: {
        ...prev.campaign,
        nameTemplate: `${prev.campaign.nameTemplate}_${macro}`,
      },
    }));
  }

  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="text-sm font-semibold text-slate-900">
        3–4. 推广系列预算（CBO / ABO）与命名宏设置
      </h3>

      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-1.5 text-xs">
          <span className="font-medium text-slate-700">推广系列命名模板</span>
          <input
            type="text"
            disabled={isAppend}
            value={payload.campaign.nameTemplate}
            onChange={(e) =>
              updatePayload((prev) => ({
                ...prev,
                campaign: { ...prev.campaign, nameTemplate: e.target.value },
              }))
            }
            className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm disabled:bg-slate-100"
          />
          {!isAppend && (
            <div className="flex flex-wrap gap-1 pt-1">
              {CAMPAIGN_MACROS.map((macro) => (
                <button
                  key={macro}
                  type="button"
                  onClick={() => appendMacro(macro)}
                  className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] text-slate-600 hover:bg-slate-100"
                >
                  +{macro}
                </button>
              ))}
            </div>
          )}
        </div>

        <label className="block space-y-1.5 text-xs">
          <span className="font-medium text-slate-700">广告组命名模板</span>
          <input
            type="text"
            value={payload.delivery.adGroupNameTemplate}
            onChange={(e) =>
              updatePayload((prev) => ({
                ...prev,
                delivery: {
                  ...prev.delivery,
                  adGroupNameTemplate: e.target.value,
                },
              }))
            }
            className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
          />
        </label>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <label className="block space-y-1 text-xs">
          <span className="font-medium text-slate-700">预算分配模式</span>
          <select
            disabled={isAppend}
            value={effectiveBudgetMode}
            onChange={(e) => {
              const budgetMode = e.target.value as "abo" | "cbo";
              updatePayload((prev) => ({
                ...prev,
                campaign: { ...prev.campaign, budgetMode },
                splitRules:
                  budgetMode === "cbo" && prev.splitRules.bidding === "campaign"
                    ? { ...prev.splitRules, bidding: "ad_group" }
                    : prev.splitRules,
              }));
            }}
            className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm disabled:bg-slate-100"
          >
            <option value="abo">ABO（广告组独立预算）</option>
            <option value="cbo">CBO（推广系列预算优化）</option>
          </select>
        </label>

        {effectiveBudgetMode === "cbo" && (
          <>
            <label className="block space-y-1 text-xs">
              <span className="font-medium text-slate-700">CBO 预算周期</span>
              <select
                disabled={isAppend}
                value={payload.campaign.cboBudgetType}
                onChange={(e) =>
                  updatePayload((prev) => ({
                    ...prev,
                    campaign: {
                      ...prev.campaign,
                      cboBudgetType: e.target.value as "daily" | "lifetime",
                    },
                  }))
                }
                className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm disabled:bg-slate-100"
              >
                <option value="daily">日预算</option>
                <option value="lifetime">总预算</option>
              </select>
            </label>

            <label className="block space-y-1 text-xs">
              <span className="font-medium text-slate-700">
                CBO 预算金额 (USD)
              </span>
              <input
                type="number"
                min={20}
                disabled={isAppend}
                value={payload.campaign.cboBudgetAmount}
                onChange={(e) =>
                  updatePayload((prev) => ({
                    ...prev,
                    campaign: {
                      ...prev.campaign,
                      cboBudgetAmount: Number(e.target.value) || 20,
                    },
                  }))
                }
                className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm disabled:bg-slate-100"
              />
            </label>
          </>
        )}
      </div>
    </section>
  );
}
