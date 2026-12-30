import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Check,
  CheckCircle2,
  Circle,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileCode2,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useToast } from "../../context/ToastContext";
import { useAuth } from "../../context/AuthContext";
import { API_BASE_URL, apiRequest } from "../../api/client";
import { ModalShell } from "../ui/ModalShell";
import { buildAgentPrompt, buildDocsUrls } from "../../utils/docsHelpers";

const STEP_SHORT_LABELS = {
  knowledge: "Kho tri thức",
  widget: "Cài Widget",
  first_chat: "Chat đầu tiên",
  identity: "Xác thực User",
  identity_tool: "Tool cá nhân hóa",
};

export function EmbedModal({ isOpen, onClose, service, onOpenDocs }) {
  const [activeTab, setActiveTab] = useState("basic");
  const [agentLevel, setAgentLevel] = useState(2);
  const [copiedKey, setCopiedKey] = useState("");
  const [setupStatus, setSetupStatus] = useState(null);
  const [identityCfg, setIdentityCfg] = useState(null);
  const [loadingIdentity, setLoadingIdentity] = useState(false);
  const [showSecret, setShowSecret] = useState(false);
  const [rotatingSecret, setRotatingSecret] = useState(false);
  const [savingRequire, setSavingRequire] = useState(false);
  const [snippetLang, setSnippetLang] = useState("node");
  const [verifyInput, setVerifyInput] = useState("");
  const [verifyResult, setVerifyResult] = useState(null);
  const [verifying, setVerifying] = useState(false);

  const { showToast } = useToast();
  const { hasPermission } = useAuth();
  const canUpdateService = hasPermission("service:update");

  // Reset sensitive identity state whenever modal closes or target service changes
  useEffect(() => {
    setActiveTab("basic");
    setAgentLevel(2);
    setSetupStatus(null);
    setIdentityCfg(null);
    setShowSecret(false);
    setVerifyInput("");
    setVerifyResult(null);
    setCopiedKey("");
  }, [isOpen, service?.id]);

  // Fetch lightweight auto-detected setup checklist when modal opens
  useEffect(() => {
    if (!isOpen || !service?.id) return undefined;
    const ctrl = new AbortController();
    apiRequest(`/api/v1/services/${service.id}/setup-status`, { signal: ctrl.signal })
      .then((data) => {
        if (!ctrl.signal.aborted) setSetupStatus(data);
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, [isOpen, service?.id]);

  const fetchIdentityConfig = useCallback(async (signal) => {
    if (!service?.id || !canUpdateService) return;
    setLoadingIdentity(true);
    try {
      const data = await apiRequest(`/api/v1/services/${service.id}/identity-config`, { signal });
      if (!signal?.aborted) setIdentityCfg(data);
    } catch (err) {
      if (err?.name === "AbortError") return;
      showToast(err.message || "Không thể tải cấu hình xác thực danh tính", "error");
    } finally {
      if (!signal?.aborted) setLoadingIdentity(false);
    }
  }, [service?.id, canUpdateService, showToast]);

  useEffect(() => {
    if (isOpen && activeTab === "identity" && canUpdateService && service?.id) {
      const ctrl = new AbortController();
      fetchIdentityConfig(ctrl.signal);
      return () => ctrl.abort();
    }
    return undefined;
  }, [isOpen, activeTab, canUpdateService, service?.id, fetchIdentityConfig]);

  const backendUrl =
    API_BASE_URL || (typeof window !== "undefined" ? window.location.origin : "");
  const docUrls = useMemo(
    () =>
      buildDocsUrls({
        apiBase: backendUrl,
        serviceCode: service?.code,
        level: agentLevel,
      }),
    [backendUrl, service?.code, agentLevel]
  );
  const agentPrompt = useMemo(
    () =>
      buildAgentPrompt({
        apiBase: backendUrl,
        serviceCode: service?.code,
        level: agentLevel,
      }),
    [backendUrl, service?.code, agentLevel]
  );

  if (!service) return null;

  const scriptTag = `<!-- Syragent Embeddable Chat Widget -->\n<script src="${backendUrl}/widget.js" data-service="${service.code}" defer></script>`;
  const docsPath = `/docs?service=${encodeURIComponent(service.code)}${agentLevel === 1 ? "&level=1" : ""}`;
  const identityDocsPath = `/docs/identity-verification?service=${encodeURIComponent(service.code)}`;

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

  const handleVerifyToken = async () => {
    if (!verifyInput.trim()) {
      showToast("Vui lòng dán identity token cần kiểm tra.", "error");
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
      showToast(err.message || "Không thể kiểm tra token", "error");
    } finally {
      setVerifying(false);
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

// 2b. Khi token hết hạn giữa phiên chat, Widget tự gọi hàm này để xin token mới:
window.SyragentWidget.onTokenExpired = async () => {
  const r = await fetch("/api/syragent-token"); // route ký JWT của bạn
  return (await r.json()).identity_token;
};

// 3. Gọi khi user đăng xuất để xóa sạch khung chat:
window.SyragentWidget?.logout();

// 4. (Khuyến nghị) API của bạn xác minh request đến từ Syragent:
import crypto from "crypto";
function verifySyragent(req, rawBody) {
  const ts = req.header("X-Syragent-Timestamp") || "";
  const uid = req.header("X-Syragent-User-Id") || "";
  const tsNum = Number(ts);
  if (!uid || !Number.isFinite(tsNum) || Math.abs(Date.now() / 1000 - tsNum) > 300) return false;
  const expected = "sha256=" + crypto
    .createHmac("sha256", process.env.SYRAGENT_IDENTITY_SECRET)
    .update(ts + "." + uid + ".")
    .update(rawBody || "") // body thô. GET/DELETE để trống
    .digest("hex");
  const gotBuf = Buffer.from(req.header("X-Syragent-Signature") || "", "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  return gotBuf.length === expBuf.length && crypto.timingSafeEqual(gotBuf, expBuf);
}`;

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
#    Token hết hạn giữa phiên: gán window.SyragentWidget.onTokenExpired = async () => (token mới)
# 3. Khi user đăng xuất: window.SyragentWidget?.logout()

# 4. (Khuyến nghị) API của bạn xác minh request đến từ Syragent:
import hmac, hashlib

def verify_syragent(headers, raw_body: bytes) -> bool:
    ts = (headers.get("X-Syragent-Timestamp") or "").strip()
    uid = (headers.get("X-Syragent-User-Id") or "").strip()
    try:
        ts_int = int(ts)
    except ValueError:
        return False
    if not uid or abs(time.time() - ts_int) > 300:  # chống replay
        return False
    msg = f"{ts}.{uid}.".encode() + (raw_body or b"")
    expected = "sha256=" + hmac.new(
        os.environ["SYRAGENT_IDENTITY_SECRET"].encode(), msg, hashlib.sha256
    ).hexdigest()
    return hmac.compare_digest(headers.get("X-Syragent-Signature", ""), expected)`;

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
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-5 space-y-4">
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

            {/* 1-Step AI Agent Handoff + Public Docs Card */}
            <div className="p-3.5 rounded-xl border border-blue-200/90 bg-blue-50/40 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-blue-600 shrink-0" />
                  <span className="text-xs font-bold text-zinc-950">
                    Đưa cho AI Agent tự cài (1 bước)
                  </span>
                </div>
                <div className="inline-flex bg-white p-0.5 rounded-md border border-zinc-200">
                  <button
                    type="button"
                    onClick={() => setAgentLevel(1)}
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                      agentLevel === 1 ? "bg-blue-600 text-white" : "text-zinc-600 hover:text-zinc-900"
                    }`}
                  >
                    Mức 1 · Widget
                  </button>
                  <button
                    type="button"
                    onClick={() => setAgentLevel(2)}
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                      agentLevel === 2 ? "bg-blue-600 text-white" : "text-zinc-600 hover:text-zinc-900"
                    }`}
                  >
                    Mức 2 · User &amp; API
                  </button>
                </div>
              </div>

              <p className="text-[11px] text-zinc-600 leading-relaxed">
                Copy lệnh hoặc link tài liệu dưới đây dán thẳng vào <strong>Antigravity, Claude Code, Cursor</strong> để AI tự đọc và tích hợp đúng mã dịch vụ <code className="font-mono text-zinc-900">{service.code}</code>.
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    handleCopyText(
                      agentPrompt,
                      "agent-prompt",
                      "Đã sao chép lệnh + link cho AI Agent."
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11.5px] font-semibold cursor-pointer"
                >
                  {copiedKey === "agent-prompt" ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedKey === "agent-prompt" ? "Đã sao chép" : "Copy lệnh cho Agent"}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    handleCopyText(
                      docUrls.llmsFullUrl,
                      "llms-link",
                      "Đã sao chép link llms-full.txt."
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-800 text-[11.5px] font-semibold cursor-pointer"
                >
                  {copiedKey === "llms-link" ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <FileCode2 className="w-3.5 h-3.5 text-zinc-500" />
                  )}
                  <span>{copiedKey === "llms-link" ? "Đã chép link" : "Copy link"}</span>
                </button>

                <a
                  href={docUrls.readmeDownloadUrl}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-800 text-[11.5px] font-semibold"
                >
                  <Download className="w-3.5 h-3.5 text-zinc-500" />
                  <span>README.md</span>
                </a>

                <button
                  type="button"
                  onClick={() => onOpenDocs?.(docsPath)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-blue-200 bg-white hover:bg-blue-50 text-blue-700 text-[11.5px] font-semibold cursor-pointer"
                >
                  <span>Mở trang Tài liệu</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              </div>
            </div>

            {/* Compact Auto-Detected Setup Progress Strip */}
            {setupStatus?.steps?.length > 0 && (
              <div className="p-3 rounded-lg bg-zinc-50 border border-zinc-200/90 space-y-2">
                <div className="text-[11px] font-semibold text-zinc-700">
                  Trạng thái cài đặt tự phát hiện
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {setupStatus.steps.map((step) => (
                    <span
                      key={step.key}
                      title={step.detail}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10.5px] font-medium border ${
                        step.done
                          ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                          : "bg-white border-zinc-200 text-zinc-500"
                      }`}
                    >
                      {step.done ? (
                        <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                      ) : (
                        <Circle className="w-3 h-3 text-zinc-300 shrink-0" />
                      )}
                      <span>{STEP_SHORT_LABELS[step.key] || step.key}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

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
                      className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-150 ${
                        identityCfg?.require_verified_identity ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>

                {/* Public Identity Docs Banner */}
                {onOpenDocs && (
                  <div className="p-3.5 rounded-lg border border-blue-200/80 bg-blue-50/50 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-[11px] text-zinc-700 leading-relaxed flex-1 min-w-[200px]">
                      <strong className="text-zinc-900">Tài liệu chi tiết (Express, Next.js, FastAPI, Django, Laravel)</strong>{" "}
                      và link đưa thẳng cho AI Agent tự cài.
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenDocs(identityDocsPath)}
                      className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold cursor-pointer"
                    >
                      <span>Mở trang Tài liệu</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  </div>
                )}

                {/* Token verifier */}
                <div className="p-3.5 rounded-lg border border-zinc-200 bg-zinc-50/70 space-y-2">
                  <div className="text-xs font-semibold text-zinc-900">Kiểm tra token tích hợp</div>
                  <textarea
                    rows={3}
                    value={verifyInput}
                    onChange={(e) => setVerifyInput(e.target.value)}
                    placeholder="Dán identity_token do Backend doanh nghiệp ký (eyJhbGciOi...)"
                    aria-label="Identity token cần kiểm tra"
                    className="w-full p-2.5 rounded-lg border border-zinc-200 bg-white font-mono text-[11px] outline-none resize-none"
                  />
                  <button
                    type="button"
                    onClick={handleVerifyToken}
                    disabled={verifying}
                    className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    {verifying ? "Đang kiểm tra..." : "Kiểm tra"}
                  </button>
                  {verifyResult && (
                    <div
                      className={`p-2.5 rounded-lg border text-[11px] space-y-1 ${
                        verifyResult.valid
                          ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                          : "bg-rose-50 border-rose-200 text-rose-800"
                      }`}
                    >
                      <div className="font-semibold">{verifyResult.message}</div>
                      {verifyResult.claims && (
                        <div className="font-mono">
                          sub={verifyResult.claims.sub} · name={verifyResult.claims.name || "-"} · email=
                          {verifyResult.claims.email || "-"} · role={verifyResult.claims.role || "-"}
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
                  <p className="text-[10px] text-zinc-500">Token chỉ được giải mã tại server để chẩn đoán, không được lưu hay ghi log.</p>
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
