import { describe, expect, it } from "vitest";
import { orderDeadline } from "./order-deadline";

describe("orderDeadline", () => {
  it("leaves cancellation disabled when no timeout is configured", () => {
    expect(orderDeadline("2026-11-14T12:00:00Z", null)).toBeNull();
  });
  it("computes 24 hours from order creation, not the customer's current time", () => {
    expect(orderDeadline("2026-11-14T12:00:00Z", 24)?.toISOString()).toBe("2026-11-15T12:00:00.000Z");
  });
});
