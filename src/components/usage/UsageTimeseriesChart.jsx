import React, { useState, useMemo } from "react";
import { BarChart3 } from "lucide-react";

function formatNumber(n) {
  return new Intl.NumberFormat("vi-VN").format(Math.round(Number(n || 0)));
}

function formatCompact(n) {
  const num = Number(n || 0);
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return String(Math.round(num));
}

function formatUsd(val) {
  const num = Number(val || 0);
  if (num === 0) return "$0.00";
  if (num < 0.01) return `$${num.toFixed(5)}`;
  return `$${num.toFixed(4)}`;
}

function formatShortDate(isoDate) {
  if (!isoDate) return "";
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}`;
}

export const UsageTimeseriesChart = React.memo(function UsageTimeseriesChart({
  timeseries = [],
  days = 30,
  chartMetric = "tokens",
  onChangeMetric,
}) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const chartData = useMemo(() => {
    return (timeseries || []).map((pt) => {
      const value =
        chartMetric === "requests"
          ? pt.requests
          : chartMetric === "cost"
          ? pt.estimated_cost_usd
          : pt.total_tokens;
      return { ...pt, value };
    });
  }, [timeseries, chartMetric]);

  const peakVal = useMemo(
    () => chartData.reduce((acc, d) => (d.value > acc ? d.value : acc), 0),
    [chartData]
  );

  const maxChartVal = peakVal > 0 ? peakVal : 1;
  const hoveredPoint = hoveredIdx !== null ? chartData[hoveredIdx] : null;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-hairline">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-sky-600" />
            <span>Biểu đồ tiêu thụ theo ngày ({days} ngày qua)</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Di chuột vào từng cột để xem chi tiết Prompt/Completion tokens, số lượt gọi và chi phí.
          </p>
        </div>

        <div className="inline-flex bg-slate-100 p-1 rounded-xl self-start">
          {[
            { id: "tokens", label: "Tokens" },
            { id: "requests", label: "Lượt gọi" },
            { id: "cost", label: "Chi phí ($)" },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onChangeMetric(m.id)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                chartMetric === m.id
                  ? "bg-white text-sky-700 shadow-hairline"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Hover Summary Strip */}
      <div className="h-7 mb-2 flex items-center justify-between text-xs bg-slate-50 rounded-lg px-3 border border-slate-100">
        {hoveredPoint ? (
          <div className="flex flex-wrap items-center gap-4 text-slate-700">
            <span className="font-bold text-slate-900">
              Ngày {formatShortDate(hoveredPoint.date)}
            </span>
            <span>
              Tokens: <strong>{formatNumber(hoveredPoint.total_tokens)}</strong>{" "}
              <span className="text-slate-400">
                (In {formatCompact(hoveredPoint.prompt_tokens)} / Out{" "}
                {formatCompact(hoveredPoint.completion_tokens)})
              </span>
            </span>
            <span>
              Lượt gọi: <strong>{formatNumber(hoveredPoint.requests)}</strong>
            </span>
            <span>
              Chi phí:{" "}
              <strong className="text-emerald-700">
                {formatUsd(hoveredPoint.estimated_cost_usd)}
              </strong>
            </span>
          </div>
        ) : (
          <span className="text-slate-400">
            Đỉnh cao nhất:{" "}
            <strong className="text-slate-600">
              {chartMetric === "cost" ? formatUsd(peakVal) : formatNumber(peakVal)}
            </strong>
          </span>
        )}
      </div>

      {/* Pure Tailwind/CSS Bar Chart */}
      <div className="relative h-56 pt-4 pb-6 border-b border-slate-200">
        {/* Grid lines */}
        <div className="absolute inset-x-0 top-4 bottom-6 flex flex-col justify-between pointer-events-none">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="w-full border-t border-dashed border-slate-200/80" />
          ))}
        </div>

        <div className="relative h-full flex items-end gap-1 sm:gap-1.5 z-10">
          {chartData.map((pt, idx) => {
            const heightPct = pt.value > 0 ? Math.max(4, (pt.value / maxChartVal) * 100) : 0;
            const isHovered = hoveredIdx === idx;
            const showLabel =
              days <= 7 ||
              idx === 0 ||
              idx === chartData.length - 1 ||
              idx % Math.ceil(chartData.length / 8) === 0;

            return (
              <div
                key={pt.date}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="flex-1 h-full flex flex-col justify-end items-center group cursor-pointer relative"
              >
                <div className="w-full h-full flex items-end justify-center">
                  <div
                    className={`w-full max-w-[26px] rounded-t-md transition-all duration-200 ${
                      pt.value === 0
                        ? "bg-slate-200/60 h-[2px]"
                        : isHovered
                        ? "bg-sky-600 shadow-sm"
                        : chartMetric === "cost"
                        ? "bg-emerald-500/85 group-hover:bg-emerald-600"
                        : chartMetric === "requests"
                        ? "bg-indigo-500/85 group-hover:bg-indigo-600"
                        : "bg-sky-500/85 group-hover:bg-sky-600"
                    }`}
                    style={pt.value > 0 ? { height: `${heightPct}%` } : undefined}
                  />
                </div>
                {showLabel && (
                  <span className="absolute -bottom-5 text-[10px] text-slate-400 font-mono whitespace-nowrap">
                    {formatShortDate(pt.date)}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
});
