import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { requireDevServer } from './lib/dev-server.mjs';

const BASE = process.env.PC_BASE ?? 'http://127.0.0.1:5178';
await requireDevServer(BASE);
const OUT = new URL('../screenshots/effects/', import.meta.url).pathname.replace(/^\//, '');
await mkdir(OUT, { recursive: true });

const DESKTOP = [
  'impact', 'shatter', 'diagonal', 'sns', 'crowd', 'walk', 'think',
  'curtain', 'ripple', 'slide', 'redcut', 'bleed', 'battle',
];
const MOBILE = DESKTOP;

const browser = await chromium.launch();
const results = [];

async function armGsap(page) {
  await page.evaluate(async () => {
    const url = performance
      .getEntriesByType('resource')
      .map((entry) => entry.name)
      .find((name) => /gsap\.js/.test(name));
    const m = await import(url);
    window.__pcGsap = m.gsap ?? m.default;
  });
}

function freezePromise(page, phase, delayMs = 0) {
  return page.evaluate(
    ({ phase, delayMs }) =>
      new Promise((resolve, reject) => {
        const g = window.__pcGsap;
        if (!g) return reject(new Error('gsap missing'));
        let timer = null;
        let timeout = null;
        const freeze = () => {
          g.globalTimeline.pause();
          g.ticker.sleep();
          cleanup();
          setTimeout(() => {
            const el = document.querySelector('.tr-overlay');
            resolve({ phase: el?.getAttribute('data-phase') ?? 'gone', type: el?.getAttribute('data-transition') ?? null });
          }, 200);
        };
        const check = () => {
          const el = document.querySelector('.tr-overlay');
          if (el?.getAttribute('data-phase') !== phase) return;
          if (delayMs > 0) {
            if (!timer) timer = setTimeout(freeze, delayMs);
          } else freeze();
        };
        const mo = new MutationObserver(check);
        const cleanup = () => {
          mo.disconnect();
          if (timer) clearTimeout(timer);
          if (timeout) clearTimeout(timeout);
        };
        mo.observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['data-phase'] });
        timeout = setTimeout(() => { cleanup(); reject(new Error(`freeze ${phase} timeout`)); }, 6000);
        check();
      }),
    { phase, delayMs },
  );
}

async function resume(page) {
  await page.evaluate(() => {
    window.__pcGsap?.ticker.wake();
    window.__pcGsap?.globalTimeline.resume();
  });
}

async function runViewport(width, height, tag, subset) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(`console: ${message.text()}`); });

  await page.goto(`${BASE}/settings`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1400);
  await page.getByRole('tab', { name: /MOTION/ }).click();
  await page.waitForTimeout(300);
  await armGsap(page);
  if (tag === '1440x900') {
    await page.screenshot({ path: `${OUT}settings-motion-${tag}-full.png`, fullPage: true });
    await page.addStyleTag({ content: '.site-header, .ticker, .cursor-fx { visibility: hidden !important; }' });
    await page.locator('.transition-picker').scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await page.locator('.transition-picker').screenshot({ path: `${OUT}settings-picker-full-${tag}.png` });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(1400);
    await page.getByRole('tab', { name: /MOTION/ }).click();
    await page.waitForTimeout(300);
    await armGsap(page);
  }

  for (const type of subset) {
    const card = page.locator(`.transition-card[data-type="${type}"]`);
    if ((await card.count()) === 0) { results.push({ type, tag, error: 'card missing' }); continue; }
    await card.scrollIntoViewIfNeeded();
    await card.click();
    await page.waitForTimeout(140);

    const entry = { type, tag };
    try {
      const coverFreeze = freezePromise(page, 'covered');
      await page.locator('.settings-preview__btn').click();
      entry.cover = await coverFreeze;
      await page.screenshot({ path: `${OUT}${type}-${tag}-cover.png` });
      await resume(page);

      const revealFreeze = freezePromise(page, 'revealing', tag === '1440x900' ? 280 : 220);
      entry.reveal = await revealFreeze;
      await page.screenshot({ path: `${OUT}${type}-${tag}-reveal.png` });
      await resume(page);
      await page.waitForSelector('.tr-overlay', { state: 'detached', timeout: 6000 });
      entry.done = true;
      results.push(entry);
    } catch (error) {
      results.push({ ...entry, error: String(error).slice(0, 240), url: page.url() });
      await resume(page).catch(() => {});
      await page.waitForTimeout(600);
    }

    await page.goto(`${BASE}/settings`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(600);
    await page.getByRole('tab', { name: /MOTION/ }).click();
    await page.waitForTimeout(220);
    await armGsap(page);
  }

  results.push({ tag, errors: errors.slice(0, 20) });
  await context.close();
}

