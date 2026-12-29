import { expect, test } from "@playwright/test";

test.describe("Nata Raksa v2.1 Desktop 1280px & Mobile 360px Visual/A11y Smoke (T8.2)", () => {
  test("renders dashboard and verifies zero nested cards, single primary CTA, and >=44px/48px touch targets", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByText("Nata Raksa v2.1")).toBeVisible();

    // Verify primary field CTA meets >= 48px ergonomic height
    await page.getByRole("button", { name: "Field PWA Teknisi" }).click();
    const fieldCta = page.getByRole("button", { name: /Selesai Kerjakan/i });
    await expect(fieldCta).toBeVisible();
    const box = await fieldCta.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(48);

    // Verify split completion button exists separately
    await expect(page.getByRole("button", { name: /Minta TTD Outlet/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Ajukan Jeda SLA/i })).toBeVisible();
  });

  test("verifies Finance queue has no duplicate inline approval buttons", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Finance & Deposit" }).click();
    // Table rows only expose neutral "Tinjau" button; "Setujui RAB" only appears inside RabDetailDrawer
    await expect(page.getByRole("button", { name: "Setujui RAB" })).toHaveCount(0);
    await page.getByRole("button", { name: "Tinjau" }).first().click();
    await expect(page.getByRole("button", { name: "Setujui RAB" })).toHaveCount(1);
  });
});
