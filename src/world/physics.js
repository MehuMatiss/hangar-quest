// Vienkārša spēlētāja fizika: grīdas augstums (zeme, pārsegumi ar atverēm, kāpņu rampas)
// un apļa–kastes kolīzijas ar sienām, margām, ekipējumu un lidmašīnām. Bez Three.js.

import { stairHeight } from './geom.js';
import { circleIntersectsObb, toLocal } from './obb.js';

/**
 * Staigājama pārvietojama objekta (platformas) virsmas augstums lokālajā v (no aizmugures −hd uz priekšu +hd):
 * kāpnes no zemes līdz klājam, tad klājs. d.walk = { deckH, deckD, rail, railH }.
 */
export function walkHeightAt(d, v) {
  const w = d.walk;
  const hd = d.obb.hd;
  const v0 = hd - w.deckD;
  if (v >= v0) return w.deckH;
  return Math.max(0, (w.deckH * (v + hd)) / (v0 + hd));
}

/**
 * v21: platforma ar zonām (walk.zones – lokāli taisnstūri u, v): ramp – kāpnes no 0 līdz deckH gar v; citādi deckH + dh.
 * Atgriež augstumu virs platformas pamatnes vai null, ja punkts nav nevienā zonā. eps – zonas mala paplašināta (savienojums
 * ar blakus esošu grīdu, piem., galeriju x 61,0).
 */
export const ZONE_EPS = 0.04;
export function zoneSurface(w, z, v) {
  if (z.ramp) return Math.max(0, (w.deckH * (Math.min(z.v[1], Math.max(z.v[0], v)) - z.v[0])) / (z.v[1] - z.v[0]));
  return w.deckH + (z.dh || 0);
}
export function zoneHeightAt(d, u, v, eps = 0) {
  const w = d.walk;
  // vispirms precīzi (blakus zonas nepārklājas), tikai tad – ar paplašinātu malu
  for (const e of eps ? [0, eps] : [0]) {
    for (const z of w.zones) {
      if (u < z.u[0] - e || u > z.u[1] + e || v < z.v[0] - e || v > z.v[1] + e) continue;
      return zoneSurface(w, z, v);
    }
  }
  return null;
}
const clampTo = (x, r) => Math.max(r[0], Math.min(r[1], x));

export const PLAYER = {
  radius: 0.3,
  knee: 0.45, // šķēršļi zemāk par šo tiek "pārkāpti" (tikai uz zemes)
  airKnee: 0.02, // gaisā "pārkāpšanas" nav – citādi ķermenis paslīd pāri margai un, nolaižoties, iesprūst tajā
  height: 1.8,
  crouchHeight: 1.3,
  eye: 1.65,
  stepUp: 0.5,
  snapDown: 0.6,
  gravity: 20,
  jump: 5.5,
  walk: 4.2,
  run: 8.25, // v14: +10 % (bija 7,5)
  crouch: 2.0,
  acceleration: 14, // m/s² līdz mērķa ātrumam
  deceleration: 24, // m/s² apstājoties (no skriešanas ~1,2 m, no iešanas ~0,4 m)
  turnSpeed: 12, // tēla pagriešanās kustības virzienā
};

class SpatialHash {
  constructor(cell = 2) {
    this.cell = cell;
    this.map = new Map();
    this.stamp = 0;
  }

  key(i, j) {
    return i * 100003 + j;
  }

  insert(b) {
    const c = this.cell;
    for (let i = Math.floor(b.x0 / c); i <= Math.floor(b.x1 / c); i++) {
      for (let j = Math.floor(b.z0 / c); j <= Math.floor(b.z1 / c); j++) {
        const k = this.key(i, j);
        let a = this.map.get(k);
        if (!a) {
          a = [];
          this.map.set(k, a);
        }
        a.push(b);
      }
    }
  }

  /** Izsauc fn katrai kastei apgabalā; ja fn atgriež true – apstājas un atgriež true. */
  query(x0, z0, x1, z1, fn) {
    const s = ++this.stamp;
    const c = this.cell;
    for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++) {
      for (let j = Math.floor(z0 / c); j <= Math.floor(z1 / c); j++) {
        const a = this.map.get(this.key(i, j));
        if (!a) continue;
        for (const b of a) {
          if (b._qs === s) continue;
          b._qs = s;
          if (fn(b) === true) return true;
        }
      }
    }
    return false;
  }
}

