// v21: Mechanics room, ārpuse / Toolstore / Breakroom, evolūcijas laika līnija, 2. stāva biroji un apdare, Interior
// workshop, Bay 2 pacelšana ar R2/L2 paceļamajiem klājiem un noņemamām margām, pirts.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { H04, BAY2_LIFT, LIFTED_SILL, TAIL_DOCK_APRON_Y, EQUIPMENT_TYPES, jackPointHeight } from '../src/layout/h04Layout.js';
import { buildWorldModel, aircraftTypeOf } from '../src/world/model.js';
import { Physics, PLAYER } from '../src/world/physics.js';
import { MovableSystem } from '../src/world/movables.js';
import { LiftDeckSystem } from '../src/world/liftDecks.js';
import { bfs, navBounds } from '../src/world/nav.js';
import { runAllChecks } from '../src/world/validate.js';
import { AMBIENT } from '../src/config/characters.js';

const lv = JSON.parse(fs.readFileSync(new URL('../locales/lv.json', import.meta.url), 'utf8'));
const en = JSON.parse(fs.readFileSync(new URL('../locales/en.json', import.meta.url), 'utf8'));
const et = JSON.parse(fs.readFileSync(new URL('../locales/et.json', import.meta.url), 'utf8'));
const eqById = (id) => H04.equipment.find((e) => e.id === id);
const room = (lvl, id) => H04.rooms.find((r) => r.level === lvl && r.id === id);
const inRoom = (e, r) => e.x > r.x[0] && e.x < r.x[1] && e.z > r.z[0] && e.z < r.z[1];
const fresh = () => {
  const model = buildWorldModel(H04);
  const physics = new Physics(model);
  const mv = new MovableSystem(physics, H04);
  const lifts = new LiftDeckSystem(mv);
  return { model, physics, mv, lifts };
};

test('v21: plānojums bez kļūdām, versija v21', () => {
  assert.match(H04.version, /^H04-v2[1-3]-/);
  const r = runAllChecks(H04);
  const errs = r.sections.flatMap((s) => s.errors);
  assert.deepEqual(errs, []);
});

// ------------------------------------------------------------------ 6. Bay 2 pacelšana
test('Bay 2 (C) pacelta: daļas, salons, durvis par lift augstāk; stabilizators ar redzamu atstarpi zem astes doka', () => {
  const { model } = fresh();
  const C = model.aircraft.find((a) => a.id === 'C');
  const A = model.aircraft.find((a) => a.id === 'A');
  assert.equal(H04.aircraft.find((a) => a.id === 'C').lift, BAY2_LIFT);
  for (const p of C.parts) {
    const q = A.parts.find((r) => r.id === p.id);
    assert.ok(Math.abs(p.y0 - q.y0 - BAY2_LIFT) < 1e-9 && Math.abs(p.y1 - q.y1 - BAY2_LIFT) < 1e-9, p.id);
  }
  assert.ok(Math.abs(model.walkSlabs.find((s) => s.id === 'cabin-C').y - LIFTED_SILL) < 1e-9);
  for (const d of C.doors) assert.ok(Math.abs(d.sill - LIFTED_SILL) < 1e-9, d.id);
  // stabilizators ir zem TD-C 1. līmeņa – tas ierobežo pacelšanu; atstarpe līdz apmalei ≥ 0,1 m (vizuāli 6,1 + lift)
  const tp = C.parts.filter((p) => p.id.startsWith('tailplane'));
  const fp = H04.tailDocks.find((d) => d.id === 'TD-C').footprint;
  assert.ok(tp.some((p) => p.x1 > fp.x[0] && p.x0 < fp.x[1] && p.z1 > fp.z[0] && p.z0 < fp.z[1]), 'stabilizators zem doka');
  const top = Math.max(...tp.map((p) => p.y1));
  const slab = H04.slabs.find((s) => s.id === 'TD-C-L1');
  assert.ok(TAIL_DOCK_APRON_Y - (6.1 + BAY2_LIFT) >= 0.1 - 1e-9, 'redzama atstarpe līdz apmalei');
  assert.ok(slab.y - slab.t - top >= 0.2, 'kolīzija – zem platformas');
  // pilna pacelšana (+1,6) nav iespējama – atlikusī starpība salons ↔ mezanīns
  assert.ok(6.12 + 1.6 > slab.y - slab.t, 'pilnā pacelšanā stabilizators skartu doku');
  assert.ok(Math.abs(4.5 - LIFTED_SILL - 0.55) < 1e-9, 'atlikusī starpība 0,55 m');
});

