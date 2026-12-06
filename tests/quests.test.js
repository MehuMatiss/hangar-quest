// Platformas pie lidmašīnas durvīm, defekti, četru cilvēku stumšana un ievadkvesti (bez pārlūka).
import test from 'node:test';
import assert from 'node:assert/strict';
import { H04 } from '../src/layout/h04Layout.js';
import { buildWorldModel } from '../src/world/model.js';
import { Physics, PLAYER } from '../src/world/physics.js';
import { MovableSystem } from '../src/world/movables.js';
import { toWorld } from '../src/world/obb.js';
import { AccessSystem, emptyAccessProgress } from '../src/game/access.js';
import { DefectList, defectFromImpact, defectPose } from '../src/game/defects.js';
import { QuestRunner, equipmentTarget } from '../src/game/questRunner.js';
import { QUESTS, DIALOGS, INTRO_CHAIN, JOBS } from '../src/config/quests.js';
import { QUEST_CHARACTERS, CREW } from '../src/config/characters.js';
import { planPath } from '../src/game/npcBrain.js';
import fs from 'node:fs';

const Y = H04.levels.y;
const world = () => {
  const model = buildWorldModel(H04);
  const physics = new Physics(model);
  const movables = new MovableSystem(physics, H04);
  return { model, physics, movables, doors: model.aircraft.flatMap((a) => a.doors) };
};
const walk = (physics, st, vx, vz, secs) => {
  for (let i = 0; i < secs / 0.02; i++) physics.step(st, vx, vz, 0.02);
  return st;
};
const player = (x, z, feet = 0) => ({ x, z, feet, vy: 0, grounded: true, height: PLAYER.height, yaw: 0 });

test('durvju platforma: lēni piestumta pie A L1 – durvis atveras, pa kāpnēm uz klāja un iekšā salonā', () => {
  const { physics, movables, doors } = world();
  const p = movables.byId.get('MP-A1');
  movables.grab(p, 0);
  let impact = null;
  for (let i = 0; i < 400; i++) {
    const r = movables.drive(0.05, 1, 0, 0, { slow: true });
    if (r.impact) impact = r;
    if (r.touching) break;
  }
  assert.equal(impact, null, 'lēni piestumjot defekta nav');
  const d = movables.dockedDoor(p, doors);
  assert.equal(d?.id, 'A-L1');
  movables.release();
  // aizvērtas durvis – iekšā netiek
  const st = walk(physics, player(p.x, p.z + 2.5), 0, -2, 4);
  assert.ok(Math.abs(st.feet - 2.9) < 0.01, `uz klāja (feet ${st.feet})`);
  assert.ok(st.z > 26.9, 'durvis aizvērtas – salonā netiek');
  d.entry.active = false; // spēle atver durvis, kad platforma pielikta
  walk(physics, st, 0, -2, 0.8);
  walk(physics, st, 0, -1, Math.max(0, st.z - 25.0));
  assert.ok(Math.abs(st.z - 25.05) < 0.3 && Math.abs(st.feet - 2.9) < 0.01, `salonā, ejā (z ${st.z.toFixed(2)}, feet ${st.feet})`);
  // salonā pa eju starp sēdekļiem gar fizelāžu
  walk(physics, st, 2, 0, 3);
  assert.ok(st.x > p.x + 2, 'pa salona eju');
});

test('platforma: no sāniem uzkāpt nevar, zem klāja nevar, atkāpjoties nokāpj pa kāpnēm', () => {
  const { physics, movables } = world();
  const p = movables.byId.get('MP-A1');
  const side = walk(physics, player(p.x - 2.5, p.z), 3, 0, 2);
  assert.ok(side.x < p.x - p.hw, 'sānu margas aptur');
  assert.equal(side.feet, 0);
  const front = walk(physics, player(p.x, p.z - 3.0), 0, 2, 2);
  assert.ok(front.z < p.z - p.hd, 'no priekšas (zem klāja) netiek');
  const up = walk(physics, player(p.x, p.z + 2.5), 0, -2, 1.9);
  assert.ok(up.feet > 2.8, `uz klāja (${up.feet})`);
  walk(physics, up, 0, -2, 2);
  assert.equal(up.feet, 0, 'nepieliktai platformai no klāja priekšas var nokrist');
  walk(physics, up, 0, 2, 1); // atpakaļ zem klāja netiek
  assert.ok(up.z < p.z - p.hd + 0.01);
  Object.assign(up, { x: p.x, z: p.z + 2.5, feet: 0 });
  walk(physics, up, 0, -2, 1.9);
  walk(physics, up, 0, 2, 3);
  assert.equal(up.feet, 0, 'pa kāpnēm lejā');
});

