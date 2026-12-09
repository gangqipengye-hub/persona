import { expect, test } from '@playwright/test';

test('MeTube case uses public evidence and labels its illustration', async ({ page }) => {
  await page.goto('/portfolio.html');
  await expect(page.locator('.boot-screen, [data-cover-entry]')).toHaveCount(0);
  const tab = page.getByRole('tab', { name: 'MeTube' });
  await tab.click();
  const opener = page.getByRole('link', { name: '打开项目档案：MeTube' });
  const image = opener.locator('.featured-work__art img');
  await image.evaluate((node) => (node as HTMLImageElement).decode());
  await image.click();
  const archive = page.getByRole('dialog', { name: 'MeTube' });
  await expect(archive.getByRole('heading', { level: 3 })).toHaveText(['我为什么做', '我做了什么', '你可以看什么']);
  await expect(archive.locator('.work-cover__code')).toContainText('界面示意');
  await expect(archive.locator('.work-detail__exhibit')).toHaveCount(0);
  await expect(archive.getByText(/标记开始和结束时间，加入合集并保存/)).toBeVisible();
  const evidence = archive.getByRole('region', { name: '你可以看什么' });
  await expect(evidence.getByRole('link')).toHaveCount(3);
  await expect(evidence.getByRole('link').first()).toHaveAttribute(
    'href', 'https://github.com/gangqipengye-hub/MeTube-Public/blob/main/src/main/webapp/static/js/clip-collections.js',
  );
  await expect(archive.getByRole('link', { name: '查看片段合集源码' })).toBeVisible();
  await expect(archive.getByRole('link', { name: '查看公开源码' }))
    .toHaveAttribute('href', 'https://github.com/gangqipengye-hub/MeTube-Public');
  await expect(archive.getByRole('link', { name: '查看公开验收记录' }))
    .toHaveAttribute('href', 'https://github.com/gangqipengye-hub/MeTube-Public/blob/main/docs/verification.md');
  await archive.getByRole('button', { name: '返回首页' }).click();
  await expect(opener).toBeFocused();
  await expect(tab).toHaveAttribute('aria-selected', 'true');
});

