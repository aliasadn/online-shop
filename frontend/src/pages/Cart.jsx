import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import client from "../api/client";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import { formatPrice, formatNumber, emojiFor } from "../utils/format";

export default function Cart() {
  const {
    items,
    setQty,
    removeItem,
    clearCart,
    syncItems,
    totalCount,
    totalPrice,
  } = useCart();
  const { user } = useAuth();
  const [notice, setNotice] = useState("");

  // وقتی صفحه باز می‌شه، قیمت و موجودی رو از سرور چک می‌کنیم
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
    // فقط یک بار موقع باز شدن صفحه
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <h1 className="page-title">سبد خرید</h1>

      {notice && <div className="alert-warn">{notice}</div>}

      {items.length === 0 ? (
        <div className="state-box">
          <div className="state-emoji">🛒</div>
          <h2>سبد خرید شما خالی است</h2>
          <p>چند محصول به سبد اضافه کنید و برگردید.</p>
          <Link to="/" className="btn btn-primary">
            رفتن به فروشگاه
          </Link>
        </div>
      ) : (
        <div className="cart-layout">
          <div className="cart-list">
            {items.map((item) => (
              <div className="cart-item" key={item.id}>
                <Link
                  to={`/products/${item.id}`}
                  className={`cart-thumb thumb ${item.categorySlug}`}
                >
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt={item.name} />
                  ) : (
                    <span className="thumb-emoji">
                      {emojiFor(item.categorySlug)}
                    </span>
                  )}
                </Link>

                <div className="cart-info">
                  <Link to={`/products/${item.id}`} className="cart-name">
                    {item.name}
                  </Link>
                  <span className="cart-unit">{formatPrice(item.price)}</span>
                  {item.qty >= item.stock && (
                    <span className="low-stock">حداکثر موجودی</span>
                  )}
                </div>

                <div className="stepper">
                  <button
                    onClick={() => setQty(item.id, item.qty - 1)}
                    aria-label="کم کردن"
                  >
                    −
                  </button>
                  <span>{formatNumber(item.qty)}</span>
                  <button
                    onClick={() => setQty(item.id, item.qty + 1)}
                    disabled={item.qty >= item.stock}
                    aria-label="زیاد کردن"
                  >
                    +
                  </button>
                </div>

                <div className="cart-line">
                  {formatPrice(item.price * item.qty)}
                </div>

                <button
                  className="icon-btn"
                  onClick={() => removeItem(item.id)}
                  aria-label="حذف از سبد"
                >
                  🗑️
                </button>
              </div>
            ))}

            <button className="link-btn danger-link" onClick={clearCart}>
              خالی کردن سبد خرید
            </button>
          </div>

          <aside className="summary">
            <h2>خلاصه‌ی سفارش</h2>
            <div className="summary-row">
              <span>تعداد کالا</span>
              <span>{formatNumber(totalCount)}</span>
            </div>
            <div className="summary-row total">
              <span>جمع کل</span>
              <span>{formatPrice(totalPrice)}</span>
            </div>

            {!user && (
              <div className="alert-warn">
                برای ثبت سفارش ابتدا <Link to="/login">وارد شوید</Link> یا{" "}
                <Link to="/register">ثبت‌نام کنید</Link>.
              </div>
            )}

            <button className="btn btn-primary btn-lg" disabled>
              ادامه و ثبت سفارش
            </button>
            <p className="hint">ثبت سفارش رو تو مرحله‌ی بعد فعال می‌کنیم.</p>
            <p className="hint">
              قیمت نهایی هنگام ثبت سفارش دوباره از سرور بررسی می‌شود.
            </p>
          </aside>
        </div>
      )}
    </>
  );
}
