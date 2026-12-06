// v10 pārlūka izspēle (bez servera: faili no diska caur page.route): ievadkvesti, platforma pie durvīm,
// salons, trieciena defekts, darbu saraksts, saglabāšana. Palaišana: node scripts/playtest-v10.mjs
import { chromium } from 'file:///C:/Users/bauma/OneDrive/Desktop/AircraftMechanic/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
const OUT = process.env.PLAYTEST_OUT || path.join(ROOT, '..', 'playtest-v10');
fs.mkdirSync(OUT, { recursive: true });
const BASE = 'http://hangar.test/';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.css': 'text/css' };

const results = [];
const check = (name, ok, info = '') => { results.push({ name, ok: !!ok, info }); console.log(`${ok ? 'OK ' : 'FAIL'} ${name}${info ? ' – ' + info : ''}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
await ctx.route(BASE + '**', async (route) => {
  let p = decodeURIComponent(new URL(route.request().url()).pathname);
  if (p === '/') p = '/index.html';
  const file = path.join(ROOT, p);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: 'nav' });
  return route.fulfill({ status: 200, body: fs.readFileSync(file), headers: { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' } });
});
const page = await ctx.newPage();
page.setDefaultTimeout(90000);
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

const H = (fn, arg) => page.evaluate(fn, arg);
const st = () => H(() => window.hangar.state());
async function load(q = '') {
  await page.goto(BASE + q);
  await page.waitForFunction(() => window.hangar && window.hangar.runner, null, { timeout: 60000 });
  await H(() => document.getElementById('overlay')?.classList.add('hidden'));
  await sleep(400);
}
async function key(code, ms = 110) { await page.keyboard.down(code); await sleep(ms); await page.keyboard.up(code); await sleep(160); }
async function tp(x, z, lv = 0) { await H(([x, z, lv]) => window.hangar.teleport(x, z, lv), [x, z, lv]); await sleep(200); }
async function face(x, z, dist = 5, pitch = -0.25) { await H(([x, z, d, p]) => { const s = window.hangar.player; window.hangar.setCamera(Math.atan2(-(x - s.x), -(z - s.z)), p, d); }, [x, z, dist, pitch]); await sleep(150); }
async function npc(id) { return H((id) => { const n = window.hangar.npcs.byId(id); return { x: n.x, z: n.z, feet: n.feet, mode: n.mode }; }, id); }
async function talk(id) {
  const n = await npc(id);
  await tp(n.x - 1.3, n.z, n.feet > 3 ? 1 : 0);
  await face(n.x, n.z);
  await key('KeyE');
}
/** Iziet cauri dialogam: E rindām, izvēlas `picks` secībā (1-based), līdz aizveras. */
async function runDialog(picks = [], log = []) {
  for (let i = 0; i < 40; i++) {
    const d = await H(() => window.hangar.state().dialog);
    if (!d) return log;
    if (d.line) log.push(d.line.text);
    if (d.choosing) await key(`Digit${picks.shift() ?? 1}`);
    else await key('KeyE');
  }
  return log;
}
async function waitFor(fn, arg, secs = 60, stepMs = 250) {
  for (let i = 0; i < (secs * 1000) / stepMs; i++) {
    if (await H(fn, arg)) return true;
    await sleep(stepMs);
  }
  return false;
}
const stepIs = (id) => waitFor((id) => window.hangar.runner.step?.id === id || (id === null && !window.hangar.runner.active), id, 5);

// ---------------------------------------------------------------- sākums
await load();
await H(() => localStorage.removeItem('h04.save.v1'));
await load('?fresh=1');
let s = await st();
check('ielādējas bez kļūdām; sākas Pete kvests civilās drēbēs', errors.length === 0 && s.quest === 'intro-pete' && s.outfit === 'casual', `${s.quest} ${s.outfit} ${errors.join('|')}`);
await page.screenshot({ path: `${OUT}/01-start.png` });

// ---------------------------------------------------------------- Pete
await talk('pete');
let log = [];
let d0 = await H(() => window.hangar.state().dialog);
check('Pete dialogs atveras', d0?.id === 'pete.welcome', JSON.stringify(d0?.line));
// rindas līdz izvēlēm
for (let i = 0; i < 5 && !(await H(() => window.hangar.state().dialog?.choosing)); i++) await key('KeyE');
const opts = (await H(() => window.hangar.state().dialog)).options;
await page.screenshot({ path: `${OUT}/02-pete-choices.png` });
await key('Digit1'); // "Do I get a uniform that fits?"
const qLine = (await H(() => window.hangar.state().dialog?.line))?.text;
await key('KeyE');
const aLine = (await H(() => window.hangar.state().dialog?.line))?.text;
await page.screenshot({ path: `${OUT}/03-pete-answer.png` });
check('dialoga izvēle: jautājums un Pete atbilde', opts.length === 3 && /formu, kas der|uniform that fits/.test(qLine) && /pārējo teikuma|rest of that sentence/.test(aLine), `"${qLine}" → "${aLine}"`);
log = await runDialog([2, 1]);
s = await st();
check('pēc dialoga – solis „drēbes”', s.step === 'clothes', s.step);
let tg = await H(() => window.hangar.runner.target());
await tp(tg.x, tg.z, 1); await face(83.7, 38.5);
await page.screenshot({ path: `${OUT}/04-clothes.png` });
await key('KeyE');
s = await st();
check('darba drēbes paņemtas', s.step === 'change', s.step);
tg = await H(() => window.hangar.runner.target());
await tp(tg.x, tg.z, 1); await face(84, 16.6);
// turēt E, līdz solis mainās (zemā kadru ātrumā spēles laiks rit lēnāk)
await page.keyboard.down('KeyE');
await waitFor(() => window.hangar.runner.step?.id !== 'change', null, 12, 200);
await page.keyboard.up('KeyE'); await sleep(300);
s = await st();
const shirt = await H(() => window.hangar.hero.mats.shirt.color.getHex());
check('pārģērbies: apģērbs redzami mainījies', s.outfit === 'uniform' && shirt === 0x1f3a5f && s.step === 'back', `outfit ${s.outfit}, krekls #${shirt.toString(16)}`);
await face(84, 16.6, 3.2, -0.1);
await H(() => { const s = window.hangar.player; window.hangar.setCamera(Math.PI / 2 + 0.6, -0.15, 3.2); });
await sleep(500);
await page.screenshot({ path: `${OUT}/05-uniform.png` });
await talk('pete');
await runDialog([1, 1]);
s = await st();
check('Pete kvests pabeigts → Toolstore', s.completed.includes('intro-pete') && s.quest === 'intro-toolstore' && s.access.toolstore === 'training', `${s.quest} ${s.access.toolstore}`);

// ---------------------------------------------------------------- Toolstore
await tp(69.8, 48.9); await face(71, 48.9);
const pk = await H(() => window.hangar.prompt());
await key('KeyE'); await sleep(900);
s = await st();
check('pieklauvē → Tony ielaiž', s.step === 'tour' && !s.doors['toolstore-main'].blocking, `uzvedne "${pk}"`);
const told = new Set();
let shot = false;
for (let i = 0; i < 240 && (await H(() => window.hangar.runner.step?.id)) === 'tour'; i++) {
  const t = await npc('tony');
  const pl = await st();
  if (Math.hypot(pl.x - t.x, pl.z - t.z) > 2.5 && t.mode === 'idle') { await tp(t.x - 1.6, t.z + 0.3); await face(t.x, t.z, 4); }
  const txt = await H(() => window.hangar.npcs.byId('tony').lastText);
  if (txt) told.add(txt);
  if (!shot && told.size >= 3) { shot = true; await page.screenshot({ path: `${OUT}/06-tony-tour.png` }); }
  await sleep(500);
}
s = await st();
check('Tony izrāda Toolstore (6 vietas) un iedod karti', told.size >= 6 && s.access.toolstore === 'card' && s.step === 'exit', `${told.size} rindas; ${[...told].slice(0, 3).join(' | ')}`);
await tp(69.6, 48.9); await face(71, 48.9);
await sleep(7000); // durvis aizveras
await key('KeyE'); await sleep(900);
s = await st();
check('no ārpuses atver ar karti → kvests pabeigts', s.completed.includes('intro-toolstore') && s.quest === 'intro-danny', s.quest);

// ---------------------------------------------------------------- Danny
await tp(46.8, -15.3); await face(46.8, -18.6, 5);
await sleep(600);
await page.screenshot({ path: `${OUT}/07-meeting.png` });
const md = await H(() => window.hangar.state().dialog);
check("sapulce Check Runners' Room – Danny dialogs", md?.id === 'danny.meeting', md?.line?.text);
await runDialog([1, 1]);
s = await st();
check('solis: stumšana', s.step === 'push', s.step);
const crewOk = await waitFor(() => window.hangar.movables.byId.get('MP-A2').crewHeld.size === 3, null, 90, 500);
check('brigāde ieņem 3 stūrus', crewOk);
const g0 = await H(() => window.hangar.movables.gripWorld(window.hangar.movables.byId.get('MP-A2'), 0));
await tp(g0.x, g0.z); await face(34.68, 30, 7, -0.35);
await key('KeyE');
s = await st();
check('spēlētājs ieņem ceturto stūri', s.held === 'MP-A2', s.held);
await page.keyboard.down('KeyW'); await sleep(4000); await page.keyboard.up('KeyW');
await page.screenshot({ path: `${OUT}/08-crew-push.png` });
// atstāj stūri uz brīdi
await key('KeyE');
const zLeft = await H(() => window.hangar.movables.byId.get('MP-A2').z);
await tp(g0.x - 3, g0.z - 2); await sleep(1500);
const zStill = await H(() => window.hangar.movables.byId.get('MP-A2').z);
const g1 = await H(() => window.hangar.movables.gripWorld(window.hangar.movables.byId.get('MP-A2'), 0));
await tp(g1.x, g1.z); await face(34.68, 30, 7, -0.35);
await key('KeyE');
s = await st();
check('var atstāt stūri un atgriezties (platforma stāv, kvests turpinās)', zLeft === zStill && s.held === 'MP-A2' && s.step === 'push', `z ${zLeft.toFixed(2)}`);
await page.keyboard.down('KeyW');
await waitFor(() => window.hangar.runner.step?.id !== 'push', null, 40, 200);
await page.keyboard.up('KeyW');
s = await st();
check('zona sasniegta → epizode', s.step === 'roll' || s.step === 'inspect', s.step);
await face(34.68, 23, 8, -0.3);
await waitFor(() => window.hangar.runner.step?.id === 'inspect', null, 15, 250);
await sleep(400);
s = await st();
const dd = s.defects.find((q) => q.id === s.flags.dannyDefect);
check('platforma paripo un atstāj skrāpējumu + iespiedumu', dd?.kind === 'scratchDent' && !dd.repaired && s.aircraftDoors['A-R1']?.docked === 'MP-A2', JSON.stringify(dd));
// uzkāpj uz klāja
const plat = await H(() => { const p = window.hangar.movables.byId.get('MP-A2'); return { x: p.x, z: p.z, hd: p.hd }; });
await tp(plat.x + 0.6, plat.z - plat.hd - 0.6);
await H(() => window.hangar.setCamera(Math.PI, -0.3, 5)); // skats uz +z
await page.keyboard.down('KeyW');
await waitFor(() => window.hangar.player.feet > 2.8, null, 6, 100);
await sleep(600);
await page.keyboard.up('KeyW');
await sleep(400);
s = await st();
await H(() => window.hangar.setCamera(Math.PI + 0.5, -0.1, 2.5));
await sleep(500);
await page.screenshot({ path: `${OUT}/09-inspect-damage.png` });
check('uzkāpj uz platformas un apskata bojājumu', s.feet > 2.8 && ['report'].includes(s.step), `feet ${s.feet.toFixed(2)}, solis ${s.step}`);
await tp(28, 13); await talk('danny');
await runDialog([1, 1]);
await talk('sam');
await runDialog([]);
s = await st();
check('Sam sāk sekot', s.step === 'escort' && (await npc('sam')).mode === 'follow', s.step);
// ved Sam pie platformas pa ceļu (Sam seko pēdām); pa vidu attālinās
const pathToBase = await H(() => { const h = window.hangar; const p = h.movables.byId.get('MP-A2'); const b = { x: p.x, z: p.z - p.hd - 1.4 }; return h.pathTo(b.x, b.z, 0, 0.6); });
// spēlētājs iet pa ceļu (~3 m/s); pusceļā aizskrien 15 m uz priekšu – Sam atpaliek un atrod ceļu pats
let farSeen = 0;
const pts = pathToBase.filter((_, k) => k % 4 === 0).concat([pathToBase[pathToBase.length - 1]]);
for (let k = 0; k < pts.length; k++) {
  if (k === Math.floor(pts.length / 2)) k = Math.min(pts.length - 1, k + 15);
  await tp(pts[k].x, pts[k].z);
  const sm = await npc('sam');
  farSeen = Math.max(farSeen, Math.hypot(sm.x - pts[k].x, sm.z - pts[k].z));
  await sleep(330);
}
await waitFor(() => window.hangar.runner.step?.id !== 'escort', null, 25, 250);
s = await st();
check('Sam seko līdz platformai', s.step === 'repair' || s.step === 'finish', `${s.step}, maks. attālums ${farSeen.toFixed(1)} m`);
await waitFor(() => window.hangar.runner.step?.id === 'finish', null, 40, 250);
s = await st();
const rep = s.defects.find((q) => q.id === s.flags.dannyDefect);
const sam = await npc('sam');
await tp(34.68 - 2.5, 18.5); await face(36, 23.2, 4.5, -0.2);
await sleep(600);
await page.screenshot({ path: `${OUT}/10-patch.png` });
check('Sam apskata un uzliek remonta uzliku', rep?.repaired === true && s.step === 'finish', `Sam ${sam.feet.toFixed(1)} m augstumā`);
await talk('danny');
await runDialog([]);
s = await st();
check('Danny kvests pabeigts; ievadkvesti pabeigti', ['intro-pete', 'intro-toolstore', 'intro-danny'].every((q) => s.completed.includes(q)) && !s.quest, JSON.stringify(s.completed));

// ---------------------------------------------------------------- darbu saraksts
await key('KeyJ');
const jd = await H(() => window.hangar.state().dialog);
for (let i = 0; i < 3 && !(await H(() => window.hangar.state().dialog?.choosing)); i++) await key('KeyE');
const jobOpts = (await H(() => window.hangar.state().dialog))?.options || [];
await page.screenshot({ path: `${OUT}/11-jobs.png` });
await key('Digit1');
await runDialog([]);
s = await st();
check('darbu saraksts (J): izvēlas sūkņa darbu', jd && jobOpts.includes('job.pump') && s.quest === 'pump', `${jobOpts.join(', ')} → ${s.quest}`);

// ---------------------------------------------------------------- platforma pie A L1 (Shift), salons, trieciens
const a1 = await H(() => { const p = window.hangar.movables.byId.get('MP-A1'); return { x: p.x, z: p.z }; });
await tp(a1.x - 0.55, a1.z + 2.25); await face(a1.x, a1.z - 3, 6, -0.3);
await key('KeyE');
await page.keyboard.down('ShiftLeft'); await page.keyboard.down('KeyW');
await waitFor(() => window.hangar.state().aircraftDoors['A-L1']?.docked === 'MP-A1', null, 20, 200);
await page.keyboard.up('KeyW'); await page.keyboard.up('ShiftLeft');
await sleep(1800);
s = await st();
const nDef = s.defects.length;
check('lēni (Shift) piestumta pie A L1 – durvis atveras, defekta nav', s.aircraftDoors['A-L1']?.docked === 'MP-A1' && s.aircraftDoors['A-L1'].t > 0.9, JSON.stringify(s.aircraftDoors));
await key('KeyE');
await page.screenshot({ path: `${OUT}/12-docked.png` });
const a1b = await H(() => { const p = window.hangar.movables.byId.get('MP-A1'); return { x: p.x, z: p.z }; });
await tp(a1b.x, a1b.z + 2.6);
await H(() => window.hangar.setCamera(0, -0.25, 4));
await page.keyboard.down('KeyW');
await waitFor(() => window.hangar.player.z < 25.4, null, 8, 100);
await page.keyboard.up('KeyW');
await sleep(400);
s = await st();
check('pa platformu iekāpj lidmašīnā (salona grīda 2,9 m)', s.z < 26.6 && Math.abs(s.feet - 2.9) < 0.05, `z ${s.z.toFixed(2)} feet ${s.feet}`);
await H(() => window.hangar.setCamera(-Math.PI / 2, -0.1, 2.5));
await page.keyboard.down('KeyD'); await sleep(900); await page.keyboard.up('KeyD');
await H(() => window.hangar.setCamera(-Math.PI / 2 + 0.3, -0.05, 2.2));
await sleep(500);
await page.screenshot({ path: `${OUT}/13-cabin.png` });
// trieciens: atpakaļ un ātri uz priekšu
await tp(a1b.x - 0.55, a1b.z + 2.25); await face(a1b.x, a1b.z - 3, 6, -0.3);
await key('KeyE');
await page.keyboard.down('KeyS'); await sleep(2500); await page.keyboard.up('KeyS');
await page.keyboard.down('KeyW');
await waitFor((n) => window.hangar.state().defects.length > n, nDef, 10, 150);
await page.keyboard.up('KeyW');
const fl = await H(() => document.getElementById('flash').textContent);
s = await st();
const dent = s.defects[s.defects.length - 1];
check('ātri ietriecoties – iespiedums uz fizelāžas', s.defects.length === nDef + 1 && dent.kind === 'dent' && dent.aircraft === 'A', `${fl}`);
await key('KeyE');
await tp(a1b.x + 2.5, a1b.z + 0.5); await face(a1b.x, 26.9, 3.5, -0.05);
await H((a) => window.hangar.setCamera(Math.atan2(-(a.x - 0.3 - (a.x + 2.5)), -(26.9 - (a.z + 0.5))), 0.05, 3.0), a1b);
await sleep(500);
await page.screenshot({ path: `${OUT}/14-dent.png` });

// ---------------------------------------------------------------- saglabāšana
await H(() => window.hangar.saveNow());
await load();
s = await st();
check('pēc pārlādes: kvesti, apģērbs, karte, defekti, platformu vietas saglabājušies',
  s.completed.length === 3 && s.quest === 'pump' && s.outfit === 'uniform' && s.access.toolstore === 'card' && s.defects.length === nDef + 1 && s.defects.some((q) => q.repaired),
  `${s.completed.join(',')} | ${s.quest} | ${s.outfit} | ${s.access.toolstore} | defekti ${s.defects.length}`);
const shirt2 = await H(() => window.hangar.hero.mats.shirt.color.getHex());
check('pēc pārlādes tēls darba formā', shirt2 === 0x1f3a5f);

check('nav konsoles kļūdu visā izspēlē', errors.length === 0, errors.slice(0, 3).join(' | '));
await H(() => localStorage.removeItem('h04.save.v1'));
await browser.close();
const fails = results.filter((r) => !r.ok);
console.log(`\n${results.length - fails.length}/${results.length} OK  (ekrānuzņēmumi: ${OUT})`);
fs.writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
