// v27: Meeting room 1 – neveikla slaida maiņa (MeetingSlideLogic); „The Rokla Grand Prix” – trase, kontrolpunktu secība,
// NPC braucēji un atgriešana trasē, vietas un medaļas, žurnāla cilne „Races”, saglabāšana.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { H04 } from '../src/layout/h04Layout.js';
import { buildWorldModel } from '../src/world/model.js';
import { Physics, PLAYER } from '../src/world/physics.js';
import { MovableSystem } from '../src/world/movables.js';
import { PalletLifterSystem } from '../src/world/palletLifters.js';
import { bfs, navBounds } from '../src/world/nav.js';
import { MEETING_ROOM } from '../src/config/meetingRoom.js';
import { MeetingSlideLogic } from '../src/game/meetingLogic.js';
import { RACE, RACES, raceEntries, medalFor } from '../src/config/race.js';
import { Track, RiderProgress, NpcRider, standings } from '../src/game/raceLogic.js';
import { makeSave, writeSave, readSave } from '../src/game/save.js';

const locales = Object.fromEntries(['lv', 'en', 'et'].map((c) => [c, JSON.parse(fs.readFileSync(new URL(`../locales/${c}.json`, import.meta.url), 'utf8'))]));
const fresh = () => {
  const model = buildWorldModel(H04);
  const physics = new Physics(model);
  const movables = new MovableSystem(physics, H04);
  const lifters = new PalletLifterSystem(movables, model);
  return { model, physics, movables, lifters };
};

// ------------------------------------------------------------------ Meeting room
function run(logic, secs, inside, dt = 0.05) {
  const ev = [];
  for (let t = 0; t < secs; t += dt) ev.push(...logic.update(dt, inside));
  return ev;
}

test('Meeting room: ārā – saruna par „Cost Reduction Plan”; ienākot – apstājas, pauze, pults, slaids un rinda', () => {
  const L = new MeetingSlideLogic(MEETING_ROOM);
  const outside = run(L, 8, false);
  assert.ok(outside.filter((e) => e.type === 'talk').length >= 2, 'ārā notiek saruna');
  assert.equal(L.slide, 'plan');
  const enter = run(L, 0.1, true);
  assert.deepEqual(enter.map((e) => e.type), ['stop']);
  assert.equal(L.phase, 'stare');
  // neveikla pauze – slaids vēl nemainās
  assert.equal(run(L, MEETING_ROOM.stare - 0.2, true).length, 0);
  assert.equal(L.slide, 'plan');
  const ev = run(L, 0.4 + MEETING_ROOM.reach, true);
  assert.deepEqual(ev.map((e) => e.type), ['click', 'line']);
  assert.equal(ev[1].key, 'mtg.line');
  assert.equal(L.slide, 'happy');
  // telpā – nekādu sarunas rindu
  assert.equal(run(L, 15, true).filter((e) => e.type === 'talk').length, 0);
});

test('Meeting room: iziešana → pēc pauzes sākotnējais slaids un saruna; nākamajā reizē atkārtojas; ātra atgriešanās nesakrāj', () => {
  const L = new MeetingSlideLogic(MEETING_ROOM);
  run(L, 0.1, true);
  run(L, MEETING_ROOM.stare + MEETING_ROOM.reach + 0.5, true);
  assert.equal(L.slide, 'happy');
  // īsi ārā un atpakaļ (< resumeDelay) – slaids paliek, rinda neatkārtojas
  run(L, 1.0, false);
  assert.equal(L.phase, 'leaving');
  const back = run(L, 3, true);
  assert.equal(back.length, 0);
  assert.equal(L.phase, 'cheerful');
  assert.equal(L.lines, 1);
  // ārā – pēc resumeDelay atpakaļ 'plan' un saruna
  const out = run(L, MEETING_ROOM.resumeDelay + 5, false);
  assert.equal(out[0].type, 'restore');
  assert.equal(L.slide, 'plan');
  assert.ok(out.some((e) => e.type === 'talk'));
  // otrais apmeklējums – viss no jauna
  run(L, 0.1, true);
  const ev = run(L, MEETING_ROOM.stare + MEETING_ROOM.reach + 0.5, true);
  assert.deepEqual(ev.map((e) => e.type), ['click', 'line']);
  assert.equal(L.clicks, 2);
  // ātra iziešana pauzes laikā – pults netiek nospiesta, nekas nesakrājas
  run(L, MEETING_ROOM.resumeDelay + 1, false);
  run(L, 0.1, true);
  run(L, 0.5, true);
  run(L, 0.3, false);
  run(L, 0.1, true);
  assert.equal(L.phase, 'stare');
  assert.equal(L.clicks, 2);
  const again = run(L, MEETING_ROOM.stare + MEETING_ROOM.reach + 0.5, true);
  assert.equal(again.filter((e) => e.type === 'click').length, 1);
});

