import { useEffect, useState } from "react";
import client from "../api/client";
import ProductCard from "../components/ProductCard";

const SORT_OPTIONS = [
  { value: "newest", label: "جدیدترین" },
  { value: "cheapest", label: "ارزان‌ترین" },
  { value: "expensive", label: "گران‌ترین" },
];

export default function Home() {
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sort, setSort] = useState("newest");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    client
      .get("/categories")
      .then((res) => setCategories(res.data))
      .catch(() => {});
  }, []);

  // صبر می‌کنیم کاربر تایپ رو تموم کنه، بعد جستجو می‌کنیم
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");

    client
      .get("/products", {
        params: {
          category: category || undefined,
          search: debouncedSearch || undefined,
          sort,
        },
      })
      .then((res) => {
        if (!cancelled) setProducts(res.data);
      })
      .catch(() => {
        if (!cancelled)
          setError("دریافت محصولات با مشکل روبه‌رو شد. دوباره تلاش کنید.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [category, debouncedSearch, sort]);

  return (
    <>
      <section className="hero">
        <div>
          <h1>لوازم دیجیتال باکیفیت، با ارسال سریع</h1>
          <p>هدفون، موس، کیبورد و شارژر اصل با گارانتی معتبر و قیمت منصفانه.</p>
        </div>
        <div className="hero-emoji" aria-hidden="true">
          🎧
        </div>
      </section>

      <section className="features">
        <div className="feature">
          🚚 <span>ارسال سریع به سراسر کشور</span>
        </div>
        <div className="feature">
          🛡️ <span>ضمانت اصالت کالا</span>
        </div>
        <div className="feature">
          💬 <span>پشتیبانی هر روز هفته</span>
        </div>
      </section>

      <section className="toolbar">
        <input
          className="search"
          type="search"
          placeholder="جستجوی محصول..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="select"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </section>

      <div className="chips">
        <button
          className={category === "" ? "chip active" : "chip"}
          onClick={() => setCategory("")}
        >
          همه
        </button>
        {categories.map((c) => (
          <button
            key={c.Id}
            className={category === c.Slug ? "chip active" : "chip"}
            onClick={() => setCategory(c.Slug)}
          >
            {c.Name}
          </button>
        ))}
      </div>

      {error && <div className="alert">{error}</div>}

      {loading ? (
        <div className="grid">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="skeleton-card" />
          ))}
        </div>
      ) : products.length === 0 && !error ? (
        <div className="state-box">
          <div className="state-emoji">🔍</div>
          <h2>محصولی پیدا نشد</h2>
          <p>عبارت دیگه‌ای رو امتحان کن یا فیلترها رو بردار.</p>
        </div>
      ) : (
        <div className="grid">
          {products.map((p) => (
            <ProductCard key={p.Id} product={p} />
          ))}
        </div>
      )}
    </>
  );
}
