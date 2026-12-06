// v19: kustība sarunu laikā (dialogs nebloķē, aizejot – pārtraukts bez soļa pabeigšanas, atsākams),
// plānojums pēc docs/plans/plan-1st-floor - updated2.png un plan-2nd-floor - updated2.png,
// nekustīgas ieejas platformas pie A un C R2/L2 durvīm (4 maršruti: grīda → klājs → durvis → salons → atpakaļ).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { H04, MOVABLE_TYPES } from '../src/layout/h04Layout.js';
import { buildWorldModel, aircraftTypeOf } from '../src/world/model.js';
import { Physics, PLAYER } from '../src/world/physics.js';
import { MovableSystem } from '../src/world/movables.js';
import { DialogBox } from '../src/game/dialog.js';
import { QuestRunner, equipmentTarget } from '../src/game/questRunner.js';
import { QUESTS, DIALOGS, INTRO_CHAIN, JOBS } from '../src/config/quests.js';
import { planPath } from '../src/game/npcBrain.js';
import { rectOverlap } from '../src/world/geom.js';

const en = JSON.parse(fs.readFileSync(new URL('../locales/en.json', import.meta.url), 'utf8'));
const lv = JSON.parse(fs.readFileSync(new URL('../locales/lv.json', import.meta.url), 'utf8'));
const et = JSON.parse(fs.readFileSync(new URL('../locales/et.json', import.meta.url), 'utf8'));
const Y = H04.levels.y;
const DT = 1 / 60;
const player = (x, z, feet = 0) => ({ x, z, feet, vy: 0, grounded: true, height: PLAYER.height });
const run = (ph, st, vx, vz, secs) => {
  for (let i = 0; i < secs / DT; i++) ph.step(st, vx, vz, DT, false);
  return st;
};
const walkTo = (ph, st, x, z, speed = 1.5) => {
  const d = Math.hypot(x - st.x, z - st.z);
  if (d < 1e-3) return st;
  return run(ph, st, ((x - st.x) / d) * speed, ((z - st.z) / d) * speed, d / speed);
};
const room = (level, id) => H04.rooms.find((r) => r.level === level && r.id === id);
const inRoomRect = (e, r) => e.rect.x0 >= r.x[0] - 1e-6 && e.rect.x1 <= r.x[1] + 1e-6 && e.rect.z0 >= r.z[0] - 1e-6 && e.rect.z1 <= r.z[1] + 1e-6;

// ------------------------------------------------------------------ 1. dialogs un kustība
function fakeEl() {
  return { classList: { hidden: true, add() { this.hidden = true; }, remove() { this.hidden = false; } }, innerHTML: '', addEventListener() {} };
}
const newDialog = () => new DialogBox(fakeEl(), { t: (k) => k, nameOf: (id) => id, dialogs: DIALOGS });

test('dialogs nebloķē kustību: WASD, Shift, C, bultiņas paliek spēlei; 1–9 un E/Space/Enter – dialogam', () => {
  const d = newDialog();
  d.open('pete.welcome');
  for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'KeyC', 'ArrowUp', 'ArrowLeft', 'KeyM']) assert.equal(d.key(k), false, `${k} – spēlei`);
  assert.equal(d.key('KeyE'), true);
  assert.equal(d.key('Enter'), true);
  // izvēles brīdī cipari pieder dialogam
  while (!d.state().options.length) d.advance();
  assert.equal(d.key('Digit1'), true);
  const src = fs.readFileSync(new URL('../src/game/main.js', import.meta.url), 'utf8');
  assert.ok(!src.includes('if (dialog.isOpen()) { f = 0; r = 0; }'), 'kustība dialoga laikā netiek nonullēta');
  assert.ok(!/if \(dialog\.isOpen\(\)\) \{\s*if \(!ev\.repeat\) dialog\.key\(ev\.code\);\s*keys\.clear\(\);/.test(src), 'taustiņi dialoga laikā netiek notīrīti');
  assert.match(src, /checkDialogRange\(\)/);
});

