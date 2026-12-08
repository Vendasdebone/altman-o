import { Link } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { Instagram, Mail, MessageCircle, ShoppingBag, User } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCart } from "@/lib/cart";
import { infoPages, useStoreSettings, whatsappLink, type InfoPage } from "@/components/store/useStoreSettings";

export function useSignedIn() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSignedIn(!!s));
    return () => data.subscription.unsubscribe();
  }, []);
  return signedIn;
}

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`font-display tracking-wider ${className}`}>
      ALT<span className="text-primary">Man</span>
    </span>
  );
}

export function StoreShell({ children }: { children: ReactNode }) {
  const lines = useCart();
  const count = lines.reduce((s, l) => s + l.quantity, 0);
  const signedIn = useSignedIn();
  const settings = useStoreSettings();
  const pages = (Object.keys(infoPages) as InfoPage[]).filter((k) => settings?.[infoPages[k].field]?.trim());
  const insta = settings?.instagram?.trim().replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/\/$/, "");

  return (
    <div className="flex min-h-screen flex-col">
      {settings?.announcement?.trim() && (
        <div className="bg-primary px-4 py-2 text-center text-xs font-semibold uppercase tracking-wider text-primary-foreground">
          {settings.announcement}
        </div>
      )}
      <header className="sticky top-0 z-30 bg-ink text-ink-foreground">
        <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-4 md:px-6">
          <Link to="/"><Logo className="text-3xl" /></Link>
          <nav className="flex flex-1 items-center gap-5 text-sm font-semibold uppercase tracking-wider">
            <Link to="/loja" className="hover:text-primary" activeProps={{ className: "text-primary" }}>Loja</Link>
          </nav>
          <Link to={signedIn ? "/conta" : "/auth"} className="flex items-center gap-2 text-sm hover:text-primary" aria-label="Minha conta">
            <User className="h-5 w-5" /><span className="hidden sm:inline">{signedIn ? "Minha conta" : "Entrar"}</span>
          </Link>
          <Link to="/carrinho" className="relative flex items-center gap-2 text-sm hover:text-primary" aria-label="Carrinho">
            <ShoppingBag className="h-5 w-5" />
            {count > 0 && (
              <span className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                {count}
              </span>
            )}
          </Link>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="mt-20 bg-ink text-ink-foreground">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-3 md:px-6">
          <div>
            <Logo className="text-4xl" />
            <p className="mt-2 text-sm opacity-60">Bonés e moda urbana.</p>
          </div>
          <div className="flex flex-col gap-2 text-sm opacity-80">
            <Link to="/loja" className="hover:text-primary">Loja</Link>
            <Link to="/carrinho" className="hover:text-primary">Carrinho</Link>
            <Link to="/conta" className="hover:text-primary">Minha conta</Link>
            {pages.map((k) => (
              <Link key={k} to="/info/$page" params={{ page: k }} className="hover:text-primary">{infoPages[k].title}</Link>
            ))}
          </div>
          <div className="flex flex-col gap-2 text-sm opacity-80">
            {settings?.whatsapp && (
              <a href={whatsappLink(settings.whatsapp)} target="_blank" rel="noreferrer" className="flex items-center gap-2 hover:text-primary">
                <MessageCircle className="h-4 w-4" /> WhatsApp
              </a>
            )}
            {insta && (
              <a href={`https://instagram.com/${insta}`} target="_blank" rel="noreferrer" className="flex items-center gap-2 hover:text-primary">
                <Instagram className="h-4 w-4" /> @{insta}
              </a>
            )}
            {settings?.contact_email && (
              <a href={`mailto:${settings.contact_email}`} className="flex items-center gap-2 hover:text-primary">
                <Mail className="h-4 w-4" /> {settings.contact_email}
              </a>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
