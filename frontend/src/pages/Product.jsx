import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import client from "../api/client";
import { formatPrice, formatNumber, emojiFor } from "../utils/format";

export default function Product() {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    setLoading(true);
    setNotFound(false);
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

          <button className="btn btn-primary btn-lg" disabled>
            افزودن به سبد خرید
          </button>
          <p className="hint">سبد خرید رو تو مرحله‌ی بعد فعال می‌کنیم.</p>
        </div>
      </div>
    </>
  );
}
