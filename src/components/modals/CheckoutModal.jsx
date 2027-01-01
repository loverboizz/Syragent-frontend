import React, { useState, useEffect, useCallback } from "react";
import QRCode from "qrcode";
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  FlaskConical,
  QrCode,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { apiRequest } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import { ModalShell } from "../ui/ModalShell";

function formatVnd(amount) {
  return `${new Intl.NumberFormat("vi-VN").format(Math.round(Number(amount || 0)))} ₫`;
}

function formatCountdown(expiresAt) {
  if (!expiresAt) return null;
  const diffSec = Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000));
  const m = Math.floor(diffSec / 60);
  const s = diffSec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function CheckoutModal({ isOpen, order: initialOrder, onClose, onPaid, onOrderUpdated }) {
  const { showToast } = useToast();
  const [order, setOrder] = useState(initialOrder);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [copiedKey, setCopiedKey] = useState("");
  const [countdown, setCountdown] = useState(() => formatCountdown(initialOrder?.expires_at));

  useEffect(() => {
    setOrder(initialOrder);
    setCountdown(formatCountdown(initialOrder?.expires_at));
  }, [initialOrder]);

  // Generate crisp local SVG/PNG DataURL QR from PayOS VietQR EMVCo string
  useEffect(() => {
    if (!isOpen || !order?.qr_code) {
      setQrDataUrl("");
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(order.qr_code, {
      width: 240,
      margin: 2,
      color: { dark: "#09090b", light: "#ffffff" },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl("");
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, order?.qr_code]);

  const checkStatus = useCallback(
    async (silent = false) => {
      if (!order?.order_code || order.status !== "PENDING") return;
      if (!silent) setSyncing(true);
      try {
        const updated = await apiRequest(`/api/v1/billing/orders/${order.order_code}/sync`, {
          method: "POST",
        });
        if (!updated) return;
        setOrder(updated);
        if (updated.status === "PAID") {
          showToast(
            `Thanh toán thành công! Gói ${updated.plan_name} và hạn mức mới đã được kích hoạt.`,
            "success"
          );
          onPaid?.(updated);
        } else if (updated.status !== "PENDING") {
          onOrderUpdated?.(updated);
        } else if (!silent) {
          showToast("Chưa ghi nhận chuyển khoản. Nếu bạn vừa chuyển, vui lòng chờ vài giây rồi kiểm tra lại.", "info");
        }
      } catch (err) {
        if (!silent) {
          showToast(err.message || "Không thể kiểm tra trạng thái đơn hàng.", "error");
        }
      } finally {
        if (!silent) setSyncing(false);
      }
    },
    [order?.order_code, order?.status, onPaid, onOrderUpdated, showToast]
  );

  // Auto-poll status every 4 seconds while PENDING (for live PayOS transfers)
  useEffect(() => {
    if (!isOpen || !order || order.status !== "PENDING") return undefined;
    const pollTimer = setInterval(() => {
      if (order.provider === "PAYOS") {
        checkStatus(true);
      }
    }, 4000);
    const clockTimer = setInterval(() => {
      setCountdown(formatCountdown(order.expires_at));
    }, 1000);
    return () => {
      clearInterval(pollTimer);
      clearInterval(clockTimer);
    };
  }, [isOpen, order, checkStatus]);

  if (!isOpen || !order) return null;

  const isPaid = order.status === "PAID";
  const isPending = order.status === "PENDING";
  const isSandbox = order.provider === "SANDBOX";
  const cycleLabel = order.billing_cycle === "YEARLY" ? "Theo năm (365 ngày)" : "Theo tháng (30 ngày)";

  const handleCopy = (val, key, msg) => {
    navigator.clipboard?.writeText(String(val));
    setCopiedKey(key);
    showToast(msg, "success");
    setTimeout(() => setCopiedKey(""), 2000);
  };

  const handleCancelOrder = async () => {
    if (!isPending) return;
    setCancelling(true);
    try {
      const updated = await apiRequest(`/api/v1/billing/orders/${order.order_code}/cancel`, {
        method: "POST",
      });
      setOrder(updated);
      onOrderUpdated?.(updated);
      showToast("Đã hủy đơn thanh toán.", "info");
    } catch (err) {
      showToast(err.message || "Không thể hủy đơn thanh toán.", "error");
    } finally {
      setCancelling(false);
    }
  };

  const handleSimulatePaid = async () => {
    setSimulating(true);
    try {
      const updated = await apiRequest(
        `/api/v1/billing/orders/${order.order_code}/simulate-paid`,
        { method: "POST" }
      );
      setOrder(updated);
      showToast(
        `[Dev Sandbox] Đã xác nhận thanh toán! Gói ${updated.plan_name} đã kích hoạt.`,
        "success"
      );
      onPaid?.(updated);
    } catch (err) {
      showToast(err.message || "Giả lập thanh toán thất bại.", "error");
    } finally {
      setSimulating(false);
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title={isPaid ? "Thanh toán thành công!" : `Thanh toán gói ${order.plan_name}`}
      subtitle={`Mã đơn #${order.order_code} · ${cycleLabel}`}
      icon={isPaid ? CheckCircle2 : CreditCard}
      maxWidth="max-w-xl"
    >
      <div className="p-5 sm:p-6 space-y-5 overflow-y-auto custom-scrollbar">
        {isPaid ? (
          <div className="py-6 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-zinc-950">
                Gói {order.plan_name} đã được kích hoạt!
              </h3>
              <p className="text-xs text-zinc-600 max-w-sm mx-auto leading-relaxed">
                Hệ thống đã tự động đồng bộ hạn mức Token và lượt gọi AI mới vào toàn bộ dịch vụ của công ty bạn.
              </p>
            </div>
            <div className="inline-flex items-center gap-3 px-4 py-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs font-mono">
              <span className="text-zinc-500">Số tiền:</span>
              <strong className="text-zinc-950">{formatVnd(order.amount_vnd)}</strong>
              <span className="text-zinc-300">|</span>
              <span className="text-zinc-500">Mã đơn:</span>
              <strong className="text-zinc-950">#{order.order_code}</strong>
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-semibold cursor-pointer"
              >
                Hoàn tất
              </button>
            </div>
          </div>
        ) : !isPending ? (
          <div className="py-6 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
              <XCircle className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-zinc-950">
              Đơn hàng #{order.order_code} đã {order.status === "EXPIRED" ? "hết hạn" : "bị hủy"}
            </h3>
            <p className="text-xs text-zinc-500">
              Bạn có thể đóng cửa sổ này và tạo một đơn thanh toán mới bất kỳ lúc nào.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-zinc-900 text-white text-xs font-semibold cursor-pointer"
            >
              Đóng
            </button>
          </div>
        ) : (
          <>
            {isSandbox && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5 leading-relaxed">
                <FlaskConical className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <strong>Chế độ Dev Sandbox (Local):</strong> Backend chưa cấu hình 3 biến{" "}
                  <code className="font-mono">PAYOS_*</code> nên đang chạy mô phỏng. Bạn có thể bấm{" "}
                  <strong>"Giả lập đã chuyển khoản"</strong> bên dưới để kiểm thử trọn luồng kích hoạt gói và đồng bộ hạn mức.
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
              {/* VietQR Box */}
              <div className="sm:col-span-5 flex flex-col items-center justify-center p-4 rounded-xl bg-zinc-50 border border-zinc-200/90 space-y-2.5">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt="Mã VietQR thanh toán PayOS"
                    className="w-44 h-44 rounded-lg border border-zinc-200 bg-white p-1.5"
                  />
                ) : (
                  <div className="w-44 h-44 rounded-lg border border-dashed border-zinc-300 bg-white flex flex-col items-center justify-center text-zinc-400 gap-1.5">
                    <QrCode className="w-8 h-8" />
                    <span className="text-[11px]">Đang tạo mã QR...</span>
                  </div>
                )}
                <div className="inline-flex items-center gap-1.5 text-[11px] font-mono text-zinc-600">
                  <Clock className="w-3.5 h-3.5 text-blue-600" />
                  <span>Còn lại: {countdown || "15:00"}</span>
                </div>
              </div>

              {/* Order Summary Details */}
              <div className="sm:col-span-7 space-y-3">
                <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/80 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-zinc-500">Gói nâng cấp</span>
                    <strong className="text-zinc-950">
                      {order.plan_name} · {order.billing_cycle === "YEARLY" ? "12 tháng" : "1 tháng"}
                    </strong>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-zinc-500">Số tiền thanh toán</span>
                    <strong className="text-base font-bold text-blue-700 font-mono tabular-nums">
                      {formatVnd(order.amount_vnd)}
                    </strong>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-200/80">
                    <span className="text-zinc-500">Nội dung CK</span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(order.description || order.order_code, "desc", "Đã sao chép nội dung chuyển khoản.")
                      }
                      className="inline-flex items-center gap-1 font-mono font-semibold text-zinc-900 hover:text-blue-700 cursor-pointer"
                    >
                      <span>{order.description || `SYR ${order.order_code}`}</span>
                      {copiedKey === "desc" ? (
                        <Check className="w-3 h-3 text-emerald-600" />
                      ) : (
                        <Copy className="w-3 h-3 text-zinc-400" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="text-[11px] text-zinc-500 flex items-start gap-2 leading-relaxed">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    Mở ứng dụng ngân hàng bất kỳ, quét mã <strong>VietQR</strong>. Gói cước và hạn mức token sẽ tự động kích hoạt sau 3–10 giây khi PayOS xác nhận chuyển khoản.
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {!isSandbox && order.checkout_url && (
                    <a
                      href={order.checkout_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                    >
                      <span>Mở trang PayOS</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}

                  {isSandbox && (
                    <button
                      type="button"
                      disabled={simulating}
                      onClick={handleSimulatePaid}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{simulating ? "Đang xác nhận..." : "Giả lập đã chuyển khoản"}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={syncing}
                    onClick={() => checkStatus(false)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-800 text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
                    <span>{syncing ? "Đang kiểm tra..." : "Kiểm tra ngay"}</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-zinc-200/80 flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={cancelling}
                onClick={handleCancelOrder}
                className="text-xs font-semibold text-rose-600 hover:text-rose-700 cursor-pointer disabled:opacity-50"
              >
                {cancelling ? "Đang hủy đơn..." : "Hủy đơn thanh toán này"}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-1.5 rounded-lg border border-zinc-200 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 cursor-pointer"
              >
                Thanh toán sau
              </button>
            </div>
          </>
        )}
      </div>
    </ModalShell>
  );
}
