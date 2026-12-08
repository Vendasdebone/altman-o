/** Static Pix "copia e cola" (BR Code / EMV) payloads, as defined by the Banco Central do Brasil. */

export type PixKeyType = "cpf" | "cnpj" | "phone" | "email" | "random";

export const pixKeyTypeLabels: Record<PixKeyType, string> = {
  cpf: "CPF",
  cnpj: "CNPJ",
  phone: "Telefone",
  email: "E-mail",
  random: "Chave aleatória",
};

/** Puts a key in the format the Pix network expects (digits only, +55 phones, lowercase e-mail). */
export function normalizePixKey(type: PixKeyType, key: string) {
  const k = key.trim();
  if (type === "cpf" || type === "cnpj") return k.replace(/\D/g, "");
  if (type === "phone") {
    const d = k.replace(/\D/g, "");
    return "+" + (d.length <= 11 ? "55" + d : d);
  }
  if (type === "email") return k.toLowerCase();
  return k.toLowerCase();
}

export function pixKeyError(type: PixKeyType, key: string): string | null {
  const k = normalizePixKey(type, key);
  if (type === "cpf" && k.length !== 11) return "CPF deve ter 11 números.";
  if (type === "cnpj" && k.length !== 14) return "CNPJ deve ter 14 números.";
  if (type === "phone" && !/^\+55\d{10,11}$/.test(k)) return "Telefone com DDD, ex.: (11) 99999-9999.";
  if (type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(k)) return "E-mail inválido.";
  if (type === "random" && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(k)) return "Chave aleatória inválida.";
  return null;
}

/** CRC16/CCITT-FALSE, uppercase hex with 4 digits. */
export function crc16(s: string) {
  let crc = 0xffff;
  for (const byte of new TextEncoder().encode(s)) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

const field = (id: string, value: string) => id + String(value.length).padStart(2, "0") + value;
const plain = (s: string, max: number) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9 ]/g, "").trim().toUpperCase().slice(0, max);

export function buildPixPayload(o: { key: string; name: string; city: string; amount: number; txid: string }) {
  const account = field("00", "br.gov.bcb.pix") + field("01", o.key);
  const txid = o.txid.replace(/[^A-Za-z0-9]/g, "").slice(0, 25) || "***";
  const body =
    field("00", "01") +
    field("26", account) +
    field("52", "0000") +
    field("53", "986") +
    (o.amount > 0 ? field("54", o.amount.toFixed(2)) : "") +
    field("58", "BR") +
    field("59", plain(o.name, 25) || "LOJA") +
    field("60", plain(o.city, 15) || "BRASIL") +
    field("62", field("05", txid)) +
    "6304";
  return body + crc16(body);
}
