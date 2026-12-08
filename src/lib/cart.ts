import { useSyncExternalStore } from "react";

/** One cart line. Only ids and quantities are stored; prices and stock are always re-read from the store. */
export type CartLine = { variantId: string; quantity: number };

export const MAX_PER_ITEM = Number.MAX_SAFE_INTEGER;
const KEY = "altman-cart";
const EMPTY: CartLine[] = [];

/** Price the customer pays: the promotional price when there is one, otherwise the regular price. */
export function effectivePrice(price: number | string, promo: number | string | null | undefined) {
  return promo != null && promo !== "" ? Number(promo) : Number(price);
}

/** Adds units of a color, never going above what is in stock or the per-item limit. */
export function addLine(lines: CartLine[], variantId: string, qty: number, stock: number): CartLine[] {
  const limit = Math.min(stock, MAX_PER_ITEM);
  const current = lines.find((l) => l.variantId === variantId)?.quantity ?? 0;
  const next = Math.max(0, Math.min(limit, current + Math.trunc(qty)));
  if (next === 0) return lines.filter((l) => l.variantId !== variantId);
  if (current === 0) return [...lines, { variantId, quantity: next }];
  return lines.map((l) => (l.variantId === variantId ? { ...l, quantity: next } : l));
}

export function setLine(lines: CartLine[], variantId: string, qty: number, stock: number): CartLine[] {
  const next = Math.max(0, Math.min(stock, MAX_PER_ITEM, Math.trunc(qty)));
  if (next === 0) return lines.filter((l) => l.variantId !== variantId);
  return lines.map((l) => (l.variantId === variantId ? { ...l, quantity: next } : l));
}

export function subtotal(items: { unitPrice: number; quantity: number }[]) {
  return Math.round(items.reduce((s, i) => s + i.unitPrice * i.quantity, 0) * 100) / 100;
}

// ---- browser store (localStorage) ----
let lines: CartLine[] = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

export function normalizeCart(raw: unknown): CartLine[] {
  if (!Array.isArray(raw)) return [];
  const merged = new Map<string, number>();
  for (const value of raw) {
    if (!value || typeof value.variantId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.variantId) || !Number.isSafeInteger(value.quantity) || value.quantity <= 0) continue;
    merged.set(value.variantId, Math.min(Number.MAX_SAFE_INTEGER, (merged.get(value.variantId) ?? 0) + value.quantity));
  }
  return Array.from(merged, ([variantId, quantity]) => ({ variantId, quantity }));
}

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    lines = normalizeCart(raw);
  } catch {
    lines = EMPTY;
  }
}

function commit(next: CartLine[]) {
  lines = next;
  try { window.localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* The cart remains usable when browser storage is unavailable. */ }
  listeners.forEach((l) => l());
}

export const cart = {
  add(variantId: string, qty: number, stock: number) { load(); commit(addLine(lines, variantId, qty, stock)); },
  set(variantId: string, qty: number, stock: number) { load(); commit(setLine(lines, variantId, qty, stock)); },
  remove(variantId: string) { load(); commit(lines.filter((l) => l.variantId !== variantId)); },
  clear() { load(); commit([]); },
};

function subscribe(cb: () => void) {
  listeners.add(cb);
  const sync = (event: StorageEvent) => {
    if (event.key !== KEY) return;
    loaded = false; load(); listeners.forEach((listener) => listener());
  };
  window.addEventListener("storage", sync);
  return () => { listeners.delete(cb); window.removeEventListener("storage", sync); };
}

export function useCart(): CartLine[] {
  return useSyncExternalStore(subscribe, () => { load(); return lines; }, () => EMPTY);
}
