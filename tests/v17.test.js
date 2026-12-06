// v17: kāpņu kolīzijas pēc redzamās konstrukcijas, galda futbols KA kāpņu telpā, APU platformas zem astes dokiem,
// astes kolīzijas pēc formas. Pārbaudes ar to pašu fiziku, ko lieto spēle (iešana, tupšana, lēcieni). Palaišana: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { H04 } from '../src/layout/h04Layout.js';
import { buildWorldModel } from '../src/world/model.js';
import { Physics, PLAYER } from '../src/world/physics.js';
import { bfs, navBounds } from '../src/world/nav.js';
import { stairLength, stairPoint, STAIR_BUILD, rectOverlap } from '../src/world/geom.js';

const DT = 1 / 60;
const model = buildWorldModel(H04);
const ph = new Physics(model);
const player = (x, z, feet = 0, height = PLAYER.height) => ({ x, z, feet, vy: 0, grounded: true, height });
/** Iet uz punktu; jump – lec ik pēc 0,6 s; atgriež stāvokli. Apstājas, ja sasniegts. */
function walkTo(st, x, z, { speed = 2.0, jump = false, maxSecs = 30 } = {}) {
  for (let i = 0; i < maxSecs / DT; i++) {
    const d = Math.hypot(x - st.x, z - st.z);
    if (d < 0.05 && st.grounded) break;
    const v = Math.min(speed, d / DT);
    ph.step(st, ((x - st.x) / Math.max(d, 1e-6)) * v, ((z - st.z) / Math.max(d, 1e-6)) * v, DT, jump && i % 36 === 0);
  }
  for (let i = 0; i < 60 && !st.grounded; i++) ph.step(st, 0, 0, DT, false);
  return st;
}
const near = (st, x, z, r = 0.2) => Math.hypot(st.x - x, st.z - z) < r;
const alongZ = (s) => s.dir === '+z' || s.dir === '-z';
/** Punkts zem kāpnēm: s – no apakšas, c – šķērsām (0…1). */
function under(st, s, c = st.id === 'S2b' ? 0.1 : 0.5) { // S2b vidū – galda futbols
  const P = stairPoint(st, s);
  const [w0, w1] = alongZ(st) ? st.x : st.z;
  const cross = w0 + (w1 - w0) * c;
  return alongZ(st) ? { x: cross, z: P.along, h: P.h } : { x: P.along, z: cross, h: P.h };
}
/** Zemākā kāpņu konstrukcijas apakša virs tēla apļa, kura centrs ir s no apakšas (kolīzijas posmu sākumi). */
function lowestUnder(st, s) {
  const L = stairLength(st);
  const n = Math.max(1, Math.ceil(L / STAIR_BUILD.slice - 1e-9));
  const dl = L / n;
  const sa = Math.max(0, Math.floor((s - PLAYER.radius) / dl + 1e-9) * dl);
  return stairPoint(st, sa).h - STAIR_BUILD.under;
}
/** Grīda zem punkta (pārsegums vai zeme, ne caurumā), zemāk par y. */
function floorBelow(x, z, y) {
  let best = 0;
  for (const s of H04.slabs) {
    if (!s.walkable || s.y > y + 1e-6 || s.y <= best) continue;
    if (x < s.x[0] || x > s.x[1] || z < s.z[0] || z > s.z[1]) continue;
    if ((s.holes || []).some((h) => x > h.x[0] && x < h.x[1] && z > h.z[0] && z < h.z[1])) continue;
    best = s.y;
  }
  return best;
}