test('trieciens: ātri ietriecoties lidmašīnā paliek defekts (saglabājas, ir uz fizelāžas)', () => {
  const { movables } = world();
  const p = movables.byId.get('MP-A1');
  movables.grab(p, 0);
  let imp = null;
  for (let i = 0; i < 200 && !imp; i++) imp = movables.drive(0.05, 1, 0, 0).impact || null;
  assert.ok(imp, 'trieciens reģistrēts');
  const list = new DefectList();
  const d = list.add(defectFromImpact(H04, imp, 3.15, 'dent'));
  assert.equal(d.aircraft, 'A');
  const pose = defectPose(H04, d);
  assert.ok(Math.abs(pose.z - 26.9) < 0.2, `uz fizelāžas sāna (z ${pose.z.toFixed(2)})`);
  // atkārtots trieciens tajā pašā vietā – jauns defekts neveidojas
  list.add(defectFromImpact(H04, imp, 3.15, 'dent'));
  assert.equal(list.items.length, 1);
  const again = new DefectList(list.serialize());
  assert.ok(again.repair(d.id) && again.get(d.id).repaired);
});

test('smagā platforma: vienam nekustas; ar 3 palīgiem stumj taisni uz priekšu', () => {
  const { movables } = world();
  const p = movables.byId.get('MP-A2');
  assert.equal(movables.grab(p, 0).reason, 'crew');
  movables.setCrew(p, [1, 2, 3]);
  assert.ok(movables.grab(p, 0).ok);
  assert.equal(movables.nearestGrip(...Object.values(movables.gripWorld(p, 1)), 0), null, 'aizņemto stūri satvert nevar');
  const x0 = p.x;
  const z0 = p.z;
  for (let i = 0; i < 40; i++) movables.drive(0.05, 1, 0, 0);
  assert.ok(p.z > z0 + 0.5 && Math.abs(p.x - x0) < 1e-6, 'taisni uz priekšu (+z, pret A)');
  // palīgs atlaiž – stāv
  movables.setCrew(p, [1, 2]);
  const z1 = p.z;
  const r = movables.drive(0.05, 1, 0, 0);
  assert.equal(r.blocked, 'crew');
  assert.equal(p.z, z1);
});

// ---------------------------------------------------------------- kvesti ar viltotiem tēliem (bez Three.js)

class FakeNpcs {
  constructor(physics) {
    this.physics = physics;
    this.quest = QUEST_CHARACTERS.map((c) => ({ id: c.id, cfg: c, x: c.x, z: c.z, feet: Y[c.level], mode: 'idle', visible: true }));
    this.crew = CREW.map((c) => ({ id: c.id, cfg: c, x: 0, z: 0, feet: 0, mode: 'idle', visible: false }));
    this.pending = [];
    this.said = [];
  }
  byId(id) { return [...this.quest, ...this.crew].find((n) => n.id === id) || null; }
  show(n, on = true) { n.visible = on; }
  teleport(n, x, z, feet = 0) { Object.assign(n, { x, z, feet, mode: 'idle' }); }
  walkTo(n, to, { onArrive } = {}) {
    // tāpat kā spēlē – ceļam jāeksistē (kāpnes, platformas), tad tēls „aiziet” nākamajā kadrā
    const path = planPath(this.physics, H04, n, to, { step: 0.25 });
    if (!path) throw new Error(`${n.id}: nav ceļa uz ${to.x},${to.z},${to.feet}`);
    n.mode = 'walk';
    this.pending.push(() => { Object.assign(n, { x: to.x, z: to.z, feet: to.feet ?? 0, mode: 'idle' }); onArrive?.(n); });
  }
  goHome(n) { this.walkTo(n, { x: n.cfg.x, z: n.cfg.z, feet: 0 }); }
  follow(n) { n.mode = 'follow'; }
  attach(n) { n.mode = 'attach'; }
  stop(n) { n.mode = 'idle'; }
  tick(player) {
    const p = this.pending.splice(0);
    for (const f of p) f();
    for (const n of [...this.quest, ...this.crew]) if (n.mode === 'follow') Object.assign(n, { x: player.x - 1.5, z: player.z, feet: player.feet });
  }
}
const fakeDialog = () => ({
  open: null, cb: null,
  isOpen() { return !!this.open; },
  openFn(id, cb) { this.open = id; this.cb = cb; },
  finish() { const cb = this.cb; this.open = null; this.cb = null; cb?.(); },
});

