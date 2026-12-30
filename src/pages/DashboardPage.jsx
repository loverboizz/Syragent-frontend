import React, { useState, useEffect, useRef, useMemo, useCallback, lazy, Suspense } from "react";
import { ArrowLeft, Layers } from "lucide-react";
import { Sidebar } from "../components/layout/Sidebar";
import { Header } from "../components/layout/Header";
import { ServiceModal } from "../components/modals/ServiceModal";
import { apiRequest } from "../api/client";
import { useAuth, SERVICE_ACCESS_PERMISSIONS } from "../context/AuthContext";

const ServiceOverviewTab = lazy(() =>
  import("./tabs/ServiceOverviewTab").then((m) => ({ default: m.ServiceOverviewTab }))
);
const ConversationsTab = lazy(() =>
  import("./tabs/ConversationsTab").then((m) => ({ default: m.ConversationsTab }))
);
const KnowledgeTab = lazy(() =>
  import("./tabs/KnowledgeTab").then((m) => ({ default: m.KnowledgeTab }))
);
const AgentConfigTab = lazy(() =>
  import("./tabs/AgentConfigTab").then((m) => ({ default: m.AgentConfigTab }))
);
const ToolsTab = lazy(() =>
  import("./tabs/ToolsTab").then((m) => ({ default: m.ToolsTab }))
);
const WidgetCustomizerTab = lazy(() =>
  import("./tabs/WidgetCustomizerTab").then((m) => ({ default: m.WidgetCustomizerTab }))
);
const UsageTab = lazy(() =>
  import("./tabs/UsageTab").then((m) => ({ default: m.UsageTab }))
);
const ServiceSettingsTab = lazy(() =>
  import("./tabs/ServiceSettingsTab").then((m) => ({ default: m.ServiceSettingsTab }))
);

function TabLoadingFallback() {
  return (
    <div className="max-w-7xl mx-auto space-y-4 animate-pulse">
      <div className="h-24 rounded-xl bg-white border border-zinc-200/80" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="h-32 rounded-xl bg-white border border-zinc-200/80" />
        <div className="h-32 rounded-xl bg-white border border-zinc-200/80" />
        <div className="h-32 rounded-xl bg-white border border-zinc-200/80" />
      </div>
      <div className="h-64 rounded-xl bg-white border border-zinc-200/80" />
    </div>
  );
}