test('aiziešana pārtrauc sarunu bez onEnd; atsākot – tā pati rinda; pabeidzot – onEnd vienreiz', () => {
  const d = newDialog();
  let ended = 0;
  let aborted = 0;
  d.open('pete.welcome', () => ended++, { onAbort: () => aborted++ });
  d.advance(); // otrā rinda
  const line = d.state().line.key;
  assert.equal(line, 'dlg.pete.welcome2');
  assert.equal(d.abort(), true);
  assert.equal(d.isOpen(), false);
  assert.equal(ended, 0, 'aiziešana sarunu nepabeidz');
  assert.equal(aborted, 1);
  assert.ok(d.isSuspended('pete.welcome'));
  d.open('pete.welcome', () => ended++);
  assert.equal(d.state().line.key, line, 'turpinās no tās pašas rindas');
  // izvēles: jautājums, kas jau uzdots pirms aiziešanas, paliek uzdots
  d.advance();
  d.choose(1); // fit
  d.abort();
  d.open('pete.welcome', () => ended++);
  while (!d.state().choosing) d.advance();
  assert.ok(!d.state().options.includes('dlg.pete.q.fit'), 'uzdotais jautājums neatkārtojas');
  const okIdx = d.state().options.indexOf('dlg.pete.q.ok') + 1;
  d.choose(okIdx);
  while (d.isOpen()) d.advance();
  assert.equal(ended, 1);
  assert.equal(d.isSuspended('pete.welcome'), false);
});

function questCtx(dialog, inRoomFn = () => false) {
  const st = player(52.5, 103, 0);
  const npc = { id: 'pete', x: 52.5, z: 101.5, feet: 0 };
  return {
    st,
    ctx: {
      layout: H04, Y, player: st, dialog,
      npcs: { byId: (id) => ({ ...npc, id }), teleport() {}, show() {}, crew: [] },
      actions: new Proxy({}, { get: () => () => {} }),
      flash() {}, sayKey() {},
      inRoom: inRoomFn,
    },
  };
}

test('kvesta saruna: aiziešana nepabeidz soli; atgriežoties – saruna turpinās; pabeidzot – nākamais solis', () => {
  const dialog = newDialog();
  const { ctx } = questCtx(dialog);
  const r = new QuestRunner(QUESTS, ctx, { chain: INTRO_CHAIN, jobs: JOBS });
  r.start('intro-pete');
  assert.equal(r.step.id, 'meet');
  assert.ok(r.onTalk('pete'));
  assert.ok(dialog.isOpen());
  dialog.advance();
  dialog.abort(); // spēlētājs aizgāja
  for (let i = 0; i < 10; i++) r.update(0.1, {});
  assert.equal(r.step.id, 'meet', 'solis nav pabeigts');
  assert.ok(!r.completed.includes('intro-pete'));
  assert.ok(r.onTalk('pete'), 'sarunu var atsākt');
  assert.equal(dialog.state().line.key, 'dlg.pete.welcome2');
  while (!dialog.state().choosing) dialog.advance();
  dialog.choose(dialog.state().options.indexOf('dlg.pete.q.ok') + 1);
  while (dialog.isOpen()) dialog.advance();
  assert.equal(r.step.id, 'clothes');
});

test('sapulce (auto: telpa 31): izejot no telpas – nepabeigta, ienākot atkal – turpinās', () => {
  const dialog = newDialog();
  let inside = true;
  const { ctx } = questCtx(dialog, () => inside);
  const r = new QuestRunner(QUESTS, ctx, { chain: INTRO_CHAIN, jobs: JOBS });
  r.start('intro-danny');
  r.update(0.1, {});
  assert.ok(dialog.isOpen());
  assert.deepEqual(dialog.anchor(), { room: { level: 0, room: '31' } }, 'saruna piesaistīta telpai');
  dialog.advance();
  inside = false;
  dialog.abort();
  r.update(0.1, {});
  assert.equal(dialog.isOpen(), false);
  assert.equal(r.step.id, 'meeting');
  inside = true;
  r.update(0.1, {});
  assert.ok(dialog.isOpen(), 'ienākot telpā – atkal atvērts');
  assert.equal(dialog.state().line.key, 'dlg.danny.meet2');
  assert.equal(r.step.id, 'meeting');
});

test('sarunas attāluma ziņa visās valodās', () => {
  for (const L of [lv, en, et]) assert.ok(L['msg.dialog.left'], 'msg.dialog.left');
});

