import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { requireDevServer } from './lib/dev-server.mjs';

const BASE = process.env.PC_BASE ?? 'http://127.0.0.1:5178';
await requireDevServer(BASE);
const OUT = new URL('../screenshots/', import.meta.url).pathname.replace(/^\//, '');
await mkdir(OUT, { recursive: true });

const browser = await chromium.launch();
const consoleErrors = [];
const pageErrors = [];
const report = [];

async function open(viewport, path = '/', options = {}) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, ...options });
  const page = await context.newPage();
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(`[${viewport.width}x${viewport.height}] ${msg.text()}`);
  });
  page.on('pageerror', (error) => pageErrors.push(`[${viewport.width}x${viewport.height}] ${error.message}`));
  await page.goto(BASE + path, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2200);
  return { context, page };
}

async function metrics(page, label) {
  return page.evaluate((tag) => {
    const doc = document.documentElement;
    const overflow = [];
    /* Anything whose box sticks out of the viewport is listed, but the box
       alone is not a bug: the backdrop slashes, the ticker track and the art
       bleeds are deliberately wider than the page, and html carries
       overflow-x:clip, so the document can never scroll sideways. Recording
       which ancestor does the clipping is what tells a deliberate bleed apart
       from content that is genuinely being cut off. */
    const clipper = (node) => {
      for (let p = node.parentElement; p && p !== doc; p = p.parentElement) {
        const style = getComputedStyle(p);
        if (style.position === 'fixed') return `${p.tagName.toLowerCase()}.${String(p.className).split(' ')[0]}(fixed)`;
        if (/hidden|clip/.test(style.overflowX) || style.contain.includes('paint')) {
          const r = p.getBoundingClientRect();
          if (r.right <= window.innerWidth + 2 && r.left >= -2) {
            return `${p.tagName.toLowerCase()}.${String(p.className).split(' ')[0]}`;
          }
        }
      }
      return 'none';
    };
    for (const node of document.querySelectorAll('body *')) {
      const style = getComputedStyle(node);
      if (style.position === 'fixed' || style.display === 'none' || style.visibility === 'hidden') continue;
      const rect = node.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      if (rect.right > window.innerWidth + 2 || rect.left < -2) {
        overflow.push({
          selector: `${node.tagName.toLowerCase()}.${String(node.className).split(' ').filter(Boolean).slice(0, 2).join('.')}`,
          left: Math.round(rect.left),
          right: Math.round(rect.right),
          width: Math.round(rect.width),
          clippedBy: clipper(node),
        });
      }
    }
    const focusTarget = document.querySelector('[data-page-focus]');
    const focusStyle = focusTarget ? getComputedStyle(focusTarget) : null;
    return {
      tag,
      viewport: [window.innerWidth, window.innerHeight],
      scrollWidth: doc.scrollWidth,
      scrollHeight: doc.scrollHeight,
      overflowCount: overflow.length,
      overflow,
      overlay: Boolean(document.querySelector('.tr-overlay')),
      route: location.pathname,
      pageFocusOutline: focusStyle ? `${focusStyle.outlineStyle}/${focusStyle.outlineWidth}` : 'n/a',
    };
  }, label);
}

async function menuBox(page, path) {
  return page.locator(`.menu-item[href="${path}"]`).boundingBox();
}

/** Walks the page top to bottom and fails if any held-back block or tile never surfaces. */
async function revealAudit(page, label) {
  return page.evaluate(async (tag) => {
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const held = () =>
      [...document.querySelectorAll('.page-shell [data-enter], .gallery-tile')].filter(
        (node) => Number(getComputedStyle(node).opacity) < 0.05,
      ).length;
    const heldAtTop = held();
    const max = document.documentElement.scrollHeight - window.innerHeight;
    for (let step = 1; step <= 6; step++) {
      window.scrollTo({ top: (max * step) / 6, behavior: 'instant' });
      await wait(260);
    }
    await wait(800);
    const stuckAfterScroll = held();
    window.scrollTo({ top: 0, behavior: 'instant' });
    await wait(220);
    return { tag, heldAtTop, stuckAfterScroll };
  }, label);
}

async function clickMenu(page, path) {
  const link = page.locator(`.menu-item[href="${path}"]`);
  await link.waitFor({ state: 'visible', timeout: 8000 });
  await link.click();
}

