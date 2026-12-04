import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { apiRequest } from "@/api/client";
import type {
  MeResponse,
  WorkspaceInitResponse,
} from "@/api/generated/schema";
import { AssetLibraryPage } from "@/features/assets/AssetLibraryPage";
import { AuthPanel } from "@/features/auth/AuthPanel";
import { HealthBanner } from "@/features/health/HealthBanner";
import { TaskHistoryPage } from "@/features/tasks/TaskHistoryPage";
import { WorkspacePage } from "@/features/workspace/WorkspacePage";

type AppTab = "workspace" | "assets" | "tasks";

function WorkspaceShell() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<AppTab>("workspace");

  const authQuery = useQuery({
    queryKey: ["auth", "me"],
    queryFn: () => apiRequest<MeResponse>("/auth/me"),
    retry: false,
  });

  const workspaceQuery = useQuery({
    queryKey: ["workspace", "init"],
    queryFn: () => apiRequest<WorkspaceInitResponse>("/workspace/init"),
    enabled: Boolean(authQuery.data?.user),
    retry: false,
  });

  const logoutMutation = useMutation({
    mutationFn: () => apiRequest<void>("/auth/logout", { method: "POST" }),
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: ["workspace", "init"] });
      await queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
    },
  });

  const currentUser = authQuery.data?.user;

  return (
    <main className="mx-auto max-w-6xl space-y-5 px-6 py-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            跨平台广告批量创建工作台
          </h1>
          <p className="text-sm text-slate-600">
            Java 17 (Spring Boot 3 + MyBatis-Plus + Druid) + React 19 SPA
          </p>
        </div>

        {currentUser && (
          <div className="flex flex-wrap items-center gap-3">
            <nav className="flex gap-1.5 rounded-lg border border-slate-200 bg-white p-1 text-xs">
              <button
                type="button"
                onClick={() => setActiveTab("workspace")}
                className={`rounded-md px-3 py-1 font-medium ${
                  activeTab === "workspace"
                    ? "bg-slate-900 text-white"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                批量创建工作台
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("assets")}
                className={`rounded-md px-3 py-1 font-medium ${
                  activeTab === "assets"
                    ? "bg-slate-900 text-white"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                个人资产库
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("tasks")}
                className={`rounded-md px-3 py-1 font-medium ${
                  activeTab === "tasks"
                    ? "bg-slate-900 text-white"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                历史任务
              </button>
            </nav>

            <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs">
              <span className="font-medium text-slate-900">
                登录用户：{currentUser.username}
                {currentUser.isGuest ? "（访客）" : ""}
              </span>
              {workspaceQuery.data && (
                <span className="text-slate-500">
                  月度配额：{workspaceQuery.data.quota.used}/
                  {workspaceQuery.data.quota.limit}
                </span>
              )}
              <button
                type="button"
                disabled={logoutMutation.isPending}
                onClick={() => logoutMutation.mutate()}
                className="rounded border border-slate-300 px-2 py-1 text-slate-700 hover:bg-slate-100"
              >
                退出登录
              </button>
            </div>
          </div>
        )}
      </header>

      <HealthBanner />

      {authQuery.isLoading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
          正在检查当前登录会话...
        </div>
      ) : !currentUser ? (
        <AuthPanel />
      ) : workspaceQuery.isLoading || !workspaceQuery.data ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
          正在初始化工作区主数据与个人资产库...
        </div>
      ) : activeTab === "workspace" ? (
        <WorkspacePage workspace={workspaceQuery.data} />
      ) : activeTab === "assets" ? (
        <AssetLibraryPage workspace={workspaceQuery.data} />
      ) : (
        <TaskHistoryPage
          onClonedToWorkspace={() => setActiveTab("workspace")}
        />
      )}
    </main>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="*" element={<WorkspaceShell />} />
      </Routes>
    </BrowserRouter>
  );
}
