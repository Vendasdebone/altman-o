import { createFileRoute, Link } from "@tanstack/react-router";
import { Minus, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StoreShell, useSignedIn } from "@/components/store/StoreShell";
import { NoPhoto } from "@/components/store/ProductCard";
import { cart, MAX_PER_ITEM } from "@/lib/cart";
import { useCartDetails } from "@/components/store/useCartDetails";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { shippingLabel } from "@/components/orders/OrderParts";
import { brl } from "@/lib/format";

export const Route = createFileRoute("/carrinho")({
  head: () => ({
    meta: [
      { title: "Carrinho — ALTMan" },
      { name: "description", content: "Revise os produtos do seu carrinho ALTMan." },
      { property: "og:title", content: "Carrinho — ALTMan" },
      { property: "og:description", content: "Revise os produtos do seu carrinho ALTMan." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CartPage,
});

function CartPage() {
  const { lines, items, problems, missing, error, refresh, loading, total } = useCartDetails();
  const signedIn = useSignedIn();
  const ship = useQuery({ queryKey: ["cart-shipping", total], enabled: items.length > 0 && !loading,
    queryFn: async () => { const { data, error } = await supabase.rpc("shipping_quote", { p_amount: total }); if (error) throw error; return data as { mode: string; cost: number }; },
  });

  return (
    <StoreShell>
      <div className="mx-auto max-w-6xl px-4 py-10 md:px-6">
        <h1 className="mb-8 border-b-2 border-foreground pb-4 text-6xl leading-none">Carrinho</h1>
        {lines.length === 0 ? (
          <div className="py-16 text-center">
            <p className="font-display text-3xl">Seu carrinho está vazio</p>
            <Button asChild className="mt-6"><Link to="/loja">Ver produtos</Link></Button>
          </div>
        ) : loading ? (
          <p className="text-muted-foreground">Carregando...</p>
        ) : (
          <div className="grid gap-10 lg:grid-cols-[1fr_320px]">
            <div>
            {error && <p role="alert" className="mb-4 text-destructive">Não foi possível atualizar o carrinho. <Button variant="outline" onClick={() => refresh()}>Tentar novamente</Button></p>}
            {missing.map((line) => <div key={line.variantId} className="mb-3 flex items-center justify-between gap-3 border p-3"><p className="text-sm">Um item não está mais disponível.</p><Button variant="ghost" onClick={() => cart.remove(line.variantId)}>Remover item</Button></div>)}
            <ul className="divide-y border-y">
              {items.map((i) => {
                const issue = !i.available ? "Produto indisponível no momento" : i.stock < i.quantity ? `Só restam ${i.stock} unidades` : null;
                return (
                  <li key={i.variantId} className="flex gap-4 py-4">
                    <Link to="/produto/$slug" params={{ slug: i.slug }} className="h-24 w-24 shrink-0 overflow-hidden border bg-muted">
                      {i.image ? <img src={i.image} alt={i.name} className="h-full w-full object-cover" /> : <NoPhoto className="[&_span]:text-lg" />}
                    </Link>
                    <div className="flex flex-1 flex-col justify-between gap-2">
                      <div className="flex justify-between gap-2">
                        <div>
                          <Link to="/produto/$slug" params={{ slug: i.slug }} className="font-semibold hover:text-primary">{i.name}</Link>
                          <p className="text-sm text-muted-foreground">Cor: {i.color}</p>
                          {issue && <p className="text-sm font-semibold text-primary">{issue}</p>}
                        </div>
                        <p className="font-display text-xl">{brl(i.unitPrice * i.quantity)}</p>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center border">
                          <button className="p-1.5" aria-label="Diminuir" onClick={() => cart.set(i.variantId, i.quantity - 1, i.stock)}><Minus className="h-3 w-3" /></button>
                          <span className="w-8 text-center text-sm font-semibold">{i.quantity}</span>
                          <button className="p-1.5" aria-label="Aumentar" disabled={i.quantity >= Math.min(i.stock, MAX_PER_ITEM)}
                            onClick={() => cart.set(i.variantId, i.quantity + 1, i.stock)}><Plus className="h-3 w-3" /></button>
                        </div>
                        <button className="flex items-center gap-1 text-sm text-muted-foreground hover:text-primary" onClick={() => cart.remove(i.variantId)}>
                          <Trash2 className="h-4 w-4" /> Remover
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
            </div>
            <aside className="h-fit space-y-4 border-2 border-foreground bg-card p-5">
              <div className="flex justify-between text-sm"><span>Subtotal</span><span>{brl(total)}</span></div>
              <div className="flex justify-between text-sm"><span>Frete</span><span className="text-muted-foreground">{ship.isPending ? "Calculando..." : ship.isError ? "Indisponível" : shippingLabel(ship.data?.mode, ship.data?.cost ?? 0)}</span></div>
              <div className="flex justify-between border-t pt-4 font-display text-3xl"><span>Total</span><span>{ship.data ? brl(total + Number(ship.data.cost)) : "—"}</span></div>
              {problems.length > 0 || missing.length > 0 || error || !items.length || !ship.data || ship.isFetching || ship.isError ? (
                <p className="text-sm text-primary">Ajuste os itens marcados para continuar.</p>
              ) : signedIn ? (
                <Button asChild size="lg" className="w-full"><Link to="/checkout">Finalizar pedido</Link></Button>
              ) : (
                <Button asChild size="lg" className="w-full"><Link to="/auth" search={{ redirect: "/checkout" }}>Entrar para finalizar</Link></Button>
              )}
              <Link to="/loja" className="block text-center text-sm text-muted-foreground hover:text-primary">Continuar comprando</Link>
            </aside>
          </div>
        )}
      </div>
    </StoreShell>
  );
}
