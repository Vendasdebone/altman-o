import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StoreShell } from "@/components/store/StoreShell";
import { NoPhoto, PriceTag } from "@/components/store/ProductCard";
import { getProduct } from "@/lib/store.functions";
import { cart, MAX_PER_ITEM, useCart } from "@/lib/cart";

const productQuery = (slug: string) =>
  queryOptions({ queryKey: ["store-product", slug], queryFn: () => getProduct({ data: { slug } }) });

export const Route = createFileRoute("/produto/$slug")({
  loader: async ({ context, params }) => {
    const p = await context.queryClient.ensureQueryData(productQuery(params.slug));
    if (!p) throw notFound();
    return { name: p.name, description: p.description };
  },
  head: ({ loaderData }) => {
    const title = loaderData ? `${loaderData.name} — ALTMan` : "Produto indisponível — ALTMan";
    const desc = loaderData?.description?.slice(0, 155) || (loaderData ? `${loaderData.name} na loja ALTMan.` : "Produto não encontrado.");
    return {
      meta: [
        { title },
        { name: "description", content: desc },
        { property: "og:title", content: title },
        { property: "og:description", content: desc },
        { property: "og:type", content: "product" },
        { name: "twitter:card", content: "summary_large_image" },
        ...(loaderData ? [] : [{ name: "robots", content: "noindex" }]),
      ],
    };
  },
  notFoundComponent: () => (
    <StoreShell>
      <div className="mx-auto max-w-6xl px-4 py-24 text-center">
        <h1 className="text-5xl">Produto não encontrado</h1>
        <Link to="/loja" className="mt-4 inline-block text-primary">Voltar para a loja</Link>
      </div>
    </StoreShell>
  ),
  component: ProductPage,
});

function ProductPage() {
  const { slug } = Route.useParams();
  const { data } = useSuspenseQuery(productQuery(slug));
  const p = data!;
  const navigate = useNavigate();
  const lines = useCart();
  const firstInStock = p.variants.find((v) => v.stock > 0) ?? p.variants[0];
  const [variantId, setVariantId] = useState(firstInStock?.id);
  const [img, setImg] = useState(0);
  const [qty, setQty] = useState(1);

  const variant = p.variants.find((v) => v.id === variantId);
  const inCart = lines.find((l) => l.variantId === variantId)?.quantity ?? 0;
  const room = variant ? Math.min(variant.stock, MAX_PER_ITEM) - inCart : 0;
  const buyable = p.status === "available" && !!variant && variant.stock > 0;

  function add(goToCart: boolean) {
    if (!variant) return;
    if (room <= 0) { toast.error("Você já tem no carrinho todas as unidades disponíveis desta cor."); return; }
    cart.add(variant.id, Math.min(qty, room), variant.stock);
    if (goToCart) navigate({ to: "/carrinho" });
    else toast.success(`${p.name} (${variant.color}) adicionado ao carrinho.`);
  }

  const unavailableLabel =
    p.status === "coming_soon" ? "Em breve" : p.status === "sold_out" ? "Esgotado"
    : p.variants.length === 0 ? "Indisponível" : !variant || variant.stock === 0 ? "Cor esgotada" : null;

  return (
    <StoreShell>
      <div className="mx-auto max-w-6xl px-4 py-10 md:px-6">
        <nav className="mb-6 text-xs uppercase tracking-wider text-muted-foreground">
          <Link to="/loja" className="hover:text-primary">Loja</Link>
          {p.category && <> / <Link to="/loja" search={{ categoria: p.category.slug }} className="hover:text-primary">{p.category.name}</Link></>}
        </nav>
        <div className="grid gap-10 md:grid-cols-2">
          <div>
            <div className="aspect-square overflow-hidden border bg-muted">
              {p.images[img] ? <img src={p.images[img]} alt={p.name} className="h-full w-full object-cover" /> : <NoPhoto />}
            </div>
            {p.images.length > 1 && (
              <div className="mt-3 grid grid-cols-5 gap-2">
                {p.images.map((src, i) => (
                  <button key={src} onClick={() => setImg(i)} aria-label={`Foto ${i + 1}`}
                    className={`aspect-square overflow-hidden border-2 ${i === img ? "border-primary" : "border-transparent"}`}>
                    <img src={src} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="space-y-6">
            <div>
              {p.brand && <p className="text-sm uppercase tracking-wider text-muted-foreground">{p.brand}</p>}
              <h1 className="text-6xl leading-none">{p.name}</h1>
              <div className="mt-4"><PriceTag price={p.price} promo={p.promoPrice} large /></div>
            </div>

            {p.variants.length > 0 && (
              <div>
                <p className="mb-2 text-sm font-semibold">Cor: <span className="font-normal">{variant?.color}</span></p>
                <div className="flex flex-wrap gap-2">
                  {p.variants.map((v) => (
                    <button key={v.id} onClick={() => { setVariantId(v.id); setQty(1); }}
                      className={`flex items-center gap-2 border-2 px-3 py-1.5 text-sm ${v.id === variantId ? "border-foreground" : "border-border"} ${v.stock === 0 ? "opacity-40 line-through" : ""}`}>
                      <span className="h-4 w-4 rounded-full border" style={{ background: v.hex ?? undefined }} />
                      {v.color}
                    </button>
                  ))}
                </div>
                {variant && variant.stock > 0 && variant.stock <= 3 && (
                  <p className="mt-2 text-sm font-semibold text-primary">Restam só {variant.stock} unidades</p>
                )}
              </div>
            )}

            {buyable ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="flex items-center border">
                    <button className="p-2" aria-label="Diminuir" onClick={() => setQty(Math.max(1, qty - 1))}><Minus className="h-4 w-4" /></button>
                    <span className="w-10 text-center font-semibold">{qty}</span>
                    <button className="p-2" aria-label="Aumentar" onClick={() => setQty(Math.min(Math.max(room, 1), qty + 1))}><Plus className="h-4 w-4" /></button>
                  </div>
                  <Button size="lg" className="flex-1" onClick={() => add(false)}>Adicionar ao carrinho</Button>
                </div>
                <Button size="lg" variant="outline" className="w-full border-2 border-foreground" onClick={() => add(true)}>Comprar agora</Button>
              </div>
            ) : (
              <Button size="lg" disabled className="w-full">{unavailableLabel}</Button>
            )}

            {p.description && <p className="whitespace-pre-line leading-relaxed text-muted-foreground">{p.description}</p>}
          </div>
        </div>
      </div>
    </StoreShell>
  );
}
