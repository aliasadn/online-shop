import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import client from "../api/client";
import StatusBadge from "../components/StatusBadge";
import { formatPrice, formatNumber, formatDate } from "../utils/format";

export default function OrderDetail() {
  const { id } = useParams();
  const location = useLocation();
  const justPlaced = location.state?.justPlaced;

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    setLoading(true);
    client
      .get(`/orders/${id}`)
      .then((res) => setOrder(res.data))
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [id]);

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

  return (
    <>
      {justPlaced && (
        <div className="success-banner">
          <div className="success-emoji">🎉</div>
          <div>
            <h2>سفارش شما با موفقیت ثبت شد</h2>
            <p>
              پرداخت آنلاین در مرحله‌ی بعد اضافه می‌شود. فعلاً سفارش در وضعیت
              «در انتظار پرداخت» است.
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
          <div className="summary-row total">
            <span>مبلغ کل</span>
            <span>{formatPrice(order.TotalPrice)}</span>
          </div>
        </aside>
      </div>
    </>
  );
}
