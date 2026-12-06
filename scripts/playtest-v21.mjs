// v21 pārlūka izspēle (Edge, Playwright). Prioritātes: (1) Bay 2 astes atstarpe līdz astes dokam; (2) R2/L2 klāji – pilns
// pacelšanas cikls ar E pie pults (spēlētājs uz klāja), katra platforma abos galos; (3) maršruts salons → R2/L2 → klājs →
// mezanīns un atpakaļ (margas posms noņemts ar klikšķi), margu atjaunošana; (4) biroju logi, grīdas mirgošana, NPC
// darbība (griezēji, pirts dziesmas ar kustību runas laikā), kvestu maršruti; (5) visu septiņu punktu skati.
// Palaišana: node scripts/playtest-v21.mjs  (serverim jāstrādā: npm start → http://localhost:5173/)
import { chromium } from 'file:///C:/Users/bauma/OneDrive/Desktop/AircraftMechanic/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
const OUT = process.env.PLAYTEST_OUT || path.join(ROOT, '..', 'playtest-v21');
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

async function load(q = '', lang = 'en') {
  await page.goto(BASE + (q || '?') + `&lang=${lang}&v21=` + Date.now());
  await page.waitForFunction(() => window.hangar && window.hangar.layoutInfo, null, { timeout: 180000 });
  await sleep(1500);
  await H(() => { document.getElementById('overlay')?.classList.add('hidden'); });
  await H((l) => window.hangar.i18n.setLanguage(l), lang);
  await sleep(300);
}
async function tp(x, z, lv = 0, feet = null) {
  await H(([x, z, lv, feet]) => {
    window.hangar.teleport(x, z, lv);
    if (feet != null) { const p = window.hangar.player; p.feet = window.hangar.physics.floorAt(x, z, feet + 0.05); }
  }, [x, z, lv, feet]);
  await sleep(350);
}
async function shot(name) { await sleep(600); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); }
async function view(yaw, pitch, dist) { await H(([y, p, d]) => window.hangar.setCamera(y, p, d), [yaw, pitch, dist]); await sleep(700); }
const look = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z));
async function press(code, ms = 80) { await page.keyboard.down(code); await sleep(ms); await page.keyboard.up(code); await sleep(250); }
async function hold(code, ms) { await page.keyboard.down(code); await sleep(ms); await page.keyboard.up(code); await sleep(200); }
async function waitFor(fn, arg, secs = 10, step = 150) {
  const t0 = Date.now();
  while (Date.now() - t0 < secs * 1000) { if (await H(fn, arg)) return true; await sleep(step); }
  return false;
}
async function walkPath(x, z, level, r = 0.4, feet = null, secs = 90) {
  const p = await H(([x, z, level, r, feet]) => window.hangar.pathTo(x, z, level, r, feet), [x, z, level, r, feet]);
  if (!p) return { ok: false, why: 'nav ceļa' };
  await H((q) => window.hangar.startAutopilot(q), p);
  await page.keyboard.down('KeyW');
  const ok = await waitFor(() => window.hangar.autopilotState()?.arrived, null, secs, 150);
  await page.keyboard.up('KeyW');
  await H(() => window.hangar.stopAutopilot());
  await sleep(250);
  return { ok, n: p.length, path: p };
}
/** Vai no spēlētāja vietas ap platformu (±7 m, bez apkārtceļa pa kāpnēm) var tikt uz mezanīna pie margas. */
async function localCross(z) {
  return H(async (z) => {
    const h = window.hangar;
    const nav = await import('/src/world/nav.js');
    const p = h.player;
    const r = nav.bfs(h.physics, { x: p.x, z: p.z, feet: p.feet }, (x, zz, f) => Math.abs(f - 4.5) < 0.02 && x > 61.8 && Math.abs(zz - z) < 0.8, { bounds: { x: [56, 64], z: [z - 7, z + 7] } });
    return r.found;
  }, z);
}
/** Pasaules punkta projekcija uz ekrāna (NDC), lai „klikšķinātu” tieši uz objekta. */
async function ndcOf(x, y, z) {
  return H(([x, y, z]) => {
    const cam = window.hangar.cam.camera;
    cam.updateMatrixWorld();
    const v = cam.position.clone().set(x, y, z).project(cam);
    return { x: v.x, y: v.y, z: v.z };
  }, [x, y, z]);
}
/** Kamera skatās no spēlētāja uz punktu (pirmā persona) – klikšķis ekrāna centrā trāpa tajā. */
async function aimAt(x, y, z) {
  await H(([x, y, z]) => {
    const h = window.hangar;
    const p = h.player;
    h.cam.firstPerson = true;
    const ex = p.x; const ey = p.feet + 1.65; const ez = p.z;
    h.cam.yaw = Math.atan2(-(x - ex), -(z - ez));
    h.cam.pitch = -Math.atan2(y - ey, Math.hypot(x - ex, z - ez));
  }, [x, y, z]);
  await sleep(500);
}

