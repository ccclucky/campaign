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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-modal-title"
    >
      <div className="w-full max-w-[480px] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        <div className="border-b border-slate-100 bg-slate-50/70 px-6 py-4">
          <span className="inline-flex items-center rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
            新工作区初始化
          </span>
          <h2
            id="onboarding-modal-title"
            className="mt-2 text-[17px] font-semibold text-slate-900"
          >
            是否一键导入模拟演示数据？
          </h2>
        </div>

        <div className="p-6">
          <p className="text-[13px] leading-relaxed text-slate-600">
            系统可为您自动填入一套完整的{" "}
            <span className="font-mono font-semibold text-slate-900">
              2 地区组 × 2 定向包 × 1 出价组 × 2 创意组
            </span>{" "}
            实战矩阵，并同步沉淀到个人常用包库，方便立即预览 TikTok 与 Meta 双渠道卡片；您也可以跳过并从空白工作台开始。
          </p>

          {errorMsg && (
            <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          <div className="mt-6 flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={submitting !== null}
              onClick={() => handleAction("skip")}
              className="h-9 rounded-md border border-slate-300 bg-white px-4 text-[13px] font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
            >
              {submitting === "skip" ? "处理中..." : "暂不导入，空白开始"}
            </button>
            <button
              type="button"
              disabled={submitting !== null}
              onClick={() => handleAction("import_demo")}
              className="h-9 rounded-md bg-[#1668E3] px-4 text-[13px] font-medium text-white transition hover:bg-[#0F56C4] disabled:opacity-60"
            >
              {submitting === "import_demo"
                ? "正在导入..."
                : "一键导入演示数据"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
