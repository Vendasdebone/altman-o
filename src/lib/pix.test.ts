import { describe, expect, it } from "vitest";
import { buildPixPayload, crc16, normalizePixKey, pixKeyError } from "./pix";

describe("crc16", () => {
  it("matches the CCITT-FALSE check value", () => expect(crc16("123456789")).toBe("29B1"));
});

describe("buildPixPayload", () => {
  const p = buildPixPayload({ key: "+5511999999999", name: "Boné Loja ALTMan Streetwear", city: "São Paulo", amount: 180, txid: "ALTMAN-1002" });
  it("carries the order amount with two decimals", () => expect(p).toContain("5406180.00"));
  it("carries the Pix key", () => expect(p).toContain("0114+5511999999999"));
  it("removes accents and limits the name to 25 characters", () => expect(p).toContain("5925BONE LOJA ALTMAN STREETW"));
  it("uses the order number as identifier", () => expect(p).toContain("62140510ALTMAN1002"));
  it("ends with a valid checksum", () => expect(p.slice(-4)).toBe(crc16(p.slice(0, -4))));
});

describe("normalizePixKey", () => {
  it("adds +55 to phone keys", () => expect(normalizePixKey("phone", "(11) 99999-9999")).toBe("+5511999999999"));
  it("keeps only digits in CPF", () => expect(normalizePixKey("cpf", "123.456.789-09")).toBe("12345678909"));
  it("rejects a short CPF", () => expect(pixKeyError("cpf", "123")).not.toBeNull());
});
