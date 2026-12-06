// v15 pārlūka izspēle: C3 – trauku mazgātava (ieiešana pa durvīm ar īstiem taustiņiem, uzraksti pie durvīm, uz grīdas
// un skatā no augšas), tualetes un pirts sarunas (runātāji, secība, burbuļi DOM, valodas maiņa caur valodu izvēlni).
// Palaišana: node scripts/playtest-v15.mjs   (serverim jāstrādā; cita adrese: PLAYTEST_URL=...)
import { chromium } from 'file:///C:/Users/bauma/OneDrive/Desktop/AircraftMechanic/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
const OUT = process.env.PLAYTEST_OUT || path.join(ROOT, '..', 'playtest-v15');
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
const amb = () => H(() => window.hangar.ambient.snapshot());
/** Valodas maiņa kā spēlētājam: iestatījumu poga → valodu izvēlne → aizver iestatījumus. */
async function setLang(code) {
  await page.click('#settingsBtn');
  await page.selectOption('#langSelect', code);
  await page.click('#settingsBtn');
  await sleep(150);
  const lang = await H(() => window.hangar.i18n.language);
  if (lang !== code) throw new Error(`valoda ${lang}, gaidīta ${code}`);
}
const bubbles = () => H(() => [...document.querySelectorAll('.bubble:not(.hidden)')].map((b) => b.textContent));

const LV = JSON.parse(fs.readFileSync(path.join(ROOT, 'locales', 'lv.json'), 'utf8'));
const EN = JSON.parse(fs.readFileSync(path.join(ROOT, 'locales', 'en.json'), 'utf8'));

await page.goto(BASE + '?v15=' + Date.now());
await page.waitForFunction(() => window.hangar && window.hangar.layoutInfo, null, { timeout: 120000 });
await sleep(1500);
// sākuma ekrāns / dialogs – aizver, ja ir
await H(() => document.getElementById('overlay')?.classList.add('hidden'));
const info = await H(() => window.hangar.layoutInfo());
check('ielādēts plānojums v15+', /^H04-v1[5-9]-/.test(info.version), info.version);
await setLang('lv');
await sleep(500);

// ---------------------------------------------------------------- C3
const Y1 = await H(() => window.hangar.layout.levels.y[1]);
check('grīdas uzraksts C3 (LV)', (await H(() => window.hangar.labelText('world.room.1.C3'))) === 'C3 — Trauku mazgātava', await H(() => window.hangar.labelText('world.room.1.C3')));
const plates = await H(() => window.hangar.plates().filter((p) => p.room === 'C3'));
check('plāksne pie C3 durvīm (ēdnīcas pusē)', plates.length >= 1 && plates.some((p) => p.z < -5.4), JSON.stringify(plates));
const plateText = await H(() => {
  let t = null;
  window.hangar.layout && window.hangar.model;
  const root = window.hangar.ambient.scene;
  root.traverse((g) => { if (g.name === 'plate-1-C3' && t === null) g.traverse((q) => { if (q.userData.i18nText) t = q.userData.i18nText.current.join(' | '); }); });
  return t;
});
check('plāksnes teksts pie durvīm', plateText === 'C3 — Trauku mazgātava', plateText);

await tp(81.6, -7.6, 1);
await face(81.6, -3, 4.5, -0.15);
await shot('c3-01-pie-durvim-no-ednicas');
// iet uz priekšu ar W, līdz iekšā C3
await page.keyboard.down('KeyW');
const inside = await waitFor(() => { const s = window.hangar.player; return s.z > -4.6; }, null, 8, 50);
await sleep(900);
await page.keyboard.up('KeyW');
let s1 = await st();
check('C3: ieiet pa durvīm ar W', inside && s1.z > -4.6 && Math.abs(s1.feet - Y1) < 0.1, `x ${s1.x.toFixed(2)} z ${s1.z.toFixed(2)} feet ${s1.feet.toFixed(2)}`);
await hold('KeyW', 2500);
s1 = await st();
check('C3: līdz izlietnei, līnija aptur (nav cauri)', s1.z > -2.2 && s1.z < -0.9, `z ${s1.z.toFixed(2)}`);
// skats no durvīm uz līniju
await tp(81.6, -5.0, 1);
await face(81.3, -0.5, 2.2, -0.18);
await page.keyboard.press('KeyK'); // 1. persona – kā spēlētājs redz no durvīm
await sleep(500);
await shot('c3-02-skats-no-durvim');
await page.keyboard.press('KeyK');
await tp(76.0, -3.0, 1);
await face(81.5, -0.6, 3, -0.15);
await shot('c3-03-linija-no-rietumiem');
// pa eju gar līniju uz rietumiem ar īstiem taustiņiem
await tp(83.4, -1.7, 1);
await face(74.0, -1.7, 4, -0.2);
await hold('KeyW', 4500);
s1 = await st();
check('C3: eja gar līniju brīva', s1.x < 76.5, `x ${s1.x.toFixed(2)}`);

