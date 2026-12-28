import React, { useState, useEffect, useCallback } from "react";
import {
  Check,
  Code2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { useToast } from "../../context/ToastContext";
import { useAuth } from "../../context/AuthContext";
import { API_BASE_URL, apiRequest } from "../../api/client";
import { ModalShell } from "../ui/ModalShell";

export function EmbedModal({ isOpen, onClose, service }) {
  const [activeTab, setActiveTab] = useState("basic");
  const [copiedKey, setCopiedKey] = useState("");
  const [identityCfg, setIdentityCfg] = useState(null);
  const [loadingIdentity, setLoadingIdentity] = useState(false);
  const [showSecret, setShowSecret] = useState(false);
  const [rotatingSecret, setRotatingSecret] = useState(false);
  const [savingRequire, setSavingRequire] = useState(false);
  const [snippetLang, setSnippetLang] = useState("node");

  const { showToast } = useToast();
  const { hasPermission } = useAuth();
  const canUpdateService = hasPermission("service:update");

  const fetchIdentityConfig = useCallback(async () => {
    if (!service?.id || !canUpdateService) return;
    setLoadingIdentity(true);
    try {
      const data = await apiRequest(`/api/v1/services/${service.id}/identity-config`);
      setIdentityCfg(data);
    } catch (err) {
      showToast(err.message || "Không thể tải cấu hình xác thực danh tính", "error");
    } finally {
      setLoadingIdentity(false);
    }
  }, [service?.id, canUpdateService, showToast]);

  useEffect(() => {
    if (isOpen && activeTab === "identity" && canUpdateService && service?.id) {
      fetchIdentityConfig();
    }
  }, [isOpen, activeTab, canUpdateService, service?.id, fetchIdentityConfig]);

  if (!service) return null;

  const backendUrl =
    API_BASE_URL || (typeof window !== "undefined" ? window.location.origin : "");
  const scriptTag = `<!-- Syragent Embeddable Chat Widget -->\n<script src="${backendUrl}/widget.js" data-service="${service.code}" defer></script>`;

  const handleCopyText = (text, key, toastMsg) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    showToast(toastMsg || "Đã sao chép vào clipboard.", "success");
    setTimeout(() => setCopiedKey(""), 2200);
  };

  const handleRotateSecret = async () => {
    if (
      !window.confirm(
        "Xoay vòng khóa Identity Secret sẽ lập tức vô hiệu hóa toàn bộ JWT đã ký bằng khóa cũ. Bạn chắc chắn muốn tiếp tục?"
      )
    ) {
      return;
    }
    setRotatingSecret(true);
    try {
      const data = await apiRequest(
        `/api/v1/services/${service.id}/identity-secret/rotate`,
        { method: "POST" }
      );
      setIdentityCfg(data);
      setShowSecret(true);
      showToast("Đã tạo khóa Identity Secret mới. Hãy cập nhật lại ở Backend doanh nghiệp.", "success");
    } catch (err) {
      showToast(err.message || "Không thể xoay vòng khóa bí mật", "error");
    } finally {
      setRotatingSecret(false);
    }
  };

  const handleToggleRequireVerified = async () => {
    if (!identityCfg || !canUpdateService) return;
    const nextVal = !identityCfg.require_verified_identity;
    setSavingRequire(true);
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
          ? "Đã bật chế độ Bắt buộc xác thực User (chặn khách chưa đăng nhập)."
          : "Đã chuyển về chế độ Hybrid (khách vãng lai vẫn hỏi đáp RAG công khai).",
        "success"
      );
    } catch (err) {
      showToast(err.message || "Không thể cập nhật chế độ xác thực", "error");
    } finally {
      setSavingRequire(false);
    }
  };

  const nodeSnippet = `// 1. Backend doanh nghiệp (Node.js) ký HS256 JWT sau khi user đăng nhập:
import jwt from "jsonwebtoken";

const identityToken = jwt.sign(
  {
    sub: String(user.id),       // Bắt buộc: User ID thật trong DB doanh nghiệp
    name: user.fullName,
    email: user.email,
    role: user.role || "customer",
  },
  process.env.SYRAGENT_IDENTITY_SECRET,
  { algorithm: "HS256", expiresIn: "1h" }
);

// 2. Frontend doanh nghiệp truyền token vào Widget:
window.SyragentWidget?.identify({ identity_token: identityToken });

// 3. Gọi khi user đăng xuất để xóa sạch khung chat:
window.SyragentWidget?.logout();`;

  const pythonSnippet = `# 1. Backend doanh nghiệp (Python) ký HS256 JWT sau khi user đăng nhập:
import os, time, jwt

identity_token = jwt.encode(
    {
        "sub": str(user.id),    # Bắt buộc: User ID thật trong DB doanh nghiệp
        "name": user.full_name,
        "email": user.email,
        "role": user.role or "customer",
        "exp": int(time.time()) + 3600,
    },
    os.environ["SYRAGENT_IDENTITY_SECRET"],
    algorithm="HS256",
)

# 2. Frontend: window.SyragentWidget?.identify({ identity_token })
# 3. Khi user đăng xuất: window.SyragentWidget?.logout()`;

  const activeSnippet = snippetLang === "node" ? nodeSnippet : pythonSnippet;

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title="Mã nhúng & Xác thực Chat Widget"
      subtitle={`Dịch vụ: ${service.name} (${service.code})`}
      icon={Code2}
      maxWidth="max-w-2xl"
    >
      <div className="p-5 space-y-4">
        {/* Tabs */}
        <div className="flex items-center gap-1 bg-zinc-100 p-1 rounded-lg border border-zinc-200/70">
          <button
            type="button"
            onClick={() => setActiveTab("basic")}
            className={`flex-1 py-1.5 px-3 rounded-md text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === "basic"
                ? "bg-white text-zinc-950 shadow-hairline"
                : "text-zinc-600 hover:text-zinc-900"
            }`}
          >
            <Code2 className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Mã nhúng cơ bản</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("identity")}
            className={`flex-1 py-1.5 px-3 rounded-md text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === "identity"
                ? "bg-white text-zinc-950 shadow-hairline"
                : "text-zinc-600 hover:text-zinc-900"
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Xác thực User doanh nghiệp</span>
          </button>
        </div>

        {/* Tab 1: Basic Embed Script */}
        {activeTab === "basic" && (
          <div className="space-y-4">
            <p className="text-xs text-zinc-600 leading-relaxed">
              Sao chép đoạn script dưới đây và dán vào trước thẻ đóng{" "}
              <code className="text-zinc-900 bg-zinc-100 px-1.5 py-0.5 rounded font-mono text-[11px] border border-zinc-200">
                &lt;/body&gt;
              </code>{" "}
              trên website của bạn:
            </p>

            <textarea
              readOnly
              rows={4}
              value={scriptTag}
              onClick={(e) => e.target.select()}
              aria-label="Mã nhúng script Widget"
              className="w-full p-3.5 bg-zinc-950 text-zinc-100 font-mono text-xs rounded-lg outline-none border border-zinc-800 select-all resize-none leading-relaxed"
            />

            <button
              type="button"
              onClick={() =>
                handleCopyText(
                  scriptTag,
                  "script",
                  "Đã sao chép mã nhúng. Dán vào trước thẻ </body> của website."
                )
              }
              className={`w-full py-2.5 px-4 rounded-lg font-semibold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer ${
                copiedKey === "script"
                  ? "bg-emerald-600 text-white"
                  : "bg-blue-600 hover:bg-blue-700 text-white"
              }`}
            >
              {copiedKey === "script" ? (
                <>
                  <Check className="w-4 h-4" strokeWidth={2} />
                  <span>Đã sao chép vào clipboard</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Sao chép mã nhúng</span>
                </>
              )}
            </button>

            <div className="p-3 rounded-lg bg-zinc-50 border border-zinc-200/90 text-[11px] text-zinc-600 flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-zinc-500 shrink-0 mt-0.5" strokeWidth={1.75} />
              <div>
                <div className="font-semibold text-zinc-800">Bảo mật tên miền (Whitelist)</div>
                <div className="mt-0.5">
                  Website nhúng phải khớp URL đã khai báo:{" "}
                  <span className="font-mono text-zinc-900 font-medium">{service.service_url}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Enterprise End-User Identity Verification */}
        {activeTab === "identity" && (
          <div className="space-y-4">
            {!canUpdateService ? (
              <div className="p-4 rounded-lg bg-zinc-50 border border-zinc-200 text-xs text-zinc-600">
                Tài khoản của bạn cần quyền <code className="font-mono">service:update</code> để xem và quản lý khóa Identity Secret của dịch vụ.
              </div>
            ) : loadingIdentity ? (
              <div className="p-8 text-center text-xs text-zinc-500">
                Đang tải cấu hình xác thực danh tính...
              </div>
            ) : (
              <>
                <p className="text-xs text-zinc-600 leading-relaxed">
                  Ký một <strong>HS256 JWT</strong> từ Backend doanh nghiệp bằng khóa{" "}
                  <code className="font-mono text-zinc-900 bg-zinc-100 px-1 py-0.5 rounded border border-zinc-200">
                    Identity Secret
                  </code>{" "}
                  để Syragent nhận diện chính xác từng user, tách lịch sử đa thiết bị và tiêm an toàn{" "}
                  <code className="font-mono text-zinc-900 bg-zinc-100 px-1 py-0.5 rounded border border-zinc-200">
                    {"{{$user_id}}"}
                  </code>{" "}
                  khi gọi Tool (chống giả mạo F12 &amp; chống IDOR).
                </p>

                {/* Secret Box */}
                <div className="p-3.5 rounded-lg border border-zinc-200 bg-zinc-50/70 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-zinc-800">
                      Identity Secret (HS256 / HMAC-SHA256)
                    </span>
                    <button
                      type="button"
                      onClick={handleRotateSecret}
                      disabled={rotatingSecret}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-zinc-200 bg-white hover:bg-zinc-50 text-[11px] font-semibold text-zinc-700 disabled:opacity-50 cursor-pointer"
                    >
                      <RefreshCw
                        className={`w-3 h-3 ${rotatingSecret ? "animate-spin" : ""}`}
                        strokeWidth={1.75}
                      />
                      <span>{rotatingSecret ? "Đang xoay khóa..." : "Xoay khóa mới"}</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type={showSecret ? "text" : "password"}
                      readOnly
                      value={identityCfg?.identity_secret || ""}
                      className="flex-1 px-3 py-2 rounded-lg border border-zinc-200 bg-white font-mono text-xs text-zinc-900 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSecret((v) => !v)}
                      className="p-2 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-600 cursor-pointer"
                      title={showSecret ? "Ẩn khóa" : "Hiện khóa"}
                    >
                      {showSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyText(
                          identityCfg?.identity_secret || "",
                          "secret",
                          "Đã sao chép Identity Secret. Chỉ lưu khóa này ở phía Backend doanh nghiệp!"
                        )
                      }
                      className="px-3 py-2 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-xs font-semibold text-zinc-700 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedKey === "secret" ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedKey === "secret" ? "Đã chép" : "Copy"}</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-zinc-500">
                    Tuyệt đối không đặt khóa này ở code Frontend. Chỉ lưu trong biến môi trường phía Backend doanh nghiệp.
                  </p>
                </div>

                {/* Hybrid vs Strict Toggle */}
                <div className="p-3.5 rounded-lg border border-zinc-200 bg-white flex items-center justify-between gap-4">
                  <div>
                    <div className="text-xs font-semibold text-zinc-900">
                      Bắt buộc xác thực danh tính (Strict Mode)
                    </div>
                    <p className="text-[11px] text-zinc-500 mt-0.5">
                      {identityCfg?.require_verified_identity
                        ? "Đang BẬT: Chặn hoàn toàn (HTTP 401) khách chưa gửi JWT hợp lệ — phù hợp ERP/nội bộ."
                        : "Đang TẮT (Hybrid): Khách chưa đăng nhập vẫn hỏi đáp RAG công khai; Tool có {{$user_id}} vẫn yêu cầu đăng nhập."}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(identityCfg?.require_verified_identity)}
                    disabled={savingRequire}
                    onClick={handleToggleRequireVerified}
                    className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-150 cursor-pointer disabled:opacity-50 ${
                      identityCfg?.require_verified_identity ? "bg-blue-600" : "bg-zinc-300"
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform duration-150 ${
                        identityCfg?.require_verified_identity ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>

                {/* Integration Code Sample */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1 bg-zinc-100 p-0.5 rounded-md border border-zinc-200/70">
                      <button
                        type="button"
                        onClick={() => setSnippetLang("node")}
                        className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                          snippetLang === "node"
                            ? "bg-white text-zinc-950 shadow-hairline"
                            : "text-zinc-600 hover:text-zinc-900"
                        }`}
                      >
                        Node.js + Widget
                      </button>
                      <button
                        type="button"
                        onClick={() => setSnippetLang("python")}
                        className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                          snippetLang === "python"
                            ? "bg-white text-zinc-950 shadow-hairline"
                            : "text-zinc-600 hover:text-zinc-900"
                        }`}
                      >
                        Python + Widget
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyText(activeSnippet, "snippet", "Đã sao chép đoạn mã tích hợp.")
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                    >
                      {copiedKey === "snippet" ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedKey === "snippet" ? "Đã sao chép" : "Sao chép mẫu"}</span>
                    </button>
                  </div>
                  <pre className="p-3.5 bg-zinc-950 text-zinc-100 font-mono text-[11px] rounded-lg border border-zinc-800 overflow-x-auto leading-relaxed">
                    {activeSnippet}
                  </pre>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </ModalShell>
  );
}
