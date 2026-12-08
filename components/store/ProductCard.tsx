import { Link } from "@tanstack/react-router";
import { brl } from "@/lib/format";
import type { ProductCardData } from "@/lib/store.functions";
import { Logo } from "./StoreShell";

export function NoPhoto({ className = "" }: { className?: string }) {
  return (
    <div className={`flex h-full w-full items-center justify-center bg-ink stripe-bg text-ink-foreground ${className}`}>
      <Logo className="text-3xl opacity-40" />
    </div>
  );
}

export function PriceTag({ price, promo, large = false }: { price: number; promo: number | null; large?: boolean }) {
  const size = large ? "text-4xl" : "text-xl";
  if (promo != null)
    return (
      <span className="flex items-baseline gap-2">
        <span className={`font-display text-primary ${size}`}>{brl(promo)}</span>
        <s className="text-sm text-muted-foreground">{brl(price)}</s>
      </span>
    );
  return <span className={`font-display ${size}`}>{brl(price)}</span>;
}

export function ProductCard({ p }: { p: ProductCardData }) {
  const badge =
    p.status === "coming_soon" ? "Em breve"
    : p.status === "sold_out" || !p.inStock ? "Esgotado"
    : p.promoPrice != null ? "Promoção" : null;
  return (
    <Link to="/produto/$slug" params={{ slug: p.slug }} className="group block">
      <div className="relative aspect-square overflow-hidden border bg-muted">
        {p.image ? (
          <img src={p.image} alt={p.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
        ) : (
          <NoPhoto />
        )}
        {badge && (
          <span className={`absolute left-2 top-2 px-2 py-0.5 text-xs font-bold uppercase tracking-wider ${badge === "Promoção" ? "bg-primary text-primary-foreground" : "bg-foreground text-background"}`}>
            {badge}
          </span>
        )}
      </div>
      <div className="mt-3 space-y-1">
        {p.brand && <p className="text-xs uppercase tracking-wider text-muted-foreground">{p.brand}</p>}
        <p className="font-semibold leading-tight group-hover:text-primary">{p.name}</p>
        <PriceTag price={p.price} promo={p.promoPrice} />
      </div>
    </Link>
  );
}

export function ProductGrid({ products }: { products: ProductCardData[] }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-4">
      {products.map((p) => <ProductCard key={p.id} p={p} />)}
    </div>
  );
}
