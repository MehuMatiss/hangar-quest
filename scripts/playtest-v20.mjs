// v20 pārlūka izspēle (Edge, Playwright): (1) abu stāvu telpas sasniedzamas (BFS ar spēlētāja fiziku pārlūkā) un
// pārkārtoto telpu skati; (2) HR un akvārijs; (3) celtņi un noliktavas; (4) paletes pacēlājs ar īstiem taustiņiem: E satvert,
// W stumt, F paņemt kasti, A/D + W pārvest, F nolikt, G uzkāpt, W/A/D braukt līdz sienai, G nokāpt; (5) pāreja un
// caurlaižu punkts – iet ar W pa BFS ceļu (autopilots groza tikai kameru); (6) Avionics; (7) vārti V – atvērt / iziet /
// aizvērt; (8) kvestu panelis Q – progress, mērķa izpilde (dialogs ar Pete), aizvēršana atdod vadību.
// Palaišana: node scripts/playtest-v20.mjs  (serverim jāstrādā: npm start → http://localhost:5173/)
import { chromium } from 'file:///C:/Users/bauma/OneDrive/Desktop/AircraftMechanic/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
const OUT = process.env.PLAYTEST_OUT || path.join(ROOT, '..', 'playtest-v20');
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

async function load(q = '', lang = 'en') {
  await page.goto(BASE + (q || '?') + `&lang=${lang}&v20=` + Date.now());
  await page.waitForFunction(() => window.hangar && window.hangar.layoutInfo, null, { timeout: 180000 });
  await sleep(1500);
  await H(() => { document.getElementById('overlay')?.classList.add('hidden'); });
  await H((l) => window.hangar.i18n.setLanguage(l), lang);
  await sleep(300);
}
async function tp(x, z, lv = 0) { await H(([x, z, lv]) => window.hangar.teleport(x, z, lv), [x, z, lv]); await sleep(350); }
async function shot(name) { await sleep(500); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); }
async function view(yaw, pitch, dist) { await H(([y, p, d]) => window.hangar.setCamera(y, p, d), [yaw, pitch, dist]); await sleep(700); }
const look = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z));
async function press(code, ms = 80) { await page.keyboard.down(code); await sleep(ms); await page.keyboard.up(code); await sleep(250); }
async function hold(code, ms) { await page.keyboard.down(code); await sleep(ms); await page.keyboard.up(code); await sleep(200); }
async function waitFor(fn, arg, secs = 10, step = 150) {
  const t0 = Date.now();
  while (Date.now() - t0 < secs * 1000) { if (await H(fn, arg)) return true; await sleep(step); }
  return false;
}
async function walkPath(x, z, level, r = 0.6, feet = null, secs = 120) {
  let p = null;
  for (let k = 0; k < 4 && !p; k++) {
    p = await H(([x, z, level, r, feet]) => window.hangar.pathTo(x, z, level, r, feet), [x, z, level, r, feet]);
    if (!p) await hold(['KeyD', 'KeyA', 'KeyS', 'KeyW'][k], 120);
  }
  if (!p) return { ok: false, why: 'nav ceļa' };
  await H((q) => window.hangar.startAutopilot(q), p);
  await page.keyboard.down('KeyW');
  const ok = await waitFor(() => window.hangar.autopilotState()?.arrived, null, secs, 200);
  await page.keyboard.up('KeyW');
  await H(() => window.hangar.stopAutopilot());
  await sleep(250);
  return { ok, n: p.length, path: p };
}

await load('?fresh=1');
await H(() => localStorage.clear());
await load('?fresh=1');
const info = await H(() => window.hangar.layoutInfo());
console.log('plānojums', info.version, info.hash);
check('ielādēts v20 plānojums', /^H04-v20-/.test(info.version), info.version);

