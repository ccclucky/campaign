"use client";

import React, { useEffect } from "react";

interface ModalProps {
  open: boolean;
  onClose?: () => void;
  maxWidthClass?: string;
  children: React.ReactNode;
  ariaLabelledBy?: string;
}

export function Modal({
  open,
  onClose,
  maxWidthClass = "max-w-[540px]",
  children,
  ariaLabelledBy,
}: ModalProps) {
  useEffect(() => {
    if (!open || !onClose) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose?.();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby={ariaLabelledBy}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && onClose) {
          onClose();
        }
      }}
    >
      <div
        className={`w-full ${maxWidthClass} overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_24px_48px_-12px_rgba(15,23,42,0.22),0_0_0_1px_rgba(15,23,42,0.04)]`}
      >
        {children}
      </div>
    </div>
  );
}
