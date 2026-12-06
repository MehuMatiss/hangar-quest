// v11: iestrēgšana pēc lēcieniem, telpu iekārta un uzraksti, drošības aprīkojums, dzinēju platformas,
// spārnu doki, pacelti astes doki, pagarinātas lidmašīnas ar durvju ailām. Palaišana: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { H04, TAIL_DOCK_LEVELS } from '../src/layout/h04Layout.js';
import { buildWorldModel, safetyTarget, aircraftTypeOf } from '../src/world/model.js';
import { Physics, PLAYER } from '../src/world/physics.js';
import { MovableSystem } from '../src/world/movables.js';
import { bfs, navBounds } from '../src/world/nav.js';
import { toLocal } from '../src/world/obb.js';

const fresh = () => {
  const model = buildWorldModel(H04);
  const physics = new Physics(model);
  const mv = new MovableSystem(physics, H04);
  return { model, physics, mv, doors: model.aircraft.flatMap((a) => a.doors) };
};
const DT = 1 / 60;
const player = (x, z, feet = 0) => ({ x, z, feet, vy: 0, grounded: true, height: PLAYER.height });
const run = (ph, st, vx, vz, secs, jumpAtStart = false) => {
  for (let i = 0; i < secs / DT; i++) ph.step(st, vx, vz, DT, jumpAtStart && i === 0);
  return st;
};
const overlapping = (ph, st) => ph.blocked(st.x, st.z, st.feet, PLAYER.radius, PLAYER.height);
/** Vai no vietas var aiziet ≥ 0,5 m kaut vienā no 16 virzieniem. */
const canLeave = (ph, st) => {
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    const s = { ...st };
    run(ph, s, Math.sin(a) * PLAYER.walk, Math.cos(a) * PLAYER.walk, 0.5);
    if (Math.hypot(s.x - st.x, s.z - st.z) > 0.5) return true;
  }
  return false;
};
const inRoom = (L, level, id, x, z) => {
  const r = L.rooms.find((q) => q.level === level && q.id === id);
  return x > r.x[0] && x < r.x[1] && z > r.z[0] && z < r.z[1];
};

// ------------------------------------------------------------------ 1. iestrēgšana
test('lēciens blakus margai (taisni un slīpi): nepaliek margā, uzreiz var aiziet', () => {
  const { physics } = fresh();
  // galerijas malas marga x 61 (mezanīns 4,5 m); G2 kāpņu marga x 64
  const cases = [
    { x: 61.47, z: 34.21, feet: 4.5, ang: (9 / 16) * Math.PI * 2, sp: 2 }, // agrāk iestrēga (atkārtots gadījums)
    { x: 61.47, z: 2.07, feet: 4.5, ang: (9 / 16) * Math.PI * 2, sp: 2 },
    { x: 64.47, z: 41.47, feet: 4.5, ang: (9 / 16) * Math.PI * 2, sp: 2 },
    { x: 61.6, z: 30, feet: 4.5, ang: -Math.PI / 2 - 0.5, sp: 7.5 }, // slīpi pret margu, skrienot
    { x: 61.6, z: 30, feet: 4.5, ang: -Math.PI / 2 + 0.3, sp: 4.2 },
  ];
  for (const c of cases) {
    const st = player(c.x, c.z, c.feet);
    for (let i = 0; i < 120; i++) physics.step(st, i < 50 ? Math.sin(c.ang) * c.sp : 0, i < 50 ? Math.cos(c.ang) * c.sp : 0, DT, i === 0);
    assert.ok(st.grounded, 'piezemējies');
    assert.equal(overlapping(physics, st), false, `nav margā (${st.x.toFixed(2)}, ${st.z.toFixed(2)}, ${st.feet})`);
    assert.ok(canLeave(physics, st), 'var uzreiz aiziet');
  }
});

