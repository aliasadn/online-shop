import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import client from "../../api/client";
import { formatPrice, formatNumber } from "../../utils/format";

export default function AdminProducts() {
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    client
      .get("/products/admin/list")
      .then((res) => setProducts(res.data))
      .catch(() => setError("دریافت محصولات با مشکل روبه‌رو شد."))
      .finally(() => setLoading(false));
  }, []);

  async function toggleActive(product) {
    setError("");
    try {
      const res = await client.put(`/products/${product.Id}`, {
        isActive: !product.IsActive,
      });
      setProducts(
        products.map((p) => (p.Id === product.Id ? { ...p, ...res.data } : p)),
      );
    } catch {
      setError("تغییر وضعیت محصول انجام نشد.");
    }
  }

  const visible = products.filter((p) =>
    p.Name.toLowerCase().includes(search.trim().toLowerCase()),
  );

  return (
    <>
      <div className="admin-head">
        <div>
          <h1 className="page-title" style={{ marginBottom: 4 }}>
            مدیریت محصولات
          </h1>
          <span className="order-date">
            {formatNumber(products.length)} محصول
          </span>
        </div>
        <Link to="/admin/products/new" className="btn btn-primary">
          + محصول جدید
        </Link>
      </div>

      <input
        className="search admin-search"
        type="search"
        placeholder="جستجو در محصولات..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      {error && <div className="alert">{error}</div>}

      {loading ? (
        <div className="skeleton-detail" />
      ) : visible.length === 0 ? (
        <div className="state-box">
          <div className="state-emoji">📦</div>
          <h2>محصولی پیدا نشد</h2>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>محصول</th>
                <th>دسته</th>
                <th>قیمت</th>
                <th>موجودی</th>
                <th>وضعیت</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {visible.map((p) => (
                <tr key={p.Id} className={p.IsActive ? "" : "row-muted"}>
                  <td className="cell-name">{p.Name}</td>
                  <td>{p.CategoryName}</td>
                  <td>{formatPrice(p.Price)}</td>
                  <td>
                    <span
                      className={
                        p.Stock === 0
                          ? "stock-pill out"
                          : p.Stock <= 5
                            ? "stock-pill low"
                            : "stock-pill"
                      }
                    >
                      {formatNumber(p.Stock)}
                    </span>
                  </td>
                  <td>
                    <span
                      className={
                        p.IsActive ? "status status-ok" : "status status-danger"
                      }
                    >
                      {p.IsActive ? "نمایش داده می‌شود" : "مخفی"}
                    </span>
                  </td>
                  <td>
                    <div className="row-actions">
                      <Link
                        to={`/admin/products/${p.Id}`}
                        className="btn btn-ghost btn-sm"
                      >
                        ویرایش
                      </Link>
                      {p.IsActive ? (
                        <button
                          className="btn btn-outline-danger btn-sm"
                          onClick={() => toggleActive(p)}
                        >
                          مخفی کردن
                        </button>
                      ) : (
                        <button
                          className="btn btn-primary btn-sm"
                          onClick={() => toggleActive(p)}
                        >
                          نمایش
                        </button>
                      )}
                    </div>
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
