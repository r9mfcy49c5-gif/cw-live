import { describe, expect, it } from "vitest";
import { createMlbProvider } from ".";

describe("createMlbProvider", () => {
  it("uses replay by default", () => {
    expect(createMlbProvider("replay").name).toBe("replay");
  });

  it("creates SportsDataIO only when a server key is supplied", () => {
    expect(
      createMlbProvider("sportsdataio", { apiKey: "test-key" }).name,
    ).toBe("sportsdataio");
    expect(() =>
      createMlbProvider("sportsdataio", { apiKey: "" }),
    ).toThrow(/SPORTSDATAIO_API_KEY/);
  });

  it("rejects unknown providers with the supported choices", () => {
    expect(() => createMlbProvider("unknown")).toThrow(
      /replay, sportsdataio/,
    );
  });
});
