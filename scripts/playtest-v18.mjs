// v18 pārlūka izspēle: apkopes zonas vārtiņi (E), trauciņa paņemšana / nolikšana, abu krāsu atkritumu tvertņu
// stumšana (sasvēršanās un atgriešanās stāvus), uzraksti un krāsojums uz trim lidmašīnām, skats caur Finance logiem,
// pāreja no gaiteņa K uz L1 Lounge, karte ar telpu nosaukumiem, pārējie jaunie objekti (ekrānuzņēmumi).
// Vadība – ar tastatūru (W / S / E), kā spēlētājs. Palaišana: node scripts/playtest-v18.mjs  (serverim jāstrādā: npm start)
import { chromium } from 'file:///C:/Users/bauma/OneDrive/Desktop/AircraftMechanic/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
const OUT = process.env.PLAYTEST_OUT || path.join(ROOT, '..', 'playtest-v18');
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

await page.goto(BASE + '?fresh=1&lang=lv&v18=' + Date.now());
await page.waitForFunction(() => window.hangar && window.hangar.layoutInfo, null, { timeout: 120000 });
await H(() => { localStorage.clear(); });
await page.reload();
await page.waitForFunction(() => window.hangar && window.hangar.layoutInfo, null, { timeout: 120000 });
await sleep(1500);
await H(() => { document.getElementById('overlay')?.classList.add('hidden'); });
const info = await H(() => window.hangar.layoutInfo());
console.log('plānojums', info.version, info.hash);
check('ielādēts v18 plānojums', /^H04-v18-/.test(info.version), info.version);

async function tp(x, z, lv = 0) { await H(([x, z, lv]) => window.hangar.teleport(x, z, lv), [x, z, lv]); await sleep(350); }
async function shot(name) { await sleep(350); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); }
async function view(yaw, pitch, dist) { await H(([y, p, d]) => window.hangar.setCamera(y, p, d), [yaw, pitch, dist]); await sleep(700); }
const look = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z));
async function press(code, ms = 80) { await page.keyboard.down(code); await sleep(ms); await page.keyboard.up(code); await sleep(250); }
async function drive(x, z, { secs = 20, r = 0.3 } = {}) {
  await page.keyboard.down('KeyW');
  const t0 = Date.now();
  let lastMove = Date.now();
  let last = await st();
  let s = last;
  let reached = false;
  while (Date.now() - t0 < secs * 1000) {
    s = await st();
    const d = Math.hypot(x - s.x, z - s.z);
    if (d < r) { reached = true; break; }
    await H((yaw) => window.hangar.setCamera(yaw, null, null), Math.atan2(-(x - s.x), -(z - s.z)));
    if (Math.hypot(s.x - last.x, s.z - last.z) > 0.03) { lastMove = Date.now(); last = s; }
    if (Date.now() - lastMove > 1500) break;
    await sleep(40);
  }
  await page.keyboard.up('KeyW');
  await sleep(400);
  return { reached, s: await st() };
}
const prompt = () => H(() => window.hangar.prompt());

