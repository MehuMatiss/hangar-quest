// v17 pārlūka izspēle: KA kāpņu telpa (galda futbols zem kāpnēm S2b, spēlētāju animācija, apiešana, tupus zem kāpnēm,
// lēcieni gar kāpnēm, kāpšana uz 2. stāvu) un abi astes doki (APU platforma – kāpnes, klājs, lēciens zem astes, nokāpšana;
// iešana zem astes; autopilots no sākuma punkta līdz klājam). Vadība – ar tastatūru (W / C / Space), kā spēlētājs.
// Palaišana: node scripts/playtest-v17.mjs [ka,tail]  (serverim jāstrādā: npm start)
import { chromium } from 'file:///C:/Users/bauma/OneDrive/Desktop/AircraftMechanic/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
const OUT = process.env.PLAYTEST_OUT || path.join(ROOT, '..', 'playtest-v17');
fs.mkdirSync(OUT, { recursive: true });
const BASE = process.env.PLAYTEST_URL || 'http://localhost:5173/';
const ONLY = (process.argv[2] || 'ka,tail').split(',');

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

await page.goto(BASE + '?v17=' + Date.now());
await page.waitForFunction(() => window.hangar && window.hangar.layoutInfo, null, { timeout: 120000 });
await sleep(1500);
await H(() => { document.getElementById('overlay')?.classList.add('hidden'); localStorage.clear(); });
const info = await H(() => window.hangar.layoutInfo());
console.log('plānojums', info.version, info.hash);

async function tp(x, z, lv = 0) { await H(([x, z, lv]) => window.hangar.teleport(x, z, lv), [x, z, lv]); await sleep(300); }
async function shot(name) { await sleep(300); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); }
async function view(yaw, pitch, dist) { await H(([y, p, d]) => window.hangar.setCamera(y, p, d), [yaw, pitch, dist]); await sleep(600); }
/**
 * Iet ar W uz punktu (kamera pagriezta kustības virzienā). crouch – tur C; jump – Space ik pēc ~0,7 s.
 * Atgriež { reached, s, stuck } – stuck: 1,5 s bez kustības pirms mērķa.
 */
async function drive(x, z, { crouch = false, jump = false, secs = 25, r = 0.35 } = {}) {
  if (crouch) await page.keyboard.down('KeyC');
  await page.keyboard.down('KeyW');
  const t0 = Date.now();
  let lastMove = Date.now();
  let last = await st();
  let lastJump = 0;
  let s = last;
  let reached = false;
  let stuck = false;
  while (Date.now() - t0 < secs * 1000) {
    s = await st();
    const dx = x - s.x;
    const dz = z - s.z;
    const d = Math.hypot(dx, dz);
    if (d < r) { reached = true; break; }
    await H((yaw) => window.hangar.setCamera(yaw, null, null), Math.atan2(-dx, -dz));
    if (jump && Date.now() - lastJump > 700) { lastJump = Date.now(); await page.keyboard.press('Space'); }
    if (Math.hypot(s.x - last.x, s.z - last.z) > 0.03) { lastMove = Date.now(); last = s; }
    if (Date.now() - lastMove > 1500) { stuck = true; break; }
    await sleep(40);
  }
  await page.keyboard.up('KeyW');
  if (crouch) await page.keyboard.up('KeyC');
  await sleep(500);
  s = await st();
  return { reached, stuck, s };
}

