import { useState } from "react";
import { Link } from "react-router-dom";
import { formatPrice, formatNumber, emojiFor } from "../utils/format";
import { useCart } from "../context/CartContext";

export default function ProductCard({ product }) {
  const { addItem } = useCart();
  const [added, setAdded] = useState(false);

  const soldOut = product.Stock === 0;
  const lowStock = product.Stock > 0 && product.Stock <= 5;

  function handleAdd() {
    addItem(product, 1);
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  }

  return (
    <div className="product-card">
      <Link to={`/products/${product.Id}`} className="product-link">
        <div className={`thumb ${product.CategorySlug}`}>
          {product.ImageUrl ? (
            <img src={product.ImageUrl} alt={product.Name} />
          ) : (
            <span className="thumb-emoji">
              {emojiFor(product.CategorySlug)}
            </span>
          )}
          {soldOut && <span className="badge badge-soldout">ناموجود</span>}
        </div>

        <div className="product-body">
          <span className="product-cat">{product.CategoryName}</span>
          <h3>{product.Name}</h3>
        </div>
      </Link>

      <div className="product-bottom">
        <div className="price-col">
          <span className="product-price">{formatPrice(product.Price)}</span>
          {lowStock && (
            <span className="low-stock">
              فقط {formatNumber(product.Stock)} عدد
            </span>
          )}
        </div>
        <button
          className={added ? "btn-add added" : "btn-add"}
          onClick={handleAdd}
          disabled={soldOut}
          aria-label="افزودن به سبد خرید"
        >
          {added ? "✓" : "+"}
        </button>
      </div>
    </div>
  );
}
