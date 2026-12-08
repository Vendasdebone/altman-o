import { expect, it } from "vitest";

it("anonymous visitors cannot execute automatic cancellation", async () => {
  const url = import.meta.env['VITE_SUPABASE_URL'];
  const key = import.meta.env['VITE_SUPABASE_PUBLISHABLE_KEY'];
  if (!url || !key) throw new Error("Missing integration test configuration");
  const response = await fetch(`${url}/rest/v1/rpc/cancel_expired_orders`, {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json" },
    body: "{}",
  });
  expect(response.ok).toBe(false);
  const error = await response.json() as { code: string };
  expect(error.code).toBe("42501");
}, 20_000);
