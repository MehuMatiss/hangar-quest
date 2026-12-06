// v18: nožogota apkopes zona ar vārtiņiem un paņemamiem priekšmetiem, pārvietojamas atkritumu tvertnes, avārijas duša,
// urbju automāts, pirmās palīdzības stacija, šļūtenes rullis, lidmašīnu krāsojumi, biroji, gaitenis K un galerija.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { H04 } from '../src/layout/h04Layout.js';
import { buildWorldModel } from '../src/world/model.js';
import { Physics } from '../src/world/physics.js';
import { MovableSystem } from '../src/world/movables.js';
import { bfs, navBounds } from '../src/world/nav.js';
import { runAllChecks } from '../src/world/validate.js';

const loc = (c) => JSON.parse(fs.readFileSync(new URL(`../locales/${c}.json`, import.meta.url), 'utf8'));
const en = loc('en');
const lv = loc('lv');
const et = loc('et');
const fresh = () => {
  const model = buildWorldModel(H04);
  const physics = new Physics(model);
  return { model, physics, mv: new MovableSystem(physics, H04) };
};
const eq = (id) => H04.equipment.find((e) => e.id === id);
const reachable = (physics, from, to, level = 0) => bfs(physics, { x: from[0], z: from[1], feet: H04.levels.y[level] },
  (x, z, f) => Math.abs(f - H04.levels.y[level]) < 0.05 && Math.hypot(x - to[0], z - to[1]) <= 0.4, { bounds: navBounds(H04) }).found;

test('v18: plānojuma pārbaude bez kļūdām, versija v18', () => {
  assert.deepEqual(runAllChecks(H04).sections.flatMap((s) => s.errors), []);
  assert.match(H04.version, /^H04-v(18|19|2\d)-/); // v19 – tas pats plānojums ar updated2 labojumiem; v20 – papildināts
});

test('apkopes zona: nožogojums x 55…60, z 60…70, vārtiņi aizvērti – cauri neiet, atvērti – iekšā var ieiet un piekļūt abām pusēm', () => {
  const f = eq('FENCE-APK');
  assert.equal(f.x - f.w / 2, 55); assert.equal(f.x + f.w / 2, 60);
  assert.equal(f.z - f.d / 2, 60); assert.equal(f.z + f.d / 2, 70);
  const { model, physics } = fresh();
  const gate = model.gates.find((g) => g.id === 'GATE-APK');
  assert.ok(gate && gate.entry.active, 'vārtiņi sākumā aizvērti');
  const outside = [57.5, 58.6];
  const inside = [57.5, 61.2];
  assert.equal(reachable(physics, outside, inside), false, 'aizvērti vārtiņi – iekšā neiet');
  gate.entry.active = false;
  assert.equal(reachable(physics, outside, inside), true, 'atvērti – var ieiet');
  // pieeja abām pusēm: pistoļu statīvs (rietumi) un trauciņu plaukts / konteiners (austrumi)
  const rack = eq('GREASE-RACK');
  const drip = eq('DRIP-RACK');
  const disp = eq('OIL-DISP');
  assert.ok(reachable(physics, outside, [rack.x + rack.d / 2 + 0.4, rack.z]), 'smērvielas pistoles sasniedzamas');
  assert.ok(reachable(physics, outside, [drip.x - drip.d / 2 - 0.4, drip.z]), 'trauciņi sasniedzami');
  assert.ok(reachable(physics, outside, [disp.x - disp.d / 2 - 0.4, disp.z]), 'konteiners sasniedzams');
  for (const e of [rack, drip, disp]) assert.equal(e.within, 'FENCE-APK');
  assert.ok(rack.x < 57.5 && drip.x > 57.5 && disp.x > 57.5, 'pistoles vienā pusē, konteiners un trauciņi otrā');
});

test('paņemamie priekšmeti: 4 pistoles ASG33 statīvā, 4 melni trauciņi plauktā – atsevišķi, sasniedzami no ejas', () => {
  const guns = H04.pickables.filter((p) => p.kind === 'greaseGun');
  const trays = H04.pickables.filter((p) => p.kind === 'dripTray');
  assert.equal(guns.length, 4);
  assert.ok(trays.length >= 3);
  assert.ok(guns.every((g) => g.label === 'ASG33' && g.slot === 'GREASE-RACK'));
  assert.equal(new Set(H04.pickables.map((p) => p.id)).size, H04.pickables.length, 'unikāli id');
  const src = fs.readFileSync(new URL('../src/render/propsV18.js', import.meta.url), 'utf8');
  assert.match(src, /'Fuel\/Oil Disposal'/);
  assert.match(src, /function dripTrayTemplate[\s\S]*?BLACK/, 'trauciņi melni');
  assert.match(src, /pickTemplates\[key\]\.clone\(\)/, 'kopīgs modelis (klons)');
  // rokas stiepienā (1,25 m) no ejas vietas, kur tēls var stāvēt
  const { physics } = fresh();
  for (const p of H04.pickables) {
    const sx = p.kind === 'greaseGun' ? 56.15 : 58.9;
    assert.ok(!physics.blocked(sx, p.z, 0), `var nostāties pie ${p.id}`);
    assert.ok(Math.hypot(p.x - sx, 0) <= 1.25, `${p.id} rokas stiepienā`);
  }
  for (const L of [en, lv, et]) for (const k of ['item.greaseGun', 'item.dripTray', 'interact.pick', 'interact.gateOpen', 'interact.gateClose']) assert.ok(L[k], k);
});

