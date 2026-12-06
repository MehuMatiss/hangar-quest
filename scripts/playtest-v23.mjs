// v23 pārlūka izspēle (Edge, Playwright): Mechanics room 32 ekrāni (+ kara filma 32b), biroja ekrāni (Bay 2 office),
// 33c jumts no mezanīna un no iekšpuses, abi Checkrunners (pieeja, saruna, kustība sarunas laikā), inspektors South lobby
// (detaļa → kaudze), brauciens ar roklu RJ-1 (uzkāpšana, ātrums pret skriešanu, stūrēšana, atsitiens pret sienu, nokāpšana).
// Palaišana: node scripts/playtest-v23.mjs  (serverim jāstrādā: npm start → http://localhost:5173/)
import { chromium } from 'file:///C:/Users/bauma/OneDrive/Desktop/AircraftMechanic/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
const OUT = process.env.PLAYTEST_OUT || path.join(ROOT, '..', 'playtest-v23');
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
const amb = () => H(() => window.hangar.ambient.snapshot());

async function load(q = '', lang = 'en') {
  await page.goto(BASE + (q || '?') + `&lang=${lang}&v23=` + Date.now());
  await page.waitForFunction(() => window.hangar && window.hangar.layoutInfo, null, { timeout: 180000 });
  await sleep(1500);
  await H(() => { document.getElementById('overlay')?.classList.add('hidden'); });
  await H((l) => window.hangar.i18n.setLanguage(l), lang);
  await sleep(300);
}
async function tp(x, z, lv = 0) { await H(([x, z, lv]) => window.hangar.teleport(x, z, lv), [x, z, lv]); await sleep(400); }
async function shot(name) { await sleep(500); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); }
const look = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z));
async function view(yaw, pitch, dist, fp = false) { await H(([y, p, d, fp]) => { window.hangar.cam.firstPerson = fp; window.hangar.setCamera(y, p, d); }, [yaw, pitch, dist, fp]); await sleep(700); }
async function press(code, ms = 80) { await page.keyboard.down(code); await sleep(ms); await page.keyboard.up(code); await sleep(250); }
async function waitFor(fn, arg, secs = 10, step = 150) {
  const t0 = Date.now();
  while (Date.now() - t0 < secs * 1000) { if (await H(fn, arg)) return true; await sleep(step); }
  return false;
}
async function walkPath(x, z, level, r = 0.35, secs = 60) {
  const p = await H(([x, z, level, r]) => window.hangar.pathTo(x, z, level, r), [x, z, level, r]);
  if (!p) return { ok: false, why: 'nav ceļa' };
  await H((q) => window.hangar.startAutopilot(q), p);
  await page.keyboard.down('KeyW');
  const ok = await waitFor(() => window.hangar.autopilotState()?.arrived, null, secs, 150);
  await page.keyboard.up('KeyW');
  await H(() => window.hangar.stopAutopilot());
  await sleep(250);
  return { ok, n: p.length };
}
async function faceDir(tx, tz, pitch = 0.15) {
  await H(([tx, tz, pitch]) => { const h = window.hangar; const p = h.player; h.cam.firstPerson = false; h.cam.yaw = Math.atan2(-(tx - p.x), -(tz - p.z)); h.cam.pitch = pitch; }, [tx, tz, pitch]);
  await sleep(200);
}
/** Kadri sekundē pašreizējā skatā (requestAnimationFrame, ms ilgumā). */
async function fps(ms = 2500) {
  return H((ms) => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < ms) requestAnimationFrame(f); else res({ fps: +(n * 1000 / (performance.now() - t0)).toFixed(1), calls: window.hangar.renderer.info.render.calls }); }; requestAnimationFrame(f); }), ms);
}
/** Vidējās pikseļu krāsas starpība starp diviem ekrānuzņēmumiem apgabalā (vai ekrāns mainās). */
async function regionDiff(a, b) {
  return H(async ([a, b]) => {
    const img = async (src) => { const i = new Image(); i.src = src; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; };
    const A = await img(a); const B = await img(b);
    let d = 0; for (let i = 0; i < A.length; i += 4) d += Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]);
    return d / (A.length / 4) / 3;
  }, [a, b]);
}
const clip = async (rect) => `data:image/png;base64,${(await page.screenshot({ clip: rect })).toString('base64')}`;

