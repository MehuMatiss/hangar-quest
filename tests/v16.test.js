// v16: grīdas lūkas (pacelts vāks, bez sadursmes), pilotu kabīnes (grīda, sienas, krēsli, panelis, ieeja no salona),
// darbagaldi uz riteņiem (pārvietojami, darba zonās), atkritumu tvertnes, igauņu valoda, NPC ceļu aprēķins pa daļām.
// Palaišana: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { H04 } from '../src/layout/h04Layout.js';
import { buildWorldModel } from '../src/world/model.js';
import { Physics, PLAYER } from '../src/world/physics.js';
import { MovableSystem } from '../src/world/movables.js';
import { runAllChecks } from '../src/world/validate.js';
import { planPath, planPathJob } from '../src/game/npcBrain.js';
import { bfs, bfsJob, navBounds } from '../src/world/nav.js';
import { BACKGROUND_MECHANICS } from '../src/config/characters.js';

const loc = (c) => JSON.parse(fs.readFileSync(new URL(`../locales/${c}.json`, import.meta.url), 'utf8'));
const DT = 1 / 60;
const player = (x, z, feet = 0) => ({ x, z, feet, vy: 0, grounded: true, height: PLAYER.height });
const run = (ph, st, vx, vz, secs) => {
  for (let i = 0; i < secs / DT; i++) ph.step(st, vx, vz, DT, false);
  return st;
};
const fresh = () => {
  const model = buildWorldModel(H04);
  const physics = new Physics(model);
  return { model, physics, mv: new MovableSystem(physics, H04) };
};

test('plānojums v16: npm run check bez kļūdām', () => {
  assert.deepEqual(runAllChecks(H04).sections.flatMap((s) => s.errors), []);
  assert.match(H04.version, /^H04-v(1[6-9]|[2-9]\d)-/); // v18: versija palielināta (v20: regulārā izteiksme – \d)
});

test('lūkas: pa vienai katrā Bay, nedaudz paceltas, bez sadursmes – spēlētājs un rati šķērso', () => {
  const { physics, mv } = fresh();
  for (const id of ['EP-BAY1', 'EP-BAY2']) {
    const e = H04.equipment.find((q) => q.id === id);
    assert.ok(e.h > 0.02 && e.h <= 0.03 && e.noCollide && e.flush, id);
    // kājām pāri (no austrumiem uz rietumiem): grīdas augstums nemainās, nekas neaptur
    const st = run(physics, player(e.x + 2, e.z), -3, 0, 1.4);
    assert.ok(st.x < e.x - 1.5 && Math.abs(st.feet) < 1e-6, `${id}: x ${st.x.toFixed(2)}`);
    assert.equal(physics.blocked(e.x, e.z, 0), false, `${id}: virs lūkas var stāvēt`);
    // instrumentu ratiņi lūkas vietā nesaduras
    const cart = mv.items.find((i) => i.type === 'toolCart');
    assert.equal(mv.collides(cart, { x: e.x, z: e.z, angle: 0 }), null, `${id}: rati virs lūkas`);
  }
});

test('kabīnes: grīda, ieeja no salona pa atvērtām durvīm, krēsli / panelis / pults – šķēršļi, logi pirms starpsienas', () => {
  const { model, physics } = fresh();
  for (const ac of model.aircraft) {
    const ck = model.walkSlabs.find((s) => s.id === `cockpit-${ac.id}`);
    assert.ok(ck, `${ac.id}: kabīnes grīda`);
    const parts = ac.parts.map((p) => p.id);
    for (const id of ['instrumentPanel', 'pedestal', 'seatCaptain', 'seatFirstOfficer', 'bulkheadL', 'bulkheadR', 'cockpitRoof']) assert.ok(parts.includes(id), `${ac.id}: ${id}`);
  }
  for (const id of ['A', 'C']) {
    const ac = H04.aircraft.find((a) => a.id === id);
    const [nx, nz] = ac.nose; // heading W: u → +x
    const F = 2.9 + (ac.lift || 0); // v21: C pacelta
    // salonā pie L1 durvīm → uz priekšu (−x) caur durvju ailu kabīnē; apstājas aiz krēsliem / pults
    const st = run(physics, player(nx + 5.0, nz, F), -1.5, 0, 3);
    assert.ok(Math.abs(st.feet - F) < 0.01 && st.x < nx + 3.9 - 0.3 && st.x > nx + 2.5, `${id}: kabīnē x ${st.x.toFixed(2)}`);
    // sāniski kabīnē – siena aptur iekšpusē (fizelāža)
    const side = run(physics, player(nx + 3.3, nz, F), 0, 1.5, 3);
    assert.ok(side.z < nz + 1.4 && side.z > nz + 0.5, `${id}: sānu siena z ${side.z.toFixed(2)}`);
    // krēsli un panelis – šķēršļi
    assert.ok(physics.blocked(nx + 2.42, nz + 0.625, F), `${id}: kapteiņa krēsls`);
    assert.ok(physics.blocked(nx + 2.42, nz - 0.625, F), `${id}: otrā pilota krēsls`);
    assert.ok(physics.blocked(nx + 1.35, nz, F), `${id}: instrumentu panelis`);
    // atpakaļ uz salonu
    run(physics, st, 1.5, 0, 2);
    assert.ok(st.x > nx + 4.2 && Math.abs(st.feet - F) < 0.01, `${id}: atpakaļ salonā x ${st.x.toFixed(2)}`);
  }
});

