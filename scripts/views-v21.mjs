// v21: papildu skati (pirmā persona ar precīzu skata virzienu): name,x,z,level,targetX,targetY,targetZ
import { chromium } from 'file:///C:/Users/bauma/OneDrive/Desktop/AircraftMechanic/node_modules/playwright/index.mjs';
import path from 'node:path';
const OUT = path.resolve('..', 'playtest-v21');
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 760 } })).newPage();
page.setDefaultTimeout(180000);
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
const H = (fn, a) => page.evaluate(fn, a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await page.goto('http://localhost:5173/?fresh=1&lang=en&s=' + Date.now());
await page.waitForFunction(() => window.hangar && window.hangar.layoutInfo, null, { timeout: 180000 });
await sleep(1500);
await H(() => { document.getElementById('overlay')?.classList.add('hidden'); for (const id of ['quest', 'help', 'mapbox']) document.getElementById(id)?.classList.add('hidden'); window.hangar.i18n.setLanguage('en'); });
for (const s of (process.env.VIEWS || '').split(';').filter(Boolean)) {
  const [name, x, z, lv, tx, ty, tz, fov] = s.split(',');
  await H(([x, z, lv, tx, ty, tz, fov]) => {
    const h = window.hangar;
    h.teleport(+x, +z, +lv);
    const p = h.player;
    h.cam.firstPerson = true;
    const ey = p.feet + 1.65;
    h.cam.yaw = Math.atan2(-(+tx - p.x), -(+tz - p.z));
    h.cam.pitch = -Math.atan2(+ty - ey, Math.hypot(+tx - p.x, +tz - p.z));
    if (fov) { h.cam.camera.fov = +fov; h.cam.camera.updateProjectionMatrix(); }
  }, [x, z, lv, tx, ty, tz, fov]);
  await sleep(1500);
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
  if (fov) await H(() => { const c = window.hangar.cam.camera; c.fov = 60; c.updateProjectionMatrix(); });
}
console.log('errors', errors.length, errors.slice(0, 3).join('\n'));
await browser.close();
