"use client";

import React, { useState } from "react";
import { apiFetch, ApiClientError } from "@/lib/api-client";

export interface AuthUser {
  id: string;
  username: string;
  monthlyQuota: number;
  onboardingCompleted: boolean;
  isGuest: boolean;
  createdAt: string;
}

interface AuthModalProps {
  open: boolean;
  onAuthenticated: (user: AuthUser) => void;
}

export function AuthModal({ open, onAuthenticated }: AuthModalProps) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [guestLoading, setGuestLoading] = useState(false);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ user: AuthUser }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ username, password }),
        suppressUnauthorizedEvent: true,
      });
      onAuthenticated(res.user);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg("登录失败，请稍后重试");
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleGuestExperience() {
    setErrorMsg(null);
    setGuestLoading(true);
    try {
      const res = await apiFetch<{ user: AuthUser }>("/api/auth/guest", {
        method: "POST",
        suppressUnauthorizedEvent: true,
      });
      onAuthenticated(res.user);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg("创建访客工作区失败，请稍后重试");
      }
    } finally {
      setGuestLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="mb-5">
          <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
            跨平台广告批量创建工作台
          </div>
          <h2
            id="auth-modal-title"
            className="mt-3 text-xl font-semibold text-slate-900"
          >
            登录或自动创建独立工作区
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            用户名已存在将校验密码，不存在则自动为您创建隔离工作区。
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="auth-username"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              用户名（2–32 字符）
            </label>
            <input
              id="auth-username"
              type="text"
              required
              minLength={2}
              maxLength={32}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="例如：media_buyer_01"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              密码（至少 6 位）
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="请输入密码"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || guestLoading}
            className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-60"
          >
            {loading ? "登录中..." : "登录 / 自动创建工作区"}
          </button>
        </form>

        <div className="my-4 flex items-center gap-3">
          <div className="h-px flex-1 bg-slate-200" />
          <span className="text-xs text-slate-400">或零门槛快速体验</span>
          <div className="h-px flex-1 bg-slate-200" />
        </div>

        <button
          type="button"
          onClick={handleGuestExperience}
          disabled={loading || guestLoading}
          className="w-full rounded-lg border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-800 transition hover:bg-slate-100 disabled:opacity-60"
        >
          {guestLoading ? "正在初始化访客演示环境..." : "一键体验（随机访客 + 自动导入演示数据）"}
        </button>
      </div>
    </div>
  );
}
