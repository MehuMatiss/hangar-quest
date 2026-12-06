// v13 pārlūka izspēle: Cleaning room (platā aila), Paintshop, Composite workshop, PPE automāts, GPU lūkas,
// lidmašīnu dzinēji, kabīnes logi un spārnu vadības virsmas (A un C no priekšas, sāniem, aizmugures, no platformas un
// astes doka). Kustība – ar īstiem taustiņiem (W + autopilota virziens, kā playtest-v11).
// Palaišana: node scripts/playtest-v13.mjs   (serverim jāstrādā; cita adrese: PLAYTEST_URL=...)
import { chromium } from 'file:///C:/Users/bauma/OneDrive/Desktop/AircraftMechanic/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
const OUT = process.env.PLAYTEST_OUT || path.join(ROOT, '..', 'playtest-v13');
fs.mkdirSync(OUT, { recursive: true });
const BASE = process.env.PLAYTEST_URL || 'http://localhost:5173/';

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
async function hold(code, ms) { await page.keyboard.down(code); await sleep(ms); await page.keyboard.up(code); }
async function tp(x, z, lv = 0) { await H(([x, z, lv]) => window.hangar.teleport(x, z, lv), [x, z, lv]); await sleep(250); }
async function face(x, z, dist = 4, pitch = -0.2) {
  await H(([x, z, d, p]) => { const s = window.hangar.player; window.hangar.setCamera(Math.atan2(-(x - s.x), -(z - s.z)), p, d); }, [x, z, dist, pitch]);
  await sleep(350);
}
async function shot(name) { await sleep(300); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); }
async function waitFor(fn, arg, secs = 60, stepMs = 200) {
  for (let i = 0; i < (secs * 1000) / stepMs; i++) {
    if (await H(fn, arg)) return true;
    await sleep(stepMs);
  }
  return false;
}
/** Iet pa BFS ceļu ar spēlētāja fiziku: autopilots dod virzienu, kustību dod turēts W. */
async function walkPath(x, z, level, r = 0.6, feet = null, secs = 120) {
  let p = null;
  for (let k = 0; k < 4 && !p; k++) {
    p = await H(([x, z, level, r, feet]) => window.hangar.pathTo(x, z, level, r, feet), [x, z, level, r, feet]);
    if (!p) await hold(['KeyD', 'KeyA', 'KeyS', 'KeyW'][k], 120);
  }
  if (!p) return { ok: false, why: 'nav ceļa' };
  await H((q) => window.hangar.startAutopilot(q), p);
  await page.keyboard.down('KeyW');
  const ok = await waitFor(() => window.hangar.autopilotState()?.arrived, null, secs);
  await page.keyboard.up('KeyW');
  await H(() => window.hangar.stopAutopilot());
  await sleep(250);
  const s = await st();
  return { ok, n: p.length, x: s.x, z: s.z, feet: s.feet };
}
const inside = () => H(() => { const h = window.hangar; const p = h.player; return h.physics.blocked(p.x, p.z, p.feet, h.PLAYER.radius, p.height); });
const f2 = (v) => (+v).toFixed(2);

const sceneHas = () => H(() => {
  let root = window.hangar.hero.root; while (root.parent) root = root.parent;
  const want = ['DRAIN-29', 'HOSE-29-HOT', 'HOSE-29-AIR', 'CLEAN-29', 'PAINT-BOOTH', 'PS-BENCH-1', 'PS-BENCH-2', 'PS-SHELF-1', 'PS-SHELF-2', 'PS-CAB',
    'CW-BENCH-1', 'CW-BENCH-2', 'CW-ROLLS', 'CW-BLANKS', 'CW-VAC', 'PULLUP-1', 'VM-PPE', 'EP-BAY1', 'EP-BAY2', 'door-kickplates', 'door-vision'];
  const found = {};
  const cs = {};
  root.traverse((o) => {
    if (want.includes(o.name)) found[o.name] = (found[o.name] || 0) + 1;
    if (/^[ABC]-engine[LR]$/.test(o.name)) found.engines = (found.engines || 0) + 1;
    if (/-fan$/.test(o.name)) found.fans = (found.fans || 0) + 1;
    if (/-(fanCowl|cDuct|exhaust)$/.test(o.name)) found.cowlParts = (found.cowlParts || 0) + 1;
    if (o.name === 'cockpit-windows') found.cockpits = (found.cockpits || 0) + 1;
    if (/^cockpit-(windshield|sliding|fixed)-[LR]$/.test(o.name)) found.windows = (found.windows || 0) + 1;
    if (o.userData?.controlSurface) { const k = o.name.split('-')[0] + ':' + o.userData.controlSurface; cs[k] = (cs[k] || 0) + 1; }
  });
  return { found, cs, missing: want.filter((w) => !found[w]) };
});

