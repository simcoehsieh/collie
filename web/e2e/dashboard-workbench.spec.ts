import { expect, test } from "@playwright/test";
import { installWorkbench, sampleRow, sampleRowId } from "./fixtures/workbench";

test.use({ serviceWorkers: "block" });

for (const size of [
  { width: 1915, height: 1050, scheme: "light" },
  { width: 1280, height: 800, scheme: "light" },
  { width: 390, height: 844, scheme: "light" },
  { width: 1915, height: 1050, scheme: "dark" },
] as const) {
  test(`two-workspace dashboard at ${size.width}px in ${size.scheme}`, async ({ page }, info) => {
    test.skip(info.project.name !== "app-phone", "the case supplies its own viewport and scheme");
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.emulateMedia({ colorScheme: size.scheme, reducedMotion: "reduce" });
    await installWorkbench(page);
    await page.goto("/");
    const main = page.getByRole("main");
    await expect(main.getByRole("button", { name: new RegExp(sampleRow) }).first()).toBeVisible();
    await expect(main.getByRole("button", { name: /Agentry.*5 panes/u })).toBeAttached();
    await expect(main.getByRole("button", { name: /Alfred.*1 pane/u })).toBeAttached();
    await expect(main.getByText("Usage", { exact: true }).first()).toBeVisible();
    await expect(main.getByText("68%", { exact: true }).first()).toBeAttached();
    await page.evaluate(async () => { await document.fonts.ready; });
    const screenshots = process.env.MEOW_DASH_SHOTS;
    if (screenshots) await page.screenshot({ path: `${screenshots}/${size.width}-${size.scheme}.png`, animations: "disabled" });

    const workbench = main.locator('[data-slot="dashboard-workbench"]');
    if (size.width === 390) {
      await expect(workbench).toHaveCount(0);
    } else {
      const primary = workbench.locator('[data-slot="dashboard-primary"]');
      const rail = workbench.locator('[data-slot="dashboard-rail"]');
      const groups = primary.locator("[data-space]");
      await expect(groups).toHaveCount(2);
      await expect(groups.locator('[data-slot="grouped-row-state"]')).toHaveCount(6);
      const first = await groups.first().boundingBox();
      const second = await groups.last().boundingBox();
      const aside = await rail.boundingBox();
      expect(first).not.toBeNull();
      expect(second).not.toBeNull();
      expect(aside).not.toBeNull();
      expect(first!.x).toBe(second!.x);
      expect(first!.width).toBe(second!.width);
      expect(second!.y).toBeGreaterThan(first!.y + first!.height);
      expect(aside!.x).toBeGreaterThan(first!.x + first!.width);
      expect(first!.width).toBeGreaterThan(aside!.width * 2);
      expect(aside!.y).toBeLessThan(first!.y);
      await expect(rail.getByRole("button", { name: "Usage", exact: true })).toBeInViewport();
    }

    const overflow = await page.evaluate(() => [document.documentElement, document.body].map((el) => el.scrollWidth - el.clientWidth));
    expect(overflow).toEqual([0, 0]);
    const usage = main.getByRole("button", { name: "Usage", exact: true });
    await usage.click();
    await expect(usage).toHaveAttribute("aria-expanded", "false");
    await expect(main.getByText("68%", { exact: true }).first()).toBeHidden();
    await usage.click();
    await expect(usage).toHaveAttribute("aria-expanded", "true");

    if (size.width === 390) {
      const spaces = main.getByRole("navigation", { name: "Spaces" });
      await spaces.getByRole("button", { name: /Agentry/u }).click();
    } else {
      await page.getByRole("button", { name: "Filter sessions", exact: true }).click();
      await main.getByPlaceholder("Filter sessions").fill("workspace permissions");
    }
    await expect(main.getByRole("button", { name: new RegExp(sampleRow) }).first()).toBeVisible();
    await expect(main.getByRole("button", { name: /Organize the next week/u })).toHaveCount(0);
    await main.getByRole("button", { name: new RegExp(sampleRow) }).first().click();
    await expect(page).toHaveURL(new RegExp("/pane/" + sampleRowId));
  });
}
