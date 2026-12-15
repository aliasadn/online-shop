import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import client from "../../api/client";
import StatusBadge from "../../components/StatusBadge";
import { formatPrice, formatNumber, formatDate } from "../../utils/format";

const NEXT = {
  pending: ["cancelled"],
  paid: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

const ACTIONS = {
  processing: { label: "🛠️ شروع آماده‌سازی", cls: "btn btn-primary" },
  shipped: { label: "🚚 ثبت ارسال", cls: "btn btn-primary" },
  delivered: { label: "✅ ثبت تحویل", cls: "btn btn-primary" },
  cancelled: { label: "لغو سفارش", cls: "btn btn-outline-danger" },
};

export default function AdminOrderDetail() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    client
      .get(`/admin/orders/${id}`)
      .then((res) => setOrder(res.data))
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [id]);

  async function changeStatus(next) {
    setError("");
    setBusy(true);
    try {
      const res = await client.put(`/admin/orders/${order.Id}/status`, {
        status: next,
      });
      setOrder({ ...order, Status: res.data.status });
      setConfirmCancel(false);
    } catch (err) {
      setError(
        err.response?.status === 409
          ? "این تغییر وضعیت مجاز نیست یا سفارش قبلاً تغییر کرده است. صفحه را رفرش کنید."
          : "تغییر وضعیت انجام نشد.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <div className="skeleton-detail" />;

  if (notFound || !order) {
    return (
      <div className="state-box">
        <div className="state-emoji">😕</div>
        <h2>این سفارش پیدا نشد</h2>
        <Link to="/admin/orders" className="btn btn-primary">
          بازگشت به سفارش‌ها
        </Link>
      </div>
    );
  }

  const nextSteps = NEXT[order.Status] || [];
  const forward = nextSteps.filter((s) => s !== "cancelled");
  const canCancel = nextSteps.includes("cancelled");
  const wasPaid = order.Status === "paid" || order.Status === "processing";

  return (
    <>
      <nav className="breadcrumb">
        <Link to="/admin/orders">مدیریت سفارش‌ها</Link>
        <span>/</span>
        <span>سفارش {formatNumber(order.Id)}</span>
      </nav>

      <div className="order-head">
        <div>
          <h1 className="page-title" style={{ marginBottom: 4 }}>
            سفارش شماره‌ی {formatNumber(order.Id)}
          </h1>
          <span className="order-date">{formatDate(order.CreatedAt)}</span>
        </div>
        <StatusBadge status={order.Status} />
      </div>

      <div className="cart-layout">
        <div className="cart-list">
          {order.items.map((item) => (
            <div className="cart-item" key={item.Id}>
              <div className="cart-info">
                <span className="cart-name">{item.ProductName}</span>
                <span className="cart-unit">
                  {formatPrice(item.UnitPrice)} × {formatNumber(item.Quantity)}
                </span>
              </div>
              <div className="cart-line">
                {formatPrice(item.UnitPrice * item.Quantity)}
              </div>
            </div>
          ))}
        </div>

        <aside className="summary">
          <h2>اطلاعات مشتری</h2>
          <div className="info-block">
            <span>حساب کاربری</span>
            <strong>{order.UserName}</strong>
            <strong dir="ltr" style={{ textAlign: "right" }}>
              {order.UserEmail}
            </strong>
          </div>
          <div className="info-block">
            <span>گیرنده</span>
            <strong>{order.FullName}</strong>
          </div>
          <div className="info-block">
            <span>موبایل</span>
            <strong dir="ltr" style={{ textAlign: "right" }}>
              {order.Phone}
            </strong>
          </div>
          <div className="info-block">
            <span>آدرس</span>
            <strong>{order.Address}</strong>
          </div>
          {order.PaymentRefId && (
            <div className="info-block">
              <span>کد پیگیری پرداخت</span>
              <strong dir="ltr" style={{ textAlign: "right" }}>
                {order.PaymentRefId}
              </strong>
            </div>
          )}
          <div className="summary-row total">
            <span>مبلغ کل</span>
            <span>{formatPrice(order.TotalPrice)}</span>
          </div>

          {(forward.length > 0 || canCancel) && (
            <div className="pay-box">
              {forward.map((s) => (
                <button
                  key={s}
                  className={`${ACTIONS[s].cls} btn-lg`}
                  disabled={busy}
                  onClick={() => changeStatus(s)}
                >
                  {ACTIONS[s].label}
                </button>
              ))}

              {canCancel &&
                (confirmCancel ? (
                  <>
                    <div className="alert-warn">
                      موجودی کالاهای این سفارش به انبار برمی‌گردد.
                      {wasPaid &&
                        " مبلغ پرداخت‌شده خودکار بازگردانده نمی‌شود و باید دستی به مشتری برگردد."}
                    </div>
                    <div className="confirm-row">
                      <button
                        className="btn btn-outline-danger"
                        disabled={busy}
                        onClick={() => changeStatus("cancelled")}
                      >
                        بله، لغو شود
                      </button>
                      <button
                        className="btn btn-ghost"
                        onClick={() => setConfirmCancel(false)}
                      >
                        انصراف
                      </button>
                    </div>
                  </>
                ) : (
                  <button
                    className="btn btn-outline-danger"
                    onClick={() => setConfirmCancel(true)}
                  >
                    لغو سفارش
                  </button>
                ))}

              {error && <div className="alert">{error}</div>}
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