function setup() {
  const w = world();
  const st = player(50, 106);
  const npcs = new FakeNpcs(w.physics);
  const access = new AccessSystem(H04, emptyAccessProgress());
  const defects = new DefectList();
  const dialog = fakeDialog();
  dialog.open = null;
  const dlg = { isOpen: () => dialog.isOpen(), open: (id, cb) => dialog.openFn(id, cb) };
  const accessDoors = w.model.dynamic.filter((d) => d.kind === 'accessDoor').map((d) => ({ id: d.id, x: (d.x0 + d.x1) / 2, z: (d.z0 + d.z1) / 2 }));
  const inv = { clothes: false, pump: false };
  let outfit = 'casual';
  const actions = {
    takeClothes: () => { inv.clothes = true; },
    changeClothes: () => { inv.clothes = false; outfit = 'uniform'; },
    startToolstoreTraining: () => access.startTraining('toolstore'),
    giveCard: () => access.completeTraining('toolstore'),
    setupMeeting: () => { npcs.teleport(npcs.byId('danny'), 46.8, -18.6); npcs.crew.forEach((n) => { n.visible = true; npcs.teleport(n, n.cfg.meet.x, n.cfg.meet.z); }); },
    releaseHeld: () => w.movables.release(),
    crewStandBy: (s) => { w.movables.setCrew(w.movables.byId.get(s.platform), []); },
    samFollow: () => npcs.follow(npcs.byId('sam')),
    crewDismiss: () => {},
    pumpPickup: () => { inv.pump = true; }, pumpDeliver: () => { inv.pump = false; }, pumpConnect: () => {},
  };
  const runner = new QuestRunner(QUESTS, {
    layout: H04, Y, player: st, npcs, movables: w.movables, access, defects, dialog: dlg, accessDoors, actions,
    flash: () => {}, sayKey: (id, key) => npcs.said.push([id, key]),
    defectFromImpact: (at, y, kind) => defectFromImpact(H04, at, y, kind),
    inRoom: (level, id) => { const r = H04.rooms.find((q) => q.level === level && q.id === id); return st.x > r.x[0] && st.x < r.x[1] && st.z > r.z[0] && st.z < r.z[1] && Math.abs(st.feet - Y[level]) < 1; },
  }, { chain: INTRO_CHAIN, jobs: JOBS });
  const frame = (n = 1, input = {}) => { for (let i = 0; i < n; i++) { npcs.tick(st); runner.update(0.1, { ePressed: false, eHeld: false, ...input }); } };
  const at = (x, z, feet = 0) => Object.assign(st, { x, z, feet });
  return { ...w, st, npcs, access, defects, dialog, runner, frame, at, inv, outfit: () => outfit };
}

test('dialogu un kvestu dati: visas atslēgas abās valodās, visi dialogi un tēli eksistē', () => {
  const loc = (c) => JSON.parse(fs.readFileSync(new URL(`../locales/${c}.json`, import.meta.url), 'utf8'));
  const lv = loc('lv');
  const en = loc('en');
  const keys = [];
  for (const [id, q] of Object.entries(QUESTS)) {
    keys.push(`quest.${id}.title`, `quest.${id}.complete`);
    for (const s of q.steps) {
      keys.push(`quest.${id}.${s.id}.text`);
      if (s.type === 'interact') keys.push(`quest.${id}.${s.id}.prompt`);
      if (s.dialog) assert.ok(DIALOGS[s.dialog], `dialogs ${s.dialog}`);
      for (const p of s.points || []) keys.push(p.say);
    }
  }
  for (const d of Object.values(DIALOGS)) {
    keys.push(...d.lines);
    for (const c of d.choices || []) keys.push(c.say, ...(c.reply || []));
  }
  for (const j of JOBS) keys.push(`job.${j.id}`);
  for (const k of keys) {
    assert.ok(k in lv, `lv trūkst ${k}`);
    assert.ok(k in en, `en trūkst ${k}`);
  }
  assert.equal(en['dlg.pete.q.fit'], 'Do I get a uniform that fits?');
  assert.equal(en['dlg.pete.a.fit'], 'You get a uniform. Let’s see how the rest of that sentence goes.');
});

