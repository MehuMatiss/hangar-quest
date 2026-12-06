// v13: Cleaning room (platāka aila, reste, šļūtenes, mops), Paintshop (krāsošanas kamera, galdi, plaukti, krāsu skapis),
// Composite workshop (galdi, ruļļi, sagataves, vakuuma ratiņi, pievilkšanās stienis), PPE automāts, elektropieslēguma
// lūkas, lidmašīnu daļas (dzinēji, kabīnes logi, vadības virsmas). Palaišana: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { H04, EQUIPMENT_TYPES } from '../src/layout/h04Layout.js';
import { buildWorldModel } from '../src/world/model.js';
import { Physics, PLAYER } from '../src/world/physics.js';
import { bfs } from '../src/world/nav.js';
import { runAllChecks } from '../src/world/validate.js';
import { ENGINE_SECTIONS, COCKPIT_WINDOWS, CONTROL_SURFACES } from '../src/world/aircraftDetailSpec.js';

const en = JSON.parse(fs.readFileSync(new URL('../locales/en.json', import.meta.url), 'utf8'));
const lv = JSON.parse(fs.readFileSync(new URL('../locales/lv.json', import.meta.url), 'utf8'));
const DT = 1 / 60;
const player = (x, z, feet = 0) => ({ x, z, feet, vy: 0, grounded: true, height: PLAYER.height });
const run = (ph, st, vx, vz, secs) => {
  for (let i = 0; i < secs / DT; i++) ph.step(st, vx, vz, DT, false);
  return st;
};
const room = (level, id) => H04.rooms.find((r) => r.level === level && r.id === id);
const inside = (rc, r) => rc.x0 >= r.x[0] && rc.x1 <= r.x[1] && rc.z0 >= r.z[0] && rc.z1 <= r.z[1];

let flood = null;
function reach() {
  if (flood) return flood;
  const model = buildWorldModel(H04);
  const phys = new Physics(model);
  const b = H04.building;
  const res = bfs(phys, { x: H04.spawn.x, z: H04.spawn.z, feet: 0 }, null, { step: 0.25, collect: true, bounds: { x: [b.x[0] - 2, b.x[1] + 2], z: [b.z[0] - 2, b.z[1] + 2] } });
  flood = { model, phys, nodes: res.nodes };
  return flood;
}
function reachable(x, z, feet = 0, tol = 0.3) {
  const { nodes } = reach();
  for (let i = 0; i < nodes.x.length; i++) {
    if (Math.abs(nodes.feet[i] - feet) < 0.05 && Math.hypot(nodes.x[i] - x, nodes.z[i] - z) <= tol) return true;
  }
  return false;
}
const eqById = (id) => reach().model.equipment.find((e) => e.id === id);

test('plānojums v13: F2 / npm run check pārbaude bez kļūdām', () => {
  const rep = runAllChecks(H04);
  const errs = rep.sections.flatMap((s) => s.errors);
  assert.deepEqual(errs, []);
});

test('Cleaning room: aila 2,4 m plata (bija 1,0), sadursmēs atvērums tiešām plats, divviru durvju modelis', () => {
  const door = room(0, '29').openings.find((o) => o.kind === 'door');
  assert.equal(door.w, 2.4);
  assert.ok(door.h >= 2.4);
  assert.equal(door.id, 'cleaning-door');
  assert.equal(door.leaves, 2);
  const { model, phys } = reach();
  const d = model.doors.find((q) => q.doorId === 'cleaning-door');
  assert.ok(d && Math.abs(d.b - d.a - 2.4) < 1e-6, 'modeļa durvis 2,4 m');
  // cauri ailai var iziet 3 dažādās vietās gar platumu (malās tikai ar platāku ailu)
  for (const x of [37.85, 38.65, 39.45]) {
    const st = run(phys, player(x, -11.0), 0, -1.5, 3.0);
    assert.ok(st.z < -13.6, `iziet cauri pie x ${x} (z ${st.z.toFixed(2)})`);
  }
  // sienas joprojām tur: 0,1 m ārpus ailas cauri iet nevar
  const st = run(phys, player(37.0, -11.0), 0, -1.5, 3.0);
  assert.ok(st.z > -12.95, 'pie x 37,0 siena');
});

