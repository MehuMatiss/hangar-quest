// v23: Mechanics room 32 darbstacijas un ekrāni, 33c jumts, Bay office asistentes, ienākošo detaļu inspekcija South
// lobby, braucami rokas paletes rati (rokla).
import test from 'node:test';
import assert from 'node:assert/strict';
import { H04, MECHANICS_ROOMS, OFFICE_SCREENS } from '../src/layout/h04Layout.js';
import { buildWorldModel } from '../src/world/model.js';
import { Physics, PLAYER } from '../src/world/physics.js';
import { MovableSystem } from '../src/world/movables.js';
import { PalletLifterSystem } from '../src/world/palletLifters.js';
import { bfs, navBounds } from '../src/world/nav.js';
import { runAllChecks } from '../src/world/validate.js';
import { toWorld } from '../src/world/obb.js';
import { AMBIENT, AMBIENT_LOOKS, LOOK_OPTIONS } from '../src/config/characters.js';

const room = (level, id) => H04.rooms.find((r) => r.level === level && r.id === id);
const inRoom = (e, r) => e.x > r.x[0] && e.x < r.x[1] && e.z > r.z[0] && e.z < r.z[1];
const obb = (e) => ({ cx: e.x, cz: e.z, angle: ((e.rot || 0) * Math.PI) / 180, hw: e.w / 2, hd: e.d / 2 });
const fresh = () => {
  const model = buildWorldModel(H04);
  const physics = new Physics(model);
  const movables = new MovableSystem(physics, H04);
  const lifters = new PalletLifterSystem(movables, model);
  return { model, physics, movables, lifters };
};
/** Stāvošo ainu tēlu (asistentes, inspektors) sadursmes kā AmbientActors (game/ambient.js). */
function addActors(physics) {
  for (const e of H04.equipment) {
    const o = obb(e);
    if (e.assistant) {
      const p = toWorld(o, e.assistant.u, e.assistant.v);
      physics.dynamic.push({ x0: p.x - 0.28, x1: p.x + 0.28, z0: p.z - 0.28, z1: p.z + 0.28, y0: 0, y1: 1.8, kind: 'npc', id: e.id, active: true });
    }
    if (e.inspector) {
      const p = toWorld(o, 0, e.d / 2 + 0.38);
      physics.dynamic.push({ x0: p.x - 0.3, x1: p.x + 0.3, z0: p.z - 0.3, z1: p.z + 0.3, y0: 0, y1: 1.8, kind: 'npc', id: e.id, active: true });
    }
  }
}
const reach = (physics, from, to, r = 0.45) => bfs(physics, { ...from, feet: 0 }, (x, z, f) => Math.abs(f) < 0.05 && Math.hypot(x - to.x, z - to.z) <= r, { bounds: navBounds(H04), step: 0.25 }).found;

test('v23: plānojums bez kļūdām, versija v23', () => {
  assert.match(H04.version, /^H04-v23-/);
  assert.deepEqual(runAllChecks(H04).sections.flatMap((s) => s.errors), []);
});

// ------------------------------------------------------------------ 1. Mechanics room 32 un ekrāni
test('Mechanics room 32: vairākas darbstacijas, atsevišķs galds aiz stūra (32b) ar mehāniķi pie kara filmas', () => {
  const desks = (id) => H04.equipment.filter((e) => e.type === 'desk' && e.level === 0 && inRoom(e, room(0, id)));
  assert.ok(desks('32').length >= 3, `32: ${desks('32').length} galdi`);
  const corner = desks('32b');
  assert.equal(corner.length, 1, '32b – viens atsevišķs galds');
  assert.equal(corner[0].screen, 'war');
  assert.equal(corner[0].sitter?.kind, 'watch');
  assert.equal(corner[0].sitter.look.role, 'mechanic');
  for (const e of desks('32')) assert.ok(/^amm:\d$/.test(e.screen) || e.screen === 'food', `${e.id}: ${e.screen}`);
  assert.ok(desks('32').some((e) => e.screen === 'food') && desks('32').some((e) => e.screen.startsWith('amm')));
});

