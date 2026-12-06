// v28: akvārija barošana, atkārtojamais Office 13 trigeris, profili / saglabājumu izvēle, iestatījumi, teksti.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { AquariumFeeding, AQUARIUM } from '../src/game/aquariumLogic.js';
import { WindowWatch } from '../src/game/sceneLogic.js';
import { OFFICE13 } from '../src/config/scenes.js';
import { ProfileStorage, saveKeyFor, readProfile, writeProfile, decideSignIn, summarizeSave, hasProgress, newerSave, GUEST } from '../src/boot/profile.js';
import { readSettings, graphicsProfile, createSettingsStore, SETTINGS_KEY } from '../src/boot/settings.js';
import { makeSave, writeSave, readSave, SAVE_KEY } from '../src/game/save.js';
import { H04 } from '../src/layout/h04Layout.js';

const mem = () => { const m = new Map(); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const run = (o, secs, near = true, pellets = 0, dt = 1 / 30) => { const ev = []; for (let t = 0; t < secs; t += dt) ev.push(...o.update(dt, near, pellets)); return ev; };

test('Akvārijs: katra apzināta barošana skaitās vienreiz; ēšanas laikā E neskaitās', () => {
  const a = new AquariumFeeding();
  run(a, 0.1);
  assert.equal(a.feed().fed, true);
  assert.deepEqual(a.feed(), { fed: false, reason: 'eating' });
  assert.equal(a.feeds, 1);
  run(a, 0.5, true, 8);
  assert.equal(a.state, 'eating', 'granulas vēl ir – vēl ēd');
  run(a, AQUARIUM.cooldown, true, 8);
  assert.equal(a.state, 'ready');
  assert.equal(a.feed().n, 2);
  run(a, AQUARIUM.minCooldown + 0.1, true, 0); // visas apēstas → var ātrāk
  assert.equal(a.state, 'ready');
});

test('Akvārijs: 3. barošanā joks (uzpeld, HR replika vienreiz, vēders uz augšu), vienreiz apmeklējumā; jauns apmeklējums – no sākuma', () => {
  const a = new AquariumFeeding();
  run(a, 0.1);
  for (let i = 0; i < 3; i++) { const r = a.feed(); assert.equal(r.fed, true); assert.equal(r.gag, i === 2); if (i < 2) run(a, AQUARIUM.cooldown + 0.1); }
  const ev = run(a, AQUARIUM.gagDelay + AQUARIUM.floatSeconds + 1);
  assert.equal(ev.filter((e) => e === 'hrLine').length, 1);
  assert.ok(ev.includes('floatStart') && ev.includes('bellyUp'));
  assert.equal(a.state, 'bellyUp');
  assert.equal(a.floatK(), 1);
  assert.equal(a.feed().fed, false, 'joks vienreiz apmeklējumā');
  run(a, 5);
  assert.equal(a.gagsPlayed, 1);
  // aiziet → atgriežas
  const ev2 = [...run(a, 0.2, false), ...run(a, 0.2, true)];
  assert.deepEqual(ev2, ['visitEnd', 'visitStart']);
  assert.equal(a.state, 'ready');
  assert.equal(a.feeds, 0);
  assert.equal(a.visit, 2);
});

test('Office 13: ieskatās (apstājies) → ciet; kavējas → ciet; aizgriežas → atveras; ejot garām nepamana; atkārtojas', () => {
  const w = new WindowWatch({ dwell: OFFICE13.trigger.dwell, awaySeconds: OFFICE13.awaySeconds });
  const dt = 1 / 30;
  const step = (secs, looking, stopped = true) => { const ev = []; for (let t = 0; t < secs; t += dt) { const e = w.update(dt, looking, stopped); if (e) ev.push(e); } return ev; };
  assert.deepEqual(step(3, true, false), [], 'kustoties garām – nepamana');
  assert.deepEqual(step(0.5, true), [], 'par īsu');
  assert.deepEqual(step(0.5, false), []);
  assert.deepEqual(step(1.0, true), ['notice']);
  w.closed();
  assert.deepEqual(step(10, true), [], 'kavējas un skatās – paliek ciet');
  assert.deepEqual(step(OFFICE13.awaySeconds - 0.5, false), []);
  assert.deepEqual(step(0.3, true), [], 'paskatās atkal – skaitītājs no nulles');
  assert.deepEqual(step(OFFICE13.awaySeconds + 0.1, false), ['reopen']);
  assert.equal(w.state, 'reopening');
  assert.deepEqual(step(2, true), [], 'kamēr atver – nepamana');
  w.rearm();
  assert.deepEqual(step(1.0, true), ['notice'], 'otrā reize');
  assert.equal(w.notices, 2);
  assert.equal(w.reopens, 1);
});

test('Office 13: durvis aizvērtas, replikas katrai reizei visās valodās', () => {
  const r = H04.rooms.find((q) => q.id === '13' && q.level === 1);
  assert.ok(r.openings.filter((o) => o.kind === 'door').every((d) => d.closed));
  assert.equal(OFFICE13.lineKeys.length, 3);
});

const save = (over = {}) => ({ ...makeSave({ layoutVersion: H04.version, quests: { active: null, completed: [], flags: {} }, inventory: {}, access: { training: {}, cards: {} }, movables: {}, player: { x: 1, z: 2, feet: 0, yaw: 0 } }), ...over });

test('Profili: viesis – vecā atslēga, konts – sava; ProfileStorage pārvērš tikai SAVE_KEY; mākoņa augšupielāde pēc rakstīšanas', () => {
  const ls = mem();
  assert.deepEqual(readProfile(ls), GUEST);
  writeProfile(ls, { mode: 'google', uid: 'u1', name: 'Test' });
  const p = readProfile(ls);
  assert.equal(saveKeyFor(p), `${SAVE_KEY}@u1`);
  assert.equal(saveKeyFor(GUEST), SAVE_KEY);
  const sent = [];
  const st = new ProfileStorage(ls, p, { onWrite: (raw) => sent.push(raw) });
  assert.ok(writeSave(st, save()));
  assert.ok(ls.getItem(`${SAVE_KEY}@u1`));
  assert.equal(ls.getItem(SAVE_KEY), null, 'viesa saglabājums neaiztikts');
  assert.equal(sent.length, 1);
  assert.ok(readSave(st, H04.version));
  st.setItem('h04.lang', 'en');
  assert.equal(ls.getItem('h04.lang'), 'en');
  writeProfile(ls, { mode: 'google', uid: '' });
  assert.deepEqual(readProfile(ls), GUEST, 'bojāts profils → viesis');
});

test('Saglabājumu kopsavilkums: mērķi, kartes, medaļas', () => {
  const s = save({ quests: { active: null, completed: ['intro-pete', 'pump'], flags: {} }, access: { training: {}, cards: { toolstore: true } }, races: { best: { roklaGP: 2 } }, miniquests: { completed: ['schoolVisit'] } });
  assert.deepEqual({ ...summarizeSave(s), savedAt: null }, { objectives: 3, quests: 2, miniquests: 1, cards: 1, medals: 1, active: null, savedAt: null });
  assert.equal(hasProgress(save()), false);
  assert.equal(hasProgress(s), true);
  assert.equal(summarizeSave({ format: 1 }), null);
});

test('Pierakstīšanās: pārnest viesa progresu / izvēlēties starp abiem / bez jautājumiem', () => {
  const g = save({ savedAt: '2026-12-01T10:00:00Z', quests: { active: null, completed: ['intro-pete'], flags: {} } });
  const acc = save({ savedAt: '2026-12-02T10:00:00Z', quests: { active: null, completed: ['pump'], flags: {} } });
  assert.equal(decideSignIn({ guest: g, account: null, uid: 'u' }), 'offerCarry');
  assert.equal(decideSignIn({ guest: save(), account: null, uid: 'u' }), 'fresh', 'viesim nav progresa – nav ko pārnest');
  assert.equal(decideSignIn({ guest: null, account: acc, uid: 'u' }), 'useAccount');
  assert.equal(decideSignIn({ guest: g, account: acc, uid: 'u' }), 'choose');
  assert.equal(decideSignIn({ guest: g, account: { ...g, savedAt: '2026-12-03T00:00:00Z' }, uid: 'u' }), 'useAccount', 'tas pats progress');
  assert.equal(decideSignIn({ guest: g, account: acc, uid: 'u', linked: { uid: 'u', savedAt: g.savedAt } }), 'useAccount', 'jau sasaistīts – nejautā vēlreiz');
  assert.equal(decideSignIn({ guest: g, account: acc, uid: 'other', linked: { uid: 'u', savedAt: g.savedAt } }), 'choose', 'cits konts – jautā');
  assert.equal(newerSave(g, acc), acc);
  assert.equal(newerSave(null, g), g);
});

test('Iestatījumi: noklusējumi, robežas, grafikas profili, saglabāšana', () => {
  const ls = mem();
  const s0 = readSettings(ls, { hardwareConcurrency: 8, deviceMemory: 8 });
  assert.equal(s0.graphics, 'high');
  assert.equal(readSettings(ls, { hardwareConcurrency: 2 }).graphics, 'low');
  const store = createSettingsStore(ls, { hardwareConcurrency: 8 });
  let seen = null;
  store.onChange((s) => { seen = s; });
  store.set({ volume: 3, graphics: 'bogus' });
  assert.equal(store.get().volume, 1);
  assert.equal(store.get().graphics, 'high');
  store.set({ muted: true });
  assert.equal(store.volume(), 0);
  assert.equal(seen.muted, true);
  assert.ok(JSON.parse(ls.getItem(SETTINGS_KEY)).muted);
  assert.equal(graphicsProfile('low', 2).still, true);
  assert.ok(graphicsProfile('low', 2).pixelRatio < 1);
  assert.equal(graphicsProfile('high', 3).pixelRatio, 2);
});

test('IT Office: zemējuma vadu plaukts aizstāts ar datoru piederumu plauktu', () => {
  const it = H04.equipment.find((e) => e.id === 'IT-RACK');
  assert.equal(it.type, 'itCableShelf');
  assert.equal(H04.equipment.filter((e) => e.zone === 'LA-IT' && e.type === 'wireShelf').length, 0);
});

test('v28: jaunās atslēgas visās trīs valodās (precīzās angļu replikas)', () => {
  const L = Object.fromEntries(['lv', 'en', 'et'].map((l) => [l, JSON.parse(fs.readFileSync(new URL(`../locales/${l}.json`, import.meta.url)))]));
  const keys = Object.keys(L.en).filter((k) => /^(ui\.menu\.|scene\.aquarium\.|interact\.aquarium\.|ui\.settings\.(sound|mute|graphics|profile)|world\.itCables|scene\.office13\.line[23])/.test(k));
  assert.ok(keys.length >= 45);
  for (const k of keys) for (const l of ['lv', 'et']) assert.ok(L[l][k], `${l}: ${k}`);
  assert.equal(L.en['scene.aquarium.hr'], 'That’s why the tin says a pinch.');
  assert.equal(L.en['ui.menu.google'], 'Sign in with Google');
  assert.equal(L.en['ui.menu.googleDesc'], 'Save your progress and continue on another device.');
  assert.equal(L.en['ui.menu.guest'], 'Play as guest');
  assert.equal(L.en['ui.menu.guestDesc'], 'Progress is saved in this browser.');
});
