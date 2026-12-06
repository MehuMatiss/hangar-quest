// v15: C3 – ēdnīcas trauku mazgātava (nosaukums, aprīkojuma secība, brīva eja), tualetes un pirts sarunas
// (Conversations: viena saruna, kad spēlētājs tuvumā, replikas secībā, pauze, bez atkārtojuma pēc kārtas, valoda).
// Palaišana: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { H04 } from '../src/layout/h04Layout.js';
import { buildWorldModel } from '../src/world/model.js';
import { Physics, PLAYER } from '../src/world/physics.js';
import { runAllChecks } from '../src/world/validate.js';
import { AMBIENT } from '../src/config/characters.js';
import { Conversations, lineSeconds } from '../src/game/ambientTalk.js';
import { createI18n } from '../src/i18n/i18n.js';

const en = JSON.parse(fs.readFileSync(new URL('../locales/en.json', import.meta.url), 'utf8'));
const lv = JSON.parse(fs.readFileSync(new URL('../locales/lv.json', import.meta.url), 'utf8'));
const DT = 1 / 60;
const Y1 = H04.levels.y[1];
const room = (level, id) => H04.rooms.find((r) => r.level === level && r.id === id);
const player = (x, z, feet) => ({ x, z, feet, vy: 0, grounded: true, height: PLAYER.height });
const run = (ph, st, vx, vz, secs) => {
  for (let i = 0; i < secs / DT; i++) ph.step(st, vx, vz, DT, false);
  return st;
};

test('plānojums v15: npm run check bez kļūdām', () => {
  const errs = runAllChecks(H04).sections.flatMap((s) => s.errors);
  assert.deepEqual(errs, []);
});

test('C3: numurs saglabāts, nosaukums LV/EN, durvis uz ēdnīcu', () => {
  const r = room(1, 'C3');
  assert.ok(r, 'telpa C3 2. stāvā');
  assert.equal(lv['world.room.1.C3'], 'C3 — Trauku mazgātava');
  assert.equal(en['world.room.1.C3'], 'C3 — Dishwashing Room');
  assert.notEqual(r.label, false, 'grīdas uzraksts (redzams kartē)');
  const door = r.openings.find((o) => o.kind === 'door');
  assert.equal(door.side, 'N');
  assert.equal(r.floor, 'tile');
});

test('C3: līnija gar dienvidu sienu secībā netīrais galds → izlietne → mašīna → tīrais plaukts; izlietne pretī durvīm', () => {
  const r = room(1, 'C3');
  const e = H04.equipment.find((q) => q.id === 'DISH-C3');
  assert.equal(e.type, 'dishLine');
  const kinds = e.segments.map((s) => s.kind).filter((k) => k !== 'gap');
  assert.deepEqual(kinds, ['dirtyTable', 'rinseSink', 'dishwasher', 'cleanShelf']);
  assert.ok(Math.abs(e.segments.reduce((a, s) => a + s.w, 0) - e.w) < 1e-9, 'segmenti aizpilda līniju');
  assert.equal(e.rot, 180); // priekša pret ziemeļiem (durvīm); lokālā −x = austrumi
  // segmentu pasaules x (rot 180: x = cx − u)
  let u = -e.w / 2;
  const seg = {};
  for (const s of e.segments) { seg[s.kind] = { x1: e.x - u, x0: e.x - (u + s.w) }; u += s.w; }
  const door = r.openings.find((o) => o.kind === 'door');
  const doorMid = door.at;
  assert.ok(seg.rinseSink.x0 <= doorMid && doorMid <= seg.rinseSink.x1, 'izlietne pretī durvīm');
  assert.ok(seg.dirtyTable.x0 >= seg.rinseSink.x1 - 1e-9 && seg.cleanShelf.x1 <= seg.dishwasher.x0 + 1e-9, 'plūsma austrumi → rietumi');
  // telpā, pie dienvidu sienas
  assert.ok(e.x - e.w / 2 >= r.x[0] && e.x + e.w / 2 <= r.x[1] - 0.15);
  assert.ok(e.z + e.d / 2 <= r.z[1] && e.z - e.d / 2 > r.z[1] - 1.0);
  for (const s of e.segments.filter((q) => q.labelKey)) for (const L of [lv, en]) assert.ok(L[s.labelKey], s.labelKey);
});

