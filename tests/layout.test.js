// Plānojuma testi (Node ≥ 18, bez atkarībām): `npm test`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { H04 } from '../src/layout/h04Layout.js';
import { buildWorldModel, cutWall } from '../src/world/model.js';
import { Physics } from '../src/world/physics.js';
import { checkAircraft, checkEquipment, checkOpenings, checkStairs, checkQuestRoute, checkAisles } from '../src/world/validate.js';
import { stairHeight, rectMinusHoles, footprint } from '../src/world/geom.js';

const model = buildWorldModel(H04);

const noErrors = (s) => assert.deepEqual(s.errors, [], `${s.name}:\n${s.errors.join('\n')}`);

test('ģeometrijas palīgi', () => {
  const st = { x: [0, 2], z: [0, 10], dir: '+z', y0: 0, y1: 4.5 };
  assert.equal(stairHeight(st, 1, 0), 0);
  assert.equal(stairHeight(st, 1, 10), 4.5);
  assert.equal(stairHeight(st, 1, 5), 2.25);
  const tiles = rectMinusHoles([0, 10], [0, 10], [{ x: [2, 4], z: [2, 4] }]);
  const area = tiles.reduce((a, t) => a + (t.x[1] - t.x[0]) * (t.z[1] - t.z[0]), 0);
  assert.equal(area, 96);
  const f = footprint({ x: 0, z: 0, w: 2, d: 1, rot: 90 });
  assert.deepEqual([f.x1 - f.x0, f.z1 - f.z0], [1, 2]);
  const { pieces } = cutWall({ axis: 'x', c: 0, s0: 0, s1: 10, y0: 0, y1: 4, t: 0.2 }, [{ axis: 'x', c: 0, s: 5, w: 1, y0: 0, h: 2 }]);
  assert.equal(pieces.length, 3);
  assert.deepEqual(pieces[1].ys, [[2, 4]]);
});

test('trīs A320 mēroga lidmašīnas ietilpst zālē ar atstarpēm', () => {
  assert.equal(model.aircraft.length, 3);
  assert.ok(H04.clearances.aircraftToAircraft >= 6, 'vieta pārvietošanai starp lidmašīnām ≥ 6 m');
  noErrors(checkAircraft(model));
});

test('durvis un logi atrodas uz sienām', () => {
  const s = checkOpenings(model);
  noErrors(s);
  assert.deepEqual(s.warnings, []);
});

test('durvju ailās nav sienas (var iziet cauri)', () => {
  const phys = new Physics(model);
  for (const o of model.openings) {
    if (o.kind === 'window' || o.closed || o.access) continue; // piekļuves durvis ir slēgtas, līdz atver
    const [x, z] = o.axis === 'x' ? [o.s, o.c] : [o.c, o.s];
    assert.equal(phys.blocked(x, z, o.y0, 0.25), false, `durvis ${o.room} ${o.side ?? ''} @ ${o.s} aizšķērsotas`);
  }
});

test('ekipējums neaizšķērso ejas, vārtus, durvis un kāpnes', () => {
  noErrors(checkEquipment(model));
});

test('katras kāpnes atsevišķi savieno abus līmeņus', () => {
  const s = checkStairs(H04);
  noErrors(s);
  assert.ok(H04.stairs.length >= 3, 'vajag vairākas kāpnes');
});

test('sūkņa kvesta maršruts ir izstaigājams un brīvs no ekipējuma', () => {
  noErrors(checkQuestRoute(H04));
});

test('ejas: ar 2 m platiem ratiem var piebraukt pie visām platformām, ejas ir brīvas', () => {
  noErrors(checkAisles(H04));
});

test('astes doki: no zāles grīdas pa kāpnēm līdz visiem 3 U platformu līmeņiem', async () => {
  const { bfs, navBounds } = await import('../src/world/nav.js');
  const phys = new Physics(model);
  assert.equal(H04.tailDocks.length, 2);
  for (const d of H04.tailDocks) {
    for (const y of d.levels) {
      const res = bfs(phys, { x: H04.spawn.x, z: H04.spawn.z, feet: 0 }, (x, z, f) => Math.abs(f - y) < 0.05
        && x > d.footprint.x[0] && x < d.footprint.x[1] && z > d.footprint.z[0] && z < d.footprint.z[1], { bounds: navBounds(H04) });
      assert.ok(res.found, `${d.id}: līmenis ${y} m nav sasniedzams`);
    }
    // aste ir izgriezumā, mezanīna klājs tur ir izņemts
    const ac = model.aircraft.find((a) => a.tailDock === d.id);
    const tail = Math.max(...ac.parts.map((p) => p.x1));
    assert.ok(tail > H04.gallery.x[0] && tail < d.cutout.x[1], `${ac.id} aste x ${tail}`);
  }
});

test('G1 un G2 apgrieztas, durvju no galerijas uz 38. telpu nav (logs)', () => {
  assert.equal(H04.stairs.find((s) => s.id === 'G1').dir, '-z');
  assert.equal(H04.stairs.find((s) => s.id === 'G2').dir, '-z');
  // bijusī 38. telpa (v8 – daļa no 19.): uz galeriju logs, nevis durvis
  const r19 = H04.rooms.find((r) => r.level === 1 && r.id === '19');
  assert.ok(!r19.openings.some((o) => o.side === 'S' && o.kind === 'door'));
  // v19: 19 sašaurināta (x 57,9…71) – logi uz galeriju pārvietoti līdzi
  assert.ok(r19.openings.some((o) => o.side === 'S' && o.kind === 'window'));
});

