import React, { useState, useEffect } from "react";
import {
  ArrowRight,
  BarChart3,
  Bot,
  Check,
  Code2,
  Copy,
  Cpu,
  Database,
  FileText,
  Globe,
  Menu,
  ShieldCheck,
  Terminal,
  Wrench,
  X,
} from "lucide-react";
import { BrandMark } from "../components/ui/BrandMark";
import { API_BASE_URL } from "../api/client";

const FALLBACK_LANDING_PLANS = [
  {
    code: "STARTER",
    name: "Starter",
    tagline: "Khởi đầu miễn phí cho website nhỏ & thử nghiệm RAG",
    price_monthly_vnd: 0,
    price_yearly_vnd: 0,
    yearly_discount_pct: 0,
    features: [
      "1.000.000 token AI / tháng",
      "5.000 lượt gọi AI / tháng",
      "Đầy đủ 6 mô hình AI & Chat Widget 1 dòng",
    ],
    is_popular: false,
  },
  {
    code: "GROWTH",
    name: "Growth",
    tagline: "Dành cho cửa hàng & doanh nghiệp tăng trưởng lưu lượng",
    price_monthly_vnd: 299000,
    price_yearly_vnd: 2870000,
    yearly_discount_pct: 20,
    features: [
      "10.000.000 token AI / tháng",
      "50.000 lượt gọi AI / tháng",
      "Tự động mở hạn mức toàn công ty qua VietQR PayOS",
    ],
    is_popular: true,
  },
  {
    code: "PRO",
    name: "Pro",
    tagline: "Tối ưu cho thương mại điện tử & hệ thống đa chi nhánh",
    price_monthly_vnd: 799000,
    price_yearly_vnd: 7670000,
    yearly_discount_pct: 20,
    features: [
      "35.000.000 token AI / tháng",
      "200.000 lượt gọi AI / tháng",
      "Chạy mượt GPT-4o, Claude 3.5 Sonnet, Gemini Pro",
    ],
    is_popular: false,
  },
  {
    code: "ENTERPRISE",
    name: "Enterprise",
    tagline: "Quy mô lớn cho tập đoàn, chuỗi bán lẻ & ERP/CRM",
    price_monthly_vnd: 1999000,
    price_yearly_vnd: 19190000,
    yearly_discount_pct: 20,
    features: [
      "120.000.000 token AI / tháng",
      "1.000.000 lượt gọi AI / tháng",
      "Zero-Trust HMAC Tools & đối soát hóa đơn ưu tiên",
    ],
    is_popular: false,
  },
];

function formatVnd(n) {
  return `${new Intl.NumberFormat("vi-VN").format(Math.round(Number(n || 0)))} ₫`;
}

const DEMO_SCRIPT = `<script src="https://syragent-backend.onrender.com/widget.js" data-service="support-desk" defer></script>`;

const DEMO_CONVERSATION = [
  {
    role: "user",
    text: "Kiểm tra đơn hàng DH-2048 giúp tôi và cho biết chính sách đổi trả.",
  },
  {
    role: "tool",
    toolName: "lookup_order",
    endpoint: "GET /erp/orders/DH-2048",
    status: "200 OK · 142ms",
  },
  {
    role: "assistant",
    text: "Đơn hàng DH-2048 đang trên tuyến giao tại Đà Nẵng (dự kiến giao trong hôm nay). Theo chính sách hiện hành, bạn được đổi trả miễn phí trong vòng 14 ngày kể từ khi nhận hàng.",
    sources: ["chinh-sach-doi-tra.pdf", "erp-live-api"],
  },
];

