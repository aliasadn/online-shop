import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import client from "../api/client";
import { useCart } from "../context/CartContext";
import { formatPrice, formatNumber, emojiFor } from "../utils/format";

export default function Product() {
  const { id } = useParams();
  const { items, addItem } = useCart();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    setLoading(true);
    setNotFound(false);
    setQty(1);
    client
      .get(`/products/${id}`)
      .then((res) => setProduct(res.data))
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return <div className="skeleton-detail" />;
  }

  if (notFound || !product) {
    return (
      <div className="state-box">
        <div className="state-emoji">😕</div>
        <h2>این محصول پیدا نشد</h2>
        <Link to="/" className="btn btn-primary">
          بازگشت به فروشگاه
        </Link>
      </div>
    );
  }

  const soldOut = product.Stock === 0;
  const lowStock = product.Stock > 0 && product.Stock <= 5;
  const inCart = items.find((i) => i.id === product.Id)?.qty || 0;
  const remaining = product.Stock - inCart;

  function handleAdd() {
    addItem(product, qty);
    setQty(1);
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  }

  return (
    <>
      <nav className="breadcrumb">
        <Link to="/">فروشگاه</Link>
        <span>/</span>
        <span>{product.CategoryName}</span>
      </nav>

      <div className="detail">
        <div className={`detail-thumb thumb ${product.CategorySlug}`}>
          {product.ImageUrl ? (
            <img src={product.ImageUrl} alt={product.Name} />
          ) : (
            <span className="thumb-emoji big">
              {emojiFor(product.CategorySlug)}
            </span>
          )}
        </div>

        <div className="detail-info">
          <span className="product-cat">{product.CategoryName}</span>
          <h1>{product.Name}</h1>
          <p className="detail-desc">{product.Description}</p>

          <div className="detail-price">{formatPrice(product.Price)}</div>

          {soldOut ? (
            <div className="stock stock-out">ناموجود</div>
          ) : lowStock ? (
            <div className="stock stock-low">
              فقط {formatNumber(product.Stock)} عدد در انبار باقی مانده
            </div>
          ) : (
            <div className="stock stock-ok">موجود در انبار</div>
          )}

          {!soldOut && remaining > 0 && (
            <div className="buy-row">
              <div className="stepper">
                <button
                  onClick={() => setQty(Math.max(1, qty - 1))}
                  aria-label="کم کردن"
                >
                  −
                </button>
                <span>{formatNumber(qty)}</span>
                <button
                  onClick={() => setQty(Math.min(remaining, qty + 1))}
                  aria-label="زیاد کردن"
                >
                  +
                </button>
              </div>
              <button className="btn btn-primary btn-lg" onClick={handleAdd}>
                {added ? "✓ به سبد اضافه شد" : "افزودن به سبد خرید"}
              </button>
            </div>
          )}

          {!soldOut && remaining <= 0 && (
            <div className="alert-warn">
              تمام موجودی این کالا در سبد خرید شماست.
            </div>
          )}

          {inCart > 0 && (
            <Link to="/cart" className="cart-hint">
              {formatNumber(inCart)} عدد از این کالا در سبد شماست ← مشاهده‌ی سبد
              خرید
            </Link>
          )}
        </div>
      </div>
    </>
  );
}
