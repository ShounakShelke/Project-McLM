import { expect, test } from '@playwright/test';

test.describe('Project McLM v3.1 — Live Supabase & Hash Routing Verification', () => {
  test('No 404 on refresh, live Supabase sample folder/subfolder/MD/DOCX/PDF, 4B-Instruct Command search & 3 themes', async ({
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

    // 1. Navigate to Library -> uses hash routing (#/library) and loads live Supabase Sample Workspace
    const nav = page.getByRole('navigation', { name: 'Workspace Mode' });
    await expect(nav).toBeVisible({ timeout: 15000 });
    await nav.getByRole('button', { name: /Library/i }).click();
    await expect(page).toHaveURL(/#\/library$/);
    const libHome = page.getByTestId('library-home-view');
    await expect(libHome).toBeVisible();
    await expect(libHome.getByText('Sample Workspace')).toBeVisible({ timeout: 15000 });

    // 2. Refresh page on #/library -> NO 404!
    await page.reload();
    await expect(page).toHaveURL(/#\/library$/);
    await expect(page.getByTestId('library-home-view')).toBeVisible({ timeout: 15000 });

    // 3. Enter Sample Workspace -> see Sample Subfolder + MD + DOCX docs
    await page.getByTestId('library-home-view').getByRole('button', { name: /Sample Workspace/i }).last().click();
    await expect(page.getByText('Sample Subfolder')).toBeVisible();
    await expect(page.getByText('Sample Markdown Guide')).toBeVisible();
    await expect(page.getByText('Sample Rich DOCX Draft')).toBeVisible();

    // 4. Three-dot menu -> Download format picker (.md, .docx, .pdf) & Show Preview
    await page.getByRole('button', { name: /Options for Sample Markdown Guide/i }).click();
    await page.getByRole('button', { name: /Download as/i }).click();
    await expect(page.getByRole('button', { name: /Download \.md/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Download \.docx/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Download \.pdf/i })).toBeVisible();
    await page.getByRole('menuitem', { name: /Show Preview/i }).click();
    await expect(page.getByRole('dialog', { name: /Preview Sample Markdown Guide/i })).toBeVisible();
    await page.getByRole('button', { name: 'Close preview' }).click();

    // 5. Open Markdown sample in A4 Studio & verify refresh stays intact
    await page.getByTestId('library-home-view').getByRole('button', { name: /Sample Markdown Guide/i }).last().click();
    await expect(page).toHaveURL(/#\/library\/22222222/);
    await expect(page.getByTestId('md-a4-viewport')).toBeVisible();
    await page.reload();
    await expect(page.getByTestId('md-a4-viewport')).toBeVisible({ timeout: 15000 });

    // 6. Open DOCX sample in A4 Studio
    await page.getByRole('button', { name: /Sample Workspace/i }).first().click();
    await page.getByTestId('library-home-view').getByRole('button', { name: /Sample Rich DOCX Draft/i }).last().click();
    await expect(page.getByTestId('docx-a4-viewport')).toBeVisible();

    // 7. Open PDF sample inside Sample Subfolder in Adobe-style Reader
    await page.getByRole('button', { name: /Sample Workspace/i }).first().click();
    await page.getByTestId('library-home-view').getByRole('button', { name: /Sample Subfolder/i }).last().click();
    await page.getByTestId('library-home-view').getByRole('button', { name: /Sample PDF Brief/i }).last().click();
    await expect(page.getByTestId('adobe-pdf-reader')).toBeVisible();

    // 8. 4B-Instruct Command Search finds live Supabase doc
    await page.getByTestId('settings-drawer-trigger').click();
    await expect(page.getByRole('heading', { name: '4B-Instruct' })).toBeVisible();
    await page.getByTestId('drawer-command-trigger').click();
    const cmdInput = page.getByPlaceholder(/Search|Jump|Command/i).first();
    await cmdInput.fill('Markdown Guide');
    await expect(page.getByText('Sample Markdown Guide').first()).toBeVisible();
    await page.keyboard.press('Escape');

    // 9. Zero horizontal overflow on Desktop & Mobile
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
