import { describe, expect, it } from "vitest";
import { checkoutAttempt, checkoutBlocked, deliveryError, isPaymentExpired, pixReceiver, statusTransitions } from "./checkout";

const address = { name: "Cliente", phone: "11999999999", cep: "01001000", street: "Rua", number: "1", city: "São Paulo", state: "SP" };
describe("safe checkout", () => {
  it("requires 8-digit CEP", () => { expect(deliveryError({ ...address, cep: "123" })).not.toBeNull(); expect(deliveryError(address)).toBeNull(); });
  it("rejects invalid UF", () => expect(deliveryError({ ...address, state: "XX" })).not.toBeNull());
  it("requires a phone with DDD", () => expect(deliveryError({ ...address, phone: "123" })).not.toBeNull());
  it("expires at the exact stored deadline", () => { expect(isPaymentExpired("2026-12-07T12:00:00Z", Date.parse("2026-12-07T12:00:00Z"))).toBe(true); expect(isPaymentExpired(null)).toBe(false); });
  it("does not allow cancellation of shipped goods", () => expect([...statusTransitions.shipped]).toEqual(["delivered"]));
  it("does not regress a delivered order", () => expect(statusTransitions.delivered).toHaveLength(0));
});

describe("checkout consistency", () => {
  const ready = { sending: false, loading: false, missing: 0, problems: 0, cartError: false, items: 1, shippingLoading: false, shippingError: false, shippingReady: true, couponLoading: false, couponError: false };
  it("reuses the UUID for retries of the same order", () => {
    const generate = () => "11111111-1111-4111-8111-111111111111";
    const first = checkoutAttempt(null, "same-order", generate);
    expect(checkoutAttempt(first, "same-order", () => "different").key).toBe(first.key);
    expect(checkoutAttempt(first, "new-order", () => "22222222-2222-4222-8222-222222222222").key).toBe("22222222-2222-4222-8222-222222222222");
  });
  it.each(["shippingLoading", "shippingError", "couponLoading", "couponError", "cartError"] as const)("blocks confirmation for %s", (key) => {
    expect(checkoutBlocked({ ...ready, [key]: true })).toBe(true);
    expect(checkoutBlocked(ready)).toBe(false);
  });
  it("blocks absent items rather than partial orders", () => expect(checkoutBlocked({ ...ready, missing: 1 })).toBe(true));
  it("never falls back to live store settings for the Pix receiver", () => {
    expect(pixReceiver({ pix_key: "saved-key", pix_name: "Saved receiver", pix_city: "Saved city" })).toEqual({ pix_key: "saved-key", pix_name: "Saved receiver", pix_city: "Saved city" });
    expect(pixReceiver(null).pix_key).toBe("");
  });
});