export function formatPrice(price) {
  return Number(price).toLocaleString("fa-IR") + " تومان";
}

export function formatNumber(n) {
  return Number(n).toLocaleString("fa-IR");
}

const EMOJIS = {
  audio: "🎧",
  peripherals: "⌨️",
  power: "🔋",
};

export function emojiFor(slug) {
  return EMOJIS[slug] || "🛍️";
}

export function toEnglishDigits(str) {
  return String(str)
    .replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
    .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
}

export function formatDate(value) {
  return new Date(value).toLocaleString("fa-IR", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export const STATUS = {
  pending: { label: "در انتظار پرداخت", tone: "warn" },
  paid: { label: "پرداخت شده", tone: "ok" },
  processing: { label: "در حال آماده‌سازی", tone: "info" },
  shipped: { label: "ارسال شده", tone: "info" },
  delivered: { label: "تحویل داده شد", tone: "ok" },
  cancelled: { label: "لغو شده", tone: "danger" },
};