// skats no augšas (karte, T)
await page.keyboard.press('KeyT');
await sleep(1200);
await shot('c3-04-skats-no-augsas');
// tikai ekrānuzņēmumam: skata no augšas kamera pietuvināta ēdnīcas / C3 zonai (spēlē T skatam tālummaiņas nav)
const zoomTop = () => H(() => { const c = window.hangar.topView.camera; c.zoom = 5.5; c.position.set(79, 120, -6); c.lookAt(79, 0, -6); c.updateProjectionMatrix(); });
await zoomTop();
await sleep(600);
await page.screenshot({ path: path.join(OUT, 'c3-05-karte-tuvplans.png') });
await setLang('en');
await sleep(800);
check('grīdas uzraksts C3 (EN)', (await H(() => window.hangar.labelText('world.room.1.C3'))) === 'C3 — Dishwashing Room');
await zoomTop();
await sleep(600);
await page.screenshot({ path: path.join(OUT, 'c3-06-karte-tuvplans-en.png') });
await H(() => { const c = window.hangar.topView.camera; c.zoom = 1; c.updateProjectionMatrix(); window.hangar.topView.resize(); });
await page.keyboard.press('KeyT');
await setLang('lv');
await sleep(500);

// ---------------------------------------------------------------- sarunas
function expected(place, L) {
  const pre = place === 'toilet' ? 'amb.wc' : 'amb.sauna';
  const n = place === 'toilet' ? 3 : 2;
  return [1, 2, 3].map((c) => Array.from({ length: n }, (_, i) => L[`${pre}.c${c}.${i + 1}`]));
}

/** Gaida pilnu sarunu (no 1. replikas) vietā place; pārbauda runātājus, secību, tekstu valodā L, burbuli DOM. */
async function oneConversation(place, L, label, speakerCheck) {
  const before = (await amb()).log.length;
  const startOk = await waitFor(([place, n]) => { const s = window.hangar.ambient.snapshot(); return s.log.slice(n).some((l) => l.place === place && l.line === 0); }, [place, before], 45, 150);
  if (!startOk) { check(`${label}: saruna sākas`, false); return null; }
  const snapAtStart = await amb();
  const startIdx = snapAtStart.log.findIndex((l, i) => i >= before && l.place === place && l.line === 0);
  const conv = snapAtStart.log[startIdx].conv;
  const n = place === 'toilet' ? 3 : 2;
  const domSeen = [];
  // ieraksta burbuļus, kamēr saruna notiek
  for (let i = 0; i < 120; i++) {
    const b = await bubbles();
    for (const t of b) if (!domSeen.includes(t)) domSeen.push(t);
    const s = await amb();
    const lines = s.log.slice(startIdx).filter((l) => l.place === place);
    if (lines.length >= n) break;
    await sleep(150);
  }
  await sleep(400);
  for (const t of await bubbles()) if (!domSeen.includes(t)) domSeen.push(t);
  const s = await amb();
  const lines = s.log.slice(startIdx).filter((l) => l.place === place).slice(0, n);
  const exp = expected(place, L)[conv];
  check(`${label}: replikas pareizā secībā un valodā`, lines.length === n && lines.every((l, i) => l.line === i && l.text === exp[i]) , lines.map((l) => `${l.who}@${l.npc}: ${l.text}`).join(' / '));
  const whoLabel = (w) => L[`amb.who.${w}`];
  const domOk = lines.every((l) => domSeen.includes(`${whoLabel(l.who)}: ${l.text}`));
  check(`${label}: burbuļi ekrānā ar runātāju`, domOk, domSeen.join(' / '));
  if (speakerCheck) speakerCheck(lines, s);
  return { conv, lines, s };
}

