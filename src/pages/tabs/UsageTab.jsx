import React, { useState, useEffect, useCallback } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cpu,
  DollarSign,
  Download,
  Filter,
  Gauge,
  Layers,
  RefreshCw,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  Zap,
} from "lucide-react";
import { apiRequest, API_BASE_URL, getToken } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { ModalShell } from "../../components/ui/ModalShell";
import { UsageTimeseriesChart } from "../../components/usage/UsageTimeseriesChart";

const PLAN_PRESETS = {
  STARTER: { label: "Starter", tokens: 1_000_000, requests: 5_000 },
  GROWTH: { label: "Growth", tokens: 10_000_000, requests: 50_000 },
  PRO: { label: "Pro", tokens: 35_000_000, requests: 200_000 },
  ENTERPRISE: { label: "Enterprise", tokens: 120_000_000, requests: 1_000_000 },
};

const OPERATION_LABELS = {
  CHAT_STREAM: { label: "Widget Stream", cls: "bg-sky-50 text-sky-700 border-sky-200" },
  CHAT_SYNC: { label: "Widget Sync", cls: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  REACT_LOOP: { label: "ReAct Tool", cls: "bg-violet-50 text-violet-700 border-violet-200" },
  PLAYGROUND: { label: "Playground", cls: "bg-teal-50 text-teal-700 border-teal-200" },
  EMBEDDING: { label: "RAG Embedding", cls: "bg-amber-50 text-amber-700 border-amber-200" },
};

const STATUS_BADGES = {
  success: { label: "Thành công", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  error: { label: "Lỗi AI", cls: "bg-rose-50 text-rose-700 border-rose-200" },
  quota_exceeded: { label: "Vượt hạn mức", cls: "bg-orange-50 text-orange-700 border-orange-200" },
};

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

function formatDateTime(isoStr) {
  if (!isoStr) return "—";
  try {
    return new Date(isoStr).toLocaleString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return isoStr;
  }
}

export function UsageTab({
  services = [],
  lockedServiceId = null,
  scope = "company",
  onOpenBilling,
}) {
  const { user, isSuperAdmin, hasPermission } = useAuth();
  const { showToast } = useToast();

  const isServiceScope = scope === "service" && Boolean(lockedServiceId);
  const canRead = hasPermission("usage:read");
  const canManage = hasPermission("usage:manage");
  const canEditCompanyQuota =
    canManage && (isSuperAdmin || user?.service_scope_mode !== "SELECTED");

  // Filters
  const [days, setDays] = useState(30);
  const [selectedServiceId, setSelectedServiceId] = useState(lockedServiceId || "");
  const activeServiceId = isServiceScope ? lockedServiceId : selectedServiceId;
  const [chartMetric, setChartMetric] = useState("tokens"); // "tokens" | "requests" | "cost"

  // Logs filters & pagination
  const [logOperation, setLogOperation] = useState("");
  const [logStatus, setLogStatus] = useState("");
  const [logPage, setLogPage] = useState(0);
  const LOG_PAGE_SIZE = 20;

  // Data state
  const [summary, setSummary] = useState(null);
  const [timeseries, setTimeseries] = useState([]);
  const [breakdown, setBreakdown] = useState({ by_model: [], by_service: [] });
  const [logsPage, setLogsPage] = useState({ total: 0, items: [] });
  const [quotaConfig, setQuotaConfig] = useState(null);

  const [loading, setLoading] = useState(true);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Quota Modal State
  const [isQuotaModalOpen, setIsQuotaModalOpen] = useState(false);
  const [savingQuota, setSavingQuota] = useState(false);
  const [quotaForm, setQuotaForm] = useState({
    plan_name: "STARTER",
    monthly_token_limit: 1_000_000,
    monthly_request_limit: 5_000,
    warning_threshold_pct: 80,
    enforcement_mode: "WARN_ONLY",
    service_limits: {}, // { [service_id]: string }
  });

  const fetchOverviewData = useCallback(async (signal) => {
    if (!canRead) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const qs = new URLSearchParams({ days: String(days) });
      if (activeServiceId) qs.set("service_id", activeServiceId);

      const [sumData, tsData] = await Promise.all([
        apiRequest(`/api/v1/usage/summary?${qs.toString()}`, { signal }),
        apiRequest(`/api/v1/usage/timeseries?${qs.toString()}`, { signal }),
      ]);
      if (signal?.aborted) return;
      setSummary(sumData);
      setTimeseries(tsData || []);
    } catch (err) {
      if (err?.name === "AbortError") return;
      showToast(err.message || "Không thể tải dữ liệu thống kê sử dụng AI.", "error");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [canRead, days, activeServiceId, showToast]);

  const fetchCompanyBreakdownAndQuota = useCallback(async (signal) => {
    if (!canRead || isServiceScope) return;
    try {
      const [bdData, qData] = await Promise.all([
        apiRequest(`/api/v1/usage/breakdown?days=${days}`, { signal }),
        apiRequest("/api/v1/usage/quota", { signal }),
      ]);
      if (signal?.aborted) return;
      setBreakdown(bdData || { by_model: [], by_service: [] });
      setQuotaConfig(qData);
    } catch (err) {
      if (err?.name === "AbortError") return;
      showToast(err.message || "Không thể tải phân bổ sử dụng và hạn mức.", "error");
    }
  }, [canRead, isServiceScope, days, showToast]);

  const fetchLogs = useCallback(async (signal) => {
    if (!canRead) return;
    setLoadingLogs(true);
    try {
      const qs = new URLSearchParams({
        limit: String(LOG_PAGE_SIZE),
        offset: String(logPage * LOG_PAGE_SIZE),
      });
      if (activeServiceId) qs.set("service_id", activeServiceId);
      if (logOperation) qs.set("operation", logOperation);
      if (logStatus) qs.set("status", logStatus);

      const data = await apiRequest(`/api/v1/usage/logs?${qs.toString()}`, { signal });
      if (signal?.aborted) return;
      setLogsPage(data || { total: 0, items: [] });
    } catch (err) {
      if (err?.name === "AbortError") return;
      showToast(err.message || "Không thể tải nhật ký gọi AI.", "error");
    } finally {
      if (!signal?.aborted) setLoadingLogs(false);
    }
  }, [canRead, logPage, activeServiceId, logOperation, logStatus, showToast]);

  useEffect(() => {
    const ctrl = new AbortController();
    fetchOverviewData(ctrl.signal);
    return () => ctrl.abort();
  }, [fetchOverviewData]);

  useEffect(() => {
    const ctrl = new AbortController();
    fetchCompanyBreakdownAndQuota(ctrl.signal);
    return () => ctrl.abort();
  }, [fetchCompanyBreakdownAndQuota]);

  useEffect(() => {
    const ctrl = new AbortController();
    fetchLogs(ctrl.signal);
    return () => ctrl.abort();
  }, [fetchLogs]);

  const handleOpenQuotaModal = () => {
    if (!quotaConfig) return;
    const svcLimits = {};
    (quotaConfig.service_quotas || []).forEach((s) => {
      svcLimits[s.service_id] = s.monthly_token_limit ? String(s.monthly_token_limit) : "";
    });
    setQuotaForm({
      plan_name: quotaConfig.plan_name || "STARTER",
      monthly_token_limit: quotaConfig.monthly_token_limit || 1_000_000,
      monthly_request_limit: quotaConfig.monthly_request_limit || 5_000,
      warning_threshold_pct: quotaConfig.warning_threshold_pct || 80,
      enforcement_mode: quotaConfig.enforcement_mode || "WARN_ONLY",
      service_limits: svcLimits,
    });
    setIsQuotaModalOpen(true);
  };

  const handleApplyPreset = (planKey) => {
    const preset = PLAN_PRESETS[planKey];
    if (!preset) return;
    setQuotaForm((prev) => ({
      ...prev,
      plan_name: planKey,
      monthly_token_limit: preset.tokens,
      monthly_request_limit: preset.requests,
    }));
  };

  const handleSaveQuota = async (e) => {
    e.preventDefault();
    setSavingQuota(true);
    try {
      const service_quotas = [];
      for (const [service_id, val] of Object.entries(quotaForm.service_limits)) {
        const trimmed = String(val || "").trim();
        if (!trimmed) {
          service_quotas.push({ service_id, monthly_token_limit: null });
        } else {
          const parsed = Number.parseInt(trimmed, 10);
          if (!Number.isFinite(parsed) || parsed < 0) {
            throw new Error("Hạn mức token riêng của dịch vụ phải là số nguyên không âm.");
          }
          service_quotas.push({ service_id, monthly_token_limit: parsed });
        }
      }

      const payload = { service_quotas };
      if (canEditCompanyQuota) {
        const tokenLimit = Number.parseInt(String(quotaForm.monthly_token_limit), 10);
        const reqLimit = Number.parseInt(String(quotaForm.monthly_request_limit), 10);
        const warnPct = Number.parseInt(String(quotaForm.warning_threshold_pct), 10);
        if (!Number.isFinite(tokenLimit) || tokenLimit < 0) {
          throw new Error("Hạn mức token tháng phải là số nguyên không âm.");
        }
        if (!Number.isFinite(reqLimit) || reqLimit < 0) {
          throw new Error("Hạn mức lượt gọi tháng phải là số nguyên không âm.");
        }
        if (!Number.isFinite(warnPct) || warnPct < 1 || warnPct > 100) {
          throw new Error("Ngưỡng cảnh báo phải nằm trong khoảng 1% đến 100%.");
        }
        payload.plan_name = quotaForm.plan_name;
        payload.monthly_token_limit = tokenLimit;
        payload.monthly_request_limit = reqLimit;
        payload.warning_threshold_pct = warnPct;
        payload.enforcement_mode = quotaForm.enforcement_mode;
      }

      const updated = await apiRequest("/api/v1/usage/quota", {
        method: "PATCH",
        json: payload,
      });
      setQuotaConfig(updated);
      setIsQuotaModalOpen(false);
      showToast("Đã cập nhật cấu hình hạn mức AI thành công!", "success");
      fetchOverviewData();
      fetchCompanyBreakdownAndQuota();
    } catch (err) {
      showToast(err.message || "Không thể lưu cấu hình hạn mức.", "error");
    } finally {
      setSavingQuota(false);
    }
  };

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const qs = new URLSearchParams({ days: String(days) });
      if (activeServiceId) qs.set("service_id", activeServiceId);
      const token = getToken();
      const res = await fetch(`${API_BASE_URL}/api/v1/usage/export?${qs.toString()}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        throw new Error("Không thể xuất báo cáo CSV.");
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `syragent_usage_${days}d.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      showToast("Đã xuất báo cáo sử dụng AI (.csv) thành công!", "success");
    } catch (err) {
      showToast(err.message || "Lỗi khi xuất file CSV.", "error");
    } finally {
      setExporting(false);
    }
  };

  const totalLogPages = Math.max(1, Math.ceil((logsPage.total || 0) / LOG_PAGE_SIZE));

  if (!canRead) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
        <ShieldAlert className="w-10 h-10 text-amber-500 mx-auto mb-3" />
        <h3 className="text-base font-bold text-slate-800">Không có quyền xem thống kê Usage</h3>
        <p className="text-xs text-slate-500 mt-1">
          Tài khoản của bạn cần quyền <code className="px-1.5 py-0.5 bg-slate-100 rounded">usage:read</code> để xem bảng này.
        </p>
      </div>
    );
  }

  const tokenPct = summary?.token_usage_pct ?? 0;
  const reqPct = summary?.request_usage_pct ?? 0;
  const warnThreshold = summary?.warning_threshold_pct ?? 80;
  const quotaStatus = summary?.quota_status || "OK";

  const getBarColor = (pct) => {
    if (pct >= 100) return "bg-rose-500";
    if (pct >= warnThreshold) return "bg-amber-500";
    return "bg-emerald-500";
  };

  const successRate =
    summary && summary.total_requests > 0
      ? ((summary.successful_requests / summary.total_requests) * 100).toFixed(1)
      : "100.0";

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* 1. Quota Banner (Company-level only) */}
      {!isServiceScope && (
      <div
        className={`rounded-xl border p-5 shadow-hairline transition-colors ${
          quotaStatus === "EXCEEDED"
            ? "bg-rose-50/70 border-rose-200"
            : quotaStatus === "WARNING"
            ? "bg-amber-50/70 border-amber-200"
            : "bg-white border-zinc-200/90"
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                quotaStatus === "EXCEEDED"
                  ? "bg-rose-100 text-rose-600"
                  : quotaStatus === "WARNING"
                  ? "bg-amber-100 text-amber-600"
                  : "bg-sky-50 text-sky-600 border border-sky-100"
              }`}
            >
              {quotaStatus === "EXCEEDED" ? (
                <ShieldAlert className="w-5 h-5" />
              ) : quotaStatus === "WARNING" ? (
                <AlertTriangle className="w-5 h-5" />
              ) : (
                <Gauge className="w-5 h-5" />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-slate-800">
                  Hạn mức sử dụng AI tháng hiện tại
                </h3>
                <span className="px-2 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wider bg-slate-900 text-white">
                  Gói {summary?.plan_name || "STARTER"}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                    summary?.enforcement_mode === "HARD_BLOCK"
                      ? "bg-rose-100 text-rose-700 border-rose-200"
                      : "bg-sky-50 text-sky-700 border-sky-200"
                  }`}
                >
                  {summary?.enforcement_mode === "HARD_BLOCK"
                    ? "Chặn cứng khi vượt (HARD_BLOCK)"
                    : "Chỉ cảnh báo (WARN_ONLY)"}
                </span>
                {quotaStatus === "EXCEEDED" && (
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-rose-600 text-white">
                    ĐÃ VƯỢT HẠN MỨC
                  </span>
                )}
                {quotaStatus === "WARNING" && (
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-500 text-white">
                    SẮP CHẠM NGƯỠNG ({warnThreshold}%)
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Chu kỳ tự động làm mới vào ngày 01 hàng tháng (UTC). Áp dụng trên toàn bộ luồng Widget Chat, Playground, ReAct và RAG Embedding.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onOpenBilling && (
              <button
                type="button"
                onClick={onOpenBilling}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition-all cursor-pointer shrink-0"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Nâng cấp gói</span>
              </button>
            )}
            {canManage && (
              <button
                onClick={handleOpenQuotaModal}
                disabled={!quotaConfig}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-sm transition-all cursor-pointer shrink-0 disabled:opacity-50"
              >
                <Settings2 className="w-3.5 h-3.5" />
                <span>Cấu hình Hạn mức</span>
              </button>
            )}
          </div>
        </div>

        {/* Progress Bars */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4 pt-4 border-t border-slate-200/70">
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-semibold text-slate-700">Tokens tiêu thụ tháng này</span>
              <span className="font-mono text-slate-600">
                <strong className="text-slate-900">{formatNumber(summary?.month_tokens_used)}</strong>
                {" / "}
                {formatNumber(summary?.monthly_token_limit)} ({tokenPct}%)
              </span>
            </div>
            <div className="w-full h-2.5 bg-slate-200/80 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${getBarColor(tokenPct)}`}
                style={{ width: `${Math.min(100, tokenPct)}%` }}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-semibold text-slate-700">Lượt gọi AI tháng này</span>
              <span className="font-mono text-slate-600">
                <strong className="text-slate-900">{formatNumber(summary?.month_requests_used)}</strong>
                {" / "}
                {formatNumber(summary?.monthly_request_limit)} ({reqPct}%)
              </span>
            </div>
            <div className="w-full h-2.5 bg-slate-200/80 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${getBarColor(reqPct)}`}
                style={{ width: `${Math.min(100, reqPct)}%` }}
              />
            </div>
          </div>
        </div>
      </div>
      )}

      {/* 2. Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-zinc-200/90 shadow-hairline">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex bg-zinc-100 p-1 rounded-lg">
            {[7, 30, 90].map((d) => (
              <button
                key={d}
                onClick={() => setDays(d)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  days === d
                    ? "bg-white text-zinc-950 shadow-hairline"
                    : "text-zinc-600 hover:text-zinc-950"
                }`}
              >
                {d} ngày
              </button>
            ))}
          </div>

          {!isServiceScope && (
            <div className="flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-zinc-400" />
              <select
                value={selectedServiceId}
                onChange={(e) => {
                  setSelectedServiceId(e.target.value);
                  setLogPage(0);
                }}
                className="text-xs font-medium text-zinc-700 bg-white border border-zinc-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600"
              >
                <option value="">Tất cả dịch vụ ({services.length})</option>
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.code})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              fetchOverviewData();
              fetchCompanyBreakdownAndQuota();
              fetchLogs();
            }}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-zinc-50 border border-zinc-200 text-zinc-700 text-xs font-medium cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-zinc-500 ${loading ? "animate-spin" : ""}`} />
            <span>Tải lại</span>
          </button>

          <button
            onClick={handleExportCsv}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exporting ? "Đang xuất..." : "Xuất CSV"}</span>
          </button>
        </div>
      </div>

      {/* 3. KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Tokens */}
        <div className="bg-white rounded-xl border border-zinc-200/90 p-5 shadow-hairline">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500">Tổng Token ({days} ngày)</span>
            <div className="w-8 h-8 rounded-lg bg-zinc-50 border border-zinc-200/80 text-zinc-600 flex items-center justify-center">
              <Zap className="w-4 h-4" strokeWidth={1.75} />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-zinc-950 tracking-tight tabular-nums">
            {loading ? "—" : formatNumber(summary?.total_tokens)}
          </div>
          <div className="mt-2 flex items-center gap-2 text-[11px] text-zinc-600 font-mono tabular-nums">
            <span>In: {formatCompact(summary?.prompt_tokens)}</span>
            <span className="text-zinc-300">·</span>
            <span>Out: {formatCompact(summary?.completion_tokens)}</span>
          </div>
        </div>

        {/* Card 2: Total Requests */}
        <div className="bg-white rounded-xl border border-zinc-200/90 p-5 shadow-hairline">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500">Lượt gọi AI ({days} ngày)</span>
            <div className="w-8 h-8 rounded-lg bg-zinc-50 border border-zinc-200/80 text-zinc-600 flex items-center justify-center">
              <Activity className="w-4 h-4" strokeWidth={1.75} />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-zinc-950 tracking-tight tabular-nums">
            {loading ? "—" : formatNumber(summary?.total_requests)}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums">
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-medium">
              <CheckCircle2 className="w-3 h-3" /> {successRate}% OK
            </span>
            {(summary?.failed_requests || 0) > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 font-medium">
                {summary.failed_requests} lỗi
              </span>
            )}
            {(summary?.blocked_requests || 0) > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 font-medium">
                {summary.blocked_requests} bị chặn
              </span>
            )}
          </div>
        </div>

        {/* Card 3: Estimated Cost */}
        <div className="bg-white rounded-xl border border-zinc-200/90 p-5 shadow-hairline">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500">Chi phí ước tính</span>
            <div className="w-8 h-8 rounded-lg bg-zinc-50 border border-zinc-200/80 text-zinc-600 flex items-center justify-center">
              <DollarSign className="w-4 h-4" strokeWidth={1.75} />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-zinc-950 tracking-tight tabular-nums">
            {loading ? "—" : formatUsd(summary?.estimated_cost_usd)}
          </div>
          <div className="mt-2 text-[11px] text-zinc-500 font-medium tabular-nums">
            Quy đổi ≈ <span className="text-zinc-800 font-semibold">{formatNumber(summary?.estimated_cost_vnd)} ₫</span>
          </div>
        </div>

        {/* Card 4: Avg Latency */}
        <div className="bg-white rounded-xl border border-zinc-200/90 p-5 shadow-hairline">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500">Độ trễ trung bình</span>
            <div className="w-8 h-8 rounded-lg bg-zinc-50 border border-zinc-200/80 text-zinc-600 flex items-center justify-center">
              <Clock className="w-4 h-4" strokeWidth={1.75} />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-zinc-950 tracking-tight tabular-nums">
            {loading ? "—" : `${formatNumber(summary?.avg_latency_ms)} ms`}
          </div>
          <div className="mt-2 text-[11px] text-zinc-500">
            {(summary?.avg_latency_ms || 0) <= 2500
              ? "Phản hồi nhanh & ổn định"
              : "Độ trễ cao — cân nhắc mô hình Flash"}
          </div>
        </div>
      </div>

      {/* 4. Daily Time-Series Bar Chart (Isolated Memoized Component) */}
      <UsageTimeseriesChart
        timeseries={timeseries}
        days={days}
        chartMetric={chartMetric}
        onChangeMetric={setChartMetric}
      />

      {/* 5. Breakdown Grid: By Model & By Service (Company-level only) */}
      {!isServiceScope && (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Breakdown by Model */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-hairline">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Cpu className="w-4 h-4 text-indigo-600" />
              <span>Phân bổ theo Mô hình AI</span>
            </h3>
            <span className="text-[11px] text-slate-400">{days} ngày gần nhất</span>
          </div>

          {!breakdown.by_model || breakdown.by_model.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              Chưa có dữ liệu gọi mô hình AI trong khoảng thời gian này.
            </div>
          ) : (
            <div className="space-y-3.5">
              {breakdown.by_model.map((item) => (
                <div key={`${item.llm_provider}-${item.model_name}`} className="p-3 rounded-xl bg-slate-50/80 border border-slate-100">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-800 truncate">{item.model_name}</span>
                        <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-100">
                          {item.llm_provider}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {formatNumber(item.requests)} lượt • TB {formatNumber(item.avg_latency_ms)} ms
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs font-bold text-slate-900 font-mono">
                        {formatNumber(item.total_tokens)} tok
                      </div>
                      <div className="text-[11px] font-semibold text-emerald-700 font-mono">
                        {formatUsd(item.estimated_cost_usd)}
                      </div>
                    </div>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <div className="flex-1 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-indigo-500 rounded-full"
                        style={{ width: `${Math.min(100, item.share_pct)}%` }}
                      />
                    </div>
                    <span className="text-[10px] font-mono text-slate-500 w-10 text-right">{item.share_pct}%</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Breakdown by Service */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-hairline">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Layers className="w-4 h-4 text-sky-600" />
              <span>Phân bổ theo Dịch vụ</span>
            </h3>
            <span className="text-[11px] text-slate-400">{days} ngày gần nhất</span>
          </div>

          {!breakdown.by_service || breakdown.by_service.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              Chưa có dữ liệu sử dụng theo dịch vụ trong khoảng thời gian này.
            </div>
          ) : (
            <div className="space-y-3.5">
              {breakdown.by_service.map((svc, idx) => {
                const svcQuotaPct =
                  svc.monthly_token_limit && svc.monthly_token_limit > 0
                    ? Math.round((svc.month_tokens_used / svc.monthly_token_limit) * 100)
                    : null;

                return (
                  <div
                    key={svc.service_id || idx}
                    className="p-3 rounded-xl bg-slate-50/80 border border-slate-100"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-800 truncate">{svc.service_name}</span>
                          {svc.service_code && (
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-600">
                              {svc.service_code}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {formatNumber(svc.requests)} lượt •{" "}
                          {svc.monthly_token_limit
                            ? `Hạn mức riêng: ${formatCompact(svc.month_tokens_used)}/${formatCompact(svc.monthly_token_limit)} (${svcQuotaPct}%)`
                            : "Dùng hạn mức chung công ty"}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-xs font-bold text-slate-900 font-mono">
                          {formatNumber(svc.total_tokens)} tok
                        </div>
                        <div className="text-[11px] font-semibold text-emerald-700 font-mono">
                          {formatUsd(svc.estimated_cost_usd)}
                        </div>
                      </div>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-sky-500 rounded-full"
                          style={{ width: `${Math.min(100, svc.share_pct)}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-mono text-slate-500 w-10 text-right">{svc.share_pct}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
      )}

      {/* 6. Usage Audit Logs Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-hairline overflow-hidden">
        <div className="p-5 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-800">Nhật ký sử dụng AI chi tiết (Audit Log)</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Tổng cộng {formatNumber(logsPage.total)} bản ghi • Dấu <code className="px-1 bg-slate-100 rounded">~</code> biểu thị token ước tính khi nhà cung cấp không trả metadata.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={logOperation}
              onChange={(e) => {
                setLogOperation(e.target.value);
                setLogPage(0);
              }}
              className="text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5"
            >
              <option value="">Tất cả loại tác vụ</option>
              <option value="CHAT_STREAM">Widget Stream</option>
              <option value="CHAT_SYNC">Widget Sync</option>
              <option value="REACT_LOOP">ReAct Tool</option>
              <option value="PLAYGROUND">Playground</option>
              <option value="EMBEDDING">RAG Embedding</option>
            </select>

            <select
              value={logStatus}
              onChange={(e) => {
                setLogStatus(e.target.value);
                setLogPage(0);
              }}
              className="text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5"
            >
              <option value="">Tất cả trạng thái</option>
              <option value="success">Thành công</option>
              <option value="error">Lỗi AI</option>
              <option value="quota_exceeded">Vượt hạn mức</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/90 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
                <th className="py-3 px-4 font-semibold">Thời gian</th>
                <th className="py-3 px-4 font-semibold">Dịch vụ</th>
                <th className="py-3 px-4 font-semibold">Loại tác vụ</th>
                <th className="py-3 px-4 font-semibold">Mô hình</th>
                <th className="py-3 px-4 font-semibold text-right">Tokens (In / Out)</th>
                <th className="py-3 px-4 font-semibold text-right">Chi phí</th>
                <th className="py-3 px-4 font-semibold text-right">Độ trễ</th>
                <th className="py-3 px-4 font-semibold text-center">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loadingLogs ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    Đang tải nhật ký sử dụng...
                  </td>
                </tr>
              ) : !logsPage.items || logsPage.items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    Chưa có bản ghi nào khớp với bộ lọc hiện tại.
                  </td>
                </tr>
              ) : (
                logsPage.items.map((log) => {
                  const opMeta = OPERATION_LABELS[log.operation_type] || {
                    label: log.operation_type,
                    cls: "bg-slate-100 text-slate-700 border-slate-200",
                  };
                  const stMeta = STATUS_BADGES[log.status] || {
                    label: log.status,
                    cls: "bg-slate-100 text-slate-700 border-slate-200",
                  };

                  return (
                    <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 text-slate-600 font-mono text-[11px] whitespace-nowrap">
                        {formatDateTime(log.created_at)}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-800 max-w-[160px] truncate" title={log.service_name}>
                        {log.service_name || "—"}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-semibold border ${opMeta.cls}`}>
                          {opMeta.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-700 font-mono text-[11px] max-w-[180px] truncate" title={log.model_name}>
                        {log.model_name}
                      </td>
                      <td className="py-3 px-4 text-right font-mono whitespace-nowrap">
                        <span className="font-bold text-slate-900">
                          {log.is_estimated ? "~" : ""}
                          {formatNumber(log.total_tokens)}
                        </span>
                        <span className="text-[10px] text-slate-400 ml-1">
                          ({formatCompact(log.prompt_tokens)}/{formatCompact(log.completion_tokens)})
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-emerald-700 font-semibold whitespace-nowrap">
                        {formatUsd(log.estimated_cost_usd)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-600 whitespace-nowrap">
                        {formatNumber(log.latency_ms)} ms
                      </td>
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <span className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-semibold border ${stMeta.cls}`}>
                          {stMeta.label}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-5 py-3 bg-slate-50/70 border-t border-slate-200/80 flex items-center justify-between text-xs text-slate-600">
          <span>
            Trang <strong>{logPage + 1}</strong> / {totalLogPages} (Tổng {formatNumber(logsPage.total)} bản ghi)
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setLogPage((p) => Math.max(0, p - 1))}
              disabled={logPage === 0}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Trước
            </button>
            <button
              onClick={() => setLogPage((p) => Math.min(totalLogPages - 1, p + 1))}
              disabled={logPage + 1 >= totalLogPages}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              Sau <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* 7. Quota Settings Modal (Accessible ModalShell with Escape close) */}
      <ModalShell
        isOpen={isQuotaModalOpen}
        onClose={() => setIsQuotaModalOpen(false)}
        title="Cấu hình Hạn mức AI (Quota Guardrails)"
        subtitle="Thiết lập trần tiêu thụ hàng tháng cho doanh nghiệp và từng dịch vụ."
        icon={Settings2}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveQuota} className="p-6 space-y-5 overflow-y-auto custom-scrollbar">
              {/* Company Quota Section */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    1. Hạn mức cấp Doanh nghiệp
                  </h4>
                  {!canEditCompanyQuota && (
                    <span className="text-[11px] text-amber-600 font-medium">
                      Chỉ Super Admin / phạm vi Toàn công ty mới chỉnh được mục này
                    </span>
                  )}
                </div>

                {/* Plan Preset Buttons */}
                <div className="grid grid-cols-3 gap-2.5">
                  {Object.entries(PLAN_PRESETS).map(([key, p]) => {
                    const active = quotaForm.plan_name === key;
                    return (
                      <button
                        type="button"
                        key={key}
                        disabled={!canEditCompanyQuota}
                        onClick={() => handleApplyPreset(key)}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer disabled:opacity-60 ${
                          active
                            ? "border-sky-500 bg-sky-50/80 ring-2 ring-sky-500/20"
                            : "border-slate-200 hover:border-slate-300 bg-white"
                        }`}
                      >
                        <div className="text-xs font-bold text-slate-900">{p.label}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
                          {formatCompact(p.tokens)} tok / {formatCompact(p.requests)} req
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Trần Token / tháng
                    </label>
                    <input
                      type="number"
                      min={10000}
                      step={10000}
                      disabled={!canEditCompanyQuota}
                      value={quotaForm.monthly_token_limit}
                      onChange={(e) =>
                        setQuotaForm((prev) => ({ ...prev, monthly_token_limit: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono disabled:bg-slate-100"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Trần Lượt gọi / tháng
                    </label>
                    <input
                      type="number"
                      min={100}
                      step={100}
                      disabled={!canEditCompanyQuota}
                      value={quotaForm.monthly_request_limit}
                      onChange={(e) =>
                        setQuotaForm((prev) => ({ ...prev, monthly_request_limit: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono disabled:bg-slate-100"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Ngưỡng cảnh báo (%)
                    </label>
                    <input
                      type="number"
                      min={50}
                      max={99}
                      disabled={!canEditCompanyQuota}
                      value={quotaForm.warning_threshold_pct}
                      onChange={(e) =>
                        setQuotaForm((prev) => ({ ...prev, warning_threshold_pct: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono disabled:bg-slate-100"
                      required
                    />
                  </div>
                </div>

                {/* Enforcement Mode */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-2">
                    Cơ chế xử lý khi chạm 100% hạn mức
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label
                      className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer ${
                        quotaForm.enforcement_mode === "WARN_ONLY"
                          ? "border-sky-500 bg-sky-50/70"
                          : "border-slate-200 bg-white"
                      } ${!canEditCompanyQuota ? "opacity-60 pointer-events-none" : ""}`}
                    >
                      <input
                        type="radio"
                        name="enforcement_mode"
                        value="WARN_ONLY"
                        checked={quotaForm.enforcement_mode === "WARN_ONLY"}
                        onChange={() =>
                          setQuotaForm((prev) => ({ ...prev, enforcement_mode: "WARN_ONLY" }))
                        }
                        className="mt-0.5"
                      />
                      <div>
                        <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                          <ShieldCheck className="w-3.5 h-3.5 text-sky-600" />
                          Chỉ cảnh báo (WARN_ONLY)
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Hiển thị cảnh báo đỏ trên Dashboard nhưng không làm gián đoạn khách hàng đang chat.
                        </p>
                      </div>
                    </label>

                    <label
                      className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer ${
                        quotaForm.enforcement_mode === "HARD_BLOCK"
                          ? "border-rose-500 bg-rose-50/70"
                          : "border-slate-200 bg-white"
                      } ${!canEditCompanyQuota ? "opacity-60 pointer-events-none" : ""}`}
                    >
                      <input
                        type="radio"
                        name="enforcement_mode"
                        value="HARD_BLOCK"
                        checked={quotaForm.enforcement_mode === "HARD_BLOCK"}
                        onChange={() =>
                          setQuotaForm((prev) => ({ ...prev, enforcement_mode: "HARD_BLOCK" }))
                        }
                        className="mt-0.5"
                      />
                      <div>
                        <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                          <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
                          Chặn cứng (HARD_BLOCK)
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Từ chối yêu cầu AI mới (HTTP 429) và ghi nhận nhật ký vượt ngưỡng để kiểm soát chi phí.
                        </p>
                      </div>
                    </label>
                  </div>
                </div>
              </div>

              {/* Per-Service Quota Section */}
              <div className="pt-4 border-t border-slate-200 space-y-3">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    2. Hạn mức riêng từng Dịch vụ (tùy chọn)
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Để trống nếu muốn dịch vụ dùng chung hạn mức toàn doanh nghiệp (tối thiểu 1.000 tokens nếu nhập).
                  </p>
                </div>

                {quotaConfig?.service_quotas?.length > 0 ? (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {quotaConfig.service_quotas.map((svc) => (
                      <div
                        key={svc.service_id}
                        className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200/80"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-800 truncate">{svc.service_name}</div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            Đã dùng tháng này: {formatNumber(svc.month_tokens_used)} tok
                          </div>
                        </div>
                        <input
                          type="number"
                          min={1000}
                          step={1000}
                          placeholder="Dùng chung"
                          value={quotaForm.service_limits[svc.service_id] ?? ""}
                          onChange={(e) =>
                            setQuotaForm((prev) => ({
                              ...prev,
                              service_limits: {
                                ...prev.service_limits,
                                [svc.service_id]: e.target.value,
                              },
                            }))
                          }
                          className="w-36 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-mono text-right"
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-xs text-slate-400 italic">Chưa có dịch vụ nào.</div>
                )}
              </div>

              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsQuotaModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-semibold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={savingQuota}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                  {savingQuota ? "Đang lưu..." : "Lưu cấu hình"}
                </button>
              </div>
            </form>
      </ModalShell>
    </div>
  );
}
