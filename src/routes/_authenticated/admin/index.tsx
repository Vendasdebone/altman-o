import { pageHead } from "@/lib/page-head";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/admin/PageHeader";
import { brl, dateTime, movementLabels } from "@/lib/format";
import { summarize, type ReportOrder } from "@/lib/reports";
import { startOfMonth } from "date-fns";

export const Route = createFileRoute("/_authenticated/admin/")({
  head: () => pageHead("Visão geral", "Resumo das vendas e do estoque ALTMan.", true),
  component: Dashboard,
});

function Dashboard() {
  const { data } = useQuery({
    queryKey: ["dashboard"],
    queryFn: async () => {
      const [products, variants, moves, orders] = await Promise.all([
        supabase.from("products").select("id, status", { count: "exact" }),
        supabase.from("product_variants").select("id, color_name, stock, low_stock_threshold, products(name, cost)"),
        supabase.from("stock_movements").select("id, type, quantity, created_at, product_variants(color_name, products(name))").order("created_at", { ascending: false }).limit(8),
        supabase.from("orders").select("id, number, status, total, created_at, customer_name, order_items(product_name, color_name, unit_price, quantity)").gte("created_at", startOfMonth(new Date()).toISOString()),
      ]);
      return { products: products.data ?? [], variants: variants.data ?? [], moves: moves.data ?? [], orders: (orders.data ?? []) as unknown as ReportOrder[] };
    },
  });
  const variants = data?.variants ?? [];
  const totalUnits = variants.reduce((s, v) => s + v.stock, 0);
  const stockValue = variants.reduce((s, v) => s + v.stock * Number(v.products?.cost ?? 0), 0);
  const low = variants.filter((v) => v.stock <= v.low_stock_threshold);

  const month = summarize(data?.orders ?? []);
  const sales = [
    { label: "Vendas do mês", value: brl(month.revenue), to: "/admin/relatorios" as const },
    { label: "Pedidos pagos no mês", value: month.paidCount, to: "/admin/relatorios" as const },
    { label: "Aguardando pagamento", value: month.pendingCount, to: "/admin/pedidos" as const, alert: month.pendingCount > 0 },
  ];
  const stats = [
    { label: "Produtos", value: data?.products.length ?? 0 },
    { label: "Unidades em estoque", value: totalUnits },
    { label: "Valor do estoque (custo)", value: brl(stockValue) },
    { label: "Estoque baixo", value: low.length, alert: low.length > 0 },
  ];

  return (
    <>
      <PageHeader title="Visão geral" subtitle="Resumo da operação" />
      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        {sales.map((s) => (
          <Link key={s.label} to={s.to} className={`border-2 p-5 transition-colors hover:border-primary ${s.alert ? "border-primary bg-accent" : "border-foreground bg-card"}`}>
            <p className="text-xs uppercase tracking-wider text-muted-foreground">{s.label}</p>
            <p className="mt-2 font-display text-4xl">{s.value}</p>
          </Link>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className={`border-2 p-5 ${s.alert ? "border-primary bg-accent" : "border-foreground bg-card"}`}>
            <p className="text-xs uppercase tracking-wider text-muted-foreground">{s.label}</p>
            <p className="mt-2 font-display text-4xl">{s.value}</p>
          </div>
        ))}
      </div>
      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        <section>
          <h2 className="mb-3 text-2xl">Alertas de estoque baixo</h2>
          {low.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum item abaixo do mínimo.</p>
          ) : (
            <ul className="divide-y border bg-card">
              {low.map((v) => (
                <li key={v.id} className="flex justify-between p-3 text-sm">
                  <span>{v.products?.name} — {v.color_name}</span>
                  <span className="font-semibold text-primary">{v.stock} un.</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-2xl">Últimas movimentações</h2>
            <Link to="/admin/estoque" className="text-sm text-primary">Ver todas</Link>
          </div>
          {(data?.moves.length ?? 0) === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma movimentação registrada.</p>
          ) : (
            <ul className="divide-y border bg-card">
              {data?.moves.map((m) => (
                <li key={m.id} className="flex justify-between gap-2 p-3 text-sm">
                  <span>{m.product_variants?.products?.name} — {m.product_variants?.color_name}<br />
                    <span className="text-xs text-muted-foreground">{movementLabels[m.type]} · {dateTime(m.created_at)}</span></span>
                  <span className={m.quantity > 0 ? "font-semibold text-success" : "font-semibold text-primary"}>
                    {m.quantity > 0 ? "+" : ""}{m.quantity}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
