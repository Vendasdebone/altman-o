import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StoreShell } from "@/components/store/StoreShell";
import { ProductGrid } from "@/components/store/ProductCard";
import { getStorefront } from "@/lib/store.functions";

const storefrontQuery = queryOptions({ queryKey: ["storefront"], queryFn: () => getStorefront() });

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ALTMan — Bonés e moda urbana" },
      { name: "description", content: "ALTMan: bonés de aba curva e streetwear. Compre online." },
      { property: "og:title", content: "ALTMan — Bonés e moda urbana" },
      { property: "og:description", content: "Bonés de aba curva e streetwear. Compre online." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(storefrontQuery),
  component: Home,
});

function Home() {
  const { data } = useSuspenseQuery(storefrontQuery);
  const empty = data.newest.length === 0;

  return (
    <StoreShell>
      <section className="bg-ink text-ink-foreground stripe-bg">
        <div className="mx-auto max-w-6xl px-4 py-20 md:px-6 md:py-32">
          <p className="mb-4 text-sm uppercase tracking-[0.3em] text-primary">Coleção ALTMan</p>
          <h1 className="text-7xl leading-[0.9] md:text-[9rem]">Aba curva.<br />Atitude reta.</h1>
          <Button asChild size="lg" className="mt-10">
            <Link to="/loja">Ver a loja <ArrowRight /></Link>
          </Button>
        </div>
      </section>

      {data.categories.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pt-14 md:px-6">
          <div className="flex flex-wrap gap-2">
            {data.categories.map((c) => (
              <Link key={c.id} to="/loja" search={{ categoria: c.slug }}
                className="border-2 border-foreground px-4 py-2 font-display text-xl tracking-wider transition-colors hover:bg-foreground hover:text-background">
                {c.name}
              </Link>
            ))}
          </div>
        </section>
      )}

      {empty ? (
        <section className="mx-auto max-w-6xl px-4 py-20 text-center md:px-6">
          <h2 className="text-4xl">Os primeiros bonés estão chegando</h2>
          <p className="mt-2 text-muted-foreground">Ainda não há produtos à venda. Volte em breve.</p>
        </section>
      ) : (
        <>
          {data.featured.length > 0 && <Shelf title="Destaques" products={data.featured} />}
          <Shelf title="Novidades" products={data.newest} />
        </>
      )}
    </StoreShell>
  );
}

function Shelf({ title, products }: { title: string; products: Parameters<typeof ProductGrid>[0]["products"] }) {
  return (
    <section className="mx-auto max-w-6xl px-4 pt-14 md:px-6">
      <div className="mb-6 flex items-end justify-between border-b-2 border-foreground pb-3">
        <h2 className="text-5xl leading-none">{title}</h2>
        <Link to="/loja" className="text-sm font-semibold hover:text-primary">Ver tudo →</Link>
      </div>
      <ProductGrid products={products} />
    </section>
  );
}
