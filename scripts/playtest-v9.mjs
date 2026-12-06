// v9 pārlūka pārbaude bez servera: projekta faili tiek pasniegti caur page.route no diska.
import { chromium } from 'file:///C:/Users/bauma/OneDrive/Desktop/AircraftMechanic/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = 'C:/Users/bauma/HangaraSpele/hangar-h04';
const OUT = 'C:/Users/bauma/AppData/Local/Temp/claude/s/626749232117/scratchpad/playtest/v9';
fs.mkdirSync(OUT, { recursive: true });
const BASE = 'http://hangar.test/';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.css': 'text/css', '.svg': 'image/svg+xml' };

const results = [];
const check = (name, ok, info = '') => { results.push({ name, ok: !!ok, info }); console.log(`${ok ? 'OK ' : 'FAIL'} ${name}${info ? ' – ' + info : ''}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
await ctx.route(BASE + '**', async (route) => {
  const u = new URL(route.request().url());
  let p = decodeURIComponent(u.pathname);
  if (p === '/') p = '/index.html';
  const file = path.join(ROOT, p);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: 'nav' });
  return route.fulfill({ status: 200, body: fs.readFileSync(file), headers: { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' } });
});
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

async function load(q = '') {
  await page.goto(BASE + q);
  await page.waitForFunction(() => window.hangar && window.hangar.npcs, null, { timeout: 60000 });
  await page.evaluate(() => document.getElementById('overlay')?.classList.add('hidden'));
  await sleep(500);
}
const H = (fn, arg) => page.evaluate(fn, arg);
const st = () => H(() => window.hangar.state());
async function pressE() { await page.keyboard.down('KeyE'); await sleep(120); await page.keyboard.up('KeyE'); await sleep(150); }
async function tp(x, z, lv = 0) { await H(([x, z, lv]) => window.hangar.teleport(x, z, lv), [x, z, lv]); await sleep(250); }
async function face(x, z) { await H(([x, z]) => { const s = window.hangar.player; window.hangar.setCamera(Math.atan2(-(x - s.x), -(z - s.z)), -0.25, 6); }, [x, z]); await sleep(200); }

// 0. tīrs sākums
await load();
await H(() => localStorage.removeItem('h04.save.v1'));
await load('?fresh=1');
let s = await st();
check('ielādējas bez kļūdām', errors.length === 0, errors.join(' | '));
const info = await H(() => ({ mov: window.hangar.movables.items.length, q: window.hangar.npcs.quest.map((n) => n.id), bg: window.hangar.npcs.bg.length, doors: window.hangar.accessDoors.map((d) => d.id) }));
check('pārvietojamie objekti un tēli', info.mov === 18 && info.q.length === 4 && info.bg >= 5, JSON.stringify(info));
check('Toolstore sākumā slēgts', s.access.toolstore === 'locked' && s.doors['toolstore-main'].blocking);

// 1. durvju platforma: satvert, stumt pret lidmašīnu, pagriezt, atlaist
const p0 = await H(() => { const p = window.hangar.movables.byId.get('MP-A1'); return { x: p.x, z: p.z, a: p.angle }; });
await tp(p0.x - 0.5, p0.z + 2.5);
await face(p0.x, p0.z);
s = await st();
check('uzvedne: satvert', (await H(() => window.hangar.prompt())).includes('E'), await H(() => window.hangar.prompt()));
await pressE();
s = await st();
check('satverts', s.held === 'MP-A1', `held=${s.held}`);
await page.screenshot({ path: `${OUT}/1-grab.png` });
await page.keyboard.down('KeyW'); await sleep(5000); await page.keyboard.up('KeyW');
const p1 = await H(() => { const p = window.hangar.movables.byId.get('MP-A1'); return { x: p.x, z: p.z, a: p.angle }; });
const flashTxt = await H(() => document.getElementById('flash').textContent);
check('stumj lēni un apstājas pie lidmašīnas', p1.z < p0.z - 0.5 && p1.z - 1.8 >= 26.97, `z ${p0.z.toFixed(2)}→${p1.z.toFixed(2)}; ziņa: ${flashTxt}`);
await page.screenshot({ path: `${OUT}/2-at-aircraft.png` });
await page.keyboard.down('KeyS'); await sleep(2500); await page.keyboard.up('KeyS');
await page.keyboard.down('KeyD'); await sleep(2000); await page.keyboard.up('KeyD');
const p2 = await H(() => { const p = window.hangar.movables.byId.get('MP-A1'); return { x: p.x, z: p.z, a: p.angle }; });
check('velk atpakaļ un pagriež', p2.z > p1.z + 0.3 && Math.abs(p2.a - p1.a) > 0.2, `z ${p2.z.toFixed(2)} a ${(p2.a * 57.3).toFixed(0)}°`);
s = await st();
const meshOk = await H(() => { const it = window.hangar.movables.byId.get('MP-A1'); let g = null; window.hangar.model && 0; return it.x; });
await pressE();
s = await st();
check('atlaists', s.held === null);
const free = await H(() => { const s = window.hangar.player; return !window.hangar.physics.blocked(s.x, s.z, s.feet); });
check('pēc atlaišanas spēlētājs brīvs', free);
// spēlētājs nevar iziet cauri platformai
await tp(p2.x - 3, p2.z); await face(p2.x, p2.z);
await page.keyboard.down('KeyW'); await sleep(2000); await page.keyboard.up('KeyW');
s = await st();
const insidePlat = await H(() => window.hangar.movables.contains(window.hangar.movables.byId.get('MP-A1'), window.hangar.player.x, window.hangar.player.z));
check('platforma bloķē spēlētāju', !insidePlat, `x ${s.x.toFixed(2)}`);

// ratiņi un galds – tā pati mijiedarbība
for (const id of ['TC-A1', 'WB-N1', 'WP-A']) {
  const r = await H((id) => {
    const h = window.hangar; const it = h.movables.byId.get(id);
    for (let gi = 0; gi < it.grips.length; gi++) {
      const g = h.movables.gripWorld(it, gi);
      if (h.movables.playerFits(it, g.x, g.z, it.y)) { h.teleport(g.x, g.z, it.level); return { gi }; }
    }
    return null;
  }, id);
  await sleep(300);
  const g = await H(() => window.hangar.grabNearest());
  const a0 = await H((id) => { const p = window.hangar.movables.byId.get(id); return [p.x, p.z]; }, id);
  await page.keyboard.down('KeyW'); await sleep(1500); await page.keyboard.up('KeyW');
  const a1 = await H((id) => { const p = window.hangar.movables.byId.get(id); return [p.x, p.z]; }, id);
  await H(() => window.hangar.release());
  check(`${id} satverams un kustas`, r && g?.id === id && Math.hypot(a1[0] - a0[0], a1[1] - a0[1]) > 0.2, `pārvietots ${Math.hypot(a1[0] - a0[0], a1[1] - a0[1]).toFixed(2)} m`);
}

// 2. Toolstore: pieklauvēt (slēgts)
await tp(69.8, 48.9); await face(71, 48.9);
const pk = await H(() => window.hangar.prompt());
await pressE();
s = await st();
let fl = await H(() => document.getElementById('flash').textContent);
check('1) pirms apmācības: pieklauvē, durvis paliek slēgtas', s.access.toolstore === 'locked' && s.doors['toolstore-main'].blocking, `uzvedne "${pk}", ziņa "${fl}"`);
await page.screenshot({ path: `${OUT}/3-knock.png` });
// Tony sāk apmācību
const tony = await H(() => { const n = window.hangar.npcs.byId('tony'); return { x: n.x, z: n.z }; });
await tp(tony.x - 1.2, tony.z); await face(tony.x, tony.z);
const tp1 = await H(() => window.hangar.prompt());
await pressE();
s = await st();
const tonySays = await H(() => window.hangar.npcs.byId('tony').lastText);
check('runā ar Tony → apmācība', s.access.toolstore === 'training', `uzvedne "${tp1}"; Tony: "${tonySays}"`);
await page.screenshot({ path: `${OUT}/4-tony.png` });
// apmācības laikā Tony ielaiž
await tp(69.8, 48.9); await face(71, 48.9);
const pk2 = await H(() => window.hangar.prompt());
await pressE(); await sleep(900);
s = await st();
check('2) apmācības laikā: Tony ielaiž', !s.doors['toolstore-main'].blocking, `uzvedne "${pk2}", t=${s.doors['toolstore-main'].t.toFixed(2)}`);
await page.keyboard.down('KeyW'); await sleep(1500); await page.keyboard.up('KeyW');
s = await st();
check('ieiet Toolstore', s.x > 71.4, `x ${s.x.toFixed(2)}`);
await page.screenshot({ path: `${OUT}/5-door-open.png` });
await sleep(7000);
s = await st();
check('durvis aizveras pašas', s.doors['toolstore-main'].blocking);
// žurnāls → karte
await tp(82.6, 52); await face(84, 52);
const rp = await H(() => window.hangar.prompt());
await pressE();
s = await st();
check('parakstās žurnālā → karte', s.access.toolstore === 'card', `uzvedne "${rp}"`);
const invTxt = await H(() => document.getElementById('inventory')?.textContent);
check('karte inventārā', /karte|card/i.test(invTxt || ''), invTxt);
// iziet no iekšpuses
await tp(72.0, 48.9); await face(70, 48.9);
const ep = await H(() => window.hangar.prompt());
await pressE(); await sleep(900);
s = await st();
check('no iekšpuses var iziet', !s.doors['toolstore-main'].blocking, `uzvedne "${ep}"`);
await sleep(7000);
// 3) ar karti
await tp(69.8, 48.9); await face(71, 48.9);
const cp = await H(() => window.hangar.prompt());
await pressE(); await sleep(900);
s = await st();
check('3) ar karti atver pats', !s.doors['toolstore-main'].blocking, `uzvedne "${cp}"`);
// otras durvis (11→12) ar to pašu karti
await tp(79.1, 38.9); await face(79.1, 40);
await pressE(); await sleep(900);
s = await st();
check('arī durvis 11→12 atveras ar karti', !s.doors['toolstore-11'].blocking);

// 3. saglabāšana pēc pārlādes
const platBefore = await H(() => { const p = window.hangar.movables.byId.get('MP-A1'); return { x: p.x, z: p.z, a: p.angle }; });
await H(() => window.hangar.saveNow());
await load();
s = await st();
const platAfter = await H(() => { const p = window.hangar.movables.byId.get('MP-A1'); return { x: p.x, z: p.z, a: p.angle }; });
check('pēc pārlādes karte saglabājusies', s.access.toolstore === 'card');
check('pēc pārlādes platformas vieta saglabājusies', Math.abs(platAfter.x - platBefore.x) < 0.01 && Math.abs(platAfter.z - platBefore.z) < 0.01 && Math.abs(platAfter.a - platBefore.a) < 0.001, `${JSON.stringify(platAfter)}`);
// stāvoklis 'training' arī saglabājas
await H(() => { const h = window.hangar; h.access.progress.cards = {}; h.access.progress.training = { toolstore: 'active' }; h.saveNow(); });
await load();
s = await st();
check('pēc pārlādes apmācības stāvoklis saglabājies', s.access.toolstore === 'training');
await H(() => { const h = window.hangar; h.access.progress.cards = {}; h.access.progress.training = {}; h.saveNow(); });
await load();
s = await st();
check('pēc pārlādes slēgtais stāvoklis', s.access.toolstore === 'locked' && s.doors['toolstore-main'].blocking);

// 4. kvests: soļi ar teleportu, fona mehāniķi nestāv pie aktīvā mērķa; progress saglabājas
await H(() => localStorage.removeItem('h04.save.v1'));
await load('?fresh=1');
const steps = await H(() => window.hangar.layout.quest.steps.map((q) => ({ id: q.id, t: q.target, action: q.action, hold: q.holdTime })));
let blockedByBg = 0;
for (let i = 0; i < steps.length; i++) {
  const q = steps[i];
  await tp(q.t.x, q.t.z, q.t.level);
  await sleep(400);
  const near = await H(([x, z]) => window.hangar.npcs.bg.filter((n) => n.state === 'idle' && Math.hypot(n.x - x, n.z - z) < 4).length, [q.t.x, q.t.z]);
  blockedByBg += near;
  if (q.action === 'hold') { await page.keyboard.down('KeyE'); await sleep((q.hold || 2) * 1000 + 600); await page.keyboard.up('KeyE'); }
  else await pressE();
  await sleep(300);
  if (i === 1) {
    await load();
    s = await st();
    check('kvests saglabājas pēc pārlādes (ar sūkni rokās)', s.questIndex === 2 && s.carrying, `index ${s.questIndex}, carrying ${s.carrying}`);
  }
}
s = await st();
check('sūkņa kvests pabeidzams', s.questDone, `index ${s.questIndex}`);
check('fona mehāniķi nestāv pie kvesta mērķiem', blockedByBg === 0, `${blockedByBg}`);

// 5. frāzes un fona mehāniķu kustība
await tp(45, 45);
await H(() => window.hangar.setCamera(Math.PI / 2, -0.3, 9));
const t0 = Date.now();
const seen = [];
const startPos = await H(() => window.hangar.npcs.bg.map((n) => [n.x, n.z]));
let lastSnap = null;
for (let i = 0; i < 70; i++) {
  await sleep(1000);
  const snap = await H(() => window.hangar.npcs.snapshot());
  for (const n of [...snap.quest, ...snap.bg]) if (n.text && !seen.some((q) => q.id === n.id && q.text === n.text)) seen.push({ id: n.id, text: n.text, at: (Date.now() - t0) / 1000 });
  if (i === 20) await page.screenshot({ path: `${OUT}/6-hangar-npcs.png` });
  lastSnap = snap;
  // tuvāk citiem tēliem, lai dzird
  if (i % 15 === 14) { const b = snap.bg[(i / 15 | 0) % snap.bg.length]; await tp(b.x + 1.5, b.z); }
}
const endPos = await H(() => window.hangar.npcs.bg.map((n) => [n.x, n.z]));
const moved = startPos.filter((p, i) => Math.hypot(p[0] - endPos[i][0], p[1] - endPos[i][1]) > 2).length;
check('fona mehāniķi pārvietojas', moved >= 2, `${moved}/${startPos.length} pārvietojušies`);
const gaps = seen.slice(1).map((q, i) => q.at - seen[i].at);
check('frāzes skan ar atstarpi', seen.length >= 2 && gaps.every((g) => g >= 9), `${seen.length} frāzes, atstarpes ${gaps.map((g) => g.toFixed(0)).join(',')} s; ${seen.slice(0, 4).map((q) => `${q.id}: ${q.text}`).join(' | ')}`);
// bubble screenshot
const bubbleShot = await H(() => !!document.querySelector('.bubble:not(.hidden)'));
if (bubbleShot) await page.screenshot({ path: `${OUT}/7-bubble.png` });

// 6. angļu valoda
await H(() => window.hangar.i18n.setLanguage('en'));
await sleep(1500);
await tp(69.8, 48.9); await face(71, 48.9);
const enPrompt = await H(() => window.hangar.prompt());
check('angļu valodā uzvedne', /knock|open|card/i.test(enPrompt), enPrompt);
await H(() => window.hangar.i18n.setLanguage('lv'));

// tēlu kadri
for (const id of ['pete', 'tony', 'danny', 'sam']) {
  const n = await H((id) => { const n = window.hangar.npcs.byId(id); return { x: n.x, z: n.z, f: n.feet }; }, id);
  await tp(n.x - 2.5, n.z + 1.5, 0); await face(n.x, n.z);
  await H(() => window.hangar.setCamera(null, -0.15, 3.5));
  await sleep(600);
  await page.screenshot({ path: `${OUT}/npc-${id}.png` });
}
const p3 = await H(() => window.hangar.movables.byId.get('MP-A1'));
await tp(p3.x - 4, p3.z + 4); await face(p3.x, p3.z);
await H(() => window.hangar.setCamera(null, -0.2, 7)); await sleep(600);
await page.screenshot({ path: `${OUT}/platform.png` });

check('nav konsoles kļūdu visā izspēlē', errors.length === 0, errors.slice(0, 3).join(' | '));
const perf = await H(async () => { let n = 0; const t0 = performance.now(); await new Promise((r) => { const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); }); return n / 2; });
console.log('FPS ~', perf.toFixed(0));
await H(() => localStorage.removeItem('h04.save.v1'));
await browser.close();
const fails = results.filter((r) => !r.ok);
console.log(`\n${results.length - fails.length}/${results.length} OK`);
fs.writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
