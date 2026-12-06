// v29: „The Rokla Grand Prix” – slaloms ap A / B / C un telpas (24 + SMW office, Bay 1 storage, Bay 2 storage),
// braucēja rokla ietilpst visā trasē, kontrolpunktu secība, NPC profili un sacīkšu laiki; „8 Visitors, 0 Brakes” – bērnu
// skrējiena profili, zona bez kāpnēm / žogiem.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { H04 } from '../src/layout/h04Layout.js';
import { buildWorldModel } from '../src/world/model.js';
import { Physics } from '../src/world/physics.js';
import { MovableSystem } from '../src/world/movables.js';
import { RACE } from '../src/config/race.js';
import { SCHOOL_VISIT } from '../src/config/miniquests.js';
import { Track, RiderProgress, NpcRider, doorGuide } from '../src/game/raceLogic.js';
import { sweepJack } from '../scripts/race-sweep.mjs';
import { simNpcs, simPlayer, makeTrack } from '../scripts/race-sim.mjs';

const locales = Object.fromEntries(['lv', 'en', 'et'].map((c) => [c, JSON.parse(fs.readFileSync(new URL(`../locales/${c}.json`, import.meta.url), 'utf8'))]));
const world = () => {
  const model = buildWorldModel(H04);
  const physics = new Physics(model);
  const movables = new MovableSystem(physics, H04);
  for (const it of movables.items) if (it.cfg.raceOnly) it.entry.active = false;
  return { model, physics, movables };
};
const room = (id) => H04.rooms.find((r) => r.level === 0 && r.id === id);
const inRoom = (r, x, z, m = 0) => x > r.x[0] + m && x < r.x[1] - m && z > r.z[0] + m && z < r.z[1] - m;
const ac = (id) => H04.aircraft.find((a) => a.id === id);
/** Brīvās (ne sienas) atveres gar līniju – [no, līdz] posmi. */
function openings(physics, fx, from, to) {
  const runs = [];
  let cur = null;
  for (let a = from; a <= to + 1e-9; a += 0.05) {
    const [x, z] = fx(a);
    const f = !physics.blocked(x, z, 0, 0.02, 2.0);
    if (f && !cur) cur = [a, a];
    else if (f) cur[1] = a;
    else if (cur) { runs.push(cur); cur = null; }
  }
  if (cur) runs.push(cur);
  return runs;
}

test('v29 trase: rokas rati ar braucēju ietilpst visur (durvis, ejas, plaukti, līkumi) – ne viena saskare', () => {
  const { physics, movables } = world();
  const sw = sweepJack(physics, movables, RACE.path);
  assert.deepEqual(sw.hits, [], JSON.stringify(sw.hits.slice(0, 3)));
  assert.ok(sw.minMargin >= 0.1, `rezerve ${sw.minMargin}`);
  const tr = new Track(RACE.path, RACE.checkpoints, { tight: RACE.tight });
  assert.ok(tr.length > 280 && tr.length < 400, `garums ${tr.length}`);
  for (let i = 0; i < RACE.checkpoints.length; i++) {
    const c = RACE.checkpoints[i];
    const p = tr.at(tr.cpS[i]);
    assert.ok(Math.hypot(p.x - c.x, p.z - c.z) < 0.01, `CP${i + 1} uz līnijas`);
    if (i) assert.ok(tr.cpS[i] > tr.cpS[i - 1], 'kontrolpunkti secībā pa trasi');
  }
});

