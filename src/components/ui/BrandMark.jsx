import React from "react";

/**
 * Syragent Geometric Brand Mark — crisp architectural SVG (no generic sparkles).
 */
export function BrandMark({ className = "w-7 h-7", dark = false }) {
  return (
    <div
      className={`${className} rounded-lg flex items-center justify-center shrink-0 ${
        dark
          ? "bg-white text-zinc-950"
          : "bg-zinc-950 text-white"
      }`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="w-[62%] h-[62%]"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Two interlocked directional chevrons forming an architectural 'S' relay */}
        <path
          d="M5 7.5L12 4L19 7.5L12 11L5 7.5Z"
          fill="currentColor"
          fillOpacity="0.95"
        />
        <path
          d="M5 12.5L12 16L19 12.5"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M5 16.5L12 20L19 16.5"
          stroke="#2563EB"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
