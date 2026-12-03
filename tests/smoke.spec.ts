import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { test, expect, type Page } from '@playwright/test';

declare global {
  interface Window {
    __pcPhases?: Array<{ phase: string; type: string | null; at: number }>;
    __pcStop?: boolean;
    __pcInk?: Array<[number, number, number]>;
    __pcTraj?: Record<string, Array<[number, number, number, string]>>;
    __pcRouteSamples?: Array<{ at: number; phase: string; home: boolean; settings: boolean }>;
    __pcRouteStop?: boolean;
    __pcFontProbes?: Array<{ at: number; font: string; faces: number }>;
    __pcFaceWin?: { start: number | null; end: number | null };
    __pcCover?: {
      at: number;
      phase: string | null;
      type: string | null;
      imgs: Array<{ file: string; complete: boolean; width: number }>;
    };
    __pcCue?: {
      pointerDownAt: number | null;
      coverAt: number | null;
      coverType: string | null;
      starts: Array<{ at: number; duration: number | null; offset: number | null; loop: boolean }>;
    };
    __pcCoverCss?: { coveredAt: number | null; revealAt: number | null; revealPosition: string | null };
  }
}

const MENU_WAIT = 2000;

/**
 * Ordered, de-duplicated (translateX, shear) states of the framer-driven surfaces.
 * A sweep reads as a long list; a snap reads as exactly two entries.
 */
function recordTrajectory() {
  const store = (window.__pcTraj ??= {});
  const tick = () => {
    for (const sel of ['.index-panel', '.index-list__item']) {
      const el = document.querySelector(sel);
      if (!el) continue;
      const style = getComputedStyle(el);
      const matrix = style.transform === 'none' ? new DOMMatrix() : new DOMMatrixReadOnly(style.transform);
      const state: [number, number, number, string] = [
        Math.round(performance.now()),
        Number(matrix.m41.toFixed(2)),
        Number(matrix.m21.toFixed(4)),
        style.opacity,
      ];
      const list = (store[sel] = store[sel] || []);
      const last = list[list.length - 1];
      if (!last || last[1] !== state[1] || last[2] !== state[2]) list.push(state);
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/** A @font-face rule reduced to what decides whether it can paint a glyph. Source and
 *  minified alike: esbuild drops the trailing semicolon of the last declaration, so
 *  neither field may insist on one. */
function parseFaces(css: string) {
  return css
    .split('@font-face')
    .slice(1)
    .map((chunk) => {
      const body = chunk.slice(chunk.indexOf('{') + 1, chunk.indexOf('}'));
      return {
        family: /font-family:\s*'?([^;']+)'?;/.exec(body)?.[1].trim() ?? '',
        woff2: /url\(([^)]*\.woff2)\)/.exec(body)?.[1] ?? '',
        weights: (body.match(/font-weight:\s*([^;}]+)/)?.[1] ?? '')
          .trim()
          .split(/\s+/)
          .filter(Boolean)
          .map((value) => Number(value))
          .reduce<[number, number]>(([lo, hi], v) => [Math.min(lo, v), Math.max(hi, v)], [9999, 0]),
        ranges: (body.match(/unicode-range:\s*([^;}]+)/)?.[1] ?? '')
          .split(',')
          .filter(Boolean)
          .map((part) => part.trim().replace(/^U\+/i, '').split('-').map((hex) => Number.parseInt(hex, 16)))
          .map(([lo, hi = lo]) => [lo, hi] as [number, number]),
      };
    });
}

// How far the closest webfont face is from the weight a run asked for, for one
// code point. Infinity means nothing in that family covers the glyph at all and
// the browser is on its system fallback. Comparing the two sides rather than
// presence alone is what makes the audit catch a subset that survives only in the
// bold cut: a run at 600 used to reach the 700 face, and after a bad prune it would
// silently start reaching 400.
const weightGap = (faces: ReturnType<typeof parseFaces>, key: string, cp: number) => {
  const [family, weight] = key.split('@');
  const requested = Number(weight);
  let gap = Infinity;
  for (const face of faces) {
    if (face.family !== family) continue;
    if (face.ranges.length && !face.ranges.some(([lo, hi]) => cp >= lo && cp <= hi)) continue;
    const [lo, hi] = face.weights;
    gap = Math.min(gap, Math.abs(Math.min(Math.max(requested, lo), hi) - requested));
  }
  return gap;
};

async function installPhaseRecorder(page: Page) {
  await page.evaluate(() => {
    window.__pcPhases = [];
    window.__pcStop = false;
    const record = () => {
      if (window.__pcStop) return;
      const overlay = document.querySelector('.tr-overlay');
      const phase = overlay?.getAttribute('data-phase') ?? 'none';
      const traces = window.__pcPhases ?? [];
      const last = traces[traces.length - 1];
      if (!last || last.phase !== phase) {
        traces.push({ phase, type: overlay?.getAttribute('data-transition') ?? null, at: Math.round(performance.now()) });
      }
      requestAnimationFrame(record);
    };
    requestAnimationFrame(record);
  });
}

async function runMenuTransition(page: Page, path: string) {
  await installPhaseRecorder(page);
  await page.locator(`.menu-item[href="${path}"]`).click();
  await page.waitForFunction(
    () => (window.__pcPhases ?? []).some((entry) => entry.phase === 'revealing'),
    null,
    { timeout: 10_000 },
  );
  await expect(page.locator('.tr-overlay')).toHaveCount(0, { timeout: 10_000 });
  await expect(page).toHaveURL(new RegExp(`${path.replace('/', '\\/')}$`));
}

test('home menu covers, reveals and leaves no overlay', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/');
  await expect(page.locator('.menu-item')).toHaveCount(6);
  await page.waitForTimeout(MENU_WAIT);

  const fits = await page.evaluate(() => document.documentElement.scrollWidth === window.innerWidth);
  expect(fits).toBe(true);

  await runMenuTransition(page, '/gallery');
  await expect(page.locator('.tr-overlay')).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});

test('rapid menu clicks settle on one route with no stuck overlay', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(MENU_WAIT);

  await page.locator('.menu-item[href="/characters"]').click();
  await page.waitForTimeout(140);
  await page.locator('.menu-item[href="/gallery"]').click({ force: true }).catch(() => {});

  await expect(page.locator('.tr-overlay')).toHaveCount(0, { timeout: 12_000 });
  await page.waitForTimeout(1200);
  await expect(page.locator('.tr-overlay')).toHaveCount(0);
  const route = new URL(page.url()).pathname;
  expect(['/characters', '/gallery']).toContain(route);
});

test('lightbox advances, closes with Escape and restores focus', async ({ page }) => {
  await page.goto('/gallery');
  await page.waitForTimeout(MENU_WAIT);

  await page.locator('.gallery-tile').first().click();
  await expect(page.locator('.lightbox')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(250);
  await page.keyboard.press('Escape');
  await expect(page.locator('.lightbox')).toHaveCount(0, { timeout: 3000 });
  await expect(page.locator('.gallery-tile').first()).toBeFocused();
});

test('theme preset applies instantly and survives reload', async ({ page }) => {
  await page.goto('/settings');
  await page.waitForTimeout(MENU_WAIT);

  await page.locator('.preset-card', { hasText: 'PHANTOM TEAL' }).click();
  await expect
    .poll(() =>
      page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue('--c-primary').trim().toLowerCase(),
      ),
    )
    .toBe('#00b9a6');

  await page.reload();
  await page.waitForTimeout(1600);
  const persisted = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--c-primary').trim().toLowerCase(),
  );
  expect(persisted).toBe('#00b9a6');
  const stored = await page.evaluate(() => localStorage.getItem('phantom-cut:config:v1'));
  expect(stored).toContain('PHANTOM TEAL');
});

test('sns transition is selectable and plays its phone cover', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/settings');
  await page.waitForTimeout(MENU_WAIT);
  await page.getByRole('tab', { name: /MOTION/ }).click();

  const card = page.locator('.transition-card', { hasText: 'SNS MESSAGE' });
  await card.click();
  await expect(card).toHaveAttribute('data-active', 'true');

  await page.locator('.settings-preview__btn').click();
  await expect(page.locator('.tr-overlay[data-transition="sns"]')).toHaveCount(1, { timeout: 4000 });
  await expect(page.locator('.tr-sns__word')).toHaveText('OPEN');
  await expect(page.locator('.tr-sns__phone')).toHaveAttribute('src', /sns-phone/);
  await expect(page.locator('.tr-overlay')).toHaveCount(0, { timeout: 10_000 });
  await expect(page).toHaveURL(/\/$/);
  expect(pageErrors).toEqual([]);
});

test('saved legacy menu transitions migrate to the effect pack and persist', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(1200);

  const seeded = await page.evaluate(() => {
    const raw = localStorage.getItem('phantom-cut:config:v1');
    if (!raw) return false;
    const config = JSON.parse(raw);
    const menu = config.content?.menu ?? [];
    const legacy: Record<string, string> = {
      about: 'diagonal',
      characters: 'diagonal',
      projects: 'impact',
      settings: 'shatter',
    };
    for (const item of menu) {
      if (legacy[item.id]) item.transition = legacy[item.id];
    }
    localStorage.setItem('phantom-cut:config:v1', JSON.stringify(config));
    localStorage.removeItem('phantom-cut:menu-rev');
    return true;
  });
  expect(seeded).toBe(true);

  await page.reload();
  await page.waitForTimeout(MENU_WAIT);
  await page.locator('.menu-item[href="/about"]').click();
  await expect(page.locator('.tr-overlay[data-transition="sns"]')).toHaveCount(1, { timeout: 4000 });
  await expect(page.locator('.tr-overlay')).toHaveCount(0, { timeout: 10_000 });
  await page.waitForTimeout(400);

  const persisted = await page.evaluate(() => {
    const raw = localStorage.getItem('phantom-cut:config:v1');
    const config = JSON.parse(raw ?? '{}');
    const menu = config.content?.menu ?? [];
    return Object.fromEntries(menu.map((item: { id: string; transition: string }) => [item.id, item.transition]));
  });
  expect(persisted).toMatchObject({
    about: 'sns',
    characters: 'crowd',
    projects: 'slide',
    settings: 'think',
  });
});

const EFFECTS: Array<[string, string]> = [
  ['impact', '.tr-impact__word'],
  ['shatter', '.tr-shatter__word'],
  ['diagonal', '.tr-diagonal__word'],
  ['sns', '.tr-sns__word'],
  ['crowd', '.tr-crowd__rail'],
  ['walk', '.tr-walk__figure'],
  ['think', '.tr-think__copy'],
  ['curtain', '.tr-curtain__drape'],
  ['ripple', '.tr-ripple__ring'],
  ['slide', '.tr-slide__panel'],
  ['redcut', '.tr-redcut__blade'],
  ['bleed', '.tr-bleed__ring'],
  ['battle', '.tr-battle__diamond'],
];

test('every transition in the effect pack can be selected and played', async ({ page }) => {
  test.setTimeout(240_000);
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/settings');
  await page.waitForTimeout(MENU_WAIT);

  for (const [type, marker] of EFFECTS) {
    await page.getByRole('tab', { name: /MOTION/ }).click();
    const card = page.locator(`.transition-card[data-type="${type}"]`);
    await card.scrollIntoViewIfNeeded();
    await card.click();
    await expect(card).toHaveAttribute('data-active', 'true');

    await page.locator('.settings-preview__btn').click();
    const overlay = page.locator(`.tr-overlay[data-transition="${type}"]`);
    await expect(overlay).toHaveCount(1, { timeout: 5000 });
    await expect(overlay.locator(marker).first()).toHaveCount(1, { timeout: 5000 });
    await expect(page.locator('.tr-overlay')).toHaveCount(0, { timeout: 12_000 });
    await expect(page).toHaveURL(/\/$/, { timeout: 8000 });

    if (type !== 'battle') {
      await page.goto('/settings');
      await page.waitForTimeout(1800);
    }
  }
  expect(pageErrors).toEqual([]);
});

test('mobile viewport stays inside the page and navigates', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.waitForTimeout(MENU_WAIT);

  const sizes = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(sizes.scrollWidth).toBe(sizes.innerWidth);

  await runMenuTransition(page, '/characters');
  await expect(page.locator('.tr-overlay')).toHaveCount(0);
});

// Static contract: every transition type must own exactly one audio cue.
test('each transition type has its own audio cue', () => {
  const read = (path: string) =>
    readFileSync(join(process.cwd(), 'src', path), 'utf8').replace(/\r/g, '');
  const types = [...read('themes/themeTypes.ts').matchAll(/^  \| '([a-z]+)';?$/gm)].map((m) => m[1]);
  const block = read('transitions/transitionCue.ts').match(/TRANSITION_CUE[^}]*}/s)?.[0] ?? '';
  const cues = [...block.matchAll(/^\s+(\w+): '([a-z]+)',$/gm)].map((m) => [m[1], m[2]]);

  expect(types).toHaveLength(13);
  expect(cues.map(([t]) => t).sort()).toEqual([...types].sort());
  expect(new Set(cues.map(([, c]) => c)).size).toBe(13);
});

// The route only changes on pointer-up, so without a press state the row sat
// perfectly still during the one interaction step the user actually performs.
test('pressing the active menu row travels further than its hover rest and fills the arrow', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(MENU_WAIT);

  const row = page.locator('.menu-item[data-active="true"]').first();
  const box = await row.boundingBox();
  expect(box).not.toBeNull();

  const read = () =>
    row.evaluate((node) => {
      const labelStyle = getComputedStyle(node.querySelector('.menu-item__label'));
      return {
        pressed: node.matches(':active'),
        travel: new DOMMatrixReadOnly(labelStyle.transform).m41,
        pressEase: labelStyle.transitionDuration,
        arrowFill: getComputedStyle(node.querySelector('.menu-item__arrow')).backgroundColor,
      };
    });

  const rest = await read();
  await page.mouse.move(box!.x + box!.width * 0.4, box!.y + box!.height * 0.5);
  await page.waitForTimeout(600);
  await page.mouse.down();
  // Poll for the press shift rather than guessing a wait. The tween is 0.1s, but a
  // loaded machine can hold the first style resolution past any fixed timeout, and
  // sampling too early reads the row still sitting at its rest transform.
  let down = await read();
  for (let i = 0; i < 40 && down.travel - rest.travel < 10; i += 1) {
    await page.waitForTimeout(50);
    down = await read();
  }
  await page.mouse.up();

  expect(rest.pressed).toBe(false);
  expect(down.pressed).toBe(true);
  expect(down.travel - rest.travel).toBeGreaterThanOrEqual(10);
  expect(down.pressEase).toBe('0.1s');
  expect(down.arrowFill).not.toBe(rest.arrowFill);
});

// The hint on the menu head advertises "↵ CUT", but :active never fires for a
// keypress, so the keyboard path was the one way to take a row with no feedback.
test('activating a row from the keyboard presses it the same way pointer-down does', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(MENU_WAIT);

  const row = page.locator('.menu-item').first();
  await row.focus();
  await page.waitForTimeout(600);

  const read = () =>
    row.evaluate((node) => {
      const style = getComputedStyle(node.querySelector('.menu-item__label'));
      return {
        press: node.dataset.press ?? null,
        travel: new DOMMatrixReadOnly(style.transform).m41,
        pressEase: style.transitionDuration,
        arrowFill: getComputedStyle(node.querySelector('.menu-item__arrow')).backgroundColor,
      };
    });

  const rest = await read();
  await page.keyboard.down('Enter');
  // Same polling reason as the pointer test above.
  let down = await read();
  for (let i = 0; i < 40 && down.travel - rest.travel < 10; i += 1) {
    await page.waitForTimeout(50);
    down = await read();
  }
  await page.keyboard.up('Enter');
  await page.waitForTimeout(900);
  const released = await read();

  // Row 0 points at the route we are already on, so Enter shakes instead of
  // navigating and the whole press/release cycle stays observable on one page.
  expect(rest.press).toBeNull();
  expect(down.press).toBe('true');
  expect(down.travel - rest.travel).toBeGreaterThanOrEqual(10);
  expect(down.pressEase).toBe('0.1s');
  expect(down.arrowFill).not.toBe(rest.arrowFill);
  expect(released.press).toBeNull();
  expect(released.pressEase).not.toBe('0.1s');
  expect(released.travel).toBeCloseTo(rest.travel, 1);
});

