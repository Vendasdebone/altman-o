import { pageHead } from "@/lib/page-head";
import { createFileRoute } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/admin/PageHeader";
import { SimpleCrud } from "@/components/admin/SimpleCrud";

export const Route = createFileRoute("/_authenticated/admin/marcas")({
  head: () => pageHead("Marcas", "Marcas do catálogo ALTMan.", true),
  component: Page,
});

function Page() {
  return (
    <>
      <PageHeader title="Marcas" subtitle="Marcas exibidas na loja" />
      <SimpleCrud
        queryKey="brands"
        columns={["name"]}
        fields={[{ key: "name", label: "Nome", required: true }, { key: "logo_url", label: "URL do logotipo" }]}
        load={async () => { const { data, error } = await supabase.from("brands").select("*").order("name"); if (error) throw error; return data; }}
        save={async (v, id) => {
          const row = { name: v("name") ?? "", logo_url: v("logo_url") };
          const { error } = id ? await supabase.from("brands").update(row).eq("id", id) : await supabase.from("brands").insert(row);
          if (error) throw error;
        }}
        remove={async (id) => { const { error } = await supabase.from("brands").delete().eq("id", id); if (error) throw error; }}
      />
    </>
  );
}
