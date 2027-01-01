import { expect, test } from '@playwright/test';

test.describe('Project McLM v3.1 — Unified Document Studio & Refresh Fix', () => {
  test('No 404 on refresh, unified MD/DOCX/PDF studio, no Owner Actions in editor, View Only PDF, zero module errors', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error' && /module script|MIME|404/i.test(msg.text())) {
        errors.push(msg.text());
      }
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    // Enter Guest mode
    const guestTab = page.getByRole('button', { name: /Guest Read-Only/i });
    if (await guestTab.isVisible({ timeout: 5000 }).catch(() => false)) {
      await guestTab.click();
    }
    await page.getByRole('button', { name: /Login as Guest/i }).click();

    // 1. Navigate to Library -> hash URL #/library
    const nav = page.getByRole('navigation', { name: 'Workspace Mode' });
    await expect(nav).toBeVisible({ timeout: 15000 });
    await nav.getByRole('button', { name: /Library/i }).click();
    await expect(page).toHaveURL(/#\/library$/);
    const libHome = page.getByTestId('library-home-view');
    await expect(libHome.getByText('Sample Workspace')).toBeVisible({ timeout: 15000 });

    // No category suffix on folder card
    await expect(libHome.getByText(/· Research$/)).toHaveCount(0);

    // 2. Refresh on #/library -> zero 404
    await page.reload();
    await expect(page).toHaveURL(/#\/library$/);
    await expect(page.getByTestId('library-home-view')).toBeVisible({ timeout: 15000 });

    // 3. Enter Sample Workspace -> open MD in unified studio
    await page.getByTestId('library-home-view').getByRole('button', { name: /Sample Workspace/i }).last().click();
    await page.getByTestId('library-home-view').getByRole('button', { name: /Sample Markdown Guide/i }).last().click();
    const mdStudio = page.getByTestId('library-studio-view');
    await expect(mdStudio).toBeVisible();
    await expect(page.getByTestId('md-a4-viewport')).toBeVisible();
    expect(await mdStudio.innerText()).not.toContain('OWNER ACTIONS');
    expect(await mdStudio.innerText()).not.toContain('Move to folder');

    // Refresh directly inside MD doc
    await page.reload();
    await expect(page.getByTestId('md-a4-viewport')).toBeVisible({ timeout: 15000 });

    // 4. Back to Sample Workspace -> open DOCX in unified studio
    await page.getByRole('button', { name: /Sample Workspace/i }).first().click();
    await page.getByTestId('library-home-view').getByRole('button', { name: /Sample Rich DOCX Draft/i }).last().click();
    await expect(page.getByTestId('docx-a4-viewport')).toBeVisible();
    expect(await page.getByTestId('library-studio-view').innerText()).not.toContain('Move to folder');

    // 5. Open PDF inside Sample Subfolder in the SAME unified studio (View Only, continuous scroll, no Owner Actions)
    await page.getByRole('button', { name: /Sample Workspace/i }).first().click();
    await page.getByTestId('library-home-view').getByRole('button', { name: /Sample Subfolder/i }).last().click();
    await page.getByTestId('library-home-view').getByRole('button', { name: /Sample PDF Brief/i }).last().click();
    const pdfStudio = page.getByTestId('library-studio-view');
    await expect(pdfStudio).toBeVisible();
    await expect(page.getByTestId('pdf-continuous-viewport')).toBeVisible();
    const pdfText = await pdfStudio.innerText();
    expect(pdfText).toContain('View Only');
    expect(pdfText).not.toContain('OWNER ACTIONS');
    expect(pdfText).not.toContain('Move to folder');

    // 6. Test Zoom controls in unified studio
    await page.getByRole('button', { name: 'Zoom in' }).click();
    await expect(page.getByText('Zoom 110%')).toBeVisible();

    // 7. Test Find in document bar
    await page.getByRole('button', { name: 'Find in document' }).click();
    await page.getByPlaceholder('Find in document…').fill('PDF');
    await expect(page.getByText(/match/i)).toBeVisible();

    // 8. Check 4B-Instruct Command Search
    await page.getByTestId('settings-drawer-trigger').click();
    await expect(page.getByRole('heading', { name: '4B-Instruct' })).toBeVisible();
    await page.getByTestId('drawer-command-trigger').click();
    await page.getByPlaceholder(/Search|Jump|Command/i).first().fill('Markdown Guide');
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
