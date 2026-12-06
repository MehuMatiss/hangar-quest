// v28 pārlūka izspēle (Edge, Playwright):
//  A) ielādes ekrāns → sākuma izvēlne (Google – nav iestatīts → nepieejams), valodas / skaņas / grafikas iestatījumi,
//     „Play as guest”, progress (kvests, piekļuves karte, medaļa) → pārlāde → izvēlnē redzams, spēlē atjaunots;
//  B) akvārijs: 3 barošanas (granulas, zivis peld pie tām, atkārtots E ēšanas laikā neskaitās), joks, HR replika,
//     aiziet un atgriezties – jauns apmeklējums;
//  C) Office 13: ieskatīties (žalūzijas ciet), kavēties pie loga (paliek ciet), aizgriezties (atveras), paiet garām
//     neskatoties (nekas), atgriezties un ieskatīties vēlreiz (atkal ciet, cita replika), durvis visu laiku ciet;
//  D) IT Office – piederumu plaukta kadrs.
// Palaišana: node scripts/playtest-v28.mjs  (serverim jāstrādā: npm start → http://localhost:5173/)
import { chromium } from 'file:///C:/Users/bauma/OneDrive/Desktop/AircraftMechanic/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
const OUT = process.env.PLAYTEST_OUT || path.join(ROOT, '..', 'playtest-v28');
fs.mkdirSync(OUT, { recursive: true });
const BASE = process.env.PLAYTEST_URL || 'http://localhost:5173/';
const ONLY = process.argv[2] || 'ABCDE';