// Every other transition assertion goes through the menu. The Back button is a
// POP, so it reaches the blocker with no pending intent: the type falls back to
// the theme default and the source rect to defaultSourceRect(). Nothing else in
// the suite covers that branch, and a POP that skipped the blocker would reload
// the document instead -- which this test would catch as a lost execution context.
test('the browser back button rides the same transition as a menu click', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(MENU_WAIT);
  await page.locator('.menu-item[href="/gallery"]').click();
  await expect(page).toHaveURL(/\/gallery$/, { timeout: 10_000 });
  await expect(page.locator('.tr-overlay')).toHaveCount(0, { timeout: 10_000 });
  await page.waitForTimeout(900);

  await installPhaseRecorder(page);
  await page.goBack({ waitUntil: 'commit' });
  await page.waitForFunction(
    () => (window.__pcPhases ?? []).some((entry) => entry.phase === 'revealing' && entry.type),
    null,
    { timeout: 10_000 },
  );
  await expect(page.locator('.tr-overlay')).toHaveCount(0, { timeout: 10_000 });
  await expect(page).toHaveURL(/\/$/);

  const phases = await page.evaluate(() => (window.__pcPhases ?? []).map((entry) => entry.phase));
  // The recorder's first frame can land after the blocker has already covered, so
  // only the ordered non-empty phases are stable; the trailing one proves the
  // overlay came off rather than the run being cut short.
  expect(phases.filter((phase) => phase !== 'none')).toEqual(['covering', 'covered', 'revealing']);
  expect(phases.at(-1)).toBe('none');
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  // Turning the curtain's choreography off used to turn its font gate off with it,
  // so the home title swapped from the fallback face to the display face in full
  // view. Ink width of the title's own text node is the direct signal: the element
  // box is pinned by layout and never moves.
  test('the boot curtain still waits for the display face before it lifts', async ({ page }) => {
    await page.addInitScript(() => {
      window.__pcInk = [];
      const record = () => {
        const line = document.querySelector('.home__title-line');
        const text = line?.firstChild;
        if (line && text && text.nodeType === 3) {
          const range = document.createRange();
          range.selectNodeContents(text);
          window.__pcInk.push([
            Math.round(performance.now()),
            Number(range.getBoundingClientRect().width.toFixed(2)),
            document.querySelector('.boot-screen') ? 1 : 0,
          ]);
        }
        requestAnimationFrame(record);
      };
      requestAnimationFrame(record);
    });
    await page.route('**/*woff*', (route) => {
      setTimeout(() => void route.continue(), 1800);
    });
    await page.goto('/');
    await page.waitForTimeout(4500);

    const samples = await page.evaluate(() => window.__pcInk ?? []);
    const widths = samples.map(([, width]) => width);
    const afterLift = samples.filter(([, , up]) => up === 0).map(([, width]) => width);

    // Non-vacuous: the fallback really was on screen at some point during the run.
    expect(Math.max(...widths) - Math.min(...widths)).toBeGreaterThan(40);
    expect(afterLift.length).toBeGreaterThan(10);
    expect(Math.max(...afterLift) - Math.min(...afterLift)).toBeLessThanOrEqual(0.5);
  });

  // framer-motion defaults its own reducedMotion to "never" and writes transforms
  // from rAF, so the base.css reduce block never reached the index panel, the
  // lightbox or a modal. Differential on one build: the same panel must sweep when
  // motion is allowed and arrive in a single hop when it is not.
  test('reduced motion makes the index panel arrive instead of travel', async ({ browser }) => {
    const trajectory = async (mode: 'reduce' | 'no-preference') => {
      const context = await browser.newContext({ reducedMotion: mode, viewport: { width: 1440, height: 900 } });
      const page = await context.newPage();
      await page.addInitScript(recordTrajectory);
      await page.goto('/');
      await page.waitForSelector('.boot-screen', { state: 'detached', timeout: 15_000 });
      await page.waitForTimeout(500);
      await page.keyboard.press('m');
      await page.waitForTimeout(1600);
      const traj = await page.evaluate(() => window.__pcTraj ?? {});
      await context.close();
      return { panel: traj['.index-panel'] ?? [], row: traj['.index-list__item'] ?? [] };
    };

    const moving = await trajectory('no-preference');
    const still = await trajectory('reduce');

    /* Three distinct positions is the sweep; two is a jump. `> 3` was the first cut at this and it
       is a coin flip on a loaded machine -- the recorder only counts a frame whose transform
       actually changed, and a 240ms panel sweep can fit in three sampled frames (`56-panel-flake1.log`
       red, the same test green twice on the same tree). The floor is where a jump cannot reach, and
       the pairing says which arm is which. */
    expect(moving.panel.length).toBeGreaterThanOrEqual(3);
    expect(moving.panel.length).toBeGreaterThan(still.panel.length);
    expect(still.panel.length).toBeLessThanOrEqual(2);
    // The off-screen start is kept: this is a jump to the result, not a panel that
    // was never asked to move in the first place.
    expect(still.panel[0][1]).toBeGreaterThan(300);
    expect(still.panel.at(-1)?.[1]).toBe(0);
    expect(still.panel.at(-1)?.[2]).toBe(0);
    // Opacity is not a positional key, so the fade is what reduced motion keeps.
    expect(still.row.length).toBeLessThanOrEqual(2);
    expect(still.row.some(([, , , opacity]) => Number(opacity) < 1)).toBe(true);
  });
});

// The three @fontsource stylesheets main.tsx used to import declare every subset
// the two families ship: 365 @font-face rules, each with a woff fallback, all of
// them parsed before first paint. src/styles/fonts-critical.css and fonts.css are
// generated from a census of the glyphs this app can actually paint, split along the
// boot curtain. The budget is the point of the change; the coverage check is the safety
// net, because a subset dropped for a glyph that really does paint does not error -- it
// renders that word in the system font. Both halves are read here: the audit is about
// what the app can paint, which does not care which sheet a declaration rides.
test('the subsetted font CSS costs less and loses no glyph the app paints', async ({ page }) => {
  test.setTimeout(180_000);

  const read = (path: string) => readFileSync(path, 'utf8').replace(/\r/g, '');
  const generatedPaths = [join(process.cwd(), 'src', 'styles', 'fonts-critical.css'), join(process.cwd(), 'src', 'styles', 'fonts.css')];
  const pruned = generatedPaths.flatMap((path) => parseFaces(read(path)));
  const full = ['@fontsource/dela-gothic-one/400.css', '@fontsource/zen-kaku-gothic-new/400.css', '@fontsource/zen-kaku-gothic-new/700.css']
    .flatMap((file) => parseFaces(read(join(process.cwd(), 'node_modules', file))));

  expect(read(join(process.cwd(), 'src', 'main.tsx'))).not.toMatch(/@fontsource\/[a-z-]+\/\d+\.css/);
  expect(pruned.length).toBeLessThan(full.length);
  expect(pruned.length).toBeLessThanOrEqual(240);
  for (const path of generatedPaths) expect(read(path)).not.toContain("format('woff')");
  for (const face of pruned) expect(existsSync(resolve(process.cwd(), 'src/styles', face.woff2))).toBe(true);
  // The three faces preloaded in index.html have to be declared by the sheet that
  // blocks, not merely somewhere in the census: a preload whose declaration is still
  // in flight is a font the document cannot ask for yet.
  const critical = parseFaces(read(generatedPaths[0]));
  for (const firstPaint of [
    'dela-gothic-one-latin-400-normal',
    'zen-kaku-gothic-new-latin-400-normal',
    'zen-kaku-gothic-new-latin-700-normal',
  ]) {
    expect(critical.some((face) => face.woff2.includes(firstPaint))).toBe(true);
  }

  // Every code point the running app asks a webfont family to paint, keyed by
  // family and requested weight. A run is charged to each webfont family in its
  // computed stack, because the browser walks that stack per glyph: the display
  // face may win a kanji just as it wins a letter.
  const painted = async () =>
    page.evaluate(() => {
      const WEBFONTS = ['Dela Gothic One', 'Zen Kaku Gothic New'];
      const groups: Record<string, string> = {};
      const charge = (stack: string, weight: string, text: string | null | undefined) => {
        if (!text) return;
        for (const family of WEBFONTS) if (stack.includes(family)) groups[`${family}@${weight}`] = (groups[`${family}@${weight}`] ?? '') + text;
      };
      const walk = () => {
        const node = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT);
        for (let n = node.nextNode(); n; n = node.nextNode()) {
          const host = (n as Text).parentElement;
          if (!host || host.closest('style, script') || !n.nodeValue?.trim()) continue;
          const style = getComputedStyle(host);
          charge(style.fontFamily, style.fontWeight, n.nodeValue);
        }
        for (const el of document.querySelectorAll('input, textarea')) {
          const style = getComputedStyle(el);
          charge(style.fontFamily, style.fontWeight, el.value);
          charge(style.fontFamily, style.fontWeight, el.placeholder);
        }
        for (const el of document.querySelectorAll('[aria-label], [title], [alt], [data-label]')) {
          const style = getComputedStyle(el);
          for (const attr of ['aria-label', 'title', 'alt', 'data-label']) {
            charge(style.fontFamily, style.fontWeight, el.getAttribute(attr));
          }
        }
        // Decorative glyphs live in CSS content:, not in the DOM: the 幕 curtain
        // sigil and the ticker diamond are painted this way and would otherwise be
        // invisible to the audit.
        for (const el of document.querySelectorAll('*')) {
          for (const edge of ['::before', '::after']) {
            const style = getComputedStyle(el, edge);
            const content = style.content;
            if (!content || content === 'none' || content === 'normal') continue;
            const text = content.replace(/^"|"$/g, '');
            if (text) charge(style.fontFamily, style.fontWeight, text);
          }
        }
      };
      walk();
      return groups;
    });

  const glyphs: Record<string, string> = {};
  const absorb = (groups: Record<string, string>) => {
    for (const [key, text] of Object.entries(groups)) glyphs[key] = (glyphs[key] ?? '') + text;
  };

  for (const route of ['/', '/characters', '/gallery', '/projects', '/about', '/settings']) {
    await page.goto(route);
    await page.waitForTimeout(1600);
    absorb(await painted());

    if (route === '/') {
      await page.keyboard.press('m');
      await page.waitForTimeout(900);
      absorb(await painted());
      await page.keyboard.press('m');
      await page.waitForTimeout(500);
      // Grab the transition cover while it is on screen: its art words are the
      // largest glyphs in the design and exist nowhere in the static DOM.
      await page.locator('.menu-item[href="/characters"]').click();
      for (let attempt = 0; attempt < 12; attempt += 1) {
        if (await page.locator('.tr-overlay').count()) {
          absorb(await painted());
          break;
        }
        await page.waitForTimeout(80);
      }
      await expect(page.locator('.tr-overlay')).toHaveCount(0, { timeout: 12_000 });
      await page.goto('/');
      await page.waitForTimeout(1200);
    }
    if (route === '/gallery') {
      await page.locator('.gallery-tile').first().click();
      await page.waitForTimeout(700);
      absorb(await painted());
      await page.keyboard.press('Escape');
      await page.waitForTimeout(400);
    }
    if (route === '/projects') {
      await page.locator('.project-feature__actions .btn--primary').click();
      await page.waitForTimeout(700);
      absorb(await painted());
      await page.keyboard.press('Escape');
      await page.waitForTimeout(400);
    }
  }

  const audit = Object.entries(glyphs).map(([key, text]) => `${key}=${new Set(text).size}`);
  console.log(`font audit: ${pruned.length}/${full.length} faces kept, painted glyphs ${audit.join(' ')}`);

  const lost: string[] = [];
  for (const [key, text] of Object.entries(glyphs)) {
    for (const char of new Set(text)) {
      const cp = char.codePointAt(0) ?? 0;
      const before = weightGap(full, key, cp);
      const after = weightGap(pruned, key, cp);
      if (after > before) {
        lost.push(`${key} U+${cp.toString(16).toUpperCase()} "${char}" weight gap ${before} -> ${after}`);
      }
    }
  }
  expect(lost, `harvested ${JSON.stringify(Object.entries(glyphs).map(([k, v]) => `${k}:${new Set(v).size}`))}`).toEqual([]);
  expect(Object.keys(glyphs).length).toBeGreaterThanOrEqual(2);
  expect([...new Set(Object.values(glyphs).join(''))].length).toBeGreaterThan(150);
});

/* Route pages are separate chunks now, which opens exactly one way to break the
   handoff: proceed() fires, React suspends on the chunk that has not arrived, and
   the effect that starts the reveal sees the new pathname while the old page has
   already unmounted -- the cover lifts onto a hole. So the cover waits for the
   module. This test stalls that module and asserts the reveal only starts once it
   has landed. The stall has to be armed before the boot curtain lifts, because the
   curtain warms every route: clicking a chunk that is already resident would make
   this pass without ever exercising the gate. */
