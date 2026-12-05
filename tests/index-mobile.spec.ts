import { expect, test } from '@playwright/test';

test.use({ reducedMotion: 'reduce' });

for (const viewport of [{ width: 390, height: 380 }, { width: 740, height: 360 }]) {
  test(`index reaches its last route at ${viewport.width} × ${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/projects');
    await expect(page.locator('.boot-screen')).toHaveCount(0, { timeout: 15_000 });
    const opener = page.getByRole('button', { name: 'Open site index' });
    await opener.click();
    await expect(opener).toHaveAttribute('aria-expanded', 'true');
    const panel = page.getByRole('dialog', { name: 'Site index' });
    const list = panel.getByRole('navigation', { name: 'Site index' });
    await expect(list.locator('[aria-current="page"]')).toContainText('PROJECTS');

    const close = panel.getByRole('button', { name: 'Close index' });
    await expect(close).toBeFocused();
    await expect(close).toBeInViewport({ ratio: 1 });
    const last = list.getByRole('button').last();
    expect(await list.evaluate((item) => item.scrollHeight - item.clientHeight)).toBeGreaterThan(0);
    await expect(last).not.toBeInViewport({ ratio: 0.95 });
    await last.evaluate((item) => item.scrollIntoView({ block: 'nearest' }));
    await expect.poll(() => list.evaluate((item) => item.scrollTop)).toBeGreaterThan(0);
    await expect(last).toBeInViewport({ ratio: 0.98 });
    await expect(close).toBeInViewport({ ratio: 1 });
    await last.click();
    await expect(page).toHaveURL(/\/settings$/);
    await expect(panel).toHaveCount(0);
    await expect(opener).toHaveAttribute('aria-expanded', 'false');

    await opener.click();
    await expect(panel.locator('[aria-current="page"]')).toContainText('SETTINGS');
    await expect(close).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
    await expect(opener).toBeFocused();
  });
}