test('lēcieni no mezanīna un pie sienām / šķēršļiem: neviens piezemējums neiestrēgst', () => {
  const { physics, model } = fresh();
  let n = 0;
  const probe = (x, z, feet) => {
    if (Math.abs(physics.floorAt(x, z, feet) - feet) > 0.01 || physics.blocked(x, z, feet)) return;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      for (const sp of [2.0, 7.5]) {
        const st = player(x, z, feet);
        for (let i = 0; i < 110; i++) physics.step(st, i < 45 ? Math.sin(a) * sp : 0, i < 45 ? Math.cos(a) * sp : 0, DT, i === 0);
        if (!st.grounded) continue;
        n++;
        assert.equal(overlapping(physics, st), false, `iestrēga: no (${x.toFixed(2)}, ${z.toFixed(2)}, ${feet}) virz. ${k}, ${sp} m/s → (${st.x.toFixed(2)}, ${st.z.toFixed(2)}, ${st.feet.toFixed(2)})`);
      }
    }
  };
  // mezanīna mala, astes doku izgriezumi, pie austrumu sienas (galerijā)
  for (let z = 1; z < 110; z += 3) for (const x of [61.5, 64.5, 68.3, 70.5]) probe(x, z, 4.5);
  // astes doku līmeņi (lēciens pāri margām / spraugā pie kila)
  for (const d of model.layout.tailDocks) for (const y of d.levels) for (const [x, z] of [[61.7, d.zc - 2.5], [61.7, d.zc + 2.5], [66, d.zc - 2.0], [70.2, d.zc + 3.3]]) probe(x, z, y);
  // zāle pie kolonnām, plauktiem un sienām
  for (const c of model.columns) probe((c.x0 + c.x1) / 2 - 0.55, (c.z0 + c.z1) / 2, 0);
  for (const e of model.equipment.filter((q) => q.level === 0).slice(0, 40)) probe(e.rect.x0 - 0.45, (e.rect.z0 + e.rect.z1) / 2, 0);
  assert.ok(n > 300, `pārbaudīti ${n} piezemējumi`);
});

test('nolaižas uz šķēršļa virsmas (nevis tajā) un var no tās nokāpt; drošības tīkls izbīda no šķēršļa', () => {
  const { physics } = fresh();
  // no astes doka 1. līmeņa uz leju pāri margai – nokrīt uz mezanīna vai kila / fizelāžas virsmas, ne iekšā
  const st = player(61.7, 22.5, TAIL_DOCK_LEVELS[0]);
  run(physics, st, -3, 0, 2.0, true);
  assert.ok(st.grounded && !overlapping(physics, st));
  // tēls ielikts šķērslī (piem., to piestūma) → nākamajā solī izbīdīts
  const s2 = player(61.0, 30, 4.5); // tieši galerijas malas margā
  assert.equal(overlapping(physics, s2), true);
  physics.step(s2, 0, 0, DT);
  assert.equal(overlapping(physics, s2), false, 'izbīdīts no margas');
  assert.ok(Math.hypot(s2.x - 61.0, s2.z - 30) < 0.6);
});

// ------------------------------------------------------------------ 2. telpas un uzraksti
test('1. stāva 16. telpa ir "Facility" abās valodās; nosaukumu rāda grīdas uzraksts, durvju plāksnes un plāni', () => {
  for (const lang of ['en', 'lv']) {
    const j = JSON.parse(fs.readFileSync(new URL(`../locales/${lang}.json`, import.meta.url), 'utf8'));
    assert.equal(j['world.room.0.16'], 'Facility');
    for (const k of ['world.sign.bay1', 'world.sign.bay2', 'world.cockpitDoor', 'world.bondingStation', 'world.extinguisher', 'world.firstAid', 'movable.enginePlatform']) assert.ok(j[k], `${lang}: ${k}`);
  }
  assert.ok(!JSON.stringify(JSON.parse(fs.readFileSync(new URL('../locales/en.json', import.meta.url), 'utf8'))).includes('Component shop'));
});

