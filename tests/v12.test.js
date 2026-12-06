// v12: sauna (SR), aizmugurējā galley, mezanīna un biroju datorgaldi ar sēdošiem tēliem, urbju automāts,
// lidmašīnu pacēlāji. Palaišana: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { H04, EQUIPMENT_TYPES, jackPointHeight } from '../src/layout/h04Layout.js';
import { buildWorldModel, aircraftTypeOf, localRect } from '../src/world/model.js';
import { Physics, PLAYER } from '../src/world/physics.js';
import { MovableSystem } from '../src/world/movables.js';
import { bfs } from '../src/world/nav.js';
import { HEADING, rectOverlap, rectDistance } from '../src/world/geom.js';

const en = JSON.parse(fs.readFileSync(new URL('../locales/en.json', import.meta.url), 'utf8'));
const lv = JSON.parse(fs.readFileSync(new URL('../locales/lv.json', import.meta.url), 'utf8'));
const Y = H04.levels.y;
const DT = 1 / 60;
const player = (x, z, feet = 0) => ({ x, z, feet, vy: 0, grounded: true, height: PLAYER.height });
const run = (ph, st, vx, vz, secs) => {
  for (let i = 0; i < secs / DT; i++) ph.step(st, vx, vz, DT, false);
  return st;
};
/** Iet taisni uz punktu (x, z) ar ātrumu 1,5 m/s. */
const walkTo = (ph, st, x, z, speed = 1.5) => {
  const d = Math.hypot(x - st.x, z - st.z);
  if (d < 1e-3) return st;
  return run(ph, st, ((x - st.x) / d) * speed, ((z - st.z) / d) * speed, d / speed);
};
const room = (level, id) => H04.rooms.find((r) => r.level === level && r.id === id);
const inside = (rc, r) => rc.x0 >= r.x[0] && rc.x1 <= r.x[1] && rc.z0 >= r.z[0] && rc.z1 <= r.z[1];
const eqById = (model, id) => model.equipment.find((e) => e.id === id);

// Viena plūdu meklēšana (BFS) no sākuma punkta pa visu ēku – abos stāvos, ar spēlētāja fiziku un rādiusu.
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
/** Vai punkts (x, z) līmenī ir sasniedzams no sākuma (BFS mezgls ≤ tol attālumā). */
function reachable(x, z, feet, tol = 0.3) {
  const { nodes } = reach();
  for (let i = 0; i < nodes.x.length; i++) {
    if (Math.abs(nodes.feet[i] - feet) < 0.05 && Math.hypot(nodes.x[i] - x, nodes.z[i] - z) <= tol) return true;
  }
  return false;
}

// ------------------------------------------------------------------ 1. Sauna
test('sauna (SR, Male lockers zonā): koka lāva un pirts krāsns telpā; ieeja brīva, vidū var apgriezties', () => {
  assert.equal(en['world.room.1.SR'], 'Sauna');
  assert.match(lv['world.room.1.SR'], /^Sauna/);
  assert.equal(en['world.sauna'], 'SAUNA');
  const { model, phys } = reach();
  const sr = room(1, 'SR');
  const door = sr.openings.find((o) => o.kind === 'door');
  assert.ok(door && door.side === 'W', 'durvis no ģērbtuves (LA)');
  const bench = eqById(model, 'SAUNA-BENCH');
  const stove = eqById(model, 'SAUNA-STOVE');
  assert.ok(bench && stove);
  for (const e of [bench, stove]) assert.ok(inside(e.rect, { x: [sr.x[0] + 0.1, sr.x[1] - 0.1], z: [sr.z[0] + 0.1, sr.z[1] - 0.1] }), `${e.id} telpā SR`);
  // durvju priekšā (1,5 m dziļumā, durvju platumā) nav nekā
  const entry = { x0: sr.x[0], x1: sr.x[0] + 1.5, z0: door.at - door.w / 2, z1: door.at + door.w / 2 };
  for (const e of model.equipment.filter((q) => q.level === 1)) assert.ok(!rectOverlap(entry, e.rect), `ieeju aizšķērso ${e.id}`);
  // apgriešanās laukums: aplis (spēlētāja centrs 0,75 m rādiusā → brīvs ~2,1 m diametrā) telpas vidū
  const cx = 81.2;
  const cz = 10.3;
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    assert.ok(!phys.blocked(cx + Math.cos(a) * 0.75, cz + Math.sin(a) * 0.75, Y[1]), 'brīvs apgriešanās laukums');
  }
  // no ģērbtuves (pārģērbšanās vieta pie skapīšiem) caur durvīm līdz saunas vidum un pie lāvas / krāsns
  assert.ok(reachable(cx, cz, Y[1]), 'saunas vidus sasniedzams');
  assert.ok(reachable(82.7, 16.6, Y[1]), 'skapīši sasniedzami');
  assert.ok(reachable(81.9, bench.rect.z1 + 0.45, Y[1]), 'pie lāvas');
  assert.ok(reachable(stove.rect.x0 - 0.5, 12.15, Y[1]), 'pie krāsns');
});

