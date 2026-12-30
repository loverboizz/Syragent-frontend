import React, { useState, useEffect, useCallback } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  Download,
  ExternalLink,
  KeyRound,
  MessagesSquare,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Wrench,
} from "lucide-react";
import { API_BASE_URL, apiRequest, getToken } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import {
  FRAMEWORKS,
  buildClaudeUrl,
  buildStepAiPrompt,
  getBackendTokenSnippet,
  getFrontendIdentifySnippet,
  getOutboundVerifySnippet,
  getWidgetSnippet,
} from "../../utils/integrationSnippets";

const STEP_LABELS = {
  knowledge: { title: "1. Nạp Kho Tri thức (RAG)", actionTab: "knowledge", actionLabel: "Mở Kho Tri thức" },
  widget: { title: "2. Cài đặt Widget lên Website", actionTab: null, actionLabel: null },
  first_chat: { title: "3. Cuộc trò chuyện đầu tiên", actionTab: "conversations", actionLabel: "Xem hội thoại" },
  identity: { title: "4. Xác thực người dùng doanh nghiệp (Mức 2)", actionTab: null, actionLabel: null },
  identity_tool: { title: "5. Công cụ cá nhân hóa ({{$user_id}})", actionTab: "tools", actionLabel: "Mở Công cụ" },
};

const TROUBLESHOOTING_ROWS = [
  {
    symptom: "Ô Kiểm tra token báo \"không đúng định dạng JWT\"",
    cause: "Dán nhầm Identity Secret (từ nút Copy) hoặc dán cả JSON {\"identity_token\": \"...\"}",
    fix: "Chỉ dán chuỗi JWT bắt đầu bằng eyJ... (3 phần ngăn bởi dấu chấm) lấy từ route /api/syragent-token.",
  },
  {
    symptom: "401 identity_invalid (Sai chữ ký)",
    cause: "SYRAGENT_IDENTITY_SECRET sai dịch vụ, dính dấu < > / khoảng trắng, hoặc đã xoay khóa mới",
    fix: "Copy lại Identity Secret đúng dịch vụ, lưu vào .env backend rồi khởi động lại server.",
  },
  {
    symptom: "401 identity_expired / Phiên đăng nhập đã hết hạn",
    cause: "Token vượt quá thời gian exp mà chưa đăng ký hàm tự gia hạn",
    fix: "Gán window.SyragentWidget.onTokenExpired = fetchSyragentToken để widget tự xin token mới.",
  },
  {
    symptom: "Service not found or is currently inactive",
    cause: "Sai data-service hoặc dịch vụ đang bị tạm dừng",
    fix: "Kiểm tra mã dịch vụ khớp cột Mã dịch vụ và bật lại trạng thái hoạt động.",
  },
  {
    symptom: "Tool lỗi SSRF / Không gọi được localhost",
    cause: "Backend Syragent ở Production không thể gọi về 127.0.0.1 trên máy cá nhân",
    fix: "Dùng URL HTTPS công khai (deploy API hoặc mở tunnel ngrok/cloudflared) khi dùng Backend Production.",
  },
];

function CodeActionBar({ code, aiPrompt, copiedKey, copyId, onCopy }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        onClick={() => onCopy(code, `${copyId}-code`, "Đã sao chép đoạn mã.")}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-zinc-200 bg-white hover:bg-zinc-50 text-[11px] font-semibold text-zinc-700 cursor-pointer"
      >
        {copiedKey === `${copyId}-code` ? (
          <Check className="w-3.5 h-3.5 text-emerald-600" />
        ) : (
          <Copy className="w-3.5 h-3.5" />
        )}
        <span>{copiedKey === `${copyId}-code` ? "Đã chép" : "Copy code"}</span>
      </button>
      <button
        type="button"
        onClick={() => onCopy(aiPrompt, `${copyId}-ai`, "Đã sao chép Prompt cho Antigravity / Claude / Cursor.")}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-blue-200 bg-blue-50 hover:bg-blue-100/70 text-[11px] font-semibold text-blue-700 cursor-pointer"
      >
        {copiedKey === `${copyId}-ai` ? (
          <Check className="w-3.5 h-3.5 text-emerald-600" />
        ) : (
          <Sparkles className="w-3.5 h-3.5" />
        )}
        <span>{copiedKey === `${copyId}-ai` ? "Đã chép" : "Copy cho AI"}</span>
      </button>
      <a
        href={buildClaudeUrl(aiPrompt)}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-zinc-200 bg-white hover:bg-zinc-50 text-[11px] font-semibold text-zinc-700"
      >
        <span>Mở bằng Claude</span>
        <ExternalLink className="w-3 h-3" />
      </a>
    </div>
  );
}

