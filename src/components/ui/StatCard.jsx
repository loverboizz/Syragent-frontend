import React from "react";

export function StatCard({ label, value, subtext, icon: Icon, trendTone = "neutral" }) {
  const toneClass =
    trendTone === "positive"
      ? "text-emerald-700"
      : trendTone === "warning"
        ? "text-amber-700"
        : trendTone === "danger"
          ? "text-rose-700"
          : "text-zinc-500";

  return (
    <div className="bg-white rounded-xl border border-zinc-200/90 p-5 shadow-hairline flex flex-col justify-between gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-zinc-500">{label}</span>
        {Icon && (
          <div className="w-8 h-8 rounded-lg bg-zinc-50 border border-zinc-200/80 text-zinc-600 flex items-center justify-center shrink-0">
            <Icon className="w-4 h-4" strokeWidth={1.75} />
          </div>
        )}
      </div>
      <div>
        <div className="text-2xl font-bold text-zinc-950 tracking-tight tabular-nums leading-none">
          {value}
        </div>
        {subtext && (
          <div className={`text-xs mt-2 font-medium ${toneClass}`}>{subtext}</div>
        )}
      </div>
    </div>
  );
}
