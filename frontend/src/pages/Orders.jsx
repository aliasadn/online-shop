import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import client from "../api/client";
import StatusBadge from "../components/StatusBadge";
import { formatPrice, formatNumber, formatDate } from "../utils/format";

export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    client
      .get("/orders")
      .then((res) => setOrders(res.data))
      .catch(() => setError("دریافت سفارش‌ها با مشکل روبه‌رو شد."))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <h1 className="page-title">سفارش‌های من</h1>

      {error && <div className="alert">{error}</div>}

      {loading ? (
        <div className="skeleton-detail" />
      ) : orders.length === 0 && !error ? (
        <div className="state-box">
          <div className="state-emoji">📦</div>
          <h2>هنوز سفارشی ثبت نکرده‌اید</h2>
          <p>اولین خریدتان را از تک‌شاپ انجام دهید.</p>
          <Link to="/" className="btn btn-primary">
            رفتن به فروشگاه
          </Link>
        </div>
      ) : (
        <div className="order-list">
          {orders.map((o) => (
            <Link to={`/orders/${o.Id}`} className="order-row" key={o.Id}>
              <div>
                <strong>سفارش شماره‌ی {formatNumber(o.Id)}</strong>
                <span className="order-date">{formatDate(o.CreatedAt)}</span>
              </div>
              <div className="order-meta">
                <span>{formatNumber(o.ItemCount)} کالا</span>
                <strong>{formatPrice(o.TotalPrice)}</strong>
              </div>
              <StatusBadge status={o.Status} />
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