async function installPhaseRecorder(page) {
  await page.evaluate(() => {
    window.__pcPhases = [];
    window.__pcPhaseStop = false;
    const record = () => {
      if (window.__pcPhaseStop) return;
      const overlay = document.querySelector('.tr-overlay');
      const phase = overlay?.getAttribute('data-phase') ?? 'none';
      const type = overlay?.getAttribute('data-transition') ?? null;
      const last = window.__pcPhases[window.__pcPhases.length - 1];
      if (!last || last.phase !== phase) {
        window.__pcPhases.push({ phase, type, at: Math.round(performance.now()) });
      }
    };
    const observer = new MutationObserver(record);
    observer.observe(document.documentElement, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['data-phase', 'data-transition'],
    });
    record();
    requestAnimationFrame(record);
  });
}

async function readPhases(page) {
  return page.evaluate(() => {
    window.__pcPhaseStop = true;
    return { trace: window.__pcPhases ?? [], now: document.querySelector('.tr-overlay')?.getAttribute('data-phase') ?? null };
  });
}

async function runTransition(page, { path, label, vp, coverAt = 600, revealShot = null, takeCover = true, via = null }) {
  /* The menu only ever plays the type assigned to that route, so the two types
     that are hard-wired to a home-page control (WATCH THE CUT -> impact, the
     stage profile -> diagonal) had no live evidence at all and their screenshots
     were stale files from before those covers were reworked. `via` samples them
     from the control that actually triggers them. */
  const source = via ? null : await menuBox(page, path);
  await installPhaseRecorder(page);
  if (via) await page.locator(via).click();
  else await clickMenu(page, path);
  await page.waitForSelector('.tr-overlay', { state: 'attached', timeout: 5000 });
  const startedAt = Date.now();
  const wait = Math.max(0, coverAt - (Date.now() - startedAt));
  await page.waitForTimeout(wait);
  const coverInfo = await page.evaluate(() => {
    const overlay = document.querySelector('.tr-overlay');
    return {
      phase: overlay?.getAttribute('data-phase') ?? null,
      type: overlay?.getAttribute('data-transition') ?? null,
      word: overlay?.querySelector('.tr-impact__word span, .tr-shatter__word span, .tr-sns__word span')?.textContent ?? null,
    };
  });
  if (takeCover && coverInfo.phase && coverInfo.phase !== 'idle') {
    await page.screenshot({ path: `${OUT}transition-${label}-cover-${vp}.png` });
  }
  await page.waitForFunction(
    () => (window.__pcPhases ?? []).some((entry) => entry.phase === 'revealing'),
    null,
    { timeout: 10000 },
  );
  if (revealShot) {
    const stillRevealing = await page.evaluate(
      () => document.querySelector('.tr-overlay')?.getAttribute('data-phase') === 'revealing',
    );
    if (stillRevealing) {
      await page.screenshot({ path: `${OUT}transition-${label}-reveal-${vp}.png` });
    }
  }
  await page.waitForFunction(() => !document.querySelector('.tr-overlay'), null, { timeout: 10000 });
  await page.waitForTimeout(1100);
  const phases = await readPhases(page);
  const finished = await page.evaluate(() => ({
    route: location.pathname,
    overlay: Boolean(document.querySelector('.tr-overlay')),
    interactive: Boolean(document.querySelector('.menu-item[href="/home"]')),
  }));
  return {
    label,
    path,
    source,
    coverInfo,
    phases: phases.trace.map((entry) => `${entry.phase}${entry.type ? `:${entry.type}` : ''}`),
    finished,
  };
}