test('Cleaning room: reste grīdas līmenī vidū, 2 šļūtenes ar uzrakstiem pie vienas sienas, mops/spainis/sūkļi pie citas', () => {
  const r = room(0, '29');
  const drain = eqById('DRAIN-29');
  assert.ok(drain.flush && drain.noCollide && drain.h <= 0.02);
  assert.ok(Math.abs(drain.x - (r.x[0] + r.x[1]) / 2) < 0.3 && Math.abs(drain.z - (r.z[0] + r.z[1]) / 2) < 0.3, 'telpas vidū');
  const hot = eqById('HOSE-29-HOT');
  const air = eqById('HOSE-29-AIR');
  assert.equal(en[hot.labelKey], 'HOT WATER');
  assert.equal(en[air.labelKey], 'COMPRESSED AIR');
  assert.equal(lv[hot.labelKey], 'HOT WATER');
  assert.equal(lv[air.labelKey], 'COMPRESSED AIR');
  assert.notEqual(hot.variant, air.variant);
  assert.ok(Math.abs(hot.x - air.x) < 1e-6 && hot.x > r.x[1] - 0.5, 'abas pie austrumu sienas');
  const cl = eqById('CLEAN-29');
  assert.ok(cl.x < r.x[0] + 0.6, 'mops / spainis pie rietumu sienas');
  for (const e of [drain, hot, air, cl]) assert.ok(inside(e.rect, r), `${e.id} telpā`);
  assert.ok(reachable(38.65, -16.6), 'pa resti var staigāt (vidus brīvs)');
  assert.ok(reachable(41.2, -17.9) && reachable(41.2, -15.3) && reachable(36.4, -16.6), 'pie šļūtenēm un mopa var piekļūt');
});

test('Paintshop: krāsošanas kamera austrumu stūrī, galdi un plaukti vidū, krāsu skapis pie sienas, eja no durvīm līdz kamerai', () => {
  const r = room(0, '35');
  const booth = eqById('PAINT-BOOTH');
  assert.ok(inside(booth.rect, r));
  assert.ok(booth.rect.x1 > r.x[1] - 0.3 && booth.rect.z0 < r.z[0] + 0.3, 'ziemeļaustrumu (austrumu) stūrī');
  for (const id of ['PS-BENCH-1', 'PS-BENCH-2', 'PS-SHELF-1', 'PS-SHELF-2', 'PS-CAB']) assert.ok(inside(eqById(id).rect, r), id);
  // eja: no durvīm (x 67,25) līdz kameras iekšpusei – BFS no sākuma punkta
  assert.ok(reachable(67.25, -13.6), 'pie durvīm');
  assert.ok(reachable(67.3, -15.6), 'kameras priekšā');
  assert.ok(reachable(67.3, -17.5), 'kameras iekšpusē');
  const { phys } = reach();
  const st = run(phys, player(67.25, -11.5), 0, -1.2, 5.0);
  assert.ok(st.z < -17.0, `no durvīm taisni līdz kamerai (z ${st.z.toFixed(2)})`);
});

test('Composite workshop: galdi ar paklājiem, ruļļi, sagatavju plaukts, vakuuma ratiņi, pievilkšanās stienis ar brīvu vietu', () => {
  const r = room(0, '1');
  for (const id of ['CW-BENCH-1', 'CW-BENCH-2', 'CW-ROLLS', 'CW-BLANKS', 'CW-VAC', 'PULLUP-1']) assert.ok(inside(eqById(id).rect, r), id);
  const pu = eqById('PULLUP-1');
  assert.ok(pu.rect.z1 > r.z[1] - 0.2, 'pie dienvidu iekšsienas (pret 3. telpu)');
  const kc = H04.keepClear.find((k) => k.id === 'PULLUP-priekša');
  assert.ok(kc && kc.z[1] <= pu.rect.z0 + 1e-6 && kc.z[1] - kc.z[0] >= 1.8);
  assert.ok(reachable(76.0, -11.8), 'stieņa priekšā var nostāties');
  assert.ok(reachable(77.65, -17.5) && reachable(72.5, -11.45), 'eja starp abām durvīm');
});

