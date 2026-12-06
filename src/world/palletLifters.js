// v20: kompakti paletes pacēlāji (rokla) – tās pašas vadības kā pārvietojamajiem objektiem (MovableSystem: E satvert, W/S
// stumt / vilkt, A/D griezt, Shift lēni) plus:
//   F – pacelt / nolaist dakšas. Ja dakšas ir zem apzīmētās kastes (cargo.lifter === pacēlāja id; taisni ≤ alignDeg,
//       sānis ≤ alignU, gar dakšām ≤ alignV), kaste tiek pacelta un brauc līdzi; nolaižot – paliek uz grīdas jaunajā vietā.
//   G – uzkāpt uz aizmugurējās platformas un braukt (kā ar skrejriteni: W/S, A/D; ātrāk nekā stumjot), G – nokāpt sānis.
// Kad dakšas ir lejā, tās ieslīd zem paletes – sadursmi ar savu kasti pārbauda tikai korpusam un platformai.
// v23: rokas paletes rati (cfg.lifter.scoot) – braucējs stāv uz dakšām ar seju pret rokturi (−v) un atgrūžas ar kāju:
//   W – grūdieni (ātrums pieaug līdz rideSpeed), bez W – ripo un lēnām apstājas, S – bremzē (pēc apstāšanās lēni atpakaļ),
//   A/D – stūrē. Kustība sīkos soļos (scoot.step), lai lielā ātrumā neizbrauc cauri sienai; atsitoties – apstājas (vel 0).
// Bez Three.js – lieto arī testi.
import { toWorld, toLocal, bounds, obbIntersectsObb } from './obb.js';
import { PLAYER } from './physics.js';

const TAU = Math.PI * 2;
/** Mazākā leņķu starpība līdz simetriskai orientācijai (kaste paletē – 180° simetriska), grādos. */
export function alignDeg(a, b) {
  let d = Math.abs((a - b) % Math.PI);
  if (d > Math.PI / 2) d = Math.PI - d;
  return (d * 180) / Math.PI;
}

export class PalletLifterSystem {
  constructor(movables, model) {
    this.movables = movables;
    this.physics = movables.physics;
    this.Y = model.levelsY;
    this.boxes = new Map((model.cargo || []).map((c) => [c.id, {
      id: c.id, def: c, entry: c.entry, level: c.level, y: this.Y[c.level],
      x: c.x, z: c.z, angle: ((c.rot || 0) * Math.PI) / 180, hw: c.w / 2, hd: c.d / 2, h: c.h, carriedBy: null,
    }]));
    this.lifters = movables.items.filter((i) => i.cfg.lifter);
    this.byId = new Map(this.lifters.map((l) => [l.id, l]));
    for (const it of this.lifters) {
      it.boxId = it.cfg.box || [...this.boxes.values()].find((b) => b.def.lifter === it.id)?.id || null;
      it.load = null;
      it.forkT = 0;
      it.forkTarget = 0;
      it.ignore = (d, o) => this.ignores(it, d, o);
    }
    this.version = 0;
  }

  cfg(it) {
    return it.cfg.lifter;
  }

  /** Korpusa + platformas taisnstūris (bez dakšām) dotajā pozā. */
  chassisObb(it, pose = it) {
    const L = this.cfg(it);
    const vc = (L.chassisV[0] + L.chassisV[1]) / 2;
    const o = { cx: pose.x, cz: pose.z, angle: pose.angle, hw: it.hw, hd: it.hd };
    const c = toWorld(o, 0, vc);
    return { cx: c.x, cz: c.z, angle: pose.angle, hw: it.hw, hd: (L.chassisV[1] - L.chassisV[0]) / 2 };
  }

  /** MovableSystem.collides: vai šo dinamisko šķērsli (o – pacēlāja OBB pārbaudāmajā pozā) neņemt vērā. */
  ignores(it, d, o) {
    if (d.kind !== 'cargo' || d.id !== it.boxId || it.forkT > 0.05) return false;
    return !obbIntersectsObb(this.chassisObb(it, { x: o.cx, z: o.cz, angle: o.angle }), d.obb);
  }