// ------------------------------------------------------------------ 2. Aizmugurējā galley
test('galley: aiz L2/R2 durvīm pie aft pressure bulkhead, L2/R2 vietā, šķērseja un eja uz salonu brīvas', () => {
  for (const ac of H04.aircraft) {
    const T = aircraftTypeOf(H04, ac);
    const g = T.parts.find((p) => p.galley);
    assert.ok(g && g.collide && g.cabin, `${ac.id}: galley`);
    const L2 = T.doors.find((d) => d.id === 'L2');
    const R2 = T.doors.find((d) => d.id === 'R2');
    // durvis nav pārvietotas (A320 u 30…31; A321 – pagarinājuma nobīde)
    const shift = T.plug || 0;
    assert.deepEqual(L2.u, [30 + shift, 31 + shift]);
    assert.deepEqual(R2.u, [30 + shift, 31 + shift]);
    assert.ok(g.u[0] >= L2.u[1] + 0.04, `${ac.id}: galley aiz durvīm (u ${g.u[0]})`);
    assert.ok(Math.abs(g.u[1] - T.cabin.u[1]) < 1e-6, `${ac.id}: pie aizmugurējās starpsienas`);
    assert.ok(g.v[0] >= T.cabin.v[0] - 1e-6 && g.v[1] <= T.cabin.v[1] + 1e-6, `${ac.id}: salona platumā`);
    const seatsEnd = Math.max(...T.parts.filter((p) => p.id.startsWith('seats')).map((p) => p.u[1]));
    assert.ok(g.u[0] - seatsEnd >= 2.0, `${ac.id}: ${(g.u[0] - seatsEnd).toFixed(2)} m brīva eja starp sēdekļiem un galley`);
  }
  const src = fs.readFileSync(new URL('../src/render/aircraft.js', import.meta.url), 'utf8');
  assert.ok(src.includes('function aftGalley') && src.includes('ratiņu niša'), 'galley modelis: darba virsma, skapīši, ratiņu niša');
});