// ------------------------------------------------------------------------------------------ KA kāpņu telpa
if (ONLY.includes('ka')) {
  console.log('\n== KA kāpņu telpa ==');
  await tp(72.2, 6.75);
  let s = await st();
  check('KA: ieeja no zāles (durvis W)', Math.abs(s.x - 72.2) < 0.3 && s.feet === 0, `(${f2(s.x)}, ${f2(s.z)})`);
  // galda futbols un spēlētāji
  const amb = await H(() => {
    const a = window.hangar.ambient;
    const pl = a.actors.filter((q) => q.kind === 'foosball');
    return pl.map((q) => ({ id: q.id, x: q.x, z: q.z, yaw: q.h.root.rotation.y, visible: q.h.root.visible }));
  });
  check('KA: divi galda futbola spēlētāji', amb.length === 2, amb.map((q) => `${q.id} (${f2(q.x)}, ${f2(q.z)})`).join(', '));
  check('KA: spēlētāji viens pret otru (skatās pretēji)', amb.length === 2 && Math.abs(Math.abs(amb[0].yaw - amb[1].yaw) - Math.PI) < 0.05 && amb[0].z < 2.7 && amb[1].z > 2.7);
  // animācija: rokas un stieņi kustas laikā
  const sample = () => H(() => {
    const a = window.hangar.ambient;
    const pl = a.actors.filter((q) => q.kind === 'foosball');
    const rods = a.scene.getObjectByName('TF-KA-rods');
    return { arms: pl.map((q) => [q.h.leftArm.rotation.x, q.h.rightArm.rotation.x]), rods: rods ? rods.children.map((r) => [r.position.z, r.rotation.z]) : null, vis: pl.map((q) => q.h.root.visible) };
  });
  const a1 = await sample();
  await sleep(450);
  const a2 = await sample();
  await sleep(2600);
  const a3 = await sample();
  const armMoved = a1.arms.every((arm, i) => Math.abs(arm[0] - a2.arms[i][0]) + Math.abs(arm[1] - a2.arms[i][1]) > 0.02);
  const rodMoved = a1.rods && a1.rods.some((r, i) => Math.abs(r[0] - a2.rods[i][0]) > 0.005 || Math.abs(r[1] - a3.rods[i][1]) > 0.05);
  check('KA: spēlētāji kustina rokas (cilpa)', armMoved && a1.vis.every(Boolean));
  check('KA: stieņi kustas (slīd / griežas)', !!rodMoved, a1.rods ? `${a1.rods.length} stieņi` : 'stieņu grupa nav atrasta');
  // skats uz galdu
  await tp(73.4, 5.2);
  await view(Math.atan2(-(76.35 - 73.4), -(2.7 - 5.2)), 0.12, 4.2);
  await shot('ka-galda-futbols');
  await view(Math.atan2(-(76.35 - 73.4), -(2.7 - 5.2)) + 0.9, 0.35, 6.5);
  await shot('ka-kapnes-kopskats');

  // apiet galdu: ziemeļu puse (aiz spēlētāja), austrumu gals zem kāpnēm, dienvidu puse, rietumu gals
  await tp(72.2, 6.75);
  let d = await drive(74.6, 0.8);
  d = d.reached ? await drive(76.35, 0.8) : d;
  check('KA: galda ziemeļu puse sasniedzama', d.reached, `(${f2(d.s.x)}, ${f2(d.s.z)})`);
  d = await drive(77.6, 1.0);
  d = d.reached ? await drive(77.6, 2.7) : d;
  check('KA: galda austrumu gals zem kāpnēm (stāvus)', d.reached && !d.s.crouch, `(${f2(d.s.x)}, ${f2(d.s.z)}), brīvs virs galvas`);
  await shot('ka-zem-kapnem-austrumu-gals');
  d = await drive(77.6, 4.3);
  d = d.reached ? await drive(76.35, 4.3) : d;
  check('KA: galda dienvidu puse sasniedzama', d.reached, `(${f2(d.s.x)}, ${f2(d.s.z)})`);
  d = await drive(75.0, 4.3);
  d = d.reached ? await drive(75.0, 2.7) : d;
  check('KA: galda rietumu gals', d.reached, `(${f2(d.s.x)}, ${f2(d.s.z)})`);

  // tupus zem zemākajiem pakāpieniem (austrumos no galda), stāvus tur nevar
  await tp(77.6, 2.7);
  d = await drive(79.0, 2.7);
  check('KA: stāvus zem kāpnēm līdz brīvajam augstumam 1,8 m', d.stuck || !d.reached || d.s.x < 79.3, `apstājās x ${f2(d.s.x)}`);
  const standStop = d.s.x;
  d = await drive(79.8, 2.7, { crouch: true });
  check('KA: tupus var palīst zemāk zem kāpnēm', d.reached && d.s.x > standStop + 0.3, `tupus līdz x ${f2(d.s.x)} (stāvus ${f2(standStop)})`);
  await page.keyboard.down('KeyC'); await sleep(300); await page.keyboard.up('KeyC'); await sleep(400);
  s = await st();
  check('KA: zem zemajiem pakāpieniem nevar piecelties', s.crouch === true, `crouch ${s.crouch}, augstums ${s.height}`);
  await view(-Math.PI / 2, 0.1, 3.5);
  await shot('ka-tupus-zem-kapnem');
  d = await drive(77.4, 2.7, { crouch: true });
  await sleep(400);
  s = await st();
  check('KA: izlien atpakaļ un pieceļas', d.reached && s.crouch === false, `(${f2(s.x)}), crouch ${s.crouch}`);

  // lēcieni un tupus gar kāpņu dienvidu malu (bez iestrēgšanas)
  await tp(80.0, 4.3);
  d = await drive(75.3, 4.3, { jump: true });
  check('KA: lecot gar kāpnēm S2b (uz rietumiem)', d.reached && !d.stuck, `(${f2(d.s.x)}, ${f2(d.s.z)})`);
  d = await drive(80.0, 4.3, { crouch: true });
  check('KA: tupus gar kāpnēm atpakaļ', d.reached && !d.stuck, `(${f2(d.s.x)}, ${f2(d.s.z)})`);
  d = await drive(75.3, 4.3);
  check('KA: ejot gar kāpnēm', d.reached && !d.stuck);
  // lēciens zem kāpnēm (galva atduras), tad aiziet
  await tp(78.9, 2.7);
  await page.keyboard.press('Space');
  let maxFeet = 0;
  for (let i = 0; i < 12; i++) { s = await st(); maxFeet = Math.max(maxFeet, s.feet); await sleep(60); }
  await sleep(500);
  s = await st();
  check('KA: lēciens zem kāpnēm – galva atduras, nokrīt uz grīdas', s.feet === 0 && s.grounded && maxFeet < 0.6, `max kājas ${f2(maxFeet)} m`);
  d = await drive(77.0, 4.4);
  check('KA: pēc lēciena zem kāpnēm var aiziet', d.reached);

  // ceļš uz kāpnēm un augšā: durvis W → S2a apakša → laukums → S2b → 2. stāvs; durvis S brīvas
  await tp(72.2, 6.75);
  d = await drive(81.5, 7.3);
  check('KA: no durvīm līdz kāpņu S2a apakšai brīvi', d.reached && !d.stuck, `(${f2(d.s.x)}, ${f2(d.s.z)})`);
  d = await drive(81.5, 2.6);
  check('KA: pa S2a uz starplaukumu (1,44 m)', d.reached && Math.abs(d.s.feet - 1.44) < 0.05, `kājas ${f2(d.s.feet)}`);
  d = await drive(74.6, 2.7);
  check('KA: pa S2b uz 2. stāvu (4,5 m)', d.reached && Math.abs(d.s.feet - 4.5) < 0.05, `kājas ${f2(d.s.feet)}`);
  d = await drive(81.5, 2.6);
  d = d.reached ? await drive(81.5, 7.3) : d;
  check('KA: atpakaļ lejā līdz grīdai', d.reached && d.s.feet === 0, `kājas ${f2(d.s.feet)}`);
  d = await drive(79.5, 9.0);
  check('KA: durvis S (uz WC) brīvas', d.reached, `(${f2(d.s.x)}, ${f2(d.s.z)})`);
  d = await drive(72.0, 6.75);
  check('KA: atpakaļ līdz durvīm W', d.reached);
}

