import React from "react";
import {
  Activity,
  ArrowRight,
  BarChart3,
  BookOpen,
  Code2,
  Cpu,
  Database,
  Layers,
  Plus,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { StatCard } from "../../components/ui/StatCard";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { EmptyState } from "../../components/ui/EmptyState";
import { TableSkeleton } from "../../components/ui/PageSkeleton";

export function OverviewTab({
  services = [],
  stats = null,
  loading = false,
  onOpenCreateService,
  onOpenEmbed,
  onSwitchTab,
}) {
  const { hasPermission, hasAnyPermission } = useAuth();
  const canCreateService = hasPermission("service:create");
  const canReadService = hasPermission("service:read");
  const canOpenKnowledge = hasAnyPermission("knowledge:read", "knowledge:write", "knowledge:delete");
  const canOpenUsage = hasAnyPermission("usage:read", "usage:manage");

  const totalServices = stats?.total_services ?? services.length;
  const activeServicesCount =
    stats?.active_services ?? services.filter((s) => s.is_active).length;
  const totalChunks = stats?.total_chunks ?? 0;
  const configuredAgents =
    stats?.configured_agents ?? services.filter((s) => Boolean(s.agent)).length;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* 1. 4 Operational KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Tổng số dịch vụ"
          value={loading ? "—" : totalServices}
          subtext={loading ? "Đang đồng bộ..." : `${activeServicesCount} dịch vụ đang hoạt động`}
          icon={Layers}
          trendTone="positive"
        />
        <StatCard
          label="Đoạn tri thức (RAG)"
          value={loading ? "—" : new Intl.NumberFormat("vi-VN").format(totalChunks)}
          subtext="Vector 768 chiều · pgvector HNSW"
          icon={Database}
        />
        <StatCard
          label="Trợ lý AI đã cấu hình"
          value={loading ? "—" : configuredAgents}
          subtext="6 Managed LLMs · Gemini · GPT-4o · Claude"
          icon={Cpu}
        />
        <StatCard
          label="Trạng thái RAG API"
          value="Hoạt động"
          subtext="SSE Streaming thời gian thực"
          icon={Activity}
          trendTone="positive"
        />
      </div>

      {/* 2. Operational Quick Workflow Bar (replaces marketing gradient banner) */}
      <div className="bg-white rounded-xl border border-zinc-200/90 p-5 shadow-hairline">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-zinc-950">
              Quy trình triển khai nhanh trợ lý AI
            </div>
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-1.5 sm:gap-2 text-xs text-zinc-600">
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="font-mono text-[11px] font-semibold text-blue-600">01</span>
                Tạo dịch vụ &amp; whitelist
              </span>
              <ArrowRight className="hidden sm:inline-block w-3.5 h-3.5 text-zinc-400 shrink-0" strokeWidth={1.75} />
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="font-mono text-[11px] font-semibold text-blue-600">02</span>
                Tải tài liệu (.pdf, .docx, .xlsx)
              </span>
              <ArrowRight className="hidden sm:inline-block w-3.5 h-3.5 text-zinc-400 shrink-0" strokeWidth={1.75} />
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="font-mono text-[11px] font-semibold text-blue-600">03</span>
                Dán mã nhúng vào website
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {canCreateService && (
              <button
                type="button"
                onClick={onOpenCreateService}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={2} />
                <span>Tạo dịch vụ mới</span>
              </button>
            )}
            {canOpenKnowledge && (
              <button
                type="button"
                onClick={() => onSwitchTab("knowledge")}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-zinc-50 border border-zinc-200 text-zinc-700 text-xs font-medium transition-colors cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.75} />
                <span>Nạp tri thức</span>
              </button>
            )}
            {canOpenUsage && (
              <button
                type="button"
                onClick={() => onSwitchTab("usage")}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-zinc-50 border border-zinc-200 text-zinc-700 text-xs font-medium transition-colors cursor-pointer"
              >
                <BarChart3 className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.75} />
                <span>Xem Usage</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 3. Active Services Table */}
      <div className="bg-white rounded-xl border border-zinc-200/90 shadow-hairline overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-200/80 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-zinc-950">Dịch vụ đang vận hành</h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Các trợ lý AI và mã nhúng widget gần nhất trong tổ chức
            </p>
          </div>
          {canReadService && (
            <button
              type="button"
              onClick={() => onSwitchTab("services")}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 transition-colors cursor-pointer shrink-0"
            >
              <span>Xem tất cả</span>
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} />
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-zinc-50 text-zinc-500 uppercase text-[11px] font-semibold tracking-wider border-b border-zinc-200/90">
              <tr>
                <th className="px-5 py-3 min-w-[220px]">Tên dịch vụ</th>
                <th className="px-5 py-3 whitespace-nowrap">Mã slug</th>
                <th className="px-5 py-3 whitespace-nowrap">Mô hình AI</th>
                <th className="px-5 py-3 whitespace-nowrap">Trạng thái</th>
                <th className="px-5 py-3 text-right whitespace-nowrap">Mã nhúng</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-zinc-700">
              {loading ? (
                <TableSkeleton rows={3} cols={5} />
              ) : services.length === 0 ? (
                <tr>
                  <td colSpan={5}>
                    <EmptyState
                      icon={Layers}
                      title="Chưa có dịch vụ nào"
                      description="Khởi tạo dịch vụ đầu tiên để kích hoạt trợ lý AI và nhận mã nhúng widget cho website của bạn."
                      action={
                        canCreateService && (
                          <button
                            type="button"
                            onClick={onOpenCreateService}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Tạo dịch vụ đầu tiên</span>
                          </button>
                        )
                      }
                    />
                  </td>
                </tr>
              ) : (
                services.slice(0, 5).map((s) => {
                  const rawModel = s.agent?.model_name || "";
                  const cleanModel = rawModel.replace(/^models\//, "");

                  return (
                    <tr key={s.id} className="hover:bg-zinc-50/70 transition-colors">
                      <td className="px-5 py-3.5 font-semibold text-zinc-900 min-w-[220px]">{s.name}</td>
                      <td className="px-5 py-3.5 font-mono text-xs text-zinc-700 whitespace-nowrap">{s.code}</td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        {s.agent ? (
                          <StatusBadge tone="neutral">
                            <span className="font-mono">{cleanModel || "gemini-3.6-flash"}</span>
                          </StatusBadge>
                        ) : (
                          <span className="text-zinc-400">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        {s.is_active ? (
                          <StatusBadge tone="success" dot>
                            Hoạt động
                          </StatusBadge>
                        ) : (
                          <StatusBadge tone="neutral" dot>
                            Tạm dừng
                          </StatusBadge>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        {canReadService ? (
                          <button
                            type="button"
                            onClick={() => onOpenEmbed(s)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white hover:bg-zinc-50 border border-zinc-200 text-zinc-700 hover:text-zinc-950 font-medium text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <Code2 className="w-3.5 h-3.5 text-zinc-500 shrink-0" strokeWidth={1.75} />
                            <span>Mã nhúng</span>
                          </button>
                        ) : (
                          <span className="text-zinc-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
