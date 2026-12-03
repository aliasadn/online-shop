import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import client from "../api/client";

export default function Register() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await client.post("/auth/register", {
        name,
        email,
        password,
      });
      navigate("/verify", { state: { email: res.data.email } });
    } catch (err) {
      const status = err.response?.status;
      if (status === 409) setError("این ایمیل قبلاً ثبت شده است.");
      else if (status === 400)
        setError("اطلاعات نامعتبر است. رمز عبور باید حداقل ۶ کاراکتر باشد.");
      else if (status === 502)
        setError(
          "ارسال ایمیل با مشکل روبه‌رو شد. چند دقیقه بعد دوباره تلاش کنید.",
        );
      else setError("مشکلی پیش آمد. دوباره تلاش کنید.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-card">
      <h1>ساخت حساب کاربری</h1>
      <p className="subtitle">کد تأیید به ایمیل شما ارسال می‌شود.</p>

      <form onSubmit={handleSubmit}>
        <label>نام</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />

        <label>ایمیل (Gmail)</label>
        <input
          type="email"
          dir="ltr"
          placeholder="you@gmail.com"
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
          {loading ? "در حال ارسال کد..." : "ثبت‌نام"}
        </button>
      </form>

      <p className="switch">
        قبلاً ثبت‌نام کرده‌اید؟ <Link to="/login">وارد شوید</Link>
      </p>
    </div>
  );
}
