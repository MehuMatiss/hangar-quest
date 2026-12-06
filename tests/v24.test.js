// v24: minikvests „8 Visitors, 0 Brakes” – žurnāla ieraksti (tikai nosaukums + devējs), gaidīšanas zonas vieta
// (atsevišķi no eļļu / smērvielu nožogojuma), vietas pie caurlaižu punkta brīvas, teksti 3 valodās.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { H04 } from '../src/layout/h04Layout.js';
import { buildWorldModel } from '../src/world/model.js';
import { Physics } from '../src/world/physics.js';
import { bfs, navBounds } from '../src/world/nav.js';
import { MINIQUESTS, miniquestEntries, SCHOOL_VISIT as C, KID_LOOKS } from '../src/config/miniquests.js';
import { MINIQUEST_CHARACTERS, QUEST_CHARACTERS } from '../src/config/characters.js';
import { makeSave } from '../src/game/save.js';

const dir = new URL('../locales/', import.meta.url);
const locales = Object.fromEntries(['lv', 'en', 'et'].map((c) => [c, JSON.parse(fs.readFileSync(new URL(`${c}.json`, dir), 'utf8'))]));
const model = buildWorldModel(H04);
const physics = new Physics(model);
const eq = (id) => H04.equipment.find((e) => e.id === id);
const overlap = (a, b) => a.x[0] < b.x[1] && a.x[1] > b.x[0] && a.z[0] < b.z[1] && a.z[1] > b.z[0];
const footprint = (e) => {
  const swap = Math.abs(((e.rot || 0) % 180)) === 90;
  const w = swap ? e.d : e.w;
  const d = swap ? e.w : e.d;
  return { x: [e.x - w / 2, e.x + w / 2], z: [e.z - d / 2, e.z + d / 2] };
};

test('žurnāls: minikvesta ierakstā tikai nosaukums un devējs', () => {
  const list = miniquestEntries(MINIQUESTS);
  assert.equal(list.length, 1);
  assert.deepEqual(Object.keys(list[0]).sort(), ['giverKey', 'id', 'titleKey']);
  assert.equal(locales.en[list[0].titleKey], '8 Visitors, 0 Brakes');
  assert.equal(locales.en[list[0].giverKey], 'Mary');
  for (const c of ['lv', 'et']) assert.ok(locales[c][list[0].titleKey] && locales[c][list[0].giverKey]);
});

test('Mary HR galdā ir runājama un paslēpjama; minikvesta tēli nav pastāvīgo kvestu tēlos', () => {
  const desk = eq(C.giverDesk);
  assert.equal(desk.npc.id, 'HR-MARY');
  assert.ok(desk.npc.talk && desk.npc.hideable);
  assert.deepEqual(MINIQUEST_CHARACTERS.map((c) => c.id), ['mary', 'amy']);
  assert.ok(!QUEST_CHARACTERS.some((c) => c.id === 'mary' || c.id === 'amy'));
  assert.equal(KID_LOOKS.length, C.kids);
  assert.ok(KID_LOOKS.every((l) => l.vest === 0xff6a00 && l.scale < 0.7));
});

test('gaidīšanas zona – atsevišķi no eļļu / smērvielu nožogojuma un rekvizītiem', () => {
  const cage = footprint(eq('FENCE-APK'));
  assert.ok(!overlap(C.pen, cage), 'nepārklājas ar FENCE-APK');
  assert.ok(C.pen.x[0] - cage.x[1] >= 1.5, `atstarpe līdz nožogojumam ${(C.pen.x[0] - cage.x[1]).toFixed(2)} m`);
  for (const id of ['OIL-DISP', 'GREASE-RACK', 'DRIP-RACK']) {
    const f = footprint(eq(id));
    assert.ok(!overlap(C.pen, { x: [f.x[0] - 1, f.x[1] + 1], z: [f.z[0] - 1, f.z[1] + 1] }), `${id} ≥ 1 m no zonas`);
  }
  // blakus (≤ 3 m) eļļu konteinera nožogojumam
  assert.ok(C.pen.x[0] - cage.x[1] <= 3);
  // zonas iekšpuse un vietas brīvas (bez sienām, kolonnām, iekārtām); 8 vietas zonā
  assert.equal(C.pen.slots.length, 8);
  for (const [x, z] of C.pen.slots) {
    assert.ok(x > C.pen.x[0] + 0.3 && x < C.pen.x[1] - 0.3 && z > C.pen.z[0] + 0.3 && z < C.pen.z[1] - 0.3);
    assert.ok(!physics.blocked(x, z, 0, 0.3), `vieta ${x},${z}`);
  }
  assert.ok(!physics.blocked(C.pen.dropAt.x, C.pen.dropAt.z, 0), 'nolikšanas vieta brīva');
  assert.ok(!physics.blocked(C.pen.amy.x, C.pen.amy.z, 0), 'Amy vieta brīva');
});

