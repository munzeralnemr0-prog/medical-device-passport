import { describe, expect, it } from "vitest";

import { resolveAppOrigin } from "@/lib/app-origin";

describe("resolveAppOrigin", () => {
  it("uses the request origin when none is provided", () => {
    expect(resolveAppOrigin(undefined, "https://app.example/auth")).toBe("https://app.example");
  });

  it("accepts a matching browser origin", () => {
    expect(resolveAppOrigin("https://app.example", "https://app.example/auth")).toBe(
      "https://app.example",
    );
  });

  it("rejects a different origin to avoid open redirects", () => {
    expect(resolveAppOrigin("https://evil.example", "https://app.example/auth")).toBe(
      "https://app.example",
    );
  });

  it("rejects non-http origins", () => {
    expect(resolveAppOrigin("javascript:alert(1)", "https://app.example/auth")).toBe(
      "https://app.example",
    );
  });
});
