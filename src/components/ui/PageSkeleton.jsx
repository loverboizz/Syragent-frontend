import React from "react";

export function TableSkeleton({ rows = 4, cols = 5 }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, rIdx) => (
        <tr key={rIdx} className="animate-pulse">
          {Array.from({ length: cols }).map((__, cIdx) => (
            <td key={cIdx} className="px-5 py-4">
              <div
                className="h-3.5 bg-zinc-200/75 rounded"
                style={{ width: cIdx === 0 ? "70%" : cIdx === cols - 1 ? "45%" : "60%" }}
              />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

export function CardSkeleton({ count = 4 }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white rounded-xl border border-zinc-200/90 p-5 animate-pulse space-y-3"
        >
          <div className="flex items-center justify-between">
            <div className="h-3 w-24 bg-zinc-200/80 rounded" />
            <div className="w-8 h-8 bg-zinc-100 rounded-lg" />
          </div>
          <div className="h-7 w-20 bg-zinc-200/80 rounded" />
          <div className="h-3 w-32 bg-zinc-100 rounded" />
        </div>
      ))}
    </div>
  );
}
