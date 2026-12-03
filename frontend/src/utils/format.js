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
