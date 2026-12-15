import { useEffect, useState } from "react";
import {
  Link,
  useLocation,
  useParams,
  useSearchParams,
} from "react-router-dom";
import client from "../api/client";
import StatusBadge from "../components/StatusBadge";
import { formatPrice, formatNumber, formatDate } from "../utils/format";

export default function OrderDetail() {
  const { id } = useParams();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const justPlaced = location.state?.justPlaced;
  const paymentResult = searchParams.get("payment");

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [paying, setPaying] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    setLoading(true);
    client
      .get(`/orders/${id}`)
      .then((res) => setOrder(res.data))
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [id]);

  async function handlePay() {
    setActionError("");
    setPaying(true);
    try {
      const res = await client.post("/payments/start", { orderId: order.Id });
      window.location.href = res.data.url;
    } catch {
      setActionError("اتصال به درگاه پرداخت برقرار نشد. دوباره تلاش کنید.");
      setPaying(false);
    }
  }

  async function handleCancel() {
    setActionError("");
    try {
      await client.post(`/orders/${order.Id}/cancel`);
      setOrder({ ...order, Status: "cancelled" });
      setConfirmCancel(false);
    } catch {
      setActionError("لغو سفارش انجام نشد. شاید قبلاً پرداخت یا لغو شده باشد.");
    }
  }

  if (loading) return <div className="skeleton-detail" />;

  if (notFound || !order) {
    return (
      <div className="state-box">
        <div className="state-emoji">😕</div>
        <h2>این سفارش پیدا نشد</h2>
        <Link to="/orders" className="btn btn-primary">
          سفارش‌های من
        </Link>
      </div>
    );
  }

  const isPending = order.Status === "pending";

  return (
    <>
      {paymentResult === "success" && (
        <div className="banner banner-ok">
          <div className="banner-emoji">✅</div>
          <div>
            <h2>پرداخت با موفقیت انجام شد</h2>
            <p>سفارش شما ثبت و پرداخت شد. به‌زودی آماده‌ی ارسال می‌شود.</p>
          </div>
        </div>
      )}

      {paymentResult === "failed" && (
        <div className="banner banner-danger">
          <div className="banner-emoji">❌</div>
          <div>
            <h2>پرداخت انجام نشد</h2>
            <p>پرداخت ناموفق بود یا لغو شد. می‌توانید دوباره تلاش کنید.</p>
          </div>
        </div>
      )}

      {paymentResult === "expired" && (
        <div className="banner banner-warn">
          <div className="banner-emoji">⌛</div>
          <div>
            <h2>مهلت پرداخت این سفارش تمام شده است</h2>
            <p>لطفاً سفارش جدیدی ثبت کنید.</p>
          </div>
        </div>
      )}

      {justPlaced && !paymentResult && (
        <div className="banner banner-ok">
          <div className="banner-emoji">🎉</div>
          <div>
            <h2>سفارش شما ثبت شد</h2>
            <p>
              برای نهایی شدن، پرداخت را انجام دهید. سفارش تا ۳۰ دقیقه برای شما
              نگه داشته می‌شود.
            </p>
          </div>
        </div>
      )}

      <nav className="breadcrumb">
        <Link to="/orders">سفارش‌های من</Link>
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
                <Link to={`/products/${item.ProductId}`} className="cart-name">
                  {item.ProductName}
                </Link>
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
          <h2>اطلاعات تحویل</h2>
          <div className="info-block">
            <span>گیرنده</span>
            <strong>{order.FullName}</strong>
          </div>
          <div className="info-block">
            <span>موبایل</span>
            <strong dir="ltr">{order.Phone}</strong>
          </div>
          <div className="info-block">
            <span>آدرس</span>
            <strong>{order.Address}</strong>
          </div>
          {order.PaymentRefId && (
            <div className="info-block">
              <span>کد پیگیری پرداخت</span>
              <strong dir="ltr">{order.PaymentRefId}</strong>
            </div>
          )}
          <div className="summary-row total">
            <span>مبلغ کل</span>
            <span>{formatPrice(order.TotalPrice)}</span>
          </div>

          {isPending && (
            <div className="pay-box">
              <button
                className="btn btn-primary btn-lg"
                onClick={handlePay}
                disabled={paying}
              >
                {paying ? "در حال انتقال به درگاه..." : "💳 پرداخت آنلاین"}
              </button>

              {confirmCancel ? (
                <div className="confirm-row">
                  <button
                    className="btn btn-outline-danger"
                    onClick={handleCancel}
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
              ) : (
                <button
                  className="btn btn-outline-danger"
                  onClick={() => setConfirmCancel(true)}
                >
                  لغو سفارش
                </button>
              )}

              {actionError && <div className="alert">{actionError}</div>}
              <p className="hint">
                سفارش تا ۳۰ دقیقه بعد از ثبت برای پرداخت نگه داشته می‌شود، بعد
                خودکار لغو می‌شود.
              </p>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
