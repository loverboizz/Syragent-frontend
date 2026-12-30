import React, { useEffect, useState, useRef } from "react";
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  Bot,
  Check,
  ChevronsUpDown,
  ExternalLink,
  FileCode2,
  LayoutDashboard,
  LogOut,
  MessagesSquare,
  Palette,
  Plus,
  Settings,
  Wrench,
  X,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { BrandMark } from "../ui/BrandMark";

export function Sidebar({
  activeTab,
  onSelectTab,
  activeService,
  services = [],
  onSwitchService,
  onOpenCreateService,
  onBackToHub,
  onOpenDocs,
  mobileOpen = false,
  onCloseMobile,
}) {
  const { user, logout, hasPermission, hasAnyPermission } = useAuth();
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const switcherRef = useRef(null);

  const canCreateService = hasPermission("service:create");

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape") onCloseMobile?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen, onCloseMobile]);

  useEffect(() => {
    if (!switcherOpen) return;
    const handleOutside = (e) => {
      if (switcherRef.current && !switcherRef.current.contains(e.target)) {
        setSwitcherOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === "Escape") setSwitcherOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [switcherOpen]);

  const navGroups = [
    {
      label: "Tổng quan",
      items: [
        { id: "overview", label: "Tổng quan dịch vụ", icon: LayoutDashboard, visible: true },
      ],
    },
    {
      label: "Vận hành & AI",
      items: [
        {
          id: "conversations",
          label: "Cuộc trò chuyện",
          icon: MessagesSquare,
          visible: hasAnyPermission("conversation:read", "conversation:update", "conversation:delete"),
        },
        {
          id: "knowledge",
          label: "Kho Tri thức & RAG",
          icon: BookOpen,
          visible: hasAnyPermission("knowledge:read", "knowledge:write", "knowledge:delete"),
        },
        {
          id: "agents",
          label: "Cấu hình Trợ lý AI",
          icon: Bot,
          visible: hasAnyPermission("agent:read", "agent:configure", "agent:test"),
        },
        {
          id: "tools",
          label: "Công cụ & Hành động",
          icon: Wrench,
          visible: hasAnyPermission("tool:read", "tool:manage", "tool:test"),
        },
        {
          id: "widget",
          label: "Giao diện Widget",
          icon: Palette,
          visible: hasAnyPermission("widget:read", "widget:update"),
        },
      ],
    },
    {
      label: "Giám sát & Cài đặt",
      items: [
        {
          id: "usage",
          label: "Thống kê dịch vụ",
          icon: BarChart3,
          visible: hasAnyPermission("usage:read", "usage:manage"),
        },
        {
          id: "settings",
          label: "Cài đặt dịch vụ",
          icon: Settings,
          visible: hasAnyPermission("service:read", "service:update", "service:delete"),
        },
      ],
    },
  ];

  const userInitial = (user?.full_name || user?.email || "U")[0].toUpperCase();
  const roleLabel = user?.role === "SUPER_ADMIN" ? "Super Admin" : "Sub-Admin";

  const handleSelect = (tabId) => {
    onSelectTab(tabId);
    onCloseMobile?.();
  };

  const sidebarContent = (
    <aside className="w-64 h-full bg-white text-zinc-700 flex flex-col shrink-0 border-r border-zinc-200 select-none">
      {/* Top Service Switcher Header */}
      <div className="p-3 border-b border-zinc-200/80 shrink-0 relative" ref={switcherRef}>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSwitcherOpen((v) => !v)}
            aria-expanded={switcherOpen}
            aria-label="Chuyển đổi dịch vụ"
            className="flex-1 min-w-0 flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-zinc-50 hover:bg-zinc-100 border border-zinc-200/90 transition-colors cursor-pointer text-left"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <BrandMark className="w-7 h-7 shrink-0" />
              <div className="min-w-0">
                <div
                  className="text-xs font-bold text-zinc-950 truncate leading-tight"
                  title={activeService?.name}
                >
                  {activeService?.name || "Dịch vụ"}
                </div>
                <div className="text-[10.5px] text-blue-700 font-mono truncate mt-0.5">
                  {activeService?.code || "..."}
                </div>
              </div>
            </div>
            <ChevronsUpDown className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
          </button>

          {mobileOpen && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Đóng thanh điều hướng"
              className="lg:hidden p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" strokeWidth={1.75} />
            </button>
          )}
        </div>

        {/* Service Switcher Dropdown */}
        {switcherOpen && (
          <div className="absolute left-3 right-3 top-full mt-1.5 bg-white rounded-xl border border-zinc-200 shadow-elevated z-50 overflow-hidden">
            <div className="px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 border-b border-zinc-100 bg-zinc-50/70">
              Chuyển nhanh dịch vụ ({services.length})
            </div>
            <div className="max-h-56 overflow-y-auto custom-scrollbar py-1">
              {services.map((svc) => {
                const isCurrent = svc.id === activeService?.id;
                return (
                  <button
                    key={svc.id}
                    type="button"
                    onClick={() => {
                      setSwitcherOpen(false);
                      onCloseMobile?.();
                      onSwitchService?.(svc.code);
                    }}
                    className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-left text-xs transition-colors cursor-pointer ${
                      isCurrent
                        ? "bg-blue-50/80 text-blue-700 font-semibold"
                        : "text-zinc-700 hover:bg-zinc-50"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate">{svc.name}</div>
                      <div className="text-[10px] font-mono text-zinc-400 truncate">{svc.code}</div>
                    </div>
                    {isCurrent && <Check className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
                  </button>
                );
              })}
            </div>
            <div className="border-t border-zinc-100 p-1.5 space-y-1 bg-zinc-50/50">
              {canCreateService && (
                <button
                  type="button"
                  onClick={() => {
                    setSwitcherOpen(false);
                    onCloseMobile?.();
                    onOpenCreateService?.();
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg text-xs font-semibold text-blue-700 hover:bg-blue-50 flex items-center gap-2 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tạo dịch vụ mới</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setSwitcherOpen(false);
                  onCloseMobile?.();
                  onBackToHub?.();
                }}
                className="w-full px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-700 hover:bg-zinc-100 flex items-center gap-2 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-zinc-400" />
                <span>Tất cả dịch vụ &amp; Công ty</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Grouped Service Navigation */}
      <nav aria-label="Điều hướng dịch vụ" className="flex-1 px-2.5 py-3 space-y-4 overflow-y-auto custom-scrollbar">
        {navGroups.map((group) => {
          const visibleItems = group.items.filter((i) => i.visible);
          if (visibleItems.length === 0) return null;

          return (
            <div key={group.label}>
              <div className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                {group.label}
              </div>
              <div className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;

                  return (
                    <button
                      type="button"
                      key={item.id}
                      onClick={() => handleSelect(item.id)}
                      aria-current={isActive ? "page" : undefined}
                      className={`relative w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                        isActive
                          ? "bg-blue-50/90 text-blue-700 font-semibold"
                          : "text-zinc-600 font-medium hover:text-zinc-950 hover:bg-zinc-100/80"
                      }`}
                    >
                      {isActive && (
                        <span
                          className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-blue-600"
                          aria-hidden="true"
                        />
                      )}
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? "text-blue-600" : "text-zinc-400"
                        }`}
                        strokeWidth={1.75}
                      />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Hub Back Shortcut + Public Docs + Account Footer */}
      <div className="p-3 border-t border-zinc-200/80 shrink-0 space-y-2">
        <button
          type="button"
          onClick={() => {
            onCloseMobile?.();
            onBackToHub?.();
          }}
          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
          <span className="truncate">Tất cả dịch vụ &amp; Công ty</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onCloseMobile?.();
            const qs = activeService?.code
              ? `?service=${encodeURIComponent(activeService.code)}`
              : "";
            if (onOpenDocs) {
              onOpenDocs(`/docs${qs}`);
            } else {
              window.open(`/docs${qs}`, "_blank", "noopener,noreferrer");
            }
          }}
          className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-zinc-700 hover:text-blue-700 hover:bg-blue-50/70 border border-zinc-200/80 bg-white transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-2 min-w-0">
            <FileCode2 className="w-4 h-4 text-blue-600 shrink-0" strokeWidth={1.75} />
            <span className="truncate">Tài liệu tích hợp</span>
          </span>
          <ExternalLink className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
        </button>

        <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-zinc-50 border border-zinc-200/80">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-md bg-zinc-900 text-white flex items-center justify-center text-xs font-semibold shrink-0">
              {userInitial}
            </div>
            <div className="min-w-0">
              <div
                className="text-xs font-semibold text-zinc-900 truncate"
                title={user?.full_name || user?.email}
              >
                {user?.full_name || user?.email}
              </div>
              <div className="text-[10px] text-zinc-500 font-mono truncate">
                {roleLabel}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (window.confirm("Bạn có chắc muốn đăng xuất?")) {
                logout();
              }
            }}
            title="Đăng xuất"
            aria-label="Đăng xuất"
            className="p-1.5 rounded-md text-zinc-500 hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop Static Rail */}
      <div className="hidden lg:flex h-full shrink-0">{sidebarContent}</div>

      {/* Mobile / Tablet Slide-over Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Menu điều hướng dịch vụ"
        >
          <div
            className="fixed inset-0 bg-zinc-950/35 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full shadow-elevated">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