test('Bay 2 pacēlāji izbīdīti līdz paceltās lidmašīnas atbalsta punktiem; APU-C klājs paceltas astes augstumā', () => {
  const { model } = fresh();
  const C = model.aircraft.find((a) => a.id === 'C');
  const T = aircraftTypeOf(H04, C);
  for (const j of model.equipment.filter((e) => e.type === 'aircraftJack' && e.aircraft === 'C')) {
    assert.ok(Math.abs(j.h - (jackPointHeight(T, j.jackPoint, j.x - C.nose[0], j.z - C.nose[1]) + BAY2_LIFT)) < 0.011, j.id);
    assert.ok(j.h <= EQUIPMENT_TYPES.aircraftJack.maxH, `${j.id} ≤ maxH`);
  }
  const apu = model.structures.find((s) => s.id === 'APU-C');
  assert.ok(Math.abs(apu.deckH - (0.85 + BAY2_LIFT)) < 1e-9);
});

const DECKS = ['EP-A-R2', 'EP-A-L2', 'EP-C-R2', 'EP-C-L2'];
test('R2/L2 klāji: diapazons 2,9 … 3,95 (sliekšņi uz zemes / pacelti), abi gali – virsma, sadursme, durvju piesaiste', () => {
  const { model, physics, mv, lifts } = fresh();
  const doors = model.aircraft.flatMap((a) => a.doors);
  for (const id of DECKS) {
    const d = lifts.byId.get(id);
    assert.equal(d.min, 2.9);
    assert.equal(d.max, LIFTED_SILL);
    const ac = id[3];
    for (const h of [d.min, d.max]) {
      lifts.set(id, h);
      const it = d.item;
      // klāja virsma (centrs), joslas pakāpiens, sadursmes augstums
      const c = { x: it.x, z: it.z + (id.endsWith('L2') ? -1 : 1) * 1.5 };
      assert.ok(Math.abs(physics.floorAt(c.x, c.z, h + 0.05) - h) < 1e-9, `${id} @ ${h}: klājs`);
      assert.ok(Math.abs(it.entry.y1 - (h + 1.1)) < 1e-9, `${id} @ ${h}: sadursmes augstums`);
      assert.ok(physics.blocked(c.x, c.z, 0), `${id} @ ${h}: zem klāja cieti`);
      const dock = mv.dockedDoor(it, doors);
      const sill = doors.find((q) => q.id === `${ac}-${id.slice(5)}`).sill;
      if (Math.abs(h - sill) < 1e-6) assert.equal(dock?.id, `${ac}-${id.slice(5)}`, `${id} @ ${h}: pie durvīm`);
      else assert.equal(dock, null, `${id} @ ${h}: durvis neatver (klājs nav sliekšņa augstumā)`);
    }
  }
});

test('pults: E paceļ / nolaiž / aptur; spēlētājs uz klāja (un kāpnēs) kustas līdzi', () => {
  const { lifts } = fresh();
  const d = lifts.byId.get('EP-A-R2');
  lifts.set('EP-A-R2', d.min);
  const c = lifts.controller(d);
  const it = d.item;
  const player = { x: it.x - 0.3, z: it.z + 1.4, feet: d.min, grounded: true };
  assert.ok(lifts.nearest(c.x, c.z, c.feet), 'pults pieejama no klāja');
  assert.equal(lifts.nextAction(d), 'up');
  lifts.command('EP-A-R2', 'toggle');
  for (let i = 0; i < 200; i++) lifts.update(0.05, player);
  assert.equal(lifts.state(d), 'top');
  assert.ok(Math.abs(player.feet - d.max) < 1e-9, `spēlētājs pacelts (${player.feet})`);
  lifts.command('EP-A-R2', 'toggle');
  lifts.update(1.0, player);
  assert.equal(lifts.nextAction(d), 'stop');
  lifts.command('EP-A-R2', 'toggle');
  assert.equal(lifts.state(d), 'mid');
  lifts.command('EP-A-R2', 'down');
  // spēlētājs kāpnēs (vidū) – kāpņu virsma mainās proporcionāli
  const st = { x: it.x - 0.6, z: it.z - 1.0, grounded: true };
  st.feet = it.y + d.h * ((-1.0 + 2.3) / 3.0);
  for (let i = 0; i < 200; i++) lifts.update(0.05, st);
  assert.equal(lifts.state(d), 'bottom');
  assert.ok(Math.abs(st.feet - d.min * (1.3 / 3.0)) < 1e-6, `kāpnēs līdzi (${st.feet.toFixed(3)})`);
  assert.deepEqual(Object.keys(lifts.serialize()).sort(), [...DECKS].sort());
});