test('v29 durvis: SMW office – vienīgās durvis 0,9 m; Bay 1 / Bay 2 storage – braucama tikai dienvidu aila (ziemeļu 0,9 m)', () => {
  const { physics } = world();
  // SMW office: rietumu siena x 12 (no 24) – viena 0,9 m aila; citas sienas bez ailām uz braucamām vietām
  const smwW = openings(physics, (z) => [12.0, z], -19.8, -13.1);
  assert.equal(smwW.length, 1);
  assert.ok(Math.abs(smwW[0][1] - smwW[0][0] - 0.9) < 0.11, JSON.stringify(smwW));
  assert.equal(openings(physics, (x) => [x, -12.95], 12.2, 19.1).length, 0, 'SMW dienvidu siena – fiksēts logs, ne aila');
  assert.equal(openings(physics, (z) => [19.3, z], -19.8, -13.1).length, 0, 'SMW austrumu siena');
  for (const [id, cx] of [['26', 27.2], ['30', 42.5]]) {
    const r = room(id);
    const south = openings(physics, (x) => [x, 0.0], r.x[0] + 0.3, r.x[1] - 0.3);
    const north = openings(physics, (x) => [x, -7.3], r.x[0] + 0.3, r.x[1] - 0.3);
    assert.equal(south.length, 1, `${id} S`);
    assert.ok(south[0][1] - south[0][0] > 4.0 && Math.abs((south[0][0] + south[0][1]) / 2 - cx) < 0.6, `${id} S ${JSON.stringify(south)}`);
    assert.equal(north.length, 1, `${id} N`);
    assert.ok(north[0][1] - north[0][0] < 1.0, `${id} N aila šaura (${JSON.stringify(north)}) – sacīkstēm neder`);
  }
});

test('v29 telpas: trase iebrauc un izbrauc pa to pašu (vienīgo braucamo) ailu, apgriežas ap konusu telpā; 24 – cauri', () => {
  const tr = new Track(RACE.path, RACE.checkpoints, { tight: RACE.tight });
  const samples = [];
  for (let s = 0; s <= tr.length; s += 0.1) samples.push(tr.at(s));
  const crossings = (r) => {
    const out = [];
    for (let i = 1; i < samples.length; i++) {
      const a = inRoom(r, samples[i - 1].x, samples[i - 1].z);
      const b = inRoom(r, samples[i].x, samples[i].z);
      if (a !== b) out.push({ in: b, x: +samples[i].x.toFixed(2), z: +samples[i].z.toFixed(2) });
    }
    return out;
  };
  // SMW office: iekšā un ārā pa x 12, z −16 (vienas durvis)
  const smw = crossings(room('SMW'));
  assert.equal(smw.length, 2, JSON.stringify(smw));
  for (const c of smw) assert.ok(Math.abs(c.x - 12) < 0.3 && Math.abs(c.z + 16) < 0.2, JSON.stringify(c));
  // Bay 1 / Bay 2 storage: iekšā rietumu joslā, ārā austrumu joslā, abas dienvidu ailā
  for (const [id, cx] of [['26', 27.15], ['30', 42.5]]) {
    const c = crossings(room(id));
    assert.equal(c.length, 2, `${id} ${JSON.stringify(c)}`);
    assert.ok(c[0].in && Math.abs(c[0].z) < 0.3 && c[0].x < cx - 0.6, `${id} ieeja ${JSON.stringify(c[0])}`);
    assert.ok(!c[1].in && Math.abs(c[1].z) < 0.3 && c[1].x > cx + 0.6, `${id} izeja ${JSON.stringify(c[1])}`);
    const ta = RACE.turnarounds.find((t) => t.room === id);
    assert.ok(inRoom(room(id), ta.pivot[0], ta.pivot[1], 0.5), 'apgriešanās konuss telpā');
    assert.ok(ta.inArrow[0] < cx && ta.outArrow[0] > cx, 'IN rietumu, OUT austrumu joslā');
  }
  // 24 (Sheetmetal workshop): iekšā pa dienvidu durvīm (z 0), ārā pa austrumu durvīm uz gaiteni K (x 12)
  const w = crossings(room('24')).filter((c) => !inRoom(room('SMW'), c.x + (c.in ? 0.3 : -0.3), c.z));
  assert.ok(w[0].in && Math.abs(w[0].z) < 0.3, JSON.stringify(w));
  assert.ok(!w[w.length - 1].in && Math.abs(w[w.length - 1].x - 12) < 0.3 && w[w.length - 1].z > -12.6 && w[w.length - 1].z < -8.8, JSON.stringify(w));
  // telpu kontrolpunkti telpās; no ārpuses (zāle z ≥ 0,3) nesasniedzami
  for (const [i, id] of [[3, '24'], [4, 'SMW'], [6, '26'], [7, '30']]) {
    const c = RACE.checkpoints[i];
    assert.ok(inRoom(room(id), c.x, c.z, 0) && c.z + c.r < -0.3, `CP${i + 1} telpā ${id}`);
  }
  assert.ok(inRoom(room('K'), RACE.checkpoints[5].x, RACE.checkpoints[5].z), 'CP6 gaitenī K');
});

