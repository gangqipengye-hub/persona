/* Cold deep links, the way a visitor who pastes a URL meets them: fresh context, cold cache, one
   navigation, no interaction. Seven routes x two viewports = fourteen rows.

   Four things are asserted per row, all of them about *attribution* rather than speed:
     - exactly one stylesheet holds the first pixel (the boot sheet). The face list and every route
       sheet must arrive after that pixel -- that is the whole design of rounds 52-56, and nothing
       else in this repo measures whether it still holds. "Holds the first pixel" is read from
       Resource Timing's `renderBlockingStatus`, which is the browser's own verdict, not from
       comparing `responseEnd` against first paint: the first context of a run paints 5-8x late, and
       in that window a sheet that had already landed looks like it held the pixel. Measured on the
       2026-11-06 home route -- the timing guess said index+fonts, the browser said index alone,
       three cold loads in a row;
     - the home route asks for zero route sheets, and each inner route asks for exactly two: the
       public half plus its own, never a neighbour's;
     - the two cover sheets arrive on every route and end up attached and parsed, because the cover
       reads them at its covered beat and they are no longer anywhere the first pixel would drag
       them in from;
     - the route's own sheet is attached and parsed, and classes defined only in it really match
       elements on screen (so a sheet cannot be "loaded but irrelevant" nor "rendered but unstyled");
     - no horizontal overflow and no console/page errors, in both a desktop and a phone viewport.

   First paint is printed but not gated: on a shared machine the very first context of a run is
   routinely 5-8x the rest (measured repeatedly in the 2026-11-04 rounds), which is load, not
   structure. Run `npm run build` first -- this serves dist/, not the dev server. */
import { spawn } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const PORT = Number(process.env.DEPLOY_PORT ?? 4390);
const BASE = `http://127.0.0.1:${PORT}`;
const IDLE_MS = Number(process.env.DEPLOY_IDLE_MS ?? 1800);
const ROUTES = ['/', '/characters', '/gallery', '/projects', '/about', '/settings', '/no-such-route'];
const VIEWPORTS = [
  [1440, 900, '1440'],
  [390, 844, '390'],
];

/* The route a deep link lands on, and the chunk its own sheet is named after. */
const OWN_SHEET = {
  '/characters': 'CharactersPage',
  '/gallery': 'GalleryPage',
  '/projects': 'ProjectsPage',
  '/about': 'AboutPage',
  '/settings': 'SettingsPage',
  '/no-such-route': 'NotFoundPage',
};
const COMMON_SHEET = 'PageFooter';
const FONTS_SHEET = 'fonts';

const html = readFileSync('dist/index.html', 'utf8');
const bootSheet = /<link[^>]*rel="stylesheet"[^>]*href="(\/assets\/[^"]+)"/.exec(html)?.[1];
if (!bootSheet) {
  console.error('deploy-check: dist/index.html carries no stylesheet link -- build first.');
  process.exit(1);
}
const blockingLinks = (html.match(/<link[^>]*rel="stylesheet"[^>]*>/g) ?? []).length;
if (blockingLinks !== 1) {
  console.error(`deploy-check: dist/index.html has ${blockingLinks} stylesheet links, expected 1.`);
  process.exit(1);
}

const assets = readdirSync('dist/assets');
const kB = (file) => readFileSync(`dist/assets/${file}`, 'utf8').length / 1000;
const sheetOf = (prefix) => {
  const file = assets.find((f) => f.startsWith(`${prefix}-`) && f.endsWith('.css'));
  if (!file) {
    console.error(`deploy-check: dist/assets holds no ${prefix}-*.css -- build first.`);
    process.exit(1);
  }
  return file;
};
/* The cover CSS is its own two sheets since round 66, and `transitions-` is a prefix of
   `transitions-effects-`, so the effects half has to be taken by name before the plain one can be
   found by exclusion. */
const coverEffectFile = assets.find((f) => /^transitions-effects-[\w-]+\.css$/.test(f));
const coverArtFile = assets.find((f) => /^transitions-[\w-]+\.css$/.test(f) && f !== coverEffectFile);
const coverFiles = [coverArtFile, coverEffectFile].filter(Boolean);
if (coverFiles.length !== 2) {
  console.error('deploy-check: dist/assets does not hold both cover sheets -- build first.');
  process.exit(1);
}
/* Class selectors that live only in a route's own sheet: enough of them must match the document for
   the sheet to count as describing what is on screen. */
