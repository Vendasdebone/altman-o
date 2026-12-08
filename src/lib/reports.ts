import { eachDayOfInterval, format, startOfDay } from "date-fns";
import type { Database } from "@/integrations/supabase/types";

export type OrderStatus = Database["public"]["Enums"]["order_status"];

/** Only orders confirmed as paid (or further along) count as revenue. */
export const PAID_STATUSES: readonly OrderStatus[] = ["paid", "preparing", "shipped", "delivered"];
export const isPaid = (s: OrderStatus) => PAID_STATUSES.includes(s);

export type ReportItem = {
  product_name: string;
  color_name: string;
  unit_price: number | string;
  quantity: number;
  products?: { cost: number | string | null } | null;
};
export type ReportOrder = {
  id: string;
  number: number;
  status: OrderStatus;
  total: number | string;
  created_at: string;
  customer_name: string;
  order_items: ReportItem[];
};

export function summarize(orders: ReportOrder[]) {
  const paid = orders.filter((o) => isPaid(o.status));
  const pending = orders.filter((o) => o.status === "pending_payment");
  const revenue = paid.reduce((s, o) => s + Number(o.total), 0);
  let itemsRevenue = 0, cost = 0, units = 0, missingCost = false;
  for (const o of paid) for (const i of o.order_items) {
    itemsRevenue += Number(i.unit_price) * i.quantity;
    units += i.quantity;
    const c = Number(i.products?.cost ?? 0);
    if (!c) missingCost = true;
    cost += c * i.quantity;
  }
  return {
    revenue,
    paidCount: paid.length,
    avgTicket: paid.length ? revenue / paid.length : 0,
    pendingCount: pending.length,
    pendingValue: pending.reduce((s, o) => s + Number(o.total), 0),
    cancelledCount: orders.filter((o) => o.status === "cancelled").length,
    units,
    cost,
    grossProfit: itemsRevenue - cost,
    missingCost,
  };
}

/** Paid revenue per day across the whole interval (days without sales show 0). */
export function dailySeries(orders: ReportOrder[], from: Date, to: Date) {
  const byDay = new Map<string, number>();
  for (const o of orders) if (isPaid(o.status)) {
    const k = format(startOfDay(new Date(o.created_at)), "yyyy-MM-dd");
    byDay.set(k, (byDay.get(k) ?? 0) + Number(o.total));
  }
  return eachDayOfInterval({ start: startOfDay(from), end: startOfDay(to) }).map((d) => ({
    day: format(d, "dd/MM"),
    revenue: byDay.get(format(d, "yyyy-MM-dd")) ?? 0,
  }));
}

export function topProducts(orders: ReportOrder[], limit = 10) {
  const map = new Map<string, { name: string; units: number; revenue: number }>();
  for (const o of orders) if (isPaid(o.status)) for (const i of o.order_items) {
    const cur = map.get(i.product_name) ?? { name: i.product_name, units: 0, revenue: 0 };
    cur.units += i.quantity;
    cur.revenue += Number(i.unit_price) * i.quantity;
    map.set(i.product_name, cur);
  }
  return [...map.values()].sort((a, b) => b.units - a.units || b.revenue - a.revenue).slice(0, limit);
}

/** Semicolon-separated CSV with comma decimals, so it opens correctly in Excel pt-BR. */
export function ordersCsv(orders: ReportOrder[], labels: Record<OrderStatus, string>) {
  const esc = (v: string) => {
    const safe = /^[\s\uFEFF]*[=+@-]/u.test(v) || /^[\t\r\n]/u.test(v) ? `'${v}` : v;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const rows = orders.map((o) => [
    String(o.number),
    format(new Date(o.created_at), "dd/MM/yyyy HH:mm"),
    esc(o.customer_name),
    esc(labels[o.status]),
    String(o.order_items.reduce((s, i) => s + i.quantity, 0)),
    Number(o.total).toFixed(2).replace(".", ","),
  ].join(";"));
  return ["Pedido;Data;Cliente;Status;Itens;Total", ...rows].join("\r\n");
}
