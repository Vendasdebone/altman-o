import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { StoreShell } from "@/components/store/StoreShell";
import { useCartDetails } from "@/components/store/useCartDetails";
import { cart } from "@/lib/cart";
import { brl } from "@/lib/format";
import { shippingLabel } from "@/components/orders/OrderParts";
import { checkoutAttempt, checkoutBlocked, deliveryError } from "@/lib/checkout";

export const Route = createFileRoute("/_authenticated/checkout")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Finalizar pedido — ALTMan" },
      { name: "description", content: "Informe seus dados de entrega para finalizar o pedido." },
      { property: "og:title", content: "Finalizar pedido — ALTMan" },
      { property: "og:description", content: "Informe seus dados de entrega para finalizar o pedido." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Checkout,
});

const empty = { name: "", phone: "", cep: "", street: "", number: "", complement: "", district: "", city: "", state: "", notes: "" };

function Checkout() {
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();
  const { lines, items, problems, missing, error: cartError, refresh: refreshCart, loading, total } = useCartDetails();
  const [f, setF] = useState(empty);
  const [sending, setSending] = useState(false);
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState<{ code: string; discount: number; subtotal: number } | null>(null);
  const [checking, setChecking] = useState(false);
  const [couponError, setCouponError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [reloading, setReloading] = useState(false);
  const couponSequence = useRef(0);
  const attempt = useRef<{ fingerprint: string; key: string } | null>(null);
  const submitLock = useRef(false);

  async function applyCoupon(code: string, quiet = false) {
    if (!code.trim()) return;
    const sequence = ++couponSequence.current;
    setCouponError("");
    setChecking(true);
    let data: unknown;
    let error: { message: string } | null = null;
    try {
      const result = await supabase.rpc("check_coupon", { p_code: code.trim(), p_subtotal: total });
      data = result.data; error = result.error;
    } catch { error = { message: "Não foi possível verificar o cupom. Tente novamente." }; }
    if (sequence !== couponSequence.current) return;
    setChecking(false);
    if (error) {
      setCoupon(null);
      setCouponError(error.message);
      toast.error(quiet ? `Cupom removido: ${error.message}` : error.message);
      return;
    }
    const r = data as { code: string; discount: number };
    setCoupon({ code: r.code, discount: Number(r.discount), subtotal: total });
    if (!quiet) toast.success(`Cupom ${r.code} aplicado.`);
  }

  // Recalculate the discount whenever the cart total changes.
  useEffect(() => {
    if (coupon && !loading) applyCoupon(coupon.code, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [total, loading]);

  const discount = coupon?.discount ?? 0;
  const shipping = useQuery({
    queryKey: ["shipping-quote", total - discount],
    enabled: !loading,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("shipping_quote", { p_amount: total - discount });
      if (error) throw error;
      return data as { mode: "combine" | "fixed" | "free"; cost: number };
    },
  });
  const ship = shipping.data;
  const shippingCost = Number(ship?.cost ?? 0);
  const blocked = checkoutBlocked({ sending: sending || reloading, loading, missing: missing.length, problems: problems.length, cartError: !!cartError, items: items.length,
    shippingLoading: shipping.isFetching, shippingError: shipping.isError, shippingReady: !!ship, couponLoading: checking || (!!coupon && coupon.subtotal !== total), couponError: !!couponError });

  // Prefill with the last order's address, or the profile name.
  const { data: prefill } = useQuery({
    queryKey: ["checkout-prefill", user.id],
    queryFn: async () => {
      const [last, profile] = await Promise.all([
        supabase.from("orders").select("customer_name, customer_phone, cep, street, address_number, complement, district, city, state")
          .eq("user_id", user.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
        supabase.from("profiles").select("full_name, phone").eq("id", user.id).maybeSingle(),
      ]);
      return { last: last.data, profile: profile.data };
    },
  });
  useEffect(() => {
    if (!prefill) return;
    const l = prefill.last;
    setF((cur) => ({
      ...cur,
      name: cur.name || l?.customer_name || prefill.profile?.full_name || "",
      phone: cur.phone || l?.customer_phone || prefill.profile?.phone || "",
      cep: cur.cep || l?.cep || "", street: cur.street || l?.street || "", number: cur.number || l?.address_number || "",
      complement: cur.complement || l?.complement || "", district: cur.district || l?.district || "",
      city: cur.city || l?.city || "", state: cur.state || l?.state || "",
    }));
  }, [prefill]);

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  async function lookupCep() {
    const cep = f.cep.replace(/\D/g, "");
    if (cep.length !== 8) return;
    try {
      const r = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      const d = await r.json();
      if (d.erro) { toast.error("CEP não encontrado."); return; }
      setF((cur) => ({ ...cur, street: d.logradouro || cur.street, district: d.bairro || cur.district, city: d.localidade || cur.city, state: d.uf || cur.state }));
    } catch {
      // CEP lookup is a convenience; the customer can still type the address.
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (blocked || submitLock.current || !ship) return;
    const validation = deliveryError(f);
    if (validation) { setSubmitError(validation); toast.error(validation); return; }
    setSubmitError("");
    const customer = { ...f, state: f.state.trim().toUpperCase(), coupon: coupon?.code ?? "", expected_total: Math.round((total - discount + shippingCost) * 100) / 100, expected_shipping_mode: ship.mode };
    const orderItems = items.map((i) => ({ variant_id: i.variantId, quantity: i.quantity })).sort((a, b) => a.variant_id.localeCompare(b.variant_id));
    const fingerprint = JSON.stringify({ user: user.id, items: orderItems, customer });
    const storageKey = `altman-checkout-attempt:${user.id}`;
    if (!attempt.current) {
      try {
        const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
        if (saved && typeof saved.fingerprint === "string" && typeof saved.key === "string" && /^[0-9a-f-]{36}$/i.test(saved.key)) attempt.current = saved;
      } catch { /* Retry still works in memory if browser storage is unavailable. */ }
    }
    attempt.current = checkoutAttempt(attempt.current, fingerprint, () => crypto.randomUUID());
    try { sessionStorage.setItem(storageKey, JSON.stringify(attempt.current)); } catch { /* Keep the in-memory key. */ }
    submitLock.current = true;
    setSending(true);
    try {
      const { data, error } = await supabase.rpc("place_order", { p_items: orderItems, p_customer: { ...customer, request_key: attempt.current.key } });
      if (error) {
        setSubmitError(error.message); toast.error(error.message);
        if (error.message.includes("Valores alterados")) {
          setReloading(true);
          await Promise.all([refreshCart(), shipping.refetch()]);
          setSubmitError("Valores alterados. Resumo atualizado: confira e confirme novamente.");
        }
        return;
      }
      if (!data) throw new Error("Não foi possível confirmar o pedido. Tente novamente.");
      cart.clear(); attempt.current = null;
      try { sessionStorage.removeItem(storageKey); } catch { /* No stored attempt. */ }
      toast.success("Pedido registrado!");
      navigate({ to: "/conta/pedidos/$id", params: { id: data } });
    } catch { setSubmitError("Não foi possível obter a confirmação. Tente novamente; a mesma tentativa será reutilizada."); }
    finally { submitLock.current = false; setSending(false); setReloading(false); }
  }

  if (lines.length === 0)
    return (
      <StoreShell>
        <div className="py-24 text-center">
          <p className="font-display text-3xl">Seu carrinho está vazio</p>
          <Button asChild className="mt-6"><Link to="/loja">Ver produtos</Link></Button>
        </div>
      </StoreShell>
    );

  return (
    <StoreShell>
      <form onSubmit={submit} className="mx-auto grid max-w-6xl gap-10 px-4 py-10 md:px-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <h1 className="border-b-2 border-foreground pb-4 text-6xl leading-none">Finalizar pedido</h1>
          <section className="space-y-4">
            <h2 className="text-2xl">Seus dados</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <F label="Nome completo *"><Input required value={f.name} onChange={set("name")} /></F>
              <F label="Telefone / WhatsApp *"><Input required type="tel" placeholder="(11) 99999-9999" value={f.phone} onChange={set("phone")} /></F>
            </div>
            <p className="text-xs text-muted-foreground">E-mail do pedido: {user.email}</p>
          </section>
          <section className="space-y-4">
            <h2 className="text-2xl">Endereço de entrega</h2>
            <div className="grid gap-4 sm:grid-cols-[160px_1fr_120px]">
              <F label="CEP *"><Input required inputMode="numeric" value={f.cep} onChange={set("cep")} onBlur={lookupCep} /></F>
              <F label="Rua *"><Input required value={f.street} onChange={set("street")} /></F>
              <F label="Número *"><Input required value={f.number} onChange={set("number")} /></F>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <F label="Complemento"><Input value={f.complement} onChange={set("complement")} /></F>
              <F label="Bairro"><Input value={f.district} onChange={set("district")} /></F>
            </div>
            <div className="grid gap-4 sm:grid-cols-[1fr_100px]">
              <F label="Cidade *"><Input required value={f.city} onChange={set("city")} /></F>
              <F label="UF *"><Input required maxLength={2} value={f.state} onChange={set("state")} /></F>
            </div>
            <F label="Observações"><Textarea rows={2} value={f.notes} onChange={set("notes")} /></F>
          </section>
        </div>
        <aside className="h-fit space-y-4 border-2 border-foreground bg-card p-5">
          <h2 className="text-2xl">Resumo</h2>
          {loading ? <p className="text-sm text-muted-foreground">Carregando...</p> : (
            <ul className="space-y-2 text-sm">
              {items.map((i) => (
                <li key={i.variantId} className="flex justify-between gap-2">
                  <span>{i.quantity}× {i.name} <span className="text-muted-foreground">({i.color})</span></span>
                  <span>{brl(i.unitPrice * i.quantity)}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="border-t pt-3">
            {coupon ? (
              <div className="flex items-center justify-between text-sm">
                <span>Cupom <span className="font-mono font-semibold">{coupon.code}</span></span>
                <Button type="button" variant="ghost" size="sm" onClick={() => { couponSequence.current++; setChecking(false); setCouponError(""); setCoupon(null); setCouponInput(""); }}>Remover</Button>
              </div>
            ) : (
              <div className="flex gap-2">
                <Input aria-label="Cupom de desconto" placeholder="Cupom de desconto" className="uppercase" value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); applyCoupon(couponInput); } }} />
                <Button type="button" variant="outline" disabled={checking || !couponInput.trim() || loading} onClick={() => applyCoupon(couponInput)}>Aplicar</Button>
              </div>
            )}
          </div>
          {couponError && <div role="alert" className="text-sm text-destructive">{couponError}<Button type="button" variant="ghost" size="sm" onClick={() => { couponSequence.current++; setChecking(false); setCouponError(""); setCoupon(null); setCouponInput(""); }}>Continuar sem cupom</Button></div>}
          <div className="flex justify-between border-t pt-3 text-sm"><span>Subtotal</span><span>{brl(total)}</span></div>
          {discount > 0 && <div className="flex justify-between text-sm text-success"><span>Desconto</span><span>− {brl(discount)}</span></div>}
          <div className="flex justify-between text-sm"><span>Frete</span><span className={ship?.mode === "combine" ? "text-muted-foreground" : ""}>{shipping.isFetching ? "Calculando..." : shipping.isError ? "Indisponível" : shippingLabel(ship?.mode, shippingCost)}</span></div>
          <div className="flex justify-between border-t pt-3 font-display text-3xl"><span>Total</span><span>{!ship || shipping.isFetching || shipping.isError || checking ? "—" : brl(total - discount + shippingCost)}</span></div>
          {shipping.isError && <p role="alert" className="text-sm text-destructive">Não foi possível calcular o frete. <Button type="button" variant="outline" onClick={() => shipping.refetch()}>Tentar novamente</Button></p>}
          <p className="text-xs text-muted-foreground">
            {ship?.mode === "combine"
              ? "Depois de confirmar, a ALTMan entra em contato pelo telefone informado para combinar o frete."
              : "Depois de confirmar, você vê as instruções de pagamento na página do pedido."}{" "}
            Os produtos ficam reservados para você.
          </p>
          {(problems.length > 0 || missing.length > 0 || cartError) && <p role="alert" className="text-sm text-primary">Há itens indisponíveis ou não foi possível atualizar o carrinho. <Link to="/carrinho" className="underline">Revise o carrinho</Link>.</p>}
          {submitError && <p role="alert" className="text-sm text-destructive">{submitError}</p>}
          <Button type="submit" size="lg" className="w-full" disabled={blocked}>
            {sending ? "Enviando..." : "Confirmar pedido"}
          </Button>
        </aside>
      </form>
    </StoreShell>
  );
}

function F({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block space-y-1.5"><span className="text-sm font-medium">{label}</span>{children}</label>;
}
