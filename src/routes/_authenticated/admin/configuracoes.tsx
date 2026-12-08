import { pageHead } from "@/lib/page-head";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/admin/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useMyRoles } from "@/components/admin/useMyRoles";
import { normalizePixKey, pixKeyError, pixKeyTypeLabels, type PixKeyType } from "@/lib/pix";

export const Route = createFileRoute("/_authenticated/admin/configuracoes")({
  head: () => pageHead("Configurações", "Pagamento, frete e informações da loja ALTMan.", true),
  component: Page,
});

const empty = {
  whatsapp: "", instagram: "", contact_email: "", announcement: "",
  pix_key: "", pix_key_type: "phone" as PixKeyType, pix_name: "", pix_city: "",
  auto_cancel_hours: "",
  shipping_mode: "combine", shipping_fixed: "", free_shipping_min: "",
  about: "", exchange_policy: "", privacy_policy: "",
};
type Form = typeof empty;
const selectCls = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm";
const num = (s: string) => Number(s.replace(",", "."));

function Page() {
  const { user } = Route.useRouteContext();
  const { isAdmin, isLoading: rolesLoading } = useMyRoles(user.id);
  const qc = useQueryClient();
  const [f, setF] = useState<Form>(empty);

  const { data, isLoading } = useQuery({
    queryKey: ["admin-settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("store_settings").select("*").maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  useEffect(() => {
    if (!data) return;
    setF({
      whatsapp: data.whatsapp ?? "", instagram: data.instagram ?? "", contact_email: data.contact_email ?? "",
      announcement: data.announcement ?? "", pix_key: data.pix_key ?? "",
      pix_key_type: (data.pix_key_type as PixKeyType | null) ?? "phone", pix_name: data.pix_name ?? "", pix_city: data.pix_city ?? "",
      auto_cancel_hours: data.auto_cancel_hours ? String(data.auto_cancel_hours) : "",
      shipping_mode: data.shipping_mode, shipping_fixed: Number(data.shipping_fixed) ? String(data.shipping_fixed).replace(".", ",") : "",
      free_shipping_min: data.free_shipping_min ? String(data.free_shipping_min).replace(".", ",") : "",
      about: data.about ?? "", exchange_policy: data.exchange_policy ?? "", privacy_policy: data.privacy_policy ?? "",
    });
  }, [data]);

  const save = useMutation({
    mutationFn: async () => {
      const key = f.pix_key.trim();
      if (key) {
        const err = pixKeyError(f.pix_key_type, key);
        if (err) throw new Error(`Chave Pix: ${err}`);
        if (!f.pix_name.trim() || !f.pix_city.trim()) throw new Error("Informe o nome e a cidade de quem recebe o Pix.");
      }
      const fixed = f.shipping_fixed ? num(f.shipping_fixed) : 0;
      const freeMin = f.free_shipping_min ? num(f.free_shipping_min) : null;
      if (!Number.isFinite(fixed) || fixed < 0) throw new Error("Valor do frete inválido.");
      if (freeMin != null && !(freeMin > 0)) throw new Error("Valor para frete grátis inválido.");
      const t = (s: string) => s.trim() || null;
      const { error } = await supabase.from("store_settings").update({
        whatsapp: t(f.whatsapp), instagram: t(f.instagram), contact_email: t(f.contact_email), announcement: t(f.announcement),
        pix_key: key ? normalizePixKey(f.pix_key_type, key) : null, pix_key_type: key ? f.pix_key_type : null,
        pix_name: t(f.pix_name), pix_city: t(f.pix_city),
        auto_cancel_hours: f.auto_cancel_hours ? Number(f.auto_cancel_hours) : null,
        shipping_mode: f.shipping_mode, shipping_fixed: fixed, free_shipping_min: freeMin,
        about: t(f.about), exchange_policy: t(f.exchange_policy), privacy_policy: t(f.privacy_policy),
      }).eq("id", true);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Configurações salvas.");
      qc.invalidateQueries({ queryKey: ["admin-settings"] });
      qc.invalidateQueries({ queryKey: ["store-settings"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setF({ ...f, [k]: e.target.value });

  if (rolesLoading || isLoading) return <p className="text-muted-foreground">Carregando...</p>;
  if (!isAdmin)
    return (<><PageHeader title="Configurações" /><p className="text-muted-foreground">Apenas administradores podem alterar as configurações da loja.</p></>);

  return (
    <>
      <PageHeader title="Configurações" subtitle="Pagamento, frete, contatos e textos da loja" />
      <form className="space-y-8" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Section title="Pix" hint="O cliente vê o QR Code e o código copia e cola com o valor do pedido. Você confere o recebimento no seu banco e marca o pedido como pago.">
          <div className="grid gap-4 md:grid-cols-[180px_1fr]">
            <Field label="Tipo de chave" id="pix-type">
              <select id="pix-type" className={selectCls} value={f.pix_key_type} onChange={set("pix_key_type")}>
                {Object.entries(pixKeyTypeLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </Field>
            <Field label="Chave Pix" id="pix-key"><Input id="pix-key" value={f.pix_key} onChange={set("pix_key")} placeholder="Deixe vazio para não mostrar Pix" /></Field>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Nome de quem recebe" id="pix-name"><Input id="pix-name" maxLength={60} value={f.pix_name} onChange={set("pix_name")} /></Field>
            <Field label="Cidade" id="pix-city"><Input id="pix-city" maxLength={40} value={f.pix_city} onChange={set("pix_city")} /></Field>
          </div>
          <Field label="Cancelar pedidos não pagos depois de" id="auto-cancel">
            <select id="auto-cancel" className={selectCls} value={f.auto_cancel_hours} onChange={set("auto_cancel_hours")}>
              <option value="">Nunca (eu cancelo manualmente)</option>
              {[2, 6, 12, 24, 48, 72, 168].map((h) => <option key={h} value={h}>{h < 48 ? `${h} horas` : `${h / 24} dias`}</option>)}
            </select>
          </Field>
          <p className="text-xs text-muted-foreground">Confira os recebimentos no banco e marque os pedidos como pagos antes do prazo. Pedidos sem confirmação são cancelados, mesmo se o cliente já tiver feito o Pix. A verificação acontece de hora em hora.</p>
        </Section>

        <Section title="Frete">
          <Field label="Como cobrar" id="ship-mode">
            <select id="ship-mode" className={selectCls} value={f.shipping_mode} onChange={set("shipping_mode")}>
              <option value="combine">A combinar (você define o frete em cada pedido)</option>
              <option value="fixed">Valor fixo</option>
            </select>
          </Field>
          {f.shipping_mode === "fixed" && (
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Valor do frete (R$)" id="ship-fixed"><Input id="ship-fixed" inputMode="decimal" placeholder="0 = grátis" value={f.shipping_fixed} onChange={set("shipping_fixed")} /></Field>
              <Field label="Frete grátis a partir de (R$)" id="ship-free"><Input id="ship-free" inputMode="decimal" placeholder="Opcional" value={f.free_shipping_min} onChange={set("free_shipping_min")} /></Field>
            </div>
          )}
        </Section>

        <Section title="Contatos e aviso">
          <div className="grid gap-4 md:grid-cols-3">
            <Field label="WhatsApp" id="s-wa"><Input id="s-wa" type="tel" value={f.whatsapp} onChange={set("whatsapp")} placeholder="(11) 99999-9999" /></Field>
            <Field label="Instagram" id="s-ig"><Input id="s-ig" value={f.instagram} onChange={set("instagram")} placeholder="@altman" /></Field>
            <Field label="E-mail de contato" id="s-mail"><Input id="s-mail" type="email" value={f.contact_email} onChange={set("contact_email")} /></Field>
          </div>
          <Field label="Faixa de aviso no topo da loja" id="s-ann"><Input id="s-ann" maxLength={120} value={f.announcement} onChange={set("announcement")} placeholder="Opcional" /></Field>
        </Section>

        <Section title="Páginas da loja" hint="Cada página aparece no rodapé quando tiver texto.">
          <Field label="Sobre a ALTMan" id="s-about"><Textarea id="s-about" rows={5} value={f.about} onChange={set("about")} /></Field>
          <Field label="Trocas e devoluções" id="s-exch"><Textarea id="s-exch" rows={6} value={f.exchange_policy} onChange={set("exchange_policy")} /></Field>
          <Field label="Política de privacidade" id="s-priv"><Textarea id="s-priv" rows={6} value={f.privacy_policy} onChange={set("privacy_policy")} /></Field>
        </Section>

        <Button type="submit" size="lg" disabled={save.isPending}>Salvar configurações</Button>
      </form>
    </>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4 border bg-card p-5">
      <div><h2 className="text-2xl">{title}</h2>{hint && <p className="text-sm text-muted-foreground">{hint}</p>}</div>
      {children}
    </section>
  );
}
function Field({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><Label htmlFor={id}>{label}</Label>{children}</div>;
}
