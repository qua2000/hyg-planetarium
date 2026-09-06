import { describe, expect, it } from "vitest";

describe("GitHub Pages Environment Variable", () => {
  it("has VITE_GITHUB_PAGES set to true", () => {
    const isPages = process.env.VITE_GITHUB_PAGES;
    expect(isPages).toBe("true");
  });
});