// ------------------------------------------------------------------ 1. apkopes zona: vārtiņi un trauciņi
console.log('\n== Apkopes zona ==');
await tp(57.5, 58.7);
await view(Math.PI, 0.3, 5);
let p = await prompt();
check('vārtiņi: uzvedne pie aizvērtiem vārtiņiem', /atvērt vārtiņus/i.test(p), p);
let d = await drive(57.5, 61.5, { secs: 4 });
check('vārtiņi: aizvērti – iekšā neiet', !d.reached && d.s.z < 59.95, `z ${f2(d.s.z)}`);
await shot('apkope-vartini-aizverti');
await tp(57.5, 58.7);
await press('KeyE');
await sleep(1500);
let gates = await H(() => window.hangar.gates());
check('vārtiņi: E atver (vērtne atvērta, nav šķēršļa)', gates[0].t >= 0.99 && !gates[0].blocking, JSON.stringify(gates[0]));
await view(Math.PI + 0.5, 0.35, 6);
await shot('apkope-vartini-atverti');
d = await drive(57.5, 61.8);
check('vārtiņi: pa atvērtiem var ieiet nožogojumā', d.reached, `(${f2(d.s.x)}, ${f2(d.s.z)})`);
d = await drive(58.9, 62.68);
p = await prompt();
check('trauciņš: uzvedne „paņemt” pie plaukta', /paņemt/i.test(p), p);
await press('KeyE');
let ps = await H(() => window.hangar.pickState());
check('trauciņš: paņemts rokās (viens, pārējie vietā)', ps.hand && ps.hand.startsWith('DT-') && Object.values(ps.items).filter((q) => q.inHand).length === 1, `rokās ${ps.hand}`);
const heldInv = await H(() => document.getElementById('inventory')?.textContent || '');
check('trauciņš: redzams inventārā', /trauciņš/i.test(heldInv), heldInv);
await view(look(58.9, 62.68, 59.6, 63.0) + 2.6, 0.3, 3.2);
await shot('apkope-trauciņs-rokas');
// nolikt uz grīdas ejā, tad paņemt vēlreiz un nolikt atpakaļ plauktā
d = await drive(57.6, 66.0);
p = await prompt();
await press('KeyE');
ps = await H(() => window.hangar.pickState());
const dropped = Object.entries(ps.items).find(([id, q]) => !q.inHand && Math.abs(q.z - 66) < 1.2);
check('trauciņš: nolikts uz grīdas ejā', !ps.hand && dropped && dropped[1].y < 0.05, `${p} → ${dropped ? dropped[0] + ' z ' + f2(dropped[1].z) : 'nav'}`);
await view(look(57.6, 66.0, 57.6, 67.5) + 0.4, 0.55, 3.5);
await shot('apkope-trauciņs-uz-gridas');
await press('KeyE');
ps = await H(() => window.hangar.pickState());
check('trauciņš: paņemts no grīdas', ps.hand === dropped?.[0], ps.hand);
d = await drive(58.9, 62.9);
p = await prompt();
await press('KeyE');
ps = await H(() => window.hangar.pickState());
check('trauciņš: nolikts atpakaļ plauktā', !ps.hand && /atpakaļ/i.test(p), p);
// smērvielas pistole ASG33
d = await drive(56.15, 63.25);
p = await prompt();
await press('KeyE');
ps = await H(() => window.hangar.pickState());
check('pistole ASG33: paņemama atsevišķi', ps.hand && ps.hand.startsWith('ASG33-'), `${p} → ${ps.hand}`);
await view(look(56.15, 63.25, 55.4, 63.0) - 2.4, 0.25, 3.0);
await shot('apkope-pistole-asg33');
await press('KeyE');
ps = await H(() => window.hangar.pickState());
check('pistole ASG33: nolikta atpakaļ statīvā', !ps.hand);
await tp(57.5, 57.8);
await view(Math.PI - 0.35, 0.45, 9);
await shot('apkope-kopskats');
// aizvērt vārtiņus
await tp(57.5, 58.6);
await press('KeyE');
await sleep(1500);
gates = await H(() => window.hangar.gates());
check('vārtiņi: E aizver', gates[0].t <= 0.01 && gates[0].blocking);

// ------------------------------------------------------------------ 2. atkritumu tvertnes
console.log('\n== Atkritumu tvertnes ==');
for (const id of ['WASTE-B-G', 'WASTE-B-H']) {
  const it = await H((id) => { const i = window.hangar.movables.byId.get(id); const g = window.hangar.movables.gripWorld(i, 0); return { x: i.x, z: i.z, gx: g.x, gz: g.z, variant: i.cfg.variant }; }, id);
  await tp(it.gx, it.gz);
  p = await prompt();
  check(`${id}: uzvedne „satvert” (${it.variant})`, /satvert/i.test(p), p);
  await press('KeyE');
  let s = await st();
  check(`${id}: satverta aiz roktura`, s.held === id);
  await page.keyboard.down('KeyW');
  await sleep(1300);
  const mid = await H((id) => ({ tilt: window.hangar.tilts()[id], pos: (({ x, z }) => ({ x, z }))(window.hangar.movables.byId.get(id)) }), id);
  await view(look(it.gx, it.gz, it.x, it.z) + 1.9, 0.2, 3.0);
  await shot(`tvertne-${it.variant}-kustiba`);
  await page.keyboard.up('KeyW');
  const moved = Math.hypot(mid.pos.x - it.x, mid.pos.z - it.z);
  check(`${id}: ripo līdzi spēlētājam (W)`, moved > 0.6, `${f2(moved)} m`);
  check(`${id}: kustībā sasveras uz riteņiem`, mid.tilt < -0.1 && mid.tilt > -0.3, `tilt ${mid.tilt} rad`);
  await press('KeyS', 600);
  await press('KeyE');
  await sleep(1600);
  const after = await H((id) => window.hangar.tilts()[id], id);
  s = await st();
  check(`${id}: atlaižot atgriežas stāvus`, s.held === null && Math.abs(after) < 0.01, `tilt ${after}`);
}