test('ekrāni: neviena galda bez satura; mechanics rooms – AMM / ēdiens, biroji – e-pasts, izklājlapa, pasjanss, „trīs rindā”', () => {
  const desks = H04.equipment.filter((e) => e.type === 'desk');
  assert.ok(desks.length > 30);
  for (const e of desks) assert.ok(e.screen, `${e.id}: ekrāns`);
  for (const e of desks.filter((q) => MECHANICS_ROOMS.has(q.zone))) assert.ok(/^(amm:\d|food|moto|war)$/.test(e.screen), `${e.id}: ${e.screen}`);
  const office = desks.filter((q) => !MECHANICS_ROOMS.has(q.zone)).map((q) => q.screen);
  for (const k of OFFICE_SCREENS) assert.ok(office.filter((s) => s === k).length >= 3, `biroju ekrāni: ${k}`);
  assert.ok(!office.some((s) => s.startsWith('amm') || s === 'war'));
});

// ------------------------------------------------------------------ 2. 33c jumts
test('33c jumts: north-L1 plātnes biezums un augstums, sedz izbūvi līdz galerijai; sadursme no apakšas un no augšas', () => {
  const r = room(0, '33c');
  const s = H04.slabs.find((q) => q.id === '33c-roof');
  const north = H04.slabs.find((q) => q.id === 'north-L1');
  assert.ok(s && s.solid && !s.walkable);
  assert.equal(s.y, north.y);
  assert.equal(s.t ?? H04.levels.slabThickness, north.t ?? H04.levels.slabThickness);
  const T = (H04.wallThickness ?? 0.2) / 2;
  assert.ok(s.x[0] <= r.x[0] - T + 1e-6 && s.x[1] >= H04.gallery.x[0] - 1e-6, 'x: no rietumu sienas ārpuses līdz galerijai');
  assert.ok(s.z[0] <= r.z[0] && s.z[1] >= r.z[1] + T - 1e-6, 'z: līdz dienvidu sienas ārpusei');
  // nav sprauga starp jumtu un galerijas klāju
  assert.ok(Math.abs(s.x[1] - H04.gallery.x[0]) < 1e-6);
  const { physics, model } = fresh();
  assert.ok(model.solids.some((b) => b.kind === 'roof' && b.slab === '33c-roof'));
  // no apakšas: 33c iekšpusē griesti 4,2 m – lecot galva atsitas (kājas 2,5 m → galva 4,3 m)
  assert.ok(!physics.blocked(58, 1.2, 0), 'telpā var stāvēt');
  assert.ok(physics.blocked(58, 1.2, 2.5), 'cauri griestiem nevar');
  // no augšas: virsma 4,5 m (uz tās nekrīt cauri); no galerijas uz jumtu nevar pāriet (mala ar margu x 61)
  assert.equal(physics.groundAt(58, 1.2, 4.5), 4.5);
  assert.ok(!physics.blocked(61.5, 2.0, 4.5), 'galerijā pie margas virs 33c var stāvēt');
  assert.ok(physics.blocked(61.0, 2.0, 4.5), 'galerijas mala ar margu');
  const onRoof = bfs(physics, { x: 61.5, z: 2.0, feet: 4.5 }, (x, z, f) => f > 4.0 && x < 60.9 && z > 0 && z < 2.4, { bounds: navBounds(H04), step: 0.25 }).found;
  assert.ok(!onRoof, 'no mezanīna uz jumta neiziet');
});