const ownSelectors = (prefix) => {
  const text = readFileSync(`dist/assets/${sheetOf(prefix)}`, 'utf8');
  const names = new Set();
  for (const m of text.matchAll(/\.([A-Za-z][A-Za-z0-9_-]{5,})/g)) {
    if (!names.has(m[1])) names.add(m[1]);
    if (names.size >= 40) break;
  }
  return [...names];
};

function preview() {
  // Spawn vite through node rather than a shell wrapper: killing a shell on Windows leaves the
  // real server running and holds the port for the next run.
  const child = spawn(
    process.execPath,
    ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  );
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`preview did not answer on ${PORT}`)), 45000);
    const poll = async () => {
      try {
        const res = await fetch(`${BASE}/`);
        if (res.ok) {
          clearTimeout(timer);
          resolve(child);
          return;
        }
      } catch {}
      setTimeout(poll, 400);
    };
    child.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`preview exited with ${code}`));
    });
    poll();
  });
}

const probe = (page, selectors) =>
  page.evaluate((sels) => {
    const fcpEntry = performance.getEntriesByType('paint').find((e) => e.name === 'first-contentful-paint');
    const fcp = fcpEntry ? Math.round(fcpEntry.startTime) : null;
    const css = performance
      .getEntriesByType('resource')
      .filter((e) => e.name.endsWith('.css'))
      .map((e) => ({
        file: e.name.split('/').pop().split('?')[0],
        start: Math.round(e.startTime),
        end: Math.round(e.responseEnd),
        kb: Math.round((e.decodedBodySize / 1000) * 100) / 100,
        blocking: e.renderBlockingStatus,
      }));
    const attached = [...document.styleSheets]
      .filter((sheet) => sheet.href)
      .map((sheet) => {
        let rules = -1;
        try {
          rules = sheet.cssRules.length;
        } catch {
          rules = -1;
        }
        return { file: sheet.href.split('/').pop().split('?')[0], rules };
      });
    const hits = sels.filter((name) => document.querySelector(`.${CSS.escape(name)}`)).length;
    return {
      fcp,
      css,
      attached,
      links: document.querySelectorAll('link[rel="stylesheet"]').length,
      hits,
      selCount: sels.length,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      body: document.body.innerText.replace(/\s+/g, ' ').slice(0, 24),
    };
  }, selectors);

let server;
let browser;
const problems = [];
try {
  server = await preview();
} catch (error) {
  console.error(`deploy-check: cannot start preview on ${PORT} (${error.message}). Run \`npm run build\` first.`);
  if (server) server.kill();
  process.exit(1);
}

const bootFile = bootSheet.split('/').pop();
const commonFile = sheetOf(COMMON_SHEET);
const fontsFile = sheetOf(FONTS_SHEET);
/* The hashed names are unreadable side by side, and `transitions-X.css` and
   `transitions-effects-Y.css` both split to `transitions`. */
const labelOf = (file) =>
  file === bootFile
    ? 'index'
    : file === fontsFile
      ? 'faces'
      : file === commonFile
        ? 'public'
        : file === coverArtFile
          ? 'covers'
          : file === coverEffectFile
            ? 'coversfx'
            : file.split('-')[0];

