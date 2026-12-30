import React, { useEffect } from "react";
import {
  BarChart3,
  BookOpen,
  Bot,
  ExternalLink,
  FileCode2,
  Layers,
  LayoutDashboard,
  LogOut,
  MessagesSquare,
  Palette,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { BrandMark } from "../ui/BrandMark";

export function Sidebar({
  activeTab,
  onSelectTab,
  onGoToLanding,
  onOpenDocs,
  defaultServiceCode = "",
  mobileOpen = false,
  onCloseMobile,
}) {
  const { user, company, logout, hasAnyPermission } = useAuth();

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape") onCloseMobile?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen, onCloseMobile]);

  const navGroups = [
    {
      label: "Tổng quan",
      items: [
        { id: "overview", label: "Tổng quan", icon: LayoutDashboard, visible: true },
      ],
    },
    {
      label: "Vận hành & AI",
      items: [
        {
          id: "services",
          label: "Quản lý Dịch vụ",
          icon: Layers,
          visible: hasAnyPermission("service:read", "service:create", "service:update", "service:delete"),
        },
        {
          id: "conversations",
          label: "Cuộc trò chuyện",
          icon: MessagesSquare,
          visible: hasAnyPermission("conversation:read", "conversation:update", "conversation:delete"),
        },
        {
          id: "widget",
          label: "Giao diện Widget",
          icon: Palette,
          visible: hasAnyPermission("widget:read", "widget:update"),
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
          id: "knowledge",
          label: "Kho Tri thức & RAG",
          icon: BookOpen,
          visible: hasAnyPermission("knowledge:read", "knowledge:write", "knowledge:delete"),
        },
      ],
    },
    {
      label: "Giám sát & Quản trị",
      items: [
        {
          id: "usage",
          label: "Thống kê & Hạn mức",
          icon: BarChart3,
          visible: hasAnyPermission("usage:read", "usage:manage"),
        },
        {
          id: "users",
          label: "Phân quyền Nhân sự",
          icon: Users,
          visible: hasAnyPermission("user:read", "user:create", "user:update", "user:delete"),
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
    <aside className="w-60 h-full bg-white text-zinc-700 flex flex-col shrink-0 border-r border-zinc-200 select-none">
      {/* Brand Header */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-zinc-200/80 shrink-0">
        <button
          type="button"
          onClick={() => {
            onCloseMobile?.();
            onGoToLanding?.();
          }}
          title="Về trang chủ"
          className="flex items-center gap-2.5 min-w-0 text-left group cursor-pointer rounded-lg py-1 pr-2 hover:bg-zinc-50 transition-colors"
        >
          <BrandMark className="w-7 h-7" />
          <div className="min-w-0">
            <div className="text-sm font-bold text-zinc-950 tracking-tight leading-none">
              Syragent
            </div>
            <div
              className="text-[11px] text-zinc-500 font-medium truncate max-w-[130px] mt-0.5"
              title={company?.name}
            >
              {company?.name || "Doanh nghiệp"}
            </div>
          </div>
        </button>

        {mobileOpen && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Đóng thanh điều hướng"
            className="lg:hidden p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        )}
      </div>

      {/* Grouped Navigation */}
      <nav aria-label="Điều hướng chính" className="flex-1 px-2.5 py-3 space-y-4 overflow-y-auto custom-scrollbar">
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
                      className={`relative w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer ${isActive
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
                        className={`w-4 h-4 shrink-0 ${isActive ? "text-blue-600" : "text-zinc-400"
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

      {/* Public Integration Docs Shortcut + Account Footer */}
      <div className="p-3 border-t border-zinc-200/80 shrink-0 space-y-2">
        <button
          type="button"
          onClick={() => {
            onCloseMobile?.();
            const qs = defaultServiceCode
              ? `?service=${encodeURIComponent(defaultServiceCode)}`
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
          aria-label="Menu điều hướng"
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
