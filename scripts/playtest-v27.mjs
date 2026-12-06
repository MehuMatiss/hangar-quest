// v27 pārlūka izspēle (Edge, Playwright): Meeting room 1 – ieiet, iziet, ieiet vēlreiz (+ ātra iziešana / ienākšana);
// „The Rokla Grand Prix” – atteikt, piekrist, 5 braucēji uz starta, atskaite (stāv), kontrolpunktu secība (izlaist nevar),
// NPC atgriešana trasē, finišs un medaļa, medaļa žurnālā pēc pārlādes, atkārtots brauciens un iziešana (X).
// Palaišana: node scripts/playtest-v27.mjs  (serverim jāstrādā: npm start → http://localhost:5173/)
import { chromium } from 'file:///C:/Users/bauma/OneDrive/Desktop/AircraftMechanic/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
const OUT = process.env.PLAYTEST_OUT || path.join(ROOT, '..', 'playtest-v27');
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
const pos = () => H(() => ({ x: +window.hangar.player.x.toFixed(2), z: +window.hangar.player.z.toFixed(2), feet: +window.hangar.player.feet.toFixed(2) }));
const prompt = () => H(() => window.hangar.prompt());
const flashText = () => H(() => { const f = document.getElementById('flash'); return f.classList.contains('hidden') ? '' : f.textContent; });
const bubbles = () => H(() => [...document.querySelectorAll('.bubble')].filter((b) => !b.classList.contains('hidden')).map((b) => b.textContent));
const mtg = () => H(() => window.hangar.meetingState());
const rs = () => H(() => window.hangar.raceState());
const hud = () => H(() => document.getElementById('quest').innerText);

