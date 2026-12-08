import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/staff-image")({
  server: { handlers: { GET: async ({ request }) => {
    const { serveProductImage } = await import("@/lib/product-images.server");
    return serveProductImage(request, true);
  } } },
});