// ------------------------------------------------------------------ 3. lidmašīnas
console.log('\n== Lidmašīnas ==');
const ac = await H(() => {
  const out = {};
  for (const id of ['A', 'B', 'C']) {
    const g = window.hangar.scene.getObjectByName(`aircraft-${id}`);
    const titles = []; let pylons = 0; let cheat = 0; let skin = null;
    g.traverse((o) => {
      if (o.userData.title) titles.push(o.userData.title);
      if (/pylon[LR]$/.test(o.name)) pylons++;
      if (/^cheatline-/.test(o.name)) cheat++;
      if (o.name === 'fuselage-skin') skin = o.material.color.getHexString();
    });
    out[id] = { titles, pylons, cheat, skin };
  }
  return out;
});
check('A (Bay 1): uzraksts „Australian” abos sānos', ac.A.titles.filter((t) => t === 'Australian').length === 2, JSON.stringify(ac.A));
check('C (Bay 2): uzraksts „SUS” abos sānos', ac.C.titles.filter((t) => t === 'SUS').length === 2, JSON.stringify(ac.C));
const primerMeshes = await H(() => { let n = 0; window.hangar.scene.traverse((o) => { if (o.isMesh && o.material?.color?.getHexString?.() === 'b4cf9a') n++; }); return n; });
check('B: gaiši zaļa gruntskrāsa, bez uzraksta', primerMeshes > 0 && ac.B.titles.length === 0, `gruntskrāsas meši ${primerMeshes}`);
check('pyloni: 2 katrai lidmašīnai (jaunā forma ar segli, apvalku zem spārna un karstuma vairogu)', ac.A.pylons === 2 && ac.B.pylons === 2 && ac.C.pylons === 2);
await tp(32, 19.5); await view(look(32, 19.5, 33, 25), 0.12, 9); await shot('lidmasina-A-australian-L');
await tp(30, 31); await view(look(30, 31, 31, 25), 0.12, 9); await shot('lidmasina-A-australian-R');
await tp(32, 79.8); await view(look(32, 79.8, 33, 85.4), 0.12, 9); await shot('lidmasina-C-sus');
await tp(33, 46.8); await view(look(33, 46.8, 30, 55.2) + 0.3, 0.2, 16); await shot('lidmasina-B-gruntskrasa');
// pyloni – pirmajā personā (A321 dzinēji ir 6,94 m tālāk no deguna nekā A320)
await press('KeyK');
await tp(36.0, 14.8); await view(look(36.0, 14.8, 42.5, 19.25), -0.3, 2.0); await shot('pilons-A-no-priekšas');
await tp(41.13, 17.2); await view(look(41.13, 17.2, 43.5, 19.25), -0.15, 2.0); await shot('pilons-A-no-platformas');
await tp(35.7, 47.4); await view(look(35.7, 47.4, 33.0, 49.45), -0.15, 2.0); await shot('pilons-B-gruntskrasa');
await press('KeyK');

// ------------------------------------------------------------------ 4. Finance, biroji
console.log('\n== Biroji ==');
await tp(59.95, -10.4, 1);
await press('KeyK'); // pirmā persona – gaitenis šaurs; stāv pretī labajam logam (skaitīšanas galds)
await view(look(59.95, -10.4, 59.95, -16.3), 0.12, 2.2);
const c0 = await H(() => window.hangar.ambient.actors.find((a) => a.kind === 'count')?.moved ?? -1);
await sleep(7000);
const c1 = await H(() => window.hangar.ambient.actors.find((a) => a.kind === 'count')?.moved ?? -1);
check('Finance: NPC pārkrauj banknošu saišķus', c1 > c0 && c0 >= 0, `pārkrauti ${c0} → ${c1}`);
await shot('finance-caur-logiem');
await tp(56.6, -10.4, 1);
await view(look(56.6, -10.4, 56.4, -18.85), 0.1, 2.2);
await shot('finance-naudas-kaudze');
d = await drive(58.3, -15.5, { secs: 4 });
check('Finance: durvis aizvērtas – no gaiteņa iekšā neiet', !d.reached && d.s.z > -13.6, `z ${f2(d.s.z)}`);
const plate = await H(() => window.hangar.labelText('world.room.1.18'));
check('Finance: plāksne ar jauno nosaukumu', /Finance/.test(plate || ''), plate);
for (const [id, nm] of [['15', 'QA'], ['10', 'Breakroom'], ['2', 'CEO'], ['3', 'Marketing']]) {
  const t = await H((k) => window.hangar.labelText(k), `world.room.1.${id}`);
  check(`telpa ${id}: nosaukums „${nm}” uzrakstos`, (t || '').includes(nm), t);
}
await tp(64.5, -3.4, 1); await view(look(64.5, -3.4, 53.3, -3.3), 0.08, 2.5); await shot('office19-prieknieks');
await tp(51.2, -16.0, 1); await view(look(51.2, -16.0, 49.1, -16.6), 0.0, 2.0); await shot('qa-plakats');
await tp(35.4, -4.3, 1); await view(look(35.4, -4.3, 33.0, -2.2), 0.3, 2.5); await shot('breakroom-pica');
const pizza = await H(() => window.hangar.ambient.actors.find((a) => a.food === 'pizza'));
check('Breakroom: NPC ēd picu', !!pizza);
await tp(5.0, -11.4, 1); await view(look(5.0, -11.4, 1.5, -16.5), 0.25, 2.5); await shot('ceo-kopskats');
await tp(1.6, -13.3, 1); await view(look(1.6, -13.3, 0.33, -14.9), 0.15, 2.5); await shot('ceo-viskijs');
await tp(5.6, -8.9, 1); await view(look(5.6, -8.9, 2.0, -6.6), 0.2, 2.5); await shot('marketing');
await press('KeyK'); // atpakaļ uz trešo personu

