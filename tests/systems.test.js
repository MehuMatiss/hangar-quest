// Spēles sistēmu testi: pārvietojamie objekti, durvju piekļuve + saglabāšana, tēli un frāzes.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { H04 } from '../src/layout/h04Layout.js';
import { buildWorldModel } from '../src/world/model.js';
import { Physics, PLAYER } from '../src/world/physics.js';
import { MovableSystem } from '../src/world/movables.js';
import { AccessSystem, emptyAccessProgress } from '../src/game/access.js';
import { makeSave, writeSave, readSave, SAVE_KEY } from '../src/game/save.js';
import { QUEST_CHARACTERS, BACKGROUND_MECHANICS, SPEECH } from '../src/config/characters.js';
import { stationAllowed, pickStation, planPath, SpeechScheduler, phraseList } from '../src/game/npcBrain.js';
import { bfs, navBounds } from '../src/world/nav.js';

const fresh = () => {
  const model = buildWorldModel(H04);
  const physics = new Physics(model);
  return { model, physics, mv: new MovableSystem(physics, H04) };
};
const memStorage = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
};

test('pārvietojamie objekti: visi tipi, sākuma vietas brīvas, katram ir izmantojams satveršanas punkts', () => {
  const { mv } = fresh();
  const types = new Set(mv.items.map((i) => i.type));
  for (const t of ['doorPlatform', 'wingPlatform', 'workbench', 'toolCart']) assert.ok(types.has(t), t);
  for (const it of mv.items) {
    assert.equal(mv.collides(it, it), null, `${it.id} sākuma vietā sadursme`);
    // v19: nekustīgas platformas bez satveršanas punktiem; v22: R2/L2 (crewCall) – 4 stūri, stumj tikai ar brigādi
    if (it.cfg.fixed && !it.cfg.crewCall) { assert.equal(it.grips.length, 0, `${it.id}: nekustīgai platformai nav satveršanas punktu`); continue; }
    if (it.cfg.crewCall) { assert.equal(it.grips.length, 4, `${it.id}: 4 stūri`); assert.equal(it.cfg.crew, 4); }
    const ok = it.grips.some((g, gi) => { const p = mv.gripWorld(it, gi); return mv.playerFits(it, p.x, p.z, it.y); });
    assert.ok(ok, `${it.id}: nav neviena satveršanas punkta, kur var nostāties`);
  }
});

test('durvju platforma: satvert, lēni stumt, pagriezt, apstājas pie lidmašīnas un sienas, atlaist', () => {
  const { mv, physics } = fresh();
  const p = mv.byId.get('MP-A1');
  const g = mv.nearestGrip(p.x, p.z + 2.25, 0);
  assert.equal(g.item.id, 'MP-A1');
  assert.ok(mv.grab(g.item, g.gi).ok);
  // spēlētājs nevar iziet cauri platformai, bet turot to – fizika to neskaita
  assert.equal(physics.blocked(p.x, p.z, 0), true);
  assert.equal(physics.blocked(p.x, p.z, 0, PLAYER.radius, PLAYER.height, p.entry), false);
  // stumj pret fizelāžu (uz ziemeļiem): apstājas, nepārklājas
  const z0 = p.z;
  let last = null;
  for (let i = 0; i < 200; i++) last = mv.drive(0.05, 1, 0, 0);
  assert.equal(last.blocked, 'aircraft', `bloķētājs: ${last.blocked}`);
  assert.ok(p.z < z0 && p.z - 1.8 >= 26.98 - 1e-6, `priekša pie fizelāžas, z ${p.z.toFixed(2)}`);
  assert.ok(Math.abs((z0 - p.z) / (200 * 0.05)) < 0.56, 'lēni (≤ 0.55 m/s)');
  // pavelk atpakaļ un pagriež
  for (let i = 0; i < 40; i++) mv.drive(0.05, -1, 0, 0);
  const a0 = p.angle;
  for (let i = 0; i < 20; i++) mv.drive(0.05, 0, 1, 0);
  assert.ok(Math.abs(p.angle - a0) > 0.2, 'pagriežas');
  // spēlētājs paliek satveršanas punktā
  const gp = mv.gripWorld(p, g.gi);
  assert.ok(mv.playerFits(p, gp.x, gp.z, 0));
  mv.release();
  assert.equal(mv.held, null);
});

