import { describe, expect, it } from "vitest";
import { addLine, effectivePrice, setLine, subtotal, normalizeCart } from "./cart";

describe("effectivePrice", () => {
  it("uses the promotional price when set", () => expect(effectivePrice("89.90", "69.90")).toBe(69.9));
  it("uses the regular price without a promotion", () => expect(effectivePrice("89.90", null)).toBe(89.9));
});

describe("cart quantities", () => {
  it("never adds more than the stock", () => {
    expect(addLine([], "a", 5, 3)).toEqual([{ variantId: "a", quantity: 3 }]);
  });
  it("sums with what is already in the cart, up to the stock", () => {
    expect(addLine([{ variantId: "a", quantity: 2 }], "a", 2, 3)).toEqual([{ variantId: "a", quantity: 3 }]);
  });
  it("allows more than 20 units when stock permits", () => {
    expect(addLine([], "a", 50, 100)).toEqual([{ variantId: "a", quantity: 50 }]);
  });
  it("removes the line when set to zero", () => {
    expect(setLine([{ variantId: "a", quantity: 2 }], "a", 0, 5)).toEqual([]);
  });
});

describe("subtotal", () => {
  it("multiplies price by quantity", () =>
    expect(subtotal([{ unitPrice: 69.9, quantity: 2 }, { unitPrice: 10, quantity: 1 }])).toBe(149.8));
});

 it("normalizes stored quantities and merges duplicates", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  expect(normalizeCart([{ variantId: id, quantity: 2 }, { variantId: id, quantity: 3 }, { variantId: id, quantity: 1.5 }, { variantId: "bad", quantity: 1 }])).toEqual([{ variantId: id, quantity: 5 }]);
 });