export function DashboardPage({
  serviceCode,
  activeTab = "overview",
  onSelectTab,
  onSwitchService,
  onBackToHub,
  onOpenDocs,
}) {
  const { hasPermission, hasAnyPermission, refreshUser } = useAuth();
  const [services, setServices] = useState([]);
  const [loadingServices, setLoadingServices] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [isCreateServiceOpen, setIsCreateServiceOpen] = useState(false);
  const [knowledgeReloadKey, setKnowledgeReloadKey] = useState(0);
  const [visitedTabs, setVisitedTabs] = useState(() => new Set([activeTab || "overview"]));

  const mainScrollRef = useRef(null);
  const lastFetchTimeRef = useRef(0);
  const prevServiceCodeRef = useRef(serviceCode);

  const canListServices = hasAnyPermission(...SERVICE_ACCESS_PERMISSIONS);

  const allowedTabs = useMemo(
    () => ({
      overview: true,
      conversations: hasAnyPermission("conversation:read", "conversation:update", "conversation:delete"),
      knowledge: hasAnyPermission("knowledge:read", "knowledge:write", "knowledge:delete"),
      agents: hasAnyPermission("agent:read", "agent:configure", "agent:test"),
      tools: hasAnyPermission("tool:read", "tool:manage", "tool:test"),
      widget: hasAnyPermission("widget:read", "widget:update"),
      usage: hasAnyPermission("usage:read", "usage:manage"),
      settings: hasAnyPermission("service:read", "service:update", "service:delete"),
    }),
    [hasAnyPermission]
  );

  const effectiveTab = allowedTabs[activeTab] ? activeTab : "overview";

  // Keep visitedTabs in sync with URL tab and reset when switching services
  useEffect(() => {
    if (prevServiceCodeRef.current !== serviceCode) {
      prevServiceCodeRef.current = serviceCode;
      setVisitedTabs(new Set([effectiveTab]));
      return;
    }
    setVisitedTabs((prev) => {
      if (prev.has(effectiveTab)) return prev;
      const next = new Set(prev);
      next.add(effectiveTab);
      return next;
    });
  }, [serviceCode, effectiveTab]);

  // Reset main viewport scroll to top when switching tab or service
  useEffect(() => {
    if (mainScrollRef.current) {
      mainScrollRef.current.scrollTop = 0;
    }
  }, [effectiveTab, serviceCode]);

  const fetchServices = useCallback(
    async (silent = false, syncProfile = false) => {
      if (silent) setIsRefreshing(true);
      else setLoadingServices(true);
      try {
        if (syncProfile) await refreshUser();
        const srvData = canListServices
          ? await apiRequest("/api/v1/services/").catch(() => [])
          : [];
        setServices(srvData || []);
        lastFetchTimeRef.current = Date.now();
      } catch (err) {
        console.error("Failed to load services:", err);
      } finally {
        setLoadingServices(false);
        setIsRefreshing(false);
      }
    },
    [canListServices, refreshUser]
  );

  useEffect(() => {
    fetchServices(false);
  }, [fetchServices]);

  // Auto-sync on Window Focus (SWR pattern, 30s throttle)
  useEffect(() => {
    const handleFocus = () => {
      if (Date.now() - lastFetchTimeRef.current > 30000) {
        fetchServices(true, true);
      }
    };
    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, [fetchServices]);

  const activeService = useMemo(() => {
    const target = String(serviceCode || "").toLowerCase();
    return services.find((s) => String(s.code || "").toLowerCase() === target) || null;
  }, [services, serviceCode]);

  const selectTab = useCallback(
    (tabId) => {
      if (!allowedTabs[tabId]) return;
      onSelectTab?.(tabId);
    },
    [allowedTabs, onSelectTab]
  );

  const handleOpenCreateService = () => {
    if (!hasPermission("service:create")) return;
    setIsCreateServiceOpen(true);
  };

  const singleServiceList = useMemo(
    () => (activeService ? [activeService] : []),
    [activeService]
  );

  return (
    <div className="flex h-screen overflow-hidden bg-zinc-50 font-sans">
      {/* 1. Per-Service Sidebar with Service Switcher */}
      <Sidebar
        activeTab={effectiveTab}
        onSelectTab={selectTab}
        activeService={activeService}
        services={services}
        onSwitchService={(nextCode) => onSwitchService?.(nextCode, effectiveTab)}
        onOpenCreateService={handleOpenCreateService}
        onBackToHub={onBackToHub}
        onOpenDocs={onOpenDocs}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      {/* 2. Main Service Viewport */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden min-w-0">
        <Header
          activeTab={effectiveTab}
          activeService={activeService}
          onRefresh={() => fetchServices(true, true)}
          isRefreshing={isRefreshing}
          onOpenMobileMenu={() => setMobileSidebarOpen(true)}
        />

        <main
          ref={mainScrollRef}
          className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 custom-scrollbar"
        >
          {loadingServices && !activeService ? (
            <TabLoadingFallback />
          ) : !activeService ? (
            <div className="max-w-lg mx-auto mt-12 bg-white rounded-xl border border-zinc-200/90 p-8 text-center space-y-4 shadow-hairline">
              <div className="w-11 h-11 rounded-xl bg-zinc-100 text-zinc-500 flex items-center justify-center mx-auto">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-zinc-950">
                  Không tìm thấy dịch vụ <code className="font-mono">{serviceCode}</code>
                </h2>
                <p className="text-xs text-zinc-500 mt-1 leading-relaxed">
                  Dịch vụ này có thể đã bị xóa hoặc tài khoản của bạn chưa được cấp quyền truy cập.
                </p>
              </div>
              <button
                type="button"
                onClick={onBackToHub}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Quay về danh sách dịch vụ</span>
              </button>
            </div>
          ) : (
            <React.Fragment key={activeService.id}>
              <div className={effectiveTab === "overview" ? "block" : "hidden"}>
                <Suspense fallback={<TabLoadingFallback />}>
                  <ServiceOverviewTab
                    service={activeService}
                    onSwitchTab={selectTab}
                    onOpenDocs={onOpenDocs}
                  />
                </Suspense>
              </div>

              {allowedTabs.conversations && visitedTabs.has("conversations") && (
                <div className={effectiveTab === "conversations" ? "block" : "hidden"}>
                  <Suspense fallback={<TabLoadingFallback />}>
                    <ConversationsTab
                      services={singleServiceList}
                      lockedServiceId={activeService.id}
                      onQaSaved={() => setKnowledgeReloadKey((k) => k + 1)}
                    />
                  </Suspense>
                </div>
              )}

              {allowedTabs.knowledge && visitedTabs.has("knowledge") && (
                <div className={effectiveTab === "knowledge" ? "block" : "hidden"}>
                  <Suspense fallback={<TabLoadingFallback />}>
                    <KnowledgeTab
                      services={singleServiceList}
                      lockedServiceId={activeService.id}
                      reloadKey={knowledgeReloadKey}
                      onKnowledgeChanged={() => fetchServices(true)}
                    />
                  </Suspense>
                </div>
              )}

              {allowedTabs.agents && visitedTabs.has("agents") && (
                <div className={effectiveTab === "agents" ? "block" : "hidden"}>
                  <Suspense fallback={<TabLoadingFallback />}>
                    <AgentConfigTab
                      services={singleServiceList}
                      lockedServiceId={activeService.id}
                      onConfigSaved={() => fetchServices(true)}
                    />
                  </Suspense>
                </div>
              )}

              {allowedTabs.tools && visitedTabs.has("tools") && (
                <div className={effectiveTab === "tools" ? "block" : "hidden"}>
                  <Suspense fallback={<TabLoadingFallback />}>
                    <ToolsTab
                      services={singleServiceList}
                      lockedServiceId={activeService.id}
                      onOpenDocs={onOpenDocs}
                    />
                  </Suspense>
                </div>
              )}

              {allowedTabs.widget && visitedTabs.has("widget") && (
                <div className={effectiveTab === "widget" ? "block" : "hidden"}>
                  <Suspense fallback={<TabLoadingFallback />}>
                    <WidgetCustomizerTab
                      services={singleServiceList}
                      lockedServiceId={activeService.id}
                      onConfigSaved={() => fetchServices(true)}
                    />
                  </Suspense>
                </div>
              )}

              {allowedTabs.usage && visitedTabs.has("usage") && (
                <div className={effectiveTab === "usage" ? "block" : "hidden"}>
                  <Suspense fallback={<TabLoadingFallback />}>
                    <UsageTab
                      services={singleServiceList}
                      lockedServiceId={activeService.id}
                      scope="service"
                    />
                  </Suspense>
                </div>
              )}

              {allowedTabs.settings && visitedTabs.has("settings") && (
                <div className={effectiveTab === "settings" ? "block" : "hidden"}>
                  <Suspense fallback={<TabLoadingFallback />}>
                    <ServiceSettingsTab
                      service={activeService}
                      onServiceUpdated={() => fetchServices(true)}
                      onServiceDeleted={onBackToHub}
                      onOpenDocs={onOpenDocs}
                    />
                  </Suspense>
                </div>
              )}
            </React.Fragment>
          )}
        </main>
      </div>

      {/* Create New Service Modal (triggered from Service Switcher) */}
      <ServiceModal
        isOpen={isCreateServiceOpen}
        onClose={() => setIsCreateServiceOpen(false)}
        editingService={null}
        onSuccess={(created) => {
          fetchServices(true);
          if (created?.code) {
            onSwitchService?.(created.code, "overview");
          }
        }}
      />
    </div>
  );
}