// =================================================================== 1. abi stāvi – sasniedzamība
if (want('rooms')) {
  console.log('\n== 1. Abu stāvu telpas: ceļš no ieejas (BFS ar spēlētāja fiziku pārlūkā) ==');
  const rep = await H(async () => {
    const h = window.hangar;
    const L = h.layout;
    const Y = L.levels.y;
    const out = [];
    // viena plūdu meklēšana no ieejas (tā pati fizika, ko lieto spēlētājs), tad – vai katrā telpā ir sasniedzams mezgls
    const nav = await import('/src/world/nav.js');
    const res = nav.bfs(h.physics, { x: L.spawn.x, z: L.spawn.z, feet: 0 }, null, { bounds: nav.navBounds(L), step: 0.25, collect: true });
    const N = res.nodes;
    const near = (x, z, feet) => { for (let i = 0; i < N.x.length; i++) if (Math.abs(N.feet[i] - feet) < 0.05 && Math.abs(N.x[i] - x) < 0.3 && Math.abs(N.z[i] - z) < 0.3) return true; return false; };
    for (const r of L.rooms) {
      const closed = r.openings.filter((o) => o.kind === 'door' || o.kind === 'gap');
      const allClosed = closed.length > 0 && closed.every((o) => o.closed);
      // brīvs punkts telpā (tuvākais centram)
      const cx = (r.x[0] + r.x[1]) / 2; const cz = (r.z[0] + r.z[1]) / 2;
      let pt = null;
      for (let rad = 0; rad < 8 && !pt; rad += 0.25) {
        for (let a = 0; a < 16 && !pt; a++) {
          const x = cx + Math.cos((a / 16) * Math.PI * 2) * rad; const z = cz + Math.sin((a / 16) * Math.PI * 2) * rad;
          if (x < r.x[0] + 0.45 || x > r.x[1] - 0.45 || z < r.z[0] + 0.45 || z > r.z[1] - 0.45) continue;
          const feet = h.physics.floorAt(x, z, Y[r.level] + 0.1);
          if (Math.abs(feet - Y[r.level]) > 0.05) continue;
          if (!h.physics.blocked(x, z, feet)) pt = { x, z };
        }
      }
      if (!pt) { out.push({ id: `${r.level}/${r.id}`, ok: false, why: 'nav brīvas vietas', allClosed }); continue; }
      // jebkurš sasniedzams punkts telpā
      let ok = false;
      for (let i = 0; i < N.x.length && !ok; i++) if (Math.abs(N.feet[i] - Y[r.level]) < 0.05 && N.x[i] > r.x[0] && N.x[i] < r.x[1] && N.z[i] > r.z[0] && N.z[i] < r.z[1]) ok = true;
      void near;
      out.push({ id: `${r.level}/${r.id}`, ok, allClosed, access: r.openings.some((o) => o.access) });
    }
    return out;
  });
  // 0/2 Security: vienīgās durvis ved uz slēgto 3. telpu (updated2, v19) – zināms, nav šīs kārtas mēbeļu dēļ
  const known = new Set(['0/2']);
  const bad = rep.filter((r) => !r.ok && !r.allClosed && !r.access && !known.has(r.id));
  const closedOk = rep.filter((r) => !r.ok && (r.allClosed || r.access)).map((r) => r.id);
  check('visas atvērtās telpas abos stāvos sasniedzamas no ieejas', bad.length === 0, `${rep.filter((r) => r.ok).length}/${rep.length} sasniedzamas; nesasniedzamas tikai slēgtās / ar piekļuvi: ${closedOk.join(', ')}${bad.length ? '; PROBLĒMAS: ' + bad.map((b) => b.id + (b.why ? `(${b.why})` : '')).join(', ') : ''}`);
  // ejas un kāpnes – īsta iešana ar W pa ceļu uz 2. stāvu (HR) caur kāpnēm S3
  await tp(27.25, -4, 0);
  const w1 = await walkPath(3.2, -15.5, 1, 0.6, null, 150);
  const s1 = await st();
  check('iešana (W) no Bay 1 storage pa kāpnēm S3 līdz HR 2. stāvā', w1.ok && s1.feet > 4, `ceļš ${w1.n} punkti, beigās (${f2(s1.x)}, ${f2(s1.z)}, y ${f2(s1.feet)})`);
}