test('the cover waits for a cold route chunk instead of revealing past it', async ({ page }) => {
  test.setTimeout(90_000);

  // Splitting is only real if nothing imports a page eagerly.
  const routerSource = readFileSync(join(process.cwd(), 'src', 'app', 'router.tsx'), 'utf8').replace(/\r/g, '');
  expect(routerSource).not.toMatch(/from '\.\.\/pages\//);
  const chunkSource = readFileSync(join(process.cwd(), 'src', 'app', 'routeChunks.tsx'), 'utf8').replace(/\r/g, '');
  expect(chunkSource).toMatch(/import\('\.\.\/pages\/SettingsPage'\)/);

  const STALL_MS = 2600;
  await page.route('**/src/pages/SettingsPage.tsx*', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, STALL_MS));
    await route.continue();
  });
  // Resolves the moment the browser actually asks for the chunk, warm or cold.
  const requested = new Promise<void>((resolve) => {
    page.on('request', (request) => {
      if (request.url().includes('SettingsPage.tsx')) resolve();
    });
  });

  await page.goto('/');
  await page.waitForSelector('#home-title');
  /* Item 18 took the idle warm away, so pointing at the row is now what puts the request on
     the wire -- and the stall below keeps it there. Hovering first is the honest cold path:
     a visitor whose pointer arrives a beat before their click is exactly the case where the
     chunk starts early and still has not landed by the time the cover is down. */
  await page.locator('.menu-item[href="/settings"]').hover();
  await requested;

  await page.evaluate(() => {
    window.__pcRouteSamples = [];
    window.__pcRouteStop = false;
    const sample = () => {
      if (window.__pcRouteStop) return;
      const overlay = document.querySelector('.tr-overlay');
      window.__pcRouteSamples.push({
        at: Math.round(performance.now()),
        phase: overlay?.getAttribute('data-phase') ?? 'none',
        home: !!document.querySelector('#home-title'),
        settings: !!document.querySelector('.settings-preview__btn'),
      });
      window.setTimeout(sample, 20);
    };
    void window.setTimeout(sample, 0);
  });

  await page.locator('.menu-item[href="/settings"]').click();
  await page.waitForFunction(() => (window.__pcRouteSamples ?? []).some((entry) => entry.phase === 'revealing'), null, {
    timeout: 20_000,
  });
  await expect(page.locator('.tr-overlay')).toHaveCount(0, { timeout: 10_000 });

  const frames = await page.evaluate(() => {
    window.__pcRouteStop = true;
    return {
      samples: window.__pcRouteSamples,
      // Resource Timing is on the same clock as performance.now() above.
      chunkLanded: Math.max(
        0,
        ...performance.getEntriesByType('resource').filter((e) => e.name.includes('SettingsPage')).map((e) => e.responseEnd),
      ),
    };
  });
  const samples = frames.samples ?? [];
  const revealing = samples.filter((entry) => entry.phase === 'revealing');
  const covered = samples.filter((entry) => entry.phase === 'covered');
  const firstReveal = revealing[0];
  const coverDownAt = covered[0]?.at ?? 0;

  // Every revealed frame must already show the settings page -- not home, not a hole.
  const holes = revealing.filter((entry) => !entry.settings);
  expect(holes, `first reveal at ${firstReveal?.at}ms, ${JSON.stringify(samples.slice(-6))}`).toEqual([]);
  // The premise: the cover was already fully down while the chunk was still in flight.
  expect(
    frames.chunkLanded,
    `chunk landed at ${Math.round(frames.chunkLanded)}ms, cover closed at ${coverDownAt}ms, ${covered.length} covered frames`,
  ).toBeGreaterThan(coverDownAt);
  // The gate: no reveal frame predates the module.
  expect(firstReveal?.at ?? 0, `chunk landed at ${Math.round(frames.chunkLanded)}ms`).toBeGreaterThanOrEqual(
    Math.round(frames.chunkLanded),
  );
  // And the hold is long enough to see: the cover sat on the wait, not on the animation.
  expect(covered.length * 20).toBeGreaterThanOrEqual(300);
  expect(revealing.length).toBeGreaterThan(0);
  // The old page never came back during the handoff.
  expect(revealing.some((entry) => entry.home)).toBe(false);
});

/* The boot sheet is the one stylesheet a cold visit to / has to parse before it can
   paint, so everything home never matches lives under styles/route/ instead, split a
   second time as well: common.css, which all six inner modules import, plus one sheet
   per route that only that route's module imports. They ship as async stylesheets of
   the route chunks, fetched under the cover by the same gate that keeps a cold chunk
   from revealing onto a hole.
   Both ways this regresses are silent: a route sheet drifting back into index.css
   costs every visitor the parse of its bytes and the site still looks perfect, and a
   page module that loses its import renders an unstyled inner route that only a
   computed style notices. So the sheet graph, the live rule set of home, the computed
   style of each inner route and the bytes in dist are all pinned here, and item 20
   pins the split inside the route half. */
/** index.css's own six imports, in load order. fonts-critical.css rides ahead of it. The two cover
    sheets left this list in round 66 -- see COVER_SHEETS, which is where they live now. */
const BOOT_SHEETS = [
  'tokens.css',
  'base.css',
  'layout.css',
  'effects.css',
  'home.css',
  'responsive-entry.css',
];
/** The cover CSS, injected by src/transitions/transitionSheet.ts and awaited by the covered beat. */
const COVER_SHEETS = ['transitions.css', 'transitions-effects.css'];
const ROUTE_DIR = 'src/styles/route';
const COMMON_SHEET = 'common.css';
/** One per inner route; the module that pulls each in is in SHEET_OF_PAGE. */
const EXCLUSIVE_SHEETS = [
  'characters.css',
  'gallery.css',
  'projects.css',
  'about.css',
  'settings.css',
  'notfound.css',
];
const SHEET_OF_PAGE: Record<string, string | null> = {
  'CharactersPage.tsx': 'characters.css',
  'GalleryPage.tsx': 'gallery.css',
  'ProjectsPage.tsx': 'projects.css',
  'AboutPage.tsx': 'about.css',
  'SettingsPage.tsx': 'settings.css',
  'NotFoundPage.tsx': 'notfound.css',
  'HomePage.tsx': null,
};
/** The dist asset prefixes of the two halves of the route CSS. */
const COMMON_CHUNK = 'PageFooter';
const EXCLUSIVE_CHUNKS: Record<string, string> = {
  '/characters': 'CharactersPage',
  '/gallery': 'GalleryPage',
  '/projects': 'ProjectsPage',
  '/about': 'AboutPage',
  '/settings': 'SettingsPage',
  '/no-such-route': 'NotFoundPage',
};
/** Class names that exist only in those sheets -- one or more per route. */
const ROUTE_MARKERS = [
  'masthead__bar',
  'page-footer__row',
  'cast-collab',
  'gallery-tile',
  'project-feature',
  'about-band',
  'settings-panel',
  'menu-editor',
  'library-row',
  'upload-drop',
  'notfound__strips',
  'settings-preview__btn',
];
/** The layout each route paints with, straight out of its own sheet. */
const ROUTED = [
  { path: '/characters', selector: '.cast-collab', property: 'display', value: 'grid' },
  { path: '/gallery', selector: '.gallery-tile', property: 'position', value: 'relative' },
  { path: '/projects', selector: '.project-feature', property: 'display', value: 'grid' },
  { path: '/about', selector: '.about-band', property: 'display', value: 'grid' },
  { path: '/settings', selector: '.settings-panel', property: 'position', value: 'relative' },
  { path: '/no-such-route', selector: '.notfound__strips', property: 'position', value: 'absolute' },
] as const;
/** path -> the exclusive sheet only that route imports, and the element that proves it arrived. */
const SHEET_OF_ROUTE: Record<string, string> = {
  '/characters': 'characters.css',
  '/gallery': 'gallery.css',
  '/projects': 'projects.css',
  '/about': 'about.css',
  '/settings': 'settings.css',
  '/no-such-route': 'notfound.css',
};
const ROUTE_PROBE = Object.fromEntries(ROUTED.map((route) => [route.path, route.selector])) as Record<
  string,
  string
>;

/** Every selector a stylesheet declares, with @media and @supports unwrapped. */
function declaredSelectors(css: string): string[] {
  const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const selectors: string[] = [];
  // 'at' = a grouping at-rule whose children are rules; 'skip' = a block whose
  // children are declarations or keyframe steps, so nothing in it is a selector.
  const frames: Array<'at' | 'skip'> = [];
  let buffer = '';
  for (const char of stripped) {
    if (char === '{') {
      const prelude = buffer.trim();
      buffer = '';
      if (prelude.startsWith('@')) frames.push(/@(font-face|keyframes)/i.test(prelude) ? 'skip' : 'at');
      else if (frames.includes('skip')) frames.push('skip');
      else selectors.push(...prelude.split(',').map((part) => part.replace(/\s+/g, ' ').trim()).filter(Boolean));
      continue;
    }
    if (char === '}') {
      frames.pop();
      buffer = '';
      continue;
    }
    // A semicolon closes a declaration, so whatever follows cannot be part of a prelude.
    if (char === ';') {
      buffer = '';
      continue;
    }
    buffer += char;
  }
  return selectors;
}

/** The selectors a loaded document has parsed, dev <style> tags and dist links alike. */
function declaredInPage(page: Page) {
  return page.evaluate(() => {
    const out: string[] = [];
    const walk = (rules: CSSRuleList) => {
      for (const rule of Array.from(rules)) {
        if ('selectorText' in rule) out.push((rule as CSSStyleRule).selectorText);
        else if ('cssRules' in rule) walk((rule as CSSGroupingRule).cssRules);
      }
    };
    for (const sheet of Array.from(document.styleSheets)) {
      try {
        if (sheet.cssRules) walk(sheet.cssRules);
      } catch {
        // A cross-origin sheet would throw here; this app serves everything same-origin.
      }
    }
    return out;
  });
}