test('ratiņi apstājas pie sienas un pie cita objekta; nevar uzbraukt kāpnēs', () => {
  const { mv } = fresh();
  const c = mv.byId.get('TC-N1'); // pie zāles ziemeļu sienas
  mv.grab(c, 0);
  // stumj uz −x pa sienu līdz WB-N2 (x 38…40) – jāapstājas pie galda
  let r = null;
  for (let i = 0; i < 300; i++) r = mv.drive(0.05, 1, 0, 0);
  assert.ok(['movable', 'equipment', 'wall'].includes(r.blocked), `bloķētājs ${r.blocked}`);
  mv.release();
  // pagriež pret sienu: grozot nedrīkst ieiet sienā
  const w = mv.byId.get('WB-N1');
  mv.grab(w, 1);
  for (let i = 0; i < 200; i++) mv.drive(0.05, 0, 1, 0);
  assert.equal(mv.collides(w, w), null);
  mv.release();
  // kāpnes: objekts uz G2 kāpnēm (zemie pakāpieni pie apakšas z 48,25) netiek novietots.
  // v17: zem augstajiem pakāpieniem (z 44 – brīvs 2,3 m) zems objekts drīkst atrasties – tur kāpņu apakšā vairs nav kastes.
  const pose = { x: 62.5, z: 47.3, angle: 0 };
  assert.equal(mv.collides(c, pose) !== null, true);
});

test('pārvietojamo objektu pozas saglabājas un atjaunojas', () => {
  const a = fresh();
  const p = a.mv.byId.get('WP-A');
  a.mv.grab(p, 0);
  for (let i = 0; i < 30; i++) a.mv.drive(0.05, -1, 1, 0);
  const saved = a.mv.serialize();
  const b = fresh();
  assert.equal(b.mv.restore(saved), b.mv.items.length);
  const q = b.mv.byId.get('WP-A');
  assert.ok(Math.abs(q.x - p.x) < 1e-3 && Math.abs(q.angle - p.angle) < 1e-3);
});

test('Toolstore piekļuve: trīs stāvokļi (pieklauvēt → Tony ielaiž → karte), iziet var vienmēr', () => {
  const acc = new AccessSystem(H04, emptyAccessProgress());
  assert.equal(acc.state('toolstore'), 'locked');
  assert.deepEqual(acc.doorAction('toolstore', false), { action: 'knock', promptKey: 'interact.door.knock' });
  assert.equal(acc.opens('knock'), false);
  assert.equal(acc.completeTraining('toolstore'), false, 'bez apmācības karti nedod');
  assert.ok(acc.startTraining('toolstore'));
  assert.equal(acc.state('toolstore'), 'training');
  assert.equal(acc.doorAction('toolstore', false).action, 'trainer');
  assert.equal(acc.opens('trainer'), true);
  assert.ok(acc.completeTraining('toolstore'));
  assert.equal(acc.state('toolstore'), 'card');
  assert.equal(acc.doorAction('toolstore', false).action, 'card');
  assert.equal(acc.doorAction('toolstore', true).action, 'exit');
  assert.ok(acc.inside('toolstore', 78, 50, 0));
  assert.ok(!acc.inside('toolstore', 66, 50, 0));
  assert.deepEqual(acc.rulesForTrainer('tony'), ['toolstore']);
});

test('aizvērtas piekļuves durvis bloķē; abas Toolstore durvis ir slēgtas', () => {
  const { model, physics } = fresh();
  const doors = model.dynamic.filter((d) => d.kind === 'accessDoor');
  assert.deepEqual(doors.map((d) => d.id).sort(), ['toolstore-11', 'toolstore-main']);
  const main = doors.find((d) => d.id === 'toolstore-main');
  assert.equal(physics.blocked(71, 48.9, 0, 0.25), true);
  main.active = false;
  assert.equal(physics.blocked(71, 48.9, 0, 0.25), false);
});

test('piekļuve saglabājas kopā ar spēles progresu (arī ja plānojums mainās)', () => {
  const storage = memStorage();
  for (const stage of ['locked', 'training', 'card']) {
    const acc = new AccessSystem(H04, emptyAccessProgress());
    if (stage !== 'locked') acc.startTraining('toolstore');
    if (stage === 'card') acc.completeTraining('toolstore');
    writeSave(storage, makeSave({ layoutVersion: H04.version, quests: { active: { id: 'pump', index: 2 }, completed: ['intro-pete'], flags: {} }, inventory: { pump: true }, outfit: 'uniform', access: acc.progress, defects: [{ id: 'D1', aircraft: 'A', u: 6, side: -1, y: 3.2, kind: 'dent', repaired: false }], movables: { 'WP-A': { x: 47, z: 37, a: 0.3 } }, player: { x: 50, z: 100, feet: 0, yaw: 0 } }));
    const loaded = readSave(storage, H04.version);
    const acc2 = new AccessSystem(H04, loaded.access);
    assert.equal(acc2.state('toolstore'), stage, `stāvoklis pēc ielādes: ${stage}`);
    assert.equal(loaded.quests.active.index, 2);
    assert.equal(loaded.outfit, 'uniform');
    assert.equal(loaded.defects[0].kind, 'dent');
    assert.equal(loaded.inventory.pump, true);
    assert.ok(loaded.movables['WP-A']);
    // cits plānojums: progress paliek, pozas – nē
    const other = readSave(storage, 'cits-plānojums');
    assert.equal(new AccessSystem(H04, other.access).state('toolstore'), stage);
    assert.deepEqual(other.movables, {});
    assert.equal(other.player, null);
  }
  storage.setItem(SAVE_KEY, '{bojāts');
  assert.equal(readSave(storage, H04.version), null);
});