// =================================================================== 2. HR, akvārijs, meeting room, ģērbtuve
if (want('hr')) {
  console.log('\n== 2. HR, akvārijs, sanāksmju telpa, ģērbtuve ==');
  await tp(3.4, -11.2, 1);
  await view(look(3.4, -11.2, 3.0, -17), 0.35, 2.6);
  await H(() => { window.hangar.cam.firstPerson = true; });
  await view(look(3.4, -11.6, 3.0, -17), 0.12, 2.6);
  await shot('02-hr-telpa');
  await H(() => { window.hangar.cam.firstPerson = false; });
  const hr = await H(() => {
    const names = [];
    window.hangar.scene.traverse((o) => { if (o.name === 'rock-print') names.push('rock'); });
    return { rock: names.length };
  });
  check('Johnny T kreklam ir smagā roka apdruka (modelī)', hr.rock >= 1, `${hr.rock} apdrukas`);
  await H(() => { window.hangar.cam.firstPerson = true; });
  await tp(3.3, -14.6, 1);
  await view(look(3.3, -14.6, 3.6, -19), 0.1, 2);
  await shot('02-hr-johnny-mary');
  await tp(13.5, -11.4, 1);
  await view(look(13.5, -11.4, 7.5, -12.6), 0.12, 2);
  await shot('02-akvarijs-no-gaitena');
  await tp(9.6, -9.4, 1);
  await view(look(9.6, -9.4, 7.7, -12.95), 0.2, 2);
  await shot('02-akvarijs-tuvplans');
  await tp(1.8, -16.2, 1);
  await view(look(1.8, -16.2, 5.75, -16.6), 0.15, 2);
  await shot('02-hr-mary');
  await tp(10.25, -6.6, 1);
  await view(look(10.25, -6.6, 7.0, -2.4), 0.35, 2);
  await H(() => { window.hangar.cam.firstPerson = false; });
  await H(() => { window.hangar.cam.firstPerson = true; });
  await tp(12.6, -4.3, 1);
  await view(look(12.6, -4.3, 6.0, -2.2), 0.3, 2);
  await shot('02-meeting-room');
  await H(() => { window.hangar.cam.firstPerson = false; });
  await tp(32.7, -13.5, 0);
  await view(look(32.7, -13.5, 32.7, -17.5), 0.3, 2.5);
  await shot('02-gerbtuve-vela');
}

// =================================================================== 3. celtņi un noliktavas
if (want('cranes')) {
  console.log('\n== 3. Tilta celtņi un noliktavas ==');
  const parts = await H(() => ['CRANE-BAY1', 'CRANE-BAY2'].map((id) => ({ id, parts: window.hangar.craneParts(id), found: ['runway-W', 'runway-E', 'bridge', 'trolley', 'hook'].map((p) => !!window.hangar.scene.getObjectByName(`${id}-${p}`)) })));
  for (const c of parts) check(`${c.id}: sliežu ceļš (2), tilts, ratiņi, āķis – atsevišķi objekti ainā`, c.found.every(Boolean), JSON.stringify(c.parts));
  await tp(20, 30, 0);
  await view(look(20, 30, 41, 22), -0.45, 6);
  await shot('03-celtnis-bay1');
  // kustība: tilts, ratiņi, āķis – pēc mērķa; pārbauda ainas objektu pozīcijas
  await H(() => window.hangar.cranes.moveTo('CRANE-BAY1', { x: 41.13, z: 16.4, hookY: 4.0 }));
  const moved = await waitFor(() => !window.hangar.cranes.get('CRANE-BAY1').moving, null, 120, 300);
  const pos = await H(() => {
    const sc = window.hangar.scene;
    const v = (n) => { const o = sc.getObjectByName(n); const p = o.getWorldPosition(new o.position.constructor()); return { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2) }; };
    return { bridge: v('CRANE-BAY1-bridge'), trolley: v('CRANE-BAY1-trolley'), hook: v('CRANE-BAY1-hookBlock'), state: window.hangar.cranes.state('CRANE-BAY1') };
  });
  check('Bay 1 celtnis aizbrauc uz A ziemeļu dzinēju un nolaiž āķi', moved && Math.abs(pos.bridge.z - 16.4) < 0.01 && Math.abs(pos.trolley.x - 41.13) < 0.01 && Math.abs(pos.hook.y - 4.0) < 0.01, JSON.stringify({ bridge: pos.bridge, trolley: pos.trolley, hook: pos.hook }));
  await tp(30, 12, 0);
  await view(look(30, 12, 41, 16.4), -0.3, 5);
  await shot('03-celtnis-bay1-aks-pie-dzineja');
  await tp(20, 92, 0);
  await view(look(20, 92, 41, 85.4), -0.45, 6);
  await shot('03-celtnis-bay2');
  // noliktavas
  await tp(27.2, -0.8, 0);
  await view(look(27.2, -0.8, 27.2, -6), 0.45, 4.5);
  await shot('03-bay1-storage');
  await tp(42.5, -0.8, 0);
  await view(look(42.5, -0.8, 42.5, -6), 0.45, 4.5);
  await shot('03-bay2-storage');
  await H(() => { window.hangar.cam.firstPerson = true; });
  await tp(41.5, -3.6, 0);
  await view(look(41.5, -3.6, 49, -3.8), 0.15, 2);
  await shot('03-bay2-storage-galdi');
  await view(look(41.5, -3.6, 35.5, -3.8), 0.15, 2);
  await shot('03-bay2-storage-plaukti');
  await H(() => { window.hangar.cam.firstPerson = false; });
  await tp(15, 20, 0);
  await view(look(15, 20, 9, 11), 0.35, 5);
  await shot('03-angars-statīvi-plaukti');
}