// ------------------------------------------------------------------------------------------ astes doki
if (ONLY.includes('tail')) {
  for (const [ac, zc] of [['A', 25], ['C', 85.4]]) {
    console.log(`\n== ${ac} astes doks (Bay ${ac === 'A' ? 1 : 2}) ==`);
    const plat = (await H(() => window.hangar.structures())).find((q) => q.id === `APU-${ac}`);
    check(`${ac}: APU platforma ir`, !!plat, plat ? `(${f2(plat.x)}, ${f2(plat.z)}), klājs ${plat.deckH} m` : '');
    // no K1 ejas pie kāpnēm un pa tām uz klāja
    await tp(68.4, zc + 3.6);
    let d = await drive(66.1, zc + 3.2);
    check(`${ac}: no K1 ejas līdz platformas kāpnēm`, d.reached && !d.stuck, `(${f2(d.s.x)}, ${f2(d.s.z)})`);
    d = await drive(66.1, zc, { r: 0.2 });
    check(`${ac}: pa kāpnēm uz klāja (0,85 m)`, d.reached && Math.abs(d.s.feet - 0.85) < 0.03, `kājas ${f2(d.s.feet)}, z ${f2(d.s.z)}`);
    // klāja priekšā marga: ejot uz ziemeļiem (pa priekšu), paliek uz klāja
    d = await drive(66.1, zc - 1.5, { secs: 3 });
    check(`${ac}: klāja priekšējā marga notur`, Math.abs(d.s.feet - 0.85) < 0.03 && d.s.z > zc - 0.6, `z ${f2(d.s.z)}, kājas ${f2(d.s.feet)}`);
    d = await drive(66.1, zc, { r: 0.15 });
    await view(Math.PI / 2 + 0.5, 0.05, 3.2);
    await shot(`${ac}-apu-platforma-klajs`);
    // klājā zem APU: austrumos / rietumos, stāvus; lēciens – galva pret astes konusu, paliek uz klāja
    d = await drive(66.45, zc, { r: 0.12 });
    check(`${ac}: klājā līdz astes galam (APU)`, d.reached && Math.abs(d.s.feet - 0.85) < 0.03, `x ${f2(d.s.x)}`);
    d = await drive(65.9, zc, { r: 0.12 });
    check(`${ac}: klājā uz rietumiem zem konusa`, d.reached && !d.s.crouch, `x ${f2(d.s.x)}`);
    await page.keyboard.press('Space');
    let maxFeet = 0;
    let s;
    for (let i = 0; i < 12; i++) { s = await st(); maxFeet = Math.max(maxFeet, s.feet); await sleep(60); }
    await sleep(500);
    s = await st();
    check(`${ac}: lēciens uz klāja – galva atduras pret asti, paliek uz klāja`, Math.abs(s.feet - 0.85) < 0.03 && maxFeet < 0.85 + 0.25, `max kājas ${f2(maxFeet)}`);
    await shot(`${ac}-apu-zem-astes`);
    // nokāpj pa kāpnēm
    d = await drive(66.1, zc + 3.4, { jump: true });
    check(`${ac}: nokāpj lejā (arī lecot)`, d.reached && d.s.feet === 0, `kājas ${f2(d.s.feet)}`);
    // zem astes: šķērsām un gareniski
    await tp(64.5, zc - 4.6);
    d = await drive(64.5, zc + 4.6, { jump: true });
    check(`${ac}: zem astes konusa šķērsām (lecot) – bez neredzamas sienas`, d.reached && !d.stuck, `(${f2(d.s.x)}, ${f2(d.s.z)})`);
    await tp(62.6, zc - 1.2);
    d = await drive(68.4, zc - 1.2);
    check(`${ac}: zem astes gareniski līdz K1 ejai`, d.reached && !d.stuck, `(${f2(d.s.x)}, ${f2(d.s.z)})`);
    // aste cieta: zem fizelāžas stāvus neiet
    await tp(57.5, zc + 3.0);
    d = await drive(57.5, zc, { secs: 6 });
    check(`${ac}: fizelāža cieta (zem tās stāvus neiet)`, !d.reached && Math.abs(d.s.z - zc) > 1.5, `apstājās z ${f2(d.s.z)}`);
    // autopilots (spēles BFS) no sākuma punkta līdz klājam
    await tp(50, 106);
    const n = await H(([x, z]) => { const p = window.hangar.pathTo(x, z, 0, 0.3, 0.85); if (p) window.hangar.startAutopilot(p); return p ? p.length : 0; }, [66.1, zc]);
    let ap = null;
    await page.keyboard.down('KeyW'); // autopilots groza kameru, kustība – ar W (kā playtest-v11/v12)
    for (let i = 0; i < 400; i++) { ap = await H(() => window.hangar.autopilotState()); if (!ap || ap.arrived) break; await sleep(200); }
    await page.keyboard.up('KeyW');
    await sleep(500);
    s = await st();
    await H(() => window.hangar.stopAutopilot());
    check(`${ac}: autopilots no sākuma punkta līdz APU klājam`, n > 0 && Math.abs(s.feet - 0.85) < 0.05 && Math.abs(s.z - zc) < 0.6, `ceļš ${n} punkti, beigās (${f2(s.x)}, ${f2(s.z)}, ${f2(s.feet)})`);
    await view(-Math.PI / 2 - 0.6, 0.25, 9);
    await shot(`${ac}-aste-kopskats`);
  }
}

check('pārlūkā nav JS kļūdu', errors.length === 0, errors.slice(0, 3).join(' | '));
fs.writeFileSync(path.join(OUT, 'rezultati.json'), JSON.stringify({ version: info.version, hash: info.hash, results, errors }, null, 2));
const fails = results.filter((r) => !r.ok);
console.log(`\n${results.length - fails.length}/${results.length} OK${fails.length ? ` – neizdevās: ${fails.map((f) => f.name).join('; ')}` : ''}`);
await browser.close();
process.exit(fails.length ? 1 : 0);