await load('?fresh=1');
await H(() => localStorage.clear());
await load('?fresh=1');
const info = await H(() => window.hangar.layoutInfo());
console.log('plānojums', info.version, info.hash);
check('ielādēts v23 plānojums', /^H04-v23-/.test(info.version), info.version);

// ------------------------------------------------------------------ 1. Mechanics room 32 + biroja ekrāni
if (want('screens')) {
  const meshes = await H(() => { const out = {}; window.hangar.scene.traverse((o) => { if (o.userData?.screen) out[o.userData.screen] = (out[o.userData.screen] || 0) + 1; }); return out; });
  console.log('ekrānu tīkli', JSON.stringify(meshes));
  for (const k of ['war', 'food', 'amm:0', 'amm:2', 'email', 'sheet', 'solitaire', 'match3']) check(`ekrāns ${k} ainā`, meshes[k] > 0, `${meshes[k] || 0}`);
  // 32: skats uz rietumu sienas darbstacijām
  await tp(52.7, -4.4);
  await view(look(52.7, -4.4, 50.5, -4.4), 0.05, 2.4);
  await shot('01-32-darbstacijas');
  // pirmā persona pie AMM un ēdiena ekrāna
  await tp(52.1, -4.5);
  await view(look(52.1, -4.5, 50.3, -4.5), 0.18, 1, true);
  await shot('01-32-food-ekrans');
  await tp(52.1, -6.25);
  await view(look(52.1, -6.25, 50.3, -6.25), 0.18, 1, true);
  await shot('01-32-amm-ekrans');
  // 32b – aiz stūra: mehāniķis pie kara filmas
  await tp(54.0, -6.55);
  await view(look(54.0, -6.55, 55.95, -5.4), 0.1, 1, true);
  const before = await H(() => window.hangar.screens());
  const a = await H(() => window.hangar.screenCanvas('war'));
  await shot('01-32b-kara-filma-a');
  await sleep(1300);
  const b = await H(() => window.hangar.screenCanvas('war'));
  await shot('01-32b-kara-filma-b');
  const after = await H(() => window.hangar.screens());
  const diff = await regionDiff(a, b);
  check('kara filma animējas (kadri pieaug, attēls mainās)', after.war?.frames > (before.war?.frames || 0) && diff > 1, `kadri ${before.war?.frames}→${after.war?.frames}, vidējā starpība ${f2(diff)}`);
  const watch = (await amb()).actors.find((q) => q.kind === 'watch');
  check('32b: sēdošs mehāniķis skatās filmu', watch?.visible && watch.id === 'DK-32B-1-sitter', JSON.stringify(watch));
  const jolted = await waitFor(() => (window.hangar.ambient.snapshot().actors.find((q) => q.kind === 'watch')?.jolt || 0) > 0.3, null, 14, 100);
  check('mehāniķis saraujas sprādzienā', jolted);
  await view(look(53.9, -5.6, 56.0, -5.4) + 0.5, 0.25, 2.6);
  await shot('01-32b-mehaniķis-3p');
  // FPS: pie animētajiem ekrāniem un ārpus to rādiusa (ekrāni neatjaunojas)
  // tajā pašā vietā un skatā: ekrāni atjaunojas / neatjaunojas
  // pamīšus 3 × ieslēgts / izslēgts (pa 3 s), salīdzina mediānas – bezgalvas pārlūka FPS svārstās
  const on = []; const off = [];
  for (let i = 0; i < 3; i++) {
    await H(() => window.hangar.screenUpdates(true)); await sleep(300); on.push((await fps(3000)).fps);
    await H(() => window.hangar.screenUpdates(false)); await sleep(300); off.push((await fps(3000)).fps);
  }
  await H(() => window.hangar.screenUpdates(true));
  const med = (v) => [...v].sort((x, y) => x - y)[1];
  check('FPS: animētie ekrāni gandrīz neietekmē (≤ 10 %)', med(on) >= med(off) * 0.9, `ar atjaunināšanu ${on.join('/')} (mediāna ${med(on)}) k/s, bez ${off.join('/')} (mediāna ${med(off)}) k/s`);
  await tp(52.7, 30);
  const s0 = await H(() => window.hangar.screens());
  await sleep(1200);
  const s1 = await H(() => window.hangar.screens());
  check('tālumā animētie ekrāni netiek pārzīmēti', s1.war.frames === s0.war.frames, `kadri ${s0.war.frames}→${s1.war.frames}`);
  // Bay 2 office (15) – e-pasts, izklājlapa, pasjanss, „trīs rindā”
  const office = await H(() => window.hangar.layout.equipment.filter((e) => e.zone === '15' && e.type === 'desk').map((e) => `${e.id}:${e.screen}`));
  console.log('Bay 2 office ekrāni', office.join(' '));
  await tp(77.0, 80.5);
  await view(look(77.0, 80.5, 77.0, 73), 0.3, 3.2);
  await shot('02-bay2-office-ekrani-ziemeli');
  await tp(78.6, 77.0);
  await view(look(78.6, 77.0, 78.6, 74.6), 0.2, 1, true);
  await shot('02-bay2-office-ekrans-1p');
  await tp(80.0, 80.4);
  await view(look(80.0, 80.4, 81.7, 82.4), 0.2, 1, true);
  await shot('02-bay2-office-ekrans-dienvidi');
  await tp(75.5, 80.4);
  await view(look(75.5, 80.4, 75.5, 82.4), 0.2, 1, true);
  const m0 = await H(() => window.hangar.screens());
  await sleep(2200);
  const m1 = await H(() => window.hangar.screens());
  await shot('02-bay2-office-match3');
  check('„trīs rindā” spēle ik pa brīdim maina stāvokli', m1.match3?.frames > (m0.match3?.frames || 0), `soļi ${m0.match3?.frames}→${m1.match3?.frames}, punkti ${m1.match3?.score}`);
}

