import { expect, test } from '@playwright/test';

test.describe('Project McLM v3.1 — Document Suite & Library', () => {
  test('Guest read-only flow: zero legacy traces, Home Gallery, Storage Tree, MD/DOCX/PDF engines, 3 themes & responsive', async ({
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
    const loginGuestBtn = page.getByRole('button', { name: /Login as Guest/i });
    await expect(loginGuestBtn).toBeVisible({ timeout: 5000 });
    await loginGuestBtn.click();

    // 1. Verify Home Gallery & v3.1 metadata
    await expect(page.getByTestId('home-gallery-view')).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    const version = await page.evaluate(() =>
      document.documentElement.getAttribute('data-mclm-version')
    );
    expect(version).toBe('3.1');

    // 2. Zero LM-Studio or LaTeX traces in rendered DOM
    const bodyText = (await page.locator('body').innerText()).toLowerCase();
    expect(bodyText).not.toContain('lm-studio');
    expect(bodyText).not.toContain('lmstudio');
    expect(bodyText).not.toContain('pdflatex');
    expect(bodyText).not.toContain('overleaf');

    // 3. Guest Read-Only Enforcement (no create/upload/delete controls)
    await expect(page.getByRole('button', { name: /New Folder/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /New Document/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Upload File/i })).toHaveCount(0);

    // 4. Category filter pills (Tap Pill Glide)
    await page.getByRole('tab', { name: 'Engineering' }).click();
    await page.getByRole('tab', { name: 'All' }).click();

    // 5. Storage Tree Popup
    await page.getByTestId('storage-tree-trigger').click();
    const treePopup = page.getByTestId('storage-tree-popup');
    await expect(treePopup).toBeVisible();
    await expect(treePopup.getByText('Research Track 1')).toBeVisible();

    // Click into PDF document from Storage Tree
    await treePopup.getByRole('button', { name: /Day 2 Progress Report/i }).click();
    await expect(page.getByTestId('library-studio-view')).toBeVisible();
    await expect(page.getByTestId('adobe-pdf-reader')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Zoom in' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Zoom out' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Toggle left rail' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Toggle right tools panel' })).toBeVisible();

    // 6. Switch to Markdown document via Storage Tree (Guest read-only — no textarea)
    await page.getByTestId('storage-tree-trigger').click();
    await page.getByTestId('storage-tree-popup').getByRole('button', { name: /Literature Survey Draft/i }).click();
    await expect(page.getByRole('button', { name: /Convert to PDF/i })).toBeVisible();
    await expect(page.locator('textarea[aria-label="Markdown editor"]')).toHaveCount(0);

    // 7. Switch to DOCX document via Storage Tree (Guest read-only — non-editable)
    await page.getByTestId('storage-tree-trigger').click();
    await page.getByTestId('storage-tree-popup').getByRole('button', { name: /Working Draft/i }).click();
    await expect(page.locator('[contenteditable="true"]')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Convert to PDF/i })).toBeVisible();

    // 8. 3-Theme cycle: dark -> light -> eink -> dark
    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-mclm-theme', 'dark');
    const themeBtn = page.locator('button[title*="theme" i], button[aria-label*="theme" i]').first();
    await themeBtn.click();
    await expect(html).toHaveAttribute('data-mclm-theme', 'light');
    await themeBtn.click();
    await expect(html).toHaveAttribute('data-mclm-theme', 'eink');
    await themeBtn.click();
    await expect(html).toHaveAttribute('data-mclm-theme', 'dark');

    // 9. Zero horizontal overflow at Desktop (1440x900)
    const desktopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(desktopOverflow).toBe(false);

    // 10. Zero horizontal overflow at Mobile (390x844)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: /Home/i }).first().click();
    await expect(page.getByTestId('home-gallery-view')).toBeVisible();
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(mobileOverflow).toBe(false);

    expect(errors).toEqual([]);
  });
});
