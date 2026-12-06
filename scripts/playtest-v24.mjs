// v24 pārlūka izspēle (Edge, Playwright): minikvests „8 Visitors, 0 Brakes”.
// Žurnāls (Miniquests – tikai nosaukums + devējs), Mary HR (atteikt / pieņemt, kustība un kamera dialoga laikā),
// ierašanās pie caurlaižu punkta, grupa seko, skrējiena sākums zālē, Amy noķer pirmo, spēlētājs nes 1 un 2 bērnus,
// „Set down”, galvu skaits 8, pavadīšana atpakaļ, saruna ar Mary, pabeigts; atjaunošana pēc iesprūšanas; LV/ET teksti.
// Palaišana: node scripts/playtest-v24.mjs  (serverim jāstrādā: npm start → http://localhost:5173/)
import { chromium } from 'file:///C:/Users/bauma/OneDrive/Desktop/AircraftMechanic/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
const OUT = process.env.PLAYTEST_OUT || path.join(ROOT, '..', 'playtest-v24');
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
const st = () => H(() => window.hangar.state());
const sv = () => H(() => window.hangar.school.snapshot());
const prompt = () => H(() => window.hangar.prompt());
const hud = () => H(() => document.getElementById('quest').innerText);
const flashText = () => H(() => document.getElementById('flash')?.innerText || '');

async function load(lang = 'en', clear = false) {
  await page.goto(BASE + `?lang=${lang}&v24=` + Date.now());
  if (clear) { await H(() => localStorage.clear()); await page.goto(BASE + `?lang=${lang}&v24=` + Date.now()); }
  try {
    await page.waitForFunction(() => window.hangar && window.hangar.layoutInfo, null, { timeout: 90000 });
  } catch {
    console.log('LOAD FAIL\n' + errors.join('\n'));
    await browser.close();
    process.exit(1);
  }
  await sleep(1500);
  await H(() => { document.getElementById('overlay')?.classList.add('hidden'); });
  await H((l) => window.hangar.i18n.setLanguage(l), lang);
  await sleep(300);
}
async function shot(name) { await sleep(350); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); }
async function view(yaw, pitch, dist) { await H(([y, p, d]) => { window.hangar.cam.firstPerson = false; window.hangar.setCamera(y, p, d); }, [yaw, pitch, dist]); await sleep(500); }
async function press(code, ms = 80) { await page.keyboard.down(code); await sleep(ms); await page.keyboard.up(code); await sleep(200); }
async function waitFor(fn, arg, secs = 10, step = 150) {
  const t0 = Date.now();
  while (Date.now() - t0 < secs * 1000) { if (await H(fn, arg)) return true; await sleep(step); }
  return false;
}
/** Iet pa BFS ceļu ar autopilotu (stūrē kameru), turot W (+ Shift – skriet). */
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

// ====================================================================== 1. žurnāls
await load('en', true);
check('ielāde bez kļūdām', errors.length === 0, errors.slice(0, 3).join(' | '));
let s0 = await sv();
check('minikvests sākumā pieejams, bērni paslēpti', s0.phase === 'available' && s0.kids.every((k) => !k.visible) && !s0.pen, JSON.stringify({ phase: s0.phase, pen: s0.pen }));

async function journalMinis() {
  await press('KeyQ');
  await sleep(300);
  await page.click('[data-tab="miniquests"]');
  await sleep(300);
  const r = await H(() => {
    const items = [...document.querySelectorAll('#questPanel .qp-mini')];
    return {
      count: items.length,
      items: items.map((li) => ({
        children: [...li.children].map((c) => c.className),
        title: li.querySelector('.qp-title')?.innerText,
        giver: li.querySelector('.qp-giver')?.innerText,
        text: li.innerText,
        extra: li.querySelectorAll('.qp-status, .qp-steps, .qp-progress, .qp-bar, .qp-count, ol, progress').length,
      })),
      selected: document.querySelector('[data-tab="miniquests"]')?.getAttribute('aria-selected'),
    };
  });
  return r;
}
let j = await journalMinis();
check('žurnāls: cilne Miniquests', j.selected === 'true', JSON.stringify(j).slice(0, 200));
check('žurnāls: 1 ieraksts – tikai nosaukums un devējs', j.count === 1 && j.items[0].title === '8 Visitors, 0 Brakes' && /Mary/.test(j.items[0].giver) && j.items[0].children.join(',') === 'qp-title,qp-giver' && j.items[0].extra === 0,
  JSON.stringify(j.items[0]));
