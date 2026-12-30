import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

/**
 * Unified accessible Modal Shell:
 * - Rendered via React Portal directly into document.body so parent `space-y-*`
 *   containers never push the fixed backdrop down by 24px
 * - Closes on Escape key and backdrop click
 * - Consistent hairline border, crisp 12px radius, clean header & scrollable body
 */
export function ModalShell({
  isOpen,
  onClose,
  title,
  subtitle,
  icon: Icon,
  maxWidth = "max-w-lg",
  children,
}) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      className="fixed inset-0 !mt-0 z-[99999] bg-zinc-950/45 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div
        className={`bg-white rounded-xl w-full ${maxWidth} max-h-[90vh] flex flex-col border border-zinc-200 shadow-elevated overflow-hidden`}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-zinc-200/80 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            {Icon && (
              <div className="w-8 h-8 rounded-lg bg-zinc-100 border border-zinc-200/80 text-zinc-700 flex items-center justify-center shrink-0 mt-0.5">
                <Icon className="w-4 h-4" strokeWidth={1.75} />
              </div>
            )}
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-zinc-950 leading-snug">{title}</h3>
              {subtitle && (
                <p className="text-xs text-zinc-500 mt-0.5 leading-relaxed">{subtitle}</p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        {children}
      </div>
    </div>
  );

  if (typeof document !== "undefined") {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
}