test('v4: šaurāks doks, izgriezums = fizelāža ± 2 m, durvis no kāpņu telpas A uz galeriju noņemtas', () => {
  for (const d of H04.tailDocks) {
    assert.equal(d.cutout.z[1] - d.cutout.z[0], 8, 'izgriezums 8 m (1,98 + 2 m katrā pusē, noapaļots)');
    assert.ok(d.footprint.z[1] - d.footprint.z[0] < 8, 'platformas šaurākas par 8 m');
    const d1 = H04.stairs.find((s) => s.id === d.id + '-D1');
    assert.ok(Math.abs(d1.z[1] - d.footprint.z[0]) < 1e-6, 'D1 augšgals tieši pie platformas');
  }
  // uz galeriju (zāles austrumu siena, 2. stāvs) atvērtas ir tikai INTERIOR WORKSHOP durvis
  const open = model.openings.filter((o) => o.level === 1 && o.kind === 'door' && !o.closed && o.axis === 'z' && Math.abs(o.c - 71) < 0.01);
  assert.deepEqual([...new Set(open.map((o) => o.room))], ['34']);
});

test('v5: N1 pievienota zālei, uzraksti, aizvērtas durvis, augstāka zāle un doka līmeņi', () => {
  assert.ok(!H04.rooms.some((r) => r.id === 'N1'), 'N1 telpas vairs nav');
  const phys = new Physics(model);
  assert.equal(phys.blocked(70.8, 62.1, 0), false, 'no zāles var ieiet bijušajā N1');
  assert.equal(phys.blocked(74, 62.1, 0), false);
  for (const id of ['5', '8']) {
    const r = H04.rooms.find((q) => q.level === 0 && q.id === id);
    const d = r.openings.find((o) => o.kind === 'door');
    assert.ok(d.closed, id + '. telpas durvis aizvērtas');
    assert.equal(phys.blocked(r.x[0], d.at, 0, 0.25), true, id + '. telpas durvis nevar iziet');
  }
  assert.deepEqual(H04.signs.map((sg) => sg.key).sort(), ['world.sign.12', 'world.sign.14', 'world.sign.15', 'world.sign.bay1', 'world.sign.bay2']);
  assert.equal(H04.hall.height, 18);
  const L = H04.tailDocks[0].levels;
  for (let i = 1; i < L.length; i++) assert.ok(L[i] - L[i - 1] - 0.15 >= 2.2, 'brīvs augstums starp doka līmeņiem ≥ 2,2 m');
  assert.ok(L[0] - 0.15 - 4.5 >= 2.2, 'virs mezanīna zem 1. līmeņa ≥ 2,2 m');
  assert.ok(H04.hall.height - 2.5 - L[2] >= 2.2, 'virs 3. līmeņa līdz kopnēm ≥ 2,2 m');
});

test('v6: Breakroom (4. telpa) – logs uz zāli un gara izlietne ārpusē zem loga', () => {
  const r4 = H04.rooms.find((r) => r.level === 0 && r.id === '4');
  const win = r4.openings.find((o) => o.kind === 'window' && o.side === 'W');
  const door = r4.openings.find((o) => o.kind === 'door' && o.side === 'W');
  assert.ok(win && win.at < door.at, 'logs ziemeļos no durvīm');
  const sink = model.equipment.find((e) => e.type === 'sink');
  assert.ok(sink, 'izlietne ir');
  assert.ok(sink.rect.x1 <= 70.81 && sink.rect.x0 > 69.4, 'pie sienas, ārpus ejas K1');
  assert.ok(sink.rect.z0 < win.at - win.w / 2 && sink.rect.z1 > win.at, 'zem loga, nedaudz garāka uz ziemeļiem');
  assert.ok(sink.rect.z1 < door.at - door.w / 2, 'neaizšķērso durvis');
  assert.ok(win.sill > sink.h, 'loga apakša virs izlietnes');
});

test('v7: durvis no galerijas uz 26., 36. un X telpu aizvērtas', () => {
  const phys = new Physics(model);
  for (const id of ['26', '36', 'X']) {
    const r = H04.rooms.find((q) => q.level === 1 && q.id === id);
    const d = r.openings.find((o) => o.kind === 'door' && o.side === 'W');
    assert.ok(d.closed, id + ' aizvērtas');
    assert.equal(phys.blocked(r.x[0], d.at, 4.5, 0.25), true, id + ' – cauri iet nevar');
  }
});

test('v8: pārplānojums pēc plan-*-UPDATED.png', () => {
  const has = (lv, id) => H04.rooms.some((r) => r.level === lv && r.id === id);
  for (const id of ['24', 'SMW', '25', '29', '35', '26', '30', '32', '33', '1', 'WC', '13', '17', '20', '20E']) assert.ok(has(0, id), '1. st. ' + id);
  for (const id of ['27', '34', '7', '6', '10', '9', '18', '19']) assert.ok(!has(0, id), '1. st. noņemta ' + id);
  for (const id of ['6/7', 'C1', 'C3', 'A', 'KA', '24', 'SR', '34', '19']) assert.ok(has(1, id), '2. st. ' + id);
  for (const id of ['1', '4', '9', '20', '22', '33', '30', '31', '17', '38', '23', '25']) assert.ok(!has(1, id), '2. st. noņemta ' + id);
  // sūknis ir INTERIOR WORKSHOP (34) telpā
  const ws = H04.rooms.find((r) => r.level === 1 && r.id === '34');
  const p = H04.quest.pump;
  assert.ok(p.x > ws.x[0] && p.x < ws.x[1] && p.z > ws.z[0] && p.z < ws.z[1]);
  // kāpņu telpa A: L veida kāpnes ar starplaukumu; S3 kāpj uz rietumiem
  assert.equal(H04.stairs.find((q) => q.id === 'S3').dir, '-x');
  assert.ok(H04.slabs.some((q) => q.id === 'S2-laukums'));
});