await load('?fresh=1');
await H(() => localStorage.clear());
await load('?fresh=1');
const info = await H(() => window.hangar.layoutInfo());
console.log('plānojums', info.version, info.hash);
check('ielādēts v21 plānojums', /^H04-v21-/.test(info.version), info.version);

// =================================================================== 1. Bay 2 – pacelta lidmašīna, astes atstarpe
if (want('tail')) {
  console.log('\n== 1. Bay 2 (C) pacelta uz pacēlājiem – astes atstarpe ==');
  const r = await H(() => {
    const h = window.hangar;
    const C = h.model.aircraft.find((a) => a.id === 'C');
    const tp = C.parts.filter((p) => p.id.startsWith('tailplane'));
    const top = Math.max(...tp.map((p) => p.y1));
    const g = h.world.aircraft.getObjectByName('aircraft-C');
    const dock = h.layout.slabs.find((s) => s.id === 'TD-C-L1');
    const jacks = h.model.equipment.filter((e) => e.id.startsWith('JK-C-')).map((e) => ({ id: e.id, h: e.h, mesh: h.world.props.getObjectByName(e.id)?.userData.jackHeight ?? null }));
    const cabin = h.model.walkSlabs.find((s) => s.id === 'cabin-C');
    // stabilizatora pārklāšanās ar doka platformu plānā
    const fp = h.layout.tailDocks.find((d) => d.id === 'TD-C').footprint;
    const under = tp.some((p) => p.x1 > fp.x[0] && p.x0 < fp.x[1] && p.z1 > fp.z[0] && p.z0 < fp.z[1]);
    return { lift: h.layout.aircraft.find((a) => a.id === 'C').lift, groupY: g?.position.y, tailTopCollision: top, tailTopVisual: 6.1 + (g?.position.y || 0), dockUnderside: dock.y - (dock.t || 0.15), apron: 7.3, cabinY: cabin.y, under, jacks };
  });
  check('C pacelta: modelis un kolīzijas par vienu lift augstumu', Math.abs(r.groupY - r.lift) < 1e-6 && Math.abs(r.cabinY - (2.9 + r.lift)) < 1e-6, `lift ${r.lift} m, modelis y ${r.groupY}, salona grīda ${f2(r.cabinY)} m`);
  check('stabilizators zem astes doka platformas (tāpēc ierobežo pacelšanu)', r.under);
  const vis = r.apron - r.tailTopVisual;
  check('redzama atstarpe stabilizators ↔ astes doks (apmale 7,30 / platforma 7,45)', vis >= 0.1 && r.dockUnderside - r.tailTopCollision >= 0.2, `līdz apmalei ${f2(vis)} m (vizuāli), līdz platformai ${f2(r.dockUnderside - r.tailTopCollision)} m (kolīzija)`);
  check('atlikusī starpība salona grīda ↔ mezanīns', true, `${f2(4.5 - r.cabinY)} m`);
  check('pacēlāji izbīdīti līdz atbalsta punktiem', r.jacks.every((j) => j.mesh == null || Math.abs(j.mesh - j.h) < 0.02), r.jacks.map((j) => `${j.id} ${f2(j.h)}`).join(', '));
  await tp(68.6, 76.5, 1);
  await H(() => { const h = window.hangar; h.cam.firstPerson = true; h.cam.yaw = Math.atan2(-(64.6 - 68.6), -(81.6 - 76.5)); h.cam.pitch = -0.32; });
  await shot('01-bay2-stabilizators-un-astes-doks');
  await H(() => { const h = window.hangar; h.player.x = 62.2; h.player.z = 79.0; h.cam.yaw = Math.atan2(-(66 - 62.2), 0); h.cam.pitch = -0.28; });
  await shot('01-bay2-stabilizators-profils');
  await H(() => { window.hangar.cam.firstPerson = false; });
  await tp(40, 72, 0);
  await view(look(40, 72, 50, 85.4), 0.12, 16);
  await shot('01-bay2-pacelta-uz-paceljiem');
}