  /** Kastes stāvoklis attiecībā pret dakšām. */
  alignment(it, box = this.boxes.get(it.boxId)) {
    if (!box || box.carriedBy) return { ok: false, near: false };
    const L = this.cfg(it);
    const p = toLocal({ cx: it.x, cz: it.z, angle: it.angle, hw: it.hw, hd: it.hd }, box.x, box.z);
    const du = Math.abs(p.u);
    const dv = Math.abs(p.v - L.loadV);
    const da = alignDeg(box.angle, it.angle);
    const ok = du <= L.alignU && dv <= L.alignV && da <= L.alignDeg && Math.abs(box.y - it.y) < 0.05;
    const near = Math.abs(p.u) < 1.6 && p.v > -0.3 && p.v < 2.6 && Math.abs(box.y - it.y) < 0.05;
    return { ok, near, du, dv, da };
  }

  /** F: pacelt (paņemt kasti, ja tā ir uz dakšām) vai nolaist (nolikt kasti). */
  toggleForks(it) {
    if (it.load) return this.lower(it);
    if (it.forkTarget > 0.5) {
      it.forkTarget = 0;
      return { ok: true, action: 'lowered' };
    }
    const box = this.boxes.get(it.boxId);
    const a = this.alignment(it, box);
    if (a.ok) return this.pick(it, box);
    if (a.near) return { ok: false, reason: 'align', box: box.id, ...a };
    it.forkTarget = 1;
    return { ok: true, action: 'raisedEmpty' };
  }

  pick(it, box) {
    box.carriedBy = it.id;
    box.flip = Math.cos(box.angle - it.angle) < 0 ? Math.PI : 0; // kaste var būt pagriezta par 180°
    box.entry.active = false;
    it.load = box.id;
    it.forkTarget = 1;
    this.syncBox(box);
    this.version++;
    return { ok: true, action: 'picked', box: box.id };
  }

  lower(it) {
    const box = this.boxes.get(it.load);
    const L = this.cfg(it);
    const p = toWorld({ cx: it.x, cz: it.z, angle: it.angle, hw: it.hw, hd: it.hd }, 0, L.loadV);
    Object.assign(box, { x: p.x, z: p.z, angle: (it.angle + (box.flip || 0)) % TAU, carriedBy: null });
    box.entry.active = true;
    this.syncBox(box);
    it.load = null;
    it.forkTarget = 0;
    this.version++;
    return { ok: true, action: 'placed', box: box.id, x: box.x, z: box.z };
  }

  /** Kastes pasaules poza (nesot – uz dakšām). */
  boxPose(box) {
    if (!box.carriedBy) return { x: box.x, z: box.z, angle: box.angle, y: box.y };
    const it = this.byId.get(box.carriedBy);
    const L = this.cfg(it);
    const p = toWorld({ cx: it.x, cz: it.z, angle: it.angle, hw: it.hw, hd: it.hd }, 0, L.loadV);
    return { x: p.x, z: p.z, angle: it.angle + (box.flip || 0), y: it.y + L.lift * it.forkT };
  }

  syncBox(box) {
    const p = this.boxPose(box);
    const obb = { cx: p.x, cz: p.z, angle: p.angle, hw: box.hw, hd: box.hd };
    Object.assign(box.entry, bounds(obb), { obb, y0: box.y, y1: box.y + box.h });
  }

  /** Dakšu kustība (s) – atgriež true, ja kaut kas mainījās (attēlam). */
  update(dt) {
    let changed = false;
    for (const it of this.lifters) {
      if (it.forkT === it.forkTarget) continue;
      const sp = dt / 0.9;
      it.forkT = it.forkTarget > it.forkT ? Math.min(it.forkTarget, it.forkT + sp) : Math.max(it.forkTarget, it.forkT - sp);
      changed = true;
    }
    return changed;
  }

  // ------------------------------------------------------------------ braukšana (G)
  ridePoint(it, pose = it) {
    return toWorld({ cx: pose.x, cz: pose.z, angle: pose.angle, hw: it.hw, hd: it.hd }, 0, this.cfg(it).rideV);
  }

