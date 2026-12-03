import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Header() {
  const { user, logout } = useAuth();

  return (
    <header className="header">
      <div className="container header-inner">
        <Link to="/" className="logo">
          <span className="logo-mark">ت</span>
          تک‌شاپ
        </Link>

        <nav className="nav">
          {user ? (
            <>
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
