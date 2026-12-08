import { z } from "zod";

const priceFilter = z.coerce.number().finite().min(0).optional().catch(undefined);
export const catalogSearch = z.object({
  q: z.string().optional(),
  categoria: z.string().optional(),
  marca: z.string().optional(),
  ordem: z.string().optional(),
  minimo: priceFilter,
  maximo: priceFilter,
  disponibilidade: z.enum(["em-estoque", "em-breve", "esgotado"]).optional().catch(undefined),
  promocao: z.literal("sim").optional().catch(undefined),
});
export type CatalogSearch = z.infer<typeof catalogSearch>;

type CatalogItem = {
  price: number;
  promoPrice: number | null;
  status: string;
  inStock: boolean;
};

export function filterCatalog<T extends CatalogItem>(items: T[], filters: CatalogSearch): T[] {
  const price = (item: T) => item.promoPrice ?? item.price;
  const result = items.filter((item) => {
    const current = price(item);
    if (filters.minimo != null && current < filters.minimo) return false;
    if (filters.maximo != null && current > filters.maximo) return false;
    if (filters.promocao === "sim" && item.promoPrice == null) return false;
    if (filters.disponibilidade === "em-estoque" && (item.status !== "available" || !item.inStock)) return false;
    if (filters.disponibilidade === "em-breve" && item.status !== "coming_soon") return false;
    if (filters.disponibilidade === "esgotado" && item.status !== "sold_out" && !(item.status === "available" && !item.inStock)) return false;
    return true;
  });
  if (filters.ordem === "menor-preco") result.sort((a, b) => price(a) - price(b));
  if (filters.ordem === "maior-preco") result.sort((a, b) => price(b) - price(a));
  return result;
}