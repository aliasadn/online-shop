import { useEffect, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import client from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function VerifyEmail() {
  const location = useLocation();
  const navigate = useNavigate();
  const { login } = useAuth();
  const email = location.state?.email;

  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(60);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown(cooldown - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  if (!email) {
    return <Navigate to="/register" replace />;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);
    try {
      const res = await client.post("/auth/verify-email", { email, code });
      login(res.data.token, res.data.user);
      navigate("/");
    } catch (err) {
      const c = err.response?.data?.code;
      if (c === "WRONG") setError("کد وارد شده اشتباه است.");
      else if (c === "EXPIRED")
        setError("کد منقضی شده است. کد جدید دریافت کنید.");
      else if (c === "TOO_MANY")
        setError("تعداد تلاش‌ها زیاد بود. کد جدید دریافت کنید.");
      else setError("مشکلی پیش آمد. دوباره تلاش کنید.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    setError("");
    setInfo("");
    try {
      await client.post("/auth/resend-code", { email });
      setInfo("کد جدید ارسال شد.");
      setCooldown(60);
    } catch (err) {
      setError(
        err.response?.status === 429
          ? "لطفاً یک دقیقه صبر کنید و دوباره تلاش کنید."
          : "ارسال کد با مشکل روبه‌رو شد.",
      );
    }
  }

  return (
    <div className="auth-card">
      <div className="verify-icon">📧</div>
      <h1>تأیید ایمیل</h1>
      <p className="subtitle">
        یک کد ۶ رقمی به <strong dir="ltr">{email}</strong> ارسال شد. اگر پیدا
        نکردید، پوشه‌ی اسپم را هم نگاه کنید.
      </p>

      <form onSubmit={handleSubmit}>
        <input
          className="code-input"
          dir="ltr"
          inputMode="numeric"
          maxLength={6}
          placeholder="------"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          autoFocus
        />

        {error && <div className="alert">{error}</div>}
        {info && <div className="alert-ok">{info}</div>}

        <button
          className="btn btn-primary btn-lg"
          type="submit"
          disabled={loading || code.length !== 6}
        >
          {loading ? "در حال بررسی..." : "تأیید و ورود"}
        </button>
      </form>

      <p className="switch">
        کد نرسید؟{" "}
        {cooldown > 0 ? (
          <span>
            ارسال مجدد تا {cooldown.toLocaleString("fa-IR")} ثانیه دیگر
          </span>
        ) : (
          <button className="link-btn" onClick={handleResend}>
            ارسال دوباره‌ی کد
          </button>
        )}
      </p>
    </div>
  );
}
