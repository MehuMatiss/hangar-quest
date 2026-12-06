// v26: Finance veļa aiz stikla, QA jautājumi ienākot (ar pauzi), HR tāfele + sertifikāti lietotāja punktā, Mechanics room 14
// skrējieni (aplis, durvis brīvas, replikas ar atstarpi), IT sūtījums ar eju, ēdnīcas šķīvis → ēdiens → kase → atpakaļ.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { H04 } from '../src/layout/h04Layout.js';
import { buildWorldModel } from '../src/world/model.js';
import { Physics } from '../src/world/physics.js';
import { FINANCE_LAUNDRY as F, QA_TABLET as Q, MECH_RUSH as R, CANTEEN_MEAL as M } from '../src/config/scenesV26.js';
import { DoorwayQuestions, RushScheduler, MealFlow, rushRoute, inRect, LineBag } from '../src/game/sceneLogicV26.js';

const dir = new URL('../locales/', import.meta.url);
const locales = Object.fromEntries(['lv', 'en', 'et'].map((c) => [c, JSON.parse(fs.readFileSync(new URL(`${c}.json`, dir), 'utf8'))]));
const model = buildWorldModel(H04);
const physics = new Physics(model);
const room = (lv, id) => H04.rooms.find((r) => r.level === lv && r.id === id);
const eqp = (id) => model.equipment.find((e) => e.id === id);
const seq = (n) => { let s = n; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };

test('Finance: aukla aiz kreisā loga, durvis aizvērtas, banknošu vietas redzamas pa logu', () => {
  const r18 = room(1, '18');
  const door = r18.openings.find((o) => o.kind === 'door');
  assert.ok(door.closed, 'durvis aizvērtas');
  assert.ok(physics.blocked(door.at, -13.3, 4.5, 0.25), 'pa durvīm cauri neiet');
  const e = eqp(F.equipment);
  assert.ok(e && e.laundry, 'FIN-LINE ar laundry');
  assert.ok(inRect(r18, e.x, e.z, 0.2));
  const win = r18.openings.filter((o) => o.kind === 'window' && o.side === 'S').sort((a, b) => a.at - b.at)[0];
  for (const x of F.slots) assert.ok(x >= win.at - win.w / 2 - 1e-6 && x <= win.at + win.w / 2 + 1e-6, `vieta ${x} logā`);
  assert.ok(F.lineY > win.sill + 0.3 && F.lineY < win.sill + win.h, 'aukla loga augstumā');
  for (const p of [F.takeAt, { x: F.slots[0], z: F.pegZ }, { x: F.slots.at(-1), z: F.admireZ }]) assert.ok(inRect(r18, p.x, p.z, 0.3));
  assert.equal(locales.en[F.lineKey], 'It’s all above board. We only use the delicate cycle.');
});

test('QA: jautājums ienākot, pauze pret atkārtotu durvju šķērsošanu, rotējošs saraksts, nebloķē durvis', () => {
  const r15 = room(1, '15');
  assert.deepEqual(Q.room, { x: r15.x, z: r15.z });
  const door = r15.openings.find((o) => o.kind === 'door');
  assert.ok(!door.closed);
  assert.ok(inRect(r15, Q.at.x, Q.at.z, 0.4));
  assert.ok(Math.hypot(Q.at.x - door.at, Q.at.z - -13.3) > 1.8, 'inspektors nestāv durvīs');
  const q = new DoorwayQuestions(Q);
  const run = (secs, inside) => { const out = []; for (let t = 0; t < secs; t += 0.05) { const e = q.update(0.05, inside); if (e?.key) out.push(e.key); } return out; };
  assert.deepEqual(run(3, true), [], 'spēle sākas telpā – tā nav ienākšana');
  run(1, false);
  assert.deepEqual(run(2, true), ['scene.qa.q1']);
  run(0.5, false);
  assert.deepEqual(run(2, true), [], 'tūlītēja otrā ienākšana – nejautā');
  run(0.5, false);
  assert.deepEqual(run(2, true), [], 'arī trešā');
  assert.equal(q.skipped, 2);
  run(Q.cooldown, false);
  assert.deepEqual(run(2, true), ['scene.qa.q2'], 'pēc pauzes – nākamais jautājums');
  for (const k of ['scene.qa.q3', 'scene.qa.q4', 'scene.qa.q1']) { run(Q.cooldown, false); assert.deepEqual(run(2, true), [k]); }
  assert.equal(locales.en['scene.qa.q4'], 'One last question. Who signed off the answer to my last question?');
});

