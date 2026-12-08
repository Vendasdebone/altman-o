import { pageHead } from "@/lib/page-head";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Pencil, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { PageHeader } from "@/components/admin/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { brl } from "@/lib/format";
import { useMyRoles } from "@/components/admin/useMyRoles";

export const Route = createFileRoute("/_authenticated/admin/cupons")({
  head: () => pageHead("Cupons", "Cupons de desconto da loja ALTMan.", true),
  component: Page,
});

type Coupon = Database["public"]["Tables"]["coupons"]["Row"];
type Kind = Database["public"]["Enums"]["coupon_kind"];

const empty = { code: "", kind: "percent" as Kind, value: "", min_subtotal: "", max_uses: "", once_per_customer: false, starts_at: "", ends_at: "", active: true };
type Form = typeof empty;

const toDateInput = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("sv-SE") : "");
const shortDate = (iso: string) => new Date(iso).toLocaleDateString("pt-BR");

function couponState(c: Coupon) {
  const now = Date.now();
  if (!c.active) return "Pausado";
  if (c.starts_at && now < Date.parse(c.starts_at)) return "Agendado";
  if (c.ends_at && now > Date.parse(c.ends_at)) return "Expirado";
  if (c.max_uses != null && c.used_count >= c.max_uses) return "Esgotado";
  return "Ativo";
}

