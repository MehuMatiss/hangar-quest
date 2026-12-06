// v27: „The Rokla Grand Prix” – sacīkšu loģika bez Three.js (lieto arī testi).
//   Track         – trases līnija (path) ar garumu s, kontrolpunktu vietām (cpS) un ātruma ierobežojumu pirms līkumiem.
//   RiderProgress – kontrolpunkti stingrā secībā: ieskaita TIKAI nākamo (izlaist posmu nevar), pēdējais – finišs.
//   v29: Track.speedProfile() – ātruma robeža katram braucējam pēc līkuma rādiusa (v ≤ grip · R), šaurām vietām (tight –
//        durvis, ejas) un bremzēšanas; Track.clearance(s) – brīvā vieta trases asī (šaurās vietās sānu nobīde → 0).
//   NpcRider      – NPC braucējs: brauc pa trases līniju (ar sānu nobīdi), bremzē pirms līkumiem, apstājas, ja priekšā
//                   šķērslis; ja ilgi nevirzās – recover(): atpakaļ trasē (tajā pašā vai mazākā s, nekad pāri nākamajam
//                   kontrolpunktam), īsi „spoks” (bez sadursmēm).
//   standings()   – vietas: finišējušie pēc laika, tad pēc nākamā kontrolpunkta un atlikušā attāluma līdz tam.
import { medalFor } from '../config/race.js';

export { medalFor };

export class Track {
  constructor(path, checkpoints, { tight = [], curveWindow = 2.5 } = {}) {
    this.tight = tight;
    this.curveWindow = curveWindow;
    this.pts = path.map(([x, z]) => ({ x, z }));
    this.cum = [0];
    for (let i = 1; i < this.pts.length; i++) this.cum.push(this.cum[i - 1] + Math.hypot(this.pts[i].x - this.pts[i - 1].x, this.pts[i].z - this.pts[i - 1].z));
    this.length = this.cum[this.cum.length - 1];
    this.checkpoints = checkpoints;
    // kontrolpunkta s – tuvākā trases punkta (virsotnes) s, meklējot uz priekšu no iepriekšējā
    let from = 0;
    this.cpS = checkpoints.map((c) => {
      let best = from;
      for (let i = from; i < this.pts.length; i++) if (Math.hypot(this.pts[i].x - c.x, this.pts[i].z - c.z) < Math.hypot(this.pts[best].x - c.x, this.pts[best].z - c.z)) best = i;
      from = best;
      return this.cum[best];
    });
    // pagriezienu leņķi virsotnēs (rad)
    this.corners = [];
    for (let i = 1; i < this.pts.length - 1; i++) {
      const a = this.dir(i - 1);
      const b = this.dir(i);
      const ang = Math.acos(Math.max(-1, Math.min(1, a.x * b.x + a.z * b.z)));
      if (ang > 0.15) this.corners.push({ s: this.cum[i], angle: ang });
    }
  }

  dir(i) {
    const p = this.pts[i];
    const q = this.pts[Math.min(i + 1, this.pts.length - 1)];
    const d = Math.hypot(q.x - p.x, q.z - p.z) || 1;
    return { x: (q.x - p.x) / d, z: (q.z - p.z) / d };
  }

  seg(s) {
    let i = 0;
    while (i < this.cum.length - 2 && this.cum[i + 1] < s) i++;
    return i;
  }

  /** Punkts trasē (s m no starta) un kustības virziens; nobīde off – pa labi no braukšanas virziena (m). */
  at(s, off = 0) {
    const c = Math.max(0, Math.min(this.length, s));
    const i = this.seg(c);
    const p = this.pts[i];
    const d = this.dir(i);
    const k = c - this.cum[i];
    // normāle pa labi no braukšanas virziena (x – austrumi, z – dienvidi): (−dz, dx)
    return { x: p.x + d.x * k - d.z * off, z: p.z + d.z * k + d.x * off, dx: d.x, dz: d.z, seg: i };
  }

  /** Tuvākais trases s punktam (x, z) diapazonā [s0, s1]. */
  project(x, z, s0 = 0, s1 = this.length) {
    let best = { s: s0, d: Infinity };
    for (let i = 0; i < this.pts.length - 1; i++) {
      if (this.cum[i + 1] < s0 || this.cum[i] > s1) continue;
      const p = this.pts[i];
      const d = this.dir(i);
      const L = this.cum[i + 1] - this.cum[i];
      const k = Math.max(0, Math.min(L, (x - p.x) * d.x + (z - p.z) * d.z));
      const s = Math.max(s0, Math.min(s1, this.cum[i] + k));
      const q = this.at(s);
      const dd = Math.hypot(q.x - x, q.z - z);
      if (dd < best.d) best = { s, d: dd };
    }
    return best;
  }

