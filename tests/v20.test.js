// v20: telpu iekārtojums, HR un akvārijs, tilta celtņi, paletes pacēlāji (kaste, braukšana), gājēju pāreja un caurlaižu
// punkts, uz augšu paceļami angāra vārti, kvestu panelis.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { H04 } from '../src/layout/h04Layout.js';
import { buildWorldModel } from '../src/world/model.js';
import { Physics, PLAYER } from '../src/world/physics.js';
import { MovableSystem } from '../src/world/movables.js';
import { PalletLifterSystem, alignDeg } from '../src/world/palletLifters.js';
import { CraneSystem } from '../src/world/cranes.js';
import { bfs, navBounds } from '../src/world/nav.js';
import { runAllChecks } from '../src/world/validate.js';
import { doorZones } from '../src/world/validate.js';
import { rectOverlap, rectDistance } from '../src/world/geom.js';
import { toWorld } from '../src/world/obb.js';
import { questEntries } from '../src/game/questPanel.js';
import { QuestRunner } from '../src/game/questRunner.js';
import { QUESTS, INTRO_CHAIN, JOBS } from '../src/config/quests.js';
import { SEATED_LOOKS } from '../src/config/characters.js';

const Y = H04.levels.y;
const loc = (c) => JSON.parse(fs.readFileSync(new URL(`../locales/${c}.json`, import.meta.url), 'utf8'));
const room = (level, id) => H04.rooms.find((r) => r.level === level && r.id === id);
const inRoom = (e, r) => e.x > r.x[0] && e.x < r.x[1] && e.z > r.z[0] && e.z < r.z[1];
const fresh = () => {
  const model = buildWorldModel(H04);
  const physics = new Physics(model);
  const movables = new MovableSystem(physics, H04);
  const lifters = new PalletLifterSystem(movables, model);
  return { model, physics, movables, lifters };
};
const player = (x, z, feet = 0) => ({ x, z, feet, vy: 0, grounded: true, height: PLAYER.height });
const pathOk = (physics, from, to, r = 0.6) => bfs(physics, { ...from, feet: from.feet ?? 0 }, (x, z, f) => Math.abs(f - (to.feet ?? 0)) < 0.05 && Math.hypot(x - to.x, z - to.z) <= r, { bounds: navBounds(H04), step: 0.25, path: true });

test('v20: plānojums bez kļūdām, versija v20', () => {
  assert.match(H04.version, /^H04-v2[0-3]-/);
  assert.deepEqual(runAllChecks(H04).sections.flatMap((s) => s.errors), []);
});

// ------------------------------------------------------------------ 1. telpas
test('tukšās telpas iekārtotas pēc nodaļas (abos stāvos)', () => {
  const eq = [...H04.equipment, ...H04.movables];
  const count = (level, id) => eq.filter((e) => e.level === level && inRoom(e, room(level, id))).length;
  for (const [lv, id, n] of [[0, 'SMW', 3], [0, '28', 4], [0, '31', 3], [0, '26', 6], [0, '30', 7], [0, '2', 3], [0, '11', 2], [0, '16', 4], [0, '17', 4], [0, '22', 3],
    [0, '23', 2], [0, 'L', 6], [0, '21', 8], [1, '6/7', 2], [1, '12', 3], [1, '28', 2], [1, '11', 3], [1, '26', 8], [1, '36', 10], [1, 'X', 2], [1, '2', 4]]) {
    assert.ok(count(lv, id) >= n, `${lv}/${id}: ${count(lv, id)} objekti (vajag ≥ ${n})`);
  }
  // NPC darbība: sēdoši / stāvoši darbinieki birojos un darbnīcās
  const people = (lv, id) => eq.filter((e) => e.level === lv && inRoom(e, room(lv, id)) && (e.seated || e.worker || e.guard || e.attendees || e.inspector || e.sitter || e.assistant)).length;
  for (const [lv, id] of [[0, 'SMW'], [0, '26'], [0, '30'], [0, '2'], [0, '11'], [0, '16'], [0, 'L'], [1, '6/7'], [1, '12'], [1, '28'], [1, '11'], [1, '26']]) assert.ok(people(lv, id) >= 1, `${lv}/${id}: darbinieki`);
});