await shot('01-journal-miniquests');
await press('KeyQ');

// ====================================================================== 2. Mary HR – atteikt
const mary = await H(() => { const n = window.hangar.npcs.byId('HR-MARY'); return { x: n.talk.x, z: n.talk.z }; });
await H(([x, z]) => window.hangar.teleport(x, z, 1), [mary.x, mary.z]);
await sleep(600);
let pr = await prompt();
check('HR: uzvedne runāt ar Mary', /Mary/.test(pr), pr);
await press('KeyE');
await sleep(300);
let d = (await st()).dialog;
check('HR: Mary jautā par skolas ekskursiju', d?.line?.text?.startsWith('Can you help me with a school visit?'), d?.line?.text);
await view(-Math.PI / 2, 0.3, 4);
await shot('02-hr-offer');
// kustība un kamera sarunas laikā
const p0 = await st();
await page.keyboard.down('ArrowLeft'); await sleep(300); await page.keyboard.up('ArrowLeft');
await page.keyboard.down('KeyS'); await sleep(250); await page.keyboard.up('KeyS');
await sleep(200);
const p1 = await st();
check('dialoga laikā kamera griežas (bultiņa) un tēls kustas (WASD)', Math.abs(p1.cam.yaw - p0.cam.yaw) > 0.2 && Math.hypot(p1.x - p0.x, p1.z - p0.z) > 0.2 && p1.dialog, `yaw ${p0.cam.yaw.toFixed(2)}→${p1.cam.yaw.toFixed(2)}, moved ${Math.hypot(p1.x - p0.x, p1.z - p0.z).toFixed(2)} m, dialog ${!!p1.dialog}`);
await press('KeyE');
d = (await st()).dialog;
check('HR: izvēles „Sure, I’ll help” un „Maybe later”', d?.choosing && d.options.length === 2, JSON.stringify(d?.options));
const optText = await H(() => [...document.querySelectorAll('#dialog button')].map((b) => b.innerText));
check('HR: izvēļu teksti', optText[0]?.includes('Sure, I’ll help') || optText[0]?.includes("Sure, I'll help"), optText.join(' | '));
await shot('03-hr-choices');
await press('Digit2');
d = (await st()).dialog;
check('HR: spēlētāja rinda „Maybe later”', d?.line?.who === 'you' && d.line.text === 'Maybe later', d?.line?.text);
await press('KeyE');
d = (await st()).dialog;
check('HR: atteikums – Mary atbild', /offer stands/.test(d?.line?.text || ''), d?.line?.text);
await press('KeyE');
await sleep(300);
s0 = await sv();
check('atteikts – minikvests paliek pieejams, nav pārcelts', s0.phase === 'available' && !(await st()).dialog && Math.abs((await st()).feet - 4.5) < 0.6, s0.phase);

