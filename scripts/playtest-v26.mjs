// v26 pārlūka izspēle (Edge, Playwright): Finance veļa pa logu, QA jautājums (aiziet, kamēr runā), HR tāfele un
// sertifikāti, Mechanics room 14 skrējiens, IT sūtījums (ieiet pa eju), ēdnīcas cilpa divreiz (+ LV / ET teksti).
// Palaišana: node scripts/playtest-v26.mjs  (serverim jāstrādā: npm start → http://localhost:5173/)
import { chromium } from 'file:///C:/Users/bauma/OneDrive/Desktop/AircraftMechanic/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
const OUT = process.env.PLAYTEST_OUT || path.join(ROOT, '..', 'playtest-v26');
fs.mkdirSync(OUT, { recursive: true });
const BASE = process.env.PLAYTEST_URL || 'http://localhost:5173/';

const results = [];
const check = (name, ok, info = '') => { results.push({ name, ok: !!ok, info }); console.log(`${ok ? 'OK ' : 'FAIL'} ${name}${info ? ' – ' + info : ''}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
page.setDefaultTimeout(120000);
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const H = (fn, arg) => page.evaluate(fn, arg);
const pos = () => H(() => ({ x: +window.hangar.player.x.toFixed(2), z: +window.hangar.player.z.toFixed(2), feet: +window.hangar.player.feet.toFixed(2) }));
const prompt = () => H(() => window.hangar.prompt());
const flashText = () => H(() => { const f = document.getElementById('flash'); return f.classList.contains('hidden') ? '' : f.textContent; });
/** Redzamie runas burbuļi (teksts). */
const bubbles = () => H(() => [...document.querySelectorAll('.bubble')].filter((b) => !b.classList.contains('hidden')).map((b) => b.textContent));

async function load(lang = 'en', clear = false) {
  await page.goto(BASE + `?lang=${lang}&v26=` + Date.now());
  if (clear) { await H(() => localStorage.clear()); await page.goto(BASE + `?lang=${lang}&v26=` + Date.now()); }
  await page.waitForFunction(() => window.hangar && window.hangar.layoutInfo && window.hangar.canteen, null, { timeout: 90000 });
  await sleep(1500);
  await H(() => { document.getElementById('overlay')?.classList.add('hidden'); });
  await H((l) => window.hangar.i18n.setLanguage(l), lang);
  await sleep(300);
}
async function shot(name) { await page.screenshot({ path: path.join(OUT, `${name}.png`) }); }
async function waitFor(fn, arg, secs = 10, step = 100) {
  const t0 = Date.now();
  while (Date.now() - t0 < secs * 1000) { if (await H(fn, arg)) return true; await sleep(step); }
  return false;
}
async function walkPath(x, z, level, { secs = 60, r = 0.35, sample = null } = {}) {
  const p = await H(([x, z, level, r]) => window.hangar.pathTo(x, z, level, r), [x, z, level, r]);
  if (!p) return { ok: false, why: 'nav ceļa' };
  await H((q) => window.hangar.startAutopilot(q), p);
  await page.keyboard.down('KeyW');
  const t0 = Date.now();
  let ok = false;
  while (Date.now() - t0 < secs * 1000) {
    if (sample) await sample();
    if (await H(() => window.hangar.autopilotState()?.arrived)) { ok = true; break; }
    await sleep(120);
  }
  await page.keyboard.up('KeyW');
  await H(() => window.hangar.stopAutopilot());
  await sleep(250);
  return { ok, n: p.length };
}
/** Pirmais necaurspīdīgais trāpījums no kameras uz punktu (vārds / vecāka vārds). */
async function rayHit(target) {
  return H(async (t) => {
    const THREE = await import('three');
    const { scene, cam } = window.hangar;
    const camera = cam.camera;
    const from = camera.getWorldPosition(new THREE.Vector3());
    const to = new THREE.Vector3(t.x, t.y, t.z);
    const dir = to.clone().sub(from);
    const dist = dir.length();
    const rc = new THREE.Raycaster(from, dir.normalize(), 0.05, dist + 0.3);
    rc.camera = camera;
    const hits = rc.intersectObjects(scene.children, true).filter((h) => h.object.visible && !(h.object.material?.transparent && h.object.material.opacity < 0.9) && !h.object.isSprite);
    if (!hits.length) return { name: null };
    let o = hits[0].object;
    const chain = [];
    while (o) { if (o.name) chain.push(o.name); o = o.parent; }
    return { name: chain.join('<'), d: +hits[0].distance.toFixed(2), dist: +dist.toFixed(2) };
  }, target);
}

await load('en', true);
check('ielāde bez kļūdām', errors.length === 0, errors.slice(0, 3).join(' | '));

// ====================================================================== 1) Finance – caur gaiteņa logu
{
  await H(() => { window.hangar.cam.firstPerson = true; window.hangar.teleport(56.6, -11.2, 1); window.hangar.setCamera(0, 0.12, 2.6); });
  const s0 = await H(() => window.hangar.financeLaundry.snapshot());
  const seen = new Set();
  let lineSeen = '';
  let workerHit = null;
  let noteHit = null;
  const t0 = Date.now();
  while (Date.now() - t0 < 26000) {
    const s = await H(() => window.hangar.financeLaundry.snapshot());
    seen.add(s.phase);
    if (s.phase === 'take' && !seen.has('shot-take')) { seen.add('shot-take'); await shot('01-finance-take'); }
    if (s.phase === 'peg' && !seen.has('shot-peg')) { seen.add('shot-peg'); await sleep(500); await shot('02-finance-peg'); }
    if (s.phase === 'admire' && !seen.has('shot-admire')) { seen.add('shot-admire'); await sleep(400); await shot('03-finance-admire'); }
    const b = (await bubbles()).find((x) => x.includes('delicate'));
    if (b) lineSeen = b;
    if (!workerHit && s.phase === 'admire') {
      const w = await H(async () => { const THREE = await import('three'); const o = window.hangar.scene.getObjectByName('v26-finance-worker'); const v = o.children[0].children.find((c) => c.position.y > 0.5)?.getWorldPosition(new THREE.Vector3()) || o.getWorldPosition(new THREE.Vector3()).setY(o.position.y + 1.3); return { x: v.x, y: v.y + 0.25, z: v.z }; });
      workerHit = await rayHit(w);
    }
    if (!noteHit && s.onLine) {
      const n = await H(() => { const g = window.hangar.scene.getObjectByName('v26-finance-laundry'); const sl = g.children.find((c) => c.name.startsWith('v26-slot-') && c.visible); const v = sl.getWorldPosition(sl.position.clone()); return { x: v.x, y: v.y - 0.04, z: v.z }; });
      noteHit = await rayHit(n);
    }
    if (seen.has('shot-admire') && lineSeen && s.cycles >= 2) break;
    await sleep(250);
  }
  const s1 = await H(() => window.hangar.financeLaundry.snapshot());
  check('Finance: cikls take → peg → admire', ['take', 'toLine', 'peg', 'admire'].every((p) => seen.has(p)), `fāzes ${[...seen].filter((p) => !p.startsWith('shot')).join(',')}; piesprausts ${s0.pegged}→${s1.pegged}, cikli ${s1.cycles}, uz auklas ${s1.onLine}`);
  // redzams caur logu = pirmais necaurspīdīgais trāpījums ir pats mērķis vai ≤ 0,15 m no tā (nekas – siena, žalūzija – priekšā)
  const clear = (h) => h && (h.name == null ? false : h.d >= h.dist - 0.15);
  check('Finance: darbiniece redzama caur logu no gaiteņa (stars no kameras trāpa tēlam)', workerHit?.name?.includes('v26-finance-worker'), JSON.stringify(workerHit));
  check('Finance: banknote uz auklas redzama caur logu (nekas neaizsedz)', noteHit?.name?.includes('v26-slot') || clear(noteHit), JSON.stringify(noteHit));
  check('Finance: replika burbulī', lineSeen.includes('It’s all above board. We only use the delicate cycle.'), lineSeen);
  const door = await H(() => { const r = window.hangar.layout.rooms.find((q) => q.level === 1 && q.id === '18'); return r.openings.find((o) => o.kind === 'door').closed; });
  check('Finance: durvis aizvērtas', door === true);
}

// ====================================================================== 2) QA – ienāk, jautājums, aiziet kamēr runā, pauze
{
  await H(() => { window.hangar.cam.firstPerson = false; window.hangar.teleport(52.3, -11.4, 1); window.hangar.setCamera(0, 0.15, 3.2); });
  await sleep(600);
  const before = await H(() => window.hangar.qaTablet.snapshot());
  const w = await walkPath(52.3, -14.6, 1, { secs: 20 });
  const asked = await waitFor((n) => window.hangar.qaTablet.snapshot().asked.length > n, before.asked.length, 4);
  const s = await H(() => window.hangar.qaTablet.snapshot());
  const q = s.log.filter((e) => e.ev === 'ask').at(-1);
  await sleep(300);
  await shot('04-qa-question');
  check('QA: ienākot uzdod jautājumu', w.ok && asked && q, q ? `${q.key}: ${q.text}` : JSON.stringify(s));
  // aiziet uzreiz, kamēr burbulis redzams
  const p0 = await pos();
  const faceQa = () => H(() => { const P = window.hangar.player; window.hangar.setCamera(Math.atan2(-(54.35 - P.x), -(-15.35 - P.z)), 0.12, 3.2); });
  await faceQa();
  await page.keyboard.down('KeyS'); // atmuguriski prom no inspektora
  const vis = [];
  for (let i = 0; i < 8; i++) { await sleep(180); vis.push((await bubbles()).some((b) => q && b.includes(q.text.slice(0, 20)))); }
  await page.keyboard.up('KeyS');
  await page.mouse.move(640, 380);
  await H(() => { window.hangar.cam.yaw += 0.5; }); // kamera griežas runas laikā
  await sleep(250);
  await H(() => { window.hangar.cam.yaw -= 0.9; });
  await sleep(250);
  const p1 = await pos();
  const moved = Math.hypot(p1.x - p0.x, p1.z - p0.z);
  await shot('05-qa-walking-away');
  check('QA: spēlētājs aiziet un griež kameru, kamēr jautājums redzams (nebloķē)', moved > 1.5 && vis.filter(Boolean).length >= 4, `pārvietojās ${moved.toFixed(2)} m, burbulis redzams ${vis.filter(Boolean).length}/8 paraugos, dialogs atvērts: ${await H(() => window.hangar.dialog.isOpen())}`);
  // atpakaļ uzreiz – nejautā
  const n1 = (await H(() => window.hangar.qaTablet.snapshot())).asked.length;
  await walkPath(52.3, -11.6, 1, { secs: 20 });
  await walkPath(52.3, -14.6, 1, { secs: 20 });
  await sleep(1500);
  const s2 = await H(() => window.hangar.qaTablet.snapshot());
  check('QA: atkārtota ienākšana pauzes laikā – bez jautājuma', s2.asked.length === n1 && s2.skipped >= 1, `jautāti ${s2.asked.length}, izlaisti ${s2.skipped}, kopš pēdējā ${s2.since}s`);
  // pēc pauzes (simulē, ka pagājis laiks) – nākamais jautājums no saraksta
  await walkPath(52.3, -11.6, 1, { secs: 20 });
  await H(() => { window.hangar.qaTablet.logic.since = 999; });
  await walkPath(52.3, -14.6, 1, { secs: 20 });
  await waitFor((n) => window.hangar.qaTablet.snapshot().asked.length > n, n1, 4);
  const s3 = await H(() => window.hangar.qaTablet.snapshot());
  check('QA: pēc pauzes – nākamais jautājums (rotē)', s3.asked.length === n1 + 1 && s3.asked.at(-1) !== s3.asked.at(-2), s3.asked.join(' → '));
}

// ====================================================================== 3) HR tāfele un sertifikāti
{
  await H(() => { window.hangar.cam.firstPerson = true; window.hangar.teleport(3.1, -13.6, 1); window.hangar.setCamera(Math.PI, 0.05, 2.6); });
  await sleep(900);
  await shot('06-hr-board');
  const hb = await rayHit({ x: 3.1, y: 4.5 + 1.5, z: -10.05 });
  check('HR: tāfele uz dienvidu sienas redzama no telpas', /hr-board|HR-BOARD/.test(hb.name || '') || (hb.d && Math.abs(hb.d - hb.dist) < 0.15), JSON.stringify(hb));
  await H(() => { window.hangar.teleport(16.6, -14.6, 1); window.hangar.setCamera(-Math.PI / 2, 0.02, 2.6); });
  await sleep(900);
  await shot('07-certificates');
  const cert = await H(() => { const e = window.hangar.layout.equipment.find((q) => q.id === 'CERT-WALL'); return { x: e.x, z: e.z, level: e.level, rot: e.rot }; });
  const room = await H(() => { const r = window.hangar.layout.rooms.filter((q) => q.level === 1 && 18.5 > q.x[0] && 18.5 < q.x[1] && -14.6 > q.z[0] && -14.6 < q.z[1]); return r.map((q) => q.id); });
  const ch = await rayHit({ x: 18.76, y: 4.5 + 1.6, z: -14.6 });
  check('Sertifikāti: pie sienas x 18,9 lietotāja punktā (18,5; −14,6; 4,5)', Math.abs(cert.x - 18.5) < 0.35 && cert.z === -14.6 && cert.level === 1 && ch.d && Math.abs(ch.d - ch.dist) < 0.2, `objekts ${JSON.stringify(cert)}, telpa ${room.join(',')}, stars ${JSON.stringify(ch)}`);
  await H(() => { window.hangar.teleport(17.9, -14.6, 1); window.hangar.setCamera(-Math.PI / 2, 0.0, 2.6); });
  await sleep(700);
  await shot('08-certificates-close');
}

// ====================================================================== 4) Mechanics room 14 skrējiens
{
  await H(() => { window.hangar.cam.firstPerson = true; window.hangar.teleport(83.2, 68.5, 0); window.hangar.setCamera(Math.PI / 2 - 0.15, 0.12, 2.6); });
  await sleep(800);
  // pārbaudei – divu mehāniķu skrējiens uzreiz (rand → 2 skrējēji), pēc tam parastais nejaušums
  await H(() => { const S = window.hangar.mechRush.sched; S.timer = 0.3; S.sinceLine = 99; S._rand = S.rand; S.rand = () => 0.99; });
  await sleep(600);
  await H(() => { const S = window.hangar.mechRush.sched; S.rand = S._rand; });
  const states = new Set();
  let inDoor = 0;
  let maxRunning = 0;
  let shots = 0;
  const t0 = Date.now();
  while (Date.now() - t0 < 26000) {
    const s = await H(() => window.hangar.mechRush.snapshot());
    const run = s.runners.filter((r) => r.state !== 'seated');
    maxRunning = Math.max(maxRunning, run.length);
    for (const r of run) { states.add(r.state); if (r.x < 72.6 && r.z > 69.4 && r.z < 71.2) inDoor++; }
    if (run.some((r) => r.state === 'run') && shots < 4 && Date.now() - t0 > 1200 + shots * 2200) { await shot(`09-rush-${shots + 1}`); shots++; }
    if (s.log.length >= 2 && run.length === 0 && Date.now() - t0 > 10000) break;
    await sleep(200);
  }
  const s = await H(() => window.hangar.mechRush.snapshot());
  const gaps = s.log.slice(1).map((e, i) => +(e.at - s.log[i].at).toFixed(2));
  check('Room 14: mehāniķi pieceļas, apskrien apli, apsēžas atpakaļ', ['stand', 'run', 'sit'].every((x) => states.has(x)) && s.runners.every((r) => r.state === 'seated' && (r.seatedVisible !== false)), `stāvokļi ${[...states].join(',')}; apļi ${s.runners.map((r) => `${r.id}:${r.laps}`).join(' ')}; vienlaikus ${maxRunning}`);
  check('Room 14: divi mehāniķi, replikas ar atstarpi (≥ 5,2 s)', s.log.length >= 2 && maxRunning >= 2 && gaps.every((g) => g >= 5.1), s.log.map((e) => `${e.at}s ${e.id}: ${e.text}`).join(' | ') + ` · atstarpes ${gaps.join(', ')}`);
  check('Room 14: durvju zona brīva', inDoor === 0, `paraugi durvīs: ${inDoor}`);
}

// ====================================================================== 5) IT birojs
{
  await H(() => { window.hangar.cam.firstPerson = false; window.hangar.teleport(67.85, -8.3, 1); window.hangar.setCamera(0, 0.2, 3.0); });
  await sleep(800);
  await shot('10-it-door');
  const w = await walkPath(67.85, -17.4, 1, { secs: 25 });
  const p = await pos();
  check('IT: ieiet pa eju starp kastēm līdz galdiem', w.ok && p.z < -16.8, `ceļš ${w.n} punkti, beigās ${JSON.stringify(p)}`);
  await H(() => { window.hangar.cam.firstPerson = true; window.hangar.setCamera(Math.PI, 0.05, 2.6); });
  await sleep(800);
  await shot('11-it-boxes-toward-door');
  await H(() => window.hangar.setCamera(-Math.PI / 2 - 0.3, 0.0, 2.6));
  await sleep(700);
  await shot('12-it-poster-floppy');
  await H(() => window.hangar.setCamera(Math.PI / 2 + 0.25, 0.0, 2.6));
  await sleep(700);
  await shot('13-it-sign');
  await H(() => { window.hangar.cam.firstPerson = false; });
}

// ====================================================================== 6) Ēdnīca – divi pilni apļi
async function stepAt(x, z, wantPromptPart, pressTwice = true) {
  const w = await walkPath(x, z, 1, { secs: 25, r: 0.3 });
  await sleep(250);
  const pr = await prompt();
  const st0 = (await H(() => window.hangar.canteen.snapshot())).state;
  await page.keyboard.press('KeyE');
  if (pressTwice) { await sleep(60); await page.keyboard.press('KeyE'); }
  // kadrs var aizkavēties (pirmā šķīvja / ēdiena zīmēšana) – gaida stāvokļa maiņu, nevis fiksētu laiku
  await waitFor((s0) => window.hangar.canteen.snapshot().state !== s0, st0, 4, 50);
  await sleep(350);
  return { walked: w.ok, prompt: pr, ok: pr.includes(wantPromptPart), flash: await flashText(), snap: await H(() => window.hangar.canteen.snapshot()) };
}
{
  await H(() => { window.hangar.cam.firstPerson = false; window.hangar.teleport(76.5, -8.5, 1); window.hangar.setCamera(Math.PI / 2 + 0.5, 0.25, 3.4); });
  await sleep(800);
  const M = await H(async () => (await import('/src/config/scenesV26.js')).CANTEEN_MEAL);
  for (let round = 1; round <= 2; round++) {
    const a = await stepAt(M.plates.x, M.plates.z, 'take a plate');
    check(`Ēdnīca ${round}: paņem šķīvi (rokās)`, a.ok && a.snap.state === 'plate' && a.snap.plateVisible && !a.snap.foodVisible, `uzvedne „${a.prompt}”, ziņa „${a.flash}”, ${JSON.stringify({ s: a.snap.state, plate: a.snap.plateVisible })}`);
    const front = () => H(() => window.hangar.setCamera(window.hangar.player.yaw + Math.PI, 0.5, 2.0));
    if (round === 1) { await front(); await sleep(600); await shot('14-canteen-plate'); }
    // kasē bez ēdiena – tikai padoms
    const b0 = await walkPath(M.checkout.x, M.checkout.z, 1, { secs: 25, r: 0.3 });
    const hint = await prompt();
    await page.keyboard.press('KeyE'); await sleep(300);
    const sHint = await H(() => window.hangar.canteen.snapshot());
    check(`Ēdnīca ${round}: kasē bez ēdiena nevar maksāt`, b0.ok && hint.includes('Add food') && sHint.state === 'plate' && sHint.paid === round - 1, `„${hint}”`);
    const b = await stepAt(M.food.x, M.food.z, 'serve food');
    check(`Ēdnīca ${round}: ēdiens uz šķīvja (dubults E – viens ēdiens)`, b.ok && b.snap.state === 'served' && b.snap.foodVisible && b.snap.served === round, `„${b.prompt}” → „${b.flash}”, served ${b.snap.served}`);
    if (round === 1) { await front(); await sleep(600); await shot('15-canteen-food'); }
    const beeps0 = (await H(() => window.hangar.canteen.snapshot())).beeps;
    const c = await stepAt(M.checkout.x, M.checkout.z, 'pay');
    check(`Ēdnīca ${round}: kase – pīkstiens un „Payment accepted” (dubults E – viens maksājums)`, c.ok && c.snap.state === 'paid' && c.snap.paid === round && c.snap.beeps === beeps0 + 1 && c.flash.includes('Payment accepted'), `„${c.prompt}” → „${c.flash}”, paid ${c.snap.paid}, beeps ${beeps0}→${c.snap.beeps}`);
    if (round === 1) { await front(); await sleep(400); await shot('16-canteen-paid'); }
    const d = await stepAt(M.plates.x, M.plates.z, 'return the plate');
    check(`Ēdnīca ${round}: šķīvis nolikts atpakaļ`, d.ok && d.snap.state === 'none' && !d.snap.plateVisible && d.snap.rounds === round, `„${d.prompt}” → „${d.flash}”, apļi ${d.snap.rounds}`);
  }
  const audio = await H(() => { const c = window.hangar.canteen.ctx; return c ? { state: c.state, rate: c.sampleRate } : null; });
  check('Ēdnīca: Web Audio konteksts izveidots pīkstienam', !!audio, JSON.stringify(audio));
  // LV un ET uzvednes / ziņas
  for (const [lang, want] of [['lv', ['paņemt šķīvi', 'Maksājums pieņemts']], ['et', ['võta taldrik', 'Makse vastu võetud']]]) {
    await H((l) => window.hangar.i18n.setLanguage(l), lang);
    const a = await stepAt(M.plates.x, M.plates.z, want[0], false);
    await stepAt(M.food.x, M.food.z, '', false);
    const c = await stepAt(M.checkout.x, M.checkout.z, '', false);
    await stepAt(M.plates.x, M.plates.z, '', false);
    check(`Ēdnīca (${lang}): lokalizēta uzvedne un ziņa`, a.ok && c.flash.includes(want[1]), `„${a.prompt}” … kasē „${c.prompt}” (gāja ${c.walked}) → „${c.flash}”, stāvoklis ${c.snap.state}, pos ${JSON.stringify(await pos())}`);
  }
  await H(() => window.hangar.i18n.setLanguage('en'));
}

// QA jautājums un mehāniķu replika latviski / igauniski (teksti)
{
  const tx = await H(() => ['lv', 'et'].map((l) => { window.hangar.i18n.setLanguage(l); return [l, window.hangar.i18n.t('scene.qa.q2'), window.hangar.i18n.t('scene.rush.l2'), window.hangar.i18n.t('scene.finance.line')]; }));
  await H(() => window.hangar.i18n.setLanguage('en'));
  check('LV / ET replikas', tx.every((r) => r.slice(1).every((s) => s && !s.startsWith('scene.'))), tx.map((r) => r.join(' | ')).join(' || '));
}

check('bez JS kļūdām visā izspēlē', errors.length === 0, errors.slice(0, 5).join(' | '));
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ results, errors }, null, 2));
await browser.close();
const fails = results.filter((r) => !r.ok);
console.log(`\n${results.length - fails.length}/${results.length} OK`);
process.exit(fails.length ? 1 : 0);
