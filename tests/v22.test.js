// v22: Paintshop Supervisor (31), 33b ziemeļu durvis aizmūrētas, eja P2 ar detaļu plauktiem, SMW logs ar rāmi, R2/L2 platformu
// pārvietošana ar brigādi (src/game/platformCrew.js) – pēc tam klājs atkal paceļas un var pāriet salons ↔ mezanīns.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { H04 } from '../src/layout/h04Layout.js';
import { buildWorldModel } from '../src/world/model.js';
import { Physics, PLAYER } from '../src/world/physics.js';
import { MovableSystem } from '../src/world/movables.js';
import { LiftDeckSystem } from '../src/world/liftDecks.js';
import { bfs, navBounds } from '../src/world/nav.js';
import { runAllChecks } from '../src/world/validate.js';
import { PlatformCrew, CREW_GRIPS, PLATFORM_DESKS } from '../src/game/platformCrew.js';

const loc = (l) => JSON.parse(fs.readFileSync(new URL(`../locales/${l}.json`, import.meta.url), 'utf8'));
const en = loc('en');
const room = (lvl, id) => H04.rooms.find((r) => r.level === lvl && r.id === id);
const eqById = (id) => H04.equipment.find((e) => e.id === id);
const inRoom = (e, r) => e.x > r.x[0] && e.x < r.x[1] && e.z > r.z[0] && e.z < r.z[1];
const fresh = () => {
  const model = buildWorldModel(H04);
  const physics = new Physics(model);
  const mv = new MovableSystem(physics, H04);
  const lifts = new LiftDeckSystem(mv);
  return { model, physics, mv, lifts };
};
const reach = (physics, from, goal, path = false) => bfs(physics, from, goal, { bounds: navBounds(H04), path });

/** Tēlu sistēmas aizstājējs: palīgi „pienāk” uzreiz (walkTo → onArrive). */
function fakeNpcs() {
  const mk = (id) => ({ id, x: 0, z: 0, feet: 0, visible: false, mode: 'idle' });
  const crew = [mk('crew1'), mk('crew2'), mk('crew3')];
  return {
    crew,
    all: () => crew.filter((n) => n.visible),
    stop: (n) => { n.mode = 'idle'; n.attach = null; },
    teleport: (n, x, z, feet) => Object.assign(n, { x, z, feet }),
    show: (n, on) => { n.visible = on; },
    walkTo: (n, to, { onArrive } = {}) => { Object.assign(n, { x: to.x, z: to.z, feet: to.feet ?? 0 }); onArrive?.(n); },
    attach: (n, item, gi) => { n.mode = 'attach'; n.attach = { item, gi }; },
  };
}

test('v22: plānojums bez kļūdām, versija v22', () => {
  assert.match(H04.version, /^H04-v2[23]-/);
  const r = runAllChecks(H04);
  const errs = r.sections.flatMap((s) => s.errors);
  assert.deepEqual(errs, []);
});

test('31 – Paintshop Supervisor: nosaukums (grīda, durvju plāksne, plāns), galds ar datoru, sēdošs vadītājs, papīri, gleznas', () => {
  for (const l of ['en', 'lv', 'et']) assert.equal(loc(l)['world.room.0.31'], 'Paintshop Supervisor', l);
  const r = room(0, '31');
  const desk = eqById('DK-31');
  assert.equal(desk.type, 'desk');
  assert.ok(desk.seated && desk.paperwork, 'sēdošs vadītājs + papīri');
  assert.ok(inRoom(desk, r));
  assert.equal(eqById('PAPERS-31').type, 'paperTable');
  const art = H04.equipment.filter((e) => e.type === 'oilPainting' && inRoom(e, r));
  assert.ok(art.length >= 3, `gleznas: ${art.length}`);
  assert.equal(new Set(art.map((a) => a.variant)).size, art.length, 'dažādi sižeti');
  // Danny sanāksmes vietas (telpas vidus) brīvas; durvis S un E pieejamas
  const { physics } = fresh();
  for (const [x, z] of [[46.8, -18.6], [44.4, -17.0], [49.2, -17.0], [46.8, -14.6]]) assert.equal(physics.blocked(x, z, 0, PLAYER.radius, PLAYER.height), false, `${x};${z}`);
  assert.ok(reach(physics, { x: 46.85, z: -10, feet: 0 }, (x, z) => inRoom({ x, z }, r)).found, 'no gaiteņa K');
});