// ====================================================================== 3. pieņemt → caurlaižu punkts
await H(([x, z]) => window.hangar.teleport(x, z, 1), [mary.x, mary.z]);
await sleep(400);
await press('KeyE'); // atver
await press('KeyE'); // uz izvēlēm
await press('Digit1');
await press('KeyE'); // spēlētāja rinda
d = (await st()).dialog;
check('HR: pieņemts – Mary atbild', /security gate/.test(d?.line?.text || ''), d?.line?.text);
await press('KeyE');
await sleep(800);
let p = await st();
s0 = await sv();
check('pārcelts pie caurlaižu punkta (brīva vieta)', Math.hypot(p.x - 79.6, p.z - 136.8) < 0.3 && p.feet < 0.1 && !(await H(() => window.hangar.physics.blocked(window.hangar.player.x, window.hangar.player.z, 0))), `${p.x.toFixed(2)}, ${p.z.toFixed(2)}`);
const gm = await H(() => { const n = window.hangar.npcs.byId('mary'); return { visible: n.visible, x: n.x, z: n.z }; });
check('Mary un 8 bērni gaida pie vārtiem', gm.visible && s0.kids.filter((k) => k.visible && k.mode === 'line').length === 8 && s0.kids.every((k) => Math.hypot(k.x - 84, k.z - 136.8) < 6), JSON.stringify(gm));
const vest = await H(() => { const k = window.hangar.scene.getObjectByName('mq-kid-1'); let labels = 0; k.traverse((o) => { if (o.name === 'visitor-label') labels++; }); return { labels }; });
check('vestes ar uzrakstu VISITOR (priekša + mugura)', vest.labels === 2, JSON.stringify(vest));
const deskHidden = await H(() => window.hangar.scene.getObjectByName('npc-HR-MARY')?.visible === false);
check('Mary pie HR galda paslēpta (viņa ir pie vārtiem)', deskHidden);
let hd = await hud();
check('HUD: mērķis + galvu skaits', /Lead the school group into the main hangar/.test(hd) && /Headcount: 8\/8/.test(hd), hd.replace(/\n/g, ' | '));
const links = await H(() => window.hangar.school.links.filter((m) => m.visible).length);
check('4 pāri sadevušies rokās', links === 4, `${links}`);
await view(Math.PI / 2 + 0.5, 0.25, 6.5);
await shot('04-gate-arrival');

// ====================================================================== 4. uz zāli – grupa seko, skrējiens
let w = await walkPath(61.5, 108.2, 0, 0.5, 60, false);
await sleep(400);
p = await st();
s0 = await sv();
const following = s0.kids.filter((k) => Math.hypot(k.x - p.x, k.z - p.z) < 8).length;
check('grupa sekoja līdz zālei (staigājot)', w.ok && (s0.phase === 'chase' || following === 8), `walk ${w.ok}, phase ${s0.phase}, near ${following}`);
await view(Math.PI - 0.3, 0.3, 7);
await shot('05-entering-hall');
// līdz trigerim (ja vēl nav) – vēl dažus soļus zālē
if (s0.phase !== 'chase') { w = await walkPath(60.0, 104.5, 0, 0.5, 20, false); }
const trig = await waitFor(() => window.hangar.school.phase === 'chase', null, 8);
check('ieejot galvenajā zālē – skrējiens sākas (vienreiz)', trig, (await sv()).phase);
const yell = await H(() => window.hangar.npcs.statics.filter((n) => n.kid && n.bubbleTimer > 0).map((n) => n.lastText));
check('bērni kliedz; viens: „LAST ONE TO THE BIG WING…”', yell.length >= 6 && yell.some((t) => t === 'LAST ONE TO THE BIG WING IS A GROWN-UP!'), yell.join(' | '));
await sleep(500);
await view(Math.PI - 0.2, 0.55, 14);
await shot('06-scatter');
// ātrums: skrējiena laikā ātrāki par spēlētāju (8,25 m/s)
await sleep(2500);
const spd = (await sv()).kids.map((k) => k.top);
check('sprinta ātrums > spēlētāja skriešana (8,25 m/s), izmērīts kadros', Math.min(...spd.filter((v) => v > 0)) > 8.25 && spd.filter((v) => v > 0).length >= 6, spd.map((v) => v.toFixed(1)).join(', '));
// novērošana ~10 s: kūleņi, sēdēšana, visi uz zāles grīdas un brīvās vietās
const modesSeen = new Set();
let badPos = [];
for (let i = 0; i < 40; i++) {
  const r = await H(() => {
    const h = window.hangar; const sc = h.school;
    return sc.kids.map((k) => ({ m: k.mode, x: k.s.x, z: k.s.z, f: k.s.feet, inHall: k.s.x > 0.3 && k.s.x < 70.7 && k.s.z > 0.3 && k.s.z < 109.7, blocked: ['sprint', 'sit', 'tumble', 'getup'].includes(k.mode) && h.physics.blocked(k.s.x, k.s.z, Math.max(0, k.s.feet)) }));
  });
  for (const k of r) {
    modesSeen.add(k.m);
    if (['sprint', 'sit', 'tumble', 'getup'].includes(k.m) && (!k.inHall || Math.abs(k.f) > 0.5 || k.blocked)) badPos.push(`${k.m}@${k.x.toFixed(1)},${k.z.toFixed(1)},${k.f.toFixed(2)}${k.blocked ? ' blocked' : ''}`);
  }
  if (i === 8) { await view(Math.PI - 0.2, 0.35, 9); await shot('07-tumble-sit'); }
  await sleep(250);
}
check('kūlenis un sēdēšana pēc skrējiena', modesSeen.has('tumble') && modesSeen.has('sit') && modesSeen.has('sprint'), [...modesSeen].join(','));
check('bērni paliek uz zāles grīdas, nav sienās / zem iekārtām', badPos.length === 0, badPos.slice(0, 5).join(' | '));