test('kāpnes: zem pakāpieniem nav lielas kastes – stāvus / tupus / ne, pēc brīvā augstuma līdz redzamajai konstrukcijai', () => {
  let standOk = 0;
  for (const st of H04.stairs) {
    const L = stairLength(st);
    for (const f of [0.25, 0.5, 0.75, 0.95]) {
      const p = under(st, L * f);
      const base = floorBelow(p.x, p.z, st.y0);
      const clear = lowestUnder(st, L * f) - base; // zemākā vieta virs tēla apļa
      const stand = !ph.blocked(p.x, p.z, base, PLAYER.radius, PLAYER.height);
      const crouch = !ph.blocked(p.x, p.z, base, PLAYER.radius, PLAYER.crouchHeight);
      const tag = `${st.id} @ ${f} (brīvs ${clear.toFixed(2)} m)`;
      // zemāk par tupus augstumu – nevar; augstāk par stāvus + 5 cm – var stāvēt (ja vien to neaizņem statnis)
      if (clear < PLAYER.crouchHeight - 0.01 && clear > 0.45) assert.ok(!crouch, `${tag}: zem zemiem pakāpieniem nevar ielīst`);
      if (clear > PLAYER.crouchHeight + 0.05 && clear < PLAYER.height - 0.01) assert.ok(crouch && !stand, `${tag}: tikai tupus`);
      if (clear > PLAYER.height + 0.05) {
        assert.ok(stand, `${tag}: zem augstajiem pakāpieniem var stāvēt`);
        standOk++;
      }
    }
  }
  assert.ok(standOk >= 15, `stāvvietas zem kāpnēm: ${standOk}`);
});

test('kāpnes: no sāniem var ieiet zem augstajiem pakāpieniem un iziet atpakaļ (nevienā vietā neiesprūst)', () => {
  const tried = [];
  for (const st of H04.stairs) {
    const L = stairLength(st);
    const p = under(st, L * 0.92);
    const base = floorBelow(p.x, p.z, st.y0);
    if (lowestUnder(st, L * 0.92) - base < PLAYER.height + 0.05) continue;
    const [w0, w1] = alongZ(st) ? st.x : st.z;
    let ok = false;
    for (const out of [w0 - 0.6, w1 + 0.6]) {
      const o = alongZ(st) ? { x: out, z: p.z } : { x: p.x, z: out };
      if (ph.blocked(o.x, o.z, base) || Math.abs(ph.floorAt(o.x, o.z, base + 0.01) - base) > 0.01) continue;
      const s = walkTo(player(o.x, o.z, base), p.x, p.z);
      if (!near(s, p.x, p.z) || Math.abs(s.feet - base) > 0.01) continue;
      const back = walkTo(s, o.x, o.z, { jump: true });
      assert.ok(near(back, o.x, o.z, 0.3), `${st.id}: no apakšas atpakaļ ar lēcieniem (${back.x.toFixed(2)}, ${back.z.toFixed(2)})`);
      ok = true;
      break;
    }
    tried.push(st.id);
    assert.ok(ok, `${st.id}: zem augšējiem pakāpieniem var ieiet no sāniem`);
  }
  for (const id of ['G1', 'G2', 'G3', 'S2b', 'S3', 'TD-A-D1', 'TD-C-D1']) assert.ok(tried.includes(id), `${id} pārbaudītas`);
});