test('33 – ziemeļu durvis aizmūrētas (siena, kolīzija); telpa pieejama no zāles caur 33c', () => {
  const b = room(0, '33b');
  assert.equal(b.openings.some((o) => o.side === 'N'), false);
  const { model, physics } = fresh();
  assert.equal(model.openings.some((o) => o.level === 0 && o.axis === 'x' && Math.abs(o.c + 7.3) < 0.01 && Math.abs(o.s - 57.75) < 0.01), false);
  // sienā vairs nav ailas: no K nevar iziet cauri pie x 57,75
  assert.equal(physics.blocked(57.75, -7.3, 0, PLAYER.radius, PLAYER.height), true, 'siena');
  const r33 = room(0, '33');
  const inside = (x, z, f) => f < 0.1 && x > r33.x[0] + 0.5 && x < r33.x[1] - 0.5 && z > r33.z[0] + 0.5 && z < r33.z[1] - 0.5;
  const go = reach(physics, { x: 50, z: 8, feet: 0 }, inside, true);
  assert.ok(go.found, 'no zāles');
  assert.ok(go.path.some((p) => p.z > 0 && p.z < 2.3 && p.x > 54.2 && p.x < 62.2), 'caur 33c');
  // 33b (ziemeļu daļa) arī sasniedzama
  assert.ok(reach(physics, { x: 50, z: 8, feet: 0 }, (x, z, f) => f < 0.1 && x > 57 && x < 61.5 && z > -7 && z < -5).found, '33b');
});

test('eja P2 (62,7; −1,5): koridors (telpa, nevis ārpuse), plaukti Serviceable / Unserviceable → Composite, eja brīva', () => {
  const p2 = room(0, 'P2');
  assert.deepEqual([p2.x, p2.z], [[62.25, 71], [-7.3, 0]]);
  assert.ok(62.7 > p2.x[0] && 62.7 < p2.x[1] && -1.5 > p2.z[0] && -1.5 < p2.z[1], 'lietotāja punkts ejā');
  assert.ok(!p2.floor, 'tā pati gaišā epoksīda grīda kā K');
  assert.equal(en['world.room.0.P2'], 'Corridor');
  const sh = H04.equipment.filter((e) => e.type === 'partsShelving');
  const serv = sh.filter((e) => e.variant === 'serviceable');
  const us = sh.filter((e) => e.variant === 'unserviceable');
  assert.ok(serv.length && us.length);
  for (const e of sh) assert.ok(inRoom(e, p2), e.id);
  assert.ok(serv.every((e) => e.x < 64) && us.every((e) => e.x > 69.5), 'abās pusēs');
  const src = fs.readFileSync(new URL('../src/render/propsV22.js', import.meta.url), 'utf8');
  assert.match(src, /'SERVICEABLE'/);
  assert.match(src, /'UNSERVICEABLE'/);
  assert.match(src, /TO COMPOSITE WORKSHOP/);
  // maršruts zāle → P2 → K → Composite workshop (1)
  const { physics } = fresh();
  const go = reach(physics, { x: 66.5, z: 3, feet: 0 }, (x, z, f) => f < 0.1 && x > 72 && x < 83 && z > -19 && z < -10.5, true);
  assert.ok(go.found, 'līdz Composite workshop');
  for (let z = -6.8; z <= -0.5; z += 0.5) for (let x = 64.2; x <= 69.1; x += 0.7) assert.equal(physics.blocked(x, z, 0, PLAYER.radius, PLAYER.height), false, `eja ${x.toFixed(1)};${z.toFixed(1)}`);
});