// =================================================================== 2. R2/L2 klāji – pilns cikls ar E
const DECKS = ['EP-A-R2', 'EP-A-L2', 'EP-C-R2', 'EP-C-L2'];
if (want('lift')) {
  console.log('\n== 2. R2/L2 paceļamie klāji: E pie pults, spēlētājs uz klāja, abi gali ==');
  for (const id of DECKS) {
    await H((id) => { const h = window.hangar; h.liftDecks.set(id, h.liftDecks.byId.get(id).min); }, id);
    await sleep(200);
    const c = await H((id) => window.hangar.liftState().find((d) => d.id === id), id);
    // nostāj uz klāja pie pults (0,55 m no tās uz klāja vidu)
    const pos = await H((id) => {
      const h = window.hangar;
      const d = h.liftDecks.byId.get(id);
      const it = d.item;
      const c = it.cfg.walk.controller;
      const o = { cx: it.x, cz: it.z, angle: it.angle, hw: it.hw, hd: it.hd };
      const u = c.u * 0.55; const v = c.v;
      return { x: o.cx + u * Math.cos(o.angle) + v * Math.sin(o.angle), z: o.cz - u * Math.sin(o.angle) + v * Math.cos(o.angle), y: it.y + d.h };
    }, id);
    await tp(pos.x, pos.z, 0, pos.y);
    const s0 = await st();
    const p0 = await prompt();
    await press('KeyE');
    const up = await waitFor((id) => window.hangar.liftState().find((d) => d.id === id).state === 'top', id, 14);
    const s1 = await st();
    const top = await H(([id, x, z]) => { const h = window.hangar; const d = h.liftState().find((q) => q.id === id); return { h: d.h, floor: h.physics.floorAt(x, z, d.h + 0.05), mesh: h.world.movables.get(id).userData.deckH }; }, [id, s1.x, s1.z]);
    if (id === 'EP-C-R2') await shot('02-klajs-augsa-EP-C-R2');
    const p1 = await prompt();
    await press('KeyE');
    const down = await waitFor((id) => window.hangar.liftState().find((d) => d.id === id).state === 'bottom', id, 14);
    const s2 = await st();
    const bot = await H(([id, x, z]) => { const h = window.hangar; const d = h.liftState().find((q) => q.id === id); return { h: d.h, floor: h.physics.floorAt(x, z, d.h + 0.05), mesh: h.world.movables.get(id).userData.deckH }; }, [id, s2.x, s2.z]);
    check(`${id}: E pie pults – ceļas līdz augšai ar spēlētāju`, up && Math.abs(s1.feet - c.max) < 0.03 && Math.abs(top.floor - c.max) < 0.01 && Math.abs(top.mesh - c.max) < 0.01,
      `uzvedne „${p0}”; ${f2(s0.feet)} → ${f2(s1.feet)} m (virsma ${f2(top.floor)}, modelis ${f2(top.mesh)})`);
    check(`${id}: E – nolaižas līdz apakšai ar spēlētāju`, down && Math.abs(s2.feet - c.min) < 0.03 && Math.abs(bot.floor - c.min) < 0.01 && Math.abs(bot.mesh - c.min) < 0.01,
      `uzvedne „${p1}”; → ${f2(s2.feet)} m (virsma ${f2(bot.floor)}, modelis ${f2(bot.mesh)})`);
  }
  // atpakaļ sākuma stāvoklī (C – augšā pie paceltās lidmašīnas sliekšņa)
  await H(() => { const h = window.hangar; for (const id of ['EP-C-R2', 'EP-C-L2']) h.liftDecks.set(id, h.liftDecks.byId.get(id).max); });
}

