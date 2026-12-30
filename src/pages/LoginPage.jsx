import React, { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Eye,
  EyeOff,
  Lock,
  Mail,
  User,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { BrandMark } from "../components/ui/BrandMark";

export function LoginPage({ initialRegister = false, onSwitchMode, onBack }) {
  const [isRegister, setIsRegister] = useState(initialRegister);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const { login, register } = useAuth();
  const { showToast } = useToast();

  const toggleMode = (nextRegister) => {
    setIsRegister(nextRegister);
    onSwitchMode?.(nextRegister);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      if (isRegister) {
        if (companyName.trim().length < 2) {
          showToast("Tên công ty / doanh nghiệp phải có ít nhất 2 ký tự.", "info");
          setSubmitting(false);
          return;
        }
        if (!fullName.trim()) {
          showToast("Vui lòng nhập họ và tên quản trị viên.", "info");
          setSubmitting(false);
          return;
        }
        if (password.length < 8) {
          showToast("Mật khẩu đăng ký phải có ít nhất 8 ký tự.", "info");
          setSubmitting(false);
          return;
        }
        await register({
          full_name: fullName.trim(),
          email: email.trim(),
          password,
          company_name: companyName.trim(),
        });
      } else {
        await login(email.trim(), password);
      }
    } catch (err) {
      showToast(err.message || "Xác thực thất bại. Vui lòng kiểm tra lại thông tin.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 bg-grid-subtle flex items-center justify-center p-4 sm:p-6 font-sans">
      <div className="max-w-4xl w-full bg-white rounded-xl border border-zinc-200 shadow-elevated overflow-hidden grid md:grid-cols-12">
        {/* Left Editorial Brand Column */}
        <div className="md:col-span-5 p-8 sm:p-10 bg-zinc-950 text-white flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2.5 mb-8">
              <BrandMark className="w-8 h-8" dark />
              <div>
                <div className="text-sm font-bold tracking-tight text-white">Syragent</div>
                <div className="text-[11px] font-mono text-zinc-400">AI Service Console</div>
              </div>
            </div>

            <h1 className="text-2xl font-bold tracking-[-0.025em] leading-snug text-white">
              Quản trị trợ lý AI đa dịch vụ trong một không gian thống nhất.
            </h1>
            <p className="text-xs text-zinc-400 mt-3 leading-relaxed">
              Huấn luyện tri thức RAG, kết nối API nghiệp vụ, phân quyền nhân sự và giám sát hạn mức token theo thời gian thực.
            </p>

            <ul className="mt-8 space-y-3 text-xs text-zinc-300">
              {[
                "Cô lập tri thức vector theo từng dịch vụ",
                "Phân quyền RBAC 26 mã quyền & Service Scope",
                "Đo lường token thật & kiểm soát hạn mức tháng",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <span className="w-4 h-4 rounded bg-blue-600/20 border border-blue-500/40 text-blue-400 flex items-center justify-center shrink-0 mt-0.5">
                    <Check className="w-2.5 h-2.5" strokeWidth={2.5} />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-6 mt-8 border-t border-zinc-800 text-[11px] font-mono text-zinc-500">
            © 2026 Syragent Platform · JWT & AES-256
          </div>
        </div>

        {/* Right Auth Form Column */}
        <div className="md:col-span-7 p-8 sm:p-10 bg-white flex flex-col justify-center">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-900 mb-6 transition-colors w-fit cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Quay lại trang chủ</span>
            </button>
          )}

          <div className="mb-6">
            <h2 className="text-xl font-bold tracking-[-0.02em] text-zinc-950">
              {isRegister ? "Khởi tạo không gian doanh nghiệp" : "Đăng nhập hệ thống"}
            </h2>
            <p className="text-xs text-zinc-500 mt-1">
              {isRegister
                ? "Tạo tổ chức mới cùng tài khoản quản trị viên cao nhất (Super Admin)."
                : "Sử dụng email công việc để truy cập bảng điều khiển Syragent."}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {isRegister && (
              <>
                <div>
                  <label
                    htmlFor="auth-company"
                    className="block text-xs font-semibold text-zinc-700 mb-1.5"
                  >
                    Tên doanh nghiệp / tổ chức
                  </label>
                  <div className="relative">
                    <Building2
                      className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      strokeWidth={1.75}
                    />
                    <input
                      id="auth-company"
                      type="text"
                      required
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="VD: Công ty Giải Pháp Công Nghệ ABC"
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-lg border border-zinc-300 bg-white text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 outline-none transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="auth-fullname"
                    className="block text-xs font-semibold text-zinc-700 mb-1.5"
                  >
                    Họ và tên quản trị viên
                  </label>
                  <div className="relative">
                    <User
                      className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      strokeWidth={1.75}
                    />
                    <input
                      id="auth-fullname"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="VD: Nguyễn Văn An"
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-lg border border-zinc-300 bg-white text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 outline-none transition-colors"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-semibold text-zinc-700 mb-1.5"
              >
                Email đăng nhập
              </label>
              <div className="relative">
                <Mail
                  className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.75}
                />
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@company.vn"
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-lg border border-zinc-300 bg-white text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 outline-none transition-colors"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-semibold text-zinc-700 mb-1.5"
              >
                Mật khẩu
              </label>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.75}
                />
                <input
                  id="auth-password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={isRegister ? 8 : undefined}
                  autoComplete={isRegister ? "new-password" : "current-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isRegister ? "Tối thiểu 8 ký tự" : "Nhập mật khẩu"}
                  className="w-full pl-9 pr-10 py-2.5 rounded-lg border border-zinc-300 bg-white text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-zinc-400 hover:text-zinc-700 cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" strokeWidth={1.75} />
                  ) : (
                    <Eye className="w-4 h-4" strokeWidth={1.75} />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full mt-2 py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-hairline transition-colors flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {submitting ? (
                <span>Đang xác thực...</span>
              ) : (
                <>
                  <span>{isRegister ? "Đăng ký & khởi tạo" : "Đăng nhập"}</span>
                  <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-zinc-100 text-center text-xs text-zinc-600">
            {isRegister ? (
              <span>
                Đã có tài khoản?{" "}
                <button
                  type="button"
                  onClick={() => toggleMode(false)}
                  className="text-blue-600 font-semibold hover:text-blue-700 hover:underline cursor-pointer"
                >
                  Đăng nhập ngay
                </button>
              </span>
            ) : (
              <span>
                Chưa có không gian doanh nghiệp?{" "}
                <button
                  type="button"
                  onClick={() => toggleMode(true)}
                  className="text-blue-600 font-semibold hover:text-blue-700 hover:underline cursor-pointer"
                >
                  Tạo tài khoản mới
                </button>
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
