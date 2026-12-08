import { expect, test, type Page } from '@playwright/test';

test('desktop cover keeps illustration, teaser and archive destination in sync', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/portfolio.html');
  await expect(page.locator('.boot-screen')).toHaveCount(0);
  const lead = page.locator('.portfolio-home__lead');
  await expect(lead).toHaveText(/^我做过三个项目。.*MeTube.*Kotomino.*剑与魔法/);
  await expect(page.locator('.portfolio-home__byline')).toHaveCount(0);
  await expect(page.getByRole('link', { name: /关于我|联系方式/ })).toHaveCount(0);
  const shelf = page.getByRole('region', { name: '精选作品' });
  const covers = [
    { label: 'Kotomino', asset: 'kotomino.svg', slug: 'kotomino', teaser: '输入矩阵、查看计算结果，再拖动滑块看方格如何变形。' },
    { label: 'MeTube', asset: 'metube.svg', slug: 'metube', teaser: '整理本地视频的重点片段，把来自不同视频的时间段存进同一份合集。' },
    { label: '剑与魔法', asset: 'sluice.svg', slug: 'sword-and-magic', teaser: '在洪水过后追查失踪者。对照现场和证词，决定如何归档。' },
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

  await shelf.getByRole('tab', { name: 'Kotomino' }).click();
  const cover = shelf.getByRole('tabpanel', { name: 'Kotomino' });
  await expect(cover.getByRole('img')).toHaveCSS('animation-name', 'featured-art-reveal');
  await cover.getByRole('link', { name: '打开项目档案：Kotomino' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-route', 'home');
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
    await expect(cover.getByText('在洪水过后追查失踪者。对照现场和证词，决定如何归档。')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    const archive = cover.getByRole('link', { name: /打开项目档案/ });
    expect((await archive.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await archive.tap();
    const detail = page.getByRole('dialog', { name: '剑与魔法：黑·天际线' });
    await expect(page.locator('.tr-overlay')).toHaveCount(0);
    await expect(detail.getByRole('link', { name: '读开场剧本（含解法）' })).toBeVisible();
    expect(await detail.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
    await detail.getByRole('button', { name: '返回首页' }).tap();
    await expect(detail).toHaveCount(0);
    await expect(tab).toHaveAttribute('aria-selected', 'true');
    await expect(archive).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  } finally { await context.close(); }
});

test('keyboard reaches the cover tabs, wraps selection and opens the matching archive', async ({ page }) => {
  await page.goto('/portfolio.html');
  await expect(page.locator('#home-title')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: '看精选作品' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: '精选作品', exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: '全部项目' })).toBeFocused();
  await page.keyboard.press('Tab');
  const kotomino = page.getByRole('tab', { name: 'Kotomino' });
  const last = page.getByRole('tab', { name: '剑与魔法' });
  await expect(kotomino).toBeFocused();
  await page.keyboard.press('End');
  await expect(last).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(kotomino).toBeFocused();
  await expect(kotomino).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Tab');
  const opener = page.getByRole('link', { name: '打开项目档案：Kotomino' });
  await expect(opener).toBeFocused();
  await expect(opener).toHaveCSS('outline-width', '3px');
  await expect(opener).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Enter');
  const archive = page.getByRole('dialog', { name: 'Kotomino' });
  await expect(archive.getByRole('button', { name: '返回首页' })).toBeFocused();
  await expect(page.locator('.tr-overlay')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(archive).toHaveCount(0);
  await expect(kotomino).toHaveAttribute('aria-selected', 'true');
  await expect(opener).toBeFocused();
});

test('system reduced motion opens and closes the archive without cover movement', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/portfolio.html');
  await expect(page.locator('.boot-screen')).toHaveCount(0);
  await page.getByRole('tab', { name: 'MeTube' }).click();
  await page.getByRole('tab', { name: 'Kotomino' }).click();
  const cover = page.getByRole('tabpanel', { name: 'Kotomino' });
  const image = cover.getByRole('img');
  await expect(image).toHaveAttribute('src', /kotomino[.]svg$/);
  await expect(image).toHaveCSS('animation-name', 'none');
  await expect(cover.locator('.featured-work__copy')).toHaveCSS('animation-name', 'none');
  const opener = cover.getByRole('link', { name: /打开项目档案/ });
  await opener.click();
  const archive = page.getByRole('dialog', { name: 'Kotomino' });
  await expect(archive.locator('.work-cover--hero')).toHaveCSS('transform', 'none');
  await expect(page.locator('.tr-overlay, .tr-soft')).toHaveCount(0);
  await archive.getByRole('button', { name: '返回首页' }).click();
  await expect(archive).toHaveCount(0);
  await expect(opener).toBeFocused();
});

type CoverFrame = { y: number; height: number };
type CoverTrace = { frames: CoverFrame[]; curtain: boolean };
type ArchiveProbe = Window & {
  coverTrace?: CoverTrace;
  originalOpener?: Element;
};

async function traceCover(page: Page, selector: string) {
  await page.evaluate((selector) => {
    const probe = window as ArchiveProbe;
    const trace: CoverTrace = { frames: [], curtain: false };
    probe.coverTrace = trace;
    const end = performance.now() + 1500;
    const sample = () => {
      if (probe.coverTrace !== trace) return;
      if (document.querySelector('.tr-overlay, .tr-soft')) trace.curtain = true;
      const cover = document.querySelector(selector);
      if (cover) {
        const { y, height } = cover.getBoundingClientRect();
        trace.frames.push({ y, height });
      }
      if (performance.now() < end) requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  }, selector);
}

const readCoverTrace = (page: Page) => page.evaluate(() => (window as ArchiveProbe).coverTrace!);
const distanceToFrame = async (page: Page, target: CoverFrame) => {
  const { frames } = await readCoverTrace(page);
  return Math.min(...frames.map(({ y, height }) => Math.abs(y - target.y) + Math.abs(height - target.height)));
};

test('touch cover expands and contracts around the selected home entry across browser history', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 620 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  try {
    await page.goto('/portfolio.html');
    await expect(page.locator('.boot-screen')).toHaveCount(0);
    await expect(page.locator('[data-cover-entry]')).toHaveCount(0);
    const sword = page.getByRole('tab', { name: '剑与魔法' });
    await sword.tap();
    const opener = page.getByRole('link', { name: '打开项目档案：剑与魔法：黑·天际线' });
    await page.evaluate(() => window.scrollTo({ top: 104, behavior: 'instant' }));
    const homeURL = page.url();
    const sourceSelector = '#featured-panel-sword-and-magic .featured-work__frame';
    const source = page.locator(sourceSelector);
    const illustration = source.getByRole('img');
    await illustration.scrollIntoViewIfNeeded();
    const position = await page.evaluate(() => window.scrollY);
    expect(position).toBeGreaterThan(75);
    await opener.evaluate((node) => { (window as ArchiveProbe).originalOpener = node; });

    const archiveSelector = '.work-cover--hero';
    const from = (await source.boundingBox())!;
    await traceCover(page, archiveSelector);
    await illustration.tap();

    const archive = page.getByRole('dialog', { name: '剑与魔法：黑·天际线' });
    const close = archive.getByRole('button', { name: '返回首页' });
    const archivedCover = archive.locator(archiveSelector);
    await expect(close).toBeFocused();
    await expect(archivedCover.getByRole('img')).toHaveAttribute('src', /sluice[.]svg$/);
    await expect(archivedCover).toHaveCSS('transform', 'none');
    const to = (await archivedCover.boundingBox())!;
    expect(Math.abs(from.y - to.y)).toBeGreaterThan(50);
    await expect.poll(() => distanceToFrame(page, from)).toBeLessThan(28);
    await expect.poll(() => distanceToFrame(page, to)).toBeLessThan(6);
    expect((await readCoverTrace(page)).curtain).toBe(false);
    await expect(page.locator('html')).toHaveAttribute('data-route', 'home');

    await traceCover(page, sourceSelector);
    await close.tap();
    await expect(archive).toHaveCount(0);
    await expect(page).toHaveURL(homeURL);
    await expect(sword).toHaveAttribute('aria-selected', 'true');
    await expect(opener).toBeFocused();
    expect(await opener.evaluate((node) => (window as ArchiveProbe).originalOpener === node)).toBe(true);
    await expect.poll(() => distanceToFrame(page, to)).toBeLessThan(28);
    await expect.poll(() => distanceToFrame(page, from)).toBeLessThan(6);
    expect((await readCoverTrace(page)).curtain).toBe(false);
    expect(Math.abs(await page.evaluate(() => window.scrollY) - position)).toBeLessThan(3);

    await page.goForward();
    await expect(close).toBeFocused();
    await page.getByRole('button', { name: '返回首页' }).press('Escape');
    await expect(archive).toHaveCount(0);
    await expect(opener).toBeFocused();
    await expect(sword).toHaveAttribute('aria-selected', 'true');

    await page.getByRole('tab', { name: 'MeTube' }).tap();
    await expect(sword).toHaveAttribute('aria-selected', 'false');
    await page.goForward();
    await expect(archive.getByRole('heading', { name: '剑与魔法：黑·天际线' })).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(homeURL);
    await expect(archive).toHaveCount(0);
    await expect(sword).toHaveAttribute('aria-selected', 'true');
    await expect(opener).toBeFocused();
    expect(Math.abs(await page.evaluate(() => window.scrollY) - position)).toBeLessThan(3);
  } finally { await context.close(); }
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
  const shelf = page.getByRole('region', { name: '精选作品' });
  let cover = shelf.getByRole('tabpanel', { name: '第二项' });
  await expect(cover.getByText('橱窗简介。')).toBeVisible();
  await expect(cover.locator('.featured-work__frame')).toHaveCount(0);
  await shelf.getByRole('tab', { name: '第一个档案' }).click();
  cover = shelf.getByRole('tabpanel', { name: '第一个档案' });
  await expect(cover.locator('.featured-work__frame')).toHaveCount(0);
  await expect(cover.getByText('列表摘要。')).toBeVisible();
  await expect(cover.getByRole('link', { name: /打开项目档案/ })).toHaveAttribute('href', '#/projects/first');
});


test('a 320px first screen presents the introduction and action before the artwork', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  try {
    await page.goto('/portfolio.html');
    await expect(page.locator('.boot-screen, [data-cover-entry]')).toHaveCount(0);
    const lead = page.locator('.portfolio-home__lead');
    const primary = page.getByRole('button', { name: '看精选作品' });
    await expect(lead).toBeInViewport({ ratio: 1 });
    await expect(primary).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('heading', { level: 3, name: 'Kotomino' })).toBeInViewport({ ratio: 1 });
    const opener = page.getByRole('link', { name: '打开项目档案：Kotomino' });
    expect((await opener.boundingBox())!.y).toBeLessThan((await page.locator('.featured-work__frame:visible').boundingBox())!.y);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await primary.tap();
    await expect(page.getByRole('heading', { name: '精选作品', exact: true })).toBeFocused();
    await opener.tap();
    const dialog = page.getByRole('dialog', { name: 'Kotomino' });
    await expect(dialog.getByRole('heading', { name: '我为什么做' })).toBeVisible();
    expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    const close = dialog.getByRole('button', { name: '返回首页' });
    await expect(close).toBeFocused();
    await close.tap();
    await expect(opener).toBeFocused();
    await expect(page.getByRole('tab', { name: 'Kotomino' })).toHaveAttribute('aria-selected', 'true');
  } finally { await context.close(); }
});

test('short landscape shows useful home content and keeps the index and archive reachable', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 740, height: 360 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  try {
    await page.goto('/portfolio.html');
    await expect(page.getByRole('button', { name: '看精选作品' })).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('heading', { level: 3, name: 'Kotomino' })).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(740);
    await page.getByRole('button', { name: 'Open site index' }).tap();
    const menu = page.getByRole('dialog', { name: 'Site index' });
    await expect(menu.getByRole('button', { name: 'Close index' })).toBeInViewport({ ratio: 1 });
    const settings = menu.getByRole('button', { name: /动效设置/ });
    await settings.scrollIntoViewIfNeeded();
    await expect(settings).toBeInViewport();
    await menu.getByRole('button', { name: 'Close index' }).tap();
    await expect(menu).toHaveCount(0);
    await page.getByRole('link', { name: '打开项目档案：Kotomino' }).tap();
    const archive = page.getByRole('dialog', { name: 'Kotomino' });
    await expect(archive.getByRole('heading', { level: 2, name: 'Kotomino' })).toBeInViewport({ ratio: 1 });
    await expect(archive.getByRole('heading', { name: '我为什么做' })).toBeInViewport();
    expect(await archive.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  } finally { await context.close(); }
});

