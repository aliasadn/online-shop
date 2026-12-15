import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import client from "../../api/client";
import { formatPrice, toEnglishDigits } from "../../utils/format";

export default function AdminProductForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [categories, setCategories] = useState([]);
  const [categoryId, setCategoryId] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const cats = await client.get("/categories");
        setCategories(cats.data);

        if (isEdit) {
          const res = await client.get(`/products/admin/${id}`);
          const p = res.data;
          setCategoryId(String(p.CategoryId));
          setName(p.Name);
          setDescription(p.Description || "");
          setPrice(String(p.Price));
          setStock(String(p.Stock));
          setImageUrl(p.ImageUrl || "");
        } else if (cats.data.length > 0) {
          setCategoryId(String(cats.data[0].Id));
        }
      } catch {
        setError("دریافت اطلاعات با مشکل روبه‌رو شد.");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id, isEdit]);

  const priceNumber = Number(toEnglishDigits(price).replace(/[,٬\s]/g, ""));

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    const stockNumber = Number(toEnglishDigits(stock).replace(/[,٬\s]/g, ""));

    if (name.trim().length < 2) return setError("نام محصول را وارد کنید.");
    if (!Number.isInteger(priceNumber) || priceNumber <= 0) {
      return setError("قیمت باید یک عدد صحیح بزرگ‌تر از صفر باشد (به تومان).");
    }
    if (!Number.isInteger(stockNumber) || stockNumber < 0) {
      return setError("موجودی باید یک عدد صحیح و حداقل صفر باشد.");
    }

    const body = {
      categoryId: Number(categoryId),
      name: name.trim(),
      description: description.trim(),
      price: priceNumber,
      stock: stockNumber,
      imageUrl: imageUrl.trim(),
    };

    setSaving(true);
    try {
      if (isEdit) {
        await client.put(`/products/${id}`, body);
      } else {
        await client.post("/products", body);
      }
      navigate("/admin/products");
    } catch {
      setError(
        "ذخیره‌ی محصول انجام نشد. اطلاعات را بررسی کنید و دوباره تلاش کنید.",
      );
      setSaving(false);
    }
  }

  if (loading) return <div className="skeleton-detail" />;

  return (
    <>
      <nav className="breadcrumb">
        <Link to="/admin/products">مدیریت محصولات</Link>
        <span>/</span>
        <span>{isEdit ? "ویرایش محصول" : "محصول جدید"}</span>
      </nav>

      <h1 className="page-title">
        {isEdit ? "ویرایش محصول" : "افزودن محصول جدید"}
      </h1>

      <form className="form-card admin-form" onSubmit={handleSubmit}>
        <label>نام محصول</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />

        <label>دسته‌بندی</label>
        <select
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          required
        >
          {categories.map((c) => (
            <option key={c.Id} value={c.Id}>
              {c.Name}
            </option>
          ))}
        </select>

        <label>توضیحات</label>
        <textarea
          rows={4}
          placeholder="ویژگی‌ها و مشخصات اصلی محصول را بنویسید"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />

        <div className="form-grid">
          <div>
            <label>قیمت (تومان)</label>
            <input
              dir="ltr"
              inputMode="numeric"
              placeholder="1490000"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              required
            />
            {Number.isInteger(priceNumber) && priceNumber > 0 && (
              <span className="field-hint">{formatPrice(priceNumber)}</span>
            )}
          </div>

          <div>
            <label>موجودی انبار</label>
            <input
              dir="ltr"
              inputMode="numeric"
              placeholder="25"
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              required
            />
          </div>
        </div>

        <label>آدرس عکس (اختیاری)</label>
        <input
          dir="ltr"
          placeholder="https://..."
          value={imageUrl}
          onChange={(e) => setImageUrl(e.target.value)}
        />
        <span className="field-hint">
          اگر خالی بماند، یک تصویر پیش‌فرض نمایش داده می‌شود.
        </span>

        {error && <div className="alert">{error}</div>}

        <div className="form-actions">
          <button className="btn btn-primary" type="submit" disabled={saving}>
            {saving
              ? "در حال ذخیره..."
              : isEdit
                ? "ذخیره‌ی تغییرات"
                : "افزودن محصول"}
          </button>
          <Link to="/admin/products" className="btn btn-ghost">
            انصراف
          </Link>
        </div>
      </form>
    </>
  );
}