// =================================================================== 4. paletes pacēlājs (īsti taustiņi)
if (want('lifter')) {
  console.log('\n== 4. Paletes pacēlājs PLT-1 (Warehouse): E, W, F, A/D, G ==');
  const L0 = await H(() => window.hangar.lifterState().find((l) => l.id === 'PLT-1'));
  const B0 = await H(() => window.hangar.boxState().find((b) => b.id === 'BOX-1'));
  // pieiet pie roktura (aiz platformas) un satvert ar E
  await tp(31.0, 113.0, 0);
  await view(look(31, 113, 31, 118), 0.4, 4);
  let p = await prompt();
  check('uzvedne pie pacēlāja: E stumt · G braukt', /E –.*PLT-1.*G –/.test(p), p);
  await press('KeyE');
  let s = await st();
  check('E – satver pacēlāju', s.held === 'PLT-1', `held ${s.held}`);
  p = await prompt();
  check('turot: uzvedne F dakšas', /F –.*BOX-1/.test(p), p);
  // W – stumj līdz dakšas zem paletes (≈3,1 m)
  await page.keyboard.down('KeyW');
  await waitFor(() => { const l = window.hangar.lifterState().find((q) => q.id === 'PLT-1'); return l.z >= 118.6 - 0.47 - 0.05; }, null, 12, 50);
  await page.keyboard.up('KeyW');
  await sleep(300);
  const L1 = await H(() => window.hangar.lifterState().find((l) => l.id === 'PLT-1'));
  check('W – stumj pacēlāju, dakšas ieslīd zem paletes', L1.z > L0.z + 2.8, `z ${f2(L0.z)} → ${f2(L1.z)}`);
  await shot('04-dakšas-zem-paletes');
  await press('KeyF');
  await sleep(1100);
  let B1 = await H(() => window.hangar.boxState().find((b) => b.id === 'BOX-1'));
  check('F – kaste pacelta uz dakšām', B1.carriedBy === 'PLT-1' && B1.y > 0.05 && !B1.blocking, JSON.stringify(B1));
  // pagriezt ar D un pārvest ar W
  await hold('KeyS', 900);
  await hold('KeyD', 1800);
  await hold('KeyW', 2600);
  const L2 = await H(() => window.hangar.lifterState().find((l) => l.id === 'PLT-1'));
  B1 = await H(() => window.hangar.boxState().find((b) => b.id === 'BOX-1'));
  check('A/D + W – kaste brauc līdzi', B1.carriedBy === 'PLT-1' && Math.hypot(B1.x - B0.x, B1.z - B0.z) > 1.0, `pacēlājs (${f2(L2.x)}, ${f2(L2.z)}) leņķis ${f2(L2.angle)}; kaste (${f2(B1.x)}, ${f2(B1.z)})`);
  await shot('04-kaste-uz-dakšām');
  await press('KeyF');
  await sleep(1100);
  const B2 = await H(() => window.hangar.boxState().find((b) => b.id === 'BOX-1'));
  check('F – kaste nolikta jaunajā vietā (atkal šķērslis)', !B2.carriedBy && B2.blocking && Math.hypot(B2.x - B0.x, B2.z - B0.z) > 1.0 && B2.y < 0.01, `(${f2(B0.x)}, ${f2(B0.z)}) → (${f2(B2.x)}, ${f2(B2.z)})`);
  await hold('KeyS', 1900); // atpakaļgaitā izbrauc no paletes apakšas
  const L3 = await H(() => window.hangar.lifterState().find((l) => l.id === 'PLT-1'));
  check('S – izbrauc atpakaļ no paletes apakšas', Math.hypot(L3.x - L2.x, L3.z - L2.z) > 1.0, `(${f2(L2.x)}, ${f2(L2.z)}) → (${f2(L3.x)}, ${f2(L3.z)})`);
  await press('KeyE');
  s = await st();
  check('E – atlaiž', s.held === null, `held ${s.held}`);
  // G – uzkāpt un braukt
  const grip = await H(() => { const it = window.hangar.lifters.byId.get('PLT-1'); const a = it.angle; return { x: it.x - Math.sin(a) * 1.5, z: it.z - Math.cos(a) * 1.5 }; });
  await tp(grip.x, grip.z, 0);
  await press('KeyG');
  s = await st();
  check('G – uzkāpj uz platformas (brauc)', s.held === 'PLT-1' && s.moveState === 'ride', `held ${s.held}, ${s.moveState}`);
  const heroY = await H(() => window.hangar.hero.root.position.y);
  check('tēls stāv uz platformas (pacelts)', heroY > 0.1, `y ${f2(heroY)}`);
  // pagriezties uz ziemeļiem (a = π, prom no noliktās kastes) un braukt pret Warehouse ziemeļu sienu
  const Ls = await H(() => window.hangar.lifterState().find((l) => l.id === 'PLT-1'));
  await page.keyboard.down('KeyA');
  await waitFor(() => { const l = window.hangar.lifterState().find((q) => q.id === 'PLT-1'); const d = ((l.angle - Math.PI) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI; return Math.abs(d) < 0.12; }, null, 10, 30);
  await page.keyboard.up('KeyA');
  await hold('KeyD', 60);
  await view(null, 0.35, 5);
  const t0 = Date.now();
  await hold('KeyW', 1000);
  const La = await H(() => window.hangar.lifterState().find((l) => l.id === 'PLT-1'));
  const speed = Math.hypot(La.x - Ls.x, La.z - Ls.z);
  await shot('04-brauc-ar-pacelaju');
  await page.keyboard.down('KeyW');
  await sleep(9000);
  await page.keyboard.up('KeyW');
  const Lw = await H(() => window.hangar.lifterState().find((l) => l.id === 'PLT-1'));
  const fl = await H(() => document.getElementById('flash').textContent);
  check('braucot ar W – ātrāk nekā stumjot, apstājas pie Warehouse ziemeļu sienas (nav cauri)', speed > 1.3 && Lw.z > 110.1 + 0.9 && Lw.z < 112.5, `1 s: ${f2(speed)} m; beigās (${f2(Lw.x)}, ${f2(Lw.z)}); ziņa: „${fl}”`);
  await shot('04-pie-sienas');
  await press('KeyG');
  s = await st();
  const free = await H(([x, z]) => !window.hangar.physics.blocked(x, z, 0), [s.x, s.z]);
  check('G – nokāpj blakus brīvā vietā', s.held === null && free && s.moveState !== 'ride', `(${f2(s.x)}, ${f2(s.z)})`);
  // braukšana zālē: PLT-2 – uzkāpt, pagriezties uz ziemeļiem, braukt līdz paletes plauktam RACK-N1, nokāpt
  const g2 = await H(() => { const it = window.hangar.lifters.byId.get('PLT-2'); const a = it.angle; return { x: it.x - Math.sin(a) * 1.5, z: it.z - Math.cos(a) * 1.5 }; });
  await tp(g2.x, g2.z, 0);
  await press('KeyG');
  await page.keyboard.down('KeyA');
  await waitFor(() => { const l = window.hangar.lifterState().find((q) => q.id === 'PLT-2'); const d = ((l.angle - Math.PI) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI; return Math.abs(d) < 0.08; }, null, 10, 30);
  await page.keyboard.up('KeyA');
  await page.keyboard.down('KeyW');
  await sleep(9000);
  await page.keyboard.up('KeyW');
  const L22 = await H(() => window.hangar.lifterState().find((l) => l.id === 'PLT-2'));
  const fl2 = await H(() => document.getElementById('flash').textContent);
  await view(null, 0.45, 6);
  await shot('04-plt2-pie-statīva');
  await press('KeyG');
  s = await st();
  check('PLT-2 zālē: brauc pret paletes plauktu, apstājas pirms tā, nokāpj', s.held === null && L22.z > 1.4 + 1.0 && L22.z < 3.2, `PLT-2 (${f2(L22.x)}, ${f2(L22.z)}), plaukts z ≤ 1,4; ziņa: „${fl2}”`);
}

// =================================================================== 5. pāreja un caurlaižu punkts
if (want('checkpoint')) {
  console.log('\n== 5. Gājēju pāreja un caurlaižu punkts ==');
  await tp(69.0, 114.9, 0);
  const w = await walkPath(77, 139.4, 0, 0.5, null, 120);
  let s = await st();
  const crossed = (w.path || []).some((q) => Math.abs(q.x - 77) < 2 && q.z > 125 && q.z < 135);
  check('iet ar W no personāla ieejas pa pāreju līdz caurlaižu punktam', w.ok && crossed, `beigās (${f2(s.x)}, ${f2(s.z)})`);
  await tp(77, 124, 0);
  await view(look(77, 124, 77, 140), 0.25, 6);
  await shot('05-pareja-un-caurlaidu-punkts');
  await tp(86, 134, 0);
  await view(look(86, 134, 77, 142), 0.2, 7);
  await shot('05-caurlaidu-punkts-zils');
  const w2 = await walkPath(77, 145, 0, 0.4, null, 60);
  s = await st();
  const thru = (w2.path || []).filter((q) => Math.abs(q.z - 142) < 0.3);
  check('iekšā: iet cauri metāla detektora vārtiem līdz ieejai dienvidos', w2.ok && thru.length > 0 && thru.every((q) => Math.abs(q.x - 76.6) < 0.45), `ceļš šķērso līniju pie x ${thru.map((q) => f2(q.x)).join(', ')}; beigās (${f2(s.x)}, ${f2(s.z)})`);
  await tp(77.0, 145.2, 0);
  await H(() => { window.hangar.cam.firstPerson = true; });
  await view(look(77, 145.2, 77.5, 140), 0.1, 3);
  await shot('05-iekšpuse-detektors-skeneris');
  await H(() => { window.hangar.cam.firstPerson = false; });
  await tp(75.5, 139.0, 0);
  await view(look(75.5, 139, 79.5, 142), 0.45, 4);
  await shot('05-iekšpuse-no-izejas');
  const labels = await H(() => ['world.explosivesDetection', 'world.metalDetector', 'world.bagsIn', 'world.bagsCollect'].map((k) => window.hangar.labelText(k)));
  check('uzraksti: Explosives Detection, metāla detektors, somas iekšā / saņemt', labels.every(Boolean) && labels[0] === 'Explosives Detection', labels.join(' | '));
  const blue = await H(() => { let n = 0; window.hangar.scene.traverse((o) => { if (o.name === 'walls-exterior' && o.material?.color?.getHex() === 0x1f5fbf) n++; }); return n; });
  check('ārsienas zilas', blue >= 1, `${blue} meši`);
}

// =================================================================== 6. Avionics
if (want('avionics')) {
  console.log('\n== 6. Avionics room ==');
  await tp(81.0, 62.15, 0);
  await H(() => { window.hangar.cam.firstPerson = true; });
  await view(look(81, 62.15, 84, 62.15), 0.2, 3);
  await shot('06-esd-galds');
  await view(look(81, 62.15, 77.7, 63), 0.15, 3);
  await shot('06-lru-plaukti-aparats');
  await H(() => { window.hangar.cam.firstPerson = false; });
  const t = await H(() => [window.hangar.labelText('world.esdTest'), window.hangar.labelText('world.avionicsLru')]);
  check('ESD Wrist Strap Test uzraksts un LRU plaukti', t[0] === 'ESD Wrist Strap Test' && !!t[1], t.join(' | '));
  const fe = await H(() => window.hangar.safety().find((s) => s.id === 'FE-14'));
  const pth = await H(([x, z]) => !!window.hangar.pathTo(x, z, 0, 0.4), [fe.access.x, fe.access.z]);
  check('ugunsdzēšamais aparāts FE-14 pie sienas, sasniedzams', !!fe && pth, JSON.stringify(fe));
}

// =================================================================== 7. vārti
if (want('door')) {
  console.log('\n== 7. Angāra vārti (V) ==');
  await tp(4.0, 30, 0);
  await view(look(4, 30, -5, 30), 0.15, 6);
  // aizvērti – ar W uz rietumiem nevar iziet
  await H(() => { window.hangar.cam.yaw = Math.PI / 2; });
  await hold('KeyW', 1500);
  let s = await st();
  check('aizvērti vārti – cauri neiet', s.x > 0.0, `x ${f2(s.x)}`);
  await tp(8.0, 30, 0);
  await press('KeyV');
  await sleep(900);
  let d = await H(() => window.hangar.hangarDoorState());
  await view(look(8, 30, 0, 30), 0.0, 9);
  await shot('07-varti-celas');
  check('V – vērtnes paceļas, sadursmes apakšmala seko', d.bottomY > 0.5 && d.bottomY < 3 && d.target === 1, JSON.stringify(d));
  // vēl zemu: mala zemāk par galvu → tēls neiziet; tad pagaida līdz ~2,3 m un iziet
  await tp(4.0, 30, 0);
  await H(() => { window.hangar.cam.yaw = Math.PI / 2; });
  await waitFor(() => window.hangar.hangarDoorState().bottomY > 2.3, null, 8, 50);
  d = await H(() => window.hangar.hangarDoorState());
  await hold('KeyW', 1600);
  s = await st();
  check('tiklīdz apakšmala virs galvas – var iziet ārā (vārti vēl ceļas)', s.x < -1.0 && d.t < 0.5, `apakšmala ${f2(d.bottomY)} m, t ${d.t}; tēls x ${f2(s.x)}`);
  await sleep(8000);
  d = await H(() => window.hangar.hangarDoorState());
  await tp(-6, 30, 0);
  await view(look(-6, 30, 10, 30), 0.1, 6);
  await shot('07-varti-atverti');
  check('pilnībā atvērti', d.t === 1 && !d.blocking, JSON.stringify(d));
  await press('KeyV');
  await sleep(8800);
  d = await H(() => window.hangar.hangarDoorState());
  await tp(-3, 30, 0);
  await H(() => { window.hangar.cam.yaw = -Math.PI / 2; });
  await hold('KeyW', 1600);
  s = await st();
  check('V – aizvērti; no ārpuses iekšā neiet', d.t === 0 && d.blocking && s.x < -0.2, `t ${d.t}, tēls x ${f2(s.x)}`);
  await view(look(-3, 30, 5, 30), 0.1, 6);
  await shot('07-varti-aizverti');
}

// =================================================================== 8. kvestu panelis
if (want('quests')) {
  console.log('\n== 8. Kvestu panelis ==');
  await load('?fresh=1', 'en');
  await H(() => localStorage.clear());
  await load('?fresh=1', 'en');
  // Q – atver
  await press('KeyQ');
  let open = await H(() => window.hangar.questPanel.isOpen());
  let txt = await H(() => window.hangar.questPanel.text());
  let ent = await H(() => window.hangar.questPanel.entries());
  check('Q – panelis atveras; nosaukumi, statuss, progress', open && /Quests/.test(txt) && /0\/4 objectives done/.test(txt) && /Current objective/.test(txt), txt.split('\n').slice(0, 8).join(' | '));
  await shot('08-kvesti-sakums');
  // atvērtā panelī kustības taustiņi nedarbojas
  const before = await st();
  await hold('KeyW', 600);
  const mid = await st();
  check('kamēr panelis atvērts, W nekustina tēlu', Math.hypot(mid.x - before.x, mid.z - before.z) < 0.05, `${f2(Math.hypot(mid.x - before.x, mid.z - before.z))} m`);
  // dzīvais atjauninājums: mērķis izpildīts, kamēr panelis atvērts (kvesta dzinējs – runner.next, kā pēc dialoga beigām)
  await H(() => window.hangar.runner.next());
  await sleep(300);
  txt = await H(() => window.hangar.questPanel.text());
  check('panelis atjaunojas, kad mērķis izpildīts (atvērts)', /1\/4 objectives done/.test(txt), txt.split('\n').slice(0, 8).join(' | '));
  // Q – aizver un atdod vadību
  await press('KeyQ');
  open = await H(() => window.hangar.questPanel.isOpen());
  const ov = await H(() => document.getElementById('overlay').classList.contains('hidden'));
  const b2 = await st();
  await H(() => { window.hangar.cam.yaw = 0; });
  await hold('KeyW', 700);
  const a2 = await st();
  check('Q – aizver; vadība atpakaļ spēlē (W kustina, ievada logs neparādās)', !open && ov && Math.hypot(a2.x - b2.x, a2.z - b2.z) > 0.5, `pārvietojās ${f2(Math.hypot(a2.x - b2.x, a2.z - b2.z))} m`);
  // īsts mērķis: Pete dialogs (jaunā spēlē) – E, rindas, izvēles
  await load('?fresh=1', 'en');
  await H(() => localStorage.clear());
  await load('?fresh=1', 'en');
  const pete = await H(() => { const n = window.hangar.npcs.byId('pete'); return { x: n.x, z: n.z }; });
  await tp(pete.x, pete.z + 1.5);
  await view(look(pete.x, pete.z + 1.5, pete.x, pete.z), 0.25, 4);
  await press('KeyE');
  for (let i = 0; i < 25; i++) {
    const d = await H(() => window.hangar.dialog.state());
    if (!d || d.open === false) break;
    if (d.options?.length) {
      const k = d.options.findIndex((o) => /\.q\.ok$/.test(o));
      await press(`Digit${(k >= 0 ? k : d.options.length - 1) + 1}`);
    } else await press('KeyE');
  }
  let s = await st();
  check('Pete dialogs pabeigts ar taustiņiem – mērķis „meet” izpildīts', s.quest === 'intro-pete' && s.step === 'clothes', `${s.quest}/${s.step}`);
  // panelis ar pogu
  await page.click('#questsBtn');
  await sleep(400);
  txt = await H(() => window.hangar.questPanel.text());
  ent = await H(() => window.hangar.questPanel.entries());
  const ip = ent.find((q) => q.id === 'intro-pete');
  check('poga „Quests” – 1/4, aktīvais mērķis – darba drēbes', ip.done === 1 && ip.steps[1].state === 'active' && /1\/4 objectives done/.test(txt), txt.split('\n').slice(0, 9).join(' | '));
  await shot('08-kvesti-pec-merka');
  // valodas: LV un ET
  for (const lang of ['lv', 'et']) {
    await H((l) => window.hangar.i18n.setLanguage(l), lang);
    await sleep(400);
    txt = await H(() => window.hangar.questPanel.text());
    check(`panelis valodā ${lang}`, lang === 'lv' ? /Kvesti/.test(txt) && /1\/4 mērķi izpildīti/.test(txt) && /Pašreizējais mērķis/.test(txt) : /Ülesanded/.test(txt) && /1\/4 eesmärki täidetud/.test(txt), txt.split('\n').slice(0, 4).join(' | '));
    await shot(`08-kvesti-${lang}`);
  }
  await H(() => window.hangar.i18n.setLanguage('en'));
  // aizvērt ar pogu „Close”
  await page.click('#questPanel [data-close]');
  await sleep(300);
  open = await H(() => window.hangar.questPanel.isOpen());
  const b3 = await st();
  await hold('KeyW', 600);
  const a3 = await st();
  check('poga „Close” – aizver, spēle turpinās', !open && Math.hypot(a3.x - b3.x, a3.z - b3.z) > 0.3, `${f2(Math.hypot(a3.x - b3.x, a3.z - b3.z))} m`);
  // pabeigtais kvests sarakstā
  await H(() => { const r = window.hangar.runner; while (r.active?.id === 'intro-pete') r.next(); });
  ent = await H(() => window.hangar.questPanel.entries());
  check('pabeigtais kvests paliek sarakstā (Completed, 4/4)', ent.find((q) => q.id === 'intro-pete')?.status === 'completed' && ent.find((q) => q.id === 'intro-pete').done === 4, JSON.stringify(ent.map((q) => [q.id, q.status, `${q.done}/${q.total}`])));
}

const st0 = await st();
check('nav trūkstošu tulkojumu atslēgu', st0.missingKeys.length === 0, st0.missingKeys.join(', '));
check('nav JS kļūdu konsolē', errors.length === 0, errors.slice(0, 5).join(' || '));
fs.writeFileSync(path.join(OUT, 'rezultati.json'), JSON.stringify({ version: info.version, results, errors }, null, 2));
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} OK`);
await browser.close();
