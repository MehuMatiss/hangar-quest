// v13 pārlūka izspēle: Cleaning room (platā aila), Paintshop, Composite workshop, PPE automāts, GPU lūkas,
// lidmašīnu dzinēji, kabīnes logi un spārnu vadības virsmas (A un C no priekšas, sāniem, aizmugures, no platformas un
// astes doka). Kustība – ar īstiem taustiņiem (W + autopilota virziens, kā playtest-v11).
// Palaišana: node scripts/playtest-v14.mjs   (serverim jāstrādā; cita adrese: PLAYTEST_URL=...)
import { chromium } from 'file:///C:/Users/bauma/OneDrive/Desktop/AircraftMechanic/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
const OUT = process.env.PLAYTEST_OUT || path.join(ROOT, '..', 'playtest-v14');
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
const press = async (code, ms = 120) => { await hold(code, ms); await sleep(250); };
const dlg = () => H(() => window.hangar.dialog.state());
const amb = () => H(() => window.hangar.ambient.snapshot());
/** Skats no punkta (x, z) uz (tx, tz): kamera aiz muguras. */
async function lookAt(tx, tz, dist = 3, pitch = -0.15) { await face(tx, tz, dist, pitch); }

// ---------------------------------------------------------------- ielāde
await page.goto(BASE + '?fresh=1');
await page.waitForFunction(() => window.hangar && window.hangar.runner, null, { timeout: 60000 });
await H(() => { localStorage.clear(); document.getElementById('overlay')?.classList.add('hidden'); });
await sleep(800);
const info = await H(() => window.hangar.layoutInfo());
check('ielādējas v14+ plānojums', /^H04-v1[4-9]/.test(info.version), `${info.version}, ekipējums ${info.equipment}`);
const rep = await H(() => window.hangar.runChecks());
check('F2 plānojuma pārbaude spēlē: 0 kļūdu', /OK \(0 kļūdas/.test(rep.split('\n')[0]), rep.split('\n')[0]);
check('skriešanas ātrums 8,25 m/s (+10 %)', (await H(() => window.hangar.PLAYER.run)) === 8.25);

// ---------------------------------------------------------------- 1. Checkrunners
const statics = await H(() => window.hangar.npcs.snapshot().statics);
for (const [id, start, lv] of [['CR-BAY1', [52.5, 1.15], 0], ['CR-BAY2', [69.6, 77.4], 0]]) {
  const cr = statics.find((s) => s.id === id);
  check(`${id}: runāšanas punkts telpas pusē`, !!cr?.talk, JSON.stringify(cr?.talk));
  await tp(start[0], start[1], lv);
  const w = await walkPath(cr.talk.x, cr.talk.z, lv, 0.7);
  check(`${id}: pienāk pie galda no telpas puses (ar W)`, w.ok, `ceļš ${w.n} p., beigās (${f2(w.x)}, ${f2(w.z)})`);
  await face(cr.x, cr.z, 2.6, -0.25);
  await shot(`01-${id}-no-telpas`);
  const pr = await H(() => window.hangar.prompt());
  check(`${id}: uzvedne "runāt"`, /runāt|talk/i.test(pr), pr);
  // dialoga plūsma: E – atver (sveiciens), E – izvēles, cipars – spēlētāja replika, E – tēla atbilde
  const ask = async (n) => { await press(`Digit${n}`); await press('KeyE'); return dlg(); };
  const bye = async () => { await press('KeyE'); const q = await dlg(); if (q?.choosing) { await ask(q.options.length); await press('KeyE'); } };
  // 1) ievadkvesti nav pabeigti → darbu nedod
  await H(() => { const r = window.hangar.runner; r.completed = []; r.active = null; });
  await press('KeyE');
  let d = await dlg();
  check(`${id}: E atver dialogu`, d?.line?.key?.startsWith('dlg.cr.'), d?.line?.text);
  await press('KeyE');
  d = await dlg();
  check(`${id}: izvēles (darbs / loma / atā)`, d?.choosing && d.options.length === 3, (d?.options || []).join(','));
  d = await ask(1);
  check(`${id}: bez ievada – "vispirms Pete"`, d?.line?.key === 'dlg.cr.job.locked', d?.line?.text);
  await bye();
  check(`${id}: dialogs aizveras`, !(await dlg()));
  // 2) ievadkvesti pabeigti, darbs pieejams → sarunā uzsāk darbu
  await H(() => { const r = window.hangar.runner; r.completed = ['intro-pete', 'intro-toolstore', 'intro-danny']; r.active = null; });
  await press('KeyE'); await press('KeyE');
  d = await ask(1);
  check(`${id}: piedāvā sūkņa darbu`, d?.line?.key === 'dlg.cr.job.offer.pump', d?.line?.text);
  await shot(`02-${id}-dialogs`);
  await press('KeyE');
  const s = await st();
  check(`${id}: kvests uzsākts no sarunas`, s.quest === 'pump' && !s.dialog, `quest=${s.quest}`);
  // 3) darbs jau aktīvs → "jau tavs"
  await press('KeyE'); await press('KeyE');
  d = await ask(1);
  check(`${id}: atkārtoti – "darbs jau tavs"`, d?.line?.key === 'dlg.cr.job.active', d?.line?.text);
  await bye();
  check(`${id}: dialogs aizveras (2)`, !(await dlg()));
  await H(() => { const r = window.hangar.runner; r.active = null; r.completed = []; });
}

// ---------------------------------------------------------------- 2. tēli (izskats)
await tp(76, -12.5, 1);
await lookAt(78.2, -17.4, 3.2, -0.2);
await shot('10-tēli-ēdnīca');
await tp(45.2, -15.5, 1);
await lookAt(45.2, -19.0, 2.4, -0.3);
await shot('11-tēli-2st-birojs-13');
await tp(47, -4.0, 1);
await lookAt(47, -0.9, 3.0, -0.25);
await shot('12-tēli-2st-birojs-14');
for (const n of ['pete', 'danny', 'sam']) {
  const q = await H((n) => { const x = window.hangar.npcs.byId(n); return { x: x.x, z: x.z }; }, n);
  await tp(q.x + 1.6, q.z + 1.6, 0);
  await lookAt(q.x, q.z, 2.0, -0.05);
  await shot(`13-tēls-${n}`);
}
await H(() => { const b = window.hangar.npcs.bg; return b.length; }).then((n) => check('fona mehāniķi: 8', n === 8, String(n)));

// ---------------------------------------------------------------- 3. Canteen
await tp(70.5, -8.0, 1);
let w = await walkPath(72.9, -11.0, 1, 0.5);
check('Canteen: no K2 durvīm līdz letes ejai', w.ok, `(${f2(w.x)}, ${f2(w.z)})`);
w = await walkPath(72.9, -18.6, 1, 0.5);
check('Canteen: eja gar visu leti līdz kasei', w.ok, `(${f2(w.x)}, ${f2(w.z)})`);
await lookAt(71.5, -19.25, 2.2, -0.2);
await shot('20-canteen-kase');
await lookAt(71.5, -14.7, 3.5, -0.2);
await shot('21-canteen-lete');
for (const [x, z, nm] of [[76.55, -15.5, 'starp galdiem (x)'], [79.85, -11.6, 'starp galdiem un ieeju'], [83.4, -15.5, 'pie austrumu sienas']]) {
  w = await walkPath(x, z, 1, 0.5);
  check(`Canteen: ${nm}`, w.ok, `(${f2(w.x)}, ${f2(w.z)})`);
}
await lookAt(78.2, -17.4, 3, -0.25);
await shot('22-canteen-galdi-ēdāji');
const arms = [];
for (let i = 0; i < 10; i++) { arms.push((await amb()).actors.filter((a) => a.kind === 'eat').map((a) => a.arm)); await sleep(400); }
const eaters = arms[0].length;
const moved = arms[0].map((_, k) => Math.max(...arms.map((r) => r[k])) - Math.min(...arms.map((r) => r[k])));
check('Canteen: 3 ēdāji, katrs ceļ dakšu (rokas leņķis mainās)', eaters === 3 && moved.every((m) => m > 0.3), moved.map(f2).join(', '));

// ---------------------------------------------------------------- 5. Tualete
await tp(79.5, 7.0, 0);
await H(() => window.hangar.setCamera(Math.PI, -0.2, 3));
await page.keyboard.down('KeyW');
for (let k = 0; k < 40 && (await st()).z < 10.6; k++) await sleep(100);
await H(() => window.hangar.setCamera(Math.PI / 2, -0.2, 3));
for (let k = 0; k < 30 && (await st()).x > 78.0; k++) await sleep(100);
await page.keyboard.up('KeyW');
{ const q = await st(); check('WC: no KA caur durvīm tualetē (ar W)', q.z > 10.0 && q.x < 78.5, `(${f2(q.x)}, ${f2(q.z)})`); }
const heard = new Set();
const byWho = {};
for (let i = 0; i < 70 && heard.size < 3; i++) {
  const a = await amb();
  for (const [k, v] of Object.entries(a.talk)) if (v) { heard.add(v); byWho[v] = k; }
  if (i === 6) { await lookAt(74.4, 13.3, 3.2, -0.15); await shot('30-wc-kabīne-un-pisuārs'); }
  await sleep(500);
}
const lines = [...heard];
// (v15 – sarunas maina cita sesija: 3 sarunas pa 3 replikām; pārbauda, ka abi runā pamīšus un ar pauzēm)
check('WC: saruna – runā gan kabīnē, gan pie pisuāra', lines.some((l) => byWho[l] === 'stall') && lines.some((l) => byWho[l] === 'urinal'), lines.map((l) => `${byWho[l]}: ${l}`).join(' / '));
const lvDanny = await H(() => window.hangar.i18n.t('amb.wc.c1.1'));
check('WC: frāze no kabīnes par Danny (latviski)', /Danny/.test(lvDanny), lvDanny);
await lookAt(72.8, 10.0, 3, -0.1);
await shot('31-wc-pisuārs-mugura');
// aizņemtajā kabīnē (x 74,46) nevar ieiet – durvis aizvērtas; brīvajā (vidū) var
for (const [x, open] of [[74.46, false], [73.16, true]]) {
  await tp(x, 11.5, 0);
  await H(() => window.hangar.setCamera(Math.PI, -0.2, 3));
  await hold('KeyW', 1500);
  const s = await st();
  check(`WC: kabīne x ${x} – ${open ? 'brīva, var ieiet' : 'aizņemta, durvis aizvērtas'}`, open ? s.z > 12.7 : s.z < 12.45, `z ${f2(s.z)}`);
}
await tp(76, 11.5, 0);
await lookAt(74.46, 13.3, 2.5, 0.05);
await shot('32-wc-aizvērtās-durvis');
// angliski
await H(() => window.hangar.i18n.setLanguage ? window.hangar.i18n.setLanguage('en') : null);
await sleep(600);
const en = await H(() => [window.hangar.i18n.t('amb.wc.c1.1'), window.hangar.i18n.t('amb.wc.c1.2')]);
check('WC: frāzes angliski', /Danny/.test(en[0]) && !/amb./.test(en[1]) && en[0] !== lvDanny, en.join(' / '));
await H(() => window.hangar.i18n.setLanguage ? window.hangar.i18n.setLanguage('lv') : null);

// ---------------------------------------------------------------- 6. Sauna, duša, tualete
await tp(80, 18.5, 1);
w = await walkPath(81.2, 10.3, 1, 0.5);
check('Sauna: no ģērbtuves caur LA līdz pirts vidum', w.ok, `(${f2(w.x)}, ${f2(w.z)})`);
await tp(78.3, 10.9, 1);
await lookAt(81.9, 8.3, 1.6, -0.1);
const sauna = [];
for (let i = 0; i < 40; i++) { sauna.push(await amb()); if (i === 12 || i === 26) await shot(`4${i === 12 ? 0 : 1}-sauna-no-durvīm`); await sleep(350); }
const bys = new Set(sauna.map((a) => a.sauna.by));
const phases = new Set(sauna.map((a) => a.sauna.phase));
check('Sauna: pērēji mainās (abi per pamīšus)', bys.size === 2, [...bys].join(','));
check('Sauna: animācija ar pauzēm (atvēziens / sitiens / pauze)', ['windUp', 'swapPause'].every((p) => phases.has(p)), [...phases].join(','));
const shouts = sauna.flatMap((a) => Object.entries(a.talk).filter(([k, v]) => k.startsWith('bather') && v).map(([, v]) => v));
check('Sauna: izsaucieni pēc sitiena', shouts.length > 0, [...new Set(shouts)].join(' / '));
for (const [x, z, nm] of [[75.5, 8.6, 'duša (SH)'], [77.7, 9.05, 'tualete (WC2)']]) {
  await tp(76.6, 11.3, 1);
  w = await walkPath(x, z, 1, 0.45);
  check(`Locker room: ${nm} sasniedzama caur durvīm`, w.ok, `(${f2(w.x)}, ${f2(w.z)})`);
  await lookAt(x, z - 1.2, 1.5, -0.15);
  await shot(`42-${nm.split(' ')[0]}`);
}

// ---------------------------------------------------------------- 4. Skriešana un lēcieni
await tp(30, 50, 0);
await H(() => window.hangar.setCamera(0, -0.2, 4));
await page.keyboard.down('ShiftLeft');
await page.keyboard.down('KeyW');
await sleep(1300);
const sp = (await st()).speed;
await page.keyboard.up('KeyW');
await page.keyboard.up('ShiftLeft');
check('skriešana atklātā angārā ~8,25 m/s', sp > 8.0 && sp < 8.4, `${f2(sp)} m/s`);
// durvis: [nosaukums, sākums (x, z, līmenis), skata virziens (yaw), lēciena brīdis ms, mērķis – kur jābūt pēc]
const runs = [
  ['Bay 1 office 33c (W)', [50.5, 1.15, 0], -Math.PI / 2, 380, (s) => s.x > 54.6],
  ['Bay 2 office (W)', [66.5, 77.4, 0], -Math.PI / 2, 420, (s) => s.x > 71.5],
  ['Canteen K2→C2 (E)', [70.0, -8.0, 1], -Math.PI / 2, 420, (s) => s.x > 74.8],
  ['WC no KA (S)', [79.5, 5.5, 0], Math.PI, 380, (s) => s.z > 10.0],
  ['Male lockers no K4 (E)', [71.8, 18.0, 1], -Math.PI / 2, 220, (s) => s.x > 74.8],
  ['Duša SH (N)', [75.5, 12.3, 1], 0, 150, (s) => s.z < 9.4],
  ['Sauna SR (E)', [76.0, 10.9, 1], -Math.PI / 2, 200, (s) => s.x > 79.2],
  ['Cleaning room 29 (N)', [38.65, -9.0, 0], 0, 380, (s) => s.z < -13.3],
];
for (const jump of [false, true]) {
  for (const [nm, [x, z, lv], yaw, jt, past] of runs) {
    await tp(x, z, lv);
    await H((y) => window.hangar.setCamera(y, -0.2, 4), yaw);
    await sleep(150);
    await page.keyboard.down('ShiftLeft');
    await page.keyboard.down('KeyW');
    if (jump) { await sleep(jt); await press('Space', 60); }
    // skrien, līdz ir aiz durvīm (≤ 3 s; lēnos kadros spēles laiks iet lēnāk)
    for (let k = 0; k < 30 && !past(await st()); k++) await sleep(100);
    await sleep(300);
    await page.keyboard.up('KeyW');
    await page.keyboard.up('ShiftLeft');
    for (let k = 0; k < 20 && (await st()).speed > 0.05; k++) await sleep(100);
    const s = await st();
    const stuck = await inside();
    // pēc nolaišanās jāvar aiziet tālāk vai atpakaļ
    await H((y) => window.hangar.setCamera(y + Math.PI, -0.2, 4), yaw);
    const before = { x: s.x, z: s.z };
    await page.keyboard.down('KeyW');
    let s2 = s;
    for (let k = 0; k < 20 && Math.hypot(s2.x - before.x, s2.z - before.z) <= 0.8; k++) { await sleep(100); s2 = await st(); }
    await page.keyboard.up('KeyW');
    const free = Math.hypot(s2.x - before.x, s2.z - before.z) > 0.8;
    check(`${jump ? 'lēciens' : 'skrējiens'} cauri durvīm: ${nm}`, past(s) && s.grounded && !stuck && free, `(${f2(s.x)}, ${f2(s.z)}, y ${f2(s.feet)}), atpakaļ ${f2(Math.hypot(s2.x - before.x, s2.z - before.z))} m`);
  }
}
// stūri: skrienot slīpi pret iekšējiem stūriem un lecot
for (const [nm, [x, z, lv], yaw] of [['Canteen ZR stūris', [74.5, -12.0, 1], Math.PI * 0.25], ['Bay 2 office stūris', [74, 80, 0], Math.PI * 0.75], ['zāles ZA stūris', [55, 3, 0], -Math.PI * 0.25]]) {
  await tp(x, z, lv);
  await H((y) => window.hangar.setCamera(y, -0.2, 4), yaw);
  await page.keyboard.down('ShiftLeft');
  await page.keyboard.down('KeyW');
  await sleep(900); await press('Space', 60); await sleep(900);
  await page.keyboard.up('KeyW');
  await page.keyboard.up('ShiftLeft');
  await sleep(400);
  const s = await st();
  await H((y) => window.hangar.setCamera(y + Math.PI, -0.2, 4), yaw);
  const b = { x: s.x, z: s.z };
  await hold('KeyW', 500);
  const s2 = await st();
  check(`stūris: ${nm} – pēc skrējiena un lēciena var aiziet`, s.grounded && !(await inside()) && Math.hypot(s2.x - b.x, s2.z - b.z) > 0.8, `(${f2(s.x)}, ${f2(s.z)})`);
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