async function load(lang = 'en', clear = false) {
  await page.goto(BASE + `?lang=${lang}&v27=` + Date.now());
  if (clear) { await H(() => localStorage.clear()); await page.goto(BASE + `?lang=${lang}&v27=` + Date.now()); }
  await page.waitForFunction(() => window.hangar && window.hangar.race && window.hangar.meetingRoom, null, { timeout: 90000 });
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
async function walkPath(x, z, level, { secs = 60, r = 0.35 } = {}) {
  const p = await H(([x, z, level, r]) => window.hangar.pathTo(x, z, level, r), [x, z, level, r]);
  if (!p) return { ok: false, why: 'nav ceļa' };
  await H((q) => window.hangar.startAutopilot(q), p);
  await page.keyboard.down('KeyW');
  const t0 = Date.now();
  let ok = false;
  while (Date.now() - t0 < secs * 1000) {
    if (await H(() => window.hangar.autopilotState()?.arrived)) { ok = true; break; }
    await sleep(100);
  }
  await page.keyboard.up('KeyW');
  await H(() => window.hangar.stopAutopilot());
  await sleep(250);
  return { ok, n: p.length };
}

// ================================================================ 1. Meeting room
await load('en', true);
await H(() => window.hangar.teleport(10.25, -7.0, 1));
await sleep(600);
check('Meeting: slaids sākumā „plan”, fāze meeting', await waitFor(() => { const m = window.hangar.meetingState(); return m.phase === 'meeting' && m.shown === 'plan'; }, null, 5));
// ārā – saruna (burbuļi ar mtg.* tekstiem); kamera pret telpu (burbuļi aiz kameras netiek rādīti)
await H(() => { window.hangar.cam.firstPerson = true; window.hangar.setCamera(Math.PI * 0.8, -0.05); });
await sleep(400);
const talkOk = await waitFor(() => [...document.querySelectorAll('.bubble')].some((b) => !b.classList.contains('hidden') && /Slide four|Simple is good|reduce salaries|synergy|hangar doesn|Nobody ever|close the door/.test(b.textContent)), null, 12);
check('Meeting: ārā dzirdama saruna par izmaksu plānu', talkOk, JSON.stringify(await bubbles()));
await shot('01-meeting-outside-plan');
// ieiet (īstas kustības taustiņi, autopilots groza kameru)
let w = await walkPath(11.6, -4.0, 1, { secs: 20 });
check('Meeting: spēlētājs ieiet telpā ar kustību', w.ok, JSON.stringify(await pos()));
const st1 = await mtg();
check('Meeting: ienākot – saruna apstājas, visi skatās (stare)', ['stare', 'reach', 'line', 'cheerful'].includes(st1.phase) && st1.visits === 1, JSON.stringify({ phase: st1.phase, heads: st1.attendeeHeads }));
// pauzes laikā kustība un kamera strādā
const pA = await pos();
await page.keyboard.down('KeyS'); await sleep(250); await page.keyboard.up('KeyS');
await H(() => window.hangar.setCamera(Math.PI / 2 + 0.25, -0.05));
const pB = await pos();
check('Meeting: kustība darbojas ainas laikā', Math.hypot(pB.x - pA.x, pB.z - pA.z) > 0.2, `${JSON.stringify(pA)} → ${JSON.stringify(pB)}`);
await waitFor(() => window.hangar.meetingState().phase === 'reach', null, 4, 50);
const reachS = await mtg();
await sleep(900);
const reachS2 = await mtg();
check('Meeting: prezentētājs lēnām ceļ pulti (roka paceļas)', reachS2.presenterArm < reachS.presenterArm - 0.2 && reachS2.shown === 'plan', `${reachS.presenterArm} → ${reachS2.presenterArm}`);
const clicked = await waitFor(() => window.hangar.meetingState().shown === 'happy', null, 4, 50);
check('Meeting: slaids nomainās uz varavīksnēm / vienradžiem / lidmašīnām', clicked);
const lineOk = await waitFor(() => [...document.querySelectorAll('.bubble')].some((b) => !b.classList.contains('hidden') && b.textContent.includes('As I was saying, the outlook is extremely colorful.')), null, 3, 50);
check('Meeting: „As I was saying, the outlook is extremely colorful.”', lineOk, JSON.stringify(await bubbles()));
await H(() => { window.hangar.cam.firstPerson = true; window.hangar.setCamera(Math.PI / 2 + 0.12, -0.08); });
await sleep(300);
await shot('02-meeting-inside-happy');
// iziet
w = await walkPath(10.25, -7.2, 1, { secs: 20 });
check('Meeting: iziet', w.ok && (await mtg()).phase === 'leaving');
await sleep(1200);
check('Meeting: pēc ~1 s vēl jautrais slaids (gaida pāris sekundes)', (await mtg()).shown === 'happy');
const restored = await waitFor(() => { const m = window.hangar.meetingState(); return m.shown === 'plan' && m.phase === 'meeting'; }, null, 4, 50);
check('Meeting: pēc pāris sekundēm sākotnējais slaids un sanāksme turpinās', restored, JSON.stringify((await mtg()).log.slice(-3)));
await H(() => window.hangar.setCamera(Math.PI * 0.8, -0.05)); // burbuļi aiz kameras netiek rādīti
const resumeTalk = await waitFor(() => window.hangar.meetingState().talkIdx > 0 && [...document.querySelectorAll('.bubble')].some((b) => !b.classList.contains('hidden') && /Slide four|Simple|salaries|synergy|hangar|Nobody|door/.test(b.textContent)), null, 8);
check('Meeting: saruna atsākas', resumeTalk);
await H(() => window.hangar.teleport(11.6, -4.3, 1));
await H(() => { window.hangar.cam.firstPerson = true; window.hangar.setCamera(Math.PI / 2 + 0.12, -0.08); });
await sleep(250);
await shot('03-meeting-on-reentry');
await H(() => window.hangar.teleport(10.25, -7.2, 1)); // pauzes laikā ārā – pults netiek nospiesta
await waitFor(() => window.hangar.meetingState().phase === 'meeting', null, 6);
// ieiet vēlreiz – atkārtojas
w = await walkPath(11.6, -4.0, 1, { secs: 20 });
const again = await waitFor(() => { const m = window.hangar.meetingState(); return m.shown === 'happy' && m.clicks === 2 && m.lines === 2; }, null, 7, 50);
check('Meeting: otrajā ienākšanā aina atkārtojas (2. klikšķis un rinda)', w.ok && again, JSON.stringify({ visits: (await mtg()).visits, clicks: (await mtg()).clicks }));
// ātri ārā un atpakaļ – nekas nesakrājas, rinda neatkārtojas
// (teleports – lai iziešana tiešām ir īsāka par resumeDelay; autopilota soļi headless režīmā var ilgt > 2,5 s)
await H(() => window.hangar.teleport(10.25, -6.2, 1));
await sleep(600);
check('Meeting: ātri ārā – gaida (leaving), slaids vēl jautrais', (await mtg()).phase === 'leaving' && (await mtg()).shown === 'happy');
await H(() => window.hangar.teleport(11.6, -4.0, 1));
await sleep(2500);
let m3 = await mtg();
check('Meeting: ātra iziešana / ienākšana – slaids paliek, rinda un klikšķis neatkārtojas', m3.clicks === 2 && m3.lines === 2 && m3.shown === 'happy' && m3.phase === 'cheerful', JSON.stringify({ phase: m3.phase, clicks: m3.clicks, lines: m3.lines }));
await walkPath(10.25, -7.2, 1, { secs: 10 });
await waitFor(() => window.hangar.meetingState().phase === 'meeting', null, 5);
// ieiet un iziet pauzes laikā (pirms pults) – pults netiek nospiesta
await walkPath(11.6, -4.0, 1, { secs: 10 });
await walkPath(10.25, -7.2, 1, { secs: 10 });
m3 = await mtg();
await waitFor(() => window.hangar.meetingState().phase === 'meeting', null, 5);
const m4 = await mtg();
check('Meeting: iziešana pauzes laikā – bez klikšķa, atpakaļ sanāksmē', m4.clicks === m3.clicks && m4.phase === 'meeting' && m4.shown === 'plan', JSON.stringify({ before: m3.clicks, after: m4.clicks, phase: m4.phase }));
// LV teksti uz slaida (pārzīmē)
await H(() => window.hangar.i18n.setLanguage('lv'));
await sleep(300);
const slideLv = await H(() => window.hangar.meetingRoom.canvases.plan.toDataURL().length);
await H(() => window.hangar.i18n.setLanguage('en'));
await sleep(200);
const slideEn = await H(() => window.hangar.meetingRoom.canvases.plan.toDataURL().length);
check('Meeting: slaida teksts pārzīmēts citā valodā', slideLv !== slideEn, `${slideLv} vs ${slideEn}`);
await H(() => { window.hangar.cam.firstPerson = false; });

// ================================================================ 2. Sacīkstes
await H(() => window.hangar.teleport(33.75, 106.5, 0));
await sleep(500);
w = await walkPath(...(await H(() => [window.hangar.raceState().mechanic.x + 0.7, 110.75])), 0, { secs: 20, r: 0.4 });
await sleep(300);
const pr = await prompt();
check('Race: pie mehāniķa – „Talk to Gints”', /Gints/.test(pr), `${pr} @ ${JSON.stringify(await pos())}`);
await H(() => window.hangar.setCamera(-Math.PI / 2 + 0.4, -0.1));
await sleep(300);
await shot('04-race-mechanic');
// atteikt
await page.keyboard.press('KeyE');
await sleep(300);
const d1 = await H(() => window.hangar.dialog.state());
check('Race: piedāvājums – precīzā rinda', d1?.line?.text === 'Four of us are having a race. We could use a fifth person with questionable judgment.', d1?.line?.text);
await page.keyboard.press('KeyE');
await sleep(200);
const d2 = await H(() => window.hangar.dialog.state());
const optsText = await H(() => document.getElementById('dialog').innerText);
check('Race: izvēles „I’m in” un „Maybe later”', d2?.choosing && /I’m in/.test(optsText) && /Maybe later/.test(optsText), optsText.replace(/\n/g, ' | '));
await page.keyboard.press('Digit2');
await sleep(200);
await page.keyboard.press('KeyE'); // spēlētāja rinda → mehāniķa atbilde
await sleep(200);
await page.keyboard.press('KeyE'); // aizver
await sleep(400);
let r = await rs();
check('Race: atteikums – sacīkstes nesākas, rokla paslēpta', r.state === 'idle' && r.jack.hidden && !(await H(() => window.hangar.dialog.isOpen())), JSON.stringify({ state: r.state, jack: r.jack }));
// piekrist
await page.keyboard.press('KeyE');
await sleep(300);
await page.keyboard.press('KeyE');
await sleep(200);
await page.keyboard.press('Digit1');
await sleep(200);
await page.keyboard.press('KeyE');
await sleep(500);
r = await rs();
const st0 = await H(() => window.hangar.state());
check('Race: piekrītot – sacīkšu instance, atskaite', r.state === 'countdown', r.state);
check('Race: 5 braucēji uz starta līnijas (spēlētājs + 4 NPC uz roklām)', r.jack.ridden && st0.held === 'RJ-RACE' && r.riders.filter((q) => q.visible).length === 4 && r.riders.every((q) => Math.abs(q.x - 41) < 0.6) && Math.abs(r.jack.x - 41) < 0.1, JSON.stringify({ jack: r.jack, riders: r.riders.map((q) => [q.x, q.z]) }));
const big = await H(() => document.getElementById('raceBig').textContent);
check('Race: atskaite redzama (3-2-1)', /^[123]$/.test(big), big);
await H(() => window.hangar.setCamera(Math.PI / 2, -0.25, 7));
await sleep(200);
await shot('05-race-start-grid');
// atskaites laikā W – nebrauc
await page.keyboard.down('KeyW');
await sleep(800);
const jx = (await rs()).jack.x;
check('Race: atskaites laikā rokla stāv', Math.abs(jx - 41) < 0.05, String(jx));
await page.keyboard.up('KeyW');
await waitFor(() => window.hangar.raceState().state === 'racing', null, 5, 50);
check('Race: GO', (await H(() => document.getElementById('raceBig').textContent)).includes('GO'));
// kontrolpunktu secība: pārceļ roklu uz 3. kontrolpunktu – neieskaita
const skip = await H(() => {
  const h = window.hangar;
  const c = h.race.cfg.checkpoints[2];
  const it = h.race.jack;
  Object.assign(it, { x: c.x, z: c.z + 1.0 });
  h.movables.sync(it);
  const rp = h.lifters.ridePoint(it);
  Object.assign(h.player, { x: rp.x, z: rp.z });
  return { x: c.x, z: c.z };
});
await sleep(600);
r = await rs();
check('Race: pie 3. kontrolpunkta, izlaižot 1. un 2. – netiek ieskaitīts', r.player.next === 0, JSON.stringify({ next: r.player.next, at: skip }));
const hudNow = await hud();
check('Race: HUD rāda nākamo kontrolpunktu un vietu', /Next checkpoint: 1\/11/.test(hudNow) && /Place: \d\/5/.test(hudNow), hudNow.replace(/\n/g, ' | '));
// R – atpakaļ trasē (pie starta, jo neviens kontrolpunkts nav ieskaitīts)
await page.keyboard.press('KeyR');
await sleep(300);
r = await rs();
check('Race: R – atpakaļ trasē pie pēdējā kontrolpunkta (starts)', Math.hypot(r.jack.x - 40.5, r.jack.z - 103.5) < 3 && r.player.next === 0, JSON.stringify(r.jack));
// braukšana: īsti taustiņi (W – grūdieni), stūrēšanu testā vada palīgs (rokla pagriežas pret trases punktu priekšā);
// kustība un sadursmes – spēles lifters.ride
const installSteer = () => H(() => {
  if (window.__steer) return;
  const h = window.hangar;
  const tr = h.race.track;
  window.__steer = setInterval(() => {
    const it = h.race.jack;
    if (!h.race.active || !it.ridden) return;
    const n = h.race.player.progress.next;
    const lo = n > 0 ? tr.cpS[n - 1] - 4 : 0;
    const s = tr.project(it.x, it.z, Math.max(0, lo), tr.cpS[Math.min(n, tr.cpS.length - 1)] + 4).s;
    const p = tr.at(Math.min(tr.length, s + 2.6));
    it.angle = Math.atan2(-(p.x - it.x), -(p.z - it.z));
  }, 16);
});
await installSteer();
await page.keyboard.down('KeyW');
const cpSeen = [];
let lastNext = 0;
const tRace = Date.now();
while (Date.now() - tRace < 60000) {
  r = await rs();
  if (r.player && r.player.next !== lastNext) { cpSeen.push(r.player.next); lastNext = r.player.next; }
  if (r.state !== 'racing') break;
  if (cpSeen.length === 4 && !fs.existsSync(path.join(OUT, '06-race-midway.png'))) { await H(() => window.hangar.setCamera(null, -0.3, 6)); await shot('06-race-midway'); }
  await sleep(80);
}
await page.keyboard.up('KeyW');
r = await rs();
check('Race: spēlētājs ieskaitīja visus kontrolpunktus secībā', JSON.stringify(r.player.log) === JSON.stringify([...Array(11).keys()]), JSON.stringify(r.player.log));
check('Race: finišs → rezultāts', r.state === 'results' && r.result?.place >= 1, JSON.stringify(r.result));
const npcOrder = r.riders.every((q) => JSON.stringify(q.log) === JSON.stringify([...Array(q.log.length).keys()]));
check('Race: NPC braucēji iet caur tiem pašiem kontrolpunktiem secībā', npcOrder && r.riders.every((q) => q.log.length >= 5), JSON.stringify(r.riders.map((q) => q.log.length)));
const resHud = await hud();
check('Race: rezultātu HUD – medaļa / vieta', /Gold|Silver|Bronze|Finished/.test(resHud), resHud.replace(/\n/g, ' | '));
await shot('07-race-results');
const medal1 = r.result?.medal;
await waitFor(() => window.hangar.raceState().state === 'idle', null, 8);
r = await rs();
const pEnd = await pos();
const stEnd = await H(() => window.hangar.state());
check('Race: pēc rezultātiem – atpakaļ pie noliktavas, parastā vadība', r.state === 'idle' && stEnd.held === null && r.jack.hidden && Math.hypot(pEnd.x - 36.2, pEnd.z - 111.5) < 2, JSON.stringify({ pEnd, held: stEnd.held }));
const hudAfter = await hud();
check('Race: aktīvā kvesta HUD atjaunots', !/Next checkpoint|Place:/.test(hudAfter) && hudAfter.length > 0, hudAfter.replace(/\n/g, ' | ').slice(0, 120));
check('Race: labākā vieta saglabāta', r.best.roklaGP === r.result?.place || (await H(() => window.hangar.readSave()?.races?.best?.roklaGP)) >= 1, JSON.stringify(await H(() => window.hangar.readSave()?.races)));
// žurnāls
await H(() => { window.hangar.questPanel.open(); window.hangar.questPanel.tab('races'); });
await sleep(300);
let jt = await H(() => window.hangar.questPanel.text());
const medalWord = { gold: 'Gold', silver: 'Silver', bronze: 'Bronze' }[medal1] || 'No medal yet';
check('Journal: cilne Races – „The Rokla Grand Prix” + labākā medaļa', /Races/.test(jt) && /The Rokla Grand Prix/.test(jt) && jt.includes(medalWord), jt.replace(/\n/g, ' | '));
await shot('08-journal-races');
await H(() => window.hangar.questPanel.close());
await H(() => window.hangar.saveNow());

// ================================================================ 3. Pārlāde: medaļa saglabājas
await load('en', false);
await H(() => { window.hangar.questPanel.open(); window.hangar.questPanel.tab('races'); });
await sleep(300);
jt = await H(() => window.hangar.questPanel.text());
check('Reload: medaļa žurnālā saglabājusies', jt.includes(medalWord) && (await rs()).best.roklaGP >= 1, jt.replace(/\n/g, ' | '));
await H(() => window.hangar.questPanel.close());
// LV / ET žurnāls
for (const [lang, word] of [['lv', 'Sacīkstes'], ['et', 'Võidusõidud']]) {
  await H((l) => window.hangar.i18n.setLanguage(l), lang);
  await H(() => { window.hangar.questPanel.open(); window.hangar.questPanel.tab('races'); });
  await sleep(250);
  const tx = await H(() => window.hangar.questPanel.text());
  check(`Journal ${lang}: ${word}`, tx.includes(word), tx.replace(/\n/g, ' | ').slice(0, 140));
  await H(() => window.hangar.questPanel.close());
}
await H(() => window.hangar.i18n.setLanguage('en'));

// ================================================================ 4. Atkārtots brauciens: NPC atgriešana trasē, iziešana (X)
await H(() => window.hangar.teleport(36.2, 111.5, 0));
await sleep(400);
w = await walkPath(...(await H(() => [window.hangar.raceState().mechanic.x + 0.7, 110.75])), 0, { secs: 20, r: 0.4 });
await sleep(300);
await page.keyboard.press('KeyE');
await sleep(300);
const d3 = await H(() => window.hangar.dialog.state());
check('Replay: tas pats mehāniķis piedāvā vēlreiz', /Four of us are having a race/.test(d3?.line?.text || ''), d3?.line?.text);
await page.keyboard.press('KeyE');
await sleep(200);
await page.keyboard.press('Digit1');
await sleep(200);
await page.keyboard.press('KeyE');
await sleep(400);
check('Replay: sākas', (await rs()).state === 'countdown');
await waitFor(() => window.hangar.raceState().state === 'racing', null, 5, 50);
// LV HUD sacīkšu laikā
await H(() => window.hangar.i18n.setLanguage('lv'));
await sleep(300);
check('Race LV: HUD latviski', /Nākamais kontrolpunkts/.test(await hud()), (await hud()).replace(/\n/g, ' | '));
await H(() => window.hangar.i18n.setLanguage('en'));
// NPC aizsprostots: spēlētāja rokla nostājas priekšā vadošajam braucējam
await sleep(1500);
const block = await H(() => {
  const h = window.hangar;
  const R = h.race.riders.slice().sort((a, b) => b.logic.s - a.logic.s)[0];
  const tr = h.race.track;
  const s = R.logic.s + 2.6;
  const p = tr.at(s, R.logic.offsetAt(s));
  const it = h.race.jack;
  Object.assign(it, { x: p.x, z: p.z, angle: Math.atan2(-p.dx, -p.dz) + Math.PI / 2, vel: 0 });
  h.movables.sync(it);
  const rp = h.lifters.ridePoint(it);
  Object.assign(h.player, { x: rp.x, z: rp.z });
  return { id: R.cfg.id, s: +R.logic.s.toFixed(1), next: R.logic.progress.next };
});
await sleep(3800);
r = await rs();
const blocked = r.riders.find((q) => q.id === block.id);
check('Race: iestrēdzis NPC atgriezts trasē, nepārsniedzot kontrolpunktu', blocked.recoveries.length >= 1 && blocked.recoveries.every((e) => e.to <= e.from && e.to <= e.nextCpS) && blocked.recoveries[0].nextCp === block.next, JSON.stringify({ block, rec: blocked.recoveries, next: blocked.next }));
await sleep(1500);
r = await rs();
check('Race: pēc atgriešanas NPC brauc tālāk', r.riders.find((q) => q.id === block.id).s > blocked.s + 2, `${blocked.s} → ${r.riders.find((q) => q.id === block.id).s}`);
// iziet ar X
await page.keyboard.press('KeyX');
await sleep(500);
r = await rs();
const pQ = await pos();
check('Quit: X – sacīkstes beidzas, atpakaļ pie noliktavas', r.state === 'idle' && Math.hypot(pQ.x - 36.2, pQ.z - 111.5) < 2 && r.riders.every((q) => !q.visible) && !r.markers, JSON.stringify(pQ));
const fl = await flashText();
check('Quit: ziņa', /left the race/.test(fl), fl);
// parastā vadība: iet ar W
await H(() => window.hangar.setCamera(0, -0.1));
const q0 = await pos();
await page.keyboard.down('KeyW'); await sleep(700); await page.keyboard.up('KeyW');
await sleep(200);
const q1 = await pos();
const sQ = await H(() => window.hangar.state());
check('Quit: parastā kustība atjaunota (iet kājām, neko netur)', Math.hypot(q1.x - q0.x, q1.z - q0.z) > 0.5 && sQ.held === null && sQ.moveState !== 'ride', `${JSON.stringify(q0)} → ${JSON.stringify(q1)} ${sQ.moveState}`);
check('Quit: medaļa nemainījās', (await rs()).best.roklaGP >= 1);
// rokla RJ-RACE ārpus sacīkstēm nav satverama / uzkāpjama
await H(() => window.hangar.teleport(41, 106.2, 0));
await sleep(400);
const pr2 = await prompt();
check('Race: paslēptā rokla ārpus sacīkstēm nedod uzvedni', !/RJ-RACE/.test(pr2), pr2);

// ================================================================ 5. Tīrs brauciens → medaļa, žurnāls, pārlāde
async function talkAndStart() {
  await H(() => window.hangar.teleport(36.2, 111.5, 0));
  await sleep(300);
  await walkPath(...(await H(() => [window.hangar.raceState().mechanic.x + 0.7, 110.75])), 0, { secs: 20, r: 0.4 });
  await sleep(200);
  await page.keyboard.press('KeyE'); await sleep(250);
  await page.keyboard.press('KeyE'); await sleep(200);
  await page.keyboard.press('Digit1'); await sleep(200);
  await page.keyboard.press('KeyE'); await sleep(300);
}
let medalRun = null;
for (let attempt = 1; attempt <= 2 && !medalRun; attempt++) {
  await talkAndStart();
  await installSteer();
  await waitFor(() => window.hangar.raceState().state === 'racing', null, 6, 50);
  await page.keyboard.down('KeyW');
  await waitFor(() => window.hangar.raceState().state !== 'racing', null, 70, 200);
  await page.keyboard.up('KeyW');
  r = await rs();
  console.log(`   clean run ${attempt}: ${JSON.stringify(r.result)} riders ${JSON.stringify(r.riders.map((q) => q.finished))}`);
  if (r.result?.medal) { medalRun = r.result; await shot('09-race-medal'); }
  await waitFor(() => window.hangar.raceState().state === 'idle', null, 8);
}
check('Medal: tīrā braucienā spēlētājs iegūst medaļu (vieta 1–3)', !!medalRun, JSON.stringify(medalRun));
const mw = { gold: 'Gold', silver: 'Silver', bronze: 'Bronze' }[medalRun?.medal];
await H(() => { window.hangar.questPanel.open(); window.hangar.questPanel.tab('races'); });
await sleep(300);
jt = await H(() => window.hangar.questPanel.text());
check('Medal: žurnālā blakus nosaukumam labākā medaļa', !!mw && jt.includes(mw) && !jt.includes('No medal yet'), jt.replace(/\n/g, ' | ').slice(0, 160));
await shot('10-journal-medal');
await H(() => window.hangar.questPanel.close());
await H(() => window.hangar.saveNow());
await load('en', false);
await H(() => { window.hangar.questPanel.open(); window.hangar.questPanel.tab('races'); });
await sleep(300);
jt = await H(() => window.hangar.questPanel.text());
check('Medal: pēc pārlādes medaļa saglabājusies', !!mw && jt.includes(mw), jt.replace(/\n/g, ' | ').slice(0, 160));
await H(() => window.hangar.questPanel.close());
check('Bez JS kļūdām', errors.length === 0, errors.slice(0, 3).join(' || '));
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ results, errors }, null, 2));
const fails = results.filter((q) => !q.ok);
console.log(`\n${results.length - fails.length}/${results.length} OK`);
await browser.close();
process.exit(fails.length ? 1 : 0);