test('caurlaižu punkts: spēlētāja, Mary un rindas vietas brīvas; no tām sasniedzama galvenā zāle', () => {
  const G = C.gate;
  assert.ok(!physics.blocked(G.player.x, G.player.z, 0));
  assert.ok(!physics.blocked(G.mary.x, G.mary.z, 0));
  for (let d = 0; d <= 7; d += 0.5) assert.ok(!physics.blocked(G.player.x + G.lineDir.x * (C.firstGap + d), G.player.z, 0), `rinda ${d}`);
  const h = H04.hall;
  const res = bfs(physics, { x: G.player.x, z: G.player.z, feet: 0 }, (x, z, f) => Math.abs(f) < 0.05 && x > h.x[0] + 1 && x < h.x[1] - 1 && z > h.z[0] + 1 && z < h.z[1] - 1, { bounds: navBounds(H04), step: 0.5 });
  assert.ok(res.found, 'ceļš no vārtiem līdz zālei');
  const toPen = bfs(physics, { x: G.player.x, z: G.player.z, feet: 0 }, (x, z, f) => Math.abs(f) < 0.05 && Math.hypot(x - C.pen.dropAt.x, z - C.pen.dropAt.z) < 0.6, { bounds: navBounds(H04), step: 0.5 });
  assert.ok(toPen.found, 'ceļš līdz gaidīšanas zonai');
});

test('teksti: piedāvājums, izvēles, mērķi un beigu dialogs visās 3 valodās', () => {
  const keys = Object.keys(locales.en).filter((k) => k.startsWith('miniquest.') || k.startsWith('dlg.mary.') || k.startsWith('dlg.amy.') || k.startsWith('dlg.kid.'));
  assert.ok(keys.length >= 40, `${keys.length}`);
  for (const k of keys) for (const c of ['lv', 'et']) assert.ok(locales[c][k] && locales[c][k] !== locales.en[k] || /name$/.test(k), `${c}: ${k}`);
  assert.equal(locales.en['dlg.mary.offer1'], "Can you help me with a school visit? Eight kids, one short tour. I've already made the mistake of saying it'll be easy.");
  assert.equal(locales.en['dlg.kid.bigWing'], 'LAST ONE TO THE BIG WING IS A GROWN-UP!');
  assert.equal(locales.en['dlg.amy.first'], "I've got one. Seven to go. How did they get a head start in every direction?");
  assert.equal(locales.en['dlg.mary.end1'], "Eight in, eight out. I'm putting that in the report and leaving the middle blank.");
  assert.equal(locales.en['dlg.mary.q.sure'], "Sure, I'll help");
  assert.equal(locales.en['dlg.mary.q.later'], 'Maybe later');
});

test('saglabājums: pabeigtie minikvesti', () => {
  const s = makeSave({ layoutVersion: 1, quests: {}, inventory: {}, access: {}, movables: {}, miniquests: { completed: ['schoolVisit'] } });
  assert.deepEqual(s.miniquests, { completed: ['schoolVisit'] });
  assert.deepEqual(makeSave({ layoutVersion: 1, quests: {}, inventory: {}, access: {} }).miniquests, { completed: [] });
});
