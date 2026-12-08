import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { StoreShell } from "@/components/store/StoreShell";
import { ProductGrid } from "@/components/store/ProductCard";
import { catalogSearch, listProducts, type CatalogSearch } from "@/lib/store.functions";

const catalogQuery = (s: CatalogSearch) =>
  queryOptions({ queryKey: ["catalog", s], queryFn: () => listProducts({ data: s }) });

export const Route = createFileRoute("/loja")({
  validateSearch: catalogSearch,
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(catalogQuery(deps)),
  head: () => ({
    meta: [
      { title: "Loja — ALTMan" },
      { name: "description", content: "Todos os bonés e peças ALTMan. Filtre por categoria, marca e preço." },
      { property: "og:title", content: "Loja — ALTMan" },
      { property: "og:description", content: "Todos os bonés e peças ALTMan." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Catalog,
});

const selectCls = "h-9 rounded-md border border-input bg-background px-3 text-sm";

function Catalog() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/loja" });
  const { data } = useSuspenseQuery(catalogQuery(search));
  const [term, setTerm] = useState(search.q ?? "");
  useEffect(() => setTerm(search.q ?? ""), [search.q]);
  const [minimum, setMinimum] = useState(search.minimo?.toString() ?? "");
  const [maximum, setMaximum] = useState(search.maximo?.toString() ?? "");
  const [priceError, setPriceError] = useState("");
  useEffect(() => {
    setMinimum(search.minimo?.toString() ?? "");
    setMaximum(search.maximo?.toString() ?? "");
    setPriceError("");
  }, [search.minimo, search.maximo]);

  const update = (patch: Partial<CatalogSearch>) =>
    navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true });

  const parents = data.categories.filter((c) => !c.parent_id);
  const active = data.categories.find((c) => c.slug === search.categoria);
  const hasFilters = !!(search.q || search.categoria || search.marca || search.disponibilidade || search.promocao || search.minimo != null || search.maximo != null);

  return (
    <StoreShell>
      <div className="mx-auto max-w-6xl px-4 py-10 md:px-6">
        <div className="mb-8 border-b-2 border-foreground pb-4">
          <h1 className="text-6xl leading-none">{active ? active.name : "Loja"}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{data.products.length} {data.products.length === 1 ? "produto" : "produtos"}</p>
        </div>
        <div className="grid gap-10 md:grid-cols-[220px_1fr]">
          <aside className="space-y-8">
            <form onSubmit={(e) => { e.preventDefault(); update({ q: term.trim() || undefined }); }} className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input aria-label="Buscar produtos" placeholder="Buscar" value={term} onChange={(e) => setTerm(e.target.value)} className="pl-9" />
            </form>
            <form className="space-y-3" onSubmit={(e) => {
              e.preventDefault();
              const min = minimum.trim() ? Number(minimum.replace(",", ".")) : undefined;
              const max = maximum.trim() ? Number(maximum.replace(",", ".")) : undefined;
              if ((min != null && (!Number.isFinite(min) || min < 0)) || (max != null && (!Number.isFinite(max) || max < 0))) {
                setPriceError("Informe preços válidos."); return;
              }
              if (min != null && max != null && min > max) {
                setPriceError("O preço máximo deve ser maior ou igual ao mínimo."); return;
              }
              setPriceError(""); update({ minimo: min, maximo: max });
            }}>
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Preço (R$)</p>
              <div className="grid grid-cols-2 gap-2">
                <label className="min-w-0 space-y-1 text-xs text-muted-foreground">De
                  <Input aria-label="Preço mínimo" inputMode="decimal" placeholder="0,00" value={minimum} onChange={(e) => setMinimum(e.target.value)} />
                </label>
                <label className="min-w-0 space-y-1 text-xs text-muted-foreground">Até
                  <Input aria-label="Preço máximo" inputMode="decimal" placeholder="Sem limite" value={maximum} onChange={(e) => setMaximum(e.target.value)} />
                </label>
              </div>
              {priceError && <p role="alert" className="text-xs text-destructive">{priceError}</p>}
              <Button type="submit" variant="outline" className="w-full">Aplicar preço</Button>
            </form>
            <div className="space-y-3">
              <label htmlFor="catalog-availability" className="block text-xs font-bold uppercase tracking-wider text-muted-foreground">Disponibilidade</label>
              <select id="catalog-availability" className={`${selectCls} w-full`} value={search.disponibilidade ?? ""} onChange={(e) => {
                const availability = catalogSearch.shape.disponibilidade.parse(e.target.value);
                update({ disponibilidade: availability });
              }}>
                <option value="">Todos os produtos</option>
                <option value="em-estoque">Em estoque</option>
                <option value="em-breve">Em breve</option>
                <option value="esgotado">Esgotados</option>
              </select>
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <Checkbox checked={search.promocao === "sim"} onCheckedChange={(checked) => update({ promocao: checked === true ? "sim" : undefined })} />
                Somente promoções
              </label>
            </div>
            {parents.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">Categorias</p>
                <ul className="space-y-1 text-sm">
                  <li><button className={!search.categoria ? "font-bold text-primary" : "hover:text-primary"} onClick={() => update({ categoria: undefined })}>Todas</button></li>
                  {parents.map((c) => (
                    <li key={c.id}>
                      <button className={search.categoria === c.slug ? "font-bold text-primary" : "hover:text-primary"} onClick={() => update({ categoria: c.slug })}>{c.name}</button>
                      <ul className="ml-3 mt-1 space-y-1">
                        {data.categories.filter((s) => s.parent_id === c.id).map((s) => (
                          <li key={s.id}>
                            <button className={search.categoria === s.slug ? "font-bold text-primary" : "text-muted-foreground hover:text-primary"} onClick={() => update({ categoria: s.slug })}>{s.name}</button>
                          </li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {data.brands.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">Marca</p>
                <select aria-label="Marca" className={`${selectCls} w-full`} value={search.marca ?? ""} onChange={(e) => update({ marca: e.target.value || undefined })}>
                  <option value="">Todas</option>
                  {data.brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </div>
            )}
            {hasFilters && (
              <Link to="/loja" className="block text-sm text-primary hover:underline">Limpar filtros</Link>
            )}
          </aside>
          <div>
            <div className="mb-6 flex justify-end">
              <select aria-label="Ordenar" className={selectCls} value={search.ordem ?? ""} onChange={(e) => update({ ordem: e.target.value || undefined })}>
                <option value="">Mais recentes</option>
                <option value="menor-preco">Menor preço</option>
                <option value="maior-preco">Maior preço</option>
              </select>
            </div>
            {data.products.length === 0 ? (
              <div className="border bg-card p-10 text-center">
                <p className="font-display text-3xl">Nada por aqui</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {hasFilters ? "Nenhum produto encontrado com esses filtros." : "Ainda não há produtos à venda."}
                </p>
              </div>
            ) : (
              <ProductGrid products={data.products} />
            )}
          </div>
        </div>
      </div>
    </StoreShell>
  );
}