function circleRect(x, z, r, b) {
  const dx = Math.max(b.x0 - x, 0, x - b.x1);
  const dz = Math.max(b.z0 - z, 0, z - b.z1);
  return dx * dx + dz * dz < r * r - 1e-9;
}

export class Physics {
  constructor(model) {
    this.model = model;
    this.hash = new SpatialHash(2);
    for (const b of model.solids) this.hash.insert(b);
    this.dynamic = model.dynamic || [];
  }

  /** Augstākā staigājamā virsma punktā, kas nav augstāk par feet + stepUp. skip – platforma, ko neņemt vērā. */
  floorAt(x, z, feet, skip = null) {
    const lim = feet + PLAYER.stepUp;
    let best = 0; // zeme / grīda visur
    for (const d of this.dynamic) {
      if (!d.walk || !d.active || d === skip || !d.obb) continue;
      const zoned = !!d.walk.zones;
      const e = zoned ? ZONE_EPS : 0;
      if (x < d.x0 - e || x > d.x1 + e || z < d.z0 - e || z > d.z1 + e) continue;
      const p = toLocal(d.obb, x, z);
      if (Math.abs(p.u) > d.obb.hw + e || Math.abs(p.v) > d.obb.hd + e) continue;
      let h;
      if (zoned) {
        const zh = zoneHeightAt(d, p.u, p.v, e);
        if (zh == null) continue;
        h = d.y0 + zh;
      } else h = d.y0 + walkHeightAt(d, p.v);
      if (h <= lim && h > best) best = h;
    }
    for (const s of this.model.walkSlabs) {
      if (s.y > lim || s.y <= best) continue;
      if (x < s.x[0] || x > s.x[1] || z < s.z[0] || z > s.z[1]) continue;
      let inHole = false;
      for (const h of s.holes || []) {
        if (x > h.x[0] && x < h.x[1] && z > h.z[0] && z < h.z[1]) {
          inHole = true;
          break;
        }
      }
      if (!inHole) best = s.y;
    }
    for (const st of this.model.stairs) {
      if (x < st.x[0] || x > st.x[1] || z < st.z[0] || z > st.z[1]) continue;
      const h = stairHeight(st, x, z);
      if (h <= lim && h > best) best = h;
    }
    return best;
  }

  /**
   * Augstākā cietā šķēršļa (sienas, margas, ekipējuma, lidmašīnas daļas, pārvietojama objekta) virsma, ko
   * aplis skar un kas ir intervālā (minY, maxY]. Uz tās var nolaisties no lēciena / kritiena.
   */
  solidTopUnder(x, z, r, minY, maxY) {
    let best = -Infinity;
    const take = (y) => { if (y > minY && y <= maxY && y > best) best = y; };
    this.hash.query(x - r, z - r, x + r, z + r, (b) => {
      if (b.y1 > minY && b.y1 <= maxY && b.y1 > best && circleRect(x, z, r, b)) best = b.y1;
      return false;
    });
    for (const d of this.dynamic) {
      if (!d.active) continue;
      if (d.walk && d.obb) {
        // klājs / kāpnes – floorAt (pēc centra); te – tikai margas, ja centrs ārpus platformas
        const p = toLocal(d.obb, x, z);
        if (Math.abs(p.u) <= d.obb.hw && Math.abs(p.v) <= d.obb.hd) continue;
        if (circleIntersectsObb(x, z, r, d.obb)) take(d.y1);
        continue;
      }
      if (d.obb ? circleIntersectsObb(x, z, r, d.obb) : circleRect(x, z, r, d)) take(d.y1);
    }
    return best;
  }

  /** Atbalsts zem stāvoša spēlētāja: staigājamā virsma centrā vai cieta virsma zem apļa (ne augstāk par kājām). */
  groundAt(x, z, feet) {
    const g = this.floorAt(x, z, feet);
    return Math.max(g, this.solidTopUnder(x, z, PLAYER.radius, g + 1e-3, feet + 0.02));
  }