for (const acId of ['A', 'B', 'C']) {
  test(`${acId}: pa L2 un R2 durvīm var ieiet salonā un iziet; šķērsot no L2 uz R2; aizmugurē līdz salona ejai`, () => {
    const model = buildWorldModel(H04);
    const phys = new Physics(model);
    const ac = H04.aircraft.find((a) => a.id === acId);
    const T = aircraftTypeOf(H04, ac);
    const d = HEADING[ac.heading];
    const l = [-d[1], d[0]];
    const W = (u, v) => [ac.nose[0] + d[0] * u + l[0] * v, ac.nose[1] + d[1] * u + l[1] * v];
    const local = (st) => ({ u: (st.x - ac.nose[0]) * d[0] + (st.z - ac.nose[1]) * d[1], v: (st.x - ac.nose[0]) * l[0] + (st.z - ac.nose[1]) * l[1] });
    const floor = T.cabin.floorY + (ac.lift || 0); // v21: C pacelta
    const doors = model.aircraft.find((a) => a.id === acId).doors;
    for (const id of ['L2', 'R2']) doors.find((q) => q.door === id).entry.active = false; // atvērtas (pielikta platforma)
    const uDoor = (T.doors.find((q) => q.id === 'L2').u[0] + T.doors.find((q) => q.id === 'L2').u[1]) / 2;
    const outV = T.cabin.wallV[1] + 0.2; // uz sliekšņa ārpusē (sliekšņa josla 0,4 m)
    for (const [inDoor, outDoor] of [['L2', 'R2'], ['R2', 'L2']]) {
      const sIn = T.doors.find((q) => q.id === inDoor).side;
      const sOut = T.doors.find((q) => q.id === outDoor).side;
      const st = player(...W(uDoor, sIn * outV), floor);
      assert.ok(!phys.blocked(st.x, st.z, floor), `${inDoor}: sākums uz sliekšņa`);
      // ieeja salonā līdz ass līnijai
      walkTo(phys, st, ...W(uDoor, 0));
      let p = local(st);
      assert.ok(Math.abs(p.v) < 0.15 && Math.abs(p.u - uDoor) < 0.15 && Math.abs(st.feet - floor) < 0.01, `${inDoor}: iekšā (u ${p.u.toFixed(2)}, v ${p.v.toFixed(2)}, y ${st.feet})`);
      // uz salonu: sēdekļu eja u 25 (A320) – un atpakaļ
      const uAisle = 25 + (T.plug || 0);
      walkTo(phys, st, ...W(uAisle, 0));
      p = local(st);
      assert.ok(Math.abs(p.u - uAisle) < 0.2 && Math.abs(st.feet - floor) < 0.01, `${inDoor}: līdz salona ejai (u ${p.u.toFixed(2)})`);
      walkTo(phys, st, ...W(uDoor, 0));
      // iziešana pa otrām durvīm uz sliekšņa
      walkTo(phys, st, ...W(uDoor, sOut * outV));
      p = local(st);
      assert.ok(p.v * sOut > T.cabin.wallV[1] + 0.05 && Math.abs(st.feet - floor) < 0.01, `ārā pa ${outDoor} (v ${p.v.toFixed(2)})`);
      // un atpakaļ iekšā pa tām pašām durvīm
      walkTo(phys, st, ...W(uDoor, 0));
      assert.ok(Math.abs(local(st).v) < 0.15, `${outDoor}: atpakaļ iekšā`);
      walkTo(phys, st, ...W(uDoor, sIn * outV));
      assert.ok(local(st).v * sIn > T.cabin.wallV[1] + 0.05, `ārā pa ${inDoor}`);
    }
  });
}

