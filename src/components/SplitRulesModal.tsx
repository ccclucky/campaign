"use client";

import React, { useState, useEffect } from "react";
import type { BudgetMode, SplitRules } from "@/contracts/ad-creator";
import { getAllowedSplitOptions } from "@/domain/compiler";

interface SplitRulesModalProps {
  open: boolean;
  mode: "create" | "append";
  effectiveBudgetMode: BudgetMode;
  splitRules: SplitRules;
  onClose: () => void;
  onSave: (next: SplitRules) => void;
}

const LEVEL_LABELS = {
  campaign: "按推广系列（Campaign）",
  ad_group: "按广告组（Ad Group）",
  ad: "按广告（Ad，合并进同一广告组）",
} as const;

export function SplitRulesModal({
  open,
  mode,
  effectiveBudgetMode,
  splitRules,
  onClose,
  onSave,
}: SplitRulesModalProps) {
  const [localRules, setLocalRules] = useState<SplitRules>(splitRules);

  useEffect(() => {
    setLocalRules(splitRules);
  }, [splitRules, open]);

  if (!open) return null;

  const allowed = getAllowedSplitOptions({ mode, effectiveBudgetMode });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="split-rules-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2
              id="split-rules-title"
              className="text-base font-semibold text-slate-900"
            >
              编辑三层拆分规则
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              控制四个核心维度在笛卡尔积编译时分别拆分到哪一层级
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-xs text-slate-500 hover:bg-slate-100"
          >
            关闭
          </button>
        </div>

        <div className="space-y-4 p-6">
          {mode === "append" && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
              当前处于「选择已有推广系列（Append）」模式，已自动禁用所有维度的 Campaign 级拆分。
            </div>
          )}
          {mode === "create" && effectiveBudgetMode === "cbo" && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2.5 text-xs text-indigo-800">
              当前已开启推广系列预算优化（CBO），「出价和预算」已自动禁止按 Campaign 拆分。
            </div>
          )}

          {(
            [
              ["region", "地区组", ["campaign", "ad_group"] as const],
              ["targeting", "定向包", ["campaign", "ad_group"] as const],
              ["bidding", "出价和预算", ["campaign", "ad_group"] as const],
              ["creative", "创意组", ["campaign", "ad_group", "ad"] as const],
            ] as const
          ).map(([dimKey, label, allOptions]) => {
            const allowedList = allowed[dimKey] as readonly string[];
            return (
              <div
                key={dimKey}
                className="rounded-xl border border-slate-200 p-4"
              >
                <div className="mb-2.5 text-sm font-semibold text-slate-800">
                  {label}
                </div>
                <div className="flex flex-wrap gap-2">
                  {allOptions.map((opt) => {
                    const isAllowed = allowedList.includes(opt);
                    const isSelected = localRules[dimKey] === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={!isAllowed}
                        onClick={() =>
                          setLocalRules((prev) => ({
                            ...prev,
                            [dimKey]: opt,
                          }))
                        }
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                          isSelected
                            ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                            : isAllowed
                              ? "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                              : "cursor-not-allowed border-slate-100 bg-slate-50 text-slate-400 line-through"
                        }`}
                      >
                        {LEVEL_LABELS[opt]}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            取消
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(localRules);
              onClose();
            }}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700"
          >
            保存拆分规则
          </button>
        </div>
      </div>
    </div>
  );
}
