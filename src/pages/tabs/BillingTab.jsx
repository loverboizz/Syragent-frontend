import React, { useState, useEffect, useCallback } from "react";
import {
  ArrowDownCircle,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Crown,
  FlaskConical,
  QrCode,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  XCircle,
  Zap,
} from "lucide-react";
import { apiRequest } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { CheckoutModal } from "../../components/modals/CheckoutModal";
import { ModalShell } from "../../components/ui/ModalShell";

const ORDER_STATUS_META = {
  PAID: { label: "Đã thanh toán", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  PENDING: { label: "Chờ thanh toán", cls: "bg-amber-50 text-amber-700 border-amber-200" },
  CANCELLED: { label: "Đã hủy", cls: "bg-zinc-100 text-zinc-600 border-zinc-200" },
  EXPIRED: { label: "Hết hạn", cls: "bg-rose-50 text-rose-700 border-rose-200" },
  FAILED: { label: "Thất bại", cls: "bg-rose-50 text-rose-700 border-rose-200" },
};

const ORDER_TYPE_LABEL = {
  UPGRADE: "Nâng cấp gói",
  RENEWAL: "Gia hạn",
  SWITCH_CYCLE: "Đổi chu kỳ",
};

function formatVnd(n) {
  return `${new Intl.NumberFormat("vi-VN").format(Math.round(Number(n || 0)))} ₫`;
}

function formatNumber(n) {
  return new Intl.NumberFormat("vi-VN").format(Math.round(Number(n || 0)));
}

function formatDate(iso) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

function formatDateTime(iso) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function BillingTab({ returnOrderCode = null, returnStatus = null, onClearReturnParams }) {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();

  const canRead = hasPermission("billing:read");
  const canManage = hasPermission("billing:manage");

  const [plans, setPlans] = useState([]);
  const [subscription, setSubscription] = useState(null);
  const [ordersData, setOrdersData] = useState({ items: [], total: 0 });
  const [billingCycle, setBillingCycle] = useState("MONTHLY");
  const [loading, setLoading] = useState(true);
  const [creatingPlan, setCreatingPlan] = useState("");
  const [activeOrder, setActiveOrder] = useState(null);
  const [showDowngradeModal, setShowDowngradeModal] = useState(false);
  const [downgrading, setDowngrading] = useState(false);

  const fetchBillingData = useCallback(
    async (silent = false) => {
      if (!canRead) {
        setLoading(false);
        return;
      }
      if (!silent) setLoading(true);
      try {
        const [plansRes, subRes, ordersRes] = await Promise.all([
          apiRequest("/api/v1/billing/plans"),
          apiRequest("/api/v1/billing/subscription"),
          apiRequest("/api/v1/billing/orders?limit=20&offset=0"),
        ]);
        setPlans(plansRes || []);
        setSubscription(subRes || null);
        setOrdersData(ordersRes || { items: [], total: 0 });
      } catch (err) {
        showToast(err.message || "Không thể tải thông tin gói cước & thanh toán.", "error");
      } finally {
        setLoading(false);
      }
    },
    [canRead, showToast]
  );

  useEffect(() => {
    fetchBillingData(false);
  }, [fetchBillingData]);

  // Automatically reconcile PayOS returnUrl / cancelUrl redirect parameters
  useEffect(() => {
    if (!returnOrderCode || !canRead) return;
    let cancelled = false;
    (async () => {
      try {
        const updated = await apiRequest(`/api/v1/billing/orders/${returnOrderCode}/sync`, {
          method: "POST",
        });
        if (cancelled) return;
        if (updated?.status === "PAID") {
          showToast(
            `Thanh toán đơn #${updated.order_code} thành công! Gói ${updated.plan_name} đã kích hoạt.`,
            "success"
          );
        } else if (String(returnStatus || "").toUpperCase() === "CANCELLED") {
          showToast(`Đơn thanh toán #${returnOrderCode} đã bị hủy.`, "info");
        } else {
          showToast(`Đơn #${returnOrderCode} đang chờ xác nhận chuyển khoản.`, "info");
          if (updated?.status === "PENDING") setActiveOrder(updated);
        }
        await fetchBillingData(true);
      } catch (err) {
        if (!cancelled) {
          showToast(err.message || "Không thể đồng bộ trạng thái đơn thanh toán.", "error");
        }
      } finally {
        if (!cancelled) onClearReturnParams?.();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [returnOrderCode, returnStatus, canRead, fetchBillingData, onClearReturnParams, showToast]);

  const handleCheckout = async (planCode, cycle = billingCycle) => {
    if (!canManage) {
      showToast("Tài khoản của bạn cần quyền billing:manage để nâng cấp hoặc gia hạn gói.", "error");
      return;
    }
    setCreatingPlan(planCode);
    try {
      const order = await apiRequest("/api/v1/billing/checkout", {
        method: "POST",
        json: { plan_code: planCode, billing_cycle: cycle },
      });
      setActiveOrder(order);
      fetchBillingData(true);
    } catch (err) {
      showToast(err.message || "Không thể khởi tạo đơn thanh toán PayOS.", "error");
    } finally {
      setCreatingPlan("");
    }
  };

  const handleDowngrade = async (immediate) => {
    setDowngrading(true);
    try {
      const updatedSub = await apiRequest("/api/v1/billing/downgrade", {
        method: "POST",
        json: { target_plan_code: "STARTER", immediate },
      });
      setSubscription(updatedSub);
      setShowDowngradeModal(false);
      showToast(
        immediate
          ? "Đã chuyển về gói miễn phí Starter và đồng bộ lại hạn mức."
          : "Đã lên lịch chuyển về gói Starter khi chu kỳ hiện tại kết thúc.",
        "success"
      );
    } catch (err) {
      showToast(err.message || "Không thể thực hiện hạ gói.", "error");
    } finally {
      setDowngrading(false);
    }
  };

  const handleCancelOrder = async (orderCode) => {
    try {
      await apiRequest(`/api/v1/billing/orders/${orderCode}/cancel`, { method: "POST" });
      showToast(`Đã hủy đơn #${orderCode}.`, "info");
      fetchBillingData(true);
    } catch (err) {
      showToast(err.message || "Không thể hủy đơn hàng.", "error");
    }
  };

  if (!canRead) {
    return (
      <div className="bg-white rounded-xl border border-zinc-200 p-8 text-center max-w-lg mx-auto">
        <ShieldAlert className="w-8 h-8 text-zinc-400 mx-auto mb-2" />
        <h3 className="text-sm font-semibold text-zinc-900">Không có quyền truy cập</h3>
        <p className="text-xs text-zinc-500 mt-1">
          Tài khoản của bạn cần quyền <code className="font-mono">billing:read</code> để xem gói cước và lịch sử thanh toán.
        </p>
      </div>
    );
  }

  const activePlanCode = subscription?.plan_code || "STARTER";
  const activePlanObj = plans.find((p) => p.code === activePlanCode);
  const currentRank = activePlanObj?.rank ?? 0;
  const tokenPct = Math.min(100, Number(subscription?.token_usage_pct || 0));
  const reqPct = Math.min(100, Number(subscription?.request_usage_pct || 0));

  return (
    <div className="space-y-6">
      {/* 1. Active Subscription Summary Card */}
      <div className="bg-white rounded-xl border border-zinc-200/90 shadow-hairline overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
              <Crown className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold text-zinc-950">
                  Gói hiện tại: {subscription?.plan_name || "Starter"}
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {subscription?.status === "EXPIRED" ? "Đã hết hạn" : "Đang hoạt động"}
                </span>
                {activePlanCode !== "STARTER" && (
                  <span className="px-2 py-0.5 rounded-full text-[10.5px] font-mono bg-zinc-100 text-zinc-700">
                    {subscription?.billing_cycle === "YEARLY" ? "Chu kỳ Năm" : "Chu kỳ Tháng"}
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-500 mt-0.5">
                {activePlanCode === "STARTER" ? (
                  "Gói miễn phí mặc định. Nâng cấp qua PayOS VietQR để mở rộng ngay hạn mức Token & Request hàng tháng."
                ) : (
                  <span className="inline-flex flex-wrap items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-zinc-400" />
                    <span>
                      Hiệu lực đến <strong>{formatDate(subscription?.current_period_end)}</strong>
                      {subscription?.days_remaining !== null &&
                        subscription?.days_remaining !== undefined &&
                        ` (còn ${subscription.days_remaining} ngày)`}
                    </span>
                    {subscription?.pending_plan_code && (
                      <span className="text-amber-700 font-medium">
                        · Đã lên lịch chuyển về {subscription.pending_plan_code} cuối kỳ
                      </span>
                    )}
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {canManage && activePlanCode !== "STARTER" && (
              <>
                <button
                  type="button"
                  disabled={Boolean(creatingPlan)}
                  onClick={() => handleCheckout(activePlanCode, subscription?.billing_cycle || "MONTHLY")}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>Gia hạn gói</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowDowngradeModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 text-xs font-semibold cursor-pointer"
                >
                  <ArrowDownCircle className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Hạ gói</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => fetchBillingData(true)}
              className="p-2 rounded-lg border border-zinc-200 text-zinc-500 hover:text-zinc-900 hover:bg-zinc-50 cursor-pointer"
              title="Làm mới dữ liệu gói cước"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {/* Synchronized Monthly Quota Progress */}
        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-5 bg-zinc-50/40">
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-semibold text-zinc-700">Hạn mức Token tháng này</span>
              <span className="font-mono text-zinc-600 tabular-nums">
                <strong className="text-zinc-950">{formatNumber(subscription?.month_tokens_used)}</strong>
                {" / "}
                {formatNumber(subscription?.monthly_token_limit)} ({subscription?.token_usage_pct || 0}%)
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-zinc-200 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  tokenPct >= 100 ? "bg-rose-600" : tokenPct >= 80 ? "bg-amber-500" : "bg-blue-600"
                }`}
                style={{ width: `${tokenPct}%` }}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-semibold text-zinc-700">Hạn mức lượt gọi AI tháng này</span>
              <span className="font-mono text-zinc-600 tabular-nums">
                <strong className="text-zinc-950">{formatNumber(subscription?.month_requests_used)}</strong>
                {" / "}
                {formatNumber(subscription?.monthly_request_limit)} ({subscription?.request_usage_pct || 0}%)
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-zinc-200 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  reqPct >= 100 ? "bg-rose-600" : reqPct >= 80 ? "bg-amber-500" : "bg-emerald-600"
                }`}
                style={{ width: `${reqPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Gateway Status Notice (Sandbox / Demo Price) */}
        {(subscription?.sandbox_mode || subscription?.demo_amount_override > 0) && (
          <div className="px-5 py-2.5 bg-amber-50/90 border-t border-amber-200/80 text-[11.5px] text-amber-900 flex items-center gap-2">
            <FlaskConical className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            {subscription?.sandbox_mode ? (
              <span>
                Đang chạy <strong>Dev Sandbox</strong> (chưa cấu hình biến <code className="font-mono">PAYOS_*</code> trên backend). Khi bấm nâng cấp, bạn có thể giả lập thanh toán ngay để test đồng bộ hạn mức.
              </span>
            ) : (
              <span>
                Đang bật chế độ <strong>Demo PayOS thật</strong>: mọi đơn VietQR chỉ thu{" "}
                <strong>{formatVnd(subscription.demo_amount_override)}</strong> để trình diễn chuyển khoản thật.
              </span>
            )}
          </div>
        )}
      </div>

      {/* 2. Tier Pricing Grid with Monthly / Yearly (-20%) Toggle */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-zinc-950">Chọn gói Tier cho doanh nghiệp</h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              Thanh toán tự động bằng chuyển khoản VietQR qua PayOS · Kích hoạt tức thì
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

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {plans.map((plan) => {
            const isCurrent = plan.code === activePlanCode;
            const isSameCycle = isCurrent && subscription?.billing_cycle === billingCycle;
            const isYearly = billingCycle === "YEARLY";
            const displayPrice = isYearly ? plan.price_yearly_vnd : plan.price_monthly_vnd;
            const perMonthEffective =
              isYearly && plan.price_yearly_vnd > 0
                ? Math.round(plan.price_yearly_vnd / 12)
                : plan.price_monthly_vnd;

            let ctaLabel = "Nâng cấp ngay";
            let ctaDisabled = !canManage || Boolean(creatingPlan);
            if (plan.code === "STARTER") {
              ctaLabel = isCurrent ? "Đang sử dụng" : "Hạ về Starter";
              ctaDisabled = isCurrent || !canManage;
            } else if (isSameCycle) {
              ctaLabel = "Gia hạn thêm";
            } else if (isCurrent) {
              ctaLabel = isYearly ? "Chuyển sang gói năm" : "Chuyển sang gói tháng";
            } else if (plan.rank < currentRank) {
              ctaLabel = "Chuyển sang gói này";
            }

            return (
              <div
                key={plan.code}
                className={`relative rounded-xl border bg-white p-5 flex flex-col justify-between transition-all ${
                  plan.is_popular
                    ? "border-blue-500 ring-1 ring-blue-500/20 shadow-elevated"
                    : isCurrent
                      ? "border-zinc-900 shadow-hairline"
                      : "border-zinc-200/90 shadow-hairline hover:border-zinc-300"
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-bold text-zinc-950">{plan.name}</h4>
                      <p className="text-[11px] text-zinc-500 mt-0.5 leading-relaxed min-h-[32px]">
                        {plan.tagline}
                      </p>
                    </div>
                    {plan.is_popular ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-semibold shrink-0">
                        <Sparkles className="w-2.5 h-2.5" />
                        Phổ biến
                      </span>
                    ) : isCurrent ? (
                      <span className="px-2 py-0.5 rounded-full bg-zinc-900 text-white text-[10px] font-semibold shrink-0">
                        Hiện tại
                      </span>
                    ) : null}
                  </div>

                  <div className="pb-4 border-b border-zinc-100">
                    <div className="flex items-baseline gap-1">
                      <span className="text-2xl font-extrabold tracking-tight text-zinc-950 font-mono tabular-nums">
                        {displayPrice === 0 ? "0 ₫" : formatVnd(displayPrice)}
                      </span>
                      <span className="text-xs text-zinc-500">
                        /{isYearly ? "năm" : "tháng"}
                      </span>
                    </div>
                    <div className="text-[11px] text-zinc-500 mt-1 min-h-[16px]">
                      {isYearly && plan.price_yearly_vnd > 0 ? (
                        <span className="text-emerald-700 font-medium">
                          Chỉ ≈ {formatVnd(perMonthEffective)}/tháng · Tiết kiệm {plan.yearly_discount_pct}%
                        </span>
                      ) : plan.price_monthly_vnd === 0 ? (
                        "Không cần thẻ hay chuyển khoản"
                      ) : (
                        "Thanh toán linh hoạt từng tháng"
                      )}
                    </div>
                  </div>

                  <ul className="space-y-2">
                    {(plan.features || []).map((feat) => (
                      <li key={feat} className="flex items-start gap-2 text-xs text-zinc-700">
                        <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" strokeWidth={2.5} />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-5">
                  <button
                    type="button"
                    disabled={ctaDisabled}
                    onClick={() => {
                      if (plan.code === "STARTER") {
                        setShowDowngradeModal(true);
                      } else {
                        handleCheckout(plan.code, billingCycle);
                      }
                    }}
                    className={`w-full py-2.5 px-3.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                      plan.is_popular
                        ? "bg-blue-600 hover:bg-blue-700 text-white"
                        : plan.code === "STARTER"
                          ? "border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-zinc-800"
                          : "bg-zinc-950 hover:bg-zinc-800 text-white"
                    }`}
                  >
                    {creatingPlan === plan.code ? "Đang tạo mã VietQR..." : ctaLabel}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Payment Orders & Invoice History Table */}
      <div className="bg-white rounded-xl border border-zinc-200/90 shadow-hairline overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-200/80 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-blue-600" />
            <div>
              <h3 className="text-sm font-semibold text-zinc-950">Lịch sử giao dịch &amp; Hóa đơn</h3>
              <p className="text-[11px] text-zinc-500">
                Theo dõi các đơn thanh toán VietQR PayOS và trạng thái kích hoạt gói
              </p>
            </div>
          </div>
          <span className="text-[11px] font-mono text-zinc-500">
            {ordersData.total} giao dịch
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-zinc-50/80 border-b border-zinc-200/80 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                <th className="py-3 px-4">Mã đơn</th>
                <th className="py-3 px-4">Gói &amp; Chu kỳ</th>
                <th className="py-3 px-4">Số tiền</th>
                <th className="py-3 px-4">Trạng thái</th>
                <th className="py-3 px-4">Thời gian</th>
                <th className="py-3 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-xs">
              {ordersData.items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-zinc-400">
                    Chưa có giao dịch thanh toán nào. Chọn một gói Tier phía trên để bắt đầu.
                  </td>
                </tr>
              ) : (
                ordersData.items.map((ord) => {
                  const st = ORDER_STATUS_META[ord.status] || ORDER_STATUS_META.PENDING;
                  return (
                    <tr key={ord.id} className="hover:bg-zinc-50/60 transition-colors">
                      <td className="py-3 px-4 font-mono font-semibold text-zinc-900">
                        #{ord.order_code}
                        <div className="text-[10px] font-normal text-zinc-400 mt-0.5">
                          {ord.provider === "SANDBOX" ? "Dev Sandbox" : "PayOS VietQR"}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-zinc-900">
                          {ord.plan_name} · {ord.billing_cycle === "YEARLY" ? "Năm" : "Tháng"}
                        </div>
                        <div className="text-[11px] text-zinc-500">
                          {ORDER_TYPE_LABEL[ord.order_type] || ord.order_type}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono font-semibold text-zinc-900 tabular-nums">
                        {formatVnd(ord.amount_vnd)}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${st.cls}`}
                        >
                          {ord.status === "PAID" ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : ord.status === "PENDING" ? (
                            <Clock className="w-3 h-3" />
                          ) : (
                            <XCircle className="w-3 h-3" />
                          )}
                          <span>{st.label}</span>
                        </span>
                      </td>
                      <td className="py-3 px-4 text-zinc-600 tabular-nums">
                        {formatDateTime(ord.paid_at || ord.created_at)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {ord.status === "PENDING" ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setActiveOrder(ord)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold cursor-pointer"
                            >
                              <QrCode className="w-3 h-3" />
                              <span>Quét QR</span>
                            </button>
                            {canManage && (
                              <button
                                type="button"
                                onClick={() => handleCancelOrder(ord.order_code)}
                                className="px-2 py-1 rounded-lg border border-zinc-200 text-zinc-600 hover:text-rose-600 hover:border-rose-200 text-[11px] font-medium cursor-pointer"
                              >
                                Hủy
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-zinc-400 font-mono">
                            {ord.provider_reference ? ord.provider_reference.slice(0, 14) : "—"}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* PayOS VietQR Checkout Modal */}
      <CheckoutModal
        isOpen={Boolean(activeOrder)}
        order={activeOrder}
        onClose={() => setActiveOrder(null)}
        onPaid={() => fetchBillingData(true)}
        onOrderUpdated={() => fetchBillingData(true)}
      />

      {/* Downgrade to Starter Confirmation Modal */}
      <ModalShell
        isOpen={showDowngradeModal}
        onClose={() => !downgrading && setShowDowngradeModal(false)}
        title="Hạ về gói miễn phí Starter?"
        subtitle="Gói Starter có hạn mức 1.000.000 token và 5.000 lượt gọi AI mỗi tháng."
        icon={ArrowDownCircle}
        maxWidth="max-w-md"
      >
        <div className="p-5 space-y-4">
          <p className="text-xs text-zinc-600 leading-relaxed bg-zinc-50 p-3.5 rounded-lg border border-zinc-200/80">
            Bạn có thể chọn <strong>hạ vào cuối chu kỳ</strong> (giữ nguyên quyền lợi gói{" "}
            <strong>{subscription?.plan_name}</strong> đến hết ngày{" "}
            <strong>{formatDate(subscription?.current_period_end)}</strong>) hoặc{" "}
            <strong>chuyển ngay về Starter</strong>.
          </p>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2">
            <button
              type="button"
              disabled={downgrading}
              onClick={() => setShowDowngradeModal(false)}
              className="px-3.5 py-2 rounded-lg border border-zinc-200 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 cursor-pointer"
            >
              Đóng
            </button>
            <button
              type="button"
              disabled={downgrading}
              onClick={() => handleDowngrade(false)}
              className="px-3.5 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              Hạ khi hết chu kỳ
            </button>
            <button
              type="button"
              disabled={downgrading}
              onClick={() => handleDowngrade(true)}
              className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              Hạ ngay bây giờ
            </button>
          </div>
        </div>
      </ModalShell>
    </div>
  );
}