test('Pete kvests: sasveicināties → drēbes (34) → pārģērbties (24) → atpakaļ pie Pete', () => {
  const q = setup();
  q.runner.restore(null);
  assert.equal(q.runner.active.id, 'intro-pete');
  assert.ok(q.runner.onTalk('pete'));
  assert.equal(q.dialog.open, 'pete.welcome');
  q.dialog.finish();
  assert.equal(q.runner.step.id, 'clothes');
  const t1 = q.runner.target();
  q.at(t1.x, t1.z, Y[1]);
  q.frame(1, { ePressed: true });
  assert.ok(q.inv.clothes);
  const t2 = q.runner.target();
  q.at(t2.x, t2.z, Y[1]);
  q.frame(25, { eHeld: true });
  assert.equal(q.outfit(), 'uniform');
  assert.equal(q.runner.step.id, 'back');
  q.runner.onTalk('pete');
  q.dialog.finish();
  assert.ok(q.runner.completed.includes('intro-pete'));
  assert.equal(q.runner.active.id, 'intro-toolstore');
  // darba drēbju un skapīšu vietas ir sasniedzamas no ieejas
  // v19: mērķi var būt no plānojuma objektiem (equip) – tad ņem objekta priekšu
  const steps = QUESTS['intro-pete'].steps.filter((x) => x.target || x.equip);
  assert.equal(steps.length, 2);
  for (const s of steps) {
    const tg = s.target || equipmentTarget(H04, s.equip, s.r);
    assert.ok(tg, `${s.id}: objekts ${s.equip} plānojumā`);
    const p = planPath(q.physics, H04, { x: 50, z: 106, feet: 0 }, { x: tg.x, z: tg.z, feet: Y[tg.level] });
    assert.ok(p, `${s.id} nav sasniedzams`);
  }
});

test('Toolstore kvests: pieklauvēt → Tony ielaiž un izrāda → karte → no ārpuses atver pats; piekļuve paliek', () => {
  const q = setup();
  q.runner.restore({ completed: ['intro-pete'] });
  assert.equal(q.access.state('toolstore'), 'training', 'apmācība sākas ar kvestu');
  q.runner.onDoor('toolstore-main', 'trainer');
  assert.equal(q.runner.step.id, 'tour');
  const tony = q.npcs.byId('tony');
  let guard = 0;
  while (q.runner.step?.id === 'tour' && guard++ < 400) {
    q.at(tony.x - 1.5, tony.z); // spēlētājs seko Tony
    q.frame(1);
  }
  const told = q.npcs.said.filter(([id]) => id === 'tony').map(([, k]) => k);
  for (const k of ['entrance', 'drill', 'torque', 'toolbox', 'defects', 'card']) assert.ok(told.includes(`dlg.tony.tour.${k}`), `Tony parāda: ${k}`);
  assert.equal(q.access.state('toolstore'), 'card');
  assert.equal(q.runner.step.id, 'exit');
  q.runner.onDoor('toolstore-main', 'exit'); // iziešana no iekšpuses kvestu nepabeidz
  assert.equal(q.runner.step.id, 'exit');
  q.runner.onDoor('toolstore-main', 'card');
  assert.ok(q.runner.completed.includes('intro-toolstore'));
  assert.equal(q.runner.active.id, 'intro-danny');
  assert.equal(q.access.state('toolstore'), 'card', 'piekļuve paliek');
});

