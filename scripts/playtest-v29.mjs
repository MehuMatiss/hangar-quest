// v29 pārlūka izspēle (Edge, Playwright).
//  A. „The Rokla Grand Prix” – jaunā trase: slaloms ap C / B / A, Sheetmetal workshop + SMW office, Bay 1 / Bay 2 storage.
//     Braucējs lapā spiež īstus taustiņus (W/S/A/D – KeyboardEvent ik kadru, kā cilvēks ar tastatūru; stūre ar spēles
//     ātrumu), sadursmes – spēles fizika. Izlaists lidmašīnas un telpas kontrolpunkts netiek ieskaitīts; vairāki brauciens –
//     spēlētāja un NPC laiki; viens brauciens ar apzinātu kļūdu.
//  B. „8 Visitors, 0 Brakes” – no Mary līdz izklīšanai, bērnu profili (pirmā kūleņa laiks / noskrietais), Amy noķer pirmo,
//     spēlētājs noķer pārējos 7 (≤ 2 nesot), pavadīšana atpakaļ uz caurlaižu punktu un saruna ar Mary.
// Palaišana: node scripts/playtest-v29.mjs [race|school|all]  (serverim jāstrādā: npm start → http://localhost:5173/)
import { chromium } from 'file:///C:/Users/bauma/OneDrive/Desktop/AircraftMechanic/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
const OUT = process.env.PLAYTEST_OUT || path.join(ROOT, '..', 'playtest-v29');
fs.mkdirSync(OUT, { recursive: true });
const BASE = process.env.PLAYTEST_URL || 'http://localhost:5173/';
const PART = process.argv[2] || 'all';
const RACES = +(process.env.RACES || 4);