test('a new template with no name, portrait, artwork, contact or evidence keeps its text and navigation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/src/portfolio/portfolio.config.ts', (route) =>
    route.fulfill({ contentType: 'application/javascript', body: 'export const portfolio = ' + JSON.stringify({
      brand: 'TEST', headline: '我的作品', introduction: '我制作整理资料的小工具。',
      projects: [{
        title: '资料索引', kind: '工具', summary: '浏览整理好的资料。', slug: 'sample',
        caseStudy: { problem: '需要从多个入口查找同一份资料。', implementation: ['把入口整理到一个索引。'], verification: '空证据区域' },
      }],
      contact: [],
    }) }));
  await page.goto('/portfolio.html');
  await expect(page.locator('.boot-screen, [data-cover-entry]')).toHaveCount(0);
  await expect(page.getByText('我制作整理资料的小工具。', { exact: true })).toBeVisible();
  await expect(page.locator('.portfolio-home__byline, .featured-work__frame')).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText('undefined');
  await expect(page.getByRole('link', { name: /联系方式/ })).toHaveCount(0);
  const primary = page.getByRole('button', { name: '看精选作品' });
  await primary.click();
  await expect(page.getByRole('heading', { name: '精选作品', exact: true })).toBeFocused();
  const opener = page.getByRole('link', { name: '打开项目档案：资料索引' });
  await opener.click();
  const archive = page.getByRole('dialog', { name: '资料索引' });
  await expect(archive.getByRole('heading', { level: 3 })).toHaveText(['我为什么做', '我做了什么']);
  await expect(archive.locator('figure, .work-cover, .work-links')).toHaveCount(0);
  await expect(archive.getByRole('button', { name: '看证据' })).toHaveCount(0);
  await expect(archive.getByText('空证据区域')).toHaveCount(0);
  const close = archive.getByRole('button', { name: '返回首页' });
  await expect(close).toBeFocused();
  await close.click();
  await expect(opener).toBeFocused();
});