// ------------------------------------------------------------------ 3. Bay office asistentes
test('Bay 1 un Bay 2 office: pa divām elegantām asistentēm pie Checkrunner; pieeja Checkrunner brīva', () => {
  assert.ok(LOOK_OPTIONS.bottom.includes('skirt'));
  const offices = { 'CR-BAY1': ['33', '33b', '33c'], 'CR-BAY2': ['15'] };
  const starts = { 'CR-BAY1': { x: 53.2, z: 1.15 }, 'CR-BAY2': { x: 70.3, z: 77.4 } };
  const { physics } = fresh();
  addActors(physics);
  for (const [cr, ids] of Object.entries(offices)) {
    const inOffice = (e) => e.level === 0 && ids.some((id) => inRoom(e, room(0, id)));
    const helpers = H04.equipment.filter((e) => inOffice(e) && (e.sitter || e.assistant));
    assert.equal(helpers.length, 2, `${cr}: divas asistentes`);
    const kinds = helpers.map((e) => (e.sitter || e.assistant).kind);
    assert.ok(kinds.includes('type') && (kinds.includes('folder') || kinds.includes('sort')), `${cr}: ${kinds}`);
    for (const e of helpers) {
      const look = (e.sitter || e.assistant).look;
      assert.ok(look.female && look.bottom === 'skirt' && look.feet === 'shoes' && ['suit', 'blouse', 'cardigan'].includes(look.top), `${e.id}: eleganta`);
    }
    const desk = H04.equipment.find((e) => e.npc?.id === cr);
    assert.ok(desk && inOffice(desk) && desk.npc.talk);
    const front = toWorld(obb(desk), 0, -desk.d / 2 - 0.55);
    assert.ok(reach(physics, starts[cr], front, 0.35), `${cr}: no zāles līdz runāšanas punktam`);
    // stāvošās asistentes ≥ 1,2 m no runāšanas punkta (neaizsedz pieeju)
    for (const e of helpers.filter((q) => q.assistant)) {
      const p = toWorld(obb(e), e.assistant.u, e.assistant.v);
      assert.ok(Math.hypot(p.x - front.x, p.z - front.z) > 1.2, `${e.id}: tālu no ${cr}`);
    }
  }
  assert.equal(AMBIENT_LOOKS.assistants.length, 4);
  assert.ok(AMBIENT.type && AMBIENT.folder && AMBIENT.sort);
});

// ------------------------------------------------------------------ 4. South lobby – ienākošo detaļu inspekcija
test('South lobby: reģistratūras vietā inspekcijas galds, inspektors un kaudzes „Serviceable” / „Unserviceable”; ejas brīvas', () => {
  const L = room(0, 'L');
  const eqL = H04.equipment.filter((e) => e.level === 0 && inRoom(e, L));
  for (const t of ['receptionDesk', 'sofa', 'coffeeTable', 'bench']) assert.ok(!eqL.some((e) => e.type === t), `nav ${t}`);
  const bench = eqL.find((e) => e.type === 'inspectionBench');
  assert.ok(bench && bench.inspector?.look);
  const piles = eqL.filter((e) => e.type === 'partsPile');
  assert.deepEqual(piles.map((e) => e.variant).sort(), ['serviceable', 'unserviceable']);
  assert.deepEqual(Object.values(bench.inspector.piles).sort(), piles.map((e) => e.id).sort());
  assert.ok(AMBIENT.inspect.verdicts.includes('S') && AMBIENT.inspect.verdicts.includes('U'));
  // kaudzes abās pusēs inspektoram (≤ 3 m), lai metiens ir īss
  const ip = toWorld(obb(bench), 0, bench.d / 2 + 0.38);
  for (const p of piles) assert.ok(Math.hypot(p.x - ip.x, p.z - ip.z) < 3, `${p.id}: tuvu`);
  const { physics } = fresh();
  addActors(physics);
  const gap = { x: 13.6, z: 109.4 };
  assert.ok(reach(physics, gap, { x: 22.4, z: 116.65 }), 'ieeja → Warehouse (21)');
  assert.ok(reach(physics, gap, { x: 4.9, z: 119.55 }), 'ieeja → 23');
  assert.ok(reach(physics, { x: 22.4, z: 116.65 }, { x: 4.9, z: 119.55 }), 'caur lobby 21 → 23');
});