test('eja K5 apiet apkopes zonu: rati (2 m) iebrauc visās ejās, zonas eja un vārtiņu vieta brīva', () => {
  const ids = H04.keepClear.map((k) => k.id);
  for (const id of ['K5-apv-N', 'K5-apv-W', 'K5-apv-S', 'APK-eja', 'APK-vārtiņi']) assert.ok(ids.includes(id), id);
  const f = eq('FENCE-APK');
  for (const k of H04.keepClear.filter((q) => q.id.startsWith('K5'))) {
    const over = k.x[0] < 60 && k.x[1] > 55 && k.z[0] < 70 && k.z[1] > 60;
    assert.equal(over, false, `${k.id} nešķērso nožogojumu`);
  }
  assert.ok(f);
});

test('atkritumu tvertnes: visas (sarkanās un zaļās) ir pārvietojamas, satver aiz roktura aizmugurē, var stumt; sasvēršanās konfigurācija', () => {
  const bins = H04.movables.filter((m) => m.type === 'wasteBin');
  assert.ok(bins.length >= 8);
  assert.ok(bins.some((b) => b.variant === 'hazardous') && bins.some((b) => b.variant === 'general'));
  assert.equal(H04.equipment.filter((e) => e.type === 'wasteBin').length, 0, 'vairs nav nekustīgas');
  const { mv } = fresh();
  for (const id of ['WASTE-B-H', 'WASTE-B-G']) {
    const it = mv.byId.get(id);
    assert.ok(it.grips[0].v < -it.hd, 'satveršanas punkts aiz aizmugures (roktura)');
    assert.ok(it.cfg.tilt && it.cfg.tilt.angle > 0.1 && it.cfg.tilt.angle < 0.35, 'sasveras nedaudz');
    const p = mv.gripWorld(it, 0);
    assert.ok(mv.playerFits(it, p.x, p.z, 0), 'aiz roktura var nostāties');
    const g = mv.grab(it, 0);
    assert.ok(g.ok);
    const x0 = it.x; const z0 = it.z;
    let moved = 0;
    for (let i = 0; i < 30; i++) if (mv.drive(1 / 30, 1, 0, 0).moved) moved++;
    assert.ok(moved > 20 && Math.hypot(it.x - x0, it.z - z0) > 0.5, `${id} ripo (${Math.hypot(it.x - x0, it.z - z0).toFixed(2)} m)`);
    mv.release();
  }
});

test('avārijas duša (62,7; −6,9), urbju automāts (12,4; −5), pirmās palīdzības stacija (70,5; 104,7), šļūtenes rullis pie kolonnas virs galvas', () => {
  const sh = eq('ESHOWER');
  assert.ok(Math.abs(sh.x - 62.7) < 0.05 && Math.abs(sh.z + 6.9) < 0.1 && sh.level === 0);
  const vm = eq('VM-DRILL');
  assert.ok(Math.abs(vm.x - 12.4) < 0.15 && vm.z === -5);
  const fa = eq('FAS-1');
  assert.ok(fa.x === 70.5 && fa.z === 104.7 && fa.level === 0);
  const hr = eq('HOSE-COL');
  assert.ok(hr.mountY >= 2.1, 'virs galvas augstuma');
  const col = H04.gallery.columns;
  assert.ok(col.z.includes(hr.column.z) && hr.column.x === col.x, 'pie esošas kolonnas');
  assert.ok(Math.hypot(hr.x - 60.8, hr.z - 77.3) < 0.1);
  const { physics } = fresh();
  assert.ok(!physics.blocked(hr.x - 0.3, hr.z, 0), 'zem ruļļa var paiet (kolonna – austrumos)');
});