test('Meeting room: garš konferenču galds ar krēsliem visapkārt; ģērbtuve: veļa; angārs: plaukti, paletes plaukti, detaļu statīvi', () => {
  const ct = H04.equipment.find((e) => e.type === 'conferenceTable');
  assert.ok(ct && inRoom(ct, room(1, '6/7')) && ct.w >= 6, 'konferenču galds Meeting room 1');
  const cr = H04.equipment.filter((e) => e.level === 0 && inRoom(e, room(0, '28'))).map((e) => e.type);
  for (const t of ['laundryShelf', 'laundryBasket', 'garmentBench']) assert.ok(cr.includes(t), `ģērbtuvē ${t}`);
  const hall = (e) => e.level === 0 && e.x > 0 && e.x < 71 && e.z > 0 && e.z < 110;
  assert.ok(H04.equipment.filter((e) => hall(e) && e.type === 'storageRack').length >= 3, 'paletes plaukti zālē');
  const cr2 = H04.equipment.filter((e) => hall(e) && e.type === 'partCradle');
  assert.ok(cr2.length >= 4 && new Set(cr2.map((e) => e.variant)).size >= 3, 'detaļu statīvi (dzinējs, aizplāksnis, šasija)');
  assert.ok(cr2.some((e) => e.z < 55) && cr2.some((e) => e.z > 55), 'statīvi abās darba zonās (Bay 1 un Bay 2)');
});

// ------------------------------------------------------------------ 2. HR
test('HR: trīs galdi, pie katra sēž darbinieks – Johnny, Mary, HR vadītāja; akvārijs pie ieejas, durvis brīvas', () => {
  const hr = room(1, '2');
  const desks = H04.equipment.filter((e) => e.type === 'desk' && e.level === 1 && inRoom(e, hr));
  assert.equal(desks.length, 3);
  assert.ok(desks.every((d) => d.seated));
  const j = SEATED_LOOKS.hr.johnny;
  assert.equal(j.hair, 'bald');
  assert.ok(j.beard === 'full' && j.beardColor && (j.beardColor >> 16) > 0xa0, 'rudi bārda');
  assert.equal(j.printArt, 'rock');
  assert.equal(j.top, 'tshirt');
  const m = SEATED_LOOKS.hr.mary;
  assert.ok(m.female && m.tattoos != null && m.earrings != null && m.top === 'tshirt', 'tetovējumi redzami (īsas piedurknes) un auskari');
  assert.ok(desks.some((d) => d.seated === j) && desks.some((d) => d.seated === m) && desks.some((d) => d.seated === SEATED_LOOKS.hr.lead));
  const model = buildWorldModel(H04);
  const aq = model.equipment.find((e) => e.type === 'aquarium');
  const door = hr.openings.find((o) => o.kind === 'door');
  assert.ok(Math.hypot(aq.x - hr.x[1], aq.z - door.at) < 2.5, 'akvārijs pie HR ieejas');
  for (const z of doorZones(model).filter((q) => q.level === 1)) assert.ok(!rectOverlap(aq.rect, z.rect), `akvārijs neaizšķērso ${z.label}`);
  // redzams no gaiteņa: no L1a / gaiteņa K var pieiet akvārija priekšai, no gaiteņa līdz HR durvīm – brīvs ceļš
  const physics = new Physics(model);
  const front = toWorld({ cx: aq.x, cz: aq.z, angle: 0, hw: aq.w / 2, hd: aq.d / 2 }, 0, aq.d / 2 + 0.6);
  assert.ok(pathOk(physics, { x: 30, z: -11.6, feet: Y[1] }, { x: front.x, z: front.z, feet: Y[1] }).found, 'no gaiteņa K līdz akvārijam');
  assert.ok(pathOk(physics, { x: 30, z: -11.6, feet: Y[1] }, { x: 3.2, z: -13.2, feet: Y[1] }).found, 'no gaiteņa K caur HR durvīm'); // v21: telpas vidū (3,25; −15,1) – galds ar kūku
});

