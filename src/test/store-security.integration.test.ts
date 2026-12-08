import { expect, it } from "vitest";

function config() {
  const url = import.meta.env["VITE_SUPABASE_URL"];
  const key = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Missing integration test configuration");
  return { url, headers: { apikey: key, "Content-Type": "application/json" } };
}

it("anonymous visitors cannot read the full settings record", async () => {
  const { url, headers } = config();
  const response = await fetch(`${url}/rest/v1/store_settings?select=*`, { headers });
  expect(response.ok).toBe(true);
  expect(await response.json()).toEqual([]);
}, 20_000);

it.each(["is_staff", "has_role"])("anonymous callers cannot enumerate %s", async (functionName) => {
  const { url, headers } = config();
  const body = functionName === "has_role"
    ? { _user_id: "00000000-0000-0000-0000-000000000001", _role: "admin" }
    : { _user_id: "00000000-0000-0000-0000-000000000001" };
  const response = await fetch(`${url}/rest/v1/rpc/${functionName}`, {
    method: "POST", headers, body: JSON.stringify(body),
  });
  expect(response.ok).toBe(false);
  expect((await response.json() as { code: string }).code).toBe("42501");
}, 20_000);

it("anonymous visitors retain the public store settings allowlist", async () => {
  const { url, headers } = config();
  const response = await fetch(`${url}/rest/v1/rpc/public_store_settings`, {
    method: "POST", headers, body: "{}",
  });
  expect(response.ok).toBe(true);
  const rows = await response.json() as Record<string, unknown>[];
  expect(rows).toHaveLength(1);
  const row = rows[0];
  if (!row) throw new Error("Missing singleton store settings");
  expect(row["id"]).toBe(true);
  expect(Object.keys(row).sort()).toEqual([
    "id", "whatsapp", "instagram", "contact_email", "announcement",
    "pix_key", "pix_key_type", "pix_name", "pix_city", "shipping_mode",
    "shipping_fixed", "free_shipping_min", "about", "exchange_policy",
    "privacy_policy", "updated_at", "auto_cancel_hours",
  ].sort());
}, 20_000);