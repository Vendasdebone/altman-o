import { pageHead } from "@/lib/page-head";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/admin/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AddressBlock, OrderItems, OrderTimeline, StatusBadge, type OrderStatus } from "@/components/orders/OrderParts";
import { useOrder } from "@/components/orders/useOrder";
import { brl, dateTime, orderStatusLabels } from "@/lib/format";
import { statusTransitions } from "@/lib/checkout";

export const Route = createFileRoute("/_authenticated/admin/pedidos/$id")({
  head: () => pageHead("Gerenciar pedido", "Pagamento, entrega e histórico do pedido ALTMan.", true),
  component: Page,
});

const selectCls = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm";

function Page() {
  const { user } = Route.useRouteContext();
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const { data: o, isLoading } = useOrder(id);
  const [next, setNext] = useState<OrderStatus>("preparing");
  const [note, setNote] = useState("");
  const [tracking, setTracking] = useState("");
  const [shipping, setShipping] = useState("");
  const [reference, setReference] = useState("");
  const [receivedAmount, setReceivedAmount] = useState("");
  const [receivedAt, setReceivedAt] = useState("");
  const [resolutionKind, setResolutionKind] = useState("return");
  const [resolutionAmount, setResolutionAmount] = useState("");
  const [resolutionReference, setResolutionReference] = useState("");
  const [resolutionNote, setResolutionNote] = useState("");
  const resolutions = useQuery({ queryKey: ["order-resolutions", id], queryFn: async () => {
    const { data, error } = await supabase.from("order_resolutions").select("*").eq("order_id", id).order("created_at");
    if (error) throw error;
    return data;
  } });
  const { data: payment } = useQuery({
    queryKey: ["order-payment", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("order_payment_confirmations").select("*").eq("order_id", id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  useEffect(() => {
    if (!o) return;
    setTracking(o.tracking_code ?? "");
    setShipping(o.shipping_mode === "combine" ? "" : String(o.shipping_cost).replace(".", ","));
    const allowed: readonly OrderStatus[] = statusTransitions[o.status];
    setNext(allowed[0] ?? o.status);
  }, [o]);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["order", id] });
    qc.invalidateQueries({ queryKey: ["order-payment", id] });
    qc.invalidateQueries({ queryKey: ["order-resolutions", id] });
    qc.invalidateQueries({ queryKey: ["admin-orders"] });
    qc.invalidateQueries({ queryKey: ["products"] });
  };

  const changeStatus = useMutation({
    mutationFn: async (status: OrderStatus) => {
      const { error } = await supabase.rpc("set_order_status", { p_order: id, p_status: status, ...(note.trim() ? { p_note: note.trim() } : {}) });
      if (error) throw error;
    },
    onSuccess: () => { setNote(""); toast.success("Status atualizado."); refresh(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const confirmPix = useMutation({
    mutationFn: async () => {
      const amount = Number(receivedAmount.replace(",", "."));
      if (!receivedAmount.trim() || !Number.isFinite(amount) || !receivedAt) throw new Error("Informe valor e data do recebimento.");
      const { error } = await supabase.rpc("confirm_order_pix", {
        p_order: id, p_reference: reference.trim(), p_amount: amount, p_received_at: new Date(receivedAt).toISOString(),
      });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Conferência do Pix registrada. Pedido pago."); refresh(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const saveTracking = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("orders").update({ tracking_code: tracking.trim() || null }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Rastreio salvo."); refresh(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const saveShipping = useMutation({
    mutationFn: async () => {
      const cost = Number(shipping.replace(",", "."));
      if (shipping.trim() === "" || !Number.isFinite(cost) || cost < 0) throw new Error("Informe o valor do frete (0 para grátis).");
      const { error } = await supabase.rpc("set_order_shipping", { p_order: id, p_cost: cost });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Frete salvo. O cliente já vê o Pix com o valor final."); refresh(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const recordResolution = useMutation({ mutationFn: async () => {
    const amount = resolutionKind === "return" ? 0 : Number(resolutionAmount.replace(",", "."));
    if (!Number.isFinite(amount) || (resolutionKind !== "return" && (!resolutionAmount.trim() || amount <= 0))) throw new Error("Informe um valor recebido ou devolvido válido.");
    if (resolutionNote.trim().length < 5) throw new Error("Informe o motivo (mínimo 5 caracteres).");
    if (resolutionKind !== "return" && resolutionReference.trim().length < 6) throw new Error("Informe a referência bancária (mínimo 6 caracteres).");
    const { error } = await supabase.rpc("record_order_resolution", { p_order: id, p_kind: resolutionKind, p_amount: amount, p_reference: resolutionReference.trim(), p_note: resolutionNote.trim() });
    if (error) throw error;
  }, onSuccess: () => { setResolutionAmount(""); setResolutionReference(""); setResolutionNote(""); toast.success("Ocorrência registrada."); refresh(); }, onError: (e: Error) => toast.error(e.message) });

  if (isLoading) return <p className="text-muted-foreground">Carregando...</p>;
  if (!o) return <p>Pedido não encontrado.</p>;

  const phoneDigits = o.customer_phone.replace(/\D/g, "");
  const wa = `https://wa.me/${phoneDigits.length <= 11 ? "55" + phoneDigits : phoneDigits}`;
  const ownOrder = o.user_id === user.id;
  const allowedStatuses: readonly OrderStatus[] = statusTransitions[o.status];
  const selectedStatus = allowedStatuses.find((status) => status === next) ?? allowedStatuses[0];

  return (
    <>
      <PageHeader title={`Pedido #${o.number}`} subtitle={`Feito em ${dateTime(o.created_at)}`}
        action={<Link to="/admin/pedidos" className="text-sm text-muted-foreground hover:text-primary">← Voltar</Link>} />
      <div className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <OrderItems items={o.order_items} subtotal={o.subtotal} shipping={o.shipping_cost} total={o.total} discount={o.discount} coupon={o.coupon_code} shippingMode={o.shipping_mode} />
          <section className="grid gap-6 border bg-card p-5 sm:grid-cols-2">
            <div>
              <h2 className="mb-2 text-2xl">Cliente</h2>
              <p className="text-sm font-semibold">{o.customer_name}</p>
              {o.customer_email && <p className="text-sm">{o.customer_email}</p>}
              <p className="text-sm">{o.customer_phone}</p>
              <a href={wa} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm font-semibold text-primary hover:underline">Abrir no WhatsApp →</a>
            </div>
            <div>
              <h2 className="mb-2 text-2xl">Entrega</h2>
              <AddressBlock o={o} />
            </div>
            {o.notes && <p className="text-sm sm:col-span-2"><strong>Observações:</strong> {o.notes}</p>}
          </section>
        </div>
        <div className="space-y-6">
          <section className="space-y-4 border bg-card p-5">
            <div className="flex items-center justify-between"><h2 className="text-2xl">Status</h2><StatusBadge status={o.status} /></div>
            {o.status === "cancelled" ? (
              <p className="text-sm text-muted-foreground">Pedido cancelado. Os itens já voltaram para o estoque.</p>
            ) : ownOrder ? (
              <p className="text-sm text-muted-foreground">Outro integrante da equipe deve gerenciar seu pedido.</p>
            ) : o.status === "pending_payment" ? (
              <Button variant="outline" className="w-full" disabled={changeStatus.isPending} onClick={() => { if (confirm("Cancelar este pedido?")) changeStatus.mutate("cancelled"); }}>Cancelar pedido</Button>
            ) : !selectedStatus ? <p className="text-sm text-muted-foreground">Não há nova etapa disponível para este pedido.</p> : (
              <>
                <div className="space-y-1.5">
                  <Label>Mudar para</Label>
                  <select className={selectCls} value={selectedStatus} onChange={(e) => setNext(e.target.value as OrderStatus)}>
                    {allowedStatuses.map((status) => <option key={status} value={status}>{orderStatusLabels[status]}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label>Observação (opcional)</Label>
                  <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex: Pix recebido" />
                </div>
                {next === "cancelled" && <p className="text-xs text-primary">Cancelar devolve todos os itens ao estoque e não pode ser desfeito.</p>}
                <Button className="w-full" disabled={changeStatus.isPending}
                  onClick={() => changeStatus.mutate(selectedStatus)}>
                  Atualizar status
                </Button>
              </>
            )}
          </section>
          {o.status === "pending_payment" && !ownOrder && (
            <section className="space-y-3 border bg-card p-5">
              <h2 className="text-2xl">Frete</h2>
              {o.shipping_mode === "combine" && <p className="text-sm text-primary">Frete a combinar: defina o valor para o cliente ver o Pix com o total.</p>}
              <Input aria-label="Valor do frete" inputMode="decimal" value={shipping} onChange={(e) => setShipping(e.target.value)} placeholder="R$ (0 = grátis)" />
              <Button variant="outline" className="w-full" disabled={saveShipping.isPending} onClick={() => saveShipping.mutate()}>Salvar frete</Button>
            </section>
          )}
          {o.status === "pending_payment" && !ownOrder && o.shipping_mode !== "combine" && (
            <section className="space-y-3 border bg-card p-5">
              <h2 className="text-2xl">Conferência do Pix</h2>
              <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); confirmPix.mutate(); }}>
                <div className="space-y-1.5"><Label htmlFor="pix-reference">Referência bancária</Label><Input id="pix-reference" required minLength={6} maxLength={120} value={reference} onChange={(e) => setReference(e.target.value)} /></div>
                <div className="space-y-1.5"><Label htmlFor="pix-received-amount">Valor recebido (R$)</Label><Input id="pix-received-amount" required inputMode="decimal" value={receivedAmount} onChange={(e) => setReceivedAmount(e.target.value)} /></div>
                <div className="space-y-1.5"><Label htmlFor="pix-received-at">Data e hora do recebimento</Label><Input id="pix-received-at" required type="datetime-local" value={receivedAt} onChange={(e) => setReceivedAt(e.target.value)} /></div>
                <Button type="submit" className="w-full" disabled={confirmPix.isPending}>Registrar Pix conferido</Button>
              </form>
            </section>
          )}
          {payment && <section className="space-y-2 border bg-card p-5"><h2 className="text-2xl">Pix registrado</h2><p className="break-all text-sm">{payment.bank_reference}</p><p className="text-sm">{brl(payment.amount)} · {dateTime(payment.received_at)}</p><p className="text-xs text-muted-foreground">Conferência manual registrada em {dateTime(payment.created_at)}</p></section>}
          {!ownOrder && <section className="space-y-3 border bg-card p-5">
            <h2 className="text-2xl">Devoluções e ocorrências</h2>
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (confirm(resolutionKind === "return" ? "Confirmar que todos os itens retornaram fisicamente e podem voltar ao estoque?" : "Confirmar que a operação bancária já foi realizada e conferida?")) recordResolution.mutate(); }}>
              <Label htmlFor="resolution-kind">Operação</Label>
              <select id="resolution-kind" className={selectCls} value={resolutionKind} onChange={(e) => setResolutionKind(e.target.value)}>
                <option value="return">Devolução física conferida</option><option value="late_payment">Pagamento tardio recebido</option><option value="refund">Reembolso manual realizado</option>
              </select>
              {resolutionKind !== "return" && <><Label htmlFor="resolution-amount">Valor (R$)</Label><Input id="resolution-amount" required inputMode="decimal" value={resolutionAmount} onChange={(e) => setResolutionAmount(e.target.value)} /><Label htmlFor="resolution-reference">Referência bancária</Label><Input id="resolution-reference" required minLength={6} value={resolutionReference} onChange={(e) => setResolutionReference(e.target.value)} /></>}
              <Label htmlFor="resolution-note">Motivo / detalhes</Label><Input id="resolution-note" required minLength={5} value={resolutionNote} onChange={(e) => setResolutionNote(e.target.value)} />
              {resolutionKind === "refund" && <p className="text-xs text-muted-foreground">Registra o reembolso já realizado; não envia dinheiro.</p>}
              <Button type="submit" className="w-full" disabled={recordResolution.isPending}>Registrar ocorrência</Button>
            </form>
            {resolutions.isError && <p role="alert" className="text-sm text-destructive">Não foi possível consultar as ocorrências.</p>}
            {resolutions.data?.map((r) => <div key={r.id} className="border-t pt-3 text-sm"><strong>{r.kind === "return" ? "Devolução física" : r.kind === "refund" ? "Reembolso manual" : "Pagamento tardio"}</strong><p>{r.note}</p><p className="break-all">{r.reference}</p><p>{brl(r.amount)} · {dateTime(r.created_at)}</p></div>)}
          </section>}
          <section className="space-y-3 border bg-card p-5">
            <h2 className="text-2xl">Rastreio</h2>
            <Input value={tracking} onChange={(e) => setTracking(e.target.value)} placeholder="Código dos Correios" />
            <Button variant="outline" className="w-full" disabled={saveTracking.isPending} onClick={() => saveTracking.mutate()}>Salvar rastreio</Button>
          </section>
          <section className="border bg-card p-5">
            <h2 className="mb-3 text-2xl">Histórico</h2>
            <OrderTimeline events={o.order_events} />
          </section>
        </div>
      </div>
    </>
  );
}
