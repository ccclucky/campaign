import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ApiProblemError, apiRequest } from "@/api/client";
import type {
  ActiveDraftDto,
  AdTaskDetailDto,
  AdTaskSummaryDto,
} from "@/api/generated/schema";
import { useWorkspaceStore } from "@/features/workspace/useDraftAutosave";

interface TaskHistoryPageProps {
  onClonedToWorkspace: () => void;
}

export function TaskHistoryPage({ onClonedToWorkspace }: TaskHistoryPageProps) {
  const queryClient = useQueryClient();
  const hydrateFromServer = useWorkspaceStore((s) => s.hydrateFromServer);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [cloneError, setCloneError] = useState<string | null>(null);

  const tasksQuery = useQuery({
    queryKey: ["tasks", "list"],
    queryFn: () => apiRequest<AdTaskSummaryDto[]>("/tasks"),
  });

  const detailQuery = useQuery({
    queryKey: ["tasks", "detail", selectedTaskId],
    queryFn: () => apiRequest<AdTaskDetailDto>(`/tasks/${selectedTaskId}`),
    enabled: Boolean(selectedTaskId),
  });

  const cloneMutation = useMutation({
    mutationFn: (taskId: string) =>
      apiRequest<ActiveDraftDto>(`/tasks/${taskId}/clone`, {
        method: "POST",
      }),
    onSuccess: async (clonedDraft) => {
      setCloneError(null);
      hydrateFromServer(clonedDraft);
      await queryClient.invalidateQueries({ queryKey: ["workspace", "init"] });
      onClonedToWorkspace();
    },
    onError: (err) => {
      setCloneError(
        err instanceof ApiProblemError ? err.message : "复制历史任务失败"
      );
    },
  });

  const tasks = tasksQuery.data ?? [];

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
        <h2 className="text-base font-semibold text-slate-900">
          历史批量创建任务（{tasks.length}）
        </h2>
        <p className="text-xs text-slate-500">
          按登录用户强隔离存储，支持回看三层广告结构与一键复制到草稿。
        </p>

        {tasksQuery.isLoading ? (
          <p className="mt-4 text-xs text-slate-500">正在加载历史任务...</p>
        ) : tasks.length === 0 ? (
          <p className="mt-4 text-xs text-slate-400">
            暂无已提交的批量创建任务。
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100">
            {tasks.map((task) => (
              <li key={task.id} className="py-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedTaskId(task.id)}
                    className="text-left font-medium text-slate-900 hover:underline"
                  >
                    {task.mode.toUpperCase()} · {task.campaignsCount} 系列 /{" "}
                    {task.adGroupsCount} 组 / {task.adsCount} 广告
                  </button>
                  <button
                    type="button"
                    disabled={cloneMutation.isPending}
                    onClick={() => cloneMutation.mutate(task.id)}
                    className="rounded border border-slate-300 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                  >
                    一键复制
                  </button>
                </div>
                <div className="mt-1 text-[11px] text-slate-500">
                  配额消耗：{task.totalDeploymentsAdsCount} ·{" "}
                  {task.createdAt.slice(0, 19).replace("T", " ")}
                </div>
              </li>
            ))}
          </ul>
        )}

        {cloneError && (
          <p role="alert" className="mt-2 text-xs text-rose-600">
            {cloneError}
          </p>
        )}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
        <h3 className="text-base font-semibold text-slate-900">
          三层结构与渠道分发记录详情
        </h3>
        {!selectedTaskId ? (
          <p className="mt-4 text-xs text-slate-400">
            请从左侧选择一条历史任务查看详情。
          </p>
        ) : detailQuery.isLoading || !detailQuery.data ? (
          <p className="mt-4 text-xs text-slate-500">正在加载任务详情...</p>
        ) : (
          <div className="mt-4 space-y-4 text-xs">
            <div className="rounded-lg bg-slate-50 p-3">
              <div className="font-medium text-slate-900">
                渠道：{detailQuery.data.platforms.join(" + ").toUpperCase()} ·
                状态：{detailQuery.data.status}
              </div>
              <div className="mt-1 text-slate-500">
                推广系列 {detailQuery.data.campaigns.length} · 广告组{" "}
                {detailQuery.data.adGroups.length} · 分发记录{" "}
                {detailQuery.data.deployments.length}
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-medium text-slate-700">渠道分发记录</div>
              <ul className="space-y-1.5">
                {detailQuery.data.deployments.map((dep) => (
                  <li
                    key={dep.id}
                    className="flex items-center justify-between rounded border border-slate-200 px-3 py-2"
                  >
                    <span>
                      {dep.platform.toUpperCase()} · 账户 {dep.adAccountId} ·{" "}
                      {dep.adCount} 条广告
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
                        dep.validationStatus === "pass"
                          ? "bg-emerald-50 text-emerald-700"
                          : dep.validationStatus === "warning"
                            ? "bg-amber-50 text-amber-700"
                            : "bg-rose-50 text-rose-700"
                      }`}
                    >
                      {dep.validationStatus}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
