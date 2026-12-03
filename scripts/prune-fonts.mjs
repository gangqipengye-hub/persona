/**
 * Regenerates src/styles/fonts-critical.css and src/styles/fonts.css.
 *
 * main.tsx used to import @fontsource's aggregate 400.css / 700.css, which declare
 * every subset the two families ship: 365 @font-face rules, 730 url()s, all of them
 * parsed before first paint. This writes out only the faces the site can actually
 * paint, woff2 only, and then splits those along the boot curtain: a face that can
 * paint a glyph the curtain itself shows blocks first paint; every other declaration
 * rides the async sheet the curtain waits behind. A @font-face costs ~860 B, and 219
 * of them is 172 kB of CSS the browser must parse before it can draw anything, so the
 * split is the difference between 272 kB blocking and ~115 kB.
 *
 *   npm run dev                      # the census needs a running page
 *   npm run fonts:sync               # rewrite both files
 *   npm run fonts:sync -- --check    # fail if either committed file has drifted
 *   npm run fonts:sync -- --url http://127.0.0.1:4179
 *
 * Two glyph sources are merged on purpose. The live census only sees what these
 * probes manage to open; the static scan of src/ sees everything the code is able
 * to paint, including the 13 transition covers and any panel no probe reached.
 * Keeping a subset too wide costs a few hundred bytes of CSS; dropping one that is
 * needed costs a word silently rendered in the system font. The split is the other
 * way round: no face is dropped here, only deferred, and a deferred face that the
 * curtain really does paint costs a title that swaps in view.
 */
import { chromium } from 'playwright';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const argv = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : fallback;
};
const CHECK = argv.includes('--check');
const DRY = argv.includes('--dry');
const ORIGIN = arg('url', 'http://127.0.0.1:5178');

const IMPORTED = [
  ['@fontsource/dela-gothic-one', '400.css'],
  ['@fontsource/zen-kaku-gothic-new', '400.css'],
  ['@fontsource/zen-kaku-gothic-new', '700.css'],
];
const FAMILIES = ['Dela Gothic One', 'Zen Kaku Gothic New'];
const ROUTES = ['/', '/characters', '/gallery', '/projects', '/about', '/settings'];

/* Everything the boot curtain can put on screen before the async sheet has had a
   chance to land: the two eyebrow lines, PHANTOM, CUT, the two meta lines, and the
   widest render size the meta line can print. It is latin only -- the curtain draws
   no kanji -- which is why the critical file is 15 faces and not 24: the four
   kanji in BootScreen's font probe belong to the page behind the curtain, and that
   curtain will not lift until the deferred sheet is applied. The live gate
   (tests/smoke.spec.ts, "the face list splits along the curtain") re-derives this
   set from the DOM, so adding a Chinese label to the curtain without adding it here
   fails a test rather than shipping a title that swaps mid-animation. */
const CRITICAL_TEXT = 'MOCKINGBIRD PICTURESFRAME 001PHANTOMCUTINITIALIZING CUTTING ROOMRENDER / 1920 × 1080';
const CRITICAL_POINTS = [...new Set([...CRITICAL_TEXT].map((ch) => ch.codePointAt(0)))];

/* 1. static ceiling: every code point the source could ask a face to paint. */
const walkFiles = (dir, acc = []) => {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walkFiles(full, acc);
    else if (/\.(tsx?|css|json)$/.test(entry)) acc.push(full);
  }
  return acc;
};
const staticChars = new Set();
const sourceFiles = walkFiles(resolve('src'));
for (const file of sourceFiles) {
  for (const ch of readFileSync(file, 'utf8')) {
    // Everything a numbered CJK subset could serve; the latin cuts are covered by
    // the live census and by the preloaded faces.
    if (ch.codePointAt(0) >= 0x2000) staticChars.add(ch);
  }
}

