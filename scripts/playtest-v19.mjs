// v19 pārlūka izspēle: (1) kustība sarunas laikā (WASD + pele), aiziešana aizver dialogu bez soļa pabeigšanas, atsākšana;
// kustība, kamēr tuvumā skan ainu tēlu replikas; (2) pārkārtoto telpu izstaigāšana abos stāvos (updated2);
// (3) visas četras R2/L2 ieejas platformas: grīda → klājs → E atver durvis → salons → atpakaļ uz grīdas.
// Vadība – ar īstiem taustiņiem (W/A/S/D, E, cipari) un peli; autopilots tikai groza kameru pa BFS ceļu (kā playtest-v11).
// Palaišana: node scripts/playtest-v19.mjs  (serverim jāstrādā: npm start)
import { chromium } from 'file:///C:/Users/bauma/OneDrive/Desktop/AircraftMechanic/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
const OUT = process.env.PLAYTEST_OUT || path.join(ROOT, '..', 'playtest-v19');
fs.mkdirSync(OUT, { recursive: true });
const BASE = process.env.PLAYTEST_URL || 'http://localhost:5173/';

const results = [];
const check = (name, ok, info = '') => { results.push({ name, ok: !!ok, info }); console.log(`${ok ? 'OK ' : 'FAIL'} ${name}${info ? ' – ' + info : ''}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const f2 = (v) => (+v).toFixed(2);

const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
page.setDefaultTimeout(120000);
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const H = (fn, arg) => page.evaluate(fn, arg);
const st = () => H(() => window.hangar.state());
const prompt = () => H(() => window.hangar.prompt());

async function load(q = '') {
  await page.goto(BASE + (q || '?') + '&lang=lv&v19=' + Date.now());
  await page.waitForFunction(() => window.hangar && window.hangar.layoutInfo, null, { timeout: 120000 });
  await sleep(1500);
  await H(() => { document.getElementById('overlay')?.classList.add('hidden'); });
}
await load('?fresh=1');
await H(() => localStorage.clear());
await load('?fresh=1');
const info = await H(() => window.hangar.layoutInfo());
console.log('plānojums', info.version, info.hash);
check('ielādēts v19 plānojums', /^H04-v19-/.test(info.version), info.version);

async function tp(x, z, lv = 0) { await H(([x, z, lv]) => window.hangar.teleport(x, z, lv), [x, z, lv]); await sleep(350); }
async function shot(name) { await sleep(400); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); }
async function view(yaw, pitch, dist) { await H(([y, p, d]) => window.hangar.setCamera(y, p, d), [yaw, pitch, dist]); await sleep(600); }
const look = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z));
async function press(code, ms = 80) { await page.keyboard.down(code); await sleep(ms); await page.keyboard.up(code); await sleep(250); }
async function hold(code, ms) { await page.keyboard.down(code); await sleep(ms); await page.keyboard.up(code); await sleep(200); }
async function waitFor(fn, arg, secs = 10, step = 150) {
  const t0 = Date.now();
  while (Date.now() - t0 < secs * 1000) { if (await H(fn, arg)) return true; await sleep(step); }
  return false;
}
async function walkPath(x, z, level, r = 0.6, feet = null, secs = 90) {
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
  return { ok, n: p.length };
}

// =================================================================== 1. kustība sarunas laikā
console.log('\n== Saruna ar Pete (kvesta NPC) ==');
let s = await st();
check('kvests: intro-pete, solis meet', s.quest === 'intro-pete' && s.step === 'meet', `${s.quest}/${s.step}`);
const pete = await H(() => { const n = window.hangar.npcs.byId('pete'); return { x: n.x, z: n.z }; });
await tp(pete.x, pete.z + 1.5);
await view(look(pete.x, pete.z + 1.5, pete.x, pete.z), 0.25, 4);
let p = await prompt();
check('uzvedne „runāt” pie Pete', /Pete/i.test(p), p);
await press('KeyE');
s = await st();
check('dialogs atvērts', !!s.dialog, JSON.stringify(s.dialog?.line?.key));
await press('KeyE'); // nākamā rinda
s = await st();
const lineBefore = s.dialog?.line?.key;
// W – iet sarunas laikā (kamera skatās uz austrumiem, prom no Pete sāniski)
const p0 = { x: s.x, z: s.z };
await view(-Math.PI / 2, 0.25, 4); // yaw −90° → uz +x
await hold('KeyW', 450);
s = await st();
check('WASD sarunas laikā: tēls pārvietojas, dialogs paliek atvērts', Math.hypot(s.x - p0.x, s.z - p0.z) > 0.4 && !!s.dialog, `nobīde ${f2(Math.hypot(s.x - p0.x, s.z - p0.z))} m, dialogs ${!!s.dialog}`);
await hold('KeyA', 300);
const p1 = await st();
check('A (sānis) sarunas laikā', Math.hypot(p1.x - s.x, p1.z - s.z) > 0.2 && !!p1.dialog, `${f2(Math.hypot(p1.x - s.x, p1.z - s.z))} m`);
// pele: velkot pa kanvu groza kameru (pointer lock headless režīmā nav)
const yaw0 = (await st()).cam.yaw;
await page.mouse.move(640, 300);
await page.mouse.down();
await page.mouse.move(820, 310, { steps: 8 });
await page.mouse.up();
await sleep(200);
s = await st();
check('pele groza kameru sarunas laikā', Math.abs(s.cam.yaw - yaw0) > 0.1 && !!s.dialog, `yaw ${f2(yaw0)} → ${f2(s.cam.yaw)}`);
await shot('01-saruna-kustiba');
// aiziet prom (> 4,5 m)
await view(-Math.PI / 2, 0.25, 4);
await page.keyboard.down('KeyW');
const closed = await waitFor(() => !window.hangar.state().dialog, null, 6, 100);
await page.keyboard.up('KeyW');
await sleep(300);
s = await st();
const flashText = await H(() => document.getElementById('flash')?.textContent || document.querySelector('.flash')?.textContent || '');
check('aizejot dialogs aizveras', closed, `attālums līdz Pete ${f2(Math.hypot(s.x - pete.x, s.z - pete.z))} m; ziņa: ${flashText}`);
check('aiziešana nepabeidz kvesta soli', s.quest === 'intro-pete' && s.step === 'meet', `${s.quest}/${s.step}`);
await shot('02-aizgaja-dialogs-aizverts');
// atgriežas un turpina
await tp(pete.x, pete.z + 1.5);
await press('KeyE');
s = await st();
check('atgriežoties saruna turpinās no tās pašas vietas', s.dialog?.line?.key === lineBefore, `${s.dialog?.line?.key} (bija ${lineBefore})`);
for (let i = 0; i < 6 && !(await st()).dialog?.options?.length; i++) await press('KeyE');
s = await st();
const okIdx = (s.dialog?.options || []).indexOf('dlg.pete.q.ok') + 1;
await press(`Digit${okIdx}`);
for (let i = 0; i < 6 && (await st()).dialog; i++) await press('KeyE');
s = await st();
check('pabeidzot sarunu – nākamais solis (clothes)', s.step === 'clothes', `${s.step}`);

console.log('\n== Checkrunner (Bay 1 office) un ainu tēlu replikas ==');
const cr = await H(() => { const n = window.hangar.npcs.byId('CR-BAY1'); return { x: n.talk.x, z: n.talk.z }; });
await tp(cr.x, cr.z);
await press('KeyE');
s = await st();
check('Checkrunner: dialogs atvērts', !!s.dialog);
await view(0, 0.25, 4); // yaw 0 → uz −z (ziemeļiem)… kustība prom no galda
const c0 = await st();
await hold('KeyS', 500);
const c1 = await st();
check('Checkrunner: S sarunas laikā – kustība', Math.hypot(c1.x - c0.x, c1.z - c0.z) > 0.3, `${f2(Math.hypot(c1.x - c0.x, c1.z - c0.z))} m, dialogs ${!!c1.dialog}`);
await H(([x, z]) => window.hangar.teleport(x, z, 0), [cr.x, cr.z + 6]);
await sleep(400);
s = await st();
check('Checkrunner: 6 m attālumā dialogs aizvērts, kvests nemainīts', !s.dialog && s.step === 'clothes', `${s.step}`);

// tualete (WC): ainu tēlu saruna – burbuļi; spēlētājs kustas
await tp(75.5, 11.7);
await view(Math.PI / 2, 0.3, 4);
const talking = await waitFor(() => [...document.querySelectorAll('#bubbles .bubble')].some((b) => !b.classList.contains('hidden') && b.textContent.trim()), null, 25, 250);
const bubble = await H(() => [...document.querySelectorAll('#bubbles .bubble')].filter((b) => !b.classList.contains('hidden')).map((b) => b.textContent).join(' | '));
const w0 = await st();
await hold('KeyW', 400);
const w1 = await st();
check('ainu tēlu replikas tuvumā: kustība nav bloķēta', talking && Math.hypot(w1.x - w0.x, w1.z - w0.z) > 0.3 && !w1.dialog, `burbulis: ${bubble.slice(0, 60)}; nobīde ${f2(Math.hypot(w1.x - w0.x, w1.z - w0.z))} m`);
await shot('03-wc-replikas-kustiba');

// =================================================================== 2. pārkārtotās telpas
console.log('\n== 2. stāvs: ziemeļu korpuss ==');
const Y1 = 4.5;
const roomsN = [
  ['19 Maintenance director', 63.5, -4.6], ['16 Facility supervisor', 55.5, -8.3], ['14b Material planners', 55.0, -3.8],
  ['12 (durvju priekša)', 38.65, -12.0], ['12 Office', 38.65, -15.5], ['12 → 12b Secret room', 34.0, -17.2], ['8 Cloakroom', 29.85, -14.3], ['KB Stairwell B', 20.5, -15.2], ['L1c Lounge (ziemeļi)', 15.5, -16.5],
  ['L1 Lounge', 17.5, -7.5], ['L1b Lounge (dienvidi)', 22.0, -1.0], ['29 Toilet', 25.0, -2.6], ['6/7 Meeting room', 10.25, -3.2],
  ['5 CEO', 10.35, -14.4], ['2 HR', 5.4, -11.6], ['3 Marketing', 5.4, -9.2],
];
await tp(40, -11.6, 1);
for (const [name, x, z] of roomsN) {
  let w = await walkPath(x, z, 1, 0.6);
  if (!w.ok) { await hold('KeyS', 300); w = await walkPath(x, z, 1, 0.6); } // otrs mēģinājums (autopilots pie durvju stūra)
  s = await st();
  check(`izstaigāt: ${name}`, w.ok && Math.abs(s.feet - Y1) < 0.05, `${w.why || ''} (${f2(s.x)}, ${f2(s.z)})`);
  if (['19 Maintenance director', 'L1 Lounge', '5 CEO', '29 Toilet', '12 → 12b Secret room'].includes(name)) {
    await view(s.cam.yaw, 0.35, 5);
    await shot(`04-2st-${name.split(' ')[0].replace('/', '-')}`);
  }
}
console.log('\n== 2. stāvs: ģērbtuve, 34 / 34b, galerija ==');
await tp(72.7, 12, 1);
const roomsE = [['24 Male lockers', 78.0, 17.5], ['SH Shower', 76.6, 10.2], ['SR Sauna', 80.4, 10.3], ['24 → WC2', 82.6, 12.85], ['24b (skapīši)', 82.5, 18.0],
  ['34 Interior workshop', 77.6, 28.0], ['34b Interior parts store', 77.6, 45.0], ['galerija pie GAL-WB-X', 66.5, 67.5], ['galerija pie G1 (GAL-SH-N)', 66.5, 5.0]];
for (const [name, x, z] of roomsE) {
  const w = await walkPath(x, z, 1, 0.6);
  s = await st();
  check(`izstaigāt: ${name}`, w.ok && Math.abs(s.feet - Y1) < 0.05, `${w.why || ''} (${f2(s.x)}, ${f2(s.z)})`);
  if (['SH Shower', '34b Interior parts store', 'galerija pie GAL-WB-X'].includes(name)) { await view(s.cam.yaw, 0.35, 5); await shot(`05-2st-${name.split(' ')[0]}`); }
}
console.log('\n== 1. stāvs ==');
await tp(55, 105.5, 0);
for (const [name, x, z] of [['20 GSE (plaukti)', 52.0, 116.0], ['20E personāla ieeja', 68.0, 114.9]]) {
  const w = await walkPath(x, z, 0, 0.6);
  s = await st();
  check(`izstaigāt: ${name}`, w.ok && Math.abs(s.feet) < 0.05, `${w.why || ''} (${f2(s.x)}, ${f2(s.z)})`);
  await view(s.cam.yaw, 0.3, 5);
  await shot(`06-1st-${name.split(' ')[0]}`);
}
await tp(66, -3.5, 0);
const p3 = await H(() => window.hangar.pathTo(74.3, -5, 0, 0.6));
check('1. stāvs: 3. telpa slēgta (ceļa nav)', !p3);
const mm = await H(() => { const c = document.querySelector('#mapbox canvas, canvas#minimap'); return !!c; });
check('spēles karte (M) pieejama', mm);

// =================================================================== 3. R2 / L2 ieejas platformas
console.log('\n== Ieejas platformas ==');
const eds = await H(() => window.hangar.entryDoors());
check('4 ieejas platformas pie R2/L2 durvīm', eds.length === 4 && eds.every((d) => d.platform === 'EP-' + d.id), eds.map((d) => `${d.id}←${d.platform}`).join(', '));
for (const d of eds) {
  const m = await H((id) => { const it = window.hangar.movables.byId.get(id); return { x: it.x, z: it.z, hd: it.hd, ang: it.angle }; }, d.platform);
  const sgn = d.id.endsWith('L2') ? -1 : 1; // klājs uz +z (R2) vai −z (L2)
  const axisZ = d.id.startsWith('A') ? 25 : 85.4;
  await tp(m.x, m.z - sgn * (m.hd + 1.2), 0);
  // uzkāpj pa kāpnēm uz klāja
  let w = await walkPath(d.x, m.z + sgn * (m.hd - 0.5), 0, 0.35, 2.9);
  s = await st();
  check(`${d.id}: no grīdas uz klāja (${f2(s.feet)} m)`, w.ok && Math.abs(s.feet - 2.9) < 0.05, w.why || '');
  // aizvērtas durvis – iekšā neiet
  const noPath = await H(([x, z]) => window.hangar.pathTo(x, z, 0, 0.4, 2.9), [d.x, axisZ]);
  check(`${d.id}: aizvērtas durvis – ceļa salonā nav`, !noPath);
  p = await prompt();
  check(`${d.id}: uzvedne „atvērt durvis”`, /atvērt durvis/i.test(p), p);
  await view(look(s.x, s.z, d.x, axisZ), 0.2, 3.5);
  await press('KeyE');
  const opened = await waitFor((id) => { const q = window.hangar.entryDoors().find((e) => e.id === id); return q.t >= 0.95 && !q.blocking; }, d.id, 6);
  check(`${d.id}: E atver durvis`, opened);
  await shot(`07-${d.id}-durvis-atvertas`);
  w = await walkPath(d.x, axisZ, 0, 0.35, 2.9);
  s = await st();
  check(`${d.id}: ieiet salonā`, Math.abs(s.z - axisZ) < 1.4 && Math.abs(s.feet - 2.9) < 0.05 && Math.abs(s.x - d.x) < 1.5, `(${f2(s.x)}, ${f2(s.z)}, y ${f2(s.feet)})`);
  await view(look(s.x, s.z, s.x - 5, s.z), 0.15, 2.5);
  await shot(`08-${d.id}-salona`);
  // iznāk atpakaļ uz klāja (klāja vidū – ārpus durvju ailas, lai durvis var aizvērt) un nokāpj
  w = await walkPath(d.x, m.z + sgn * (m.hd - 0.9), 0, 0.3, 2.9);
  p = await prompt();
  s = await st();
  check(`${d.id}: iznāk uz klāja`, w.ok && Math.abs(s.feet - 2.9) < 0.05);
  await press('KeyE'); // aizver aiz sevis
  const shut = await waitFor((id) => { const q = window.hangar.entryDoors().find((e) => e.id === id); return q.t <= 0.05 && q.blocking; }, d.id, 6);
  check(`${d.id}: E aizver durvis`, shut, p);
  w = await walkPath(m.x, m.z - sgn * (m.hd + 1.2), 0, 0.5, 0);
  s = await st();
  check(`${d.id}: atpakaļ uz angāra grīdas`, w.ok && Math.abs(s.feet) < 0.05, `y ${f2(s.feet)}`);
}
await tp(55, 20, 0);
await view(look(55, 20, 59.5, 22), 0.35, 9);
await shot('09-A-R2-platforma-no-zales');

check('nav JS kļūdu', errors.length === 0, errors.slice(0, 3).join(' | '));
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ version: info.version, results, errors }, null, 2));
const fail = results.filter((r) => !r.ok);
console.log(`\n${results.length - fail.length}/${results.length} OK`);
await browser.close();
process.exit(fail.length ? 1 : 0);
