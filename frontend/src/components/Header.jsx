import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { formatNumber } from "../utils/format";

export default function Header() {
  const { user, logout } = useAuth();
  const { totalCount } = useCart();

  return (
    <header className="header">
      <div className="container header-inner">
        <Link to="/" className="logo">
          <span className="logo-mark">ت</span>
          تک‌شاپ
        </Link>

        <nav className="nav">
          <Link to="/cart" className="cart-link" aria-label="سبد خرید">
            🛒
            {totalCount > 0 && (
              <span className="cart-badge">{formatNumber(totalCount)}</span>
            )}
          </Link>

          {user ? (
            <>
              {user.role === "admin" && (
                <Link to="/admin/products" className="btn btn-ghost">
                  مدیریت
                </Link>
              )}
              <Link to="/orders" className="btn btn-ghost">
                سفارش‌های من
              </Link>
              <span className="hello">سلام، {user.name}</span>
              <button className="btn btn-ghost" onClick={logout}>
                خروج
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost">
                ورود
              </Link>
              <Link to="/register" className="btn btn-primary">
                ثبت‌نام
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