/* 2. live census: what the running pages actually hand to a webfont family. */
const browser = await chromium.launch();
const errors = [];
const harvest = (page) =>
  page.evaluate((names) => {
    // Each run of text is charged to *every* family in its computed stack, not just
    // the first: the browser paints a glyph with the first face that has it, so a
    // kanji written in a Latin-first display stack is really served by the fallback
    // behind it. Charging the whole stack keeps the pruning conservative.
    const groups = new Map(names.map((family) => [family, '']));
    let onScreen = '';
    const inViewport = (rect) =>
      rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < innerHeight && rect.right > 0 && rect.left < innerWidth;
    const charge = (stack, text, rect) => {
      if (!text) return;
      for (const family of names) if (stack.includes(family)) groups.set(family, groups.get(family) + text);
      /* The warm list asks a different question from the pruning list. A face only costs
         the reveal if the page asks for it while the cover is up, and the page only asks
         for what it can show without scrolling -- so text below the fold or inside a
         closed panel stays out of the warm list instead of putting 1.1 MB on the wire for
         a hover. */
      if (rect && inViewport(rect)) onScreen += text;
    };
    const walker = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const host = n.parentElement;
      if (!host || !n.nodeValue?.trim()) continue;
      const range = document.createRange();
      range.selectNode(n);
      charge(getComputedStyle(host).fontFamily, n.nodeValue, range.getBoundingClientRect());
    }
    for (const el of document.querySelectorAll('input, textarea, select')) {
      const stack = getComputedStyle(el).fontFamily;
      // A field's current value is laid out and painted; its placeholder, its options and
      // any aria-label / title / alt string are not, so those raise the pruning ceiling
      // only -- a glyph no frame draws should never be bought by a hover.
      charge(stack, el.value, el.getBoundingClientRect());
      charge(stack, el.getAttribute('placeholder'), null);
      charge(stack, el.getAttribute('aria-label'), null);
      for (const opt of el.querySelectorAll?.('option') ?? []) charge(stack, opt.textContent, null);
    }
    for (const el of document.querySelectorAll('[aria-label], [title], [alt], [data-label]')) {
      const stack = getComputedStyle(el).fontFamily;
      for (const attr of ['aria-label', 'title', 'alt', 'data-label']) charge(stack, el.getAttribute(attr), null);
    }
    // Pseudo-element content has no host element to read a stack from, so it is
    // charged to every family.
    for (const style of [...document.styleSheets].flatMap((sheet) => [...sheet.cssRules].filter((rule) => rule.type === 1))) {
      const content = style.style?.content;
      if (content && !/^none$|^normal$/.test(content)) {
        const text = content.replace(/^["']|["']$/g, '');
        for (const family of names) groups.set(family, groups.get(family) + text);
      }
    }
    return { groups: Object.fromEntries(groups), onScreen };
  }, FAMILIES);

const live = Object.fromEntries(FAMILIES.map((family) => [family, new Set()]));
/* The same harvest, kept per route as well as globally. The global set of every character
   the source can ask for decides which faces ship; what each route puts on screen, and which
   face files the browser is observed asking for to draw it, decides which faces a hover is
   allowed to start buying -- so the incoming page paints with its real faces instead of
   swapping onto them mid-reveal. */
const liveByRoute = new Map();
const fetchedByRoute = new Map();
for (const route of ROUTES) liveByRoute.set(route, new Set());
const count = (seen, route) => {
  for (const [family, text] of Object.entries(seen.groups)) for (const ch of text) live[family].add(ch);
  if (route) for (const ch of seen.onScreen) liveByRoute.get(route).add(ch);
};
/* A fresh context per route. The warm list is built from the files the browser asked for,
   and that answer is only meaningful from a cold cache: in one shared context the second
   route would report nothing, because the first already had every subset in common with it. */
const openRoute = async (route) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(String(error)));
  const fetched = new Set();
  page.on('request', (request) => {
    const name = request.url().split('/').pop();
    if (/\.woff2?$/.test(name)) fetched.add(name);
  });
  await page.goto(`${ORIGIN}${route}`, { waitUntil: 'load' });
  /* Settle on signals, not on a stopwatch. A fixed wait is what made this census flap between
     two runs of the same tree: on a busy machine the curtain was still up when the probe
     looked, so the harvest saw the curtain's glyphs and missed the page's own. Curtain detached
     plus the font set no longer loading is the state the warm list claims to describe, and the
     short tail is for entrance animations, which finish well inside it. */
  await page.waitForSelector('.boot-screen', { state: 'detached', timeout: 20_000 }).catch(() => undefined);
  await page
    .waitForFunction(() => document.fonts.status !== 'loading', null, { timeout: 8_000 })
    .catch(() => undefined);
  await page.waitForTimeout(900);
  return { context, page, fetched };
};
for (const route of ROUTES) {
  const { context, page, fetched } = await openRoute(route);
  // Only the page as it mounts feeds the route's warm list: a lightbox or a dialog that
  // opens later is not what the reveal is waiting for, and warming its glyphs would buy
  // them for every hover over the row.
  count(await harvest(page), route);
  const mountFetched = new Set(fetched);

  // Surfaces that only exist after an interaction.
  const poke = async (run) => {
    await run();
    count(await harvest(page), null);
  };
  if (route === '/') {
    await poke(async () => {
      await page.keyboard.press('m');
      await page.waitForTimeout(900);
      await page.keyboard.press('m');
      await page.waitForTimeout(500);
    });
  }
  if (route === '/gallery') {
    await poke(async () => {
      await page.locator('.gallery-tile').first().click();
      await page.waitForTimeout(700);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(500);
    });
  }
  if (route === '/projects') {
    await poke(async () => {
      await page.locator('.project-feature__actions .btn--primary').click();
      await page.waitForTimeout(700);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(500);
    });
  }
  if (route === '/settings') {
    for (const heading of await page.locator('.settings__panel-title, .panel-title, h2, h3').all()) {
      await heading.scrollIntoViewIfNeeded().catch(() => undefined);
    }
    await page.waitForTimeout(600);
    count(await harvest(page), null);
  }
  fetchedByRoute.set(route, mountFetched);
  await context.close();
}
await browser.close();

