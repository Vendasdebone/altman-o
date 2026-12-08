import { pageHead } from "@/lib/page-head";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { PageHeader } from "@/components/admin/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { dateTime, movementLabels, signedQuantity } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin/estoque")({
  head: () => pageHead("Estoque", "Movimentações e histórico do estoque ALTMan.", true),
  component: Page,
});

type MType = Database["public"]["Enums"]["stock_movement_type"];
const manualTypes: MType[] = ["entry", "purchase", "adjustment", "loss", "return"];
const selectCls = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm";

function Page() {
  const qc = useQueryClient();
  const [variantId, setVariantId] = useState("");
  const [type, setType] = useState<MType>("entry");
  const [qty, setQty] = useState("");
  const [reason, setReason] = useState("");

  const { data: variants = [] } = useQuery({
    queryKey: ["all-variants"],
    queryFn: async () => {
      const { data, error } = await supabase.from("product_variants").select("id, color_name, stock, products(name)").order("created_at");
      if (error) throw error;
      return data;
    },
  });
  const { data: moves = [] } = useQuery({
    queryKey: ["movements"],
    queryFn: async () => {
      const { data, error } = await supabase.from("stock_movements")
        .select("id, type, quantity, reason, user_id, created_at, product_variants(color_name, products(name))")
        .order("created_at", { ascending: false }).limit(200);
      if (error) throw error;
      const ids = [...new Set(data.map((m) => m.user_id).filter(Boolean))] as string[];
      const { data: profiles } = ids.length ? await supabase.from("profiles").select("id, full_name").in("id", ids) : { data: [] };
      return data.map((m) => ({ ...m, who: profiles?.find((p) => p.id === m.user_id)?.full_name ?? "—" }));
    },
  });

  const add = useMutation({
    mutationFn: async () => {
      const n = Number(qty);
      if (!variantId) throw new Error("Selecione o produto e a cor.");
      if (!Number.isFinite(n) || Math.trunc(n) === 0) throw new Error("Informe uma quantidade diferente de zero.");
      if ((type === "loss" || type === "adjustment") && !reason.trim()) throw new Error("Informe o motivo.");
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase.from("stock_movements").insert({
        variant_id: variantId, type, quantity: signedQuantity(type, n), reason: reason.trim() || null, user_id: u.user!.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Movimentação registrada.");
      setQty(""); setReason("");
      ["all-variants", "movements", "products", "dashboard"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <>
      <PageHeader title="Estoque" subtitle="Entradas, ajustes, perdas e histórico completo" />
      <form className="grid items-end gap-3 border bg-card p-5 md:grid-cols-6" onSubmit={(e) => { e.preventDefault(); add.mutate(); }}>
        <div className="space-y-1.5 md:col-span-2">
          <Label>Produto / cor</Label>
          <select className={selectCls} value={variantId} onChange={(e) => setVariantId(e.target.value)}>
            <option value="">Selecione...</option>
            {variants.map((v) => <option key={v.id} value={v.id}>{v.products?.name} — {v.color_name} ({v.stock} un.)</option>)}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label>Tipo</Label>
          <select className={selectCls} value={type} onChange={(e) => setType(e.target.value as MType)}>
            {manualTypes.map((t) => <option key={t} value={t}>{movementLabels[t]}</option>)}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label>{type === "adjustment" ? "Qtd. (+/−)" : "Quantidade"}</Label>
          <Input type="number" value={qty} onChange={(e) => setQty(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>Motivo</Label>
          <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={type === "loss" ? "Obrigatório" : "Opcional"} />
        </div>
        <Button type="submit" disabled={add.isPending}>Registrar</Button>
      </form>
      {variants.length === 0 && <p className="mt-3 text-sm text-muted-foreground">Cadastre produtos com cores para movimentar o estoque.</p>}

      <h2 className="mb-3 mt-10 text-3xl">Histórico</h2>
      <div className="overflow-x-auto border bg-card">
        {moves.length === 0 ? <p className="p-6 text-sm text-muted-foreground">Nenhuma movimentação ainda.</p> : (
          <table className="w-full text-sm">
            <thead className="bg-muted text-left text-xs uppercase tracking-wider">
              <tr><th className="p-3">Data</th><th className="p-3">Produto</th><th className="p-3">Tipo</th><th className="p-3">Qtd.</th><th className="p-3">Motivo</th><th className="p-3">Responsável</th></tr>
            </thead>
            <tbody className="divide-y">
              {moves.map((m) => (
                <tr key={m.id}>
                  <td className="whitespace-nowrap p-3">{dateTime(m.created_at)}</td>
                  <td className="p-3">{m.product_variants?.products?.name} — {m.product_variants?.color_name}</td>
                  <td className="p-3">{movementLabels[m.type]}</td>
                  <td className={`p-3 font-semibold ${m.quantity > 0 ? "text-success" : "text-primary"}`}>{m.quantity > 0 ? "+" : ""}{m.quantity}</td>
                  <td className="p-3 text-muted-foreground">{m.reason ?? "—"}</td>
                  <td className="p-3">{m.who}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
