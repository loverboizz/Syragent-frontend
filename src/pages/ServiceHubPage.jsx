import React, { useState, useEffect, useCallback, useMemo, lazy, Suspense } from "react";
import {
  ArrowRight,
  BarChart3,
  Bot,
  CreditCard,
  Database,
  ExternalLink,
  FileCode2,
  Globe,
  Layers,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Users,
} from "lucide-react";
import { apiRequest } from "../api/client";
import { useAuth, SERVICE_ACCESS_PERMISSIONS } from "../context/AuthContext";
import { BrandMark } from "../components/ui/BrandMark";
import { StatusBadge } from "../components/ui/StatusBadge";
import { EmptyState } from "../components/ui/EmptyState";
import { ServiceModal } from "../components/modals/ServiceModal";
import { UserModal } from "../components/modals/UserModal";

const UsageTab = lazy(() =>
  import("./tabs/UsageTab").then((m) => ({ default: m.UsageTab }))
);
const UsersTab = lazy(() =>
  import("./tabs/UsersTab").then((m) => ({ default: m.UsersTab }))
);
const BillingTab = lazy(() =>
  import("./tabs/BillingTab").then((m) => ({ default: m.BillingTab }))
);

function HubTabFallback() {
  return (
    <div className="max-w-7xl mx-auto space-y-4 animate-pulse">
      <div className="h-24 rounded-xl bg-white border border-zinc-200/80" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="h-32 rounded-xl bg-white border border-zinc-200/80" />
        <div className="h-32 rounded-xl bg-white border border-zinc-200/80" />
        <div className="h-32 rounded-xl bg-white border border-zinc-200/80" />
      </div>
    </div>
  );
}

