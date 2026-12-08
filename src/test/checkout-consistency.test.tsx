import { createElement, type ComponentType, type ReactNode } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ component: undefined as unknown, rpc: vi.fn(), refresh: vi.fn(), navigate: vi.fn(), clear: vi.fn(), missing: [] as unknown[], cartError: null as Error | null }));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: { component: unknown }) => { mocks.component = options.component; return { useRouteContext: () => ({ user: { id: "test-user", email: "test@example.com" } }) }; },
  useNavigate: () => mocks.navigate, Link: ({ children }: { children: ReactNode }) => <span>{children}</span>,
}));
vi.mock("@/components/store/StoreShell", () => ({ StoreShell: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock("@/components/store/useCartDetails", () => ({ useCartDetails: () => ({ lines: [{ variantId: "11111111-1111-4111-8111-111111111111", quantity: 1 }], items: [{ variantId: "11111111-1111-4111-8111-111111111111", quantity: 1, name: "Test product", color: "Preto", unitPrice: 100 }], total: 100, loading: false, problems: [], missing: mocks.missing, error: mocks.cartError, refresh: mocks.refresh }) }));
vi.mock("@/lib/cart", () => ({ cart: { clear: mocks.clear } }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: mocks.rpc, from: () => ({ select: () => ({ eq: () => ({ order: () => ({ limit: () => ({ maybeSingle: async () => ({ data: null }) }) }), maybeSingle: async () => ({ data: null }) }) }) }) } }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
await import("@/routes/_authenticated/checkout");

beforeEach(() => {
  sessionStorage.clear(); mocks.rpc.mockReset(); mocks.navigate.mockClear(); mocks.clear.mockClear(); mocks.refresh.mockReset(); mocks.missing = []; mocks.cartError = null;
  mocks.refresh.mockResolvedValue({ data: [] });
  mocks.rpc.mockImplementation(async (name: string) => ({ data: name === "shipping_quote" ? { mode: "fixed", cost: 10 } : "test-order", error: null }));
});
afterEach(cleanup);
function open() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}>{createElement(mocks.component as ComponentType)}</QueryClientProvider>);
}
function fillDelivery() {
  for (const [label, value] of [["Nome completo *", "Cliente"], ["Telefone / WhatsApp *", "11999999999"], ["CEP *", "01001000"], ["Rua *", "Rua Teste"], ["Número *", "1"], ["Cidade *", "São Paulo"], ["UF *", "SP"]]) {
    if (label && value) fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
}
it("sends expected total/mode and reuses the request UUID after an uncertain failure", async () => {
  let attempts = 0;
  mocks.rpc.mockImplementation(async (name: string) => {
    if (name === "shipping_quote") return { data: { mode: "fixed", cost: 10 }, error: null };
    attempts++;
    if (attempts === 1) throw new Error("connection lost");
    return { data: "test-order", error: null };
  });
  open(); fillDelivery();
  const button = screen.getByRole("button", { name: "Confirmar pedido" });
  await waitFor(() => expect(button).toBeEnabled()); fireEvent.click(button);
  await waitFor(() => expect(attempts).toBe(1));
  await waitFor(() => expect(button).toBeEnabled()); fireEvent.click(button);
  await waitFor(() => expect(mocks.navigate).toHaveBeenCalled());
  const calls = mocks.rpc.mock.calls.filter(([name]) => name === "place_order");
  const first = calls[0]?.[1] as { p_customer: { request_key: string; expected_total: number; expected_shipping_mode: string } };
  const second = calls[1]?.[1] as typeof first;
  expect(first.p_customer.expected_total).toBe(110); expect(first.p_customer.expected_shipping_mode).toBe("fixed");
  expect(first.p_customer.request_key).toMatch(/^[0-9a-f-]{36}$/i);
  expect(second.p_customer.request_key).toBe(first.p_customer.request_key);
});
it("reloads the summary on Valores alterados without automatically placing another order", async () => {
  mocks.rpc.mockImplementation(async (name: string) => name === "shipping_quote" ? { data: { mode: "fixed", cost: 10 }, error: null } : { data: null, error: { message: "Valores alterados. Revise o resumo e confirme novamente." } });
  open(); fillDelivery();
  const button = screen.getByRole("button", { name: "Confirmar pedido" });
  await waitFor(() => expect(button).toBeEnabled()); fireEvent.click(button);
  await waitFor(() => expect(mocks.refresh).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(button).toBeEnabled());
  expect(mocks.rpc.mock.calls.filter(([name]) => name === "place_order")).toHaveLength(1);
  expect(mocks.navigate).not.toHaveBeenCalled();
});
it("does not submit a partial cart", async () => {
  mocks.missing = [{ variantId: "missing", quantity: 1 }]; open(); fillDelivery();
  await waitFor(() => expect(mocks.rpc).toHaveBeenCalledWith("shipping_quote", { p_amount: 100 }));
  fireEvent.submit(screen.getByRole("button", { name: "Confirmar pedido" }).closest("form") as HTMLFormElement);
  expect(mocks.rpc.mock.calls.filter(([name]) => name === "place_order")).toHaveLength(0);
});