  /** v29: brīvā vieta trases asī s vietā (m; 1,15 – plaši). */
  clearance(s) {
    let c = 1.15;
    for (const [a, b, v] of this.tight) if (s >= a - 0.3 && s <= b + 0.3) c = Math.min(c, v);
    return c;
  }

  /** v29: virziena maiņa (rad) posmā [s − w, s + w] – līkuma rādiuss R ≈ 2w / Δθ. */
  turnAt(s, w = this.curveWindow) {
    const a = this.at(Math.max(0, s - w));
    const b = this.at(s);
    const c = this.at(Math.min(this.length, s + w));
    const h1 = Math.atan2(b.x - a.x, b.z - a.z);
    const h2 = Math.atan2(c.x - b.x, c.z - b.z);
    if (Math.hypot(b.x - a.x, b.z - a.z) < 0.2 || Math.hypot(c.x - b.x, c.z - b.z) < 0.2) return 0;
    let d = h2 - h1;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    return Math.abs(d);
  }

  /**
   * v29: ātruma profils braucējam { top, grip, narrow, brake } – masīvs ik step m: min(top, grip · R(s), narrow šaurās vietās
   * (klīrenss ≤ 0,7 m)), ar bremzēšanas ceļu (atpakaļgaitas gājiens). Lieto NPC un testu „labais braucējs”.
   */
  speedProfile({ top, grip, narrow = top, brake = 7 }, step = 0.25) {
    const n = Math.ceil(this.length / step) + 1;
    const v = new Float32Array(n);
    const w = this.curveWindow;
    for (let i = 0; i < n; i++) {
      const s = i * step;
      const th = this.turnAt(s);
      const R = th > 1e-3 ? (2 * w) / th : Infinity;
      let lim = Math.min(top, grip * R);
      if (this.clearance(s) <= 0.7) lim = Math.min(lim, narrow);
      v[i] = Math.max(1.2, lim);
    }
    for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] * v[i + 1] + 2 * brake * step));
    return { step, v, at: (s) => v[Math.max(0, Math.min(n - 1, Math.round(s / step)))] };
  }

  /** Ātruma robeža s vietā braucējam (top – taisnē, corner – asā 90° līkumā, brake – bremzēšana m/s²). */
  limit(s, top, corner, brake) {
    let v = top;
    for (const c of this.corners) {
      const ahead = c.s - s;
      if (ahead < -1.5 || ahead > 45) continue;
      const k = Math.min(1, Math.max(0, (c.angle - 0.3) / 1.1));
      const vc = top + (corner - top) * k;
      v = Math.min(v, Math.sqrt(vc * vc + 2 * brake * Math.max(0, ahead - 1)));
    }
    return v;
  }
}

/** Kontrolpunkti secībā. pass() ieskaita tikai nākamo; atgriež notikumu { cp, finish } vai null. */
export class RiderProgress {
  constructor(checkpoints) {
    this.cps = checkpoints;
    this.next = 0;
    this.finished = false;
    this.finishTime = null;
    this.log = [];
  }

  get total() {
    return this.cps.length;
  }

  check(x, z, time) {
    if (this.finished) return null;
    const c = this.cps[this.next];
    if (Math.hypot(x - c.x, z - c.z) > c.r) return null;
    const cp = this.next;
    this.log.push(cp);
    this.next++;
    if (this.next >= this.cps.length) {
      this.finished = true;
      this.finishTime = time;
    }
    return { cp, finish: this.finished };
  }
}

/**
 * Vietas. riders: [{ id, progress: RiderProgress, s }] (s – trases s pašreizējā posmā). Atgriež id secībā (1. vieta pirmā).
 */
export function standings(riders, track) {
  const key = (r) => {
    const p = r.progress;
    if (p.finished) return [0, p.finishTime, 0];
    const rest = track.cpS[p.next] - r.s;
    return [1, -p.next, rest];
  };
  return riders.slice().sort((a, b) => {
    const ka = key(a);
    const kb = key(b);
    for (let i = 0; i < 3; i++) if (ka[i] !== kb[i]) return ka[i] - kb[i];
    return 0;
  }).map((r) => r.id);
}

