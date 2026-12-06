// v25: fona ainas – Office 13 (aizvērtas durvis, žalūzijas aizsedz gaiteņa logus, trigeris tikai ieskatoties logā, vienreiz)
// un recepcioniste (pamīšus Friends / angāra replikas, bez atkārtojuma pēc kārtas, pauzes, tikai tuvumā, 3 valodas).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { H04 } from '../src/layout/h04Layout.js';
import { buildWorldModel } from '../src/world/model.js';
import { Physics } from '../src/world/physics.js';
import { OFFICE13 as C, RECEPTION as R } from '../src/config/scenes.js';
import { lookingAtWindow, OneShotLook, ReceptionBanter, windowCenter } from '../src/game/sceneLogic.js';

const dir = new URL('../locales/', import.meta.url);
const locales = Object.fromEntries(['lv', 'en', 'et'].map((c) => [c, JSON.parse(fs.readFileSync(new URL(`${c}.json`, dir), 'utf8'))]));
const model = buildWorldModel(H04);
const physics = new Physics(model);
const room13 = H04.rooms.find((r) => r.level === 1 && r.id === '13');

/** Kamera acu augstumā spēlētāja vietā, skatās uz punktu (tx, ty, tz). */
function camAt(x, z, tx, ty, tz, eye = 1.6) {
  const pos = { x, y: C.feet + eye, z };
  const v = { x: tx - x, y: ty - pos.y, z: tz - z };
  const n = Math.hypot(v.x, v.y, v.z);
  return { pos, dir: { x: v.x / n, y: v.y / n, z: v.z / n } };
}

test('Office 13: durvis aizvērtas un necaurejamas; gaiteņa logi sakrīt ar žalūzijām', () => {
  const d = room13.openings.find((o) => o.kind === 'door');
  assert.ok(d.closed, 'durvis closed');
  assert.ok(physics.blocked(d.at, -13.3, C.feet, 0.2), 'pa durvīm cauri neiet');
  const wins = room13.openings.filter((o) => o.kind === 'window');
  for (const w of wins) {
    const b = C.blinds.find((q) => Math.abs(q.x - w.at) < 1e-6 && (w.side === 'S') === q.corridor);
    assert.ok(b, `žalūzija logam ${w.side} @ ${w.at}`);
    assert.equal(b.w, w.w);
    assert.equal(b.h, w.h);
    assert.equal(b.sill, w.sill);
  }
  assert.equal(C.blinds.filter((b) => b.corridor).length, wins.filter((w) => w.side === 'S').length, 'visi gaiteņa logi');
  // aizvērta žalūzija pārklāj visu ailu ar rezervi
  assert.ok(C.blindOverlap.side > 0.05 && C.blindOverlap.top > 0.05 && C.blindOverlap.bottom > 0.05);
});

test('Office 13: aina telpas iekšpusē (galds, kaste, cilvēki, vadītāja ceļš)', () => {
  const inside = (x, z, m = 0.25) => x > room13.x[0] + m && x < room13.x[1] - m && z > room13.z[0] + m && z < room13.z[1] - m;
  assert.ok(inside(C.table.x, C.table.z) && inside(C.box.x, C.box.z) && inside(C.envelope.x, C.envelope.z));
  for (const s of C.sorters) assert.ok(inside(s.x, s.z), s.id);
  for (const [x, z] of C.leadPath) assert.ok(inside(x, z, 0.2), `ceļš ${x};${z}`);
  // ceļš neiet cauri galdam
  const T = C.table;
  for (const [x, z] of C.leadPath) assert.ok(!(Math.abs(x - T.x) < T.w / 2 + 0.25 && Math.abs(z - T.z) < T.d / 2 + 0.25), 'ne caur galdu');
  assert.equal(C.box.label, 'DEFINITELY NOT PAPERWORK');
});