// Tualete (0. stāvs). Spēlētājs ienāk; saruna, pārbaude; pēc tās – valodas maiņa uz EN, nākamā saruna EN.
const toilet = await H(() => { const a = window.hangar.ambient; return { stall: { x: a.talkers.stall.x, z: a.talkers.stall.z }, urinal: { x: a.talkers.urinal.x, z: a.talkers.urinal.z }, c: a.toilet.center }; });
await tp(78.5, 11.6, 0);
await face(toilet.c.x, toilet.c.z, 3.5, -0.25);
const wcSpeakers = (lines) => check('Tualete: runā kabīne → pisuārs → kabīne', lines.map((l) => l.npc).join(',') === 'amb-stall,amb-urinal,amb-stall', lines.map((l) => l.npc).join(','));
const t1 = await oneConversation('toilet', LV, 'Tualete LV #1', wcSpeakers);
await shot('wc-01-saruna-lv');
await setLang('en');
await sleep(300);
const t2 = await oneConversation('toilet', EN, 'Tualete pēc maiņas uz EN #2', wcSpeakers);
await shot('wc-02-saruna-en');
const t3 = await oneConversation('toilet', EN, 'Tualete EN #3', wcSpeakers);
const wcSeq = [t1, t2, t3].filter(Boolean).map((q) => q.conv);
check('Tualete: neatkārto to pašu sarunu pēc kārtas', wcSeq.length === 3 && wcSeq[0] !== wcSeq[1] && wcSeq[1] !== wcSeq[2], wcSeq.join(' → '));
// pauze starp sarunām
const wcLog = (await amb()).log.filter((l) => l.place === 'toilet');
{
  const ends = [t2, t3].filter(Boolean);
  const gap = ends.length === 2 ? ends[1].lines[0].at - (ends[0].lines.at(-1).at + ends[0].lines.at(-1).secs) : null;
  check('Tualete: pēc pilnas sarunas pauze ≥ 14 s līdz nākamajai', gap != null && gap >= 13.9, gap != null ? `${gap.toFixed(1)} s` : '');
}

// Pirts (2. stāvs). Tagad EN; pēc 1. sarunas – uz LV.
const sauna = await H(() => window.hangar.ambient.sauna.center);
await tp(80.0, 10.9, 1);
await face(sauna.x, sauna.z - 0.3, 3.2, -0.2);
const saunaSpeakers = (lines, s) => {
  const by = s.sauna.roles?.by;
  const whisk = `amb-bather${by + 1}`;
  const bench = `amb-bather${2 - by}`;
  check('Pirts: 1. replika – pie lāvas (pērtais), 2. – ar slotiņu (pērējs)', lines[0].who === 'bench' && lines[1].who === 'whisk' && lines[0].npc === bench && lines[1].npc === whisk, `${lines.map((l) => l.npc).join(',')} (pērējs ${whisk})`);
};
const p1 = await oneConversation('sauna', EN, 'Pirts EN #1', saunaSpeakers);
await shot('sauna-01-saruna-en');
await setLang('lv');
await sleep(300);
const p2 = await oneConversation('sauna', LV, 'Pirts pēc maiņas uz LV #2', saunaSpeakers);
await shot('sauna-02-saruna-lv');
const pSeq = [p1, p2].filter(Boolean).map((q) => q.conv);
check('Pirts: neatkārto to pašu sarunu pēc kārtas', pSeq.length === 2 && pSeq[0] !== pSeq[1], pSeq.join(' → '));

// valodas maiņa sarunas vidū: iesāktā beidzas, nākamā – jaunajā valodā
const before = (await amb()).log.length;
await waitFor(([n]) => window.hangar.ambient.snapshot().log.slice(n).some((l) => l.place === 'sauna' && l.line === 0), [before], 45, 100);
await setLang('en');
await sleep(200);
const midHidden = (await bubbles()).length === 0;
const p3 = await oneConversation('sauna', EN, 'Pirts: maiņa sarunas vidū → nākamā EN', saunaSpeakers);
check('Pirts: valodas maiņa sarunas vidū – vecais burbulis paslēpts', midHidden);

// tālumā klusums
await tp(40, 40, 0);
const nBefore = (await amb()).log.length;
await sleep(25000);
check('Tālumā (zālē) sarunas nesākas', (await amb()).log.length === nBefore);

const st2 = await st();
check('nav trūkstošu valodu atslēgu', st2.missingKeys.length === 0, st2.missingKeys.join(', '));
check('nav JS kļūdu', errors.length === 0, errors.slice(0, 5).join(' | '));
fs.writeFileSync(path.join(OUT, 'talk-log.json'), JSON.stringify((await amb()).log, null, 2));
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ results, errors, wcLog }, null, 2));
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} OK`);
await browser.close();