// ---------------------------------------------------------------- ielāde
await page.goto(BASE);
await page.waitForFunction(() => window.hangar && window.hangar.runner, null, { timeout: 60000 });
await H(() => document.getElementById('overlay')?.classList.add('hidden'));
await sleep(600);
const info = await H(() => window.hangar.layoutInfo());
check('ielādējas v13 plānojums', info.version.startsWith('H04-v13'), `${info.version}, ekipējums ${info.equipment}`);
const rep = await H(() => window.hangar.runChecks());
check('F2 plānojuma pārbaude spēlē: 0 kļūdu', /OK \(0 kļūdas/.test(rep.split('\n')[0]), rep.split('\n')[0]);
for (const [k, want] of [['world.hotWater', 'HOT WATER'], ['world.compressedAir', 'COMPRESSED AIR'], ['world.ppe', 'PPE']]) {
  const t = await H((k) => window.hangar.labelText(k), k);
  check(`3D uzraksts ${k}`, t === want || (k === 'world.ppe' && t.startsWith('PPE |')), t);
}
const sc = await sceneHas();
check('ainā visi jaunie objekti', sc.missing.length === 0, sc.missing.join(', ') || 'visi');
check('ainā: 6 dzinēji (3 lidmašīnas × 2) ar ventilatoru un 3 apvalka sekcijām', sc.found.engines === 6 && sc.found.fans === 6 && sc.found.cowlParts === 18, JSON.stringify(sc.found));
check('ainā: kabīnes logi 3 lidmašīnām (6 logi katrai)', sc.found.cockpits === 3 && sc.found.windows === 18, `${sc.found.cockpits} / ${sc.found.windows}`);
check('ainā: vadības virsmas katram spārnam (5 slats, 5 spoileri, 2 flaps, 1 aileron)', ['A', 'C'].every((a) => ['L', 'R'].every((s) =>
  sc.cs[`${a}:slat`] === 10 && sc.cs[`${a}:spoiler`] === 10 && sc.cs[`${a}:flap`] === 4 && sc.cs[`${a}:aileron`] === 2)), JSON.stringify(sc.cs));

// ---------------------------------------------------------------- 1. Cleaning room
await tp(38.65, -9.0, 0);
await face(38.65, -13.0, 5, -0.12);
await shot('01-cleaning-durvis-no-koridora');
// cauri ailai pie abām malām un vidū (aila 37,45…39,85)
for (const x of [37.85, 38.65, 39.45]) {
  await tp(x, -11.0, 0);
  await H(() => window.hangar.setCamera(0, -0.2, 3)); // skats uz −z (ziemeļiem)
  await sleep(200);
  await hold('KeyW', 2200);
  const s = await st();
  check(`Cleaning room aila: iziet cauri pie x ${x}`, s.z < -13.6 && !(await inside()), `z ${f2(s.z)}, x ${f2(s.x)}`);
}
await tp(37.0, -11.0, 0);
await H(() => window.hangar.setCamera(0, -0.2, 3)); await sleep(200);
await hold('KeyW', 2000);
let s0 = await st();
check('ārpus ailas (x 37,0) siena joprojām tur', s0.z > -13.0, `z ${f2(s0.z)}`);
await tp(38.65, -10.0, 0);
let w = await walkPath(38.65, -16.6, 0, 0.3);
check('Cleaning room: līdz telpas vidum (uz restes)', w.ok, JSON.stringify(w));
await face(42.4, -16.6, 3.2, -0.2);
await shot('02-cleaning-sluutenes');
await face(34.9, -16.6, 3.2, -0.2);
await shot('03-cleaning-mops-spainis');
await tp(38.65, -14.2, 0);
await face(38.65, -16.6, 3.2, 0.75);
await shot('04-cleaning-reste');

// ---------------------------------------------------------------- 2. Paintshop
await tp(67.25, -9.5, 0);
w = await walkPath(67.3, -17.6, 0, 0.3);
check('Paintshop: no koridora pa durvīm līdz kameras iekšpusei', w.ok, JSON.stringify(w));
await face(67.3, -19.5, 3.0, -0.05);
await shot('05-paint-kamera-iekspuse');
await tp(67.25, -13.6, 0);
await face(67.3, -18, 4.5, -0.15);
await shot('06-paint-kamera-no-durvim');
await tp(54.45, -9.5, 0);
w = await walkPath(57.6, -14.2, 0, 0.3);
check('Paintshop: pa rietumu durvīm līdz galdiem', w.ok, JSON.stringify(w));
await face(57.6, -17.5, 5.0, -0.3);
await shot('07-paint-galdi-plaukti');
await face(51.3, -18.6, 4.0, -0.2);
await shot('08-paint-kraasu-skapis');

// ---------------------------------------------------------------- 3. Composite workshop
await tp(68.5, -11.45, 0);
w = await walkPath(76.0, -11.9, 0, 0.3);
check('Composite: no koridora K pa rietumu durvīm līdz pievilkšanās stienim', w.ok, JSON.stringify(w));
await face(76.0, -10.1, 3.0, -0.05);
await shot('09-composite-pievilksanas');
w = await walkPath(77.65, -17.8, 0, 0.3);
check('Composite: eja līdz ziemeļu durvīm (starp galdiem)', w.ok, JSON.stringify(w));
await tp(77.9, -13.2, 0);
await face(77.9, -17.5, 5.5, -0.3);
await shot('10-composite-galdi-rulli');
await face(72.5, -19.0, 3.5, -0.2);
await shot('11-composite-vakuums');
await face(84.2, -12.2, 3.0, -0.15);
await shot('12-composite-sagataves');

// ---------------------------------------------------------------- 4. PPE automāts
await tp(66.0, 79.7, 0);
await face(70.3, 79.7, 2.6, -0.05);
await shot('13-ppe-automats');
await tp(67.6, 78.4, 0);
await face(70.3, 79.9, 1.6, -0.1);
await shot('14-ppe-stikls-tuvplaans');
await tp(68.4, 72.0, 0);
w = await walkPath(68.4, 88.0, 0, 0.3);
check('eja K1 zem galerijas garām PPE automātam brīva', w.ok, JSON.stringify(w));
await tp(66.0, 77.4, 0);
w = await walkPath(73.0, 77.4, 0, 0.3);
check('Bay 2 office ieeja brīva (līdz telpai)', w.ok && w.x > 71.2, JSON.stringify(w));

// ---------------------------------------------------------------- 5. GPU lūkas
for (const [id, z] of [['EP-BAY1', 27.5], ['EP-BAY2', 87.9]]) {
  await tp(17.6, z + 1.5, 0);
  w = await walkPath(20.39, z, 0, 0.2);
  check(`${id}: pa lūku var staigāt (stāv virsū, kāju augstums 0)`, w.ok && Math.abs(w.feet) < 0.02, JSON.stringify(w));
  await tp(17.6, z + 2.2, 0);
  await face(20.39, z, 3.4, 0.8);
  await shot(`15-${id}`);
}

// ---------------------------------------------------------------- 6./7. Lidmašīnas A un C
for (const [ac, zc] of [['A', 25], ['C', 85.4]]) {
  const engZ = ac === 'A' ? zc - 5.75 : zc + 5.75; // ārējais (pret sienu) dzinējs
  const outZ = ac === 'A' ? 3.6 : 106.4;
  // priekša
  await tp(11.0, zc - 1.5, 0);
  await face(22.5, zc, 9, 0.12);
  await shot(`20-${ac}-prieksa`);
  await tp(15.0, zc + 0.6, 0);
  await face(22.5, zc, 4.0, -0.12);
  await shot(`21-${ac}-kabine-logi-no-prieksas`);
  await tp(24.2, ac === 'A' ? zc - 6.5 : zc + 6.5, 0);
  await face(24.2, zc, 5.0, -0.32);
  await shot(`22-${ac}-kabine-saana-logi`);
  // dzinēja ieplūde no grīdas (lāpstiņas)
  await tp(34.6, engZ, 0);
  await face(38.8, engZ, 2.6, -0.02);
  await shot(`23-${ac}-dzinejs-ieplude`);
  // dzinēja sāns no grīdas (fan cowl / C-duct)
  await tp(40.6, ac === 'A' ? engZ - 3.2 : engZ + 3.2, 0);
  await face(40.6, engZ, 3.5, 0.05);
  await shot(`24-${ac}-dzinejs-saans`);
  // no dzinēja platformas klāja
  const plId = ac === 'A' ? 'PL-A2' : 'PL-C2';
  const pl = await H((id) => { const h = window.hangar; const p = h.movables.byId.get(id); const L = h.layout.movables.find((q) => q.id === id); return { x: p.x, z: p.z, rot: L.rot, deckH: L.deckH }; }, plId);
  const deckZ = pl.z + (pl.rot === 0 ? 0.85 : -0.85);
  // uz platformas klāja (kājas klāja augstumā; pārbauda, ka tur ir grīda un tēls nav iespiests)
  const onDeck = await H(([x, z]) => { const h = window.hangar; const f = h.physics.floorAt(x, z, 3.0); Object.assign(h.player, { x, z, feet: f, vy: 0, vx: 0, vz: 0, grounded: true }); h.cam.initialized = false; return { f, blocked: h.physics.blocked(x, z, f, h.PLAYER.radius, h.PLAYER.height) }; }, [pl.x, deckZ]);
  await sleep(300);
  check(`${ac}: stāv uz dzinēja platformas ${plId} klāja`, Math.abs(onDeck.f - pl.deckH) < 0.06 && !onDeck.blocked, JSON.stringify(onDeck));
  await face(40.0, engZ, 2.4, 0.15);
  await shot(`25-${ac}-dzinejs-no-platformas`);
  // izplūde no aizmugures
  await tp(47.0, ac === 'A' ? engZ - 1.9 : engZ + 1.9, 0);
  await face(43.3, engZ, 3.2, 0.05);
  await shot(`26-${ac}-dzinejs-izplude`);
  // sāns (viss)
  await tp(30, outZ, 0);
  await face(40, zc, 14, -0.05);
  await shot(`27-${ac}-saans`);
  // aizmugure – no mezanīna (aste astes dokā) un no zāles stūra
  await tp(66.0, ac === 'A' ? 12.0 : 98.0, 1);
  await face(40, ac === 'A' ? zc - 9 : zc + 9, 7, 0.38);
  await shot(`28-${ac}-aizmugure-spārns-no-mezanina`);
  await tp(58.8, ac === 'A' ? zc - 8.5 : zc + 8.5, 0);
  await face(42, zc, 7, -0.05);
  await shot(`29-${ac}-aizmugure-no-zales`);
  // spārns no apakšas (flaps, aileroni, slats)
  const wz = ac === 'A' ? zc - 13.5 : zc + 13.5; // ārējā spārna daļa (aileroni, ārējās slats)
  await tp(51.6, wz, 0);
  await face(47.5, wz, 2.6, -0.8);
  await shot(`30-${ac}-sparns-no-apaksas`);
  // spārna augšpuse no astes doka 1. līmeņa (7,6 m): spoileri, flaps, aileroni, slats
  const dock = await H(([x, z]) => { const h = window.hangar; const f = h.physics.floorAt(x, z, 9.0); Object.assign(h.player, { x, z, feet: f, vy: 0, vx: 0, vz: 0, grounded: true }); h.cam.initialized = false; return f; }, [62.3, ac === 'A' ? zc - 3.2 : zc + 3.2]);
  await sleep(300);
  check(`${ac}: skats no astes doka 1. līmeņa`, Math.abs(dock - 7.6) < 0.05, `kājas ${dock}`);
  await H(() => { window.hangar.hero.root.visible = false; }); // tikai kadram – tēls neaizsedz spārnu
  await face(46, ac === 'A' ? zc - 10 : zc + 10, 0.6, 0.38);
  await shot(`31-${ac}-sparna-augspuse-no-astes-doka`);
  await face(50, ac === 'A' ? zc - 15 : zc + 15, 0.6, 0.45);
  await shot(`32-${ac}-sparna-gals-no-astes-doka`);
  await H(() => { window.hangar.hero.root.visible = true; });
}

// ---------------------------------------------------------------- beigas
const s = await st();
check('nav trūkstošu tekstu', s.missingKeys.length === 0, s.missingKeys.join(', '));
check('nav JS kļūdu', errors.length === 0, errors.slice(0, 3).join(' | '));
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ when: new Date().toISOString(), url: BASE, results, errors }, null, 2));
const bad = results.filter((r) => !r.ok);
console.log(`\n${results.length - bad.length}/${results.length} OK → ${OUT}`);
await browser.close();
process.exit(bad.length ? 1 : 0);
