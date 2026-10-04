const { test, expect } = require('@playwright/test');

test.describe('Canvas E2E Tests', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('./');
    // Wait for app to load
    await page.waitForTimeout(2000);
  });

  test('app loads and renders at least one card', async ({ page }) => {
    // Check that the canvas container exists
    const canvasContainer = page.locator('#canvas-container');
    await expect(canvasContainer).toBeVisible();

    // Check for at least one card (look for canvas items)
    const canvasItems = page.locator('.canvas-item');
    const count = await canvasItems.count();
    expect(count).toBeGreaterThanOrEqual(1);
  });

  test('no horizontal overflow', async ({ page }) => {
    const hasOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;
    });
    expect(hasOverflow).toBe(false);
  });

  test('zero console errors', async ({ page }) => {
    const errors = [];
    page.on('console', msg => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });

    // Reload to catch any errors during load
    await page.reload();
    await page.waitForTimeout(2000);

    expect(errors).toHaveLength(0);
  });
});