// =================================================================== 3. maršruts salons → klājs → mezanīns un atpakaļ
if (want('route')) {
  console.log('\n== 3. Salons → R2/L2 → klājs → josla → mezanīns un atpakaļ; margas ar klikšķi ==');
  for (const id of ['EP-C-R2', 'EP-C-L2', 'EP-A-R2', 'EP-A-L2']) {
    const ac = id[3];
    const door = id.slice(5);
    const railId = `RAIL-${ac}-${door}`;
    await H((id) => { const h = window.hangar; const d = h.liftDecks.byId.get(id); h.liftDecks.set(id, d.max); }, id);
    const geo = await H(([id, railId, ac, door]) => {
      const h = window.hangar;
      const d = h.aircraftDoors.find((q) => q.id === `${ac}-${door}`);
      const r = h.model.removableRails.find((q) => q.id === railId).entry;
      return { door: { x: d.x, z: d.z, nx: d.nx, nz: d.nz, sill: d.sill }, rail: { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2, y: r.y0 } };
    }, [id, railId, ac, door]);
    const aligned = Math.abs(geo.door.sill - 3.95) < 0.01;
    const cabin = { x: geo.door.x - geo.door.nx * 1.3, z: geo.door.z - geo.door.nz * 1.3 };
    if (aligned) {
      // sākums salonā, durvis atver ar E
      await tp(cabin.x, cabin.z, 0, geo.door.sill);
      const r0 = await walkPath(geo.door.x - geo.door.nx * 0.5, geo.door.z - geo.door.nz * 0.5, 0, 0.3, geo.door.sill, 20);
      const p = await prompt();
      await press('KeyE');
      const opened = await waitFor((i) => (window.hangar.entryDoors().find((d) => d.id === i)?.t ?? 0) > 0.95, `${ac}-${door}`, 8);
      check(`${id}: salonā pie durvīm, E atver durvis`, r0.ok && opened, `uzvedne „${p}”`);
    } else {
      // Bay 1: lidmašīna uz zemes (slieksnis 2,9) – klājs augšā (3,95) savienojas tikai ar mezanīnu
      const dk = await H((id) => { const it = window.hangar.liftDecks.byId.get(id).item; return { x: it.x, z: it.z, y: it.y + window.hangar.liftDecks.byId.get(id).h }; }, id);
      await tp(dk.x, dk.z, 0, dk.y);
    }
    // uz joslas pie margas
    const strip = { x: 60.4, z: geo.rail.z + (door === 'R2' ? 0.25 : -0.25) };
    const r1 = await walkPath(strip.x, strip.z, 0, 0.3, 3.95, 40);
    check(`${id}: ${aligned ? 'no salona caur durvīm ' : ''}pa klāju līdz joslai pie galerijas`, r1.ok, `${r1.n ?? 0} soļi`);
    // marga uzlikta – ceļa uz mezanīnu nav
    const blocked = !(await localCross(geo.rail.z));
    check(`${id}: ar uzliktu margu uz mezanīnu netiek`, blocked);
    // klikšķis uz margas (ekrāna centrā – tas pats ceļš, ko peles klikšķis ar fiksētu peli)
    await aimAt(geo.rail.x, geo.rail.y + 0.9, geo.rail.z);
    if (id === 'EP-C-R2') await shot('03-josla-un-noņemama-marga');
    const clicked = await H(() => window.hangar.clickAim(0, 0));
    const removed = await H((r) => !window.hangar.railState()[r].active && !window.hangar.railState()[r].visible, railId);
    check(`${id}: klikšķis noņem margas posmu ${railId}`, clicked === railId && removed, `trāpīja: ${clicked}`);
    if (id === 'EP-C-R2') await shot('03-marga-noņemta');
    await H(() => { window.hangar.cam.firstPerson = false; });
    const r2 = await walkPath(62.2, geo.rail.z, 1, 0.4, 4.5, 30);
    const s2 = await st();
    check(`${id}: pāri joslai un pakāpienam uz mezanīna`, r2.ok && Math.abs(s2.feet - 4.5) < 0.02, `(${f2(s2.x)}, ${f2(s2.z)}, y ${f2(s2.feet)})`);
    if (id === 'EP-C-R2') {
      await view(look(s2.x, s2.z, 59.5, geo.door.z), 0.25, 5);
      await shot('03-no-mezanina-uz-klaju-un-salonu');
    }
    // atpakaļ
    const back = aligned ? await walkPath(cabin.x, cabin.z, 0, 0.35, geo.door.sill, 40) : await walkPath(strip.x, strip.z, 0, 0.3, 3.95, 30);
    const s3 = await st();
    check(`${id}: atpakaļ ${aligned ? 'salonā' : 'uz klāja'} pa to pašu ceļu`, back.ok && Math.abs(s3.feet - (aligned ? geo.door.sill : 3.95)) < 0.03, `y ${f2(s3.feet)}`);
    // marga atpakaļ ar klikšķi (no joslas)
    if (aligned) await walkPath(strip.x, strip.z, 0, 0.3, 3.95, 30);
    await aimAt(geo.rail.x, geo.rail.y + 0.8, geo.rail.z);
    const c2 = await H(() => window.hangar.clickAim(0, 0));
    const restored = await H((r) => window.hangar.railState()[r].active && window.hangar.railState()[r].visible, railId);
    const blocked2 = !(await localCross(geo.rail.z));
    check(`${id}: klikšķis uzliek margu atpakaļ – ceļš atkal slēgts`, c2 === railId && restored && blocked2, `trāpīja: ${c2}`);
    await H(() => { window.hangar.cam.firstPerson = false; });
    if (aligned) {
      await walkPath(geo.door.x - geo.door.nx * 0.5, geo.door.z - geo.door.nz * 0.5, 0, 0.3, geo.door.sill, 20);
      await press('KeyE'); // aizver durvis
    }
    // E pie margas (otrs veids) – noņem un uzliek
    const s4 = await st();
    const pr = await prompt();
    void s4; void pr;
  }
  // E veids: pie A R2 joslas
  await H(() => { const h = window.hangar; h.liftDecks.set('EP-A-R2', 3.95); });
  await tp(60.5, 20.3, 0, 3.95);
  const pe = await prompt();
  await press('KeyE');
  const offE = await H(() => !window.hangar.railState()['RAIL-A-R2'].active);
  await press('KeyE');
  const onE = await H(() => window.hangar.railState()['RAIL-A-R2'].active);
  check('marga arī ar E (uzvedne pie margas)', offE && onE, `„${pe}”`);
  await H(() => { const h = window.hangar; h.liftDecks.set('EP-A-R2', 2.9); });
}