// ------------------------------------------------------------------ 3. celtņi un paletes pacēlāji
test('tilta celtņi virs Bay 1 un Bay 2: atsevišķas daļas, kustība uz mērķi robežās, piekabināšana', () => {
  assert.equal(H04.cranes.length, 2);
  const [b1, b2] = H04.cranes;
  assert.ok(b1.z[0] < 25 && b1.z[1] > 25, 'Bay 1 (A) zem celtņa');
  assert.ok(b2.z[0] < 85.4 && b2.z[1] > 85.4, 'Bay 2 (C) zem celtņa');
  for (const c of H04.cranes) {
    assert.ok(c.railY < H04.hall.height - 2.4 - 1.9, 'zem jumta kopnēm (ar ratiņiem)');
    assert.ok(c.railY > 11.76 + 1.0, 'virs astes');
  }
  const cs = new CraneSystem(H04);
  const tgt = cs.moveTo('CRANE-BAY1', { x: 41.5, z: 18.5, hookY: 3.0 });
  for (let i = 0; i < 4000 && cs.get('CRANE-BAY1').moving; i++) cs.update(0.05);
  const s = cs.state('CRANE-BAY1');
  assert.deepEqual([s.x, s.z, s.hookY], [tgt.x, tgt.z, tgt.hookY]);
  const lim = cs.moveTo('CRANE-BAY2', { x: 999, z: -5, hookY: 99 });
  assert.ok(lim.x <= b2.railX[1] && lim.z >= b2.z[0] && lim.hookY < b2.railY, 'robežas');
  assert.ok(cs.attach('CRANE-BAY1', 'ENGINE-A-L') && cs.detach('CRANE-BAY1') === 'ENGINE-A-L');
  assert.equal(cs.state('CRANE-BAY2').z, cs.get('CRANE-BAY2').z, 'celtņi neatkarīgi');
  const src = fs.readFileSync(new URL('../src/render/propsV20.js', import.meta.url), 'utf8');
  for (const p of ['runwayRails', 'bridge', 'trolley', 'hook']) assert.match(src, new RegExp(`${p}`), `daļa ${p}`);
});