test('SMW office: lielā aila → fiksēts logs ar rāmi un stikla kolīziju; ieeja pa durvīm no 24', () => {
  const smw = room(0, 'SMW');
  const w = smw.openings.find((o) => o.side === 'S');
  assert.equal(w.kind, 'window');
  assert.ok(w.frame && w.w >= 3.6);
  const { model, physics } = fresh();
  const gl = model.glass.find((g) => g.frame);
  assert.ok(gl && gl.x0 < 14 && gl.x1 > 17.3 && Math.abs((gl.z0 + gl.z1) / 2 + 12.95) < 0.05, 'stikls ailā');
  for (const x of [14, 15.65, 17.3]) for (const feet of [0, 0.8]) assert.equal(physics.blocked(x, -12.95, feet, PLAYER.radius, PLAYER.height), true, `stikls ${x} (${feet})`);
  const inSmw = (x, z, f) => f < 0.1 && x > 12.5 && x < 18.8 && z > -19.4 && z < -13.5;
  const go = reach(physics, { x: 15.65, z: -10, feet: 0 }, inSmw, true);
  assert.ok(go.found, 'SMW sasniedzams');
  assert.ok(go.path.some((p) => p.x < 12), 'tikai caur 24 (durvis x 12, z −16)');
  const r24 = room(0, '24');
  assert.ok(r24.openings.some((o) => o.kind === 'door' && o.side === 'E' && o.at === -16));
});

