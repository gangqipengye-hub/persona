import { expect, test } from '@playwright/test';

test('touch card expands into its archive and Back returns to the same scroll and focus', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  try {
    await page.goto('/portfolio.html#/projects');
    await expect(page.locator('.boot-screen')).toHaveCount(0);
    const card = page.getByRole('link', { name: '查看项目：剑与魔法：黑·天际线' });
    await card.scrollIntoViewIfNeeded();
    await expect(card.locator('.work-cover')).toBeVisible();
    await page.waitForFunction(() => !document.getElementById('work-sword-and-magic')?.closest('[data-cover-entry]'));
    const at = await page.evaluate(() => {
      const trace: { sizes: number[]; curtain: boolean } = { sizes: [], curtain: false };
      Object.assign(window, { detailTrace: trace });
      const start = performance.now();
      const watch = () => {
        const node = document.querySelector('.work-cover--hero');
        if (node) trace.sizes.push(node.getBoundingClientRect().height);
        if (document.querySelector('.tr-overlay')) trace.curtain = true;
        if (performance.now() - start < 1750) requestAnimationFrame(watch);
      };
      requestAnimationFrame(watch);
      window.addEventListener('click', () => {
        Object.assign(window, { detailClickY: window.scrollY });
      }, { once: true, capture: true });
      return window.scrollY;
    });
    expect(at).toBeGreaterThan(200);
    await card.tap();
    await expect(page).toHaveURL(/#\/projects\/sword-and-magic$/);
    const dialog = page.getByRole('dialog', { name: '剑与魔法：黑·天际线' });
    await expect(dialog).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-route', 'projects');
    await expect(dialog.getByRole('button', { name: '返回项目列表' })).toBeFocused();
    await expect(dialog.getByText(/玩家选择如何归档，随后会听到不同的回访对白/)).toBeVisible();
    await expect.poll(async () => await page.evaluate(() => {
      const trace = (window as unknown as { detailTrace: { sizes: number[]; curtain: boolean } }).detailTrace;
      return Math.max(...trace.sizes) - Math.min(...trace.sizes);
    })).toBeGreaterThan(12);
    expect(await page.evaluate(() => (window as unknown as { detailTrace: { curtain: boolean } }).detailTrace.curtain)).toBe(false);
    await expect(dialog.locator('.work-cover--hero')).toHaveCSS('transform', 'none');
    await page.evaluate(() => {
      const reverse: number[] = [];
      Object.assign(window, { detailReverse: reverse });
      const start = performance.now();
      const watch = () => {
        const cover = document.querySelector('#work-sword-and-magic .work-cover');
        if (cover) reverse.push(cover.getBoundingClientRect().height);
        if (performance.now() - start < 1000) requestAnimationFrame(watch);
      };
      requestAnimationFrame(watch);
    });
    await page.goBack();
    await expect(page).toHaveURL(/#\/projects$/);
    await expect(page.locator('.work-detail')).toHaveCount(0);
    await expect(card).toBeFocused();
    await expect.poll(async () => await page.evaluate(() => {
      const sizes = (window as unknown as { detailReverse: number[] }).detailReverse;
      return Math.max(...sizes) - Math.min(...sizes);
    })).toBeGreaterThan(12);
    const positions = await page.evaluate(() => ({ click: (window as unknown as { detailClickY: number }).detailClickY, ret: window.scrollY }));
    expect(Math.abs(positions.ret - positions.click)).toBeLessThan(25);
    await expect(page.locator('.tr-overlay')).toHaveCount(0);
    await page.goForward();
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(/#\/projects$/);
    await expect(dialog).toHaveCount(0);
    expect(errors).toEqual([]);
  } finally { await context.close(); }
});

test('direct link and unknown project keep normal reading and navigation in reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/portfolio.html#/projects/metube');
  await expect(page.locator('.boot-screen')).toHaveCount(0);
  const dialog = page.getByRole('dialog', { name: 'MeTube' });
  await expect(dialog.getByRole('link', { name: '查看公开源码' })).toHaveAttribute('href', /MeTube-Public$/);
  await expect(dialog.locator('.work-cover--hero')).toHaveCSS('transform', 'none');
  await dialog.getByRole('button', { name: '返回项目列表' }).click();
  await expect(page).toHaveURL(/#\/projects$/);
  await expect(page.locator('.tr-overlay')).toHaveCount(0);
  await page.goto('/portfolio.html#/projects/unknown');
  await expect(page.getByRole('link', { name: '查看全部项目' })).toBeVisible();
});

test('repeated close requests consume only one archive history entry', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/portfolio.html#/projects');
  await expect(page.locator('.boot-screen')).toHaveCount(0);
  const card = page.getByRole('link', { name: '查看项目：MeTube' });
  await card.click();
  const close = page.getByRole('button', { name: '返回项目列表' });
  await expect(close).toBeFocused();
  const requests = await close.evaluate((button: HTMLButtonElement) => {
    const go = history.go;
    const steps: (number | undefined)[] = [];
    history.go = (step) => {
      steps.push(step);
      if (steps.length === 1) go.call(history, step);
    };
    try {
      button.click();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      return steps;
    } finally {
      history.go = go;
    }
  });
  expect(requests).toEqual([-1]);
  await expect(page).toHaveURL(/#\/projects$/);
  await expect(card).toBeFocused();
  await page.goForward();
  await expect(close).toBeFocused();
  await close.click();
  await expect(page).toHaveURL(/#\/projects$/);
});

test('archive owns keyboard focus and blocks the site index shortcut until it closes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/portfolio.html#/projects');
  await expect(page.locator('.boot-screen')).toHaveCount(0);
  const card = page.getByRole('link', { name: '查看项目：MeTube' });
  await card.focus();
  await page.keyboard.press('Enter');
  const archive = page.getByRole('dialog', { name: 'MeTube' });
  const close = archive.getByRole('button', { name: '返回项目列表' });
  const source = archive.getByRole('link', { name: '查看片段合集源码' });
  const index = page.getByRole('dialog', { name: 'Site index' });
  await expect(close).toBeFocused();
  await page.keyboard.press('m');
  await page.locator('.skip-link').focus();
  await expect(close).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(source).toBeFocused();
  await expect(page.locator('.index-panel')).toHaveCount(0);
  await page.keyboard.press('Shift+Tab');
  await expect(close).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/#\/projects$/);
  await expect(card).toBeFocused();
  await page.keyboard.press('m');
  await expect(index).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(index).toHaveCount(0);
});