test('darbagaldi uz riteņiem: jauni darba zonās, pārvietojami (stumšana, sadursme ar citu objektu)', () => {
  const { mv } = fresh();
  for (const id of ['WB-A2', 'WB-C2', 'WB-B2', 'WB-E2']) {
    const it = mv.byId.get(id);
    assert.ok(it && it.type === 'workbench' && it.grips.length === 2, id);
  }
  const it = mv.byId.get('WB-A2');
  mv.grab(it, 0);
  const x0 = it.x; const z0 = it.z;
  for (let i = 0; i < 60; i++) mv.drive(DT, 1, 0, 0);
  assert.ok(Math.hypot(it.x - x0, it.z - z0) > 0.5, 'galds pārvietojas');
  // pret durvju platformu MP-A1: apstājas, nepārklājas
  const mp = mv.byId.get('MP-A1');
  mv.release();
  mv.restore({ 'WB-A2': { x: mp.entry.x0 - 4, z: mp.z, a: 0 } });
  const gi = it.grips.findIndex((_, k) => mv.pushDir(it, k).x > 0.9);
  mv.grab(it, gi);
  let blocked = null;
  for (let i = 0; i < 1200; i++) { const r = mv.drive(DT, 1, 0, 0); if (r.blocked) blocked = r.blocked; }
  assert.equal(mv.collides(it, it), null, 'nepārklājas');
  assert.equal(blocked, 'movable');
  assert.ok(gi >= 0 && it.x + it.hw <= mp.entry.x0 + 1e-3 && it.x + it.hw > mp.entry.x0 - 0.6, `galds pie platformas (x ${it.x.toFixed(2)})`);
});

test('atkritumu tvertnes: sarkanās (Hazardous waste) un zaļās (General waste) vairākās vietās, angļu uzraksti nav valodu failos', () => {
  // v18: tvertnes ir pārvietojamas (movables) – variants saglabājas
  const bins = [...H04.equipment, ...H04.movables].filter((e) => e.type === 'wasteBin');
  const red = bins.filter((b) => b.variant === 'hazardous');
  const green = bins.filter((b) => b.variant === 'general');
  assert.ok(red.length >= 4 && green.length >= 4);
  assert.ok(new Set(bins.map((b) => b.zone)).size >= 3, 'vismaz 3 zonās');
  const src = fs.readFileSync(new URL('../src/render/propsV16.js', import.meta.url), 'utf8');
  assert.match(src, /text: 'Hazardous waste'/);
  assert.match(src, /text: 'General waste'/);
  for (const c of ['lv', 'en', 'et']) assert.ok(!Object.values(loc(c)).some((v) => /Hazardous waste|General waste/.test(v)), c);
});

test('igauņu valoda: sarakstā, visas atslēgas, kvestu un dialogu teksti pārtulkoti', () => {
  const index = JSON.parse(fs.readFileSync(new URL('../locales/index.json', import.meta.url), 'utf8'));
  assert.deepEqual(index.languages, ['lv', 'en', 'et']);
  const et = loc('et');
  const en = loc('en');
  assert.equal(et['meta.name'], 'Eesti');
  assert.equal(et['meta.htmlLang'], 'et');
  // kvestu mērķi, uzvednes, dialogi, saskarne – ne angliski
  const keys = Object.keys(en).filter((k) => /^(quest\.|dlg\.|ui\.(help|settings|jobs)|interact\.|msg\.|state\.)/.test(k));
  const same = keys.filter((k) => et[k] === en[k]);
  assert.deepEqual(same, []);
  const phrases = JSON.parse(fs.readFileSync(new URL('../locales/phrases/et.json', import.meta.url), 'utf8'));
  assert.ok(phrases.work.length >= 8 && phrases.life.length >= 8);
});

test('NPC ceļi pa daļām (planPathJob) = planPath; bfsJob pa daļām = bfs', () => {
  const { physics } = fresh();
  const S = BACKGROUND_MECHANICS.stations;
  const Y = H04.levels.y;
  for (const [a, b] of [[S[0], S[5]], [S[2], S[9]]]) {
    const from = { x: a.x, z: a.z, feet: Y[a.level] };
    const to = { x: b.x, z: b.z, feet: Y[b.level] };
    const ref = planPath(physics, H04, from, to);
    const job = planPathJob(physics, H04, from, to);
    let n = 0;
    while (!job.step(0.5)) n++;
    assert.deepEqual(job.path, ref, `${a.id} → ${b.id}`);
    assert.ok(n > 3, `${a.id} → ${b.id}: sadalīts vairākos kadros (${n})`);
  }
  const start = { x: H04.spawn.x, z: H04.spawn.z, feet: 0 };
  const goal = (x, z) => Math.hypot(x - 40, z - 100) < 0.5;
  const ref = bfs(physics, start, goal, { bounds: navBounds(H04), step: 0.5, path: true });
  const job = bfsJob(physics, start, goal, { bounds: navBounds(H04), step: 0.5, path: true });
  let res = null;
  while (!(res = job.run(100)));
  assert.deepEqual(res, ref);
});
