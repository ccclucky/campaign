import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import type { HealthResponse } from "@/api/generated/schema";

export function HealthBanner() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["system", "health"],
    queryFn: () => apiRequest<HealthResponse>("/health"),
    retry: false,
  });

  if (isLoading) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-500">
        正在检测 Java 后端与数据库连通性...
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        未检测到本地 Java 后端（/api/health），请运行 make dev 启动 PGlite 与 Spring Boot。
      </div>
    );
  }

  const healthy = data.status === "UP" && data.database === "UP";

  return (
    <div
      className={`flex items-center justify-between rounded-lg border px-4 py-3 text-sm ${
        healthy
          ? "border-emerald-200 bg-emerald-50 text-emerald-900"
          : "border-rose-200 bg-rose-50 text-rose-900"
      }`}
    >
      <div className="flex items-center gap-2 font-medium">
        <span>服务状态：{data.status}</span>
        <span className="text-xs opacity-75">({data.service})</span>
      </div>
      <div className="text-xs">
        数据库：{data.database} · 模式：{data.databaseMode}
      </div>
    </div>
  );
}