test('maršruts: C salons → R2/L2 → klājs → josla → mezanīns un atpakaļ (marga noņemta); uzlikta marga aptur', () => {
  for (const door of ['R2', 'L2']) {
    const { model, physics, lifts } = fresh();
    const C = model.aircraft.find((a) => a.id === 'C');
    const d = C.doors.find((q) => q.door === door);
    lifts.set(`EP-C-${door}`, d.sill);
    d.entry.active = false;
    const rail = model.removableRails.find((r) => r.id === `RAIL-C-${door}`);
    const gz = (rail.entry.z0 + rail.entry.z1) / 2;
    const cabin = { x: d.x - d.nx * 1.4, z: d.z - d.nz * 1.4, feet: d.sill };
    const goal = (x, z, f) => Math.abs(f - 4.5) < 0.02 && x > 61.6 && x < 62.6 && Math.abs(z - gz) < 0.5;
    const B = { bounds: { x: [55, 64], z: [76, 95] } };
    assert.equal(bfs(physics, cabin, goal, B).found, false, `${door}: ar margu – nē`);
    rail.entry.active = false;
    const go = bfs(physics, cabin, goal, { ...B, path: true });
    assert.ok(go.found, `${door}: uz mezanīnu`);
    const steps = go.path.slice(1).map((p, i) => Math.abs(p.feet - go.path[i].feet));
    assert.ok(Math.max(...steps) <= PLAYER.stepUp, `${door}: soļi ≤ ${PLAYER.stepUp}`);
    const end = go.path[go.path.length - 1];
    assert.ok(bfs(physics, { x: end.x, z: end.z, feet: 4.5 }, (x, z, f) => Math.abs(f - d.sill) < 0.02 && Math.hypot(x - cabin.x, z - cabin.z) < 0.6, B).found, `${door}: atpakaļ salonā`);
  }
});

test('noņemamās margas: 4 posmi (A/C × R2/L2) galerijas malā pie joslām, dinamiski šķēršļi; spēle: klikšķis un E', () => {
  const { model } = fresh();
  assert.deepEqual(model.removableRails.map((r) => r.id).sort(), ['RAIL-A-L2', 'RAIL-A-R2', 'RAIL-C-L2', 'RAIL-C-R2']);
  for (const r of model.removableRails) {
    assert.ok(model.dynamic.includes(r.entry) && r.entry.active, r.id);
    assert.ok(!model.rails.some((q) => q.id === r.id), `${r.id}: nav statisko margu sarakstā`);
    assert.ok(Math.abs(r.entry.x0 + 0.04 - 61) < 1e-9, `${r.id}: galerijas malā`);
  }
  const src = fs.readFileSync(new URL('../src/game/main.js', import.meta.url), 'utf8');
  assert.match(src, /clickAim/);
  assert.match(src, /toggleRail/);
  assert.match(src, /__rails/);
  for (const L of [lv, en, et]) for (const k of ['interact.rail.remove', 'interact.rail.restore', 'interact.lift.up', 'interact.lift.down', 'interact.lift.stop']) assert.ok(L[k], k);
});

