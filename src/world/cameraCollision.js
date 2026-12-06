// Trešās personas kameras sadursmes: stars no tēla galvas līdz vēlamajai kameras vietai.
// Ja starp tiem ir siena, pārsegums, ekipējums vai lidmašīna, kamera pietuvojas tēlam.
// Bez Three.js – lieto arī testi.

import { rectMinusHoles } from './geom.js';

const CELL = 4;

/** Stara un kastes krustpunkts: atgriež ieejas parametru t ∈ [0, 1] vai null. */
export function rayBox(o, d, b, pad) {
  let t0 = 0;
  let t1 = 1;
  const axes = [
    [o.x, d.x, b.x0 - pad, b.x1 + pad],
    [o.y, d.y, b.y0 - pad, b.y1 + pad],
    [o.z, d.z, b.z0 - pad, b.z1 + pad],
  ];
  let inside = true;
  for (const [p, v, lo, hi] of axes) {
    if (p < lo || p > hi) inside = false;
    if (Math.abs(v) < 1e-12) {
      if (p < lo || p > hi) return null;
      continue;
    }
    let a = (lo - p) / v;
    let c = (hi - p) / v;
    if (a > c) [a, c] = [c, a];
    if (a > t0) t0 = a;
    if (c < t1) t1 = c;
    if (t0 > t1) return null;
  }
  // Ja stara sākums jau ir kastē (piem., galva kāpņu atverē pie pārseguma malas), to neņem vērā.
  if (inside) return null;
  return t0;
}

export class CameraCollider {
  constructor(model) {
    this.model = model;
    this.map = new Map();
    this.boxes = [];
    const L = model.layout;
    const t = L.levels.slabThickness;
    const add = (b, kind) => {
      const o = { x0: b.x0, x1: b.x1, y0: b.y0, y1: b.y1, z0: b.z0, z1: b.z1, kind };
      this.boxes.push(o);
      for (let i = Math.floor(o.x0 / CELL); i <= Math.floor(o.x1 / CELL); i++) {
        for (let j = Math.floor(o.z0 / CELL); j <= Math.floor(o.z1 / CELL); j++) {
          const k = i * 100003 + j;
          let a = this.map.get(k);
          if (!a) this.map.set(k, (a = []));
          a.push(o);
        }
      }
    };
    for (const b of model.solids) add(b, b.kind);
    // (model.solids jau satur visas lidmašīnas daļas, arī spārnus un stabilizatoru)
    for (const s of L.slabs) {
      for (const tile of rectMinusHoles(s.x, s.z, s.holes || [])) {
        add({ x0: tile.x[0], x1: tile.x[1], z0: tile.z[0], z1: tile.z[1], y0: s.y - (s.t ?? t), y1: s.y }, 'slab');
      }
    }
    for (const r of L.roofs || []) add({ x0: r.x[0], x1: r.x[1], z0: r.z[0], z1: r.z[1], y0: r.y, y1: r.y + (r.t ?? 0.4) }, 'roof');
    this.stamp = 0;
  }

  /**
   * Cik tālu (0…1) no `from` uz `to` var novietot kameru, neejot cauri šķērslim.
   * @param pad attālums, ko kamera tur no virsmām (m)
   * @returns {{ t: number, hit: object|null }}
   */
  clip(from, to, pad = 0.2) {
    const d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
    let best = 1;
    let hit = null;
    // grīda / zeme y = 0
    if (to.y < pad && from.y > pad) {
      best = (from.y - pad) / (from.y - to.y);
      hit = { kind: 'ground' };
    }
    const s = ++this.stamp;
    const test = (b) => {
      if (b._cs === s) return;
      b._cs = s;
      const t = rayBox(from, d, b, pad);
      if (t !== null && t < best) {
        best = t;
        hit = b;
      }
    };
    for (const b of this.model.dynamic || []) if (b.active) test(b);
    const x0 = Math.min(from.x, to.x) - pad;
    const x1 = Math.max(from.x, to.x) + pad;
    const z0 = Math.min(from.z, to.z) - pad;
    const z1 = Math.max(from.z, to.z) + pad;
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) {
      for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
        const a = this.map.get(i * 100003 + j);
        if (a) for (const b of a) test(b);
      }
    }
    return { t: Math.max(0, best), hit };
  }

  /** Vai punkts atrodas kādā šķērslī (testiem). */
  pointInside(p, pad = 0) {
    for (const b of this.boxes) {
      if (p.x > b.x0 - pad && p.x < b.x1 + pad && p.y > b.y0 - pad && p.y < b.y1 + pad && p.z > b.z0 - pad && p.z < b.z1 + pad) return b;
    }
    return null;
  }
}