test('kāpnes: uzkāpt un nokāpt (arī lecot), margas notur, sānis uz grīdas – iet, tupus, lēcieni bez iestrēgšanas', () => {
  for (const st of H04.stairs) {
    const L = stairLength(st);
    const b = under(st, -0.8, 0.5);
    const t = under(st, L + 0.8, 0.5);
    for (const jump of [false, true]) {
      const s = walkTo(player(b.x, b.z, st.y0), t.x, t.z, { jump });
      assert.ok(near(s, t.x, t.z, 0.3) && Math.abs(s.feet - st.y1) < 0.02, `${st.id}: uz augšu${jump ? ' lecot' : ''} (${s.x.toFixed(2)}, ${s.z.toFixed(2)}, ${s.feet.toFixed(2)})`);
      const d = walkTo(s, b.x, b.z, { jump });
      assert.ok(near(d, b.x, b.z, 0.3) && Math.abs(d.feet - st.y0) < 0.02, `${st.id}: uz leju${jump ? ' lecot' : ''}`);
    }
    // marga: no kāpņu vidus iet šķērsām – paliek uz kāpnēm
    const m = under(st, L * 0.6, 0.5);
    const s = walkTo(player(b.x, b.z, st.y0), m.x, m.z);
    const side = alongZ(st) ? { x: st.x[1] + 2, z: m.z } : { x: m.x, z: st.z[1] + 2 };
    walkTo(s, side.x, side.z, { maxSecs: 3, jump: true });
    const inside = s.x > st.x[0] && s.x < st.x[1] && s.z > st.z[0] && s.z < st.z[1];
    assert.ok(inside && s.feet > st.y0 + 0.5, `${st.id}: margas notur uz kāpnēm`);
  }
  // gar kāpņu sānu uz grīdas (G1–G3 rietumos, S2b dienvidos): iet, tupus, lēcieni – progresē līdz galam
  const runs = [
    ...['G1', 'G2', 'G3'].map((id) => { const s = H04.stairs.find((q) => q.id === id); return { id, a: [60.7, s.z[0] + 0.2], b: [60.7, s.z[1] - 0.2] }; }),
    { id: 'S2b', a: [80.0, 4.25], b: [75.2, 4.25] },
    { id: 'S2b-zem', a: [75.1, 1.0], b: [79.2, 1.0] },
  ];
  for (const r of runs) {
    for (const mode of ['walk', 'crouch', 'jump']) {
      const s = player(r.a[0], r.a[1], 0, mode === 'crouch' ? PLAYER.crouchHeight : PLAYER.height);
      assert.ok(!ph.blocked(s.x, s.z, 0, PLAYER.radius, s.height), `${r.id}: sākums brīvs`);
      walkTo(s, r.b[0], r.b[1], { jump: mode === 'jump', speed: mode === 'crouch' ? PLAYER.crouch : 3.5 });
      assert.ok(near(s, r.b[0], r.b[1], 0.3), `${r.id} ${mode}: aiziet līdz galam (${s.x.toFixed(2)}, ${s.z.toFixed(2)})`);
      walkTo(s, r.a[0], r.a[1], { jump: mode === 'jump', speed: mode === 'crouch' ? PLAYER.crouch : 3.5 });
      assert.ok(near(s, r.a[0], r.a[1], 0.3), `${r.id} ${mode}: atpakaļ`);
    }
  }
});

test('lēciens zem kāpnēm: galva atduras pret pakāpieniem, tēls nokrīt uz grīdas un var aiziet (neuzlec caur kāpnēm)', () => {
  for (const id of ['G2', 'S2b', 'S3']) {
    const st = H04.stairs.find((q) => q.id === id);
    const L = stairLength(st);
    // vieta, kur brīvs ~2,1 m: stāvus var, lecot galva skar pakāpienus
    let f = 0.5;
    for (let k = 0; k < 40; k++) {
      const p = under(st, L * f);
      const clear = p.h - STAIR_BUILD.under - floorBelow(p.x, p.z, st.y0);
      if (clear > 2.1) f -= 0.01; else if (clear < 1.95) f += 0.01; else break;
    }
    const p = under(st, L * f);
    const s = player(p.x, p.z, 0);
    let maxFeet = 0;
    ph.step(s, 0, 0, DT, true);
    for (let i = 0; i < 90; i++) { ph.step(s, 0, 0, DT, false); maxFeet = Math.max(maxFeet, s.feet); }
    assert.ok(s.grounded && s.feet === 0, `${id}: nokrīt atpakaļ uz grīdas (kājas ${s.feet})`);
    assert.ok(maxFeet + PLAYER.height <= p.h - STAIR_BUILD.under + 0.02, `${id}: galva neiet cauri pakāpieniem (${(maxFeet + PLAYER.height).toFixed(2)})`);
    walkTo(s, p.x + (alongZ(st) ? -2.5 : 0), p.z + (alongZ(st) ? 0 : 2.5), { jump: true });
    assert.ok(!near(s, p.x, p.z, 1.0), `${id}: pēc lēciena var aiziet`);
  }
});

