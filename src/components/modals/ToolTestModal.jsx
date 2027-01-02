import React, { useState, useEffect } from "react";
import {
  Play,
  CheckCircle2,
  XCircle,
  Clock,
  Terminal,
  AlertTriangle,
  Globe,
  UserCheck,
} from "lucide-react";
import { apiRequest } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { ModalShell } from "../ui/ModalShell";

export function ToolTestModal({ isOpen, onClose, serviceId, tool }) {
  const { user } = useAuth();
  const [paramValues, setParamValues] = useState({});
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [testUser, setTestUser] = useState({ user_id: "", email: "", role: "" });
  const { showToast } = useToast();

  useEffect(() => {
    if (!isOpen || !tool) return;
    setTestResult(null);

    const props = tool.parameters_schema?.properties || {};
    const initial = {};
    Object.entries(props).forEach(([key, meta]) => {
      if (meta.type === "integer" || meta.type === "number") {
        initial[key] = 1;
      } else if (meta.type === "boolean") {
        initial[key] = true;
      } else {
        // Helpful sample default based on key name
        const lowerKey = key.toLowerCase();
        if (lowerKey.includes("order")) {
          initial[key] = "ORD-12345";
        } else if (lowerKey.includes("product")) {
          initial[key] = "iPhone 16";
        } else if (lowerKey.includes("reason")) {
          initial[key] = "Sản phẩm bị lỗi màn hình, yêu cầu kiểm tra đổi mới";
        } else if (lowerKey.includes("phone")) {
          initial[key] = "0901234567";
        } else if (lowerKey.includes("service_code")) {
          initial[key] = "syragent-agent";
        } else if (lowerKey.includes("keyword")) {
          initial[key] = "syragent";
        } else {
          initial[key] = "";
        }
      }
    });
    setParamValues(initial);
  }, [tool, isOpen]);

  const getSampleChipsForKey = (key) => {
    const lowerKey = key.toLowerCase();
    if (lowerKey.includes("order")) {
      return ["ORD-12345", "ORD-67890", "ORD-99999"];
    }
    if (lowerKey.includes("product")) {
      return ["iPhone 16", "MacBook Air M3", "AirPods Pro 2", "Samsung S24"];
    }
    if (lowerKey.includes("reason")) {
      return [
        "Sản phẩm bị lỗi màn hình, yêu cầu đổi mới",
        "Yêu cầu hoàn tiền do giao hàng trễ hẹn",
      ];
    }
    if (lowerKey.includes("phone")) {
      return ["0901234567", "0912345678", "0987654321"];
    }
    if (lowerKey.includes("service_code")) {
      return ["syragent-agent"];
    }
    if (lowerKey.includes("keyword")) {
      return ["syragent", "admin"];
    }
    return [];
  };

  if (!isOpen || !tool) return null;

  const schemaProps = tool.parameters_schema?.properties || {};
  const requiredSet = new Set(
    Array.isArray(tool.parameters_schema?.required)
      ? tool.parameters_schema.required
      : []
  );
  const paramKeys = Object.keys(schemaProps);

  const handleParamChange = (key, rawVal, type) => {
    let val = rawVal;
    if (type === "integer") {
      val = rawVal === "" ? "" : parseInt(rawVal, 10);
    } else if (type === "number") {
      val = rawVal === "" ? "" : parseFloat(rawVal);
    } else if (type === "boolean") {
      val = Boolean(rawVal);
    }
    setParamValues((prev) => ({ ...prev, [key]: val }));
  };

  const isSandboxSample = Boolean(tool.isSandboxSample || !tool.id);
  const usesIdentityVar = !isSandboxSample && /\{\{\$user_/.test(tool.endpoint_url || "");

  const handleFillCurrentUser = () => {
    if (!user?.id) {
      showToast("Không tìm thấy thông tin tài khoản hiện tại.", "error");
      return;
    }
    setTestUser({
      user_id: String(user.id),
      email: user.email || "",
      role: user.role || "",
    });
  };

  const handleRunTest = async (e) => {
    e.preventDefault();
    if (!isSandboxSample && (!serviceId || !tool?.id)) return;

    setTesting(true);
    setTestResult(null);

    try {
      const cleanedParams = {};
      Object.entries(paramValues).forEach(([k, v]) => {
        if (v !== "" && v !== undefined) {
          cleanedParams[k] = v;
        }
      });

      const res = isSandboxSample
        ? await apiRequest("/api/v1/sandbox/test-sample-tool", {
          method: "POST",
          json: {
            tool_name: tool.name,
            test_parameters: cleanedParams,
          },
        })
        : await apiRequest(
          `/api/v1/services/${serviceId}/tools/${tool.id}/test`,
          {
            method: "POST",
            json: {
              test_parameters: cleanedParams,
              ...(testUser.user_id.trim()
                ? {
                    test_user: {
                      user_id: testUser.user_id.trim(),
                      email: testUser.email.trim() || null,
                      role: testUser.role.trim() || null,
                    },
                  }
                : {}),
            },
          }
        );

      setTestResult(res);
      if (res.success) {
        showToast(
          isSandboxSample
            ? "Chạy thử công cụ mẫu thành công!"
            : "Gọi thử API thành công!",
          "success"
        );
      } else {
        showToast("API trả về lỗi hoặc không tìm thấy dữ liệu", "error");
      }
    } catch (err) {
      showToast(err.message || "Lỗi khi chạy thử công cụ", "error");
      setTestResult({
        success: false,
        status_code: null,
        response_time_ms: 0,
        error: err.message || "Không thể kết nối tới máy chủ.",
        data: null,
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title={
        isSandboxSample
          ? `Mô phỏng công cụ mẫu: ${tool.name}()`
          : `Chạy thử nghiệm công cụ: ${tool.name}()`
      }
      subtitle={
        isSandboxSample
          ? "Trải nghiệm cách AI truyền tham số, gọi API và tổng hợp câu trả lời từ JSON"
          : "Kiểm tra trực tiếp kết nối từ Action Gateway tới API doanh nghiệp (Timeout 6.0s)"
      }
      icon={Play}
      maxWidth="max-w-2xl"
    >
      {/* Body */}
      <form onSubmit={handleRunTest} className="flex-1 overflow-y-auto p-6 space-y-5 custom-scrollbar">
        {/* Endpoint Summary */}
        <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/80 flex items-start gap-2.5 text-xs">
          <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200/80 font-bold font-mono text-[11px] shrink-0">
            {tool.http_method}
          </span>
          <Globe className="w-3.5 h-3.5 text-zinc-400 shrink-0 mt-0.5" />
          <code className="text-zinc-800 font-mono text-[11px] break-all leading-relaxed">
            {tool.endpoint_url}
          </code>
        </div>

        {/* Sample Parameters Inputs */}
        <div className="space-y-3">
          <h5 className="text-xs font-semibold text-zinc-700 uppercase tracking-wider">
            Tham số đầu vào
          </h5>

          {paramKeys.length === 0 ? (
            <div className="p-3.5 rounded-xl bg-zinc-50 border border-dashed border-zinc-200 text-xs text-zinc-500 text-center">
              {usesIdentityVar
                ? "Công cụ này không cần tham số từ câu hỏi — hãy điền User giả lập bên dưới để chạy thử."
                : "Công cụ này không yêu cầu tham số đầu vào. Bạn có thể bấm chạy thử ngay."}
            </div>
          ) : (
            <div className="space-y-3">
              {paramKeys.map((key) => {
                const meta = schemaProps[key] || {};
                const isReq = requiredSet.has(key);
                return (
                  <div key={key}>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      <span className="font-mono text-blue-700">{key}</span>{" "}
                      <span className="text-[10px] text-zinc-400 font-normal">
                        ({meta.type || "string"})
                      </span>
                      {isReq && <span className="text-rose-500 ml-1">*</span>}
                    </label>
                    {meta.type === "boolean" ? (
                      <select
                        value={String(paramValues[key] ?? true)}
                        onChange={(e) =>
                          handleParamChange(key, e.target.value === "true", "boolean")
                        }
                        className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-xs bg-white outline-none focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600"
                      >
                        <option value="true">true</option>
                        <option value="false">false</option>
                      </select>
                    ) : (
                      <input
                        type={
                          meta.type === "integer" || meta.type === "number"
                            ? "number"
                            : "text"
                        }
                        required={isReq}
                        value={paramValues[key] ?? ""}
                        onChange={(e) =>
                          handleParamChange(key, e.target.value, meta.type)
                        }
                        placeholder={meta.description || `Nhập giá trị cho ${key}...`}
                        className="w-full px-3.5 py-2 rounded-lg border border-zinc-300 text-xs font-mono focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600 outline-none"
                      />
                    )}
                    {meta.description && (
                      <p className="text-[10.5px] text-zinc-500 mt-0.5">
                        {meta.description}
                      </p>
                    )}
                    {getSampleChipsForKey(key).length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                        <span className="text-[10px] font-semibold text-zinc-400">
                          Dữ liệu mẫu:
                        </span>
                        {getSampleChipsForKey(key).map((sample) => (
                          <button
                            key={sample}
                            type="button"
                            onClick={() => handleParamChange(key, sample, meta.type)}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-mono border transition-all cursor-pointer ${paramValues[key] === sample
                                ? "bg-blue-50 text-blue-700 border-blue-300 font-bold"
                                : "bg-zinc-50 text-zinc-600 border-zinc-200 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200"
                              }`}
                          >
                            {sample}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Simulated end-user for {{$user_*}} tools */}
        {usesIdentityVar && (
          <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-amber-900">
                User giả lập (tool này dùng {"{{$user_id}}"})
              </div>
              {user?.id && (
                <button
                  type="button"
                  onClick={handleFillCurrentUser}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-amber-100/70 border border-amber-300 text-amber-900 text-[11px] font-semibold cursor-pointer"
                >
                  <UserCheck className="w-3.5 h-3.5 text-amber-700" />
                  <span>Dùng tài khoản hiện tại</span>
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {[
                ["user_id", "user_id *", true],
                ["email", "email", false],
                ["role", "role", false],
              ].map(([k, ph, req]) => (
                <input
                  key={k}
                  required={req}
                  value={testUser[k]}
                  onChange={(e) => setTestUser((p) => ({ ...p, [k]: e.target.value }))}
                  placeholder={ph}
                  aria-label={ph}
                  className="px-2.5 py-1.5 rounded-lg border border-amber-200 bg-white text-xs font-mono outline-none focus:border-amber-500"
                />
              ))}
            </div>
            <p className="text-[10.5px] text-amber-800 leading-relaxed">
              Chỉ dùng để thử. Gọi API thật kèm chữ ký HMAC với user này, không tạo phiên chat và không lưu lịch sử.
            </p>
          </div>
        )}

        {/* Submit Test Button */}
        <div>
          <button
            type="submit"
            disabled={testing}
            className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-hairline flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{testing ? "Đang gửi request tới API..." : "Gửi yêu cầu thử nghiệm"}</span>
          </button>
        </div>

        {/* Live Output Viewer */}
        {testResult && (
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {testResult.success ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>THÀNH CÔNG (HTTP {testResult.status_code || 200})</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold">
                    <XCircle className="w-3.5 h-3.5" />
                    <span>
                      THẤT BẠI {testResult.status_code ? `(HTTP ${testResult.status_code})` : ""}
                    </span>
                  </span>
                )}
              </div>

              {testResult.response_time_ms !== undefined && testResult.response_time_ms !== null && (
                <span className="inline-flex items-center gap-1 text-xs font-mono text-slate-500">
                  <Clock className="w-3.5 h-3.5 text-sky-600" />
                  <span>{testResult.response_time_ms} ms</span>
                </span>
              )}
            </div>

            {testResult.error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                ⚠️ <strong>Chi tiết lỗi:</strong> {testResult.error}
              </div>
            )}

            {testResult.data?._truncated && (
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  Dữ liệu phản hồi lớn hơn 4KB nên đã được Action Gateway tự động thu gọn để bảo vệ bộ nhớ ngữ cảnh LLM.
                </span>
              </div>
            )}

            <div className="rounded-xl bg-slate-950 border border-slate-800 overflow-hidden">
              <div className="px-3.5 py-2 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-[11px] text-slate-400 font-mono">
                <span className="flex items-center gap-1.5">
                  <Terminal className="w-3.5 h-3.5 text-emerald-400" />
                  <span>[Bước 3 - Observation] JSON Payload API Trả Về Cho AI</span>
                </span>
              </div>
              <pre className="p-3.5 text-xs font-mono text-emerald-300 overflow-x-auto max-h-52 custom-scrollbar">
                {JSON.stringify(testResult.data, null, 2) || "// Không có dữ liệu trả về"}
              </pre>
            </div>

            {/* Simulated ReAct & AI Answer Explanation for Sample Tools */}
            {testResult.simulated_ai_reply && (
              <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 space-y-2.5">
                <div className="text-[11px] font-semibold text-blue-950 uppercase tracking-wider flex items-center justify-between">
                  <span>[Bước 4 - Synthesis] Mô phỏng câu trả lời của AI cho khách hàng</span>
                  <span className="px-2 py-0.5 rounded bg-white border border-blue-200 text-[10px] text-blue-700 font-mono">
                    ReAct Loop
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-white border border-blue-100 text-xs text-zinc-700 whitespace-pre-line leading-relaxed">
                  {testResult.simulated_ai_reply}
                </div>
                <p className="text-[11px] text-zinc-600">
                  <strong>Cơ chế hoạt động:</strong> Khi đăng ký API thật vào danh sách công cụ, AI sẽ tự trích xuất tham số từ tin nhắn của khách, gọi API, đọc JSON trả về và tổng hợp câu trả lời tự nhiên.
                </p>
              </div>
            )}
          </div>
        )}
      </form>
    </ModalShell>
  );
}

