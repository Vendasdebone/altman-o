import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { catalogSearch, filterCatalog } from "@/lib/catalog";
export { catalogSearch, type CatalogSearch } from "@/lib/catalog";

// Public catalog reads. Visibility is enforced by row-level security (hidden products never return).

export function publicClient() {
  const url = process.env["SUPABASE_URL"]!;
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

type Sb = ReturnType<typeof publicClient>;

/** Authorizes catalog paths through public RLS before privileged, server-only signing. */
async function signPaths(sb: Sb, paths: string[]) {
  const map = new Map<string, string>();
  if (!paths.length) return map;
  const { data: visibleImages, error: visibilityError } = await sb
    .from("product_images")
    .select("id, path, products!inner(status)")
    .in("path", [...new Set(paths)])
    .neq("products.status", "hidden");
  if (visibilityError) throw new Error("Não foi possível carregar as fotos do catálogo.");
  for (const image of visibleImages ?? []) {
    if (image.path) map.set(image.path, `/api/public/catalog-image?id=${image.id}`);
  }
  return map;
}

const cardSelect =
  "id, name, slug, price, promo_price, status, featured, created_at, category_id, brand_id, brands(name), product_images(path, sort_order), product_variants(stock)";

type CardRow = {
  id: string; name: string; slug: string; price: number; promo_price: number | null;
  status: Database["public"]["Enums"]["product_status"]; featured: boolean; created_at: string;
  brands: { name: string } | null;
  product_images: { path: string | null; sort_order: number }[];
  product_variants: { stock: number }[];
};

export type ProductCardData = {
  id: string; name: string; slug: string; price: number; promoPrice: number | null;
  status: CardRow["status"]; brand: string | null; image: string | null; inStock: boolean; createdAt: string;
};

async function toCards(sb: Sb, rows: CardRow[]): Promise<ProductCardData[]> {
  const firstPath = (r: CardRow) => [...r.product_images].sort((a, b) => a.sort_order - b.sort_order).find((i) => i.path)?.path ?? null;
  const signed = await signPaths(sb, rows.map(firstPath).filter(Boolean) as string[]);
  return rows.map((r) => {
    const p = firstPath(r);
    return {
      id: r.id, name: r.name, slug: r.slug, price: Number(r.price),
      promoPrice: r.promo_price == null ? null : Number(r.promo_price),
      status: r.status, brand: r.brands?.name ?? null, image: p ? signed.get(p) ?? null : null,
      inStock: r.product_variants.some((v) => v.stock > 0), createdAt: r.created_at,
    };
  });
}

export const getStorefront = createServerFn({ method: "GET" }).handler(async () => {
  const sb = publicClient();
  const [featured, newest, cats] = await Promise.all([
    sb.from("products").select(cardSelect).eq("featured", true).order("created_at", { ascending: false }).limit(8),
    sb.from("products").select(cardSelect).order("created_at", { ascending: false }).limit(8),
    sb.from("categories").select("id, name, slug").is("parent_id", null).order("sort_order"),
  ]);
  if (featured.error || newest.error) {
    console.error(featured.error ?? newest.error);
    throw new Error("Não foi possível carregar a vitrine.");
  }
  return {
    featured: await toCards(sb, featured.data as unknown as CardRow[]),
    newest: await toCards(sb, newest.data as unknown as CardRow[]),
    categories: cats.data ?? [],
  };
});

export const listProducts = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => catalogSearch.parse(d))
  .handler(async ({ data }) => {
    const sb = publicClient();
    const [cats, brands] = await Promise.all([
      sb.from("categories").select("id, name, slug, parent_id").order("sort_order"),
      sb.from("brands").select("id, name").order("name"),
    ]);
    const categories = cats.data ?? [];
    let query = sb.from("products").select(cardSelect);

    const cat = data.categoria ? categories.find((c) => c.slug === data.categoria) : undefined;
    if (cat) {
      const ids = [cat.id, ...categories.filter((c) => c.parent_id === cat.id).map((c) => c.id)];
      query = query.in("category_id", ids);
    }
    if (data.marca) query = query.eq("brand_id", data.marca);
    const term = data.q?.replace(/[%_,()]/g, " ").trim();
    if (term) query = query.ilike("name", `%${term}%`);

    const { data: rows, error } = await query.order("created_at", { ascending: false }).limit(200);
    if (error) {
      console.error(error);
      throw new Error("Não foi possível carregar os produtos.");
    }
    const products = filterCatalog(await toCards(sb, rows as unknown as CardRow[]), data);
    return { products, categories, brands: brands.data ?? [] };
  });

