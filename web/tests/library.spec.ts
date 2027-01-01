import { expect, test } from '@playwright/test';

test.describe('Project McLM v3.1 — Restored Research & Integrated Library', () => {
  test('Research first, Library Home default, 3-dot menus, Show Preview, Storage Tree in Settings, 3 v3.0 themes & responsive', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    // Enter Guest mode
    const guestTab = page.getByRole('button', { name: /Guest Read-Only/i });
    if (await guestTab.isVisible({ timeout: 5000 }).catch(() => false)) {
      await guestTab.click();
    }
    await page.getByRole('button', { name: /Login as Guest/i }).click();

    // 1. Research is FIRST & default landing tab
    const nav = page.getByRole('navigation', { name: 'Workspace Mode' });
    await expect(nav).toBeVisible({ timeout: 15000 });
    const navButtons = nav.getByRole('button');
    await expect(navButtons.nth(0)).toContainText('Research');
    await expect(navButtons.nth(1)).toContainText('Library');
    await expect(navButtons).toHaveCount(2);

    // 2. Classic v3.0 3-theme cycle: dark -> eink -> light -> dark
    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-mclm-theme', 'dark');
    const themeBtn = page.locator('button[title*="theme" i], button[aria-label*="theme" i]').first();
    await themeBtn.click();
    await expect(html).toHaveAttribute('data-mclm-theme', 'eink');
    await themeBtn.click();
    await expect(html).toHaveAttribute('data-mclm-theme', 'light');
    await themeBtn.click();
    await expect(html).toHaveAttribute('data-mclm-theme', 'dark');

    // 3. Storage Tree searchbar lives inside Settings (The Skrewer)
    await expect(page.getByTestId('storage-tree-trigger')).toHaveCount(0);
    await page.getByTestId('settings-drawer-trigger').click();
    await expect(page.getByTestId('settings-storage-tree')).toBeVisible();
    await page.getByRole('textbox', { name: /Search storage tree/i }).fill('Survey');
    await expect(page.getByTestId('settings-storage-tree').getByText('Literature Survey Draft')).toBeVisible();
    await page.getByRole('button', { name: 'Close The Skrewer' }).click();

    // 4. Library (2nd tab) defaults to Home Gallery
    await navButtons.nth(1).click();
    await expect(page.getByTestId('library-home-view')).toBeVisible();

    // 5. Three-dot menu on document card has Show Preview
    const docMenuBtn = page.getByRole('button', { name: /Options for Literature Survey Draft/i });
    await expect(docMenuBtn).toBeVisible();
    await docMenuBtn.click();
    await page.getByRole('menuitem', { name: /Show Preview/i }).click();
    await expect(page.getByRole('dialog', { name: /Preview Literature Survey Draft/i })).toBeVisible();
    await page.getByRole('button', { name: 'Close preview' }).click();

    // 6. Clicking a document opens it full-height like an app in Library Studio
    await page.getByTestId('library-home-view').getByRole('button', { name: /Day 2 Progress Report/i }).last().click();
    await expect(page.getByTestId('library-studio-view')).toBeVisible();
    await expect(page.getByTestId('adobe-pdf-reader')).toBeVisible();

    // 7. Zero horizontal overflow on Desktop & Mobile
    const desktopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(desktopOverflow).toBe(false);

    await page.setViewportSize({ width: 390, height: 844 });
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(mobileOverflow).toBe(false);

    expect(errors).toEqual([]);
  });
});
