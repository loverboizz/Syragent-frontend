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
} from "lucide-react";
import { apiRequest } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import { ModalShell } from "../ui/ModalShell";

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

  // Headers state: array of { key, value }
  const [headersList, setHeadersList] = useState([]);
  const [updateHeaders, setUpdateHeaders] = useState(false);

  // Parameters Schema mode: 'visual' | 'json'
  const [schemaMode, setSchemaMode] = useState("visual");
  const [paramsList, setParamsList] = useState([
    { name: "order_id", type: "string", description: "Mã đơn hàng cần tra cứu", required: true },
  ]);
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

  // Convert visual params list -> JSON schema object
  const buildSchemaFromVisual = (list) => {
    const properties = {};
    const required = [];
    list.forEach((p) => {
      const cleanName = p.name.trim();
      if (!cleanName) return;
      properties[cleanName] = {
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

  // Convert JSON schema object -> visual params list
  const parseSchemaToVisual = (schemaObj) => {
    if (!schemaObj || typeof schemaObj !== "object" || !schemaObj.properties) {
      return [];
    }
    const reqSet = new Set(Array.isArray(schemaObj.required) ? schemaObj.required : []);
    return Object.entries(schemaObj.properties).map(([k, v]) => ({
      name: k,
      type: v?.type || "string",
      description: v?.description || "",
      required: reqSet.has(k),
    }));
  };

  useEffect(() => {
    if (!isOpen) return;
    setJsonError("");
    setShowJsonImport(false);
    setImportJsonText("");
    setImportJsonError("");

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
        setHeadersList(
          Object.entries(source.headers).map(([key, value]) => ({ key, value }))
        );
        setUpdateHeaders(true);
      } else {
        setHeadersList([]);
        setUpdateHeaders(!(editingTool && editingTool.has_headers));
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
      const defaultList = [
        { name: "id", type: "string", description: "Mã định danh cần tra cứu", required: true },
      ];
      setParamsList(defaultList);
      setRawJsonSchema(JSON.stringify(buildSchemaFromVisual(defaultList), null, 2));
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
        const parsed = rawJsonSchema.trim() ? JSON.parse(rawJsonSchema) : { type: "object", properties: {} };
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
      { name: "", type: "string", description: "", required: true },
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
    setHeadersList([...headersList, { key: "Authorization", value: "Bearer " }]);
  };

  const handleRemoveHeader = (index) => {
    setHeadersList(headersList.filter((_, i) => i !== index));
  };

  const handleHeaderChange = (index, field, val) => {
    const updated = [...headersList];
    updated[index] = { ...updated[index], [field]: val };
    setHeadersList(updated);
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
        setHeadersList(
          Object.entries(obj.headers).map(([key, value]) => ({
            key: String(key),
            value: String(value ?? ""),
          }))
        );
        setUpdateHeaders(true);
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
      normalizedUrl.includes("/api/syragent"));
  const warnsLocalhost =
    !isSamplePreview &&
    (normalizedUrl.includes("://localhost") || normalizedUrl.includes("://127.0.0.1"));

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

    // Build final parameters_schema
    let finalSchema = {};
    if (schemaMode === "visual") {
      finalSchema = buildSchemaFromVisual(paramsList);
    } else {
      try {
        finalSchema = rawJsonSchema.trim() ? JSON.parse(rawJsonSchema) : { type: "object", properties: {} };
      } catch {
        setJsonError("JSON Schema không đúng cú pháp JSON.");
        return;
      }
    }

    // Build headers dict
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
              Đây là bản thiết kế mẫu giúp đội ngũ kỹ thuật của doanh nghiệp hiểu cách khai báo một công cụ chuẩn. Bạn có thể chuyển đổi giữa <strong>Chế độ trực quan</strong> và <strong>JSON Schema</strong> bên dưới để xem cấu trúc, hoặc bấm <strong>"Chạy thử công cụ mẫu"</strong> ở góc dưới để kiểm nghiệm luồng hoạt động.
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
                  rows={5}
                  value={importJsonText}
                  onChange={(e) => setImportJsonText(e.target.value)}
                  placeholder={`Dán khối JSON từ AI Agent, ví dụ:\n{\n  "name": "list_my_orders",\n  "description": "Tra cứu đơn hàng của khách đang đăng nhập",\n  "http_method": "GET",\n  "endpoint_url": "https://api.cuahang.vn/api/orders?customer_id={{$user_id}}",\n  "action_type": "SYNC",\n  "parameters_schema": { "type": "object", "properties": {}, "required": [] }\n}`}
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
              pattern="^[a-zA-Z0-9_-]+$"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="VD: lookup_order, check_stock, create_warranty_ticket"
              className="w-full px-3.5 py-2 rounded-lg border border-zinc-300 text-xs font-mono focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600 outline-none"
            />
            <p className="text-[11px] text-zinc-500 mt-1">
              Chỉ viết liền không dấu, chữ thường, số hoặc dấu gạch dưới{" "}
              <code className="px-1 py-0.5 rounded bg-zinc-100 font-mono text-zinc-700">_</code>.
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
              <option value="ASYNC_TICKET">ASYNC_TICKET — Tạo phiếu chờ duyệt</option>
            </select>
            <p className="text-[11px] text-zinc-500 mt-1">
              {actionType === "SYNC"
                ? "Phản hồi dữ liệu trực tiếp theo thời gian thực."
                : "Trả về mã phiếu hẹn xử lý (hoàn tiền, khiếu nại)."}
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
            placeholder="VD: Sử dụng công cụ này để tra cứu trạng thái đơn hàng, người giao hàng và ngày dự kiến nhận khi khách hàng cung cấp mã đơn hàng."
            className="w-full px-3.5 py-2 rounded-lg border border-zinc-300 text-xs leading-relaxed focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600 outline-none"
          />
        </div>

        {/* 3. HTTP Method & Endpoint URL */}
        <div>
          <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
            Cấu hình Endpoint API doanh nghiệp <span className="text-rose-500">*</span>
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
                className="w-full pl-8 pr-3.5 py-2 rounded-lg border border-zinc-300 text-xs font-mono focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600 outline-none"
              />
            </div>
          </div>

          {warnsSyragentHost && (
            <div className="mt-2 p-2.5 rounded-lg bg-amber-50 border border-amber-300 text-[11px] text-amber-900 flex items-start gap-2 leading-relaxed">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                <strong>Cảnh báo Endpoint:</strong> Ô này phải là URL API nghiệp vụ trên{" "}
                <strong>máy chủ doanh nghiệp của bạn</strong> (VD:{" "}
                <code className="font-mono">https://api.cuahang.vn/api/orders?customer_id={"{{$user_id}}"}</code>
                ), không phải máy chủ Syragent hay đường dẫn sandbox.
              </span>
            </div>
          )}

          {warnsLocalhost && (
            <div className="mt-2 p-2.5 rounded-lg bg-amber-50/80 border border-amber-200 text-[11px] text-amber-900 flex items-start gap-2 leading-relaxed">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                Máy chủ Syragent trên production (Render) không gọi được vào{" "}
                <code className="font-mono">localhost</code> / <code className="font-mono">127.0.0.1</code>. Khi chạy thật, hãy dùng URL HTTPS công khai (hoặc tunnel như ngrok/cloudflared).
              </span>
            </div>
          )}

          <p className="text-[11px] text-zinc-500 mt-1.5 flex items-start gap-1.5 leading-relaxed">
            <Info className="w-3.5 h-3.5 text-zinc-400 shrink-0 mt-0.5" />
            <span>
              Nhập URL HTTPS công khai của API doanh nghiệp bạn. Dùng{" "}
              <code className="px-1 py-0.5 rounded bg-zinc-100 font-mono text-zinc-700">{"{tên_biến}"}</code>{" "}
              để truyền tham số do khách hỏi trên URL.
            </span>
          </p>
          <div className="mt-2 p-2.5 rounded-lg bg-zinc-50 border border-zinc-200/90 text-[10.5px] text-zinc-600 leading-relaxed">
            <strong className="text-zinc-800">Biến danh tính an toàn (Zero-Trust Anti-IDOR):</strong> Dùng{" "}
            <code className="font-mono text-blue-700 bg-blue-50 px-1 py-0.5 rounded">{"{{$user_id}}"}</code>,{" "}
            <code className="font-mono text-blue-700 bg-blue-50 px-1 py-0.5 rounded">{"{{$user_email}}"}</code> hoặc{" "}
            <code className="font-mono text-blue-700 bg-blue-50 px-1 py-0.5 rounded">{"{{$user_role}}"}</code> trong URL (không khai báo vào Parameters Schema) để Server tự điền từ JWT đã xác thực và tự gắn chữ ký{" "}
            <code className="font-mono text-zinc-800">X-Syragent-Signature</code>.
          </div>
        </div>

        {/* 4. Parameters Schema Builder */}
        <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/60 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h5 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-sky-600" />
                <span>Định Nghĩa Tham Số Đầu Vào (Parameters Schema)</span>
              </h5>
              <p className="text-[10px] text-slate-500">
                Khai báo các biến mà AI cần trích xuất từ câu hỏi của khách hàng
              </p>
            </div>

            <div className="flex items-center bg-white border border-slate-200 rounded-lg p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => handleSwitchSchemaMode("visual")}
                className={`px-2.5 py-1 rounded-md transition-all ${schemaMode === "visual"
                    ? "bg-sky-600 text-white"
                    : "text-slate-600 hover:text-slate-900"
                  }`}
              >
                Trực quan
              </button>
              <button
                type="button"
                onClick={() => handleSwitchSchemaMode("json")}
                className={`px-2.5 py-1 rounded-md transition-all flex items-center gap-1 ${schemaMode === "json"
                    ? "bg-sky-600 text-white"
                    : "text-slate-600 hover:text-slate-900"
                  }`}
              >
                <Code2 className="w-3 h-3" />
                <span>JSON Schema</span>
              </button>
            </div>
          </div>

          {jsonError && (
            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{jsonError}</span>
            </div>
          )}

          {schemaMode === "visual" ? (
            <div className="space-y-2.5">
              {paramsList.length === 0 ? (
                <div className="text-center py-4 text-xs text-slate-400 bg-white rounded-lg border border-dashed border-slate-200">
                  Công cụ này không yêu cầu tham số đầu vào nào.
                </div>
              ) : (
                paramsList.map((param, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-white p-2.5 rounded-xl border border-slate-200/90 shadow-hairline"
                  >
                    <div className="sm:col-span-3">
                      <input
                        type="text"
                        value={param.name}
                        onChange={(e) => handleParamChange(idx, "name", e.target.value)}
                        placeholder="Tên biến (order_id)"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-mono focus:border-sky-500 outline-none"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <select
                        value={param.type}
                        onChange={(e) => handleParamChange(idx, "type", e.target.value)}
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-200 text-xs bg-slate-50 outline-none"
                      >
                        <option value="string">string</option>
                        <option value="integer">integer</option>
                        <option value="number">number</option>
                        <option value="boolean">boolean</option>
                      </select>
                    </div>
                    <div className="sm:col-span-4">
                      <input
                        type="text"
                        value={param.description}
                        onChange={(e) => handleParamChange(idx, "description", e.target.value)}
                        placeholder="Mô tả ý nghĩa tham số cho AI hiểu..."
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

              <button
                type="button"
                onClick={handleAddParam}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-sky-50 text-sky-700 border border-slate-200/90 text-xs font-semibold transition-colors shadow-hairline"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm Tham Số</span>
              </button>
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
                className="w-full p-3 rounded-xl border border-slate-300 bg-slate-900 text-emerald-400 text-xs font-mono focus:ring-2 focus:ring-sky-500 outline-none"
              />
            </div>
          )}
        </div>

        {/* 5. Auth Headers (Fernet Encrypted) */}
        <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <div>
                <h5 className="text-xs font-bold text-slate-800">
                  Headers Xác Thực Bảo Mật (Tùy chọn)
                </h5>
                <p className="text-[10px] text-slate-500">
                  Mọi khóa Bearer Token / API Key đều được mã hóa đối xứng <strong>Fernet</strong> trước khi lưu DB
                </p>
              </div>
            </div>

            {isEdit && editingTool.has_headers && !updateHeaders ? (
              <button
                type="button"
                onClick={() => setUpdateHeaders(true)}
                className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 text-[11px] font-semibold hover:bg-amber-100 transition-colors"
              >
                Thay đổi Headers đã mã hóa
              </button>
            ) : (
              <button
                type="button"
                onClick={handleAddHeader}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold transition-colors"
              >
                <Plus className="w-3 h-3" />
                <span>Thêm Header</span>
              </button>
            )}
          </div>

          {isEdit && editingTool.has_headers && !updateHeaders ? (
            <div className="px-3 py-2 rounded-lg bg-emerald-50/70 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>Đang giữ nguyên bộ Headers xác thực đã mã hóa an toàn trong cơ sở dữ liệu.</span>
            </div>
          ) : headersList.length === 0 ? (
            <p className="text-[11px] text-slate-400 italic">
              Chưa cấu hình Header xác thực nào (API không yêu cầu xác thực hoặc dùng mạng nội bộ).
            </p>
          ) : (
            <div className="space-y-2">
              {headersList.map((hdr, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={hdr.key}
                    onChange={(e) => handleHeaderChange(idx, "key", e.target.value)}
                    placeholder="Header Name (VD: Authorization, X-API-Key)"
                    className="w-1/3 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-mono outline-none focus:border-sky-500"
                  />
                  <input
                    type="text"
                    value={hdr.value}
                    onChange={(e) => handleHeaderChange(idx, "value", e.target.value)}
                    placeholder="Giá trị (VD: Bearer eyJhbGci...)"
                    className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-mono outline-none focus:border-sky-500"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveHeader(idx)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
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
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer"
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

