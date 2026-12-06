// v28: ātra pārbaude – ielādes ekrāns, izvēlne, fona kadri (attēliem un kameras ceļa pielāgošanai).
import { chromium } from 'file:///C:/Users/bauma/OneDrive/Desktop/AircraftMechanic/node_modules/playwright/index.mjs';
import path from 'node:path';
const OUT = process.env.PLAYTEST_OUT || 'C:/Users/bauma/HangaraSpele/playtest-v28';
const BASE = 'http://localhost:5173/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 760 } })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
const progress = [];
await page.goto(BASE + '?menu=1&lang=en');
for (let i = 0; i < 400; i++) {
  const p = await page.evaluate(() => ({ pct: document.getElementById('loaderPct')?.textContent, step: document.getElementById('loaderStep')?.textContent, menu: !document.getElementById('startMenu').classList.contains('hidden') }));
  if (!progress.length || progress[progress.length - 1].pct !== p.pct) progress.push(p);
  if (i === 3) await page.screenshot({ path: path.join(OUT, 'loader.png') });
  if (p.menu) break;
  await sleep(100);
}
console.log('progress', JSON.stringify(progress));
await sleep(2500);
await page.screenshot({ path: path.join(OUT, 'menu.png') });
console.log('menuState', JSON.stringify(await page.evaluate(() => window.hangar.menuState())));
if (process.argv.includes('--frames')) {
  await page.evaluate(() => { document.getElementById('startMenu').style.visibility = 'hidden'; });
  for (const s of [0, 1, 2, 3]) { await page.screenshot({ path: path.join(OUT, `glide-${s}.jpg`), type: 'jpeg', quality: 72 }); await sleep(9000); }
}
console.log('errors', errors.slice(0, 15));
await browser.close();
