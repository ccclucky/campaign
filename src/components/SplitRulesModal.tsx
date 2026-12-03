"use client";

import React, { useState, useEffect } from "react";
import { X } from "lucide-react";
import type { BudgetMode, SplitRules } from "@/contracts/ad-creator";
import { getAllowedSplitOptions } from "@/domain/compiler";
import { Modal } from "@/components/ui/Modal";

interface SplitRulesModalProps {
  open: boolean;
  mode: "create" | "append";
  effectiveBudgetMode: BudgetMode;
  splitRules: SplitRules;
  onClose: () => void;
  onSave: (next: SplitRules) => void;
}

const LEVEL_LABELS = {
  campaign: "按推广系列 (Campaign)",
  ad_group: "按广告组 (Ad Group)",
  ad: "按广告 (Ad · 组内合并)",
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

  const allowed = getAllowedSplitOptions({ mode, effectiveBudgetMode });

  return (
    <Modal
      open={open}
      onClose={onClose}
      maxWidthClass="max-w-[540px]"
      ariaLabelledBy="split-rules-title"
    >
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
        <div>
          <h2
            id="split-rules-title"
            className="text-[15px] font-semibold text-slate-900"
          >
            编辑三层拆分规则
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            控制四个维度在笛卡尔积编译时分别裂变到哪个广告层级
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭拆分规则弹窗"
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-3 p-5">
        {mode === "append" && (
          <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            当前处于「选择已有推广系列（Append）」模式，已自动禁用所有维度的 Campaign 级拆分。
          </div>
        )}
        {mode === "create" && effectiveBudgetMode === "cbo" && (
          <div className="rounded-md border border-blue-200 bg-[#EFF6FF] px-3 py-2 text-xs text-[#1668E3]">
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
              className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5"
            >
              <div className="mb-2 text-xs font-semibold text-slate-800">
                {label}
              </div>
              <div className="flex flex-wrap gap-1.5">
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
                      className={`h-7 rounded-md border px-2.5 text-xs font-medium transition ${
                        isSelected
                          ? "border-[#1668E3] bg-[#EFF6FF] text-[#1668E3]"
                          : isAllowed
                            ? "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                            : "cursor-not-allowed border-slate-100 bg-slate-100 text-slate-400 line-through"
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

      <div className="flex justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-5 py-3">
        <button
          type="button"
          onClick={onClose}
          className="h-8 rounded-md border border-slate-300 bg-white px-4 text-xs font-medium text-slate-700 hover:bg-slate-100"
        >
          取消
        </button>
        <button
          type="button"
          onClick={() => {
            onSave(localRules);
            onClose();
          }}
          className="h-8 rounded-md bg-[#1668E3] px-4 text-xs font-medium text-white hover:bg-[#0F56C4]"
        >
          应用规则
        </button>
      </div>
    </Modal>
  );
}