test('C3: var ieiet pa durvīm, eja līdz izlietnei un gar visu līniju brīva', () => {
  const model = buildWorldModel(H04);
  const phys = new Physics(model);
  const r = room(1, 'C3');
  // no ēdnīcas (C2) cauri durvīm uz dienvidiem līdz izlietnes priekšai
  const st = run(phys, player(81.6, -7.2, Y1), 0, 1.4, 4);
  assert.ok(st.z > -1.6 && st.z < -0.8, `ienāk un apstājas pie izlietnes (z ${st.z.toFixed(2)})`);
  assert.ok(Math.abs(st.feet - Y1) < 0.05);
  // gar līniju (z −1,6) no austrumiem līdz rietumu sienai – nekas netraucē
  const w = run(phys, player(83.6, -1.6, Y1), -1.4, 0, 8);
  assert.ok(w.x < r.x[0] + 0.6, `eja gar līniju brīva (x ${w.x.toFixed(2)})`);
  // citā C3 vietā nav cita aprīkojuma (izņemot grīdas trapu)
  const others = H04.equipment.filter((q) => q.level === 1 && q.zone === 'C3' && q.id !== 'DISH-C3');
  assert.deepEqual(others.map((q) => q.id), ['DRAIN-C3']);
  assert.ok(others[0].flush);
});

// ------------------------------------------------------------------ sarunas
const SAUNA_LV = [
  ['Cik stipri?', 'Pēc sajūtas. Dinamometrisko atslēgu Tony atņēma.'],
  ['Vēl vienu kausiņu uz akmeņiem?', 'Pagaidi. Man jau uzacis prasa pārtraukumu.'],
  ['Vai slotiņu tu paņēmi no Toolstore?', 'Jā. Tony lika atdot līdz maiņas beigām. Sausu un ar visām lapām.'],
];
const SAUNA_EN = [
  ['How hard?', 'Go by feel. Tony took the torque wrench off me.'],
  ['Another ladle on the stones?', 'Give it a minute. My eyebrows are asking for a break.'],
  ['Did you get that birch whisk from the Toolstore?', 'Yeah. Tony wants it back by end of shift. Dry, with all the leaves.'],
];
const WC_LV = [
  ['Ja Danny mani meklē, pasaki, ka esmu aiz slēgta paneļa.', 'Viņš prasīs paneļa numuru.', 'Otrais no kreisās.'],
  ['Te beidzies papīrs.', 'Warehouse grib detaļas numuru.', 'Saki, ka vecajam etiķete jau norullēta.'],
  ['Kas izlietnei uzlika kustības sensoru?', 'Avioniķi.', 'Skaidrs. Divreiz pamāju, un tikai tad dabūju ūdeni.'],
];
const WC_EN = [
  ['If Danny’s looking for me, tell him I’m behind a closed panel.', 'He’ll ask for the panel number.', 'Second from the left.'],
  ['We’re out of paper in here.', 'Warehouse wants a part number.', 'Tell them the label’s already been unrolled.'],
  ['Who fitted the motion sensor on that sink?', 'Avionics.', 'Figures. I waved twice before it gave me any water.'],
];

test('sarunu teksti LV/EN un runātāji: pirtī bench → whisk, tualetē stall → urinal → stall', () => {
  const texts = (list, L) => list.map((c) => c.map((l) => L[l.key]));
  // v21: + divas latviešu atziņas (c4, c5) – pārbauda v21.test.js
  assert.deepEqual(texts(AMBIENT.sauna.conversations.slice(0, 3), lv), SAUNA_LV);
  assert.deepEqual(texts(AMBIENT.sauna.conversations.slice(0, 3), en), SAUNA_EN);
  assert.deepEqual(texts(AMBIENT.toiletTalk.conversations, lv), WC_LV);
  assert.deepEqual(texts(AMBIENT.toiletTalk.conversations, en), WC_EN);
  for (const c of AMBIENT.sauna.conversations.slice(0, 3)) assert.deepEqual(c.map((l) => l.who), ['bench', 'whisk']);
  for (const c of AMBIENT.toiletTalk.conversations) assert.deepEqual(c.map((l) => l.who), ['stall', 'urinal', 'stall']);
  for (const w of ['stall', 'urinal', 'bench', 'whisk']) assert.ok(lv[`amb.who.${w}`] && en[`amb.who.${w}`], w);
  // vecās pagaidu frāzes izņemtas
  for (const L of [lv, en]) assert.deepEqual(Object.keys(L).filter((k) => /^amb\.(wc|sauna)\.\d+$/.test(k)), []);
});

function harness(list, { seed = 1 } = {}) {
  const i18n = createI18n({ lv, en }, 'lv');
  let s = seed;
  const rand = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const said = [];
  const hushed = [];
  const c = new Conversations({ conversations: list, talk: AMBIENT.talk, t: (k) => i18n.t(k), rand,
    speak: (who, text, secs, l, conv, line) => said.push({ who, text, secs, conv, line, key: l.key, at: time }),
    hush: (who) => hushed.push(who) });
  let time = 0;
  const step = (secs, near) => { for (let i = 0; i < secs / 0.05; i++) { time += 0.05; c.update(0.05, near); } };
  return { c, said, hushed, step, i18n, now: () => time };
}

