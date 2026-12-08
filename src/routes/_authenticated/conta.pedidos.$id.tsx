import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useOrder } from "@/components/orders/useOrder";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { StoreShell } from "@/components/store/StoreShell";
import { AddressBlock, OrderItems, OrderTimeline, StatusBadge } from "@/components/orders/OrderParts";
import { dateTime } from "@/lib/format";
import { PixBox } from "@/components/orders/PixBox";
import { useStoreSettings } from "@/components/store/useStoreSettings";
import { pixReceiver } from "@/lib/checkout";

export const Route = createFileRoute("/_authenticated/conta/pedidos/$id")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Pedido — ALTMan" },
      { name: "description", content: "Detalhes do seu pedido ALTMan." },
      { property: "og:title", content: "Pedido — ALTMan" },
      { property: "og:description", content: "Detalhes do seu pedido ALTMan." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: OrderPage,
});

function OrderPage() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const { data: o, isLoading } = useOrder(id);
  const settings = useStoreSettings();

  const cancel = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("set_order_status", { p_order: id, p_status: "cancelled", p_note: "Cancelado pelo cliente" });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Pedido cancelado."); qc.invalidateQueries({ queryKey: ["order", id] }); qc.invalidateQueries({ queryKey: ["my-orders"] }); },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <StoreShell>
      <div className="mx-auto max-w-4xl px-4 py-10 md:px-6">
        <Link to="/conta" className="text-sm text-muted-foreground hover:text-primary">← Meus pedidos</Link>
        {isLoading ? <p className="mt-6 text-muted-foreground">Carregando...</p> : !o ? (
          <p className="mt-6">Pedido não encontrado.</p>
        ) : (
          <>
            <div className="mb-8 mt-3 flex flex-wrap items-end justify-between gap-4 border-b-2 border-foreground pb-4">
              <div>
                <h1 className="text-6xl leading-none">Pedido #{o.number}</h1>
                <p className="mt-1 text-sm text-muted-foreground">Feito em {dateTime(o.created_at)}</p>
              </div>
              <StatusBadge status={o.status} />
            </div>
            {o.status === "pending_payment" && (
              o.shipping_mode !== "combine" ? (
                <PixBox receiver={pixReceiver(o.pix_receiver)} amount={Number(o.total)} orderNumber={o.number} paymentDueAt={o.payment_due_at} whatsapp={settings?.whatsapp ?? null} />
              ) : (
                <div className="mb-8 border-2 border-primary bg-accent p-4 text-sm">
                  <p className="font-semibold">Pedido recebido!</p>
                  <p className="mt-1">
                    {o.shipping_mode === "combine"
                      ? `A ALTMan vai entrar em contato pelo telefone ${o.customer_phone} para combinar o frete. Depois disso, o Pix com o valor final aparece aqui.`
                      : `A ALTMan vai entrar em contato pelo telefone ${o.customer_phone} para combinar o pagamento.`}
                    {" "}Seus produtos já estão reservados.
                  </p>
                </div>
              )
            )}
            <div className="grid gap-8 md:grid-cols-[1fr_260px]">
              <div className="space-y-6">
                <OrderItems items={o.order_items} subtotal={o.subtotal} shipping={o.shipping_cost} total={o.total} discount={o.discount} coupon={o.coupon_code} shippingMode={o.shipping_mode} />
                <div>
                  <h2 className="mb-2 text-2xl">Entrega</h2>
                  <p className="text-sm font-semibold">{o.customer_name}</p>
                  <AddressBlock o={o} />
                  {o.tracking_code && <p className="mt-3 text-sm">Código de rastreio: <strong>{o.tracking_code}</strong></p>}
                </div>
              </div>
              <div className="space-y-6">
                <div>
                  <h2 className="mb-3 text-2xl">Andamento</h2>
                  <OrderTimeline events={o.order_events} />
                </div>
                {o.status === "pending_payment" && (
                  <Button variant="outline" className="w-full" disabled={cancel.isPending}
                    onClick={() => confirm("Cancelar este pedido?") && cancel.mutate()}>
                    Cancelar pedido
                  </Button>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </StoreShell>
  );
}