test('HR: tāfele pie dienvidu sienas telpā 2; sertifikāti lietotāja punktā 18,5;−14,6;4,5 (x;z;y) uz sienas x 18,9', () => {
  const r2 = room(1, '2');
  const b = eqp('HR-BOARD');
  assert.equal(b.level, 1);
  assert.ok(b.x - b.w / 2 > r2.x[0] && b.x + b.w / 2 < r2.x[1], 'tāfele telpas platumā');
  assert.ok(Math.abs(b.z - (r2.z[1] - 0.13)) < 0.03 && b.rot === 180, 'pie dienvidu sienas, skatās uz ziemeļiem');
  assert.ok(physics.blocked(b.x, r2.z[1], 4.5, 0.05), 'aiz tāfeles – siena');
  const c = eqp('CERT-WALL');
  assert.equal(c.level, 1);
  assert.ok(Math.abs(c.x - 18.5) < 0.35 && Math.abs(c.z - -14.6) < 1e-6, 'lietotāja punkts');
  assert.equal(c.rot, 270, 'skatās uz rietumiem (Lounge pusē)');
  for (let z = c.z - c.w / 2; z <= c.z + c.w / 2 + 1e-6; z += 0.2) assert.ok(physics.blocked(18.9, z, 4.5, 0.05), `siena aiz sertifikāta z ${z.toFixed(2)}`);
  assert.ok(!physics.blocked(c.x - 0.5, c.z, 4.5), 'priekšā var pieiet');
  const lc = room(1, 'L1c');
  assert.ok(inRect(lc, 18.5, -14.6), 'punkts ir Lounge (L1c), nevis HR telpā 2');
});

test('IT: durvis vaļā, eja no durvīm līdz galdiem starp kastu kaudzēm', () => {
  const rA = room(1, 'A');
  const d = rA.openings.find((o) => o.kind === 'door');
  assert.ok(!d.closed);
  const boxes = model.equipment.filter((e) => e.type === 'shipmentStack');
  assert.ok(boxes.length >= 6 && new Set(boxes.map((e) => e.variant)).size >= 4);
  for (const e of boxes) assert.ok(inRect(rA, e.x, e.z), e.id);
  for (let z = -9.5; z >= -17.6; z -= 0.25) assert.ok(!physics.blocked(67.85, z, 4.5), `eja z ${z}`);
  for (const id of ['IT-POSTER95', 'IT-FLOPPY', 'IT-SIGN', 'IT-MAT']) assert.ok(eqp(id), id);
});

test('Mechanics room 14: aplis brīvs, durvis brīvas, replikas pēc kārtas ar atstarpi', () => {
  const r14 = room(0, '14');
  const runners = model.equipment.filter((e) => e.rusher);
  assert.equal(runners.length, 3);
  const inDoor = (p) => p.x >= R.doorway.x[0] && p.x <= R.doorway.x[1] && p.z >= R.doorway.z[0] && p.z <= R.doorway.z[1];
  const route = (a, b) => { const out = []; const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.1); for (let i = 0; i <= n; i++) out.push({ x: a.x + (b.x - a.x) * (i / n), z: a.z + (b.z - a.z) * (i / n) }); return out; };
  for (const e of runners) {
    const a = (e.rot * Math.PI) / 180;
    const seat = { x: e.x + Math.sin(a) * 0.6, z: e.z + Math.cos(a) * 0.6 };
    const pts = rushRoute(seat, R.loop, R.laps);
    for (let i = 1; i < pts.length - 1; i++) {
      for (const p of route(pts[i - 1], pts[i])) {
        assert.ok(inRect(r14, p.x, p.z, 0.3), `${e.id} telpā`);
        assert.ok(!inDoor(p), `${e.id} durvīs`);
        assert.ok(!physics.blocked(p.x, p.z, 0, 0.25), `${e.id} ${p.x.toFixed(2)};${p.z.toFixed(2)} brīvs`);
      }
    }
  }
  const s = new RushScheduler(R, { rand: seq(7) });
  const ids = runners.map((e) => e.id);
  const busy = new Map();
  const said = [];
  for (let t = 0; t < 600; t += 0.1) {
    for (const [id, end] of busy) if (t >= end) busy.delete(id);
    const ev = s.update(0.1, true, ids.filter((id) => !busy.has(id)));
    if (ev) { said.push({ ...ev, t }); busy.set(ev.id, t + 9); }
  }
  assert.ok(said.length >= 15);
  for (let i = 1; i < said.length; i++) assert.ok(said[i].t - said[i - 1].t >= R.stagger - 1e-6, 'replikas nepārklājas');
  assert.deepEqual(new Set(said.map((e) => e.key)), new Set(R.keys), 'visas 4 replikas');
  assert.ok(said.some((e, i) => i && e.t - said[i - 1].t < R.stagger + 0.5), 'dažreiz divi mehāniķi vienā skrējienā');
  // spēlētājs tālu – nekas nesākas
  const far = new RushScheduler(R, { rand: seq(3) });
  for (let t = 0; t < 100; t += 0.1) assert.equal(far.update(0.1, false, ids), null);
  // maiss: neviena replika divreiz pēc kārtas
  const bag = new LineBag(R.keys, seq(11));
  let last = null;
  for (let i = 0; i < 100; i++) { const k = bag.next(); assert.notEqual(k, last); last = k; }
});

