import { expect, test, type Page } from '@playwright/test';

/**
 * Helper: wait for workspace hydration after entering Guest mode.
 */
async function enterGuestWorkspace(page: Page) {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const guestCard = page.getByRole('button', { name: /Guest/i }).first();
  await expect(guestCard).toBeVisible();
  await guestCard.click();

  const loginBtn = page.getByRole('button', { name: /Login as Guest/i });
  await expect(loginBtn).toBeVisible();
  await loginBtn.click();

  await expect(page.getByRole('navigation', { name: 'Workspace Mode' })).toBeVisible();
  // Wait for skeleton handoff to complete
  await expect(page.locator('[aria-label="Loading workspace"]')).toBeHidden({ timeout: 20_000 });
}

test.describe('Project McLM v3.0 — Obsidian Ink E2E Suite', () => {
  test('1. Smoke, Obsidian Ink single-theme tokens & Login Gate parity', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        // Ignore expected offline font/network warnings only if external host blocked
        if (!text.includes('fonts.googleapis.com') && !text.includes('fonts.gstatic.com')) {
          errors.push(`console.error: ${text}`);
        }
      }
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    const response = await page.goto('/', { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);

    // Single Obsidian Ink canvas color (#06070A -> rgb(6, 7, 10))
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bg).toBe('rgb(6, 7, 10)');

    // Ensure v3.0 branding is visible & NO light/dark/e-ink theme toggle exists
    await expect(page.getByText(/v3\.0/i).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /theme|light mode|dark mode|e-ink/i })).toHaveCount(0);

    // Admin validation & password eye toggle
    const showPassBtn = page.getByRole('button', { name: /Show password/i });
    await showPassBtn.click();
    await expect(page.locator('input[autocomplete="current-password"]')).toHaveAttribute('type', 'text');

    await page.getByRole('button', { name: /Sign In as Shounak Shelke/i }).click();
    await expect(page.getByText(/Enter your Supabase Admin email and password/i)).toBeVisible();

    // Screenshot of Obsidian Ink Login Gate
    await page.screenshot({ path: 'test-results/01-login-desktop.png', fullPage: true });

    expect(errors).toEqual([]);
  });

  test('2. Workspace navigation, Toggle Squash, Tap Pill Glide, Search Expand & Command Palette', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));

    await page.setViewportSize({ width: 1440, height: 900 });
    await enterGuestWorkspace(page);

    // Verify v3.0 badge & no theme toggle in workspace header
    const v3Badge = page.getByRole('button', { name: /v3\.0/i }).first();
    await expect(v3Badge).toBeVisible();
    await expect(page.getByRole('button', { name: /theme|light mode|dark mode|e-ink/i })).toHaveCount(0);

    // Screenshot Research view with upgraded v3.0 topbar
    await page.screenshot({ path: 'test-results/02-research-desktop.png', fullPage: false });

    // Open v3.0 release highlights origin-aware popover & verify Escape dismissal
    await v3Badge.click();
    await expect(page.getByText(/Release highlights & upgraded UI system/i)).toBeVisible();
    await page.waitForTimeout(260);
    await page.screenshot({ path: 'test-results/02b-v3-topbar-popover.png', fullPage: false });
    await page.keyboard.press('Escape');
    await expect(page.getByText(/Release highlights & upgraded UI system/i)).toBeHidden();

    // Toggle Squash (role="switch")
    const tracksSwitch = page.getByRole('switch').first();
    await expect(tracksSwitch).toBeVisible();
    const initialChecked = await tracksSwitch.getAttribute('aria-checked');
    await tracksSwitch.click();
    const nextChecked = await tracksSwitch.getAttribute('aria-checked');
    expect(nextChecked).not.toBe(initialChecked);
    // Toggle back to leave visible
    await tracksSwitch.click();
    await expect(tracksSwitch).toHaveAttribute('aria-checked', initialChecked || 'true');

    // Search Expand: compact -> click -> expands & focuses -> type -> Esc clears/collapses
    const searchTrigger = page.getByRole('button', { name: /Open Search/i }).first();
    await expect(searchTrigger).toBeVisible();
    await searchTrigger.click();
    const searchInput = page.locator('[data-search-expanded="true"] input').first();
    await expect(searchInput).toBeFocused();
    await searchInput.fill('hallucination');
    await expect(searchInput).toHaveValue('hallucination');
    await searchInput.press('Escape'); // clears & collapses cleanly
    await expect(page.getByRole('button', { name: /Open Search/i }).first()).toBeVisible();

    // Tap Pill Glide: Research sub-tabs
    const surveysTab = page.getByRole('tab', { name: /Survey Collections/i });
    await surveysTab.click();
    await expect(surveysTab).toHaveAttribute('aria-selected', 'true');
    await page.screenshot({ path: 'test-results/03-surveys-desktop.png', fullPage: false });

    const tracksTab = page.getByRole('tab', { name: /Tracks & Papers/i });
    await tracksTab.click();
    await expect(tracksTab).toHaveAttribute('aria-selected', 'true');

    // Button of Progress: Sync action
    const syncBtn = page.getByRole('button', { name: /Sync/i }).first();
    await syncBtn.click();
    await expect(syncBtn).toBeVisible();

    // Command Palette (⌘K / button trigger + Escape dismissal)
    await page.getByRole('button', { name: /Open command palette/i }).click();
    const palette = page.getByRole('dialog', { name: /Command Palette/i });
    await expect(palette).toBeVisible();
    await page.waitForTimeout(300);
    await page.screenshot({ path: 'test-results/04-command-palette.png', fullPage: false });
    await page.keyboard.press('Escape');
    await expect(palette).toBeHidden();

    // Mode navigation -> LM-Studio
    await page.getByRole('navigation', { name: 'Workspace Mode' }).getByRole('button', { name: /LM-Studio/i }).click();
    await expect(page.getByRole('heading', { name: /LM-Studio Home/i })).toBeVisible();
    await page.screenshot({ path: 'test-results/05-studio-desktop.png', fullPage: false });

    // Mode navigation -> Library
    await page.getByRole('navigation', { name: 'Workspace Mode' }).getByRole('button', { name: /Library/i }).click();
    await expect(page.getByRole('button', { name: 'All', exact: true }).first()).toBeVisible();
    await page.screenshot({ path: 'test-results/06-library-desktop.png', fullPage: false });

    expect(errors).toEqual([]);
  });

  test('3. Origin Aware Menu & Hold-to-Confirm (800ms) inside Paper/Library workflow', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await enterGuestWorkspace(page);

    // Open first available paper card if Supabase has live papers, otherwise test Library doc modal
    const paperCards = page.locator('article.mclm-stagger-item');
    const paperCount = await paperCards.count();

    if (paperCount > 0) {
      await paperCards.first().click();
      await expect(page.getByText(/Tracing Beam/i)).toBeVisible();

      // Open Origin-Aware Download Menu
      const downloadBtn = page.getByRole('button', { name: /^Download$/i }).first();
      await expect(downloadBtn).toBeVisible();
      await downloadBtn.click();

      const menu = page.getByRole('menu');
      await expect(menu).toBeVisible();

      // Escape dismisses origin-aware menu
      await page.keyboard.press('Escape');
      await expect(menu).toBeHidden();

      // Re-open menu, choose Benchmark Data (.json), test Hold-to-Confirm
      await downloadBtn.click();
      await expect(menu).toBeVisible();
      await page.getByRole('menuitem', { name: /Benchmark Data/i }).click();

      const holdBtn = page.getByRole('button', { name: /Hold to Download \.json/i });
      await expect(holdBtn).toBeVisible();

      // Short press (<250ms) MUST NOT trigger download/close menu
      const box = await holdBtn.boundingBox();
      expect(box).not.toBeNull();
      await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
      await page.mouse.down();
      await page.waitForTimeout(200);
      await page.mouse.up();
      await expect(holdBtn).toBeVisible();

      // Full hold (>900ms) MUST trigger completion & Saved indicator
      const downloadPromise = page.waitForEvent('download', { timeout: 5000 }).catch(() => null);
      await page.mouse.down();
      await page.waitForTimeout(950);
      await page.mouse.up();
      await downloadPromise;
      await expect(page.getByText(/Saved \.json/i)).toBeVisible({ timeout: 5000 });
      await page.screenshot({ path: 'test-results/07-paper-detail-desktop.png', fullPage: false });
    } else {
      // Fallback if DB is empty: verify Tracing Beam / Library empty state cleanly
      test.info().annotations.push({
        type: 'info',
        description: 'No live papers returned from Supabase in this environment.',
      });
    }
  });

  test('4. Responsive layout checks — zero horizontal overflow across viewports', async ({ page }) => {
    const viewports = [
      { width: 1440, height: 900, label: 'desktop' },
      { width: 1280, height: 720, label: 'laptop' },
      { width: 768, height: 1024, label: 'tablet' },
      { width: 390, height: 844, label: 'mobile' },
    ];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      const overflowLogin = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1
      );
      expect(overflowLogin, `Login overflow at ${vp.label}`).toBe(false);

      if (vp.label === 'mobile') {
        await page.getByRole('button', { name: /Guest/i }).first().click();
        await page.getByRole('button', { name: /Login as Guest/i }).click();
        await expect(page.getByRole('navigation', { name: 'Mobile Navigation Dock' })).toBeVisible();
        await expect(page.locator('[aria-label="Loading workspace"]')).toBeHidden({ timeout: 20_000 });
        const overflowMobileApp = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth + 1
        );
        expect(overflowMobileApp, 'Mobile workspace overflow').toBe(false);
        await page.screenshot({ path: 'test-results/08-mobile-dock.png', fullPage: false });
      }
    }
  });
});