/* 3. keep the faces whose unicode-range meets that set. */
const parse = (css) =>
  css
    .split('@font-face')
    .slice(1)
    .map((chunk) => {
      const body = chunk.slice(chunk.indexOf('{') + 1, chunk.indexOf('}'));
      return {
        woff2: /url\(([^)]*\.woff2)\)/.exec(body)?.[1].split('/').pop(),
        family: /font-family:\s*'([^']+)'/.exec(body)?.[1],
        weight: /font-weight:\s*([^;]+);/.exec(body)?.[1].trim(),
        style: /font-style:\s*([^;]+);/.exec(body)?.[1].trim(),
        display: /font-display:\s*([^;]+);/.exec(body)?.[1].trim(),
        ranges: (/(?:^|,)U\+/g.test(body.replace(/\s*unicode-range:\s*/, '')) ? /unicode-range:\s*([^;]+);/.exec(body)?.[1] ?? '' : '')
          .split(',')
          .map((part) => {
            const [lo, hi = lo] = part.trim().replace(/^U\+/i, '').split('-').map((value) => Number.parseInt(value, 16));
            return [lo, hi];
          }),
      };
    });

const pointsFor = (family) => {
  const set = new Set([...live[family], ...staticChars]);
  return [...set].map((ch) => ch.codePointAt(0));
};
const kept = [];
let dropped = 0;
for (const [pkg, file] of IMPORTED) {
  for (const face of parse(readFileSync(join('node_modules', pkg, file), 'utf8'))) {
    // A face with no unicode-range is the whole font: it can never be pruned.
    const hit = !face.ranges.length || face.ranges.some(([lo, hi]) => pointsFor(face.family).some((cp) => cp >= lo && cp <= hi));
    if (hit) kept.push({ ...face, pkg });
    else dropped += 1;
  }
}

const coversCurtain = (face) =>
  !face.ranges.length || face.ranges.some(([lo, hi]) => CRITICAL_POINTS.some((cp) => cp >= lo && cp <= hi));
const critical = kept.filter(coversCurtain);
const deferred = kept.filter((face) => !coversCurtain(face));

const faceRule = (face) =>
  `@font-face {\n  font-family: '${face.family}';\n  font-style: ${face.style};\n  font-display: ${face.display};\n  font-weight: ${face.weight};\n  src: url(../../node_modules/${face.pkg}/files/${face.woff2}) format('woff2');\n  unicode-range: ${face.ranges.map(([lo, hi]) => `U+${lo.toString(16).toUpperCase()}${hi !== lo ? `-${hi.toString(16).toUpperCase()}` : ''}`).join(',')};\n}`;
const render = (header, list) => ['/* Generated by scripts/prune-fonts.mjs (`npm run fonts:sync`).', header, ...list.map(faceRule), ''].join('\n');

