import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import client from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function Register() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await client.post("/auth/register", { name, email, password });
      // بعد از ثبت‌نام، خودکار وارد می‌شیم
      const res = await client.post("/auth/login", { email, password });
      login(res.data.token, res.data.user);
      navigate("/");
    } catch (err) {
      const status = err.response?.status;
      if (status === 409) setError("این ایمیل قبلاً ثبت شده است.");
      else if (status === 400)
        setError("اطلاعات نامعتبر است. رمز عبور باید حداقل ۶ کاراکتر باشد.");
      else setError("مشکلی پیش آمد. دوباره تلاش کنید.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-card">
      <h1>ساخت حساب کاربری</h1>
      <p className="subtitle">در کمتر از یک دقیقه ثبت‌نام کنید.</p>

      <form onSubmit={handleSubmit}>
        <label>نام</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />

        <label>ایمیل</label>
        <input
          type="email"
          dir="ltr"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        <label>رمز عبور (حداقل ۶ کاراکتر)</label>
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
          {loading ? "در حال ساخت حساب..." : "ثبت‌نام"}
        </button>
      </form>

      <p className="switch">
        قبلاً ثبت‌نام کرده‌اید؟ <Link to="/login">وارد شوید</Link>
      </p>
    </div>
  );
}
