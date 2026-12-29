import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OPENAPI_PATH = path.resolve(__dirname, "../../../../docs/openapi-v2.1.json");

describe("OpenAPI 3.1 API Contract Gate (T8.5)", () => {
  it("parses cleanly as OpenAPI 3.1.0 and exposes all 7 PRD modules + Auth + Magic Link", () => {
    const spec = JSON.parse(fs.readFileSync(OPENAPI_PATH, "utf8")) as {
      openapi: string;
      paths: Record<string, Record<string, unknown>>;
    };

    expect(spec.openapi).toBe("3.1.0");
    const paths = Object.keys(spec.paths);
    expect(paths).toContain("/health");
    expect(paths).toContain("/auth/login");
    expect(paths).toContain("/tenants");
    expect(paths).toContain("/tenants/{tenantId}/onboarding/outlets/{outletId}/activate");
    expect(paths).toContain("/tenants/{tenantId}/preventive/generate");
    expect(paths).toContain("/tenants/{tenantId}/helpdesk/tickets");
    expect(paths).toContain("/finance/magic-link/{token}");
    expect(paths).toContain("/finance/magic-link/{token}/confirm");
    expect(paths).toContain("/tenants/{tenantId}/field/submissions");
    expect(paths).toContain("/tenants/{tenantId}/reporting/executive-pdf");
  });
});
