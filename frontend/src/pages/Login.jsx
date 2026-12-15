import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import client from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from || "/";

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await client.post("/auth/login", { email, password });
      login(res.data.token, res.data.user);
      navigate(from, { replace: true });
    } catch (err) {
      if (err.response?.data?.code === "EMAIL_NOT_VERIFIED") {
        try {
          await client.post("/auth/resend-code", { email });
        } catch {
          // اگه ارسال نشد، کاربر تو صفحه‌ی بعد می‌تونه دوباره بخواد
        }
        navigate("/verify", { state: { email } });
        return;
      }
      setError(
        err.response?.status === 401
          ? "ایمیل یا رمز عبور اشتباه است."
          : "مشکلی پیش آمد. دوباره تلاش کنید.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-card">
      <h1>ورود به حساب</h1>
      <p className="subtitle">برای ادامه‌ی خرید وارد شوید.</p>

      <form onSubmit={handleSubmit}>
        <label>ایمیل</label>
        <input
          type="email"
          dir="ltr"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        <label>رمز عبور</label>
        <input
          type="password"
          dir="ltr"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        {error && <div className="alert">{error}</div>}

        <button
          className="btn btn-primary btn-lg"
          type="submit"
          disabled={loading}
        >
          {loading ? "در حال ورود..." : "ورود"}
        </button>
      </form>

      <p className="switch">
        حساب ندارید؟ <Link to="/register">ثبت‌نام کنید</Link>
      </p>
    </div>
  );
}
