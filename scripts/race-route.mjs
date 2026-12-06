// v27/v29: „The Rokla Grand Prix” trases ceļa punkti. RACE.route ([x, z] vai { cp: i }) – secīgi ceļa punkti; katrs posms:
// taisni, ja braucēja rokla ar rezervi tur ietilpst, citādi A* pa zāles grīdu ar lielāko klīrensu, kas atrod ceļu
// (1,15 → 0,33 m – šaurās durvīs un ejās mazāks). Pēc tam pārbauda: rokas rati ar braucēju (OBB 0,56 × 1,7 m, augstums 2 m),
// pagriezti pa braukšanas virzienu, ik 0,1 m visā trasē nedrīkst saskarties ne ar ko (MovableSystem.collides).
// Izvade: path un tight (posmi, kur brīvā vieta < 1,15 m). --write – ieraksta src/config/race.js; --check – tikai pārbauda.
// Lietošana: node scripts/race-route.mjs [--write] [--check]
import fs from 'node:fs';
import { H04 } from '../src/layout/h04Layout.js';
import { buildWorldModel } from '../src/world/model.js';
import { Physics } from '../src/world/physics.js';
import { MovableSystem } from '../src/world/movables.js';
import { RACE } from '../src/config/race.js';
import { sweepJack, clearanceAt } from './race-sweep.mjs';
import { Track } from '../src/game/raceLogic.js';

const model = buildWorldModel(H04);
const physics = new Physics(model);
const movables = new MovableSystem(physics, H04);
for (const it of movables.items) if (it.cfg.raceOnly) it.entry.active = false; // sacīkšu rokla – tikai sacīkšu laikā
const CLRS = [1.15, 0.9, 0.7, 0.5, 0.4, 0.33];
const STEP = 0.25;
const free = (x, z, r) => !physics.blocked(x, z, 0, r, 2.0) && Math.abs(physics.floorAt(x, z, 0.1)) < 0.05;
const los = (p, q, r) => { const d = Math.hypot(q.x - p.x, q.z - p.z); const n = Math.max(1, Math.ceil(d / 0.1)); for (let s = 0; s <= n; s++) if (!free(p.x + ((q.x - p.x) * s) / n, p.z + ((q.z - p.z) * s) / n, r)) return false; return true; };

function astar(a, b, clr) {
  const k = (i, j) => `${i},${j}`;
  const ox = a.x; const oz = a.z;
  const goal = { i: Math.round((b.x - ox) / STEP), j: Math.round((b.z - oz) / STEP) };
  const open = [{ i: 0, j: 0, g: 0, f: 0 }];
  const g = new Map([[k(0, 0), 0]]);
  const par = new Map();
  const D = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  let n = 0;
  while (open.length) {
    let bi = 0;
    for (let q = 1; q < open.length; q++) if (open[q].f < open[bi].f) bi = q;
    const c = open[bi];
    open[bi] = open[open.length - 1];
    open.pop();
    if (++n > 120000) break;
    if (Math.abs(c.i - goal.i) <= 1 && Math.abs(c.j - goal.j) <= 1) {
      const out = [];
      for (let key = k(c.i, c.j); key; key = par.get(key)) { const [i, j] = key.split(',').map(Number); out.push({ x: ox + i * STEP, z: oz + j * STEP }); }
      return out.reverse();
    }
    for (const [di, dj] of D) {
      const i = c.i + di; const j = c.j + dj;
      const x = ox + i * STEP; const z = oz + j * STEP;
      const ng = c.g + Math.hypot(di, dj);
      if (ng >= (g.get(k(i, j)) ?? Infinity)) continue;
      if (!free(x, z, clr)) continue;
      g.set(k(i, j), ng);
      par.set(k(i, j), k(c.i, c.j));
      open.push({ i, j, g: ng, f: ng + Math.hypot(i - goal.i, j - goal.j) });
    }
  }
  return null;
}

