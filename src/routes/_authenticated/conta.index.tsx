import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { StoreShell } from "@/components/store/StoreShell";
import { StatusBadge } from "@/components/orders/OrderParts";
import { brl, dateTime } from "@/lib/format";
import { PasswordForm } from "@/components/store/PasswordForm";

export const Route = createFileRoute("/_authenticated/conta/")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Minha conta — ALTMan" },
      { name: "description", content: "Seus pedidos na ALTMan." },
      { property: "og:title", content: "Minha conta — ALTMan" },
      { property: "og:description", content: "Seus pedidos na ALTMan." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Account,
});

function Account() {
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();
  const { data, isLoading } = useQuery({
    queryKey: ["my-orders", user.id],
    queryFn: async () => {
      const [orders, roles] = await Promise.all([
        supabase.from("orders").select("id, number, status, total, created_at").eq("user_id", user.id).order("created_at", { ascending: false }),
        supabase.from("user_roles").select("role").eq("user_id", user.id),
      ]);
      if (orders.error) throw orders.error;
      return { orders: orders.data, staff: !!roles.data?.some((r) => r.role === "admin" || r.role === "employee") };
    },
  });

  async function logout() {
    await supabase.auth.signOut();
    navigate({ to: "/" });
  }

  return (
    <StoreShell>
      <div className="mx-auto max-w-4xl px-4 py-10 md:px-6">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b-2 border-foreground pb-4">
          <div>
            <h1 className="text-6xl leading-none">Minha conta</h1>
            <p className="mt-1 text-sm text-muted-foreground">{user.email}</p>
          </div>
          <div className="flex gap-2">
            {data?.staff && <Button asChild variant="outline"><Link to="/admin">Painel da loja</Link></Button>}
            <Button variant="ghost" onClick={logout}>Sair</Button>
          </div>
        </div>
        <ProfileForm userId={user.id} />
        <PasswordForm />
        <h2 className="mb-4 text-3xl">Meus pedidos</h2>
        {isLoading ? <p className="text-muted-foreground">Carregando...</p> : !data?.orders.length ? (
          <div className="border bg-card p-8 text-center">
            <p className="text-muted-foreground">Você ainda não fez nenhum pedido.</p>
            <Button asChild className="mt-4"><Link to="/loja">Ver produtos</Link></Button>
          </div>
        ) : (
          <ul className="divide-y border bg-card">
            {data.orders.map((o) => (
              <li key={o.id}>
                <Link to="/conta/pedidos/$id" params={{ id: o.id }} className="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-muted/50">
                  <div>
                    <p className="font-semibold">Pedido #{o.number}</p>
                    <p className="text-xs text-muted-foreground">{dateTime(o.created_at)}</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <StatusBadge status={o.status} />
                    <span className="font-display text-xl">{brl(o.total)}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </StoreShell>
  );
}

function ProfileForm({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ full_name: "", phone: "", cpf: "" });
  const { data } = useQuery({
    queryKey: ["my-profile", userId],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("full_name, phone, cpf").eq("id", userId).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  useEffect(() => {
    if (data) setF({ full_name: data.full_name ?? "", phone: data.phone ?? "", cpf: data.cpf ?? "" });
  }, [data]);

  const save = useMutation({
    mutationFn: async () => {
      const cpf = f.cpf.replace(/\D/g, "");
      if (cpf && cpf.length !== 11) throw new Error("CPF deve ter 11 números.");
      const { error } = await supabase.from("profiles")
        .update({ full_name: f.full_name.trim() || null, phone: f.phone.trim() || null, cpf: cpf || null })
        .eq("id", userId);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Dados salvos."); qc.invalidateQueries({ queryKey: ["my-profile", userId] }); },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <section className="mb-10">
      <h2 className="mb-4 text-3xl">Meus dados</h2>
      <form className="grid items-end gap-3 border bg-card p-5 sm:grid-cols-[1fr_1fr_1fr_auto]" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <div className="space-y-1.5"><Label htmlFor="p-name">Nome</Label><Input id="p-name" value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></div>
        <div className="space-y-1.5"><Label htmlFor="p-phone">Telefone / WhatsApp</Label><Input id="p-phone" type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></div>
        <div className="space-y-1.5"><Label htmlFor="p-cpf">CPF (opcional)</Label><Input id="p-cpf" inputMode="numeric" value={f.cpf} onChange={(e) => setF({ ...f, cpf: e.target.value })} /></div>
        <Button type="submit" disabled={save.isPending}>Salvar</Button>
      </form>
    </section>
  );
}