  /**
   * @param ignore dinamisks šķērslis, ko neņemt vērā (piem., objekts, ko spēlētājs tur rokās)
   * @param knee augstums virs kājām, zem kura šķēršļi netraucē (uz zemes – PLAYER.knee, gaisā – PLAYER.airKnee)
   */
  blocked(x, z, feet, r = PLAYER.radius, height = PLAYER.height, ignore = null, knee = PLAYER.knee) {
    const B = this.model.bounds;
    if (x - r < B.x[0] || x + r > B.x[1] || z - r < B.z[0] || z + r > B.z[1]) return true;
    const y0 = feet + knee;
    const y1 = feet + height;
    const test = (b) => !(b.y1 <= y0 || b.y0 >= y1) && circleRect(x, z, r, b);
    if (this.hash.query(x - r, z - r, x + r, z + r, test)) return true;
    for (const d of this.dynamic) {
      if (!d.active || d === ignore) continue;
      if (d.walk && d.obb) {
        if (this.walkBlocked(d, x, z, r, feet, y0, y1)) return true;
        continue;
      }
      if (d.obb ? !(d.y1 <= y0 || d.y0 >= y1) && circleIntersectsObb(x, z, r, d.obb) : test(d)) return true;
    }
    return false;
  }

  /** Staigājama platforma: sānu margas – siena; zem klāja / augstāk par soli – šķērslis; kāpnes un klājs – brīvi. */
  walkBlocked(d, x, z, r, feet, y0, y1) {
    if (d.walk.zones) return this.zoneBlocked(d, x, z, r, feet, y0, y1);
    if (!(d.y1 + d.walk.railH > y0 && d.y0 < y1)) return false;
    const o = d.obb;
    const p = toLocal(o, x, z);
    if (Math.abs(p.u) >= o.hw + r || Math.abs(p.v) >= o.hd + r) return false;
    if (!circleIntersectsObb(x, z, r, o)) return false;
    const vc = Math.max(-o.hd, Math.min(o.hd, p.v));
    const surf = d.y0 + walkHeightAt(d, vc);
    // sānu margas (visā garumā, līdz virsmai + margas augstums)
    if (Math.abs(p.u) > o.hw - d.walk.rail - r && y0 < surf + d.walk.railH) return true;
    // virsma centra vietā augstāk par kājām (zem klāja, kāpņu sānos) – šķērslis
    return surf > feet + 0.05;
  }

  /**
   * v21: platforma ar zonām: margas (walk.rails – lokāli taisnstūri; augšmala = atsauces zonu virsma + railH) un virsma –
   * centra zonā vai (centrs ārpus zonām) augstākā zona, ko aplis skar; augstāk par kājām + 0,05 – šķērslis (konstrukcija zem klāja).
   */
  zoneBlocked(d, x, z, r, feet, y0, y1) {
    const w = d.walk;
    const railH = w.railH ?? 1.1;
    if (!(d.y0 + w.deckH + railH + 0.3 > y0 && d.y0 < y1)) return false;
    const o = d.obb;
    const p = toLocal(o, x, z);
    if (Math.abs(p.u) >= o.hw + r || Math.abs(p.v) >= o.hd + r) return false;
    for (const rl of w.rails || []) {
      const cu = clampTo(p.u, rl.u);
      const cv = clampTo(p.v, rl.v);
      if ((p.u - cu) ** 2 + (p.v - cv) ** 2 >= r * r) continue;
      let s = 0;
      for (const k of rl.ref) s = Math.max(s, zoneSurface(w, w.zones[k], cv));
      if (y0 < d.y0 + s + railH) return true;
    }
    const hc = zoneHeightAt(d, p.u, p.v);
    let surf = -Infinity;
    if (hc != null) surf = d.y0 + hc;
    else {
      for (const zn of w.zones) {
        const cu = clampTo(p.u, zn.u);
        const cv = clampTo(p.v, zn.v);
        if ((p.u - cu) ** 2 + (p.v - cv) ** 2 >= r * r) continue;
        surf = Math.max(surf, d.y0 + zoneSurface(w, zn, cv));
      }
    }
    return surf > feet + 0.05;
  }

