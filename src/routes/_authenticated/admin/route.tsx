import { createFileRoute, Link, Outlet, useNavigate } from "@tanstack/react-router";
import { Boxes, LayoutDashboard, LogOut, Package, Tags, Truck, Award, ShoppingCart, Store, Users, BarChart3, ShieldCheck, TicketPercent, Settings } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useMyRoles } from "@/components/admin/useMyRoles";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Painel — ALTMan" },
      { name: "description", content: "Painel administrativo ALTMan." },
      { property: "og:title", content: "Painel — ALTMan" },
      { property: "og:description", content: "Painel administrativo ALTMan." },
    ],
  }),
  component: AdminLayout,
});

const nav = [
  { to: "/admin", label: "Visão geral", icon: LayoutDashboard, exact: true },
  { to: "/admin/pedidos", label: "Pedidos", icon: ShoppingCart },
  { to: "/admin/clientes", label: "Clientes", icon: Users },
  { to: "/admin/relatorios", label: "Relatórios", icon: BarChart3 },
  { to: "/admin/cupons", label: "Cupons", icon: TicketPercent },
  { to: "/admin/produtos", label: "Produtos", icon: Package },
  { to: "/admin/estoque", label: "Estoque", icon: Boxes },
  { to: "/admin/categorias", label: "Categorias", icon: Tags },
  { to: "/admin/marcas", label: "Marcas", icon: Award },
  { to: "/admin/fornecedores", label: "Fornecedores", icon: Truck },
  { to: "/admin/equipe", label: "Equipe", icon: ShieldCheck, adminOnly: true },
  { to: "/admin/configuracoes", label: "Configurações", icon: Settings, adminOnly: true },
] as const;

function AdminLayout() {
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();
  const { isLoading, isStaff, isAdmin } = useMyRoles(user.id);
  const links = nav.filter((n) => !("adminOnly" in n) || isAdmin);

  async function logout() {
    await supabase.auth.signOut();
    navigate({ to: "/auth" });
  }

  if (isLoading) return <div className="p-10 text-muted-foreground">Carregando...</div>;
  if (!isStaff)
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-8 text-center">
        <h1 className="text-4xl">Acesso restrito</h1>
        <p className="text-muted-foreground">Sua conta não tem permissão para acessar o painel.</p>
        <div className="flex gap-2">
          <Button asChild><Link to="/loja">Ir para a loja</Link></Button>
          <Button variant="outline" onClick={logout}>Sair</Button>
        </div>
      </div>
    );

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col bg-sidebar text-sidebar-foreground md:flex">
        <Link to="/" className="px-6 py-6 font-display text-3xl tracking-wider text-sidebar-accent-foreground">
          ALT<span className="text-sidebar-primary">Man</span>
        </Link>
        <nav className="flex-1 space-y-1 px-3">
          {links.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              activeOptions={{ exact: "exact" in n }}
              className="flex items-center gap-3 rounded-sm px-3 py-2 text-sm font-medium transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              activeProps={{ className: "bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary" }}
            >
              <n.icon className="h-4 w-4" />
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="border-t border-sidebar-border p-4 text-xs">
          <Link to="/" className="mb-3 flex items-center gap-2 hover:text-sidebar-primary"><Store className="h-3 w-3" /> Ver loja</Link>
          <p className="truncate opacity-70">{user.email}</p>
          <button onClick={logout} className="mt-2 flex items-center gap-2 hover:text-sidebar-primary">
            <LogOut className="h-3 w-3" /> Sair
          </button>
        </div>
      </aside>
      <div className="flex-1 overflow-x-hidden">
        <div className="flex gap-1 overflow-x-auto bg-sidebar p-2 md:hidden">
          {links.map((n) => (
            <Link key={n.to} to={n.to} activeOptions={{ exact: "exact" in n }}
              className="whitespace-nowrap rounded-sm px-3 py-1.5 text-xs text-sidebar-foreground"
              activeProps={{ className: "bg-sidebar-primary text-sidebar-primary-foreground" }}>
              {n.label}
            </Link>
          ))}
        </div>
        <main className="mx-auto max-w-6xl p-6 md:p-10">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