test('tualete: pisuāri, izlietnes un kabīnes ar podiem; kabīnē var ieiet un iziet', () => {
  const { model, physics } = fresh();
  const L = model.layout;
  const by = (t) => model.equipment.filter((e) => e.type === t);
  for (const t of ['urinals', 'washbasins', 'toiletCubicles']) {
    // v19: 2. stāvā arī tualete 29 (savas kabīnes un izlietnes) – šeit pārbauda 1. stāva WC
    assert.ok(by(t).filter((e) => e.level === 0).length && by(t).filter((e) => e.level === 0).every((e) => inRoom(L, 0, 'WC', e.x, e.z)), `${t} tualetē`);
  }
  const cub = by('toiletCubicles').find((e) => e.level === 0);
  assert.ok(cub.count >= 2);
  // no tualetes vidus iet uz dienvidiem pa vidējās kabīnes durvīm (rot 180 – durvis ziemeļu pusē)
  const st = player(cub.x, 11.6);
  run(physics, st, 0, 1.5, 2.5);
  assert.ok(st.z > cub.rect.z0 + 0.3, `kabīnē (z ${st.z.toFixed(2)})`);
  assert.ok(st.z < cub.rect.z1 - 0.5, 'pods kabīnes aizmugurē aptur');
  run(physics, st, 0, -1.5, 2.5);
  assert.ok(st.z < cub.rect.z0 - 0.3, 'ārā no kabīnes');
  // starpsiena: kabīnēs no sāniem nevar
  const side = player(cub.x + 0.65, 13.3);
  assert.equal(physics.blocked(side.x, side.z, 0), true, 'starpsiena');
});

test('Breakroom: darba virsma ar izlietni un mikroviļņu krāsnīm; Sheetmetal un Avionics iekārta', () => {
  const { model } = fresh();
  const L = model.layout;
  const kc = model.equipment.find((e) => e.type === 'kitchenCounter');
  assert.ok(kc && inRoom(L, 0, '4', kc.x, kc.z));
  const sm = model.equipment.filter((e) => e.zone === '24');
  for (const t of ['smBench', 'sheetRack', 'metalBrake', 'metalShear', 'toolBoard', 'poster']) assert.ok(sm.some((e) => e.type === t), `24: ${t}`);
  assert.ok(sm.filter((e) => e.type === 'smBench').length >= 2);
  const poster = sm.find((e) => e.type === 'poster');
  assert.ok(poster.wall && poster.noCollide && poster.x < 0.3, 'plakāts pie rietumu sienas');
  const av = model.equipment.filter((e) => e.zone === '13');
  const desks = av.filter((e) => e.type === 'desk');
  assert.ok(desks.length >= 4 && desks.every((d) => d.seated), 'datorgaldi ar sēdošiem avioniķiem');
  const r13 = L.rooms.find((r) => r.level === 0 && r.id === '13');
  assert.ok(desks.every((d) => d.rect.z0 < r13.z[0] + 0.2 || d.rect.z1 > r13.z[1] - 0.2), 'gar sānu (ziemeļu/dienvidu) sienām');
  assert.ok(av.filter((e) => e.type === 'wireShelf').length >= 2, 'plaukti ar zemējuma vadiem');
  // v20: ESD stacija – aproces pārbaudes galds (bijusī Bonding Station pie sienas)
  assert.ok(av.some((e) => e.type === 'esdTestTable'), 'ESD aproces pārbaudes galds');
  assert.ok(L.markings.some((m) => m.type === 'hatch' && m.x[0] >= r13.x[0] && m.x[1] <= r13.x[1] && m.z[0] >= r13.z[0]), 'Bonding Station grīdas marķējums');
});