test('v29 slaloms: C – rietumos, B – austrumos, A – rietumos no deguna; zīmes un konusi brīvās vietās, ne uz trases', () => {
  const { physics } = world();
  const [c, b, a] = RACE.checkpoints;
  const noseX = (id) => ac(id).nose[0];
  assert.ok(c.x + c.r < noseX('C') && Math.abs(c.z - ac('C').nose[1]) < 1, 'C – deguna rietumu pusē');
  assert.ok(b.x - b.r > noseX('B') + 1 && Math.abs(b.z - ac('B').nose[1]) < 1, 'B – deguna austrumu pusē');
  assert.ok(a.x + a.r < noseX('A') && Math.abs(a.z - ac('A').nose[1]) < 1, 'A – deguna rietumu pusē');
  // A fizelāža ir siena (z 22,5…27,5 no x 23 līdz astes dokam) – A var apbraukt tikai deguna pusē
  for (let x = 24; x < 60; x += 2) assert.ok(physics.blocked(x, 25, 0, 0.3, 2.0), `A fizelāža x ${x}`);
  const tr = new Track(RACE.path, RACE.checkpoints, { tight: RACE.tight });
  for (const sl of RACE.slalom) {
    for (const [x, z] of [...sl.cones, [sl.sign.x, sl.sign.z]]) {
      assert.ok(!physics.blocked(x, z, 0, 0.25, 1.5), `${sl.aircraft} marķieris (${x}; ${z}) brīvs`);
      assert.ok(tr.project(x, z).d > 1.2, `${sl.aircraft} marķieris (${x}; ${z}) nav uz braukšanas līnijas`);
    }
  }
  for (const ta of RACE.turnarounds) for (const [x, z] of [ta.pivot, ...ta.divider]) assert.ok(!physics.blocked(x, z, 0, 0.2, 1.5), `${ta.room} konuss (${x}; ${z})`);
});

test('v29 kontrolpunkti: izlaižot lidmašīnu vai telpu, nākamie netiek ieskaitīti; finišs tikai pēc visiem', () => {
  const C = RACE.checkpoints;
  // izlaiž B (CP2): A un tālākie neieskaitās
  let p = new RiderProgress(C);
  p.check(C[0].x, C[0].z, 1);
  for (let i = 2; i < C.length; i++) assert.equal(p.check(C[i].x, C[i].z, 2), null, `CP${i + 1} pēc izlaista B`);
  assert.equal(p.next, 1);
  // izlaiž SMW office (CP5): gaitenis, Bay 1, Bay 2, finišs neieskaitās
  p = new RiderProgress(C);
  for (let i = 0; i < 4; i++) p.check(C[i].x, C[i].z, i);
  for (let i = 5; i < C.length; i++) assert.equal(p.check(C[i].x, C[i].z, 9), null, `CP${i + 1} pēc izlaistas SMW`);
  // izlaiž Bay 1 (CP7)
  p = new RiderProgress(C);
  for (let i = 0; i < 6; i++) p.check(C[i].x, C[i].z, i);
  assert.equal(p.check(C[7].x, C[7].z, 9), null);
  assert.equal(p.check(C[8].x, C[8].z, 9), null);
  assert.ok(!p.finished);
  for (let i = 6; i < C.length; i++) p.check(C[i].x, C[i].z, 10 + i);
  assert.ok(p.finished && p.finishTime === 18);
  // kontrolpunktu zonas nepārklājas (nevar ieskaitīt divus vienā vietā)
  for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) assert.ok(Math.hypot(C[i].x - C[j].x, C[i].z - C[j].z) > C[i].r + C[j].r, `CP${i + 1}/${j + 1}`);
});

