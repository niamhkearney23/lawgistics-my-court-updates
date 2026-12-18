/**
 * Draws the site's icon files from the one drawing in public/img/favicon.svg.
 *
 *   node scripts/site-icons.mjs
 *
 * Run it whenever that drawing changes, and commit what it writes:
 *
 *   public/favicon.ico               16, 32 and 48 pixels, for browser tabs and for anything that asks for /favicon.ico
 *   public/img/icon-192.png          192 pixels, for search results and Android
 *   public/img/apple-touch-icon.png  180 pixels, for an iPhone's home screen
 *
 * The pages link to these and not to the drawing itself: Google Search lists the picture formats it reads for a
 * site's icon (BMP, GIF, ICO, PNG, JPEG, PPM and TIFF), and SVG is not on the list. A test fails if a file is
 * missing or is not the size its name says.
 *
 * It needs Playwright with Chromium on the machine that runs it (`npm install --no-save playwright`, then
 * `npx playwright install chromium`). The site itself does not need either.
 */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = createRequire(import.meta.url)('playwright');
const out = (...parts) => path.join(root, 'public', ...parts);
const drawing = fs.readFileSync(out('img', 'favicon.svg'), 'utf8');

/** An .ico file that holds each picture as it is. Every current browser and image library reads PNG inside ICO. */
function ico(pictures) {
  const head = Buffer.alloc(6 + 16 * pictures.length);
  head.writeUInt16LE(0, 0); // reserved
  head.writeUInt16LE(1, 2); // 1 = icon
  head.writeUInt16LE(pictures.length, 4);
  let at = head.length;
  pictures.forEach(({ size, png }, i) => {
    const e = 6 + 16 * i;
    head.writeUInt8(size, e); // width
    head.writeUInt8(size, e + 1); // height
    head.writeUInt8(0, e + 2); // no palette
    head.writeUInt8(0, e + 3); // reserved
    head.writeUInt16LE(1, e + 4); // colour planes
    head.writeUInt16LE(32, e + 6); // bits per pixel
    head.writeUInt32LE(png.length, e + 8);
    head.writeUInt32LE(at, e + 12);
    at += png.length;
  });
  return Buffer.concat([head, ...pictures.map((p) => p.png)]);
}

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 256, height: 256 }, deviceScaleFactor: 1 });
  const draw = async (size) => {
    await page.setContent(`<!doctype html><style>html, body { margin: 0; } svg { display: block; width: ${size}px; height: ${size}px; }</style>${drawing}`);
    return page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: size, height: size } });
  };
  const small = [];
  for (const size of [16, 32, 48]) small.push({ size, png: await draw(size) });
  const files = [
    [out('favicon.ico'), ico(small)],
    [out('img', 'icon-192.png'), await draw(192)],
    [out('img', 'apple-touch-icon.png'), await draw(180)],
  ];
  for (const [file, bytes] of files) {
    fs.writeFileSync(file, bytes);
    console.log(`${path.relative(root, file)}  ${bytes.length} bytes`);
  }
} finally {
  await browser.close();
}