// ------------------------------------------------------------------ 2. plānojums (updated2)
test('2. stāvs pēc updated2: telpu nosaukumi un vietas', () => {
  const names = { 2: 'HR', 5: 'CEO', 8: 'Cloakroom', '12b': 'Secret room', 29: 'Toilet', 14: 'Material planners', 16: 'Facility supervisor', 19: 'Maintenance director office', A: 'IT Office', '34b': 'Interior parts store' };
  for (const [id, n] of Object.entries(names)) {
    assert.ok(room(1, String(id)), `telpa ${id}`);
    assert.equal(en[`world.room.1.${id}`], n);
    assert.ok(lv[`world.room.1.${id}`] && et[`world.room.1.${id}`]);
  }
  // 19 sašaurināta no rietumiem, 14 paplašināta uz austrumiem (14b zem 16.), KB šaurāka, L1 sniedzas līdz ārsienai
  assert.deepEqual(room(1, '19').x, [57.9, 71]);
  assert.deepEqual(room(1, '14b').x, [52.3, 57.9]);
  assert.deepEqual(room(1, 'KB').x, [18.9, 27.3]);
  assert.deepEqual(room(1, 'L1c').z, [-19.9, -13.3]);
  // slepenā istaba – tikai no 12. biroja
  const d12b = room(1, '12b').openings.filter((o) => o.kind !== 'window');
  assert.equal(d12b.length, 1);
  assert.equal(d12b[0].side, 'E');
  // 29 – tualete ar durvīm no L1
  assert.ok(room(1, '29').openings.some((o) => o.kind === 'door' && o.side === 'W'));
  // ģērbtuve: priekštelpas LA vairs nav, duša lielāka, divas tualetes
  assert.ok(!room(1, 'LA'));
  assert.ok(room(1, 'WC2') && room(1, 'WC2b'));
  // 34 sadalīta, durvis no galerijas uz dienvidu daļu noņemtas
  assert.ok(!room(1, '34b').openings.some((o) => o.kind === 'door'));
  assert.ok(room(1, '34').openings.some((o) => o.kind === 'door' && o.side === 'S'), 'ieeja 34b no 34');
});

test('pārvietotā iekārta stāv savās (jaunajās) telpās', () => {
  const model = buildWorldModel(H04);
  const eq = (id) => model.equipment.find((e) => e.id === id);
  const where = {
    'DK-BOSS': [1, '19'], 'BOOKS-19-N': [1, '19'], 'CHESS-19': [1, '19'], 'DK-CEO': [1, '5'], 'SOFA-CEO': [1, '5'], 'GLASS-CEO': [1, '5'],
    'DK-HR': [1, '2'], 'CL-8': [1, '8'], 'SAFE-12B': [1, '12b'], 'WC-CUB-29': [1, '29'], 'DK-IT-1': [1, 'A'], 'DK-16': [1, '16'],
    'SAUNA-STOVE': [1, 'SR'], 'SAUNA-BENCH': [1, 'SR'], 'SHOWER-SH': [1, 'SH'], 'WC2-POD': [1, 'WC2'], 'WC2-POD-2': [1, 'WC2b'],
    'LK-24': [1, '24b'], 'CL-34': [1, '34'], 'SH-34B-1': [1, '34b'], 'SH-20-1': [0, '20'],
  };
  for (const [id, [lvl, rid]] of Object.entries(where)) {
    const e = eq(id);
    assert.ok(e, id);
    assert.ok(inRoomRect(e, room(lvl, rid)), `${id} telpā ${rid}`);
  }
  // priekšnieks (NPC) sēž pie pārceltā galda
  assert.equal(eq('DK-BOSS').npc.id, 'BOSS-19');
});

test('1. stāvs pēc updated2: 3. telpa slēgta, dienvidu ārdurvis noņemtas, personāla ieeja – 20E austrumu durvis', () => {
  const r3 = room(0, '3');
  assert.ok(r3.openings.filter((o) => o.kind === 'door').every((o) => o.closed));
  assert.ok(!r3.openings.some((o) => o.side === 'S'));
  for (const id of ['L', '21', '20']) assert.ok(!room(0, id).openings.some((o) => o.kind === 'door' && o.side === 'S'), `${id}: dienvidu ārdurvju nav`);
  assert.ok(!room(0, '20').openings.some((o) => o.kind === 'door' && o.side === 'E'), 'GSE ↔ 20E durvju nav');
  const pe = H04.rooms.flatMap((r) => r.openings.filter((o) => o.personnel).map((o) => ({ r, o })));
  assert.equal(pe.length, 1);
  assert.equal(pe[0].r.id, '20E');
  assert.equal(pe[0].o.side, 'E');
  // v20: security gate vairs nav priekšlikums – uzbūvēts caurlaižu punkts aiz gājēju pārejas (tests v20)
  assert.ok(H04.site.checkpoint && !H04.proposals.some((p) => p.kind === 'securityGate'));
});