test('PPE automāts: liels, pie Bay 2 office ieejas zāles pusē, stabils id, neaizšķērso durvis un eju K1', () => {
  const e = eqById('VM-PPE');
  assert.ok(e && e.type === 'ppeVending' && e.interact === 'ppeVending');
  assert.ok(e.h >= 2.0 && e.w >= 1.6, 'liels');
  assert.equal(en[e.labelKey], 'PPE');
  const door = room(0, '15').openings.find((o) => o.kind === 'door');
  assert.ok(e.rect.x1 <= 70.8 + 1e-6 && Math.abs(e.z - door.at) < 3.5, 'zālē pie 15. telpas durvīm');
  assert.ok(e.rect.x0 > 69.4, 'eja K1 brīva');
  assert.ok(e.rect.z0 > door.at + door.w / 2 + 0.5, 'durvis brīvas');
  assert.ok(reachable(68.6, e.z), 'automāta priekšā var nostāties');
  assert.ok(reachable(72.5, door.at), 'Bay 2 office ieeja sasniedzama');
});

test('elektropieslēguma lūkas: pa vienai Bay 1 (A) un Bay 2 (C) pie priekšgala, grīdas līmenī, stabili id', () => {
  const { model } = reach();
  for (const [id, ac] of [['EP-BAY1', 'A'], ['EP-BAY2', 'C']]) {
    const e = eqById(id);
    // v16: vāks nedaudz pacelts (≤ 3 cm, slīpa apmale) – joprojām bez sadursmes, pa to var iet
    assert.ok(e && e.type === 'floorHatch' && e.flush && e.noCollide && e.h <= 0.03, id);
    assert.equal(e.aircraft, ac);
    const a = model.aircraft.find((q) => q.id === ac);
    const d = Math.hypot(e.x - a.nose[0], e.z - a.nose[1]);
    assert.ok(d < 4.0, `${id} ${d.toFixed(1)} m no deguna`);
    assert.ok(!model.solids.some((s) => s.id === id), 'bez sadursmes');
    assert.ok(reachable(e.x, e.z), `${id} – var uzkāpt`);
  }
  assert.equal(H04.equipment.filter((e) => e.type === 'floorHatch').length, 2);
});

test('lidmašīnu detaļas: dzinēja sekcijas, Airbus kabīnes logi, vadības virsmas abos spārnos', () => {
  const s = ENGINE_SECTIONS;
  assert.ok(s.inlet[1] <= s.fanCowl[0] && s.fanCowl[1] <= s.cDuct[0] && s.cDuct[1] <= s.exhaust[1]);
  assert.deepEqual(Object.keys(COCKPIT_WINDOWS), ['windshield', 'sliding', 'fixed']);
  for (const c of Object.values(COCKPIT_WINDOWS)) for (const [u] of c) assert.ok(u < 4.75, 'logi pirms L1 durvīm');
  assert.ok(CONTROL_SURFACES.slats.length >= 4 && CONTROL_SURFACES.spoilers.length >= 4);
  assert.ok(CONTROL_SURFACES.flaps.length >= 2 && CONTROL_SURFACES.ailerons.length >= 1);
  const maxFlap = Math.max(...CONTROL_SURFACES.flaps.map((f) => f[1]));
  assert.ok(CONTROL_SURFACES.ailerons.every((a) => a[0] >= maxFlap), 'aileroni ārpus flaps');
});

test('jaunie tipi: katram ir izmēri un neviens jaunais objekts nav kāpnēs / durvju ailās (validate)', () => {
  for (const t of ['floorDrain', 'floorHatch', 'hoseReel', 'cleaningStation', 'paintBooth', 'partsShelf', 'paintBench', 'paintCabinet',
    'compositeBench', 'materialRolls', 'blankShelf', 'vacuumCart', 'pullUpBar', 'ppeVending']) {
    assert.ok(EQUIPMENT_TYPES[t]?.w > 0, t);
  }
});