test('v29 NPC profili: atšķirīgi stili; laiki izkliedēti; katram profilam sava stiprā vieta trasē', () => {
  const styles = RACE.riders.map((r) => r.style);
  assert.deepEqual([...new Set(styles)].sort(), ['corners', 'launch', 'steady', 'straights']);
  const by = Object.fromEntries(RACE.riders.map((r) => [r.style, r]));
  assert.ok(by.launch.accel >= Math.max(...RACE.riders.map((r) => r.accel)), 'launch – lielākais paātrinājums');
  assert.ok(by.corners.grip >= Math.max(...RACE.riders.map((r) => r.grip)), 'corners – labākā stūrēšana');
  assert.ok(by.straights.top >= Math.max(...RACE.riders.map((r) => r.top)), 'straights – lielākais ātrums');
  assert.equal(by.steady.jitter, 0, 'steady – vienmērīgs');
  const runs = [1, 2, 3, 4, 5, 6].map((seed) => simNpcs(seed));
  const mean = (style, f) => runs.reduce((a, r) => a + f(Object.values(r).find((v) => v.style === style)), 0) / runs.length;
  const T = Object.fromEntries(styles.map((st) => [st, mean(st, (v) => v.time)]));
  for (const r of runs) for (const v of Object.values(r)) assert.ok(v.time > 35 && v.time < 70 && v.splits.length === RACE.checkpoints.length);
  assert.ok(Math.max(...Object.values(T)) - Math.min(...Object.values(T)) > 0.8, `izkliede ${JSON.stringify(T)}`);
  // steady – vienādi laiki visās sacīkstēs; pārējiem – atšķiras
  const steadyTimes = runs.map((r) => Object.values(r).find((v) => v.style === 'steady').time);
  assert.ok(Math.max(...steadyTimes) - Math.min(...steadyTimes) < 1e-6);
  const launchTimes = runs.map((r) => Object.values(r).find((v) => v.style === 'launch').time);
  assert.ok(Math.max(...launchTimes) - Math.min(...launchTimes) > 0.2);
  // stiprās vietas: launch – pirmais pie CP1; straights – pirmais pie CP4 (garie posmi); corners – ātrākais telpās (CP4 → finišs)
  const split = (style, i) => mean(style, (v) => v.splits[i]);
  const first = (i) => styles.slice().sort((a, b) => split(a, i) - split(b, i))[0];
  assert.equal(first(0), 'launch');
  assert.equal(first(3), 'straights');
  const roomsPart = (st) => split(st, 8) - split(st, 3);
  assert.equal(styles.slice().sort((a, b) => roomsPart(a) - roomsPart(b))[0], 'corners');
  assert.equal(styles.slice().sort((a, b) => roomsPart(b) - roomsPart(a))[0], 'straights', 'straights – lēnākais telpās');
});

test('v29 līdzsvars: tīrs brauciens (labais braucējs ar īsto fiziku) uzvar; sadursme vai nokavēts pagrieziens parasti maksā 1. vietu', () => {
  const tr = makeTrack();
  const clean = simPlayer();
  assert.ok(clean.time && clean.hits === 0, JSON.stringify(clean));
  const seeds = [1, 2, 3, 4, 5, 6, 7, 8];
  const best = seeds.map((s) => Math.min(...Object.values(simNpcs(s)).map((v) => v.time)));
  assert.ok(best.every((b) => clean.time < b), `tīrs ${clean.time} vs NPC ${best.map((b) => b.toFixed(2))}`);
  const mistakes = [
    [{ at: 120, kind: 'crash' }],
    [{ at: tr.cpS[5] + 14, kind: 'miss', secs: 0.9 }],
    [{ at: tr.cpS[1] - 6, kind: 'miss', secs: 1.0 }],
    [{ at: tr.cpS[3] + 12, kind: 'miss', secs: 0.7 }],
  ].map((m) => simPlayer({ mistakes: m }));
  let lost = 0;
  let total = 0;
  for (const m of mistakes) for (const b of best) { total++; if (!m.time || m.time > b) lost++; }
  assert.ok(lost / total >= 0.75, `ar kļūdu zaudē 1. vietu ${lost}/${total}`);
});