test('Meeting room: CT-67 dalībnieki ir dzīvi (liveAttendees), telpa un ekrāns atrasti', () => {
  const ct = H04.equipment.find((e) => e.id === MEETING_ROOM.table);
  const tv = H04.equipment.find((e) => e.id === MEETING_ROOM.screen);
  assert.ok(ct?.liveAttendees && ct.attendees.length === 4);
  assert.ok(tv);
  const r = H04.rooms.find((q) => q.level === 1 && q.id === '6/7');
  assert.deepEqual([r.x, r.z], [MEETING_ROOM.room.x, MEETING_ROOM.room.z]);
  // prezentētājs stāv telpā, ne galdā
  const P = MEETING_ROOM.presenter;
  assert.ok(P.x > r.x[0] + 0.3 && P.x < ct.x - ct.w / 2 && P.z < r.z[1] - 0.3);
});

// ------------------------------------------------------------------ Trase
// v29: trase caur telpām un 0,9 m durvīm – 1,15 m klīrenss vairs nav visur; brīvo vietu pārbauda tests/v29.test.js (rokla OBB)
test('Rokla GP: trases līnija brīva (ārpus šaurajiem posmiem ≥ 1,1 m), kontrolpunkti uz līnijas', () => {
  const { physics, movables } = fresh();
  for (const it of movables.items) if (it.cfg.raceOnly) it.entry.active = false;
  const tr = new Track(RACE.path, RACE.checkpoints, { tight: RACE.tight });
  assert.ok(tr.length > 250 && tr.length < 420, `garums ${tr.length}`);
  for (let s = 0; s <= tr.length; s += 0.5) {
    const p = tr.at(s);
    const r = Math.min(1.1, tr.clearance(s) - 0.05);
    assert.ok(!physics.blocked(p.x, p.z, 0, Math.max(0.2, r), 2.0), `trase bloķēta s=${s.toFixed(1)} (${p.x.toFixed(1)}; ${p.z.toFixed(1)})`);
  }
  // kontrolpunktu s aug un katrs ir uz trases punkta
  for (let i = 0; i < RACE.checkpoints.length; i++) {
    const c = RACE.checkpoints[i];
    const p = tr.at(tr.cpS[i]);
    assert.ok(Math.hypot(p.x - c.x, p.z - c.z) < 0.01, `CP${i + 1} uz līnijas`);
    if (i) assert.ok(tr.cpS[i] > tr.cpS[i - 1]);
  }
  assert.ok(RACE.checkpoints[RACE.checkpoints.length - 1].finish);
  // trase iet starp lidmašīnām: kāds posms starp A un B (z 38…47) un starp B un C (z 60…75) zālē
  const zs = RACE.path.map(([, z]) => z);
  assert.ok(zs.some((z) => z > 38 && z < 47) && zs.some((z) => z > 60 && z < 75));
});