test('lidmašīnas: A – „Australian”, C – „SUS”, B – gruntskrāsa; pyloni un krāsojuma līnijas pēc fizelāžas', () => {
  const by = Object.fromEntries(H04.aircraft.map((a) => [a.id, a.livery]));
  assert.deepEqual(by, { A: 'australian', B: 'primer', C: 'sus' });
  const src = fs.readFileSync(new URL('../src/render/aircraft.js', import.meta.url), 'utf8');
  assert.match(src, /text: 'Australian', color: '#d0142c', weight: 'italic 900'/);
  assert.match(src, /text: 'SUS'[^}]*weight: '900'/);
  assert.match(src, /primer: \{ skin: PRIMER, fin: PRIMER, wing: PRIMER/);
  assert.match(src, /function hullBandGeometry/);
  assert.match(src, /export function createPylon/);
  assert.ok(!/addBox\(g, WHITE, 3\.2, 1\.2, 0\.3/.test(src), 'vecais kastes pilons noņemts');
});

test('biroji: nosaukumi, iekārta, Finance aizvērtas durvis un lieli logi uz gaiteni', () => {
  // v19 (updated2): CEO pārcelts uz 5. telpu, 2. telpa – HR
  const names = { 18: 'Finance', 15: 'QA', 10: 'Breakroom', 5: 'CEO', 2: 'HR', 3: 'Marketing' };
  for (const [id, n] of Object.entries(names)) {
    assert.equal(en[`world.room.1.${id}`], n);
    assert.ok(lv[`world.room.1.${id}`].startsWith(n) && et[`world.room.1.${id}`].startsWith(n));
  }
  const r18 = H04.rooms.find((r) => r.level === 1 && r.id === '18');
  assert.ok(r18.openings.find((o) => o.kind === 'door' && o.side === 'S').closed, 'durvis aizvērtas');
  const big = r18.openings.filter((o) => o.kind === 'window' && o.side === 'S');
  assert.equal(big.length, 2);
  assert.ok(big.every((w) => w.h >= 1.6 && w.sill <= 0.7 && w.w >= 1.5), 'lieli logi');
  assert.ok(eq('MONEY-TABLE').counter && eq('MONEY-PALLET'));
  assert.ok(eq('DK-BOSS').seated && eq('BOOKS-19-N') && eq('RUG-19').type === 'bearRug' && eq('CHESS-19') && eq('VM-19').variant === 'coffee');
  assert.equal(eq('QA-POSTER').lines.join(' '), 'If it isn’t documented, it didn’t happen.');
  assert.ok(eq('COFFEE-10') && eq('DT-10').diners[0].food === 'pizza');
  assert.ok(eq('GLASS-CEO') && eq('DK-CEO') && eq('SOFA-CEO'));
  assert.ok(eq('MKT-SWATCH') && eq('MKT-MOCKUPS') && eq('MKT-TABLE'));
  // aizvērtās durvis – Finance no gaiteņa nav sasniedzama
  const { physics } = fresh();
  assert.equal(reachable(physics, [58.3, -11.6], [58.3, -15.0], 1), false, 'Finance durvis aizvērtas');
});

test('gaitenis K: violets paklājs; L1 Lounge ↔ gaitenis K – eja, spēlētājs var ieiet; galerija pie (22,5; −12,9; 4,5)', () => {
  const c = H04.carpets.find((q) => q.id === 'CARPET-K');
  const k = H04.rooms.find((r) => r.level === 1 && r.id === 'K');
  // v19: paklājs turpinās L1 Lounge zonā (x < K) un līdz K3 – gaiteņa joslā z robežās
  assert.ok(c.level === 1 && c.x[0] <= k.x[0] && c.x[1] >= k.x[1] && c.z[0] >= k.z[0] && c.z[1] <= k.z[1]);
  const col = c.color;
  assert.ok(((col >> 16) & 255) > (col & 255) * 0.4 && (col & 255) > ((col >> 8) & 255), 'violets');
  // v19: L1 ↔ gaitenis K – aila K dienvidu malā (virs L1) un L1a austrumu malā
  assert.ok(k.openings.some((o) => o.kind === 'gap' && o.side === 'S' && o.w >= 1.0));
  const { physics } = fresh();
  assert.ok(reachable(physics, [30, -11.6], [19, -4], 1), 'no gaiteņa K var ieiet atpūtas telpā');
  const gal = eq('EOY-GALLERY');
  assert.ok(Math.hypot(gal.x - 22.5, gal.z + 12.9) < 0.5 && gal.level === 1 && gal.portraits.length >= 3);
});

test('plāni: security gate priekšlikums datos (tikai plānos), eksporta skripts', () => {
  // v20: lietotājs norādīja vietu (gājēju pāreja 77;123 → 77;137) – drošības kontrole uzbūvēta kā caurlaižu punkts CP
  const sg = H04.proposals.find((p) => p.kind === 'securityGate');
  assert.ok((sg && sg.level === 0) || H04.site?.checkpoint?.room === 'CP');
  const src = fs.readFileSync(new URL('../scripts/export-plans.mjs', import.meta.url), 'utf8');
  assert.match(src, /stroke-dasharray/);
  assert.match(src, /proposals/);
});
