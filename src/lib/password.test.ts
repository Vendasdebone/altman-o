import { describe, expect, it } from "vitest";
import { newPasswordError, passwordChangeError } from "./password";

describe("password changes", () => {
  it("requires the current password", () => {
    expect(passwordChangeError("", "nova1234", "nova1234")).not.toBeNull();
  });
  it("requires at least 8 characters", () => {
    expect(passwordChangeError("atual123", "1234567", "1234567")).not.toBeNull();
    expect(passwordChangeError("atual123", "12345678", "12345678")).toBeNull();
  });
  it("requires matching confirmation", () => {
    expect(passwordChangeError("atual123", "nova1234", "outra123")).not.toBeNull();
  });
  it("requires a new password", () => {
    expect(passwordChangeError("atual123", "atual123", "atual123")).not.toBeNull();
  });
});

describe("password reset by e-mail link", () => {
  it("requires at least 8 characters", () => {
    expect(newPasswordError("1234567", "1234567")).not.toBeNull();
    expect(newPasswordError("12345678", "12345678")).toBeNull();
  });
  it("requires matching confirmation", () => {
    expect(newPasswordError("nova1234", "outra123")).not.toBeNull();
  });
});