test('KA kāpņu telpa: galda futbols zem S2b ar 2 spēlētājiem; augstums pietiek, abas puses sasniedzamas, eja uz kāpnēm un durvīm brīva', () => {
  const tf = model.equipment.find((e) => e.id === 'TF-KA');
  assert.ok(tf && tf.type === 'tableFootball' && tf.level === 0, 'galds KA telpā');
  const S2b = H04.stairs.find((s) => s.id === 'S2b');
  assert.ok(rectOverlap(tf.rect, { x0: S2b.x[0], x1: S2b.x[1], z0: S2b.z[0], z1: S2b.z[1] }), 'zem kāpnēm S2b');
  assert.equal(tf.players.length, 2);
  assert.deepEqual(tf.players.map((p) => p.side).sort(), [-1, 1], 'pretējās pusēs, viens pret otru');
  // brīvs augstums virs spēlētājiem (galvas 1,85 m) un virs galda
  const headroom = (x) => 1.44 + ((S2b.x[1] - x) / (S2b.x[1] - S2b.x[0])) * 3.06 - STAIR_BUILD.under;
  assert.ok(headroom(tf.rect.x1) > 2.6, `virs galda ${headroom(tf.rect.x1).toFixed(2)} m`);
  // NPC kolīzijas (tās pašas kā AmbientActors) – spēlētāju vietās
  const npcs = tf.players.map((p) => ({ x: tf.x, z: tf.z + p.side * (tf.d / 2 + 0.3) }));
  const ph2 = new Physics(buildWorldModel(H04));
  for (const n of npcs) ph2.dynamic.push({ x0: n.x - 0.28, x1: n.x + 0.28, z0: n.z - 0.28, z1: n.z + 0.28, y0: 0, y1: 1.8, kind: 'npc', active: true });
  for (const n of npcs) assert.ok(n.z > S2b.z[0] - 0.4 && n.z < S2b.z[1] + 0.4 && headroom(n.x + 0.6) > 2.6, 'spēlētāji zem kāpnēm ar galvu brīvi');
  const nb = navBounds(H04);
  const reach = (from, x, z, r = 0.35) => bfs(ph2, { ...from, feet: 0 }, (px, pz, f) => f === 0 && Math.hypot(px - x, pz - z) <= r, { bounds: nb }).found;
  const doorW = { x: 71.6, z: 6.75 };
  // abas garās malas (aiz spēlētājiem) un abi gali – sasniedzami no durvīm
  assert.ok(reach(doorW, tf.x, 0.75), 'ziemeļu puse (aiz spēlētāja)');
  assert.ok(reach(doorW, tf.x, 4.25), 'dienvidu puse (aiz spēlētāja)');
  assert.ok(reach(doorW, tf.rect.x0 - 0.45, tf.z), 'rietumu gals');
  assert.ok(reach(doorW, tf.rect.x1 + 0.45, tf.z), 'austrumu gals (zem kāpnēm)');
  // eja: durvis W → S2a apakša → durvis S (WC) – brīvas, un ar galdu nekrustojas
  assert.ok(reach(doorW, 81.5, 7.0), 'līdz kāpņu S2a apakšai');
  assert.ok(reach(doorW, 79.5, 9.1), 'līdz durvīm S');
  const route = { x0: 71, x1: 84.3, z0: 4.6, z1: 9.6 };
  assert.ok(!rectOverlap(tf.rect, route), 'galds ārpus ejas starp durvīm un kāpnēm');
  for (const n of npcs) assert.ok(n.z + 0.28 < route.z0, 'spēlētāji ārpus ejas');
  // uz augšu pa kāpnēm S2a → laukums → S2b līdz 2. stāvam
  assert.ok(bfs(ph2, { ...doorW, feet: 0 }, (x, z, f) => Math.abs(f - 4.5) < 0.05 && x < 75.2 && z > 1.5 && z < 3.9, { bounds: nb }).found, 'kāpnes uz 2. stāvu');
});

