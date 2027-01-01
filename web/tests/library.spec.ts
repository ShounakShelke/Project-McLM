import { expect, test } from '@playwright/test';

test.describe('Project McLM v3.1 — Pure Supabase Library & Restored Research', () => {
  test('Research first, Library Folders-only root, no local badge or Document Suite text, 3 themes & responsive', async ({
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

    // 1. Research first, Library second
    const nav = page.getByRole('navigation', { name: 'Workspace Mode' });
    await expect(nav).toBeVisible({ timeout: 15000 });
    const navButtons = nav.getByRole('button');
    await expect(navButtons.nth(0)).toContainText('Research');
    await expect(navButtons.nth(1)).toContainText('Library');
    await expect(navButtons).toHaveCount(2);

    // 2. Classic v3.0 3-theme cycle
    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-mclm-theme', 'dark');
    const themeBtn = page.locator('button[title*="theme" i], button[aria-label*="theme" i]').first();
    await themeBtn.click();
    await expect(html).toHaveAttribute('data-mclm-theme', 'eink');
    await themeBtn.click();
    await expect(html).toHaveAttribute('data-mclm-theme', 'light');
    await themeBtn.click();
    await expect(html).toHaveAttribute('data-mclm-theme', 'dark');

    // 3. Storage Tree searchbar lives inside Settings
    await expect(page.getByTestId('storage-tree-trigger')).toHaveCount(0);
    await page.getByTestId('settings-drawer-trigger').click();
    await expect(page.getByTestId('settings-storage-tree')).toBeVisible();
    await page.getByRole('button', { name: 'Close The Skrewer' }).click();

    // 4. Library Home: no "Document Suite &", no "Local Cache Ready", Folders-only at root
    await navButtons.nth(1).click();
    const libHome = page.getByTestId('library-home-view');
    await expect(libHome).toBeVisible();
    const libText = await libHome.innerText();
    expect(libText).not.toContain('Document Suite');
    expect(libText).not.toContain('Local Cache Ready');
    await expect(libHome.getByText(/Documents \(/i)).toHaveCount(0);
    await expect(libHome.getByRole('switch', { name: /Folders Visible|Folders Hidden/i })).toBeVisible();

    // 5. Zero horizontal overflow on Desktop & Mobile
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
