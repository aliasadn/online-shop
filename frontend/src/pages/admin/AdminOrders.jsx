import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import client from "../../api/client";
import StatusBadge from "../../components/StatusBadge";
import {
  formatPrice,
  formatNumber,
  formatDate,
  toEnglishDigits,
} from "../../utils/format";

const FILTERS = [
  ["", "همه"],
  ["pending", "در انتظار پرداخت"],
  ["paid", "پرداخت شده"],
  ["processing", "در حال آماده‌سازی"],
  ["shipped", "ارسال شده"],
  ["delivered", "تحویل شده"],
  ["cancelled", "لغو شده"],
];

export default function AdminOrders() {
  const [params, setParams] = useSearchParams();
  const status = params.get("status") || "";

  const [orders, setOrders] = useState([]);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");

    client
      .get("/admin/orders", {
        params: {
          status: status || undefined,
          search: toEnglishDigits(debounced) || undefined,
        },
      })
      .then((res) => {
        if (!cancelled) setOrders(res.data);
      })
      .catch(() => {
        if (!cancelled) setError("دریافت سفارش‌ها با مشکل روبه‌رو شد.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [status, debounced]);

  function changeFilter(value) {
    setParams(value ? { status: value } : {});
  }

  return (
    <>
      <h1 className="page-title">مدیریت سفارش‌ها</h1>

      <input
        className="search admin-search"
        type="search"
        placeholder="جستجو با شماره‌ی سفارش، نام یا موبایل..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      <div className="chips">
        {FILTERS.map(([value, label]) => (
          <button
            key={value}
            className={status === value ? "chip active" : "chip"}
            onClick={() => changeFilter(value)}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <div className="alert">{error}</div>}

      {loading ? (
        <div className="skeleton-detail" />
      ) : orders.length === 0 && !error ? (
        <div className="state-box">
          <div className="state-emoji">📭</div>
          <h2>سفارشی پیدا نشد</h2>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>شماره</th>
                <th>مشتری</th>
                <th>موبایل</th>
                <th>تاریخ</th>
                <th>کالا</th>
                <th>مبلغ</th>
                <th>وضعیت</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.Id}>
                  <td>
                    <strong>{formatNumber(o.Id)}</strong>
                  </td>
                  <td>{o.FullName}</td>
                  <td dir="ltr" style={{ textAlign: "right" }}>
                    {o.Phone}
                  </td>
                  <td>{formatDate(o.CreatedAt)}</td>
                  <td>{formatNumber(o.ItemCount)}</td>
                  <td>{formatPrice(o.TotalPrice)}</td>
                  <td>
                    <StatusBadge status={o.Status} />
                  </td>
                  <td>
                    <Link
                      to={`/admin/orders/${o.Id}`}
                      className="btn btn-ghost btn-sm"
                    >
                      مشاهده
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