// ====================================================================== 5. Amy noķer pirmo
const amyOk = await waitFor(() => window.hangar.school.amyState === 'guard', null, 70, 300);
s0 = await sv();
check('Amy noķer pirmo bērnu un noliek gaidīšanas zonā', amyOk && s0.reunited === 1 && s0.kids[0].mode === 'pen', `amy ${s0.amy}, reunited ${s0.reunited}`);
const amyBubble = await H(() => window.hangar.npcs.byId('amy').lastText);
check('Amy: „I’ve got one. Seven to go…”', amyBubble === "I've got one. Seven to go. How did they get a head start in every direction?", amyBubble);
hd = await hud();
check('HUD: atnest pārējos + Carrying/Reunited (Amy bērns ieskaitīts)', /Bring the kids to Amy's waiting area/.test(hd) && /Carrying: 0\/2 · Reunited: 1\/8/.test(hd), hd.replace(/\n/g, ' | '));
await H(() => window.hangar.teleport(67.6, 66.2, 0));
await view(-Math.PI / 2 - 0.4, 0.4, 5);
await shot('08-amy-pen');
// Amy pārnešana (vizuāla pārbaude): ja vēl nesusi – kadrs jau uzņemts iepriekš

// ====================================================================== 6. ķert un nest
/** Noķer vienu bērnu: iet (skrien) pie tuvākā sēdošā vai krītošā, E, kad uzvedne „catch”. */
async function catchOne(tag) {
  for (let attempt = 0; attempt < 10; attempt++) {
    const tg = await H(() => {
      const h = window.hangar; const sc = h.school; const pl = h.player;
      let best = null;
      for (const k of sc.free()) {
        if (k.reserved) continue;
        const score = Math.hypot(k.s.x - pl.x, k.s.z - pl.z) - (k.mode === 'sit' ? (k.dur - k.t) * 6 : 0);
        if (!best || score < best.score) best = { x: k.s.x, z: k.s.z, score, mode: k.mode };
      }
      return best;
    });
    if (!tg) return { ok: false, why: 'nav brīvu bērnu' };
    const before = (await sv()).carrying;
    const path = await H(([x, z]) => window.hangar.pathTo(x, z, 0, 1.1), [tg.x, tg.z]);
    if (path) {
      await H((q) => window.hangar.startAutopilot(q), path);
      await page.keyboard.down('ShiftLeft');
      await page.keyboard.down('KeyW');
      // tuvojas, līdz uzvedne piedāvā noķert
      await waitFor(() => /catch the kid/.test(window.hangar.prompt()) || window.hangar.autopilotState()?.arrived, null, 12, 60);
      await page.keyboard.up('KeyW');
      await page.keyboard.up('ShiftLeft');
      await H(() => window.hangar.stopAutopilot());
    }
    if (/catch the kid/.test(await prompt())) {
      await press('KeyE');
      const after = (await sv()).carrying;
      if (after === before + 1) return { ok: true, attempt, walked: !!path };
    }
  }
  return { ok: false, why: 'neizdevās 10 mēģinājumos' };
}
let c1 = await catchOne('1');
s0 = await sv();
check('noķer vienu bērnu (E) – zem rokas', c1.ok && s0.carrying === 1 && s0.kids.filter((k) => k.mode === 'carried').length === 1, JSON.stringify(c1));
hd = await hud();
check('HUD: Carrying 1/2', /Carrying: 1\/2/.test(hd), hd.replace(/\n/g, ' | '));
await view((await st()).yaw + Math.PI / 2, 0.15, 3.2);
await shot('09-carry-one');
let c2 = await catchOne('2');
s0 = await sv();
const sides = s0.kids.filter((k) => k.mode === 'carried').map((k) => k.side).sort();
check('noķer otru – pa vienam zem katras rokas', c2.ok && s0.carrying === 2 && sides.join(',') === '-1,1', JSON.stringify({ c2, sides }));
await view((await st()).yaw + Math.PI * 0.75, 0.2, 3.4);
await shot('10-carry-two');
// trešo vairs nevar
const third = await H(() => {
  const sc = window.hangar.school; const pl = window.hangar.player;
  const k = sc.free().find((q) => !q.reserved);
  if (!k) return null;
  pl.x = k.s.x + 0.6; pl.z = k.s.z;
  return sc.interaction(pl);
});
check('nesot 2, trešo noķert nevar', third === null, JSON.stringify(third));
// uz gaidīšanas zonu
w = await walkPath(66.75, 65.6, 0, 0.8, 60, true);
pr = await prompt();
check('gaidīšanas zonā: viena darbība „Set down (2)”', w.ok && pr === 'E – Set down (2)', `${w.ok} ${pr}`);
await press('KeyE');
s0 = await sv();
check('abi nolikti: Carrying 0, Reunited 3, bērni zonā', s0.carrying === 0 && s0.reunited === 3 && s0.kids.filter((k) => k.mode === 'pen').length === 3, `c ${s0.carrying} r ${s0.reunited}`);
const inPen = await H(() => window.hangar.school.kids.filter((k) => k.mode === 'pen').every((k) => k.s.x > 61.9 && k.s.x < 65.9 && k.s.z > 62.6 && k.s.z < 68.6));
check('nolikti bērni ir žogā', inPen);
hd = await hud();
check('HUD: Reunited 3/8', /Carrying: 0\/2 · Reunited: 3\/8/.test(hd), hd.replace(/\n/g, ' | '));
await view(-Math.PI / 2 - 0.5, 0.45, 6);
await shot('11-set-down');

// ====================================================================== 7. iesprūšanas atjaunošana
const rec = await H(async () => {
  const sc = window.hangar.school;
  const k = sc.free().find((q) => !q.reserved && q.mode !== 'carried');
  if (!k) return null;
  const n0 = k.recovered || 0;
  // „izkrīt” – zem grīdas un nožogotajā eļļu zonā
  Object.assign(k.s, { x: 57.5, z: 66.0, feet: -3 });
  k.mode = 'sit'; k.t = 0; k.dur = 3; k.checkT = 0;
  await new Promise((r) => setTimeout(r, 900));
  return { n0, n1: k.recovered || 0, x: k.s.x, z: k.s.z, feet: k.s.feet, blocked: window.hangar.physics.blocked(k.s.x, k.s.z, 0), inCage: k.s.x > 54.6 && k.s.x < 60.4 && k.s.z > 59.6 && k.s.z < 70.4 };
});
check('izkritis / nesasniedzamā vietā bērns tiek pārcelts uz sasniedzamu vietu', rec && rec.n1 > rec.n0 && Math.abs(rec.feet) < 0.01 && !rec.blocked && !rec.inCage, JSON.stringify(rec));

// ====================================================================== 8. pārējie
let rounds = 0;
while ((await sv()).reunited < 8 && rounds < 8) {
  rounds++;
  const left = 8 - (await sv()).reunited - (await sv()).carrying;
  const ca = await catchOne(`r${rounds}a`);
  if (!ca.ok) { check(`kārta ${rounds}: ķeršana`, false, JSON.stringify(ca)); break; }
  if (left > 1) await catchOne(`r${rounds}b`);
  w = await walkPath(66.75, 65.6, 0, 0.8, 60, true);
  if (/Set down/.test(await prompt())) await press('KeyE');
}
s0 = await sv();
check('galvu skaits 8/8 (katrs vienreiz)', s0.reunited === 8 && new Set(s0.kids.map((k) => k.slot)).size === 8, `reunited ${s0.reunited}, slots ${s0.kids.map((k) => k.slot).join(',')}`);
await view(-Math.PI / 2 - 0.5, 0.45, 6);
await shot('12-all-eight');
const esc = await waitFor(() => window.hangar.school.phase === 'escort', null, 5);
s0 = await sv();
hd = await hud();
check('visi 8 – pāri no jauna, mērķis atpakaļ uz vārtiem', esc && s0.headcount === 8 && /Escort the group back to the security gate/.test(hd) && /Headcount: 8\/8/.test(hd), hd.replace(/\n/g, ' | '));

// ====================================================================== 9. pavadīšana
w = await walkPath(79.0, 136.8, 0, 1.0, 90, false);
await sleep(600);
s0 = await sv();
p = await st();
const together = s0.kids.every((k) => Math.hypot(k.x - p.x, k.z - p.z) < 10 && k.mode === 'line');
check('grupa atvesta pie caurlaižu punkta (visi 8 pāros)', w.ok && together && s0.phase === 'report', `walk ${w.ok}, phase ${s0.phase}`);
const links2 = await H(() => window.hangar.school.links.filter((m) => m.visible).length);
check('pāri rokās arī atpakaļceļā', links2 === 4, `${links2}`);
hd = await hud();
check('HUD: runāt ar Mary', /Talk to Mary at the security gate/.test(hd), hd.replace(/\n/g, ' | '));
await view(Math.PI / 2 + 0.6, 0.25, 7);
await shot('13-back-at-gate');

// ====================================================================== 10. saruna ar Mary, pabeigts
const gmp = await H(() => { const n = window.hangar.npcs.byId('mary'); return { x: n.x, z: n.z }; });
await walkPath(gmp.x + 1.0, gmp.z - 0.4, 0, 0.5, 10, false);
pr = await prompt();
check('uzvedne runāt ar Mary pie vārtiem', /Mary/.test(pr), pr);
await press('KeyE');
d = (await st()).dialog;
check('Mary: „Eight in, eight out…”', d?.line?.text === "Eight in, eight out. I'm putting that in the report and leaving the middle blank.", d?.line?.text);
await shot('14-mary-final');
await press('KeyE');
await press('Digit1');
await press('KeyE');
await press('KeyE');
await sleep(400);
s0 = await sv();
check('minikvests pabeigts', s0.phase === 'done' && s0.completed, s0.phase);
const fl = await flashText();
check('ziņa: Miniquest complete', /Miniquest complete/.test(fl), fl);
hd = await hud();
check('HUD vairs nerāda minikvestu', !/Visitors|Headcount|Carrying/.test(hd), hd.replace(/\n/g, ' | '));
const saved = await H(() => { window.hangar.saveNow(); return window.hangar.readSave()?.miniquests; });
check('saglabāts kā pabeigts', saved?.completed?.includes('schoolVisit'), JSON.stringify(saved));
j = await journalMinis();
check('pēc pabeigšanas žurnālā joprojām tikai nosaukums un devējs', j.count === 1 && j.items[0].children.join(',') === 'qp-title,qp-giver' && j.items[0].extra === 0 && !/8\/8|Headcount|Carrying|Escort|Talk/.test(j.items[0].text), JSON.stringify(j.items[0]));
await shot('15-journal-after');
await press('KeyQ');
const cleaned = await waitFor(() => window.hangar.school.kids.every((k) => !k.h.root.visible) && !window.hangar.npcs.byId('mary').visible, null, 12);
check('pēc brīža grupa aiziet; Mary atkal pie HR galda', cleaned && await H(() => window.hangar.scene.getObjectByName('npc-HR-MARY')?.visible === true));
check('bez trūkstošām valodu atslēgām (EN)', (await st()).missingKeys.length === 0, (await st()).missingKeys.join(','));

// ====================================================================== 11. pārlāde, LV / ET
await load('lv');
s0 = await sv();
check('pēc pārlādes – pabeigts', s0.phase === 'done' && s0.completed);
await H(([x, z]) => window.hangar.teleport(x, z, 1), [mary.x, mary.z]);
await sleep(700);
await press('KeyE');
d = (await st()).dialog;
check('LV: Mary pēc pabeigšanas', /Vēlreiz paldies/.test(d?.line?.text || ''), d?.line?.text);
await press('KeyE');
j = await journalMinis();
check('LV: žurnāls „8 apmeklētāji, 0 bremžu” / Mary', j.items[0]?.title === '8 apmeklētāji, 0 bremžu' && /Mary/.test(j.items[0]?.giver || ''), JSON.stringify(j.items[0]));
await shot('16-journal-lv');
await press('KeyQ');
// LV / ET – pilns minikvests no sākuma (jauns saglabājums): teksti HUD un dialogos
for (const lang of ['lv', 'et']) {
  await load(lang, true);
  await H(([x, z]) => window.hangar.teleport(x, z, 1), [mary.x, mary.z]);
  await sleep(700);
  await press('KeyE');
  const offer = (await st()).dialog?.line?.text;
  await press('KeyE');
  const opts = await H(() => [...document.querySelectorAll('#dialog button')].map((b) => b.innerText));
  await press('Digit1');
  await press('KeyE');
  await press('KeyE');
  await sleep(600);
  const h1 = await hud();
  // ātri līdz beigām ar testu palīgiem (teksti, ne kustība)
  const texts = await H(() => {
    const sc = window.hangar.school; const t = window.hangar.i18n.t;
    sc.startChase();
    const out = { chase: document.getElementById('quest').innerText };
    sc.amyState = 'guard';
    out.amy = t('dlg.amy.first');
    sc.kids.forEach((k) => sc.toPen(k));
    sc.startEscort();
    out.escort = t('miniquest.schoolVisit.obj.escort');
    sc.setPhase('report');
    out.end = t('dlg.mary.end1');
    out.title = t('miniquest.schoolVisit.title');
    return out;
  });
  check(`${lang.toUpperCase()}: Mary piedāvājums, izvēles, mērķi un beigu dialogs lokalizēti`, offer && !/Can you help/.test(offer) && opts.length === 2 && !/Sure/.test(opts[0]) && !/Lead the school/.test(h1) && h1.length > 10 && !/Eight in/.test(texts.end),
    `${offer} | ${opts.join(' / ')} | ${h1.replace(/\n/g, ' ¦ ')} | ${texts.end}`);
  check(`${lang.toUpperCase()}: bez trūkstošām atslēgām`, (await st()).missingKeys.length === 0, (await st()).missingKeys.join(','));
  if (lang === 'et') await shot('17-gate-et');
}

check('bez konsoles kļūdām', errors.length === 0, errors.slice(0, 5).join(' | '));
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ results, errors }, null, 2));
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} OK`);
await browser.close();
process.exit(failed.length ? 1 : 0);
