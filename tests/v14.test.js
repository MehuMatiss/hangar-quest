// v14: Checkrunner galdi (skatās uz telpu, pieeja no telpas puses, darbs sarunā), tēlu izskats (mati, uzacis, bārda,
// apģērba komplekti), Canteen (lete, kase, ejas, ēdāji), skriešana +10 %, tualete (aizņemta kabīne, pisuārs),
// pirts ar dušu un tualeti blakus. Palaišana: npm test (pārlūkā – node scripts/playtest-v14.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { H04 } from '../src/layout/h04Layout.js';
import { buildWorldModel } from '../src/world/model.js';
import { Physics, PLAYER } from '../src/world/physics.js';
import { bfs } from '../src/world/nav.js';
import { toWorld } from '../src/world/obb.js';
import { JOBS } from '../src/config/quests.js';
import { LOOK_OPTIONS, OUTFIT_SETS, SEATED_LOOKS, AMBIENT_LOOKS, BACKGROUND_MECHANICS } from '../src/config/characters.js';

const en = JSON.parse(fs.readFileSync(new URL('../locales/en.json', import.meta.url), 'utf8'));
const lv = JSON.parse(fs.readFileSync(new URL('../locales/lv.json', import.meta.url), 'utf8'));
const Y = H04.levels.y;
const room = (level, id) => H04.rooms.find((r) => r.level === level && r.id === id);
const inRoom = (r, x, z) => x > r.x[0] && x < r.x[1] && z > r.z[0] && z < r.z[1];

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
  for (let i = 0; i < nodes.x.length; i++) if (Math.abs(nodes.feet[i] - feet) < 0.05 && Math.hypot(nodes.x[i] - x, nodes.z[i] - z) <= tol) return true;
  return false;
}
const eq = (id) => reach().model.equipment.find((e) => e.id === id);
const obb = (e) => ({ cx: e.x, cz: e.z, angle: (e.rot * Math.PI) / 180 });

test('Checkrunners: mugura pret sienu, seja uz telpu; runāšanas punkts galda priekšā sasniedzams; darbs sarunā', () => {
  const crs = H04.equipment.filter((e) => e.npc?.role === 'checkrunner');
  assert.deepEqual(crs.map((e) => e.npc.id).sort(), ['CR-BAY1', 'CR-BAY2']);
  for (const e of crs) {
    assert.ok(e.npc.talk && e.facesRoom && e.seated.top === 'suit' && e.seated.tie != null, `${e.id}: runā, uzvalks`);
    const r = H04.rooms.find((q) => q.level === 0 && inRoom(q, e.x, e.z));
    const o = obb(e);
    const chair = toWorld(o, 0, e.d / 2); // krēsla (muguras) puse
    const front = toWorld(o, 0, -e.d / 2 - 0.55); // runāšanas punkts (telpas puse)
    const wallDist = (p) => Math.min(p.x - r.x[0], r.x[1] - p.x, p.z - r.z[0], r.z[1] - p.z);
    assert.ok(wallDist(chair) < 0.3, `${e.id}: krēsls pie sienas (${wallDist(chair).toFixed(2)} m)`);
    assert.ok(wallDist(front) > 1.0, `${e.id}: priekša uz telpu`);
    assert.ok(reachable(front.x, front.z, 0, 0.35), `${e.id}: pieeja no telpas puses`);
  }
  assert.ok(JOBS.find((j) => j.id === 'pump').givers.includes('CR-BAY1'));
  for (const k of ['npc.CR-BAY1.name', 'dlg.cr.q.work', 'dlg.cr.job.offer.pump', 'dlg.cr.job.locked', 'dlg.cr.bay2.hello']) assert.ok(lv[k] && en[k], k);
});

test('tēli: mati, uzacis, bārda un apģērba komplekti; mehāniķi pārsvarā vīrieši, 2. stāva birojos pārsvarā sievietes', () => {
  for (const t of ['jacket', 'tshirt', 'coverall', 'suit', 'blouse']) assert.ok(LOOK_OPTIONS.top.includes(t));
  assert.ok(LOOK_OPTIONS.bottom.includes('cargo') && LOOK_OPTIONS.hair.length >= 6 && LOOK_OPTIONS.beard.includes('full'));
  assert.equal(OUTFIT_SETS.jacketCargo.bottom, 'cargo');
  assert.equal(OUTFIT_SETS.tshirtCargo.bottom, 'cargo');
  const mech = BACKGROUND_MECHANICS.looks;
  const women = mech.filter((l) => l.female).length;
  assert.ok(women >= 1 && women < mech.length / 2, `mehāniķes ${women}/${mech.length}`);
  const office = H04.equipment.filter((e) => e.level === 1 && e.seated && /^L1[345]$/.test(e.zone));
  assert.ok(office.length >= 6 && office.filter((e) => e.seated.female).length > office.length / 2, 'biroji – pārsvarā sievietes');
  assert.ok(office.every((e) => ['blouse', 'cardigan', 'longsleeve'].includes(e.seated.top)), 'biroja apģērbs');
  assert.ok(SEATED_LOOKS.checkrunner.every((l) => l.top === 'suit'));
  const src = fs.readFileSync(new URL('../src/render/character.js', import.meta.url), 'utf8');
  for (const s of ['brows', 'beard', 'cargo', 'coverall', 'ponytail']) assert.ok(src.includes(s), `modelis: ${s}`);
});

