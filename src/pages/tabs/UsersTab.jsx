import React, { useState, useEffect, useCallback } from "react";
import {
  Plus,
  ShieldCheck,
  UserCheck,
  KeyRound,
  Lock,
  Unlock,
  Trash2,
  Layers,
  Globe,
} from "lucide-react";
import { apiRequest } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import { useAuth } from "../../context/AuthContext";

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
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-slate-800">Phân Quyền Nhân Sự & Tài Khoản Phụ</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Tạo tài khoản Sub-Admin, cấp trực tiếp từng quyền chức năng và giới hạn phạm vi dịch vụ
          </p>
        </div>

        {canCreate && (
          <button
            onClick={onOpenCreateUser}
            className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white font-semibold text-xs rounded-xl shadow-md shadow-sky-600/20 transition-all flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm Nhân Sự & Cấp Quyền</span>
          </button>
        )}
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 text-slate-400 uppercase text-[10px] font-bold tracking-wider border-b border-slate-200">
              <tr>
                <th className="px-5 py-3.5">Họ & Tên</th>
                <th className="px-5 py-3.5">Email</th>
                <th className="px-5 py-3.5">Vai Trò</th>
                <th className="px-5 py-3.5">Quyền Được Cấp</th>
                <th className="px-5 py-3.5">Phạm Vi Dịch Vụ</th>
                <th className="px-5 py-3.5">Trạng Thái</th>
                <th className="px-5 py-3.5 text-right">Thao Tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-slate-400">
                    Đang tải danh sách nhân sự...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-slate-400">
                    Chưa có tài khoản phụ nào.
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
                    <tr key={u.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-4 font-bold text-slate-800">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-sky-50 text-sky-700 flex items-center justify-center font-bold text-xs shrink-0">
                            {(u.full_name || u.email || "U")[0].toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate">{u.full_name || "Chưa cập nhật"}</span>
                              {isSelf && (
                                <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-700 text-[9px] font-bold uppercase">
                                  Bạn
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-400 font-normal">
                              Tạo ngày {new Date(u.created_at).toLocaleDateString("vi-VN")}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4 font-mono text-slate-600">{u.email}</td>

                      <td className="px-5 py-4 whitespace-nowrap">
                        {isSuper ? (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 inline-flex items-center gap-1">
                            <ShieldCheck className="w-3 h-3" />
                            <span>SUPER_ADMIN</span>
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200 inline-flex items-center gap-1">
                            <UserCheck className="w-3 h-3 text-slate-500" />
                            <span>SUB_ADMIN</span>
                          </span>
                        )}
                      </td>

                      <td className="px-5 py-4 whitespace-nowrap">
                        {isSuper ? (
                          <span className="px-2.5 py-1 rounded-lg bg-indigo-50/70 text-indigo-700 text-[11px] font-semibold border border-indigo-100">
                            Toàn quyền
                          </span>
                        ) : permCount === 0 ? (
                          <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 text-[11px] font-semibold border border-amber-200">
                            Chưa cấp quyền (0)
                          </span>
                        ) : (
                          <span
                            title={(u.permissions || []).join(", ")}
                            className="px-2.5 py-1 rounded-lg bg-sky-50 text-sky-700 text-[11px] font-semibold border border-sky-200 inline-flex items-center gap-1"
                          >
                            <KeyRound className="w-3 h-3" />
                            <span>{permCount} quyền</span>
                          </span>
                        )}
                      </td>

                      <td className="px-5 py-4 whitespace-nowrap" title={scopeTooltip}>
                        {isSelectedScope ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50/80 text-amber-800 border border-amber-200 text-[11px] font-semibold">
                            <Layers className="w-3 h-3" />
                            <span>{allowedIds.length} dịch vụ</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 border border-slate-200 text-[11px] font-semibold">
                            <Globe className="w-3 h-3" />
                            <span>Tất cả dịch vụ</span>
                          </span>
                        )}
                      </td>

                      <td className="px-5 py-4 whitespace-nowrap">
                        {u.is_active ? (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-600">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                            Hoạt động
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-rose-500">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-400"></span>
                            Đã khóa
                          </span>
                        )}
                      </td>

                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        {isSuper || isSelf ? (
                          <span className="text-[11px] text-slate-400 italic">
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
                                  className="px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                                  title="Cấp quyền & chỉnh sửa thông tin"
                                >
                                  <KeyRound className="w-3 h-3" />
                                  <span>Phân quyền</span>
                                </button>

                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleToggleStatus(u)}
                                  className={`p-1.5 rounded-lg border transition-colors cursor-pointer disabled:opacity-50 ${
                                    u.is_active
                                      ? "text-amber-600 border-amber-200 bg-amber-50 hover:bg-amber-100"
                                      : "text-emerald-600 border-emerald-200 bg-emerald-50 hover:bg-emerald-100"
                                  }`}
                                  title={u.is_active ? "Khóa tài khoản" : "Mở khóa tài khoản"}
                                >
                                  {u.is_active ? (
                                    <Lock className="w-3.5 h-3.5" />
                                  ) : (
                                    <Unlock className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              </>
                            )}

                            {canDelete && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDeleteUser(u)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors cursor-pointer disabled:opacity-50"
                                title="Xóa tài khoản"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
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
