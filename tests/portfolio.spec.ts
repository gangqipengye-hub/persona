import { expect, test } from '@playwright/test';

test('desktop reuses boot, menu motion, cover and animated history without changing the original', async ({ page }) => {
  const media: string[] = [];
  const errors: string[] = [];
  page.on('request', (request) => { if (new URL(request.url()).pathname.startsWith('/media/')) media.push(request.url()); });
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/portfolio.html');
  await expect(page.locator('.boot-screen')).toBeAttached();
  await expect(page.locator('.boot-screen')).toHaveCount(0);
  await expect(page.locator('.particle-field')).toBeVisible();
  await expect(page.getByRole('tabpanel', { name: 'Kotomino' }).getByRole('img')).toBeVisible();
  const works = page.getByRole('navigation', { name: 'Main menu' }).getByRole('link', { name: /精选项目/ });
  await works.hover();
  await expect(works).toHaveAttribute('data-active', 'true');
  await works.click();
  await expect(page.locator('.tr-overlay[data-transition="slide"][data-phase="covering"]')).toBeAttached();
  await expect(page).toHaveURL(/portfolio\.html#\/projects$/);
  await expect(page.locator('.tr-overlay')).toHaveCount(0);
  await expect(page.locator('.work')).toHaveCount(3);
  await expect(page.getByRole('link', { name: 'MeTube：查看公开源码' })).toHaveAttribute('href', /MeTube-Public$/);
  await page.goBack();
  await expect(page.locator('.tr-overlay[data-transition="slide"]')).toBeAttached();
  await expect(page.locator('.tr-overlay')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('我的项目与作品');
  expect(errors).toEqual([]);
  expect(media).toEqual([]);
  await page.goto('/');
  await expect(page.locator('.menu-item')).toHaveCount(6);
  await expect(page.getByRole('button', { name: 'Mute interface sound' })).toBeVisible();
});

test('short touch viewport opens the original index and navigates without overflow or sticky scroll lock', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 320, height: 400 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  try {
    await page.goto('/portfolio.html');
    await expect(page.locator('.boot-screen')).toHaveCount(0);
    await page.getByRole('button', { name: 'Open site index' }).tap();
    const dialog = page.getByRole('dialog', { name: 'Site index' });
    await expect(dialog).toBeVisible();
    const button = dialog.getByRole('button', { name: /动效设置/ });
    await button.scrollIntoViewIfNeeded();
    await button.tap();
    await expect(page.locator('.tr-overlay[data-transition="think"]')).toBeAttached();
    await expect(page.locator('.tr-overlay')).toHaveCount(0);
    await expect(page.locator('html')).not.toHaveClass(/pc-scroll-locked|pc-transitioning/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('动效设置');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toEqual(320);
  } finally { await context.close(); }
});

test('all thirteen preview transitions cover and reveal, at the faster selected tempo', async ({ page }) => {
  test.setTimeout(90_000);
  const failures: string[] = [];
  page.on('pageerror', (error) => failures.push(error.message));
  await page.goto('/portfolio.html#/settings');
  await expect(page.locator('.boot-screen')).toHaveCount(0);
  const types = ['impact', 'shatter', 'diagonal', 'sns', 'crowd', 'walk', 'think', 'curtain', 'ripple', 'slide', 'redcut', 'bleed', 'battle'];
  for (const type of types) {
    await page.getByLabel('动画节奏').selectOption('1.2');
    await page.locator(`[data-effect="${type}"]`).click();
    const overlay = page.locator(`.tr-overlay[data-transition="${type}"]`);
    await expect(overlay).toBeAttached();
    await expect(overlay).toHaveAttribute('data-phase', 'revealing');
    await expect(overlay).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('我的项目与作品');
    if (type !== 'battle') {
      await page.getByRole('navigation', { name: 'Main menu' }).getByRole('link', { name: /动效设置/ }).click();
      await expect(page.locator('.tr-overlay')).toHaveCount(0);
      await expect(page.getByRole('heading', { level: 1 })).toContainText('动效设置');
    }
  }
  expect(failures).toEqual([]);
});

test('reduced motion keeps content and backward-compatible deep links without full motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/portfolio.html#projects');
  await expect(page).toHaveURL(/#\/projects$/);
  await expect(page.locator('.boot-screen')).toHaveCount(0);
  await expect(page.locator('.particle-field')).toHaveCount(0);
  await page.getByRole('button', { name: '返回首页' }).click();
  await expect(page.locator('.tr-soft')).toBeAttached();
  await expect(page.locator('.tr-overlay')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('我的项目与作品');
});

test('personalized template hides unconfigured sections and uses a safe fallback cover', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/src/portfolio/portfolio.config.ts', async (route) => {
    await route.fulfill({ contentType: 'application/javascript', body: 'export const portfolio = ' + JSON.stringify({
      name: '测试名字', brand: 'DEMO', headline: '我的模板', introduction: '',
      biography: [' '], contact: [{ label: '写邮件', href: 'mailto:hello@example.com' }],
      projects: [{ title: '例子', kind: '实验', summary: '', mark: 'EX', image: { src: 'assets/not-present.webp', alt: '作品' },
        links: [{ label: '坏链接', href: 'http://example.com' }] }],
    }) });
  });
  await page.goto('/portfolio.html');
  await expect(page.locator('.boot-screen')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('我的模板');
  await expect(page.getByRole('tablist', { name: '精选作品' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: '看精选作品' })).toHaveCount(0);
  await expect(page.locator('.portfolio-home__portrait')).toHaveCount(0);
  await expect(page.getByRole('link', { name: /关于我/ })).toHaveCount(0);
  await page.getByRole('link', { name: /联系方式/ }).click();
  await expect(page.getByRole('link', { name: /写邮件/ })).toHaveAttribute('href', 'mailto:hello@example.com');
  await page.goto('/portfolio.html#/projects');
  await expect(page.getByRole('link', { name: /坏链接/ })).toHaveCount(0);
  await expect(page.locator('.work-cover')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: '例子' })).toBeVisible();
});