// ------------------------------------------------------------------ 3. Mezanīns un biroji
test('mezanīna stūros datorgaldi (pie diviem sēž mehāniķi), netraucē kāpnēm un ejai; galdi sasniedzami', () => {
  const { model } = reach();
  const g = H04.gallery;
  const desks = model.equipment.filter((e) => e.level === 1 && e.type === 'desk' && e.zone === 'galerija');
  assert.equal(desks.length, 4);
  const corners = new Set(desks.map((e) => `${e.x < (g.x[0] + g.x[1]) / 2 ? 'W' : 'E'}${e.z < 55 ? 'N' : 'S'}`));
  assert.equal(corners.size, 4, 'visi četri stūri');
  for (const e of desks) assert.ok(e.rect.z0 < g.z[0] + 2 || e.rect.z1 > g.z[1] - 2, `${e.id} stūrī`);
  const mech = desks.filter((e) => e.seated?.role === 'mechanic');
  assert.ok(mech.length >= 1 && mech.every((e) => e.seated.vest != null && e.npc?.id), 'sēdošs mehāniķis darba formā (veste) ar stabilu id');
  const k4 = H04.keepClear.find((k) => k.id === 'K4-galerija');
  for (const e of desks) {
    assert.ok(!rectOverlap(e.rect, { x0: k4.x[0], x1: k4.x[1], z0: k4.z[0], z1: k4.z[1] }), `${e.id} ārpus galerijas ejas`);
    for (const s of H04.stairs) {
      const hole = { x0: s.x[0] - 0.2, x1: s.x[1] + 0.2, z0: s.z[0] - 1.6, z1: s.z[1] + 1.6 };
      if ((s.y1 === Y[1] || s.y0 === Y[1]) && rectOverlap(e.rect, hole)) assert.fail(`${e.id} pie kāpnēm ${s.id}`);
    }
    // vieta krēsla pusē sasniedzama (no zāles pa kāpnēm)
    const front = e.rot === 180 ? e.rect.z0 - 0.45 : e.rect.z1 + 0.45;
    assert.ok(reachable(e.x, front, Y[1]), `${e.id}: sasniedzams`);
  }
  // galerijas eja visā garumā vēl izstaigājama
  assert.ok(reachable(66.25, 1.0, Y[1]) && reachable(66.25, 109.0, Y[1]), 'galerijas gali sasniedzami');
});

test('Bay 1 un Bay 2 office: pie datora sēž zolīdi ģērbts Checkrunner (stabils id), galdi sasniedzami', () => {
  const { model } = reach();
  const crs = model.equipment.filter((e) => e.seated?.role === 'checkrunner');
  assert.equal(crs.length, 2);
  const byRoom = {};
  for (const e of crs) {
    const r = H04.rooms.find((q) => q.level === 0 && e.x > q.x[0] && e.x < q.x[1] && e.z > q.z[0] && e.z < q.z[1]);
    byRoom[r.id] = e;
    assert.equal(e.type, 'desk');
    assert.ok(e.seated.tie != null && e.seated.collar != null && e.seated.vest === null && e.seated.hat === null, 'uzvalks ar kaklasaiti');
    assert.ok(/^CR-BAY[12]$/.test(e.npc?.id));
    // v14: galds ar muguru pret sienu – pieeja no monitora (telpas) puses
    const a = (e.rot * Math.PI) / 180;
    const fx = e.x - Math.sin(a) * (e.d / 2 + 0.45); const fz = e.z - Math.cos(a) * (e.d / 2 + 0.45);
    assert.ok(reachable(fx, fz, 0), `${e.id}: sasniedzams no telpas puses`);
  }
  assert.ok(byRoom['33'] && byRoom['15'], 'Bay 1 office (33) un Bay 2 office (15)');
  assert.equal(en['world.room.0.33'], 'Bay 1 office');
  assert.equal(en['world.room.0.15'], 'Bay 2 office');
  const src = fs.readFileSync(new URL('../src/render/props.js', import.meta.url), 'utf8');
  assert.ok(src.includes('function seatedPerson') && src.includes('look.tie'), 'izmanto esošo sēdēšanas pozu (seatedPerson)');
});