export class NpcRider {
  /**
   * cfg: { id, top, corner, offset } (RACE.riders), opts.laneOffset – sānu nobīde starta joslā (pāriet uz cfg.offset
   * pirmajos blend m), opts.accel / brake / stuckSeconds / ghostSeconds.
   */
  constructor(track, cfg, { laneOffset = 0, accel = 3.2, brake = 7, stuckSeconds = 2.5, ghostSeconds = 2, blend = 24, rng = Math.random, chunk = 25 } = {}) {
    this.track = track;
    this.cfg = cfg;
    this.id = cfg.id;
    this.laneOffset = laneOffset;
    this.blend = blend;
    this.accel = cfg.accel ?? accel;
    this.brake = brake;
    // v29: profils (top / grip / narrow) → ātruma robeža visā trasē; vecais formāts (corner) – Track.limit
    this.profile = cfg.grip ? track.speedProfile({ top: cfg.top, grip: cfg.grip, narrow: cfg.narrow ?? cfg.top, brake }) : null;
    // tempa izkliede: katram ~chunk m posmam koeficients 1 ± jitter (vienmērīgajam – 1)
    this.chunk = chunk;
    this.pace = Array.from({ length: Math.ceil(track.length / chunk) + 1 }, () => 1 + (cfg.jitter || 0) * (rng() * 2 - 1));
    this.holdT = 0;
    this.dodge = null;
    this.stuckSeconds = stuckSeconds;
    this.ghostSeconds = ghostSeconds;
    this.s = 0;
    this.v = 0;
    this.extraOff = 0; // pēc atgriešanas – nobīde, kas pamazām izzūd
    this.stuckT = 0;
    this.bestS = 0;
    this.ghostT = 0;
    this.recoveries = [];
    this.progress = new RiderProgress(track.checkpoints);
    this.blocked = false;
  }

  offsetAt(s) {
    const k = Math.max(0, 1 - s / this.blend);
    const o = this.cfg.offset + (this.laneOffset - this.cfg.offset) * k + this.extraOff;
    // v29: šaurās vietās (durvis, ejas) nobīde ierobežota ar brīvo vietu (rokla 0,56 m plata)
    const room = Math.max(0, this.track.clearance(s) - 0.45);
    return room >= 0.7 ? o : Math.max(-room, Math.min(room, o));
  }

  /** v29: ātruma robeža s vietā (profils × tempa koeficients). */
  wantAt(s) {
    const tr = this.track;
    if (!this.profile) return Math.min(this.cfg.top, tr.limit(s, this.cfg.top, this.cfg.corner, this.brake));
    const k = this.pace[Math.min(this.pace.length - 1, Math.floor(s / this.chunk))];
    return this.profile.at(s) * k;
  }

  pose(s = this.s) {
    const p = this.track.at(s, this.offsetAt(s));
    // skata virziens – nedaudz uz priekšu pa trasi (vienmērīgs pagrieziens līkumos)
    const a = this.track.at(Math.min(this.track.length, s + 1.6), this.offsetAt(s + 1.6));
    const dx = a.x - p.x;
    const dz = a.z - p.z;
    const yaw = Math.hypot(dx, dz) > 1e-3 ? Math.atan2(-dx, -dz) : Math.atan2(-p.dx, -p.dz);
    return { x: p.x, z: p.z, yaw };
  }

  /** Nākamā kontrolpunkta s (augšējā robeža atgriešanai). */
  nextCpS() {
    return this.track.cpS[Math.min(this.progress.next, this.track.cpS.length - 1)];
  }

  /** Pēdējā ieskaitītā kontrolpunkta s (vai starts). */
  lastCpS() {
    return this.progress.next > 0 ? this.track.cpS[this.progress.next - 1] : 0;
  }