// ------------------------------------------------------------------ 5. rokla
test('rokla RJ-1: uzkāpj ar seju pret rokturi, atgrūžas – ātrāk nekā skrienot, stūrē, apstājas pie sienas (necaurbrauc), nokāpj brīvā vietā', () => {
  const { lifters, physics, movables } = fresh();
  const it = lifters.byId.get('RJ-1');
  assert.ok(it && it.cfg.lifter.scoot && it.cfg.lifter.rideSpeed > PLAYER.run);
  const hall = (p) => p.x > 0 && p.x < 71 && p.z > 0 && p.z < 110;
  assert.ok(hall(it), 'uz zāles grīdas');
  const grip = movables.gripWorld(it, 0);
  assert.equal(lifters.nearest(grip.x, grip.z, 0)?.id, 'RJ-1');
  assert.ok(lifters.mount(it, 0).ok);
  // braucējs skatās uz rokturi (−v)
  let r = lifters.ride(1 / 60, 0, 0, 0);
  const handle = toWorld({ cx: it.x, cz: it.z, angle: it.angle, hw: it.hw, hd: it.hd }, 0, -it.hd);
  const toHandle = { x: handle.x - r.player.x, z: handle.z - r.player.z };
  assert.ok(r.dir.x * toHandle.x + r.dir.z * toHandle.z > 0, 'seja pret rokturi');
  // 2 s grūdienu – ātrums > skriešana; kustība virzienā, kur skatās
  const x0 = it.x;
  const z0 = it.z;
  let kicks = 0;
  for (let i = 0; i < 120; i++) { r = lifters.ride(1 / 60, 1, 0, 0); if (r.kicking) kicks++; }
  assert.ok(r.speed > PLAYER.run, `ātrums ${r.speed.toFixed(2)} > ${PLAYER.run}`);
  assert.ok(kicks > 60, 'atgrūžas ar kāju');
  assert.ok((it.x - x0) * r.dir.x + (it.z - z0) * r.dir.z > 8, 'aizbrauca uz priekšu');
  // stūrē
  const a0 = it.angle;
  for (let i = 0; i < 20; i++) lifters.ride(1 / 60, 1, 1, 0);
  assert.ok(Math.abs(it.angle - a0) > 0.3, 'pagriežas');
  for (let i = 0; i < 20; i++) lifters.ride(1 / 60, 1, -1, 0);
  // pilnā ātrumā pret austrumu sienu ar lieliem kadriem (0,05 s): nekad nepārklājas ar šķērsli, apstājas
  it.angle = (270 * Math.PI) / 180;
  Object.assign(it, { x: 46, z: 103.7 });
  movables.sync(it);
  it.vel = it.cfg.lifter.rideSpeed;
  let hit = null;
  for (let i = 0; i < 200 && !hit; i++) {
    r = lifters.ride(0.05, 1, 0, 0);
    assert.equal(movables.collides(it, it), null, `kadrs ${i}: iekšā šķērslī`);
    if (r.blocked) hit = r;
  }
  assert.ok(hit, 'atsitās');
  assert.ok(hit.hitSpeed > PLAYER.run, `atsitās ātrumā ${hit.hitSpeed.toFixed(1)}`);
  assert.equal(it.vel, 0, 'apstājās');
  assert.ok(it.x + it.hd < 71, 'nav izbraucis cauri sienai');
  // bremze un nokāpšana
  for (let i = 0; i < 30; i++) lifters.ride(1 / 60, 1, 0, 0);
  for (let i = 0; i < 60; i++) lifters.ride(1 / 60, -1, 0, 0);
  assert.ok(it.vel <= 0);
  const d = lifters.dismount(0);
  assert.ok(d.ok, 'nokāpj');
  assert.ok(!physics.blocked(d.x, d.z, 0), 'brīvā vietā');
  assert.ok(!it.ridden && !movables.held);
});
