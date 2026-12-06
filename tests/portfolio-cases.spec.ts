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
  await expect(archive.getByRole('link')).toHaveCount(3);
  const evidence = archive.getByRole('heading', { name: '你可以看什么' }).locator('..');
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
