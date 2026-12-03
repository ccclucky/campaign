"use client";

import React, { useState } from "react";
import { Sparkles, Lock, ArrowRight } from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { Modal } from "@/components/ui/Modal";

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
    <Modal
      open={open}
      maxWidthClass="max-w-[420px]"
      ariaLabelledBy="auth-modal-title"
    >
      <div className="border-b border-slate-100 bg-slate-50/70 px-6 py-4">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#1668E3] text-[11px] font-bold tracking-tight text-white">
            X
          </span>
          <span className="text-[11px] font-semibold tracking-wider text-slate-400">
            XMP · BULK AD CREATOR
          </span>
        </div>
        <h2
          id="auth-modal-title"
          className="mt-2.5 text-[16px] font-semibold tracking-tight text-slate-900"
        >
          登录或自动创建独立工作区
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          用户名已存在将校验密码；首次输入则自动初始化隔离空间。
        </p>
      </div>

      <div className="p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="auth-username"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              用户名 <span className="text-slate-400">（2–32 字符）</span>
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
              className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-[13px] text-slate-900 outline-none transition focus:border-[#1668E3] focus:ring-2 focus:ring-[#1668E3]/15"
            />
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              密码 <span className="text-slate-400">（至少 6 位）</span>
            </label>
            <div className="relative">
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="请输入密码"
                className="h-9 w-full rounded-md border border-slate-300 bg-white pr-9 pl-3 text-[13px] text-slate-900 outline-none transition focus:border-[#1668E3] focus:ring-2 focus:ring-[#1668E3]/15"
              />
              <Lock className="pointer-events-none absolute top-2.5 right-3 h-4 w-4 text-slate-300" />
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || guestLoading}
            className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md bg-[#1668E3] px-4 text-[13px] font-medium text-white transition hover:bg-[#0F56C4] disabled:opacity-60"
          >
            <span>{loading ? "正在验证..." : "登录 / 自动开户"}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </form>

        <div className="my-4 flex items-center gap-3">
          <div className="h-px flex-1 bg-slate-200" />
          <span className="text-[11px] text-slate-400">快速体验通道</span>
          <div className="h-px flex-1 bg-slate-200" />
        </div>

        <button
          type="button"
          onClick={handleGuestExperience}
          disabled={loading || guestLoading}
          className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-slate-50 px-4 text-[12.5px] font-medium text-slate-700 transition hover:border-slate-400 hover:bg-slate-100 disabled:opacity-60"
        >
          <Sparkles className="h-3.5 w-3.5 text-[#1668E3]" />
          <span>
            {guestLoading
              ? "正在初始化访客工作区..."
              : "一键体验（随机访客 + 2×2×1×2 演示数据）"}
          </span>
        </button>
      </div>
    </Modal>
  );
}