// ------------------------------------------------------------------ 3. drošība
test('ugunsdzēšamie aparāti un aptieciņas: stabili id, pie sienām, brīva grīdas zīme, sasniedzami', () => {
  const { model, physics } = fresh();
  const fe = model.safety.filter((s) => s.kind === 'extinguisher');
  const fa = model.safety.filter((s) => s.kind === 'firstAid');
  assert.ok(fe.length >= 8, `ugunsdzēšamie aparāti: ${fe.length}`);
  assert.ok(fa.length >= 2 && fa.length < fe.length, 'aptieciņas retāk');
  const ids = model.safety.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.every((id) => /^F[EA]-\d\d$/.test(id)));
  assert.ok(fe.some((s) => s.level === 1), 'arī mezanīnā');
  const res = bfs(physics, { x: H04.spawn.x, z: H04.spawn.z, feet: 0 }, null, { bounds: navBounds(H04), collect: true });
  for (const s of model.safety) {
    const t = safetyTarget(H04, s.id);
    assert.ok(t && t.id === s.id && t.level === s.level);
    assert.equal(physics.blocked(t.x, t.z, H04.levels.y[s.level]), false, `${s.id}: pieeja brīva`);
    let ok = false;
    for (let i = 0; i < res.nodes.x.length && !ok; i++) {
      if (Math.abs(res.nodes.feet[i] - H04.levels.y[s.level]) < 0.05 && Math.hypot(res.nodes.x[i] - t.x, res.nodes.z[i] - t.z) <= t.r) ok = true;
    }
    assert.ok(ok, `${s.id}: sasniedzams no sākuma punkta`);
  }
});

// ------------------------------------------------------------------ 4. platformas un doki
test('dzinēju platformas: mazas trīsstūra, uz riteņiem; stumj un atlaiž, apstājas pie lidmašīnas un sienas', () => {
  const { mv, physics } = fresh();
  const pls = mv.items.filter((i) => i.type === 'enginePlatform');
  assert.equal(pls.length, 6);
  assert.ok(pls.every((p) => p.hw * 2 <= 1.5 && p.hd * 2 <= 2.5 && p.cfg.grips.length), 'mazākas par vecajām 4 × 2 m');
  assert.ok(!H04.equipment.some((e) => e.type === 'platform'), 'vecās nekustīgās dzinēju platformas noņemtas');
  // PL-A1: priekša pret A dienvidu dzinēju → stumj līdz dzinējam
  const p = mv.byId.get('PL-A1');
  const g = mv.nearestGrip(...Object.values(mv.gripWorld(p, 0)), p.y);
  assert.ok(mv.grab(g.item, g.gi).ok);
  let r = null;
  for (let i = 0; i < 100; i++) r = mv.drive(0.05, 1, 0, 0, { slow: true });
  assert.equal(r.blocked, 'aircraft', `apstājas pie lidmašīnas (${r.blocked})`);
  assert.equal(mv.collides(p, p), null);
  mv.release();
  assert.equal(mv.held, null, 'atlaista');
  // uz klāja var uzkāpt pa kāpnēm
  const st = player(p.x, p.z + p.hd + 0.6);
  run(physics, st, 0, -1.2, 2.5);
  assert.ok(Math.abs(st.feet - (p.y + p.cfg.deckH)) < 0.02, `uz klāja (${st.feet.toFixed(2)})`);
  // PL-B2 stumj atpakaļ (velk) līdz… pret sienu: ņem ratiņus pie ziemeļu sienas ar platformu – lieto PL-A2 un velk uz ziemeļiem
  const q = mv.byId.get('PL-A2');
  mv.grab(q, 0);
  let last = null;
  for (let i = 0; i < 2000; i++) { last = mv.drive(0.05, -1, 0, 0); if (!last.moved) break; }
  assert.ok(last.blocked, `apstājas (${last.blocked})`);
  assert.equal(mv.collides(q, q), null, 'neieiet sienā / objektā');
  mv.release();
});

