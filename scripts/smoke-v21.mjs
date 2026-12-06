// v21: ātra pārbaude pārlūkā – ielāde bez kļūdām, galvenie skati
import { chromium } from 'file:///C:/Users/bauma/OneDrive/Desktop/AircraftMechanic/node_modules/playwright/index.mjs';
import path from 'node:path';
const OUT = path.resolve('..', 'playtest-v21');
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 760 } })).newPage();
page.setDefaultTimeout(180000);
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const H = (fn, a) => page.evaluate(fn, a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await page.goto('http://localhost:5173/?fresh=1&lang=en&s=' + Date.now());
await page.waitForFunction(() => window.hangar && window.hangar.layoutInfo, null, { timeout: 180000 });
await sleep(1500);
await H(() => document.getElementById('overlay')?.classList.add('hidden'));
console.log('version', await H(() => window.hangar.layoutInfo().version));
console.log('lift', JSON.stringify(await H(() => window.hangar.aircraftLift())));
console.log('decks', JSON.stringify(await H(() => window.hangar.liftState().map((d) => [d.id, d.h, d.state]))));
const shots = (process.env.SHOTS || '').split(';').filter(Boolean);
for (const s of shots) {
  const [name, x, z, lv, yaw, pitch, dist] = s.split(',');
  await H(([x, z, lv]) => window.hangar.teleport(+x, +z, +lv), [x, z, lv]);
  await H(([y, p, d]) => window.hangar.setCamera(+y, +p, +d), [yaw, pitch, dist]);
  await sleep(1200);
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
}
console.log('errors', errors.length, errors.slice(0, 5).join('\n'));
await browser.close();
