import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { Sidebar } from "../components/layout/Sidebar";
import { Header } from "../components/layout/Header";
import { OverviewTab } from "./tabs/OverviewTab";
import { ServicesTab } from "./tabs/ServicesTab";
import { SetupCenterTab } from "./tabs/SetupCenterTab";
import { ConversationsTab } from "./tabs/ConversationsTab";
import { WidgetCustomizerTab } from "./tabs/WidgetCustomizerTab";
import { AgentConfigTab } from "./tabs/AgentConfigTab";
import { ToolsTab } from "./tabs/ToolsTab";
import { KnowledgeTab } from "./tabs/KnowledgeTab";
import { UsageTab } from "./tabs/UsageTab";
import { UsersTab } from "./tabs/UsersTab";

import { ServiceModal } from "../components/modals/ServiceModal";
import { EmbedModal } from "../components/modals/EmbedModal";
import { UserModal } from "../components/modals/UserModal";
import { apiRequest } from "../api/client";
import { useAuth, SERVICE_ACCESS_PERMISSIONS } from "../context/AuthContext";

export function DashboardPage({ onGoToLanding }) {
  const { hasPermission, hasAnyPermission, refreshUser } = useAuth();
  const [activeTab, setActiveTab] = useState("overview");
  const [visitedTabs, setVisitedTabs] = useState(() => new Set(["overview"]));
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const selectTab = useCallback((tabId) => {
    setActiveTab(tabId);
    setVisitedTabs((prev) => {
      if (prev.has(tabId)) return prev;
      const next = new Set(prev);
      next.add(tabId);
      return next;
    });
  }, []);

  // Global Data Store
  const [services, setServices] = useState([]);
  const [stats, setStats] = useState(null);
  const [loadingData, setLoadingData] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const lastFetchTimeRef = useRef(0);

  // Modals state
  const [isServiceModalOpen, setIsServiceModalOpen] = useState(false);
  const [editingService, setEditingService] = useState(null);

  const [isEmbedModalOpen, setIsEmbedModalOpen] = useState(false);
  const [embedService, setEmbedService] = useState(null);

  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [usersReloadKey, setUsersReloadKey] = useState(0);
  const [knowledgeReloadKey, setKnowledgeReloadKey] = useState(0);
  const mainScrollRef = useRef(null);

  // Selected Service for cross-tab jumping
  const [jumpServiceId, setJumpServiceId] = useState(null);

  const canListServices = hasAnyPermission(...SERVICE_ACCESS_PERMISSIONS);

  const allowedTabs = useMemo(
    () => ({
      overview: true,
      services: hasAnyPermission("service:read", "service:create", "service:update", "service:delete"),
      setup: hasPermission("service:read"),
      conversations: hasAnyPermission("conversation:read", "conversation:update", "conversation:delete"),
      widget: hasAnyPermission("widget:read", "widget:update"),
      agents: hasAnyPermission("agent:read", "agent:configure", "agent:test"),
      tools: hasAnyPermission("tool:read", "tool:manage", "tool:test"),
      knowledge: hasAnyPermission("knowledge:read", "knowledge:write", "knowledge:delete"),
      usage: hasAnyPermission("usage:read", "usage:manage"),
      users: hasAnyPermission("user:read", "user:create", "user:update", "user:delete"),
    }),
    [hasAnyPermission]
  );

  // Reset main viewport scroll to top when switching tabs
  useEffect(() => {
    if (mainScrollRef.current) {
      mainScrollRef.current.scrollTop = 0;
    }
  }, [activeTab]);

  // Fallback to overview if user no longer has permission for activeTab
  useEffect(() => {
    if (!allowedTabs[activeTab]) {
      setActiveTab("overview");
    }
  }, [activeTab, allowedTabs]);

  // Fetch Services and Stats concurrently (and sync latest user permissions on manual refresh)
  const fetchData = async (silent = false, syncProfile = false) => {
    if (silent) {
      setIsRefreshing(true);
    } else {
      setLoadingData(true);
    }

    try {
      if (syncProfile) {
        await refreshUser();
      }
      const [srvData, statsData] = await Promise.all([
        canListServices ? apiRequest("/api/v1/services/").catch(() => []) : Promise.resolve([]),
        apiRequest("/api/v1/services/stats").catch(() => null),
      ]);
      setServices(srvData || []);
      if (statsData) setStats(statsData);
      lastFetchTimeRef.current = Date.now();
    } catch (err) {
      console.error("Failed to load dashboard data:", err);
    } finally {
      setLoadingData(false);
      setIsRefreshing(false);
    }
  };

  // Initial fetch on mount or when service access permission changes
  useEffect(() => {
    fetchData(false);
  }, [canListServices]);

  // Auto-sync on Window Focus (SWR pattern) with 30s throttle
  useEffect(() => {
    const handleFocus = () => {
      if (Date.now() - lastFetchTimeRef.current > 30000) {
        fetchData(true, true);
      }
    };
    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, [canListServices]);

  const handleOpenCreateService = () => {
    if (!hasPermission("service:create")) return;
    setEditingService(null);
    setIsServiceModalOpen(true);
  };

  const handleOpenEditService = (service) => {
    if (!hasPermission("service:update")) return;
    setEditingService(service);
    setIsServiceModalOpen(true);
  };

  const handleOpenEmbedModal = (service) => {
    if (!hasPermission("service:read")) return;
    setEmbedService(service);
    setIsEmbedModalOpen(true);
  };

  const handleOpenCreateUser = () => {
    if (!hasPermission("user:create")) return;
    setEditingUser(null);
    setIsUserModalOpen(true);
  };

  const handleOpenEditUser = (targetUser) => {
    if (!hasPermission("user:update")) return;
    setEditingUser(targetUser);
    setIsUserModalOpen(true);
  };

  const handleGoToAgent = (serviceId) => {
    if (!allowedTabs.agents) return;
    setJumpServiceId(serviceId);
    selectTab("agents");
  };

  const handleGoToKnowledge = (serviceId) => {
    if (!allowedTabs.knowledge) return;
    setJumpServiceId(serviceId);
    selectTab("knowledge");
  };

  const handleGoToTools = (serviceId) => {
    if (!allowedTabs.tools) return;
    setJumpServiceId(serviceId);
    selectTab("tools");
  };

  const handleGoToWidget = (serviceId) => {
    if (!allowedTabs.widget) return;
    setJumpServiceId(serviceId);
    selectTab("widget");
  };

  const handleGoToConversations = (serviceId) => {
    if (!allowedTabs.conversations) return;
    setJumpServiceId(serviceId);
    selectTab("conversations");
  };

  const handleGoToSetup = (serviceId) => {
    if (!allowedTabs.setup) return;
    setJumpServiceId(serviceId);
    selectTab("setup");
  };

  const handleServiceSuccess = () => {
    fetchData(true);
  };

  const handleUserSaved = () => {
    setUsersReloadKey((k) => k + 1);
    fetchData(true);
  };

  return (
    <div className="flex h-screen overflow-hidden bg-zinc-50 font-sans">
      {/* 1. Sidebar Navigation (Desktop Rail + Mobile Drawer) */}
      <Sidebar
        activeTab={activeTab}
        onSelectTab={selectTab}
        onGoToLanding={onGoToLanding}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      {/* 2. Main Viewport */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden min-w-0">
        <Header
          activeTab={activeTab}
          onRefresh={() => fetchData(true, true)}
          isRefreshing={isRefreshing}
          onOpenMobileMenu={() => setMobileSidebarOpen(true)}
        />

        {/* Keep-Alive Mounted Tabs Container (Zero-Latency tab switching, permission-gated) */}
        <main ref={mainScrollRef} className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 custom-scrollbar">
          <div className={activeTab === "overview" ? "block" : "hidden"}>
            <OverviewTab
              services={services}
              stats={stats}
              loading={loadingData}
              onOpenCreateService={handleOpenCreateService}
              onOpenEmbed={handleOpenEmbedModal}
              onSwitchTab={selectTab}
            />
          </div>

          {allowedTabs.services && visitedTabs.has("services") && (
            <div className={activeTab === "services" ? "block" : "hidden"}>
              <ServicesTab
                services={services}
                loading={loadingData}
                onReloadServices={() => fetchData(true)}
                onOpenCreate={handleOpenCreateService}
                onOpenEdit={handleOpenEditService}
                onOpenEmbed={handleOpenEmbedModal}
                onGoToAgent={handleGoToAgent}
                onGoToTools={handleGoToTools}
                onGoToKnowledge={handleGoToKnowledge}
                onGoToWidget={handleGoToWidget}
                onGoToConversations={handleGoToConversations}
              />
            </div>
          )}

          {allowedTabs.setup && visitedTabs.has("setup") && (
            <div className={activeTab === "setup" ? "block" : "hidden"}>
              <SetupCenterTab
                services={services}
                preselectedServiceId={jumpServiceId}
                onOpenEmbed={handleOpenEmbedModal}
                onSwitchTab={selectTab}
              />
            </div>
          )}

          {allowedTabs.conversations && visitedTabs.has("conversations") && (
            <div className={activeTab === "conversations" ? "block" : "hidden"}>
              <ConversationsTab
                services={services}
                preselectedServiceId={jumpServiceId}
                onQaSaved={() => setKnowledgeReloadKey((k) => k + 1)}
              />
            </div>
          )}

          {allowedTabs.widget && visitedTabs.has("widget") && (
            <div className={activeTab === "widget" ? "block" : "hidden"}>
              <WidgetCustomizerTab
                services={services}
                preselectedServiceId={jumpServiceId}
                onConfigSaved={() => fetchData(true)}
              />
            </div>
          )}

          {allowedTabs.agents && visitedTabs.has("agents") && (
            <div className={activeTab === "agents" ? "block" : "hidden"}>
              <AgentConfigTab
                services={services}
                preselectedServiceId={jumpServiceId}
                onConfigSaved={() => fetchData(true)}
              />
            </div>
          )}

          {allowedTabs.tools && visitedTabs.has("tools") && (
            <div className={activeTab === "tools" ? "block" : "hidden"}>
              <ToolsTab
                services={services}
                preselectedServiceId={jumpServiceId}
              />
            </div>
          )}

          {allowedTabs.knowledge && visitedTabs.has("knowledge") && (
            <div className={activeTab === "knowledge" ? "block" : "hidden"}>
              <KnowledgeTab
                services={services}
                preselectedServiceId={jumpServiceId}
                reloadKey={knowledgeReloadKey}
                onKnowledgeChanged={() => fetchData(true)}
              />
            </div>
          )}

          {allowedTabs.usage && visitedTabs.has("usage") && (
            <div className={activeTab === "usage" ? "block" : "hidden"}>
              <UsageTab services={services} />
            </div>
          )}

          {allowedTabs.users && visitedTabs.has("users") && (
            <div className={activeTab === "users" ? "block" : "hidden"}>
              <UsersTab
                reloadKey={usersReloadKey}
                services={services}
                onOpenCreateUser={handleOpenCreateUser}
                onOpenEditUser={handleOpenEditUser}
              />
            </div>
          )}
        </main>
      </div>

      {/* 3. Global Modals */}
      <ServiceModal
        isOpen={isServiceModalOpen}
        onClose={() => setIsServiceModalOpen(false)}
        editingService={editingService}
        onSuccess={handleServiceSuccess}
      />

      <EmbedModal
        isOpen={isEmbedModalOpen}
        onClose={() => setIsEmbedModalOpen(false)}
        service={embedService}
        onOpenSetup={(svc) => {
          setIsEmbedModalOpen(false);
          handleGoToSetup(svc?.id);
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
        onSuccess={handleUserSaved}
      />
    </div>
  );
}