test('kvesta objekti: mērķi no objektu vietām un sasniedzami no ieejas', () => {
  const model = buildWorldModel(H04);
  const physics = new Physics(model);
  for (const s of QUESTS['intro-pete'].steps.filter((q) => q.equip)) {
    const t = equipmentTarget(H04, s.equip, s.r);
    const e = H04.equipment.find((q) => q.id === s.equip);
    assert.ok(Math.hypot(t.x - e.x, t.z - e.z) < 2, `${s.id}: mērķis pie ${s.equip}`);
    const p = planPath(physics, H04, { x: H04.spawn.x, z: H04.spawn.z, feet: 0 }, { x: t.x, z: t.z, feet: Y[t.level] });
    assert.ok(p, `${s.id} sasniedzams`);
  }
  // sūknis paliek 34. telpā (ziemeļu daļā) un ir sasniedzams
  const pump = H04.quest.pump;
  const r34 = room(1, '34');
  assert.ok(pump.z > r34.z[0] && pump.z < r34.z[1]);
});

// ------------------------------------------------------------------ 3. R2 / L2 ieejas platformas
const EP = ['EP-A-R2', 'EP-A-L2', 'EP-C-R2', 'EP-C-L2'];

test('ieejas platformas: 4 gab., nekustīgas, klājs sliekšņa augstumā, piesaistītas pareizajām durvīm', () => {
  const model = buildWorldModel(H04);
  const physics = new Physics(model);
  const mv = new MovableSystem(physics, H04);
  const doors = model.aircraft.flatMap((a) => a.doors);
  const T = aircraftTypeOf(H04, 'A');
  // v22: R2/L2 – 4 stūri, bet viens cilvēks nevar satvert (vajag brigādi: crew 4, crewCall)
  assert.equal(MOVABLE_TYPES.entryPlatform.crew, 4);
  for (const id of EP) {
    const it = mv.byId.get(id);
    assert.ok(it, id);
    assert.equal(it.grips.length, 4, '4 stūri');
    assert.equal(mv.grab(it, 0).ok, false, 'vienam nevar satvert');
    // v21: klājs sākumā sliekšņa augstumā (C – paceltas lidmašīnas slieksnis)
    const sill = doors.find((q) => q.id === id.slice(3)).sill;
    assert.ok(Math.abs(it.y + (it.deckH ?? it.cfg.deckH) - sill) < 1e-6, `klājs = slieksnis (${sill})`);
    const d = mv.dockedDoor(it, doors);
    assert.ok(d, `${id}: pielikta pie durvīm`);
    assert.equal(d.id, id.slice(3), `${id} → ${d.id}`);
  }
});

test('ieejas platformas: vieta durvju vērtnei (sprauga ≥ vērtnes izvirzījums), ārpus galerijas un ejām', () => {
  const T = aircraftTypeOf(H04, 'A');
  const model = buildWorldModel(H04);
  for (const id of EP) {
    const m = model.movables.find((q) => q.id === id);
    const ac = H04.aircraft.find((a) => a.id === m.aircraft);
    const zSkin = ac.nose[1] + (m.door === 'L2' ? 1 : -1) * T.cabin.wallV[1];
    const gap = m.door === 'L2' ? m.rect.z0 - zSkin : zSkin - m.rect.z1;
    // plug durvis: 0,25 m uz āru + vērtne 0,06 / rokturis 0,04 (render/aircraft.js)
    assert.ok(gap > 0.25 + 0.03 + 0.04 - 1e-6 && gap <= 0.35, `${id}: sprauga ${gap.toFixed(2)} m`);
    // v21: josla sniedzas līdz galerijas malai (x 61,0), bet ne pāri tai
    assert.ok(m.rect.x1 <= 61 + 1e-6, `${id}: klājs ārpus galerijas (x1 ${m.rect.x1.toFixed(2)})`);
    // durvju aila klāja platumā
    const dr = T.doors.find((q) => q.id === m.door);
    const dx0 = ac.nose[0] + dr.u[0];
    const dx1 = ac.nose[0] + dr.u[1];
    assert.ok(m.rect.x0 < dx0 && m.rect.x1 > dx1, `${id}: durvis klāja platumā`);
    for (const k of H04.keepClear.filter((q) => q.level === 0 && q.id.startsWith('K'))) {
      assert.ok(!rectOverlap(m.rect, { x0: k.x[0], x1: k.x[1], z0: k.z[0], z1: k.z[1] }), `${id} ejā ${k.id}`);
    }
  }
});