test('Office 13: trigeris – skatoties logā nostrādā, ejot garām ar skatu uz priekšu – nē', () => {
  const [w1, w2] = C.blinds.filter((b) => b.corridor).map((b) => windowCenter(C, b));
  // stāv gaitenī pretī logam un skatās tajā
  const p = { x: w1.x, z: -11.4, feet: C.feet };
  assert.equal(lookingAtWindow(C, p, camAt(p.x, p.z + 2.5, w1.x, w1.y, w1.z)), 0, 'trešā persona aiz muguras');
  assert.equal(lookingAtWindow(C, p, camAt(p.x, p.z, w1.x, w1.y, w1.z)), 0, 'pirmā persona');
  assert.equal(lookingAtWindow(C, { x: w2.x + 1, z: -11.6, feet: C.feet }, camAt(w2.x + 1, -11.6, w2.x, w2.y, w2.z)), 1, 'otrs logs no sāniem');
  // iet gar gaiteni uz austrumiem / rietumiem, skats uz priekšu – visā gaiteņa garumā nenostrādā
  for (let x = 38; x <= 52; x += 0.25) {
    for (const z of [-12.8, -11.6, -10.4]) {
      const q = { x, z, feet: C.feet };
      for (const dirX of [1, -1]) {
        const back = camAt(x - dirX * 3, z, x + dirX * 10, C.feet + 1.4, z); // trešās personas kamera aiz muguras
        assert.equal(lookingAtWindow(C, q, back), -1, `garām ${x};${z} → ${dirX}`);
        assert.equal(lookingAtWindow(C, q, camAt(x, z, x + dirX * 10, C.feet + 1.5, z)), -1, `garām (1. pers.) ${x};${z}`);
      }
      // pat ar nelielu pagriezienu uz logu pusi (30° no gaiteņa ass) – nē
      const a = (30 * Math.PI) / 180;
      assert.equal(lookingAtWindow(C, q, camAt(x, z, x + Math.cos(a) * 10, C.feet + 1.5, z - Math.sin(a) * 10)), -1, `30° ${x};${z}`);
    }
  }
  // cits stāvs, telpas iekšpuse, tālu – nē
  assert.equal(lookingAtWindow(C, { ...p, feet: 0 }, camAt(p.x, p.z, w1.x, w1.y, w1.z)), -1);
  assert.equal(lookingAtWindow(C, { x: w1.x, z: -9, feet: C.feet }, camAt(w1.x, -9, w1.x, w1.y, w1.z)), -1, 'ārpus gaiteņa');
  assert.equal(lookingAtWindow(C, { x: 30, z: -11.6, feet: C.feet }, camAt(30, -11.6, w1.x, w1.y, w1.z)), -1, 'tālu');
  // skatās uz sienu starp logiem / uz durvīm – nē
  assert.equal(lookingAtWindow(C, p, camAt(45.2, -11.4, 45.2, C.feet + 1.2, -13.3)), -1, 'durvis');
});

test('Office 13: vienreizējs – vajag dwell sekundes pēc kārtas, pēc tam vairs nenostrādā', () => {
  const o = new OneShotLook(C.trigger.dwell);
  const dt = 1 / 60;
  let fired = 0;
  // īsi pašķielē (mazāk par dwell), tad novēršas – nenostrādā
  for (let i = 0; i < 30; i++) fired += o.update(dt, true) ? 1 : 0;
  for (let i = 0; i < 10; i++) fired += o.update(dt, false) ? 1 : 0;
  assert.equal(fired, 0);
  for (let i = 0; i < 120; i++) fired += o.update(dt, true) ? 1 : 0;
  assert.equal(fired, 1);
  for (let i = 0; i < 600; i++) fired += o.update(dt, i % 2 === 0) ? 1 : 0;
  assert.equal(fired, 1, 'tikai vienreiz');
});

test('recepcija: pamīšus Friends / angāra replikas, bez atkārtojuma pēc kārtas, pauzes, tikai tuvumā', () => {
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const b = new ReceptionBanter(R, { rand, t: (k) => locales.en[k] });
  const said = [];
  let t = 0;
  for (let i = 0; i < 60 * 600; i++) {
    t += 1 / 60;
    const near = !(t > 100 && t < 160);
    const l = b.update(1 / 60, near);
    if (l) { said.push({ ...l, t }); assert.ok(near, 'runā tikai, kad dzird'); }
  }
  assert.ok(said.length > 30, `${said.length} replikas`);
  for (let i = 1; i < said.length; i++) {
    assert.notEqual(said[i].key, said[i - 1].key, 'nav divreiz pēc kārtas');
    const fa = R.friends.includes(said[i].key);
    const fb = R.friends.includes(said[i - 1].key);
    assert.notEqual(fa, fb, 'mijas Friends / angāra');
    const gap = said[i].t - said[i - 1].t;
    if (!(said[i - 1].t < 100 && said[i].t > 160)) assert.ok(gap >= said[i - 1].secs + R.pauseSeconds[0] - 0.05, `pauze ${gap.toFixed(1)}`);
  }
  // visas replikas izskan
  for (const k of [...R.friends, ...R.hangar]) assert.ok(said.some((s) => s.key === k), k);
});

test('teksti: Office 13 un recepcija visās 3 valodās, Friends frāzes saglabātas', () => {
  const keys = [C.lineKey, C.nameKey, `npc.${R.npcId}.name`, ...R.friends, ...R.hangar];
  for (const [c, L] of Object.entries(locales)) for (const k of keys) assert.ok(typeof L[k] === 'string' && L[k].length > 3, `${c}: ${k}`);
  assert.equal(locales.lv[C.lineKey], 'Kas aizmirsa ieslēgt privātuma režīmu?');
  for (const c of ['lv', 'en', 'et']) {
    const all = [...R.friends].map((k) => locales[c][k]).join(' ');
    for (const ref of ['How you doin', 'PIVOT', 'Central Perk']) assert.ok(all.includes(ref), `${c}: ${ref}`);
  }
  assert.ok(locales.lv['scene.reception.f4'].includes('Tas, kurā neviens neatnes pareizo veidlapu'));
  // tulkojumi atšķiras (nav aizmirsts iztulkot)
  for (const k of R.hangar) assert.ok(locales.lv[k] !== locales.en[k] && locales.et[k] !== locales.en[k], k);
});