  /** Tuvākais pacēlājs, uz kura var uzkāpt (≤ reach m no platformas vai satveršanas punkta). */
  nearest(x, z, feet, reach = 1.4) {
    let best = null;
    for (const it of this.lifters) {
      if (Math.abs(it.y - feet) > 0.6 || it.ridden || it.raceHidden) continue; // v27: sacīkšu rokla ārpus sacīkstēm
      const p = this.ridePoint(it);
      const d = Math.min(Math.hypot(p.x - x, p.z - z), ...it.grips.map((g) => {
        const w = toWorld({ cx: it.x, cz: it.z, angle: it.angle, hw: it.hw, hd: it.hd }, g.u, g.v);
        return Math.hypot(w.x - x, w.z - z);
      }));
      if (d <= reach && (!best || d < best.d)) best = { item: it, d };
    }
    return best?.item ?? null;
  }

  riding() {
    const h = this.movables.held;
    return h?.ride ? h.item : null;
  }

  /** Uzkāpt: platformai jābūt brīvai un augstākam pacēlājam (ar braucēju) – ne zem zema šķēršļa. */
  mount(it, feet) {
    const m = this.movables;
    if (m.held) m.release();
    const p = this.ridePoint(it);
    if (this.physics.blocked(p.x, p.z, feet, 0.22, PLAYER.height, it.entry)) return { ok: false, reason: 'noRoom' };
    it.hNow = this.cfg(it).rideH;
    if (m.collides(it, it)) {
      it.hNow = undefined;
      return { ok: false, reason: 'lowCeiling' };
    }
    it.ridden = true;
    it.vel = 0;
    it.kickT = 0;
    m.held = { item: it, gi: null, ride: true };
    m.sync(it);
    return { ok: true, x: p.x, z: p.z };
  }

  /** Nokāpt: pa labi, pa kreisi vai aiz platformas – kur tēls ietilpst. */
  dismount(feet) {
    const it = this.riding();
    if (!it) return { ok: false, reason: 'notRiding' };
    const o = { cx: it.x, cz: it.z, angle: it.angle, hw: it.hw, hd: it.hd };
    const v = this.cfg(it).rideV;
    const spots = [[it.hw + 0.45, v], [-(it.hw + 0.45), v], [0, -it.hd - 0.45], [it.hw + 0.45, 0], [-(it.hw + 0.45), 0], [it.hw + 0.45, -it.hd], [-(it.hw + 0.45), -it.hd]];
    for (const [u, vv] of spots) {
      const p = toWorld(o, u, vv);
      if (this.movables.playerFits(it, p.x, p.z, feet) && !this.physics.blocked(p.x, p.z, feet, PLAYER.radius, PLAYER.height, null)) {
        this.movables.release();
        it.ridden = false;
        it.vel = 0;
        it.hNow = undefined;
        this.movables.sync(it);
        return { ok: true, x: p.x, z: p.z };
      }
    }
    return { ok: false, reason: 'noRoom' };
  }

  /** Braukšanas kadrs: W/S – uz priekšu / atpakaļ, A/D – stūrēt. Atgriež MovableSystem.move rezultātu + braucēja vietu. */
  ride(dt, push, turn, feet, { slow = false } = {}) {
    const it = this.riding();
    if (!it) return null;
    const L = this.cfg(it);
    if (L.scoot) return this.scoot(it, dt, push, turn, feet, { slow });
    const r = this.movables.move(it, null, dt, push, turn, feet, { slow, speed: L.rideSpeed, turnRate: L.rideTurn });
    r.player = this.ridePoint(it);
    if (it.load && r.moved) this.syncBox(this.boxes.get(it.load));
    return r;
  }