// ------------------------------------------------------------------ 4. Urbju automāts
// v18: automāts pārcelts pie 24. telpas AUSTRUMU sienas (eja P1 starp zāli un gaiteni K) – lietotāja vieta x 12,4, z −5
test('urbju automāts "DRILL BITS" pie Sheetmetal workshop austrumu sienas (x ≈ 12,4, z ≈ −5), durvis brīvas, stabils id', () => {
  const { model } = reach();
  const vm = eqById(model, 'VM-DRILL');
  assert.ok(vm && vm.type === 'drillVending' && vm.level === 0 && vm.interact === 'drillBitsVending');
  assert.equal(en[vm.labelKey], 'DRILL BITS');
  assert.equal(lv[vm.labelKey], 'DRILL BITS');
  const r24 = room(0, '24');
  assert.ok(vm.rect.x0 >= r24.x[1] + 0.1 - 1e-6 && vm.rect.x0 < r24.x[1] + 0.2, 'pie 24. telpas austrumu sienas (ārpusē)');
  assert.ok(Math.abs(vm.x - 12.4) < 0.2 && Math.abs(vm.z + 5) < 0.05, `vieta (${vm.x}, ${vm.z})`);
  assert.equal(vm.rot, 90, 'priekša uz austrumiem');
  for (const d of r24.openings.filter((o) => o.kind === 'door' && o.side === 'E')) {
    assert.ok(rectDistance(vm.rect, { x0: 11, x1: 13.3, z0: d.at - d.w / 2, z1: d.at + d.w / 2 }) >= 0.5, `durvis E @ ${d.at} brīvas`);
  }
  assert.ok(reachable(vm.rect.x1 + 0.45, vm.z, 0), 'automāta priekša sasniedzama');
});

// ------------------------------------------------------------------ 5. Lidmašīnu pacēlāji
test('pacēlāji: pa 4 pie A un C (deguns, abi spārni, aste), viens modelis, augstums līdz atbalsta punktam', () => {
  const { model } = reach();
  const T = EQUIPMENT_TYPES.aircraftJack;
  for (const acId of ['A', 'C']) {
    const jacks = model.equipment.filter((e) => e.type === 'aircraftJack' && e.aircraft === acId);
    assert.deepEqual(jacks.map((j) => j.jackPoint).sort(), ['nose', 'tail', 'wing', 'wing']);
    const ac = model.aircraft.find((a) => a.id === acId);
    const type = aircraftTypeOf(H04, ac);
    for (const j of jacks) {
      const u = j.x - ac.nose[0];
      const v = j.z - ac.nose[1];
      assert.ok(Math.abs(j.h - (jackPointHeight(type, j.jackPoint, u, v) + (ac.lift || 0))) < 1e-6, `${j.id}: augstums (+ lift ${ac.lift || 0})`);
      assert.ok(j.h >= T.minH && j.h <= T.maxH, `${j.id}: ${j.h} m regulēšanas robežās`);
      // virs pacēlāja centra ir lidmašīnas daļa (spārns vai fizelāža) – tas tiešām balsta lidmašīnu
      const above = ac.parts.filter((p) => j.x > p.x0 && j.x < p.x1 && j.z > p.z0 && j.z < p.z1);
      // v17: zem astes – astes konusa posmi (tailCone*), citur – fizelāžas apakšdaļa
      const want = j.jackPoint === 'wing' ? (p) => p.id.startsWith('wing') : (p) => p.id === 'fuselageLower' || p.id.startsWith('tailCone');
      assert.ok(above.some(want), `${j.id}: zem ${j.jackPoint}`);
    }
  }
  const src = fs.readFileSync(new URL('../src/render/props.js', import.meta.url), 'utf8');
  assert.ok(src.includes('function aircraftJack') && src.includes('userData.setHeight'), 'viens modelis ar pielāgojamu augstumu');
  assert.ok(src.includes('apakšējais trīsstūris'), 'trīsstūrveida balstu rāmis');
});