test('APU platformas zem A un C astes: sasniedzamas, kāpnes un klājs strādā, no klāja APU lūkas rokas stiepienā', () => {
  const nb = navBounds(H04);
  for (const [id, ac] of [['APU-A', 'A'], ['APU-C', 'C']]) {
    const p = model.structures.find((s) => s.id === id);
    assert.ok(p && p.type === 'apuPlatform' && p.walk, `${id} ir`);
    const plane = model.aircraft.find((a) => a.id === ac);
    const zc = plane.nose[1];
    const tailX = Math.max(...plane.parts.map((q) => q.x1));
    assert.ok(Math.abs(p.x - 66.1) < 0.01 && p.rect.x1 <= tailX + 0.01 && p.rect.x0 > tailX - 2.5, `${id} zem astes gala (APU)`);
    // klājs uz lidmašīnas ass
    const deck = { x: p.x, z: zc };
    assert.ok(Math.abs(ph.floorAt(deck.x, deck.z, p.deckH - 0.15) - p.deckH) < 1e-6, `${id}: klājs ${p.deckH} m uz ass`);
    // no spawn (dienvidu eja) līdz klājam
    const spawn = { x: H04.spawn.x, z: H04.spawn.z, feet: 0 };
    const r = bfs(ph, spawn, (x, z, f) => Math.abs(f - p.deckH) < 0.02 && Math.abs(z - zc) < 0.3 && Math.abs(x - p.x) < 0.4, { bounds: nb });
    assert.ok(r.found, `${id}: klājs sasniedzams no sākuma punkta`);
    // taisns gājiens: no K1 ejas uz kāpņu apakšu un pa kāpnēm uz klāja (bez neredzamām sienām)
    const bottomZ = p.rect.z1 + 0.6;
    for (const jump of [false, true]) {
      const s = player(68.4, bottomZ + 0.4);
      walkTo(s, p.x, bottomZ, { jump });
      assert.ok(near(s, p.x, bottomZ, 0.25), `${id}: līdz kāpnēm${jump ? ' lecot' : ''} (${s.x.toFixed(2)}, ${s.z.toFixed(2)})`);
      walkTo(s, deck.x, deck.z, { jump });
      assert.ok(near(s, deck.x, deck.z, 0.25) && Math.abs(s.feet - p.deckH) < 0.02, `${id}: uz klāja${jump ? ' lecot' : ''} (${s.x.toFixed(2)}, ${s.z.toFixed(2)}, ${s.feet.toFixed(2)})`);
      // priekšā marga: ejot uz ziemeļiem (pa priekšu, arī lecot), paliek uz klāja
      const fr = walkTo({ ...s }, deck.x, zc - 1.5, { maxSecs: 2, jump: true });
      assert.ok(Math.abs(fr.feet - p.deckH) < 0.02 && fr.z > zc - 0.6, `${id}: priekšējā marga notur (z ${fr.z.toFixed(2)}, kājas ${fr.feet.toFixed(2)})`);
      // stāvus uz klāja, var piecelties no tupus; APU (astes konusa apakša) virs galvas ≤ 0,6 m
      assert.ok(ph.canStand(s), `${id}: uz klāja var stāvēt`);
      const cone = plane.parts.filter((q) => q.id.startsWith('tailCone') && deck.x >= q.x0 && deck.x <= q.x1)[0];
      const gap = cone.y0 - (p.deckH + PLAYER.height);
      assert.ok(gap >= 0 && gap <= 0.6, `${id}: APU lūkas ${gap.toFixed(2)} m virs galvas`);
      // pa klāju gar asi (APU zona x 65,7…66,5) – brīvi
      walkTo(s, 66.45, zc);
      assert.ok(near(s, 66.45, zc, 0.1), `${id}: klājā zem APU uz austrumiem`);
      walkTo(s, 65.9, zc);
      assert.ok(near(s, 65.9, zc, 0.1), `${id}: klājā zem APU uz rietumiem`);
      // atpakaļ lejā pa kāpnēm
      walkTo(s, p.x, bottomZ + 0.3, { jump });
      assert.ok(Math.abs(s.feet) < 0.02 && near(s, p.x, bottomZ + 0.3, 0.3), `${id}: nokāpj lejā`);
    }
  }
});