test('Canteen: lete gar sienu, kase letes galā, eja gar leti un starp galdiem, 3 ēdāji', () => {
  const c1 = room(1, 'C1');
  const sv = eq('SERVERY-C1');
  const sco = eq('SCO-C1');
  assert.ok(sv.rect.x0 - c1.x[0] < 0.3 && sv.w >= 6, 'gara lete pie rietumu sienas');
  assert.ok(sv.rect.z0 - sco.rect.z1 < 1.0 && sco.rect.z1 <= sv.rect.z0, 'kase letes galā');
  const tables = H04.equipment.filter((e) => e.zone === 'C1' && e.type === 'diningTable');
  assert.equal(tables.length, 6);
  const minX = Math.min(...tables.map((e) => eq(e.id).rect.x0));
  assert.ok(minX - sv.rect.x1 >= 1.5, `eja gar leti ${(minX - sv.rect.x1).toFixed(2)} m`);
  for (const z of [-19.0, -15.5, -11.5]) assert.ok(reachable(sv.rect.x1 + 0.8, z, Y[1], 0.35), `gar leti z ${z}`);
  assert.ok(reachable(76.6, -15.5, Y[1], 0.35) && reachable(79.9, -15.5, Y[1], 0.35), 'starp galdiem');
  assert.equal(tables.flatMap((e) => e.diners || []).length, 3);
});

test('skriešana: +10 % (8,25 m/s); ātrā skrējienā un ar lēcienu caur durvīm – neiesprūst', () => {
  assert.equal(PLAYER.run, 8.25);
  const { phys } = reach();
  const DT = 1 / 60;
  // [sākums, virziens] – Bay 1 office (33c W), Bay 2 office (W), Canteen (K2→C2), WC (no KA)
  for (const [x, z, f, dx, dz] of [[50.5, 1.15, 0, 1, 0], [66.5, 77.4, 0, 1, 0], [70.0, -8.0, Y[1], 1, 0] /* C2 – apstājas pie galda DT-C2-1 */, [79.5, 5.5, 0, 0, 1]]) {
    for (const jumpAt of [-1, 20]) {
      const st = { x, z, feet: f, vy: 0, grounded: true, height: PLAYER.height };
      for (let i = 0; i < 70; i++) phys.step(st, dx * PLAYER.run, dz * PLAYER.run, DT, i === jumpAt);
      for (let i = 0; i < 60; i++) phys.step(st, 0, 0, DT, false);
      const moved = Math.hypot(st.x - x, st.z - z);
      assert.ok(moved > 5.3 && st.grounded && !phys.blocked(st.x, st.z, st.feet), `(${x}, ${z}) lēciens ${jumpAt}: ${moved.toFixed(2)} m`);
    }
  }
});

test('tualete: aizņemta kabīne ar aizvērtām durvīm, tēls pie pisuāra; sarunas teksti abās valodās', () => {
  const cub = eq('WC-CUB');
  assert.deepEqual(cub.occupied, [0]);
  assert.ok(cub.occupant && eq('WC-UR').user, 'kabīnē un pie pisuāra');
  const { phys } = reach();
  const x = cub.x + 1.3; // kabīne 0 (rot 180)
  assert.equal(phys.blocked(x, cub.rect.z0 + 0.1, 0), true, 'aizņemtās kabīnes durvis aizvērtas');
  assert.equal(phys.blocked(cub.x, cub.rect.z0 + 0.1, 0), false, 'brīvajā kabīnē var ieiet');
  assert.ok(Object.keys(lv).some((k) => k.startsWith('amb.wc.') && /Danny/.test(lv[k])), 'frāze par Danny');
  for (const k of Object.keys(lv).filter((q) => q.startsWith('amb.'))) assert.ok(en[k], `en: ${k}`);
});

test('pirts: lāva, krāsns, divi pērēji apakšbiksēs ar slotiņām; blakus duša un tualete, sasniedzamas', () => {
  const bench = eq('SAUNA-BENCH');
  assert.equal(bench.bathers.length, 2);
  assert.ok(AMBIENT_LOOKS.sauna.every((l) => l.bottom === 'underwear' && l.top === 'bare'));
  for (const id of ['SH', 'WC2']) {
    const r = room(1, id);
    assert.ok(r && r.openings.some((o) => o.kind === 'door'), id);
    assert.equal(lv[`world.room.1.${id}`] != null && en[`world.room.1.${id}`] != null, true);
  }
  assert.ok(inRoom(room(1, 'SH'), eq('SHOWER-SH').x, eq('SHOWER-SH').z) && inRoom(room(1, 'WC2'), eq('WC2-POD').x, eq('WC2-POD').z));
  assert.ok(reachable(75.5, 8.9, Y[1], 0.35), 'duša sasniedzama');
  assert.ok(reachable(77.7, 9.1, Y[1], 0.35), 'tualete sasniedzama');
  assert.ok(reachable(81.2, 10.3, Y[1], 0.35), 'pirts vidus sasniedzams');
});
