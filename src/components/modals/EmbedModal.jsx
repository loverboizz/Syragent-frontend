import React, { useState } from "react";
import { Check, Code2, Copy, ShieldCheck } from "lucide-react";
import { useToast } from "../../context/ToastContext";
import { API_BASE_URL } from "../../api/client";
import { ModalShell } from "../ui/ModalShell";

export function EmbedModal({ isOpen, onClose, service }) {
  const [copied, setCopied] = useState(false);
  const { showToast } = useToast();

  if (!service) return null;

  const backendUrl =
    API_BASE_URL || (typeof window !== "undefined" ? window.location.origin : "");
  const scriptTag = `<!-- Syragent Embeddable Chat Widget -->\n<script src="${backendUrl}/widget.js" data-service="${service.code}" defer></script>`;

  const handleCopy = () => {
    navigator.clipboard.writeText(scriptTag);
    setCopied(true);
    showToast("Đã sao chép mã nhúng. Dán vào trước thẻ </body> của website.", "success");
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title="Mã nhúng Chat Widget"
      subtitle={`Dịch vụ: ${service.name} (${service.code})`}
      icon={Code2}
      maxWidth="max-w-lg"
    >
      <div className="p-5 space-y-4">
        <p className="text-xs text-zinc-600 leading-relaxed">
          Sao chép đoạn script dưới đây và dán vào trước thẻ đóng{" "}
          <code className="text-zinc-900 bg-zinc-100 px-1.5 py-0.5 rounded font-mono text-[11px] border border-zinc-200">
            &lt;/body&gt;
          </code>{" "}
          trên website của bạn:
        </p>

        <textarea
          readOnly
          rows={4}
          value={scriptTag}
          onClick={(e) => e.target.select()}
          aria-label="Mã nhúng script Widget"
          className="w-full p-3.5 bg-zinc-950 text-zinc-100 font-mono text-xs rounded-lg outline-none border border-zinc-800 select-all resize-none leading-relaxed"
        />

        <button
          type="button"
          onClick={handleCopy}
          className={`w-full py-2.5 px-4 rounded-lg font-semibold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer ${copied
              ? "bg-emerald-600 text-white"
              : "bg-blue-600 hover:bg-blue-700 text-white"
            }`}
        >
          {copied ? (
            <>
              <Check className="w-4 h-4" strokeWidth={2} />
              <span>Đã sao chép vào clipboard</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Sao chép mã nhúng</span>
            </>
          )}
        </button>

        <div className="p-3 rounded-lg bg-zinc-50 border border-zinc-200/90 text-[11px] text-zinc-600 flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-zinc-500 shrink-0 mt-0.5" strokeWidth={1.75} />
          <div>
            <div className="font-semibold text-zinc-800">Bảo mật tên miền (Whitelist)</div>
            <div className="mt-0.5">
              Website nhúng phải khớp URL đã khai báo:{" "}
              <span className="font-mono text-zinc-900 font-medium">{service.service_url}</span>
            </div>
          </div>
        </div>
      </div>
    </ModalShell>
  );
}