export function ServiceHubPage({
  initialTab = "services",
  returnOrderCode = null,
  returnStatus = null,
  onClearBillingReturn,
  onSelectHubTab,
  onOpenService,
  onGoToLanding,
  onOpenDocs,
}) {
  const { user, company, logout, hasPermission, hasAnyPermission, refreshUser } = useAuth();

  const canListServices = hasAnyPermission(...SERVICE_ACCESS_PERMISSIONS);
  const canCreateService = hasPermission("service:create");
  const canViewCompanyUsage = hasAnyPermission("usage:read", "usage:manage");
  const canViewUsers = hasAnyPermission("user:read", "user:create", "user:update", "user:delete");
  const canViewBilling = hasAnyPermission("billing:read", "billing:manage");

  const validHubTab = useMemo(() => {
    if (initialTab === "usage" && canViewCompanyUsage) return "usage";
    if (initialTab === "users" && canViewUsers) return "users";
    if (initialTab === "billing" && canViewBilling) return "billing";
    return "services";
  }, [initialTab, canViewCompanyUsage, canViewUsers, canViewBilling]);

  const [services, setServices] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [search, setSearch] = useState("");

  // Create Service Modal
  const [isCreateServiceOpen, setIsCreateServiceOpen] = useState(false);

  // User Management Modal
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [usersReloadKey, setUsersReloadKey] = useState(0);

  const fetchHubData = useCallback(
    async (silent = false, syncProfile = false) => {
      if (silent) setIsRefreshing(true);
      else setLoading(true);
      try {
        if (syncProfile) await refreshUser();
        const [srvData, statsData] = await Promise.all([
          canListServices ? apiRequest("/api/v1/services/").catch(() => []) : Promise.resolve([]),
          apiRequest("/api/v1/services/stats").catch(() => null),
        ]);
        setServices(srvData || []);
        if (statsData) setStats(statsData);
      } catch (err) {
        console.error("Failed to load service hub:", err);
      } finally {
        setLoading(false);
        setIsRefreshing(false);
      }
    },
    [canListServices, refreshUser]
  );

  useEffect(() => {
    fetchHubData(false);
  }, [fetchHubData]);

  const filteredServices = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return services;
    return services.filter(
      (s) =>
        (s.name || "").toLowerCase().includes(q) ||
        (s.code || "").toLowerCase().includes(q) ||
        (s.service_url || "").toLowerCase().includes(q)
    );
  }, [services, search]);

  const userInitial = (user?.full_name || user?.email || "U")[0].toUpperCase();
  const roleLabel = user?.role === "SUPER_ADMIN" ? "Super Admin" : "Sub-Admin";
  const defaultCode = services[0]?.code || "";

  const totalServices = stats?.total_services ?? services.length;
  const activeServices = stats?.active_services ?? services.filter((s) => s.is_active).length;
  const totalChunks = stats?.total_chunks ?? 0;
  const configuredAgents =
    stats?.configured_agents ?? services.filter((s) => Boolean(s.agent)).length;

  const hubTabs = [
    { id: "services", label: "Dịch vụ", icon: Layers, visible: true, count: services.length },
    { id: "usage", label: "Thống kê & Hạn mức Công ty", icon: BarChart3, visible: canViewCompanyUsage },
    { id: "billing", label: "Gói cước & Thanh toán", icon: CreditCard, visible: canViewBilling },
    { id: "users", label: "Phân quyền Nhân sự", icon: Users, visible: canViewUsers },
  ].filter((t) => t.visible);

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-950 font-sans flex flex-col">
      {/* Top Organization Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-zinc-200/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onGoToLanding}
              title="Về trang chủ"
              className="flex items-center gap-2 shrink-0 cursor-pointer rounded-lg py-1 pr-1.5 hover:bg-zinc-50 transition-colors"
            >
              <BrandMark className="w-7 h-7" />
              <span className="text-sm font-bold tracking-tight text-zinc-950">Syragent</span>
            </button>
            <span className="text-zinc-300">/</span>
            <span
              className="text-xs font-semibold text-zinc-700 truncate max-w-[160px] sm:max-w-[260px]"
              title={company?.name}
            >
              {company?.name || "Doanh nghiệp"}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                onOpenDocs?.(
                  defaultCode ? `/docs?service=${encodeURIComponent(defaultCode)}` : "/docs"
                )
              }
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-700 hover:text-blue-700 transition-colors cursor-pointer"
            >
              <FileCode2 className="w-3.5 h-3.5 text-blue-600" />
              <span className="hidden sm:inline">Tài liệu</span>
              <ExternalLink className="w-3 h-3 text-zinc-400 hidden sm:inline" />
            </button>

            <button
              type="button"
              onClick={() => fetchHubData(true, true)}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-medium text-zinc-700 transition-colors cursor-pointer disabled:opacity-50"
              title="Đồng bộ dữ liệu"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-zinc-500 ${isRefreshing ? "animate-spin" : ""}`} />
              <span className="hidden md:inline">{isRefreshing ? "Đang tải..." : "Làm mới"}</span>
            </button>

            <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-zinc-200">
              <div className="w-7 h-7 rounded-md bg-zinc-900 text-white flex items-center justify-center text-xs font-semibold shrink-0">
                {userInitial}
              </div>
              <div className="hidden lg:block leading-tight">
                <div className="text-xs font-semibold text-zinc-900 truncate max-w-[130px]">
                  {user?.full_name || user?.email}
                </div>
                <div className="text-[10px] text-zinc-500 font-mono">{roleLabel}</div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                if (window.confirm("Bạn có chắc muốn đăng xuất?")) logout();
              }}
              aria-label="Đăng xuất"
              title="Đăng xuất"
              className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        {/* Workspace Navigation Bar */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-1 overflow-x-auto">
          {hubTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = validHubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectHubTab?.(tab.id)}
                className={`relative inline-flex items-center gap-2 px-3 py-2.5 text-xs whitespace-nowrap transition-colors cursor-pointer ${
                  isActive
                    ? "text-blue-700 font-semibold"
                    : "text-zinc-600 hover:text-zinc-950 font-medium"
                }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 ${isActive ? "text-blue-600" : "text-zinc-400"}`}
                  strokeWidth={1.75}
                />
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                      isActive ? "bg-blue-50 text-blue-700" : "bg-zinc-100 text-zinc-600"
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
                {isActive && (
                  <span className="absolute left-2 right-2 bottom-0 h-[2px] bg-blue-600 rounded-t" />
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {validHubTab === "services" && (
          <div className="space-y-6">
            {/* Title + Compact Org Summary + Actions */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <h1 className="text-xl font-bold tracking-tight text-zinc-950">
                  Dịch vụ của bạn
                </h1>
                <p className="text-xs text-zinc-500 mt-1">
                  Chọn một dịch vụ để mở bảng điều khiển riêng (Tri thức RAG, Trợ lý AI, Công cụ, Widget và Cài đặt).
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 sm:w-64 min-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Tìm tên dịch vụ, mã slug, URL..."
                    className="w-full pl-8 pr-3 py-2 rounded-lg border border-zinc-200 bg-white text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 outline-none"
                  />
                </div>

                {canCreateService && (
                  <button
                    type="button"
                    onClick={() => setIsCreateServiceOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" strokeWidth={2} />
                    <span>Tạo dịch vụ mới</span>
                  </button>
                )}
              </div>
            </div>

            {/* Compact Company Operational Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-white rounded-xl border border-zinc-200/90 px-4 py-3 shadow-hairline flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-medium text-zinc-500">Dịch vụ đang hoạt động</div>
                  <div className="text-lg font-bold text-zinc-950 tabular-nums mt-0.5">
                    {loading ? "—" : `${activeServices} / ${totalServices}`}
                  </div>
                </div>
                <div className="w-9 h-9 rounded-lg bg-zinc-50 border border-zinc-200/80 text-zinc-600 flex items-center justify-center">
                  <Layers className="w-4 h-4" strokeWidth={1.75} />
                </div>
              </div>

              <div className="bg-white rounded-xl border border-zinc-200/90 px-4 py-3 shadow-hairline flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-medium text-zinc-500">Trợ lý AI đã cấu hình</div>
                  <div className="text-lg font-bold text-zinc-950 tabular-nums mt-0.5">
                    {loading ? "—" : configuredAgents}
                  </div>
                </div>
                <div className="w-9 h-9 rounded-lg bg-zinc-50 border border-zinc-200/80 text-zinc-600 flex items-center justify-center">
                  <Bot className="w-4 h-4" strokeWidth={1.75} />
                </div>
              </div>

              <div className="bg-white rounded-xl border border-zinc-200/90 px-4 py-3 shadow-hairline flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-medium text-zinc-500">Tổng đoạn tri thức (RAG)</div>
                  <div className="text-lg font-bold text-zinc-950 tabular-nums mt-0.5">
                    {loading ? "—" : new Intl.NumberFormat("vi-VN").format(totalChunks)}
                  </div>
                </div>
                <div className="w-9 h-9 rounded-lg bg-zinc-50 border border-zinc-200/80 text-zinc-600 flex items-center justify-center">
                  <Database className="w-4 h-4" strokeWidth={1.75} />
                </div>
              </div>
            </div>

            {/* Service Card Grid */}
            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {[0, 1, 2].map((idx) => (
                  <div
                    key={idx}
                    className="h-44 rounded-xl bg-white border border-zinc-200/80 p-5 animate-pulse space-y-3"
                  >
                    <div className="h-5 w-2/3 bg-zinc-100 rounded" />
                    <div className="h-4 w-1/3 bg-zinc-100 rounded" />
                    <div className="h-4 w-5/6 bg-zinc-100 rounded" />
                  </div>
                ))}
              </div>
            ) : filteredServices.length === 0 ? (
              <div className="bg-white rounded-xl border border-zinc-200/90 shadow-hairline">
                <EmptyState
                  icon={Layers}
                  title={search ? "Không tìm thấy dịch vụ phù hợp" : "Chưa có dịch vụ nào"}
                  description={
                    search
                      ? "Thử tìm bằng tên dịch vụ, mã slug hoặc tên miền whitelist khác."
                      : "Khởi tạo dịch vụ đầu tiên để mở bảng điều khiển trợ lý AI, nạp tài liệu RAG và lấy mã nhúng cho website."
                  }
                  action={
                    !search &&
                    canCreateService && (
                      <button
                        type="button"
                        onClick={() => setIsCreateServiceOpen(true)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Tạo dịch vụ đầu tiên</span>
                      </button>
                    )
                  }
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredServices.map((svc) => {
                  const cleanModel = (svc.agent?.model_name || "").replace(/^models\//, "");

                  return (
                    <button
                      key={svc.id}
                      type="button"
                      onClick={() => onOpenService?.(svc.code, "overview")}
                      className="group text-left bg-white rounded-xl border border-zinc-200/90 hover:border-blue-400 hover:shadow-md p-5 shadow-hairline transition-all flex flex-col justify-between gap-4 cursor-pointer"
                    >
                      <div className="space-y-3 min-w-0 w-full">
                        <div className="flex items-start justify-between gap-2.5">
                          <h2 className="text-sm font-bold text-zinc-950 group-hover:text-blue-700 transition-colors line-clamp-2 leading-snug">
                            {svc.name}
                          </h2>
                          <div className="shrink-0">
                            {svc.is_active ? (
                              <StatusBadge tone="success" dot>
                                Hoạt động
                              </StatusBadge>
                            ) : (
                              <StatusBadge tone="neutral" dot>
                                Tạm dừng
                              </StatusBadge>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200/70 font-mono text-[11px] font-semibold">
                            {svc.code}
                          </span>
                          <StatusBadge tone="neutral">
                            <span className="font-mono">
                              {svc.agent ? cleanModel || "gemini-3.6-flash" : "Chưa có Agent"}
                            </span>
                          </StatusBadge>
                        </div>

                        <div
                          className="flex items-center gap-1.5 text-[11.5px] text-zinc-500 font-mono truncate"
                          title={svc.service_url}
                        >
                          <Globe className="w-3.5 h-3.5 text-zinc-400 shrink-0" strokeWidth={1.75} />
                          <span className="truncate">{svc.service_url}</span>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-zinc-100 flex items-center justify-between text-[11px] w-full">
                        <span className="text-zinc-400 tabular-nums">
                          Tạo {new Date(svc.created_at).toLocaleDateString("vi-VN")}
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold text-blue-600 group-hover:translate-x-0.5 transition-transform">
                          <span>Mở dịch vụ</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {validHubTab === "usage" && canViewCompanyUsage && (
          <Suspense fallback={<HubTabFallback />}>
            <UsageTab
              services={services}
              onOpenBilling={canViewBilling ? () => onSelectHubTab?.("billing") : undefined}
            />
          </Suspense>
        )}

        {validHubTab === "billing" && canViewBilling && (
          <Suspense fallback={<HubTabFallback />}>
            <BillingTab
              returnOrderCode={returnOrderCode}
              returnStatus={returnStatus}
              onClearReturnParams={onClearBillingReturn}
            />
          </Suspense>
        )}

        {validHubTab === "users" && canViewUsers && (
          <Suspense fallback={<HubTabFallback />}>
            <UsersTab
              reloadKey={usersReloadKey}
              services={services}
              onOpenCreateUser={() => {
                setEditingUser(null);
                setIsUserModalOpen(true);
              }}
              onOpenEditUser={(targetUser) => {
                setEditingUser(targetUser);
                setIsUserModalOpen(true);
              }}
            />
          </Suspense>
        )}
      </main>

      {/* Modals */}
      <ServiceModal
        isOpen={isCreateServiceOpen}
        onClose={() => setIsCreateServiceOpen(false)}
        editingService={null}
        onSuccess={(created) => {
          fetchHubData(true);
          if (created?.code) {
            onOpenService?.(created.code, "overview");
          }
        }}
      />

      <UserModal
        isOpen={isUserModalOpen}
        onClose={() => {
          setIsUserModalOpen(false);
          setEditingUser(null);
        }}
        editingUser={editingUser}
        services={services}
        onSuccess={() => {
          setUsersReloadKey((k) => k + 1);
          fetchHubData(true);
        }}
      />
    </div>
  );
}