test('v29 vienīgās durvis: NPC pagaida (hold) bez „iestrēgšanas” atgriešanas; durvju vadotne nolīmeņo roklu', () => {
  const tr = new Track(RACE.path, RACE.checkpoints, { tight: RACE.tight, curveWindow: RACE.curveWindow });
  const r = new NpcRider(tr, RACE.riders[0], { rng: () => 0.5 });
  for (let i = 0; i < 300; i++) r.step(1 / 30, { time: i / 30 });
  for (let i = 0; i < 120; i++) r.step(1 / 30, { time: 10, isBlocked: () => 'hold' });
  assert.equal(r.recoveries.length, 0, 'gaidīšana nav iestrēgšana');
  assert.ok(r.holding && r.holdT > 3.5);
  // šaurajās vietās sānu nobīde ierobežota (SMW durvis)
  const sDoor = tr.project(12.0, -16.0, tr.cpS[3], tr.cpS[4]).s;
  r.extraOff = 0;
  assert.ok(Math.abs(r.offsetAt(sDoor)) <= 0.05 + 1e-9, `nobīde durvīs ${r.offsetAt(sDoor)}`);
  const g = RACE.singleDoors[0].guide;
  const p = doorGuide({ x: 12.3, z: -15.85, angle: -Math.PI / 2 + 0.2 }, g, 0.1);
  assert.ok(p && Math.abs(p.z + 16) < 0.15 && Math.abs(p.angle + Math.PI / 2) < 0.2, JSON.stringify(p));
  assert.equal(doorGuide({ x: 12.3, z: -15.85, angle: 0 }, g, 0.1), null, 'šķērsām – nevada');
  assert.equal(doorGuide({ x: 20, z: -15.85, angle: -Math.PI / 2 }, g, 0.1), null, 'ārpus zonas');
});

test('v29 teksti: kontrolpunktu norādes trijās valodās', () => {
  for (const c of RACE.checkpoints) for (const l of ['en', 'lv', 'et']) assert.ok(locales[l][`ui.race.cp.${c.key}`], `${l}: ui.race.cp.${c.key}`);
  assert.match(locales.en['ui.race.cp.bEast'], /east/);
});

