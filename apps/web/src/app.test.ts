import { describe, expect, it } from "vitest";
import { APP_TIMEZONE } from "@nata-raksa/shared";

describe("@nata-raksa/web config", () => {
  it("uses WITA Asia/Makassar operational timezone", () => {
    expect(APP_TIMEZONE).toBe("Asia/Makassar");
  });
});