// ------------------------------------------------------------------ 2. 33c jumts
if (want('roof')) {
  await tp(63.2, 2.2, 1);
  const s = await st();
  check('mezanīnā pie 33c', Math.abs(s.feet - 4.5) < 0.05, `kājas ${f2(s.feet)}`);
  await view(look(63.2, 2.2, 57, 1.2), 0.55, 4.5);
  await shot('03-33c-jumts-no-mezanina');
  await view(look(63.2, 2.2, 57, 1.2), 0.25, 1, true);
  await shot('03-33c-jumts-no-mezanina-1p');
  await tp(61.6, 2.0, 1);
  await view(look(61.6, 2.0, 57, 1.2), 0.75, 1, true);
  await shot('03-33c-jumts-lejup-1p');
  // ej uz rietumiem pret margu – paliek galerijā
  await faceDir(55, 2.2, 0.2);
  await page.keyboard.down('KeyW'); await sleep(1500); await page.keyboard.up('KeyW'); await sleep(300);
  let p = await st();
  check('no mezanīna uz jumta neuzkāpj (marga)', p.x > 61 && Math.abs(p.feet - 4.5) < 0.05, `x ${f2(p.x)}, kājas ${f2(p.feet)}`);
  // lēciens pret margu
  await page.keyboard.down('KeyW'); await press('Space'); await sleep(900); await page.keyboard.up('KeyW'); await sleep(400);
  p = await st();
  check('lecot pāri margai netiek', p.x > 61 && Math.abs(p.feet - 4.5) < 0.05, `x ${f2(p.x)}, kājas ${f2(p.feet)}`);
  // no iekšpuses: griesti; lēciens neiziet cauri
  await tp(58, 1.2, 0);
  await view(look(58, 1.2, 58, -2), -0.9, 1, true);
  await shot('03-33c-griesti-no-iekspuses');
  let maxFeet = 0;
  await page.keyboard.down('Space'); await sleep(60); await page.keyboard.up('Space');
  for (let i = 0; i < 12; i++) { const q = await st(); maxFeet = Math.max(maxFeet, q.feet); await sleep(60); }
  await sleep(600);
  p = await st();
  check('33c iekšpusē lēciens zem griestiem, atpakaļ uz grīdas', maxFeet + 1.8 < 4.2 && Math.abs(p.feet) < 0.05, `maks. kājas ${f2(maxFeet)} (galva ${f2(maxFeet + 1.8)} < 4,2), tagad ${f2(p.feet)}`);
  const top = await H(() => ({ ground: window.hangar.physics.groundAt(58, 1.2, 4.5), roof: window.hangar.model.solids.filter((b) => b.kind === 'roof').map((b) => [b.x0, b.x1, b.z0, b.z1, b.y0, b.y1]) }));
  check('jumta sadursme (augša 4,5 m, apakša 4,2 m)', top.ground === 4.5 && top.roof.length === 1, JSON.stringify(top));
}

