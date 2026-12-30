import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Circle,
  Code2,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  FileCode2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { API_BASE_URL, apiRequest } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { StatCard } from "../../components/ui/StatCard";
import { buildAgentPrompt, buildDocsUrls } from "../../utils/docsHelpers";

const STEP_META = {
  knowledge: { title: "1. Nạp Kho Tri thức (RAG)", tab: "knowledge", action: "Mở Kho Tri thức" },
  widget: { title: "2. Nhúng Chat Widget lên website", tab: null, action: null },
  first_chat: { title: "3. Nhận cuộc trò chuyện đầu tiên", tab: "conversations", action: "Xem hội thoại" },
  identity: { title: "4. Xác thực người dùng (Mức 2)", tab: "settings", action: "Cài đặt Secret" },
  identity_tool: { title: "5. Công cụ cá nhân hóa ({{$user_id}})", tab: "tools", action: "Mở Công cụ" },
};

function formatNumber(n) {
  return new Intl.NumberFormat("vi-VN").format(Math.round(Number(n || 0)));
}

export function ServiceOverviewTab({ service, onSwitchTab, onOpenDocs }) {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();

  const canReadUsage = hasPermission("usage:read");
  const [agentLevel, setAgentLevel] = useState(2);
  const [setupStatus, setSetupStatus] = useState(null);
  const [usageSummary, setUsageSummary] = useState(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [copiedKey, setCopiedKey] = useState("");

  const apiBase =
    API_BASE_URL || (typeof window !== "undefined" ? window.location.origin : "");

  const fetchOverview = useCallback(
    async (signal) => {
      if (!service?.id) return;
      setLoadingStatus(true);
      try {
        const [stData, uData] = await Promise.all([
          apiRequest(`/api/v1/services/${service.id}/setup-status`, { signal }).catch(() => null),
          canReadUsage
            ? apiRequest(`/api/v1/usage/summary?days=30&service_id=${service.id}`, {
                signal,
              }).catch(() => null)
            : Promise.resolve(null),
        ]);
        if (!signal?.aborted) {
          setSetupStatus(stData);
          setUsageSummary(uData);
        }
      } finally {
        if (!signal?.aborted) setLoadingStatus(false);
      }
    },
    [service?.id, canReadUsage]
  );

  useEffect(() => {
    const ctrl = new AbortController();
    fetchOverview(ctrl.signal);
    return () => ctrl.abort();
  }, [fetchOverview]);

  const docUrls = useMemo(
    () => buildDocsUrls({ apiBase, serviceCode: service?.code, level: agentLevel }),
    [apiBase, service?.code, agentLevel]
  );

  const agentPrompt = useMemo(
    () => buildAgentPrompt({ apiBase, serviceCode: service?.code, level: agentLevel }),
    [apiBase, service?.code, agentLevel]
  );

  if (!service) return null;

  const cleanModel = (service.agent?.model_name || "").replace(/^models\//, "");
  const scriptTag = `<script src="${docUrls.apiBase}/widget.js" data-service="${service.code}" defer></script>`;
  const steps = setupStatus?.steps || [];
  const doneCount = steps.filter((s) => s.done).length;
  const docsPath = `/docs?service=${encodeURIComponent(service.code)}${agentLevel === 1 ? "&level=1" : ""}`;

  const handleCopy = (text, key, msg) => {
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    showToast(msg, "success");
    setTimeout(() => setCopiedKey(""), 2000);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* 1. Service-Specific KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Mô hình AI đang chạy"
          value={service.agent ? cleanModel || "gemini-3.6-flash" : "Chưa cấu hình"}
          subtext={service.is_active ? "Dịch vụ đang hoạt động" : "Dịch vụ đang tạm dừng"}
          icon={Cpu}
          trendTone={service.is_active ? "positive" : "neutral"}
        />
        <StatCard
          label="Tiến độ triển khai"
          value={loadingStatus ? "—" : `${doneCount}/${steps.length || 5} bước`}
          subtext="Tự phát hiện từ lưu lượng thực tế"
          icon={CheckCircle2}
          trendTone={doneCount === steps.length && steps.length > 0 ? "positive" : "neutral"}
        />
        <StatCard
          label="Lượt gọi AI (30 ngày)"
          value={
            !canReadUsage
              ? "—"
              : loadingStatus
                ? "—"
                : formatNumber(usageSummary?.total_requests)
          }
          subtext={canReadUsage ? "Tính riêng cho dịch vụ này" : "Cần quyền usage:read"}
          icon={Activity}
        />
        <StatCard
          label="Token tiêu thụ (30 ngày)"
          value={
            !canReadUsage
              ? "—"
              : loadingStatus
                ? "—"
                : formatNumber(usageSummary?.total_tokens)
          }
          subtext={
            canReadUsage && usageSummary
              ? `Ước tính ≈ ${formatNumber(usageSummary.estimated_cost_vnd)} ₫`
              : "Widget, Playground & RAG"
          }
          icon={Zap}
        />
      </div>

      {/* 2. Quick Embed & AI Agent + Auto-Detected Checklist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 cols: 1-Line Embed + 1-Step AI Agent Handoff */}
        <div className="lg:col-span-7 space-y-5">
          {/* 1-Line Script Card */}
          <div className="bg-white rounded-xl border border-zinc-200/90 p-5 shadow-hairline space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Code2 className="w-4 h-4 text-blue-600" strokeWidth={1.75} />
                <h2 className="text-sm font-semibold text-zinc-950">Mã nhúng Chat Widget (1 dòng)</h2>
              </div>
              <button
                type="button"
                onClick={() =>
                  handleCopy(
                    scriptTag,
                    "script",
                    "Đã sao chép thẻ script. Dán ngay trước thẻ </body> của website."
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                {copiedKey === "script" ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedKey === "script" ? "Đã sao chép" : "Copy mã nhúng"}</span>
              </button>
            </div>

            <pre className="p-3.5 rounded-lg bg-zinc-950 text-zinc-100 font-mono text-xs overflow-x-auto border border-zinc-800 leading-relaxed">
              <code>{scriptTag}</code>
            </pre>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500">
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span className="truncate">
                  Whitelist:{" "}
                  <strong className="font-mono text-zinc-800">{service.service_url}</strong>
                </span>
              </span>
              <button
                type="button"
                onClick={() => onSwitchTab?.("settings")}
                className="text-blue-600 hover:text-blue-700 font-semibold cursor-pointer shrink-0"
              >
                Đổi whitelist &amp; Secret →
              </button>
            </div>
          </div>

          {/* 1-Step AI Agent Handoff Card */}
          <div className="bg-white rounded-xl border border-blue-200/90 p-5 shadow-hairline space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
                  <Sparkles className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-zinc-950">
                    Đưa cho AI Agent tự cài đặt (1 bước)
                  </h2>
                  <p className="text-[11px] text-zinc-500">
                    Dán cho Antigravity, Claude Code, Cursor hoặc gửi link tài liệu cho lập trình viên.
                  </p>
                </div>
              </div>

              <div className="inline-flex bg-zinc-100 p-0.5 rounded-lg border border-zinc-200/80 self-start shrink-0">
                <button
                  type="button"
                  onClick={() => setAgentLevel(1)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                    agentLevel === 1
                      ? "bg-white text-zinc-950 shadow-hairline"
                      : "text-zinc-600 hover:text-zinc-900"
                  }`}
                >
                  Mức 1 · Widget
                </button>
                <button
                  type="button"
                  onClick={() => setAgentLevel(2)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                    agentLevel === 2
                      ? "bg-white text-zinc-950 shadow-hairline"
                      : "text-zinc-600 hover:text-zinc-900"
                  }`}
                >
                  Mức 2 · User &amp; API
                </button>
              </div>
            </div>

            <div className="rounded-lg bg-zinc-950 text-zinc-200 px-3.5 py-2.5 font-mono text-[11.5px] leading-relaxed overflow-x-auto border border-zinc-800 whitespace-pre-wrap break-all sm:break-normal">
              {agentPrompt}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  handleCopy(
                    agentPrompt,
                    "agent-prompt",
                    "Đã sao chép lệnh + link cho AI Agent."
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
              >
                {copiedKey === "agent-prompt" ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedKey === "agent-prompt" ? "Đã sao chép" : "Copy lệnh cho Agent"}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  handleCopy(docUrls.llmsFullUrl, "llms-link", "Đã sao chép link llms-full.txt.")
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-800 text-xs font-semibold cursor-pointer"
              >
                {copiedKey === "llms-link" ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <FileCode2 className="w-3.5 h-3.5 text-zinc-500" />
                )}
                <span>{copiedKey === "llms-link" ? "Đã chép link" : "Copy link"}</span>
              </button>

              <a
                href={docUrls.readmeDownloadUrl}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-800 text-xs font-semibold"
              >
                <Download className="w-3.5 h-3.5 text-zinc-500" />
                <span>README.md</span>
              </a>

              <button
                type="button"
                onClick={() => onOpenDocs?.(docsPath)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50/70 hover:bg-blue-100/70 text-blue-700 text-xs font-semibold cursor-pointer"
              >
                <span>Mở trang Tài liệu</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>

        {/* Right 5 cols: Live Auto-Detected 5-Step Checklist */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-zinc-200/90 p-5 shadow-hairline space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-zinc-950">Trạng thái cài đặt</h2>
              <p className="text-[11px] text-zinc-500 mt-0.5">
                Tự động cập nhật khi hệ thống nhận dữ liệu thật
              </p>
            </div>
            <button
              type="button"
              onClick={() => fetchOverview()}
              disabled={loadingStatus}
              className="p-1.5 rounded-lg border border-zinc-200 text-zinc-500 hover:text-zinc-900 hover:bg-zinc-50 cursor-pointer disabled:opacity-50"
              title="Kiểm tra lại"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingStatus ? "animate-spin" : ""}`} />
            </button>
          </div>

          {setupStatus?.warnings?.length > 0 && (
            <div className="space-y-2">
              {setupStatus.warnings.map((w, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-[11.5px] text-amber-900 flex items-start gap-2 leading-relaxed"
                >
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>{w}</span>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2">
            {steps.length === 0 && loadingStatus ? (
              <div className="py-8 text-center text-xs text-zinc-400">
                Đang kiểm tra trạng thái dịch vụ...
              </div>
            ) : (
              steps.map((step) => {
                const meta = STEP_META[step.key] || { title: step.key };
                return (
                  <div
                    key={step.key}
                    className={`p-3 rounded-lg border flex items-start justify-between gap-2.5 ${
                      step.done
                        ? "bg-emerald-50/40 border-emerald-200/80"
                        : "bg-zinc-50/60 border-zinc-200/80"
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      {step.done ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="w-4 h-4 text-zinc-300 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-zinc-900">{meta.title}</div>
                        <div className="text-[11px] text-zinc-500 mt-0.5 break-words">
                          {step.detail}
                        </div>
                      </div>
                    </div>

                    {meta.tab && (
                      <button
                        type="button"
                        onClick={() => onSwitchTab?.(meta.tab)}
                        className="shrink-0 inline-flex items-center gap-0.5 text-[11px] font-semibold text-blue-600 hover:text-blue-700 cursor-pointer mt-0.5"
                      >
                        <span>Mở</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
