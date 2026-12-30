import React from "react";
import { Menu, RefreshCw } from "lucide-react";

const TAB_METADATA = {
  overview: {
    title: "Tổng quan dịch vụ",
    subtitle: "Chỉ số vận hành, tiến độ 5 bước, mã nhúng 1 dòng và link cho AI Agent",
  },
  conversations: {
    title: "Cuộc trò chuyện",
    subtitle: "Lịch sử hội thoại khách hàng, nguồn trích dẫn và dấu vết suy luận",
  },
  knowledge: {
    title: "Kho Tri thức & RAG",
    subtitle: "Nạp tài liệu Word, Excel, PDF và quản lý các đoạn vector",
  },
  agents: {
    title: "Cấu hình Trợ lý AI",
    subtitle: "Lựa chọn mô hình ngôn ngữ (LLM), System Prompt và kiểm thử Playground",
  },
  tools: {
    title: "Công cụ & Hành động",
    subtitle: "Khai báo REST API ngoại vi, JSON Schema và kiểm định Action Gateway",
  },
  widget: {
    title: "Giao diện Widget",
    subtitle: "Tùy chỉnh màu thương hiệu, tên trợ lý, ảnh đại diện và câu chào",
  },
  usage: {
    title: "Thống kê dịch vụ",
    subtitle: "Theo dõi token tiêu thụ, chi phí ước tính và nhật ký gọi AI của dịch vụ này",
  },
  settings: {
    title: "Cài đặt dịch vụ",
    subtitle: "Thông tin chung, tên miền Whitelist, khóa Identity Secret và kiểm tra JWT",
  },
};

export function Header({
  activeTab,
  activeService,
  onRefresh,
  isRefreshing,
  onOpenMobileMenu,
}) {
  const meta = TAB_METADATA[activeTab] || TAB_METADATA.overview;

  return (
    <header className="h-14 bg-white border-b border-zinc-200/90 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        {onOpenMobileMenu && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Mở menu điều hướng"
            className="lg:hidden p-1.5 -ml-1 rounded-lg text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100 transition-colors cursor-pointer shrink-0"
          >
            <Menu className="w-5 h-5" strokeWidth={1.75} />
          </button>
        )}

        <div className="flex items-baseline gap-2.5 min-w-0">
          <h1 className="text-sm font-semibold text-zinc-950 tracking-tight truncate">
            {meta.title}
          </h1>
          <span className="hidden md:inline text-zinc-300">/</span>
          <p className="hidden md:block text-xs text-zinc-500 truncate">
            {meta.subtitle}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        {activeService && (
          <span
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-50/70 border border-blue-200/80 text-[11px] font-mono text-blue-700"
            title={`Đang cấu hình dịch vụ ${activeService.name}`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                activeService.is_active ? "bg-emerald-500" : "bg-zinc-400"
              }`}
              aria-hidden="true"
            />
            <span className="font-semibold">{activeService.code}</span>
          </span>
        )}

        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-zinc-50 border border-zinc-200 text-zinc-700 text-xs font-medium transition-colors disabled:opacity-50 cursor-pointer"
            title="Đồng bộ dữ liệu mới nhất"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-zinc-500 ${isRefreshing ? "animate-spin" : ""}`}
              strokeWidth={1.75}
            />
            <span className="hidden sm:inline">
              {isRefreshing ? "Đang đồng bộ..." : "Làm mới"}
            </span>
          </button>
        )}
      </div>
    </header>
  );
}
