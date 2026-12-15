import { NavLink, Outlet } from "react-router-dom";

const TABS = [
  { to: "/admin", label: "📊 داشبورد", end: true },
  { to: "/admin/orders", label: "📦 سفارش‌ها" },
  { to: "/admin/products", label: "🛍️ محصولات" },
];

export default function AdminLayout() {
  return (
    <>
      <nav className="admin-tabs">
        {TABS.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.end}
            className={({ isActive }) =>
              isActive ? "admin-tab active" : "admin-tab"
            }
          >
            {t.label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </>
  );
}
