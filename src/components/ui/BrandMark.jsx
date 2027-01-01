import React from "react";

/**
 * Syragent Obsidian Ribbon "S" Brand Mark — two interlocking geometric ribbons.
 */
export function BrandMark({ className = "w-7 h-7", dark = false }) {
  return (
    <div
      className={`${className} rounded-lg flex items-center justify-center shrink-0 ${
        dark ? "bg-white text-zinc-950" : "bg-zinc-950 text-white"
      }`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="w-[74%] h-[74%]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <g transform="rotate(-45 12 12)">
          <path
            d="M16.8 11.4V7.6A3.2 3.2 0 0 0 10.4 7.6V16.4"
            stroke="currentColor"
            strokeWidth="2.45"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M7.2 12.6V16.4A3.2 3.2 0 0 0 13.6 16.4V7.6"
            stroke="#2563EB"
            strokeWidth="2.45"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </svg>
    </div>
  );
}
