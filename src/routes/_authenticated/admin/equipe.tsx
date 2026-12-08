import { pageHead } from "@/lib/page-head";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/admin/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useMyRoles } from "@/components/admin/useMyRoles";

export const Route = createFileRoute("/_authenticated/admin/equipe")({
  head: () => pageHead("Equipe", "Gerenciamento dos acessos da equipe ALTMan.", true),
  component: Page,
});

type Role = "admin" | "employee" | "customer";
const roleLabels: Record<Role, string> = { admin: "Administrador", employee: "Funcionário", customer: "Cliente" };

function Page() {
  const { user } = Route.useRouteContext();
  const { isAdmin, isLoading: rolesLoading } = useMyRoles(user.id);
  const qc = useQueryClient();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("employee");

  const { data = [], isLoading } = useQuery({
    queryKey: ["team"],
    enabled: isAdmin,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_list_team");
      if (error) throw error;
      return data;
    },
  });

  const setAccess = useMutation({
    mutationFn: async ({ email, role }: { email: string; role: Role }) => {
      const { error } = await supabase.rpc("admin_set_role", { p_email: email, p_role: role });
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      toast.success(v.role === "customer" ? "Acesso ao painel removido." : "Acesso atualizado.");
      setEmail("");
      qc.invalidateQueries({ queryKey: ["team"] });
      qc.invalidateQueries({ queryKey: ["customers"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (rolesLoading) return <p className="text-muted-foreground">Carregando...</p>;
  if (!isAdmin)
    return (
      <>
        <PageHeader title="Equipe" />
        <p className="text-muted-foreground">Apenas administradores podem gerenciar a equipe.</p>
      </>
    );

  return (
    <>
      <PageHeader title="Equipe" subtitle="Quem pode acessar o painel" />
      <form className="grid items-end gap-3 border bg-card p-5 md:grid-cols-4"
        onSubmit={(e) => { e.preventDefault(); if (email.trim()) setAccess.mutate({ email: email.trim(), role }); }}>
        <div className="space-y-1.5 md:col-span-2">
          <Label htmlFor="team-email">E-mail da conta</Label>
          <Input id="team-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="pessoa@email.com" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="team-role">Acesso</Label>
          <select id="team-role" className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm" value={role} onChange={(e) => setRole(e.target.value as Role)}>
            <option value="employee">Funcionário</option>
            <option value="admin">Administrador</option>
          </select>
        </div>
        <Button type="submit" disabled={setAccess.isPending}>Dar acesso</Button>
      </form>
      <p className="mt-2 text-xs text-muted-foreground">
        A pessoa precisa criar uma conta na loja antes. Funcionários gerenciam produtos, estoque e pedidos; administradores também gerenciam a equipe.
      </p>

      <div className="mt-8 border bg-card">
        {isLoading ? <p className="p-4 text-sm text-muted-foreground">Carregando...</p> : (
          <ul className="divide-y">
            {data.map((m) => (
              <li key={m.user_id + m.role} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                <div>
                  <p className="font-semibold">{m.full_name || "Sem nome"} {m.user_id === user.id && <span className="text-xs text-muted-foreground">(você)</span>}</p>
                  <p className="text-xs text-muted-foreground">{m.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 text-xs font-semibold uppercase tracking-wider ${m.role === "admin" ? "bg-primary text-primary-foreground" : "bg-muted"}`}>
                    {roleLabels[m.role]}
                  </span>
                  {m.user_id !== user.id && (
                    <>
                      <Button size="sm" variant="outline" disabled={setAccess.isPending}
                        onClick={() => setAccess.mutate({ email: m.email, role: m.role === "admin" ? "employee" : "admin" })}>
                        {m.role === "admin" ? "Tornar funcionário" : "Tornar administrador"}
                      </Button>
                      <Button size="sm" variant="ghost" disabled={setAccess.isPending}
                        onClick={() => confirm(`Remover o acesso de ${m.email} ao painel?`) && setAccess.mutate({ email: m.email, role: "customer" })}>
                        Remover acesso
                      </Button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
