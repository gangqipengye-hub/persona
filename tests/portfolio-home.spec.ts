import { expect, test } from '@playwright/test';

test('desktop cover keeps illustration, teaser and archive destination in sync', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/portfolio.html');
  await expect(page.locator('.boot-screen')).toHaveCount(0);
  const shelf = page.getByRole('region', { name: '精选项目' });
  const covers = [
    { label: 'MeTube', asset: 'metube.svg', slug: 'metube', teaser: '在一个本地媒体库里找片、收藏和播放。' },
    { label: '剑与魔法', asset: 'sluice.svg', slug: 'sword-and-magic', teaser: '一张沾泥的字条却说还有第三个人活着。' },
    { label: 'Kotomino', asset: 'kotomino.svg', slug: 'kotomino', teaser: '再看它怎样把方格拉成平行四边形。' },
  ];

  for (const [index, work] of covers.entries()) {
    const tab = shelf.getByRole('tab', { name: work.label, exact: true });
    if (index) await tab.click();
    await expect(tab).toHaveAttribute('aria-selected', 'true');
    const cover = shelf.getByRole('tabpanel', { name: work.label, exact: true });
    const image = cover.getByRole('img');
    await expect(image).toHaveAttribute('src', new RegExp('/' + work.asset.replace('.', '[.]') + '$'));
    await expect.poll(() => image.evaluate((node) => (node as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await expect(cover.getByText(work.teaser, { exact: false })).toBeVisible();
    await expect(cover.getByRole('link', { name: /打开项目档案/ })).toHaveAttribute('href', '#/projects/' + work.slug);
    await expect(shelf.getByRole('tabpanel')).toHaveCount(1);
  }

  const cover = shelf.getByRole('tabpanel', { name: 'Kotomino' });
  await expect(cover.getByRole('img')).toHaveCSS('animation-name', 'featured-art-reveal');
  await cover.getByRole('link', { name: '打开项目档案：Kotomino' }).click();
  await expect(page.locator('.tr-overlay[data-transition="slide"]')).toBeAttached();
  await expect(page).toHaveURL(/#\/projects\/kotomino$/);
  await expect(page.locator('.tr-overlay')).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Kotomino' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('pure touch opens the selected archive on a narrow phone', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 320, height: 740 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  try {
    await page.goto('/portfolio.html');
    await expect(page.locator('.boot-screen')).toHaveCount(0);
    expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true);
    const tab = page.getByRole('tab', { name: '剑与魔法' });
    expect((await tab.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await tab.tap();
    const cover = page.getByRole('tabpanel', { name: '剑与魔法' });
    await expect(cover.getByRole('img')).toHaveAttribute('src', /sluice[.]svg$/);
    await expect(cover.getByText('事故簿只记着两人获救，一张沾泥的字条却说还有第三个人活着。')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    const archive = cover.getByRole('link', { name: /打开项目档案/ });
    expect((await archive.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await archive.tap();
    const detail = page.getByRole('dialog', { name: '剑与魔法：黑·天际线' });
    await expect(page.locator('.tr-overlay')).toHaveCount(0);
    await expect(detail.getByRole('link', { name: '读开场剧本（含解法）' })).toBeVisible();
    expect(await detail.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
  } finally { await context.close(); }
});

test('keyboard reaches the cover tabs, wraps selection and opens the matching archive', async ({ page }) => {
  await page.goto('/portfolio.html');
  await expect(page.locator('#home-title')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: '全部项目' })).toBeFocused();
  await page.keyboard.press('Tab');
  const first = page.getByRole('tab', { name: 'MeTube' });
  const last = page.getByRole('tab', { name: '剑与魔法' });
  await expect(first).toBeFocused();
  await page.keyboard.press('End');
  await expect(last).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(first).toBeFocused();
  await page.keyboard.press('ArrowRight');
  const kotomino = page.getByRole('tab', { name: 'Kotomino' });
  await expect(kotomino).toBeFocused();
  await expect(kotomino).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('tabpanel', { name: 'Kotomino' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: '打开项目档案：Kotomino' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('.tr-overlay')).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Kotomino' }).getByRole('button', { name: '返回项目列表' })).toBeFocused();
});

test('system reduced motion switches art with no reveal motion and opens a soft transition', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/portfolio.html');
  await expect(page.locator('.boot-screen')).toHaveCount(0);
  await page.getByRole('tab', { name: 'Kotomino' }).click();
  const cover = page.getByRole('tabpanel', { name: 'Kotomino' });
  const image = cover.getByRole('img');
  await expect(image).toHaveAttribute('src', /kotomino[.]svg$/);
  await expect(image).toHaveCSS('animation-name', 'none');
  await expect(cover.locator('.featured-work__copy')).toHaveCSS('animation-name', 'none');
  await cover.getByRole('link', { name: /打开项目档案/ }).click();
  await expect(page.locator('.tr-soft')).toBeAttached();
  await expect(page.locator('.tr-overlay')).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Kotomino' })).toBeVisible();
});

test('custom order, labels and summaries work when a configured cover is unavailable', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/src/portfolio/portfolio.config.ts', async (route) => {
    await route.fulfill({ contentType: 'application/javascript', body: 'export const portfolio = ' + JSON.stringify({
      name: '新署名', brand: 'TEST', headline: '我的档案', introduction: '一段替换后的简介。',
      featuredProjects: ['missing', 'second', 'second', 'first'],
      projects: [
        { title: '第一个档案', kind: '实验', summary: '列表摘要。', slug: 'first', mark: 'A' },
        { title: '第二个档案', kind: '实验', summary: '列表摘要。', slug: 'second', mark: 'B',
          featureLabel: '第二项', teaser: '橱窗简介。', image: { src: 'assets/absent.svg', alt: '缺图' } },
      ],
    }) });
  });
  await page.route('**/assets/absent.svg', (route) => route.abort());
  await page.goto('/portfolio.html');
  await expect(page.getByText('新署名', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('我的档案');
  await expect(page.getByRole('tab')).toHaveText(['第二项', '第一个档案']);
  const shelf = page.getByRole('region', { name: '精选项目' });
  let cover = shelf.getByRole('tabpanel', { name: '第二项' });
  await expect(cover.getByText('橱窗简介。')).toBeVisible();
  await expect(cover.locator('.featured-work__mark')).toHaveText('B');
  await shelf.getByRole('tab', { name: '第一个档案' }).click();
  cover = shelf.getByRole('tabpanel', { name: '第一个档案' });
  await expect(cover.locator('.featured-work__mark')).toHaveText('A');
  await expect(cover.getByText('列表摘要。')).toBeVisible();
  await expect(cover.getByRole('link', { name: /打开项目档案/ })).toHaveAttribute('href', '#/projects/first');
});
