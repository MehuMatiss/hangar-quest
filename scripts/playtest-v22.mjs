// v22 pārlūka izspēle (Edge, Playwright): telpu nosaukumi un piekļuve (31, 33, P2, SMW), SMW loga kolīzija (iet / lec pret
// stiklu), pilna R2/L2 pārvietošana abos angāros (saruna ar mehāniķi → brigāde → aizej un atgriezies → 4. stūris → stumj →
// atlaiž → precīzi vietā), pēc tam klājs paceļas un var pāriet salons ↔ mezanīns.
// Palaišana: node scripts/playtest-v22.mjs  (serverim jāstrādā: npm start → http://localhost:5173/)
import { chromium } from 'file:///C:/Users/bauma/OneDrive/Desktop/AircraftMechanic/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
const OUT = process.env.PLAYTEST_OUT || path.join(ROOT, '..', 'playtest-v22');
fs.mkdirSync(OUT, { recursive: true });
const BASE = process.env.PLAYTEST_URL || 'http://localhost:5173/';
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
const want = (k) => !ONLY || ONLY.has(k);

const results = [];
const check = (name, ok, info = '') => { results.push({ name, ok: !!ok, info }); console.log(`${ok ? 'OK ' : 'FAIL'} ${name}${info ? ' – ' + info : ''}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const f2 = (v) => (+v).toFixed(2);

const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
page.setDefaultTimeout(180000);
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const H = (fn, arg) => page.evaluate(fn, arg);
const st = () => H(() => window.hangar.state());
const prompt = () => H(() => window.hangar.prompt());
const crew = () => H(() => window.hangar.crewState());

async function load(q = '', lang = 'en') {
  await page.goto(BASE + (q || '?') + `&lang=${lang}&v22=` + Date.now());
  await page.waitForFunction(() => window.hangar && window.hangar.layoutInfo, null, { timeout: 180000 });
  await sleep(1500);
  await H(() => { document.getElementById('overlay')?.classList.add('hidden'); });
  await H((l) => window.hangar.i18n.setLanguage(l), lang);
  await sleep(300);
}
async function tp(x, z, lv = 0, feet = null) {
  await H(([x, z, lv, feet]) => {
    window.hangar.teleport(x, z, lv);
    if (feet != null) { const p = window.hangar.player; p.feet = window.hangar.physics.floorAt(x, z, feet + 0.05); }
  }, [x, z, lv, feet]);
  await sleep(350);
}
async function shot(name) { await sleep(600); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); }
async function view(yaw, pitch, dist) { await H(([y, p, d]) => window.hangar.setCamera(y, p, d), [yaw, pitch, dist]); await sleep(700); }
const look = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z));
async function press(code, ms = 80) { await page.keyboard.down(code); await sleep(ms); await page.keyboard.up(code); await sleep(250); }
async function hold(code, ms) { await page.keyboard.down(code); await sleep(ms); await page.keyboard.up(code); await sleep(200); }
async function waitFor(fn, arg, secs = 10, step = 150) {
  const t0 = Date.now();
  while (Date.now() - t0 < secs * 1000) { if (await H(fn, arg)) return true; await sleep(step); }
  return false;
}
async function walkPath(x, z, level, r = 0.4, feet = null, secs = 90) {
  const p = await H(([x, z, level, r, feet]) => window.hangar.pathTo(x, z, level, r, feet), [x, z, level, r, feet]);
  if (!p) return { ok: false, why: 'nav ceļa' };
  await H((q) => window.hangar.startAutopilot(q), p);
  await page.keyboard.down('KeyW');
  const ok = await waitFor(() => window.hangar.autopilotState()?.arrived, null, secs, 150);
  await page.keyboard.up('KeyW');
  await H(() => window.hangar.stopAutopilot());
  await sleep(250);
  return { ok, n: p.length, path: p };
}
/** Spēlētājs skatās (un iet ar W) pasaules virzienā (kamera aiz muguras). */
async function faceDir(tx, tz) {
  await H(([tx, tz]) => { const h = window.hangar; const p = h.player; h.cam.firstPerson = false; h.cam.yaw = Math.atan2(-(tx - p.x), -(tz - p.z)); h.cam.pitch = 0.15; }, [tx, tz]);
  await sleep(200);
}

await load('?fresh=1');
await H(() => localStorage.clear());
await load('?fresh=1');
const info = await H(() => window.hangar.layoutInfo());
console.log('plānojums', info.version, info.hash);
check('ielādēts v22 plānojums', /^H04-v22-/.test(info.version), info.version);

// =================================================================== 1. telpu nosaukumi
if (want('labels')) {
  console.log('\n== 1. Telpu nosaukumi ==');
  const l31 = await H(() => window.hangar.labelText('world.room.0.31'));
  const lp2 = await H(() => window.hangar.labelText('world.room.0.P2'));
  const plates = await H(() => { const out = []; window.hangar.world.root.traverse((g) => { const s = g.userData.i18nText; if (s?.lines.some((l) => l.key === 'world.room.0.31')) out.push(s.current.join(' | ')); }); return out; });
  check('31: uzraksts „Paintshop Supervisor” (grīda + durvju plāksnes)', /Paintshop Supervisor$/.test(l31) && plates.length >= 2 && plates.every((p) => p.includes('Paintshop Supervisor')), `${plates.length} uzraksti: ${plates.join(' / ')}`);
  check('P2: uzraksts „Corridor”', /Corridor$/.test(lp2), lp2);
  await H(() => window.hangar.i18n.setLanguage('lv')); await sleep(300);
  check('31 latviski arī „Paintshop Supervisor”', /Paintshop Supervisor$/.test(await H(() => window.hangar.labelText('world.room.0.31'))));
  await H(() => window.hangar.i18n.setLanguage('en')); await sleep(300);
  // minikarte
  await H(() => { document.getElementById('mapbox')?.classList.remove('hidden'); });
  // durvju plāksne no gaiteņa K
  await tp(46.85, -10.6, 0);
  await view(0, 0.12, 4.2);
  await shot('01-31-durvis-plaksne');
  // iekšpuse: vadītājs, papīri, gleznas
  await walkPath(47.2, -15.2, 0, 0.4);
  check('31: ieiet pa durvīm (autopilots no K)', await H(() => { const p = window.hangar.player; return p.x > 42.6 && p.x < 51.1 && p.z > -19.8 && p.z < -13.05; }));
  await H(() => { const h = window.hangar; h.cam.firstPerson = true; h.cam.yaw = Math.atan2(-(50 - 47.2), -(-19.2 + 15.2)); h.cam.pitch = -0.12; });
  await shot('01-31-vaditajs-papiri');
  await H(() => { const h = window.hangar; h.cam.yaw = Math.atan2(-(51.1 - 47.2), -(-14.2 + 15.2)); h.cam.pitch = -0.05; });
  await shot('01-31-gleznas-austrumi');
  await H(() => { const h = window.hangar; h.cam.yaw = Math.atan2(-(42.5 - 47.2), -(-14.0 + 15.2)); h.cam.pitch = -0.05; });
  await shot('01-31-gleznas-rietumi');
  await H(() => { window.hangar.cam.firstPerson = false; });
}

// =================================================================== 2. 33 – ziemeļu durvis aizmūrētas
if (want('r33')) {
  console.log('\n== 2. Room 33 ==');
  await tp(57.75, -9.0, 0);
  await faceDir(57.75, -3);
  const z0 = (await st()).z;
  await hold('KeyW', 2500);
  const s1 = await st();
  check('33: no gaiteņa K pie x 57,75 nevar ieiet (siena)', s1.z < -7.3 - 0.2, `z ${f2(z0)} → ${f2(s1.z)}`);
  await view(Math.PI, 0.1, 4);
  await shot('02-33-ziemelu-siena-no-K');
  await tp(58, 8, 0);
  const w = await walkPath(58.5, -2.5, 0, 0.5);
  check('33: sasniedzams no zāles (caur 33c rietumu durvīm), ar kājām', w.ok && w.path.some((p) => p.z > 0 && p.z < 2.3 && p.x > 54.2), `${w.n} punkti`);
  await walkPath(59, -5.8, 0, 0.5);
  check('33b (ziemeļu daļa) sasniedzama no iekšpuses', await H(() => window.hangar.player.z < -4.6));
  await view(Math.PI, 0.1, 3.5);
  await shot('02-33b-no-iekspuses');
}

// =================================================================== 3. P2 koridors
if (want('p2')) {
  console.log('\n== 3. P2 ==');
  const skin = await H(async () => {
    const m = await import('/src/render/world.js');
    const s = m.exteriorSkins(window.hangar.model);
    return s.filter((b) => b.x1 > 62.3 && b.x0 < 70.9 && b.z1 > -7.2 && b.z0 < -0.1 && b.y0 < 4).length;
  });
  check('P2: sienām nav zilās ārējās apdares (koridora apdare kā K)', skin === 0, `zilās kārtas ejā: ${skin}`);
  const w = await walkPath(66.6, -9.5, 0, 0.5, null, 60);
  await tp(66.6, 3.0, 0);
  const w2 = await walkPath(66.6, -9.8, 0, 0.5, null, 60);
  const minGap = w2.path ? Math.min(...w2.path.filter((p) => p.z < 0 && p.z > -7.3).map((p) => Math.min(p.x - 63.05, 70.2 - p.x))) : -1;
  check('P2: zāle → gaitenis K pa ejas vidu (plaukti netraucē)', w2.ok && minGap > 0.5, `${w2.n} punkti, min. attālums līdz plauktiem ${f2(minGap)} m`);
  await tp(66.6, 2.0, 0);
  await view(0, 0.08, 4.5);
  await shot('03-p2-no-zales');
  await tp(66.6, -5.0, 0);
  await H(() => { const h = window.hangar; h.cam.firstPerson = true; h.cam.yaw = Math.atan2(-(70.6 - 66.6), 0); h.cam.pitch = -0.08; });
  await shot('03-p2-unserviceable');
  await H(() => { const h = window.hangar; h.cam.yaw = Math.atan2(-(62.4 - 66.6), 0); });
  await shot('03-p2-serviceable');
  await H(() => { window.hangar.cam.firstPerson = false; });
}

// =================================================================== 4. SMW logs
if (want('smw')) {
  console.log('\n== 4. SMW office logs ==');
  await tp(15.65, -11.2, 0);
  await faceDir(15.65, -16);
  await hold('KeyW', 2500);
  let s = await st();
  check('SMW: ejot pret logu – apstājas (stikls)', s.z > -12.95 + 0.2, `z ${f2(s.z)}`);
  // lēciens pret logu (palodze 0,7 m)
  for (let i = 0; i < 3; i++) { await page.keyboard.down('KeyW'); await press('Space', 60); await sleep(500); await page.keyboard.up('KeyW'); }
  s = await st();
  check('SMW: lecot pret logu – arī cauri netiek', s.z > -12.95 + 0.2, `z ${f2(s.z)}`);
  for (const x of [13.95, 17.35]) {
    await tp(x, -11.2, 0); await faceDir(x, -16); await hold('KeyW', 1800);
    s = await st();
    check(`SMW: loga mala x ${x} – cauri netiek`, s.z > -12.95 + 0.2, `z ${f2(s.z)}`);
  }
  await tp(15.65, -11.0, 0);
  await H(() => { const h = window.hangar; h.cam.firstPerson = true; h.cam.yaw = 0; h.cam.pitch = -0.05; });
  await shot('04-smw-logs-no-gaitena');
  await H(() => { window.hangar.cam.firstPerson = false; });
  await tp(15.65, -10.5, 0);
  const w = await walkPath(15.6, -16.5, 0, 0.5, null, 90);
  check('SMW: ieiet pa durvīm no 24 (x 12, z −16)', w.ok && w.path.some((p) => p.x < 12), `${w.n} punkti`);
  await H(() => { const h = window.hangar; h.cam.firstPerson = true; h.cam.yaw = Math.PI; h.cam.pitch = -0.05; });
  await shot('04-smw-logs-no-iekspuses');
  await H(() => { window.hangar.cam.firstPerson = false; });
}

// =================================================================== 5. R2/L2 pārvietošana
/** Spēlētājs uz klāja pie pults; E līdz klājs sasniedz mērķi (min / max). */
async function deckTo(id, want) {
  const c = await H((id) => window.hangar.liftState().find((d) => d.id === id).controller, id);
  await tp(c.x, c.z, 0, c.feet);
  for (let k = 0; k < 4; k++) {
    const d = await H((id) => window.hangar.liftState().find((q) => q.id === id), id);
    if ((want === 'min' && Math.abs(d.h - d.min) < 1e-3) || (want === 'max' && Math.abs(d.h - d.max) < 1e-3)) return d;
    await H(() => window.hangar.interact());
    await waitFor((id) => window.hangar.liftState().find((q) => q.id === id).state.match(/top|bottom/), id, 15);
  }
  return H((id) => window.hangar.liftState().find((q) => q.id === id), id);
}
/** Saruna ar mehāniķi: atver ar E pie galda, izvēlas opciju ar teksta atslēgu; atgriež dialoga rindas. */
async function askMechanic(mech, optKey) {
  const t = await H((m) => { const n = window.hangar.npcs.byId(m); return n.talk; }, mech);
  await tp(t.x, t.z, 1);
  const pr = await prompt();
  await H(() => window.hangar.interact());
  await sleep(500);
  let d = (await st()).dialog;
  for (let i = 0; i < 4 && d && !d.choosing; i++) { await press('KeyE'); d = (await st()).dialog; }
  const idx = d?.options.indexOf(optKey);
  if (idx == null || idx < 0) return { prompt: pr, ok: false, options: d?.options };
  await press(`Digit${idx + 1}`);
  const lines = [];
  for (let i = 0; i < 4; i++) { const q = (await st()).dialog; if (!q) break; if (q.line) lines.push(q.line.key); await press('KeyE'); }
  return { prompt: pr, ok: true, lines };
}

async function platformRun(id, mech, bayName) {
  console.log(`\n== 5. ${bayName}: ${id} ==`);
  const P = await H((id) => { const h = window.hangar; const it = h.movables.byId.get(id); return { door: it.cfg.door, ac: it.cfg.aircraft, home: h.platformPose(id) }; }, id);
  const doorId = `${P.ac}-${P.door}`;
  // a) klājs pacelts (Bay 2) – mehāniķis atsaka; nolaiž ar pulti
  let d0 = await H((id) => window.hangar.liftState().find((q) => q.id === id), id);
  if (d0.h > d0.min + 1e-3) {
    const r = await askMechanic(mech, `dlg.pmech.q.${P.door}`);
    check(`${id}: pacelts klājs – mehāniķis atsaka`, r.ok && r.lines.includes('dlg.pmech.raised') && !(await crew()).job, r.lines.join(', '));
  }
  d0 = await deckTo(id, 'min');
  check(`${id}: klājs nolaists ar pulti (E uz klāja)`, Math.abs(d0.h - d0.min) < 1e-3, `${f2(d0.h)} m`);
  // b) spēlētājs uz klāja – sauc no klāja? (mehāniķis ir tālu) → pārbaude ar API: aizņemta
  const occ = await H((id) => { const h = window.hangar; return h.platformCrew.blocker(h.movables.byId.get(id), h.player); }, id);
  check(`${id}: kamēr spēlētājs uz platformas – kustēties nedrīkst`, occ === 'occupied', occ);
  // c) saruna – kustība sarunas laikā
  const t = await H((m) => window.hangar.npcs.byId(m).talk, mech);
  await tp(t.x, t.z, 1);
  await H(() => window.hangar.interact());
  await sleep(400);
  const before = await st();
  await faceDir(before.x + 1, before.z);
  await hold('KeyD', 350);
  const during = await st();
  check(`${bayName}: kustība sarunas laikā nav bloķēta`, !!during.dialog && Math.hypot(during.x - before.x, during.z - before.z) > 0.15, `pārvietojās ${f2(Math.hypot(during.x - before.x, during.z - before.z))} m, dialogs ${during.dialog ? 'atvērts' : 'aizvērts'}`);
  await H(() => window.hangar.dialog.abort());
  const r = await askMechanic(mech, `dlg.pmech.q.${P.door}`);
  check(`${id}: mehāniķis izsauc 3 palīgus`, r.ok && r.lines.includes('dlg.pmech.calling'), `${r.prompt} → ${r.lines.join(', ')}`);
  let c = await crew();
  check(`${id}: brigāde ceļā (3 redzami)`, c.job?.id === id && c.crewVisible.every(Boolean), JSON.stringify(c.job));
  await shot(`05-${id}-mehaniķis`);
  // d) palīgi pienāk un satver 3 stūrus
  const ready = await waitFor(() => window.hangar.crewState().job?.ready, null, 90, 400);
  c = await crew();
  check(`${id}: palīgi pie 3 stūriem`, ready, `stūri ${c.job?.crew.join(',')}`);
  // e) aiziet pirms kustības un atgriežas – tā pati brigāde
  const home = P.home;
  await tp(home.x - 12, home.z, 0);
  await hold('KeyW', 800);
  const r2 = await askMechanic(mech, `dlg.pmech.q.${P.door}`);
  c = await crew();
  check(`${id}: atgriežoties – otrreiz nesauc (brigāde gaida)`, r2.lines.includes('dlg.pmech.waiting') && c.job?.ready && c.crewVisible.filter(Boolean).length === 3, r2.lines.join(', '));
  // f) 4. stūris
  const g0 = await H((id) => { const h = window.hangar; const it = h.movables.byId.get(id); const p = h.movables.gripWorld(it, 0); return { x: p.x, z: p.z }; }, id);
  await tp(g0.x - 0.3, g0.z - 0.3, 0);
  await sleep(300);
  const gp = await prompt();
  await H(() => window.hangar.interact());
  await sleep(500);
  let s = await st();
  check(`${id}: spēlētājs satver 4. stūri`, s.held === id, `uzvedne „${gp}”`);
  await view(look(s.x, s.z, home.x, home.z) + Math.PI, 0.5, 9);
  await shot(`05-${id}-cetri-sturi`);
  // g) stumj: atpakaļ (S), pagriež
  await hold('KeyS', 5500);
  await hold('KeyA', 2500);
  let pose = await H((id) => window.hangar.platformPose(id), id);
  const moved = Math.hypot(pose.x - home.x, pose.z - home.z);
  const turned = Math.abs(pose.angle - home.angle);
  if (turned < 0.05) { await hold('KeyD', 2500); }
  pose = await H((id) => window.hangar.platformPose(id), id);
  const turnedNow = Math.abs(pose.angle - home.angle);
  const dock = await H(() => window.hangar.dockState());
  check(`${id}: pārvietota (S) un pagriezta (A/D) ar spēlētāju + 3 palīgiem`, moved > 1.2 && turnedNow > 0.05, `${f2(moved)} m, ${f2((turnedNow * 180) / Math.PI)}°, pie durvīm: ${dock.find((q) => q.id === id).door}`);
  s = await st();
  const crewAt = await H((id) => { const h = window.hangar; const it = h.movables.byId.get(id); return h.npcs.crew.map((n) => { const gi = n.attach?.gi; if (gi == null) return 99; const p = h.movables.gripWorld(it, gi); return Math.hypot(p.x - n.x, p.z - n.z); }); }, id);
  check(`${id}: palīgi kustas līdzi stūros`, crewAt.every((d) => d < 0.05), crewAt.map(f2).join(', '));
  await view(look(s.x, s.z, home.x, home.z) + Math.PI, 0.55, 10);
  await shot(`05-${id}-parvietota`);
  // h) pacelt nedrīkst, kamēr brigāde pie platformas
  const lk = await H((id) => window.hangar.liftCommand(id, 'up'), id);
  check(`${id}: Raise/Lower bloķēts pārvietošanas laikā`, lk === null);
  // i) atpakaļ: pagriež atpakaļ un stumj uz priekšu līdz sākuma vietai
  for (let k = 0; k < 40; k++) {
    pose = await H((id) => window.hangar.platformPose(id), id);
    let da = pose.angle - home.angle;
    if (Math.abs(da) > 0.01) { await hold(da > 0 ? 'KeyD' : 'KeyA', Math.min(1500, Math.abs(da) / 0.12 * 1000)); continue; }
    const near = await H((id) => { const h = window.hangar; return h.platformCrew.nearHome(h.movables.byId.get(id)); }, id);
    if (near) break;
    await hold('KeyW', 700);
  }
  const near = await H((id) => { const h = window.hangar; return h.platformCrew.nearHome(h.movables.byId.get(id)); }, id);
  check(`${id}: atgriezta pie sākuma vietas (≤ 0,6 m, ≤ 8°)`, near);
  await H(() => window.hangar.interact());
  await sleep(600);
  c = await crew();
  s = await st();
  const atHome = c.home[id].atHome;
  check(`${id}: atlaižot nostājas precīzi un brigāde aiziet`, atHome && !c.job && !s.held, `atHome ${atHome}, job ${JSON.stringify(c.job)}`);
  await sleep(4000);
  // j) pacelšana pēc pārvietošanas un pāreja salons ↔ mezanīns
  const sill = await H((id) => window.hangar.entryDoors().find((q) => q.id === id), doorId);
  const top = await deckTo(id, 'max');
  check(`${id}: Raise pēc pārvietošanas – klājs ${f2(top.h)} m`, Math.abs(top.h - top.max) < 1e-3);
  await shot(`05-${id}-pacelts`);
  // salons: klājs sliekšņa augstumā
  const sillH = (await H((id) => window.hangar.aircraftLift(), null)).find((a) => a.id === P.ac).sills.find((q) => q[0] === P.door)[1];
  if (Math.abs(top.h - sillH) > 1e-3) {
    // Bay 1: slieksnis 2,9 – no salona uz klāju, tad paceļ uz mezanīnu
    await deckTo(id, 'min');
  }
  let ed = await H((d) => window.hangar.entryDoors().find((q) => q.id === d), doorId);
  check(`${id}: pielikta pie ${doorId} (klājs = slieksnis)`, ed?.platform === id, JSON.stringify(ed));
  // atver durvis ar E uz klāja pie durvīm
  const dd = await H((d) => { const h = window.hangar; const q = h.aircraftDoors.find((x) => x.id === d); return { x: q.x, z: q.z, nx: q.nx, nz: q.nz, sill: q.sill }; }, doorId);
  await tp(dd.x + dd.nx * 0.9, dd.z + dd.nz * 0.9, 0, dd.sill);
  const dp = await prompt();
  if (!ed.open) await H(() => window.hangar.interact());
  await waitFor((d) => window.hangar.entryDoors().find((q) => q.id === d).t > 0.95, doorId, 10);
  const w1 = await walkPath(dd.x - dd.nx * 1.5, dd.z - dd.nz * 1.5, 0, 0.4, dd.sill, 40);
  s = await st();
  check(`${id}: no klāja salonā (durvis atvērtas, uzvedne „${dp}”)`, w1.ok && Math.abs(s.feet - dd.sill) < 0.05, `feet ${f2(s.feet)}`);
  // atpakaļ uz klāja, ja vajag – pacelt līdz mezanīna joslai
  const railId = `RAIL-${P.ac}-${P.door}`;
  const rail = await H((r) => window.hangar.railState()[r], railId);
  if (rail.active) await H((r) => window.hangar.toggleRail(r), railId);
  let gz = (rail.z[0] + rail.z[1]) / 2;
  if (Math.abs(top.max - sillH) > 1e-3) {
    // Bay 1: atpakaļ uz klāja, paceļ (spēlētājs uz klāja kustas līdzi), tad uz mezanīnu
    const back = await walkPath(dd.x + dd.nx * 0.9, dd.z + dd.nz * 0.9, 0, 0.4, dd.sill, 40);
    const ctl = await H((id) => window.hangar.liftState().find((d) => d.id === id).controller, id);
    await walkPath(ctl.x, ctl.z, 0, 0.5, ctl.feet, 30);
    await H(() => window.hangar.interact());
    await waitFor((id) => window.hangar.liftState().find((q) => q.id === id).state === 'top', id, 15);
    s = await st();
    check(`${id}: salons → klājs, paceļ līdz 3,95 kopā ar spēlētāju`, back.ok && Math.abs(s.feet - top.max) < 0.06, `feet ${f2(s.feet)}`);
  }
  const w2 = await walkPath(62.1, gz, 1, 0.45, 4.5, 60);
  s = await st();
  const maxStep = w2.path ? Math.max(...w2.path.slice(1).map((p, i) => Math.abs(p.feet - w2.path[i].feet))) : -1;
  check(`${id}: ar kājām uz mezanīna (4,5 m) caur joslu`, w2.ok && Math.abs(s.feet - 4.5) < 0.05 && s.x > 61.5, `(${f2(s.x)}, ${f2(s.z)}, ${f2(s.feet)}), lielākais solis ${f2(maxStep)} m`);
  await view(look(s.x, s.z, home.x, home.z), 0.35, 6);
  await shot(`05-${id}-mezanins`);
  // atpakaļ uz salonu
  if (Math.abs(top.max - sillH) < 1e-3) {
    const w3 = await walkPath(dd.x - dd.nx * 1.5, dd.z - dd.nz * 1.5, 0, 0.4, dd.sill, 60);
    s = await st();
    check(`${id}: mezanīns → salons`, w3.ok && Math.abs(s.feet - dd.sill) < 0.05, `feet ${f2(s.feet)}`);
  } else {
    const ctl = await H((id) => window.hangar.liftState().find((d) => d.id === id).controller, id);
    await walkPath(ctl.x, ctl.z, 0, 0.5, ctl.feet, 30);
    await H(() => window.hangar.interact());
    await waitFor((id) => window.hangar.liftState().find((q) => q.id === id).state === 'bottom', id, 15);
    // klājs atkal sliekšņa augstumā – ar roku atvērtās durvis atveras no jauna (~1,5 s)
    await waitFor((d) => window.hangar.entryDoors().find((q) => q.id === d)?.t > 0.95, doorId, 10);
    const w3 = await walkPath(dd.x - dd.nx * 1.5, dd.z - dd.nz * 1.5, 0, 0.4, dd.sill, 60);
    s = await st();
    check(`${id}: mezanīns → klājs → nolaiž → salons`, w3.ok && Math.abs(s.feet - dd.sill) < 0.05, `(${f2(s.x)}, ${f2(s.z)}) feet ${f2(s.feet)}`);
    await view(look(s.x, s.z, dd.x, dd.z) + Math.PI, 0.2, 4);
    await shot(`05-${id}-salona`);
  }
  await H((r) => window.hangar.toggleRail(r), railId);
}
if (want('bay1')) await platformRun('EP-A-R2', 'MECH-G-NW', 'Bay 1');
if (want('bay2')) await platformRun('EP-C-L2', 'MECH-G-SE', 'Bay 2');

// =================================================================== kopsavilkums
check('nav JS kļūdu konsolē', errors.length === 0, errors.slice(0, 3).join(' | '));
const fail = results.filter((r) => !r.ok);
console.log(`\n${results.length - fail.length}/${results.length} OK`);
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ version: info.version, results, errors }, null, 2));
await browser.close();
process.exit(fail.length ? 1 : 0);
