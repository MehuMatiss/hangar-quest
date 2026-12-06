// Režģa meklēšana plašumā (BFS), izmantojot to pašu fiziku kā spēlētājs.
// Lieto pārbaudēm (vai kāpnes savieno līmeņus, vai kvesta mērķi ir sasniedzami),
// pogai „Atsprūst” (drošas, no sākuma punkta sasniedzamas vietas) un izspēles autopilotam (ceļš).

import { PLAYER } from './physics.js';
import { mapBounds } from './geom.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/**
 * @param physics  Physics instance
 * @param start    {x, z, feet}
 * @param isGoal   (x, z, feet) => boolean; null = apstaigāt visu (flood fill)
 * @param opts.path   ja true – atgriež arī ceļu [{x, z, feet}, …] no starta līdz mērķim
 * @param opts.collect ja true – atgriež visus apmeklētos stāvokļus `nodes` (x, z, feet masīvi)
 * @param opts.radius  kustīgā objekta rādiuss (spēlētājs 0.3; rati – cartWidth / 2)
 * @returns {found, x, z, feet, visited, path?, nodes?}
 */
export function bfs(physics, start, isGoal, opts = {}) {
  return bfsJob(physics, start, isGoal, opts).run(Infinity);
}

/**
 * v16: tā pati meklēšana pa daļām (lai garš ceļa aprēķins nebremzē kadrus). job.run(budget) apstrādā līdz budget
 * mezgliem un atgriež rezultātu (kā bfs) vai null, ja vēl nav pabeigts; job.done – vai pabeigts.
 */
export function bfsJob(physics, start, isGoal, { step = 0.25, maxNodes = 900000, bounds = null, path = false, collect = false, radius = PLAYER.radius } = {}) {
  const B = bounds || physics.model.bounds;
  const key = (ix, iz, iy) => ((ix + 2000) * 5000 + (iz + 2000)) * 128 + (iy + 32);
  const seen = new Set();
  const qi = [];
  const qj = [];
  const qf = [];
  const parent = path ? [] : null;
  let head = 0;
  const job = { done: false, result: null, run: null };
  const done = (found, h) => {
    const out = { found, visited: seen.size };
    if (found) Object.assign(out, { x: start.x + qi[h] * step, z: start.z + qj[h] * step, feet: qf[h] });
    if (found && path) {
      const p = [];
      for (let n = h; n >= 0; n = parent[n]) p.push({ x: start.x + qi[n] * step, z: start.z + qj[n] * step, feet: qf[n] });
      out.path = p.reverse();
    }
    if (collect) out.nodes = { x: qi.map((i) => start.x + i * step), z: qj.map((j) => start.z + j * step), feet: qf.slice() };
    job.done = true;
    job.result = out;
    return out;
  };
  const f0 = physics.floorAt(start.x, start.z, start.feet);
  if (physics.blocked(start.x, start.z, f0, radius)) {
    job.done = true;
    job.result = { found: false, visited: 0, startBlocked: true };
  } else {
    seen.add(key(0, 0, Math.round(f0 * 4)));
    qi.push(0); qj.push(0); qf.push(f0);
    parent?.push(-1);
  }
  job.run = (budget = Infinity) => {
    if (job.done) return job.result;
    let n = 0;
    while (head < qi.length) {
      if (n++ >= budget) return null;
      const i = qi[head];
      const j = qj[head];
      const feet = qf[head];
      const x = start.x + i * step;
      const z = start.z + j * step;
      if (isGoal && isGoal(x, z, feet)) return done(true, head);
      head++;
      if (seen.size > maxNodes) break;
      for (const [di, dj] of DIRS) {
        const nx = x + di * step;
        const nz = z + dj * step;
        if (nx < B.x[0] || nx > B.x[1] || nz < B.z[0] || nz > B.z[1]) continue;
        const g = physics.floorAt(nx, nz, feet);
        if (g < feet - PLAYER.snapDown) continue;
        if (physics.blocked(nx, nz, Math.max(feet, g), radius)) continue;
        const k = key(i + di, j + dj, Math.round(g * 4));
        if (seen.has(k)) continue;
        seen.add(k);
        qi.push(i + di); qj.push(j + dj); qf.push(g);
        parent?.push(head - 1);
      }
    }
    return done(false, -1);
  };
  return job;
}

/** BFS meklēšanas apgabals: ēka + 2 m josla apkārt. */
export function navBounds(layout) {
  // v20: ēka + apkārtne (gājēju pāreja, caurlaižu punkts)
  const b = mapBounds(layout);
  return { x: [b.x[0] - 2, b.x[1] + 2], z: [b.z[0] - 2, b.z[1] + 2] };
}

/**
 * Atrod tuvāko drošo vietu: no sākuma punkta sasniedzama, uz līdzenas grīdas (nevis kāpnēs),
 * ar brīvu vietu apkārt. `reach` – iepriekš aprēķināts bfs(..., {collect: true}).nodes.
 * Dod priekšroku tam pašam līmenim un vietām ar lielāku brīvo rādiusu.
 */
export function findSafeSpot(physics, reach, pos, levelsY) {
  const onLevel = (f) => levelsY.some((y) => Math.abs(f - y) < 0.02);
  for (const clear of [1.0, 0.6, PLAYER.radius + 0.05]) {
    let best = -1;
    let bestD = Infinity;
    for (let n = 0; n < reach.x.length; n++) {
      const f = reach.feet[n];
      if (!onLevel(f)) continue;
      const dx = reach.x[n] - pos.x;
      const dz = reach.z[n] - pos.z;
      const dy = (f - pos.feet) * 4; // cits stāvs = tālāk
      const d = dx * dx + dz * dz + dy * dy;
      if (d >= bestD) continue;
      if (physics.blocked(reach.x[n], reach.z[n], f, clear)) continue;
      best = n;
      bestD = d;
    }
    if (best >= 0) return { x: reach.x[best], z: reach.z[best], feet: reach.feet[best], clearance: clear };
  }
  return null;
}