test('Rokla GP: starta joslas brīvas 5 braucējiem, spēlētāja rokla uzkāpjama; atgriešanās vieta brīva un sasniedzama', () => {
  const { physics, movables, lifters } = fresh();
  const it = movables.byId.get(RACE.jack);
  assert.ok(it && it.cfg.raceOnly && it.cfg.lifter.scoot, 'RJ-RACE – rokas paletes rati');
  const yaw = (RACE.grid.yawDeg * Math.PI) / 180;
  for (const z of RACE.grid.lanes) {
    const pose = { x: RACE.grid.x, z, angle: yaw };
    assert.equal(movables.collides(it, pose), null, `josla z=${z}`);
  }
  Object.assign(it, { x: RACE.grid.x, z: RACE.grid.lanes[RACE.grid.playerLane], angle: yaw });
  movables.sync(it);
  const m = lifters.mount(it, 0);
  assert.ok(m.ok, JSON.stringify(m));
  // brauc uz rietumiem (W) – pa pirmo taisni
  const x0 = it.x;
  for (let i = 0; i < 60; i++) lifters.ride(1 / 30, 1, 0, 0);
  assert.ok(it.x < x0 - 3, `brauca uz rietumiem ${x0} → ${it.x}`);
  const R = RACE.returnSpot;
  assert.ok(!physics.blocked(R.x, R.z, 0, PLAYER.radius, PLAYER.height));
  const res = bfs(physics, { x: R.x, z: R.z, feet: 0 }, (x, z, f) => Math.abs(f) < 0.05 && Math.hypot(x - 33.75, z - 106) < 0.6, { bounds: navBounds(H04) });
  assert.ok(res.found, 'no noliktavas var iziet zālē');
});

test('Rokla GP: kontrolpunkti stingrā secībā – izlaist nevar', () => {
  const p = new RiderProgress(RACE.checkpoints);
  const c = RACE.checkpoints;
  assert.equal(p.check(c[2].x, c[2].z, 1), null, '3. pirms 1. neieskaita');
  assert.deepEqual(p.check(c[0].x, c[0].z, 1), { cp: 0, finish: false });
  assert.equal(p.check(c[0].x, c[0].z, 1), null, 'to pašu otrreiz neieskaita');
  assert.equal(p.check(c[c.length - 1].x, c[c.length - 1].z, 2), null, 'finišs bez pārējiem neieskaita');
  for (let i = 1; i < c.length; i++) p.check(c[i].x, c[i].z, 10 + i);
  assert.ok(p.finished);
  assert.equal(p.finishTime, 10 + c.length - 1);
  assert.deepEqual(p.log, c.map((_, i) => i));
});

test('Rokla GP: NPC braucēji iziet visu trasi caur visiem kontrolpunktiem secībā', () => {
  const tr = new Track(RACE.path, RACE.checkpoints, { tight: RACE.tight, curveWindow: RACE.curveWindow });
  let seed = 7;
  const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const riders = RACE.riders.map((cfg, k) => new NpcRider(tr, cfg, { laneOffset: [2.2, 1.1, -1.1, -2.2][k], brake: RACE.brake, rng }));
  let t = 0;
  while (t < 90 && !riders.every((r) => r.progress.finished)) {
    t += 1 / 30;
    for (const r of riders) r.step(1 / 30, { time: t });
  }
  for (const r of riders) {
    assert.ok(r.progress.finished, `${r.id} finišēja`);
    assert.deepEqual(r.progress.log, RACE.checkpoints.map((_, i) => i));
  }
  const times = riders.map((r) => r.progress.finishTime);
  // v29: profili (ne tikai maks. ātrums) – secību un izkliedi pārbauda tests/v29.test.js
  assert.ok(Math.min(...times) > 30 && Math.max(...times) < 70, `laiki ${times.map((x) => x.toFixed(1))}`);
});

