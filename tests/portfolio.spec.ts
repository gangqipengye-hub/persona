import { expect, test } from '@playwright/test';

test('portfolio opens independently, navigates at 320px, and uses only public project links', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto('/portfolio.html');
  await expect(page).toHaveTitle(/个人作品集/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('我的项目与作品');
  await expect(page.locator('.work')).toHaveCount(3);
  await expect(page.getByRole('link', { name: 'MeTube：查看公开源码' })).toHaveAttribute('href', /MeTube-Public$/);
  await expect(page.getByRole('link', { name: /联系方式/ })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toEqual(320);
  const nav = page.getByRole('navigation');
  const works = nav.getByRole('link', { name: /精选项目/ });
  await works.click();
  await expect(page).toHaveURL(/#projects$/);
  await expect(works).toHaveAttribute('aria-current', 'location');
  await expect(page.getByRole('heading', { name: '精选项目' })).toBeInViewport();
  await page.reload();
  await expect(page.getByRole('heading', { name: '精选项目' })).toBeInViewport();
});

test('configuration hides empty sections and supports valid contact and broken cover fallback', async ({ page }) => {
  await page.route('**/src/portfolio/portfolio.config.ts', async (route) => {
    await route.fulfill({ contentType: 'application/javascript', body: 'export const portfolio = ' + JSON.stringify({
      name: '测试名字', brand: 'DEMO', headline: '我的模板', introduction: '',
      biography: [' '], contact: [{ label: '写邮件', href: 'mailto:hello@example.com' }],
      projects: [{ title: '例子', kind: '实验', summary: '', mark: 'EX', image: { src: 'assets/not-present.webp', alt: '作品' },
        links: [{ label: '坏链接', href: 'http://example.com' }] }],
    }) });
  });
  await page.goto('/portfolio.html');
  await expect(page.getByText('测试名字').first()).toBeVisible();
  await expect(page.getByRole('link', { name: /关于我/ })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /坏链接/ })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /写邮件/ })).toHaveAttribute('href', 'mailto:hello@example.com');
  await page.locator('.work-cover').scrollIntoViewIfNeeded();
  await expect(page.locator('.work-cover__mark')).toHaveText('EX');
});

test('original PHANTOM CUT landing still renders its six routes', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.menu-item')).toHaveCount(6);
});
