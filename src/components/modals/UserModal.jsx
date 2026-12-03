import React, { useState, useEffect, useMemo } from "react";
import { X, UserPlus, Shield, CheckSquare, Square, Layers, Globe, KeyRound } from "lucide-react";
import { apiRequest } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import { useAuth } from "../../context/AuthContext";

export function UserModal({ isOpen, onClose, editingUser = null, services = [], onSuccess }) {
  const isEdit = !!editingUser;
  const { user: currentUser, isSuperAdmin } = useAuth();
  const { showToast } = useToast();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [selectedPermissions, setSelectedPermissions] = useState([]);
  const [serviceScopeMode, setServiceScopeMode] = useState("ALL");
  const [selectedServiceIds, setSelectedServiceIds] = useState([]);

  const [catalog, setCatalog] = useState([]);
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const actorRestrictedScope = !isSuperAdmin && currentUser?.service_scope_mode === "SELECTED";
  const actorPermissionSet = useMemo(
    () => new Set(currentUser?.permissions || []),
    [currentUser]
  );

  // Fetch permission catalog once when modal opens
  useEffect(() => {
    if (!isOpen || catalog.length > 0) return;
    let cancelled = false;
    async function loadCatalog() {
      setLoadingCatalog(true);
      try {
        const data = await apiRequest("/api/v1/users/permissions-catalog");
        if (!cancelled) setCatalog(data || []);
      } catch (err) {
        if (!cancelled) showToast(err.message || "Không thể tải danh mục quyền.", "error");
      } finally {
        if (!cancelled) setLoadingCatalog(false);
      }
    }
    loadCatalog();
    return () => {
      cancelled = true;
    };
  }, [isOpen, catalog.length, showToast]);

  // Populate form state when opening in Create or Edit mode
  useEffect(() => {
    if (!isOpen) return;
    if (editingUser) {
      setFullName(editingUser.full_name || "");
      setEmail(editingUser.email || "");
      setPassword("");
      setSelectedPermissions(editingUser.permissions || []);
      setServiceScopeMode(editingUser.service_scope_mode || "ALL");
      setSelectedServiceIds(editingUser.allowed_service_ids || []);
    } else {
      setFullName("");
      setEmail("");
      setPassword("");
      setSelectedPermissions([]);
      setServiceScopeMode(actorRestrictedScope ? "SELECTED" : "ALL");
      setSelectedServiceIds([]);
    }
  }, [isOpen, editingUser, actorRestrictedScope]);

  // Filter catalog items to only permissions the current actor is allowed to grant
  const grantableCatalog = useMemo(() => {
    if (isSuperAdmin) return catalog;
    return catalog.filter((item) => actorPermissionSet.has(item.code));
  }, [catalog, isSuperAdmin, actorPermissionSet]);

  // Group grantable permissions by module
  const groupedModules = useMemo(() => {
    const groups = [];
    const map = {};
    grantableCatalog.forEach((item) => {
      if (!map[item.module]) {
        map[item.module] = {
          module: item.module,
          module_label: item.module_label,
          items: [],
        };
        groups.push(map[item.module]);
      }
      map[item.module].items.push(item);
    });
    return groups;
  }, [grantableCatalog]);

  if (!isOpen) return null;

  const selectedPermSet = new Set(selectedPermissions);

  const togglePermission = (code) => {
    const [mod, action] = code.split(":");
    const readCode = `${mod}:read`;
    const canGrantRead = grantableCatalog.some((i) => i.code === readCode);

    setSelectedPermissions((prev) => {
      const isSelected = prev.includes(code);
      if (isSelected) {
        // Unchecking `<module>:read` also removes dependent write/update/delete/manage/test actions in the same module
        if (action === "read") {
          return prev.filter((p) => !p.startsWith(`${mod}:`));
        }
        return prev.filter((p) => p !== code);
      } else {
        // Checking any write/update/delete/manage/test action automatically grants `<module>:read` if available
        const next = new Set(prev);
        next.add(code);
        if (action !== "read" && canGrantRead) {
          next.add(readCode);
        }
        return Array.from(next);
      }
    });
  };

  const toggleModuleAll = (moduleItems) => {
    const codes = moduleItems.map((i) => i.code);
    const allSelected = codes.every((c) => selectedPermSet.has(c));
    if (allSelected) {
      setSelectedPermissions((prev) => prev.filter((p) => !codes.includes(p)));
    } else {
      setSelectedPermissions((prev) => Array.from(new Set([...prev, ...codes])));
    }
  };

  const handleSelectAllPermissions = () => {
    setSelectedPermissions(grantableCatalog.map((i) => i.code));
  };

  const handleClearAllPermissions = () => {
    setSelectedPermissions([]);
  };

  const toggleServiceId = (sid) => {
    setSelectedServiceIds((prev) =>
      prev.includes(sid) ? prev.filter((id) => id !== sid) : [...prev, sid]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (serviceScopeMode === "SELECTED" && selectedServiceIds.length === 0) {
      showToast("Vui lòng chọn ít nhất 1 dịch vụ khi bật chế độ giới hạn dịch vụ.", "info");
      return;
    }

    setSubmitting(true);
    try {
      if (isEdit) {
        const body = {
          full_name: fullName.trim(),
          permissions: selectedPermissions,
          service_scope_mode: serviceScopeMode,
          service_ids: serviceScopeMode === "SELECTED" ? selectedServiceIds : [],
        };
        if (password.trim()) {
          body.password = password;
        }

        await apiRequest(`/api/v1/users/${editingUser.id}`, {
          method: "PATCH",
          json: body,
        });
        showToast(`Đã cập nhật quyền cho ${fullName || editingUser.email} thành công!`, "success");
      } else {
        await apiRequest("/api/v1/users/", {
          method: "POST",
          json: {
            full_name: fullName.trim(),
            email: email.trim(),
            password,
            permissions: selectedPermissions,
            service_scope_mode: serviceScopeMode,
            service_ids: serviceScopeMode === "SELECTED" ? selectedServiceIds : [],
          },
        });
        showToast(`Đã tạo tài khoản Sub-Admin & cấp ${selectedPermissions.length} quyền thành công!`, "success");
      }

      onSuccess();
      onClose();
    } catch (err) {
      showToast(err.message || "Thao tác lưu tài khoản nhân sự thất bại.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[99999] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-200 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center font-bold">
              {isEdit ? <KeyRound className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
            </div>
            <div>
              <h4 className="font-bold text-sm text-slate-800">
                {isEdit ? "Cập Nhật Thông Tin & Phân Quyền Sub-Admin" : "Thêm Sub-Admin & Cấp Quyền Trực Tiếp"}
              </h4>
              <p className="text-[11px] text-slate-400">
                {isEdit
                  ? `Điều chỉnh quyền hạn và phạm vi dịch vụ cho ${editingUser.email}`
                  : "Tích chọn chính xác các quyền chức năng và dịch vụ được phép truy cập"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6 custom-scrollbar">
            {/* Section 1: Account Info */}
            <div className="space-y-3.5">
              <div className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-sky-600" />
                <span>1. Thông Tin Tài Khoản</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Họ & Tên Nhân Viên
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="VD: Nguyễn Văn An"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Email Đăng Nhập
                  </label>
                  <input
                    type="email"
                    required
                    disabled={isEdit}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="an.nguyen@company.vn"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none disabled:bg-slate-100 disabled:text-slate-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {isEdit ? "Đặt Lại Mật Khẩu (Tùy chọn)" : "Mật Khẩu Khởi Tạo"}
                </label>
                <input
                  type="password"
                  required={!isEdit}
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    isEdit
                      ? "Để trống nếu giữ nguyên mật khẩu hiện tại (tối thiểu 8 ký tự)"
                      : "Ít nhất 8 ký tự bảo mật"
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
                />
              </div>
            </div>

            {/* Section 2: Direct Permission Matrix */}
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-sky-600" />
                    <span>2. Cấp Quyền Chức Năng</span>
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 text-[10px] font-bold">
                    Đã chọn {selectedPermissions.length} / {grantableCatalog.length}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={handleSelectAllPermissions}
                    className="font-semibold text-sky-600 hover:text-sky-800 cursor-pointer"
                  >
                    Chọn tất cả
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={handleClearAllPermissions}
                    className="font-semibold text-slate-500 hover:text-rose-600 cursor-pointer"
                  >
                    Bỏ chọn hết
                  </button>
                </div>
              </div>

              {loadingCatalog ? (
                <div className="p-6 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-slate-200">
                  Đang tải danh mục quyền...
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {groupedModules.map((group) => {
                    const allChecked = group.items.every((i) => selectedPermSet.has(i.code));
                    return (
                      <div
                        key={group.module}
                        className="rounded-xl border border-slate-200/90 bg-slate-50/60 overflow-hidden"
                      >
                        <div className="px-3.5 py-2 bg-white border-b border-slate-200/80 flex items-center justify-between">
                          <span className="text-[11px] font-bold text-slate-800">
                            {group.module_label}
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleModuleAll(group.items)}
                            className="inline-flex items-center gap-1 text-[10px] font-semibold text-sky-600 hover:text-sky-800 cursor-pointer"
                          >
                            {allChecked ? (
                              <CheckSquare className="w-3.5 h-3.5" />
                            ) : (
                              <Square className="w-3.5 h-3.5 text-slate-400" />
                            )}
                            <span>{allChecked ? "Bỏ nhóm" : "Chọn nhóm"}</span>
                          </button>
                        </div>

                        <div className="p-2.5 space-y-1.5">
                          {group.items.map((item) => {
                            const checked = selectedPermSet.has(item.code);
                            return (
                              <label
                                key={item.code}
                                className={`flex items-start gap-2.5 p-2 rounded-lg border cursor-pointer transition-colors ${
                                  checked
                                    ? "bg-sky-50/70 border-sky-200"
                                    : "bg-white border-slate-200/70 hover:bg-slate-50"
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => togglePermission(item.code)}
                                  className="mt-0.5 w-3.5 h-3.5 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                                />
                                <div className="min-w-0">
                                  <div className="text-[11px] font-semibold text-slate-800 leading-tight">
                                    {item.label}
                                  </div>
                                  <div className="text-[10px] text-slate-500 leading-snug mt-0.5">
                                    {item.description}
                                  </div>
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Section 3: Service Scope */}
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-sky-600" />
                <span>3. Phạm Vi Dịch Vụ Được Phép Truy Cập</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={actorRestrictedScope}
                  onClick={() => setServiceScopeMode("ALL")}
                  className={`p-3 rounded-xl border text-left transition-all flex items-start gap-2.5 ${
                    serviceScopeMode === "ALL"
                      ? "bg-sky-50 border-sky-400 ring-1 ring-sky-400"
                      : "bg-white border-slate-200 hover:bg-slate-50"
                  } ${actorRestrictedScope ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
                >
                  <Globe className="w-4 h-4 text-sky-600 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-slate-800">Tất cả dịch vụ (ALL)</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      Áp dụng cho toàn bộ dịch vụ hiện có và mới tạo của doanh nghiệp
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setServiceScopeMode("SELECTED")}
                  className={`p-3 rounded-xl border text-left transition-all flex items-start gap-2.5 cursor-pointer ${
                    serviceScopeMode === "SELECTED"
                      ? "bg-sky-50 border-sky-400 ring-1 ring-sky-400"
                      : "bg-white border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <Layers className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-slate-800">Chỉ định dịch vụ (SELECTED)</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      Sub-Admin chỉ thấy và thao tác trên các dịch vụ được tick bên dưới
                    </div>
                  </div>
                </button>
              </div>

              {serviceScopeMode === "SELECTED" && (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="text-[11px] font-semibold text-slate-600">
                    Chọn dịch vụ được gán ({selectedServiceIds.length}/{services.length}):
                  </div>
                  {services.length === 0 ? (
                    <p className="text-[11px] text-slate-400 italic">
                      Doanh nghiệp chưa có dịch vụ nào.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto custom-scrollbar">
                      {services.map((s) => {
                        const checked = selectedServiceIds.includes(s.id);
                        return (
                          <label
                            key={s.id}
                            className={`flex items-center gap-2 p-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                              checked
                                ? "bg-white border-sky-300 text-slate-800"
                                : "bg-white/70 border-slate-200 text-slate-600 hover:bg-white"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleServiceId(s.id)}
                              className="w-3.5 h-3.5 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                            />
                            <div className="min-w-0">
                              <div className="font-semibold truncate">{s.name}</div>
                              <div className="text-[10px] font-mono text-slate-400 truncate">
                                {s.code}
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Sticky Footer */}
          <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/70 flex items-center justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 font-semibold text-xs hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-semibold text-xs shadow-md shadow-sky-600/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {submitting
                ? "Đang lưu..."
                : isEdit
                ? "Lưu Thay Đổi Quyền"
                : "Tạo Sub-Admin & Cấp Quyền"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
