import { expect, test, type Page } from '@playwright/test';

async function enterGuestWorkspace(page: Page) {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const guestCard = page.getByRole('button', { name: /Guest/i }).first();
  await expect(guestCard).toBeVisible();
  await guestCard.click();

  const loginBtn = page.getByRole('button', { name: /Login as Guest/i });
  await expect(loginBtn).toBeVisible();
  await loginBtn.click();

  await expect(page.getByRole('navigation', { name: 'Workspace Mode' })).toBeVisible();
  await expect(page.locator('[aria-label="Loading workspace"]')).toBeHidden({ timeout: 20_000 });
}

test.describe('Project McLM v3.0 E2E Suite', () => {
  test('1. Smoke, 3-Theme cycle (Dark/E-Ink/Light), naming removal & Login Gate', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        if (!text.includes('fonts.googleapis.com') && !text.includes('fonts.gstatic.com')) {
          errors.push(`console.error: ${text}`);
        }
      }
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    const response = await page.goto('/', { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);

    // Ensure v3.0 branding is present & old theme name does NOT appear in visible UI
    await expect(page.getByText(/v3\.0/i).first()).toBeVisible();
    await expect(page.locator('body')).not.toContainText(/obsidian ink/i);

    // Default theme is Dark (#06070A)
    await expect(page.locator('html')).toHaveClass(/dark/);
    const themeBtn = page.getByRole('button', { name: /^Theme:/i });
    await expect(themeBtn).toBeVisible();

    // Screenshot Dark Login Gate
    await page.screenshot({ path: 'test-results/01-login-dark.png', fullPage: true });

    // Cycle Dark -> E-Ink
    await themeBtn.click();
    await expect(page.locator('html')).toHaveClass(/eink/);
    await page.waitForTimeout(200);

    // Cycle E-Ink -> Light
    await themeBtn.click();
    await expect(page.locator('html')).not.toHaveClass(/dark|eink/);
    await page.waitForTimeout(250);
    await page.screenshot({ path: 'test-results/01b-login-light.png', fullPage: true });

    // Cycle Light -> Dark
    await themeBtn.click();
    await expect(page.locator('html')).toHaveClass(/dark/);

    // Admin validation & password eye toggle
    await page.getByRole('button', { name: /Show password/i }).click();
    await expect(page.locator('input[autocomplete="current-password"]')).toHaveAttribute('type', 'text');
    await page.getByRole('button', { name: /Sign In as Shounak Shelke/i }).click();
    await expect(page.getByText(/Enter your Supabase Admin email and password/i)).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('2. Larger topbar, 3-theme switch, no stats above Research, mobile scraper metadata & interactions', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));

    await page.setViewportSize({ width: 1440, height: 900 });
    await enterGuestWorkspace(page);

    // Ensure old theme name does NOT appear in workspace UI
    await expect(page.locator('body')).not.toContainText(/obsidian ink/i);

    // Verify KPI stats were REMOVED from above Research sub-tabs
    await expect(page.getByText(/ACTIVE TRACKS/i)).toHaveCount(0);
    await expect(page.getByText(/TRACKED PAPERS/i)).toHaveCount(0);

    // Verify mobile/scraper metadata attributes & window.__MCLM_META__
    const meta = await page.evaluate(() => (window as unknown as { __MCLM_META__?: Record<string, unknown> }).__MCLM_META__);
    expect(meta?.version).toBe('3.0');
    expect(meta?.app).toBe('Project McLM');
    await expect(page.locator('[data-mclm-version="3.0"]')).toBeVisible();
    await expect(page.locator('[data-mclm-section="research"]')).toBeVisible();

    // Verify larger topbar height (>= 64px)
    const headerBox = await page.locator('header').boundingBox();
    expect(headerBox && headerBox.height >= 64).toBe(true);

    // Screenshot Research view (Dark)
    await page.screenshot({ path: 'test-results/02-research-dark.png', fullPage: false });

    // Test topbar ThemeCycleButton across E-Ink and Light
    const themeBtn = page.getByRole('button', { name: /^Theme:/i });
    await themeBtn.click(); // -> E-Ink
    await expect(page.locator('html')).toHaveClass(/eink/);
    await page.waitForTimeout(220);
    await page.screenshot({ path: 'test-results/02c-research-eink.png', fullPage: false });

    await themeBtn.click(); // -> Light
    await expect(page.locator('html')).not.toHaveClass(/dark|eink/);
    await page.waitForTimeout(220);
    await page.screenshot({ path: 'test-results/02d-research-light.png', fullPage: false });

    await themeBtn.click(); // -> Dark
    await expect(page.locator('html')).toHaveClass(/dark/);

    // Open v3.0 release highlights origin-aware popover & verify Escape dismissal
    const v3Badge = page.getByRole('button', { name: /v3\.0/i }).first();
    await v3Badge.click();
    await expect(page.getByText(/Release highlights & upgraded UI system/i)).toBeVisible();
    await page.waitForTimeout(260);
    await page.screenshot({ path: 'test-results/02b-v3-topbar-popover.png', fullPage: false });
    await page.keyboard.press('Escape');
    await expect(page.getByText(/Release highlights & upgraded UI system/i)).toBeHidden();

    // Toggle Squash (role="switch")
    const tracksSwitch = page.getByRole('switch').first();
    const initialChecked = await tracksSwitch.getAttribute('aria-checked');
    await tracksSwitch.click();
    expect(await tracksSwitch.getAttribute('aria-checked')).not.toBe(initialChecked);
    await tracksSwitch.click();
    await expect(tracksSwitch).toHaveAttribute('aria-checked', initialChecked || 'true');

    // Search Expand
    await page.getByRole('button', { name: /Open Search/i }).first().click();
    const searchInput = page.locator('[data-search-expanded="true"] input').first();
    await expect(searchInput).toBeFocused();
    await searchInput.fill('hallucination');
    await expect(searchInput).toHaveValue('hallucination');
    await searchInput.press('Escape');
    await expect(page.getByRole('button', { name: /Open Search/i }).first()).toBeVisible();

    // Tap Pill Glide sub-tabs
    const surveysTab = page.getByRole('tab', { name: /Survey Collections/i });
    await surveysTab.click();
    await expect(surveysTab).toHaveAttribute('aria-selected', 'true');
    await page.getByRole('tab', { name: /Tracks & Papers/i }).click();

    // Command Palette
    await page.getByRole('button', { name: /Open command palette/i }).click();
    const palette = page.getByRole('dialog', { name: /Command Palette/i });
    await expect(palette).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(palette).toBeHidden();

    // Mode navigation -> LM-Studio & Library
    await page.getByRole('navigation', { name: 'Workspace Mode' }).getByRole('button', { name: /LM-Studio/i }).click();
    await expect(page.getByRole('heading', { name: /LM-Studio Home/i })).toBeVisible();
    await page.getByRole('navigation', { name: 'Workspace Mode' }).getByRole('button', { name: /Library/i }).click();
    await expect(page.getByRole('button', { name: 'All', exact: true }).first()).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('3. Origin Aware Menu & Hold-to-Confirm (800ms) inside Paper workflow', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await enterGuestWorkspace(page);

    const paperCards = page.locator('article.mclm-stagger-item');
    if ((await paperCards.count()) > 0) {
      await paperCards.first().click();
      await expect(page.getByText(/Tracing Beam/i)).toBeVisible();

      const downloadBtn = page.getByRole('button', { name: /^Download$/i }).first();
      await downloadBtn.click();
      const menu = page.getByRole('menu');
      await expect(menu).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(menu).toBeHidden();

      await downloadBtn.click();
      await page.getByRole('menuitem', { name: /Benchmark Data/i }).click();
      const holdBtn = page.getByRole('button', { name: /Hold to Download \.json/i });
      const box = await holdBtn.boundingBox();
      expect(box).not.toBeNull();

      await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
      await page.mouse.down();
      await page.waitForTimeout(200);
      await page.mouse.up();
      await expect(holdBtn).toBeVisible();

      const downloadPromise = page.waitForEvent('download', { timeout: 5000 }).catch(() => null);
      await page.mouse.down();
      await page.waitForTimeout(950);
      await page.mouse.up();
      await downloadPromise;
      await expect(page.getByText(/Saved \.json/i)).toBeVisible({ timeout: 5000 });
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