test('spārnu doki: zem A un C spārniem, klājs 2 m, galva nesaduras ar spārnu, starp dokiem un platformām brīvas ejas', () => {
  const { model, physics } = fresh();
  const docks = model.structures.filter((s) => s.type === 'wingDock');
  assert.equal(docks.length, 4);
  for (const d of docks) {
    const ac = model.aircraft.find((a) => a.id === d.zone);
    const wing = ac.parts.filter((p) => p.id.startsWith('wing'));
    assert.ok(wing.some((w) => d.rect.x0 < w.x1 && d.rect.x1 > w.x0 && d.rect.z0 < w.z1 && d.rect.z1 > w.z0), `${d.id} zem spārna`);
    // uzkāpj pa kāpnēm (no austrumiem) līdz klāja priekšai
    const st = player(d.x + d.d / 2 + 0.6, d.z);
    run(physics, st, -1.5, 0, (0.6 + d.d - 0.8) / 1.5);
    assert.ok(Math.abs(st.feet - d.deckH) < 0.02, `${d.id}: uz klāja (${st.feet.toFixed(2)})`);
    assert.ok(st.x < d.x, `${d.id}: klāja priekšā zem spārna`);
    const above = wing.filter((w) => st.x >= w.x0 && st.x <= w.x1 && st.z >= w.z0 && st.z <= w.z1);
    assert.ok(above.length && above.every((w) => w.y0 >= st.feet + PLAYER.height), `${d.id}: virs galvas ≥ 0 m līdz spārnam`);
    // brīva eja ap doku: 1,5 m platā joslā aiz kāpnēm nav šķēršļu
    assert.equal(physics.blocked(d.rect.x1 + 1.0, d.z, 0), false, `${d.id}: eja aiz kāpnēm`);
  }
});

test('astes doki pacelti: ≥ 2,9 m brīvs augstums virs mezanīna; kāpnes D1 sasniedzamas no mezanīna; Bay 1 / Bay 2 uzraksti', () => {
  const { physics, model } = fresh();
  assert.ok(TAIL_DOCK_LEVELS[0] - 0.15 - 4.5 >= 2.9);
  for (const d of model.layout.tailDocks) {
    const d1 = model.stairs.find((s) => s.id === `${d.id}-D1`);
    const bottom = d1.dir === '+z' ? { x: (d1.x[0] + d1.x[1]) / 2, z: d1.z[0] - 1.0 } : { x: (d1.x[0] + d1.x[1]) / 2, z: d1.z[1] + 1.0 };
    const res = bfs(physics, { ...bottom, feet: 4.5 }, (x, z, f) => Math.abs(f - d.levels[2]) < 0.05, { bounds: navBounds(H04) });
    assert.ok(res.found, `${d.id}: no mezanīna līdz 3. līmenim`);
  }
  const bay = (k) => model.layout.signs.find((s) => s.key === k);
  assert.ok(Math.abs(bay('world.sign.bay1').s - model.layout.tailDocks.find((d) => d.id === 'TD-A').zc) < 0.01);
  assert.ok(Math.abs(bay('world.sign.bay2').s - model.layout.tailDocks.find((d) => d.id === 'TD-C').zc) < 0.01);
  assert.ok(model.layout.tailDocks[0].zc < model.layout.tailDocks[1].zc, 'Bay 1 – ziemeļos');
  assert.ok(bay('world.sign.bay1').y > TAIL_DOCK_LEVELS[2] + 1.1, 'virs doka');
});

// ------------------------------------------------------------------ 5. lidmašīnas
test('A un C pagarinātas (A321 44,51 m), aste paliek astes dokā, spārni vietā; B – A320', () => {
  const { model } = fresh();
  for (const id of ['A', 'C']) {
    const ac = model.aircraft.find((a) => a.id === id);
    assert.equal(ac.type, 'A321');
    assert.equal(aircraftTypeOf(H04, ac).length, 44.51);
    const tail = Math.max(...ac.parts.map((p) => p.x1));
    assert.ok(Math.abs(tail - 67) < 0.05, `${id} aste x ${tail}`);
    const wing = ac.parts.find((p) => p.id === 'wingR1');
    assert.ok(Math.abs(wing.x0 - 41.48) < 0.05, 'spārns nav pārvietots');
    assert.ok(aircraftTypeOf(H04, ac).cabin.cockpitDoor, 'durvis uz pilotu kabīni');
  }
  assert.equal(model.aircraft.find((a) => a.id === 'B').type, 'A320');
});

