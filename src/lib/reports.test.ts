import { describe, expect, it } from "vitest";
import { summarize, topProducts, ordersCsv, type ReportOrder } from "./reports";

const order = (status: ReportOrder["status"], total: number, qty = 1, name = "Boné"): ReportOrder => ({
  id: crypto.randomUUID(), number: 1, status, total, created_at: new Date().toISOString(), customer_name: "X",
  order_items: [{ product_name: name, color_name: "Preto", unit_price: total / qty, quantity: qty, products: { cost: 10 } }],
});

describe("summarize", () => {
  it("counts only paid, preparing, shipped and delivered orders as revenue", () => {
    const s = summarize([
      order("paid", 100), order("preparing", 50), order("shipped", 25), order("delivered", 25),
      order("pending_payment", 999), order("cancelled", 999),
    ]);
    expect(s.revenue).toBe(200);
    expect(s.paidCount).toBe(4);
  });
  it("tracks pending payments separately", () => {
    const s = summarize([order("pending_payment", 80), order("pending_payment", 20), order("paid", 50)]);
    expect(s.pendingCount).toBe(2);
    expect(s.pendingValue).toBe(100);
  });
  it("average ticket is revenue divided by paid orders", () => {
    expect(summarize([order("paid", 100), order("delivered", 50)]).avgTicket).toBe(75);
  });
  it("gross profit subtracts product cost per unit sold", () => {
    expect(summarize([order("paid", 100, 2)]).grossProfit).toBe(80);
  });
});

describe("topProducts", () => {
  it("ignores cancelled orders", () => {
    const top = topProducts([order("cancelled", 100, 5, "A"), order("paid", 30, 1, "B")]);
    expect(top.map((p) => p.name)).toEqual(["B"]);
  });
});

describe("spreadsheet safety", () => {
  const labels = { pending_payment: "Pendente", paid: "Pago", preparing: "Separando", shipped: "Enviado", delivered: "Entregue", cancelled: "Cancelado" };
  it.each(["=1+1", "+1+1", "-1+1", "@SUM(A1)", "  =1+1", "\t=1+1", "\r=1+1"])("neutralizes customer formula %s", (name) => {
    const row = { ...order("paid", 100), customer_name: name };
    expect(ordersCsv([row], labels)).toContain(`"'${name}"`);
    expect(row.customer_name).toBe(name);
  });
  it("preserves normal names and quotes safely", () => {
    expect(ordersCsv([{ ...order("paid", 100), customer_name: 'Ana "Silva"' }], labels)).toContain('"Ana ""Silva"""');
  });
});