// =================================================================== 4. biroji, grīdas, NPC, kvesti
if (want('offices')) {
  console.log('\n== 4. 2. stāvs: logi, reģistratūra, lāčāda, grīdas, HR kūka, Facility ==');
  const w = await H(() => {
    const h = window.hangar;
    const big = h.model.openings.filter((o) => o.kind === 'window' && o.level === 1 && Math.abs(o.h - 1.7) < 1e-6 && Math.abs(o.y0 - 5.1) < 1e-6);
    const rooms = [...new Set(big.map((o) => o.room))].sort();
    const glass = h.model.glass.filter((g) => g.y0 > 4.6 && g.y0 < 5.2);
    const solid = big.every((o) => { const [x, z] = o.axis === 'x' ? [o.s, o.c] : [o.c, o.s]; return h.physics.blocked(x, z, 4.5, 0.25); });
    const meeting = h.layout.rooms.find((r) => r.id === '6/7' && r.level === 1).openings.filter((o) => o.kind === 'window').map((o) => `${o.side}@${o.at}`);
    const mat = h.world.root.getObjectByName('glass')?.material;
    return { rooms, n: big.length, glass: glass.length, solid, meeting, opacity: mat?.opacity, transparent: mat?.transparent };
  });
  check('lieli iekšējie logi Finance stilā 2. stāva birojos', w.rooms.length >= 13 && !w.rooms.includes('6/7'), `${w.n} logi telpās ${w.rooms.join(', ')}`);
  check('stikls caurspīdīgs, logu ailas cietas (cauri neiet)', w.transparent && w.opacity < 0.5 && w.solid, `necaurredzamība ${w.opacity}`);
  check('Meeting room 6/7 – iekšējo logu nav', w.meeting.every((m) => m.startsWith('W') || m.startsWith('S')), w.meeting.join(', '));
  await tp(44.5, -11.6, 1);
  await view(look(44.5, -11.6, 44.5, -16), 0.05, 4);
  await shot('04-biroju-logi-13-15-no-gaitena');
  await tp(47.2, -11.3, 1);
  await view(look(47.2, -11.3, 47, -6), 0.1, 4);
  await shot('04-biroju-logi-14-no-gaitena');
  // reģistratūra
  const fd = await H(() => { const h = window.hangar; const e = h.model.equipment.find((q) => q.id === 'FD-L1'); const g = h.world.props.getObjectByName('FD-L1'); let n = 0; g?.traverse((o) => { if (o.name === 'seated-worker' || o.type === 'Group') n++; }); return { x: e.x, z: e.z, level: e.level, seated: !!e.seated }; });
  check('front desk pie 11,6; −9,5; 4,5 ar sēdošu administratori', Math.abs(fd.x - 11.6) < 0.01 && Math.abs(fd.z + 9.5) < 0.01 && fd.level === 1 && fd.seated, `(${fd.x}, ${fd.z}, līm. ${fd.level})`);
  await tp(14.2, -9.3, 1);
  await view(look(14.2, -9.3, 11.6, -9.5), 0.3, 3.2);
  await shot('04-front-desk-modeli');
  // lāčāda
  await tp(63.8, -2.0, 1);
  await view(look(63.8, -2.0, 62, -3.3), 0.75, 3.5);
  await shot('04-laca-ada');
  // grīdas: pelēkais linolejs bez mirgošanas (tā pati nobīde kā linolejam, paklājs virs)
  const fl = await H(() => {
    const h = window.hangar;
    const greys = []; h.world.root.traverse((o) => { if (o.name?.startsWith('floor-grey-')) greys.push({ n: o.name, y: o.geometry?.attributes.position.getY(0) ?? o.position.y, po: o.material.polygonOffset, f: o.material.polygonOffsetFactor }); });
    const carpets = []; h.world.root.traverse((o) => { if (o.userData?.carpet) carpets.push({ id: o.userData.carpet.id, y: o.position.y, f: o.material.polygonOffsetFactor }); });
    const walk = [[30, -11.6], [33, -7.5], [72.5, 5], [62.7, -16], [24.5, -16]].map(([x, z]) => h.physics.floorAt(x, z, 4.55));
    return { greys, carpets, walk };
  });
  check('2. stāvs bez paklāja – pelēks linolejs (nobīde pret mirgošanu), paklāji virs tā', fl.greys.length >= 10 && fl.greys.every((g) => g.po && g.f <= -1) && fl.carpets.every((c) => c.f < -1), `${fl.greys.length} pelēkas virsmas; paklāji: ${fl.carpets.map((c) => c.id).join(', ')}`);
  check('staigāšanas augstums vienāds (4,50) pārejās', fl.walk.every((y) => Math.abs(y - 4.5) < 1e-6), fl.walk.map(f2).join(' / '));
  check('paklājs turpinās padziļinājumā pie Breakroom (KS)', fl.carpets.some((c) => c.id === 'CARPET-KS'));
  await tp(33.2, -11.2, 1);
  await view(look(33.2, -11.2, 33.2, -5), 0.35, 4);
  await shot('04-paklajs-ks-un-pelekais-linolejs');
  await tp(72.6, 1.5, 1);
  await view(look(72.6, 1.5, 72.6, 12), 0.25, 4);
  await shot('04-pelekais-gaitenis-k4');
  // HR kūka
  const hr = await H(() => { const h = window.hangar; const c = h.model.equipment.find((q) => q.id === 'CAKE-HR'); const others = h.model.equipment.filter((q) => q.level === 1 && q.zone === 'L2' && q.id !== 'CAKE-HR' && !q.wall); const gap = Math.min(...others.map((o) => Math.hypot(Math.max(0, o.rect.x0 - c.rect.x1, c.rect.x0 - o.rect.x1), Math.max(0, o.rect.z0 - c.rect.z1, c.rect.z0 - o.rect.z1)))); return { x: c.x, z: c.z, gap }; });
  const around = await H(() => { const h = window.hangar; const c = h.model.equipment.find((q) => q.id === 'CAKE-HR'); const r = c.rect; const pts = [[r.x0 - 0.45, c.z], [r.x1 + 0.45, c.z], [c.x, r.z0 - 0.45], [c.x, r.z1 + 0.45]]; return pts.every(([x, z]) => !h.physics.blocked(x, z, 4.5)); });
  check('HR: galds ar kūku telpas vidū, apkārt var apiet', hr.gap >= 0.85 && around, `(${hr.x}, ${hr.z}), līdz tuvākajai mēbelei ${f2(hr.gap)} m`);
  await tp(4.6, -12.6, 1);
  await view(look(4.6, -12.6, 3.2, -15.5), 0.45, 3.2);
  await shot('04-hr-kuka');
  // Facility
  await tp(56.6, -9.2, 1);
  await view(look(56.6, -9.2, 57.5, -6.7), 0.05, 1.5);
  await H(() => { window.hangar.cam.firstPerson = true; window.hangar.cam.pitch = -0.1; });
  await shot('04-facility-rasejumi');
  await H(() => { const h = window.hangar; h.cam.yaw = Math.atan2(-(61 - 59.2), -(-8.3 + 8.3)); h.player.x = 59.2; h.player.z = -8.3; });
  await shot('04-facility-elektriba');
  await H(() => { window.hangar.cam.firstPerson = false; });
}