  /** Spēlētāja solis. st = {x, z, feet, vy, grounded}; vx/vz – vēlamais ātrums (m/s). */
  step(st, vx, vz, dt, jump = false) {
    const dx = vx * dt;
    const dz = vz * dt;
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.1));
    for (let i = 0; i < n; i++) {
      this._try(st, dx / n, 0);
      this._try(st, 0, dz / n);
    }
    if (jump && st.grounded) {
      st.vy = PLAYER.jump;
      st.grounded = false;
    }
    if (st.grounded) {
      const g = this.groundAt(st.x, st.z, st.feet);
      if (g >= st.feet - PLAYER.snapDown) st.feet = g;
      else st.grounded = false;
    }
    if (!st.grounded) {
      const old = st.feet;
      st.vy -= PLAYER.gravity * dt;
      st.feet += st.vy * dt;
      // v17: galva pret „griestiem” (kāpņu apakša, astes konuss): kāpjot uz augšu, jaunā vieta aizšķērsota, bet iepriekšējā
      // nebija – lēciens apstājas (citādi tēls ielec šķērslī un iesprūst / „uzlec” uz kāpnēm caur pakāpieniem)
      if (st.vy > 0) {
        const h = st.height ?? PLAYER.height;
        if (this.blocked(st.x, st.z, st.feet, PLAYER.radius, h, null, PLAYER.airKnee) && !this.blocked(st.x, st.z, old, PLAYER.radius, h, null, PLAYER.airKnee)) {
          st.feet = old;
          st.vy = 0;
        }
      }
      let g = this.floorAt(st.x, st.z, st.feet);
      // krītot – arī cietu šķēršļu virsmas (marga, galds, spārns): nolaižas uz tām, nevis iekrīt tajās
      if (st.vy <= 0) g = Math.max(g, this.solidTopUnder(st.x, st.z, PLAYER.radius, st.feet - 1e-3, old + 0.02));
      if (st.vy <= 0 && st.feet <= g) {
        st.feet = g;
        st.vy = 0;
        st.grounded = true;
      }
    }
    // drošības tīkls: ja tēls tomēr ir šķērslī (piem., to piestūma objekts), izbīda uz tuvāko brīvo vietu
    if (st.grounded && this.blocked(st.x, st.z, st.feet, PLAYER.radius, st.height ?? PLAYER.height)) this.depenetrate(st);
  }

  /** Izbīda tēlu no šķēršļa uz tuvāko brīvo vietu apmēram tajā pašā augstumā (līdz maxR). true – izdevās. */
  depenetrate(st, maxR = 1.5) {
    const h = st.height ?? PLAYER.height;
    for (let rad = 0.05; rad <= maxR + 1e-6; rad += 0.05) {
      const n = Math.max(8, Math.round((2 * Math.PI * rad) / 0.05));
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2;
        const x = st.x + Math.cos(a) * rad;
        const z = st.z + Math.sin(a) * rad;
        const g = this.groundAt(x, z, st.feet + 0.02);
        if (Math.abs(g - st.feet) > PLAYER.stepUp) continue;
        if (this.blocked(x, z, g, PLAYER.radius, h)) continue;
        st.x = x;
        st.z = z;
        st.feet = g;
        return true;
      }
    }
    return false;
  }

  /** Vai tupošs tēls var piecelties savā vietā. */
  canStand(st) {
    return !this.blocked(st.x, st.z, st.feet, PLAYER.radius, PLAYER.height);
  }

  _try(st, dx, dz) {
    if (!dx && !dz) return false;
    const nx = st.x + dx;
    const nz = st.z + dz;
    const g = this.floorAt(nx, nz, st.feet);
    const base = st.grounded ? Math.max(st.feet, g) : st.feet;
    const knee = st.grounded ? PLAYER.knee : PLAYER.airKnee;
    if (this.blocked(nx, nz, base, PLAYER.radius, st.height ?? PLAYER.height, null, knee)) return false;
    st.x = nx;
    st.z = nz;
    if (st.grounded && g >= st.feet - PLAYER.snapDown) st.feet = g;
    return true;
  }
}
