import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { newPasswordError } from "@/lib/password";

export const Route = createFileRoute("/auth")({
  validateSearch: z.object({ redirect: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Entrar — ALTMan" },
      { name: "description", content: "Acesse sua conta ALTMan." },
      { property: "og:title", content: "Entrar — ALTMan" },
      { property: "og:description", content: "Acesse sua conta ALTMan." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

/** Only same-site paths are accepted as a destination after sign-in. */
function safePath(p: string | undefined) {
  return p && p.startsWith("/") && !p.startsWith("//") ? p : undefined;
}

type Mode = "in" | "up" | "forgot" | "reset";

const titles: Record<Mode, string> = {
  in: "Entrar",
  up: "Criar conta",
  forgot: "Recuperar senha",
  reset: "Criar nova senha",
};

function AuthPage() {
  const { redirect } = Route.useSearch();
  const [mode, setMode] = useState<Mode>("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const router = useRouter();
  const target = safePath(redirect);

  // The reset form opens only from the link e-mailed by Auth (recovery session), never from a plain visit.
  useEffect(() => {
    if (window.location.hash.includes("type=recovery")) setMode("reset");
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setMode("reset");
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function submit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setLoading(true);
    if (mode === "forgot") {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: window.location.origin + "/auth",
      });
      setLoading(false);
      if (error) { toast.error("Não foi possível enviar o e-mail agora. Tente novamente em alguns minutos."); return; }
      // Same answer whether or not the account exists, so the form cannot be used to discover accounts.
      toast.success("Se existir uma conta com esse e-mail, enviamos um link para criar uma nova senha.");
      setMode("in");
      return;
    }
    if (mode === "reset") {
      const invalid = newPasswordError(password, confirmation);
      if (invalid) { setLoading(false); toast.error(invalid); return; }
      const { error } = await supabase.auth.updateUser({ password });
      setLoading(false);
      if (error) {
        toast.error(
          error.code === "same_password" ? "A nova senha deve ser diferente da anterior."
          : error.code === "weak_password" ? "Essa senha é fraca demais. Escolha outra."
          : "Link inválido ou expirado. Peça um novo em \"Esqueci minha senha\".",
        );
        return;
      }
      setPassword(""); setConfirmation("");
      window.history.replaceState(null, "", window.location.pathname);
      toast.success("Senha alterada. Você já está conectado.");
      navigate({ to: "/conta" });
      return;
    }
    if (mode === "in") {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) { setLoading(false); toast.error("E-mail ou senha inválidos."); return; }
      if (target) { router.history.push(target); return; }
      const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", data.user.id);
      setLoading(false);
      const staff = roles?.some((r) => r.role === "admin" || r.role === "employee");
      navigate({ to: staff ? "/admin" : "/conta" });
    } else {
      if (password.length < 8) {
        setLoading(false);
        toast.error("A senha precisa ter ao menos 8 caracteres."); return;
      }
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: window.location.origin + (target ?? "/conta"), data: { full_name: name } },
      });
      setLoading(false);
      if (error) { toast.error(error.message); return; }
      toast.success("Conta criada! Confirme pelo link enviado ao seu e-mail.");
      setMode("in");
    }
  }

  const showEmail = mode !== "reset";
  const showPassword = mode !== "forgot";

  return (
    <div className="grid min-h-screen md:grid-cols-2">
      <div className="hidden flex-col justify-between bg-ink p-12 text-ink-foreground stripe-bg md:flex">
        <Link to="/" className="font-display text-5xl tracking-wider">
          ALT<span className="text-primary">Man</span>
        </Link>
        <p className="font-display text-6xl leading-none">
          Aba curva. <br /> <span className="text-primary">Atitude reta.</span>
        </p>
      </div>
      <div className="flex items-center justify-center p-8">
        <form onSubmit={submit} className="w-full max-w-sm space-y-5">
          <Link to="/" className="font-display text-4xl tracking-wider md:hidden">ALT<span className="text-primary">Man</span></Link>
          <h1 className="text-4xl">{titles[mode]}</h1>
          {mode === "in" && target === "/checkout" && <p className="text-sm text-muted-foreground">Entre ou crie sua conta para finalizar o pedido.</p>}
          {mode === "forgot" && <p className="text-sm text-muted-foreground">Informe o e-mail da sua conta e enviaremos um link para criar uma nova senha.</p>}
          {mode === "reset" && <p className="text-sm text-muted-foreground">Escolha uma nova senha para a sua conta.</p>}
          {mode === "up" && (
            <div className="space-y-2">
              <Label htmlFor="name">Nome completo</Label>
              <Input id="name" required value={name} onChange={(e) => setName(e.target.value)} />
            </div>
          )}
          {showEmail && (
            <div className="space-y-2">
              <Label htmlFor="email">E-mail</Label>
              <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
          )}
          {showPassword && (
            <div className="space-y-2">
              <Label htmlFor="password">{mode === "reset" ? "Nova senha" : "Senha"}</Label>
              <Input id="password" type="password" required minLength={mode === "reset" ? 8 : undefined}
                autoComplete={mode === "reset" || mode === "up" ? "new-password" : "current-password"}
                value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
          )}
          {mode === "reset" && (
            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirmar nova senha</Label>
              <Input id="confirm-password" type="password" required minLength={8} autoComplete="new-password"
                value={confirmation} onChange={(e) => setConfirmation(e.target.value)} />
            </div>
          )}
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Aguarde..." : mode === "in" ? "Entrar" : mode === "up" ? "Criar conta" : mode === "forgot" ? "Enviar link" : "Salvar nova senha"}
          </Button>
          {mode === "in" && (
            <button type="button" className="w-full text-sm text-muted-foreground hover:text-primary" onClick={() => setMode("forgot")}>
              Esqueci minha senha
            </button>
          )}
          {(mode === "in" || mode === "up") ? (
            <button
              type="button"
              className="w-full text-sm text-muted-foreground hover:text-primary"
              onClick={() => setMode(mode === "in" ? "up" : "in")}
            >
              {mode === "in" ? "Não tem conta? Criar conta" : "Já tem conta? Entrar"}
            </button>
          ) : (
            <button type="button" className="w-full text-sm text-muted-foreground hover:text-primary" onClick={() => setMode("in")}>
              Voltar para entrar
            </button>
          )}
          <Link to="/loja" className="block text-center text-sm text-muted-foreground hover:text-primary">← Voltar para a loja</Link>
        </form>
      </div>
    </div>
  );
}