if (want('npc')) {
  console.log('\n== 4b. NPC: paklāja griezēji, pirts dziesmas (kustība runas laikā), tvaiks ==');
  await tp(74.3, 27.8, 1);
  await view(look(74.3, 27.8, 74.3, 30.6), 0.45, 4.5);
  const a0 = await H(() => window.hangar.ambient.snapshot().actors.filter((a) => a.kind === 'cutter').map((a) => a.arm));
  await sleep(900);
  const a1 = await H(() => window.hangar.ambient.snapshot().actors.filter((a) => a.kind === 'cutter').map((a) => a.arm));
  check('divi darbinieki uz grīdas griež paklāju (kustība)', a0.length === 2 && a0.some((v, i) => Math.abs(v - a1[i]) > 0.01), `rokas ${a0.map(f2)} → ${a1.map(f2)}`);
  await shot('05-paklaja-griezeji');
  // pirts: dziesma pēc klusuma – paātrināta (chantT), spēlētājs tuvumā iet ar W runas laikā
  await tp(77.0, 10.4, 1);
  await H(() => { const S = window.hangar.ambient.sauna; S.talk.timer = 999; S.chantT = 0.3; });
  const sang = await waitFor(() => window.hangar.ambient.snapshot().log.some((l) => l.place === 'sauna-chant'), null, 8);
  const sx = await st();
  await page.keyboard.down('KeyW');
  await sleep(700);
  const during = await H(() => Object.values(window.hangar.ambient.snapshot().talk).filter(Boolean));
  await page.keyboard.up('KeyW');
  const sy = await st();
  const moved = Math.hypot(sy.x - sx.x, sy.z - sx.z);
  await tp(80.2, 10.9, 1);
  await view(look(80.2, 10.9, 82.5, 8.6), 0.2, 2.6);
  const shout = await waitFor(() => window.hangar.ambient.snapshot().log.some((l) => l.key === 'amb.sauna.shout'), null, 12);
  await shot('07-pirts-dziesma-un-tvaiks');
  await waitFor(() => !window.hangar.ambient.sauna.chant, null, 8);
  const sn = await H(() => window.hangar.ambient.snapshot());
  check('pirts dziesma: dziedājums → „Bara, bada, bastu!”', sang && shout, sn.log.filter((l) => l.place === 'sauna-chant').map((l) => `${l.who}: ${l.text}`).join(' | '));
  check('runas laikā kustība ar W strādā (nav dialoga)', moved > 0.8 && during.length > 0 && !(await H(() => window.hangar.dialog.isOpen())), `pārvietojās ${f2(moved)} m, burbuļi: ${during.length}`);
  check('pēc dziedājuma – ilgs klusums līdz nākamajam', sn.sauna.chant === null && sn.sauna.chantT >= 75, `nākamais pēc ~${sn.sauna.chantT} s klausīšanās`);
  check('tvaiks virs krāsns', sn.steam?.visible && sn.steam.maxY > 5.6, `daļiņas ${sn.steam?.n}, augstākā y ${sn.steam?.maxY}`);
  const lines = await H(() => ['amb.sauna.c4.1', 'amb.sauna.c5.1'].map((k) => window.hangar.i18n.t(k)));
  check('jaunās atziņas sarunu rotācijā (EN)', lines.every((l) => l && !l.startsWith('amb.')), lines.join(' | '));
  const sr = await H(() => { const h = window.hangar; const r = h.layout.rooms.find((q) => q.id === 'SR' && q.level === 1); return { win: r.openings.filter((o) => o.kind === 'window').length, floor: r.floor, wallBlocked: h.physics.blocked(84.25, 9.5, 4.5, 0.2) }; });
  check('pirts logs aizmūrēts, flīžu grīda', sr.win === 0 && sr.floor === 'tile', JSON.stringify(sr));
}

