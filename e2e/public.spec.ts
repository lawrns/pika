import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.describe("public marketing + security surfaces", () => {
  test("unauthenticated /ops is not a public dump", async ({ page }) => {
    const res = await page.goto("/ops");
    expect([404, 302, 307, 308]).toContain(res?.status() ?? 0);
    const html = await page.content();
    expect(html).not.toMatch(/Códigos de acceso/);
    expect(html).not.toMatch(/agency_leads/);
  });

  test("nav and footer do not advertise /ops", async ({ page }) => {
    await page.goto("/");
    const hrefs = await page.locator("a").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
    expect(hrefs).not.toContain("/ops");
  });

  test("home does not show the demo WhatsApp number", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("body")).not.toContainText("5216141234567");
  });

  test("pricing CTAs preserve plan and period and drop unsupported claims", async ({ page }) => {
    await page.goto("/precios");
    const html = await page.content();
    expect(html).not.toMatch(/\bOXXO\b/);
    expect(html).not.toMatch(/SSO \+/);
    expect(html).not.toMatch(/fine-tuned/);
    const cta = page.locator('a[href*="/signup?plan="]').first();
    await expect(cta).toBeVisible();
    const href = await cta.getAttribute("href");
    expect(href).toMatch(/plan=/);
    expect(href).toMatch(/period=/);
  });

  test("public metadata robots and 390 touch targets", async ({ page }) => {
    await page.goto("/");
    const minHeight = await page.locator(".btn.lime").first().evaluate((el) => getComputedStyle(el).minHeight);
    expect(Number.parseFloat(minHeight)).toBeGreaterThanOrEqual(44);
    const robots = await page.goto("/robots.txt");
    const body = await robots?.text();
    expect(body).toMatch(/Disallow: \/ops/);
    expect(body).toMatch(/Disallow: \/app/);
  });

  test("keyboard focus is visible and axe has no serious/critical on home", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");
    const outline = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el) return "";
      return getComputedStyle(el).outlineStyle;
    });
    expect(outline === "none" || outline === "").toBeFalsy();
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa"])
      .disableRules(["color-contrast"])
      .analyze();
    const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(serious, serious.map((v) => v.id).join(",")).toEqual([]);
  });
});
