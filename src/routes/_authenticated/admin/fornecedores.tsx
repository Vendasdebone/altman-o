import { pageHead } from "@/lib/page-head";
import { createFileRoute } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/admin/PageHeader";
import { SimpleCrud } from "@/components/admin/SimpleCrud";

export const Route = createFileRoute("/_authenticated/admin/fornecedores")({
  head: () => pageHead("Fornecedores", "Cadastro de fornecedores da ALTMan.", true),
  component: Page,
});

function Page() {
  return (
    <>
      <PageHeader title="Fornecedores" subtitle="Cadastro de fornecedores" />
      <SimpleCrud
        queryKey="suppliers"
        columns={["name", "contact_name", "phone", "email"]}
        fields={[
          { key: "name", label: "Razão social / nome", required: true },
          { key: "document", label: "CNPJ / CPF" },
          { key: "contact_name", label: "Contato" },
          { key: "phone", label: "Telefone" },
          { key: "email", label: "E-mail", type: "email" },
          { key: "notes", label: "Observações" },
        ]}
        load={async () => { const { data, error } = await supabase.from("suppliers").select("*").order("name"); if (error) throw error; return data; }}
        save={async (v, id) => {
          const row = { name: v("name") ?? "", document: v("document"), contact_name: v("contact_name"), phone: v("phone"), email: v("email"), notes: v("notes") };
          const { error } = id ? await supabase.from("suppliers").update(row).eq("id", id) : await supabase.from("suppliers").insert(row);
          if (error) throw error;
        }}
        remove={async (id) => { const { error } = await supabase.from("suppliers").delete().eq("id", id); if (error) throw error; }}
      />
    </>
  );
}