// ------------------------------------------------------------------ 1. Mechanics room
test('Mechanics room 14: sēdoši mehāniķi, motociklu katalogs + rokasgrāmatas, 12 Dirty Dozen, Bay 2 lapa', () => {
  const r14 = room(0, '14');
  const desks = H04.equipment.filter((e) => e.type === 'desk' && inRoom(e, r14));
  assert.ok(desks.filter((e) => e.seated).length >= 3);
  assert.equal(desks.filter((e) => e.screen === 'moto').length, 1);
  assert.ok(desks.filter((e) => e.screen?.startsWith('amm:')).length >= 3);
  const dd = H04.equipment.filter((e) => e.type === 'hfPlacard');
  assert.deepEqual(dd.map((e) => e.index).sort((a, b) => a - b), [...Array(12).keys()]);
  assert.ok(dd.every((e) => inRoom(e, r14)));
  const sheet = eqById('BAY2-SHEET');
  assert.deepEqual(sheet.lines, ['Bay 2 Project: SUS', 'TC: 15902', 'TH: 32984', 'Grease: ASG33', 'Hyd fluid: Hyjet-5A']);
  assert.ok(inRoom(sheet, r14));
});

// ------------------------------------------------------------------ 2. Toolstore, Breakroom
test('Toolstore: plaukti ar atslēgām, urbjmašīnām un jauktiem instrumentiem; apmācības punkti sasniedzami', () => {
  const { physics } = fresh();
  const r12 = room(0, '12');
  const sh = H04.equipment.filter((e) => e.type === 'toolShelf');
  assert.ok(sh.length >= 5 && sh.every((e) => inRoom(e, r12)));
  for (const v of ['spanners', 'drills', 'mixed']) assert.ok(sh.some((e) => e.variant === v), v);
  const start = { x: 76.0, z: 49.0, feet: 0 };
  for (const [x, z] of [[72.6, 47.6], [77.6, 41.4], [81.0, 41.4], [82.6, 56.2], [82.9, 52.0], [74.2, 50.6]]) {
    assert.ok(bfs(physics, start, (px, pz, f) => f < 0.05 && Math.hypot(px - x, pz - z) < 0.6, { bounds: { x: [70, 85], z: [39, 59] } }).found, `Tony punkts ${x}, ${z}`);
  }
});

test('Breakroom (10): divi ledusskapji un atkritumu tvertne; violetais paklājs padziļinājumā KS', () => {
  const r10 = room(1, '10');
  assert.equal(H04.equipment.filter((e) => e.type === 'fridge' && inRoom(e, r10)).length, 2);
  assert.equal(H04.equipment.filter((e) => e.type === 'pedalBin' && inRoom(e, r10)).length, 1);
  const ks = H04.carpets.find((c) => c.id === 'CARPET-KS');
  const k = H04.carpets.find((c) => c.id === 'CARPET-K');
  assert.ok(ks && ks.color === k.color && Math.abs(ks.z[0] - k.z[1]) < 1e-9, 'turpina gaiteņa paklāju');
  const KS = room(1, 'KS');
  assert.ok(ks.x[0] >= KS.x[0] && ks.x[1] <= KS.x[1] && ks.z[1] <= KS.z[1]);
});

test('ārpuse zila: ārējās apdares kārtas (render) un vārtu ārējās skaldnes', () => {
  const src = fs.readFileSync(new URL('../src/render/world.js', import.meta.url), 'utf8');
  assert.match(src, /export function exteriorSkins/);
  assert.match(src, /walls-exterior-blue/);
  assert.match(src, /door-exterior-blue/);
});

// ------------------------------------------------------------------ 3. evolūcijas laika līnija
test('evolūcijas plakāti: siena starp Stairwell A un Male lockers (x 74,4, gaitenis K4), secībā, ar parakstiem', () => {
  const evo = H04.equipment.filter((e) => e.type === 'timelinePoster').sort((a, b) => a.z - b.z);
  assert.ok(evo.length >= 7);
  const order = evo.map((e) => e.stage);
  for (const [a, b] of [['organisms', 'tools'], ['tools', 'industrial'], ['industrial', 'aviation'], ['aviation', 'jet'], ['jet', 'space'], ['space', 'galactic']]) assert.ok(order.indexOf(a) < order.indexOf(b), `${a} < ${b}`);
  const KA = room(1, 'KA');
  const L24 = room(1, '24');
  for (const e of evo) {
    assert.equal(e.level, 1);
    assert.ok(Math.abs(e.x - (74.4 - 0.1 - 0.015)) < 1e-6 && e.rot === 270, `${e.id}: pie sienas, uz gaiteni`);
    assert.ok(e.z > KA.z[0] && e.z < L24.z[1] && e.caption.length > 10);
  }
  assert.equal(evo[evo.length - 1].caption, 'The part is in stock. Delivery in 12 light-years.');
});