const FEATURES = [
  {
    icon: Database,
    code: "01",
    title: "Cô lập tri thức đa dịch vụ",
    desc: "Mỗi dịch vụ sở hữu kho vector pgvector HNSW độc lập. Tài liệu PDF, Word, Excel được phân đoạn và truy xuất riêng biệt, không rò rỉ chéo.",
  },
  {
    icon: Wrench,
    code: "02",
    title: "ReAct Action Gateway",
    desc: "Cho phép AI gọi trực tiếp REST API nội bộ (ERP, CRM, tra cứu đơn hàng) với kiểm định JSON Schema và kiểm soát timeout chặt chẽ.",
  },
  {
    icon: ShieldCheck,
    code: "03",
    title: "Phân quyền RBAC 26 mã quyền",
    desc: "Cấp quyền chi tiết theo từng thao tác cho nhân sự phụ và giới hạn phạm vi dịch vụ (ALL / SELECTED) kèm cơ chế chống leo thang quyền.",
  },
  {
    icon: BarChart3,
    code: "04",
    title: "Giám sát Usage & Hạn mức Quota",
    desc: "Đo lường token thật theo nhà cung cấp, quy đổi chi phí USD/VND theo thời gian thực, hỗ trợ cảnh báo và khóa trần theo doanh nghiệp hoặc dịch vụ.",
  },
  {
    icon: Cpu,
    code: "05",
    title: "Hạ tầng đa mô hình tập trung",
    desc: "Chuyển đổi linh hoạt giữa Gemini Flash/Pro, GPT-4o, Claude 3.5 Sonnet và DeepSeek V3 ngay trong bảng cấu hình mà không cần sửa mã nguồn.",
  },
  {
    icon: Code2,
    code: "06",
    title: "Nhúng 1 dòng Script & Whitelist",
    desc: "Tích hợp widget trò chuyện SSE streaming tức thì vào bất kỳ website nào kèm bảo vệ Domain Whitelist theo từng dịch vụ.",
  },
];

const STEPS = [
  {
    num: "01",
    title: "Khởi tạo dịch vụ & nạp tài liệu",
    desc: "Tạo dịch vụ với tên miền whitelist riêng, tải lên tài liệu hướng dẫn hoặc bảng giá để tự động cắt đoạn và vector hóa.",
  },
  {
    num: "02",
    title: "Chọn mô hình AI & gắn công cụ",
    desc: "Lựa chọn mô hình ngôn ngữ phù hợp, tùy biến giao diện widget và khai báo API tool nếu cần tra cứu dữ liệu trực tiếp.",
  },
  {
    num: "03",
    title: "Dán mã nhúng & theo dõi vận hành",
    desc: "Chèn 1 thẻ script vào website. Toàn bộ hội thoại, trích dẫn nguồn và chi phí token được tổng hợp ngay trong bảng quản trị.",
  },
];

