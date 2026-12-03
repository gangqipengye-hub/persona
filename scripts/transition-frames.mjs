import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const BASE = process.env.PC_BASE ?? 'http://127.0.0.1:5178';
const target = `/${(process.argv[2] ?? 'gallery').replace(/^\/+|\/+$/g, '')}`;
const name = process.argv[3] ?? 'shatter';
const [vw, vh] = (process.argv[4] ?? '1440x900').split('x').map(Number);
const OUT = new URL('../screenshots/frames/', import.meta.url).pathname.replace(/^\//, '');
await mkdir(OUT, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1 });
const page = await context.newPage();
page.on('pageerror', (error) => console.log('PAGE ERROR', error.message));
await page.goto(BASE + '/', { waitUntil: 'networkidle' });
await page.waitForTimeout(2200);

const client = await context.newCDPSession(page);
const frames = [];
client.on('Page.screencastFrame', async (event) => {
  frames.push({ data: event.data, timestamp: event.metadata.timestamp });
  await client.send('Page.screencastFrameAck', { sessionId: event.sessionId }).catch(() => {});
});
await client.send('Page.startScreencast', {
  format: 'jpeg',
  quality: 82,
  maxWidth: vw,
  maxHeight: vh,
  everyNthFrame: 1,
});

const link = page.locator(`.menu-item[href="${target}"]`);
await link.scrollIntoViewIfNeeded();
const box = await link.boundingBox();
if (!box) throw new Error(`Menu item ${target} has no box`);
await page.mouse.move(10, vh - 20);
await page.waitForTimeout(200);
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
await page.waitForTimeout(240);
const clickedAt = Date.now();
await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
await page.waitForTimeout(3200);
await client.send('Page.stopScreencast');

for (let index = 0; index < frames.length; index += 1) {
  const frame = frames[index];
  await writeFile(`${OUT}${name}-frame-${String(index).padStart(3, '0')}.jpg`, Buffer.from(frame.data, 'base64'));
}
const manifest = frames.map((frame, index) => ({
  index,
  file: `${name}-frame-${String(index).padStart(3, '0')}.jpg`,
  offsetMs: Math.round(frame.timestamp * 1000 - clickedAt),
}));
await writeFile(`${OUT}${name}-manifest.json`, JSON.stringify(manifest, null, 2));
await browser.close();
console.log(JSON.stringify({ count: frames.length, manifest: manifest.filter((item) => item.offsetMs >= -50).slice(0, 12) }, null, 2));