test('no route sheet reaches the boot graph', async ({ page }) => {
  test.setTimeout(150_000);

  const read = (path: string) => readFileSync(join(process.cwd(), ...path.split('/')), 'utf8').replace(/\r/g, '');
  const importsOf = (source: string) =>
    [...source.matchAll(/@import\s+['"]([^'"]+)['"]/g)].map((match) => match[1].split('/').pop()!);
  const cssModulesOf = (source: string) =>
    [...source.matchAll(/import\s+['"]([^'"]+\.css)['"]/g)].map((match) => match[1].split('/').pop()!);

  /* The whole boot graph, pinned as an exact list rather than as a ban on four names:
     the regression is a route sheet re-attaching itself here, and it could do that
     under the route.css name, under a new file, or through a nested @import. Nothing
     in the boot graph nests, so these three lines close every one of those doors. */
  expect(cssModulesOf(read('src/main.tsx'))).toEqual(['fonts-critical.css', 'index.css']);
  const bootSheets = importsOf(read('src/index.css'));
  expect(bootSheets).toEqual(BOOT_SHEETS);
  for (const sheet of [...bootSheets, ...COVER_SHEETS, 'fonts.css', 'fonts-critical.css'])
    expect(importsOf(read(`src/styles/${sheet}`)), sheet).toEqual([]);

  /* Which module asks for which deferred sheet, pinned by the import form: `?url` is the only way
     to get a CSS file's URL without putting its bytes in the graph that imports it, so the list of
     `?url` imports is exactly the list of sheets this app loads after the first pixel. Losing the
     cover pair from transitionSheet.ts is a silent 53.96 kB back into the blocking sheet, and
     gaining it in index.css is the same -- either way this line is where the argument gets made. */
  const deferredOf = (source: string) =>
    [...source.matchAll(/from\s+['"]([^'"]+\.css)\?url['"]/g)].map((match) => match[1].split('/').pop()!);
  expect(deferredOf(read('src/transitions/transitionSheet.ts'))).toEqual(COVER_SHEETS);
  expect(deferredOf(read('src/components/layout/BootScreen.tsx'))).toEqual(['fonts.css']);

  /* The route half is a flat set of seven files. Nothing under styles/route/ may nest an
     @import, because a nested import is how a sheet that home must not parse gets dragged
     in behind a page module that looks like it only pulled its own two. */
  const routeDir = join(process.cwd(), ...ROUTE_DIR.split('/'));
  expect(readdirSync(routeDir).sort()).toEqual([COMMON_SHEET, ...EXCLUSIVE_SHEETS].sort());
  for (const sheet of [COMMON_SHEET, ...EXCLUSIVE_SHEETS]) {
    expect(importsOf(read(`${ROUTE_DIR}/${sheet}`)), sheet).toEqual([]);
  }

  /* Every inner module imports the common half and exactly its own exclusive sheet, in
     that order -- the order is load-bearing, see item 20 -- and home imports neither, which
     is the whole point of the split, so a stray import there is what this catches. */
  const pagesDir = join(process.cwd(), 'src', 'pages');
  const pageFiles = readdirSync(pagesDir).filter((file) => file.endsWith('.tsx'));
  expect(pageFiles.length).toBeGreaterThanOrEqual(6);
  for (const file of pageFiles) {
    expect(cssModulesOf(readFileSync(join(pagesDir, file), 'utf8')), file).toEqual(
      SHEET_OF_PAGE[file] ? [COMMON_SHEET, SHEET_OF_PAGE[file]!] : [],
    );
  }

  /* responsive-entry.css loads ahead of every route sheet, so an exclusive sheet that
     re-declares one of its selectors would win every tie that selector used to win by order
     alone -- and only one of six routes loads it, which is how a home element ends up styled by
     where the visitor has been. common.css is allowed to overlap: it is the shared half, loaded by
     every inner route in the same order, so the boot sheet still wins there exactly as it did while
     the route half was one file. `.menu-item__arrow` is the case that made this a rule rather than a
     hope: it shares a declaration block with `.gallery-tile__go`, so the generator has to cut the
     list instead of letting a home selector ride into gallery.css. */
  const exclusiveOwned = new Set(
    EXCLUSIVE_SHEETS.flatMap((file) => declaredSelectors(read(`${ROUTE_DIR}/${file}`))),
  );
  expect(
    [...new Set(declaredSelectors(read('src/styles/responsive-entry.css')))].filter((s) => exclusiveOwned.has(s)),
  ).toEqual([]);

  /* Home, with the six inner modules refused. The curtain warms them all at lift, and
     prefetchPage swallows the rejection, so this is the rule set a first-time visitor
     to / really paints with -- not the one left over three seconds later. */
  const innerModules = ['Characters', 'Gallery', 'Projects', 'About', 'Settings', 'NotFound'].map(
    (name) => new RegExp(`/src/pages/${name}Page\\.tsx`),
  );
  for (const pattern of innerModules) {
    await page.route(pattern, (route) => route.abort());
  }
  await page.goto('/');
  await page.waitForSelector('#home-title');

  const homeSelectors = await declaredInPage(page);
  const carries = (marker: string) => homeSelectors.some((s) => new RegExp(`\\.${marker}(?![a-z0-9_-])`).test(s));
  expect(ROUTE_MARKERS.filter(carries)).toEqual([]);
  // Non-vacuous: the crawl is reading the boot sheet, not coming back empty.
  expect(homeSelectors.length).toBeGreaterThan(300);
  for (const own of ['menu-item', 'index-panel', 'boot-screen']) expect(carries(own), own).toBe(true);

  // Each inner route has to arrive styled, on a cold load, from its own sheet.
  for (const route of ROUTED) {
    const target = await page.context().newPage();
    await target.goto(route.path);
    await target.waitForSelector(route.selector);
    const painted = await target.evaluate((sel) => {
      const style = getComputedStyle(document.querySelector(sel)!);
      return {
        display: style.display,
        position: style.position,
        masthead: Boolean(document.querySelector('.masthead')),
        footer: Boolean(document.querySelector('.page-footer')),
      };
    }, route.selector);
    expect(painted[route.property], `${route.path} ${route.selector}`).toBe(route.value);
    const loaded = await declaredInPage(target);
    expect(loaded.some((s) => s.startsWith(route.selector)), `${route.path} declares ${route.selector}`).toBe(true);
    /* The chrome markers live in the common half, which every inner route imports, so both
       are declared everywhere; rendering them is the per-route fact, and the 404 is the
       route that ships the footer without a masthead. Either half going missing is what
       this catches. */
    for (const marker of ['.masthead__bar', '.page-footer__row']) {
      expect(loaded.some((s) => s === marker), `${route.path} declares ${marker}`).toBe(true);
    }
    expect(painted.footer, `${route.path} renders the footer`).toBe(true);
    expect(painted.masthead, `${route.path} renders the masthead`).toBe(route.path !== '/no-such-route');
    await target.close();
  }

  // The byte claim lives in dist: one render-blocking stylesheet, none of the route
  // furniture inside it, and the furniture present as the route chunk's own sheet.
  if (!existsSync(join(process.cwd(), 'dist', 'index.html'))) {
    test.skip(true, 'npm run build has not produced dist/ yet');
  }
  const blocking = [...read('dist/index.html').matchAll(/<link rel="stylesheet"[^>]*href="([^"]+)"/g)].map((m) => m[1]);
  expect(blocking).toHaveLength(1);
  const bootCss = read(join('dist', blocking[0].replace(/^\//, '')));
  expect(ROUTE_MARKERS.filter((marker) => bootCss.includes(`.${marker}`))).toEqual([]);
  // 373.05 kB while every route sheet was inlined in the boot sheet, 122.04 kB after the
  // route half moved out, 68.09 kB after the cover CSS followed it in round 66. 80 kB leaves
  // the next route sheet room to argue in but not the whole cover half: re-merging what
  // transitionSheet.ts defers would land at 122 kB and fail here on the byte, not only above
  // on the import list.
  expect(bootCss.length).toBeLessThan(80_000);
  const asyncSheets = readdirSync(join(process.cwd(), 'dist', 'assets'))
    .filter((file) => file.endsWith('.css') && !blocking[0].endsWith(file))
    .map((file) => read(join('dist', 'assets', file)));
  expect(asyncSheets.length).toBeGreaterThan(0);
  for (const marker of ROUTE_MARKERS) expect(asyncSheets.join('').includes(`.${marker}`), marker).toBe(true);
});

/* The route half is cut again: common.css plus one exclusive sheet per route, and the cut is
   only legitimate while two things hold.
   (1) A BEM block may be claimed by one exclusive sheet at a time. Vite leaves an async CSS
   chunk attached after navigation, so /gallery visited before /settings leaves both sheets in
   the document, ordered by the visit -- two sheets naming one block would let the cascade be
   decided by where the visitor came from.
   (2) The other five sheets must be inert on a given route, which is the same claim tested the
   adversarial way: inject them, and do it last, where any rule that could reach this route's
   elements would win every tie it ever had. Reading the diff with the foreign sheets applied is
   a stronger test than refusing them, and it needs no built server.
   The bytes are the reason any of this is worth the risk, so they are pinned against the sheet
   this replaced: one shared 99.07 kB file that every inner route paid in full. */
const LAYOUT_PROPS = [
  'display', 'position', 'width', 'height', 'paddingTop', 'paddingLeft', 'marginTop', 'marginBottom',
  'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'color', 'backgroundColor', 'borderTopWidth',
  'borderTopColor', 'borderRadius', 'gridTemplateColumns', 'flexDirection', 'justifyContent', 'alignItems',
  'gap', 'zIndex', 'overflow', 'objectFit', 'boxShadow', 'textTransform', 'fontFamily', 'maxWidth', 'minHeight',
] as const;
/** Width and height of a text-sized box move by a fraction of a pixel when a live glyph
  changes (the header clock ticks), so those two get a tolerance and everything else is exact. */
const SIZE_TOLERANCE = new Set(['width', 'height']);

/** The BEM block a class belongs to, with state classes kept whole. */
function blockOf(cls: string): string {
  return /^(is|has)-/.test(cls) ? cls : cls.split(/__|--/)[0];
}
function blocksOf(css: string): Set<string> {
  const out = new Set<string>();
  for (const selector of declaredSelectors(css)) {
    for (const match of selector.matchAll(/\.([A-Za-z][\w-]*)/g)) {
      const block = blockOf(match[1]);
      if (block.length >= 3) out.add(block);
    }
  }
  return out;
}

/** Every classed element's layout, keyed by its position in a pre-order walk.
  *
  * The index is not decoration: two siblings with the same tag and the same class list are
  * different elements with the same key, and a diff that keys on `tag.classes` compares element 1
  * of three against element 3 of three and calls the gap a restyle. That is exactly the false
  * positive this arm was about to ship with, and the culprit scan showed no foreign rule matched
  * any element on the page. */
function layoutSnapshot(page: Page, props: readonly string[]): Promise<string[]> {
  return page.evaluate(
    (list) => {
      const out: string[] = [];
      let seq = 0;
      const walk = (node: Element, prefix: string) => {
        for (const child of Array.from(node.children)) {
          const at = seq++;
          const cls = child.className && typeof child.className === 'string' ? `.${child.className.trim().split(/\s+/).join('.')}` : '';
          const key = `${prefix}${at}:${child.tagName.toLowerCase()}${cls}`;
          if (cls) {
            const cs = getComputedStyle(child);
            out.push(`${key}|${list.map((prop) => `${prop}:${cs[prop as keyof CSSStyleDeclaration]}`).join('|')}`);
          }
          walk(child, `${key}/`);
        }
      };
      walk(document.body, 'body/');
      return out;
    },
    [...props],
  );
}

test('an inner route cannot be restyled by another route, and pays only for its own sheet', async ({ page }) => {
  test.setTimeout(150_000);

  const read = (path: string) => readFileSync(join(process.cwd(), ...path.split('/')), 'utf8').replace(/\r/g, '');
  const sheetText = (file: string) => read(`${ROUTE_DIR}/${file}`);

  /* (1) No block in two exclusive sheets. */
  const ownerOf = new Map<string, string>();
  const offenders: string[] = [];
  for (const file of EXCLUSIVE_SHEETS) {
    for (const block of blocksOf(sheetText(file))) {
      const previous = ownerOf.get(block);
      if (previous && previous !== file) offenders.push(`${block} claimed by ${previous} and ${file}`);
      ownerOf.set(block, file);
    }
  }
  expect(offenders).toEqual([]);
  // Non-vacuous: the six sheets really do split the blocks between them.
  expect(ownerOf.size).toBeGreaterThan(50);
  for (const [marker, sheet] of [
    ['cast-collab', 'characters.css'],
    ['gallery-tile', 'gallery.css'],
    ['project-feature', 'projects.css'],
    ['about-band', 'about.css'],
    ['settings-panel', 'settings.css'],
    ['notfound__strips', 'notfound.css'],
  ] as const) {
    expect(ownerOf.get(marker.split('__')[0]), marker).toBe(sheet);
  }

  /* (2) The other five sheets, injected last, where they do the most damage. */
  const diffLayout = (a: string[], b: string[]) => {
    const parse = (line: string) => {
      const [key, ...rest] = line.split('|');
      const values = new Map<string, string>();
      for (const part of rest) {
        const at = part.indexOf(':');
        values.set(part.slice(0, at), part.slice(at + 1));
      }
      return { key, values };
    };
    const others = new Map(b.map((line) => [line.split('|')[0], parse(line).values]));
    const changed: string[] = [];
    for (const line of a) {
      const { key, values } = parse(line);
      const other = others.get(key);
      if (!other) continue;
      for (const prop of LAYOUT_PROPS) {
        const before = values.get(prop) ?? '';
        const after = other.get(prop) ?? '';
        if (before === after) continue;
        if (SIZE_TOLERANCE.has(prop)) {
          const nx = Number.parseFloat(before);
          const ny = Number.parseFloat(after);
          if (Number.isFinite(nx) && Number.isFinite(ny) && Math.abs(nx - ny) <= 1.5) continue;
        }
        changed.push(`${key.slice(0, 120)} ${prop}: ${before} -> ${after}`);
      }
    }
    return changed;
  };
  for (const [path, own] of Object.entries(SHEET_OF_ROUTE)) {
    /* Which sheets this cold load actually asked for: the common half and its own, and none of
       the other five. Without this the arm below could pass on a route that pulled everything. */
    const asked: string[] = [];
    const collect = (request: { url: () => string }) => {
      const match = /\/styles\/route\/([a-z-]+\.css)/.exec(new URL(request.url()).pathname);
      if (match) asked.push(match[1]);
    };
    page.on('request', collect);
    await page.goto(path);
    await page.waitForSelector(ROUTE_PROBE[path], { timeout: 20_000 });
    /* The curtain lifts a beat after the route paints, and when it goes it takes a panel and two
       dozen tick spans with it -- unmounting that between the two snapshots is DOM churn, not a
       restyle, and it shifts every walk index. Wait it out. */
    await page.waitForSelector('.boot-screen', { state: 'detached', timeout: 30_000 });
    await page.waitForTimeout(1400);
    page.off('request', collect);
    expect([...new Set(asked)].sort(), `${path} asked for which route sheets`).toEqual(
      [COMMON_SHEET, own].sort(),
    );

    const before = await layoutSnapshot(page, LAYOUT_PROPS);
    // Injected one after another, so the last foreign rule wins every tie it can reach.
    const foreign = EXCLUSIVE_SHEETS.filter((file) => file !== own);
    for (const file of foreign) await page.addStyleTag({ content: sheetText(file) });
    await page.waitForTimeout(120);
    const after = await layoutSnapshot(page, LAYOUT_PROPS);
    /* Same elements, same order. If the page is still mounting or renaming nodes, diffLayout would
       be comparing two different documents and any verdict it prints means nothing -- so this says
       so out loud instead of letting the prop diff guess. */
    expect(after.map((line) => line.split('|')[0]), `${path} DOM changed while the sheets were injected`)
      .toEqual(before.map((line) => line.split('|')[0]));
    expect(diffLayout(before, after), `${path} restyled by the other routes' sheets`).toEqual([]);
    // Non-vacuous: the arm really did attach five more sheets to a page full of classes.
    expect(foreign.length).toBe(5);
    expect(new Set(after.map((line) => line.split('|')[0])).size, `${path} snapshot keys unique`)
      .toBe(after.length);
    expect(after.length).toBeGreaterThan(60);
  }

  /* (3) The byte claim, in dist: what one route downloads is its own sheet plus the common
     half, and that has to be under the single shared sheet this replaced -- otherwise the
     split bought nothing but an extra request. */
  if (!existsSync(join(process.cwd(), 'dist', 'assets'))) {
    test.skip(true, 'npm run build has not produced dist/ yet');
  }
  const SHARED_SHEET_BYTES = 99_070;
  const assets = readdirSync(join(process.cwd(), 'dist', 'assets')).filter((file) => file.endsWith('.css'));
  const bytesOf = (file: string) => readFileSync(join(process.cwd(), 'dist', 'assets', file)).length;
  const exclusiveFiles: string[] = [];
  for (const prefix of Object.values(EXCLUSIVE_CHUNKS)) {
    const hits = assets.filter((file) => file.startsWith(`${prefix}-`));
    expect(hits, `${prefix} must ship exactly one exclusive stylesheet`).toHaveLength(1);
    exclusiveFiles.push(hits[0]);
  }
  /* The cover sheets are shared like index- and fonts-: every route loads them and no route owns
     them. Since round 66 they are emitted as their own files instead of folded into index-, so the
     filter that names the route partition has to name them out. The prefixes come from COVER_SHEETS
     rather than a literal so a renamed cover cannot leave a hole a route sheet hides in. */
  const coverPrefixes = COVER_SHEETS.map((file) => `${file.replace(/\.css$/, '')}-`);
  const SHARED_PREFIXES = ['index-', 'fonts-', ...coverPrefixes];
  expect(assets.filter((file) => coverPrefixes.some((prefix) => file.startsWith(prefix))))
    .toHaveLength(2);
  const routeSheets = assets.filter((file) => !SHARED_PREFIXES.some((p) => file.startsWith(p)));
  expect(routeSheets, 'the route CSS is the common half plus six exclusive sheets').toHaveLength(7);
  const commonFiles = routeSheets.filter((file) => !exclusiveFiles.includes(file));
  expect(commonFiles).toHaveLength(1);
  const commonBytes = bytesOf(commonFiles[0]);
  expect(commonBytes, 'the common half has to be the smaller half').toBeLessThan(SHARED_SHEET_BYTES / 2);
  for (const file of exclusiveFiles) {
    expect(bytesOf(file) + commonBytes, `${file} + common per visit`).toBeLessThan(SHARED_SHEET_BYTES);
  }
  // A visitor who reads all six pays for the whole partition; it may not grow much.
  expect(commonBytes + exclusiveFiles.reduce((sum, file) => sum + bytesOf(file), 0))
    .toBeLessThan(Math.round(SHARED_SHEET_BYTES * 1.06));
});

/* Warming every route at curtain lift bought a head start nobody asked for: a visitor who
   read the landing page and left still downloaded the five route modules, the 404 module, the
   route sheet and the four components they share -- 11 files / 167.72 kB after the curtain was
   already up, and .esbuild-tmp/54-census-before.log
   shows the same 11 in the arm that never touched the mouse at all. The chunks are fetched by
   intent now, so this pins the whole contract in one pass: none before an ask, exactly one per
   ask, and each intent surface standing on its own -- the home subject card, menu hover, menu
   keyboard focus, index-panel row, page-footer neighbour. The 404 is the control: no control
   points at it, so it has to stay unfetched until a URL really does miss. */
test('a route chunk is bought by intent, not by the curtain', async ({ page }) => {
  test.setTimeout(150_000);

  const INNER = ['CharactersPage', 'GalleryPage', 'ProjectsPage', 'AboutPage', 'SettingsPage', 'NotFoundPage'];
  const asked = new Set<string>();
  page.on('request', (request) => {
    const name = /\/src\/pages\/([A-Za-z]+Page)\.tsx/.exec(new URL(request.url()).pathname)?.[1];
    if (name) asked.add(name);
  });
  const askedInner = () => INNER.filter((name) => asked.has(name));
  const waitsFor = (name: string) => expect.poll(() => asked.has(name), { timeout: 15_000 }).toBe(true);

  await page.goto('/');
  await page.waitForSelector('.boot-screen', { state: 'detached', timeout: 20_000 });
  await page.waitForTimeout(2_000);
  // Non-vacuous: the collector does see the entry route, so an empty inner list is a real zero.
  expect(asked.has('HomePage'), 'the home module itself belongs on the wire').toBe(true);
  expect(askedInner(), 'a landing that never asked for a route must not download one').toEqual([]);

  await page.locator('.char-stage__file').hover();
  await waitsFor('CharactersPage');
  expect(askedInner(), 'pointing at the subject card buys the page it opens').toEqual(['CharactersPage']);

  await page.locator('.menu-item[href="/gallery"]').hover();
  await waitsFor('GalleryPage');
  expect(askedInner(), 'hovering one row buys that row and nothing else').toEqual(['CharactersPage', 'GalleryPage']);

  await page.locator('.menu-item[href="/settings"]').focus();
  await waitsFor('SettingsPage');
  expect(askedInner(), 'the keyboard buys the row it lands on').toEqual([
    'CharactersPage',
    'GalleryPage',
    'SettingsPage',
  ]);

  await page.keyboard.press('m');
  await page.waitForSelector('.index-panel');
  await page.locator('.index-list__item', { hasText: 'PROJECTS' }).hover();
  await waitsFor('ProjectsPage');
  expect(askedInner(), 'the site index buys the row it hovers').toEqual([
    'CharactersPage',
    'GalleryPage',
    'ProjectsPage',
    'SettingsPage',
  ]);
  await page.locator('.index-panel__close').click();
  await expect(page.locator('.index-panel')).toHaveCount(0, { timeout: 10_000 });

  await page.locator('.menu-item[href="/projects"]').click();
  await page.waitForSelector('.project-feature', { timeout: 20_000 });
  await expect(page.locator('.tr-overlay')).toHaveCount(0, { timeout: 10_000 });
  // Projects was already on the wire from the index row, so arriving must not re-buy it; each
  // name below is a route that was bought by exactly one pointer-over, focus or press.
  expect(askedInner(), 'arriving over a route already bought adds nothing').toEqual([
    'CharactersPage',
    'GalleryPage',
    'ProjectsPage',
    'SettingsPage',
  ]);
  await page.locator('.page-footer__jump--next').hover();
  await waitsFor('AboutPage');
  expect(askedInner(), 'a footer neighbour buys its own route').toEqual([
    'CharactersPage',
    'GalleryPage',
    'ProjectsPage',
    'AboutPage',
    'SettingsPage',
  ]);

  await page.goto('/no-such-route');
  await page.waitForSelector('.notfound__strips', { timeout: 20_000 });
  expect(asked.has('NotFoundPage'), 'a real 404 does fetch the 404 module').toBe(true);
});

/* 219 @font-face rules are ~165 kB of CSS the browser must parse before it can draw a
   pixel, and the boot curtain draws with 15 of them. The other 204 ride a sheet of
   their own, fetched while the curtain is up. A split like this fails in two directions
   and neither one throws: defer a face the curtain paints with and the title swaps under
   the animation; forget to wait for the deferred sheet and document.fonts.load resolves
   true for a glyph nothing has declared, so the curtain lifts on the fallback while every
   probe still comes back green. Four arms, one per way this can be wrong. */
test('the face list blocks only what the curtain can paint with', async ({ page }) => {
  test.setTimeout(180_000);

  const read = (path: string) => readFileSync(join(process.cwd(), ...path.split('/')), 'utf8').replace(/\r/g, '');
  /* The identity of a face that survives both minification and content hashing: which
     family, at which weight, over which code points. The woff2 names in dist carry a
     hash the source names do not, so comparing URLs would only ever compare the build
     with itself. */
  const faceKey = (face: { family: string; weights: [number, number]; ranges: [number, number][] }) =>
    `${face.family}@${face.weights.join('-')}@${[...face.ranges].sort(([a], [b]) => a - b).map(([lo, hi]) => `${lo}-${hi}`).join(',')}`;
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));

  const blockingHref = /<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"/.exec(read('dist/index.html'))?.[1];
  expect(blockingHref, 'dist/index.html must still ship exactly one blocking stylesheet').toBeTruthy();
  expect((read('dist/index.html').match(/rel="stylesheet"/g) ?? []).length).toBe(1);
  const blockingCss = read(`dist/${blockingHref!.replace(/^\//, '')}`);
  const blocking = parseFaces(blockingCss);
  const asyncSheets = readdirSync(join('dist', 'assets'))
    .filter((file) => file.endsWith('.css') && !blockingHref!.endsWith(file))
    .flatMap((file) => parseFaces(read(join('dist', 'assets', file))));
  const generated = [...parseFaces(read('src/styles/fonts-critical.css')), ...parseFaces(read('src/styles/fonts.css'))];

  /* The census is unchanged -- nothing was dropped, only deferred -- and the two halves
     are disjoint. A face declared twice would let the second declaration win by order and
     quietly re-point a glyph at another subset. */
  expect(generated.length, 'the census the two generated files add up to').toBeGreaterThanOrEqual(200);
  expect([...blocking, ...asyncSheets].length, 'the two shipped sheets must carry every face the census kept').toBe(generated.length);
  const shipped = [...blocking, ...asyncSheets].map(faceKey);
  expect(new Set(shipped).size, 'no face may be declared in two sheets').toBe(shipped.length);
  expect(shipped.sort(), 'the shipped sheets must carry the generated census').toEqual(generated.map(faceKey).sort());

  /* 272.13 kB / gzip 74.99 kB is what this one sheet measured with the whole list inside
     it. The budget is the point of the change, so it is pinned in both directions: small
     enough to prove the 204 declarations left, big enough to prove the rest did not. */
  expect(blocking.length).toBeLessThanOrEqual(24);
  expect(asyncSheets.length).toBeGreaterThanOrEqual(190);
  expect(Buffer.byteLength(blockingCss, 'utf8')).toBeLessThan(160_000);
  expect(gzipSync(Buffer.from(blockingCss, 'utf8')).length).toBeLessThan(30_000);

  await page.addInitScript(() => {
    const set = document.fonts;
    const original = set.load.bind(set);
    window.__pcFontProbes = [];
    set.load = ((font: string, text?: string) => {
      window.__pcFontProbes?.push({ at: Math.round(performance.now()), font, faces: document.fonts.size });
      return original(font, text);
    }) as typeof set.load;
  });

  // A pristine curtain: still opaque, so no ancestor transform is bending the box.
  const curtainWidth = () =>
    page.evaluate(async () => {
      const screen = document.querySelector('.boot-screen');
      const word = document.querySelector('.boot-screen__word') as HTMLElement | null;
      if (!screen || !word || Number(getComputedStyle(screen).opacity) < 0.999) return null;
      const matched = await document.fonts.load('400 1em "Dela Gothic One"', 'PHANTOM');
      await document.fonts.ready;
      return { width: word.getBoundingClientRect().width, matched: matched.length, faces: document.fonts.size };
    });

  /* Arm 1 -- coverage. Every run the curtain itself puts on screen, charged to the webfont
     families in its computed stack, compared as weight distance rather than presence: that
     is the same yardstick the whole-app audit uses, and here it is the blocking file alone
     that has to measure up. A curtain glyph covered only by the deferred sheet would cost
     a gap of Infinity against a finite one, and the title would swap mid-choreography. */
  await page.goto('/', { waitUntil: 'commit' });
  await page.waitForSelector('.boot-screen__word', { timeout: 30_000 });
  const curtain = await page.evaluate(
    (sheets) => {
      const WEBFONTS = ['Dela Gothic One', 'Zen Kaku Gothic New'];
      type Face = { family: string; weights: [number, number]; ranges: [number, number][] };
      const gap = (faces: Face[], key: string, cp: number) => {
        const [family, weight] = key.split('@');
        const requested = Number(weight);
        let best = Infinity;
        for (const face of faces) {
          if (face.family !== family) continue;
          if (face.ranges.length && !face.ranges.some(([lo, hi]) => cp >= lo && cp <= hi)) continue;
          const [lo, hi] = face.weights;
          best = Math.min(best, Math.abs(Math.min(Math.max(requested, lo), hi) - requested));
        }
        return best;
      };
      const screen = document.querySelector('.boot-screen');
      if (!screen) return { runs: 0, misses: ['the curtain was never on screen to audit'] };
      const runs: Array<[string, string]> = [];
      const charge = (stack: string, weight: string, text: string | null | undefined) => {
        if (!text) return;
        for (const family of WEBFONTS) if (stack.includes(family)) runs.push([`${family}@${weight}`, text]);
      };
      const walker = document.createTreeWalker(screen, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const host = (n as Text).parentElement;
        if (!host || !n.nodeValue?.trim()) continue;
        const style = getComputedStyle(host);
        charge(style.fontFamily, style.fontWeight, n.nodeValue);
      }
      for (const el of Array.from(screen.querySelectorAll('*'))) {
        for (const edge of ['::before', '::after']) {
          const style = getComputedStyle(el, edge);
          if (style.content && style.content !== 'none' && style.content !== 'normal') {
            charge(style.fontFamily, style.fontWeight, style.content.replace(/^"|"$/g, ''));
          }
        }
      }
      const misses: string[] = [];
      for (const [key, text] of runs) {
        for (const ch of new Set(text)) {
          const cp = ch.codePointAt(0);
          if (cp === undefined || cp < 0x20) continue;
          if (gap(sheets.blocking, key, cp) !== gap(sheets.all, key, cp)) misses.push(`${key} ${JSON.stringify(ch)}`);
        }
      }
      return { runs: runs.length, misses: [...new Set(misses)] };
    },
    { blocking, all: generated },
  );
  expect(curtain.runs, 'the curtain must put text on screen').toBeGreaterThan(0);
  expect(curtain.misses, 'a curtain glyph may not be one deferred sheet away from the fallback').toEqual([]);
  const wide = await curtainWidth();
  expect(wide, 'the curtain must still be opaque when its title is measured').not.toBeNull();
  expect(wide!.matched, 'the display face must really be loaded, or the width below measures the fallback').toBeGreaterThan(0);

  /* Arm 2 -- order. The gate asks document.fonts.load for three faces; the number of
     declarations the document has parsed at that instant is the only witness that it asked
     after the deferred sheet landed rather than before. Held back 300 ms, both the count
     and the clock have to show the wait: the curtain lifts on the real faces or it does not
     lift yet. The matcher has to be picky about which request it holds: in dev the same
     file is fetched twice, once as the ?url module that hands BootScreen the address -- and
     aborting that one takes the whole module graph with it -- and once as the stylesheet
     whose arrival is the thing under test. */
  const deferredSheet = (url: URL) =>
    /fonts(-[^/]+)?\.css$/.test(url.pathname) &&
    !url.pathname.endsWith('-critical.css') &&
    !url.searchParams.has('url');
  await page.route(deferredSheet, async (route) => {
    await new Promise((wait) => setTimeout(wait, 300));
    await route.continue();
  });
  await page.goto('/');
  await page.waitForFunction(() => (window.__pcFontProbes ?? []).length >= 3, null, { timeout: 30_000 });
  const probes = await page.evaluate(() => window.__pcFontProbes ?? []);
  await page.unroute(deferredSheet);
  expect(probes.length).toBeGreaterThanOrEqual(3);
  for (const probe of probes) {
    expect(probe.faces, `${probe.font} was probed with only ${probe.faces} declarations parsed`).toBe(generated.length);
    expect(probe.at, `${probe.font} was probed before the sheet held back 300 ms had landed`).toBeGreaterThanOrEqual(300);
  }

  /* Arm 3 -- the half that never comes. A deferred sheet is a request that can fail, and
     the curtain must neither strand on it nor change its own title because of it: the 15
     blocking faces have to be the whole story for the thing the visitor is looking at. */
  await page.route(deferredSheet, (route) => route.abort());
  await page.goto('/', { waitUntil: 'commit' });
  await page.waitForSelector('.boot-screen__word', { timeout: 30_000 });
  const aborted = await curtainWidth();
  await page.unroute(deferredSheet);
  expect(aborted, 'the curtain must still be on screen and opaque').not.toBeNull();
  expect(aborted!.faces, 'an aborted sheet must really take its declarations with it').toBe(blocking.length);
  expect(aborted!.matched).toBeGreaterThan(0);
  expect(Math.abs(aborted!.width - wide!.width), 'the curtain title must not move when the deferred half is missing').toBeLessThan(1);
  await page.waitForSelector('.boot-screen', { state: 'detached', timeout: 12_000 });
  await page.waitForSelector('#home-title');
  await page.waitForTimeout(600);
  expect(errors).toEqual([]);
});

/* A route's own chunk is not the only thing its first painted frame needs. The subsets its
   text selects are fetched by the layout that first draws them, and unaided that is the frame
   the cover has just closed over: a menu navigation to /characters landed 13 of its 17 faces
   -- 156 kB -- inside the reveal window, and `document.fonts` was still 'loading' 1.6s after
   the click (`.esbuild-tmp/61-fonts-nav.log`), so the handoff cannot afford to wait for them
   either. routeChunks.tsx now asks for them on the same three intent events that buy the
   chunk, from src/styles/fonts-by-route.json -- which `npm run fonts:sync` writes from the
   face files each route was observed fetching when it painted from a cold cache. */
test('the faces a route paints with are bought by intent, not by the reveal', async ({ browser }) => {
  test.setTimeout(240_000);

  const WARM_ROUTES = ['/characters', '/gallery', '/projects', '/about', '/settings'];
  const census = JSON.parse(readFileSync(join(process.cwd(), 'src', 'styles', 'fonts-by-route.json'), 'utf8')) as Record<
    string,
    Record<string, string>
  >;

  for (const route of WARM_ROUTES) {
    const pairs = Object.entries(census[route] ?? {});
    expect(pairs.length, `${route} warms no face`).toBeGreaterThan(1);
    for (const [font, text] of pairs) {
      expect(font, `${route} ships an unusable font shorthand`).toMatch(/^\d{3} 1em "(Dela Gothic One|Zen Kaku Gothic New)"$/);
      expect([...text].length, `${route} asks ${font} for no code point`).toBeGreaterThan(0);
    }
  }
  // Nothing in the app points at the 404, so nothing may buy its faces either.
  expect(census['/no-such-route'], 'a route no control points at must not be warmed').toBeUndefined();

  const landed: Array<{ route: string; intent: number; inside: number; afterClick: number }> = [];
  for (const route of WARM_ROUTES) {
    // One context per route: a face cached by the previous route's hover is a request the
    // warm no longer has to make, which would let the assertion below pass on nothing.
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const asked: string[] = [];
    page.on('request', (request) => {
      if (/\.woff2?$/.test(request.url().split('/').pop() ?? '')) asked.push(request.url());
    });

    await page.goto('/');
    await page.waitForSelector('.boot-screen', { state: 'detached', timeout: 30_000 });
    await page.waitForSelector('#home-title');
    await page.waitForTimeout(800);

    asked.length = 0;
    await page.locator(`.menu-item[href="${route}"]`).hover();
    await page.waitForTimeout(500);
    const intent = asked.length;
    const hoverAsked = [...new Set(asked)];

    await page.evaluate(() => {
      const win = { start: null as number | null, end: null as number | null };
      window.__pcFaceWin = win;
      let last = performance.now();
      const tick = (now: number) => {
        const phase = document.querySelector('.tr-overlay')?.getAttribute('data-phase') ?? 'none';
        if (phase === 'revealing') {
          if (win.start === null) win.start = last;
          win.end = now;
        }
        last = now;
        if (win.end === null || phase === 'revealing') requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    const beforeClick = asked.length;
    await page.locator(`.menu-item[href="${route}"]`).click();
    await page.waitForFunction(() => window.__pcFaceWin?.end != null, null, { timeout: 20_000 });
    await expect(page.locator('.tr-overlay')).toHaveCount(0, { timeout: 10_000 });
    await page.waitForTimeout(600);
    const afterClick = asked.slice(beforeClick).filter((url) => !hoverAsked.includes(url)).length;

    const timing = await page.evaluate(() => {
      const win = window.__pcFaceWin!;
      return {
        start: win.start,
        end: win.end,
        faces: performance
          .getEntriesByType('resource')
          .filter((entry) => /\.woff2?$/.test(entry.name))
          .map((entry) => ({ name: entry.name.split('/').pop() ?? '', start: entry.startTime, end: entry.responseEnd })),
      };
    });
    const inside = timing.faces.filter((face) => face.end > (timing.start ?? 0) && face.start < (timing.end ?? Infinity));
    landed.push({ route, intent, inside: inside.length, afterClick });
    expect(inside, `${route} lands faces inside the reveal: ${JSON.stringify(inside.slice(0, 6))}`).toEqual([]);
    /* The cheaper half of the same contract: whatever the hover bought, the mount may not
       need to buy again in a second wave, and may not need more faces than it was handed.
       A route whose mount still asks for more than its hover asked for was not warmed. */
    expect(afterClick, `${route} mount bought ${afterClick} faces the hover did not: ${JSON.stringify(landed)}`).toBeLessThanOrEqual(
      intent,
    );
    await context.close();
  }

  /* The other half of the contract, and the half that keeps the zero above honest: the hover
     has to be the hand that puts these files on the wire. Comment the warm out and every route
     asks for nothing at intent while its mount pays for them in the reveal. */
  const characters = landed.find((row) => row.route === '/characters')!;
  expect(characters.intent, `/characters hover asked for nothing: ${JSON.stringify(landed)}`).toBeGreaterThanOrEqual(5);
  expect(landed.reduce((sum, row) => sum + row.intent, 0), `hover asked too little overall: ${JSON.stringify(landed)}`).toBeGreaterThanOrEqual(20);
  console.log(`face warm: ${landed.map((row) => `${row.route.slice(1) || 'home'}=${row.intent}x@hover/${row.afterClick}x@mount/${row.inside} in-reveal`).join(' ')}`);
});

/* A cover is a full-screen promise: for the whole sweep the page behind it is gone, and what
   takes its place is art. Four of the thirteen covers paint more than a hundred kB, the largest
   394 kB, and until this round every one of those asked for the file from the <img> as the overlay
   mounted -- on any link slower than loopback a blank rectangle for the whole round trip, watched.
   The five covers that did look fine looked fine only because a boot-time idle sweep had asked for
   their art 4.5 s earlier, which is a 302 kB bill handed to every visitor, including the ones who
   never navigate anywhere. Three arms, one per half of the promise:
     Arm one is a source scan and costs no browser: the per-type byte list in transitionArt.ts must
     contain exactly the MEDIA and ART keys the component for that type references, for all
     thirteen types. It stops a future cover from shipping art nobody warms, and stops the list
     from quietly carrying bytes no cover paints.
     Arm two runs the preview path under a raster throttle and asks, per probed type, that the
     bytes were in hand before the overlay existed and that every <img> the cover paints has
     pixels the frame it appears. Delete warmTransitionArt and it fails by the width of the
     throttle, because the request then starts with the overlay.
     Arm three runs the menu path, and is the watchdog for the idle sweep that arm two's covers no
     longer lean on: a cold / may ask for nothing that only a cover paints, and the hover on the
     row that runs that cover must be the hand that asks. */
test('a cover paints with raster that was in hand before the cover existed', async ({ browser }) => {
  test.setTimeout(240_000);

  const read = (relative: string) => readFileSync(join(process.cwd(), ...relative.split('/')), 'utf8').replace(/\r\n/g, '\n');
  const assets = read('src/assets/index.ts');
  /* A hashed bundle asset is served as rei-cutout-344LK63n.webp in the build and
     rei-cutout.webp in dev, so the source name is a stem, not a filename. */
  const rasterName = (source: string) => {
    const file = source.split('/').pop() ?? source;
    const stem = file.replace(/\.\w+$/, '');
    const ext = file.split('.').pop() ?? 'webp';
    return new RegExp(`^${stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(-[\\w-]{6,12})?\\.${ext}$`);
  };

  /* key -> the file it names, for both the /media catalogue and the hashed imports. */
  const fileOfKey = new Map<string, string>();
  for (const m of assets.matchAll(/^import (\w+) from '\.\/images\/([\w.-]+)';?$/gm)) fileOfKey.set(m[1], m[2]);
  for (const m of assets.matchAll(/^ {2}(\w+): media\('([^']+)'\),$/gm)) fileOfKey.set(m[1], m[2]);

  const union = [...read('src/themes/themeTypes.ts').matchAll(/^export type TransitionType =([\s\S]*?);$/gmv)][0][1];
  const TYPES = [...union.matchAll(/'(\w+)'/g)].map((m) => m[1]);
  expect(TYPES.length, 'the transition union changed shape').toBe(13);

  const artSource = read('src/transitions/transitionArt.ts');
  const rowOf = new Map<string, string[]>();
  for (const m of artSource.matchAll(/^ {2}(\w+): \[([^\]]*)\],$/gm)) {
    rowOf.set(m[1], [...m[2].matchAll(/(?:MEDIA|ART)\.(\w+)/g)].map((key) => key[1]));
  }
  expect([...rowOf.keys()].sort(), 'transitionArt.ts does not carry one row per type').toEqual([...TYPES].sort());
  expect(fileOfKey.size, 'src/assets/index.ts does not parse into named files').toBeGreaterThan(20);

  const dir = resolve(process.cwd(), 'src', 'transitions');
  const covers = readdirSync(dir).filter((name) => /^[A-Z]\w*Transition\.tsx$/.test(name));
  expect(covers.length, 'a cover component is missing or misnamed').toBe(13);
  for (const name of covers) {
    const type = name.replace(/Transition\.tsx$/, '').toLowerCase();
    const refs = [...read(`src/transitions/${name}`).matchAll(/(?:MEDIA|ART)\.(\w+)/g)].map((m) => m[1]);
    const row = rowOf.get(type);
    expect(row, `${name} has no row in transitionArt.ts`).toBeDefined();
    const unwarmed = refs.filter((key) => !row!.includes(key));
    const unused = row!.filter((key) => !refs.includes(key));
    expect(unwarmed, `${name} paints ${unwarmed.join(', ')} which nothing warms`).toEqual([]);
    expect(unused, `${name} warms ${unused.join(', ')} which its own component never references`).toEqual([]);
    for (const key of row!) expect(fileOfKey.get(key), `${key} is not a file src/assets/index.ts names`).toBeTruthy();
  }

  const PROBE = ['curtain', 'battle', 'bleed', 'redcut'];
  const DELAY = 900;
  const SETTLE = 1500;
  /* Two covers paint /media art, two paint hashed bundle art -- and the hashed pair is the
     expensive one: alley is 345 kB, mask 394 kB, and no page outside a cover ever asks for
     either, so a cold session meets these files here or never at all. */
  const results: string[] = [];
  for (const type of PROBE) {
    const files = rowOf.get(type)!.map((key) => fileOfKey.get(key)!);
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    await page.route(
      (url) => /\.(webp|jpe?g|png|svg|avif)$/i.test(url.pathname),
      async (route) => {
        await new Promise((done) => setTimeout(done, DELAY));
        await route.continue();
      },
    );
    await page.addInitScript(() => {
      /* Sampled on a frame, not on a mutation record: what the promise is about is the first
         frame the user sees the cover in, and a cached image can flip to complete between the
         commit and that frame. */
      window.__pcCover = undefined;
      const grab = () => {
        const el = document.querySelector('.tr-overlay');
        if (!el || window.__pcCover) return;
        window.__pcCover = {
          at: Math.round(performance.now()),
          phase: el.getAttribute('data-phase'),
          type: el.getAttribute('data-transition'),
          imgs: Array.from(el.querySelectorAll('img')).map((img) => ({
            file: (img.currentSrc || img.src || '').split('/').pop() ?? '',
            complete: img.complete,
            width: img.naturalWidth,
          })),
        };
      };
      const tick = () => {
        grab();
        if (!window.__pcCover) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });

    await page.goto('/settings', { waitUntil: 'load' });
    await page.waitForSelector('.boot-screen', { state: 'detached', timeout: 30_000 });
    await page.getByRole('tab', { name: /MOTION/ }).click();
    await page.waitForTimeout(250);
    const card = page.locator(`.transition-card[data-type="${type}"]`);
    await card.scrollIntoViewIfNeeded();
    /* Timestamped before the click: the picker's own handler runs inside the click it answers,
       so any request the intent buys starts after this instant and before the cover exists. */
    const intentAt = await page.evaluate(() => Math.round(performance.now()));
    await card.click();
    await page.locator('.settings-preview__btn').hover();
    await page.waitForTimeout(SETTLE);
    await page.locator('.settings-preview__btn').click();
    await page.waitForFunction(() => window.__pcCover != null, null, { timeout: 20_000 });
    /* A resource-timing entry is only committed when the response finishes, so read the ledger
       after the cover has left: sampling it mid-sweep would report a still-in-flight file as
       never asked for, which is true but not the finding. */
    await page.waitForSelector('.tr-overlay', { state: 'detached', timeout: 20_000 }).catch(() => undefined);

    const cover = (await page.evaluate(() => window.__pcCover))!;
    const rasters = await page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .filter((entry) => /\.(webp|jpe?g|png|svg|avif)$/i.test(entry.name))
        .map((entry) => ({
          file: entry.name.split('/').pop() ?? '',
          start: Math.round(entry.startTime),
          end: Math.round(entry.responseEnd),
        })),
    );
    expect(cover.type, `${type} preview ran the ${cover.type} cover instead`).toBe(type);

    const asked = files.map((file) => {
      const pattern = rasterName(file);
      /* The preview panel shows the featured subject, so a cover whose art is also a character
         image is already on the wire before the picker is touched; that is a fetch the intent
         did not have to make, and the honest reading is the bytes being in hand all the same. */
      const entry = rasters.filter((r) => pattern.test(r.file)).sort((a, b) => b.end - a.end)[0];
      return { file, entry };
    });
    for (const { file, entry } of asked) {
      expect(entry, `${type} never fetched ${file}`).toBeDefined();
      expect(
        entry!.end,
        `${type} had ${file} at ${entry!.end}ms but the cover appeared at ${cover.at}ms (intent ${intentAt}ms): it waited for the <img>`,
      ).toBeLessThanOrEqual(cover.at - 200);
    }
    const bought = asked.filter(({ entry }) => entry!.start >= intentAt).map(({ file }) => file);
    for (const img of cover.imgs) {
      expect(
        img.complete && img.width > 0,
        `${type} attached ${img.file} with ${img.width}px of pixels at cover time: the user watches it arrive`,
      ).toBe(true);
    }
    results.push(
      `${type}=${asked.length}file/${bought.length}byIntent/${cover.imgs.length}img, ${cover.at - intentAt}ms before cover`,
    );
    await context.close();
  }
  console.log(`cover art: ${results.join(' ')}`);

  /* Arm three is the path a cover really takes -- a pointer coming to rest on a menu row -- and
     the half that keeps the idle warm this replaced dead. These three rows run covers whose art is
     painted by nothing else in the app, so a cold / that asks for one of those files either kept a
     boot-time sweep or grew a page that draws it; and the row's own hover has to be the hand that
     asks, which is what the type argument at the call site is for. */
  const MENU_PROBE: Array<[string, string]> = [
    ['/characters', 'crowd'],
    ['/projects', 'slide'],
    ['/about', 'sns'],
  ];
  const menuContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const menuPage = await menuContext.newPage();
  const menuAsked: string[] = [];
  menuPage.on('request', (request) => {
    const file = (request.url().split('/').pop() ?? '').split('?')[0];
    if (/\.(webp|jpe?g|png|svg|avif)$/i.test(file)) menuAsked.push(file);
  });
  await menuPage.goto('/');
  await menuPage.waitForSelector('.boot-screen', { state: 'detached', timeout: 30_000 });
  await menuPage.waitForSelector('#home-title');
  await menuPage.waitForTimeout(1500);

  const exclusive = MENU_PROBE.flatMap(([, type]) => rowOf.get(type)!.map((key) => fileOfKey.get(key)!));
  const coldStart = menuAsked.filter((file) => exclusive.some((source) => rasterName(source).test(file)));
  expect(
    coldStart,
    `a cold / fetched transition-only art with no intent behind it: ${coldStart.join(' ')}`,
  ).toEqual([]);

  const rows: string[] = [];
  for (const [route, type] of MENU_PROBE) {
    const wanted = rowOf.get(type)!.map((key) => fileOfKey.get(key)!);
    const before = new Set(menuAsked);
    const notInHand = wanted.filter((source) => ![...before].some((file) => rasterName(source).test(file)));
    await menuPage.locator(`.menu-item[href="${route}"]`).hover();
    await menuPage.waitForTimeout(700);
    const bought = [...new Set(menuAsked)].filter(
      (file) => !before.has(file) && notInHand.some((source) => rasterName(source).test(file)),
    );
    const missed = notInHand.filter((source) => !bought.some((file) => rasterName(source).test(file)));
    expect(missed, `${route} hover asked for none of its cover art: ${JSON.stringify({ wanted, bought })}`).toEqual([]);
    rows.push(`${route.slice(1)}=${bought.length}file`);
  }
  console.log(`menu intent: ${rows.join(' ')}`);
  await menuContext.close();
});

/* The idle audio prime is the sibling of the idle art sweep item 22 retired, and it was the bigger
   bill: three files / 793.2 kB about a second into every cold boot, before the visitor had touched
   anything -- 681.9 kB of it a BGM loop behind a switch that defaults to off. Only three of the
   thirteen covers cut their cue from a file; the other ten are synthesized from oscillators, and
   every sampled case has a written fallback, so a cue that arrives cold costs texture rather than
   correctness. Four arms plus one:
     Arm one is static and costs no browser: CUE_SAMPLE must name exactly the cues whose case body
     calls playSample, both directions, and the type map must agree with it. A future sampled cue
     cannot ship without its hover, and a hover cannot keep buying a file no cue plays.
     Arm two is the boot: a cold / that has received no input may fetch no audio file at all. This
     is where the 793.2 kB comes back if the prime returns.
     Arm three is the intent in both directions: hovering a row whose cover synthesizes must buy
     nothing, and hovering a row whose cover is sampled must buy exactly that one file.
     Arm four runs the sampled cover under an audio throttle and asks that the file was in hand
     before the overlay existed, and that the cover played the slice instead of its fallback -- a
     duration argument is the only thing that tells those two apart, because the fallback is a
     four-note chime laid over the same noise bed.
     The last pass turns the BGM on in storage, because moving bytes off the boot must not mean
     moving them off the product: the loop still has to be fetched and started for the visitor who
     asked for it. */
test('a cover warms the sample its cue needs and a boot warms no sound at all', async ({ browser }) => {
  test.setTimeout(150_000);

  const read = (relative: string) =>
    readFileSync(join(process.cwd(), ...relative.split('/')), 'utf8').replace(/\r\n/g, '\n');
  const isAudio = (file: string) => /\.(mp3|ogg|wav)$/i.test(file);

  /* ---- arm one: three maps that have to describe the same switch ---- */
  const audioSource = read('src/utils/audio.ts');
  const sampleBlock = audioSource.match(/const SAMPLES: Record<SampleName, string> = \{([\s\S]*?)\};/);
  expect(sampleBlock, 'audio.ts no longer declares SAMPLES the way this parses it').not.toBeNull();
  const mediaKeyOf = new Map<string, string>();
  for (const m of sampleBlock![1].matchAll(/^ {2}(\w+): MEDIA\.(\w+),$/gm)) mediaKeyOf.set(m[1], m[2]);
  expect([...mediaKeyOf.keys()].sort(), 'SAMPLES changed shape').toEqual(['bgm', 'glass', 'impact']);

  const fileOfKey = new Map<string, string>();
  for (const m of read('src/assets/index.ts').matchAll(/^ {2}(\w+): media\('([^']+)'\),$/gm)) {
    fileOfKey.set(m[1], m[2].split('/').pop() ?? m[2]);
  }

  const cueBlock = audioSource.match(/const CUE_SAMPLE[^}]*}/s)?.[0] ?? '';
  const cueSample = new Map<string, string>();
  for (const m of cueBlock.matchAll(/^ {2}(\w+): '(\w+)',$/gm)) cueSample.set(m[1], m[2]);

  const played = new Map<string, string[]>();
  for (const m of audioSource.matchAll(/^ {6}case '(\w+)':([\s\S]*?)^ {8}break;$/gm)) {
    played.set(m[1], [...m[2].matchAll(/this\.playSample\('(\w+)'/g)].map((s) => s[1]));
  }
  expect(played.size, 'the audio switch no longer parses case by case').toBeGreaterThan(15);
  const sampledCues = [...played].filter(([, samples]) => samples.length > 0).map(([name]) => name).sort();
  expect([...cueSample.keys()].sort(), `CUE_SAMPLE and the switch disagree: ${sampledCues.join(' ')}`).toEqual(sampledCues);
  for (const [name, samples] of played) {
    if (!samples.length) continue;
    expect(cueSample.get(name), `${name} plays a sample no hover warms`).toBeDefined();
    expect(samples, `${name} plays more than one sample: the map holds one slot`).toHaveLength(1);
    expect(cueSample.get(name), `${name} is mapped to the wrong file`).toBe(samples[0]);
  }
  for (const sample of cueSample.values()) {
    expect(mediaKeyOf.get(sample), `CUE_SAMPLE names ${sample}, which SAMPLES does not`).toBeDefined();
    expect(fileOfKey.get(mediaKeyOf.get(sample)!), `${sample} is not a file src/assets/index.ts names`).toBeTruthy();
  }

  const typeBlock = read('src/transitions/transitionCue.ts').match(/TRANSITION_CUE[^}]*}/s)?.[0] ?? '';
  const cueOfType = new Map<string, string>();
  for (const m of typeBlock.matchAll(/^ {2}(\w+): '([a-z]+)',$/gm)) cueOfType.set(m[1], m[2]);
  expect(cueOfType.size, 'transitionCue.ts no longer carries one cue per type').toBe(13);
  const sampledTypes = [...cueOfType]
    .filter(([, cue]) => cueSample.has(cue))
    .map(([type]) => type)
    .sort();
  expect(sampledTypes, 'which covers are sampled changed without this round being revisited').toEqual([
    'battle',
    'impact',
    'shatter',
  ]);
  const fileForType = (type: string): string[] => {
    const cue = cueOfType.get(type);
    if (!cue) return [];
    const sample = cueSample.get(cue);
    return sample ? [fileOfKey.get(mediaKeyOf.get(sample)!)!] : [];
  };

  /* ---- the probe: every buffer the engine starts, and when the cover appeared ---- */
  const installCueProbe = () => {
    window.__pcCue = { pointerDownAt: null, coverAt: null, coverType: null, starts: [] };
    const state = window.__pcCue;
    window.addEventListener(
      'pointerdown',
      () => {
        if (state.pointerDownAt === null) state.pointerDownAt = Math.round(performance.now());
      },
      { capture: true },
    );
    const proto = AudioContext.prototype;
    const create = proto.createBufferSource;
    proto.createBufferSource = function (this: AudioContext) {
      const source = create.call(this);
      const start = source.start.bind(source);
      source.start = function (when?: number, offset?: number, duration?: number) {
        state.starts.push({
          at: Math.round(performance.now()),
          duration: duration ?? null,
          offset: offset ?? null,
          loop: source.loop,
        });
        return start(when, offset, duration);
      };
      return source;
    };
    const tick = () => {
      const overlay = document.querySelector('.tr-overlay');
      if (overlay) {
        state.coverAt = Math.round(performance.now());
        state.coverType = overlay.getAttribute('data-transition');
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  const newPage = async (inits: Array<() => void> = []) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const audio: string[] = [];
    page.on('request', (request) => {
      const file = (request.url().split('/').pop() ?? '').split('?')[0];
      if (isAudio(file)) audio.push(file);
    });
    /* Each script is handed to Playwright on its own: addInitScript serializes the function it is
       given, so a closure that calls a helper from the test scope would arrive undefined. */
    for (const init of inits) await page.addInitScript(init);
    await page.goto('/', { waitUntil: 'load' });
    await page.waitForSelector('.boot-screen', { state: 'detached', timeout: 30_000 });
    /* The prime this replaces ran on a requestIdleCallback with a 1600ms timeout and was measured
       at 1030ms, so anything shorter than this proves nothing. */
    await page.waitForTimeout(2800);
    return { context, page, audio };
  };

  /* ---- arm two: the boot may not buy sound for a visitor who has not moved ---- */
  const boot = await newPage([installCueProbe]);
  const atBoot = [...new Set(boot.audio)];
  expect(
    atBoot,
    `a cold boot fetched sound nobody asked for: ${atBoot.join(' ')} (was ui-sfx + glass-break + bgm, 793.2 kB)`,
  ).toEqual([]);

  /* ---- arm three: the hover is the hand, and only for the covers that need it ---- */
  const HOVER_PROBE: Array<[string, string]> = [
    ['/characters', 'crowd'],
    ['/gallery', 'shatter'],
  ];
  const intent: string[] = [];
  for (const [route, type] of HOVER_PROBE) {
    const wanted = fileForType(type);
    const before = new Set(boot.audio);
    await boot.page.locator(`.menu-item[href="${route}"]`).hover();
    await boot.page.waitForTimeout(900);
    const bought = [...new Set(boot.audio)].filter((file) => !before.has(file));
    expect(
      bought.sort(),
      `${route} hover bought [${bought.join(' ')}] for the ${type} cover, which needs [${wanted.join(' ') || 'nothing'}]`,
    ).toEqual([...wanted].sort());
    intent.push(`${route.slice(1)}=${bought.length}file`);
  }
  await boot.context.close();

  /* ---- arm four: the sampled cover, on a link slow enough to make the fetch matter ---- */
  const DELAY = 700;
  const slow = await newPage([installCueProbe]);
  await slow.page.route(
    (url) => /\.(mp3|ogg|wav)$/i.test(url.pathname),
    async (route) => {
      await new Promise((done) => setTimeout(done, DELAY));
      await route.continue();
    },
  );
  const row = slow.page.locator('.menu-item[href="/gallery"]');
  /* Timestamped before the hover, and paired with the request count at that instant: pointerenter
     lands during Playwright's own hover round trip, so an instant read after it can be later than
     the fetch it is supposed to explain. */
  const askedBeforeHover = slow.audio.length;
  const intentAt = await slow.page.evaluate(() => Math.round(performance.now()));
  await row.hover();
  await slow.page.waitForTimeout(1400);
  await row.click();
  await slow.page.waitForFunction(() => window.__pcCue?.coverAt != null, null, { timeout: 20_000 });
  await slow.page
    .waitForSelector('.tr-overlay', { state: 'detached', timeout: 20_000 })
    .catch(() => undefined);

  const cue = (await slow.page.evaluate(() => window.__pcCue))!;
  const timing = await slow.page.evaluate(() =>
    performance
      .getEntriesByType('resource')
      .filter((entry) => /\.(mp3|ogg|wav)$/i.test(entry.name))
      .map((entry) => ({
        file: entry.name.split('/').pop() ?? '',
        start: Math.round(entry.startTime),
        end: Math.round(entry.responseEnd),
        kb: Math.round((entry.encodedBodySize / 1024) * 10) / 10,
      })),
  );
  expect(cue.coverType, `the gallery row ran the ${cue.coverType} cover instead of shatter`).toBe('shatter');
  const glass = timing.filter((entry) => entry.file === 'glass-break.mp3').sort((a, b) => b.end - a.end)[0];
  expect(glass, `the shatter cover never fetched its sample: ${JSON.stringify(timing)}`).toBeDefined();
  expect(
    glass!.start,
    `glass-break.mp3 was requested at ${glass!.start}ms, not by the hover at ${intentAt}ms`,
  ).toBeGreaterThanOrEqual(intentAt);
  expect(
    slow.audio.slice(askedBeforeHover),
    `the hover bought more than its cover's cue: ${JSON.stringify(slow.audio)}`,
  ).toEqual(['glass-break.mp3']);
  expect(
    glass!.end,
    `the cover appeared at ${cue.coverAt}ms with its sample still landing at ${glass!.end}ms`,
  ).toBeLessThanOrEqual(cue.coverAt!);
  const slice = cue.starts.filter((start) => (start.duration ?? 0) > 2 && start.at >= cue.coverAt! - 150)[0];
  expect(
    slice,
    `the ${cue.coverType} cover played its fallback instead of the sample: ${JSON.stringify(cue.starts)}`,
  ).toBeDefined();
  console.log(
    `cue warm: boot=${atBoot.length}file ${intent.join(' ')} throttled=hover@${intentAt}->${glass!.file}@${
      glass!.start
    }..${glass!.end}(${glass!.kb}kB)/cover@${cue.coverAt} slice@${slice.at}(${slice.duration}s)`,
  );
  await slow.context.close();

  /* ---- the opt-in still gets its bytes, just not on the boot ---- */
  const opted = await newPage([
    () => localStorage.setItem('phantom-cut:config:v1', JSON.stringify({ audio: { enabled: true, bgm: true } })),
    installCueProbe,
  ]);
  expect(
    [...new Set(opted.audio)],
    `the BGM loop came back onto the boot path: ${opted.audio.join(' ')}`,
  ).toEqual([]);
  const gestureAt = await opted.page.evaluate(() => Math.round(performance.now()));
  await opted.page.locator('.menu-item[href="/characters"]').click();
  await opted.page
    .waitForFunction(() => (window.__pcCue?.starts ?? []).some((start) => start.loop), null, { timeout: 20_000 })
    .catch(() => undefined);
  const loops = await opted.page.evaluate(() => ({
    starts: (window.__pcCue?.starts ?? []).filter((start) => start.loop).map((start) => start.at),
    bgm: performance
      .getEntriesByType('resource')
      .filter((entry) => /bgm\.mp3$/i.test(entry.name))
      .map((entry) => ({ start: Math.round(entry.startTime), kb: Math.round(entry.encodedBodySize / 1024) })),
  }));
  expect(loops.bgm.length, 'a visitor who turned the BGM on never got it fetched').toBeGreaterThan(0);
  expect(
    loops.bgm[0].start,
    `bgm.mp3 was fetched at ${loops.bgm[0].start}ms, before the gesture at ${gestureAt}ms`,
  ).toBeGreaterThanOrEqual(gestureAt);
  expect(
    loops.starts.length,
    `bgm.mp3 arrived but no looping source started: ${JSON.stringify(await opted.page.evaluate(() => window.__pcCue?.starts))}`,
  ).toBeGreaterThan(0);
  console.log(
    `bgm opt-in: boot=0file fetched@${loops.bgm[0].start}(gesture ${gestureAt}) ${loops.bgm[0].kb}kB loopStarts=${loops.starts.length}`,
  );
  await opted.context.close();
});

/* A POP navigation carries no intent, so it is the one cover that cannot be handed a type by the
   control that triggers it. Measured before this round on the production bundle
   (.esbuild-tmp/64-back.mjs, before/after pair): returning from /characters ran the configured
   default `impact`, which was never asked for -- the visitor hovered the CHARACTERS row, and only
   the home row (and the masthead logo) names `impact` -- and it put ui-sfx.mp3 (43 kB) on the wire
   26ms after the back press, so the return trip played the synthesized fallback while the file it
   should already have had arrived. Now the return rides the cover that brought the visitor to the
   page they are leaving, which the intent of that earlier trip already warmed. */
test('the browser back button rides the door it came through and buys nothing on the way', async ({ page }) => {
  const media = () =>
    page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .filter((e) => /\.(mp3|ogg|wav|webp|png|jpg)$/.test(e.name))
        .map((e) => ({
          file: e.name.split('/').pop()!.split('?')[0],
          kb: Math.round((e.transferSize / 1000) * 10) / 10,
          start: Math.round(e.startTime),
        })),
    );

  await page.goto('/');
  await page.waitForTimeout(MENU_WAIT);
  await page.locator('.menu-item[href="/characters"]').first().hover();
  await page.waitForTimeout(500);
  await installPhaseRecorder(page);
  await page.locator('.menu-item[href="/characters"]').first().click();
  await expect(page).toHaveURL(/\/characters$/, { timeout: 10_000 });
  await expect(page.locator('.tr-overlay')).toHaveCount(0, { timeout: 10_000 });
  await page.waitForTimeout(1400);

  const phases = await page.evaluate(() => window.__pcPhases ?? []);
  const forward = phases.find((entry) => entry.phase === 'covering' && entry.type);
  expect(forward?.type, 'the forward trip lost the type its menu row names').toBe('crowd');
  const inHand = await media();
  const door = inHand.filter((m) => m.file.startsWith('crowd-'));
  expect(
    door.map((m) => m.file).sort(),
    `the door this test rides was not bought by the hover: ${inHand.map((m) => m.file).join(' ')}`,
  ).toEqual(['crowd-portrait.webp', 'crowd-still.webp']);

  const phaseCount = phases.length;
  const pressAt = await page.evaluate(() => Math.round(performance.now()));
  await page.goBack({ waitUntil: 'commit' });
  await expect(page).toHaveURL(/\/$/, { timeout: 10_000 });
  await expect(page.locator('.tr-overlay')).toHaveCount(0, { timeout: 10_000 });
  await page.waitForTimeout(1200);

  const after = await page.evaluate(() => window.__pcPhases ?? []);
  expect(after.length, 'the return trip recorded no phase at all: no cover ran').toBeGreaterThan(phaseCount);
  const back = after.slice(phaseCount).find((entry) => entry.phase === 'covering' && entry.type);
  expect(
    back?.type,
    `the return ran ${back?.type ?? 'nothing'}, not the ${forward?.type} that brought the visitor here`,
  ).toBe(forward?.type);
  const boughtOnTheWayBack = (await media()).filter((m) => m.start >= pressAt);
  expect(
    boughtOnTheWayBack,
    `the return bought ${boughtOnTheWayBack.map((m) => `${m.file}/${m.kb}kB`).join(' ')}`,
  ).toEqual([]);
  console.log(
    `back cover: type=${back?.type} door=${door.map((m) => m.file).join('+')} askedAfterPress=${boughtOnTheWayBack.length}`,
  );
});

/* The cover CSS left the render-blocking sheet in round 66, which moves the moment it becomes
   available from "before the first pixel" to "whenever the entry module's fetch finishes". On a
   local cold load that is ~200ms and the curtain is up until past 2s, so nothing notices. On a slow
   connection the covered beat can be reached first, and a cover that starts without its 53.96 kB
   paints a bare DOM: `.tr-overlay` with no `position: fixed` is a stack of art down the left of the
   page for the whole sweep. TransitionProvider races transitionSheet against CHUNK_WAIT_MS beside
   pageChunk for exactly that.
   Two halves, and they prove different things. The first is the wiring: the wait list at the
   covered beat has to name the sheet. That is the half that discriminates -- removing it from the
   list fails here, and nothing else does, because the second half cannot: stalling the sheets by
   5s on this harness also stretches the boot's own observable timeline (covered lands at ~8.1s in
   both the shipped code and the control, i.e. 2.8s *after* the sheet), so the ordering assertions
   below hold either way and are kept as the outcome check they are -- a stalled cover CSS still
   produces a styled reveal and a warm load still has the sheet in hand before the covered beat. */
test('a cover reached before its CSS lands waits for the CSS instead of painting a bare overlay', async ({ page }) => {
  test.setTimeout(180_000);

  const mustersLine =
    /const musters = ([^;]+);/.exec(
      readFileSync(join(process.cwd(), 'src', 'transitions', 'TransitionProvider.tsx'), 'utf8'),
    )?.[1] ?? '';
  expect(mustersLine, 'the covered beat stopped waiting for the destination chunk').toContain('pageChunk');
  expect(mustersLine, 'the covered beat stopped waiting for the cover CSS').toContain('transitionSheet');

  /* Past the covered beat a warm load reaches (3.9s measured here) and inside the cover's own
     patience (covered + CHUNK_WAIT_MS), so the wait is what moves the reveal. */
  const STALL_MS = 5_000;

  const arm = async (target: Page) => {
    await target.evaluate(() => {
      window.__pcCoverCss = { coveredAt: null, revealAt: null, revealPosition: null };
      const tick = () => {
        const state = window.__pcCoverCss!;
        const overlay = document.querySelector('.tr-overlay');
        const phase = overlay?.getAttribute('data-phase');
        if (phase === 'covered' && state.coveredAt === null) state.coveredAt = Math.round(performance.now());
        if (phase === 'revealing' && state.revealAt === null) {
          state.revealAt = Math.round(performance.now());
          state.revealPosition = getComputedStyle(overlay!).position;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  };
  const revealed = (target: Page) =>
    target.waitForFunction(() => window.__pcCoverCss?.revealAt != null, null, { timeout: 30_000 });

  const coverEnd = async (target: Page) =>
    target.evaluate(() =>
      Math.round(
        Math.max(
          0,
          ...performance
            .getEntriesByType('resource')
            .filter((e) => {
              const url = new URL(e.name);
              return /transitions[^/]*\.css/.test(url.pathname) && !url.searchParams.has('url');
            })
            .map((e) => e.responseEnd),
        ),
      ),
    );

  /* The stall has to come from Playwright, not from the server. Holding the two sheet requests
     open on the dev server's own connections starves the rest of the boot: a 3200ms stall measured
     as sheet=3493 against covered=6423, because the curtain, the entry chunk and the face probes
     were all queued behind it -- the wait was never reachable, and the control that removed it
     passed. `fulfill` answers from this process, the other requests keep their own connections, and
     covered stays where the warm run puts it. Fulfilling is faithful here because neither sheet
     contains an @import or a url() -- 66-sheet-shape.log is what checked. */
  const stalled = (url: URL) => /transitions[^/]*\.css/.test(url.pathname) && !url.searchParams.has('url');
  await page.route(stalled, async (route) => {
    const file = route.request().url().includes('transitions-effects') ? 'transitions-effects.css' : 'transitions.css';
    // The sleep is here rather than in an option: `delay` is not a fulfill field in Playwright 1.64.
    await new Promise((resolve) => setTimeout(resolve, STALL_MS));
    await route.fulfill({
      status: 200,
      contentType: 'text/css',
      body: readFileSync(join(process.cwd(), 'src', 'styles', file), 'utf8'),
    });
  });
  await page.goto('/');
  await page.waitForTimeout(MENU_WAIT);
  await arm(page);
  await page.locator('.menu-item[href="/characters"]').first().click();
  await revealed(page);

  const marks = await page.evaluate(() => window.__pcCoverCss!);
  const landed = await coverEnd(page);
  expect(landed, `the stalled sheets answered at ${landed}ms, i.e. the stall did not take`).toBeGreaterThan(
    STALL_MS * 0.7,
  );
  expect(
    marks.revealPosition,
    'the reveal began on an overlay the cover CSS never styled',
  ).toBe('fixed');
  expect(
    marks.revealAt - landed,
    `the reveal started ${landed - marks.revealAt}ms before the cover CSS was in hand at ${landed}ms`,
  ).toBeGreaterThanOrEqual(-60);
  console.log(`stalled cover css: sheet=${landed}ms covered=${marks.coveredAt}ms reveal=${marks.revealAt}ms position=${marks.revealPosition}`);

  // The warm path: same navigation, no stall, and the wait must cost nothing.
  const warm = await page.context().browser()!.newContext({ viewport: { width: 1440, height: 900 } });
  const warmPage = await warm.newPage();
  await warmPage.goto('/');
  await warmPage.waitForTimeout(MENU_WAIT);
  await arm(warmPage);
  await warmPage.locator('.menu-item[href="/characters"]').first().click();
  await revealed(warmPage);
  const warmMarks = await warmPage.evaluate(() => window.__pcCoverCss!);
  const warmLanded = await coverEnd(warmPage);
  /* The warm path is the reason the wait is allowed to exist at all: on a normal load the sheet is
     in hand long before the covered beat, so racing it costs the length of nothing. A gap measured
     between covered and reveal was the obvious way to say that and is the wrong one -- it is
     React's render latency, 408ms on a machine doing nothing, and it does not care whether the
     race is there. What cares is the order the two events land in. */
  expect(
    warmMarks.coveredAt - warmLanded,
    `the covered beat arrived ${warmLanded - (warmMarks.coveredAt ?? 0)}ms before the sheet was parsed at ${warmLanded}ms`,
  ).toBeGreaterThanOrEqual(0);
  await warm.close();
  console.log(
    `warm cover css: sheet=${warmLanded}ms covered=${warmMarks.coveredAt}ms reveal=${warmMarks.revealAt}ms inHandFirst=${
      (warmMarks.coveredAt ?? 0) - warmLanded >= 0
    }`,
  );
});

/* Every breakpoint in this project was a max-width, so 1920 inherited the 1440 layout with
   160px of dead margin per side -- and because the header is full-bleed with only --gutter to
   place it, the wordmark's left edge and the hero title's stopped agreeing. The hero figure had
   its own half of the same story: a flat max-height of 660px is 90% of the stage column at
   1440x900 and 78% at 1920x1080, so the biggest screen the brief names got the smallest art.
   Two numbers pin it, and one guard keeps the fix from eating the 1440 fit it was tuned on. */
test('a 1920 screen gets the composition, not the 1440 layout with margins', async ({ page }) => {
  test.setTimeout(120_000);

  const geometry = async (target: Page) =>
    target.evaluate(() => {
      const box = (sel: string) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) };
      };
      return {
        innerWidth: window.innerWidth,
        innerHeight: window.innerHeight,
        brand: box('.site-header__brand'),
        layout: box('.home__layout'),
        right: box('.home__right'),
        art: box('.char-figure__window'),
        scrollH: document.documentElement.scrollHeight,
      };
    });

  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/');
  await page.waitForSelector('.boot-screen', { state: 'detached', timeout: 30_000 });
  await page.waitForTimeout(MENU_WAIT);
  const wide = await geometry(page);

  expect(wide.layout, 'no home layout').not.toBeNull();
  expect(wide.art, 'no hero art window').not.toBeNull();
  /* The page has to use the width it is given: 90% of 1920 leaves ~96px of margin per side,
     which is the gutter and nothing more. The capped layout measured 1600px of 1920, 83.3%. */
  expect(wide.layout!.width / wide.innerWidth, `home layout took ${wide.layout!.width}px of ${wide.innerWidth}px`)
    .toBeGreaterThanOrEqual(0.9);
  // Same left edge as the wordmark, or the two columns read as separate designs.
  expect(Math.abs(wide.layout!.left - wide.brand!.left), `layout starts at ${wide.layout!.left}, wordmark at ${wide.brand!.left}`)
    .toBeLessThanOrEqual(8);
  /* The art fills its column instead of floating in it. 660px in an 845px column is 0.78; the
     viewport-relative cap reaches 0.95 and anything under 0.88 is the flat number back again. */
  expect(wide.art!.height / wide.right!.height, `hero art ${wide.art!.height}px in a ${wide.right!.height}px column`)
    .toBeGreaterThanOrEqual(0.88);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(MENU_WAIT);
  const tuned = await geometry(page);
  // The brief's one hard size: still exactly one screen tall, with the art no smaller than before.
  expect(tuned.scrollH, `1440x900 home is ${tuned.scrollH}px tall`).toBeLessThanOrEqual(tuned.innerHeight);
  expect(tuned.art!.height, 'the 1440 frame the composition was tuned on').toBeGreaterThanOrEqual(640);
  console.log(
    `1920 geometry: layout=${wide.layout!.width}px (${Math.round((wide.layout!.width / wide.innerWidth) * 100)}%) ` +
      `left=${wide.layout!.left} brand=${wide.brand!.left} art=${wide.art!.width}x${wide.art!.height} ` +
      `of column ${wide.right!.height} || 1440: art=${tuned.art!.width}x${tuned.art!.height} scrollH=${tuned.scrollH}/${tuned.innerHeight}`,
  );
});

/* A legibility census of the rendered DOM. What turns a type choice into a defect is what it paints:
   a 7px tracked label is design, the same 7px on a 300-character sentence is unreadable -- and before
   this round eight rules did the latter, at 8-11.5px with alpha 0.28-0.48, which over --c-bg
   composites to #535353, i.e. 2.5:1 against #101010, under the 4.5:1 WCAG asks of normal text
   (68-legibility.log). The floor is declared in tokens as --fs-note / --c-note; the gate reads the
   floor off the *live* :root and then refuses any painted sentence below it, so a re-hardcoded 9px
   fails even while the token stays honest -- and a lowered token fails the static arm outright. */
test('no sentence paints below the prose legibility floor', async ({ browser }) => {
  test.setTimeout(180_000);
  const read = (relative: string) => readFileSync(join(process.cwd(), ...relative.split('/')), 'utf8').replace(/\r/g, '');

  const tokens = read('src/styles/tokens.css');
  const declaredPx = Number(/--fs-note:\s*([\d.]+)px/.exec(tokens)?.[1] ?? 0);
  const declaredAlpha = Number(/--c-note:\s*rgba\(\s*var\(--c-fg-rgb\)\s*,\s*([\d.]+)\s*\)/.exec(tokens)?.[1] ?? 0);
  expect(declaredPx, `tokens.css declares --fs-note: ${declaredPx}px, want at least 12`).toBeGreaterThanOrEqual(12);
  expect(
    declaredAlpha,
    `tokens.css declares --c-note as ${declaredAlpha} alpha of --c-fg-rgb, want at least 0.6`,
  ).toBeGreaterThanOrEqual(0.6);
  // The five sheets that used to paint below it must consume the token instead of a literal size.
  for (const sheet of [
    'src/styles/route/gallery.css',
    'src/styles/route/projects.css',
    'src/styles/route/characters.css',
    'src/styles/route/settings.css',
    'src/styles/route/about.css',
  ])
    expect(read(sheet), `${sheet} hardcodes its prose size again`).toContain('var(--fs-note)');

  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  /* The classifier is the whole test: 40+ characters containing a terminator are a sentence, and
     nothing shorter is gated. Sizes come from the element that owns the glyphs (an inline <em> is not
     the paragraph's size), alphas from its colour plus any ancestor opacity, and clipped 1x1 text is
     rejected by the owner's own box -- which is what separates a screen-reader-only span from the
     full-width paragraph that carries it. */
  const census = (target: Page) =>
    target.evaluate(() => {
      const root = getComputedStyle(document.documentElement);
      const floorPx = Number.parseFloat(root.getPropertyValue('--fs-note'));
      const floorAlpha = Number.parseFloat(
        /rgba?\([^)]*,\s*([\d.]+)\s*\)/.exec(root.getPropertyValue('--c-note').trim())?.[1] ?? '1',
      );
      const INLINE = new Set(['inline', 'inline-block', 'inline-flex', 'contents']);
      const blocks = new Map<
        Element,
        { rects: DOMRect[]; px: number; alpha: number; text: string; sel: string }
      >();
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let node = walk.nextNode(); node; node = walk.nextNode()) {
        const raw = (node.textContent ?? '').replace(/\s+/g, ' ').trim();
        if (raw.length < 40 || !/[.。!?？:;、]/.test(raw)) continue;
        const owner = node.parentElement;
        if (!owner) continue;
        let el: Element | null = owner;
        while (el && INLINE.has(getComputedStyle(el).display)) el = el.parentElement;
        if (!el || el.closest('[hidden]') || el.closest('template') || el.closest('noscript')) continue;
        const ownerStyle = getComputedStyle(owner);
        if (ownerStyle.display === 'none' || ownerStyle.visibility === 'hidden') continue;
        /* Display type is not prose, and the property that says so is tracking: uppercase at 0.15em or
           wider is how this site sets every kicker, rule label and ticker, and a tracked band reads as
           texture rather than as a sentence. The status ticker is the case this screen exists for -- 116
           characters at 10px / 0.24em. The lookalike that must stay under the floor is the audio hint,
           "BROWSERS REQUIRE A GESTURE BEFORE AUDIO STARTS.", which is 0.06em and untransformed. */
        const tracked = Number.parseFloat(ownerStyle.letterSpacing) / Number.parseFloat(ownerStyle.fontSize);
        if (ownerStyle.textTransform === 'uppercase' && tracked >= 0.15) continue;
        /* The owner's own box, not the block's: a screen-reader-only span is clipped to 1x1 while its
           parent paragraph is a full-width box, and the block check below cannot see the difference.
           This is what keeps .sr-only out of the census -- it used to be a "must wrap to two lines"
           screen, which also exempted every sentence short enough to sit on one line, and three /about
           credo sentences at 11.5px/0.48 hid behind exactly that. */
        const own = owner.getBoundingClientRect();
        if (own.width < 4 || own.height < 4) continue;
        const box = el.getBoundingClientRect();
        if (box.width < 8 || box.height < 8 || box.top > window.innerHeight * 4) continue;
        const entry =
          blocks.get(el) ??
          {
            rects: [],
            px: Number.parseFloat(ownerStyle.fontSize),
            alpha: Number.parseFloat(/rgba?\([^)]*,\s*([\d.]+)\s*\)/.exec(ownerStyle.color)?.[1] ?? '1') *
              Number.parseFloat(ownerStyle.opacity),
            text: '',
            sel: `${el.tagName.toLowerCase()}${
              typeof el.className === 'string' && el.className.trim() ? `.${el.className.trim().split(/\s+/)[0]}` : ''
            }`,
          };
        const range = document.createRange();
        range.selectNodeContents(node);
        for (const rect of range.getClientRects()) if (rect.width > 2 && rect.height > 2) entry.rects.push(rect);
        entry.text += `${raw} `;
        blocks.set(el, entry);
      }
      let count = 0;
      const offenders: string[] = [];
      for (const e of blocks.values()) {
        if (!e.px || !e.rects.length) continue;
        count += 1;
        if (e.px < floorPx || e.alpha < floorAlpha)
          offenders.push(`${e.sel} paints ${e.px}px at ${(e.alpha * 100).toFixed(0)}% over ${e.text.trim().length} chars`);
      }
      return { floorPx, floorAlpha, count, offenders };
    });

  const sweep = async (target: Page, routes: string[]) => {
    const offenders: string[] = [];
    let blocks = 0;
    let floor = { px: 0, alpha: 0 };
    const visit = async (label: string) => {
      const hit = await census(target);
      blocks += hit.count;
      offenders.push(...hit.offenders.map((o) => `${label}: ${o}`));
      floor = { px: hit.floorPx, alpha: hit.floorAlpha };
    };
    for (const route of routes) {
      await target.goto(route);
      await target.waitForSelector('.boot-screen', { state: 'detached', timeout: 30_000 });
      await target.waitForTimeout(MENU_WAIT);
      /* Only the active settings panel is in the DOM, so a single census after clicking through would
         report the last tab and call the other four clean. Each panel is censused on its own. */
      const tabs = route.endsWith('/settings') ? await target.locator('.settings-tab').all() : [];
      if (!tabs.length) {
        await visit(route);
        continue;
      }
      for (const [index, tab] of tabs.entries()) {
        await tab.click();
        await target.waitForTimeout(260);
        await visit(`${route} tab ${index + 1}`);
      }
    }
    return { offenders, blocks, floor };
  };

  const desktop = await sweep(page, ['/', '/characters', '/gallery', '/projects', '/about', '/settings']);
  await page.setViewportSize({ width: 390, height: 844 });
  /* The phone pass is load-bearing: the offender this round found only on mobile lived inside an
     @media arm (.project-feature__copy p dropped to 11.5px), which a desktop-only census cannot see. */
  const phone = await sweep(page, ['/projects', '/gallery', '/settings']);

  // Anti-vacuity: "0 offenders" only means something if the census is looking at prose.
  expect(desktop.blocks, `the census measured only ${desktop.blocks} painted sentences on six routes`).toBeGreaterThanOrEqual(20);
  expect(phone.blocks, `the census measured only ${phone.blocks} painted sentences on three phone routes`).toBeGreaterThanOrEqual(4);
  expect(desktop.offenders, `sentences below the floor at 1440: ${desktop.offenders.join(' | ')}`).toEqual([]);
  expect(phone.offenders, `sentences below the floor at 390: ${phone.offenders.join(' | ')}`).toEqual([]);
  console.log(
    `prose floor: --fs-note=${desktop.floor.px}px --c-note=${(desktop.floor.alpha * 100).toFixed(0)}% alpha ` +
      `|| 1440 ${desktop.blocks} sentences / 0 offenders || 390 ${phone.blocks} sentences / 0 offenders`,
  );
  await context.close();
});