test('desktop editorial spread shows original covers and the real Kotomino exhibit', async ({ page }) => {
  await page.setViewportSize({ width: 1360, height: 900 });
  await page.goto('/portfolio.html#/projects');
  await expect(page.locator('.boot-screen')).toHaveCount(0);
  const cards = page.locator('.work-grid .work');
  await expect(cards).toHaveCount(3);
  const [lead, second, third] = await Promise.all([0, 1, 2].map(i => cards.nth(i).boundingBox()));
  expect(lead!.width).toBeGreaterThan(second!.width);
  expect(lead!.height).toBeGreaterThan(second!.height + 100);
  expect(third!.y).toBeGreaterThan(second!.y);
  const images = cards.locator('.work-cover__image');
  await expect(images).toHaveCount(3);
  await expect.poll(() => images.evaluateAll(items => items.every(item => (item as HTMLImageElement).naturalWidth > 0))).toBe(true);
  await page.getByRole('link', { name: '查看项目：Kotomino' }).click();
  const archive = page.getByRole('dialog', { name: 'Kotomino' });
  const image = archive.locator('figure img');
  await image.scrollIntoViewIfNeeded();
  await expect.poll(() => image.evaluate(node => (node as HTMLImageElement).naturalWidth)).toBeGreaterThan(800);
  await expect(archive.getByRole('heading', { level: 3 })).toHaveText(['我为什么做', '我做了什么', '你可以看什么']);
  await expect(archive.getByText(/方格的横边被拉长，竖边向右倾斜/)).toBeVisible();
  const evidence = archive.getByRole('heading', { name: '你可以看什么' }).locator('..');
  await expect(evidence.locator('figcaption')).toHaveText('网页工作台截图 · 左边填矩阵，右边看方格和向量如何变化。');
  await expect(evidence.getByRole('link').first()).toHaveAttribute('href', /11-eigen-diagram[.]png$/);
  await expect(archive.getByRole('link', { name: '查看源码', exact: true }))
    .toHaveAttribute('href', 'https://github.com/gangqipengye-hub/linear-algebra-calculator');
  await expect(archive.getByRole('link', { name: '核对网页工作台原图' })).toHaveAttribute('href', /11-eigen-diagram[.]png$/);
  await expect(archive.getByText(/真机实测待核验/)).toBeVisible();
});

test('320px mobile project index remains readable when a configured cover fails', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.route('**/assets/portfolio/metube.svg', route => route.abort());
  await page.goto('/portfolio.html#/projects');
  await expect(page.locator('.boot-screen')).toHaveCount(0);
  const card = page.getByRole('link', { name: '查看项目：MeTube' });
  await expect(card).toContainText('打开档案');
  await expect(card.locator('.work-cover')).toHaveCount(0);
  await expect(card.getByText('媒体库 · 界面示意')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await card.click();
  await expect(page.getByRole('dialog', { name: 'MeTube' })).toBeVisible();
  await expect(page.locator('.work-cover--hero')).toHaveCount(0);
  expect(await page.locator('.work-detail__panel').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
});
