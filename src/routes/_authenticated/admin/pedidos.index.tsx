import { pageHead } from "@/lib/page-head";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/admin/PageHeader";
import { Input } from "@/components/ui/input";
import { StatusBadge, type OrderStatus } from "@/components/orders/OrderParts";
import { brl, dateTime, orderStatusLabels } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin/pedidos/")({
  head: () => pageHead("Pedidos da loja", "Lista de pedidos e pagamentos da ALTMan.", true),
  component: Page,
});

function Page() {
  const [status, setStatus] = useState<OrderStatus | "">("");
  const [q, setQ] = useState("");
  const { data = [], isLoading } = useQuery({
    queryKey: ["admin-orders"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("id, number, status, customer_name, customer_phone, city, state, total, created_at, order_items(quantity)")
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return data;
    },
  });
  const term = q.trim().toLowerCase().replace(/^#/, "");
  const list = data.filter((o) => (!status || o.status === status) &&
    (!term || String(o.number).includes(term) || o.customer_name.toLowerCase().includes(term) || o.customer_phone.includes(term)));
  const pending = data.filter((o) => o.status === "pending_payment").length;

  return (
    <>
      <PageHeader title="Pedidos" subtitle={`${data.length} no total · ${pending} aguardando pagamento`} />
      <div className="mb-4 flex flex-wrap gap-2">
        <Input placeholder="Buscar por nº, nome ou telefone" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-xs" />
        <select aria-label="Filtrar por status" className="h-9 rounded-md border border-input bg-background px-3 text-sm" value={status} onChange={(e) => setStatus(e.target.value as OrderStatus | "")}>
          <option value="">Todos os status</option>
          {Object.entries(orderStatusLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      <div className="overflow-x-auto border bg-card">
        {isLoading ? <p className="p-4 text-sm text-muted-foreground">Carregando...</p> :
         list.length === 0 ? <p className="p-6 text-sm text-muted-foreground">Nenhum pedido encontrado.</p> : (
          <table className="w-full text-sm">
            <thead className="bg-muted text-left text-xs uppercase tracking-wider">
              <tr><th className="p-3">Pedido</th><th className="p-3">Cliente</th><th className="p-3">Itens</th><th className="p-3">Total</th><th className="p-3">Status</th></tr>
            </thead>
            <tbody className="divide-y">
              {list.map((o) => (
                <tr key={o.id} className="hover:bg-muted/50">
                  <td className="p-3">
                    <Link to="/admin/pedidos/$id" params={{ id: o.id }} className="font-semibold hover:text-primary">#{o.number}</Link>
                    <p className="text-xs text-muted-foreground">{dateTime(o.created_at)}</p>
                  </td>
                  <td className="p-3">{o.customer_name}<p className="text-xs text-muted-foreground">{o.city}/{o.state}</p></td>
                  <td className="p-3">{o.order_items.reduce((s, i) => s + i.quantity, 0)}</td>
                  <td className="p-3">{brl(o.total)}</td>
                  <td className="p-3"><StatusBadge status={o.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