test('Sword and Magic case keeps the rescue mystery and labels the script spoiler', async ({ page }) => {
  await page.goto('/portfolio.html#/projects/sword-and-magic');
  const archive = page.getByRole('dialog', { name: '剑与魔法：黑·天际线' });
  await expect(archive.getByRole('heading', { level: 3 })).toHaveText(['我为什么做', '我做了什么', '你可以看什么']);
  await expect(archive.getByText(/^名册上只有两人，但一张字条说第三个人还活着。/)).toBeVisible();
  await expect(archive.getByText(/玩家选择如何归档，随后会听到不同的回访对白/)).toBeVisible();
  await expect(archive.locator('.work-detail__exhibit')).toHaveCount(0);
  await expect(archive.getByRole('link')).toHaveCount(2);
  await expect(archive.getByRole('link', { name: '读开场剧本（含解法）' }))
    .toHaveAttribute('href', 'https://github.com/gangqipengye-hub/SwordAndMagic/blob/main/剧本-那晚没有钟声.md');
  await expect(archive.getByRole('link', { name: '查看源码' }))
    .toHaveAttribute('href', 'https://github.com/gangqipengye-hub/SwordAndMagic');
  await archive.getByRole('button', { name: '返回项目列表' }).click();
  await expect(page).toHaveURL(/#\/projects$/);
});

test('320px touch jumps to the decoded workbench and keeps the archive in browser history', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  try {
    await page.goto('/portfolio.html');
    await expect(page.locator('.boot-screen, [data-cover-entry]')).toHaveCount(0);
    const opener = page.getByRole('link', { name: '打开项目档案：Kotomino' });
    const illustration = opener.getByRole('img');
    await illustration.evaluate((node) => (node as HTMLImageElement).decode());
    await illustration.tap();

    const archive = page.getByRole('dialog', { name: 'Kotomino' });
    const jump = archive.getByRole('button', { name: '看证据' });
    await expect(jump).toBeInViewport({ ratio: 1 });
    expect((await jump.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    const archiveURL = page.url();
    const homePosition = await page.evaluate(() => window.scrollY);
    await jump.tap();

    const evidence = archive.getByRole('region', { name: '你可以看什么' });
    const heading = evidence.getByRole('heading', { name: '你可以看什么' });
    await expect(heading).toBeFocused();
    await expect(jump).toHaveAttribute('aria-controls', (await evidence.getAttribute('id'))!);
    const exhibit = evidence.locator('figure img');
    await exhibit.evaluate((node) => (node as HTMLImageElement).decode());
    await expect(exhibit).toBeInViewport({ ratio: 1 });
    await expect(evidence.getByRole('link', { name: '核对网页工作台原图' })).toBeInViewport({ ratio: 1 });
    const rail = (await archive.locator('.work-detail__index').boundingBox())!;
    expect((await heading.boundingBox())!.y).toBeGreaterThanOrEqual(rail.y + rail.height);
    expect(await archive.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
    expect(await page.evaluate(() => window.scrollY)).toBe(homePosition);
    await expect(page).toHaveURL(archiveURL);

    const historyLength = await page.evaluate(() => window.history.length);
    const backToTop = archive.getByRole('button', { name: '回到档案开头', exact: true });
    await expect(backToTop).toBeVisible();
    await expect.poll(() => archive.evaluate((node) => node.scrollTop)).toBeGreaterThan(0);
    await backToTop.tap();
    await expect(archive.getByRole('heading', { level: 2, name: 'Kotomino' })).toBeFocused();
    await expect.poll(() => archive.evaluate((node) => node.scrollTop)).toBe(0);
    expect(await page.evaluate(() => window.history.length)).toBe(historyLength);
    expect(await page.evaluate(() => window.scrollY)).toBe(homePosition);
    await expect(page).toHaveURL(archiveURL);

    await page.goBack();
    await expect(archive).toHaveCount(0);
    await expect(opener).toBeFocused();
    await page.goForward();
    await expect(archive.getByRole('button', { name: '返回首页' })).toBeFocused();
    await expect(jump).toBeInViewport({ ratio: 1 });
  } finally { await context.close(); }
});

test('featured case continuation replaces the archive and preserves the original home opener', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  try {
    await page.goto('/portfolio.html');
    await expect(page.locator('.boot-screen, [data-cover-entry]')).toHaveCount(0);
    const homeURL = page.url();
    const opener = page.getByRole('link', { name: '打开项目档案：Kotomino' });
    const illustration = opener.getByRole('img');
    await illustration.evaluate((node) => (node as HTMLImageElement).decode());
    await illustration.tap();

    const kotomino = page.getByRole('dialog', { name: 'Kotomino' });
    const metube = page.getByRole('dialog', { name: 'MeTube' });
    const nextMeTube = kotomino.getByRole('link', { name: /^下一件\s*：\s*MeTube$/ });
    const historyLength = await page.evaluate(() => window.history.length);
    const homePosition = await page.evaluate(() => window.scrollY);
    await expect(nextMeTube).toHaveAttribute('href', '#/projects/metube');
    await nextMeTube.tap();
    await expect(page).toHaveURL(/#\/projects\/metube$/);
    await expect(metube.getByRole('button', { name: '返回首页' })).toBeFocused();
    await expect(kotomino).toHaveCount(0);
    expect(await page.evaluate(() => window.history.length)).toBe(historyLength);

    await page.goBack();
    await expect(page).toHaveURL(homeURL);
    await expect(opener).toBeFocused();
    await expect(page.getByRole('tab', { name: 'Kotomino' })).toHaveAttribute('aria-selected', 'true');
    expect(await page.evaluate(() => window.scrollY)).toBe(homePosition);

    await page.goForward();
    await expect(metube.getByRole('button', { name: '返回首页' })).toBeFocused();
    const nextSword = metube.getByRole('link', { name: /^下一件\s*：\s*剑与魔法$/ });
    await nextSword.tap();
    const sword = page.getByRole('dialog', { name: '剑与魔法：黑·天际线' });
    await expect(sword.getByRole('button', { name: '返回首页' })).toBeFocused();
    await expect(sword.getByRole('link', { name: /^下一件/ })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(homeURL);
    await expect(opener).toBeFocused();
    await expect(page.getByRole('tab', { name: 'Kotomino' })).toHaveAttribute('aria-selected', 'true');
  } finally { await context.close(); }
});

test('an image-only case traps Tab and hides its evidence shortcut if the image fails', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/src/portfolio/portfolio.config.ts', (route) =>
    route.fulfill({ contentType: 'application/javascript', body: 'export const portfolio = ' + JSON.stringify({
      brand: 'TEST', headline: '我的作品', introduction: '',
      projects: [{
        title: '只附截图的档案', kind: '工具', summary: '', slug: 'missing-exhibit',
        caseStudy: { problem: '记录一个流程。' },
        exhibit: { src: 'assets/unavailable-exhibit.webp', alt: '流程截图', caption: '截图' },
      }],
    }) }));
  let failImage!: () => void;
  const waitToFail = new Promise<void>((resolve) => { failImage = resolve; });
  await page.route('**/assets/unavailable-exhibit.webp', async (route) => {
    await waitToFail;
    await route.abort();
  });
  try {
    await page.goto('/portfolio.html#/projects/missing-exhibit');
    await expect(page.locator('.boot-screen, [data-cover-entry]')).toHaveCount(0);
    const archive = page.getByRole('dialog', { name: '只附截图的档案' });
    const close = archive.getByRole('button', { name: '返回项目列表' });
    await expect(close).toBeFocused();
    const jump = archive.getByRole('button', { name: '看证据' });
    const heading = archive.getByRole('heading', { name: '你可以看什么' });
    await jump.click();
    await expect(heading).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(archive.getByRole('button', { name: '回到档案开头', exact: true })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(close).toBeFocused();
    await jump.click();
    await expect(heading).toBeFocused();
    failImage();
    await expect(heading).toHaveCount(0);
    await expect(jump).toHaveCount(0);
    await expect(close).toBeFocused();
    await expect(archive.getByText('记录一个流程。')).toBeVisible();
  } finally { failImage(); }
});
