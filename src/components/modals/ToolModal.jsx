import React, { useState, useEffect } from "react";
import {
  Wrench,
  Plus,
  Trash2,
  ShieldCheck,
  Code2,
  Sliders,
  Globe,
  AlertCircle,
  Play,
  Info,
  Lock,
  Sparkles,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
} from "lucide-react";
import { apiRequest } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import { ModalShell } from "../ui/ModalShell";

const FORBIDDEN_IDENTITY_PARAMS = new Set([
  "user_id",
  "customer_id",
  "uid",
  "account_id",
  "member_id",
  "sub",
]);

const ZERO_TRUST_CHIPS = [
  { token: "{{$user_id}}", paramKey: "customer_id", label: "+ {{$user_id}}" },
  { token: "{{$user_email}}", paramKey: "email", label: "+ {{$user_email}}" },
  { token: "{{$user_role}}", paramKey: "role", label: "+ {{$user_role}}" },
];

export function ToolModal({
  isOpen,
  onClose,
  serviceId,
  serviceCode = "",
  editingTool,
  initialTemplate,
  onSuccess,
  onTestSample,
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [httpMethod, setHttpMethod] = useState("GET");
  const [endpointUrl, setEndpointUrl] = useState("");
  const [actionType, setActionType] = useState("SYNC");
  const [isActive, setIsActive] = useState(true);

  // Headers state: array of { key, value, revealed }
  const [headersList, setHeadersList] = useState([]);
  const [updateHeaders, setUpdateHeaders] = useState(false);
  const [showHeadersSection, setShowHeadersSection] = useState(false);

  // Parameters Schema mode: 'visual' | 'json'
  const [schemaMode, setSchemaMode] = useState("visual");
  const [paramsList, setParamsList] = useState([]);
  const [rawJsonSchema, setRawJsonSchema] = useState("");
  const [jsonError, setJsonError] = useState("");

  // Quick Import JSON (from AI Agent output)
  const [showJsonImport, setShowJsonImport] = useState(false);
  const [importJsonText, setImportJsonText] = useState("");
  const [importJsonError, setImportJsonError] = useState("");

  const [loading, setLoading] = useState(false);
  const { showToast } = useToast();

  const isEdit = Boolean(editingTool && editingTool.id);
  const isSamplePreview = Boolean(initialTemplate && !editingTool);

  // Convert visual params list -> JSON schema object (preserving extra JSON Schema keys like items/enum)
  const buildSchemaFromVisual = (list) => {
    const properties = {};
    const required = [];
    list.forEach((p) => {
      const cleanName = p.name.trim();
      if (!cleanName) return;
      properties[cleanName] = {
        ...(p.extra || {}),
        type: p.type || "string",
        description: p.description.trim() || `Tham số ${cleanName}`,
      };
      if (p.required) {
        required.push(cleanName);
      }
    });
    const schema = {
      type: "object",
      properties,
    };
    if (required.length > 0) {
      schema.required = required;
    }
    return schema;
  };

  // Convert JSON schema object -> visual params list (preserving array/object/items/enum)
  const parseSchemaToVisual = (schemaObj) => {
    if (!schemaObj || typeof schemaObj !== "object" || !schemaObj.properties) {
      return [];
    }
    const reqSet = new Set(Array.isArray(schemaObj.required) ? schemaObj.required : []);
    return Object.entries(schemaObj.properties).map(([k, v]) => {
      const { type, description: desc, ...extra } = v && typeof v === "object" ? v : {};
      return {
        name: k,
        type: type || "string",
        description: desc || "",
        required: reqSet.has(k),
        extra,
      };
    });
  };

  useEffect(() => {
    if (!isOpen) return;
    setJsonError("");
    setShowJsonImport(false);
    setImportJsonText("");
    setImportJsonError("");
    setSchemaMode("visual");

    const source = editingTool || initialTemplate;
    if (source) {
      setName(source.name || "");
      setDescription(source.description || "");
      setHttpMethod(source.http_method || "GET");
      setEndpointUrl(source.endpoint_url || "");
      setActionType(source.action_type || "SYNC");
      setIsActive(source.is_active !== undefined ? source.is_active : true);

      const schema = source.parameters_schema || { type: "object", properties: {} };
      setRawJsonSchema(JSON.stringify(schema, null, 2));
      setParamsList(parseSchemaToVisual(schema));

      if (source.headers && typeof source.headers === "object") {
        const mapped = Object.entries(source.headers).map(([key, value]) => ({
          key,
          value,
          revealed: false,
        }));
        setHeadersList(mapped);
        setUpdateHeaders(true);
        setShowHeadersSection(mapped.length > 0);
      } else {
        setHeadersList([]);
        const hasExistingEncrypted = Boolean(editingTool && editingTool.has_headers);
        setUpdateHeaders(!hasExistingEncrypted);
        setShowHeadersSection(hasExistingEncrypted);
      }
    } else {
      setName("");
      setDescription("");
      setHttpMethod("GET");
      setEndpointUrl("");
      setActionType("SYNC");
      setIsActive(true);
      setHeadersList([]);
      setUpdateHeaders(true);
      setShowHeadersSection(false);
      setParamsList([]);
      setRawJsonSchema(JSON.stringify({ type: "object", properties: {} }, null, 2));
    }
  }, [editingTool, initialTemplate, isOpen]);

  if (!isOpen) return null;

  const handleSwitchSchemaMode = (targetMode) => {
    if (targetMode === schemaMode) return;
    if (targetMode === "json") {
      const schemaObj = buildSchemaFromVisual(paramsList);
      setRawJsonSchema(JSON.stringify(schemaObj, null, 2));
      setJsonError("");
      setSchemaMode("json");
    } else {
      try {
        const parsed = rawJsonSchema.trim()
          ? JSON.parse(rawJsonSchema)
          : { type: "object", properties: {} };
        setParamsList(parseSchemaToVisual(parsed));
        setJsonError("");
        setSchemaMode("visual");
      } catch {
        setJsonError("JSON không hợp lệ. Vui lòng sửa lỗi cú pháp trước khi chuyển sang chế độ trực quan.");
      }
    }
  };

  const handleAddParam = () => {
    setParamsList([
      ...paramsList,
      { name: "", type: "string", description: "", required: true, extra: {} },
    ]);
  };

  const handleRemoveParam = (index) => {
    setParamsList(paramsList.filter((_, i) => i !== index));
  };

  const handleParamChange = (index, field, val) => {
    const updated = [...paramsList];
    updated[index] = { ...updated[index], [field]: val };
    setParamsList(updated);
  };

  const handleAddHeader = () => {
    setShowHeadersSection(true);
    setHeadersList([...headersList, { key: "Authorization", value: "Bearer ", revealed: true }]);
  };

  const handleRemoveHeader = (index) => {
    setHeadersList(headersList.filter((_, i) => i !== index));
  };

  const handleHeaderChange = (index, field, val) => {
    const updated = [...headersList];
    updated[index] = { ...updated[index], [field]: val };
    setHeadersList(updated);
  };

  const handleInsertZeroTrustToken = (token, paramKey) => {
    if (endpointUrl.includes(token)) {
      showToast(`Endpoint URL đã chứa ${token}.`, "info");
      return;
    }
    const base = endpointUrl.trim();
    if (!base) {
      setEndpointUrl(`https://api.doanhnghiep.vn/api/orders?${paramKey}=${token}`);
      return;
    }
    const sep = base.includes("?") ? "&" : "?";
    setEndpointUrl(`${base}${sep}${paramKey}=${token}`);
  };

  const handleApplyJsonImport = () => {
    setImportJsonError("");
    const cleaned = importJsonText
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    if (!cleaned) {
      setImportJsonError("Vui lòng dán khối JSON cấu hình công cụ trước.");
      return;
    }

    try {
      const parsed = JSON.parse(cleaned);
      const obj = Array.isArray(parsed) ? parsed[0] : parsed;
      if (!obj || typeof obj !== "object") {
        setImportJsonError("JSON phải là một đối tượng cấu hình công cụ ({ name, endpoint_url, ... }).");
        return;
      }

      if (typeof obj.name === "string") setName(obj.name.trim());
      if (typeof obj.description === "string") setDescription(obj.description.trim());
      if (typeof obj.http_method === "string") {
        const m = obj.http_method.trim().toUpperCase();
        if (["GET", "POST", "PUT", "DELETE"].includes(m)) setHttpMethod(m);
      }
      if (typeof obj.endpoint_url === "string") setEndpointUrl(obj.endpoint_url.trim());
      if (typeof obj.action_type === "string" && ["SYNC", "ASYNC_TICKET"].includes(obj.action_type)) {
        setActionType(obj.action_type);
      }
      if (obj.parameters_schema && typeof obj.parameters_schema === "object") {
        setRawJsonSchema(JSON.stringify(obj.parameters_schema, null, 2));
        setParamsList(parseSchemaToVisual(obj.parameters_schema));
      }
      if (obj.headers && typeof obj.headers === "object") {
        const mapped = Object.entries(obj.headers).map(([key, value]) => ({
          key: String(key),
          value: String(value ?? ""),
          revealed: false,
        }));
        setHeadersList(mapped);
        setUpdateHeaders(true);
        setShowHeadersSection(mapped.length > 0);
      }

      setShowJsonImport(false);
      setImportJsonText("");
      showToast("Đã tự động điền toàn bộ biểu mẫu từ JSON! Hãy kiểm tra URL rồi bấm Lưu.", "success");
    } catch {
      setImportJsonError("JSON không đúng cú pháp. Hãy sao chép nguyên khối JSON từ AI Agent.");
    }
  };

  const normalizedUrl = endpointUrl.trim().toLowerCase();
  const isPlatformService = (serviceCode || "").trim().toLowerCase() === "syragent-agent";
  const warnsSyragentHost =
    !isSamplePreview &&
    !isPlatformService &&
    (normalizedUrl.includes("syragent-backend.onrender.com") ||
      normalizedUrl.includes("/api/v1/sandbox/") ||
      normalizedUrl.includes("/api/v1/support-tools/") ||
      normalizedUrl.includes("/api/syragent"));
  const warnsLocalhost =
    !isSamplePreview &&
    (normalizedUrl.includes("://localhost") || normalizedUrl.includes("://127.0.0.1"));
  const urlUsesIdentity = /\{\{\$user_/.test(endpointUrl || "");

  const conflictingIdentityParams = urlUsesIdentity
    ? paramsList
        .map((p) => p.name.trim())
        .filter((n) => n && FORBIDDEN_IDENTITY_PARAMS.has(n.toLowerCase()))
    : [];

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSamplePreview) {
      onClose();
      return;
    }
    if (!serviceId) {
      showToast("Vui lòng chọn dịch vụ trước", "error");
      return;
    }

    let finalSchema = {};
    if (schemaMode === "visual") {
      finalSchema = buildSchemaFromVisual(paramsList);
    } else {
      try {
        finalSchema = rawJsonSchema.trim()
          ? JSON.parse(rawJsonSchema)
          : { type: "object", properties: {} };
      } catch {
        setJsonError("JSON Schema không đúng cú pháp JSON.");
        return;
      }
    }

    const headersObj = {};
    headersList.forEach((h) => {
      if (h.key.trim() && h.value.trim()) {
        headersObj[h.key.trim()] = h.value.trim();
      }
    });

    const payload = {
      name: name.trim(),
      description: description.trim(),
      http_method: httpMethod,
      endpoint_url: endpointUrl.trim(),
      action_type: actionType,
      parameters_schema: finalSchema,
      is_active: isActive,
    };

    if (!isEdit || updateHeaders) {
      payload.headers = headersObj;
    }

    setLoading(true);
    try {
      if (isEdit) {
        await apiRequest(`/api/v1/services/${serviceId}/tools/${editingTool.id}`, {
          method: "PUT",
          json: payload,
        });
        showToast(`Đã cập nhật công cụ "${name}" thành công!`, "success");
      } else {
        await apiRequest(`/api/v1/services/${serviceId}/tools`, {
          method: "POST",
          json: payload,
        });
        showToast(`Đã tạo công cụ "${name}" thành công!`, "success");
      }
      onSuccess();
      onClose();
    } catch (err) {
      showToast(err.message || "Không thể lưu cấu hình công cụ", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title={
        isSamplePreview
          ? `Xem cấu hình mẫu: ${name}()`
          : isEdit
            ? `Chỉnh sửa công cụ: ${editingTool.name}`
            : "Đăng ký công cụ API mới"
      }
      subtitle={
        isSamplePreview
          ? "Tham khảo cách khai báo tên hàm, mô tả, Endpoint URL và JSON Schema chuẩn cho Function Calling"
          : "Cung cấp REST API của doanh nghiệp để AI Agent tự động suy luận và thực thi"
      }
      icon={Wrench}
      maxWidth="max-w-2xl"
    >
      {/* Form Shell: Scrollable Body + Sticky Pinned Footer */}
      <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col">
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 custom-scrollbar">
          {isSamplePreview && (
            <div className="p-3.5 rounded-xl bg-amber-50/90 border border-amber-200 text-amber-900 text-xs space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Chế độ xem cấu hình mẫu (không thêm vào AI Agent của doanh nghiệp)</span>
              </div>
              <p className="text-[11px] text-amber-800 leading-relaxed">
                Đây là bản thiết kế mẫu giúp đội ngũ kỹ thuật hiểu cách khai báo một công cụ chuẩn. Bạn có thể chuyển đổi giữa <strong>Trực quan</strong> và <strong>JSON Schema</strong> hoặc bấm <strong>"Chạy thử công cụ mẫu"</strong> ở góc dưới.
              </p>
            </div>
          )}

          {/* Quick JSON Import from AI Agent (Create mode only) */}
          {!isSamplePreview && !isEdit && (
            <div className="rounded-xl border border-blue-200/80 bg-blue-50/50 overflow-hidden">
              <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-blue-950 font-semibold">
                  <Sparkles className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  <span>Đã có khối JSON cấu hình từ AI Agent?</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowJsonImport((v) => !v);
                    setImportJsonError("");
                  }}
                  className="px-3 py-1 rounded-lg bg-white hover:bg-blue-50 border border-blue-200 text-blue-700 text-[11px] font-semibold cursor-pointer"
                >
                  {showJsonImport ? "Đóng lại" : "Nhập nhanh từ JSON"}
                </button>
              </div>
              {showJsonImport && (
                <div className="px-4 pb-4 pt-1 space-y-2 border-t border-blue-100">
                  <textarea
                    rows={4}
                    value={importJsonText}
                    onChange={(e) => setImportJsonText(e.target.value)}
                    placeholder='Dán khối JSON từ AI Agent, VD: {"name":"list_my_orders","http_method":"GET","endpoint_url":"https://api.cuahang.vn/api/orders?customer_id={{$user_id}}","description":"...","parameters_schema":{"type":"object","properties":{}}}'
                    className="w-full p-2.5 rounded-lg border border-blue-200 bg-white font-mono text-[11px] outline-none focus:border-blue-600"
                  />
                  {importJsonError && (
                    <p className="text-[11px] text-rose-600 font-medium">{importJsonError}</p>
                  )}
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleApplyJsonImport}
                      className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      Điền tự động vào biểu mẫu
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 1. Name & Action Type */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Tên hàm định danh (Function Name) <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                pattern="^[a-zA-Z0-9_\-]+$"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="VD: list_my_orders, check_stock"
                className="w-full px-3.5 py-2 rounded-lg border border-zinc-300 text-xs font-mono focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600 outline-none"
              />
              <p className="text-[11px] text-zinc-500 mt-1">
                Viết liền không dấu, gồm chữ, số, dấu{" "}
                <code className="px-1 py-0.5 rounded bg-zinc-100 font-mono text-zinc-700">_</code> hoặc{" "}
                <code className="px-1 py-0.5 rounded bg-zinc-100 font-mono text-zinc-700">-</code>.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Loại hành động
              </label>
              <select
                value={actionType}
                onChange={(e) => setActionType(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-xs font-semibold bg-white focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600 outline-none"
              >
                <option value="SYNC">SYNC — Tra cứu tức thời</option>
                <option value="ASYNC_TICKET">ASYNC_TICKET — Tạo phiếu</option>
              </select>
              <p className="text-[11px] text-zinc-500 mt-1">
                {actionType === "SYNC"
                  ? "Phản hồi dữ liệu theo thời gian thực."
                  : "Trả mã phiếu hẹn xử lý."}
              </p>
            </div>
          </div>

          {/* 2. Description for LLM */}
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
              Mô tả cho AI Agent (Khi nào AI nên gọi hàm này?) <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={2}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="VD: Dùng khi khách hàng muốn tra cứu danh sách đơn hàng hoặc tình trạng giao hàng của họ."
              className="w-full px-3.5 py-2 rounded-lg border border-zinc-300 text-xs leading-relaxed focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600 outline-none"
            />
          </div>

          {/* 3. HTTP Method & Endpoint URL */}
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
              Endpoint API doanh nghiệp <span className="text-rose-500">*</span>
            </label>
            <div className="flex gap-2">
              <select
                value={httpMethod}
                onChange={(e) => setHttpMethod(e.target.value)}
                className="w-28 px-3 py-2 rounded-lg border border-zinc-300 text-xs font-bold bg-zinc-50 text-zinc-800 focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600 outline-none shrink-0"
              >
                <option value="GET">GET</option>
                <option value="POST">POST</option>
                <option value="PUT">PUT</option>
                <option value="DELETE">DELETE</option>
              </select>

              <div className="relative flex-1 min-w-0">
                <Globe className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={endpointUrl}
                  onChange={(e) => setEndpointUrl(e.target.value)}
                  placeholder="https://api.doanhnghiep.vn/api/orders?customer_id={{$user_id}}"
                  className={`w-full pl-8 pr-3.5 py-2 rounded-lg border text-xs font-mono outline-none transition-colors ${
                    warnsSyragentHost || warnsLocalhost
                      ? "border-amber-400 bg-amber-50/30 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
                      : "border-zinc-300 focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600"
                  }`}
                />
              </div>
            </div>

            {/* 1-Click Zero-Trust Variable Chips */}
            {!isSamplePreview && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-zinc-500 mr-0.5">Chèn nhanh biến xác thực:</span>
                {ZERO_TRUST_CHIPS.map((chip) => {
                  const alreadyUsed = endpointUrl.includes(chip.token);
                  return (
                    <button
                      key={chip.token}
                      type="button"
                      onClick={() => handleInsertZeroTrustToken(chip.token, chip.paramKey)}
                      className={`px-2 py-0.5 rounded-md font-mono text-[10.5px] font-medium border transition-colors cursor-pointer ${
                        alreadyUsed
                          ? "bg-blue-50 text-blue-700 border-blue-200"
                          : "bg-zinc-50 hover:bg-blue-50 text-zinc-700 hover:text-blue-700 border-zinc-200 hover:border-blue-200"
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            )}

            {warnsSyragentHost && (
              <div className="mt-2 p-2.5 rounded-lg bg-amber-50 border border-amber-300 text-[11px] text-amber-900 flex items-start gap-2 leading-relaxed">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Cảnh báo Endpoint:</strong> Ô này phải là URL API nghiệp vụ trên{" "}
                  <strong>máy chủ doanh nghiệp của bạn</strong> (VD:{" "}
                  <code className="font-mono">
                    https://api.cuahang.vn/api/orders?customer_id={"{{$user_id}}"}
                  </code>
                  ), không phải máy chủ Syragent hay đường dẫn sandbox/support-tools.
                </span>
              </div>
            )}

            {warnsLocalhost && (
              <div className="mt-2 p-2.5 rounded-lg bg-amber-50/80 border border-amber-200 text-[11px] text-amber-900 flex items-start gap-2 leading-relaxed">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  Máy chủ Syragent trên production (Render) không gọi được vào{" "}
                  <code className="font-mono">localhost</code> /{" "}
                  <code className="font-mono">127.0.0.1</code>. Khi chạy thật, hãy dùng URL HTTPS công khai (hoặc tunnel như ngrok/cloudflared).
                </span>
              </div>
            )}

            <p className="text-[11px] text-zinc-500 mt-1.5 flex items-start gap-1.5 leading-relaxed">
              <Info className="w-3.5 h-3.5 text-zinc-400 shrink-0 mt-0.5" />
              <span>
                Dùng{" "}
                <code className="px-1 py-0.5 rounded bg-zinc-100 font-mono text-zinc-700">
                  {"{tên_biến}"}
                </code>{" "}
                cho tham số khách hỏi. Biến{" "}
                <code className="px-1 py-0.5 rounded bg-blue-50 font-mono text-blue-700">
                  {"{{$user_id}}"}
                </code>{" "}
                do server Syragent tự điền từ JWT và tự ký header{" "}
                <code className="font-mono text-zinc-700">X-Syragent-Signature</code> (không khai báo vào Tham số bên dưới).
              </span>
            </p>
          </div>

          {/* 4. Parameters Schema Builder (Unified zinc + blue-600 palette) */}
          <div className="border border-zinc-200 rounded-xl p-4 bg-zinc-50/60 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h5 className="text-xs font-semibold text-zinc-900 flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-blue-600" />
                  <span>Tham số đầu vào (Parameters Schema)</span>
                </h5>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  Chỉ khai báo biến AI cần trích xuất từ câu hỏi khách — để trống nếu chỉ dùng{" "}
                  <code className="font-mono">{"{{$user_id}}"}</code>
                </p>
              </div>

              <div className="flex items-center bg-white border border-zinc-200 rounded-lg p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => handleSwitchSchemaMode("visual")}
                  className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                    schemaMode === "visual"
                      ? "bg-blue-600 text-white"
                      : "text-zinc-600 hover:text-zinc-950"
                  }`}
                >
                  Trực quan
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchSchemaMode("json")}
                  className={`px-2.5 py-1 rounded-md transition-all flex items-center gap-1 cursor-pointer ${
                    schemaMode === "json"
                      ? "bg-blue-600 text-white"
                      : "text-zinc-600 hover:text-zinc-950"
                  }`}
                >
                  <Code2 className="w-3 h-3" />
                  <span>JSON Schema</span>
                </button>
              </div>
            </div>

            {conflictingIdentityParams.length > 0 && (
              <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-[11px] flex items-start gap-2 leading-relaxed">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Trùng tham số danh tính:</strong> URL đã dùng{" "}
                  <code className="font-mono">{"{{$user_id}}"}</code> — bạn nên xóa tham số{" "}
                  <code className="font-mono font-semibold">
                    {conflictingIdentityParams.join(", ")}
                  </code>{" "}
                  khỏi danh sách bên dưới để tránh AI tự bịa ID khách hàng (chống IDOR).
                </span>
              </div>
            )}

            {jsonError && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{jsonError}</span>
              </div>
            )}

            {schemaMode === "visual" ? (
              <div className="space-y-2.5">
                {paramsList.length === 0 ? (
                  <div className="text-center py-4 px-3 text-xs text-zinc-500 bg-white rounded-lg border border-dashed border-zinc-200">
                    Không có tham số đầu vào nào (phù hợp với API chỉ cần{" "}
                    <code className="font-mono text-blue-700">{"{{$user_id}}"}</code>).
                  </div>
                ) : (
                  paramsList.map((param, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-white p-2.5 rounded-xl border border-zinc-200/90 shadow-hairline"
                    >
                      <div className="sm:col-span-3">
                        <input
                          type="text"
                          value={param.name}
                          onChange={(e) => handleParamChange(idx, "name", e.target.value)}
                          placeholder="Tên biến (order_id)"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-200 text-xs font-mono focus:border-blue-600 outline-none"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <select
                          value={param.type}
                          onChange={(e) => handleParamChange(idx, "type", e.target.value)}
                          className="w-full px-2 py-1.5 rounded-lg border border-zinc-200 text-xs bg-zinc-50 outline-none focus:border-blue-600"
                        >
                          <option value="string">string</option>
                          <option value="integer">integer</option>
                          <option value="number">number</option>
                          <option value="boolean">boolean</option>
                          <option value="array">array</option>
                          <option value="object">object</option>
                        </select>
                      </div>
                      <div className="sm:col-span-4">
                        <input
                          type="text"
                          value={param.description}
                          onChange={(e) => handleParamChange(idx, "description", e.target.value)}
                          placeholder="Mô tả ý nghĩa cho AI hiểu..."
                          title={param.description}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-200 text-xs focus:border-blue-600 outline-none"
                        />
                      </div>
                      <div className="sm:col-span-3 flex items-center justify-end gap-2">
                        <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-600 cursor-pointer select-none whitespace-nowrap shrink-0">
                          <input
                            type="checkbox"
                            checked={param.required}
                            onChange={(e) => handleParamChange(idx, "required", e.target.checked)}
                            className="rounded text-blue-600 focus:ring-blue-600 shrink-0"
                          />
                          <span>Bắt buộc</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => handleRemoveParam(idx)}
                          aria-label="Xóa tham số"
                          className="p-1 text-zinc-400 hover:text-rose-600 rounded-md hover:bg-rose-50 transition-colors shrink-0 cursor-pointer"
                          title="Xóa tham số"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}

                {!isSamplePreview && (
                  <button
                    type="button"
                    onClick={handleAddParam}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-blue-50 text-blue-700 border border-zinc-200 text-xs font-semibold transition-colors shadow-hairline cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Thêm tham số</span>
                  </button>
                )}
              </div>
            ) : (
              <div>
                <textarea
                  rows={6}
                  value={rawJsonSchema}
                  onChange={(e) => {
                    setRawJsonSchema(e.target.value);
                    setJsonError("");
                  }}
                  placeholder='{"type": "object", "properties": {"order_id": {"type": "string"}}, "required": ["order_id"]}'
                  className="w-full p-3 rounded-xl border border-zinc-300 bg-zinc-950 text-emerald-400 text-xs font-mono focus:ring-2 focus:ring-blue-600 outline-none"
                />
              </div>
            )}
          </div>

          {/* 5. Collapsible Auth Headers (Fernet Encrypted) */}
          <div className="border border-zinc-200 rounded-xl bg-white overflow-hidden">
            <div className="px-4 py-3 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowHeadersSection((v) => !v)}
                className="flex items-center gap-2 text-left min-w-0 cursor-pointer"
              >
                {showHeadersSection ? (
                  <ChevronDown className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                )}
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-zinc-900">
                    Headers xác thực tùy chọn{" "}
                    <span className="font-mono font-normal text-zinc-500">
                      ({isEdit && editingTool.has_headers && !updateHeaders ? "đã mã hóa" : headersList.length})
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-500 truncate">
                    Chỉ cần nếu API doanh nghiệp yêu cầu thêm Bearer Token / API Key ngoài chữ ký HMAC
                  </p>
                </div>
              </button>

              {isEdit && editingTool.has_headers && !updateHeaders ? (
                <button
                  type="button"
                  onClick={() => {
                    setUpdateHeaders(true);
                    setShowHeadersSection(true);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 text-[11px] font-semibold hover:bg-amber-100 transition-colors shrink-0 cursor-pointer"
                >
                  Đổi headers
                </button>
              ) : (
                !isSamplePreview && (
                  <button
                    type="button"
                    onClick={handleAddHeader}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-[11px] font-semibold transition-colors shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Thêm header</span>
                  </button>
                )
              )}
            </div>

            {showHeadersSection && (
              <div className="px-4 pb-4 pt-1 border-t border-zinc-100 space-y-2.5">
                {isEdit && editingTool.has_headers && !updateHeaders ? (
                  <div className="px-3 py-2 rounded-lg bg-emerald-50/70 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
                    <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Đang giữ nguyên bộ Headers xác thực đã mã hóa Fernet trong cơ sở dữ liệu.</span>
                  </div>
                ) : headersList.length === 0 ? (
                  <p className="text-[11px] text-zinc-500">
                    Chưa có header bổ sung. Với công cụ dùng <code className="font-mono">{"{{$user_id}}"}</code>, Syragent đã tự động đính kèm chữ ký{" "}
                    <code className="font-mono">X-Syragent-Signature</code>.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {headersList.map((hdr, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={hdr.key}
                          onChange={(e) => handleHeaderChange(idx, "key", e.target.value)}
                          placeholder="Authorization / X-API-Key"
                          className="w-1/3 px-3 py-1.5 rounded-lg border border-zinc-200 text-xs font-mono outline-none focus:border-blue-600"
                        />
                        <div className="relative flex-1 min-w-0">
                          <input
                            type={hdr.revealed ? "text" : "password"}
                            value={hdr.value}
                            onChange={(e) => handleHeaderChange(idx, "value", e.target.value)}
                            placeholder="Bearer eyJ..."
                            className="w-full pl-3 pr-8 py-1.5 rounded-lg border border-zinc-200 text-xs font-mono outline-none focus:border-blue-600"
                          />
                          <button
                            type="button"
                            onClick={() => handleHeaderChange(idx, "revealed", !hdr.revealed)}
                            aria-label={hdr.revealed ? "Ẩn giá trị header" : "Hiện giá trị header"}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 cursor-pointer"
                          >
                            {hdr.revealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveHeader(idx)}
                          aria-label="Xóa header"
                          title="Xóa header"
                          className="p-1.5 text-zinc-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 6. Active Toggle (Hidden in Sample Preview) */}
          {!isSamplePreview && (
            <div className="flex items-center justify-between pt-1">
              <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="w-4 h-4 rounded text-blue-600 focus:ring-blue-600"
                />
                <span className="text-xs font-semibold text-zinc-700">
                  Kích hoạt công cụ này ngay lập tức cho AI Agent
                </span>
              </label>
            </div>
          )}
        </div>

        {/* Sticky Pinned Footer Buttons */}
        <div className="shrink-0 flex items-center justify-end gap-2.5 px-5 sm:px-6 py-3.5 bg-zinc-50/80 border-t border-zinc-200/80">
          {isSamplePreview ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 text-xs font-semibold transition-colors cursor-pointer"
              >
                Đóng cửa sổ tham khảo
              </button>
              {onTestSample && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onTestSample(initialTemplate);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" strokeWidth={2} />
                  <span>Chạy thử công cụ mẫu</span>
                </button>
              )}
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 text-xs font-medium transition-colors cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
              >
                {loading ? "Đang lưu..." : isEdit ? "Lưu cập nhật" : "Đăng ký công cụ"}
              </button>
            </>
          )}
        </div>
      </form>
    </ModalShell>
  );
}