/* Reduced motion is one shared component (ReducedTransition), so "it works" is a
   claim about 13 different configured types all routing through it. This pass
   plays every type under reducedMotion:'reduce' and asserts the overlay really
   carries only the crossfade: a later transition added without honouring
   run.reduced would otherwise ship unnoticed. */
async function runReduced(width, height, tag, subset) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(`console: ${message.text()}`); });

  await page.goto(`${BASE}/settings`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1400);
  await page.getByRole('tab', { name: /MOTION/ }).click();
  await page.waitForTimeout(300);

  for (const type of subset) {
    const card = page.locator(`.transition-card[data-type="${type}"]`);
    if ((await card.count()) === 0) { results.push({ type, tag, reduced: true, error: 'card missing' }); continue; }
    await card.scrollIntoViewIfNeeded();
    await card.click();
    await page.waitForTimeout(140);

    const entry = { type, tag, reduced: true };
    await page.evaluate(() => { window.__pcT0 = performance.now(); });
    await page.locator('.settings-preview__btn').click();
    await page.waitForSelector('.tr-overlay', { state: 'attached', timeout: 3000 }).catch(() => {});
    Object.assign(
      entry,
      await page.evaluate(() => {
        const overlay = document.querySelector('.tr-overlay');
        if (!overlay) return { attached: false };
        const foreign = [...overlay.querySelectorAll('*')]
          .map((node) => (typeof node.className === 'string' ? node.className : ''))
          .filter((name) => /\btr-(?!soft|overlay)[a-z]+__/.test(name));
        return {
          attached: true,
          soft: Boolean(overlay.querySelector('.tr-soft')),
          phase: overlay.getAttribute('data-phase'),
          reported: overlay.getAttribute('data-transition'),
          foreign: [...new Set(foreign.map((name) => name.split(' ')[0]))].slice(0, 4),
        };
      }),
    );
    try {
      await page.waitForSelector('.tr-overlay', { state: 'detached', timeout: 6000 });
      entry.done = true;
    } catch {
      entry.done = false;
    }
    entry.ms = await page.evaluate(() => Math.round(performance.now() - window.__pcT0));
    results.push(entry);

    await page.goto(`${BASE}/settings`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(600);
    await page.getByRole('tab', { name: /MOTION/ }).click();
    await page.waitForTimeout(220);
  }

  results.push({ tag, errors: errors.slice(0, 20) });
  await context.close();
}

await runViewport(1440, 900, '1440x900', DESKTOP);
await runViewport(390, 844, '390x844', MOBILE);
await runReduced(1440, 900, 'reduced', DESKTOP);
await browser.close();
await mkdir(new URL('../.esbuild-tmp/', import.meta.url), { recursive: true });
await writeFile(
  new URL('../.esbuild-tmp/effects-report.json', import.meta.url),
  JSON.stringify(results, null, 2),
);

const runs = results.filter((entry) => entry.type && !entry.reduced);
const reducedRuns = results.filter((entry) => entry.type && entry.reduced);
const viewports = results.filter((entry) => entry.tag && !entry.type);
const stuck = [...runs, ...reducedRuns]
  .filter((entry) => !entry.done)
  .map((entry) => `${entry.tag} ${entry.type}: ${entry.error ?? 'never finished'}`);
const leaked = reducedRuns
  .filter((entry) => !entry.soft || (entry.foreign && entry.foreign.length))
  .map((entry) => `reduced ${entry.type}: soft=${entry.soft} foreign=${JSON.stringify(entry.foreign ?? null)}`);
const errorCount = viewports.reduce((total, entry) => total + entry.errors.length, 0);
const reducedMs = reducedRuns.map((entry) => entry.ms).filter(Number.isFinite);
console.log(
  `effects-check: ${runs.length} transition runs (${runs.filter((r) => r.done).length} reached idle), ` +
    `${reducedRuns.length} reduced-motion runs (${reducedRuns.filter((r) => r.done).length} reached idle, ` +
    `${reducedMs.length ? `${Math.min(...reducedMs)}–${Math.max(...reducedMs)}ms` : 'no timings'}), ` +
    `${viewports.length} viewports, ${errorCount} console/page error(s), ` +
    `${stuck.length + leaked.length ? `FAIL ${stuck.length + leaked.length}` : 'PASS'}`,
);
for (const failure of stuck) console.log('  - ' + failure);
for (const leak of leaked) console.log('  - ' + leak);
for (const entry of viewports) for (const error of entry.errors) console.log(`  - ${entry.tag}: ${String(error).slice(0, 160)}`);
process.exitCode = stuck.length || leaked.length || errorCount ? 1 : 0;
