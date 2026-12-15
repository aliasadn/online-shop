import { createContext, useContext, useEffect, useState } from "react";

const CartContext = createContext(null);

function loadCart() {
  try {
    const data = JSON.parse(localStorage.getItem("cart"));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(loadCart);

  useEffect(() => {
    localStorage.setItem("cart", JSON.stringify(items));
  }, [items]);

  function addItem(product, qty = 1) {
    if (product.Stock <= 0) return;
    setItems((prev) => {
      const existing = prev.find((i) => i.id === product.Id);
      if (existing) {
        return prev.map((i) =>
          i.id === product.Id
            ? {
                ...i,
                stock: product.Stock,
                qty: Math.min(i.qty + qty, product.Stock),
              }
            : i,
        );
      }
      return [
        ...prev,
        {
          id: product.Id,
          name: product.Name,
          price: Number(product.Price),
          stock: product.Stock,
          categorySlug: product.CategorySlug,
          imageUrl: product.ImageUrl,
          qty: Math.min(qty, product.Stock),
        },
      ];
    });
  }

  function setQty(id, qty) {
    setItems((prev) =>
      prev.map((i) =>
        i.id === id ? { ...i, qty: Math.max(1, Math.min(qty, i.stock)) } : i,
      ),
    );
  }

  function removeItem(id) {
    setItems((prev) => prev.filter((i) => i.id !== id));
  }

  function clearCart() {
    setItems([]);
  }

  // قیمت و موجودی تازه از سرور رو روی سبد اعمال می‌کنه
  function syncItems(fresh) {
    const byId = new Map(fresh.map((p) => [p.Id, p]));
    const next = items
      .filter((i) => byId.has(i.id) && byId.get(i.id).Stock > 0)
      .map((i) => {
        const p = byId.get(i.id);
        return {
          ...i,
          name: p.Name,
          price: Number(p.Price),
          stock: p.Stock,
          imageUrl: p.ImageUrl,
          categorySlug: p.CategorySlug,
          qty: Math.min(i.qty, p.Stock),
        };
      });
    const changed = JSON.stringify(next) !== JSON.stringify(items);
    if (changed) setItems(next);
    return changed;
  }

  const totalCount = items.reduce((sum, i) => sum + i.qty, 0);
  const totalPrice = items.reduce((sum, i) => sum + i.qty * i.price, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        addItem,
        setQty,
        removeItem,
        clearCart,
        syncItems,
        totalCount,
        totalPrice,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}