export function SetupCenterTab({
  services = [],
  preselectedServiceId,
  onOpenEmbed,
  onSwitchTab,
}) {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canUpdateService = hasPermission("service:update");

  const [selectedServiceId, setSelectedServiceId] = useState(
    preselectedServiceId || services[0]?.id || ""
  );
  const [level, setLevel] = useState(2);
  const [framework, setFramework] = useState("express");
  const [statusData, setStatusData] = useState(null);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [downloadingKit, setDownloadingKit] = useState(false);
  const [copiedKey, setCopiedKey] = useState("");

  // Inline token verifier
  const [verifyInput, setVerifyInput] = useState("");
  const [verifyResult, setVerifyResult] = useState(null);
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    if (preselectedServiceId) setSelectedServiceId(preselectedServiceId);
  }, [preselectedServiceId]);

  useEffect(() => {
    if (!selectedServiceId && services.length > 0) {
      setSelectedServiceId(services[0].id);
    }
  }, [services, selectedServiceId]);

  const selectedService =
    services.find((s) => s.id === selectedServiceId) || services[0] || null;

  const apiBase =
    API_BASE_URL || (typeof window !== "undefined" ? window.location.origin : "");

  const activeServiceId = selectedService?.id || "";

  const fetchSetupStatus = useCallback(async (signal) => {
    if (!activeServiceId) return;
    setLoadingStatus(true);
    try {
      const data = await apiRequest(`/api/v1/services/${activeServiceId}/setup-status`, { signal });
      if (!signal?.aborted) setStatusData(data);
    } catch (err) {
      if (err?.name === "AbortError") return;
      showToast(err.message || "Không thể tải trạng thái cài đặt", "error");
    } finally {
      if (!signal?.aborted) setLoadingStatus(false);
    }
  }, [activeServiceId, showToast]);

  useEffect(() => {
    const ctrl = new AbortController();
    fetchSetupStatus(ctrl.signal);
    return () => ctrl.abort();
  }, [fetchSetupStatus]);

  const handleCopy = (text, key, msg) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    showToast(msg || "Đã sao chép vào clipboard.", "success");
    setTimeout(() => setCopiedKey(""), 2200);
  };

  const handleDownloadAiKit = async () => {
    if (!selectedService?.id) return;
    setDownloadingKit(true);
    try {
      const token = getToken();
      const res = await fetch(
        `${apiBase}/api/v1/services/${selectedService.id}/ai-kit.zip?level=${level}`,
        { headers: token ? { Authorization: `Bearer ${token}` } : {} }
      );
      if (!res.ok) throw new Error("Không thể tải bộ AI Kit.");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `syragent-ai-kit-${selectedService.code}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast("Đã tải bộ AI Kit (không chứa Identity Secret).", "success");
    } catch (err) {
      showToast(err.message || "Lỗi khi tải AI Kit", "error");
    } finally {
      setDownloadingKit(false);
    }
  };

  const handleVerifyToken = async () => {
    if (!selectedService?.id || !verifyInput.trim()) {
      showToast("Vui lòng dán identity_token (eyJ...) cần kiểm tra.", "error");
      return;
    }
    setVerifying(true);
    setVerifyResult(null);
    try {
      const data = await apiRequest(
        `/api/v1/services/${selectedService.id}/identity-config/verify-token`,
        { method: "POST", json: { token: verifyInput.trim() } }
      );
      setVerifyResult(data);
    } catch (err) {
      showToast(err.message || "Không thể kiểm tra token", "error");
    } finally {
      setVerifying(false);
    }
  };

  if (!selectedService) {
    return (
      <div className="bg-white rounded-xl border border-zinc-200 p-8 text-center space-y-3">
        <p className="text-sm font-semibold text-zinc-900">Chưa có dịch vụ nào để tích hợp</p>
        <p className="text-xs text-zinc-500">
          Hãy tạo một dịch vụ ở mục Quản lý Dịch vụ trước khi lấy mã nhúng và cấu hình xác thực.
        </p>
        <button
          type="button"
          onClick={() => onSwitchTab?.("services")}
          className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
        >
          Đi tới Quản lý Dịch vụ
        </button>
      </div>
    );
  }

  const ctx = {
    framework,
    apiBase,
    serviceCode: selectedService.code,
    serviceUrl: selectedService.service_url,
    level,
  };

  const fullAiPrompt = buildStepAiPrompt("full", ctx);
  const widgetCode = getWidgetSnippet(framework, ctx);
  const backendCode = getBackendTokenSnippet(framework);
  const frontendSdkCode = getFrontendIdentifySnippet(framework);
  const outboundCode = getOutboundVerifySnippet(framework);

  const visibleSteps = (statusData?.steps || []).filter(
    (s) => level === 2 || (s.key !== "identity" && s.key !== "identity_tool")
  );
  const doneCount = visibleSteps.filter((s) => s.done).length;
  const llmsTxtUrl = `${apiBase}/llms.txt`;
  const llmsFullUrl = `${apiBase}/llms-full.txt?service_code=${encodeURIComponent(selectedService.code)}`;

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Top Bar: Service Selector + Level Switcher */}
      <div className="bg-white rounded-xl border border-zinc-200/90 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-end gap-4 min-w-0">
          <div className="min-w-0 shrink-0">
            <label className="block text-[11px] font-semibold text-zinc-500 uppercase tracking-wider mb-1">
              Dịch vụ đang cấu hình
            </label>
            <select
              value={selectedService.id}
              onChange={(e) => {
                setSelectedServiceId(e.target.value);
                setVerifyResult(null);
              }}
              className="px-3 py-2 rounded-lg border border-zinc-200 bg-zinc-50 text-xs font-semibold text-zinc-900 outline-none focus:ring-2 focus:ring-blue-500 min-w-[240px]"
            >
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.code})
                </option>
              ))}
            </select>
          </div>
          <div className="text-[11px] text-zinc-500 sm:pb-2 truncate">
            Whitelist:{" "}
            <span className="font-mono text-zinc-800 font-medium">
              {selectedService.service_url}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-zinc-100 p-1 rounded-lg border border-zinc-200/70">
            <button
              type="button"
              onClick={() => setLevel(1)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                level === 1 ? "bg-white text-zinc-950 shadow-hairline" : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              Mức 1 · Widget &amp; RAG
            </button>
            <button
              type="button"
              onClick={() => setLevel(2)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                level === 2 ? "bg-white text-zinc-950 shadow-hairline" : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              Mức 2 · User &amp; API cá nhân
            </button>
          </div>
          <button
            type="button"
            onClick={() => onOpenEmbed?.(selectedService)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-semibold text-zinc-800 cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5 text-blue-600" />
            <span>Secret &amp; Mã nhúng</span>
          </button>
        </div>
      </div>

      {/* Section 1: Auto-Detected Live Checklist (Intercom-style) */}
      <div className="bg-white rounded-xl border border-zinc-200/90 p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-zinc-950">
              Trạng thái cài đặt tự phát hiện
            </h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              Các bước tự động chuyển xanh khi hệ thống ghi nhận dữ liệu thật từ website của bạn ({doneCount}/{visibleSteps.length} hoàn tất).
            </p>
          </div>
          <button
            type="button"
            onClick={fetchSetupStatus}
            disabled={loadingStatus}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-semibold text-zinc-700 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingStatus ? "animate-spin" : ""}`} />
            <span>Kiểm tra lại</span>
          </button>
        </div>

        {/* Warnings */}
        {statusData?.warnings?.length > 0 && (
          <div className="space-y-2">
            {statusData.warnings.map((w, idx) => (
              <div
                key={idx}
                className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>{w}</span>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {visibleSteps.map((step) => {
            const meta = STEP_LABELS[step.key] || { title: step.key };
            return (
              <div
                key={step.key}
                className={`p-3 rounded-lg border flex items-start justify-between gap-3 ${
                  step.done
                    ? "bg-emerald-50/40 border-emerald-200/80"
                    : "bg-zinc-50/60 border-zinc-200/80"
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  {step.done ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-zinc-900">{meta.title}</div>
                    <div className="text-[11px] text-zinc-500 mt-0.5 break-words">{step.detail}</div>
                  </div>
                </div>
                {meta.actionTab && (
                  <button
                    type="button"
                    onClick={() => onSwitchTab?.(meta.actionTab)}
                    className="shrink-0 text-[11px] font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-0.5 cursor-pointer"
                  >
                    <span>{meta.actionLabel}</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Section 2: AI Agent Integration Kit (Antigravity / Claude Code / Cursor + llms.txt) */}
      <div className="bg-white rounded-xl border border-blue-200/80 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
              <Sparkles className="w-4 h-4" />
              <span>Cài đặt tự động bằng AI Agent (Antigravity · Claude Code · Cursor)</span>
            </div>
            <p className="text-xs text-zinc-600 leading-relaxed max-w-2xl">
              Thay vì tự gắn từng đoạn mã, hãy tải bộ <strong>AI Kit</strong> (gồm{" "}
              <code className="font-mono text-zinc-900 bg-zinc-100 px-1 rounded">SKILL.md</code> +{" "}
              <code className="font-mono text-zinc-900 bg-zinc-100 px-1 rounded">AGENTS.md</code>, không chứa Identity Secret)
              hoặc copy prompt rồi nhờ Antigravity / Claude tự đọc dự án và tích hợp giúp bạn.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadAiKit}
              disabled={downloadingKit}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{downloadingKit ? "Đang tạo file..." : "Tải bộ AI Kit (.zip)"}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                handleCopy(fullAiPrompt, "full-ai", "Đã chép Prompt tích hợp đầy đủ cho Antigravity / Claude.")
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-semibold text-zinc-800 cursor-pointer"
            >
              {copiedKey === "full-ai" ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedKey === "full-ai" ? "Đã chép Prompt" : "Copy Prompt cho AI"}</span>
            </button>
            <a
              href={buildClaudeUrl(fullAiPrompt)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-semibold text-zinc-800"
            >
              <span>Mở bằng Claude</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          <div className="p-3 rounded-lg bg-zinc-50 border border-zinc-200/80 text-[11px] text-zinc-600 space-y-1">
            <div className="font-semibold text-zinc-800">Nơi đặt file trong dự án doanh nghiệp</div>
            <div>
              • <strong>Antigravity:</strong> đặt thư mục skill vào{" "}
              <code className="font-mono text-zinc-900">.agents/skills/syragent-integration/</code> +{" "}
              <code className="font-mono text-zinc-900">AGENTS.md</code>
            </div>
            <div>
              • <strong>Claude Code:</strong> đặt vào{" "}
              <code className="font-mono text-zinc-900">.claude/skills/syragent-integration/</code> (hoặc ghép vào{" "}
              <code className="font-mono text-zinc-900">CLAUDE.md</code>)
            </div>
          </div>

          <div className="p-3 rounded-lg bg-zinc-50 border border-zinc-200/80 text-[11px] text-zinc-600 space-y-1.5">
            <div className="font-semibold text-zinc-800">Tài liệu công khai cho AI đọc qua URL (llms.txt)</div>
            <div className="flex items-center justify-between gap-2">
              <a
                href={llmsTxtUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-blue-700 hover:underline truncate"
              >
                {llmsTxtUrl}
              </a>
              <button
                type="button"
                onClick={() => handleCopy(llmsTxtUrl, "llms-txt", "Đã chép URL llms.txt")}
                className="text-zinc-500 hover:text-zinc-900 shrink-0 cursor-pointer"
                title="Copy llms.txt"
              >
                {copiedKey === "llms-txt" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
            <div className="flex items-center justify-between gap-2">
              <a
                href={llmsFullUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-blue-700 hover:underline truncate"
              >
                {llmsFullUrl}
              </a>
              <button
                type="button"
                onClick={() => handleCopy(llmsFullUrl, "llms-full", "Đã chép URL llms-full.txt")}
                className="text-zinc-500 hover:text-zinc-900 shrink-0 cursor-pointer"
                title="Copy llms-full.txt"
              >
                {copiedKey === "llms-full" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Section 3: Framework Quickstart */}
      <div className="bg-white rounded-xl border border-zinc-200/90 p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-100 pb-4">
          <div>
            <h3 className="text-sm font-semibold text-zinc-950">Hướng dẫn cài đặt theo Framework</h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              Chọn công nghệ của website — toàn bộ mã bên dưới tự động điền sẵn mã dịch vụ{" "}
              <code className="font-mono text-zinc-800">{selectedService.code}</code>.
            </p>
          </div>
          <div className="flex flex-wrap gap-1 bg-zinc-100 p-1 rounded-lg border border-zinc-200/70">
            {FRAMEWORKS.map((fw) => (
              <button
                key={fw.id}
                type="button"
                onClick={() => setFramework(fw.id)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                  framework === fw.id
                    ? "bg-white text-zinc-950 shadow-hairline"
                    : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                {fw.label}
              </button>
            ))}
          </div>
        </div>

        {/* Step A: Embed Widget */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-semibold text-zinc-900">
              Bước 1 — Nhúng Chat Widget vào website
            </h4>
            <CodeActionBar
              code={widgetCode}
              aiPrompt={buildStepAiPrompt("widget", ctx)}
              copiedKey={copiedKey}
              copyId="step1"
              onCopy={handleCopy}
            />
          </div>
          <pre className="p-3.5 bg-zinc-950 text-zinc-100 font-mono text-[11px] rounded-lg border border-zinc-800 overflow-x-auto leading-relaxed">
            {widgetCode}
          </pre>
        </div>

        {level === 2 && (
          <>
            {/* Secret vs Token Callout */}
            <div className="p-3.5 rounded-lg bg-amber-50/70 border border-amber-200 text-xs text-amber-950 space-y-1.5">
              <div className="font-semibold flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Phân biệt nhanh để tránh lỗi thường gặp</span>
              </div>
              <ul className="list-disc pl-5 space-y-1 text-[11px] text-amber-900">
                <li>
                  <strong>Identity Secret</strong> (lấy ở nút <em>Secret &amp; Mã nhúng</em>): chỉ lưu vào biến môi trường{" "}
                  <code className="font-mono bg-white/80 px-1 rounded">SYRAGENT_IDENTITY_SECRET</code> ở Backend.{" "}
                  <strong>Không</strong> đặt ở Frontend, <strong>không</strong> dán vào ô kiểm tra JWT.
                </li>
                <li>
                  <strong>identity_token</strong> (JWT có 3 phần dạng <code className="font-mono">eyJ....eyJ....xxx</code>): do
                  Backend của bạn ký ra cho từng khách đăng nhập rồi truyền vào{" "}
                  <code className="font-mono">SyragentWidget.identify()</code>.
                </li>
              </ul>
            </div>

            {/* Step B: Backend JWT Route */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-semibold text-zinc-900">
                  Bước 2 — Backend doanh nghiệp ký HS256 JWT (cần <code className="font-mono">sub</code> &amp;{" "}
                  <code className="font-mono">exp</code>)
                </h4>
                <CodeActionBar
                  code={backendCode}
                  aiPrompt={buildStepAiPrompt("backend_jwt", ctx)}
                  copiedKey={copiedKey}
                  copyId="step2"
                  onCopy={handleCopy}
                />
              </div>
              <pre className="p-3.5 bg-zinc-950 text-zinc-100 font-mono text-[11px] rounded-lg border border-zinc-800 overflow-x-auto leading-relaxed">
                {backendCode}
              </pre>
            </div>

            {/* Step C: Frontend Identify + onTokenExpired + Logout */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-semibold text-zinc-900">
                  Bước 3 — Frontend gọi <code className="font-mono">identify()</code>, tự gia hạn{" "}
                  <code className="font-mono">onTokenExpired</code> &amp; <code className="font-mono">logout()</code>
                </h4>
                <CodeActionBar
                  code={frontendSdkCode}
                  aiPrompt={buildStepAiPrompt("frontend_sdk", ctx)}
                  copiedKey={copiedKey}
                  copyId="step3"
                  onCopy={handleCopy}
                />
              </div>
              <pre className="p-3.5 bg-zinc-950 text-zinc-100 font-mono text-[11px] rounded-lg border border-zinc-800 overflow-x-auto leading-relaxed">
                {frontendSdkCode}
              </pre>
            </div>

            {/* Step D: Zero-Trust Tool & Outbound Signature */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-semibold text-zinc-900">
                    Bước 4 — Tool cá nhân hóa (<code className="font-mono">{"{{$user_id}}"}</code>) &amp; Xác minh chữ ký ngược
                  </h4>
                  <p className="text-[11px] text-zinc-500 mt-0.5">
                    Trong tab <strong>Công cụ &amp; Hành động</strong>, đặt{" "}
                    <code className="font-mono text-zinc-800">{"{{$user_id}}"}</code> vào URL (ví dụ{" "}
                    <code className="font-mono text-zinc-800">/api/orders?customer_id={"{{"}$user_id{"}}"}</code>) và{" "}
                    <strong>không khai báo</strong> <code className="font-mono">user_id</code> trong Tham số.
                  </p>
                </div>
                <CodeActionBar
                  code={outboundCode}
                  aiPrompt={buildStepAiPrompt("tools_verify", ctx)}
                  copiedKey={copiedKey}
                  copyId="step4"
                  onCopy={handleCopy}
                />
              </div>
              <pre className="p-3.5 bg-zinc-950 text-zinc-100 font-mono text-[11px] rounded-lg border border-zinc-800 overflow-x-auto leading-relaxed">
                {outboundCode}
              </pre>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onSwitchTab?.("tools")}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-xs font-semibold text-zinc-800 cursor-pointer"
                >
                  <Wrench className="w-3.5 h-3.5 text-blue-600" />
                  <span>Mở Công cụ &amp; Test với User giả lập</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchTab?.("conversations")}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-xs font-semibold text-zinc-800 cursor-pointer"
                >
                  <MessagesSquare className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Xem phiên đã xác thực trong Cuộc trò chuyện</span>
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Section 4: Inline Token Verifier (Level 2) */}
      {level === 2 && canUpdateService && (
        <div className="bg-white rounded-xl border border-zinc-200/90 p-5 space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-zinc-950">Kiểm tra token tích hợp (chẩn đoán nhanh)</h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              Dán một <code className="font-mono text-zinc-800">identity_token</code> thật (bắt đầu bằng{" "}
              <code className="font-mono text-zinc-800">eyJ...</code>) do Backend của bạn ký để kiểm tra chữ ký và hạn{" "}
              <code className="font-mono">exp</code>. Token không bao giờ được lưu hay ghi log.
            </p>
          </div>
          <textarea
            rows={2}
            value={verifyInput}
            onChange={(e) => setVerifyInput(e.target.value)}
            placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
            aria-label="Identity token cần kiểm tra"
            className="w-full p-2.5 rounded-lg border border-zinc-200 bg-zinc-50 font-mono text-xs outline-none focus:ring-2 focus:ring-blue-500 resize-none"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleVerifyToken}
              disabled={verifying}
              className="px-3.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              {verifying ? "Đang kiểm tra..." : "Kiểm tra token"}
            </button>
          </div>
          {verifyResult && (
            <div
              className={`p-3 rounded-lg border text-xs space-y-1 ${
                verifyResult.valid
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : "bg-rose-50 border-rose-200 text-rose-800"
              }`}
            >
              <div className="font-semibold">{verifyResult.message}</div>
              {verifyResult.claims && (
                <div className="font-mono text-[11px]">
                  sub={verifyResult.claims.sub} · name={verifyResult.claims.name || "-"} · email=
                  {verifyResult.claims.email || "-"} · role={verifyResult.claims.role || "-"}
                </div>
              )}
              {verifyResult.expires_in_seconds !== null &&
                verifyResult.expires_in_seconds !== undefined && (
                  <div className="text-[11px]">
                    {verifyResult.expires_in_seconds >= 0
                      ? `Còn hiệu lực ${verifyResult.expires_in_seconds} giây`
                      : `Đã hết hạn ${Math.abs(verifyResult.expires_in_seconds)} giây trước`}
                  </div>
                )}
            </div>
          )}
        </div>
      )}

      {/* Section 5: Troubleshooting Table */}
      <div className="bg-white rounded-xl border border-zinc-200/90 p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-zinc-600" />
            <h3 className="text-sm font-semibold text-zinc-950">Xử lý lỗi thường gặp</h3>
          </div>
          <a
            href={`${apiBase}/docs/troubleshooting.md?service_code=${encodeURIComponent(selectedService.code)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1"
          >
            <span>Xem bản Markdown đầy đủ</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-zinc-200 text-zinc-500">
                <th className="py-2 pr-3 font-semibold">Triệu chứng</th>
                <th className="py-2 pr-3 font-semibold">Nguyên nhân</th>
                <th className="py-2 font-semibold">Cách xử lý</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {TROUBLESHOOTING_ROWS.map((row, idx) => (
                <tr key={idx} className="align-top">
                  <td className="py-2.5 pr-3 font-medium text-zinc-900">{row.symptom}</td>
                  <td className="py-2.5 pr-3 text-zinc-600">{row.cause}</td>
                  <td className="py-2.5 text-zinc-700">{row.fix}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