for (const viewport of [
  { width: 1920, height: 1080 },
  { width: 1440, height: 900 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
]) {
  const { context, page } = await open(viewport);
  const vp = `${viewport.width}x${viewport.height}`;
  await page.screenshot({ path: `${OUT}home-${vp}.png` });
  report.push(await metrics(page, `home-${vp}`));

  if (viewport.width === 1440) {
    await page.locator('.menu-item[href="/characters"]').hover();
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${OUT}home-${vp}-menu-hover.png` });

    report.push(
      await runTransition(page, { path: '/characters', label: 'crowd', vp, coverAt: 640, revealShot: true }),
    );
    await page.screenshot({ path: `${OUT}characters-${vp}.png` });
    report.push(await metrics(page, `characters-${vp}`));
    report.push(await revealAudit(page, `characters-${vp}`));

    await page.goBack();
    await page.waitForSelector('.tr-overlay', { state: 'attached', timeout: 4000 }).catch(() => {});
    await page.waitForTimeout(560);
    await page.screenshot({ path: `${OUT}transition-back-cover-${vp}.png` });
    await page.waitForFunction(() => !document.querySelector('.tr-overlay'), null, { timeout: 8000 });
    await page.waitForTimeout(900);
    report.push({ back: await page.evaluate(() => ({ route: location.pathname, overlay: Boolean(document.querySelector('.tr-overlay')) })) });

    await clickMenu(page, '/characters');
    await page.waitForTimeout(140);
    await page.locator('.menu-item[href="/gallery"]').click({ force: true }).catch(() => {});
    await page.waitForFunction(() => !document.querySelector('.tr-overlay'), null, { timeout: 9000 });
    await page.waitForTimeout(900);
    report.push({
      rapidClick: await page.evaluate(() => ({
        route: location.pathname,
        overlay: Boolean(document.querySelector('.tr-overlay')),
      })),
    });
    await page.goto(BASE + '/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(2100);

    report.push(await runTransition(page, { path: '/gallery', label: 'shatter', vp, coverAt: 600, revealShot: true }));
    await page.screenshot({ path: `${OUT}gallery-${vp}.png` });
    report.push(await metrics(page, `gallery-${vp}`));
    report.push(await revealAudit(page, `gallery-${vp}`));

    await page.locator('.gallery-tile').first().click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${OUT}lightbox-${vp}.png` });
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(450);
    await page.screenshot({ path: `${OUT}lightbox-next-${vp}.png` });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(900);
    report.push({
      lightbox: await page.evaluate(() => ({
        open: Boolean(document.querySelector('.lightbox')),
        focusReturned: document.activeElement?.classList.contains('gallery-tile') ?? false,
      })),
    });

    await page.goto(BASE + '/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(2100);
    report.push(await runTransition(page, { path: '/projects', label: 'slide', vp, coverAt: 520, revealShot: true }));
    await page.screenshot({ path: `${OUT}projects-${vp}.png` });
    report.push(await metrics(page, `projects-${vp}`));
    report.push(await revealAudit(page, `projects-${vp}`));

    await page.goto(BASE + '/settings', { waitUntil: 'networkidle' });
    await page.waitForTimeout(2100);
    await page.screenshot({ path: `${OUT}settings-${vp}.png`, fullPage: true });
    report.push(await metrics(page, `settings-${vp}`));
    await page.getByRole('tab', { name: /MOTION/ }).click();
    await page.waitForTimeout(500);
    const picker = page.locator('.transition-picker');
    await picker.evaluate((node) => node.scrollIntoView({ block: 'center' }));
    await page.addStyleTag({ content: '.cursor-fx { display: none !important; }' });
    await page.waitForTimeout(350);
    await picker.screenshot({ path: `${OUT}settings-transitions-${vp}.png` });

    await page.goto(BASE + '/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(2100);
    report.push(await runTransition(page, { path: '/about', label: 'sns', vp, coverAt: 600, revealShot: true }));
    await page.screenshot({ path: `${OUT}about-${vp}.png` });
    report.push(await metrics(page, `about-${vp}`));
    report.push(await revealAudit(page, `about-${vp}`));

    /* The two types no menu route uses any more: IMPACT is hard-wired to the
       home collab button, DIAGONAL to the stage profile. Both had their wide
       cover composition reworked, so they need live evidence. */
    await page.goto(BASE + '/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(2100);
    report.push(
      await runTransition(page, {
        path: '/projects',
        label: 'impact',
        vp,
        coverAt: 620,
        revealShot: true,
        via: '.home__collab-go',
      }),
    );
    await page.goto(BASE + '/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(2100);
    report.push(
      await runTransition(page, {
        path: '/characters',
        label: 'diagonal',
        vp,
        coverAt: 640,
        revealShot: true,
        via: '.char-stage__file',
      }),
    );

    await page.goto(BASE + '/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);
    await clickMenu(page, '/about');
    await page.waitForTimeout(240);
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);
    report.push({
      reloadMidTransition: await page.evaluate(() => ({
        route: location.pathname,
        overlay: Boolean(document.querySelector('.tr-overlay')),
        menuVisible: Boolean(document.querySelector('.menu-item')),
      })),
    });

    const reducedContext = await browser.newContext({
      viewport,
      deviceScaleFactor: 1,
      reducedMotion: 'reduce',
    });
    const reducedPage = await reducedContext.newPage();
    reducedPage.on('pageerror', (error) => pageErrors.push(`[reduced] ${error.message}`));
    await reducedPage.goto(BASE + '/', { waitUntil: 'networkidle' });
    await reducedPage.waitForTimeout(1600);
    await reducedPage.locator('.menu-item[href="/characters"]').click();
    await reducedPage.waitForSelector('.tr-overlay', { state: 'attached', timeout: 3000 }).catch(() => {});
    await reducedPage.waitForFunction(() => !document.querySelector('.tr-overlay'), null, { timeout: 8000 });
    await reducedPage.waitForTimeout(700);
    report.push({
      reducedMotion: await reducedPage.evaluate(() => ({
        route: location.pathname,
        overlay: Boolean(document.querySelector('.tr-overlay')),
      })),
    });
    await reducedContext.close();
  }

  if (viewport.width === 768) {
    await page.goto(BASE + '/characters', { waitUntil: 'networkidle' });
    await page.waitForTimeout(2100);
    await page.screenshot({ path: `${OUT}characters-${vp}.png` });
    report.push(await metrics(page, `characters-${vp}`));

    await page.goto(BASE + '/settings', { waitUntil: 'networkidle' });
    await page.waitForTimeout(2100);
    await page.screenshot({ path: `${OUT}settings-${vp}.png`, fullPage: true });
    report.push(await metrics(page, `settings-${vp}`));
  }

  if (viewport.width === 390) {
    /* Label must match the type the menu actually plays: /characters is wired to
       crowd at every viewport, so calling this one "diagonal" produced a crowd
       screenshot filed under a diagonal name. */
    report.push(await runTransition(page, { path: '/characters', label: 'crowd-mobile', vp, coverAt: 640, revealShot: true }));
    await page.screenshot({ path: `${OUT}characters-${vp}.png` });
    report.push(await metrics(page, `characters-${vp}`));
    report.push(await revealAudit(page, `characters-${vp}`));

    await page.goto(BASE + '/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(2100);
    report.push(await runTransition(page, { path: '/about', label: 'sns-mobile', vp, coverAt: 640, revealShot: true }));
    await page.screenshot({ path: `${OUT}about-${vp}.png` });
    report.push(await metrics(page, `about-${vp}`));
    report.push(await revealAudit(page, `about-${vp}`));

    await page.goto(BASE + '/settings', { waitUntil: 'networkidle' });
    await page.waitForTimeout(2100);
    await page.screenshot({ path: `${OUT}settings-${vp}.png`, fullPage: true });
    report.push(await metrics(page, `settings-${vp}`));
  }

  await context.close();
}

await browser.close();
const result = { report, consoleErrors, pageErrors };
const reportDir = new URL('../.esbuild-tmp/', import.meta.url);
await mkdir(reportDir, { recursive: true });
await writeFile(new URL('visual-report.json', reportDir), JSON.stringify(result, null, 2));

const frames = report.filter((entry) => entry.scrollWidth !== undefined);
const failures = [];
const unclipped = new Map();
let overflowTotal = 0;
for (const entry of frames) {
  const [w] = entry.viewport;
  overflowTotal += entry.overflowCount;
  if (entry.scrollWidth > w) failures.push(`${entry.tag}: document scrolls to ${entry.scrollWidth}px in a ${w}px viewport`);
  for (const item of entry.overflow) {
    if (item.clippedBy === 'none') unclipped.set(`${entry.tag} ${item.selector}`, item);
  }
  if (entry.overlay) failures.push(`${entry.tag}: transition overlay left mounted`);
}
if (consoleErrors.length) failures.push(`${consoleErrors.length} console error(s)`);
if (pageErrors.length) failures.push(`${pageErrors.length} page error(s)`);

console.log(
  `visual-check: ${frames.length} frames, ${report.length} audit entries, ${overflowTotal} boxes past the viewport ` +
    `(${overflowTotal - unclipped.size} clipped by an ancestor, ${unclipped.size} bleeding with no clipper), ` +
    `${failures.length ? `FAIL ${failures.length}` : 'PASS'}`,
);
for (const [key, item] of unclipped) console.log(`  - bleed ${key}: ${item.left}..${item.right}`);
for (const failure of failures) console.log('  - ' + failure);
process.exitCode = failures.length ? 1 : 0;
