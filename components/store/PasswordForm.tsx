import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { passwordChangeError } from "@/lib/password";

export function PasswordForm() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const change = useMutation({
    mutationFn: async () => {
      const validation = passwordChangeError(current, next, confirmation);
      if (validation) throw new Error(validation);
      const { data, error: identityError } = await supabase.auth.getUser();
      if (identityError || !data.user?.email) throw new Error("Entre novamente para alterar sua senha.");
      const verified = await supabase.auth.signInWithPassword({ email: data.user.email, password: current });
      if (verified.error || verified.data.user?.id !== data.user.id) throw new Error("Senha atual incorreta.");
      const updated = await supabase.auth.updateUser({ password: next });
      if (updated.error) throw new Error("Não foi possível alterar a senha. Tente novamente.");
    },
    onSuccess: () => {
      setCurrent(""); setNext(""); setConfirmation(""); setError("");
      toast.success("Senha alterada.");
    },
    onError: (e: Error) => setError(e.message),
  });

  return (
    <section className="mb-10">
      <h2 className="mb-4 text-3xl">Alterar senha</h2>
      <form className="grid gap-3 border bg-card p-5 sm:grid-cols-3" onSubmit={(e) => { e.preventDefault(); setError(""); change.mutate(); }}>
        <div className="space-y-1.5"><Label htmlFor="current-password">Senha atual</Label><Input id="current-password" type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} /></div>
        <div className="space-y-1.5"><Label htmlFor="new-password">Nova senha</Label><Input id="new-password" type="password" autoComplete="new-password" required minLength={8} value={next} onChange={(e) => setNext(e.target.value)} /></div>
        <div className="space-y-1.5"><Label htmlFor="confirm-password">Confirmar nova senha</Label><Input id="confirm-password" type="password" autoComplete="new-password" required minLength={8} value={confirmation} onChange={(e) => setConfirmation(e.target.value)} /></div>
        {error && <p role="alert" className="text-sm text-destructive sm:col-span-3">{error}</p>}
        <Button type="submit" className="justify-self-start" disabled={change.isPending}>{change.isPending ? "Alterando..." : "Alterar senha"}</Button>
      </form>
    </section>
  );
}