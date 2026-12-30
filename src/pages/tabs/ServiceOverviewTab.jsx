import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BookOpen,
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
  knowledge: {
    order: 1,
    phase: 1,
    title: "Nạp tài liệu vào Kho Tri thức (RAG)",
    whatToDo:
      "Tải lên ít nhất 1 file PDF, Word, Excel, văn bản hoặc Q&A để trợ lý AI có kiến thức trả lời chính xác về sản phẩm/dịch vụ của bạn.",
    nextHint: "Sau khi nạp xong tài liệu, bước tiếp theo là dán mã nhúng Widget lên website.",
    tab: "knowledge",
    action: "Nạp tài liệu ngay",
    docSlug: "overview",
  },
  widget: {
    order: 2,
    phase: 1,
    title: "Nhúng Chat Widget lên website của bạn",
    whatToDo:
      "Sao chép đúng 1 dòng thẻ <script> bên dưới và dán trước thẻ </body> của website (đảm bảo domain khớp Website Whitelist). Hoặc copy lệnh đưa cho AI Agent tự cài giúp.",
    nextHint: "Khi website tải widget lên, mục này sẽ tự động chuyển xanh và bạn có thể chat thử ở Bước 3.",
    tab: null,
    action: "Copy mã nhúng 1 dòng",
    docSlug: "quickstart",
  },
  first_chat: {
    order: 3,
    phase: 1,
    title: "Gửi tin nhắn thử đầu tiên",
    whatToDo:
      "Mở website của bạn (hoặc khung Chat thử trong Cấu hình Trợ lý AI), hỏi thử 1 câu có trong tài liệu vừa nạp và kiểm tra lịch sử ở tab Cuộc trò chuyện.",
    nextHint: "Hoàn tất bước này là Trợ lý hỏi đáp tài liệu (Mức 1) đã chạy hoàn chỉnh!",
    tab: "conversations",
    action: "Xem Cuộc trò chuyện",
    docSlug: "quickstart",
  },
  identity: {
    order: 4,
    phase: 2,
    title: "Xác thực người dùng doanh nghiệp (Mức 2 · tùy chọn)",
    whatToDo:
      "Nếu website của bạn có tài khoản đăng nhập và muốn AI biết chính xác khách là ai, copy Identity Secret ở Cài đặt dịch vụ đặt vào biến môi trường backend rồi ký JWT HS256.",
    nextHint: "Sau khi xác thực danh tính, bạn có thể gắn API doanh nghiệp ở Bước 5 để AI tra dữ liệu riêng.",
    tab: "settings",
    action: "Lấy Identity Secret",
    docSlug: "identity-verification",
  },
  identity_tool: {
    order: 5,
    phase: 2,
    title: "Kết nối Công cụ gọi API doanh nghiệp (Mức 2 · tùy chọn)",
    whatToDo:
      "Đăng ký URL HTTPS công khai của API nghiệp vụ trên backend doanh nghiệp bạn (VD: https://api.cuahang.vn/api/orders?customer_id={{$user_id}}). Bạn có thể nhờ AI Agent xuất sẵn JSON rồi bấm \"Nhập nhanh từ JSON\".",
    nextHint: "Dùng nút Test trên công cụ với User giả lập để kiểm tra API trả dữ liệu thật.",
    tab: "tools",
    action: "Mở Công cụ & Hành động",
    docSlug: "tools-zero-trust",
  },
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
  const totalSteps = steps.length || 5;
  const phase1Steps = steps.filter((s) => STEP_META[s.key]?.phase === 1);
  const phase2Steps = steps.filter((s) => STEP_META[s.key]?.phase === 2);
  const phase1Complete =
    phase1Steps.length > 0 && phase1Steps.every((s) => s.done);
  const nextStep = steps.find((s) => !s.done) || null;
  const nextMeta = nextStep ? STEP_META[nextStep.key] : null;
  const progressPct = Math.round((doneCount / totalSteps) * 100);

  const docsPath = `/docs/overview?service=${encodeURIComponent(service.code)}${agentLevel === 1 ? "&level=1" : ""}`;

  const handleCopy = (text, key, msg) => {
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    showToast(msg, "success");
    setTimeout(() => setCopiedKey(""), 2000);
  };

  const handleNextStepAction = () => {
    if (!nextStep || !nextMeta) return;
    if (nextMeta.tab) {
      onSwitchTab?.(nextMeta.tab);
      return;
    }
    if (nextStep.key === "widget") {
      handleCopy(
        scriptTag,
        "script",
        "Đã sao chép thẻ script. Dán ngay trước thẻ </body> của website."
      );
      document.getElementById("service-embed-card")?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* 0. Guided Next-Step Banner — tells the user exactly what to do right now & what comes next */}
      {!loadingStatus && steps.length > 0 && nextStep && nextMeta && (
        <div className="bg-white rounded-xl border border-blue-200/90 shadow-hairline overflow-hidden">
          <div className="px-5 py-3.5 bg-blue-50/70 border-b border-blue-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-blue-600 text-white text-[11px] font-bold shrink-0">
                {nextMeta.order}
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10.5px] font-mono font-bold uppercase tracking-wider text-blue-700">
                    Bước tiếp theo cần làm · {nextMeta.order}/{totalSteps}
                  </span>
                  {phase1Complete && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-semibold">
                      <CheckCircle2 className="w-3 h-3" />
                      Mức 1 đã sẵn sàng — các bước sau là tùy chọn
                    </span>
                  )}
                </div>
                <h2 className="text-sm font-bold text-zinc-950 mt-0.5">
                  {nextMeta.title}
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[11px] font-mono font-semibold text-zinc-600 tabular-nums">
                {doneCount}/{totalSteps} bước ({progressPct}%)
              </span>
              <div className="w-24 h-1.5 rounded-full bg-blue-100 overflow-hidden">
                <div
                  className="h-full bg-blue-600 rounded-full transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <p className="text-xs text-zinc-700 leading-relaxed">{nextMeta.whatToDo}</p>
              <p className="text-[11px] text-zinc-500">
                <strong className="text-zinc-700">Tiếp theo:</strong> {nextMeta.nextHint}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleNextStepAction}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <span>{nextMeta.action}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onOpenDocs?.(
                    `/docs/${nextMeta.docSlug}?service=${encodeURIComponent(service.code)}`
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 text-xs font-semibold cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 text-zinc-500" />
                <span>Xem hướng dẫn bước này</span>
              </button>
            </div>
          </div>
        </div>
      )}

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
          value={loadingStatus ? "—" : `${doneCount}/${totalSteps} bước`}
          subtext="Tự phát hiện từ lưu lượng thực tế"
          icon={CheckCircle2}
          trendTone={doneCount === totalSteps && steps.length > 0 ? "positive" : "neutral"}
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

      {/* 2. Quick Embed & AI Agent + Ordered 5-Step Roadmap */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 cols: 1-Line Embed + 1-Step AI Agent Handoff */}
        <div className="lg:col-span-7 space-y-5">
          {/* 1-Line Script Card */}
          <div
            id="service-embed-card"
            className="bg-white rounded-xl border border-zinc-200/90 p-5 shadow-hairline space-y-3.5"
          >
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

        {/* Right 5 cols: Ordered 2-Phase Setup Roadmap */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-zinc-200/90 p-5 shadow-hairline space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-zinc-950">Lộ trình thiết lập theo thứ tự</h2>
              <p className="text-[11px] text-zinc-500 mt-0.5">
                Tự động đánh dấu xanh khi hệ thống nhận dữ liệu thật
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

          {steps.length === 0 && loadingStatus ? (
            <div className="py-8 text-center text-xs text-zinc-400">
              Đang kiểm tra trạng thái dịch vụ...
            </div>
          ) : (
            <div className="space-y-4">
              {[
                {
                  label: "Giai đoạn 1 · Cơ bản (Mức 1 — chạy ngay sau Bước 3)",
                  items: phase1Steps,
                },
                {
                  label: "Giai đoạn 2 · Cá nhân hóa & API doanh nghiệp (Tùy chọn)",
                  items: phase2Steps,
                },
              ].map((group) => (
                <div key={group.label} className="space-y-2">
                  <div className="text-[10.5px] font-semibold uppercase tracking-wider text-zinc-500 px-0.5">
                    {group.label}
                  </div>
                  {group.items.map((step) => {
                    const meta = STEP_META[step.key] || { order: "", title: step.key };
                    const isCurrent = nextStep?.key === step.key;
                    return (
                      <div
                        key={step.key}
                        className={`p-3 rounded-lg border flex items-start justify-between gap-2.5 transition-colors ${
                          step.done
                            ? "bg-emerald-50/40 border-emerald-200/80"
                            : isCurrent
                              ? "bg-blue-50/60 border-blue-300 ring-1 ring-blue-200/70"
                              : "bg-zinc-50/60 border-zinc-200/80"
                        }`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          {step.done ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          ) : isCurrent ? (
                            <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-blue-600 text-white text-[10px] font-bold shrink-0 mt-0.5">
                              {meta.order}
                            </span>
                          ) : (
                            <Circle className="w-4 h-4 text-zinc-300 shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-semibold text-zinc-900">
                                {meta.order}. {meta.title}
                              </span>
                              {isCurrent && (
                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-blue-600 text-white">
                                  Tiếp theo
                                </span>
                              )}
                            </div>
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
                  })}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