test('Rokla GP: iestrēdzis NPC tiek atgriezts trasē, nepārsniedzot nākamo kontrolpunktu', () => {
  const tr = new Track(RACE.path, RACE.checkpoints);
  const r = new NpcRider(tr, RACE.riders[0], { stuckSeconds: 1.0 });
  let t = 0;
  // brauc līdz 3. kontrolpunktam
  while (r.progress.next < 3) { t += 1 / 30; r.step(1 / 30, { time: t }); }
  const sBlock = r.s + 4;
  // priekšā šķērslis (piem., spēlētājs) – nekustas
  let ev = null;
  for (let i = 0; i < 120 && !r.recoveries.length; i++) { t += 1 / 30; r.step(1 / 30, { time: t, isBlocked: (x, z) => tr.project(x, z).s > sBlock - 6 }); }
  assert.equal(r.recoveries.length, 1, 'atgriezts');
  ev = r.recoveries[0];
  assert.ok(ev.to <= ev.from + 1e-9, 'atpakaļ vai uz vietas, ne uz priekšu');
  assert.ok(ev.to <= tr.cpS[r.progress.next], 'ne tālāk par nākamo kontrolpunktu');
  assert.ok(ev.to >= tr.cpS[r.progress.next - 1] - RACE.checkpoints[r.progress.next - 1].r - 1e-6, 'ne aiz pēdējā ieskaitītā');
  assert.equal(r.progress.next, 3, 'kontrolpunkts netiek ieskaitīts atgriežot');
  // pēc atgriešanas („spoks”) brauc tālāk un pabeidz
  while (!r.progress.finished && t < 120) { t += 1 / 30; r.step(1 / 30, { time: t }); }
  assert.ok(r.progress.finished);
  // pilnībā aizsprostots – atgriež uz pēdējo kontrolpunktu
  const r2 = new NpcRider(tr, RACE.riders[1], { stuckSeconds: 0.5 });
  while (r2.progress.next < 2) { t += 1 / 30; r2.step(1 / 30, { time: t }); }
  for (let i = 0; i < 25; i++) r2.step(1 / 30, { time: t });
  const from2 = r2.s;
  r2.recover(() => false);
  assert.ok(Math.abs(r2.s - Math.min(from2, tr.cpS[1])) < 1e-6, `${r2.s} vs ${tr.cpS[1]}`);
});

test('Rokla GP: vietas – finišējušie pēc laika, tad pēc kontrolpunkta un attāluma; medaļas', () => {
  const tr = new Track(RACE.path, RACE.checkpoints);
  const mk = (id, next, s, fin = null) => {
    const p = new RiderProgress(RACE.checkpoints);
    p.next = next;
    if (fin != null) { p.finished = true; p.finishTime = fin; p.next = RACE.checkpoints.length; }
    return { id, progress: p, s };
  };
  const order = standings([mk('a', 3, tr.cpS[2] + 1), mk('b', 5, tr.cpS[4] + 2), mk('c', 0, 0, 40), mk('d', 5, tr.cpS[4] + 6), mk('e', 0, 0, 38)], tr);
  assert.deepEqual(order, ['e', 'c', 'd', 'b', 'a']);
  assert.deepEqual([1, 2, 3, 4, 5].map(medalFor), ['gold', 'silver', 'bronze', null, null]);
});

test('Rokla GP: žurnāla cilne „Races” – nosaukums, devējs, labākā medaļa; labākā vieta saglabājas', () => {
  assert.deepEqual(raceEntries({}), [{ id: 'roklaGP', titleKey: 'race.roklaGP.title', giverKey: 'npc.RACE-MECH.name', medal: null }]);
  assert.equal(raceEntries({ roklaGP: 2 })[0].medal, 'silver');
  assert.equal(raceEntries({ roklaGP: 4 })[0].medal, null);
  assert.equal(locales.en['race.roklaGP.title'], 'The Rokla Grand Prix');
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
  writeSave(storage, makeSave({ layoutVersion: H04.version, quests: { active: null, completed: [] }, inventory: {}, access: { training: {}, cards: {} }, races: { best: { roklaGP: 1 } } }));
  assert.deepEqual(readSave(storage, H04.version).races, { best: { roklaGP: 1 } });
});

test('v27 teksti: precīzās replikas angliski, visas atslēgas trijās valodās', () => {
  const en = locales.en;
  assert.equal(en['dlg.race.offer'], 'Four of us are having a race. We could use a fifth person with questionable judgment.');
  assert.equal(en['dlg.race.yes'], 'I’m in');
  assert.equal(en['dlg.race.no'], 'Maybe later');
  assert.equal(en['mtg.line'], 'As I was saying, the outlook is extremely colorful.');
  assert.equal(en['mtg.slide.title'], 'Cost Reduction Plan');
  assert.deepEqual([en['mtg.slide.b1'], en['mtg.slide.b2']], ['Reduce salaries', 'Cut staff']);
  const keys = Object.keys(en).filter((k) => /^(mtg\.|race\.|dlg\.race\.|ui\.race\.|msg\.race\.|interact\.race\.)/.test(k));
  assert.ok(keys.length > 40);
  for (const c of ['lv', 'et']) for (const k of keys) assert.ok(locales[c][k], `${c}: ${k}`);
  assert.ok(RACES.length === 1);
});
