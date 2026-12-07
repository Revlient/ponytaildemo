"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { formatPrice, priceFor, productById, shadeByCode, shadeGradient, type ShadeCode, type Texture } from "@/lib/catalog";

export type CartItem = { product: Texture; shade: ShadeCode; inches: number; qty: number };

type CartCtx = {
  items: CartItem[];
  count: number;
  open: boolean;
  setOpen: (v: boolean) => void;
  add: (i: Omit<CartItem, "qty">) => void;
  setQty: (i: CartItem, qty: number) => void;
  lastAdded: string | null;
};

const Ctx = createContext<CartCtx | null>(null);
const KEY = "mm-demo-bag-v1";
const keyOf = (i: Omit<CartItem, "qty">) => `${i.product}|${i.shade}|${i.inches}`;

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [open, setOpen] = useState(false);
  const [lastAdded, setLastAdded] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setItems(JSON.parse(raw));
    } catch {}
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(items));
    } catch {}
  }, [items]);

  const add = useCallback((i: Omit<CartItem, "qty">) => {
    setItems((prev) => {
      const k = keyOf(i);
      const found = prev.find((p) => keyOf(p) === k);
      return found ? prev.map((p) => (keyOf(p) === k ? { ...p, qty: p.qty + 1 } : p)) : [...prev, { ...i, qty: 1 }];
    });
    setLastAdded(keyOf(i));
    setOpen(true);
  }, []);

  const setQty = useCallback((i: CartItem, qty: number) => {
    setItems((prev) => (qty <= 0 ? prev.filter((p) => keyOf(p) !== keyOf(i)) : prev.map((p) => (keyOf(p) === keyOf(i) ? { ...p, qty } : p))));
  }, []);

  const value = useMemo(
    () => ({ items, count: items.reduce((n, i) => n + i.qty, 0), open, setOpen, add, setQty, lastAdded }),
    [items, open, add, setQty, lastAdded],
  );
  return (
    <Ctx.Provider value={value}>
      {children}
      <CartDrawer />
    </Ctx.Provider>
  );
}

export function useCart() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useCart outside CartProvider");
  return c;
}

function CartDrawer() {
  const { items, open, setOpen, setQty } = useCart();
  const total = items.reduce((n, i) => n + priceFor(i.product, i.inches) * i.qty, 0);
  const [note, setNote] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  return (
    <div className={`drawer ${open ? "is-open" : ""}`} aria-hidden={!open}>
      <button className="drawer-scrim" aria-label="Close bag" tabIndex={open ? 0 : -1} onClick={() => setOpen(false)} />
      <aside className="drawer-panel" role="dialog" aria-label="Your bag">
        <header className="drawer-head">
          <h2>Your bag</h2>
          <button className="icon-btn" onClick={() => setOpen(false)} aria-label="Close" tabIndex={open ? 0 : -1}>
            <svg viewBox="0 0 24 24" width="20" height="20"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
          </button>
        </header>
        {items.length === 0 ? (
          <p className="drawer-empty">Your bag is empty. Try a ponytail on first, then add the one you love.</p>
        ) : (
          <ul className="drawer-list">
            {items.map((i) => {
              const p = productById(i.product)!;
              const s = shadeByCode(i.shade)!;
              return (
                <li key={keyOf(i)} className="drawer-item">
                  <span className="swatch" style={{ background: shadeGradient(s) }} />
                  <div className="drawer-item-text">
                    <strong>{p.name}</strong>
                    <span>{s.label} {s.name} · {i.inches}″</span>
                    <div className="qty">
                      <button tabIndex={open ? 0 : -1} onClick={() => setQty(i, i.qty - 1)} aria-label="Remove one">−</button>
                      <span>{i.qty}</span>
                      <button tabIndex={open ? 0 : -1} onClick={() => setQty(i, i.qty + 1)} aria-label="Add one">+</button>
                    </div>
                  </div>
                  <span className="price">{formatPrice(priceFor(i.product, i.inches) * i.qty)}</span>
                </li>
              );
            })}
          </ul>
        )}
        <footer className="drawer-foot">
          <div className="drawer-total"><span>Subtotal</span><strong>{formatPrice(total)}</strong></div>
          <button className="btn btn-primary btn-block" disabled={!items.length} tabIndex={open ? 0 : -1} onClick={() => setNote(true)}>
            Checkout
          </button>
          {note && <p className="drawer-note">Checkout is switched off in this demo. In the live store this hands over to Shopify or Razorpay.</p>}
        </footer>
      </aside>
    </div>
  );
}