test('astes kolīzijas: tukšā vieta zem un blakus astes konusam staigājama, lidmašīna pati – cieta', () => {
  for (const ac of ['A', 'C']) {
    const plane = model.aircraft.find((a) => a.id === ac);
    const zc = plane.nose[1];
    const jack = model.equipment.find((e) => e.id === `JK-${ac}-T`);
    // zem konusa (ārpus pacēlāja) un blakus tam – stāvus brīvi (agrāk: kaste y 1,5 līdz pašam galam)
    for (const [x, z] of [[62.3, zc + 1.0], [64.5, zc], [65.0, zc - 0.8], [66.8, zc - 1.0], [62.5, zc + 1.9], [61.9, zc - 2.1]]) {
      assert.ok(!ph.blocked(x, z, 0), `${ac}: zem astes (${x}, ${z.toFixed(1)}) var stāvēt`);
    }
    // gājiens zem astes šķērsām (ziemeļi → dienvidi) un gareniski (līdz K1) – bez neredzamām sienām
    const s = walkTo(player(65.0, zc - 4.5), 65.0, zc + 4.5, { jump: true });
    assert.ok(near(s, 65.0, zc + 4.5, 0.3), `${ac}: šķērsām zem astes`);
    const g = walkTo(player(62.6, zc - 1.2), 68.4, zc - 1.2); // dienvidu pusē stāv APU platforma
    assert.ok(near(g, 68.4, zc - 1.2, 0.3), `${ac}: gareniski zem astes līdz K1`);
    // lidmašīna cieta: fizelāža (salona apakša), astes konusa iekšpuse, pacēlājs
    // v21: paceltai C fizelāžas apakša 2,55 m – zem tās var paiet
    if (!plane.lift) assert.ok(ph.blocked(58, zc, 0), `${ac}: zem fizelāžas (apakša 1,5 m) stāvus nevar`);
    else assert.ok(!ph.blocked(58, zc, 0) && ph.blocked(58, zc, 0, PLAYER.radius, 2.7), `${ac}: zem paceltas fizelāžas (apakša 2,55 m) var paiet, augstāk – ne`);
    assert.ok(ph.blocked(63.0, zc, 2.0 + (plane.lift || 0), PLAYER.radius, 0.5), `${ac}: astes konusa iekšpuse cieta`);
    assert.ok(ph.blocked(jack.x, jack.z, 0), `${ac}: astes pacēlājs ciets`);
    // kils un stabilizators cieti (mezanīna līmenī: zem stabilizatora tikai tupus)
    const fin = plane.parts.find((q) => q.id === 'fin3');
    assert.ok(ph.blocked((fin.x0 + fin.x1) / 2, zc, fin.y0, PLAYER.radius, 0.5, null, 0), `${ac}: kils ciets`);
    // v21: C (Bay 2) pacelta par 1,05 m – zem stabilizatora no mezanīna var stāvēt (brīvs 2,57 m)
    if (!plane.lift) {
      assert.ok(ph.blocked(66.0, zc + 4.6, 4.5), `${ac}: zem stabilizatora no mezanīna stāvus nevar`);
      assert.ok(!ph.blocked(66.0, zc + 4.6, 4.5, PLAYER.radius, PLAYER.crouchHeight), `${ac}: zem stabilizatora tupus var`);
    } else assert.ok(!ph.blocked(66.0, zc + 4.6, 4.5), `${ac}: paceltam stabilizatoram zem var stāvēt`);
  }
});
