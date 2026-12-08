import { describe, expect, it } from "vitest";
import { signedQuantity, slugify } from "./format";

describe("signedQuantity", () => {
  it("losses always reduce stock", () => expect(signedQuantity("loss", 5)).toBe(-5));
  it("entries always add stock", () => expect(signedQuantity("entry", -4)).toBe(4));
  it("adjustments keep the sign", () => expect(signedQuantity("adjustment", -2)).toBe(-2));
});

describe("slugify", () => {
  it("removes accents", () => expect(slugify("Boné Aba Curva")).toBe("bone-aba-curva"));
});