const TARGETS = [
  {
    file: 'src/styles/fonts-critical.css',
    header:
      ' * Faces the boot curtain paints with. main.tsx imports this one statically, so every\n * byte here is parsed before first paint: keep it to the curtain, nothing else. */',
    list: critical,
  },
  {
    file: 'src/styles/fonts.css',
    header:
      ' * Every other face the app can paint. BootScreen.tsx imports it dynamically and holds\n * the curtain until it lands, so none of this blocks first paint. Do not hand-edit. */',
    list: deferred,
  },
];

console.log(
  `static=${staticChars.size} live=${JSON.stringify(Object.fromEntries(FAMILIES.map((family) => [family.split(' ')[0], live[family].size])))} source files=${sourceFiles.length} pageerrors=${errors.length}`,
);console.log(`faces kept=${kept.length} dropped=${dropped}  woff2-only, ${(Buffer.byteLength(render('', kept), 'utf8') / 1024).toFixed(1)} kB`);
console.log(
  `  blocking=${critical.length} (${(Buffer.byteLength(render('', critical), 'utf8') / 1024).toFixed(1)} kB)  deferred=${deferred.length} (${(Buffer.byteLength(render('', deferred), 'utf8') / 1024).toFixed(1)} kB)`,
);
const firstPaint = ['dela-gothic-one-latin-400-normal', 'zen-kaku-gothic-new-latin-400-normal', 'zen-kaku-gothic-new-latin-700-normal'];
for (const name of firstPaint) {
  const inCritical = critical.some((face) => face.woff2.includes(name));
  const anywhere = kept.some((face) => face.woff2.includes(name));
  console.log(`  preloaded face ${name}: ${inCritical ? 'blocking' : anywhere ? 'DEFERRED -- the preload lands before the declaration that uses it' : 'MISSING -- index.html would preload a font nothing asks for'}`);
  if (!inCritical) process.exitCode = 1;
}
if (critical.length + deferred.length !== kept.length) process.exitCode = 1;
if (errors.length) process.exitCode = 1;

for (const { file, header, list } of TARGETS) {
  const out = render(header, list);
  const committed = existsSync(file) ? readFileSync(file, 'utf8').replace(/\r/g, '') : '';
  if (CHECK) {
    if (committed !== out) {
      const lines = out.split('\n');
      const at = lines.findIndex((line, index) => committed.split('\n')[index] !== line);
      console.error(
        `DRIFT: ${file} is not what these inputs produce (first difference on line ${at + 1}: committed "${(committed.split('\n')[at] ?? '').trim().slice(0, 72)}" vs generated "${(lines[at] ?? '').trim().slice(0, 72)}"). Run \`npm run fonts:sync\`.`,
      );
      process.exitCode = 1;
    } else {
      console.log(`${file} matches its inputs (${list.length} faces)`);
    }
  } else if (!DRY) {
    writeFileSync(file, out);
    console.log(`wrote ${file} (${list.length} faces)`);
  }
}

/* 4. the per-route warm list. routeChunks.tsx imports this and hands it to
   document.fonts.load() the moment a control that navigates is hovered, focused or
   pressed, so the subsets a page paints with are already on the wire by the time the
   cover closes over it.
   The list is the set of face files the browser was observed asking for when that route
   painted from a cold cache -- ground truth, not a guess. A character ceiling would be
   wider: charging every family in a stack and every weight of every visible element asks
   the whole cross product for the same characters, which measured 69 faces / 808 kB for a
   hover over a row whose page really paints with 17 faces / 192 kB. */
const WARM_FILE = 'src/styles/fonts-by-route.json';
/* How many warm characters a face may carry that the current census does not see before the
   check calls it stale. Measured flap between two censuses of the same tree on a busy machine
   was 2-6 glyphs per face, all of them at the leading edge of an entrance animation. */
const WARM_STALE_TOLERANCE = 12;
/* Text the app can paint without any source file containing it: `LAST SAVED HH:MM:SS` on the
   settings panel, the `createdAt` stamp on an uploaded image, counts and indices. A census sees
   whichever digits the clock happened to show, so the same tree produced two lists differing by
   a '7' on one run and an '8' on the next, and a byte-equality gate could never settle. Digits
   and these separators sit inside the same latin ranges as the letters already warmed, so
   naming them up front costs no extra file and removes the only non-reproducible input. */
