import { pageHead } from "@/lib/page-head";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Trash2, Upload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { PageHeader } from "@/components/admin/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { slugify, statusLabels } from "@/lib/format";
import { useMyRoles } from "@/components/admin/useMyRoles";

export const Route = createFileRoute("/_authenticated/admin/produtos/$id")({
  head: () => pageHead("Editar produto", "Cadastro de produtos, variações e fotos ALTMan.", true),
  component: Page,
});

type Status = Database["public"]["Enums"]["product_status"];
const empty = {
  name: "", description: "", brand_id: "", category_id: "", supplier_id: "",
  price: "", promo_price: "", cost: "", sku: "", barcode: "",
  weight_g: "", length_cm: "", width_cm: "", height_cm: "",
  status: "available" as Status, featured: false,
};
const selectCls = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm";
const num = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")));

function Page() {
  const { user } = Route.useRouteContext();
  const { isAdmin, isLoading: rolesLoading } = useMyRoles(user.id);
  const { id } = Route.useParams();
  const isNew = id === "novo";
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [f, setF] = useState(empty);

  const { data: opts } = useQuery({
    queryKey: ["product-options"],
    queryFn: async () => {
      const [b, c, s] = await Promise.all([
        supabase.from("brands").select("id, name").order("name"),
        supabase.from("categories").select("id, name, parent_id").order("sort_order"),
        supabase.from("suppliers").select("id, name").order("name"),
      ]);
      return { brands: b.data ?? [], cats: c.data ?? [], suppliers: s.data ?? [] };
    },
  });

  const { data: product } = useQuery({
    queryKey: ["product", id],
    enabled: !isNew,
    queryFn: async () => {
      const { data, error } = await supabase.from("products").select("*").eq("id", id).single();
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    if (!product) return;
    const s = (v: unknown) => (v == null ? "" : String(v));
    setF({
      name: product.name, description: s(product.description), brand_id: s(product.brand_id),
      category_id: s(product.category_id), supplier_id: s(product.supplier_id),
      price: s(product.price), promo_price: s(product.promo_price), cost: s(product.cost),
      sku: s(product.sku), barcode: s(product.barcode), weight_g: s(product.weight_g),
      length_cm: s(product.length_cm), width_cm: s(product.width_cm), height_cm: s(product.height_cm),
      status: product.status, featured: product.featured,
    });
  }, [product]);

  const save = useMutation({
    mutationFn: async () => {
      const price = num(f.price) ?? 0;
      const promo = num(f.promo_price);
      if (promo != null && promo >= price) throw new Error("O preço promocional deve ser menor que o preço de venda.");
      const row = {
        name: f.name.trim(), description: f.description || null,
        brand_id: f.brand_id || null, category_id: f.category_id || null, supplier_id: f.supplier_id || null,
        ...(isAdmin ? { price, promo_price: promo, cost: num(f.cost) ?? 0 } : {}),
        sku: f.sku.trim() || null, barcode: f.barcode.trim() || null,
        weight_g: num(f.weight_g), length_cm: num(f.length_cm), width_cm: num(f.width_cm), height_cm: num(f.height_cm),
        status: f.status, featured: f.featured,
      };
      if (isNew) {
        if (!isAdmin) throw new Error("Apenas administradores podem criar produtos.");
        const { data, error } = await supabase.from("products")
          .insert({ ...row, slug: `${slugify(row.name)}-${Date.now().toString(36)}` }).select("id").single();
        if (error) throw error;
        return data.id;
      }
      const { error } = await supabase.from("products").update(row).eq("id", id);
      if (error) throw error;
      return id;
    },
    onSuccess: (newId) => {
      toast.success("Produto salvo.");
      qc.invalidateQueries({ queryKey: ["products"] });
      qc.invalidateQueries({ queryKey: ["product", newId] });
      if (isNew) navigate({ to: "/admin/produtos/$id", params: { id: newId } });
    },
    onError: (e: Error) => toast.error(e.message.includes("duplicate") ? "SKU já utilizado por outro produto." : e.message),
  });

  const del = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("products").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Produto excluído."); qc.invalidateQueries({ queryKey: ["products"] }); navigate({ to: "/admin/produtos" }); },
    onError: (e: Error) => toast.error(e.message),
  });

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setF({ ...f, [k]: e.target.value });

  if (rolesLoading) return <p className="text-muted-foreground">Carregando...</p>;
  if (isNew && !isAdmin) return <><PageHeader title="Novo produto" /><p>Apenas administradores podem criar produtos.</p></>;

  return (
    <>
      <PageHeader title={isNew ? "Novo produto" : f.name || "Produto"}
        action={<Link to="/admin/produtos" className="text-sm text-muted-foreground hover:text-primary">← Voltar</Link>} />
      <form className="grid gap-8 lg:grid-cols-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <div className="space-y-5 lg:col-span-2">
          <Section title="Informações">
            <Field label="Nome *"><Input required value={f.name} onChange={set("name")} /></Field>
            <Field label="Descrição"><Textarea rows={4} value={f.description} onChange={set("description")} /></Field>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Marca">
                <select className={selectCls} value={f.brand_id} onChange={set("brand_id")}>
                  <option value="">—</option>{opts?.brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </Field>
              <Field label="Categoria">
                <select className={selectCls} value={f.category_id} onChange={set("category_id")}>
                  <option value="">—</option>
                  {opts?.cats.map((c) => <option key={c.id} value={c.id}>{c.parent_id ? `↳ ${c.name}` : c.name}</option>)}
                </select>
              </Field>
              <Field label="Fornecedor">
                <select className={selectCls} value={f.supplier_id} onChange={set("supplier_id")}>
                  <option value="">—</option>{opts?.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </Field>
            </div>
          </Section>
          <Section title="Preços">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Preço de venda (R$) *"><Input required disabled={!isAdmin} inputMode="decimal" value={f.price} onChange={set("price")} /></Field>
              <Field label="Preço promocional (R$)"><Input disabled={!isAdmin} inputMode="decimal" value={f.promo_price} onChange={set("promo_price")} /></Field>
              <Field label="Custo de aquisição (R$)"><Input disabled={!isAdmin} inputMode="decimal" value={f.cost} onChange={set("cost")} /></Field>
            </div>
          </Section>
          <Section title="Códigos e logística">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="SKU"><Input value={f.sku} onChange={set("sku")} /></Field>
              <Field label="Código de barras"><Input value={f.barcode} onChange={set("barcode")} /></Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-4">
              <Field label="Peso (g)"><Input inputMode="numeric" value={f.weight_g} onChange={set("weight_g")} /></Field>
              <Field label="Comp. (cm)"><Input inputMode="decimal" value={f.length_cm} onChange={set("length_cm")} /></Field>
              <Field label="Larg. (cm)"><Input inputMode="decimal" value={f.width_cm} onChange={set("width_cm")} /></Field>
              <Field label="Alt. (cm)"><Input inputMode="decimal" value={f.height_cm} onChange={set("height_cm")} /></Field>
            </div>
          </Section>
          {!isNew && <Variants productId={id} />}
        </div>
        <div className="space-y-5">
          <Section title="Publicação">
            <Field label="Status">
              <select className={selectCls} value={f.status} onChange={set("status")}>
                {Object.entries(statusLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </Field>
            <label className="flex items-center justify-between text-sm">Produto em destaque
              <Switch checked={f.featured} onCheckedChange={(v) => setF({ ...f, featured: v })} />
            </label>
            <Button type="submit" className="w-full" disabled={save.isPending}>{save.isPending ? "Salvando..." : "Salvar produto"}</Button>
            {!isNew && isAdmin && (
              <Button type="button" variant="ghost" className="w-full text-destructive"
                onClick={() => confirm("Excluir este produto definitivamente?") && del.mutate()}>Excluir produto</Button>
            )}
          </Section>
          {isNew ? <p className="text-sm text-muted-foreground">Salve o produto para adicionar cores, estoque e fotos.</p> : <Images productId={id} />}
        </div>
      </form>
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="space-y-4 border bg-card p-5"><h2 className="text-2xl">{title}</h2>{children}</section>;
}
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><Label>{label}</Label>{children}</div>;
}

function Variants({ productId }: { productId: string }) {
  const qc = useQueryClient();
  const [color, setColor] = useState("");
  const [hex, setHex] = useState("#000000");
  const [stock, setStock] = useState("");
  const { data = [] } = useQuery({
    queryKey: ["variants", productId],
    queryFn: async () => {
      const { data, error } = await supabase.from("product_variants").select("*").eq("product_id", productId).order("created_at");
      if (error) throw error;
      return data;
    },
  });
  const refresh = () => { qc.invalidateQueries({ queryKey: ["variants", productId] }); qc.invalidateQueries({ queryKey: ["products"] }); };

  const add = useMutation({
    mutationFn: async () => {
      const { data: v, error } = await supabase.from("product_variants")
        .insert({ product_id: productId, color_name: color.trim(), color_hex: hex }).select("id").single();
      if (error) throw error;
      const qty = Math.trunc(Number(stock) || 0);
      if (qty > 0) {
        const { data: u } = await supabase.auth.getUser();
        const m = await supabase.from("stock_movements").insert({ variant_id: v.id, type: "entry", quantity: qty, reason: "Estoque inicial", user_id: u.user!.id });
        if (m.error) throw m.error;
      }
    },
    onSuccess: () => { setColor(""); setStock(""); refresh(); toast.success("Cor adicionada."); },
    onError: (e: Error) => toast.error(e.message),
  });
  const update = useMutation({
    mutationFn: async ({ id, low_stock_threshold }: { id: string; low_stock_threshold: number }) => {
      const { error } = await supabase.from("product_variants").update({ low_stock_threshold }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("product_variants").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Section title="Cores e estoque">
      <p className="text-xs text-muted-foreground">Para alterar quantidades depois, use a tela de Estoque — assim todo movimento fica registrado.</p>
      {data.length > 0 && (
        <table className="w-full text-sm">
          <thead className="text-left text-xs uppercase text-muted-foreground"><tr><th className="py-2">Cor</th><th>Estoque</th><th>Mínimo</th><th /></tr></thead>
          <tbody className="divide-y">
            {data.map((v) => (
              <tr key={v.id}>
                <td className="py-2"><span className="mr-2 inline-block h-4 w-4 rounded-full border align-middle" style={{ background: v.color_hex ?? undefined }} />{v.color_name}</td>
                <td className={v.stock <= v.low_stock_threshold ? "font-semibold text-primary" : ""}>{v.stock}</td>
                <td><Input type="number" min={0} className="h-8 w-20" defaultValue={v.low_stock_threshold}
                  onBlur={(e) => update.mutate({ id: v.id, low_stock_threshold: Math.max(0, Number(e.target.value) || 0) })} /></td>
                <td className="text-right"><Button type="button" size="icon" variant="ghost" aria-label="Remover cor"
                  onClick={() => confirm(`Remover a cor ${v.color_name}?`) && remove.mutate(v.id)}><Trash2 className="h-4 w-4" /></Button></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="flex flex-wrap items-end gap-2 border-t pt-4">
        <Field label="Nova cor"><Input value={color} onChange={(e) => setColor(e.target.value)} placeholder="Ex: Preto" /></Field>
        <Field label="Tom"><input type="color" value={hex} onChange={(e) => setHex(e.target.value)} className="h-9 w-12 cursor-pointer rounded border" /></Field>
        <Field label="Estoque inicial"><Input type="number" min={0} className="w-28" value={stock} onChange={(e) => setStock(e.target.value)} /></Field>
        <Button type="button" disabled={!color.trim() || add.isPending} onClick={() => add.mutate()}>Adicionar</Button>
      </div>
    </Section>
  );
}

function Images({ productId }: { productId: string }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const { data = [] } = useQuery({
    queryKey: ["images", productId],
    queryFn: async () => {
      const { data, error } = await supabase.from("product_images").select("*").eq("product_id", productId).order("sort_order");
      if (error) throw error;
      const { data: session } = await supabase.auth.getSession();
      if (!session.session) throw new Error("Entre novamente para ver as fotos.");
      const token = session.session.access_token;
      return Promise.all(data.map(async (i) => {
        const response = await fetch(`/api/staff-image?id=${i.id}`, {
          headers: { Authorization: `Bearer ${token}` }, cache: "no-store",
        });
        if (!response.ok) throw new Error("Não foi possível carregar as fotos.");
        const blob = await response.blob();
        const src = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Foto inválida."));
          reader.onerror = () => reject(new Error("Foto inválida."));
          reader.readAsDataURL(blob);
        });
        return { ...i, src };
      }));
    },
  });

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    try {
      for (const file of Array.from(files)) {
        if (!file.type.startsWith("image/")) throw new Error("Envie apenas imagens.");
        if (file.size > 5 * 1024 * 1024) throw new Error("Cada imagem deve ter no máximo 5 MB.");
        const path = `${productId}/${crypto.randomUUID()}.${file.name.split(".").pop()}`;
        const up = await supabase.storage.from("products").upload(path, file);
        if (up.error) throw up.error;
        const ins = await supabase.from("product_images").insert({ product_id: productId, path, url: path, sort_order: data.length });
        if (ins.error) throw ins.error;
      }
      toast.success("Fotos enviadas.");
    } catch (e) {
      toast.error((e as Error).message);
    }
    setBusy(false);
    qc.invalidateQueries({ queryKey: ["images", productId] });
  }

  async function remove(id: string, path: string | null) {
    if (path) await supabase.storage.from("products").remove([path]);
    await supabase.from("product_images").delete().eq("id", id);
    qc.invalidateQueries({ queryKey: ["images", productId] });
  }

  return (
    <Section title="Fotos">
      <div className="grid grid-cols-3 gap-2">
        {data.map((i) => (
          <div key={i.id} className="group relative aspect-square overflow-hidden border bg-muted">
            <img src={i.src} alt="" className="h-full w-full object-cover" />
            <button type="button" onClick={() => remove(i.id, i.path)} aria-label="Remover foto"
              className="absolute right-1 top-1 rounded-sm bg-background/90 p-1 opacity-0 group-hover:opacity-100"><Trash2 className="h-3 w-3" /></button>
          </div>
        ))}
      </div>
      <label className="flex cursor-pointer items-center justify-center gap-2 border-2 border-dashed p-4 text-sm text-muted-foreground hover:border-primary hover:text-primary">
        <Upload className="h-4 w-4" />{busy ? "Enviando..." : "Enviar fotos"}
        <input type="file" accept="image/*" multiple className="hidden" disabled={busy} onChange={(e) => upload(e.target.files)} />
      </label>
    </Section>
  );
}