export const getProduct = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ slug: z.string().min(1).max(200) }).parse(d))
  .handler(async ({ data }) => {
    const sb = publicClient();
    const { data: p, error } = await sb
      .from("products")
      .select("id, name, slug, description, price, promo_price, status, weight_g, length_cm, width_cm, height_cm, brands(name), categories(name, slug), product_images(path, sort_order), product_variants(id, color_name, color_hex, stock, created_at)")
      .eq("slug", data.slug)
      .maybeSingle();
    if (error) {
      console.error(error);
      throw new Error("Não foi possível carregar o produto.");
    }
    if (!p) return null;
    const paths = [...p.product_images].sort((a, b) => a.sort_order - b.sort_order).map((i) => i.path).filter(Boolean) as string[];
    const signed = await signPaths(sb, paths);
    return {
      id: p.id, name: p.name, slug: p.slug, description: p.description,
      price: Number(p.price), promoPrice: p.promo_price == null ? null : Number(p.promo_price),
      status: p.status, brand: p.brands?.name ?? null, category: p.categories,
      dims: { weight: p.weight_g, length: p.length_cm, width: p.width_cm, height: p.height_cm },
      images: paths.map((x) => signed.get(x)).filter(Boolean) as string[],
      variants: [...p.product_variants]
        .sort((a, b) => a.created_at.localeCompare(b.created_at))
        .map((v) => ({ id: v.id, color: v.color_name, hex: v.color_hex, stock: v.stock })),
    };
  });

export type CartItemData = {
  variantId: string; productId: string; slug: string; name: string; color: string; hex: string | null;
  unitPrice: number; regularPrice: number; stock: number; available: boolean; image: string | null;
};

export const getCartItems = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ ids: z.array(z.string().uuid()) }).parse(d))
  .handler(async ({ data }): Promise<CartItemData[]> => {
    if (!data.ids.length) return [];
    const sb = publicClient();
    const { data: rows, error } = await sb
      .from("product_variants")
      .select("id, color_name, color_hex, stock, products(id, name, slug, price, promo_price, status, product_images(path, sort_order))")
      .in("id", data.ids);
    if (error) {
      console.error(error);
      throw new Error("Não foi possível carregar o carrinho.");
    }
    const first = (imgs: { path: string | null; sort_order: number }[]) =>
      [...imgs].sort((a, b) => a.sort_order - b.sort_order).find((i) => i.path)?.path ?? null;
    const signed = await signPaths(sb, rows.map((r) => (r.products ? first(r.products.product_images) : null)).filter(Boolean) as string[]);
    return rows.filter((r) => r.products).map((r) => {
      const p = r.products!;
      const img = first(p.product_images);
      return {
        variantId: r.id, productId: p.id, slug: p.slug, name: p.name, color: r.color_name, hex: r.color_hex,
        unitPrice: p.promo_price != null ? Number(p.promo_price) : Number(p.price), regularPrice: Number(p.price),
        stock: r.stock, available: p.status === "available", image: img ? signed.get(img) ?? null : null,
      };
    });
  });

export type StoreSettings = Database["public"]["Tables"]["store_settings"]["Row"];

/** Public store settings: contacts, announcement, Pix receiver, shipping rule and policy texts. */
export const getStoreSettings = createServerFn({ method: "GET" }).handler(async (): Promise<StoreSettings | null> => {
  const { data, error } = await publicClient().rpc("public_store_settings").maybeSingle();
  if (error) {
    console.error(error);
    return null;
  }
  return data;
});
