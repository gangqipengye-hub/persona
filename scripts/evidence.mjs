import { writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { requireDevServer } from './lib/dev-server.mjs';

/* The README's evidence table promised full-page and detail shots that no
   harness produced, so they had been frozen at 2026-10-30 — before scroll
   reveal existed, which means every below-the-fold block in them was still
   transparent. This regenerates exactly those files: each page is walked top to
   bottom first so the held-back blocks surface, then captured from the top. */

const BASE = process.env.PC_BASE ?? 'http://127.0.0.1:5178';
await requireDevServer(BASE);
const OUT = new URL('../screenshots/', import.meta.url).pathname.replace(/^\//, '');
const ROUTES = ['/', '/characters', '/gallery', '/projects', '/about'];
const SIZES = [
  { width: 1440, height: 900, tag: '1440' },
  { width: 390, height: 844, tag: '390x844' },
];

const browser = await chromium.launch();
const written = [];
const problems = [];

async function settle(page) {
  await page.addStyleTag({ content: '.cursor-fx { display: none !important; }' });
  await page.waitForTimeout(2100);
}

async function surfaceEverything(page) {
  await page.evaluate(async () => {
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const max = document.documentElement.scrollHeight - window.innerHeight;
    for (let step = 1; step <= 6; step++) {
      window.scrollTo({ top: (max * step) / 6, behavior: 'instant' });
      await wait(260);
    }
    await wait(900);
    window.scrollTo({ top: 0, behavior: 'instant' });
    await wait(300);
  });
}

async function shoot(page, name) {
  await page.screenshot({ path: `${OUT}${name}.png`, fullPage: true });
  written.push(`${name}.png`);
}

async function shootElement(page, selector, name) {
  const node = page.locator(selector).first();
  if ((await node.count()) === 0) {
    problems.push(`${name}: selector ${selector} not found`);
    return;
  }
  await node.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await node.screenshot({ path: `${OUT}${name}.png` });
  written.push(`${name}.png`);
}

for (const size of SIZES) {
  const context = await browser.newContext({
    viewport: { width: size.width, height: size.height },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  page.on('pageerror', (error) => problems.push(`${size.tag} pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`${size.tag} console: ${message.text()}`);
  });

  for (const route of ROUTES) {
    await page.goto(BASE + route, { waitUntil: 'networkidle' });
    await settle(page);
    await surfaceEverything(page);
    const name = `${route === '/' ? 'home' : route.slice(1)}-full-${size.tag}`;
    await shoot(page, name);
  }
  await context.close();
}

const detail = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await detail.newPage();
page.on('pageerror', (error) => problems.push(`detail pageerror: ${error.message}`));

await page.goto(`${BASE}/characters`, { waitUntil: 'networkidle' });
await settle(page);
await shootElement(page, '.cast-collab', 'characters-collab-1440');
await shootElement(page, '.char-stage', 'characters-stage-1440');

await page.goto(`${BASE}/projects`, { waitUntil: 'networkidle' });
await settle(page);
await shootElement(page, '.project-feature__reel', 'projects-reel-poster-1440');
await page.locator('.project-feature__trigger').click();
await page.waitForTimeout(2600);
await shootElement(page, '.project-feature__reel.is-playing', 'projects-reel-playing-1440');
await page.locator('.project-feature__trigger').click();
await page.locator('.project-row').first().click();
await page.waitForSelector('.project-modal', { state: 'attached', timeout: 5000 });
await page.waitForTimeout(900);
await shootElement(page, '.project-modal', 'projects-modal-1440');
await detail.close();

await browser.close();
await writeFile(
  new URL('../.esbuild-tmp/evidence-report.json', import.meta.url),
  JSON.stringify({ written, problems }, null, 2),
);
console.log(
  `evidence: ${written.length} screenshots regenerated, ${problems.length ? `FAIL ${problems.length}` : 'PASS'}`,
);
for (const problem of problems) console.log('  - ' + String(problem).slice(0, 200));
process.exitCode = problems.length ? 1 : 0;