// ------------------------------------------------------------------ 3. Checkrunners un asistentes
if (want('checkrunners')) {
  const crs = [
    { id: 'CR-BAY1', start: [53.0, 1.15], cam: [58, -2] },
    { id: 'CR-BAY2', start: [70.2, 77.4], cam: [78.6, 78.5] },
  ];
  for (const c of crs) {
    const spot = await H((id) => { const e = window.hangar.layout.equipment.find((q) => q.npc?.id === id); const a = ((e.rot || 0) * Math.PI) / 180; const v = -e.d / 2 - 0.55; return { x: e.x + Math.sin(a) * v, z: e.z + Math.cos(a) * v }; }, c.id);
    await tp(...c.start);
    const w = await walkPath(spot.x, spot.z, 0, 0.35);
    const pr = await prompt();
    check(`${c.id}: aiziet līdz Checkrunner (ceļš brīvs)`, w.ok && /Talk|Runāt|Räägi/i.test(pr), `ceļš ${w.n} punkti, uzvedne „${pr}”`);
    const helpers = (await amb()).actors.filter((q) => ['type', 'folder', 'sort'].includes(q.kind) && Math.hypot(q.x - spot.x, q.z - spot.z) < 9);
    check(`${c.id}: divas asistentes darbā`, helpers.length === 2 && helpers.every((q) => q.visible), helpers.map((q) => `${q.id} ${q.kind}`).join(', '));
    await view(look(spot.x, spot.z, c.cam[0], c.cam[1]) + Math.PI, 0.35, 4.2);
    await shot(`04-${c.id}-birojs`);
    await press('KeyE');
    const d = await st();
    check(`${c.id}: saruna atveras (jautājumi / darbi)`, d.dialog && (d.dialog.id?.choices?.length ?? 0) > 0, `${d.dialog?.line?.text} | izvēles: ${d.dialog?.id?.choices?.map((q) => q.say).join(', ')}`);
    await shot(`04-${c.id}-saruna`);
    // kustība sarunas laikā (neliels solis – paliek sarunas attālumā)
    const p0 = await st();
    // kamera aiz muguras, skatās uz Checkrunner; S – atkāpjas ~1 m atpakaļ telpā (sarunas attālums 4,5 m)
    await faceDir(spot.x + (spot.x - c.start[0]) * 0.01 + Math.sin(p0.yaw) * -1, spot.z + Math.cos(p0.yaw) * -1);
    await page.keyboard.down('KeyS'); await sleep(300); await page.keyboard.up('KeyS'); await sleep(400);
    const p1 = await st();
    check(`${c.id}: sarunas laikā var kustēties`, Math.hypot(p1.x - p0.x, p1.z - p0.z) > 0.2 && p1.dialog, `pārvietojās ${f2(Math.hypot(p1.x - p0.x, p1.z - p0.z))} m, dialogs ${p1.dialog ? 'atvērts' : 'aizvērts'}`);
    for (let i = 0; i < 5 && !(await st()).dialog?.choosing; i++) await press('KeyE');
    const ch = await st();
    await shot(`04-${c.id}-izveles`);
    await press('Digit1');
    await sleep(400);
    const p2 = await st();
    check(`${c.id}: jautājums „${ch.dialog?.options?.[0]}” → atbilde`, ch.dialog?.choosing && p2.dialog?.line?.text, `„${p2.dialog?.line?.text}”`);
    for (let i = 0; i < 8 && (await st()).dialog; i++) await press('KeyE');
    await H(() => window.hangar.dialog.abort?.());
  }
  // kvesta uzsākšana pie Checkrunner (ievadkvesti atzīmēti kā izpildīti – svaigā spēlē darbi ir slēgti līdz tiem)
  for (const c of crs) {
    await H(() => { const r = window.hangar.runner; for (const id of ['intro-pete', 'intro-toolstore', 'intro-danny']) if (!r.completed.includes(id)) r.completed.push(id); r.active = null; r.step = null; });
    const spot = await H((id) => { const e = window.hangar.layout.equipment.find((q) => q.npc?.id === id); const a = ((e.rot || 0) * Math.PI) / 180; const v = -e.d / 2 - 0.55; return { x: e.x + Math.sin(a) * v, z: e.z + Math.cos(a) * v }; }, c.id);
    await tp(spot.x, spot.z);
    await sleep(300);
    await press('KeyE');
    for (let i = 0; i < 5 && !(await st()).dialog?.choosing; i++) await press('KeyE');
    await press('Digit1');
    const offer = (await st()).dialog?.line?.text;
    for (let i = 0; i < 8 && (await st()).dialog; i++) await press('KeyE');
    const q = await st();
    check(`${c.id}: darbs piedāvāts un kvests sākts`, !!q.quest && !q.quest.startsWith('intro'), `„${offer}” → aktīvais kvests ${q.quest}`);
    await shot(`04-${c.id}-kvests`);
  }
  // asistentu kustība (pāris sekundes vēlāk – mainās stāvoklis)
  const a0 = (await amb()).actors.filter((q) => ['type', 'folder', 'sort'].includes(q.kind));
  await tp(78.6, 77.0);
  await sleep(6000);
  const a1 = (await amb()).actors.filter((q) => ['sort'].includes(q.kind));
  const s0 = a0.find((q) => q.kind === 'sort');
  check('Bay 2 asistente šķiro lapas', a1[0]?.sorted > (s0?.sorted ?? 0), `sašķirotas ${s0?.sorted} → ${a1[0]?.sorted}`);
  await view(look(78.6, 77.0, 77.0, 78.5), 0.25, 2.2);
  await shot('04-bay2-asistente-skiro');
  await tp(60.0, -4.0);
  await sleep(4500);
  const fo = (await amb()).actors.find((q) => q.kind === 'folder');
  check('Bay 1 asistente pāršķir mapi', fo?.visible && fo.pages >= 1, `lapas ${fo?.pages}`);
  await view(look(60.0, -4.0, 60.65, -6.1), 0.2, 2.0);
  await shot('04-bay1-asistente-mape');
  await view(look(60.0, -4.0, 61.4, -2.2), 0.2, 2.0);
  await shot('04-bay1-asistente-dators');
}