// ------------------------------------------------------------------ minikvests
test('v29 bērnu profili: 7 dažādi (Amy pirmais – nemainīts), garāki pirmie skrējieni, kūleņi nesakrīt', () => {
  const P = SCHOOL_VISIT.kidProfiles;
  assert.equal(P.length, SCHOOL_VISIT.kids);
  assert.equal(P[0], null, 'pirmo noķer Amy – vecā uzvedība');
  const kids = P.slice(1);
  assert.equal(kids.length, 7);
  assert.equal(new Set(kids.map((k) => k.style)).size, 7);
  assert.ok(new Set(kids.map((k) => k.speed)).size >= 6, 'ātrumi atšķiras');
  assert.ok(new Set(kids.map((k) => k.rest.join())).size === 7, 'atpūtas laiki atšķiras');
  // garāki pirmie skrējieni nekā v24 (≤ 1,6 s, ≤ 16 m)
  for (const k of kids) {
    assert.ok(k.first >= 1.6 && k.firstRange[1] >= 12, k.style);
    assert.ok(k.first * k.speed > 1.6 * 10.2, `${k.style}: pirmais skrējiens ${k.first * k.speed} m`);
  }
  // pirmie kūleņi izkliedēti: ne vairāk kā 2 bērni vienā 0,5 s logā; kopā ≥ 1,5 s
  const firsts = kids.map((k) => k.first).sort((a, b) => a - b);
  for (let i = 0; i + 2 < firsts.length; i++) assert.ok(firsts[i + 2] - firsts[i] > 0.5, `kūleņi ${firsts}`);
  assert.ok(firsts[firsts.length - 1] - firsts[0] >= 1.5);
  // daži skrien tālu (taisni), citi ātrāk maina virzienu
  assert.ok(kids.filter((k) => k.turnEvery == null && k.range[1] >= 20).length >= 2);
  assert.ok(kids.filter((k) => k.turnEvery != null && k.turnEvery <= 0.6).length >= 2);
  // spēlētājs (8,25 m/s) var panākt: vidējais ātrums cikla laikā (sprints + kūlenis + atpūta) < spēlētāja skriešana
  for (const k of kids) {
    const sprint = (k.sprint[0] + k.sprint[1]) / 2;
    const cycle = sprint + SCHOOL_VISIT.tumbleSeconds + (k.rest[0] + k.rest[1]) / 2;
    assert.ok((k.speed * sprint) / cycle < 8.25 * 0.75, `${k.style}: vid. ${((k.speed * sprint) / cycle).toFixed(2)} m/s`);
  }
});

test('v29 skrējiena zona: zāles grīda, bez kāpnēm, žogiem, slēgtām telpām; ieeja no 20E zonā; gaidīšanas zona ārpusē', () => {
  const { physics } = world();
  const Z = SCHOOL_VISIT.playZone;
  const H = H04.hall;
  const inNoGo = (x, z, m = 0) => SCHOOL_VISIT.noGo.some((r) => x > r.x[0] - m && x < r.x[1] + m && z > r.z[0] - m && z < r.z[1] + m);
  // visas kāpnes, kas skar zonu, ir noGo
  for (const s of H04.stairs) {
    if (s.y0 > 0.1) continue;
    const cx = Math.max(s.x[0], Math.min(Z.x, s.x[1]));
    const cz = Math.max(s.z[0], Math.min(Z.z, s.z[1]));
    if (Math.hypot(cx - Z.x, cz - Z.z) > Z.r) continue;
    assert.ok(inNoGo(s.x[0], s.z[0], -0.01) && inNoGo(s.x[1], s.z[1], -0.01), `kāpnes ${s.id} noGo`);
  }
  // zona galvenokārt zālē; gaidīšanas zona ārpus tās; ieeja no 20E (x 66, z 109) – zonā
  const P = SCHOOL_VISIT.pen;
  assert.ok(Math.hypot((P.x[0] + P.x[1]) / 2 - Z.x, (P.z[0] + P.z[1]) / 2 - Z.z) > Z.r);
  assert.ok(Math.hypot(66 - Z.x, 109 - Z.z) < Z.r);
  // brīvās grīdas laukums zonā (zāle, y 0, ne noGo, brīvs 0,55 m) ≥ 900 m² – vietas garākiem skrējieniem
  let free = 0;
  for (let x = Z.x - Z.r; x <= Z.x + Z.r; x += 1) for (let z = Z.z - Z.r; z <= Z.z + Z.r; z += 1) {
    if (Math.hypot(x - Z.x, z - Z.z) > Z.r) continue;
    if (x < H.x[0] + 0.6 || x > H.x[1] - 0.6 || z < H.z[0] + 0.6 || z > H.z[1] - 0.6) continue;
    if (inNoGo(x, z, 0.8) || physics.blocked(x, z, 0, 0.55)) continue;
    if (Math.abs(physics.floorAt(x, z, 0.1)) > 0.02) continue;
    free++;
  }
  assert.ok(free >= 900, `brīvs ${free} m²`);
});
