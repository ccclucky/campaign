"use client";

import React, { useState } from "react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import type { AuthUser } from "@/components/AuthModal";

interface OnboardingModalProps {
  open: boolean;
  onCompleted: (user: AuthUser, demoImported: boolean) => void;
}

export function OnboardingModal({ open, onCompleted }: OnboardingModalProps) {
  const [submitting, setSubmitting] = useState<"import_demo" | "skip" | null>(
    null
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  async function handleAction(action: "import_demo" | "skip") {
    setSubmitting(action);
    setErrorMsg(null);
    try {
      const res = await apiFetch<{ user: AuthUser; demoImported: boolean }>(
        "/api/onboarding",
        {
          method: "POST",
          body: JSON.stringify({ action }),
        }
      );
      onCompleted(res.user, res.demoImported);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg("操作失败，请稍后重试");
      }
    } finally {
      setSubmitting(null);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <span className="inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
          欢迎使用新工作区
        </span>
        <h2
          id="onboarding-modal-title"
          className="mt-3 text-xl font-semibold text-slate-900"
        >
          是否一键导入模拟演示数据？
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          我们可以为您自动导入一套经典的{" "}
          <strong className="font-semibold text-slate-900">
            2 地区组 × 2 定向包 × 1 出价组 × 2 创意组
          </strong>{" "}
          演示配置，方便您直接体验三层排列组合编译与跨平台预览卡片；您也可以选择从空白工作台开始。
        </p>

        {errorMsg && (
          <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {errorMsg}
          </div>
        )}

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            disabled={submitting !== null}
            onClick={() => handleAction("import_demo")}
            className="flex-1 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-60"
          >
            {submitting === "import_demo" ? "正在导入..." : "一键导入演示数据"}
          </button>
          <button
            type="button"
            disabled={submitting !== null}
            onClick={() => handleAction("skip")}
            className="flex-1 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            {submitting === "skip" ? "处理中..." : "暂不导入，从空白开始"}
          </button>
        </div>
      </div>
    </div>
  );
}
