import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { requireSameOrigin } from "./server";

describe("same-origin mutation protection", () => {
  it("accepts the application origin", () => {
    const request = new NextRequest("https://cw.example/api/rooms", {
      method: "POST",
      headers: { Origin: "https://cw.example" },
    });
    expect(() => requireSameOrigin(request)).not.toThrow();
  });

  it("rejects missing and foreign origins", () => {
    expect(() =>
      requireSameOrigin(
        new NextRequest("https://cw.example/api/rooms", { method: "POST" }),
      ),
    ).toThrow(/verified/);
    expect(() =>
      requireSameOrigin(
        new NextRequest("https://cw.example/api/rooms", {
          method: "POST",
          headers: { Origin: "https://attacker.example" },
        }),
      ),
    ).toThrow(/verified/);
  });
});
