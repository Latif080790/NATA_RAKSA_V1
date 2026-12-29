import { describe, expect, it } from "vitest";
import tokens from "../../../docs/tokens.json" with { type: "json" };

describe("Nata Raksa v2.1 design tokens", () => {
  it("locks WCAG AA verified palette colors", () => {
    expect(tokens.color.brand.obsidianPine).toBe("#112221");
    expect(tokens.color.brand.deepPine).toBe("#163A37");
    expect(tokens.color.brand.terracottaCta).toBe("#B8571C");
    expect(tokens.color.text.muted).toBe("#5C6B66");
    expect(tokens.spacing.touchMin).toBe("44px");
    expect(tokens.spacing.touchFieldPrimary).toBe("48px");
  });
});
