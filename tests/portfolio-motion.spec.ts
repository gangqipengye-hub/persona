import { expect, test } from '@playwright/test';

test('the particle canvas pauses behind an archive and resumes when it closes', async ({ page }) => {
  await page.addInitScript(() => {
    const original = CanvasRenderingContext2D.prototype.clearRect;
    CanvasRenderingContext2D.prototype.clearRect = function (...args) {
      if (this.canvas.classList.contains('particle-field')) {
        const draws = Number(this.canvas.dataset.draws ?? 0);
        this.canvas.dataset.draws = String(draws + 1);
      }
      return original.apply(this, args);
    };
  });
  await page.goto('/portfolio.html#/projects');
  await expect(page.locator('.boot-screen, [data-cover-entry]')).toHaveCount(0);
  const canvas = page.locator('.particle-field');
  const draws = async () => Number(await canvas.getAttribute('data-draws'));
  await expect.poll(draws).toBeGreaterThan(0);

  await page.getByRole('link', { name: '查看项目：MeTube' }).click();
  const close = page.getByRole('button', { name: '返回项目列表' });
  await expect(close).toBeFocused();
  const pausedAt = await draws();
  await page.evaluate(async () => {
    for (let frame = 0; frame < 8; frame += 1) {
      await new Promise(requestAnimationFrame);
    }
  });
  expect(await draws()).toBe(pausedAt);

  await close.click();
  await expect(page).toHaveURL(/#\/projects$/);
  await expect.poll(draws).toBeGreaterThan(pausedAt);
});

test('portfolio content starts on the reveal beat, sweeps once, and settles with no overlap', async ({ page }) => {
  await page.goto('/portfolio.html');
  await expect(page.locator('.boot-screen')).toHaveCount(0);
  await page.evaluate(() => {
    const root = document.body;
    const timing = { reveal: 0, entry: 0, sheen: '' };
    const observer = new MutationObserver(() => {
      if (!timing.reveal && document.querySelector('.tr-overlay[data-phase="revealing"]')) timing.reveal = performance.now();
      const work = document.querySelector('.work[data-cover-entry="playing"] .work-cover');
      if (!timing.entry && work) {
        timing.entry = performance.now();
        timing.sheen = getComputedStyle(work, '::before').animationName;
      }
      if (timing.reveal && timing.entry) {
        root.dataset.motionEvidence = JSON.stringify(timing);
        observer.disconnect();
      }
    });
    observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-phase', 'data-cover-entry'] });
  });
  await page.getByRole('navigation', { name: 'Main menu' }).getByRole('link', { name: /精选项目/ }).click();
  await expect(page.locator('body')).toHaveAttribute('data-motion-evidence', /portfolio-cover-light/);
  const timing = JSON.parse((await page.locator('body').getAttribute('data-motion-evidence'))!);
  expect(Math.abs(timing.reveal - timing.entry)).toBeLessThan(35);
  await expect(page.locator('.tr-overlay')).toHaveCount(0);
  await expect(page.locator('[data-cover-entry]')).toHaveCount(0);
  const card = page.locator('.work').first();
  await expect(card).toHaveCSS('opacity', '1');
  await expect(card).toHaveCSS('transform', 'none');
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('我的项目与作品');
  await expect(page.locator('html')).not.toHaveClass(/pc-transitioning/);
});

test('native touch shows immediate press and releases on cancel without navigation', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  try {
    await page.goto('/portfolio.html');
    await expect(page.locator('.boot-screen')).toHaveCount(0);
    const project = page.getByRole('navigation', { name: 'Main menu' }).getByRole('link', { name: /精选项目/ });
    await expect(project).toBeVisible();
    await project.scrollIntoViewIfNeeded();
    const box = (await project.boundingBox())!;
    const cdp = await context.newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
    await expect(project).toHaveAttribute('data-press', 'true');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    await expect(project).not.toHaveAttribute('data-press', 'true');
    await expect(page).toHaveURL(/portfolio\.html$/);
    await project.tap();
    await expect(page).toHaveURL(/#\/projects$/);
    await expect(page.locator('.tr-overlay')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toEqual(390);
  } finally { await context.close(); }
});

test('reduced motion skips the card sweep and touch route remains usable', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/portfolio.html#/projects');
  await expect(page.locator('.boot-screen')).toHaveCount(0);
  await expect(page.locator('.work')).toHaveCount(3);
  await expect(page.locator('[data-cover-entry]')).toHaveCount(0);
  await page.getByRole('button', { name: '返回首页' }).click();
  await expect(page.locator('.tr-soft')).toBeAttached();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('我的项目与作品');
});
