import { createFileRoute } from "@tanstack/react-router";
import { publicClient } from "@/lib/store.functions";
import { infoPages, type InfoPage } from "@/components/store/useStoreSettings";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const origin = new URL(request.url).origin;
        const sb = publicClient();
        const [products, settings] = await Promise.all([
          sb.from("products").select("slug, updated_at").order("updated_at", { ascending: false }).limit(5000),
          sb.rpc("public_store_settings").maybeSingle(),
        ]);
        const urls: { loc: string; lastmod?: string }[] = [{ loc: "/" }, { loc: "/loja" }];
        for (const p of products.data ?? []) urls.push({ loc: `/produto/${p.slug}`, lastmod: p.updated_at.slice(0, 10) });
        for (const k of Object.keys(infoPages) as InfoPage[]) {
          if (settings.data?.[infoPages[k].field]?.trim()) urls.push({ loc: `/info/${k}` });
        }
        const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
          .map((u) => `  <url><loc>${esc(origin + u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ""}</url>`)
          .join("\n")}\n</urlset>\n`;
        return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
      },
    },
  },
});
