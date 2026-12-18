import React from "react";

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="py-12 px-6 text-center flex flex-col items-center justify-center">
      {Icon && (
        <div className="w-10 h-10 rounded-xl bg-zinc-100 border border-zinc-200/80 text-zinc-500 flex items-center justify-center mb-3">
          <Icon className="w-5 h-5" strokeWidth={1.75} />
        </div>
      )}
      <h4 className="text-sm font-semibold text-zinc-900">{title}</h4>
      {description && (
        <p className="text-xs text-zinc-500 mt-1 max-w-sm leading-relaxed">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