// ------------------------------------------------------------------ 4. inspektors
if (want('inspector')) {
  await tp(11.2, 118.6);
  await view(look(11.2, 118.6, 11.2, 123), 0.35, 3.0);
  const i0 = (await amb()).inspector;
  check('inspektors redzams', i0?.visible, JSON.stringify(i0));
  // gaida, līdz detaļa lido, nofotografē; tad līdz nonāk kaudzē
  const flying = await waitFor(() => window.hangar.ambient.snapshot().inspector.flying > 0, null, 15, 40);
  await page.screenshot({ path: path.join(OUT, '05-inspektors-metiens.png') });
  await sleep(900);
  const i1 = (await amb()).inspector;
  const last = i1.log[i1.log.length - 1];
  check('inspektors paņem detaļu, apskata un iemet kaudzē', flying && i1.log.length > i0.log.length && (i1.piles.S + i1.piles.U) > (i0.piles.S + i0.piles.U), `pēdējā: #${last?.part} → ${last?.verdict === 'S' ? 'Serviceable' : 'Unserviceable'}; kaudzēs S ${i1.piles.S}, U ${i1.piles.U}; paplātē ${i1.remaining}`);
  await shot('05-inspektors-pec');
  // apskate pie acīm
  await waitFor(() => window.hangar.ambient.snapshot().inspector.phase === 'look', null, 12, 60);
  await view(look(11.2, 118.6, 11.2, 123) + 0.6, 0.2, 2.2);
  await shot('05-inspektors-apskata');
  // gaida, līdz abas kaudzes saņēmušas detaļu
  const both = await waitFor(() => { const s = window.hangar.ambient.snapshot().inspector; return s.sorted.S > 0 && s.sorted.U > 0; }, null, 40, 200);
  const i2 = (await amb()).inspector;
  check('abas kaudzes izmantotas (Serviceable un Unserviceable)', both, JSON.stringify(i2.sorted));
  await view(look(11.2, 118.6, 11.2, 123), 0.45, 4.5);
  await shot('05-lobby-kopskats');
  // ieeja un caurbraukšana
  await tp(13.6, 108.8);
  const e1 = await walkPath(22.6, 116.65, 0, 0.4);
  await tp(13.6, 108.8);
  const e2 = await walkPath(4.8, 119.55, 0, 0.4);
  check('lobby: no zāles līdz 21. un 23. telpai brīvs ceļš', e1.ok && e2.ok, `21: ${e1.ok}, 23: ${e2.ok}`);
}

