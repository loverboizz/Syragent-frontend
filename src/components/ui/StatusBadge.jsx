import React from "react";

const TONE_MAP = {
  success: "bg-emerald-50 text-emerald-800 border-emerald-200/90",
  warning: "bg-amber-50 text-amber-800 border-amber-200/90",
  danger: "bg-rose-50 text-rose-800 border-rose-200/90",
  brand: "bg-blue-50 text-blue-800 border-blue-200/90",
  neutral: "bg-zinc-100 text-zinc-700 border-zinc-200/90",
};

const DOT_MAP = {
  success: "bg-emerald-600",
  warning: "bg-amber-500",
  danger: "bg-rose-600",
  brand: "bg-blue-600",
  neutral: "bg-zinc-400",
};

export function StatusBadge({ children, tone = "neutral", dot = false, className = "" }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium border whitespace-nowrap ${
        TONE_MAP[tone] || TONE_MAP.neutral
      } ${className}`}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${DOT_MAP[tone] || DOT_MAP.neutral}`} />}
      <span>{children}</span>
    </span>
  );
}
