import { Link } from "react-router-dom";
import { formatPrice, formatNumber, emojiFor } from "../utils/format";

export default function ProductCard({ product }) {
  const soldOut = product.Stock === 0;
  const lowStock = product.Stock > 0 && product.Stock <= 5;

  return (
    <Link to={`/products/${product.Id}`} className="product-card">
      <div className={`thumb ${product.CategorySlug}`}>
        {product.ImageUrl ? (
          <img src={product.ImageUrl} alt={product.Name} />
        ) : (
          <span className="thumb-emoji">{emojiFor(product.CategorySlug)}</span>
        )}
        {soldOut && <span className="badge badge-soldout">ناموجود</span>}
      </div>

      <div className="product-body">
        <span className="product-cat">{product.CategoryName}</span>
        <h3>{product.Name}</h3>
        <div className="product-footer">
          <span className="product-price">{formatPrice(product.Price)}</span>
          {lowStock && (
            <span className="low-stock">
              فقط {formatNumber(product.Stock)} عدد
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
