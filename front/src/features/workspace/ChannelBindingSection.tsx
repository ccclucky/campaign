import type {
  CampaignSummaryDto,
  WorkspaceInitResponse,
} from "@/api/generated/schema";
import { useWorkspaceStore } from "./useDraftAutosave";

interface ChannelBindingSectionProps {
  masterData: WorkspaceInitResponse["masterData"];
  existingCampaigns: CampaignSummaryDto[];
}

const OBJECTIVES = ["应用推广", "访问量", "销量", "线索收集"] as const;

export function ChannelBindingSection({
  masterData,
  existingCampaigns,
}: ChannelBindingSectionProps) {
  const { payload, updatePayload } = useWorkspaceStore();
  if (!payload) {
    return null;
  }

  const isAppend = payload.entry.mode === "append";

  function togglePlatform(platform: "tiktok" | "meta") {
    updatePayload((prev) => {
      const exists = prev.basic.platforms.includes(platform);
      const next = exists
        ? prev.basic.platforms.filter((p) => p !== platform)
        : [...prev.basic.platforms, platform];
      if (next.length === 0) {
        return prev;
      }
      return {
        ...prev,
        basic: { ...prev.basic, platforms: next },
      };
    });
  }

  function handleSelectExistingCampaign(campaignId: string) {
    const found = existingCampaigns.find((c) => c.id === campaignId) ?? null;
    updatePayload((prev) => ({
      ...prev,
      entry: {
        ...prev.entry,
        targetCampaignId: found ? found.id : null,
        targetCampaignSnapshot: found,
      },
      splitRules: found
        ? {
            region: "ad_group",
            targeting: "ad_group",
            bidding: "ad_group",
            creative:
              prev.splitRules.creative === "campaign"
                ? "ad_group"
                : prev.splitRules.creative,
          }
        : prev.splitRules,
    }));
  }

  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="text-sm font-semibold text-slate-900">
        1–2. 创建入口、目标渠道与主体绑定
      </h3>

      <div className="grid gap-3 md:grid-cols-3">
        <label className="block space-y-1 text-xs">
          <span className="font-medium text-slate-700">创建模式</span>
          <select
            value={payload.entry.mode}
            onChange={(e) => {
              const mode = e.target.value as "create" | "append";
              updatePayload((prev) => ({
                ...prev,
                entry: {
                  ...prev.entry,
                  mode,
                  targetCampaignId:
                    mode === "create" ? null : prev.entry.targetCampaignId,
                  targetCampaignSnapshot:
                    mode === "create"
                      ? null
                      : prev.entry.targetCampaignSnapshot,
                },
              }));
            }}
            className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
          >
            <option value="create">新建推广系列 (Create)</option>
            <option value="append">追加已有推广系列 (Append)</option>
          </select>
        </label>

        {isAppend ? (
          <label className="block space-y-1 text-xs md:col-span-2">
            <span className="font-medium text-slate-700">
              目标推广系列（锁定推广目标与预算模式）
            </span>
            <select
              value={payload.entry.targetCampaignId ?? ""}
              onChange={(e) => handleSelectExistingCampaign(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
            >
              <option value="">请选择已有推广系列...</option>
              {existingCampaigns.map((cmp) => (
                <option key={cmp.id} value={cmp.id}>
                  {cmp.name}（{cmp.objective} · {cmp.budgetMode.toUpperCase()}）
                </option>
              ))}
            </select>
          </label>
        ) : (
          <>
            <label className="block space-y-1 text-xs">
              <span className="font-medium text-slate-700">推广目标</span>
              <select
                value={payload.basic.objective}
                onChange={(e) =>
                  updatePayload((prev) => ({
                    ...prev,
                    basic: { ...prev.basic, objective: e.target.value },
                  }))
                }
                className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
              >
                {OBJECTIVES.map((obj) => (
                  <option key={obj} value={obj}>
                    {obj}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1 text-xs">
              <span className="font-medium text-slate-700">XMP 产品</span>
              <select
                value={payload.basic.productId}
                onChange={(e) =>
                  updatePayload((prev) => ({
                    ...prev,
                    basic: { ...prev.basic, productId: e.target.value },
                  }))
                }
                className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
              >
                {masterData.products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.category})
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
      </div>

      <div className="space-y-2">
        <div className="text-xs font-medium text-slate-700">目标投放渠道</div>
        <div className="flex gap-3">
          {(["tiktok", "meta"] as const).map((plat) => {
            const checked = payload.basic.platforms.includes(plat);
            return (
              <label
                key={plat}
                className={`flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-medium transition ${
                  checked
                    ? "border-[#1668E3] bg-[#EFF6FF] text-[#1668E3]"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => togglePlatform(plat)}
                  className="sr-only"
                />
                <span>{plat === "tiktok" ? "TikTok Ads" : "Meta Ads"}</span>
              </label>
            );
          })}
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {payload.basic.platforms.map((plat) => {
          const binding = payload.basic.channelBindings[plat] ?? {
            adAccountId: "",
            identityId: "",
            pixelId: null,
          };
          const accounts = masterData.adAccounts.filter(
            (a) => a.platform === plat
          );
          const identities = masterData.identities.filter(
            (i) => i.platform === plat
          );
          const pixels = masterData.pixels.filter((p) => p.platform === plat);

          return (
            <div
              key={plat}
              className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs"
            >
              <div className="font-semibold text-slate-800">
                {plat === "tiktok"
                  ? "TikTok 主体绑定"
                  : "Meta 主体绑定（Facebook 主页）"}
              </div>
              <select
                aria-label={`${plat} 广告账户`}
                value={binding.adAccountId}
                onChange={(e) =>
                  updatePayload((prev) => ({
                    ...prev,
                    basic: {
                      ...prev.basic,
                      channelBindings: {
                        ...prev.basic.channelBindings,
                        [plat]: { ...binding, adAccountId: e.target.value },
                      },
                    },
                  }))
                }
                className="w-full rounded border border-slate-300 bg-white px-2 py-1"
              >
                <option value="">选择广告账户...</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.currency})
                  </option>
                ))}
              </select>
              <select
                aria-label={`${plat} 渠道发帖身份`}
                value={binding.identityId}
                onChange={(e) =>
                  updatePayload((prev) => ({
                    ...prev,
                    basic: {
                      ...prev.basic,
                      channelBindings: {
                        ...prev.basic.channelBindings,
                        [plat]: { ...binding, identityId: e.target.value },
                      },
                    },
                  }))
                }
                className="w-full rounded border border-slate-300 bg-white px-2 py-1"
              >
                <option value="">选择渠道发帖身份...</option>
                {identities.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </select>
              <select
                aria-label={`${plat} Pixel`}
                value={binding.pixelId ?? ""}
                onChange={(e) =>
                  updatePayload((prev) => ({
                    ...prev,
                    basic: {
                      ...prev.basic,
                      channelBindings: {
                        ...prev.basic.channelBindings,
                        [plat]: {
                          ...binding,
                          pixelId: e.target.value || null,
                        },
                      },
                    },
                  }))
                }
                className="w-full rounded border border-slate-300 bg-white px-2 py-1"
              >
                <option value="">不绑定 Pixel</option>
                {pixels.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          );
        })}
      </div>
    </section>
  );
}
