import React, { useState, useEffect } from "react";
import {
  BookOpen,
  Bot,
  Code2,
  Edit2,
  Layers,
  MessagesSquare,
  MoreVertical,
  Palette,
  PauseCircle,
  PlayCircle,
  Plus,
  Search,
  Wrench,
} from "lucide-react";
import { apiRequest } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import { useAuth } from "../../context/AuthContext";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { EmptyState } from "../../components/ui/EmptyState";
import { TableSkeleton } from "../../components/ui/PageSkeleton";

export function ServicesTab({
  services: externalServices,
  loading: externalLoading,
  onReloadServices,
  onOpenCreate,
  onOpenEdit,
  onOpenEmbed,
  onGoToAgent,
  onGoToTools,
  onGoToKnowledge,
  onGoToWidget,
  onGoToConversations,
}) {
  const [internalServices, setInternalServices] = useState([]);
  const [internalLoading, setInternalLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [openDropdownId, setOpenDropdownId] = useState(null);
  const { showToast } = useToast();
  const { hasPermission, hasAnyPermission } = useAuth();

  const canCreate = hasPermission("service:create");
  const canUpdate = hasPermission("service:update");
  const canDelete = hasPermission("service:delete");
  const canRead = hasPermission("service:read");
  const canOpenWidget = hasAnyPermission("widget:read", "widget:update");
  const canOpenConversations = hasAnyPermission("conversation:read", "conversation:update", "conversation:delete");
  const canOpenAgents = hasAnyPermission("agent:read", "agent:configure", "agent:test");
  const canOpenTools = hasAnyPermission("tool:read", "tool:manage", "tool:test");
  const canOpenKnowledge = hasAnyPermission("knowledge:read", "knowledge:write", "knowledge:delete");

  const services = externalServices !== undefined ? externalServices : internalServices;
  const loading = externalLoading !== undefined ? externalLoading : internalLoading;

  const reload = async () => {
    if (onReloadServices) {
      await onReloadServices();
    } else {
      try {
        setInternalLoading(true);
        const data = await apiRequest("/api/v1/services/");
        setInternalServices(data || []);
      } catch (err) {
        showToast(err.message || "Không thể tải danh sách dịch vụ", "error");
      } finally {
        setInternalLoading(false);
      }
    }
  };

  useEffect(() => {
    if (externalServices === undefined) {
      reload();
    }
  }, []);

  useEffect(() => {
    const handleDocumentClick = (e) => {
      if (!e.target.closest(".service-action-dropdown-container")) {
        setOpenDropdownId(null);
      }
    };
    const handleKey = (e) => {
      if (e.key === "Escape") setOpenDropdownId(null);
    };
    document.addEventListener("click", handleDocumentClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("click", handleDocumentClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  const handleToggleStatus = async (service) => {
    const newStatus = !service.is_active;
    const actionText = newStatus ? "kích hoạt lại" : "tạm dừng";
    const confirmMsg = newStatus
      ? `Bạn có chắc chắn muốn kích hoạt lại dịch vụ "${service.name}"?\nChatbot Widget trên website sẽ phục vụ khách hàng trở lại.`
      : `Bạn có chắc chắn muốn tạm dừng dịch vụ "${service.name}"?\nKhi tạm dừng, Chatbot Widget sẽ ngưng phục vụ khách hàng.`;

    if (!window.confirm(confirmMsg)) return;

    try {
      if (newStatus) {
        await apiRequest(`/api/v1/services/${service.id}`, {
          method: "PATCH",
          json: { is_active: true },
        });
        showToast(`Đã kích hoạt lại dịch vụ "${service.name}" thành công!`, "success");
      } else {
        await apiRequest(`/api/v1/services/${service.id}`, { method: "DELETE" });
        showToast(`Đã tạm dừng dịch vụ "${service.name}"!`, "success");
      }
      reload();
    } catch (err) {
      showToast(err.message || `Lỗi khi ${actionText} dịch vụ`, "error");
    }
  };

  const filteredServices = services.filter((s) => {
    const q = search.toLowerCase();
    return (
      s.name.toLowerCase().includes(q) ||
      s.code.toLowerCase().includes(q) ||
      (s.service_url && s.service_url.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* Top Toolbar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-zinc-950">Danh sách dịch vụ</h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Mỗi dịch vụ sở hữu 1 trợ lý AI cô lập, tên miền whitelist và mã nhúng riêng
          </p>
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search
              className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.75}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên dịch vụ, slug, domain..."
              className="w-full pl-8 pr-3 py-2 rounded-lg border border-zinc-200 bg-white text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 outline-none transition-colors"
            />
          </div>

          {canCreate && (
            <button
              type="button"
              onClick={onOpenCreate}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs transition-colors shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={2} />
              <span>Thêm dịch vụ</span>
            </button>
          )}
        </div>
      </div>

      {/* Table Surface */}
      <div className="bg-white rounded-xl border border-zinc-200/90 shadow-hairline overflow-visible">
        <div className="overflow-x-auto md:overflow-visible">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-zinc-50 text-zinc-500 uppercase text-[11px] font-semibold tracking-wider border-b border-zinc-200/90">
              <tr>
                <th className="px-5 py-3 min-w-[220px]">Tên dịch vụ</th>
                <th className="px-5 py-3 whitespace-nowrap">Mã slug</th>
                <th className="px-5 py-3 whitespace-nowrap">Website whitelist</th>
                <th className="px-5 py-3 whitespace-nowrap">Mô hình AI</th>
                <th className="px-5 py-3 whitespace-nowrap">Trạng thái</th>
                <th className="px-5 py-3 text-right whitespace-nowrap">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-zinc-700">
              {loading ? (
                <TableSkeleton rows={4} cols={6} />
              ) : filteredServices.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <EmptyState
                      icon={Layers}
                      title={search ? "Không tìm thấy dịch vụ phù hợp" : "Chưa có dịch vụ nào"}
                      description={
                        search
                          ? "Thử thay đổi từ khóa tìm kiếm theo tên, slug hoặc URL."
                          : "Bắt đầu bằng cách khởi tạo một dịch vụ mới cho website của doanh nghiệp."
                      }
                      action={
                        !search &&
                        canCreate && (
                          <button
                            type="button"
                            onClick={onOpenCreate}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Thêm dịch vụ</span>
                          </button>
                        )
                      }
                    />
                  </td>
                </tr>
              ) : (
                filteredServices.map((s) => {
                  const rawModel = s.agent?.model_name || "";
                  const cleanModel = rawModel.replace(/^models\//, "");
                  const isDropdownOpen = openDropdownId === s.id;

                  return (
                    <tr key={s.id} className="hover:bg-zinc-50/70 transition-colors">
                      <td className="px-5 py-3.5 min-w-[220px]">
                        <div className="font-semibold text-zinc-900">{s.name}</div>
                        <div className="text-[11px] text-zinc-500 mt-0.5 tabular-nums">
                          Tạo ngày {new Date(s.created_at).toLocaleDateString("vi-VN")}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs font-medium text-blue-700 whitespace-nowrap">
                        {s.code}
                      </td>
                      <td
                        className="px-5 py-3.5 max-w-[220px] truncate text-zinc-600 font-mono text-[11px]"
                        title={s.service_url}
                      >
                        {s.service_url}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        {s.agent ? (
                          <StatusBadge tone="neutral">
                            <span className="font-mono">{cleanModel || "gemini-3.6-flash"}</span>
                          </StatusBadge>
                        ) : (
                          <span className="text-zinc-400 text-[11px]">Chưa cấu hình</span>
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
                        <div className="relative inline-block text-left service-action-dropdown-container">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenDropdownId(isDropdownOpen ? null : s.id);
                            }}
                            aria-label="Tùy chọn thao tác dịch vụ"
                            aria-expanded={isDropdownOpen}
                            className="w-8 h-8 rounded-lg text-zinc-500 hover:text-zinc-950 hover:bg-zinc-100 inline-flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <MoreVertical className="w-4 h-4" strokeWidth={1.75} />
                          </button>

                          {isDropdownOpen && (
                            <div className="absolute right-0 top-full mt-1 w-52 bg-white rounded-lg shadow-elevated border border-zinc-200 py-1 z-50 text-left divide-y divide-zinc-100">
                              <div className="py-1">
                                {canUpdate && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenDropdownId(null);
                                      onOpenEdit(s);
                                    }}
                                    className="w-full px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950 flex items-center gap-2.5 transition-colors cursor-pointer"
                                  >
                                    <Edit2 className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.75} />
                                    <span>Chỉnh sửa dịch vụ</span>
                                  </button>
                                )}
                                {canRead && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenDropdownId(null);
                                      onOpenEmbed(s);
                                    }}
                                    className="w-full px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950 flex items-center gap-2.5 transition-colors cursor-pointer"
                                  >
                                    <Code2 className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.75} />
                                    <span>Lấy mã nhúng Widget</span>
                                  </button>
                                )}
                                {canOpenWidget && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenDropdownId(null);
                                      if (onGoToWidget) onGoToWidget(s.id);
                                    }}
                                    className="w-full px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950 flex items-center gap-2.5 transition-colors cursor-pointer"
                                  >
                                    <Palette className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.75} />
                                    <span>Tùy biến giao diện Widget</span>
                                  </button>
                                )}
                                {canOpenConversations && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenDropdownId(null);
                                      if (onGoToConversations) onGoToConversations(s.id);
                                    }}
                                    className="w-full px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950 flex items-center gap-2.5 transition-colors cursor-pointer"
                                  >
                                    <MessagesSquare className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.75} />
                                    <span>Xem cuộc trò chuyện</span>
                                  </button>
                                )}
                              </div>

                              {(canOpenAgents || canOpenTools || canOpenKnowledge) && (
                                <div className="py-1">
                                  {canOpenAgents && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenDropdownId(null);
                                        onGoToAgent(s.id);
                                      }}
                                      className="w-full px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950 flex items-center gap-2.5 transition-colors cursor-pointer"
                                    >
                                      <Bot className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.75} />
                                      <span>Cấu hình Trợ lý AI</span>
                                    </button>
                                  )}
                                  {canOpenTools && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenDropdownId(null);
                                        if (onGoToTools) onGoToTools(s.id);
                                      }}
                                      className="w-full px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950 flex items-center gap-2.5 transition-colors cursor-pointer"
                                    >
                                      <Wrench className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.75} />
                                      <span>Cấu hình Công cụ (Tools)</span>
                                    </button>
                                  )}
                                  {canOpenKnowledge && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenDropdownId(null);
                                        onGoToKnowledge(s.id);
                                      }}
                                      className="w-full px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950 flex items-center gap-2.5 transition-colors cursor-pointer"
                                    >
                                      <BookOpen className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.75} />
                                      <span>Nạp & Quản lý tri thức</span>
                                    </button>
                                  )}
                                </div>
                              )}

                              {((s.is_active && canDelete) || (!s.is_active && canUpdate)) && (
                                <div className="py-1">
                                  {s.is_active ? (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenDropdownId(null);
                                        handleToggleStatus(s);
                                      }}
                                      className="w-full px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 flex items-center gap-2.5 transition-colors cursor-pointer"
                                    >
                                      <PauseCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
                                      <span>Tạm dừng dịch vụ</span>
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenDropdownId(null);
                                        handleToggleStatus(s);
                                      }}
                                      className="w-full px-3 py-2 text-xs font-medium text-emerald-700 hover:bg-emerald-50 flex items-center gap-2.5 transition-colors cursor-pointer"
                                    >
                                      <PlayCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
                                      <span>Kích hoạt lại dịch vụ</span>
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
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
