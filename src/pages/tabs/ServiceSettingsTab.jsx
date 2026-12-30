import React, { useState, useEffect, useCallback } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  RefreshCw,
  Save,
  Settings,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { apiRequest } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { ModalShell } from "../../components/ui/ModalShell";

export function ServiceSettingsTab({
  service,
  onServiceUpdated,
  onServiceDeleted,
  onOpenDocs,
}) {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();

  const canUpdate = hasPermission("service:update");
  const canDelete = hasPermission("service:delete");

  // 1. General Settings Form
  const [name, setName] = useState(service?.name || "");
  const [serviceUrl, setServiceUrl] = useState(service?.service_url || "");
  const [isActive, setIsActive] = useState(service?.is_active ?? true);
  const [savingGeneral, setSavingGeneral] = useState(false);

  // 2. Enterprise Identity Verification State
  const [identityCfg, setIdentityCfg] = useState(null);
  const [loadingIdentity, setLoadingIdentity] = useState(false);
  const [showSecret, setShowSecret] = useState(false);
  const [rotatingSecret, setRotatingSecret] = useState(false);
  const [savingStrict, setSavingStrict] = useState(false);
  const [copiedKey, setCopiedKey] = useState("");

  // Inline JWT verifier
  const [verifyInput, setVerifyInput] = useState("");
  const [verifyResult, setVerifyResult] = useState(null);
  const [verifying, setVerifying] = useState(false);

  // 3. Delete Modal
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Re-hydrate whenever active service changes
  useEffect(() => {
    setName(service?.name || "");
    setServiceUrl(service?.service_url || "");
    setIsActive(service?.is_active ?? true);
    setIdentityCfg(null);
    setShowSecret(false);
    setVerifyInput("");
    setVerifyResult(null);
  }, [service?.id, service?.name, service?.service_url, service?.is_active]);

  const fetchIdentityConfig = useCallback(
    async (signal) => {
      if (!service?.id || !canUpdate) return;
      setLoadingIdentity(true);
      try {
        const data = await apiRequest(`/api/v1/services/${service.id}/identity-config`, {
          signal,
        });
        if (!signal?.aborted) setIdentityCfg(data);
      } catch (err) {
        if (err?.name === "AbortError") return;
        showToast(err.message || "Không thể tải cấu hình xác thực danh tính.", "error");
      } finally {
        if (!signal?.aborted) setLoadingIdentity(false);
      }
    },
    [service?.id, canUpdate, showToast]
  );

  useEffect(() => {
    const ctrl = new AbortController();
    fetchIdentityConfig(ctrl.signal);
    return () => ctrl.abort();
  }, [fetchIdentityConfig]);

  if (!service) return null;

  const handleCopy = (text, key, msg) => {
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    showToast(msg, "success");
    setTimeout(() => setCopiedKey(""), 2000);
  };

  const handleSaveGeneral = async (e) => {
    e.preventDefault();
    if (!canUpdate) return;
    if (!name.trim() || !serviceUrl.trim()) {
      showToast("Vui lòng nhập đầy đủ Tên dịch vụ và Website Whitelist.", "error");
      return;
    }
    setSavingGeneral(true);
    try {
      await apiRequest(`/api/v1/services/${service.id}`, {
        method: "PATCH",
        json: {
          name: name.trim(),
          service_url: serviceUrl.trim(),
          is_active: isActive,
        },
      });
      showToast("Đã lưu thông tin dịch vụ thành công.", "success");
      onServiceUpdated?.();
    } catch (err) {
      showToast(err.message || "Không thể cập nhật thông tin dịch vụ.", "error");
    } finally {
      setSavingGeneral(false);
    }
  };

  const handleRotateSecret = async () => {
    if (
      !window.confirm(
        "Xoay vòng Identity Secret sẽ lập tức vô hiệu hóa mọi JWT đã ký bằng khóa cũ. Bạn chắc chắn muốn tiếp tục?"
      )
    ) {
      return;
    }
    setRotatingSecret(true);
    try {
      const data = await apiRequest(`/api/v1/services/${service.id}/identity-secret/rotate`, {
        method: "POST",
      });
      setIdentityCfg(data);
      setShowSecret(true);
      showToast("Đã tạo khóa Identity Secret mới. Hãy cập nhật lại ở Backend doanh nghiệp.", "success");
    } catch (err) {
      showToast(err.message || "Không thể xoay vòng khóa bí mật.", "error");
    } finally {
      setRotatingSecret(false);
    }
  };

  const handleToggleStrict = async () => {
    if (!identityCfg || !canUpdate) return;
    const nextVal = !identityCfg.require_verified_identity;
    setSavingStrict(true);
    try {
      await apiRequest(`/api/v1/services/${service.id}`, {
        method: "PATCH",
        json: { require_verified_identity: nextVal },
      });
      setIdentityCfg((prev) =>
        prev ? { ...prev, require_verified_identity: nextVal } : prev
      );
      showToast(
        nextVal
          ? "Đã bật chế độ Bắt buộc xác thực User (Strict Mode)."
          : "Đã chuyển về chế độ Hybrid (khách vãng lai vẫn hỏi đáp RAG).",
        "success"
      );
      onServiceUpdated?.();
    } catch (err) {
      showToast(err.message || "Không thể cập nhật chế độ xác thực.", "error");
    } finally {
      setSavingStrict(false);
    }
  };

  const handleVerifyToken = async () => {
    if (!verifyInput.trim()) {
      showToast("Vui lòng dán identity_token (eyJ...) cần kiểm tra.", "error");
      return;
    }
    setVerifying(true);
    setVerifyResult(null);
    try {
      const data = await apiRequest(
        `/api/v1/services/${service.id}/identity-config/verify-token`,
        { method: "POST", json: { token: verifyInput.trim() } }
      );
      setVerifyResult(data);
    } catch (err) {
      showToast(err.message || "Không thể kiểm tra token.", "error");
    } finally {
      setVerifying(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!canDelete) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/v1/services/${service.id}`, { method: "DELETE" });
      showToast(`Đã xóa vĩnh viễn dịch vụ "${service.name}".`, "success");
      setShowDeleteModal(false);
      onServiceDeleted?.();
    } catch (err) {
      showToast(err.message || "Không thể xóa dịch vụ.", "error");
    } finally {
      setDeleting(false);
    }
  };

  const secretValue = identityCfg?.identity_secret || "";
  const maskedSecret = secretValue
    ? `${secretValue.slice(0, 10)}${"•".repeat(22)}${secretValue.slice(-4)}`
    : "Chưa khởi tạo";

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* 1. General Settings Card */}
      <form
        onSubmit={handleSaveGeneral}
        className="bg-white rounded-xl border border-zinc-200/90 shadow-hairline overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-zinc-200/80 flex items-center gap-2.5">
          <Settings className="w-4 h-4 text-blue-600" strokeWidth={1.75} />
          <div>
            <h2 className="text-sm font-semibold text-zinc-950">Thông tin chung của dịch vụ</h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Tên hiển thị, mã định danh slug và tên miền được phép nhúng widget
            </p>
          </div>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="svc-settings-name"
                className="block text-xs font-semibold text-zinc-700 mb-1.5"
              >
                Tên dịch vụ <span className="text-rose-500">*</span>
              </label>
              <input
                id="svc-settings-name"
                type="text"
                required
                disabled={!canUpdate}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-zinc-200 bg-white text-xs font-medium text-zinc-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 outline-none disabled:bg-zinc-50 disabled:text-zinc-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Mã định danh (<code className="font-mono">data-service</code>)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={service.code}
                  className="flex-1 px-3.5 py-2 rounded-lg border border-zinc-200 bg-zinc-50 font-mono text-xs font-semibold text-zinc-700 outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleCopy(service.code, "code", "Đã sao chép mã dịch vụ.")}
                  className="px-3 py-2 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-semibold text-zinc-700 inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  {copiedKey === "code" ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-zinc-500" />
                  )}
                  <span>{copiedKey === "code" ? "Đã chép" : "Copy"}</span>
                </button>
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="svc-settings-url"
              className="block text-xs font-semibold text-zinc-700 mb-1.5"
            >
              Website Whitelist (Origin được phép nhúng) <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <Globe className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="svc-settings-url"
                type="url"
                required
                disabled={!canUpdate}
                value={serviceUrl}
                onChange={(e) => setServiceUrl(e.target.value)}
                placeholder="https://your-website.com"
                className="w-full pl-8 pr-3.5 py-2 rounded-lg border border-zinc-200 bg-white font-mono text-xs text-zinc-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 outline-none disabled:bg-zinc-50 disabled:text-zinc-500"
              />
            </div>
            <p className="text-[11px] text-zinc-500 mt-1">
              Mọi yêu cầu từ website khác tên miền này sẽ bị từ chối (HTTP 403) để chống lạm dụng AI.
            </p>
          </div>

          <div className="flex items-center justify-between gap-4 p-3.5 rounded-lg bg-zinc-50 border border-zinc-200/80">
            <div>
              <div className="text-xs font-semibold text-zinc-900">Trạng thái hoạt động</div>
              <p className="text-[11px] text-zinc-500 mt-0.5">
                Khi tạm dừng, widget trên website của dịch vụ này sẽ ngừng tiếp nhận câu hỏi mới.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isActive}
              disabled={!canUpdate}
              onClick={() => setIsActive((v) => !v)}
              className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors cursor-pointer disabled:opacity-50 ${
                isActive ? "bg-emerald-600" : "bg-zinc-300"
              }`}
            >
              <span
                className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                  isActive ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>
        </div>

        {canUpdate && (
          <div className="px-5 py-3.5 bg-zinc-50/80 border-t border-zinc-200/80 flex items-center justify-end">
            <button
              type="submit"
              disabled={savingGeneral}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savingGeneral ? "Đang lưu..." : "Lưu thay đổi"}</span>
            </button>
          </div>
        )}
      </form>

      {/* 2. Enterprise User Identity Verification (Level 2) */}
      <div className="bg-white rounded-xl border border-zinc-200/90 shadow-hairline overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-200/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <KeyRound className="w-4 h-4 text-blue-600" strokeWidth={1.75} />
            <div>
              <h2 className="text-sm font-semibold text-zinc-950">
                Xác thực người dùng doanh nghiệp (Mức 2)
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Khóa bí mật ký JWT HS256, chế độ Strict Mode và công cụ kiểm tra token
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              onOpenDocs?.(
                `/docs/identity-verification?service=${encodeURIComponent(service.code)}`
              )
            }
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50/70 hover:bg-blue-100/70 text-blue-700 text-xs font-semibold cursor-pointer"
          >
            <span>Tài liệu Mức 2</span>
            <ExternalLink className="w-3 h-3" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {!canUpdate ? (
            <div className="p-4 rounded-lg bg-zinc-50 border border-zinc-200 text-xs text-zinc-600">
              Tài khoản của bạn cần quyền <code className="font-mono">service:update</code> để xem và quản lý khóa Identity Secret của dịch vụ.
            </div>
          ) : loadingIdentity ? (
            <div className="py-6 text-center text-xs text-zinc-500">
              Đang tải khóa xác thực danh tính...
            </div>
          ) : (
            <>
              {/* Identity Secret */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-zinc-800">
                    Identity Secret (<code className="font-mono text-zinc-600">SYRAGENT_IDENTITY_SECRET</code>)
                  </label>
                  <button
                    type="button"
                    onClick={handleRotateSecret}
                    disabled={rotatingSecret}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:text-rose-700 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${rotatingSecret ? "animate-spin" : ""}`} />
                    <span>{rotatingSecret ? "Đang tạo khóa mới..." : "Xoay vòng khóa mới"}</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={showSecret ? secretValue : maskedSecret}
                    className="flex-1 px-3 py-2 rounded-lg border border-zinc-200 bg-zinc-50 font-mono text-xs text-zinc-800 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSecret((v) => !v)}
                    aria-label={showSecret ? "Ẩn khóa bí mật" : "Hiện khóa bí mật"}
                    className="p-2 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-600 cursor-pointer"
                  >
                    {showSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    disabled={!secretValue}
                    onClick={() =>
                      handleCopy(
                        secretValue,
                        "secret",
                        "Đã sao chép Identity Secret. Chỉ đặt ở biến môi trường Backend doanh nghiệp!"
                      )
                    }
                    className="px-3 py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    {copiedKey === "secret" ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedKey === "secret" ? "Đã chép" : "Copy"}</span>
                  </button>
                </div>
                <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200/80 px-3 py-2 rounded-lg">
                  Tuyệt đối chỉ lưu khóa này trong file <code className="font-mono">.env</code> ở <strong>Backend doanh nghiệp</strong>, không đưa lên mã nguồn Frontend hay commit lên Git.
                </p>
              </div>

              {/* Strict Mode Switch */}
              <div className="flex items-center justify-between gap-4 p-3.5 rounded-lg bg-zinc-50 border border-zinc-200/80">
                <div>
                  <div className="text-xs font-semibold text-zinc-900">
                    Bắt buộc xác thực User (Strict Mode)
                  </div>
                  <p className="text-[11px] text-zinc-500 mt-0.5">
                    {identityCfg?.require_verified_identity
                      ? "Đang BẬT: Chặn hoàn toàn (HTTP 401) khách chưa gửi JWT hợp lệ — phù hợp ERP/nội bộ."
                      : "Đang TẮT (Hybrid): Khách vãng lai vẫn hỏi đáp RAG công khai; công cụ có {{$user_id}} vẫn bắt buộc đăng nhập."}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(identityCfg?.require_verified_identity)}
                  disabled={savingStrict}
                  onClick={handleToggleStrict}
                  className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors cursor-pointer disabled:opacity-50 ${
                    identityCfg?.require_verified_identity ? "bg-blue-600" : "bg-zinc-300"
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                      identityCfg?.require_verified_identity ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              {/* Inline Token Verifier */}
              <div className="p-4 rounded-lg border border-zinc-200 bg-zinc-50/60 space-y-2.5">
                <div className="text-xs font-semibold text-zinc-900">
                  Kiểm tra JWT token tích hợp
                </div>
                <textarea
                  rows={3}
                  value={verifyInput}
                  onChange={(e) => setVerifyInput(e.target.value)}
                  placeholder="Dán chuỗi identity_token (eyJhbGciOi...) do Backend doanh nghiệp ký để kiểm tra chữ ký & hạn dùng"
                  className="w-full p-2.5 rounded-lg border border-zinc-200 bg-white font-mono text-[11px] outline-none resize-none focus:border-blue-600"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10.5px] text-zinc-500">
                    Token chỉ giải mã tức thời để chẩn đoán, không lưu DB hay ghi log.
                  </span>
                  <button
                    type="button"
                    onClick={handleVerifyToken}
                    disabled={verifying}
                    className="px-3.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    {verifying ? "Đang kiểm tra..." : "Kiểm tra token"}
                  </button>
                </div>

                {verifyResult && (
                  <div
                    className={`p-3 rounded-lg border text-[11.5px] space-y-1 ${
                      verifyResult.valid
                        ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                        : "bg-rose-50 border-rose-200 text-rose-800"
                    }`}
                  >
                    <div className="font-semibold">{verifyResult.message}</div>
                    {verifyResult.claims && (
                      <div className="font-mono text-[11px]">
                        sub={verifyResult.claims.sub} · name={verifyResult.claims.name || "-"} ·
                        email={verifyResult.claims.email || "-"} · role=
                        {verifyResult.claims.role || "-"}
                      </div>
                    )}
                    {verifyResult.expires_in_seconds !== null &&
                      verifyResult.expires_in_seconds !== undefined && (
                        <div>
                          {verifyResult.expires_in_seconds >= 0
                            ? `Còn hiệu lực ${verifyResult.expires_in_seconds} giây`
                            : `Đã hết hạn ${Math.abs(verifyResult.expires_in_seconds)} giây trước`}
                        </div>
                      )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* 3. Danger Zone */}
      {canDelete && (
        <div className="bg-white rounded-xl border border-rose-200 shadow-hairline overflow-hidden">
          <div className="px-5 py-4 border-b border-rose-100 bg-rose-50/40 flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-rose-600" strokeWidth={1.75} />
            <div>
              <h2 className="text-sm font-semibold text-rose-900">Vùng nguy hiểm</h2>
              <p className="text-xs text-rose-700/80 mt-0.5">
                Thao tác không thể hoàn tác — xóa toàn bộ Agent, tài liệu RAG, công cụ và lịch sử chat của dịch vụ này
              </p>
            </div>
          </div>

          <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-xs text-zinc-600">
              Xóa vĩnh viễn dịch vụ <strong className="text-zinc-950">{service.name}</strong> (
              <code className="font-mono">{service.code}</code>).
            </div>
            <button
              type="button"
              onClick={() => setShowDeleteModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Xóa dịch vụ này</span>
            </button>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ModalShell
        isOpen={showDeleteModal}
        onClose={() => !deleting && setShowDeleteModal(false)}
        title="Xác nhận xóa dịch vụ?"
        subtitle="Toàn bộ Trợ lý AI, Kho tri thức RAG, Công cụ API và Hội thoại của dịch vụ này sẽ bị xóa vĩnh viễn."
        icon={ShieldAlert}
        maxWidth="max-w-md"
      >
        <div className="p-5 space-y-4">
          <p className="text-xs text-zinc-600 leading-relaxed bg-zinc-50 p-3 rounded-lg border border-zinc-200/80">
            Bạn có chắc chắn muốn xóa dịch vụ{" "}
            <strong className="text-zinc-950">{service.name}</strong> (
            <code className="font-mono">{service.code}</code>) không?
          </p>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={deleting}
              onClick={() => setShowDeleteModal(false)}
              className="px-3.5 py-2 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-semibold text-zinc-700 cursor-pointer disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={handleConfirmDelete}
              className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {deleting ? "Đang xóa..." : "Xác nhận xóa"}
            </button>
          </div>
        </div>
      </ModalShell>
    </div>
  );
}