test('pacēlāji neaizšķērso spārnu dokus, pasažieru durvis un platformu maršrutus; platformas un doki sasniedzami', () => {
  const { model, phys } = reach();
  const jacks = model.equipment.filter((e) => e.type === 'aircraftJack');
  assert.equal(jacks.length, 8);
  // spārnu doki: ≥ 1,2 m
  for (const s of model.structures) for (const j of jacks) assert.ok(rectDistance(s.rect, j.rect) >= 1.2 - 1e-6, `${j.id} ↔ ${s.id}`);
  // pasažieru durvis: josla 4 m uz āru no durvīm (durvju platums + 1 m katrā pusē) brīva
  for (const ac of model.aircraft) {
    for (const d of ac.doors) {
      const pts = [];
      for (const a of [-(d.width / 2 + 1), d.width / 2 + 1]) for (const o of [0, 4]) pts.push([d.x + d.ux * a + d.nx * o, d.z + d.uz * a + d.nz * o]);
      const lane = { x0: Math.min(...pts.map((p) => p[0])), x1: Math.max(...pts.map((p) => p[0])), z0: Math.min(...pts.map((p) => p[1])), z1: Math.max(...pts.map((p) => p[1])) };
      for (const j of jacks) assert.ok(!rectOverlap(lane, j.rect), `${j.id} aizšķērso ${d.id} durvis`);
    }
  }
  // platformu maršruti: durvju / smagā / dzinēju platforma stumjas taisni uz lidmašīnu (gar z) – josla līdz fizelāžai
  // (dzinējam) ar 0,3 m rezervi un satveršanas vietām; spārnu platformas – sākuma vieta + 1 m
  const mv = new MovableSystem(phys, H04);
  for (const m of model.movables.filter((q) => q.level === 0 && ['A', 'C'].includes(q.zone))) {
    const ac = model.aircraft.find((a) => a.id === m.zone);
    const axisZ = ac.nose[1];
    const stopV = m.type === 'enginePlatform' ? 6.9 : 1.98;
    let lane;
    if (m.type === 'wingPlatform') lane = { x0: m.rect.x0 - 1, x1: m.rect.x1 + 1, z0: m.rect.z0 - 1, z1: m.rect.z1 + 1 };
    else {
      const zEnd = m.z < axisZ ? axisZ - stopV : axisZ + stopV;
      lane = { x0: m.rect.x0 - 0.3, x1: m.rect.x1 + 0.3, z0: Math.min(m.rect.z0, zEnd), z1: Math.max(m.rect.z1, zEnd) };
    }
    for (const j of jacks) assert.ok(!rectOverlap(lane, j.rect), `${j.id} aizšķērso ${m.id} maršrutu`);
    // satveršanas vietas (kur stāv stūmēji) – brīvas un sasniedzamas
    const item = mv.byId.get(m.id);
    for (let gi = 0; gi < item.grips.length; gi++) {
      const p = mv.gripWorld(item, gi);
      for (const j of jacks) assert.ok(rectDistance(j.rect, { x0: p.x, x1: p.x, z0: p.z, z1: p.z }) >= PLAYER.radius + 0.1, `${j.id} pie ${m.id} roktura`);
      assert.ok(reachable(p.x, p.z, 0, 0.45), `${m.id} rokturis ${gi} sasniedzams`);
    }
  }
  // spārnu doku kāpņu apakša sasniedzama (kāpnes aizmugurē, austrumos)
  for (const s of model.structures) {
    const foot = localRect(s, [0, 0], [-s.d / 2 - 0.5, -s.d / 2 - 0.5]);
    assert.ok(reachable(foot.x0, foot.z0, 0, 0.4), `${s.id}: kāpnes sasniedzamas`);
  }
  // pacēlāji ir šķēršļi (nevar iziet cauri), bet ap tiem var apiet
  // (deguna / astes pacēlājs ir zem fizelāžas, kur stāvus nevar nostāties – tos apskata no fizelāžas sāniem)
  for (const j of jacks) {
    assert.ok(phys.blocked(j.x, j.z, 0), `${j.id}: sadursme`);
    const ac = model.aircraft.find((a) => a.id === j.aircraft);
    const around = j.jackPoint === 'wing'
      ? [[j.rect.x0 - 0.5, j.z], [j.rect.x1 + 0.5, j.z], [j.x, j.rect.z0 - 0.5], [j.x, j.rect.z1 + 0.5]]
      : [[j.x, ac.nose[1] - 2.6], [j.x, ac.nose[1] + 2.6]];
    assert.ok(around.filter(([x, z]) => reachable(x, z, 0, 0.4)).length >= 2, `${j.id}: apejams / apskatāms`);
  }
});
