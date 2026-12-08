import { pageHead } from "@/lib/page-head";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/admin/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { slugify } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin/categorias")({
  head: () => pageHead("Categorias", "Categorias e subcategorias do catálogo ALTMan.", true),
  component: Page,
});

type Cat = { id: string; name: string; parent_id: string | null; sort_order: number; slug: string };

function Page() {
  const qc = useQueryClient();
  const { data: cats = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: async () => {
      const { data, error } = await supabase.from("categories").select("*").order("sort_order");
      if (error) throw error;
      return data as Cat[];
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["categories"] });
  const run = useMutation({
    mutationFn: async (fn: () => PromiseLike<{ error: { message: string } | null }>) => {
      const { error } = await fn();
      if (error) throw new Error(error.message);
    },
    onSuccess: refresh,
    onError: (e: Error) => toast.error(e.message),
  });

  const roots = cats.filter((c) => !c.parent_id);
  const children = (id: string) => cats.filter((c) => c.parent_id === id);

  const add = (name: string, parent_id: string | null) => {
    const siblings = cats.filter((c) => c.parent_id === parent_id);
    const base = slugify(name);
    const slug = cats.some((c) => c.slug === base) ? `${base}-${Date.now().toString(36)}` : base;
    run.mutate(() => supabase.from("categories").insert({ name, parent_id, slug, sort_order: siblings.length }));
  };

  const move = (c: Cat, dir: -1 | 1) => {
    const siblings = cats.filter((x) => x.parent_id === c.parent_id);
    const i = siblings.findIndex((x) => x.id === c.id);
    const other = siblings[i + dir];
    if (!other) return;
    run.mutate(async () => {
      const a = await supabase.from("categories").update({ sort_order: i + dir }).eq("id", c.id);
      if (a.error) return a;
      return supabase.from("categories").update({ sort_order: i }).eq("id", other.id);
    });
  };

  const rename = (c: Cat, name: string) => {
    if (name && name !== c.name) run.mutate(() => supabase.from("categories").update({ name }).eq("id", c.id));
  };

  const Row = ({ c, list, i, sub }: { c: Cat; list: Cat[]; i: number; sub?: boolean }) => (
    <div className={`flex items-center gap-2 p-2 ${sub ? "pl-10" : ""}`}>
      <Input defaultValue={c.name} className={sub ? "h-8" : "h-9 font-semibold"} onBlur={(e) => rename(c, e.target.value.trim())} />
      <Button size="icon" variant="ghost" disabled={i === 0} onClick={() => move(c, -1)} aria-label="Subir"><ArrowUp className="h-4 w-4" /></Button>
      <Button size="icon" variant="ghost" disabled={i === list.length - 1} onClick={() => move(c, 1)} aria-label="Descer"><ArrowDown className="h-4 w-4" /></Button>
      <Button size="icon" variant="ghost" aria-label="Excluir"
        onClick={() => confirm(`Excluir "${c.name}" e suas subcategorias?`) && run.mutate(() => supabase.from("categories").delete().eq("id", c.id))}>
        <Trash2 className="h-4 w-4" />
      </Button>
    </div>
  );

  return (
    <>
      <PageHeader title="Categorias" subtitle="Organize categorias e subcategorias. Edite o nome e clique fora para salvar." />
      <AddForm placeholder="Nova categoria (ex: Bonés)" onAdd={(n) => add(n, null)} />
      <div className="mt-6 space-y-4">
        {roots.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma categoria ainda.</p>}
        {roots.map((r, i) => (
          <div key={r.id} className="border bg-card">
            <Row c={r} list={roots} i={i} />
            {children(r.id).map((s, j, arr) => <Row key={s.id} c={s} list={arr} i={j} sub />)}
            <div className="p-2 pl-10"><AddForm small placeholder="Nova subcategoria" onAdd={(n) => add(n, r.id)} /></div>
          </div>
        ))}
      </div>
    </>
  );
}

function AddForm({ onAdd, placeholder, small }: { onAdd: (n: string) => void; placeholder: string; small?: boolean }) {
  const [v, setV] = useState("");
  return (
    <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (v.trim()) { onAdd(v.trim()); setV(""); } }}>
      <Input value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder} className={small ? "h-8" : ""} />
      <Button type="submit" size={small ? "sm" : "default"} variant={small ? "outline" : "default"}>Adicionar</Button>
    </form>
  );
}
