import { pageHead } from "@/lib/page-head";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { startOfDay, startOfMonth, startOfYear, subDays } from "date-fns";
import { Download } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/admin/PageHeader";
import { Button } from "@/components/ui/button";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { StatusBadge } from "@/components/orders/OrderParts";
import { brl, orderStatusLabels } from "@/lib/format";
import { dailySeries, ordersCsv, summarize, topProducts, type ReportOrder, type OrderStatus } from "@/lib/reports";

export const Route = createFileRoute("/_authenticated/admin/relatorios")({
  head: () => pageHead("Relatórios", "Faturamento e relatórios de vendas ALTMan.", true),
  component: Page,
});

const periods = {
  "7": "Últimos 7 dias",
  "30": "Últimos 30 dias",
  "90": "Últimos 90 dias",
  mes: "Este mês",
  ano: "Este ano",
} as const;
type Period = keyof typeof periods;

function periodStart(p: Period) {
  const now = new Date();
  if (p === "mes") return startOfMonth(now);
  if (p === "ano") return startOfYear(now);
  return startOfDay(subDays(now, Number(p) - 1));
}

const chartConfig = { revenue: { label: "Faturamento", color: "var(--primary)" } } satisfies ChartConfig;

function Page() {
  const [period, setPeriod] = useState<Period>("30");
  const from = useMemo(() => periodStart(period), [period]);

  const { data = [], isLoading } = useQuery({
    queryKey: ["reports", period],
    queryFn: async () => {
      const { data, error } = await supabase.from("orders")
        .select("id, number, status, total, created_at, customer_name, order_items(product_name, color_name, unit_price, quantity, products(cost))")
        .gte("created_at", from.toISOString())
        .order("created_at", { ascending: false })
        .limit(5000);
      if (error) throw error;
      return data as unknown as ReportOrder[];
    },
  });

  const s = summarize(data);
  const series = dailySeries(data, from, new Date());
  const top = topProducts(data);
  const byStatus = Object.keys(orderStatusLabels).map((k) => {
    const list = data.filter((o) => o.status === k);
    return { status: k as OrderStatus, count: list.length, total: list.reduce((t, o) => t + Number(o.total), 0) };
  });

  function exportCsv() {
    const blob = new Blob(["\uFEFF" + ordersCsv(data, orderStatusLabels)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `pedidos-${from.toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const cards = [
    { label: "Faturamento", value: brl(s.revenue), hint: `${s.paidCount} pedidos pagos` },
    { label: "Ticket médio", value: brl(s.avgTicket), hint: `${s.units} unidades vendidas` },
    { label: "Lucro bruto estimado", value: brl(s.grossProfit), hint: s.missingCost ? "Há produtos sem custo cadastrado" : "Vendas menos custo dos produtos" },
    { label: "Aguardando pagamento", value: brl(s.pendingValue), hint: `${s.pendingCount} pedidos`, alert: s.pendingCount > 0 },
  ];

  return (
    <>
      <PageHeader
        title="Relatórios"
        subtitle="Vendas e financeiro — conta como venda apenas pedido pago"
        action={
          <div className="flex gap-2">
            <select aria-label="Período" className="h-9 rounded-md border border-input bg-background px-3 text-sm" value={period} onChange={(e) => setPeriod(e.target.value as Period)}>
              {Object.entries(periods).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <Button variant="outline" onClick={exportCsv} disabled={!data.length}><Download className="mr-1 h-4 w-4" /> Exportar</Button>
          </div>
        }
      />
      {isLoading ? <p className="text-muted-foreground">Carregando...</p> : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {cards.map((c) => (
              <div key={c.label} className={`border-2 p-5 ${c.alert ? "border-primary bg-accent" : "border-foreground bg-card"}`}>
                <p className="text-xs uppercase tracking-wider text-muted-foreground">{c.label}</p>
                <p className="mt-2 font-display text-4xl">{c.value}</p>
                <p className="mt-1 text-xs text-muted-foreground">{c.hint}</p>
              </div>
            ))}
          </div>

          <section className="mt-10">
            <h2 className="mb-3 text-2xl">Faturamento por dia</h2>
            <div className="border bg-card p-4">
              {s.paidCount === 0 ? (
                <p className="p-6 text-sm text-muted-foreground">Nenhuma venda paga neste período.</p>
              ) : (
                <ChartContainer config={chartConfig} className="aspect-auto h-64 w-full">
                  <BarChart data={series}>
                    <CartesianGrid vertical={false} />
                    <XAxis dataKey="day" tickLine={false} axisLine={false} minTickGap={16} />
                    <YAxis tickLine={false} axisLine={false} width={70} tickFormatter={(v) => brl(v).replace(/,00$/, "")} />
                    <ChartTooltip content={<ChartTooltipContent formatter={(v) => brl(Number(v))} />} />
                    <Bar dataKey="revenue" fill="var(--color-revenue)" />
                  </BarChart>
                </ChartContainer>
              )}
            </div>
          </section>

          <div className="mt-10 grid gap-8 lg:grid-cols-2">
            <section>
              <h2 className="mb-3 text-2xl">Mais vendidos</h2>
              {top.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma venda paga neste período.</p> : (
                <ol className="divide-y border bg-card">
                  {top.map((p, i) => (
                    <li key={p.name} className="flex items-center justify-between gap-3 p-3 text-sm">
                      <span><span className="mr-2 font-display text-xl text-primary">{i + 1}</span>{p.name}</span>
                      <span className="text-right">{p.units} un.<br /><span className="text-xs text-muted-foreground">{brl(p.revenue)}</span></span>
                    </li>
                  ))}
                </ol>
              )}
            </section>
            <section>
              <h2 className="mb-3 text-2xl">Pedidos por status</h2>
              <ul className="divide-y border bg-card">
                {byStatus.map((b) => (
                  <li key={b.status} className="flex items-center justify-between p-3 text-sm">
                    <StatusBadge status={b.status} />
                    <span>{b.count} · {brl(b.total)}</span>
                  </li>
                ))}
              </ul>
              {s.cancelledCount > 0 && <p className="mt-2 text-xs text-muted-foreground">Pedidos cancelados não entram no faturamento.</p>}
            </section>
          </div>
        </>
      )}
    </>
  );
}
