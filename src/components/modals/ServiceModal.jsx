import React, { useState, useEffect } from "react";
import { Layers } from "lucide-react";
import { apiRequest } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import { ModalShell } from "../ui/ModalShell";

export function ServiceModal({ isOpen, onClose, editingService, onSuccess }) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [serviceUrl, setServiceUrl] = useState("http://localhost:5500");
  const [isActive, setIsActive] = useState(true);
  const [loading, setLoading] = useState(false);
  const { showToast } = useToast();

  useEffect(() => {
    if (editingService) {
      setName(editingService.name || "");
      setCode(editingService.code || "");
      setServiceUrl(editingService.service_url || "http://localhost:5500");
      setIsActive(editingService.is_active !== undefined ? editingService.is_active : true);
    } else {
      setName("");
      setCode("");
      setServiceUrl("http://localhost:5500");
      setIsActive(true);
    }
  }, [editingService, isOpen]);

  const isEdit = !!editingService;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      let savedService = null;
      if (isEdit) {
        savedService = await apiRequest(`/api/v1/services/${editingService.id}`, {
          method: "PATCH",
          json: {
            name: name.trim(),
            code: code.trim().toLowerCase(),
            service_url: serviceUrl.trim(),
            is_active: isActive,
          },
        });
        showToast(`Đã cập nhật dịch vụ "${name}" thành công!`, "success");
      } else {
        const newService = await apiRequest("/api/v1/services/", {
          method: "POST",
          json: {
            name: name.trim(),
            code: code.trim().toLowerCase(),
            service_url: serviceUrl.trim(),
          },
        });
        savedService = newService;

        try {
          await apiRequest("/api/v1/agents/", {
            method: "POST",
            json: {
              service_id: newService.id,
              llm_provider: "google",
              model_name: "models/gemini-3.6-flash",
            },
          });
        } catch (agentErr) {
          console.warn("Auto agent creation notice:", agentErr);
        }

        showToast(`Đã khởi tạo dịch vụ "${name}" & Trợ lý AI thành công!`, "success");
      }

      onSuccess(savedService);
      onClose();
    } catch (err) {
      showToast(err.message || "Thao tác thất bại. Vui lòng kiểm tra lại thông tin.", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? "Chỉnh sửa dịch vụ" : "Thêm dịch vụ mới"}
      subtitle={
        isEdit
          ? `Mã định danh: ${editingService?.code}`
          : "Mỗi dịch vụ sở hữu 1 Trợ lý AI độc lập và mã nhúng widget riêng"
      }
      icon={Layers}
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto custom-scrollbar">
        <div>
          <label htmlFor="svc-name" className="block text-xs font-semibold text-zinc-700 mb-1.5">
            Tên dịch vụ
          </label>
          <input
            id="svc-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="VD: Hỗ trợ khách hàng E-commerce"
            className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-xs text-zinc-900 focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600 outline-none transition-colors"
          />
        </div>

        <div>
          <label htmlFor="svc-code" className="block text-xs font-semibold text-zinc-700 mb-1.5">
            Mã dịch vụ (Slug duy nhất)
          </label>
          <input
            id="svc-code"
            type="text"
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="VD: support-desk hoặc s0257"
            className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-xs font-mono text-zinc-900 focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600 outline-none transition-colors"
          />
          <p className="text-[11px] text-zinc-500 mt-1">
            Chỉ chứa chữ thường, chữ số và dấu gạch nối.
          </p>
        </div>

        <div>
          <label htmlFor="svc-url" className="block text-xs font-semibold text-zinc-700 mb-1.5">
            Website nhúng (Whitelist URL)
          </label>
          <input
            id="svc-url"
            type="url"
            required
            value={serviceUrl}
            onChange={(e) => setServiceUrl(e.target.value)}
            placeholder="https://mycompany.vn"
            className="w-full px-3 py-2 rounded-lg border border-zinc-300 text-xs font-mono text-zinc-900 focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600 outline-none transition-colors"
          />
          <p className="text-[11px] text-zinc-500 mt-1">
            Chỉ cho phép website khớp tên miền này gọi Chat Widget ở môi trường production.
          </p>
        </div>

        {isEdit && (
          <label className="flex items-start gap-3 p-3 rounded-lg border border-zinc-200 bg-zinc-50 cursor-pointer hover:bg-zinc-100/70 transition-colors">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded border-zinc-300 text-blue-600 focus:ring-blue-600"
            />
            <div>
              <span className="text-xs font-semibold text-zinc-900 block">
                Kích hoạt hoạt động
              </span>
              <span className="text-[11px] text-zinc-500 block mt-0.5">
                Bật để Chat Widget phục vụ khách hàng. Tắt để tạm dừng tiếp nhận hội thoại.
              </span>
            </div>
          </label>
        )}

        <div className="pt-3 border-t border-zinc-100 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-zinc-200 bg-white text-zinc-700 font-medium text-xs hover:bg-zinc-50 transition-colors cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={loading}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs transition-colors disabled:opacity-50 cursor-pointer"
          >
            {loading ? "Đang xử lý..." : isEdit ? "Lưu thay đổi" : "Tạo dịch vụ"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
