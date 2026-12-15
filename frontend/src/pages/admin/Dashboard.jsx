import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import client from "../../api/client";
import { formatPrice, formatNumber } from "../../utils/format";

function shortDay(dateStr) {
  return new Date(`${dateStr}T12:00:00`).toLocaleDateString("fa-IR", {
    day: "numeric",
    month: "short",
  });
}

function Kpi({ to, icon, label, value, attention }) {
  const content = (
    <>
      <span className="kpi-icon">{icon}</span>
      <span className="kpi-label">{label}</span>
      <span className="kpi-value">{value}</span>
    </>
  );
  const cls = attention ? "kpi attention" : "kpi";
  return to ? (
    <Link to={to} className={cls}>
      {content}
    </Link>
  ) : (
    <div className={cls}>{content}</div>
  );
}

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    client
      .get("/admin/stats")
      .then((res) => setStats(res.data))
      .catch(() => setError("دریافت آمار با مشکل روبه‌رو شد."));
  }, []);

  if (error) return <div className="alert">{error}</div>;
  if (!stats) return <div className="skeleton-detail" />;

  const max = Math.max(...stats.daily.map((d) => d.revenue), 1);

  return (
    <>
      <h1 className="page-title">داشبورد</h1>

      <div className="kpi-grid">
        <Kpi icon="💰" label="درآمد کل" value={formatPrice(stats.revenue)} />
        <Kpi
          to="/admin/orders?status=paid"
          icon="📬"
          label="منتظر پردازش (پرداخت‌شده)"
          value={formatNumber(stats.paidOrders)}
          attention={stats.paidOrders > 0}
        />
        <Kpi
          to="/admin/orders?status=pending"
          icon="⏳"
          label="در انتظار پرداخت"
          value={formatNumber(stats.pendingOrders)}
        />
        <Kpi
          to="/admin/orders"
          icon="📦"
          label="کل سفارش‌ها"
          value={formatNumber(stats.totalOrders)}
        />
        <Kpi
          to="/admin/products"
          icon="⚠️"
          label="کالاهای کم‌موجودی"
          value={formatNumber(stats.lowStock)}
          attention={stats.lowStock > 0}
        />
        <Kpi icon="👥" label="مشتریان" value={formatNumber(stats.customers)} />
      </div>

      <div className="dash-cols">
        <section className="panel">
          <h2>فروش ۷ روز اخیر (میلیون تومان)</h2>
          <div className="chart">
            {stats.daily.map((d) => {
              const height =
                d.revenue > 0
                  ? Math.max(6, Math.round((d.revenue / max) * 130))
                  : 4;
              return (
                <div
                  className="chart-col"
                  key={d.date}
                  title={formatPrice(d.revenue)}
                >
                  <span className="chart-val">
                    {d.revenue > 0
                      ? (d.revenue / 1000000).toLocaleString("fa-IR", {
                          maximumFractionDigits: 1,
                        })
                      : ""}
                  </span>
                  <div
                    className="chart-bar"
                    style={{ height: `${height}px` }}
                  />
                  <span className="chart-day">{shortDay(d.date)}</span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="panel">
          <h2>پرفروش‌ترین محصولات</h2>
          {stats.topProducts.length === 0 ? (
            <p className="hint">هنوز فروشی ثبت نشده است.</p>
          ) : (
            <ol className="top-list">
              {stats.topProducts.map((p, i) => (
                <li key={p.name}>
                  <span className="top-rank">{formatNumber(i + 1)}</span>
                  <span className="top-name">{p.name}</span>
                  <span className="top-sold">{formatNumber(p.sold)} عدد</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </>
  );
}
