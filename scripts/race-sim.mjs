// v29: „The Rokla Grand Prix” – sacīkšu simulācija bez pārlūka (Node): NPC braucēju laiki (dažādas nejaušības sēklas) un
// spēlētāja „labais braucējs” ar īsto rokas ratu fiziku (PalletLifterSystem.scoot: W/S, A/D kā taustiņi, 60 Hz), arī ar
// kļūdām (sadursme – apstājas; nokavēts pagrieziens – stūre īsi neklausa). Lieto skaņošanai un tests/v29.test.js.
// Lietošana: node scripts/race-sim.mjs [skrējienu skaits]
import { H04 } from '../src/layout/h04Layout.js';
import { buildWorldModel } from '../src/world/model.js';
import { Physics } from '../src/world/physics.js';
import { MovableSystem } from '../src/world/movables.js';
import { PalletLifterSystem } from '../src/world/palletLifters.js';
import { RACE } from '../src/config/race.js';
import { Track, NpcRider, RiderProgress, doorGuide } from '../src/game/raceLogic.js';

export function rngFrom(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export const makeTrack = (cfg = RACE) => new Track(cfg.path, cfg.checkpoints, { tight: cfg.tight, curveWindow: cfg.curveWindow });

/** v29: durvju vadotne (kā race.js): ja nolīmeņota rokla kustas durvju zonā – pievelk asij, ja jaunā poza brīva. */
export function applyGuide(cfg, movables, it, dt) {
  if (Math.abs(it.vel || 0) < 0.1) return false;
  for (const d of cfg.singleDoors || []) {
    if (!d.guide) continue;
    const p = doorGuide(it, d.guide, dt);
    if (p && !movables.collides(it, p)) { Object.assign(it, p); movables.sync(it); return true; }
  }
  return false;
}

/** NPC braucēji vieni (bez spēlētāja): finiša laiki. */
export function simNpcs(seed = 1, { cfg = RACE, dt = 1 / 60, maxT = 200 } = {}) {
  const tr = makeTrack(cfg);
  const rng = rngFrom(seed);
  const lanes = cfg.grid.lanes.filter((_, i) => i !== cfg.grid.playerLane);
  const p0 = tr.at(0);
  const riders = cfg.riders.map((rc, k) => new NpcRider(tr, rc, { laneOffset: (lanes[k] - p0.z) * p0.dx, brake: cfg.brake, stuckSeconds: cfg.stuckSeconds, ghostSeconds: cfg.ghostSeconds, rng }));
  const split = {};
  for (let t = 0; t < maxT && riders.some((r) => !r.progress.finished); t += dt) {
    for (const r of riders) {
      const e = r.step(dt, { time: t + dt });
      if (e) (split[r.id] ||= []).push(+(t + dt).toFixed(2));
    }
  }
  return Object.fromEntries(riders.map((r) => [r.id, { time: r.progress.finishTime, style: r.cfg.style, splits: split[r.id] }]));
}

/**
 * Spēlētāja „labais braucējs” ar īsto fiziku. mistakes: [{ at: s, kind: 'crash' | 'miss', secs }]
 * crash – rokla apstājas uz vietas (kā atsitoties), miss – stūre secs s neklausa (pārbrauc pagriezienu, atsitas, atgriežas).
 */
export function simPlayer({ cfg = RACE, dt = 1 / 60, maxT = 200, mistakes = [], pace = 1.0, world = null } = {}) {
  const w = world || (() => {
    const model = buildWorldModel(H04);
    const physics = new Physics(model);
    const movables = new MovableSystem(physics, H04);
    return { model, physics, movables, lifters: new PalletLifterSystem(movables, model) };
  })();
  const { movables, lifters } = w;
  const tr = makeTrack(cfg);
  const prof = tr.speedProfile({ top: 11 * pace, grip: 1.7 * pace, narrow: 2.6, brake: 8 });
  const it = movables.byId.get(cfg.jack);
  const G = cfg.grid;
  Object.assign(it, { x: G.x, z: G.lanes[G.playerLane], angle: (G.yawDeg * Math.PI) / 180, vel: 0, y: 0 });
  it.entry.active = true;
  movables.sync(it);
  const m = lifters.mount(it, 0);
  if (!m.ok) throw new Error('mount ' + m.reason);
  const prog = new RiderProgress(cfg.checkpoints);
  let s = 0;
  let t = 0;
  let hits = 0;
  let missT = 0;
  let dazeT = 0;
  const done = new Set();
  let bestS = 0;
  let noProg = 0;
  let respawns = 0;
  const splits = [];
  for (; t < maxT && !prog.finished; t += dt) {
    const n = prog.next;
    const lo = n > 0 ? tr.cpS[n - 1] - 4 : 0;
    s = tr.project(it.x, it.z, Math.max(0, Math.min(lo, s - 3)), Math.min(tr.length, s + 8)).s;
    const v = it.vel || 0;
    const look = Math.min(tr.clearance(s), tr.clearance(s + 2)) < 0.9 ? 0.9 : Math.max(1.6, Math.min(4.0, 1.2 + 0.3 * v));
    const p = tr.at(Math.min(tr.length, s + look));
    const want = Math.atan2(-(p.x - it.x), -(p.z - it.z));
    let e = want - it.angle;
    while (e > Math.PI) e -= 2 * Math.PI;
    while (e < -Math.PI) e += 2 * Math.PI;
    let turn = Math.abs(e) > 0.02 ? (e < 0 ? 1 : -1) : 0;
    let vt = Math.min(prof.at(s + 0.5), prof.at(s + 1.5));
    if (Math.abs(e) > 0.6) vt = Math.min(vt, 2.0);
    let push = v < vt - 0.15 ? 1 : v > vt + 0.4 ? -1 : 0;
    for (const mk of mistakes) {
      const key = mistakes.indexOf(mk);
      if (done.has(key) || s < mk.at) continue;
      done.add(key);
      if (mk.kind === 'crash') { it.vel = 0; dazeT = mk.secs ?? 0.6; } else missT = mk.secs || 0.8;
    }
    if (missT > 0) { missT -= dt; turn = 0; push = 1; }
    if (dazeT > 0) { dazeT -= dt; turn = 0; push = 0; }
    const r = lifters.ride(dt, push, turn, 0);
    applyGuide(cfg, movables, it, dt);
    if (r.blocked && Math.abs(v) > 1) { hits++; if (process.env.SIMDBG) console.log("hit", t.toFixed(2), s.toFixed(1), it.x.toFixed(2), it.z.toFixed(2), v.toFixed(2), r.blocked); }
    // ja iestrēdzis pret sienu – mazliet atpakaļ (kā spēlētājs ar S)
    if (r.blocked && Math.abs(it.vel) < 0.05) { for (let k = 0; k < 12; k++) lifters.ride(dt, -1, turn, 0); t += 12 * dt; }
    // R – atpakaļ trasē (kā spēlē: pie pēdējā kontrolpunkta), ja 3 s nav progresa
    if (s > bestS + 0.5) { bestS = s; noProg = 0; } else if ((noProg += dt) > 3) {
      const n2 = prog.next;
      const s0 = n2 > 0 ? tr.cpS[n2 - 1] : 0;
      const q = tr.at(s0 + 0.5);
      Object.assign(it, { x: q.x, z: q.z, angle: Math.atan2(-q.dx, -q.dz), vel: 0 });
      movables.sync(it);
      s = s0 + 0.5; bestS = s; noProg = 0; respawns++;
    }
    const ev = prog.check(it.x, it.z, t + dt);
    if (ev) splits.push(+(t + dt).toFixed(2));
  }
  lifters.dismount?.(0);
  return { time: prog.finished ? +prog.finishTime.toFixed(2) : null, next: prog.next, splits, hits, respawns, s: +s.toFixed(1) };
}

const isMain = /race-sim.mjs$/.test(process.argv[1] || '');
if (isMain) {
  const N = +(process.argv[2] || 6);
  const all = {};
  for (let k = 1; k <= N; k++) {
    const r = simNpcs(k);
    for (const [id, v] of Object.entries(r)) (all[id] ||= []).push(v.time);
    console.log(`seed ${k}: ` + Object.entries(r).map(([id, v]) => `${id}(${v.style}) ${v.time?.toFixed(2)}`).join('  '));
  }
  for (const [id, ts] of Object.entries(all)) console.log(`${id}: mean ${(ts.reduce((a, b) => a + b, 0) / ts.length).toFixed(2)} min ${Math.min(...ts).toFixed(2)} max ${Math.max(...ts).toFixed(2)}`);
  const clean = simPlayer();
  console.log('player clean', JSON.stringify(clean));
  console.log('player 1 crash', JSON.stringify(simPlayer({ mistakes: [{ at: 120, kind: 'crash' }] })));
  console.log('player missed turn', JSON.stringify(simPlayer({ mistakes: [{ at: 66, kind: 'miss', secs: 0.9 }] })));
}