try {
  browser = await chromium.launch();
  for (const [width, height, label] of VIEWPORTS) {
    for (const route of ROUTES) {
      const context = await browser.newContext({ viewport: { width, height } });
      const page = await context.newPage();
      const errors = [];
      page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
      page.on('pageerror', (error) => errors.push(String(error)));
      const res = await page.goto(`${BASE}${route}`, { waitUntil: 'load' });
      await page.waitForTimeout(IDLE_MS);
      const own = OWN_SHEET[route];
      const measured = await probe(page, own ? ownSelectors(own) : []);
      const status = res.status();

      const byName = new Map(measured.css.map((c) => [c.file, c]));
      const held = measured.css.filter((c) => c.blocking === 'blocking').map((c) => c.file);
      const routeSheets = measured.css.filter(
        (c) => c.file !== bootFile && c.file !== fontsFile && !coverFiles.includes(c.file),
      );
      for (const file of coverFiles) {
        if (!byName.has(file)) flag(`${file} never arrived -- the cover would paint from the boot sheet or not at all`);
        else if ((measured.attached.find((a) => a.file === file)?.rules ?? 0) <= 0)
          flag(`${file} is fetched but not attached and parsed`);
      }
      const liftList = measured.css
        .map((c) => `${labelOf(c.file)}@${c.end}ms`)
        .join(', ');
      const routeKb = Math.round(routeSheets.reduce((t, c) => t + c.kb, 0) * 100) / 100;
      const liftKb = Math.round(measured.css.reduce((t, c) => t + c.kb, 0) * 100) / 100;

      const flag = (message) => problems.push(`${label} ${route}: ${message}`);
      if (status !== 200) flag(`answered ${status}`);
      if (errors.length) flag(`${errors.length} console/page error(s): ${errors.slice(0, 2).join(' | ')}`);
      if (measured.scrollWidth !== measured.innerWidth) {
        flag(`scrollWidth ${measured.scrollWidth} != innerWidth ${measured.innerWidth}`);
      }
      if (measured.fcp === null) flag('no first-contentful-paint entry');
      if (held.length !== 1 || held[0] !== bootFile) {
        flag(`${held.length ? held.join('+') : 'nothing'} held the first pixel, expected only ${bootFile}`);
      }
      if (own) {
        const ownFile = sheetOf(own);
        const expect = [commonFile, ownFile].sort();
        const got = routeSheets.map((c) => c.file).sort();
        if (got.length !== 2) {
          flag(`an inner route asked for ${got.length} route sheet(s) [${got.join('+')}], expected the public half plus its own`);
        } else if (!expect.every((file) => got.includes(file))) {
          flag(`route sheets are [${got.join('+')}], expected [${expect.join('+')}]`);
        }
        const lag = Math.abs((byName.get(commonFile)?.end ?? -1) - (byName.get(ownFile)?.end ?? -1));
        if (routeSheets.length === 2 && lag > IDLE_MS / 100) {
          flag(`the public half and the own sheet attached ${lag}ms apart -- one of them is riding a later frame`);
        }
        const attachedRules = measured.attached.find((a) => a.file === ownFile)?.rules ?? 0;
        if (attachedRules <= 0) flag(`${ownFile} is not attached and parsed (rules=${attachedRules})`);
        if (measured.hits < 3) {
          flag(`only ${measured.hits}/${measured.selCount} classes from ${ownFile} match the document -- the sheet does not describe this screen`);
        }
        if (measured.links !== 6)
          flag(`${measured.links} stylesheets linked at idle, expected boot + faces + both covers + public half + own`);
      } else {
        if (routeSheets.length !== 0) {
          flag(`reading only the home page pulled ${routeSheets.map((c) => c.file).join('+')}`);
        }
        if (measured.links !== 4)
          flag(`${measured.links} stylesheets linked at idle on /, expected boot + faces + both covers`);
      }

      console.log(
        `${label} ${route.padEnd(15)} http=${status} fcp=${measured.fcp}ms blocking=${held
          .map((f) => f.split('-')[0])
          .join('+')}=${Math.round((byName.get(held[0])?.kb ?? 0) * 10) / 10}kB | lift=[${liftList}]=${liftKb}kB ` +
          `route=${routeKb}kB/${routeSheets.length} linked=${measured.links} ownHits=${measured.hits}/${measured.selCount} ` +
          `scrollWidth=${measured.scrollWidth}/${measured.innerWidth} "${measured.body}"`,
      );
      await context.close();
    }
  }
} finally {
  if (browser) await browser.close();
  if (server) server.kill();
}

for (const problem of problems) console.error(`problem: ${problem}`);
console.log(
  `deploy-check: ${VIEWPORTS.length * ROUTES.length} cold deep links, ` +
    `${problems.length} problem(s), ${problems.length ? 'FAIL' : 'PASS'}`,
);
process.exit(problems.length ? 1 : 0);