// ------------------------------------------------------------------ 4. 2. stāvs
test('2. stāva biroji: lieli iekšējie logi Finance stilā; Meeting room bez tiem; stikls ciets', () => {
  const { model, physics } = fresh();
  const offices = ['2', '3', '5', '12', '13', '15', 'A', '28', '11', '14', '16', '19', '26'];
  for (const id of offices) {
    const w = room(1, id).openings.filter((o) => o.kind === 'window' && Math.abs(o.h - 1.7) < 1e-9 && Math.abs(o.sill - 0.6) < 1e-9);
    assert.ok(w.length >= 2, `${id}: ${w.length} logi`);
  }
  assert.equal(room(1, '6/7').openings.filter((o) => o.kind === 'window' && Math.abs(o.h - 1.7) < 1e-9).length, 0);
  for (const o of model.openings.filter((q) => q.kind === 'window' && q.level === 1 && Math.abs(q.h - 1.7) < 1e-9)) {
    assert.ok(o.matched, `${o.room} ${o.side} @ ${o.s}`);
    const [x, z] = o.axis === 'x' ? [o.s, o.c] : [o.c, o.s];
    assert.ok(physics.blocked(x, z, 4.5, 0.2), `${o.room} @ ${o.s}: cauri neiet`);
  }
});

