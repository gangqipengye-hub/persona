import { expect, test } from '@playwright/test';

for (const view of ['', '#/projects']) {
  test(`cold portfolio entry stays visible with stalled fonts (${view || 'home'})`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true });
    const page = await context.newPage();
    let delayedFonts = 0;
    let releaseFonts!: () => void;
    const gate = new Promise<void>((resolve) => { releaseFonts = resolve; });
    try {
      await page.route('**/*.woff2', async (route) => {
        delayedFonts += 1;
        await gate;
        await route.continue().catch(() => {});
      });
      await page.addInitScript(() => {
        const observer = new MutationObserver(() => {
          const root = document.documentElement;
          if (!root) return;
          const boot = document.querySelector('.boot-screen');
          if (boot) root.dataset.coldBootSeen = '1';
          const entering = document.querySelector('[data-cover-entry="playing"]');
          if (entering && !root.dataset.coldEntry) {
            root.dataset.coldEntry = boot ? 'behind-curtain' : 'after-curtain';
            observer.disconnect();
          }
        });
        observer.observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-cover-entry'] });
      });
      await page.goto('/portfolio.html' + view, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('html')).toHaveAttribute('data-cold-boot-seen', '1');
      await expect(page.locator('html')).toHaveAttribute('data-cold-entry', 'after-curtain');
      expect(delayedFonts).toBeGreaterThan(0);
      await expect(page.locator('.boot-screen')).toHaveCount(0);
    } finally {
      releaseFonts();
      await context.close();
    }
  });
}
