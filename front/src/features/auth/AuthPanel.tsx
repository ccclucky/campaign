import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { ApiProblemError, apiRequest } from "@/api/client";
import type {
  GuestResponse,
  LoginRequest,
  LoginResponse,
} from "@/api/generated/schema";

export function AuthPanel() {
  const queryClient = useQueryClient();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loginMutation = useMutation({
    mutationFn: (payload: LoginRequest) =>
      apiRequest<LoginResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: async () => {
      setErrorMessage(null);
      await queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
      await queryClient.invalidateQueries({ queryKey: ["workspace", "init"] });
    },
    onError: (err) => {
      setErrorMessage(
        err instanceof ApiProblemError ? err.message : "登录失败，请稍后重试"
      );
    },
  });

  const guestMutation = useMutation({
    mutationFn: () =>
      apiRequest<GuestResponse>("/auth/guest", { method: "POST" }),
    onSuccess: async () => {
      setErrorMessage(null);
      await queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
      await queryClient.invalidateQueries({ queryKey: ["workspace", "init"] });
    },
    onError: (err) => {
      setErrorMessage(
        err instanceof ApiProblemError
          ? err.message
          : "创建访客工作区失败，请稍后重试"
      );
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    loginMutation.mutate({ username, password });
  }

  const busy = loginMutation.isPending || guestMutation.isPending;

  return (
    <section className="mx-auto max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold text-slate-900">
          登录用户工作台
        </h2>
        <p className="text-xs text-slate-500">
          输入用户名和密码即可登录；若用户名不存在将自动开户并隔离专属沙箱。
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <label className="block space-y-1 text-sm">
          <span className="font-medium text-slate-700">用户名</span>
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="2–32 个字符，如 optimizer_alice"
            required
            minLength={2}
            maxLength={32}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </label>

        <label className="block space-y-1 text-sm">
          <span className="font-medium text-slate-700">密码</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="至少 6 位字符"
            required
            minLength={6}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </label>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
          >
            {errorMessage}
          </div>
        )}

        <div className="flex flex-col gap-2 pt-1">
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {loginMutation.isPending ? "正在登录..." : "登录 / 自动开户"}
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => guestMutation.mutate()}
            className="w-full rounded-lg border border-slate-300 bg-slate-50 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
          >
            {guestMutation.isPending
              ? "正在初始化演示工作区..."
              : "一键体验（随机访客 + 2×2×1×2 演示包）"}
          </button>
        </div>
      </form>
    </section>
  );
}
