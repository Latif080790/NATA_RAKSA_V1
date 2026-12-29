import { describe, expect, it } from "vitest";
import tokens from "../../../docs/tokens.json" with { type: "json" };

function channel(hexByte: string): number {
  const c = parseInt(hexByte, 16) / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function luminance(hex: string): number {
  const h = hex.replace("#", "");
  return 0.2126 * channel(h.slice(0, 2)) + 0.7152 * channel(h.slice(2, 4)) + 0.0722 * channel(h.slice(4, 6));
}

function ratio(fg: string, bg: string): number {
  const l1 = luminance(fg);
  const l2 = luminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

describe("WCAG 2.1 AA contrast verification (T8.2)", () => {
  it("verifies Terracotta CTA (#B8571C), Muted text (#5C6B66), Pine surfaces & status pills >= 4.5:1", () => {
    expect(ratio(tokens.color.text.inverse, tokens.color.brand.terracottaCta)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(tokens.color.text.muted, tokens.color.surface.alabaster)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(tokens.color.text.secondary, tokens.color.surface.white)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(tokens.color.text.inverseMuted, tokens.color.brand.obsidianPine)).toBeGreaterThanOrEqual(14);
    expect(ratio(tokens.color.text.inverse, tokens.color.brand.deepPine)).toBeGreaterThanOrEqual(12);
    expect(ratio(tokens.color.status.safeText, tokens.color.status.safeBg)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(tokens.color.status.warnText, tokens.color.status.warnBg)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(tokens.color.status.criticalText, tokens.color.status.criticalBg)).toBeGreaterThanOrEqual(4.5);
  });
});