test('R2/L2: brigāde – nolaists klājs, neviena uz platformas; 3 palīgi + spēlētājs; pārvietošana, atgriešana, pacelšana, salons ↔ mezanīns', () => {
  assert.deepEqual(Object.values(PLATFORM_DESKS).sort(), ['A', 'C']);
  for (const id of ['EP-A-R2', 'EP-C-L2']) {
    const { model, physics, mv, lifts } = fresh();
    const npcs = fakeNpcs();
    const crew = new PlatformCrew({ movables: mv, liftDecks: lifts, npcs });
    const it = mv.byId.get(id);
    const deck = lifts.byId.get(id);
    const ac = model.aircraft.find((a) => a.id === it.cfg.aircraft);
    const door = ac.doors.find((d) => d.door === it.cfg.door);
    const away = { x: it.x - 30, z: it.z, feet: 0 };
    // grips: visi uz grīdas, kur var nostāties
    for (let gi = 0; gi < 4; gi++) { const p = mv.gripWorld(it, gi); assert.ok(mv.playerFits(it, p.x, p.z, 0), `${id} grip ${gi}`); }
    // paceltu nevar
    lifts.set(id, deck.max);
    assert.equal(crew.call(it, away).reason, 'raised');
    lifts.set(id, deck.min);
    // spēlētājs uz klāja – nevar
    const onDeck = { x: 0, z: 0, feet: it.y + deck.h, grounded: true };
    const dc = mv.obb(it);
    Object.assign(onDeck, { x: dc.cx + Math.sin(it.angle) * 1.5, z: dc.cz + Math.cos(it.angle) * 1.5 });
    assert.equal(crew.blocker(it, onDeck), 'occupied');
    // viens nevar satvert
    assert.equal(mv.grab(it, 0).ok, false);
    const c = crew.call(it, away);
    assert.ok(c.ok, c.reason);
    assert.ok(crew.ready(it));
    assert.deepEqual([...it.crewHeld].sort(), CREW_GRIPS);
    // otrreiz saucot – tā pati brigāde (gaida)
    assert.equal(crew.call(it, away).reason, 'waiting');
    // spēlētājs satver 4. stūri un atvelk platformu atpakaļ (S) 2 m, pagriež
    assert.ok(mv.grab(it, 0).ok);
    const p0 = mv.gripWorld(it, 0);
    let feet = 0;
    for (let i = 0; i < 120; i++) mv.drive(0.05, -1, 0, feet);
    // pagriež (uz to pusi, kur netraucē galerijas kolonna)
    const a0 = it.angle;
    let turn = -1;
    for (let i = 0; i < 40; i++) mv.drive(0.05, 0, turn, feet);
    if (Math.abs(it.angle - a0) < 1e-3) { turn = 1; for (let i = 0; i < 40; i++) mv.drive(0.05, 0, turn, feet); }
    assert.ok(Math.abs(it.angle - a0) > 0.1, 'pagriezta');
    const moved = Math.hypot(it.x - crew.home.get(id).x, it.z - crew.home.get(id).z);
    assert.ok(moved > 1.5, `pārvietota ${moved.toFixed(2)} m`);
    assert.equal(mv.dockedDoor(it, model.aircraft.flatMap((a) => a.doors)), null, 'prom no durvīm');
    // atlaiž tālu no vietas – brigāde aiziet, platforma paliek
    mv.release();
    let r = crew.released(it);
    assert.ok(r.done && !r.snapped);
    assert.equal(crew.job, null);
    assert.equal(it.crewHeld.size, 0);
    // atpakaļ: jauna brigāde, atgriež pie durvīm (pagriež atpakaļ, stumj uz priekšu), atlaiž → precīzi sākuma vietā
    assert.ok(crew.call(it, away).ok);
    assert.ok(mv.grab(it, 0).ok);
    for (let i = 0; i < 40; i++) mv.drive(0.05, 0, -turn, feet);
    for (let i = 0; i < 300 && !crew.nearHome(it); i++) mv.drive(0.05, 1, 0, feet);
    assert.ok(crew.nearHome(it), 'tuvu sākuma vietai');
    mv.release();
    r = crew.released(it);
    assert.ok(r.done && r.snapped, 'nostājas precīzi');
    assert.ok(crew.atHome(it));
    // paceļ līdz slieksnim (Bay 1 – 2,9, Bay 2 – 3,95): pielikta pie durvīm
    lifts.command(id, door.sill > deck.min + 0.01 ? 'up' : 'stop');
    for (let i = 0; i < 200; i++) lifts.update(0.05);
    assert.ok(Math.abs(it.y + deck.h - door.sill) < 1e-6, `klājs ${deck.h} = slieksnis ${door.sill}`);
    assert.equal(mv.dockedDoor(it, model.aircraft.flatMap((a) => a.doors))?.id, door.id);
    // salons ↔ mezanīns (durvis atvērtas, marga noņemta)
    if (door.sill > 3) {
      door.entry.active = false;
      const rail = model.removableRails.find((q) => q.id === `RAIL-${ac.id}-${it.cfg.door}`);
      rail.entry.active = false;
      const gz = (rail.entry.z0 + rail.entry.z1) / 2;
      const cabin = { x: door.x - door.nx * 1.4, z: door.z - door.nz * 1.4, feet: door.sill };
      const B = { bounds: { x: [55, 64], z: [it.z - 12, it.z + 12] } };
      const go = bfs(physics, cabin, (x, z, f) => Math.abs(f - 4.5) < 0.02 && x > 61.6 && x < 62.6 && Math.abs(z - gz) < 0.5, B);
      assert.ok(go.found, `${id}: salons → mezanīns pēc pārvietošanas`);
    } else {
      door.entry.active = false;
      const cabin = { x: door.x - door.nx * 1.4, z: door.z - door.nz * 1.4, feet: door.sill };
      assert.ok(bfs(physics, { x: p0.x, z: p0.z, feet: 0 }, (x, z, f) => Math.abs(f - door.sill) < 0.02 && Math.hypot(x - cabin.x, z - cabin.z) < 0.6, { bounds: { x: [50, 64], z: [it.z - 12, it.z + 12] } }).found, `${id}: grīda → klājs → salons`);
    }
  }
});

test('mehāniķi pie mezanīna datoriem runā (talk) un vada brigādi; teksti visās valodās', () => {
  for (const id of Object.keys(PLATFORM_DESKS)) {
    const e = H04.equipment.find((q) => q.npc?.id === id);
    assert.ok(e && e.level === 1 && e.npc.talk && e.seated, id);
  }
  const keys = Object.keys(en).filter((k) => k.startsWith('dlg.pmech.') || k.startsWith('msg.pcrew.') || k.startsWith('dlg.pcrew.'));
  assert.ok(keys.length >= 20);
  for (const l of ['lv', 'et']) { const j = loc(l); for (const k of keys) assert.ok(j[k], `${l}: ${k}`); }
  const main = fs.readFileSync(new URL('../src/game/main.js', import.meta.url), 'utf8');
  assert.match(main, /openPlatformDesk/);
  assert.match(main, /platformCrew\.released/);
});