test('front desk 11,6; −9,5; 4,5 ar administratori un 3 modeļiem; lāčāda pacelta; HR kūka; Facility rasējumi', () => {
  const fd = eqById('FD-L1');
  assert.ok(fd.x === 11.6 && fd.z === -9.5 && fd.level === 1 && fd.seated && fd.npc);
  assert.ok(inRoom(fd, room(1, 'L1')) || fd.z > -10.3);
  const v21 = fs.readFileSync(new URL('../src/render/propsV21.js', import.meta.url), 'utf8');
  assert.equal((v21.match(/aircraftModel\(top,/g) || []).length, 3);
  const v18 = fs.readFileSync(new URL('../src/render/propsV18.js', import.meta.url), 'utf8');
  assert.match(v18, /m\.position\.y = 0\.03;/);
  const cake = eqById('CAKE-HR');
  const hr = room(1, '2');
  assert.ok(inRoom(cake, hr) && Math.abs(cake.x - (hr.x[0] + hr.x[1]) / 2) < 0.2 && Math.abs(cake.z - (hr.z[0] + hr.z[1]) / 2) < 0.5);
  const { physics } = fresh();
  const r = { x0: cake.x - cake.w / 2, x1: cake.x + cake.w / 2, z0: cake.z - cake.d / 2, z1: cake.z + cake.d / 2 };
  for (const [x, z] of [[r.x0 - 0.45, cake.z], [r.x1 + 0.45, cake.z], [cake.x, r.z0 - 0.45], [cake.x, r.z1 + 0.45]]) assert.ok(!physics.blocked(x, z, 4.5), `ap kūku (${x}, ${z})`);
  const bp = H04.equipment.filter((e) => e.type === 'blueprint');
  assert.deepEqual(bp.map((e) => e.variant).sort(), ['air', 'electric', 'hangar', 'water']);
  assert.ok(bp.every((e) => inRoom(e, room(1, '16'))));
  assert.match(v21, /Mystery pipe — ask Facility/);
});

test('2. stāva grīdas: telpas bez linoleja – pelēks linolejs ar nobīdi; paklāji virs; staigāšanas augstums 4,5', () => {
  const src = fs.readFileSync(new URL('../src/render/world.js', import.meta.url), 'utf8');
  assert.match(src, /greyVinyl/);
  const { physics } = fresh();
  for (const r of H04.rooms.filter((q) => q.level === 1 && !q.floor && !q.outdoor)) {
    const x = (r.x[0] + r.x[1]) / 2; const z = (r.z[0] + r.z[1]) / 2;
    const y = physics.floorAt(x, z, 4.55);
    assert.ok(y === 4.5 || y < 4.5, `${r.id}: ${y}`);
  }
});

// ------------------------------------------------------------------ 5. Interior workshop
test('Interior workshop: šujmašīnas pie 78,5; 22,4, ādas / auduma plaukti, paklāju ruļļi pie 71,5; 31,6, divi griezēji ārpus ejām', () => {
  const r34 = room(1, '34');
  const sew = H04.equipment.filter((e) => e.type === 'sewingMachine');
  assert.equal(sew.length, 2);
  for (const e of sew) assert.ok(inRoom(e, r34) && Math.hypot(e.x - 78.5, e.z - 22.4) < 2.0);
  assert.ok(H04.equipment.filter((e) => e.type === 'fabricRack' && inRoom(e, r34)).length >= 2);
  const rolls = eqById('CROLLS-34');
  assert.ok(Math.hypot(rolls.x - 71.5, rolls.z - 31.6) < 0.3 && rolls.level === 1);
  const cut = eqById('CUT-34');
  assert.equal(cut.cutters.length, 2);
  // kvesta koridors Q3 (z 27, platums 1,2) un ceļš sūknis → durvis S (x 77,65) – brīvi
  const q3 = H04.quest.route.find((r) => r.id.startsWith('Q3'));
  const qz = 27;
  const cz = [cut.z - cut.d / 2 - 0.6, cut.z + cut.d / 2 + 0.6];
  assert.ok(cz[0] > qz + q3.width / 2, 'darba vieta ārpus kvesta koridora');
  assert.ok(cut.x + cut.w / 2 + 0.6 < 77.65 - 0.6, 'ārpus ejas uz 34b');
  assert.ok(AMBIENT.cutter.cycle > 0);
});

// ------------------------------------------------------------------ 7. pirts
test('pirts: logs aizmūrēts, flīzes, tvaiks, dziesmas ar „Bara, bada, bastu!” un divas latviešu atziņas (LV/EN/ET)', () => {
  const sr = room(1, 'SR');
  assert.equal(sr.openings.filter((o) => o.kind === 'window').length, 0);
  assert.equal(sr.floor, 'tile');
  const { physics } = fresh();
  assert.ok(physics.blocked(84.2, 9.5, 4.5, 0.15), 'austrumu siena cieta');
  const S = AMBIENT.sauna;
  assert.ok(S.chant.silence[0] >= 60, 'daudz klusuma starp dziesmām');
  assert.equal(lv['amb.sauna.c4.1'], 'Pirts – vienīgā vieta, kur drīkst legāli svīst par citu naudu.');
  assert.equal(lv['amb.sauna.c5.1'], 'Labāk sēdēt pirtī un domāt par darbu, nekā sēdēt darbā un domāt par pirti.');
  for (const L of [lv, en, et]) {
    assert.equal(L['amb.sauna.shout'], 'Bara, bada, bastu!');
    for (const k of ['amb.sauna.c4.1', 'amb.sauna.c5.1']) assert.ok(L[k], k);
    for (let n = 1; n <= S.chant.songs; n++) for (const l of [1, 2]) assert.ok(L[`amb.sauna.chant.${n}.${l}`], `chant ${n}.${l}`);
  }
  const keys = S.conversations.flat().map((l) => l.key);
  assert.ok(keys.includes('amb.sauna.c4.1') && keys.includes('amb.sauna.c5.1'));
  const amb = fs.readFileSync(new URL('../src/game/ambient.js', import.meta.url), 'utf8');
  assert.match(amb, /updateSteam/);
  assert.match(amb, /updateChant/);
});

test('saglabājums: v21 versija (vecie saglabājumi neielādē vecās platformu pozas); klāji un margas saglabājas', () => {
  const src = fs.readFileSync(new URL('../src/game/main.js', import.meta.url), 'utf8');
  assert.match(src, /__lifts: liftDecks\.serialize\(\)/);
  assert.match(src, /liftDecks\.restore/);
  assert.ok(navBounds(H04));
});
