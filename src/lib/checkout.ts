export const brazilStates = new Set(["AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO"]);

export function deliveryError(f: { name: string; phone: string; cep: string; street: string; number: string; city: string; state: string }) {
  if (![f.name, f.street, f.number, f.city].every((s) => s.trim())) return "Preencha nome e endereço completo.";
  if (!/^\d{10,13}$/.test(f.phone.replace(/\D/g, ""))) return "Informe telefone com DDD.";
  if (!/^\d{8}$/.test(f.cep.replace(/\D/g, ""))) return "Informe um CEP de 8 números.";
  if (!brazilStates.has(f.state.trim().toUpperCase())) return "Informe uma UF válida.";
  return null;
}

export function isPaymentExpired(deadline: string | null | undefined, now = Date.now()) {
  return !!deadline && Date.parse(deadline) <= now;
}

export const statusTransitions = {
  pending_payment: ["cancelled"], paid: ["preparing", "shipped", "delivered"],
  preparing: ["shipped", "delivered"], shipped: ["delivered"], delivered: [], cancelled: [],
} as const;

export function checkoutBlocked(s: { sending: boolean; loading: boolean; missing: number; problems: number; cartError: boolean; items: number; shippingLoading: boolean; shippingError: boolean; shippingReady: boolean; couponLoading: boolean; couponError: boolean }) {
  return s.sending || s.loading || s.missing > 0 || s.problems > 0 || s.cartError || s.items === 0 || s.shippingLoading || s.shippingError || !s.shippingReady || s.couponLoading || s.couponError;
}

export function checkoutAttempt(previous: { fingerprint: string; key: string } | null, fingerprint: string, generate: () => string) {
  return previous?.fingerprint === fingerprint ? previous : { fingerprint, key: generate() };
}

export function pixReceiver(value: unknown): { pix_key: string; pix_name: string; pix_city: string } {
  if (!value || typeof value !== "object" || Array.isArray(value)) return { pix_key: "", pix_name: "", pix_city: "" };
  const v = value as Record<string, unknown>;
  return { pix_key: typeof v["pix_key"] === "string" ? v["pix_key"] : "", pix_name: typeof v["pix_name"] === "string" ? v["pix_name"] : "", pix_city: typeof v["pix_city"] === "string" ? v["pix_city"] : "" };
}