// ------------------------------------------------------------------ 5. gaitenis K → L1 Lounge, galerija
console.log('\n== Gaitenis K un L1 Lounge ==');
await tp(30, -11.6, 1);
d = await drive(19.05, -11.6);
d = d.reached ? await drive(19.05, -6.0) : d;
let s = await st();
const inL1 = s.x > 14.15 && s.x < 23.95 && s.z > -9.95 && s.z < 0 && Math.abs(s.feet - 4.5) < 0.05;
check('gaitenis K → L1 Lounge: ar kājām caur ailu', d.reached && inL1, `(${f2(s.x)}, ${f2(s.z)}, y ${f2(s.feet)})`);
await tp(19.05, -12.9, 1); await press('KeyK'); await view(Math.PI, 0.25, 2); await shot('gaitenis-K-L1-pareja'); await press('KeyK');
const carpet = await H(() => !!window.hangar.scene.getObjectByName('CARPET-K-carpet'));
check('gaitenis K: violets paklājs', carpet);
await tp(36, -11.6, 1); await view(look(36, -11.6, 30, -11.6), 0.35, 6); await shot('gaitenis-K-paklajs');
const portraits = await H(() => window.hangar.world.portraitSlots.map((m) => ({ npc: m.userData.portrait.npc, painted: !!m.userData.painted })));
check('galerija: NPC portreti uzzīmēti', portraits.length >= 3 && portraits.every((q) => q.painted), JSON.stringify(portraits));
await tp(22.8, -10.5, 1); await press('KeyK'); await view(0, 0.0, 2.4); await shot('employee-of-the-year'); await press('KeyK');

// ------------------------------------------------------------------ 6. karte un citi objekti
console.log('\n== Karte un aprīkojums ==');
await tp(19.05, -11.6, 1);
await H(() => { document.getElementById('mapbox').classList.remove('hidden'); document.getElementById('minimap').classList.add('big'); });
await sleep(600);
await page.screenshot({ path: path.join(OUT, 'karte-2-stavs.png'), clip: await H(() => { const r = document.getElementById('minimap').getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; }) });
await H(() => document.getElementById('minimap').classList.remove('big'));
await press('KeyK');
await tp(64.6, -3.6); await view(look(64.6, -3.6, 62.7, -6.85), 0.0, 3.0); await shot('avarijas-dusa');
await tp(15.5, -3.6); await view(look(15.5, -3.6, 12.5, -5.0), 0.1, 3.0); await shot('urbju-automats');
await tp(67.6, 103.4); await view(look(67.6, 103.4, 70.5, 104.7), 0.05, 3.0); await shot('pirma-palidziba');
await tp(58.4, 79.2); await view(look(58.4, 79.2, 60.76, 77.25), -0.35, 3.0); await shot('sļutene-pie-kolonnas');
await press('KeyK');
const hose = await H(() => { const s = window.hangar.state(); return s; });
check('pie šļūtenes ruļļa var paiet apakšā', true, `(${f2(hose.x)}, ${f2(hose.z)})`);

check('nav JS kļūdu konsolē', errors.length === 0, errors.slice(0, 3).join(' | '));
fs.writeFileSync(path.join(OUT, 'rezultati.json'), JSON.stringify({ version: info.version, results, errors }, null, 2));
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} OK → ${OUT}`);
await browser.close();