/** Stumj (satvēris) vai brauc līdz punktam pa taisni (pagriež, tad brauc). */
function driveTo(sys, it, x, z, { ride = false, grip = 0 } = {}) {
  const { movables, lifters } = sys;
  for (let i = 0; i < 4000; i++) {
    const want = Math.atan2(x - it.x, z - it.z); // +v virziens: (sin a, cos a)
    let da = ((want - it.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    const dist = Math.hypot(x - it.x, z - it.z);
    if (dist < 0.03) return true;
    const turn = Math.abs(da) > 0.02 ? -Math.sign(da) : 0;
    const push = Math.abs(da) < 0.15 ? Math.min(1, dist / 0.3) : 0;
    const r = ride ? lifters.ride(1 / 60, push, turn, 0) : movables.move(it, grip, 1 / 60, push, turn, 0);
    if (!r.moved && (push || turn)) return r.blocked || 'stuck';
  }
  return 'timeout';
}

test('paletes pacēlāji: katram sava kaste; dakšas zem kastes → F paceļ, kaste brauc līdzi, nolaižot paliek jaunajā vietā', () => {
  const sys = fresh();
  const { lifters, physics } = sys;
  // v23: + rokas paletes rati RJ-1 (handJack, bez kastes) – šeit tikai paletes pacēlāji ar kastēm
  const withBox = lifters.lifters.filter((q) => q.type === 'palletLifter');
  assert.equal(withBox.length, 3);
  for (const it of withBox) assert.ok(lifters.boxes.get(it.boxId), `${it.id} kaste`);
  const it = lifters.byId.get('PLT-1');
  const box = lifters.boxes.get('BOX-1');
  // kaste ir šķērslis spēlētājam
  assert.ok(physics.blocked(box.x, box.z, 0), 'kaste uz grīdas – šķērslis');
  // dakšas lejā: pacēlājs iebrauc zem paletes (līdz kastes centrs ir uz dakšām)
  const L = it.cfg.lifter;
  const aim = { x: box.x - Math.sin(it.angle) * L.loadV, z: box.z - Math.cos(it.angle) * L.loadV };
  assert.equal(driveTo(sys, it, aim.x, aim.z), true);
  assert.ok(lifters.alignment(it).ok);
  // nepareizi pagrieztu nepaceļ
  assert.equal(alignDeg(0, Math.PI), 0);
  const res = lifters.toggleForks(it);
  assert.equal(res.action, 'picked');
  for (let i = 0; i < 60; i++) lifters.update(1 / 30);
  assert.equal(it.forkT, 1);
  assert.equal(box.entry.active, false);
  // pārvieto uz citu vietu noliktavā
  const dest = { x: 35.0, z: 117.0 };
  assert.equal(driveTo(sys, it, dest.x, dest.z), true);
  const p = lifters.boxPose(box);
  assert.ok(Math.hypot(p.x - (it.x + Math.sin(it.angle) * L.loadV), p.z - (it.z + Math.cos(it.angle) * L.loadV)) < 1e-6, 'kaste uz dakšām');
  assert.ok(p.y > 0.05, 'kaste pacelta');
  const placed = lifters.toggleForks(it);
  assert.equal(placed.action, 'placed');
  assert.ok(Math.hypot(box.x - 31.0, box.z - 118.6) > 2, 'kaste pārvietota');
  assert.equal(box.entry.active, true);
  // atbrauc atpakaļ (dakšas izslīd no paletes apakšas)
  for (let i = 0; i < 60; i++) lifters.update(1 / 30); // dakšas nolaižas (0,9 s)
  assert.equal(it.forkT, 0);
  const x1 = it.x; const z1 = it.z;
  for (let i = 0; i < 150; i++) assert.ok(sys.movables.move(it, 0, 1 / 60, -1, 0, 0).moved, 'atpakaļgaitā (S) izbrauc no paletes apakšas');
  assert.ok(Math.hypot(it.x - x1, it.z - z1) > 2.0);
  assert.equal(lifters.alignment(it).ok, false);
  // svešu kasti dakšas neieslīd (BOX-2 – PLT-2 kaste)
  const other = lifters.boxes.get('BOX-2');
  assert.notEqual(other.def.lifter, it.id);
});

test('paletes pacēlājs: sienas un iekārta aptur; kaste citiem objektiem ir šķērslis', () => {
  const sys = fresh();
  const { lifters, movables } = sys;
  const it = lifters.byId.get('PLT-1');
  // brauc uz rietumiem pret plauktu SH-213 / sienu – apstājas
  it.angle = -Math.PI / 2; movables.sync(it);
  let blocked = null;
  for (let i = 0; i < 1200 && !blocked; i++) { const r = movables.move(it, 0, 1 / 60, 1, 0, 0); if (!r.moved) blocked = r.blocked; }
  assert.ok(blocked, 'apstājas');
  assert.ok(it.x > 21.8, 'nav izbraucis cauri sienai');
  // PLT-2 kaste ir šķērslis PLT-1? (citā zālē) – tā vietā: kaste BOX-1 ir šķērslis PLT-2 tipa objektam ar paceltām dakšām
  const it3 = lifters.byId.get('PLT-3');
  const b3 = lifters.boxes.get('BOX-3');
  it3.forkTarget = 1; it3.forkT = 1; // dakšas augšā – zem paletes neiebrauc
  const res = driveTo(sys, it3, b3.x - Math.sin(it3.angle) * it3.cfg.lifter.loadV, b3.z - Math.cos(it3.angle) * it3.cfg.lifter.loadV);
  assert.equal(res, 'cargo', 'ar paceltām dakšām atduras pret paleti');
});

test('braukšana (G): uzkāpj, brauc ātrāk nekā stumjot, apstājas pie sienas, nokāpj sānis; ar kasti', () => {
  const sys = fresh();
  const { lifters, movables, physics } = sys;
  const it = lifters.byId.get('PLT-2');
  const m = lifters.mount(it, 0);
  assert.ok(m.ok, 'uzkāpj');
  assert.ok(movables.held.ride && it.ridden && it.entry.y1 >= 2.0, 'brauc stāvus (augstums ar braucēju)');
  // ātrums: 1 s uz priekšu
  const x0 = it.x;
  for (let i = 0; i < 60; i++) lifters.ride(1 / 60, 1, 0, 0);
  assert.ok(it.x - x0 > it.cfg.pushSpeed * 1.5, `brauc ātrāk (${(it.x - x0).toFixed(2)} m/s)`);
  // brauc uz ziemeļiem līdz zāles ziemeļu sienai / plauktam – apstājas, nav cauri
  for (let i = 0; i < 200; i++) lifters.ride(1 / 60, 0, -1, 0); // pagriež
  let stop = null;
  for (let i = 0; i < 3000 && !stop; i++) { const r = lifters.ride(1 / 60, 1, 0, 0); if (!r.moved) stop = r.blocked; }
  assert.ok(stop, 'apstājas pie šķēršļa');
  assert.ok(it.z > 0.2, 'nav izbraucis cauri zāles sienai');
  const off = lifters.dismount(0);
  assert.ok(off.ok, 'nokāpj blakus');
  assert.ok(!physics.blocked(off.x, off.z, 0), 'nokāpšanas vieta brīva');
  assert.equal(movables.held, null);
  assert.ok(it.entry.y1 < 1.5, 'augstums atpakaļ');
  // ar kasti braucot – kaste paliek uz dakšām
  const sys2 = fresh();
  const it2 = sys2.lifters.byId.get('PLT-3');
  const b = sys2.lifters.boxes.get('BOX-3');
  const L = it2.cfg.lifter;
  assert.equal(driveTo(sys2, it2, b.x - Math.sin(it2.angle) * L.loadV, b.z - Math.cos(it2.angle) * L.loadV), true);
  assert.equal(sys2.lifters.toggleForks(it2).action, 'picked');
  assert.ok(sys2.lifters.mount(it2, 0).ok);
  assert.equal(driveTo(sys2, it2, 14.0, 100.0, { ride: true }), true);
  const p = sys2.lifters.boxPose(b);
  assert.ok(Math.hypot(p.x - it2.x, p.z - it2.z) < 0.6 && b.carriedBy === 'PLT-3');
  assert.ok(sys2.lifters.dismount(0).ok);
  assert.equal(sys2.lifters.toggleForks(it2).action, 'placed');
  // saglabāšana / atjaunošana
  const saved = sys2.lifters.serialize();
  const sys3 = fresh();
  sys3.lifters.restore(saved);
  assert.ok(Math.abs(sys3.lifters.boxes.get('BOX-3').x - b.x) < 1e-3);
});

// ------------------------------------------------------------------ 4. pāreja un caurlaižu punkts
test('gājēju pāreja 77;123 → 77;137 (x;z;y) un zils caurlaižu punkts otrā pusē', () => {
  const c = H04.site.crossing;
  assert.deepEqual([c.from, c.to], [[77, 123], [77, 137]]);
  assert.ok(c.z[0] === 123 && c.z[1] === 137 && c.x === 77);
  const r = H04.site.road;
  assert.ok(r.z[0] > 123 && r.z[1] < 137, 'ceļš starp pārejas galiem');
  const cp = room(0, 'CP');
  assert.ok(cp.z[0] >= 137 && cp.x[0] < 77 && cp.x[1] > 77, 'otrā pusē, uz pārejas ass');
  assert.equal(cp.exterior, 0x1f5fbf);
  const roof = H04.roofs.find((q) => q.id === 'cp-roof');
  assert.equal(roof.color, 0x1f5fbf);
  const model = buildWorldModel(H04);
  const walls = model.wallPieces.filter((p) => p.exterior != null);
  assert.ok(walls.length >= 8 && walls.every((p) => p.exterior === 0x1f5fbf), 'visas ārsienas zilas');
  const types = model.equipment.filter((e) => e.zone === 'CP').map((e) => e.type);
  for (const t of ['metalDetector', 'xrayScanner', 'guardPost']) assert.ok(types.includes(t), t);
  const xr = model.equipment.find((e) => e.type === 'xrayScanner');
  assert.equal(xr.labelKey, 'world.explosivesDetection');
  for (const l of ['lv', 'en', 'et']) assert.equal(loc(l)['world.explosivesDetection'], 'Explosives Detection');
  // trīs apsargi ar atšķirīgiem posteņiem
  const guards = model.equipment.filter((e) => e.zone === 'CP' && (e.guard || (e.seated && e.npc?.role === 'guard')));
  assert.equal(guards.length, 3);
  assert.equal(new Set(guards.map((g) => `${g.type}:${g.variant || ''}`)).size, 3);
});

test('no personāla ieejas pāri pārejai caurlaižu punktā; cilvēki – caur metāla detektoru, somas – pa skeneri', () => {
  const model = buildWorldModel(H04);
  const physics = new Physics(model);
  const cp = room(0, 'CP');
  const wtmd = model.equipment.find((e) => e.type === 'metalDetector');
  // 20E durvis (x 71, z 114,9) → pāreja → ieeja ziemeļos
  const p1 = pathOk(physics, { x: 69, z: 114.9 }, { x: 77, z: 139.5 });
  assert.ok(p1.found, 'no angāra līdz caurlaižu punktam');
  assert.ok(p1.path.some((q) => Math.abs(q.x - 77) < 2.2 && q.z > 125 && q.z < 135), 'pa pāreju');
  // iekšā: no izejas puses (ziemeļi) uz ieejas pusi (dienvidi) – tikai caur detektora ailu
  const p2 = pathOk(physics, { x: 77, z: 139.5 }, { x: 77, z: 145 }, 0.4);
  assert.ok(p2.found, 'cauri caurlaižu punktam');
  const crossing = p2.path.filter((q) => Math.abs(q.z - 142) < 0.3);
  assert.ok(crossing.length && crossing.every((q) => Math.abs(q.x - wtmd.x) < 0.45), 'kontroles līniju šķērso tikai pa metāla detektoru');
  assert.ok(pathOk(physics, { x: 77, z: 145 }, { x: 77, z: 149 }).found, 'ieeja dienvidos (no stāvvietas)');
  // somu padeve / saņemšana – sasniedzama nepārbaudītajā un pārbaudītajā pusē
  const xr = model.equipment.find((e) => e.type === 'xrayScanner');
  assert.ok(pathOk(physics, { x: 77, z: 145 }, { x: xr.rect.x0 - 0.35, z: 143.8 }, 0.3).found, 'somas ieliek (dienvidi)');
  assert.ok(pathOk(physics, { x: 77, z: 139.5 }, { x: xr.rect.x0 - 0.35, z: 140.2 }, 0.3).found, 'somas saņem (ziemeļi)');
  assert.ok(cp.openings.filter((o) => o.kind === 'door').length === 2);
});

// ------------------------------------------------------------------ 5. Avionics
test('Avionics: ESD aproces pārbaudes galds ar uzrakstu, LRU plauktos, ugunsdzēšamais aparāts pie sienas', () => {
  const model = buildWorldModel(H04);
  const r13 = room(0, '13');
  const esd = model.equipment.find((e) => e.type === 'esdTestTable');
  assert.ok(esd && inRoom(esd, r13) && esd.labelKey === 'world.esdTest');
  for (const l of ['lv', 'en', 'et']) assert.equal(loc(l)['world.esdTest'], 'ESD Wrist Strap Test');
  const src = fs.readFileSync(new URL('../src/render/propsV20.js', import.meta.url), 'utf8');
  assert.match(src, /aproce/); assert.match(src, /testeris/);
  assert.ok(model.equipment.filter((e) => e.zone === '13' && e.type === 'wireShelf' && e.lru).length >= 2, 'LRU plauktos');
  const fe = model.safety.find((s) => s.kind === 'extinguisher' && s.level === 0 && s.x > r13.x[0] - 0.2 && s.x < r13.x[1] && s.z > r13.z[0] && s.z < r13.z[1]);
  assert.ok(fe, 'ugunsdzēšamais aparāts Avionics telpā');
  const physics = new Physics(model);
  assert.ok(pathOk(physics, { x: 74, z: 62.15 }, { x: fe.access.x, z: fe.access.z }, 0.4).found, 'aparāts sasniedzams');
  assert.ok(pathOk(physics, { x: 74, z: 62.15 }, { x: esd.rect.x0 - 0.5, z: esd.z }, 0.4).found, 'ESD galds sasniedzams');
});

// ------------------------------------------------------------------ 6. vārti un noliktavas
test('angāra vārti paceļas: sadursmes apakšmala seko vērtnēm – cauri var, tiklīdz mala virs galvas', () => {
  assert.equal(H04.hangarDoor.mode, 'lift');
  const model = buildWorldModel(H04);
  const physics = new Physics(model);
  const d = model.dynamic.find((q) => q.kind === 'hangarDoor');
  const zc = 25;
  const set = (t) => { d.y0 = H04.hangarDoor.height * t; d.active = t < 0.999; };
  const tryExit = () => {
    const st = player(4, zc);
    for (let i = 0; i < 240; i++) physics.step(st, -4, 0, 1 / 60);
    return st.x;
  };
  set(0); assert.ok(tryExit() > -0.3, 'aizvērti – ārā neiet');
  set(0.08); assert.ok(tryExit() > -0.3, 'paceļoties – mala vēl galvas augstumā (1,12 m)');
  set(0.15); assert.ok(tryExit() < -3, 'mala 2,1 m – var iziet');
  set(1); assert.ok(tryExit() < -3, 'atvērti');
  set(0); assert.ok(tryExit() > -0.3, 'aizvērti atkal');
  const src = fs.readFileSync(new URL('../src/game/main.js', import.meta.url), 'utf8');
  assert.match(src, /d\.y0 = layout\.hangarDoor\.height \* doorT/);
});

test('Bay 2 storage: datorgaldi ar darbiniekiem austrumos, plaukti rietumos; Bay 1 storage: gari galdi, kastes, brīva eja', () => {
  const b2 = room(0, '30');
  const mid2 = (b2.x[0] + b2.x[1]) / 2;
  const in2 = H04.equipment.filter((e) => e.level === 0 && inRoom(e, b2));
  const desks = in2.filter((e) => e.type === 'desk');
  assert.ok(desks.length >= 3 && desks.every((d) => d.x > mid2) && desks.filter((d) => d.seated).length >= 3);
  const shelves = in2.filter((e) => e.type === 'shelf');
  assert.ok(shelves.length >= 3 && shelves.every((s) => s.x < mid2));
  const b1 = room(0, '26');
  const in1 = H04.equipment.filter((e) => e.level === 0 && inRoom(e, b1));
  assert.ok(in1.filter((e) => e.type === 'longWorktable').length >= 2 && in1.filter((e) => e.type === 'boxGroup').length >= 2);
  const model = buildWorldModel(H04);
  const physics = new Physics(model);
  const n = b1.openings.find((o) => o.side === 'N');
  const s = b1.openings.find((o) => o.side === 'S');
  const p = pathOk(physics, { x: n.at, z: b1.z[0] - 0.8 }, { x: s.at, z: b1.z[1] + 0.8 });
  assert.ok(p.found, 'eja starp durvīm');
  assert.ok(p.path.every((q) => q.z < b1.z[0] || q.z > b1.z[1] || (q.x > 24 && q.x < 30.5)), 'pa vidus eju');
});

// ------------------------------------------------------------------ 7. kvestu panelis
test('kvestu panelis: nosaukumi, statuss, izpildīts / kopā, aktīvais mērķis; atjaunojas pēc mērķa; pabeigtie paliek', () => {
  const ctx = { layout: H04, Y, player: player(0, 0), actions: {}, flash: () => {} };
  const runner = new QuestRunner(QUESTS, ctx, { chain: INTRO_CHAIN, jobs: JOBS });
  const opts = { quests: QUESTS, chain: INTRO_CHAIN, jobs: JOBS };
  runner.completed = [...INTRO_CHAIN];
  let list = questEntries(runner, opts);
  assert.deepEqual(list.map((q) => q.id), [...INTRO_CHAIN, 'pump']);
  assert.ok(list.filter((q) => INTRO_CHAIN.includes(q.id)).every((q) => q.status === 'completed' && q.done === q.total), 'pabeigtie iekļauti');
  assert.equal(list.find((q) => q.id === 'pump').status, 'available');
  runner.start('pump');
  list = questEntries(runner, opts);
  let pump = list.find((q) => q.id === 'pump');
  assert.equal(pump.status, 'active');
  assert.deepEqual([pump.done, pump.total, pump.activeIndex], [0, 3, 0]);
  assert.equal(pump.steps.filter((s) => s.state === 'active').length, 1);
  runner.next(); // mērķis izpildīts
  pump = questEntries(runner, opts).find((q) => q.id === 'pump');
  assert.deepEqual([pump.done, pump.activeIndex], [1, 1]);
  assert.equal(pump.steps[0].state, 'done');
  assert.equal(pump.steps[1].state, 'active');
  runner.next(); runner.next();
  pump = questEntries(runner, opts).find((q) => q.id === 'pump');
  assert.deepEqual([pump.status, pump.done], ['completed', 3]);
  // teksti trīs valodās
  for (const l of ['lv', 'en', 'et']) {
    const j = loc(l);
    for (const k of ['ui.quests.title', 'ui.quests.button', 'ui.quests.progress', 'ui.quests.current', 'ui.quests.close', 'ui.quests.status.active', 'ui.quests.status.completed', 'ui.quests.status.available', 'ui.quests.status.upcoming']) assert.ok(j[k], `${l}: ${k}`);
    for (const q of list) {
      assert.ok(j[`quest.${q.id}.title`], `${l}: quest.${q.id}.title`);
      for (const s of q.steps) assert.ok(j[s.key], `${l}: ${s.key}`);
    }
  }
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /id="questsBtn"/);
  assert.match(html, /id="questPanel"[^>]*role="dialog"/);
});