test('Conversations: tālumā klusē; tuvumā viena saruna pilnā secībā, tad pauze', () => {
  const H = harness(AMBIENT.toiletTalk.conversations);
  H.step(60, false);
  assert.equal(H.said.length, 0, 'tālumā – klusums');
  H.step(0.5, true);
  assert.equal(H.said.length, 0, 'pirmā replika pēc firstDelay');
  H.step(20, true);
  const first = H.said.filter((s) => s.conv === H.said[0].conv && s.at < H.said[0].at + 20);
  assert.deepEqual(first.map((s) => s.line), [0, 1, 2]);
  assert.deepEqual(first.map((s) => s.who), ['stall', 'urinal', 'stall']);
  assert.deepEqual(first.map((s) => s.text), WC_LV[first[0].conv]);
  // replikas nepārklājas: nākamā sākas pēc iepriekšējās beigām
  for (let i = 1; i < first.length; i++) assert.ok(first[i].at >= first[i - 1].at + first[i - 1].secs - 1e-6);
  // pauze pirms nākamās sarunas ≥ pauseSeconds[0]
  H.step(60, true);
  const starts = H.said.filter((s) => s.line === 0);
  assert.ok(starts.length >= 2);
  const endFirst = first[2].at + first[2].secs;
  assert.ok(starts[1].at - endFirst >= AMBIENT.talk.pauseSeconds[0] - 0.1, `pauze ${(starts[1].at - endFirst).toFixed(1)} s`);
});

test('Conversations: viena un tā pati saruna netiek atkārtota divreiz pēc kārtas; visas tiek izmantotas', () => {
  for (const [list, seed] of [[AMBIENT.toiletTalk.conversations, 3], [AMBIENT.sauna.conversations, 7], [AMBIENT.sauna.conversations, 12345]]) {
    const H = harness(list, { seed });
    H.step(1800, true);
    const seq = H.said.filter((s) => s.line === 0).map((s) => s.conv);
    assert.ok(seq.length > 40, `sarunas: ${seq.length}`);
    for (let i = 1; i < seq.length; i++) assert.notEqual(seq[i], seq[i - 1], `atkārtojums pozīcijā ${i}`);
    assert.deepEqual([...new Set(seq)].sort(), list.map((_, i) => i));
    // katra sāktā saruna pabeigta pilnībā (pēdējā var būt vēl procesā)
    // v21: sarunas var būt dažāda garuma (pirtī c4 / c5 – viena replika)
    const total = seq.reduce((a, c) => a + list[c].length, 0);
    assert.ok(H.said.length >= total - list[seq[seq.length - 1]].length && H.said.length <= total);
    assert.deepEqual(H.c.history, seq.slice(-H.c.history.length));
  }
});

test('Conversations: spēlētājs aiziet sarunas vidū – pārtrauc; arī pēc pārtraukuma neatkārto to pašu', () => {
  const H = harness(AMBIENT.toiletTalk.conversations, { seed: 5 });
  H.step(2, true);
  assert.equal(H.said.length, 1);
  const conv = H.said[0].conv;
  H.step(30, false);
  assert.equal(H.said.length, 1, 'tālumā vairs nerunā');
  assert.ok(H.hushed.length > 0, 'burbulis paslēpts');
  H.step(10, true);
  const next = H.said.find((s, i) => i > 0 && s.line === 0);
  assert.ok(next && next.conv !== conv);
});

test('Conversations: pēc valodas maiņas nākamā saruna skan izvēlētajā valodā', () => {
  const H = harness(AMBIENT.sauna.conversations, { seed: 9 });
  H.step(2, true);
  assert.equal(H.said.length, 1);
  assert.ok(SAUNA_LV.flat().includes(H.said[0].text));
  H.i18n.setLanguage('en');
  H.c.interrupt(); // kā AmbientActors.onLanguageChange
  H.step(40, true);
  const after = H.said.slice(1);
  assert.ok(after.length >= 2);
  for (const s of after) assert.ok(SAUNA_EN.flat().includes(s.text), s.text);
  assert.deepEqual(after.slice(0, 2).map((s) => s.line), [0, 1]);
});

test('replikas ilgums atkarīgs no garuma un ir robežās', () => {
  const c = AMBIENT.talk.lineSeconds;
  assert.equal(lineSeconds('Avioniķi.', c), c.min);
  assert.ok(lineSeconds(lv['amb.sauna.c3.2'], c) > lineSeconds(lv['amb.sauna.c1.1'], c));
  assert.ok(lineSeconds('x'.repeat(500), c) === c.max);
});
