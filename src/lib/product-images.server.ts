import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

/** Every request rechecks visibility or current staff membership; never returns a bearer storage URL. */
export async function serveProductImage(request: Request, staffOnly: boolean) {
  const headers = { "Cache-Control": "private, no-store, max-age=0", "X-Content-Type-Options": "nosniff" };
  const input = z.string().uuid().safeParse(new URL(request.url).searchParams.get("id"));
  if (!input.success) return new Response("Imagem não encontrada.", { status: 404, headers });
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) return new Response("Imagem indisponível.", { status: 503, headers });
  const auth = staffOnly ? request.headers.get("Authorization") : null;
  if (staffOnly && !auth?.startsWith("Bearer ")) return new Response("Acesso restrito.", { status: 401, headers });
  const sb = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => {
      const h = new Headers(init?.headers);
      if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
      h.set("apikey", key);
      if (auth) h.set("Authorization", auth);
      return fetch(input, { ...init, headers: h });
    } },
  });
  if (staffOnly) {
    const { data: user, error } = await sb.auth.getUser(auth?.slice(7));
    if (error || !user.user) return new Response("Acesso restrito.", { status: 401, headers });
    const role = await sb.rpc("is_staff", { _user_id: user.user.id });
    if (role.error || role.data !== true) return new Response("Acesso restrito.", { status: 403, headers });
  }
  let query = sb.from("product_images").select("path, products!inner(status)").eq("id", input.data);
  if (!staffOnly) query = query.neq("products.status", "hidden");
  const { data: image, error } = await query.maybeSingle();
  if (error || !image?.path) return new Response("Imagem não encontrada.", { status: 404, headers });
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const file = await supabaseAdmin.storage.from("products").download(image.path);
  if (file.error || !file.data) return new Response("Imagem não encontrada.", { status: 404, headers });
  if (!["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"].includes(file.data.type)) {
    return new Response("Imagem indisponível.", { status: 415, headers });
  }
  return new Response(file.data, { headers: { ...headers, "Content-Type": file.data.type } });
}