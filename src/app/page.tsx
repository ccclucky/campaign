"use client";

import React, { useCallback, useEffect, useState } from "react";
import { apiFetch, onUnauthorized } from "@/lib/api-client";
import { AuthModal, type AuthUser } from "@/components/AuthModal";
import { OnboardingModal } from "@/components/OnboardingModal";

interface WorkspaceInitResponse {
  user: AuthUser;
  masterData: {
    adAccounts: Array<{ id: string; platform: string; name: string }>;
    identities: Array<{ id: string; platform: string; adAccountId: string; name: string }>;
    products: Array<{ id: string; name: string; category: string; defaultUrl: string }>;
    pixels: Array<{ id: string; platform: string; adAccountId: string; name: string }>;
    mediaAssets: Array<{
      id: string;
      name: string;
      type: string;
      coverUrl: string;
      aspectRatio: string;
      durationSec: number | null;
    }>;
  };
  quota: {
    used: number;
    limit: number;
    remaining: number;
    periodStartUtc: string;
  };
  existingCampaigns: Array<{ id: string; name: string }>;
  features: {
    blobUploadEnabled: boolean;
  };
}

export default function HomePage() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [initData, setInitData] = useState<WorkspaceInitResponse | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch<WorkspaceInitResponse>("/api/workspace/init");
      setUser(data.user);
      setInitData(data);
      setAuthModalOpen(false);
    } catch {
      setUser(null);
      setInitData(null);
      setAuthModalOpen(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onUnauthorized(() => {
      setUser(null);
      setInitData(null);
      setAuthModalOpen(true);
    });
    void loadWorkspace();
    return unsubscribe;
  }, [loadWorkspace]);

  async function handleLogout() {
    await apiFetch("/api/auth/logout", {
      method: "POST",
      suppressUnauthorizedEvent: true,
    });
    setUser(null);
    setInitData(null);
    setAuthModalOpen(true);
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
              BA
            </div>
            <div>
              <h1 className="text-base font-semibold text-slate-900">
                跨平台广告批量创建工作台
              </h1>
              <p className="text-xs text-slate-500">
                Bulk Ad Creator · TikTok &amp; Meta
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {initData && (
              <div className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700">
                本月已创建广告{" "}
                <strong className="font-semibold text-slate-900">
                  {initData.quota.used}
                </strong>{" "}
                / {initData.quota.limit} 个（UTC）
              </div>
            )}
            {user ? (
              <div className="flex items-center gap-3">
                <span className="text-sm font-medium text-slate-700">
                  {user.username}
                  {user.isGuest ? "（访客）" : ""}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
                >
                  退出登录
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
              >
                登录工作区
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            正在加载独立工作区与全局主数据...
          </div>
        ) : initData ? (
          <div className="grid gap-6 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-medium text-slate-500">可用广告账户</div>
              <div className="mt-2 text-2xl font-semibold text-slate-900">
                {initData.masterData.adAccounts.length} 个
              </div>
              <p className="mt-1 text-xs text-slate-500">
                覆盖 TikTok 与 Meta 跨平台渠道主数据
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-medium text-slate-500">预置与个人素材</div>
              <div className="mt-2 text-2xl font-semibold text-slate-900">
                {initData.masterData.mediaAssets.length} 套
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {initData.features.blobUploadEnabled
                  ? "已启用 Vercel Blob 上传"
                  : "当前使用预置静态素材库模式"}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-medium text-slate-500">本月剩余配额</div>
              <div className="mt-2 text-2xl font-semibold text-indigo-600">
                {initData.quota.remaining} / {initData.quota.limit}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                按 UTC 自然月自动刷新
              </p>
            </div>
          </div>
        ) : null}
      </main>

      <AuthModal
        open={authModalOpen}
        onAuthenticated={() => {
          void loadWorkspace();
        }}
      />

      <OnboardingModal
        open={Boolean(user && !user.onboardingCompleted)}
        onCompleted={(updatedUser) => {
          setUser(updatedUser);
          void loadWorkspace();
        }}
      />
    </div>
  );
}