if (want('quests')) {
  console.log('\n== 4c. Esošie kvestu maršruti ==');
  const rep = await H(() => window.hangar.runChecks());
  check('plānojuma pārbaude pārlūkā – 0 kļūdas', /OK \(0 kļūdas/.test(rep), rep.split('\n')[0]);
  const q = await H(() => {
    const h = window.hangar;
    const L = h.layout;
    const out = [];
    const from = (x, z, lv) => { h.teleport(x, z, lv); };
    from(L.spawn.x, L.spawn.z, 0);
    for (const s of L.quest.steps) out.push([`pump:${s.id}`, !!h.pathTo(s.target.x, s.target.z, s.target.level, s.target.r)]);
    const cl = h.model.equipment.find((e) => e.id === 'CL-34');
    const lk = h.model.equipment.find((e) => e.id === 'LK-24');
    out.push(['pete:CL-34', !!h.pathTo(cl.x - 1.0, cl.z, 1, 1.2)]);
    out.push(['pete:LK-24', !!h.pathTo(lk.x - 1.0, lk.z, 1, 1.2)]);
    // Tony apmācības punkti (no Toolstore iekšpuses)
    from(76.0, 49.0, 0);
    for (const [x, z] of [[72.6, 47.6], [77.6, 41.4], [81.0, 41.4], [82.6, 56.2], [82.9, 52.0], [74.2, 50.6]]) out.push([`tony:${x},${z}`, !!h.pathTo(x, z, 0, 0.7)]);
    from(L.spawn.x, L.spawn.z, 0);
    return out;
  });
  check('kvestu mērķi sasniedzami (sūknis, Pete, Tony apmācība)', q.every(([, ok]) => ok), q.map(([k, ok]) => `${k}:${ok ? 'ok' : 'NĒ'}`).join(' '));
}

// =================================================================== 5. pārējie punkti – skati
if (want('views')) {
  console.log('\n== 5. Skati: Mechanics room, Toolstore, Breakroom, laika līnija, workshop, ārpuse ==');
  const mr = await H(() => {
    const h = window.hangar;
    const screens = []; h.world.props.traverse((o) => { if (o.userData?.screen) screens.push(o.userData.screen); });
    const dd = []; h.world.root.traverse((o) => { if (o.name === 'dirty-dozen') dd.push(o.userData.text); });
    let sheet = null; h.world.root.traverse((o) => { if (o.name === 'project-sheet') sheet = o.userData.text; });
    const seated = h.model.equipment.filter((e) => e.zone === '14' && e.type === 'desk' && e.seated).length;
    return { screens, dd: dd.length, sheet, seated };
  });
  check('Mechanics room 14: mehāniķi pie datoriem, ekrāni (katalogs + rokasgrāmatas)', mr.seated >= 3 && mr.screens.includes('moto') && mr.screens.filter((s) => s.startsWith('amm')).length >= 3, `${mr.seated} sēž; ekrāni: ${mr.screens.join(', ')}`);
  check('Dirty Dozen plakāti (12)', mr.dd === 12, `${mr.dd}`);
  check('Bay 2 projekta lapa – precīzas vērtības', mr.sheet === 'Bay 2 Project: SUS\nTC: 15902\nTH: 32984\nGrease: ASG33\nHyd fluid: Hyjet-5A', JSON.stringify(mr.sheet));
  await tp(77.6, 68.6, 0);
  await H(() => { const h = window.hangar; h.cam.firstPerson = true; h.cam.yaw = 0; h.cam.pitch = 0.05; });
  await shot('01-mechanics-motociklu-katalogs');
  await H(() => { const h = window.hangar; h.player.x = 74.5; h.player.z = 68.4; });
  await shot('01-mechanics-rokasgramata');
  await H(() => { const h = window.hangar; h.player.x = 73.0; h.player.z = 68.2; h.cam.yaw = Math.PI / 2; h.cam.pitch = -0.05; });
  await shot('01-bay2-projekta-lapa');
  await H(() => { const h = window.hangar; h.player.x = 78.0; h.player.z = 70.3; h.cam.yaw = Math.PI; h.cam.pitch = -0.15; });
  await shot('01-dirty-dozen-dienvidu-siena');
  await H(() => { window.hangar.cam.firstPerson = false; });
  await tp(76.5, 51.0, 0);
  await view(look(76.5, 51.0, 76, 58), 0.35, 4.5);
  await shot('02-toolstore-plaukti');
  await tp(74.0, 46.0, 0);
  await view(look(74.0, 46.0, 71.5, 42), 0.3, 3.5);
  await shot('02-toolstore-urbjmasinas');
  await tp(33.0, -1.4, 1);
  await view(look(33.0, -1.4, 34.4, -4.6), 0.3, 3.2);
  await shot('02-breakroom-ledusskapji');
  await tp(72.6, 6.0, 1);
  await H((y) => { const h = window.hangar; h.cam.firstPerson = true; h.cam.yaw = y; h.cam.pitch = -0.05; }, look(72.6, 6.0, 74.3, 9.5));
  await shot('03-evolucija-1');
  await H((y) => { const h = window.hangar; h.player.z = 14.0; h.cam.yaw = y; }, look(72.6, 14.0, 74.3, 17.0));
  await shot('03-evolucija-2');
  await H(() => { window.hangar.cam.firstPerson = false; });
  await tp(78.2, 26.2, 1);
  await view(look(78.2, 26.2, 78.3, 22.4), 0.4, 3.6);
  await shot('05-workshop-sujmasinas');
  await tp(73.5, 28.5, 1);
  await view(look(73.5, 28.5, 71.4, 31.6), 0.25, 3.2);
  await shot('05-paklaju-rulli');
  await tp(-30, 60, 0);
  await view(look(-30, 60, 30, 60), -0.05, 6);
  await shot('02-arpuse-zila-vartu-puse');
  await tp(100, 50, 0);
  await view(look(100, 50, 70, 50), -0.1, 8);
  await shot('02-arpuse-zila-austrumi');
  const ext = await H(() => { let n = 0; window.hangar.world.root.traverse((o) => { if (o.name === 'walls-exterior-blue' || o.name === 'door-exterior-blue' || o.name?.startsWith('walls-exterior-blue')) n++; }); return n; });
  check('ārpuse zila (sienas + vārtu ārējās skaldnes)', ext > 1, `${ext} meši`);
}

check('konsolē nav kļūdu', errors.length === 0, errors.slice(0, 3).join(' | '));
const ok = results.filter((r) => r.ok).length;
console.log(`\n${ok}/${results.length} OK`);
fs.writeFileSync(path.join(OUT, 'rezultati.json'), JSON.stringify({ results, errors }, null, 2));
await browser.close();
process.exit(ok === results.length ? 0 : 1);
