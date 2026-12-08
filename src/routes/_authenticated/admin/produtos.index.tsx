import { pageHead } from "@/lib/page-head";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/admin/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { brl, statusLabels } from "@/lib/format";
import { useMyRoles } from "@/components/admin/useMyRoles";

export const Route = createFileRoute("/_authenticated/admin/produtos/")({
  head: () => pageHead("Produtos do painel", "Gerenciamento dos produtos do catálogo ALTMan.", true),
  component: Page,
});

function Page() {
  const { user } = Route.useRouteContext();
  const { isAdmin } = useMyRoles(user.id);
  const [q, setQ] = useState("");
  const { data = [], isLoading } = useQuery({
    queryKey: ["products"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select("id, name, sku, price, promo_price, status, brands(name), categories(name), product_variants(stock)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const list = data.filter((p) => `${p.name} ${p.sku ?? ""}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <>
      <PageHeader title="Produtos" subtitle={`${data.length} cadastrados`}
        action={isAdmin ? <Button asChild><Link to="/admin/produtos/$id" params={{ id: "novo" }}>Novo produto</Link></Button> : undefined} />
      <Input placeholder="Buscar por nome ou SKU" value={q} onChange={(e) => setQ(e.target.value)} className="mb-4 max-w-sm" />
      <div className="overflow-x-auto border bg-card">
        {isLoading ? <p className="p-4 text-sm text-muted-foreground">Carregando...</p> :
         list.length === 0 ? <p className="p-6 text-sm text-muted-foreground">Nenhum produto encontrado.</p> : (
          <table className="w-full text-sm">
            <thead className="bg-muted text-left text-xs uppercase tracking-wider">
              <tr><th className="p-3">Produto</th><th className="p-3">Marca</th><th className="p-3">Categoria</th><th className="p-3">Preço</th><th className="p-3">Estoque</th><th className="p-3">Status</th></tr>
            </thead>
            <tbody className="divide-y">
              {list.map((p) => {
                const stock = p.product_variants.reduce((s, v) => s + v.stock, 0);
                return (
                  <tr key={p.id} className="hover:bg-muted/50">
                    <td className="p-3">
                      <Link to="/admin/produtos/$id" params={{ id: p.id }} className="font-semibold hover:text-primary">{p.name}</Link>
                      {p.sku && <p className="text-xs text-muted-foreground">{p.sku}</p>}
                    </td>
                    <td className="p-3">{p.brands?.name ?? "—"}</td>
                    <td className="p-3">{p.categories?.name ?? "—"}</td>
                    <td className="p-3">{p.promo_price ? <><s className="text-muted-foreground">{brl(p.price)}</s> {brl(p.promo_price)}</> : brl(p.price)}</td>
                    <td className="p-3">{stock}</td>
                    <td className="p-3"><span className="rounded-sm bg-secondary px-2 py-0.5 text-xs">{statusLabels[p.status]}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
