// v16: ātra pārbaude – ielāde, kļūdas konsolē, ekrānuzņēmumi norādītās vietās.
// node scripts/smoke-v16.mjs "nosaukums:x,z,līmenis,yaw,pitch,dist[,fp]" ...
import { chromium } from 'file:///C:/Users/bauma/OneDrive/Desktop/AircraftMechanic/node_modules/playwright/index.mjs';
import path from 'node:path';
const OUT = process.env.PLAYTEST_OUT || 'C:/Users/bauma/HangaraSpele/playtest-v16';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); if (m.text().includes('[H04]')) console.log(m.text()); });
const H = (fn, arg) => page.evaluate(fn, arg);
await page.goto((process.env.PLAYTEST_URL || 'http://localhost:5173/') + '?fresh=1&' + (process.env.Q || ''));
try { await page.waitForFunction(() => window.hangar && window.hangar.layoutInfo, null, { timeout: 60000 }); } catch (e) { console.log('NEIELĀDĒJĀS', errors.join(' || ')); await browser.close(); process.exit(1); }
await H(() => document.getElementById('overlay')?.classList.add('hidden'));
await sleep(1500);
for (const arg of process.argv.slice(2)) {
  const [name, spec] = arg.split(':');
  const [x, z, lv, yaw, pitch, dist, fp] = spec.split(',');
  await H(([x, z, lv, yaw, pitch, dist, fp]) => {
    const h = window.hangar;
    h.teleport(+x, +z, +lv);
    h.cam.firstPerson = fp === 'fp';
    h.setCamera(+yaw, +pitch, +dist);
  }, [x, z, lv, yaw, pitch, dist, fp]);
  await sleep(900);
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
  console.log('shot', name, JSON.stringify(await H(() => { const s = window.hangar.state(); return { x: s.x.toFixed(2), z: s.z.toFixed(2), feet: s.feet.toFixed(2), cam: s.cam.pos }; })));
}
console.log('errors:', errors.length ? errors.slice(0, 10).join('\n') : 'nav');
await browser.close();