const results = [];
const report = { races: [], school: [] };
const check = (name, ok, info = '') => { results.push({ name, ok: !!ok, info }); console.log(`${ok ? 'OK ' : 'FAIL'} ${name}${info ? ' – ' + info : ''}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
page.setDefaultTimeout(120000);
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
page.on('console', (m) => { if (m.type() === 'error' && !/status of 404/.test(m.text())) errors.push(m.text()); });
page.on('response', (r) => { if (r.status() === 404 && !/firebase-config.json$/.test(r.url())) errors.push('404 ' + r.url()); }); // Firebase nav konfigurēts (v28) – gaidīts
const H = (fn, arg) => page.evaluate(fn, arg);
const rs = () => H(() => window.hangar.raceState());
const sv = () => H(() => window.hangar.school.snapshot());
const st = () => H(() => window.hangar.state());
const prompt = () => H(() => window.hangar.prompt());
const hud = () => H(() => document.getElementById('quest').innerText);

async function load(lang = 'en', clear = false) {
  await page.goto(BASE + `?lang=${lang}&v29=` + Date.now());
  if (clear) { await H(() => localStorage.clear()); await page.goto(BASE + `?lang=${lang}&v29=` + Date.now()); }
  await page.waitForFunction(() => window.hangar && window.hangar.race && window.hangar.school, null, { timeout: 90000 });
  await sleep(1500);
  await H(() => { document.getElementById('overlay')?.classList.add('hidden'); });
  await H((l) => window.hangar.i18n.setLanguage(l), lang);
  await sleep(300);
}
async function shot(name) { await sleep(250); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); }
async function view(yaw, pitch, dist) { await H(([y, p, d]) => { window.hangar.cam.firstPerson = false; window.hangar.setCamera(y, p, d); }, [yaw, pitch, dist]); await sleep(400); }
async function press(code, ms = 80) { await page.keyboard.down(code); await sleep(ms); await page.keyboard.up(code); await sleep(200); }
async function waitFor(fn, arg, secs = 10, step = 150) {
  const t0 = Date.now();
  while (Date.now() - t0 < secs * 1000) { if (await H(fn, arg)) return true; await sleep(step); }
  return false;
}
async function walkPath(x, z, level = 0, r = 0.35, secs = 60, run = true) {
  const p = await H(([x, z, level, r]) => window.hangar.pathTo(x, z, level, r), [x, z, level, r]);
  if (!p) return { ok: false, why: 'nav ceļa' };
  await H((q) => window.hangar.startAutopilot(q), p);
  if (run) await page.keyboard.down('ShiftLeft');
  await page.keyboard.down('KeyW');
  const ok = await waitFor(() => window.hangar.autopilotState()?.arrived, null, secs, 100);
  await page.keyboard.up('KeyW');
  if (run) await page.keyboard.up('ShiftLeft');
  await H(() => window.hangar.stopAutopilot());
  await sleep(200);
  return { ok, n: p.length };
}

// ------------------------------------------------------------------ braucējs lapā (īsti taustiņi)
/** Uzstāda lapā braucēju: ik kadru izlemj W/S/A/D un sūta keydown/keyup (KeyboardEvent) – spēle tos lasa kā tastatūru. */
const installDriver = () => H(() => {
  if (window.__drv) return;
  const h = window.hangar;
  const tr = h.race.track;
  const prof = tr.speedProfile({ top: 11, grip: 1.7, narrow: 2.6, brake: 8 });
  const held = new Set();
  const key = (code, on) => {
    if (on === held.has(code)) return;
    if (on) held.add(code); else held.delete(code);
    window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code, key: code, bubbles: true }));
  };
  const D = window.__drv = { on: false, s: 0, hits: [], contacts: [], mistake: null, missT: 0, log: [], releaseAll: () => { for (const c of [...held]) key(c, false); } };
  let lastV = 0;
  const loop = () => {
    requestAnimationFrame(loop);
    const it = h.race.jack;
    if (!D.on || !h.race.active || !it?.ridden || h.race.state !== 'racing') { D.releaseAll(); return; }
    const n = h.race.player.progress.next;
    const lo = n > 0 ? tr.cpS[n - 1] - 4 : 0;
    D.s = tr.project(it.x, it.z, Math.max(0, Math.min(lo, D.s - 3)), Math.min(tr.length, D.s + 8)).s;
    const v = it.vel || 0;
    const jumped = Math.hypot(it.x - (D.lx ?? it.x), it.z - (D.lz ?? it.z)) > 1.0; // teleports / R – ne sadursme
    D.lx = it.x; D.lz = it.z;
    if (!jumped && lastV > 1.5 && Math.abs(v) < 0.05) {
      // ar ko saskārās: rokla mazliet uz priekšu (−v) → šķēršļa veids (wall / npc / …)
      const f = { x: -Math.sin(it.angle), z: -Math.cos(it.angle) };
      const kind = h.movables.collides(it, { x: it.x + f.x * 0.15, z: it.z + f.z * 0.15, angle: it.angle }) || h.movables.collides(it, { x: it.x - f.x * 0.15, z: it.z - f.z * 0.15, angle: it.angle }) || 'turn';
      (kind === 'npc' ? D.contacts : D.hits).push({ x: +it.x.toFixed(2), z: +it.z.toFixed(2), s: +D.s.toFixed(1), v: +lastV.toFixed(1), kind });
    }
    lastV = Math.abs(v);
    const look = Math.min(tr.clearance(D.s), tr.clearance(D.s + 2)) < 0.9 ? 0.9 : Math.max(1.6, Math.min(4.0, 1.2 + 0.3 * v));
    // NPC priekšā – apdzen pa brīvāko pusi (ja trasē vieta), citādi seko aiz tā
    const pd = tr.at(D.s);
    let off = 0;
    let follow = Infinity;
    for (const q of h.race.riders) {
      if (q.x == null || !q.logic || q.logic.progress.finished) continue;
      const ahead = (q.x - it.x) * pd.dx + (q.z - it.z) * pd.dz;
      const side = (q.x - it.x) * -pd.dz + (q.z - it.z) * pd.dx;
      if (ahead < -0.3 || ahead > 12 || Math.abs(side) > 1.2) continue;
      const room = tr.clearance(D.s + ahead) - 0.45;
      // NPC brauc ±0,65 m joslās – spēlētājs paliek uz ass; aiz tieši priekšā esoša – seko
      // tieši priekšā (uz ass, šaurā vietā) – seko; blakus joslā – paiet 0,4 m sānis, lai nepieskartos
      const stopD = (v * v) / 14 + 2.5; // bremzēšanas ceļš + rezerve
      if (Math.abs(side) < 0.35 || room < 0.5) { if (ahead < stopD) follow = Math.min(follow, q.logic.v + 0.2); } else if (Math.abs(side) < 1.0) off = Math.max(-room, Math.min(room, side > 0 ? -room : room));
    }
    D.off = (D.off || 0) + Math.max(-0.04, Math.min(0.04, off - (D.off || 0)));
    const p = tr.at(Math.min(tr.length, D.s + look), D.off);
    const want = Math.atan2(-(p.x - it.x), -(p.z - it.z));
    let e = want - it.angle;
    while (e > Math.PI) e -= 2 * Math.PI;
    while (e < -Math.PI) e += 2 * Math.PI;
    let turn = Math.abs(e) > 0.02 ? (e < 0 ? 1 : -1) : 0;
    let vt = Math.min(prof.at(D.s + 0.5), prof.at(D.s + 1.5));
    if (Math.abs(e) > 0.6) vt = Math.min(vt, 2.0);
    if (follow < Infinity) vt = Math.min(vt, follow);
    let push = v < vt - 0.15 ? 1 : v > vt + 0.4 ? -1 : 0;
    // apzināta kļūda: no s = mistake.at stūre neklausa mistake.secs s (pārbrauc pagriezienu)
    if (D.mistake && !D.mistake.done && D.s >= D.mistake.at) { D.mistake.done = true; D.missT = D.mistake.secs; D.log.push({ ev: 'mistake', s: +D.s.toFixed(1), x: +it.x.toFixed(1), z: +it.z.toFixed(1) }); }
    if (D.missT > 0) { D.missT -= 1 / 60; turn = 0; push = 1; }
    // iestrēdzis (pēc kļūdas) – R (atpakaļ trasē pie pēdējā kontrolpunkta)
    D.best = Math.max(D.best || 0, D.s);
    if (D.s > (D.bestAt || 0) + 0.5) { D.bestAt = D.s; D.noProgT = performance.now(); }
    if (performance.now() - (D.noProgT || performance.now()) > 3000) {
      D.noProgT = performance.now();
      D.log.push({ ev: 'R', s: +D.s.toFixed(1) });
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR', key: 'r', bubbles: true }));
      window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyR', key: 'r', bubbles: true }));
      D.s = n > 0 ? tr.cpS[n - 1] : 0;
      D.bestAt = D.s;
    }
    if (!D.traceT || performance.now() - D.traceT > 500) { D.traceT = performance.now(); (D.trace ||= []).push({ t: +h.race.raceTime.toFixed(1), s: +D.s.toFixed(1), x: +it.x.toFixed(2), z: +it.z.toFixed(2), a: +it.angle.toFixed(2), v: +v.toFixed(2), n, off: +(D.off || 0).toFixed(2), push, turn }); if (D.trace.length > 300) D.trace.shift(); }
    key('KeyW', push > 0);
    key('KeyS', push < 0);
    key('KeyA', turn < 0);
    key('KeyD', turn > 0);
  };
  requestAnimationFrame(loop);
});
const driver = (on, extra = {}) => H(([on, extra]) => { const D = window.__drv; const r = window.hangar.race; const n = r.player?.progress.next || 0; Object.assign(D, { on, s: n > 0 ? r.track.cpS[n - 1] : 0, contacts: [], off: 0, hits: [], log: [], mistake: null, missT: 0, bestAt: 0, noProgT: performance.now() }, extra); if (!on) D.releaseAll(); }, [on, extra]);

async function talkAndStart() {
  if (await H(() => window.hangar.race.active)) { await press('KeyX'); await waitFor(() => window.hangar.raceState().state === 'idle', null, 6, 100); }
  await H(() => window.hangar.teleport(36.2, 111.5, 0));
  await sleep(300);
  await walkPath(...(await H(() => [window.hangar.raceState().mechanic.x + 0.7, 110.75])), 0, 0.4, 20, false);
  await sleep(200);
  await press('KeyE'); await sleep(250);
  await press('KeyE'); await sleep(200);
  await press('Digit1'); await sleep(200);
  await press('KeyE'); await sleep(300);
  return waitFor(() => window.hangar.raceState().state === 'countdown', null, 5, 100);
}

/** Viens brauciens līdz rezultātiem; atgriež spēlētāja un NPC laikus. NPC laikus ieraksta, kamēr tie finišē (arī rezultātu logā). */
async function runRace(label, { mistake = null, before = null, shots = false } = {}) {
  // rezultātu logs garāks (tikai testā), lai pierakstītu arī lēnāko NPC finiša laikus
  await H(() => { window.hangar.race.cfg.resultsSeconds = 30; });
  const started = await talkAndStart();
  await installDriver();
  await waitFor(() => window.hangar.raceState().state === 'racing', null, 6, 50);
  if (before) await before();
  await driver(true, mistake ? { mistake } : {});
  const npcT = {};
  const t0 = Date.now();
  let r = null;
  let spreadAt20 = null;
  let leaders = [];
  const holds = new Set();
  const doorGhost = new Set();
  const shotAt = new Set();
  while (Date.now() - t0 < 140000) {
    r = await rs();
    for (const q of r.riders) {
      if (q.finished && q.finishTime != null && npcT[q.id] == null) npcT[q.id] = +q.finishTime.toFixed(2);
      if (q.holding) holds.add(q.id);
      if (q.inDoor) doorGhost.add(q.id);
    }
    if (r.state === 'racing' && r.riders.length && r.riders[0].next != null) {
      const lead = r.riders.slice().sort((a, b) => b.s - a.s)[0];
      if (!leaders.length || leaders[leaders.length - 1].id !== lead.id) leaders.push({ id: lead.id, style: lead.style, t: r.time });
      if (spreadAt20 == null && r.time >= 20) { const ss = r.riders.map((q) => q.s); spreadAt20 = +(Math.max(...ss) - Math.min(...ss)).toFixed(1); }
    }
    if (shots && r.player) {
      const n = r.player.next;
      const want = { 1: '03-slalom-C', 2: '04-slalom-B', 3: '05-slalom-A', 5: '06-smw-office', 7: '07-bay1-storage' }[n];
      if (want && !shotAt.has(want)) {
        shotAt.add(want);
        await H(() => window.hangar.setCamera(null, -0.32, 5.5));
        await shot(want);
      }
    }
    if (r.state === 'idle') break;
    if (r.state === 'results' && r.riders.every((q) => q.finished)) break;
    await sleep(100);
  }
  const res = r.result || (await rs()).result;
  const drv = await H(() => ({ hits: window.__drv.hits.slice(), contacts: window.__drv.contacts.slice(), log: window.__drv.log.slice() }));
  await driver(false);
  await waitFor(() => window.hangar.raceState().state === 'idle', null, 40, 200);
  const styles = Object.fromEntries((r?.riders || []).map((q) => [q.id, q.style]));
  const splits = (r?.log || []).filter((e) => e.ev === 'cp' && e.who === 'player').map((e) => e.t);
  const entry = { label, started, splits, player: res?.time ?? null, place: res?.place ?? null, medal: res?.medal ?? null, npc: Object.fromEntries(Object.entries(styles).map(([id, sty]) => [`${id} (${sty})`, npcT[id] ?? null])), spreadAt20, leaders: leaders.map((l) => `${l.style}@${l.t.toFixed(0)}s`), hits: drv.hits, contacts: drv.contacts, log: drv.log, holds: [...holds], doorGhost: [...doorGhost], playerLog: r?.player?.log };
  report.races.push(entry);
  console.log(`   ${label}: player ${entry.player}s (place ${entry.place}) NPC ${JSON.stringify(entry.npc)} splits ${splits.join(' ')}, spread@20s ${spreadAt20} m, wall hits ${drv.hits.length}, rider contacts ${drv.contacts.length}, leaders ${entry.leaders.join(' → ')}`);
  return entry;
}

// ====================================================================== A. Sacīkstes
if (PART === 'race' || PART === 'all') {
  await load('en', true);
  const C = await H(() => window.hangar.race.cfg.checkpoints.map((c) => ({ x: c.x, z: c.z, key: c.key })));
  check('Race: 9 kontrolpunkti (C, B, A, darbnīca, SMW, gaitenis, Bay 1, Bay 2, finišs)', C.map((c) => c.key).join(',') === 'cWest,bEast,aWest,shop,smw,corridor,bay1,bay2,finish', C.map((c) => c.key).join(','));
  // --- izlaišanas pārbaudes vienā sacīkstē
  let skipInfo = {};
  const place = (x, z, yawDeg = 0) => H(([x, z, a]) => {
    const h = window.hangar; const it = h.race.jack;
    Object.assign(it, { x, z, angle: (a * Math.PI) / 180, vel: 0 });
    h.movables.sync(it);
    const rp = h.lifters.ridePoint(it);
    Object.assign(h.player, { x: rp.x, z: rp.z });
  }, [x, z, yawDeg]);
  const started = await talkAndStart();
  check('Race: sākas (atskaite)', started);
  await installDriver();
  await waitFor(() => window.hangar.raceState().state === 'racing', null, 6, 50);
  await H(() => window.hangar.setCamera(Math.PI / 2, -0.25, 7));
  await shot('01-start');
  // 1) izlaiž C (lidmašīnu): rokla pie B un A kontrolpunktiem – nākamais paliek 1/9
  await place(C[1].x, C[1].z + 0.5); await sleep(500);
  await place(C[2].x, C[2].z + 0.5); await sleep(500);
  let r = await rs();
  skipInfo.aircraft = { next: r.player.next, log: r.player.log };
  check('Skip: izlaižot lidmašīnu C, B un A kontrolpunkti netiek ieskaitīti', r.player.next === 0 && r.player.log.length === 0, JSON.stringify(skipInfo.aircraft));
  let hd = await hud();
  check('HUD: „Next checkpoint: 1/9” + norāde „pass aircraft C on its west (nose) side”', /Next checkpoint: 1\/9/.test(hd) && /pass aircraft C on its west/.test(hd), hd.replace(/\n/g, ' | '));
  await press('KeyR');
  await sleep(300);
  // 2) braucējs līdz darbnīcai (CP4 ieskaitīts), tad izlaiž SMW office: rokla gaitenī un Bay 1 – neieskaita
  await driver(true);
  const toShop = await waitFor(() => window.hangar.raceState().player.next >= 4, null, 60, 100);
  await driver(false);
  await sleep(200);
  r = await rs();
  check('Drive: braucējs ar taustiņiem iziet slalomu C → B → A un iebrauc darbnīcā (CP 1–4)', toShop && JSON.stringify(r.player.log) === '[0,1,2,3]', JSON.stringify(r.player.log));
  await place(C[5].x, C[5].z, 0); await sleep(500);
  await place(27.2, -3.0, 0); await sleep(300);
  await place(C[6].x, C[6].z + 0.3, 0); await sleep(500);
  await place(C[7].x, C[7].z + 0.3, 0); await sleep(500);
  await place(C[8].x, C[8].z, 90); await sleep(500);
  r = await rs();
  skipInfo.room = { next: r.player.next, log: r.player.log, state: r.state };
  check('Skip: izlaižot SMW office, gaitenis, Bay 1, Bay 2 un finišs netiek ieskaitīti', r.player.next === 4 && r.state === 'racing' && !r.player.finished, JSON.stringify(skipInfo.room));
  hd = await hud();
  check('HUD: „Next checkpoint: 5/9” + SMW office norāde', /Next checkpoint: 5\/9/.test(hd) && /SMW office/.test(hd), hd.replace(/\n/g, ' | '));
  // R – atpakaļ trasē pie pēdējā ieskaitītā (darbnīca), turpina un pabeidz
  await press('KeyR');
  await sleep(300);
  const back = await rs();
  check('R: atpakaļ trasē pie darbnīcas kontrolpunkta (ne tālāk)', Math.hypot(back.jack.x - C[3].x, back.jack.z - C[3].z) < 7 && back.player.next === 4, JSON.stringify(back.jack));
  await driver(true);
  const fin = await waitFor(() => window.hangar.raceState().state !== 'racing', null, 90, 150);
  const drv = await H(() => ({ hits: window.__drv.hits.slice(), contacts: window.__drv.contacts.slice(), log: window.__drv.log.slice() }));
  await driver(false);
  r = await rs();
  if (!fin) console.log('TRACE', JSON.stringify(await H(() => window.__drv.trace.slice(-40))));
  check('Skip-run: pēc atgriešanās visi kontrolpunkti secībā, finišs', fin && JSON.stringify(r.player.log) === JSON.stringify([...Array(9).keys()]) && r.result, JSON.stringify({ log: r.player.log, result: r.result, hits: drv.hits }));
  report.skipRun = { skipInfo, result: r.result, hits: drv.hits };
  await waitFor(() => window.hangar.raceState().state === 'idle', null, 12, 200);

  // --- vairāki tīri brauciens + viens ar kļūdu
  const clean = [];
  for (let i = 1; i <= RACES; i++) clean.push(await runRace(`clean ${i}`, { shots: i === 1 }));
  const mistakeAt = await H(() => window.hangar.race.track.cpS[5] + 14); // pagrieziens uz Bay 1 storage
  const bad = await runRace('mistake (steering off 0.9 s before Bay 1 storage)', { mistake: { at: mistakeAt, secs: 0.9 } });
  const bad2At = await H(() => window.hangar.race.track.cpS[1] - 6); // B austrumu puse – pagrieziens
  const bad2 = await runRace('mistake (steering off 1.0 s at B)', { mistake: { at: bad2At, secs: 1.0 } });

  const cleanOk = clean.filter((e) => e.player != null);
  check('Clean: visi brauciens finišēja, ne viena sadursme ar sienu / plauktu / durvīm (kontakti ar braucējiem – atsevišķi)', cleanOk.length === clean.length && clean.every((e) => e.hits.length === 0), JSON.stringify(clean.map((e) => ({ t: e.player, hits: e.hits, contacts: e.contacts.length }))));
  check('Clean: tīrs brauciens uzvar (1. vieta) vairumā sacīkšu', clean.filter((e) => e.place === 1).length >= Math.ceil(clean.length * 0.75), clean.map((e) => `${e.player}s→${e.place}`).join(', '));
  const npcAll = clean.flatMap((e) => Object.values(e.npc).filter((v) => v != null));
  check('NPC: visi finišē; laiki izkliedēti (> 0,8 s starp ātrāko un lēnāko vidēji)', clean.every((e) => Object.values(e.npc).every((v) => v != null)) && clean.every((e) => { const v = Object.values(e.npc); return Math.max(...v) - Math.min(...v) > 0.8; }), JSON.stringify(clean.map((e) => e.npc)));
  check('NPC: braucēji izklīst pa trasi (izkliede 20. sekundē > 8 m)', clean.every((e) => e.spreadAt20 > 8), clean.map((e) => e.spreadAt20).join(', '));
  check('NPC: līderis mainās sacīkstes laikā (profili strādā dažādos posmos)', clean.some((e) => new Set(e.leaders.map((l) => l.split('@')[0])).size >= 2), clean.map((e) => e.leaders.join(' → ')).join(' | '));
  check('Mistake: ar kļūdu spēlētājs zaudē 1. vietu', [bad, bad2].filter((e) => e.place !== 1).length >= 1 && [bad, bad2].every((e) => e.player == null || e.player > Math.min(...cleanOk.map((q) => q.player))), JSON.stringify([bad, bad2].map((e) => ({ t: e.player, place: e.place, log: e.log }))));
  // konusi, zīmes, IN/OUT
  const mk = await rs();
  check('Marķējums: konusi un 3 slaloma zīmes (C ←, B →, A ←)', mk.cones >= 20 && mk.signs.map((s) => `${s.aircraft}${s.arrow}`).join(',') === 'Cleft,Bright,Aleft', JSON.stringify({ cones: mk.cones, signs: mk.signs }));
  // ekrānuzņēmumi marķējumam (sacīkstes laikā, kamera virs)
  await talkAndStart();
  await waitFor(() => window.hangar.raceState().state === 'racing', null, 6, 50);
  for (const [name, x, z, yaw] of [['08-bay2-in-out', 42.5, 4.5, 0], ['09-smw-turnaround', 9.0, -15.6, -Math.PI / 2], ['10-slalom-B-sign', 49.0, 66.0, 0]]) {
    await place(x, z, (yaw * 180) / Math.PI);
    await H(([y]) => { window.hangar.cam.firstPerson = false; window.hangar.setCamera(y, 0.5, 8); }, [yaw]);
    await shot(name);
  }
  await press('KeyX');
  await waitFor(() => window.hangar.raceState().state === 'idle', null, 6, 100);
}

// ====================================================================== B. Minikvests
async function catchOne(maxAttempts = 12) {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const tg = await H(() => {
      const h = window.hangar; const sc = h.school; const pl = h.player;
      let best = null;
      for (const k of sc.free()) {
        if (k.reserved) continue;
        const score = Math.hypot(k.s.x - pl.x, k.s.z - pl.z) - (k.mode === 'sit' ? (k.dur - k.t) * 6 : 0);
        if (!best || score < best.score) best = { x: k.s.x, z: k.s.z, score, mode: k.mode, i: k.i };
      }
      return best;
    });
    if (!tg) return { ok: false, why: 'nav brīvu bērnu' };
    const before = (await sv()).carrying;
    const pth = await H(([x, z]) => window.hangar.pathTo(x, z, 0, 1.1), [tg.x, tg.z]);
    if (pth) {
      await H((q) => window.hangar.startAutopilot(q), pth);
      await page.keyboard.down('ShiftLeft');
      await page.keyboard.down('KeyW');
      await waitFor(() => /catch the kid/.test(window.hangar.prompt()) || window.hangar.autopilotState()?.arrived, null, 12, 60);
      await page.keyboard.up('KeyW');
      await page.keyboard.up('ShiftLeft');
      await H(() => window.hangar.stopAutopilot());
    }
    if (/catch the kid/.test(await prompt())) {
      await press('KeyE');
      const after = (await sv()).carrying;
      if (after === before + 1) return { ok: true, attempt, kid: await H(() => { const sc = window.hangar.school; return sc.carried().map((q) => q.i); }) };
    }
  }
  return { ok: false, why: `neizdevās ${maxAttempts} mēģinājumos` };
}

async function schoolRun(n) {
  await load('en', true);
  const mary = await H(() => { const q = window.hangar.npcs.byId('HR-MARY'); return { x: q.talk.x, z: q.talk.z }; });
  await H(([x, z]) => window.hangar.teleport(x, z, 1), [mary.x, mary.z]);
  await sleep(800);
  await waitFor(() => /Mary/.test(window.hangar.prompt()), null, 6, 100);
  await press('KeyE'); await press('KeyE'); await press('Digit1'); await press('KeyE'); await press('KeyE');
  await waitFor(() => window.hangar.school.phase === 'lead', null, 5, 100);
  await sleep(800);
  const s0 = await sv();
  check(`School ${n}: pie caurlaižu punkta – 8 bērni rindā`, s0.phase === 'lead' && s0.kids.filter((k) => k.mode === 'line').length === 8, s0.phase);
  await walkPath(61.5, 108.2, 0, 0.5, 60, false);
  if ((await sv()).phase !== 'chase') await walkPath(60.0, 104.5, 0, 0.5, 20, false);
  const trig = await waitFor(() => window.hangar.school.phase === 'chase', null, 8);
  check(`School ${n}: ieejot zālē – izklīšana`, trig);
  const tChase = Date.now();
  if (n === 1) { await sleep(600); await view(Math.PI - 0.2, 0.55, 16); await shot('11-scatter'); }
  // novēro līdz visi 7 ir pakrituši pirmo reizi (vai 8 s): profili, kūleņu laiki, pozīcijas
  const bad = [];
  const tumbleAt = {};
  let firstFrame = null;
  for (let i = 0; i < 60; i++) {
    const r = await H(() => {
      const h = window.hangar; const sc = h.school; const Z = sc.layout.hall;
      return sc.kids.map((k) => ({ i: k.i, m: k.mode, x: k.s.x, z: k.s.z, f: k.s.feet, st: k.stats ? { ...k.stats } : null, style: sc.profile(k)?.style || 'amy-first',
        bad: ['sprint', 'sit', 'tumble', 'getup'].includes(k.mode) && (h.physics.blocked(k.s.x, k.s.z, Math.max(0, k.s.feet)) || Math.abs(k.s.feet) > 0.5 || k.s.x < Z.x[0] + 0.3 || k.s.x > Z.x[1] - 0.3 || k.s.z < Z.z[0] + 0.3 || k.s.z > Z.z[1] - 0.3 || sc.forbidden(k.s.x, k.s.z)) }));
    });
    firstFrame ||= r;
    for (const k of r) {
      if (k.bad) bad.push(`${k.i}:${k.m}@${k.x.toFixed(1)},${k.z.toFixed(1)},${k.f.toFixed(2)}`);
      if (k.st?.firstTumbleT != null && tumbleAt[k.i] == null) tumbleAt[k.i] = { t: k.st.firstTumbleT, run: k.st.firstRun, style: k.style, why: k.st.firstWhy };
    }
    if (n === 1 && i === 10) { await view(Math.PI - 0.2, 0.5, 14); await shot('12-long-runs'); }
    if (Object.keys(tumbleAt).length >= 8) break;
    await sleep(150);
  }
  const seven = Object.entries(tumbleAt).filter(([i]) => +i > 0).map(([i, v]) => ({ i: +i, ...v }));
  const ts = seven.map((k) => k.t).sort((a, b) => a - b);
  let maxIn05 = 0;
  for (let a = 0; a < ts.length; a++) maxIn05 = Math.max(maxIn05, ts.filter((t) => t >= ts[a] && t < ts[a] + 0.5).length);
  check(`School ${n}: 7 bērni – pirmais kūlenis vēlāk un tālāk nekā v24 (≥ 1,4 s, vid. ≥ 15 m)`, seven.length === 7 && Math.min(...ts) >= 1.4 && seven.reduce((a, k) => a + k.run, 0) / 7 >= 15, JSON.stringify(seven));
  check(`School ${n}: kūleņi nesakrīt (≤ 3 bērni vienā 0,5 s logā, kopā izkliede ≥ 1 s)`, maxIn05 <= 3 && ts[ts.length - 1] - ts[0] >= 1.0, `${ts.join(', ')} max/0.5s ${maxIn05}`);
  check(`School ${n}: bērni uz zāles grīdas, ne kāpnēs / žogos / sienās`, bad.length === 0, bad.slice(0, 5).join(' | '));
  const amyOk = await waitFor(() => window.hangar.school.amyState === 'guard', null, 70, 300);
  check(`School ${n}: Amy noķer pirmo (Reunited 1/8)`, amyOk && (await sv()).reunited === 1 && (await sv()).kids[0].mode === 'pen');
  // ķer 7: pa 2, „Set down”
  const tCatch = Date.now();
  let rounds = 0;
  let attempts = 0;
  let maxCarry = 0;
  const catches = [];
  while ((await sv()).reunited < 8 && rounds < 8) {
    rounds++;
    const left = 8 - (await sv()).reunited - (await sv()).carrying;
    const ca = await catchOne();
    attempts += (ca.attempt ?? 12) + 1;
    if (!ca.ok) { check(`School ${n}: kārta ${rounds} ķeršana`, false, JSON.stringify(ca)); break; }
    for (const i of ca.kid) if (!catches.includes(i)) catches.push(i);
    if (left > 1) { const cb = await catchOne(); attempts += (cb.attempt ?? 12) + 1; if (cb.ok) for (const i of cb.kid) if (!catches.includes(i)) catches.push(i); }
    maxCarry = Math.max(maxCarry, (await sv()).carrying);
    // trešo nevar
    const third = await H(() => { const sc = window.hangar.school; return sc.carrying() >= 2 ? sc.interaction(window.hangar.player) : 'skip'; });
    if (third !== 'skip' && third !== null) check(`School ${n}: nesot 2, trešo noķert nevar`, false, JSON.stringify(third));
    if (n === 1 && rounds === 1) { await view((await st()).yaw + Math.PI * 0.75, 0.2, 3.4); await shot('13-carry-two'); }
    await walkPath(66.75, 65.6, 0, 0.8, 60, true);
    if (/Set down/.test(await prompt())) await press('KeyE');
  }
  const s1 = await sv();
  const catchSecs = +((Date.now() - tCatch) / 1000).toFixed(1);
  check(`School ${n}: visi 7 noķerti (≤ 2 nesot), galvu skaits 8/8`, s1.reunited === 8 && maxCarry <= 2 && new Set(catches).size === 7, `reunited ${s1.reunited}, carry max ${maxCarry}, caught ${catches.join(',')}, ${catchSecs}s, attempts ${attempts}`);
  if (n === 1) { await view(-Math.PI / 2 - 0.5, 0.45, 6); await shot('14-all-in-pen'); }
  const esc = await waitFor(() => window.hangar.school.phase === 'escort', null, 5);
  check(`School ${n}: pavadīšana sākas`, esc && /Escort the group back to the security gate/.test(await hud()));
  const w = await walkPath(79.0, 136.8, 0, 1.0, 90, false);
  await sleep(600);
  const s2 = await sv();
  const p = await st();
  check(`School ${n}: grupa atvesta pie caurlaižu punkta pāros`, w.ok && s2.phase === 'report' && s2.kids.every((k) => k.mode === 'line' && Math.hypot(k.x - p.x, k.z - p.z) < 10), `${w.ok} ${s2.phase}`);
  if (n === 1) { await view(Math.PI / 2 + 0.6, 0.25, 7); await shot('15-back-at-gate'); }
  const gmp = await H(() => { const q = window.hangar.npcs.byId('mary'); return { x: q.x, z: q.z }; });
  await walkPath(gmp.x + 1.0, gmp.z - 0.4, 0, 0.5, 10, false);
  await press('KeyE'); await press('KeyE'); await press('Digit1'); await press('KeyE'); await press('KeyE');
  await sleep(400);
  const s3 = await sv();
  check(`School ${n}: minikvests pabeigts`, s3.phase === 'done' && s3.completed, s3.phase);
  const entry = { run: n, chaseToAllCaught: +((Date.now() - tChase) / 1000).toFixed(1), catchSecs, attempts, rounds, firstTumbles: seven.sort((a, b) => a.i - b.i).map((k) => `${k.style} ${k.t}s/${k.run}m`), recovered: s3.kids.map((k) => k.recovered) };
  report.school.push(entry);
  console.log('   ', JSON.stringify(entry));
}
if (PART === 'school' || PART === 'all') {
  const N = +(process.env.SCHOOL_RUNS || 3);
  for (let n = 1; n <= N; n++) await schoolRun(n);
}

check('Bez JS kļūdām', errors.length === 0, errors.slice(0, 3).join(' || '));
fs.writeFileSync(path.join(OUT, `results-${PART}.json`), JSON.stringify({ results, errors, report }, null, 2));
const fails = results.filter((q) => !q.ok);
console.log(`\n${results.length - fails.length}/${results.length} OK`);
await browser.close();
process.exit(fails.length ? 1 : 0);