for (const id of EP) {
  test(`${id}: no angāra grīdas uz klāja → durvis aizvērtas aptur → atvērtas – salonā → atpakaļ uz grīdas`, () => {
    const model = buildWorldModel(H04);
    const physics = new Physics(model);
    const mv = new MovableSystem(physics, H04);
    const it = mv.byId.get(id);
    const doors = model.aircraft.flatMap((a) => a.doors);
    const door = mv.dockedDoor(it, doors);
    const ac = H04.aircraft.find((a) => a.id === it.cfg.aircraft);
    const s = it.cfg.door === 'L2' ? -1 : 1; // klāja virziens (+v) pasaulē pa z
    const sill = door.sill;
    // starts uz grīdas kāpņu priekšā
    const st = player(it.x, it.z - s * (it.hd + 0.7), 0);
    assert.equal(physics.blocked(st.x, st.z, 0), false, 'pieeja kāpnēm brīva');
    // ceļš no ieejas līdz kāpnēm
    assert.ok(planPath(physics, H04, { x: H04.spawn.x, z: H04.spawn.z, feet: 0 }, { x: st.x, z: st.z, feet: 0 }), 'sasniedzams no ieejas');
    // uzkāpj pa kāpnēm uz klāja
    walkTo(physics, st, it.x, it.z + s * (it.hd - 0.6));
    assert.ok(Math.abs(st.feet - sill) < 0.02, `uz klāja (y ${st.feet.toFixed(2)})`);
    // pie durvīm (klāja priekšā pretī ailai)
    walkTo(physics, st, door.x, it.z + s * (it.hd - 0.45));
    // durvis aizvērtas – salonā neiekļūst
    assert.equal(door.entry.active, true);
    const probe = { ...st };
    walkTo(physics, probe, door.x, ac.nose[1]);
    assert.ok(Math.abs(probe.z - ac.nose[1]) > 1.5, 'aizvērtas durvis aptur');
    // atver (spēlē – E; durvju vērtne izslīd, aila brīva)
    door.entry.active = false;
    walkTo(physics, st, door.x, ac.nose[1]);
    assert.ok(Math.abs(st.z - ac.nose[1]) < 0.15 && Math.abs(st.feet - sill) < 0.02, `salonā (z ${st.z.toFixed(2)}, y ${st.feet.toFixed(2)})`);
    // iziet atpakaļ uz klāja un nokāpj uz grīdas
    walkTo(physics, st, door.x, it.z + s * (it.hd - 0.45));
    assert.ok(Math.abs(st.feet - sill) < 0.02, 'atpakaļ uz klāja');
    walkTo(physics, st, it.x, it.z + s * (it.hd - 0.6));
    walkTo(physics, st, it.x, it.z - s * (it.hd + 0.7));
    assert.ok(Math.abs(st.feet) < 0.02 && Math.abs(st.z - (it.z - s * (it.hd + 0.7))) < 0.2, `uz grīdas (y ${st.feet.toFixed(2)}, z ${st.z.toFixed(2)})`);
  });
}

test('spēle: ieejas platformu durvis atver / aizver ar E; karte zīmē nekustīgās platformas', () => {
  const src = fs.readFileSync(new URL('../src/game/main.js', import.meta.url), 'utf8');
  assert.match(src, /nearestManualDoor/);
  assert.match(src, /interact\.acDoorOpen/);
  for (const L of [lv, en, et]) assert.ok(L['interact.acDoorOpen'] && L['interact.acDoorClose'] && L['movable.entryPlatform']);
  const mm = fs.readFileSync(new URL('../src/game/minimap.js', import.meta.url), 'utf8');
  assert.match(mm, /fixed/);
});

test('ieejas platformām ir 3D modelis (durvju platformas modelis, ne rezerves rozā kaste)', () => {
  const src = fs.readFileSync(new URL('../src/render/props.js', import.meta.url), 'utf8');
  // v21: paceļamā klāja modelis (render/propsV21.js liftPlatform)
  const v21 = fs.readFileSync(new URL('../src/render/propsV21.js', import.meta.url), 'utf8');
  assert.match(v21, /entryPlatform: liftPlatform/);
  assert.match(src, /...BUILDERS_V21/);
});
