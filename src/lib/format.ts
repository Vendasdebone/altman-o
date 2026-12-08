export const brl = (v: number | string | null | undefined) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(v ?? 0));

export const slugify = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export const dateTime = (d: string) =>
  new Date(d).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

export const statusLabels = {
  available: "Disponível",
  sold_out: "Esgotado",
  coming_soon: "Em breve",
  hidden: "Oculto",
} as const;

export const orderStatusLabels = {
  pending_payment: "Aguardando pagamento",
  paid: "Pago",
  preparing: "Em separação",
  shipped: "Enviado",
  delivered: "Entregue",
  cancelled: "Cancelado",
} as const;

export const movementLabels = {
  entry: "Entrada manual",
  purchase: "Compra",
  adjustment: "Ajuste",
  loss: "Perda/avaria",
  sale: "Venda",
  return: "Devolução",
} as const;

/** Quantity sign per movement type: losses and sales always reduce stock. */
export function signedQuantity(type: keyof typeof movementLabels, qty: number) {
  const n = Math.abs(Math.trunc(qty));
  if (type === "loss" || type === "sale") return -n;
  if (type === "adjustment") return Math.trunc(qty);
  return n;
}