const results = [];
const check = (name, ok, info = '') => { results.push({ name, ok: !!ok, info }); console.log(`${ok ? 'OK ' : 'FAIL'} ${name}${info ? ' – ' + info : ''}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
page.setDefaultTimeout(120000);
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
page.on('console', (m) => { if (m.type() === 'error' && !/404 \(Not Found\)/.test(m.text())) errors.push(m.text()); });
const H = (fn, arg) => page.evaluate(fn, arg);
const shot = (name) => page.screenshot({ path: path.join(OUT, `${name}.png`) });
const bubbles = () => H(() => [...document.querySelectorAll('.bubble')].filter((b) => !b.classList.contains('hidden') && b.style.display !== 'none').map((b) => b.textContent));
async function waitFor(fn, arg, secs = 10, step = 100) {
  const t0 = Date.now();
  while (Date.now() - t0 < secs * 1000) { if (await H(fn, arg)) return true; await sleep(step); }
  return false;
}
async function openMenu() {
  await page.goto(BASE + '?menu=1&t=' + Date.now());
  return waitFor(() => window.hangar && window.hangar.menuState()?.open && !document.getElementById('startMenu').classList.contains('hidden'), null, 120, 200);
}
/** Spēle bez izvēlnes (vecais ceļš – automātiskās pārbaudes) */
async function openGame() {
  await page.goto(BASE + '?menu=0&t=' + Date.now());
  await waitFor(() => window.hangar && window.hangar.elapsed() > 1, null, 120, 200);
  await H(() => document.getElementById('overlay')?.classList.add('hidden'));
  await H(() => window.hangar.i18n.setLanguage('en'));
}

// ------------------------------------------------------------------------------------------ A: izvēlne + viesis
if (ONLY.includes('A')) {
  await page.goto(BASE + '?menu=1');
  await H(() => localStorage.clear());
  await page.goto(BASE + '?menu=1&t=' + Date.now());
  const seen = [];
  for (let i = 0; i < 600; i++) {
    const p = await H(() => ({ pct: document.getElementById('loaderPct')?.textContent, step: document.getElementById('loaderStep')?.textContent, img: getComputedStyle(document.getElementById('loader') || document.body).backgroundImage }));
    if (!seen.length || seen[seen.length - 1].pct !== p.pct) seen.push(p);
    if (seen.length === 2) await shot('A1-loader');
    if (await H(() => !!window.hangar?.menuState()?.open)) break;
    await sleep(50);
  }
  check('A1 ielādes ekrāns ar progresu (vairāki soļi līdz 100 %) un angāra attēlu', seen.length >= 3 && seen.some((s) => /hangar-loading/.test(s.img)), seen.map((s) => `${s.pct} ${s.step}`).join(' | '));
  await waitFor(() => window.hangar?.menuState()?.cloud?.reason !== 'loading', null, 20);
  await sleep(1500);
  const m0 = await H(() => window.hangar.menuState());
  check('A2 izvēlne atvērta, fons kustas (kadri renderējas)', m0.open && m0.frames > 20 && !m0.still, `frames=${m0.frames} still=${m0.still}`);
  await H(() => window.hangar.i18n.setLanguage('en'));
  await sleep(200);
  const g = await H(() => ({ disabled: document.getElementById('smGoogle').disabled, label: document.querySelector('#smGoogle .sm-label').textContent, desc: document.querySelector('#smGoogle .sm-desc').textContent, note: document.getElementById('smGoogleNote').textContent, guest: document.querySelector('#smGuest .sm-label').textContent, guestDesc: document.querySelector('#smGuest .sm-desc').textContent }));
  check('A3 divas darbības ar aprakstiem', g.label === 'Sign in with Google' && g.desc === 'Save your progress and continue on another device.' && g.guest === 'Play as guest' && g.guestDesc === 'Progress is saved in this browser.', JSON.stringify(g));
  check('A4 Google nepieejams bez konfigurācijas (atspējots + paskaidrojums)', g.disabled && /not set up/.test(g.note), `${m0.cloud.reason}: ${g.note}`);
  // valodas pirms pierakstīšanās
  const langs = await H(() => [...document.querySelectorAll('#smLang option')].map((o) => o.value));
  await page.selectOption('#smLang', 'et');
  await sleep(300);
  const et = await H(() => document.querySelector('#smGuest .sm-label').textContent);
  await page.selectOption('#smLang', 'lv');
  await sleep(300);
  const lv = await H(() => document.querySelector('#smGuest .sm-label').textContent);
  await shot('A5-menu-lv');
  await page.selectOption('#smLang', 'en');
  await sleep(300);
  check('A5 valodas lv / en / et izvēlnē pirms pierakstīšanās', ['lv', 'en', 'et'].every((l) => langs.includes(l)) && et === 'Mängi külalisena' && lv === 'Spēlēt kā viesim', `${langs} | ${et} | ${lv}`);
  // skaņa un grafika
  await page.fill('#smVolume', '40');
  await page.dispatchEvent('#smVolume', 'input');
  await page.selectOption('#smGraphics', 'low');
  await sleep(400);
  const lowState = await H(() => ({ ...window.hangar.menuState(), s: JSON.parse(localStorage.getItem('h04.settings')) }));
  check('A6 skaņa un grafika saglabājas; „Low” → nekustīgs fons', lowState.s.volume === 0.4 && lowState.s.graphics === 'low' && lowState.still, JSON.stringify(lowState.s));
  await shot('A6-menu-still');
  await page.selectOption('#smGraphics', 'high');
  await sleep(600);
  const hi = await H(() => window.hangar.menuState());
  check('A7 „High” → fons atkal kustas', !hi.still, `still=${hi.still}`);
  await shot('A7-menu-en');
  // spēlēt kā viesim
  await page.click('#smGuest');
  await sleep(1500);
  const after = await H(() => ({ menu: window.hangar.menuState(), elapsed: window.hangar.elapsed(), body: document.body.className, hud: getComputedStyle(document.getElementById('quest')).display }));
  check('A8 „Play as guest” → izvēlne aizveras, spēle sākas', !after.menu.open && after.menu.result === 'guest' && after.elapsed > 0.3 && !/menu/.test(after.body) && after.hud !== 'none', `elapsed=${after.elapsed.toFixed(2)}`);
  // progress: kvests, piekļuves karte, sacīkšu medaļa (tā pati struktūra, ko raksta spēle)
  const prog = await H(() => {
    const h = window.hangar;
    const q = Object.keys(h.runner.defs)[0];
    if (!h.runner.completed.includes(q)) h.runner.completed.push(q);
    const rule = Object.values(h.layout.accessRules || {})[0];
    h.access.progress.cards[rule.card] = true;
    h.race.best.roklaGP = 1;
    h.saveNow();
    return { q, card: rule.card, save: JSON.parse(localStorage.getItem('h04.save.v1')) };
  });
  check('A9 viesa progress saglabāts šajā pārlūkā (h04.save.v1)', prog.save.quests.completed.includes(prog.q) && prog.save.access.cards[prog.card] && Object.values(prog.save.races.best).includes(1), `${prog.q}, ${prog.card}`);
  // pārlāde → izvēlne rāda progresu → viesis → atjaunots
  await openMenu();
  await H(() => window.hangar.i18n.setLanguage('en'));
  await sleep(300);
  const info = await H(() => document.getElementById('smSaveInfo').textContent);
  check('A10 pēc pārlādes izvēlne rāda viesa progresu', /1 objectives · 1 access cards · 1 medals/.test(info), info);
  await shot('A10-menu-after-reload');
  await page.click('#smGuest');
  await sleep(1200);
  const restored = await H((p) => ({ q: window.hangar.runner.completed.includes(p.q), card: !!window.hangar.access.progress.cards[p.card], medal: Object.values(window.hangar.race.best).includes(1), profile: window.hangar.profile() }), prog);
  check('A11 pēc pārlādes progress atjaunots spēlē (kvests, karte, medaļa)', restored.q && restored.card && restored.medal && restored.profile.saveKey === 'h04.save.v1', JSON.stringify(restored));
  const sett = await H(() => ({ vol: document.getElementById('volSelect').value, gfx: document.getElementById('gfxSelect').value, note: document.getElementById('profileNote').textContent }));
  check('A12 spēles iestatījumu panelī – tie paši skaņas / grafikas iestatījumi un profils', sett.vol === '40' && sett.gfx === 'high' && /guest/.test(sett.note), JSON.stringify(sett));
}

// ------------------------------------------------------------------------------------------ B: akvārijs
if (ONLY.includes('B')) {
  await openGame();
  const aq = () => H(() => window.hangar.aquariumState());
  const st0 = await aq();
  await H((f) => { window.hangar.teleport(f.x, f.z + 0.75, 1); window.hangar.cam.firstPerson = true; window.hangar.setCamera(0, 0.42, null); }, st0.front);
  await waitFor(() => /feed/i.test(window.hangar.prompt()), null, 10);
  await sleep(400);
  const pr = await H(() => window.hangar.prompt());
  check('B1 uzvedne pie akvārija', /feed the fish/i.test(pr), pr);
  await shot('B1-aquarium');
  // 1. barošana
  const fishY0 = (await aq()).fish;
  await H(() => window.hangar.interact());
  await sleep(500);
  let s = await aq();
  check('B2 1. barošana: granulas redzamas, skaitītājs 1', s.feeds === 1 && s.pellets.length === 8 && s.pellets.some((p) => p.visible), `pellets=${s.pellets.length}`);
  await shot('B2-pellets');
  // atkārtots E ēšanas laikā – neskaitās
  await H(() => window.hangar.interact());
  await sleep(150);
  await H(() => window.hangar.interact());
  await sleep(150);
  s = await aq();
  const prEat = await H(() => window.hangar.prompt());
  check('B3 atkārtots E ēšanas laikā neskaitās', s.feeds === 1 && s.state === 'eating', `feeds=${s.feeds} prompt="${prEat}"`);
  await sleep(1300);
  await shot('B3-fish-eating');
  const eaten = await waitFor(() => window.hangar.aquariumState().pellets.length === 0, null, 25);
  s = await aq();
  const moved = s.fish.some((f, i) => Math.abs(f.x - fishY0[i].x) > 0.05 || Math.abs(f.y - fishY0[i].y) > 0.03);
  check('B4 zivis peld pie granulām un apēd tās', eaten && moved, `left=${s.pellets.length}`);
  await waitFor(() => window.hangar.aquariumState().state === 'ready', null, 8);
  // 2. barošana
  await H(() => window.hangar.interact());
  await sleep(300);
  s = await aq();
  check('B5 2. barošana skaitās', s.feeds === 2 && s.pellets.length >= 5, `feeds=${s.feeds}`);
  await waitFor(() => window.hangar.aquariumState().state === 'ready', null, 25);
  // 3. barošana → joks
  await H(() => window.hangar.interact());
  await sleep(300);
  s = await aq();
  check('B6 3. barošana sāk joku', s.feeds === 3 && s.state === 'gag', `state=${s.state}`);
  await waitFor(() => window.hangar.aquariumState().gagPhase === 'float', null, 6);
  await sleep(2500);
  await shot('B6-floating');
  const okLine = await waitFor(() => window.hangar.aquariumState().lineSaid, null, 6);
  await sleep(300);
  const bub = await bubbles();
  check('B7 HR galda replika', okLine && bub.some((b) => b.includes('That’s why the tin says a pinch.')), JSON.stringify(bub));
  await waitFor(() => window.hangar.aquariumState().state === 'bellyUp', null, 10);
  s = await aq();
  check('B8 zivis virspusē ar vēderu uz augšu', s.state === 'bellyUp' && s.fish.every((f) => Math.abs(f.roll - Math.PI) < 0.05 && f.y > 1.25), s.fish.map((f) => `${f.y}/${f.roll}`).join(' '));
  await shot('B8-belly-up');
  await H(() => window.hangar.interact());
  await sleep(300);
  s = await aq();
  const prRest = await H(() => window.hangar.prompt());
  check('B9 joks vienreiz apmeklējumā (4. E neko nedara)', s.feeds === 3 && s.gagsPlayed === 1 && /resting/.test(prRest), prRest);
  // aiziet un atgriezties → jauns apmeklējums
  await H(() => window.hangar.teleport(30, -5, 1));
  await sleep(800);
  await H((f) => window.hangar.teleport(f.x, f.z + 0.1, 1), s.front);
  await sleep(800);
  s = await aq();
  check('B10 jauns apmeklējums: zivis atkal peld, skaitītājs no nulles', s.visit === 2 && s.feeds === 0 && s.state === 'ready' && s.fish.every((f) => Math.abs(f.roll) < 0.05), `visit=${s.visit} feeds=${s.feeds}`);
  await shot('B10-revived');
}

// ------------------------------------------------------------------------------------------ C: Office 13
if (ONLY.includes('C')) {
  await openGame();
  const o13 = () => H(() => window.hangar.office13State());
  const doorClosed = () => H(() => !!window.hangar.layout.rooms.find((r) => r.id === '13' && r.level === 1)?.openings?.filter((d) => d.kind === 'door').every((d) => d.closed));
  // skatās logā S1 (43; −13,3) no gaiteņa, pirmā persona
  await H(() => { const h = window.hangar; h.cam.firstPerson = true; h.teleport(43.0, -11.5, 1); h.setCamera(0, -0.05, null); });
  await sleep(200);
  const n1 = await waitFor(() => window.hangar.office13State().watch === 'noticed', null, 6);
  await sleep(1400);
  await shot('C1-noticed');
  const closed1 = await waitFor(() => window.hangar.office13State().watch === 'closed', null, 15);
  let s = await o13();
  check('C1 apstājas un ieskatās → pamana, žalūzijas ciet', n1 && closed1 && s.blinds.every((b) => b.k === 1) && s.said?.text === 'Who forgot to turn on privacy mode?', `${s.phase} said=${s.said?.text}`);
  await shot('C1-closed');
  // kavējas pie loga, skatās – paliek ciet
  await sleep(6000);
  s = await o13();
  check('C2 kavējoties pie loga žalūzijas paliek ciet', s.watch === 'closed' && s.phase === 'guard' && s.blinds.every((b) => b.k === 1) && s.away < 0.5, `phase=${s.phase} away=${s.away}`);
  // aizgriežas (skatās uz dienvidiem) → pēc ~2,5 s atveras un darbs turpinās
  await H(() => window.hangar.setCamera(Math.PI, -0.05, null));
  const reopened = await waitFor(() => window.hangar.office13State().phase === 'opening', null, 8);
  await waitFor(() => window.hangar.office13State().phase === 'work', null, 15);
  s = await o13();
  check('C3 aizgriežoties žalūzijas atveras un aina turpinās', reopened && s.phase === 'work' && s.watch === 'armed' && s.blinds.every((b) => b.k === 0) && s.reopens === 1, `phase=${s.phase} watch=${s.watch}`);
  await H(() => window.hangar.setCamera(0, -0.05, null));
  await sleep(300);
  await shot('C3-reopened');
  // paiet garām neskatoties (kamera gar gaiteni uz austrumiem), ar W
  await H(() => { window.hangar.teleport(41.3, -11.5, 1); window.hangar.setCamera(-Math.PI / 2, -0.05, null); });
  await sleep(300);
  await page.keyboard.down('KeyW');
  await sleep(2600);
  await page.keyboard.up('KeyW');
  await sleep(500);
  s = await o13();
  const px = await H(() => window.hangar.player.x);
  check('C4 paiet garām neskatoties – nekas nenotiek', s.notices === 1 && s.watch === 'armed' && px > 45, `x=${px.toFixed(1)} notices=${s.notices}`);
  // ejot garām un skatoties logā (nav apstājies) – arī nenotiek
  await H(() => { window.hangar.teleport(41.3, -11.6, 1); window.hangar.setCamera(-0.35, -0.05, null); });
  await page.keyboard.down('KeyD');
  await sleep(1800);
  await page.keyboard.up('KeyD');
  s = await o13();
  check('C5 ejot garām (neapstājoties) nepamana', s.notices === 1, `notices=${s.notices} stopped=${s.stopped}`);
  // atgriežas un ieskatās vēlreiz (logs S2)
  await H(() => { window.hangar.teleport(47.4, -11.5, 1); window.hangar.setCamera(0, -0.05, null); });
  const n2 = await waitFor(() => window.hangar.office13State().watch === 'closed', null, 20);
  s = await o13();
  check('C6 atgriežoties un ieskatoties vēlreiz – atkal ciet (cita replika)', n2 && s.notices === 2 && s.blinds.every((b) => b.k === 1) && s.said?.key === 'scene.office13.line2', `said=${s.said?.text}`);
  await shot('C6-second-look');
  // aiziet prom → atveras
  await H(() => window.hangar.teleport(30, -5, 1));
  await waitFor(() => window.hangar.office13State().watch === 'armed', null, 20);
  s = await o13();
  check('C7 aizejot prom – žalūzijas atkal vaļā, aina gatava nākamajai reizei', s.watch === 'armed' && s.blinds.every((b) => b.k === 0), `rounds=${s.rounds}`);
  check('C8 durvis visu laiku aizvērtas', await doorClosed());
}

// ------------------------------------------------------------------------------------------ D: IT Office
if (ONLY.includes('D')) {
  await openGame();
  await H(() => { const h = window.hangar; h.cam.firstPerson = true; h.teleport(68.4, -13.5, 1); h.setCamera(-Math.PI / 2, -0.12, null); });
  await sleep(1500);
  await shot('D1-it-shelf');
  const label = await H(() => window.hangar.labelText('world.itCables'));
  const old = await H(() => window.hangar.labelText('world.groundCables'));
  check('D1 IT plauktam virsraksts „COMPUTER ACCESSORIES…”, zemējuma vadu plaukta IT vairs nav', /COMPUTER ACCESSORIES/.test(label || ''), `label=${label} ground=${old}`);
  await H(() => { const h = window.hangar; h.teleport(69.4, -12.4, 1); h.setCamera(-Math.PI / 2 - 0.25, -0.25, null); });
  await sleep(800);
  await shot('D2-it-shelf-close');
}

// ------------------------------------------------------------------------------------------ E: konta plūsma ar aizstājēju
// Īsta Google pierakstīšanās nav iestatīta – šeit window.__h04CloudMock (tas pats API kā src/boot/cloud.js) ar „serveri”
// Node pusē (kopīgs abiem pārlūka profiliem). Pārbauda saglabājumu izvēles loģiku, NEVIS Google / Firebase.
if (ONLY.includes('E')) {
  const remote = new Map();
  const MOCK = () => {
    window.__h04CloudMock = {
      available: true, projectId: 'mock',
      _user: JSON.parse(localStorage.getItem('__mockUser') || 'null'),
      async currentUser() { return this._user; },
      user() { return this._user; },
      async signIn() { this._user = { uid: 'test-uid-1', name: 'Test Player', email: 'test@example.com' }; localStorage.setItem('__mockUser', JSON.stringify(this._user)); return this._user; },
      async signOut() { this._user = null; localStorage.removeItem('__mockUser'); },
      async fetchSave(uid) { const r = await window.__mockFetch(uid); return r ? JSON.parse(r) : null; },
      async uploadSave(uid, raw) { if (!this._user || this._user.uid !== uid) return false; await window.__mockUpload(uid, raw); return true; },
      async deleteSave(uid) { await window.__mockUpload(uid, null); return true; },
    };
  };
  async function profileCtx() {
    const c = await browser.newContext({ viewport: { width: 1280, height: 760 } });
    await c.exposeBinding('__mockFetch', (_s, uid) => remote.get(uid) ?? null);
    await c.exposeBinding('__mockUpload', (_s, uid, raw) => { if (raw) remote.set(uid, raw); else remote.delete(uid); return true; });
    await c.addInitScript(MOCK);
    const pg = await c.newPage();
    pg.on('pageerror', (e) => errors.push('E: ' + String(e.stack || e)));
    return { c, pg };
  }
  const E1 = await profileCtx();
  const P = E1.pg;
  const HP = (pg, fn, arg) => pg.evaluate(fn, arg);
  const menuOpen = async (pg) => {
    await pg.goto(BASE + '?menu=1&t=' + Date.now());
    const t0 = Date.now();
    while (Date.now() - t0 < 120000) { if (await HP(pg, () => !!window.hangar?.menuState()?.open && window.hangar.menuState().googleEnabled)) break; await sleep(200); }
    await HP(pg, () => window.hangar.i18n.setLanguage('en'));
  };
  const gameUp = async (pg) => { const t0 = Date.now(); while (Date.now() - t0 < 120000) { if (await HP(pg, () => window.hangar && window.hangar.elapsed() > 0.5)) return true; await sleep(200); } return false; };
  const addProgress = (pg, qi, card, medal) => HP(pg, ([qi, card, medal]) => {
    const h = window.hangar;
    const q = Object.keys(h.runner.defs)[qi];
    if (!h.runner.completed.includes(q)) h.runner.completed.push(q);
    if (card) h.access.progress.cards[Object.values(h.layout.accessRules)[0].card] = true;
    if (medal) h.race.best.roklaGP = medal;
    h.saveNow();
    return q;
  }, [qi, card, medal]);
  // 1. profils: viesis ar progresu
  await P.goto(BASE + '?menu=1');
  await P.evaluate(() => localStorage.clear());
  await menuOpen(P);
  const gEnabled = await HP(P, () => window.hangar.menuState().googleEnabled);
  await P.click('#smGuest');
  await gameUp(P);
  const q0 = await addProgress(P, 0, true, 1);
  await menuOpen(P);
  await P.click('#smGoogle');
  await P.waitForSelector('#smModal:not(.hidden)', { timeout: 20000 });
  const m1 = await HP(P, () => ({ ...window.hangar.menuState(), text: document.getElementById('smModal').innerText }));
  await P.screenshot({ path: path.join(OUT, 'E1-carry-offer.png') });
  check('E1 konts bez saglabājuma + viesa progress → piedāvā pārnest (pirms aizvietošanas)', gEnabled && m1.mode === 'offerCarry' && /Carry over my progress/.test(m1.text) && remote.size === 0, m1.text.replace(/\n/g, ' | ').slice(0, 160));
  await Promise.all([P.waitForNavigation({ timeout: 60000 }), P.click('#smModal [data-choice="carry"]')]);
  await gameUp(P);
  const a1 = await HP(P, (q) => ({ prof: window.hangar.profile(), has: window.hangar.runner.completed.includes(q), menu: window.hangar.menuState() }), q0);
  check('E2 pārnests: profils = konts, sava atslēga, progress spēlē, augšupielādēts; izvēlne pēc pārlādes netiek rādīta vēlreiz', a1.prof.mode === 'google' && a1.prof.saveKey === 'h04.save.v1@test-uid-1' && a1.has && remote.has('test-uid-1') && a1.menu.result === 'skipped', JSON.stringify({ key: a1.prof.saveKey, remote: remote.size }));
  const q1 = await addProgress(P, 1, true, 1);
  await HP(P, () => window.hangar.runtime.flushUpload());
  const up = JSON.parse(remote.get('test-uid-1'));
  check('E3 spēlējot kontā progress tiek sūtīts uz kontu', up.quests.completed.includes(q1), up.quests.completed.join(','));
  await E1.c.close(); // pirmā ierīce beidz spēlēt
  // 2. profils (cits pārlūka profils): savs viesa progress → pierakstās → abi saglabājumi → izvēle
  const E2 = await profileCtx();
  const P2 = E2.pg;
  await menuOpen(P2);
  await P2.click('#smGuest');
  await gameUp(P2);
  const qg = await addProgress(P2, 2, false, 0);
  const remoteBefore = remote.get('test-uid-1');
  await menuOpen(P2);
  await P2.click('#smGoogle');
  await P2.waitForSelector('#smModal:not(.hidden)', { timeout: 20000 });
  const m2 = await HP(P2, () => ({ ...window.hangar.menuState(), text: document.getElementById('smModal').innerText, guest: JSON.parse(localStorage.getItem('h04.save.v1')) }));
  await P2.screenshot({ path: path.join(OUT, 'E4-choose.png') });
  check('E4 abi saglabājumi → spēlētājs izvēlas; līdz izvēlei nekas nav aizvietots', m2.mode === 'choose' && remote.get('test-uid-1') === remoteBefore && !JSON.parse(remote.get('test-uid-1')).quests.completed.includes(qg) && m2.guest.quests.completed.includes(qg), m2.text.replace(/\n/g, ' | ').slice(0, 220));
  await Promise.all([P2.waitForNavigation({ timeout: 60000 }), P2.click('#smModal [data-choice="account"]')]);
  await gameUp(P2);
  const a2 = await HP(P2, ([q0, q1, qg]) => ({ q0: window.hangar.runner.completed.includes(q0), q1: window.hangar.runner.completed.includes(q1), qg: window.hangar.runner.completed.includes(qg), card: Object.values(window.hangar.access.progress.cards).some(Boolean), medal: window.hangar.race.best.roklaGP, prof: window.hangar.profile(), guestKept: !!localStorage.getItem('h04.save.v1') }), [q0, q1, qg]);
  check('E5 otrā pārlūka profilā konta progress (kvesti, karte, medaļa) – sekoja kontam; viesa saglabājums paliek', a2.q0 && a2.q1 && !a2.qg && a2.card && a2.medal === 1 && a2.prof.mode === 'google' && a2.guestKept, JSON.stringify(a2));
  // izrakstīšanās → atpakaļ viesis
  await menuOpen(P2);
  await Promise.all([P2.waitForNavigation({ timeout: 60000 }), P2.click('#smSignOut')]);
  await P2.waitForFunction(() => window.hangar?.menuState()?.open, null, { timeout: 120000 });
  const a3 = await HP(P2, () => window.hangar.profile());
  check('E6 izrakstoties – atpakaļ viesa profils', a3.mode === 'guest' && a3.saveKey === 'h04.save.v1');
  console.log('save size (bytes):', remote.get('test-uid-1')?.length);
  await E2.c.close();
}

console.log('\nerrors:', errors.length ? errors.slice(0, 10) : 'none');
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ results, errors }, null, 2));
const fails = results.filter((r) => !r.ok);
console.log(`\n${results.length - fails.length}/${results.length} OK`);
await browser.close();
process.exit(fails.length ? 1 : 0);
