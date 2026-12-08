import { act, render, cleanup } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { PixBox } from "./PixBox";

const generate = vi.hoisted(() => vi.fn(() => Promise.resolve("data:image/png;base64,test")));
vi.mock("qrcode", () => ({ default: { toDataURL: generate } }));
afterEach(() => { cleanup(); generate.mockClear(); });
const receiver = { pix_key: "+5511999999999", pix_name: "ALTMan", pix_city: "SAO PAULO" };
it("does not generate a QR code for zero total", () => {
  render(<PixBox receiver={receiver} amount={0} orderNumber={1001} paymentDueAt={null} />);
  expect(generate).not.toHaveBeenCalled();
});
it("does not generate a QR code past the saved deadline", () => {
  render(<PixBox receiver={receiver} amount={100} orderNumber={1001} paymentDueAt="2000-01-01T00:00:00Z" />);
  expect(generate).not.toHaveBeenCalled();
});
it("generates the exact saved receiver and order total", async () => {
  await act(async () => { render(<PixBox receiver={receiver} amount={100} orderNumber={1001} paymentDueAt={null} />); });
  expect(generate).toHaveBeenCalledWith(expect.stringContaining("0114+5511999999999"), expect.anything());
  expect(generate).toHaveBeenCalledWith(expect.stringContaining("5406100.00"), expect.anything());
});