import React, { useState, useEffect, useCallback } from "react";
import {
  Globe,
  KeyRound,
  Layers,
  Lock,
  Plus,
  Trash2,
  Unlock,
  Users,
} from "lucide-react";
import { apiRequest } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import { useAuth } from "../../context/AuthContext";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { EmptyState } from "../../components/ui/EmptyState";
import { TableSkeleton } from "../../components/ui/PageSkeleton";

export function UsersTab({ reloadKey = 0, services = [], onOpenCreateUser, onOpenEditUser }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyUserId, setBusyUserId] = useState(null);
  const { showToast } = useToast();
  const { user: currentUser, hasPermission } = useAuth();

  const canReadUsers = hasPermission("user:read");
  const canCreate = hasPermission("user:create");
  const canUpdate = hasPermission("user:update");
  const canDelete = hasPermission("user:delete");

  const serviceNameMap = React.useMemo(() => {
    const map = {};
    services.forEach((s) => {
      map[s.id] = s.name;
    });
    return map;
  }, [services]);

  const loadUsers = useCallback(async () => {
    if (!canReadUsers) {
      setUsers([]);
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const data = await apiRequest("/api/v1/users/");
      setUsers(data || []);
    } catch (err) {
      showToast(err.message || "Không thể tải danh sách nhân sự", "error");
    } finally {
      setLoading(false);
    }
  }, [canReadUsers, showToast]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers, reloadKey]);

  const handleToggleStatus = async (target) => {
    const nextActive = !target.is_active;
    const actionLabel = nextActive ? "mở khóa" : "khóa";
    if (
      !window.confirm(
        `Bạn có chắc chắn muốn ${actionLabel} tài khoản "${target.full_name || target.email}"?`
      )
    ) {
      return;
    }

    setBusyUserId(target.id);
    try {
      const updated = await apiRequest(`/api/v1/users/${target.id}/status`, {
        method: "PATCH",
        json: { is_active: nextActive },
      });
      setUsers((prev) => prev.map((u) => (u.id === target.id ? updated : u)));
      showToast(
        `Đã ${nextActive ? "mở khóa" : "khóa"} tài khoản ${target.email} thành công!`,
        "success"
      );
    } catch (err) {
      showToast(err.message || `Không thể ${actionLabel} tài khoản.`, "error");
    } finally {
      setBusyUserId(null);
    }
  };

  const handleDeleteUser = async (target) => {
    if (
      !window.confirm(
        `CẢNH BÁO: Xóa vĩnh viễn tài khoản "${target.full_name || target.email}"?\nThao tác này không thể hoàn tác.`
      )
    ) {
      return;
    }

    setBusyUserId(target.id);
    try {
      await apiRequest(`/api/v1/users/${target.id}`, { method: "DELETE" });
      setUsers((prev) => prev.filter((u) => u.id !== target.id));
      showToast(`Đã xóa tài khoản ${target.email}.`, "success");
    } catch (err) {
      showToast(err.message || "Không thể xóa tài khoản.", "error");
    } finally {
      setBusyUserId(null);
    }
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-zinc-950">Phân quyền nhân sự & tài khoản phụ</h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Cấp trực tiếp từng mã quyền chức năng (26 quyền) và giới hạn phạm vi dịch vụ cho Sub-Admin
          </p>
        </div>

        {canCreate && (
          <button
            type="button"
            onClick={onOpenCreateUser}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2} />
            <span>Thêm nhân sự</span>
          </button>
        )}
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-xl border border-zinc-200/90 shadow-hairline overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-zinc-50 text-zinc-500 uppercase text-[11px] font-semibold tracking-wider border-b border-zinc-200/90">
              <tr>
                <th className="px-5 py-3">Nhân sự</th>
                <th className="px-5 py-3">Email</th>
                <th className="px-5 py-3">Vai trò</th>
                <th className="px-5 py-3">Quyền hạn</th>
                <th className="px-5 py-3">Phạm vi dịch vụ</th>
                <th className="px-5 py-3">Trạng thái</th>
                <th className="px-5 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-zinc-700">
              {loading ? (
                <TableSkeleton rows={3} cols={7} />
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <EmptyState
                      icon={Users}
                      title="Chưa có tài khoản phụ nào"
                      description="Tạo tài khoản Sub-Admin để phân công quản trị theo từng dịch vụ cụ thể."
                      action={
                        canCreate && (
                          <button
                            type="button"
                            onClick={onOpenCreateUser}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Thêm nhân sự</span>
                          </button>
                        )
                      }
                    />
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const isSuper = u.role === "SUPER_ADMIN";
                  const isSelf = u.id === currentUser?.id;
                  const permCount = (u.permissions || []).length;
                  const allowedIds = u.allowed_service_ids || [];
                  const isSelectedScope = !isSuper && u.service_scope_mode === "SELECTED";
                  const scopeTooltip = isSelectedScope
                    ? allowedIds.map((id) => serviceNameMap[id] || id).join(", ") || "Chưa gán dịch vụ nào"
                    : "Tất cả dịch vụ của doanh nghiệp";
                  const isBusy = busyUserId === u.id;

                  return (
                    <tr key={u.id} className="hover:bg-zinc-50/70 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-zinc-100 border border-zinc-200/80 text-zinc-700 flex items-center justify-center font-semibold text-xs shrink-0">
                            {(u.full_name || u.email || "U")[0].toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-zinc-900 truncate">
                                {u.full_name || "Chưa cập nhật"}
                              </span>
                              {isSelf && <StatusBadge tone="brand">Bạn</StatusBadge>}
                            </div>
                            <div className="text-[11px] text-zinc-500 tabular-nums">
                              Tạo ngày {new Date(u.created_at).toLocaleDateString("vi-VN")}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-3.5 font-mono text-xs text-zinc-600">{u.email}</td>

                      <td className="px-5 py-3.5 whitespace-nowrap">
                        {isSuper ? (
                          <StatusBadge tone="brand">SUPER_ADMIN</StatusBadge>
                        ) : (
                          <StatusBadge tone="neutral">SUB_ADMIN</StatusBadge>
                        )}
                      </td>

                      <td className="px-5 py-3.5 whitespace-nowrap">
                        {isSuper ? (
                          <span className="text-xs font-medium text-zinc-700">Toàn quyền</span>
                        ) : permCount === 0 ? (
                          <StatusBadge tone="warning">0 quyền</StatusBadge>
                        ) : (
                          <span
                            title={(u.permissions || []).join(", ")}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-800 border border-zinc-200 text-[11px] font-medium tabular-nums"
                          >
                            <KeyRound className="w-3 h-3 text-zinc-500" strokeWidth={1.75} />
                            <span>{permCount} quyền</span>
                          </span>
                        )}
                      </td>

                      <td className="px-5 py-3.5 whitespace-nowrap" title={scopeTooltip}>
                        {isSelectedScope ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-800">
                            <Layers className="w-3.5 h-3.5 text-amber-600" strokeWidth={1.75} />
                            <span className="tabular-nums">{allowedIds.length} dịch vụ</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-zinc-600">
                            <Globe className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.75} />
                            <span>Tất cả</span>
                          </span>
                        )}
                      </td>

                      <td className="px-5 py-3.5 whitespace-nowrap">
                        {u.is_active ? (
                          <StatusBadge tone="success" dot>
                            Hoạt động
                          </StatusBadge>
                        ) : (
                          <StatusBadge tone="danger" dot>
                            Đã khóa
                          </StatusBadge>
                        )}
                      </td>

                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        {isSuper || isSelf ? (
                          <span className="text-[11px] text-zinc-400">
                            {isSelf ? "Đang đăng nhập" : "Chủ sở hữu"}
                          </span>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            {canUpdate && (
                              <>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => onOpenEditUser && onOpenEditUser(u)}
                                  className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-zinc-50 text-zinc-700 hover:text-zinc-950 border border-zinc-200 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                                >
                                  <KeyRound className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.75} />
                                  <span>Phân quyền</span>
                                </button>

                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleToggleStatus(u)}
                                  aria-label={u.is_active ? "Khóa tài khoản" : "Mở khóa tài khoản"}
                                  title={u.is_active ? "Khóa tài khoản" : "Mở khóa tài khoản"}
                                  className="p-1.5 rounded-lg border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 hover:text-zinc-950 transition-colors cursor-pointer disabled:opacity-50"
                                >
                                  {u.is_active ? (
                                    <Lock className="w-3.5 h-3.5" strokeWidth={1.75} />
                                  ) : (
                                    <Unlock className="w-3.5 h-3.5" strokeWidth={1.75} />
                                  )}
                                </button>
                              </>
                            )}

                            {canDelete && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDeleteUser(u)}
                                aria-label="Xóa tài khoản"
                                title="Xóa tài khoản"
                                className="p-1.5 rounded-lg border border-transparent text-zinc-400 hover:text-rose-600 hover:bg-rose-50 hover:border-rose-200 transition-colors cursor-pointer disabled:opacity-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                              </button>
                            )}
                          </div>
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