const RUNTIME_TEXT = [...'0123456789/:,- '];
const warmFor = (route) => {
  const chars = liveByRoute.get(route);
  const byFont = new Map();
  for (const name of [...(fetchedByRoute.get(route) ?? [])].sort()) {
    const face = kept.find((candidate) => candidate.woff2 === name);
    if (!face) continue;
    const covers = (ch) =>
      face.ranges.some(([lo, hi]) => {
        const cp = ch.codePointAt(0);
        return cp >= lo && cp <= hi;
      });
    const inRange = [...chars].filter(covers).sort();
    /* A face with nothing on screen inside its own range was still fetched to draw this
       route -- for text below the fold, or for a glyph the route renders in a state no
       probe opened. One code point from its range selects exactly that face, so the warm
       buys the same file without sweeping in its siblings. */
    const seed = [...inRange, ...RUNTIME_TEXT.filter(covers)].join('') || String.fromCodePoint(face.ranges[0]?.[0] ?? 0x41);
    const key = `${face.weight} 1em "${face.family}"`;
    byFont.set(key, `${byFont.get(key) ?? ''}${seed}`);
  }
  return Object.fromEntries([...byFont].map(([font, text]) => [font, [...new Set(text)].sort().join('')]));
};
const warmOut = `${JSON.stringify(Object.fromEntries(ROUTES.map((route) => [route, warmFor(route)])))}\n`;
const warmCommitted = existsSync(WARM_FILE) ? readFileSync(WARM_FILE, 'utf8').replace(/\r/g, '') : '';
const warmSizes = ROUTES.map((route) => {
  const faces = [...(fetchedByRoute.get(route) ?? [])].filter((name) => kept.some((face) => face.woff2 === name)).length;
  return `${route === '/' ? 'home' : route.slice(1)}=${faces}`;
}).join(' ');
console.log(`warm faces ${warmSizes} (${(Buffer.byteLength(warmOut, 'utf8') / 1024).toFixed(1)} kB json)`);
if (CHECK) {
  /* Face keys are what a warm actually buys, and they reproduce: two censuses of this tree
     agreed on all 18 across six routes. The character strings do not reproduce -- they are
     whatever had finished painting when the probe looked, and a loaded machine shaves a few
     glyphs off the leading edge of an entrance animation. So this gate compares the two
     quantities on different terms: a face or a glyph the census paints but the file does not
     warm is real drift (it would land inside the reveal), and warm characters the census no
     longer sees are allowed up to a bound, so a stale list cannot quietly double what a hover
     pays without anyone noticing. */
  const committed = warmCommitted ? JSON.parse(warmCommitted) : {};
  const generated = JSON.parse(warmOut);
  const drift = [];
  let unwarmed = 0;
  for (const route of ROUTES) {
    const now = generated[route] ?? {};
    const had = committed[route] ?? {};
    const label = route === '/' ? 'home' : route.slice(1);
    for (const font of Object.keys(now)) if (!(font in had)) drift.push(`${label}: census warms ${font}, file does not list it`);
    for (const font of Object.keys(had)) if (!(font in now)) drift.push(`${label}: file warms ${font}, no census face asks for it`);
    for (const [font, text] of Object.entries(now)) {
      const missing = [...text].filter((ch) => !(had[font] ?? '').includes(ch));
      unwarmed += missing.length;
      if (missing.length) drift.push(`${label}: ${font} paints ${missing.length} glyph(s) the file does not warm (${missing.slice(0, 8).join('')})`);
      const stale = [...(had[font] ?? '')].filter((ch) => !text.includes(ch));
      if (stale.length > WARM_STALE_TOLERANCE) {
        drift.push(`${label}: ${font} warms ${stale.length} glyph(s) the census no longer paints (over the ${WARM_STALE_TOLERANCE} allowed) -- regenerate`);
      }
    }
  }
  if (drift.length) {
    console.error(`DRIFT: ${WARM_FILE} is not what the live census produces.`);
    for (const line of drift) console.error(`  ${line}`);
    process.exitCode = 1;
  } else {
    const faces = ROUTES.reduce((sum, route) => sum + Object.keys(generated[route] ?? {}).length, 0);
    console.log(`${WARM_FILE} covers every face and glyph the census paints (${faces} faces, stale-warm chars within ${WARM_STALE_TOLERANCE})`);
  }
} else if (!DRY) {
  writeFileSync(WARM_FILE, warmOut);
  console.log(`wrote ${WARM_FILE}`);
}