test('Danny kvests: sapulce → 4 stumj (spēlētājs atstāj stūri un atgriežas) → epizode → apskate → Sam → uzlika', () => {
  const q = setup();
  q.runner.restore({ completed: ['intro-pete', 'intro-toolstore'] });
  assert.equal(q.runner.step.id, 'meeting');
  q.frame(1);
  assert.equal(q.dialog.open, null, 'dialogs sākas tikai sapulces telpā');
  q.at(46.8, -15.5);
  q.frame(1);
  assert.equal(q.dialog.open, 'danny.meeting');
  q.dialog.finish();
  assert.equal(q.runner.step.id, 'push');
  q.frame(2); // brigāde ieņem stūrus
  const item = q.movables.byId.get('MP-A2');
  assert.deepEqual([...item.crewHeld].sort(), [1, 2, 3]);
  // spēlētājs satver savu stūri un stumj
  assert.ok(q.movables.grab(item, 0).ok);
  for (let i = 0; i < 20; i++) q.movables.drive(0.1, 1, 0, 0);
  // atstāj stūri uz brīdi – platforma stāv, kvests turpinās
  q.movables.release();
  const zMid = item.z;
  q.frame(5);
  assert.equal(item.z, zMid);
  assert.equal(q.runner.step.id, 'push');
  assert.ok(q.movables.grab(item, 0).ok, 'var atgriezties savā stūrī');
  let guard = 0;
  while (q.runner.step.id === 'push' && guard++ < 400) {
    const dz = 20.25 - item.z;
    q.movables.drive(0.1, Math.max(-1, Math.min(1, dz / 0.035)), 0, 0);
    q.frame(1);
  }
  assert.equal(q.runner.step.id, 'roll');
  guard = 0;
  while (q.runner.step.id === 'roll' && guard++ < 200) q.frame(1);
  const did = q.runner.flags.dannyDefect;
  const d = q.defects.get(did);
  assert.ok(d && d.kind === 'scratchDent' && d.aircraft === 'A' && !d.repaired, 'skrāpējums + iespiedums');
  assert.ok(q.movables.dockedDoor(item, q.doors)?.id === 'A-R1', 'platforma pie R1 durvīm');
  // apskate: no zemes nepietiek, jāuzkāpj uz klāja
  const pose = defectPose(H04, d);
  q.at(pose.x, pose.z - 2.0, 0);
  q.frame(2);
  assert.equal(q.runner.step.id, 'inspect');
  const up = walk(q.physics, player(item.x, item.z - item.hd - 0.5), 0, 2, 3);
  assert.ok(up.feet > 2.8, `uz klāja (${up.feet})`);
  q.at(up.x, up.z, up.feet);
  q.frame(1);
  assert.equal(q.runner.step.id, 'report');
  q.runner.onTalk('danny');
  q.dialog.finish();
  assert.equal(q.runner.step.id, 'fetchSam');
  q.runner.onTalk('sam');
  q.dialog.finish();
  assert.equal(q.runner.step.id, 'escort');
  // spēlētājs aiziet tālu – Sam atpaliek, kvests gaida
  q.npcs.byId('sam').mode = 'follow';
  q.at(20, 60);
  q.npcs.byId('sam').mode = 'idle';
  q.frame(3);
  assert.equal(q.runner.step.id, 'escort');
  q.npcs.follow(q.npcs.byId('sam'));
  const base = toWorld(q.movables.obb(item), 0, -item.hd - 0.8);
  q.at(base.x + 1.0, base.z);
  q.frame(2);
  assert.equal(q.runner.step.id, 'repair');
  guard = 0;
  while (q.runner.step.id === 'repair' && guard++ < 200) q.frame(1);
  assert.ok(q.defects.get(did).repaired, 'uzlika uzlikta');
  q.runner.onTalk('danny');
  q.dialog.finish();
  assert.ok(q.runner.introsDone());
  assert.equal(q.runner.active, null);
  // darbu saraksts: sūkņa darbs brīvā secībā
  q.runner.start('pump');
  assert.equal(q.runner.step.id, 'pickup');
  assert.ok(q.runner.target().level === 1);
});

test('kvests turpinās pēc saglabājuma ielādes katrā Danny solī', () => {
  for (let i = 0; i < QUESTS['intro-danny'].steps.length; i++) {
    const q = setup();
    q.defects.add({ id: 'D1', aircraft: 'A', u: 6.45, side: -1, y: 3.2, kind: 'scratchDent', repaired: false });
    q.runner.restore({ active: { id: 'intro-danny', index: i }, completed: ['intro-pete', 'intro-toolstore'], flags: { dannyDefect: 'D1' } });
    assert.equal(q.runner.active.index, i);
    assert.ok(q.runner.target(), `solis ${q.runner.step.id}: ir mērķis`);
  }
});
