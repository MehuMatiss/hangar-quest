// v11 pārlūka izspēle pret īsto serveri (npm start → http://localhost:5173/): lēcieni pie barjerām un no mezanīna,
// platformu stumšana, ieeja/izeja abās lidmašīnās, mezanīns un astes doks, telpas un uzraksti, drošība, visi kvesti.
// Palaišana: node scripts/playtest-v11.mjs   (serverim jāstrādā; cita adrese: PLAYTEST_URL=...)
// salons, trieciena defekts, darbu saraksts, saglabāšana. Palaišana: node scripts/playtest-v10.mjs
import { chromium } from 'file:///C:/Users/bauma/OneDrive/Desktop/AircraftMechanic/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
const OUT = process.env.PLAYTEST_OUT || path.join(ROOT, '..', 'playtest-v11');
fs.mkdirSync(OUT, { recursive: true });
const BASE = process.env.PLAYTEST_URL || 'http://localhost:5173/';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.css': 'text/css' };

const results = [];
const check = (name, ok, info = '') => { results.push({ name, ok: !!ok, info }); console.log(`${ok ? 'OK ' : 'FAIL'} ${name}${info ? ' – ' + info : ''}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
const page = await ctx.newPage();
page.setDefaultTimeout(90000);
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

const H = (fn, arg) => page.evaluate(fn, arg);
const st = () => H(() => window.hangar.state());
async function load(q = '') {
  await page.goto(BASE + q);
  await page.waitForFunction(() => window.hangar && window.hangar.runner, null, { timeout: 60000 });
  await H(() => document.getElementById('overlay')?.classList.add('hidden'));
  await sleep(400);
}
async function key(code, ms = 110) { await page.keyboard.down(code); await sleep(ms); await page.keyboard.up(code); await sleep(160); }
async function tp(x, z, lv = 0) { await H(([x, z, lv]) => window.hangar.teleport(x, z, lv), [x, z, lv]); await sleep(200); }
async function face(x, z, dist = 5, pitch = -0.25) { await H(([x, z, d, p]) => { const s = window.hangar.player; window.hangar.setCamera(Math.atan2(-(x - s.x), -(z - s.z)), p, d); }, [x, z, dist, pitch]); await sleep(150); }
async function npc(id) { return H((id) => { const n = window.hangar.npcs.byId(id); return { x: n.x, z: n.z, feet: n.feet, mode: n.mode }; }, id); }
async function talk(id) {
  const n = await npc(id);
  await tp(n.x - 1.3, n.z, n.feet > 3 ? 1 : 0);
  await face(n.x, n.z);
  await key('KeyE');
}
/** Iziet cauri dialogam: E rindām, izvēlas `picks` secībā (1-based), līdz aizveras. */
async function runDialog(picks = [], log = []) {
  for (let i = 0; i < 40; i++) {
    const d = await H(() => window.hangar.state().dialog);
    if (!d) return log;
    if (d.line) log.push(d.line.text);
    if (d.choosing) await key(`Digit${picks.shift() ?? 1}`);
    else await key('KeyE');
  }
  return log;
}
async function waitFor(fn, arg, secs = 60, stepMs = 250) {
  for (let i = 0; i < (secs * 1000) / stepMs; i++) {
    if (await H(fn, arg)) return true;
    await sleep(stepMs);
  }
  return false;
}
const stepIs = (id) => waitFor((id) => window.hangar.runner.step?.id === id || (id === null && !window.hangar.runner.active), id, 5);

// ---------------------------------------------------------------- palīgi v11
const Y1 = 4.5;
/** Kustības virziens (sin a, cos a) ar W: kameras yaw = a + π. */
const yawFor = (a) => a + Math.PI;
const inside = () => H(() => { const h = window.hangar; const p = h.player; return h.physics.blocked(p.x, p.z, p.feet, h.PLAYER.radius, p.height); });
async function hold(code, ms) { await page.keyboard.down(code); await sleep(ms); await page.keyboard.up(code); }
/** Lēciens ar īstiem taustiņiem: kamera virzienā a, W + Space; atgriež stāvokli pēc piezemēšanās. */
async function jumpToward(x, z, lv, a, { run = false, ms = 700 } = {}) {
  await tp(x, z, lv);
  await H((yaw) => window.hangar.setCamera(yaw, -0.3, 4), yawFor(a));
  await sleep(150);
  if (run) await page.keyboard.down('ShiftLeft');
  await page.keyboard.down('KeyW');
  await sleep(60);
  await page.keyboard.press('Space');
  await sleep(ms);
  await page.keyboard.up('KeyW');
  if (run) await page.keyboard.up('ShiftLeft');
  await waitFor(() => window.hangar.player.grounded, null, 3, 50);
  await sleep(150);
  return st();
}
/** Vai pēc piezemēšanās var uzreiz aiziet (W 0,6 s kādā no 8 virzieniem). */
async function walkAway() {
  const p0 = await st();
  for (let k = 0; k < 8; k++) {
    await H((yaw) => window.hangar.setCamera(yaw, -0.3, 4), (k / 8) * Math.PI * 2);
    await hold('KeyW', 450);
    const p1 = await st();
    if (Math.hypot(p1.x - p0.x, p1.z - p0.z) > 0.5) return { ok: true, d: Math.hypot(p1.x - p0.x, p1.z - p0.z), k };
  }
  return { ok: false };
}
async function walkPath(x, z, level, r = 0.8, feet = null, secs = 90) {
  let path = null;
  // BFS režģis (0,25 m) dažkārt nepamana šauru eju no konkrētas sākuma vietas – tad paiet mazliet un mēģina vēlreiz
  for (let k = 0; k < 4 && !path; k++) {
    path = await H(([x, z, level, r, feet]) => window.hangar.pathTo(x, z, level, r, feet), [x, z, level, r, feet]);
    if (!path) await hold(['KeyD', 'KeyA', 'KeyS', 'KeyW'][k], 120);
  }
  if (!path) return { ok: false, why: 'nav ceļa' };
  await H((p) => window.hangar.startAutopilot(p), path);
  await page.keyboard.down('KeyW');
  const ok = await waitFor(() => window.hangar.autopilotState()?.arrived, null, secs, 200);
  await page.keyboard.up('KeyW');
  await H(() => window.hangar.stopAutopilot());
  await sleep(200);
  return { ok, n: path.length };
}

// ---------------------------------------------------------------- sākums, plānojums, uzraksti
await load();
await H(() => localStorage.removeItem('h04.save.v1'));
await load('?fresh=1');
let s = await st();
const info = await H(() => window.hangar.layoutInfo());
check('ielādējas v11 plānojums bez kļūdām', errors.length === 0 && /H04-v1[1-9]/.test(info.version), `${info.version} ${errors.join('|')}`);
const facility = await H(() => window.hangar.labelText('world.room.0.16'));
check('16. telpa uz grīdas un plāksnēs: "Facility"', /(^| | )Facility$/.test(facility || ''), facility);
const plates = await H(() => window.hangar.plates());
check('pie telpu ieejām ir nosaukumu plāksnes', plates.length > 60 && plates.some((q) => q.room === '16') && plates.some((q) => q.room === 'WC') && plates.some((q) => q.room === '13'), `${plates.length} plāksnes`);
await H(() => window.hangar.i18n.setLanguage('en'));
await sleep(300);
const enPlate = await H(() => window.hangar.labelText('world.room.0.13'));
await H(() => window.hangar.i18n.setLanguage('lv'));
check('plāksnes pārtulkojas (EN)', /Avionics room$/.test(enPlate || ''), enPlate);

// ---------------------------------------------------------------- 1. lēcieni
const jumps = [];
// a) blakus galerijas malas margai (x 61) – agrāk iestrēga; taisni, slīpi, skrienot
for (const [x, z, a, run] of [[61.47, 34.21, (9 / 16) * Math.PI * 2, false], [61.6, 30, -Math.PI / 2 - 0.5, true], [61.6, 70, -Math.PI / 2 + 0.4, false], [64.47, 41.47, (9 / 16) * Math.PI * 2, false]]) {
  const r = await jumpToward(x, z, 1, a, { run });
  const stuck = await inside();
  const away = await walkAway();
  jumps.push({ x, z, ok: !stuck && away.ok && Math.abs(r.feet - Y1) < 0.6, at: `${r.x.toFixed(2)},${r.z.toFixed(2)},${r.feet.toFixed(2)}` });
}
check('lēcieni blakus barjerai (mezanīna marga, taisni un slīpi): neiestrēgst, uzreiz var aiziet', jumps.every((j) => j.ok), jumps.map((j) => `${j.ok ? 'ok' : 'IESTRĒGA'}@${j.at}`).join(' '));
await jumpToward(61.6, 30, 1, -Math.PI / 2 - 0.5, { run: true });
await H(() => window.hangar.setCamera(Math.PI / 2 + 0.3, -0.25, 4));
await sleep(300);
await page.screenshot({ path: `${OUT}/01-jump-rail.png` });
// b) mezanīnā pie sienas: pie astes doka izgriezuma margas un D1 kāpnēm gar austrumu sienu (agrāk iestrēga kāpņu norobežojumā)
const wallJumps = [];
for (const [x, z, a] of [[68.47, 21.77, (5 / 16) * Math.PI * 2], [69.6, 14.6, 0.2], [70.3, 22.6, 0], [68.3, 81.9, 0.6]]) {
  const r = await jumpToward(x, z, 1, a, { run: true, ms: 900 });
  const stuck = await inside();
  const away = await walkAway();
  wallJumps.push({ ok: !stuck && away.ok, at: `${r.x.toFixed(2)},${r.z.toFixed(2)},${r.feet.toFixed(2)}` });
}
// c) no mezanīna lejā: no astes doka 1. līmeņa pie sienas uz mezanīnu (pāri kāpņu atverei / malai) un no galerijas kāpnēm G3 augšas
for (const [x, z, feet, a] of [[69.9, 21.6, null, Math.PI], [62.5, 95.6, Y1, 0]]) {
  if (feet === null) { await tp(65, 22, 1); const p = await H(() => window.hangar.pathTo(69.95, 21.6, 1, 0.4, 7.6)); if (p) { await H((p) => { const e = p[p.length - 1]; Object.assign(window.hangar.player, { x: e.x, z: e.z, feet: e.feet, vy: 0, grounded: true }); }, p); } }
  else await tp(x, z, 1);
  await H((yaw) => window.hangar.setCamera(yaw, -0.3, 4), yawFor(a));
  await page.keyboard.down('KeyW'); await sleep(60); await page.keyboard.press('Space'); await sleep(900); await page.keyboard.up('KeyW');
  await waitFor(() => window.hangar.player.grounded, null, 4, 50);
  await sleep(200);
  const r = await st();
  const stuck = await inside();
  const away = await walkAway();
  wallJumps.push({ ok: !stuck && away.ok, at: `${r.x.toFixed(2)},${r.z.toFixed(2)},${r.feet.toFixed(2)}` });
}
check('lēcieni mezanīnā pie sienas un no mezanīna / doka lejā: piezemējas brīvi, uzreiz var aiziet', wallJumps.every((j) => j.ok), wallJumps.map((j) => `${j.ok ? 'ok' : 'IESTRĒGA'}@${j.at}`).join(' '));
// d) "Atsprūst" poga – rezerves iespēja (strādā arī tad, ja tēls kaut kur iespiests)
await tp(60, 50);
await H(() => Object.assign(window.hangar.player, { x: 61.0, z: 30, feet: 4.5 }));
await page.click('#unstuck');
await sleep(400);
const fl = await H(() => document.getElementById('flash').textContent);
check('poga "Atsprūst" darbojas kā rezerve', !(await inside()) && /Pārvietots|Moved/.test(fl), fl);

// ---------------------------------------------------------------- mezanīns un astes doks
await tp(50, 106);
let w = await walkPath(66, 45, 1, 0.8);
s = await st();
check('pa G kāpnēm uz mezanīnu (autopilots, W)', w.ok && Math.abs(s.feet - Y1) < 0.05, `${JSON.stringify(w)} feet ${s.feet}`);
w = await walkPath(62.4, 22.0, 1, 0.5, 7.6, 60);
s = await st();
check('no mezanīna pa D1 kāpnēm uz pacelto astes doku TD-A (7,6 m)', w.ok && Math.abs(s.feet - 7.6) < 0.05, `${JSON.stringify(w)} feet ${s.feet}`);
await H(() => window.hangar.setCamera(-Math.PI / 2 + 0.25, 0.15, 6));
await sleep(400);
await page.screenshot({ path: `${OUT}/02-taildock-bay1.png` });
w = await walkPath(69.5, 33, 1, 0.8, null, 60);
s = await st();
check('no astes doka atpakaļ uz mezanīnu', w.ok && Math.abs(s.feet - Y1) < 0.05, `feet ${s.feet}`);
await tp(40, 25, 0);
await H(() => window.hangar.setCamera(-Math.PI / 2 - 0.15, 0.32, 16));
await sleep(500);
await page.screenshot({ path: `${OUT}/03-bay1-sign.png` });
await tp(40, 85.4, 0);
await H(() => window.hangar.setCamera(-Math.PI / 2 + 0.15, 0.32, 16));
await sleep(500);
await page.screenshot({ path: `${OUT}/04-bay2-sign.png` });

// ---------------------------------------------------------------- 4. dzinēju platforma: stumt, atlaist, apstājas pie lidmašīnas un sienas
const pl = await H(() => { const h = window.hangar; const p = h.movables.byId.get('PL-A1'); const g = h.movables.gripWorld(p, 0); return { x: p.x, z: p.z, gx: g.x, gz: g.z }; });
await tp(pl.gx, pl.gz); await face(pl.x, pl.z - 3, 5, -0.35);
await key('KeyE');
s = await st();
const grabbed = s.held === 'PL-A1';
await page.keyboard.down('KeyW'); await sleep(5000); await page.keyboard.up('KeyW');
const flA = await H(() => document.getElementById('flash').textContent);
const plA = await H(() => { const h = window.hangar; const p = h.movables.byId.get('PL-A1'); return { z: p.z, col: h.movables.collides(p, p) }; });
await page.screenshot({ path: `${OUT}/05-engine-platform.png` });
await key('KeyE');
s = await st();
check('dzinēja platforma: satver (E), stumj (W), apstājas pie lidmašīnas, atlaiž (E)', grabbed && plA.z < pl.z - 0.3 && plA.col === null && /lidmašīna|aircraft/i.test(flA) && s.held === null, `z ${pl.z.toFixed(2)} → ${plA.z.toFixed(2)}; "${flA}"`);
const pl2 = await H(() => { const h = window.hangar; const p = h.movables.byId.get('PL-A2'); const g = h.movables.gripWorld(p, 0); return { x: p.x, z: p.z, gx: g.x, gz: g.z }; });
await tp(pl2.gx, pl2.gz); await face(pl2.x, pl2.z + 3, 5, -0.35);
await key('KeyE');
await page.keyboard.down('KeyS');
await waitFor(() => { const p = window.hangar.movables.byId.get('PL-A2'); const z = p.z; return new Promise((r) => setTimeout(() => r(Math.abs(window.hangar.movables.byId.get('PL-A2').z - z) < 1e-4), 400)); }, null, 40, 100);
await page.keyboard.up('KeyS');
const flW = await H(() => document.getElementById('flash').textContent);
const plW = await H(() => { const h = window.hangar; const p = h.movables.byId.get('PL-A2'); return { z: p.z, col: h.movables.collides(p, p) }; });
await key('KeyE');
check('dzinēja platforma velkot apstājas pie sienas / objekta (nav sadursmes)', plW.z < pl2.z - 5 && plW.col === null, `z ${pl2.z.toFixed(2)} → ${plW.z.toFixed(2)}; "${flW}"`);
await page.screenshot({ path: `${OUT}/06-engine-platform-wall.png` });

// spārnu doks
const wd = await H(() => window.hangar.structures().find((q) => q.id === 'WD-A-S'));
await tp(wd.x + 3.6, wd.z);
await H(() => window.hangar.setCamera(Math.PI / 2, -0.2, 4)); // skats uz −x
await hold('KeyW', 1700);
s = await st();
const head = s.feet + 1.8;
await H(() => window.hangar.setCamera(Math.PI / 2 + 0.9, 0.1, 6));
await sleep(400);
await page.screenshot({ path: `${OUT}/07-wing-dock.png` });
check('spārnu doks: uzkāpj uz klāja (2,0 m) zem spārna, galva nesaduras', Math.abs(s.feet - 2.0) < 0.05 && !(await inside()), `feet ${s.feet.toFixed(2)}, galva ${head.toFixed(2)} m`);
await tp(36, 25, 0);
await H(() => window.hangar.setCamera(-Math.PI / 2 - 0.5, 0.45, 26));
await sleep(500);
await page.screenshot({ path: `${OUT}/08-bay1-overview.png` });

// ---------------------------------------------------------------- 5. abas lidmašīnas: durvju platforma, ieeja, pilotu kabīnes durvis, izeja
for (const [ac, mp] of [['A', 'MP-A1'], ['C', 'MP-C1']]) {
  const p0 = await H((id) => { const p = window.hangar.movables.byId.get(id); return { x: p.x, z: p.z }; }, mp);
  await tp(p0.x - 0.55, p0.z + 2.25); await face(p0.x, p0.z - 3, 6, -0.3);
  await key('KeyE');
  await page.keyboard.down('ShiftLeft'); await page.keyboard.down('KeyW');
  const docked = await waitFor(([ac, mp]) => window.hangar.state().aircraftDoors[`${ac}-L1`]?.docked === mp, [ac, mp], 25, 200);
  await page.keyboard.up('KeyW'); await page.keyboard.up('ShiftLeft');
  await key('KeyE');
  await sleep(1800);
  s = await st();
  const door = s.aircraftDoors[`${ac}-L1`];
  const pd = await H((id) => { const p = window.hangar.movables.byId.get(id); return { x: p.x, z: p.z }; }, mp);
  // skats no ārpuses uz atvērto aili
  await tp(pd.x + 3.2, pd.z + 1.0);
  await H(([x, z]) => { const h = window.hangar; const p = h.player; h.setCamera(Math.atan2(-(x - p.x), -(z - p.z)), 0.12, 3.5); }, [pd.x - 0.2, pd.z - 2.3]);
  await sleep(600);
  await page.screenshot({ path: `${OUT}/09-${ac}-door-opening.png` });
  // iekšā: pa kāpnēm, klāju un aili
  const nose = await H((id) => window.hangar.layout.aircraft.find((a) => a.id === id).nose, ac);
  await tp(pd.x, pd.z + 2.6);
  await H(() => window.hangar.setCamera(0, -0.25, 4));
  await page.keyboard.down('KeyW');
  await waitFor((zc) => window.hangar.player.z < zc + 0.4, nose[1], 8, 50);
  await page.keyboard.up('KeyW');
  await sleep(300);
  s = await st();
  const inCabin = Math.abs(s.feet - 2.9) < 0.05 && s.z < nose[1] + 1.6;
  // uz priekšu pie pilotu kabīnes durvīm
  await H(() => window.hangar.setCamera(Math.PI / 2, -0.1, 2.0)); // uz −x
  await hold('KeyW', 1200);
  await sleep(300);
  const sc = await st();
  await H(() => window.hangar.setCamera(Math.PI / 2, 0.02, 1.8));
  await H(() => { window.hangar.cam.firstPerson = true; });
  await sleep(500);
  await page.screenshot({ path: `${OUT}/10-${ac}-cockpit-door.png` });
  await H(() => { window.hangar.cam.firstPerson = false; });
  // atpakaļ pie durvīm un ārā
  await H(() => window.hangar.setCamera(-Math.PI / 2, -0.1, 2.0)); // uz +x
  // atpakaļ uz durvju ailu (autopilots groza kameru, kustība – ar W), tad ārā
  const back = await walkPath(pd.x, nose[1] + 0.9, 0, 0.45, 2.9, 20);
  const atDoor = await st();
  await H(() => window.hangar.setCamera(Math.PI, -0.25, 3)); // uz +z
  await page.keyboard.down('KeyW');
  const out = await waitFor((z) => window.hangar.player.z > z && window.hangar.player.feet < 0.05, pd.z + 1.5, 10, 50);
  await page.keyboard.up('KeyW');
  s = await st();
  check(`${ac}: platforma pie L1 → durvis atveras, iekšā salonā, pilotu kabīnes durvis priekšā, ārā pa to pašu aili un pa kāpnēm lejā`,
    docked && door?.t > 0.9 && inCabin && sc.x < nose[0] + 3.7 && out && !(await inside()),
    `durvis ${JSON.stringify(door)}, salonā ${inCabin}, pie kabīnes x ${sc.x.toFixed(2)} (starpsiena ${(nose[0] + 3).toFixed(2)}), ārā ${out}, atpakaļ pie durvīm ${back.ok} (${atDoor.x.toFixed(2)}, ${atDoor.z.toFixed(2)})`);
}

// ---------------------------------------------------------------- 2. telpas: ekrānuzņēmumi
const shots = [
  ['11-wc', 80.5, 11.2, 0, [72.6, 13.6], 3.2, -0.15],
  ['12-wc-cubicles', 73.5, 11.0, 0, [73.2, 14.0], 2.0, -0.1],
  ['13-breakroom', 77.8, 21.6, 0, [77.8, 24.4], 3.0, -0.05],
  ['14-sheetmetal', 9.0, -10.5, 0, [4.0, -14.0], 4.5, -0.25],
  ['15-poster', 2.4, -6.5, 0, [0.1, -6.5], 1.6, 0.25],
  ['16-avionics', 78.6, 62.1, 0, [82.5, 62.1], 3.4, -0.15],
  ['17-bonding', 81.8, 63.6, 0, [84.2, 63.6], 2.2, 0.0],
  ['18-safety-north', 21.8, 3.2, 0, [21.8, 0.2], 3.2, -0.25],
  ['19-safety-east', 68.4, 41.2, 0, [70.8, 41.2], 3.2, -0.2],
  ['20-plates-hall', 66.5, 19.4, 0, [71, 19.4], 5.0, -0.05],
  ['21-plate-facility', 66.5, 89.6, 0, [71, 89.6], 4.5, -0.05],
];
for (const [name, x, z, lv, [lx, lz], dist, pitch] of shots) {
  await tp(x, z, lv);
  await H(([lx, lz, dist, pitch]) => { const h = window.hangar; const p = h.player; h.setCamera(Math.atan2(-(lx - p.x), -(lz - p.z)), pitch, dist); }, [lx, lz, dist, pitch]);
  await sleep(500);
  await page.screenshot({ path: `${OUT}/${name}.png` });
}
const fe = await H(() => window.hangar.safetyTarget('FE-03'));
const sl = await H(() => window.hangar.safety());
check('drošības aprīkojums ar stabiliem id (kvestiem: safetyTarget)', fe?.id === 'FE-03' && sl.filter((q) => q.kind === 'extinguisher').length >= 10 && sl.filter((q) => q.kind === 'firstAid').length >= 2, `${sl.map((q) => q.id).join(',')}`);

// ---------------------------------------------------------------- esošie kvesti (Pete → Toolstore → Danny → darbu saraksts) ar jaunajām A koordinātām
await H(() => localStorage.removeItem('h04.save.v1'));
// ---------------------------------------------------------------- sākums
await load();
await H(() => localStorage.removeItem('h04.save.v1'));
await load('?fresh=1');
s = await st();
check('ielādējas bez kļūdām; sākas Pete kvests civilās drēbēs', errors.length === 0 && s.quest === 'intro-pete' && s.outfit === 'casual', `${s.quest} ${s.outfit} ${errors.join('|')}`);
await page.screenshot({ path: `${OUT}/q01-start.png` });

// ---------------------------------------------------------------- Pete
await talk('pete');
let log = [];
let d0 = await H(() => window.hangar.state().dialog);
check('Pete dialogs atveras', d0?.id === 'pete.welcome', JSON.stringify(d0?.line));
// rindas līdz izvēlēm
for (let i = 0; i < 5 && !(await H(() => window.hangar.state().dialog?.choosing)); i++) await key('KeyE');
const opts = (await H(() => window.hangar.state().dialog)).options;
await page.screenshot({ path: `${OUT}/q02-pete-choices.png` });
await key('Digit1'); // "Do I get a uniform that fits?"
const qLine = (await H(() => window.hangar.state().dialog?.line))?.text;
await key('KeyE');
const aLine = (await H(() => window.hangar.state().dialog?.line))?.text;
await page.screenshot({ path: `${OUT}/q03-pete-answer.png` });
check('dialoga izvēle: jautājums un Pete atbilde', opts.length === 3 && /formu, kas der|uniform that fits/.test(qLine) && /pārējo teikuma|rest of that sentence/.test(aLine), `"${qLine}" → "${aLine}"`);
log = await runDialog([2, 1]);
s = await st();
check('pēc dialoga – solis „drēbes”', s.step === 'clothes', s.step);
let tg = await H(() => window.hangar.runner.target());
await tp(tg.x, tg.z, 1); await face(83.7, 38.5);
await page.screenshot({ path: `${OUT}/q04-clothes.png` });
await key('KeyE');
s = await st();
check('darba drēbes paņemtas', s.step === 'change', s.step);
tg = await H(() => window.hangar.runner.target());
await tp(tg.x, tg.z, 1); await face(84, 16.6);
// turēt E, līdz solis mainās (zemā kadru ātrumā spēles laiks rit lēnāk)
await page.keyboard.down('KeyE');
await waitFor(() => window.hangar.runner.step?.id !== 'change', null, 12, 200);
await page.keyboard.up('KeyE'); await sleep(300);
s = await st();
const shirt = await H(() => window.hangar.hero.mats.shirt.color.getHex());
check('pārģērbies: apģērbs redzami mainījies', s.outfit === 'uniform' && shirt === 0x1f3a5f && s.step === 'back', `outfit ${s.outfit}, krekls #${shirt.toString(16)}`);
await face(84, 16.6, 3.2, -0.1);
await H(() => { const s = window.hangar.player; window.hangar.setCamera(Math.PI / 2 + 0.6, -0.15, 3.2); });
await sleep(500);
await page.screenshot({ path: `${OUT}/q05-uniform.png` });
await talk('pete');
await runDialog([1, 1]);
s = await st();
check('Pete kvests pabeigts → Toolstore', s.completed.includes('intro-pete') && s.quest === 'intro-toolstore' && s.access.toolstore === 'training', `${s.quest} ${s.access.toolstore}`);

// ---------------------------------------------------------------- Toolstore
await tp(69.8, 48.9); await face(71, 48.9);
const pk = await H(() => window.hangar.prompt());
await key('KeyE'); await sleep(900);
s = await st();
check('pieklauvē → Tony ielaiž', s.step === 'tour' && !s.doors['toolstore-main'].blocking, `uzvedne "${pk}"`);
const told = new Set();
let shot = false;
for (let i = 0; i < 240 && (await H(() => window.hangar.runner.step?.id)) === 'tour'; i++) {
  const t = await npc('tony');
  const pl = await st();
  if (Math.hypot(pl.x - t.x, pl.z - t.z) > 2.5 && t.mode === 'idle') { await tp(t.x - 1.6, t.z + 0.3); await face(t.x, t.z, 4); }
  const txt = await H(() => window.hangar.npcs.byId('tony').lastText);
  if (txt) told.add(txt);
  if (!shot && told.size >= 3) { shot = true; await page.screenshot({ path: `${OUT}/q06-tony-tour.png` }); }
  await sleep(500);
}
s = await st();
check('Tony izrāda Toolstore (6 vietas) un iedod karti', told.size >= 6 && s.access.toolstore === 'card' && s.step === 'exit', `${told.size} rindas; ${[...told].slice(0, 3).join(' | ')}`);
await tp(69.6, 48.9); await face(71, 48.9);
await sleep(7000); // durvis aizveras
await key('KeyE'); await sleep(900);
s = await st();
check('no ārpuses atver ar karti → kvests pabeigts', s.completed.includes('intro-toolstore') && s.quest === 'intro-danny', s.quest);

// ---------------------------------------------------------------- Danny
await tp(46.8, -15.3); await face(46.8, -18.6, 5);
await sleep(600);
await page.screenshot({ path: `${OUT}/q07-meeting.png` });
const md = await H(() => window.hangar.state().dialog);
check("sapulce Check Runners' Room – Danny dialogs", md?.id === 'danny.meeting', md?.line?.text);
await runDialog([1, 1]);
s = await st();
check('solis: stumšana', s.step === 'push', s.step);
const crewOk = await waitFor(() => window.hangar.movables.byId.get('MP-A2').crewHeld.size === 3, null, 90, 500);
check('brigāde ieņem 3 stūrus', crewOk);
const g0 = await H(() => window.hangar.movables.gripWorld(window.hangar.movables.byId.get('MP-A2'), 0));
await tp(g0.x, g0.z); await face(27.74, 30, 7, -0.35);
await key('KeyE');
s = await st();
check('spēlētājs ieņem ceturto stūri', s.held === 'MP-A2', s.held);
await page.keyboard.down('KeyW'); await sleep(4000); await page.keyboard.up('KeyW');
await page.screenshot({ path: `${OUT}/q08-crew-push.png` });
// atstāj stūri uz brīdi
await key('KeyE');
const zLeft = await H(() => window.hangar.movables.byId.get('MP-A2').z);
await tp(g0.x - 3, g0.z - 2); await sleep(1500);
const zStill = await H(() => window.hangar.movables.byId.get('MP-A2').z);
const g1 = await H(() => window.hangar.movables.gripWorld(window.hangar.movables.byId.get('MP-A2'), 0));
await tp(g1.x, g1.z); await face(27.74, 30, 7, -0.35);
await key('KeyE');
s = await st();
check('var atstāt stūri un atgriezties (platforma stāv, kvests turpinās)', zLeft === zStill && s.held === 'MP-A2' && s.step === 'push', `z ${zLeft.toFixed(2)}`);
await page.keyboard.down('KeyW');
await waitFor(() => window.hangar.runner.step?.id !== 'push', null, 40, 200);
await page.keyboard.up('KeyW');
s = await st();
check('zona sasniegta → epizode', s.step === 'roll' || s.step === 'inspect', s.step);
await face(27.74, 23, 8, -0.3);
await waitFor(() => window.hangar.runner.step?.id === 'inspect', null, 15, 250);
await sleep(400);
s = await st();
const dd = s.defects.find((q) => q.id === s.flags.dannyDefect);
check('platforma paripo un atstāj skrāpējumu + iespiedumu', dd?.kind === 'scratchDent' && !dd.repaired && s.aircraftDoors['A-R1']?.docked === 'MP-A2', JSON.stringify(dd));
// uzkāpj uz klāja
const plat = await H(() => { const p = window.hangar.movables.byId.get('MP-A2'); return { x: p.x, z: p.z, hd: p.hd }; });
await tp(plat.x + 0.6, plat.z - plat.hd - 0.6);
await H(() => window.hangar.setCamera(Math.PI, -0.3, 5)); // skats uz +z
await page.keyboard.down('KeyW');
await waitFor(() => window.hangar.player.feet > 2.8, null, 6, 100);
await sleep(600);
await page.keyboard.up('KeyW');
await sleep(400);
s = await st();
await H(() => window.hangar.setCamera(Math.PI + 0.5, -0.1, 2.5));
await sleep(500);
await page.screenshot({ path: `${OUT}/q09-inspect-damage.png` });
check('uzkāpj uz platformas un apskata bojājumu', s.feet > 2.8 && ['report'].includes(s.step), `feet ${s.feet.toFixed(2)}, solis ${s.step}`);
await tp(21, 13); await talk('danny');
await runDialog([1, 1]);
await talk('sam');
await runDialog([]);
s = await st();
check('Sam sāk sekot', s.step === 'escort' && (await npc('sam')).mode === 'follow', s.step);
// ved Sam pie platformas pa ceļu (Sam seko pēdām); pa vidu attālinās
const pathToBase = await H(() => { const h = window.hangar; const p = h.movables.byId.get('MP-A2'); const b = { x: p.x, z: p.z - p.hd - 1.4 }; return h.pathTo(b.x, b.z, 0, 0.6); });
// spēlētājs iet pa ceļu (~3 m/s); pusceļā aizskrien 15 m uz priekšu – Sam atpaliek un atrod ceļu pats
let farSeen = 0;
const pts = pathToBase.filter((_, k) => k % 4 === 0).concat([pathToBase[pathToBase.length - 1]]);
for (let k = 0; k < pts.length; k++) {
  if (k === Math.floor(pts.length / 2)) k = Math.min(pts.length - 1, k + 15);
  await tp(pts[k].x, pts[k].z);
  const sm = await npc('sam');
  farSeen = Math.max(farSeen, Math.hypot(sm.x - pts[k].x, sm.z - pts[k].z));
  await sleep(330);
}
await waitFor(() => window.hangar.runner.step?.id !== 'escort', null, 25, 250);
s = await st();
check('Sam seko līdz platformai', s.step === 'repair' || s.step === 'finish', `${s.step}, maks. attālums ${farSeen.toFixed(1)} m`);
await waitFor(() => window.hangar.runner.step?.id === 'finish', null, 40, 250);
s = await st();
const rep = s.defects.find((q) => q.id === s.flags.dannyDefect);
const sam = await npc('sam');
await tp(27.74 - 2.5, 18.5); await face(29, 23.2, 4.5, -0.2);
await sleep(600);
await page.screenshot({ path: `${OUT}/q10-patch.png` });
check('Sam apskata un uzliek remonta uzliku', rep?.repaired === true && s.step === 'finish', `Sam ${sam.feet.toFixed(1)} m augstumā`);
await talk('danny');
await runDialog([]);
s = await st();
check('Danny kvests pabeigts; ievadkvesti pabeigti', ['intro-pete', 'intro-toolstore', 'intro-danny'].every((q) => s.completed.includes(q)) && !s.quest, JSON.stringify(s.completed));

// ---------------------------------------------------------------- darbu saraksts
await key('KeyJ');
const jd = await H(() => window.hangar.state().dialog);
for (let i = 0; i < 3 && !(await H(() => window.hangar.state().dialog?.choosing)); i++) await key('KeyE');
const jobOpts = (await H(() => window.hangar.state().dialog))?.options || [];
await page.screenshot({ path: `${OUT}/q11-jobs.png` });
await key('Digit1');
await runDialog([]);
s = await st();
check('darbu saraksts (J): izvēlas sūkņa darbu', jd && jobOpts.includes('job.pump') && s.quest === 'pump', `${jobOpts.join(', ')} → ${s.quest}`);


// sūkņa darbs līdz galam
const stepT = () => H(() => window.hangar.runner.target());
for (const [stepId, holdMs] of [['pickup', 0], ['deliver', 0], ['connect', 2600]]) {
  const tg = await stepT();
  await tp(tg.x, tg.z, tg.level ?? 0);
  await sleep(300);
  if (holdMs) await hold('KeyE', holdMs); else await key('KeyE');
  await sleep(300);
}
s = await st();
check('sūkņa darbs pabeigts (paņem 34. telpā, nogādā pie B dzinēja platformas, pieslēdz)', s.completed.includes('pump'), JSON.stringify(s.completed));

check('nav konsoles kļūdu visā izspēlē', errors.length === 0, errors.slice(0, 3).join(' | '));
await H(() => localStorage.removeItem('h04.save.v1'));
await browser.close();
const fails = results.filter((r) => !r.ok);
console.log(`\n${results.length - fails.length}/${results.length} OK  (ekrānuzņēmumi: ${OUT})`);
fs.writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