test('Ēdnīca: šķīvis → ēdiens → kase → atpakaļ (divi apļi), dublikāti un nepareiza secība neko nedod', () => {
  const pl = eqp(M.plates.equipment);
  const sco = eqp(M.checkout.equipment);
  assert.ok(pl && sco && eqp(M.food.equipment));
  assert.ok(Math.hypot(pl.x - M.plates.x, pl.z - M.plates.z) < 1.0, 'šķīvji letes sākumā');
  assert.ok(Math.hypot(sco.x - M.checkout.x, sco.z - M.checkout.z) < 1.0, 'kase');
  for (const p of [M.plates, M.food, M.checkout]) assert.ok(!physics.blocked(p.x, p.z, 4.5), `${p.x};${p.z} brīvs`);
  const f = new MealFlow(M);
  const at = (p) => f.available(p.x, p.z);
  const tick = () => f.update(1);
  assert.equal(at(M.food), null, 'bez šķīvja – letē nekā');
  assert.equal(at(M.checkout).action, null, 'kasē tikai padoms');
  for (let round = 1; round <= 2; round++) {
    assert.equal(at(M.plates).action, 'take');
    assert.equal(f.act('take'), 'msg.canteen.taken');
    assert.equal(f.act('take'), null, 'dubults E');
    tick();
    assert.equal(f.act('pay'), null, 'nevar maksāt bez ēdiena');
    assert.equal(at(M.checkout).key, 'interact.canteen.needFood');
    assert.equal(at(M.food).action, 'serve');
    assert.equal(f.act('serve'), 'msg.canteen.served');
    tick();
    assert.equal(f.act('serve'), null, 'otrreiz ēdienu neuzliek');
    assert.equal(at(M.food), null);
    assert.equal(at(M.checkout).action, 'pay');
    assert.equal(f.act('pay'), 'msg.canteen.paid');
    tick();
    assert.equal(f.act('pay'), null, 'otrreiz nemaksā');
    assert.equal(at(M.checkout), null);
    assert.equal(at(M.plates).action, 'return');
    assert.equal(f.act('return'), 'msg.canteen.returned');
    tick();
    assert.equal(f.state, 'none');
    assert.equal(f.rounds, round);
    assert.equal(f.served, round);
    assert.equal(f.paid, round);
  }
  // ar citu priekšmetu rokās šķīvi paņemt nevar
  assert.equal(f.available(M.plates.x, M.plates.z, true), null);
  assert.equal(locales.en['msg.canteen.paid'], 'Payment accepted');
});

test('v26: jaunās atslēgas visās trīs valodās', () => {
  const keys = Object.keys(locales.en).filter((k) => /^(scene\.(finance|qa|rush)|interact\.canteen|msg\.canteen)\./.test(k));
  assert.ok(keys.length >= 22);
  for (const k of [...Q.keys, ...R.keys, F.lineKey, F.nameKey, Q.nameKey, R.nameKey]) assert.ok(keys.includes(k), k);
  for (const c of ['lv', 'et']) for (const k of keys) {
    assert.ok(typeof locales[c][k] === 'string' && locales[c][k].length > 0, `${c} ${k}`);
    assert.notEqual(locales[c][k], locales.en[k], `${c} ${k} – pārtulkots`);
  }
  assert.equal(locales.en['scene.rush.l4'], 'I need a part number. ‘The little silver thing’ is what I was given.');
});
