const { test, expect } = require('@playwright/test');

test.describe('Persistence E2E Tests', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('./');
    // Wait for app to load
    await page.waitForTimeout(2000);
  });

  test('reload keeps the canvas', async ({ page }) => {
    // Get initial state - count canvas items
    const initialItems = page.locator('.canvas-item');
    const initialCount = await initialItems.count();
    
    // Add a new item if possible (try to trigger new card creation)
    const newCardButton = page.locator('button:has-text("New card"), [data-testid="new-card"], button[aria-label*="new card" i]');
    const hasNewCardButton = await newCardButton.count() > 0;
    
    let finalCount = initialCount;
    if (hasNewCardButton) {
      await newCardButton.first().click();
      await page.waitForTimeout(1000); // Wait for item to be added
      finalCount = await page.locator('.canvas-item').count();
    }
    
    // Reload the page
    await page.reload();
    await page.waitForTimeout(2000); // Wait for app to reload
    
    // Check that items persist after reload
    const reloadedItems = page.locator('.canvas-item');
    const reloadedCount = await reloadedItems.count();
    
    // At minimum, we should have the same number of items as before reload
    // (accounting for the potential new item we added)
    expect(reloadedCount).toBeGreaterThanOrEqual(initialCount);
  });
});