// ------------------------------------------------------------------ 5. rokla
if (want('rokla')) {
  const jack = await H(() => window.hangar.lifterState().find((q) => q.id === 'RJ-1'));
  check('rokla RJ-1 uz zāles grīdas', jack && jack.x > 0 && jack.x < 71 && jack.z > 0 && jack.z < 110, JSON.stringify(jack));
  // pieiet pie roktura
  await tp(47.4, 103.7);
  await faceDir(46, 103.7);
  await waitFor(() => /hop on/i.test(window.hangar.prompt()), null, 4, 100);
  const pr = await prompt();
  check('uzvedne pie roklas', /hop on/i.test(pr), pr);
  await view(look(47.4, 103.7, 46, 103.7) + 0.9, 0.3, 3.2);
  await shot('06-rokla-pirms');
  await press('KeyG');
  let s = await st();
  check('uzkāpj (G)', s.held === 'RJ-1', `held ${s.held}, uzvedne „${await prompt()}”`);
  const yawFace = s.yaw;
  const j1 = await H(() => window.hangar.lifterState().find((q) => q.id === 'RJ-1'));
  // seja pret rokturi: rokturis ir −v galā (lokāli), braucējs skatās uz to
  const handle = { x: j1.x - Math.sin(j1.angle) * 0.85, z: j1.z - Math.cos(j1.angle) * 0.85 };
  const fwd = { x: -Math.sin(yawFace), z: -Math.cos(yawFace) };
  check('braucējs skatās pret rokturi', fwd.x * (handle.x - s.x) + fwd.z * (handle.z - s.z) > 0, `yaw ${f2(yawFace)}`);
  // ātruma mērījumam – uz rietumiem pa dienvidu šķērseju (z 103,7) brīvs posms līdz x 70; sāk no x 30
  await H(() => { const h = window.hangar; const it = h.lifters.byId.get('RJ-1'); it.x = 30; it.vel = 0; h.movables.sync(it); });
  await view(yawFace + Math.PI * 0.75, 0.25, 4);
  await page.keyboard.down('KeyW');
  await sleep(700);
  await shot('06-rokla-atgruziens');
  const k = await H(() => window.hangar.lastRide());
  await waitFor(() => (window.hangar.lastRide()?.speed || 0) > 10.5, null, 6, 50);
  const r1 = await H(() => window.hangar.lastRide());
  // izmērītais ātrums pēc spēles pulksteņa (pozīcija un spēles laiks vienā kadrā)
  const m0 = await H(() => ({ x: window.hangar.player.x, t: window.hangar.elapsed?.() ?? performance.now() / 1000 }));
  await sleep(400);
  const m1 = await H(() => ({ x: window.hangar.player.x, t: window.hangar.elapsed?.() ?? performance.now() / 1000 }));
  await page.keyboard.up('KeyW');
  const measured = Math.abs(m1.x - m0.x) / (m1.t - m0.t);
  // skriešana tajā pašā vietā (Shift + W), tas pats mērījums
  await H(() => window.hangar.lifters.byId.get('RJ-1').vel = 0);
  await press('KeyG');
  const rp = await st();
  await faceDir(rp.x + 10, rp.z);
  await page.keyboard.down('ShiftLeft'); await page.keyboard.down('KeyW'); await sleep(900);
  const n0 = await H(() => ({ x: window.hangar.player.x, t: window.hangar.elapsed?.() ?? performance.now() / 1000 }));
  await sleep(400);
  const n1 = await H(() => ({ x: window.hangar.player.x, t: window.hangar.elapsed?.() ?? performance.now() / 1000 }));
  await page.keyboard.up('KeyW'); await page.keyboard.up('ShiftLeft');
  const runMeasured = Math.abs(n1.x - n0.x) / (n1.t - n0.t);
  // atpakaļ uz roklas
  await H(() => { const h = window.hangar; const it = h.lifters.byId.get('RJ-1'); it.x = 40; it.z = 103.7; it.angle = (270 * Math.PI) / 180; h.movables.sync(it); });
  await tp(41.4, 103.7);
  await press('KeyG');
  const run = await H(() => window.hangar.PLAYER.run);
  check('atgrūžas ar kāju (kick)', k?.kicking, JSON.stringify(k));
  check('rokla ātrāka nekā skriešana', r1.speed > run && measured > runMeasured * 1.2, `rokla ${f2(r1.speed)} m/s (izmērīts ${f2(measured)} m/s), skriešana ${run} m/s (izmērīts ${f2(runMeasured)} m/s)`);
  await shot('06-rokla-atrumā');
  // stūrēšana
  const a0 = (await H(() => window.hangar.lifterState().find((q) => q.id === 'RJ-1'))).angle;
  await page.keyboard.down('KeyW'); await page.keyboard.down('KeyA'); await sleep(400); await page.keyboard.up('KeyA');
  const aMid = (await H(() => window.hangar.lifterState().find((q) => q.id === 'RJ-1'))).angle;
  await shot('06-rokla-sture');
  await page.keyboard.down('KeyD'); await sleep(400); await page.keyboard.up('KeyD'); await page.keyboard.up('KeyW');
  const a1 = (await H(() => window.hangar.lifterState().find((q) => q.id === 'RJ-1'))).angle;
  check('stūrē (A/D)', Math.abs(a1 - a0) > 0.05 || aMid !== a0, `leņķis ${f2(a0)} → ${f2(aMid)} (A) → ${f2(a1)} (D)`);
  // ātrumā pret sienu: novieto roklu taisni pret zāles austrumu sienu un brauc ar W, līdz atsitas
  await H(() => { const h = window.hangar; const it = h.lifters.byId.get('RJ-1'); it.angle = (270 * Math.PI) / 180; it.x = 55; it.z = 103.7; it.vel = 0; h.movables.sync(it); });
  await page.keyboard.down('KeyW');
  let hit = null; let maxSp = 0; let maxX = 0;
  for (let i = 0; i < 80 && !hit; i++) {
    const r = await H(() => window.hangar.lastRide());
    const j = await H(() => window.hangar.lifterState().find((q) => q.id === 'RJ-1'));
    maxSp = Math.max(maxSp, r?.speed || 0); maxX = Math.max(maxX, j.x);
    if (r?.blocked && r.hitSpeed > 0) hit = { ...r, x: j.x };
    if (r?.blocked && maxSp > 3 && (r.speed || 0) === 0) hit = { ...r, x: j.x };
    await sleep(60);
  }
  await page.keyboard.up('KeyW');
  const jw = await H(() => window.hangar.lifterState().find((q) => q.id === 'RJ-1'));
  const msg = await H(() => document.getElementById('flash')?.textContent || '');
  check('atsitas pret šķērsli ātrumā un apstājas (necaurbrauc)', hit && maxSp > run && jw.vel === 0 && jw.x + 0.85 < 71, `maks. ātrums ${f2(maxSp)} m/s, apstājās x ${f2(jw.x)} (siena x 70,8), šķērslis ${hit?.blocked}; ziņa „${msg}”`);
  await view(look(jw.x, jw.z, 71, jw.z) + 2.2, 0.35, 4.5);
  await shot('06-rokla-atsitiens');
  // nokāpšana brīvā vietā
  await press('KeyG');
  s = await st();
  const free = await H(([x, z]) => !window.hangar.physics.blocked(x, z, 0), [s.x, s.z]);
  const jd = await H(() => window.hangar.lifterState().find((q) => q.id === 'RJ-1'));
  check('nokāpj brīvā vietā', !s.held && !jd.ridden && free, `spēlētājs ${f2(s.x)}, ${f2(s.z)}`);
  await view(look(s.x, s.z, jd.x, jd.z) + 0.8, 0.3, 3.4);
  await shot('06-rokla-nokapis');
}

// ------------------------------------------------------------------ papildu kadri (asistentes)
if (want('shots')) {
  await tp(72.6, 77.6);
  await view(look(72.6, 77.6, 79, 77.6), 0.12, 1, true);
  await shot('07-bay2-no-durvim');
  await tp(75.9, 77.0);
  await view(look(75.9, 77.0, 77.0, 78.5), 0.05, 1, true);
  await shot('07-bay2-skirotaja');
  await tp(59.0, -2.2);
  await view(look(59.0, -2.2, 61.2, -2.2), 0.05, 1, true);
  await shot('07-bay1-pie-datora');
  await tp(59.6, -4.9);
  await view(look(59.6, -4.9, 60.65, -6.1), 0.0, 1, true);
  await shot('07-bay1-mape');
}

const miss = (await st()).missingKeys;
check('nav trūkstošu tulkojumu atslēgu', miss.length === 0, miss.join(', '));
check('bez JS kļūdām', errors.length === 0, errors.slice(0, 3).join(' | '));
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ results, errors }, null, 2));
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} OK`);
await browser.close();
