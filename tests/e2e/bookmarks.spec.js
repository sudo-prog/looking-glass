const { test, expect } = require('@playwright/test');

test.describe('Bookmarks E2E Tests', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('./');
    // Wait for app to load
    await page.waitForTimeout(2000);
  });

  test('bookmarks panel opens', async ({ page }) => {
    // Look for bookmarks panel toggle/button
    const bookmarksButton = page.locator('[data-testid="bookmarks-toggle"], button:has-text("Bookmarks"), [aria-label*="bookmark" i]');
    const count = await bookmarksButton.count();
    
    if (count > 0) {
      await bookmarksButton.first().click();
      // Wait for panel to open
      await page.waitForTimeout(1000);
      
      // Check if bookmarks panel is visible
      const bookmarksPanel = page.locator('[data-testid="bookmarks-panel"], .bookmarks-panel, [class*="bookmarks"]');
      const isVisible = await bookmarksPanel.isVisible();
      expect(isVisible).toBe(true);
    } else {
      // If no specific bookmarks button found, check if bookmarks are visible by default
      const bookmarksSection = page.locator('[data-testid="bookmarks"], .bookmarks, [class*="bookmarks"]');
      const isVisible = await bookmarksSection.isVisible();
      expect(isVisible).toBe(true);
    }
  });

  test('existing import entry points visible', async ({ page }) => {
    // Check for bookmark import UI elements
    const importElements = page.locator('text=/import/i, button:has-text("import" i), [data-testid*="import" i]');
    const count = await importElements.count();
    
    // At least some import-related elements should be present
    expect(count).toBeGreaterThan(0);
  });
});