/** Posms p → q: taisni (ja var ar clr ≥ 0,45) vai A* ar lielāko iespējamo klīrensu, tad izlīdzināts ar to pašu klīrensu. */
function segment(p, q) {
  for (const clr of CLRS) {
    if (clr < 0.45) break;
    if (los(p, q, clr)) return { pts: [q], clr };
  }
  for (const clr of CLRS) {
    const raw = astar(p, q, clr);
    if (!raw) continue;
    raw[0] = p;
    raw[raw.length - 1] = q;
    const keep = [];
    let i = 0;
    while (i < raw.length - 1) {
      let j = raw.length - 1;
      while (j > i + 1 && !los(raw[i], raw[j], Math.min(clr, 0.33))) j--;
      keep.push(raw[j]);
      i = j;
    }
    return { pts: keep, clr };
  }
  throw new Error(`no path ${JSON.stringify(p)} → ${JSON.stringify(q)}`);
}

/** Posmi, kur trases ass brīvā vieta < 1,15 m: [[s0, s1, mazākais klīrenss]] (ik 0,25 m; blakus posmi apvienoti). */
export function tightSpans(path) {
  const tr = new Track(path, []);
  const out = [];
  let cur = null;
  for (let s = 0; s <= tr.length + 1e-6; s += 0.25) {
    const p = tr.at(s);
    const c = clearanceAt(physics, p.x, p.z);
    if (c < 1.15) {
      if (cur && s - cur[1] <= 0.26) { cur[1] = s; cur[2] = Math.min(cur[2], c); } else { cur = [s, s, c]; out.push(cur); }
    }
  }
  return out.map(([a, b, c]) => [+a.toFixed(2), +b.toFixed(2), c]);
}

export function buildPath(cfg = RACE) {
  const pts = cfg.route.map((r) => (Array.isArray(r) ? { x: r[0], z: r[1] } : { x: cfg.checkpoints[r.cp].x, z: cfg.checkpoints[r.cp].z }));
  const out = [pts[0]];
  const segs = [];
  for (let c = 0; c < pts.length - 1; c++) {
    const s = segment(pts[c], pts[c + 1]);
    segs.push({ from: pts[c], to: pts[c + 1], clr: s.clr, n: s.pts.length });
    out.push(...s.pts);
  }
  if (cfg.runout) out.push({ x: cfg.runout[0], z: cfg.runout[1] });
  const path = out.map((p) => [+p.x.toFixed(2), +p.z.toFixed(2)]);
  return { path, tight: tightSpans(path), segs };
}

const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (isMain) {
  const check = process.argv.includes('--check');
  const res = check ? { path: RACE.path, tight: RACE.tight, segs: [] } : buildPath();
  let len = 0;
  for (let q = 1; q < res.path.length; q++) len += Math.hypot(res.path[q][0] - res.path[q - 1][0], res.path[q][1] - res.path[q - 1][1]);
  for (const s of res.segs) if (s.clr < 1.15) console.error(`  narrow segment (${s.from.x};${s.from.z}) → (${s.to.x};${s.to.z}) clearance ${s.clr} m`);
  const sw = sweepJack(physics, movables, res.path);
  console.error(`points ${res.path.length}, length ${len.toFixed(1)} m, jack sweep: ${sw.hits.length} hits, min side margin ${sw.minMargin.toFixed(2)} m @ (${sw.minAt.map((v) => v.toFixed(1)).join(';')})`);
  for (const h of sw.hits.slice(0, 12)) console.error(`  HIT s=${h.s.toFixed(1)} (${h.x.toFixed(2)};${h.z.toFixed(2)}) ${h.kind}`);
  if (process.argv.includes('--write') && !check) {
    const file = new URL('../src/config/race.js', import.meta.url);
    let src = fs.readFileSync(file, 'utf8');
    src = src.replace(/^  path: \[.*\],$/m, `  path: ${JSON.stringify(res.path)},`).replace(/^  tight: \[.*\],$/m, `  tight: ${JSON.stringify(res.tight)},`);
    fs.writeFileSync(file, src);
    console.error('written src/config/race.js');
  } else if (!check) console.log(JSON.stringify(res.path));
  process.exit(sw.hits.length ? 1 : 0);
}
