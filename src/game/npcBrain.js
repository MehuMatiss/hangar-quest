// Fona mehāniķu un frāžu loģika bez Three.js (lieto arī testi):
// darba vietu izvēle (ne pie kvesta mērķiem), ceļa plānošana un frāžu laika atstarpes.

import { bfs, bfsJob, navBounds } from '../world/nav.js';

/** Vai darba vieta ir pietiekami tālu no visiem aizliegtajiem punktiem (kvesta mērķi, mijiedarbības). */
export function stationAllowed(st, avoid, radius) {
  return avoid.every((p) => (p.level ?? 0) !== st.level || Math.hypot(p.x - st.x, p.z - st.z) >= radius + (p.r || 0));
}

/** Nejauša atļauta darba vieta (ne tā pati, ne aizņemta). */
export function pickStation(stations, avoid, radius, exclude = new Set(), rand = Math.random) {
  const ok = stations.filter((s) => !exclude.has(s.id) && stationAllowed(s, avoid, radius));
  if (!ok.length) return null;
  return ok[Math.floor(rand() * ok.length) % ok.length];
}

/** Ceļš starp diviem punktiem ar to pašu fiziku (rādiuss 0.35 m), izlīdzināts ar redzamības pārbaudi. */
export function planPath(physics, layout, from, to, { radius = 0.35, step = 0.8 } = {}) {
  const res = bfs(physics, { x: from.x, z: from.z, feet: from.feet ?? 0 },
    (x, z, f) => Math.abs(f - (to.feet ?? 0)) < 0.05 && Math.hypot(x - to.x, z - to.z) <= Math.max(step * 0.75, 0.6),
    { bounds: navBounds(layout), path: true, step, radius, maxNodes: 200000 });
  if (!res.found) return null;
  const pts = [...res.path, { x: to.x, z: to.z, feet: to.feet ?? 0 }];
  return smoothPath(physics, pts, radius);
}

/**
 * v16: planPath pa daļām. job.step(ms) strādā ne ilgāk par ~ms milisekundēm un atgriež true, kad pabeigts;
 * tad job.path – izlīdzināts ceļš vai null (kā planPath). Lieto fona mehāniķi, lai ceļu aprēķins nebremzētu kadrus.
 */
export function planPathJob(physics, layout, from, to, { radius = 0.35, step = 0.8, now = () => performance.now() } = {}) {
  const search = bfsJob(physics, { x: from.x, z: from.z, feet: from.feet ?? 0 },
    (x, z, f) => Math.abs(f - (to.feet ?? 0)) < 0.05 && Math.hypot(x - to.x, z - to.z) <= Math.max(step * 0.75, 0.6),
    { bounds: navBounds(layout), path: true, step, radius, maxNodes: 200000 });
  const job = { done: false, path: null, nodes: 0 };
  let sm = null; // izlīdzināšanas stāvoklis (tas pats algoritms kā smoothPath, pa vienai redzamības pārbaudei)
  job.step = (ms = 2) => {
    if (job.done) return true;
    const t0 = now();
    while (now() - t0 < ms) {
      if (!sm) {
        const res = search.run(64);
        job.nodes += 64;
        if (!res) continue;
        if (!res.found) { job.done = true; return true; }
        const pts = [...res.path, { x: to.x, z: to.z, feet: to.feet ?? 0 }];
        if (pts.length <= 2) { job.done = true; job.path = pts; return true; }
        sm = { pts, out: [pts[0]], i: 0, j: pts.length - 1 };
        continue;
      }
      const { pts, out } = sm;
      if (sm.j > sm.i + 1 && !lineClear(physics, pts[sm.i], pts[sm.j], radius)) { sm.j--; continue; }
      out.push(pts[sm.j]);
      sm.i = sm.j;
      sm.j = pts.length - 1;
      if (sm.i >= pts.length - 1) { job.done = true; job.path = out; return true; }
    }
    return false;
  };
  return job;
}

function lineClear(physics, a, b, radius) {
  const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.25));
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const x = a.x + (b.x - a.x) * t;
    const z = a.z + (b.z - a.z) * t;
    if (physics.blocked(x, z, a.feet ?? 0, radius)) return false;
    if (Math.abs(physics.floorAt(x, z, (a.feet ?? 0) + 0.1) - (a.feet ?? 0)) > 0.05) return false;
  }
  return true;
}

export function smoothPath(physics, pts, radius = 0.35) {
  if (pts.length <= 2) return pts;
  const out = [pts[0]];
  let i = 0;
  while (i < pts.length - 1) {
    let j = pts.length - 1;
    while (j > i + 1 && !lineClear(physics, pts[i], pts[j], radius)) j--;
    out.push(pts[j]);
    i = j;
  }
  return out;
}

/** Frāžu atstarpes: kopēja (minGapSeconds) un katram tēlam (perNpcSeconds). */
export class SpeechScheduler {
  constructor(cfg) {
    this.cfg = cfg;
    this.lastAny = -Infinity;
    this.lastBy = new Map();
  }

  canSpeak(id, now) {
    return now - this.lastAny >= this.cfg.minGapSeconds && now - (this.lastBy.get(id) ?? -Infinity) >= this.cfg.perNpcSeconds;
  }

  mark(id, now) {
    this.lastAny = now;
    this.lastBy.set(id, now);
  }
}

/** Frāžu saraksts (darba + sadzīves) no locales/phrases/<valoda>.json. */
export function phraseList(data) {
  return [...(data?.work || []), ...(data?.life || [])].filter((s) => typeof s === 'string' && s.trim());
}
