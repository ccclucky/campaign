import { useEffect, useState } from "react";
import { Copy } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";

interface TaskItem {
  id: string;
  mode: "create" | "append";
  platforms?: string[];
  campaignsCount: number;
  adGroupsCount: number;
  adsCount: number;
  totalDeploymentsAdsCount: number;
  status: string;
  createdAt: string;
}

interface TaskDetailResponse {
  campaigns: Array<{
    id: string;
    name: string;
    objective: string;
    budgetMode: string;
    campaignType: string;
  }>;
  adGroups: Array<{
    id: string;
    campaignId: string;
    name: string;
    budgetMaskedByCbo: boolean;
    effectiveBudgetType: string | null;
    effectiveBudgetAmount: number | null;
  }>;
  ads?: Array<{
    id: string;
    adGroupId: string;
    name: string;
  }>;
  deployments: Array<{
    id: string;
    adGroupId: string;
    platform: string;
    adAccountId: string;
    adCount: number;
    validationStatus: string;
  }>;
}

interface TaskHistoryViewProps {
  initialSelectedTaskId?: string | null;
  onBackToEditor: () => void;
}

export function TaskHistoryView({
  initialSelectedTaskId,
  onBackToEditor,
}: TaskHistoryViewProps) {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(
    initialSelectedTaskId ?? null
  );
  const [detail, setDetail] = useState<TaskDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [cloning, setCloning] = useState(false);

  const cloneTaskToDraft = useWorkspaceStore((s) => s.cloneTaskToDraft);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiFetch<TaskItem[] | { tasks: TaskItem[] }>("/api/tasks")
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res) ? res : res.tasks ?? [];
        setTasks(list);
        const firstId = initialSelectedTaskId ?? list[0]?.id ?? null;
        setSelectedTaskId(firstId);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initialSelectedTaskId]);

  useEffect(() => {
    if (!selectedTaskId) {
      setDetail(null);
      return;
    }
    let active = true;
    setDetailLoading(true);
    apiFetch<TaskDetailResponse>(`/api/tasks/${selectedTaskId}`)
      .then((res) => {
        if (active) setDetail(res);
      })
      .finally(() => {
        if (active) setDetailLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedTaskId]);

  async function handleClone(taskId: string) {
    setCloning(true);
    try {
      await cloneTaskToDraft(taskId);
      onBackToEditor();
    } finally {
      setCloning(false);
    }
  }

  return (
    <div className="mx-auto max-w-[1520px] px-5 pt-4 pb-12">
      <div className="mb-4 flex items-center justify-between rounded-lg border border-slate-200 bg-white px-5 py-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div>
          <h2 className="text-[15px] font-semibold text-slate-900">
            历史批量创建任务
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            按任务 ID 精确回看本任务原子落库的推广系列、广告组与跨平台分发记录，并支持一键二次复制
          </p>
        </div>
        <div className="flex items-center gap-2">
          {selectedTaskId && (
            <button
              type="button"
              disabled={cloning}
              onClick={() => void handleClone(selectedTaskId)}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#1668E3] bg-[#EFF6FF] px-3.5 text-xs font-medium text-[#1668E3] transition hover:bg-[#DBEAFE] disabled:opacity-50"
            >
              <Copy className="h-3.5 w-3.5" />
              {cloning ? "复制中..." : "复制并编辑此任务"}
            </button>
          )}
          <button
            type="button"
            onClick={onBackToEditor}
            className="h-8 rounded-md bg-[#1668E3] px-4 text-xs font-medium text-white hover:bg-[#0F56C4]"
          >
            返回工作台继续创建
          </button>
        </div>
      </div>

      {loading ? (
        <div className="rounded-lg border border-slate-200 bg-white p-10 text-center text-xs text-slate-500">
          正在加载历史任务...
        </div>
      ) : tasks.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-12 text-center text-xs text-slate-500">
          暂无已提交的历史任务。请先在工作台配置并进入「预览演示」点击「确认创建并保存」。
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
          <div className="space-y-2">
            {tasks.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedTaskId(t.id)}
                className={`w-full rounded-lg border p-3.5 text-left transition ${
                  selectedTaskId === t.id
                    ? "border-[#1668E3] bg-[#EFF6FF]/60"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="rounded bg-slate-900 px-2 py-0.5 text-[11px] font-medium text-white">
                    {t.mode === "append" ? "追加模式" : "新建模式"}
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">
                    {new Date(t.createdAt).toLocaleString()}
                  </span>
                </div>
                <div className="mt-2 font-mono text-[13px] font-semibold text-slate-900 tabular-nums">
                  {t.campaignsCount} 系列 · {t.adGroupsCount} 广告组 ·{" "}
                  {t.adsCount} 广告
                </div>
                <div className="mt-1 flex items-center justify-between text-[11.5px] text-slate-500">
                  <span>
                    渠道：{(t.platforms ?? ["tiktok"]).join(" + ").toUpperCase()}
                  </span>
                  <span className="font-mono tabular-nums">
                    配额：{t.totalDeploymentsAdsCount}
                  </span>
                </div>
              </button>
            ))}
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            {detailLoading || !detail ? (
              <div className="py-10 text-center text-xs text-slate-500">
                正在加载任务详情...
              </div>
            ) : (
              <div className="space-y-5">
                <div>
                  <h3 className="text-[14px] font-semibold text-slate-900">
                    关联推广系列（{detail.campaigns.length}）
                  </h3>
                  <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
                    {detail.campaigns.map((cmp) => (
                      <div
                        key={cmp.id}
                        className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs"
                      >
                        <div className="font-semibold text-slate-900">
                          {cmp.name}
                        </div>
                        <div className="mt-1 text-slate-600">
                          目标：{cmp.objective} · 模式：
                          {cmp.budgetMode.toUpperCase()} · {cmp.campaignType}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="text-[14px] font-semibold text-slate-900">
                    本任务创建的广告组（{detail.adGroups.length}）
                  </h3>
                  <div className="mt-2.5 space-y-2">
                    {detail.adGroups.map((ag) => {
                      const agAds = (detail.ads ?? []).filter(
                        (a) => a.adGroupId === ag.id
                      );
                      const agDeps = detail.deployments.filter(
                        (d) => d.adGroupId === ag.id
                      );
                      return (
                        <div
                          key={ag.id}
                          className="rounded-md border border-slate-200 p-3.5 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-slate-900">
                              {ag.name}
                            </span>
                            <div className="flex gap-1.5">
                              {agDeps.map((dep) => (
                                <span
                                  key={dep.id}
                                  className={`rounded px-2 py-0.5 font-mono text-[11px] font-medium ${
                                    dep.validationStatus === "pass"
                                      ? "bg-emerald-50 text-emerald-700"
                                      : "bg-amber-50 text-amber-700"
                                  }`}
                                >
                                  {dep.platform.toUpperCase()} ({dep.adCount}{" "}
                                  广告 · {dep.validationStatus})
                                </span>
                              ))}
                            </div>
                          </div>
                          <div className="mt-1.5 text-slate-600">
                            预算：
                            {ag.budgetMaskedByCbo
                              ? "CBO 统一托管"
                              : `$${ag.effectiveBudgetAmount} (${ag.effectiveBudgetType})`}
                            {agAds.length > 0
                              ? ` · 包含广告：${agAds.map((a) => a.name).join("、")}`
                              : ""}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
