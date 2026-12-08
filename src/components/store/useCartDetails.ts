import { useQuery } from "@tanstack/react-query";
import { subtotal, useCart } from "@/lib/cart";
import { getCartItems, type CartItemData } from "@/lib/store.functions";

/** Joins saved cart lines with live product data; lines whose product vanished are dropped. */
export function useCartDetails() {
  const lines = useCart();
  const ids = lines.map((l) => l.variantId);
  const q = useQuery({
    queryKey: ["cart-items", [...ids].sort()],
    queryFn: () => getCartItems({ data: { ids } }),
    enabled: ids.length > 0,
  });
  const items = lines
    .map((l) => {
      const d = q.data?.find((x) => x.variantId === l.variantId);
      return d ? { ...d, quantity: l.quantity } : null;
    })
    .filter(Boolean) as (CartItemData & { quantity: number })[];
  const missing = !q.isLoading ? lines.filter((line) => !items.some((item) => item.variantId === line.variantId)) : [];
  const problems = items.filter((i) => !i.available || i.stock < i.quantity);
  return { lines, items, problems, missing, error: q.error, refresh: q.refetch, loading: ids.length > 0 && q.isFetching, total: subtotal(items) };
}