function Page() {
  const { user } = Route.useRouteContext();
  const { isAdmin } = useMyRoles(user.id);
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Coupon | "new" | null>(null);
  const [f, setF] = useState<Form>(empty);

  const { data = [], isLoading } = useQuery({
    queryKey: ["coupons"],
    queryFn: async () => {
      const { data, error } = await supabase.from("coupons").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  function open(c: Coupon | "new") {
    setEditing(c);
    setF(c === "new" ? empty : {
      code: c.code, kind: c.kind, value: String(c.value), min_subtotal: Number(c.min_subtotal) ? String(c.min_subtotal) : "",
      max_uses: c.max_uses ? String(c.max_uses) : "", once_per_customer: c.once_per_customer,
      starts_at: toDateInput(c.starts_at), ends_at: toDateInput(c.ends_at), active: c.active,
    });
  }

  const save = useMutation({
    mutationFn: async () => {
      const code = f.code.trim().toUpperCase().replace(/\s+/g, "");
      const value = Number(f.value.replace(",", "."));
      if (!/^[A-Z0-9_-]{3,30}$/.test(code)) throw new Error("Código: 3 a 30 letras ou números, sem espaços.");
      if (!(value > 0)) throw new Error("Informe o valor do desconto.");
      if (f.kind === "percent" && value > 100) throw new Error("Porcentagem máxima é 100%.");
      if (f.starts_at && f.ends_at && f.ends_at < f.starts_at) throw new Error("A data final é antes da inicial.");
      const row = {
        code, kind: f.kind, value,
        min_subtotal: f.min_subtotal ? Number(f.min_subtotal.replace(",", ".")) : 0,
        max_uses: f.max_uses ? Math.trunc(Number(f.max_uses)) : null,
        once_per_customer: f.once_per_customer,
        starts_at: f.starts_at ? new Date(`${f.starts_at}T00:00:00`).toISOString() : null,
        ends_at: f.ends_at ? new Date(`${f.ends_at}T23:59:59`).toISOString() : null,
        active: f.active,
      };
      const { error } = editing && editing !== "new"
        ? await supabase.from("coupons").update(row).eq("id", editing.id)
        : await supabase.from("coupons").insert(row);
      if (error) throw new Error(error.code === "23505" ? "Já existe um cupom com este código." : error.message);
    },
    onSuccess: () => { toast.success("Cupom salvo."); setEditing(null); qc.invalidateQueries({ queryKey: ["coupons"] }); },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggle = useMutation({
    mutationFn: async (c: Coupon) => {
      const { error } = await supabase.from("coupons").update({ active: !c.active }).eq("id", c.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["coupons"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("coupons").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Cupom excluído."); qc.invalidateQueries({ queryKey: ["coupons"] }); },
    onError: (e: Error) => toast.error(e.message),
  });

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  return (
    <>
      <PageHeader title="Cupons" subtitle="Códigos de desconto para o checkout" action={isAdmin ? <Button onClick={() => open("new")}>Novo cupom</Button> : undefined} />
      <div className="overflow-x-auto border bg-card">
        {isLoading ? <p className="p-4 text-sm text-muted-foreground">Carregando...</p> :
         data.length === 0 ? <p className="p-6 text-sm text-muted-foreground">Nenhum cupom criado ainda.</p> : (
          <table className="w-full text-sm">
            <thead className="bg-muted text-left text-xs uppercase tracking-wider">
              <tr><th className="p-3">Código</th><th className="p-3">Desconto</th><th className="p-3">Regras</th><th className="p-3">Usos</th><th className="p-3">Situação</th><th className="w-36" /></tr>
            </thead>
            <tbody className="divide-y">
              {data.map((c) => {
                const st = couponState(c);
                const rules = [
                  Number(c.min_subtotal) > 0 && `a partir de ${brl(c.min_subtotal)}`,
                  c.once_per_customer && "1 por cliente",
                  c.starts_at && `de ${shortDate(c.starts_at)}`,
                  c.ends_at && `até ${shortDate(c.ends_at)}`,
                ].filter(Boolean).join(" · ");
                return (
                  <tr key={c.id}>
                    <td className="p-3 font-mono font-semibold">{c.code}</td>
                    <td className="p-3">{c.kind === "percent" ? `${Number(c.value)}%` : brl(c.value)}</td>
                    <td className="p-3 text-muted-foreground">{rules || "—"}</td>
                    <td className="p-3">{c.used_count}{c.max_uses ? ` / ${c.max_uses}` : ""}</td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 text-xs font-semibold ${st === "Ativo" ? "bg-success text-primary-foreground" : "bg-muted text-muted-foreground"}`}>{st}</span>
                    </td>
                    <td className="p-2">
                      {isAdmin && <div className="flex items-center justify-end gap-1">
                        <Switch checked={c.active} onCheckedChange={() => toggle.mutate(c)} aria-label={c.active ? "Pausar cupom" : "Ativar cupom"} />
                        <Button size="icon" variant="ghost" onClick={() => open(c)} aria-label="Editar"><Pencil className="h-4 w-4" /></Button>
                        <Button size="icon" variant="ghost" aria-label="Excluir"
                          onClick={() => confirm(`Excluir o cupom ${c.code}? Pedidos que já usaram continuam registrados.`) && del.mutate(c.id)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing === "new" ? "Novo cupom" : "Editar cupom"}</DialogTitle></DialogHeader>
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
            <div className="space-y-1.5">
              <Label htmlFor="c-code">Código</Label>
              <Input id="c-code" required className="font-mono uppercase" placeholder="ALTMAN10" value={f.code} onChange={set("code")} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="c-kind">Tipo</Label>
                <select id="c-kind" className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm" value={f.kind} onChange={set("kind")}>
                  <option value="percent">Porcentagem (%)</option>
                  <option value="fixed">Valor fixo (R$)</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="c-value">{f.kind === "percent" ? "Desconto (%)" : "Desconto (R$)"}</Label>
                <Input id="c-value" required inputMode="decimal" value={f.value} onChange={set("value")} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="c-min">Compra mínima (R$)</Label>
                <Input id="c-min" inputMode="decimal" placeholder="Sem mínimo" value={f.min_subtotal} onChange={set("min_subtotal")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="c-max">Limite de usos</Label>
                <Input id="c-max" type="number" min={1} placeholder="Ilimitado" value={f.max_uses} onChange={set("max_uses")} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="c-start">Válido a partir de</Label>
                <Input id="c-start" type="date" value={f.starts_at} onChange={set("starts_at")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="c-end">Válido até</Label>
                <Input id="c-end" type="date" value={f.ends_at} onChange={set("ends_at")} />
              </div>
            </div>
            <label className="flex items-center justify-between gap-3 text-sm">
              Cada cliente pode usar só uma vez
              <Switch checked={f.once_per_customer} onCheckedChange={(v) => setF({ ...f, once_per_customer: v })} />
            </label>
            <label className="flex items-center justify-between gap-3 text-sm">
              Cupom ativo
              <Switch checked={f.active} onCheckedChange={(v) => setF({ ...f, active: v })} />
            </label>
            <Button type="submit" className="w-full" disabled={save.isPending}>Salvar</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