// v21: C (Bay 2) pacelta uz pacēlājiem – L1 slieksnis 3,95 m, durvju platforma MP-C1 (klājs 2,9 m) tai vairs nepiestājas (sk. v21)
for (const [acId, platId] of [['A', 'MP-A1']]) {
  test(`${acId}: durvju platforma pie L1 → durvju ailā var ieiet salonā un iziet atpakaļ uz platformas`, () => {
    const { physics, mv, doors } = fresh();
    const p = mv.byId.get(platId);
    mv.grab(p, 0);
    for (let i = 0; i < 400; i++) { const r = mv.drive(0.05, 1, 0, 0, { slow: true }); if (r.touching) break; }
    const d = mv.dockedDoor(p, doors);
    assert.equal(d?.id, `${acId}-L1`);
    mv.release();
    const st = player(p.x, p.z + 2.5);
    run(physics, st, 0, -2, 4);
    assert.ok(Math.abs(st.feet - 2.9) < 0.01, 'uz klāja');
    const zDeck = st.z;
    assert.ok(st.z > d.z, 'aizvērtas durvis – salonā netiek');
    d.entry.active = false; // spēle atver durvis, kad platforma pielikta (main.js updateAircraftDoors)
    const ac = H04.aircraft.find((a) => a.id === acId);
    run(physics, st, 0, -1.5, 0.6);
    run(physics, st, 0, -1.5, Math.max(0, (st.z - ac.nose[1]) / 1.5));
    assert.ok(Math.abs(st.z - ac.nose[1]) < 0.6 && Math.abs(st.feet - 2.9) < 0.01, `salonā (z ${st.z.toFixed(2)})`);
    // salonā uz priekšu: v16 – kabīnes durvis (starpsiena u 3,9) atvērtas, tēls ieiet kabīnē un apstājas aiz krēsliem
    // (centrālā pults līdz u 2,5)
    run(physics, st, -1.5, 0, 3);
    assert.ok(st.x < ac.nose[0] + 3.9 - 0.3 && st.x > ac.nose[0] + 2.5 && Math.abs(st.feet - 2.9) < 0.01, `kabīnē aiz krēsliem (x ${st.x.toFixed(2)})`);
    // atpakaļ pie durvīm un ārā uz platformas klāja
    run(physics, st, 1.5, 0, (d.x - st.x) / 1.5);
    run(physics, st, 0, 1.5, Math.max(0, (d.z + 0.9 - st.z) / 1.5));
    assert.ok(st.z > d.z + 0.3 && Math.abs(st.feet - 2.9) < 0.01, `ārā uz klāja (z ${st.z.toFixed(2)}, klājs ${zDeck.toFixed(2)})`);
    run(physics, st, 0, 2, 4);
    assert.equal(st.feet, 0, 'pa kāpnēm lejā');
  });
}

test('fizelāžas durvju ailas: sienas daļām durvju vietā ir sprauga (sadursmes), virsmā – caurums (render)', () => {
  const { model } = fresh();
  for (const ac of model.aircraft) {
    const T = aircraftTypeOf(H04, ac);
    for (const dr of T.doors) {
      const walls = T.parts.filter((p) => p.cabin && p.id.startsWith('wall') && Math.sign(p.v[0] + p.v[1]) === dr.side);
      assert.ok(!walls.some((w) => w.u[0] < dr.u[1] - 1e-6 && w.u[1] > dr.u[0] + 1e-6), `${ac.id} ${dr.id}: sienā ir aila`);
      // profilā ir punkti durvju malās (lai virsmā izgriež tīru aili)
      assert.ok(T.profile.some(([, u]) => Math.abs(u - dr.u[0]) < 1e-6) && T.profile.some(([, u]) => Math.abs(u - dr.u[1]) < 1e-6), `${ac.id} ${dr.id}: profila punkti`);
    }
  }
  const src = fs.readFileSync(new URL('../src/render/aircraft.js', import.meta.url), 'utf8');
  assert.ok(src.includes('cutDoorOpenings(lathe'), 'virsmā izgriež durvju ailas');
});

test('pārvietojamie objekti un konstrukcijas: sākuma vietās bez sadursmēm', () => {
  const { mv, model } = fresh();
  for (const it of mv.items) assert.equal(mv.collides(it, it), null, it.id);
  for (const s of model.structures) {
    const p = toLocal(s.entry.obb, s.x, s.z);
    assert.ok(Math.abs(p.u) < 1e-9 && Math.abs(p.v) < 1e-9);
  }
});
