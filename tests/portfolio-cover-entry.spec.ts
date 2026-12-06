import { expect, test } from '@playwright/test';

test('390px touch opens the selected archive from the illustration and entry text', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  try {
    await page.goto('/portfolio.html');
    await expect(page.locator('.boot-screen, [data-cover-entry]')).toHaveCount(0);
    await page.getByRole('tab', { name: 'MeTube' }).tap();
    const tab = page.getByRole('tab', { name: 'Kotomino' });
    await tab.tap();
    const panel = page.getByRole('tabpanel', { name: 'Kotomino' });
    const image = panel.locator('.featured-work__art img');
    await image.evaluate((node) => (node as HTMLImageElement).decode());
    await image.scrollIntoViewIfNeeded();
    const box = (await image.boundingBox())!;
    const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await expect.poll(() =>
      page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.tagName, center),
    ).toBe('IMG');

    const position = await page.evaluate(() => window.scrollY);
    await page.touchscreen.tap(center.x, center.y);
    const archive = page.getByRole('dialog', { name: 'Kotomino' });
    const close = archive.getByRole('button', { name: '返回首页' });
    await expect(archive).toBeVisible({ timeout: 4500 });
    await expect(close).toBeFocused();
    await close.tap();
    await expect(archive).toHaveCount(0);

    const opener = panel.getByRole('link', { name: '打开项目档案：Kotomino' });
    await expect(opener).toBeFocused();
    await expect(tab).toHaveAttribute('aria-selected', 'true');
    await expect(panel.getByRole('link')).toHaveCount(1);
    await expect(opener.locator('.featured-work__art img')).toBeVisible();
    await expect(opener).toHaveAttribute('href', '#/projects/kotomino');
    expect(Math.abs(await page.evaluate(() => window.scrollY) - position)).toBeLessThan(3);

    await opener.getByText('打开项目档案', { exact: true }).tap();
    await expect(archive).toBeVisible();
    await page.goBack();
    await expect(opener).toBeFocused();
    await page.goForward();
    await expect(close).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(opener).toBeFocused();
    await expect(tab).toHaveAttribute('aria-selected', 'true');
  } finally { await context.close(); }
});

test('Control-click opens the illustration href in a new tab and Meta is left to the browser', async ({ page, context }) => {
  await page.goto('/portfolio.html');
  await expect(page.locator('.boot-screen, [data-cover-entry]')).toHaveCount(0);
  await page.getByRole('tab', { name: 'MeTube' }).click();
  const panel = page.getByRole('tabpanel', { name: 'MeTube' });
  const opener = panel.getByRole('link', { name: '打开项目档案：MeTube' });
  const originalURL = page.url();
  const href = await opener.getAttribute('href');
  expect(href).toBe('#/projects/metube');
  const image = opener.locator('.featured-work__art img');
  await image.evaluate((node) => (node as HTMLImageElement).decode());

  const [newTab] = await Promise.all([
    context.waitForEvent('page'),
    image.click({ modifiers: ['Control'] }),
  ]);
  try {
    await expect(newTab).toHaveURL(new URL(href!, originalURL).href);
    await expect(newTab.getByRole('dialog', { name: 'MeTube' }).getByRole('button', { name: '返回项目列表' })).toBeVisible();
    await expect(page).toHaveURL(originalURL);
    await expect(page.getByRole('dialog', { name: 'MeTube' })).toHaveCount(0);
  } finally { await newTab.close(); }

  const metaPrevented = await image.evaluate((node) => {
    let prevented = true;
    window.addEventListener('click', (event) => {
      prevented = event.defaultPrevented;
      event.preventDefault();
    }, { once: true });
    node.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, metaKey: true }));
    return prevented;
  });
  expect(metaPrevented).toBe(false);
});