  /**
   * Viens solis. env.go – vai sacīkstes notiek; env.isBlocked(x, z, yaw) – vai priekšā šķērslis (spēlētājs, objekts);
   * env.time – sacīkšu laiks. Atgriež kontrolpunkta notikumu vai null.
   */
  step(dt, { go = true, isBlocked = () => false, isFree = () => true, time = 0 } = {}) {
    if (!go) { this.v = 0; return null; }
    const tr = this.track;
    if (this.ghostT > 0) this.ghostT -= dt;
    // v29: apdzīšana – ja dodge iestatīts (spēlētājs priekšā), sānu nobīde virzās uz to (1,6 m/s), citādi pamazām izzūd
    if (this.dodge != null) this.extraOff += Math.max(-1.6 * dt, Math.min(1.6 * dt, this.dodge - this.extraOff));
    else this.extraOff *= Math.max(0, 1 - dt * 0.6);
    const fin = this.progress.finished;
    const want = fin ? 0 : this.wantAt(this.s);
    this.v = want > this.v ? Math.min(want, this.v + this.accel * dt) : Math.max(want, this.v - this.brake * dt);
    const ds = this.v * dt;
    const ns = Math.min(tr.length, this.s + ds);
    const p = this.pose(ns);
    // isBlocked → true (šķērslis) vai 'hold' (v29: pagaida pirms vienīgajām durvīm – neskaitās kā iestrēgšana)
    let b = ds > 0 && this.ghostT <= 0 ? isBlocked(p.x, p.z, p.yaw, ns) : false;
    // v29: 'pass' – brauc cauri šķērslim kā spoks (bez atgriešanas atpakaļ)
    if (b === 'pass') { this.ghostT = Math.min(this.ghostSeconds, 0.8); this.passes = (this.passes || 0) + 1; b = false; }
    this.blocked = !!b;
    this.holding = b === 'hold';
    if (this.blocked) this.v = 0;
    else this.s = ns;
    this.holdT = this.holding ? this.holdT + dt : 0;
    // iestrēgšana: nav jauna labākā s stuckSeconds laikā (tikai, kamēr nav finišējis; gaidīšana pie durvīm neskaitās)
    if (this.s > this.bestS + 0.4) { this.bestS = this.s; this.stuckT = 0; } else if (!fin && !this.holding) this.stuckT += dt;
    if (!fin && this.stuckT >= this.stuckSeconds) this.recover(isFree);
    const q = this.pose();
    return this.progress.check(q.x, q.z, time);
  }

  /**
   * Atgriež trasē: vispirms tajā pašā s ar sānu nobīdi, tad atpakaļ pa 2,5 m līdz pēdējam kontrolpunktam. s nekad
   * nepalielinās (un tāpēc nepārsniedz nākamo kontrolpunktu). isFree(x, z, yaw) – vai vieta brīva.
   */
  recover(isFree = () => true) {
    const from = this.s;
    // (kontrolpunktu ieskaita jau tā rādiusā, tāpēc s var būt mazliet pirms tā virsotnes)
    const lo = Math.min(this.lastCpS(), from);
    const cands = [];
    for (let s = from; s >= lo - 1e-6; s -= 2.5) for (const o of [0, -0.9, 0.9]) cands.push({ s, o });
    cands.push({ s: Math.max(lo, 0), o: 0 });
    let pick = cands[cands.length - 1];
    for (const c of cands) {
      const save = this.extraOff;
      this.extraOff = c.o;
      const p = this.pose(c.s);
      this.extraOff = save;
      if (isFree(p.x, p.z, p.yaw)) { pick = c; break; }
    }
    this.s = Math.min(from, pick.s);
    this.extraOff = pick.o;
    this.v = 0;
    this.stuckT = 0;
    this.bestS = this.s;
    this.ghostT = this.ghostSeconds;
    const ev = { from: +from.toFixed(2), to: +this.s.toFixed(2), nextCp: this.progress.next, nextCpS: +this.nextCpS().toFixed(2) };
    this.recoveries.push(ev);
    return ev;
  }
}

/**
 * v29: durvju vadotne vienīgajām šaurajām durvīm (SMW office 0,9 m, rokla 0,56 m). Ja braucēja rokla durvju zonā
 * (door.len gar asi, door.half šķērsām) brauc gandrīz pa asi (≤ door.maxDeg), to maigi pagriež pa asi un pievelk asij –
 * kā vadotnes sliedes. Atgriež jauno pozu { x, z, angle } vai null (ārpus zonas / nav nolīmeņots). Pozu pārbauda izsaucējs.
 */
export function doorGuide(pose, door, dt) {
  const ax = door.axis[0];
  const az = door.axis[1];
  const u = (pose.x - door.x) * ax + (pose.z - door.z) * az;
  const w = -(pose.x - door.x) * az + (pose.z - door.z) * ax;
  if (Math.abs(u) > (door.len ?? 2.2) || Math.abs(w) > (door.half ?? 0.6)) return null;
  const a0 = Math.atan2(-ax, -az);
  let best = null;
  for (const a of [a0, a0 + Math.PI]) {
    let e = a - pose.angle;
    while (e > Math.PI) e -= 2 * Math.PI;
    while (e < -Math.PI) e += 2 * Math.PI;
    if (!best || Math.abs(e) < Math.abs(best)) best = e;
  }
  if (Math.abs(best) > ((door.maxDeg ?? 25) * Math.PI) / 180) return null;
  const ka = Math.min(1, 5 * dt);
  const kw = Math.min(1, 4 * dt);
  const nw = w * (1 - kw);
  return { x: door.x + u * ax - nw * az, z: door.z + u * az + nw * ax, angle: pose.angle + best * ka };
}