test('kvesta tēli: brīvās vietās, sasniedzami, netraucē kvesta mērķiem un maršrutiem', () => {
  const { physics, model } = fresh();
  const Y = H04.levels.y;
  const targets = H04.quest.steps.map((s) => s.target);
  for (const c of QUEST_CHARACTERS) {
    assert.equal(physics.blocked(c.x, c.z, Y[c.level], 0.35), false, `${c.id} stāv šķērslī`);
    for (const t of targets) if (t.level === c.level) assert.ok(Math.hypot(t.x - c.x, t.z - c.z) > t.r + 1.0, `${c.id} pārāk tuvu mērķim ${t.x},${t.z}`);
    for (const seg of H04.quest.route.filter((q) => q.level === c.level)) {
      for (let i = 0; i < seg.path.length - 1; i++) {
        const [a, b] = [seg.path[i], seg.path[i + 1]];
        const L2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2;
        const tt = Math.max(0, Math.min(1, ((c.x - a[0]) * (b[0] - a[0]) + (c.z - a[1]) * (b[1] - a[1])) / L2));
        const d = Math.hypot(c.x - (a[0] + tt * (b[0] - a[0])), c.z - (a[1] + tt * (b[1] - a[1])));
        assert.ok(d >= 1.0, `${c.id} uz kvesta koridora ${seg.id} (${d.toFixed(2)} m)`);
      }
    }
    // piekļuves durvis atvērtas (Tony stāv Toolstore iekšpusē)
    for (const d of physics.dynamic) if (d.kind === 'accessDoor') d.active = false;
    const res = bfs(physics, { x: H04.spawn.x, z: H04.spawn.z, feet: 0 }, (x, z, f) => Math.abs(f - Y[c.level]) < 0.05 && Math.hypot(x - c.x, z - c.z) < 1.6, { bounds: navBounds(H04) });
    assert.ok(res.found, `${c.id} nav sasniedzams`);
  }
  assert.deepEqual(QUEST_CHARACTERS.map((c) => c.id).sort(), ['danny', 'pete', 'sam', 'tony']);
  assert.ok(model);
});

test('fona mehāniķi: darba vietas brīvas, sasniedzamas; tās pie aktīvā mērķa netiek izvēlētas', () => {
  const { physics } = fresh();
  const st = BACKGROUND_MECHANICS.stations;
  for (const s of st) assert.equal(physics.blocked(s.x, s.z, 0, 0.35), false, `${s.id} šķērslī`);
  // ceļš starp divām attālām darba vietām
  const path = planPath(physics, H04, { ...st[0], feet: 0 }, { ...st[st.length - 1], feet: 0 });
  assert.ok(path && path.length >= 2);
  // aizliegtais punkts (piem., kvesta mērķis) izslēdz tuvās darba vietas
  const avoid = [{ x: st[0].x, z: st[0].z, level: 0, r: 0 }];
  assert.equal(stationAllowed(st[0], avoid, 4), false);
  for (let i = 0; i < 50; i++) assert.notEqual(pickStation(st, avoid, 4).id, st[0].id);
  // visām kvesta mērķu vietām: ne viena atļauta darba vieta tuvāk par avoidRadius
  const targets = H04.quest.steps.map((s) => ({ ...s.target }));
  for (const s of st) for (const t of targets) if (Math.hypot(t.x - s.x, t.z - s.z) < BACKGROUND_MECHANICS.avoidRadius) assert.equal(stationAllowed(s, [t], BACKGROUND_MECHANICS.avoidRadius), false);
});

test('frāzes: latviešu, angļu un igauņu saraksti, atstarpes starp frāzēm', () => {
  for (const code of ['lv', 'en', 'et']) {
    const data = JSON.parse(fs.readFileSync(new URL(`../locales/phrases/${code}.json`, import.meta.url), 'utf8'));
    const list = phraseList(data);
    assert.ok(data.work.length >= 8 && data.life.length >= 8, code);
    assert.ok(list.every((p) => p.length <= 70), `${code}: frāzes īsas`);
  }
  const sp = new SpeechScheduler(SPEECH);
  assert.ok(sp.canSpeak('a', 100));
  sp.mark('a', 100);
  assert.ok(!sp.canSpeak('b', 100 + SPEECH.minGapSeconds - 1), 'kopējā atstarpe');
  assert.ok(sp.canSpeak('b', 100 + SPEECH.minGapSeconds));
  assert.ok(!sp.canSpeak('a', 100 + SPEECH.minGapSeconds), 'viena tēla atstarpe');
  assert.ok(sp.canSpeak('a', 100 + SPEECH.perNpcSeconds));
});
