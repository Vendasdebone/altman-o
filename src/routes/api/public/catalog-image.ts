import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/catalog-image")({
  server: { handlers: { GET: async ({ request }) => {
    const { serveProductImage } = await import("@/lib/product-images.server");
    return serveProductImage(request, false);
  } } },
});