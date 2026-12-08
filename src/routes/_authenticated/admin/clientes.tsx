import { pageHead } from "@/lib/page-head";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { MessageCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/admin/PageHeader";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { StatusBadge } from "@/components/orders/OrderParts";
import { brl, dateTime } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin/clientes")({
  head: () => pageHead("Clientes", "Cadastro e histórico de compras dos clientes ALTMan.", true),
  component: Page,
});

type Customer = {
  user_id: string; email: string | null; full_name: string | null; phone: string | null;
  created_at: string; orders_count: number; paid_total: number; last_order_at: string | null;
};

const waLink = (phone: string) => {
  const d = phone.replace(/\D/g, "");
  return `https://wa.me/${d.length <= 11 ? "55" + d : d}`;
};

function Page() {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<Customer | null>(null);
  const { data = [], isLoading, error } = useQuery({
    queryKey: ["customers"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("staff_list_customers");
      if (error) throw error;
      return data as Customer[];
    },
  });
  const term = q.trim().toLowerCase();
  const list = data.filter((c) => !term ||
    [c.full_name, c.email, c.phone].some((v) => v?.toLowerCase().includes(term)));
  const buyers = data.filter((c) => Number(c.orders_count) > 0).length;

  return (
    <>
      <PageHeader title="Clientes" subtitle={`${data.length} cadastrados · ${buyers} já fizeram pedido`} />
      <Input placeholder="Buscar por nome, e-mail ou telefone" value={q} onChange={(e) => setQ(e.target.value)} className="mb-4 max-w-xs" />
      <div className="overflow-x-auto border bg-card">
        {isLoading ? <p className="p-4 text-sm text-muted-foreground">Carregando...</p> :
         error ? <p className="p-6 text-sm text-primary">{(error as Error).message}</p> :
         list.length === 0 ? <p className="p-6 text-sm text-muted-foreground">{data.length ? "Nenhum cliente encontrado." : "Nenhum cliente cadastrado ainda."}</p> : (
          <table className="w-full text-sm">
            <thead className="bg-muted text-left text-xs uppercase tracking-wider">
              <tr><th className="p-3">Cliente</th><th className="p-3">Telefone</th><th className="p-3">Pedidos</th><th className="p-3">Total pago</th><th className="p-3">Último pedido</th><th className="w-28" /></tr>
            </thead>
            <tbody className="divide-y">
              {list.map((c) => (
                <tr key={c.user_id} className="hover:bg-muted/50">
                  <td className="p-3">
                    <p className="font-semibold">{c.full_name || "Sem nome"}</p>
                    <p className="text-xs text-muted-foreground">{c.email ?? "—"} · desde {new Date(c.created_at).toLocaleDateString("pt-BR")}</p>
                  </td>
                  <td className="p-3">
                    {c.phone ? (
                      <a href={waLink(c.phone)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-primary">
                        <MessageCircle className="h-3 w-3" /> {c.phone}
                      </a>
                    ) : "—"}
                  </td>
                  <td className="p-3">{c.orders_count}</td>
                  <td className="p-3">{brl(c.paid_total)}</td>
                  <td className="p-3">{c.last_order_at ? dateTime(c.last_order_at) : "—"}</td>
                  <td className="p-2 text-right">
                    <Button size="sm" variant="outline" onClick={() => setOpen(c)}>Ver pedidos</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{open?.full_name || open?.email || "Cliente"}</DialogTitle></DialogHeader>
          {open && <CustomerOrders userId={open.user_id} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

function CustomerOrders({ userId }: { userId: string }) {
  const { data = [], isLoading } = useQuery({
    queryKey: ["customer-orders", userId],
    queryFn: async () => {
      const { data, error } = await supabase.from("orders")
        .select("id, number, status, total, created_at").eq("user_id", userId).order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  if (isLoading) return <p className="text-sm text-muted-foreground">Carregando...</p>;
  if (!data.length) return <p className="text-sm text-muted-foreground">Este cliente ainda não fez pedidos.</p>;
  return (
    <ul className="max-h-96 divide-y overflow-y-auto border">
      {data.map((o) => (
        <li key={o.id}>
          <Link to="/admin/pedidos/$id" params={{ id: o.id }} className="flex items-center justify-between gap-3 p-3 text-sm hover:bg-muted/50">
            <span><span className="font-semibold">#{o.number}</span><br /><span className="text-xs text-muted-foreground">{dateTime(o.created_at)}</span></span>
            <span className="flex items-center gap-3"><StatusBadge status={o.status} /> {brl(o.total)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
