// v25 pārlūka izspēle (Edge, Playwright): Office 13 un recepcija.
//  1) Office 13: paiet garām pa gaiteni K (3. persona un 1. persona, skats uz priekšu) – aina nedrīkst nostrādāt;
//     tad apstājas pretī logam un skatās iekšā – darbinieks pagriežas, pasaka repliku, nolaiž žalūzijas; stari no gaiteņa
//     caur logiem trāpa žalūzijām; durvis aizvērtas (cauri neiet, ceļa iekšā nav); otrreiz vairs nenostrādā.
//  2) Recepcija: vismaz divas dažādas replikas, sarunas laikā spēlētājs staigā (W/A/S/D) un griež kameru; LV un ET teksti.
// Palaišana: node scripts/playtest-v25.mjs  (serverim jāstrādā: npm start → http://localhost:5173/)
import { chromium } from 'file:///C:/Users/bauma/OneDrive/Desktop/AircraftMechanic/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
const OUT = process.env.PLAYTEST_OUT || path.join(ROOT, '..', 'playtest-v25');
fs.mkdirSync(OUT, { recursive: true });
const BASE = process.env.PLAYTEST_URL || 'http://localhost:5173/';

const results = [];
const check = (name, ok, info = '') => { results.push({ name, ok: !!ok, info }); console.log(`${ok ? 'OK ' : 'FAIL'} ${name}${info ? ' – ' + info : ''}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
page.setDefaultTimeout(120000);
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const H = (fn, arg) => page.evaluate(fn, arg);
const o13 = () => H(() => window.hangar.office13.snapshot());
const pos = () => H(() => ({ x: +window.hangar.player.x.toFixed(2), z: +window.hangar.player.z.toFixed(2), feet: +window.hangar.player.feet.toFixed(2) }));

async function load(lang = 'en', clear = false) {
  await page.goto(BASE + `?lang=${lang}&v25=` + Date.now());
  if (clear) { await H(() => localStorage.clear()); await page.goto(BASE + `?lang=${lang}&v25=` + Date.now()); }
  await page.waitForFunction(() => window.hangar && window.hangar.layoutInfo && window.hangar.office13, null, { timeout: 90000 });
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
/** Iet pa BFS ceļu ar autopilotu (stūrē kameru – skats uz priekšu), turot W; ik pēc 120 ms nolasa ainas stāvokli. */
async function walkPath(x, z, level, { run = false, secs = 60, sample = null } = {}) {
  const p = await H(([x, z, level]) => window.hangar.pathTo(x, z, level, 0.35), [x, z, level]);
  if (!p) return { ok: false, why: 'nav ceļa' };
  await H((q) => window.hangar.startAutopilot(q), p);
  if (run) await page.keyboard.down('ShiftLeft');
  await page.keyboard.down('KeyW');
  const t0 = Date.now();
  let ok = false;
  while (Date.now() - t0 < secs * 1000) {
    if (sample) await sample();
    if (await H(() => window.hangar.autopilotState()?.arrived)) { ok = true; break; }
    await sleep(120);
  }
  await page.keyboard.up('KeyW');
  if (run) await page.keyboard.up('ShiftLeft');
  await H(() => window.hangar.stopAutopilot());
  await sleep(200);
  return { ok, n: p.length };
}

/**
 * Stari no acu augstuma gaitenī uz punktiem telpā 13 (cilvēku galvas / rumpji, kaste, galds, mapes). Skaita tikai tos,
 * kas iet caur gaiteņa loga ailu (z = −13,3 plaknē loga taisnstūrī); katram – kas pirmais trāpīts ainas objektos.
 */
const RAYS = () => window.hangar.office13.raycastFromCorridor();

// ====================================================================== Office 13
await load('en', true);
check('ielāde bez kļūdām', errors.length === 0, errors.slice(0, 3).join(' | '));
await H(async () => {
  // stari ainas pārbaudei (tikai ainas objekti: cilvēki, galds, kaste, mapes, žalūzijas; sienas neskaita – filtrē pēc loga ailas)
  const O = window.hangar.office13;
  const THREE_ = await import('three');
  O.raycastFromCorridor = () => {
    const C = O.cfg;
    const rc = new THREE_.Raycaster();
    const targets = [];
    for (const a of O.people) for (const dy of [0.9, 1.4, 1.65]) targets.push(new THREE_.Vector3(a.h.root.position.x, C.feet + dy, a.h.root.position.z));
    targets.push(new THREE_.Vector3(C.box.x, C.feet + C.box.h * 0.5, C.box.z + C.box.d / 2));
    targets.push(new THREE_.Vector3(C.table.x, C.feet + C.table.h + 0.05, C.table.z));
    for (let x = 42.0; x <= 48.6; x += 0.6) targets.push(new THREE_.Vector3(x, C.feet + 1.5, -19.0));
    const res = { through: 0, blind: 0, inside: 0, samples: [] };
    for (let ex = 38.5; ex <= 52; ex += 0.5) for (const ez of [-13.0, -12.4, -11.6, -10.6, -10.1]) for (const ey of [1.1, 1.65, 2.2]) {
      const eye = new THREE_.Vector3(ex, C.feet + ey, ez);
      for (const tg of targets) {
        const d = tg.clone().sub(eye);
        // krustpunkts ar sienas ārējo plakni (gaiteņa puse z = −13,2) un iekšējo (−13,4) – abiem jābūt loga ailā
        const inWin = (zp) => {
          const k = (zp - eye.z) / d.z;
          if (k <= 0 || k >= 1) return false;
          const x = eye.x + d.x * k; const y = eye.y + d.y * k;
          return C.blinds.some((b) => b.corridor && Math.abs(x - b.x) < b.w / 2 && y > C.feet + b.sill && y < C.feet + b.sill + b.h);
        };
        if (!inWin(-13.2) || !inWin(-13.4)) continue;
        res.through++;
        rc.set(eye, d.clone().normalize());
        rc.far = d.length() + 0.05;
        const hit = rc.intersectObject(O.root, true).find((h) => h.object.visible !== false);
        let o = hit?.object; let name = '';
        while (o && o !== O.root) { if (o.name) name = o.name + (name ? '/' + name : ''); o = o.parent; }
        if (/o13-blind/.test(name)) res.blind++;
        else if (hit) { res.inside++; if (res.samples.length < 4) res.samples.push({ eye: [ex, ez], name }); }
      }
    }
    return res;
  };
});

// --- 1a. door: closed, not walkable, no path inside
const door = await H(() => {
  const d = window.hangar.model.doors.find((q) => q.opening?.level === 1 && q.room === '13' || (q.opening && q.opening.room === '13' && q.opening.level === 1));
  const r = window.hangar.layout.rooms.find((q) => q.level === 1 && q.id === '13');
  const od = r.openings.find((o) => o.kind === 'door');
  return { closed: !!od.closed, blocked: window.hangar.physics.blocked(od.at, -13.3, 4.5, 0.2), modelClosed: d ? !!d.closed : null };
});
check('Office 13 durvis aizvērtas un necaurejamas', door.closed && door.blocked, JSON.stringify(door));
await H(() => window.hangar.teleport(40.0, -11.6, 1));
await sleep(600);
const pathIn = await H(() => !!window.hangar.pathTo(45.2, -15.5, 1, 0.5));
check('telpā 13 ceļa nav (iekšā netikt)', !pathIn);

// --- 1b. walk past (third person, looking ahead), east then west
await H(() => { window.hangar.cam.firstPerson = false; window.hangar.setCamera(-Math.PI / 2, 0.12, 3.2); });
await H(() => window.hangar.teleport(33.0, -11.6, 1));
await sleep(800);
let maxDwell = 0; let seenLook = 0; const walkPos = [];
const sample = async () => { const s = await o13(); maxDwell = Math.max(maxDwell, s.dwell); if (s.lookingAt >= 0) seenLook++; walkPos.push((await pos()).x); };
let w = await walkPath(54.0, -11.6, 1, { sample });
let s = await o13();
check('garām uz austrumiem (3. persona, skats uz priekšu): nenostrādā', w.ok && !s.fired && s.phase === 'work', `ceļš ${w.ok}, x ${Math.min(...walkPos)}…${Math.max(...walkPos)}, maxDwell ${maxDwell.toFixed(2)}, skatienu kadri ${seenLook}`);
await shot('01-garam-austrumi');
maxDwell = 0; seenLook = 0; walkPos.length = 0;
w = await walkPath(35.0, -12.6, 1, { sample, run: true });
s = await o13();
check('garām uz rietumiem skrienot (gar logu sienu): nenostrādā', w.ok && !s.fired, `x ${Math.min(...walkPos)}…${Math.max(...walkPos)}, maxDwell ${maxDwell.toFixed(2)}, skatienu kadri ${seenLook}`);
await H(() => { window.hangar.cam.firstPerson = true; });
maxDwell = 0; seenLook = 0; walkPos.length = 0;
w = await walkPath(54.0, -10.6, 1, { sample });
s = await o13();
check('garām 1. personā (skats uz priekšu): nenostrādā', w.ok && !s.fired, `maxDwell ${maxDwell.toFixed(2)}, skatienu kadri ${seenLook}`);
await H(() => { window.hangar.cam.firstPerson = false; });

// --- 1c. blinds open: view inside visible from corridor
let rays0 = await H(RAYS);
check('sākumā žalūzijas vaļā – no gaiteņa redzami cilvēki / kaste', s.blinds.every((b) => b.k === 0) && rays0.inside > 50, JSON.stringify({ blinds: s.blinds.map((b) => b.k), ...rays0, samples: undefined }));
const work0 = await o13();
await sleep(2500);
const work1 = await o13();
check('darbs notiek: mapes šķiro, aploksnes kastē', work1.sorted.some((n, i) => n > work0.sorted[i]) && (work1.stuffed >= work0.stuffed), `sorted ${work0.sorted}→${work1.sorted}, aploksnes ${work0.stuffed}→${work1.stuffed}`);

// ekrānuzņēmums caur logu S2 (kaste, aploksnes) – trigeris uz brīdi atslēgts (dwell 999), lai neiedarbinātu ainu
await H(() => { window.hangar.office13.look.dwell = 999; window.hangar.cam.firstPerson = true; window.hangar.teleport(47.6, -10.6, 1); window.hangar.setCamera(0.05, 0.12, 2.6); });
await sleep(1500);
await shot('02b-logs-S2-kaste-vala');
await H(() => { window.hangar.office13.look.dwell = 0.8; window.hangar.office13.look.t = 0; window.hangar.cam.firstPerson = false; });
check('S2 skats bez trigera – aina vēl nav sākusies', !(await o13()).fired);
// --- 1d. stop at window S1 and look in
await H(() => window.hangar.teleport(43.6, -10.5, 1));
// pirms skatiena – kamera gar gaiteni (lai ieskata brīdis sākas tikai tagad)
await H(() => window.hangar.setCamera(-Math.PI / 2, 0.1, 3));
await sleep(700);
check('apstājies pie loga, bet skatās gar gaiteni – nenostrādā', !(await o13()).fired);
await H(() => { window.hangar.cam.firstPerson = true; window.hangar.setCamera(0, 0.1, 2.6); }); // 1. persona, yaw 0 – skatās uz ziemeļiem (logā)
await sleep(250);
await shot('02-ieskatas-loga-vala');
const ok1 = await waitFor(() => window.hangar.office13.snapshot().fired, null, 4, 50);
s = await o13();
check('ieskatoties logā – aina sākas', ok1, `log ${JSON.stringify(s.log)}`);
await waitFor(() => window.hangar.office13.snapshot().phase === 'stare', null, 3, 50);
await sleep(500);
s = await o13();
const pl = await pos();
const want = Math.atan2(pl.x - 43.75, pl.z - -17.1);
check('vadītājs pārtrauc darbu un pagriežas pret spēlētāju', s.phase === 'stare' && Math.abs(Math.atan2(Math.sin(s.lead.yaw - want), Math.cos(s.lead.yaw - want))) < 0.15 && s.blinds.every((b) => b.k === 0), `yaw ${s.lead.yaw} (vajag ${want.toFixed(2)})`);
await shot('03-pagriezas-skatas');
await waitFor(() => window.hangar.office13.snapshot().said, null, 4, 50);
s = await o13();
const bubble = await H(() => [...document.querySelectorAll('.bubble:not(.hidden)')].map((b) => b.innerText));
check('pēc pauzes pasaka repliku (EN)', s.said?.text === 'Who forgot to turn on privacy mode?' && bubble.some((b) => b.includes('privacy mode')), `${JSON.stringify(s.said)} | ${bubble.join(' / ')}`);
const stareT = s.log.find((l) => l.phase === 'stare').at; const walkT = s.log.find((l) => l.phase === 'walk')?.at;
check('īsa pauze starp pagriešanos un repliku', walkT - stareT >= 1.0, `${(walkT - stareT).toFixed(2)} s`);
await sleep(700);
await shot('04-replika-iet-pie-slezha');
await waitFor(() => window.hangar.office13.snapshot().phase === 'closing', null, 8, 50);
await sleep(700);
await shot('05-zaluzijas-laizas');
await waitFor(() => ['after', 'back', 'work'].includes(window.hangar.office13.snapshot().phase) && window.hangar.office13.snapshot().blinds.every((b) => b.k === 1), null, 6, 50);
s = await o13();
check('visas žalūzijas aizvērtas (arī ārējais logs N)', s.blinds.every((b) => b.k === 1 && Math.abs(b.height - b.full) < 0.01), JSON.stringify(s.blinds));
await sleep(400);
await shot('06-zaluzijas-ciet');
const rays1 = await H(RAYS);
check('žalūzijas pilnībā aizsedz skatu no gaiteņa (stari caur logiem)', rays1.through > 200 && rays1.inside === 0 && rays1.blind === rays1.through, JSON.stringify(rays1));
// cits skata leņķis – no gaiteņa austrumu gala, slīpi
await H(() => { window.hangar.teleport(50.0, -12.4, 1); window.hangar.setCamera(0.9, 0.1, 2.2); });
await sleep(700);
await shot('07-slipi-no-austrumiem');

// --- 1e. once per session
await waitFor(() => window.hangar.office13.snapshot().phase === 'work', null, 10, 100);
await H(() => { window.hangar.teleport(47.4, -11.2, 1); window.hangar.setCamera(0, 0.02, 2.6); });
await sleep(3000);
s = await o13();
check('otrreiz nenostrādā (vienreiz sesijā), žalūzijas paliek ciet', s.log.filter((l) => l.phase === 'turn').length === 1 && s.phase === 'work' && s.blinds.every((b) => b.k === 1) && s.done, `fāzes ${s.log.map((l) => l.phase).join('→')}`);
await H(() => { window.hangar.teleport(45.2, -10.3, 1); window.hangar.setCamera(0, 0.05, 2.6); });
await sleep(600);
await shot('08-aizvertas-durvis');

// ====================================================================== Recepcija
await H(() => { window.hangar.teleport(14.8, -8.2, 1); window.hangar.cam.firstPerson = false; window.hangar.setCamera(1.17, 0.12, 3.5); });
await sleep(300);
const rx = await H(() => ({ n: window.hangar.receptionNpc && { x: window.hangar.receptionNpc.x, z: window.hangar.receptionNpc.z, feet: window.hangar.receptionNpc.feet } }));
check('recepcioniste atrasta', !!rx.n, JSON.stringify(rx));
const ok2 = await waitFor(() => window.hangar.reception.log.length >= 1, null, 8, 100);
await shot('09-recepcija-replika1');
// sarunas laikā – staigā (W un D), griež kameru ar peli
const bubbleOn = await H(() => window.hangar.receptionNpc.bubbleTimer > 0);
const p0 = await pos();
await page.mouse.move(640, 380);
await page.keyboard.down('KeyD'); await sleep(700); await page.keyboard.up('KeyD');
await page.keyboard.down('KeyW'); await sleep(600); await page.keyboard.up('KeyW');
// kamera atpakaļ uz recepcionisti (no jaunās vietas)
await H(() => { const n = window.hangar.receptionNpc; const P = window.hangar.player; window.hangar.setCamera(Math.atan2(-(n.x - P.x), -(n.z - P.z)), 0.12, 3.5); });
await sleep(150);
const p1 = await pos();
const stillTalking = await H(() => window.hangar.receptionNpc.bubbleTimer > 0);
const dlg = await H(() => window.hangar.dialog.isOpen());
check('replikas laikā var staigāt un griezt kameru (nav dialoga)', ok2 && bubbleOn && Math.hypot(p1.x - p0.x, p1.z - p0.z) > 0.8 && !dlg, `${JSON.stringify(p0)} → ${JSON.stringify(p1)}, burbulis ${bubbleOn}/${stillTalking}, dialogs ${dlg}`);
await shot('10-recepcija-staiga-runajot');
// gaida otru repliku, turpinot staigāt pa L1 zonu
const walkPts = [[17.5, -7.0], [14.0, -6.2], [17.0, -8.6], [13.6, -7.4]];
let wi = 0;
const t0 = Date.now();
while (Date.now() - t0 < 40000) {
  const n = await H(() => window.hangar.reception.log.length);
  if (n >= 3) break;
  const [x, z] = walkPts[wi++ % walkPts.length];
  await walkPath(x, z, 1, { secs: 8 });
}
await shot('11-recepcija-replika-velak');
const log = await H(() => window.hangar.reception.log);
const keys = log.map((l) => l.key);
const distinct = new Set(keys).size;
const noRepeat = keys.every((k, i) => i === 0 || k !== keys[i - 1]);
const alternates = keys.every((k, i) => i === 0 || k.includes('.f') !== keys[i - 1].includes('.f'));
const gaps = log.slice(1).map((l, i) => +(l.at - log[i].at - log[i].secs).toFixed(1));
check('vismaz 2 dažādas replikas, bez atkārtojuma pēc kārtas, mijas Friends/angāra, ar pauzēm', distinct >= 2 && noRepeat && alternates && gaps.every((g) => g >= 5.9), `${log.map((l) => `[${l.at}s] ${l.text}`).join(' | ')} | pauzes ${gaps.join(', ')} s`);
const moved = new Set(log.map((l) => `${l.player.x},${l.player.z}`)).size;
check('replikas izskan dažādās vietās (spēlētājs kustējās)', moved >= 2, log.map((l) => `${l.player.x};${l.player.z}`).join(' '));

// LV / ET – nākamā replika izvēlētajā valodā
for (const lang of ['lv', 'et']) {
  await H((l) => window.hangar.i18n.setLanguage(l), lang);
  await H(() => { window.hangar.teleport(14.8, -8.2, 1); window.hangar.reception.timer = 0.2; });
  const n0 = await H(() => window.hangar.reception.log.length);
  await waitFor((n) => window.hangar.reception.log.length > n, n0, 5, 100);
  const last = await H(() => window.hangar.reception.log.at(-1));
  const L = await H(async (l) => (await (await fetch(`/locales/${l}.json`)).json()), lang);
  check(`replika valodā ${lang.toUpperCase()}`, L[last.key] === last.text, last.text);
  await sleep(300);
  await shot(`12-recepcija-${lang}`);
}
// Office 13 replika LV / ET valodu failos
const tl = await H(async () => Object.fromEntries(await Promise.all(['lv', 'en', 'et'].map(async (l) => [l, (await (await fetch(`/locales/${l}.json`)).json())['scene.office13.line']]))));
check('Office 13 replika 3 valodās', tl.lv === 'Kas aizmirsa ieslēgt privātuma režīmu?' && tl.et && tl.en, JSON.stringify(tl));

check('bez kļūdām konsolē', errors.length === 0, errors.slice(0, 3).join(' | '));
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ results, office13: await o13(), reception: log }, null, 2));
const fails = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - fails}/${results.length} OK → ${OUT}`);
await browser.close();
process.exit(fails ? 1 : 0);
