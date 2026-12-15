import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import client from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { formatPrice, formatNumber, toEnglishDigits } from "../utils/format";

export default function Checkout() {
  const { user } = useAuth();
  const { items, syncItems, clearCart, totalCount, totalPrice } = useCart();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(user?.name || "");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const [placed, setPlaced] = useState(false);

  // قبل از پرداخت، قیمت و موجودی رو از سرور چک می‌کنیم
  useEffect(() => {
    if (items.length === 0) return;
    client
      .post("/products/lookup", { ids: items.map((i) => i.id) })
      .then((res) => {
        if (syncItems(res.data)) {
          setNotice(
            "قیمت یا موجودی بعضی کالاها تغییر کرده بود و سبد شما به‌روزرسانی شد.",
          );
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (placed) return null;
  if (items.length === 0) return <Navigate to="/cart" replace />;

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    const cleanPhone = toEnglishDigits(phone).replace(/[\s-]/g, "");
    if (fullName.trim().length < 2) {
      return setError("نام و نام خانوادگی را وارد کنید.");
    }
    if (!/^09\d{9}$/.test(cleanPhone)) {
      return setError("شماره موبایل باید با ۰۹ شروع شود و ۱۱ رقم باشد.");
    }
    if (address.trim().length < 10) {
      return setError("آدرس را کامل‌تر وارد کنید.");
    }

    setLoading(true);
    try {
      const res = await client.post("/orders", {
        fullName,
        phone: cleanPhone,
        address,
        items: items.map((i) => ({ productId: i.id, qty: i.qty })),
      });
      setPlaced(true);
      clearCart();
      navigate(`/orders/${res.data.id}`, { state: { justPlaced: true } });
    } catch (err) {
      const status = err.response?.status;
      if (status === 409) {
        setError(
          "موجودی بعضی کالاها تغییر کرده است. سبد شما به‌روزرسانی شد، لطفاً دوباره بررسی کنید.",
        );
        try {
          const r = await client.post("/products/lookup", {
            ids: items.map((i) => i.id),
          });
          syncItems(r.data);
        } catch {
          // مهم نیست
        }
      } else if (status === 400) {
        setError("اطلاعات واردشده معتبر نیست. دوباره بررسی کنید.");
      } else if (status !== 401) {
        setError("ثبت سفارش با مشکل روبه‌رو شد. دوباره تلاش کنید.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <h1 className="page-title">تکمیل سفارش</h1>

      {notice && <div className="alert-warn">{notice}</div>}

      <div className="cart-layout">
        <form className="form-card" onSubmit={handleSubmit}>
          <h2>اطلاعات تحویل</h2>

          <label>نام و نام خانوادگی گیرنده</label>
          <input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
          />

          <label>شماره موبایل</label>
          <input
            dir="ltr"
            inputMode="numeric"
            placeholder="09123456789"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            required
          />

          <label>آدرس کامل</label>
          <textarea
            rows={4}
            placeholder="استان، شهر، خیابان، پلاک، واحد و کد پستی"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            required
          />

          {error && <div className="alert">{error}</div>}

          <button
            className="btn btn-primary btn-lg"
            type="submit"
            disabled={loading}
          >
            {loading ? "در حال ثبت سفارش..." : "ثبت نهایی سفارش"}
          </button>
        </form>

        <aside className="summary">
          <h2>سفارش شما</h2>
          <div className="mini-list">
            {items.map((i) => (
              <div className="mini-item" key={i.id}>
                <span>
                  {i.name} <small>× {formatNumber(i.qty)}</small>
                </span>
                <span>{formatPrice(i.price * i.qty)}</span>
              </div>
            ))}
          </div>
          <div className="summary-row">
            <span>تعداد کالا</span>
            <span>{formatNumber(totalCount)}</span>
          </div>
          <div className="summary-row total">
            <span>مبلغ قابل پرداخت</span>
            <span>{formatPrice(totalPrice)}</span>
          </div>
          <p className="hint">قیمت نهایی هنگام ثبت از سرور محاسبه می‌شود.</p>
        </aside>
      </div>
    </>
  );
}