  /** Skrejriteņa braukšana (rokas paletes rati). Atgriež kā move + speed (m/s), kicking (atgrūžas), dir – skata virziens. */
  scoot(it, dt, push, turn, feet, { slow = false } = {}) {
    const L = this.cfg(it);
    const S = L.scoot;
    const max = L.rideSpeed * (slow ? it.cfg.slowFactor : 1);
    let v = it.vel || 0;
    let kicking = false;
    if (push > 0) {
      if (v < -0.05) v = Math.min(0, v + S.brake * dt);
      else { v = Math.min(max, v + S.accel * dt); kicking = v < max - 1e-6 || !slow; }
    } else if (push < 0) {
      v = v > 0.05 ? Math.max(0, v - S.brake * dt) : Math.max(-S.reverse, v - S.accel * 0.4 * dt);
    } else {
      v = v > 0 ? Math.max(0, v - S.coast * dt) : Math.min(0, v + S.coast * dt);
    }
    if (v > max) v = Math.max(max, v - S.brake * dt); // Shift lielā ātrumā – bremzē līdz lēnajam
    // pagrieziens: stāvot – uz vietas lēnāk, braucot – pilnā ātrumā
    const tr = L.rideTurn * (0.5 + 0.5 * Math.min(1, Math.abs(v) / 2));
    const dist = Math.abs(v) * dt;
    const n = Math.max(1, Math.ceil(dist / S.step));
    const sdt = dt / n;
    // move() brauc pa +v (pushDir); braucējs skatās uz −v, tāpēc „uz priekšu” = push −1
    const sign = v >= 0 ? -1 : 1;
    let moved = false;
    let blocked = null;
    let impact = null;
    let touching = false;
    for (let i = 0; i < n; i++) {
      const x0 = it.x;
      const z0 = it.z;
      const r = this.movables.move(it, null, sdt, Math.abs(v) > 1e-4 ? sign : 0, turn, feet, { speed: Math.abs(v), turnRate: tr });
      moved = moved || r.moved;
      touching = touching || r.touching;
      if (r.impact) impact = r.impact;
      // pārvietojums nenotika (move var izdarīt tikai pagriezienu) – priekšā šķērslis
      if (Math.abs(v) > 1e-4 && Math.hypot(it.x - x0, it.z - z0) < Math.abs(v) * sdt * 0.5) {
        const d = this.movables.pushDir(it, 0);
        blocked = r.blocked || this.movables.collides(it, { x: it.x + d.x * sign * S.step, z: it.z + d.z * sign * S.step, angle: it.angle }) || 'wall';
        break;
      }
    }
    const hitSpeed = blocked ? Math.abs(v) : 0;
    if (blocked && Math.abs(v) > 1e-4) v = 0; // atsitās – apstājas uz vietas
    it.vel = v;
    it.kickT = kicking ? (it.kickT || 0) + dt : 0;
    if (it.load && moved) this.syncBox(this.boxes.get(it.load));
    const f = toWorld({ cx: it.x, cz: it.z, angle: it.angle, hw: it.hw, hd: it.hd }, 0, -1);
    const out = { moved, blocked, touching, speed: Math.abs(v), vel: v, hitSpeed, kicking, kickT: it.kickT, dir: { x: f.x - it.x, z: f.z - it.z }, player: this.ridePoint(it) };
    if (impact) out.impact = impact;
    return out;
  }

  // ------------------------------------------------------------------ saglabāšana
  serialize() {
    return Object.fromEntries([...this.boxes.values()].map((b) => [b.id, { x: +b.x.toFixed(4), z: +b.z.toFixed(4), a: +b.angle.toFixed(6), by: b.carriedBy, flip: b.flip || 0 }]));
  }

  restore(state) {
    for (const [id, s] of Object.entries(state || {})) {
      const box = this.boxes.get(id);
      if (!box) continue;
      if (s.by && this.byId.has(s.by)) {
        const it = this.byId.get(s.by);
        box.carriedBy = it.id;
        box.flip = s.flip || 0;
        box.entry.active = false;
        it.load = box.id;
        it.forkT = 1;
        it.forkTarget = 1;
      } else {
        Object.assign(box, { x: s.x, z: s.z, angle: s.a, carriedBy: null });
        box.entry.active = true;
      }
      this.syncBox(box);
    }
    this.version++;
  }
}