function InteractiveProductPreview() {
  const [step, setStep] = useState(1);

  useEffect(() => {
    const timers = [
      setTimeout(() => setStep(2), 900),
      setTimeout(() => setStep(3), 1850),
    ];
    return () => timers.forEach(clearTimeout);
  }, []);

  return (
    <div className="bg-white rounded-xl border border-zinc-200 shadow-elevated overflow-hidden">
      {/* Window chrome */}
      <div className="px-4 py-2.5 bg-zinc-50 border-b border-zinc-200 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-zinc-300" />
          <span className="w-2.5 h-2.5 rounded-full bg-zinc-300" />
          <span className="w-2.5 h-2.5 rounded-full bg-zinc-300" />
          <span className="ml-2 text-[11px] font-mono text-zinc-500">
            syragent · support-desk
          </span>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-zinc-600 bg-white px-2 py-0.5 rounded border border-zinc-200">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
          SSE Stream
        </span>
      </div>

      {/* Live conversation & trace body */}
      <div className="p-4 sm:p-5 space-y-3.5 bg-white min-h-[290px]">
        {DEMO_CONVERSATION.slice(0, step).map((item, idx) => {
          if (item.role === "user") {
            return (
              <div key={idx} className="flex justify-end">
                <div className="bg-zinc-950 text-white text-xs leading-relaxed px-3.5 py-2.5 rounded-xl rounded-tr-sm max-w-[85%]">
                  {item.text}
                </div>
              </div>
            );
          }

          if (item.role === "tool") {
            return (
              <div
                key={idx}
                className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-zinc-50 border border-zinc-200 text-[11px] font-mono"
              >
                <div className="flex items-center gap-2 text-zinc-700 min-w-0">
                  <Terminal className="w-3.5 h-3.5 text-blue-600 shrink-0" strokeWidth={1.75} />
                  <span className="font-semibold text-zinc-900">{item.toolName}</span>
                  <span className="text-zinc-400 truncate">{item.endpoint}</span>
                </div>
                <span className="text-emerald-700 font-medium shrink-0">{item.status}</span>
              </div>
            );
          }

          return (
            <div key={idx} className="flex items-start gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-blue-50 border border-blue-200/80 text-blue-700 flex items-center justify-center shrink-0 mt-0.5">
                <Bot className="w-4 h-4" strokeWidth={1.75} />
              </div>
              <div className="flex-1 bg-zinc-50 border border-zinc-200/90 rounded-xl rounded-tl-sm px-3.5 py-3 text-xs text-zinc-800 leading-relaxed">
                <p>{item.text}</p>
                {item.sources && (
                  <div className="mt-2.5 pt-2 border-t border-zinc-200/80 flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 mr-1">
                      Nguồn
                    </span>
                    {item.sources.map((src) => (
                      <span
                        key={src}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-zinc-200 text-[10px] font-mono text-zinc-600"
                      >
                        <FileText className="w-2.5 h-2.5 text-zinc-400" strokeWidth={1.75} />
                        {src}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {step < DEMO_CONVERSATION.length && (
          <div className="flex items-center gap-2 text-xs text-zinc-500 font-mono pl-1">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
            <span>Đang truy xuất tri thức & thực thi công cụ...</span>
          </div>
        )}
      </div>

      {/* Telemetry footer strip */}
      <div className="px-4 py-2.5 bg-zinc-50 border-t border-zinc-200 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-zinc-500 tabular-nums">
        <span>Model: gemini-3.6-flash</span>
        <span>Tokens: 412 in / 98 out · $0.00012</span>
      </div>
    </div>
  );
}

export function LandingPage({
  onLogin,
  onRegister,
  isAuthenticated = false,
  onGoToDashboard,
  onOpenDocs,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [billingCycle, setBillingCycle] = useState("MONTHLY");
  const [plans, setPlans] = useState(FALLBACK_LANDING_PLANS);

  useEffect(() => {
    const ctrl = new AbortController();
    const base = (API_BASE_URL || "").replace(/\/+$/, "");
    fetch(`${base}/api/v1/billing/plans`, { signal: ctrl.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) setPlans(data);
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, []);

  const scrollTo = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
    setMenuOpen(false);
  };

  const handleCopySnippet = () => {
    navigator.clipboard?.writeText(DEMO_SCRIPT);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-white text-zinc-950 font-sans antialiased selection:bg-blue-100 selection:text-blue-950">
      {/* Sticky Minimal Navbar */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-zinc-200/90">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <BrandMark className="w-7 h-7" />
            <span className="font-bold text-sm tracking-tight text-zinc-950">Syragent</span>
            <span className="hidden sm:inline-block text-[11px] font-mono text-zinc-500 pl-2 border-l border-zinc-200">
              AI Service Platform
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-7 text-xs font-medium text-zinc-600">
            <button
              type="button"
              onClick={() => scrollTo("features")}
              className="hover:text-zinc-950 transition-colors cursor-pointer"
            >
              Tính năng
            </button>
            <button
              type="button"
              onClick={() => scrollTo("workflow")}
              className="hover:text-zinc-950 transition-colors cursor-pointer"
            >
              Quy trình triển khai
            </button>
            <button
              type="button"
              onClick={() => scrollTo("embed")}
              className="hover:text-zinc-950 transition-colors cursor-pointer"
            >
              Tích hợp
            </button>
            <button
              type="button"
              onClick={() => scrollTo("pricing")}
              className="hover:text-zinc-950 transition-colors cursor-pointer"
            >
              Bảng giá
            </button>
            <button
              type="button"
              onClick={() => onOpenDocs?.("/docs")}
              className="hover:text-blue-600 transition-colors cursor-pointer font-semibold text-zinc-800"
            >
              Tài liệu
            </button>
          </nav>

          <div className="hidden md:flex items-center gap-2.5">
            {isAuthenticated ? (
              <button
                type="button"
                onClick={onGoToDashboard}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <span>Vào bảng quản trị</span>
                <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onLogin}
                  className="px-3.5 py-2 rounded-lg text-xs font-semibold text-zinc-700 hover:text-zinc-950 hover:bg-zinc-100 transition-colors cursor-pointer"
                >
                  Đăng nhập
                </button>
                <button
                  type="button"
                  onClick={onRegister}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <span>Tạo tài khoản</span>
                  <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} />
                </button>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Mở menu điều hướng"
            className="md:hidden p-2 rounded-lg text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100 cursor-pointer"
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Nav */}
        {menuOpen && (
          <div className="md:hidden border-t border-zinc-200 bg-white px-4 py-3 space-y-1.5">
            <button
              type="button"
              onClick={() => scrollTo("features")}
              className="block w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-zinc-700 hover:bg-zinc-100"
            >
              Tính năng
            </button>
            <button
              type="button"
              onClick={() => scrollTo("workflow")}
              className="block w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-zinc-700 hover:bg-zinc-100"
            >
              Quy trình triển khai
            </button>
            <button
              type="button"
              onClick={() => scrollTo("embed")}
              className="block w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-zinc-700 hover:bg-zinc-100"
            >
              Tích hợp
            </button>
            <button
              type="button"
              onClick={() => scrollTo("pricing")}
              className="block w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-zinc-700 hover:bg-zinc-100"
            >
              Bảng giá
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onOpenDocs?.("/docs");
              }}
              className="block w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-blue-700 hover:bg-blue-50"
            >
              Tài liệu tích hợp
            </button>
            <div className="pt-2 border-t border-zinc-100 flex flex-col gap-2">
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={onGoToDashboard}
                  className="w-full py-2.5 rounded-lg bg-zinc-950 text-white text-xs font-semibold"
                >
                  Vào bảng quản trị
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onLogin}
                    className="w-full py-2 rounded-lg border border-zinc-300 text-zinc-800 text-xs font-semibold"
                  >
                    Đăng nhập
                  </button>
                  <button
                    type="button"
                    onClick={onRegister}
                    className="w-full py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                  >
                    Tạo tài khoản miễn phí
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Hero Section — Clean Editorial Light */}
      <section className="relative border-b border-zinc-200 bg-grid-subtle">
        <div className="bg-gradient-to-b from-white/70 via-white/90 to-white">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-24 grid lg:grid-cols-12 gap-12 lg:gap-10 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-zinc-100 border border-zinc-200 text-[11px] font-mono text-zinc-700">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                <span>Multi-Tenant RAG · ReAct Tools · RBAC</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-[-0.03em] text-zinc-950 leading-[1.12]">
                Nền tảng quản trị{" "}
                <span className="text-blue-600">Trợ lý AI</span> cho từng dịch vụ doanh nghiệp.
              </h1>

              <p className="text-sm sm:text-base text-zinc-600 leading-relaxed max-w-xl">
                Chuyển hóa tài liệu PDF, Word, Excel và API nội bộ thành trợ lý tư vấn thời gian thực. Cô lập dữ liệu chặt chẽ theo từng dịch vụ, kiểm soát quyền nhân sự và hạn mức token trên một bảng điều khiển duy nhất.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                {isAuthenticated ? (
                  <button
                    type="button"
                    onClick={onGoToDashboard}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    <span>Mở bảng điều khiển</span>
                    <ArrowRight className="w-4 h-4" strokeWidth={2} />
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={onRegister}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-hairline transition-colors cursor-pointer"
                    >
                      <span>Triển khai miễn phí</span>
                      <ArrowRight className="w-4 h-4" strokeWidth={2} />
                    </button>
                    <button
                      type="button"
                      onClick={onLogin}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-white hover:bg-zinc-50 border border-zinc-300 text-zinc-800 text-sm font-semibold transition-colors cursor-pointer"
                    >
                      <span>Đăng nhập quản trị</span>
                    </button>
                  </>
                )}
              </div>

              {/* Technical Spec Strip */}
              <div className="pt-4 border-t border-zinc-200/90 grid grid-cols-3 gap-4 max-w-md">
                <div>
                  <div className="text-base font-bold text-zinc-950 font-mono tabular-nums">6 LLMs</div>
                  <div className="text-[11px] text-zinc-500 mt-0.5">Gemini, GPT, Claude, DeepSeek</div>
                </div>
                <div>
                  <div className="text-base font-bold text-zinc-950 font-mono tabular-nums">26 quyền</div>
                  <div className="text-[11px] text-zinc-500 mt-0.5">RBAC + Service Scope</div>
                </div>
                <div>
                  <div className="text-base font-bold text-zinc-950 font-mono tabular-nums">1 dòng</div>
                  <div className="text-[11px] text-zinc-500 mt-0.5">Nhúng script đa nền tảng</div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <InteractiveProductPreview />
            </div>
          </div>
        </div>
      </section>

      {/* Architectural Hairline Feature Grid */}
      <section id="features" className="max-w-6xl mx-auto px-4 sm:px-6 py-20">
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-mono font-semibold uppercase tracking-wider text-blue-600">
            Kiến trúc hệ thống
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-zinc-950 mt-2">
            Thiết kế cho vận hành doanh nghiệp thực tế
          </h2>
          <p className="text-sm text-zinc-600 mt-2.5 leading-relaxed">
            Không chỉ là khung chat đơn giản — Syragent tích hợp trọn bộ lớp lưu trữ vector cô lập, thực thi API bảo mật, phân quyền nhân sự và kiểm soát chi phí AI.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 border-t border-l border-zinc-200 rounded-xl overflow-hidden bg-white">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.code}
                className="p-6 border-r border-b border-zinc-200 hover:bg-zinc-50/70 transition-colors"
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="w-9 h-9 rounded-lg bg-zinc-50 border border-zinc-200/90 text-zinc-800 flex items-center justify-center">
                    <Icon className="w-4 h-4" strokeWidth={1.75} />
                  </div>
                  <span className="text-[11px] font-mono text-zinc-400">{feat.code}</span>
                </div>
                <h3 className="text-sm font-semibold text-zinc-950 mb-1.5">{feat.title}</h3>
                <p className="text-xs text-zinc-600 leading-relaxed">{feat.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3-Step Workflow */}
      <section id="workflow" className="border-y border-zinc-200 bg-zinc-50/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-20">
          <div className="max-w-xl mb-12">
            <p className="text-xs font-mono font-semibold uppercase tracking-wider text-blue-600">
              Quy trình 3 bước
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-zinc-950 mt-2">
              Từ tài liệu nội bộ đến trợ lý trực tuyến
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {STEPS.map((s) => (
              <div
                key={s.num}
                className="bg-white rounded-xl border border-zinc-200 p-6 shadow-hairline"
              >
                <div className="text-xs font-mono font-semibold text-blue-600 mb-3">
                  BƯỚC {s.num}
                </div>
                <h3 className="text-sm font-semibold text-zinc-950 mb-2">{s.title}</h3>
                <p className="text-xs text-zinc-600 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Embed Snippet & Final CTA */}
      <section id="embed" className="max-w-6xl mx-auto px-4 sm:px-6 py-20">
        <div className="rounded-xl border border-zinc-200 bg-white p-5 sm:p-10 grid lg:grid-cols-12 gap-8 items-center shadow-hairline overflow-hidden">
          <div className="lg:col-span-6 min-w-0 space-y-3">
            <div className="inline-flex items-center gap-1.5 text-xs font-mono text-zinc-500">
              <Globe className="w-3.5 h-3.5 text-blue-600" strokeWidth={1.75} />
              <span>Tương thích HTML, React, Next.js, WordPress</span>
            </div>
            <h2 className="text-2xl font-bold tracking-[-0.025em] text-zinc-950">
              Nhúng vào website với đúng một thẻ script
            </h2>
            <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed">
              Mỗi dịch vụ có mã định danh riêng (
              <code className="px-1.5 py-0.5 rounded bg-zinc-100 font-mono text-[11px] text-zinc-800">
                data-service
              </code>
              ) và danh sách tên miền được phép truy cập để ngăn chặn lạm dụng tài nguyên AI.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={isAuthenticated ? onGoToDashboard : onRegister}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <span>{isAuthenticated ? "Vào bảng quản trị" : "Bắt đầu khởi tạo dịch vụ"}</span>
                <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} />
              </button>
              <button
                type="button"
                onClick={() => onOpenDocs?.("/docs")}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-800 text-xs font-semibold transition-colors cursor-pointer"
              >
                <span>Xem tài liệu &amp; link AI Agent</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 min-w-0">
            <div className="rounded-xl border border-zinc-200 bg-zinc-950 text-zinc-100 overflow-hidden max-w-full">
              <div className="px-4 py-2.5 border-b border-zinc-800 flex items-center justify-between">
                <span className="text-[11px] font-mono text-zinc-400">index.html</span>
                <button
                  type="button"
                  onClick={handleCopySnippet}
                  className="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-300 hover:text-white px-2 py-1 rounded bg-zinc-800/80 hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" />
                      <span>Đã sao chép</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Sao chép</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="p-4 text-[11px] sm:text-xs font-mono text-zinc-200 overflow-x-auto leading-relaxed">
                <code>{`<!-- Đặt trước thẻ đóng </body> -->\n${DEMO_SCRIPT}`}</code>
              </pre>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Tiers Section */}
      <section id="pricing" className="border-t border-zinc-200 bg-zinc-50/70">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-20">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div className="max-w-xl">
              <p className="text-xs font-mono font-semibold uppercase tracking-wider text-blue-600">
                Bảng giá minh bạch
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-zinc-950 mt-2">
                Mở rộng hạn mức AI theo từng giai đoạn phát triển
              </h2>
              <p className="text-sm text-zinc-600 mt-2 leading-relaxed">
                Thanh toán tự động bằng chuyển khoản VietQR qua PayOS. Bắt đầu miễn phí và nâng cấp tức thì bất cứ lúc nào.
              </p>
            </div>

            <div className="inline-flex items-center p-1 rounded-xl bg-zinc-200/70 border border-zinc-200 self-start">
              <button
                type="button"
                onClick={() => setBillingCycle("MONTHLY")}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  billingCycle === "MONTHLY"
                    ? "bg-white text-zinc-950 shadow-hairline"
                    : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                Theo tháng
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle("YEARLY")}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  billingCycle === "YEARLY"
                    ? "bg-white text-zinc-950 shadow-hairline"
                    : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                <span>Theo năm</span>
                <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                  -20%
                </span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {plans.map((plan) => {
              const isYearly = billingCycle === "YEARLY";
              const price = isYearly ? plan.price_yearly_vnd : plan.price_monthly_vnd;
              return (
                <div
                  key={plan.code}
                  className={`rounded-xl border bg-white p-6 flex flex-col justify-between ${
                    plan.is_popular
                      ? "border-blue-600 ring-1 ring-blue-600/20 shadow-elevated"
                      : "border-zinc-200 shadow-hairline"
                  }`}
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-bold text-zinc-950">{plan.name}</h3>
                      {plan.is_popular && (
                        <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-semibold">
                          Phổ biến
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-zinc-500 leading-relaxed min-h-[36px]">
                      {plan.tagline}
                    </p>
                    <div className="pb-4 border-b border-zinc-100">
                      <div className="flex items-baseline gap-1">
                        <span className="text-2xl font-extrabold font-mono text-zinc-950 tabular-nums">
                          {price === 0 ? "0 ₫" : formatVnd(price)}
                        </span>
                        <span className="text-xs text-zinc-500">/{isYearly ? "năm" : "tháng"}</span>
                      </div>
                      {isYearly && price > 0 && (
                        <p className="text-[11px] text-emerald-700 font-medium mt-1">
                          ≈ {formatVnd(Math.round(price / 12))}/tháng · Tiết kiệm {plan.yearly_discount_pct}%
                        </p>
                      )}
                    </div>
                    <ul className="space-y-2">
                      {(plan.features || []).slice(0, 4).map((f) => (
                        <li key={f} className="flex items-start gap-2 text-xs text-zinc-700">
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" strokeWidth={2.5} />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={isAuthenticated ? onGoToDashboard : onRegister}
                    className={`mt-6 w-full py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      plan.is_popular
                        ? "bg-blue-600 hover:bg-blue-700 text-white"
                        : "bg-zinc-950 hover:bg-zinc-800 text-white"
                    }`}
                  >
                    {price === 0 ? "Bắt đầu miễn phí" : "Chọn gói " + plan.name}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Clean Minimal Footer */}
      <footer className="border-t border-zinc-200 bg-zinc-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
          <div className="flex items-center gap-2">
            <BrandMark className="w-5 h-5" />
            <span className="font-semibold text-zinc-800">Syragent Platform</span>
          </div>
          <p>© 2026 Syragent · FastAPI · Supabase pgvector · Multi-Tenant AI SaaS</p>
        </div>
      </footer>
    </div>
  );
}
