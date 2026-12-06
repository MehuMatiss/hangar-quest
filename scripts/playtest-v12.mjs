// v12 pārlūka izspēle pret īsto serveri (npm start → http://localhost:5173/): sauna, Bay 1 / Bay 2 office,
// mezanīna stūri, A un C aizmugurējais salons (galley, L2/R2 ieeja un izeja), urbju automāts, pacēlāji un piekļuve
// platformām ap tiem. Kustība – ar īstiem taustiņiem (W + autopilota virziens, kā playtest-v11).
// Palaišana: node scripts/playtest-v12.mjs   (serverim jāstrādā; cita adrese: PLAYTEST_URL=...)
import { chromium } from 'file:///C:/Users/bauma/OneDrive/Desktop/AircraftMechanic/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
const OUT = process.env.PLAYTEST_OUT || path.join(ROOT, '..', 'playtest-v12');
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

// ---------------------------------------------------------------- ielāde
await page.goto(BASE);
await page.waitForFunction(() => window.hangar && window.hangar.runner, null, { timeout: 60000 });
await H(() => document.getElementById('overlay')?.classList.add('hidden'));
await sleep(600);
const info = await H(() => window.hangar.layoutInfo());
check('ielādējas v12 plānojums', info.version.startsWith('H04-v12'), `${info.version}, ekipējums ${info.equipment}`);
const rep = await H(() => window.hangar.runChecks());
check('F2 plānojuma pārbaude spēlē: 0 kļūdu', /OK \(0 kļūdas/.test(rep.split('\n')[0]), rep.split('\n')[0]);
for (const [k, want] of [['world.drillBits', 'DRILL BITS'], ['world.sauna', 'SAUNA'], ['world.checkrunner', 'CHECKRUNNER'], ['world.galley', 'GALLEY']]) {
  const t = await H((k) => window.hangar.labelText(k), k);
  check(`3D uzraksts ${k}`, t === want, t);
}
const plates = await H(() => window.hangar.plates().filter((p) => p.room === 'SR'));
check('durvju plāksne pie saunas', plates.length >= 1, JSON.stringify(plates.map((p) => ({ x: p.x, z: p.z }))));
const sceneObjs = await H(() => {
  const s = []; const want = ['npc-CR-BAY1', 'npc-CR-BAY2', 'npc-MECH-G-NW', 'npc-MECH-G-SE', 'VM-DRILL', 'SAUNA-BENCH', 'SAUNA-STOVE', 'aft-galley'];
  // aina: no kāda saknes objekta (tēls) uz augšu līdz scene
  let root = window.hangar.hero.root; while (root.parent) root = root.parent;
  const found = {};
  root.traverse((o) => { if (want.includes(o.name)) found[o.name] = (found[o.name] || 0) + 1; if (o.name.startsWith('JK-')) found.jacks = (found.jacks || 0) + 1; });
  return found;
});
check('ainā: Checkrunner ×2, mehāniķi ×2, automāts, lāva, krāsns, galley ×3, pacēlāji ×8',
  sceneObjs['npc-CR-BAY1'] === 1 && sceneObjs['npc-CR-BAY2'] === 1 && sceneObjs['npc-MECH-G-NW'] === 1 && sceneObjs['npc-MECH-G-SE'] === 1 &&
  sceneObjs['VM-DRILL'] === 1 && sceneObjs['SAUNA-BENCH'] === 1 && sceneObjs['SAUNA-STOVE'] === 1 && sceneObjs['aft-galley'] === 3 && sceneObjs.jacks === 8, JSON.stringify(sceneObjs));
const jackH = await H(() => {
  let root = window.hangar.hero.root; while (root.parent) root = root.parent;
  const g = root.getObjectByName('JK-A-WL');
  const h0 = g.userData.jackHeight; g.userData.setHeight(3.4); const h1 = g.userData.jackHeight; g.userData.setHeight(0.5); const hMin = g.userData.jackHeight; g.userData.setHeight(g.userData.equipment.h);
  return { h0, h1, hMin, back: g.userData.jackHeight };
});
check('pacēlāja augstums regulējams (setHeight; virzulis nenolaižas zem cilindra)', Math.abs(jackH.h1 - 3.4) < 1e-6 && jackH.hMin > 2.0 && jackH.hMin < 3.0 && Math.abs(jackH.back - jackH.h0) < 1e-6, JSON.stringify(jackH));

// ---------------------------------------------------------------- 1. Sauna
await tp(76.6, 15.5, 1); // Male lockers (24), pie ailas uz LA
let w = await walkPath(78.2, 10.9, 1, 0.4);
check('ģērbtuve → saunas durvis', w.ok, JSON.stringify(w));
w = await walkPath(81.2, 10.3, 1, 0.4);
check('ieeja saunā līdz vidum', w.ok && w.x > 78.9 && Math.abs(w.feet - 4.5) < 0.05, JSON.stringify(w));
await face(82.5, 7.95, 3.2, -0.35);
await shot('01-sauna-lava');
await face(83.7, 12.2, 3.0, -0.3);
await shot('02-sauna-krasns');
// apgriešanās: aplis ar W + kameras griešanos (16 soļi), tēls nedrīkst iestrēgt
const p0 = await st();
let stuck = false;
for (let k = 0; k < 16; k++) {
  await H((yaw) => window.hangar.setCamera(yaw, -0.3, 3), (k / 16) * Math.PI * 2);
  await hold('KeyW', 160);
  if (await inside()) stuck = true;
}
const p1 = await st();
check('saunā var apgriezties (aplis ar W)', !stuck && p1.x > 79 && p1.x < 84.2 && p1.z > 7.3 && p1.z < 12.7, `no (${f2(p0.x)}, ${f2(p0.z)}) līdz (${f2(p1.x)}, ${f2(p1.z)})`);
w = await walkPath(77.4, 10.9, 1, 0.4);
check('izeja no saunas uz ģērbtuvi', w.ok && w.x < 78.85, JSON.stringify(w));
await face(81.5, 10.0, 6, -0.25);
await shot('03-sauna-no-durvim');

// ---------------------------------------------------------------- 3. Biroji
await tp(51.5, 5.0, 0);
w = await walkPath(55.1, -2.55, 0, 0.35);
check('Bay 1 office: līdz Checkrunner galdam', w.ok, JSON.stringify(w));
await tp(56.6, -1.9, 0);
await face(55.1, -3.9, 2.4, -0.15);
await shot('04-bay1-office-checkrunner');
await tp(66.0, 77.4, 0);
w = await walkPath(75.5, 76.65, 0, 0.35);
check('Bay 2 office: līdz Checkrunner galdam', w.ok, JSON.stringify(w));
await tp(77.0, 77.2, 0);
await face(75.5, 75.3, 2.4, -0.15);
await shot('05-bay2-office-checkrunner');

// ---------------------------------------------------------------- 3. Mezanīns (no zāles pa G2)
await tp(62.5, 50.5, 0);
w = await walkPath(66.0, 38.0, 1, 0.6);
check('G2 → mezanīns', w.ok && Math.abs(w.feet - 4.5) < 0.05, JSON.stringify(w));
for (const [id, x, z, cam] of [['DK-G-NW', 62.8, 2.1, [62.8, 0.9]], ['DK-G-NE', 69.6, 2.1, [69.6, 0.9]], ['DK-G-SE', 69.6, 107.85, [69.6, 109.1]], ['DK-G-SW', 62.8, 107.85, [62.8, 109.1]]]) {
  w = await walkPath(x, z, 1, 0.35, null, 150);
  check(`mezanīns: līdz ${id}`, w.ok && Math.abs(w.feet - 4.5) < 0.05, JSON.stringify(w));
  if (id === 'DK-G-NW' || id === 'DK-G-SE') {
    await face(cam[0], cam[1], 3.0, -0.3);
    await shot(`06-mezanins-${id}`);
  }
}
// G1 un G3 kāpnes joprojām brīvas: no mezanīna lejā
w = await walkPath(62.5, 95.0, 0, 0.6, null, 120);
check('mezanīns → G3 lejā', w.ok && w.feet < 0.05, JSON.stringify(w));
await tp(66.0, 4.0, 1);
w = await walkPath(62.5, 15.0, 0, 0.6, null, 120);
check('mezanīns → G1 lejā', w.ok && w.feet < 0.05, JSON.stringify(w));
await tp(66.0, 3.0, 1);
await face(62.8, 0.9, 7, -0.35);
await shot('07-mezanins-zieme-stūri');

// ---------------------------------------------------------------- 4. Urbju automāts
await tp(10.0, 6.0, 0);
w = await walkPath(2.05, 1.6, 0, 0.35);
check('pie DRILL BITS automāta', w.ok, JSON.stringify(w));
await tp(5.0, 4.5, 0);
await face(2.05, 0.6, 4.5, -0.1);
await shot('08-drill-bits');
w = await walkPath(6.0, -3.0, 0, 0.5);
check('Sheetmetal workshop ieeja brīva (iekšā no automāta)', w.ok && w.z < 0, JSON.stringify(w));

// ---------------------------------------------------------------- 2. Aizmugurējais salons (A un C): galley, L2 / R2
for (const [acId, plat] of [['A', 'MP-A1'], ['C', 'MP-C1']]) {
  const ac = await H((id) => window.hangar.layout.aircraft.find((a) => a.id === id), acId);
  const doors = await H((id) => window.hangar.aircraftDoors.filter((d) => d.aircraft === id && /2$/.test(d.door)).map((d) => ({ id: d.id, door: d.door, x: d.x, z: d.z, nz: d.nz })), acId);
  for (const d of doors) {
    // durvju platformu pieliek pie L2 / R2 (priekša pret durvīm), kā to izdarītu stumjot
    const docked = await H(([plat, d]) => {
      const h = window.hangar;
      const it = h.movables.byId.get(plat);
      const pose = { x: d.x, z: d.z + d.nz * (it.hd + 0.12), a: d.nz > 0 ? Math.PI : 0 };
      h.movables.restore({ [plat]: pose });
      return { at: [it.x, it.z, it.angle], door: h.movables.dockedDoor(it, h.aircraftDoors)?.id ?? null };
    }, [plat, d]);
    check(`${d.id}: durvju platforma pielikta`, docked.door === d.id, JSON.stringify(docked));
    const opened = await waitFor((id) => (window.hangar.state().aircraftDoors[id]?.t ?? 0) >= 0.99, d.id, 8);
    check(`${d.id}: durvis atveras`, opened);
    // no zemes pa platformas kāpnēm uz klāja, tad iekšā salonā
    const stand = await H(([plat]) => { const it = window.hangar.movables.byId.get(plat); return { x: it.x, z: it.z }; }, [plat]);
    await tp(stand.x, stand.z + d.nz * 3.2, 0);
    w = await walkPath(d.x, d.z + d.nz * 0.5, 0, 0.35, 2.9, 60);
    check(`${d.id}: pa platformu līdz durvīm (2,9 m)`, w.ok && Math.abs(w.feet - 2.9) < 0.05, JSON.stringify(w));
    w = await walkPath(d.x, ac.nose[1], 0, 0.3, 2.9, 30);
    check(`${d.id}: ieeja salonā`, w.ok && Math.abs(w.z - ac.nose[1]) < 0.5 && Math.abs(w.feet - 2.9) < 0.05, JSON.stringify(w));
    if (d.door === 'L2') {
      await face(d.x + 1.2, ac.nose[1], 1.2, -0.05);
      await shot(`09-${acId}-galley`);
      // eja uz salonu (sēdekļu eja)
      w = await walkPath(d.x - 8, ac.nose[1], 0, 0.3, 2.9, 30);
      check(`${acId}: no aizmugures līdz salona ejai`, w.ok, JSON.stringify(w));
      await face(d.x + 1.0, ac.nose[1], 0.8, -0.1);
      await shot(`10-${acId}-galley-no-salona`);
      w = await walkPath(d.x, ac.nose[1], 0, 0.3, 2.9, 30);
      // šķērsojums uz R2 – iekšpusē durvis atveras, kad tēls pie tām pieiet
      const r2 = await H((id) => { const q = window.hangar.aircraftDoors.find((d) => d.id === `${id}-R2`); return { x: q.x, z: q.z }; }, acId);
      const sgn = Math.sign(r2.z - ac.nose[1]);
      w = await walkPath(r2.x, ac.nose[1] + sgn * 1.15, 0, 0.3, 2.9, 30);
      check(`${acId}: šķērseja L2 → R2 brīva (līdz R2 iekšpusē)`, w.ok, JSON.stringify(w));
      await waitFor((id) => (window.hangar.state().aircraftDoors[`${id}-R2`]?.t ?? 0) >= 0.9, acId, 4);
      w = await walkPath(r2.x, ac.nose[1] + sgn * 1.8, 0, 0.25, 2.9, 20);
      const r2open = await H((id) => (window.hangar.state().aircraftDoors[`${id}-R2`]?.t ?? 0) >= 0.9, acId);
      check(`${acId}: R2 no iekšpuses atveras, tēls ieiet durvju ailā`, r2open && w.ok && Math.abs(w.z - ac.nose[1]) > 1.6, JSON.stringify(w));
      await face(r2.x, ac.nose[1] + sgn * 4, 1.0, -0.1);
      await shot(`10b-${acId}-R2-no-iekspuses`);
      w = await walkPath(r2.x, ac.nose[1], 0, 0.3, 2.9, 20);
    }
    // iziešana atpakaļ uz platformas klāja un lejā
    w = await walkPath(d.x, d.z + d.nz * 0.9, 0, 0.35, 2.9, 30);
    check(`${d.id}: izeja no salona uz platformas`, w.ok && Math.abs(w.feet - 2.9) < 0.05, JSON.stringify(w));
    w = await walkPath(stand.x, stand.z + d.nz * 3.0, 0, 0.6, 0, 40);
    check(`${d.id}: pa platformas kāpnēm lejā`, w.ok && w.feet < 0.05, JSON.stringify(w));
  }
  // platformu atpakaļ sākuma vietā (kā plānojumā)
  const back = await H((plat) => {
    const h = window.hangar;
    const m = h.layout.movables.find((q) => q.id === plat);
    h.movables.restore({ [plat]: { x: m.x, z: m.z, a: (m.rot * Math.PI) / 180 } });
    const it = h.movables.byId.get(plat);
    return Math.hypot(it.x - m.x, it.z - m.z) < 1e-6;
  }, plat);
  check(`${plat}: atpakaļ sākuma vietā`, back);
}

// ---------------------------------------------------------------- 5. Pacēlāji un piekļuve platformām ap tiem
for (const acId of ['A', 'C']) {
  const ac = await H((id) => window.hangar.layout.aircraft.find((a) => a.id === id), acId);
  const zc = ac.nose[1];
  await tp(ac.nose[0] - 4, zc - 12, 0);
  await face(ac.nose[0] + 2, zc, 12, -0.25);
  await shot(`11-${acId}-deguna-pacelajs`);
  await tp(44.0, zc - 11.5, 0);
  await face(45.1, zc - 5.55, 6.5, -0.15);
  await shot(`12-${acId}-sparna-pacelajs`);
  await tp(62.2, zc - 6.5, 0);
  await face(63.2, zc, 6, -0.1);
  await shot(`13-${acId}-astes-pacelajs`);
  // pie katras platformas / doka (satveršanas vieta vai kāpņu pakāje) – ar kājām no zāles
  const targets = await H((id) => {
    const h = window.hangar;
    const out = [];
    for (const it of h.movables.items) {
      if (it.zone !== id && it.cfg?.zone !== id) continue;
      const g = h.movables.gripWorld(it, 0);
      out.push({ id: it.id, x: g.x, z: g.z });
    }
    for (const s of h.model.structures.filter((q) => q.zone === id)) out.push({ id: s.id, x: s.x + s.d / 2 + 0.6, z: s.z });
    return out;
  }, acId);
  await tp(30, acId === 'A' ? 4 : 106, 0);
  for (const t of targets) {
    w = await walkPath(t.x, t.z, 0, 0.6, 0, 120);
    check(`${acId}: piekļuve ${t.id}`, w.ok, JSON.stringify(w));
  }
  const jacks = await H((id) => window.hangar.layout.equipment.filter((e) => e.type === 'aircraftJack' && e.aircraft === id).map((e) => e.id), acId);
  check(`${acId}: 4 pacēlāji`, jacks.length === 4, jacks.join(', '));
}
await tp(30, 4, 0);
await face(45, 25, 26, -0.45);
await shot('14-A-kopskats');
await tp(30, 106, 0);
await face(45, 85.4, 26, -0.45);
await shot('15-C-kopskats');

// ---------------------------------------------------------------- beigas
const s = await st();
check('nav trūkstošu tekstu', s.missingKeys.length === 0, s.missingKeys.join(', '));
check('nav JS kļūdu', errors.length === 0, errors.slice(0, 3).join(' | '));
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ when: new Date().toISOString(), url: BASE, results, errors }, null, 2));
const bad = results.filter((r) => !r.ok);
console.log(`\n${results.length - bad.length}/${results.length} OK → ${OUT}`);
await browser.close();
process.exit(bad.length ? 1 : 0);
