// Pārvietojami objekti (platformas, galdi, instrumentu ratiņi): satvert, lēni stumt / vilkt, pagriezt, atlaist.
// Atkārtoti lietojama mijiedarbība – katram objektam konfigurācijā: izmēri (w, d, h), sadursmju augstums,
// satveršanas punkti (grips, lokālās koordinātās) un ātrumi. Bez Three.js – lieto arī testi.
//
// Objekts apstājas pie sienām, lidmašīnām, ekipējuma, citiem pārvietojamiem objektiem un aizvērtām durvīm,
// un tam visiem stūriem jābūt uz tās pašas grīdas (nevar uzbraukt kāpnēs vai iekrist atverē).

import { PLAYER } from './physics.js';
import { toWorld, toLocal, bounds, obbIntersectsBox, obbIntersectsObb, circleIntersectsObb } from './obb.js';

// crashSpeed – ātrāk par šo (m/s) atsitoties pret lidmašīnu, paliek defekts; slowFactor – precīzā (Shift) stumšana.
export const MOVABLE_DEFAULTS = { pushSpeed: 0.8, rotateSpeed: 0.5, gripReach: 0.9, crew: 1, crashSpeed: 0.3, slowFactor: 0.3 };
const AIRCRAFT_KINDS = new Set(['aircraft', 'aircraftDoor']);

export class MovableSystem {
  constructor(physics, layout) {
    this.physics = physics;
    this.Y = layout.levels.y;
    this.items = physics.model.movables.map((m) => {
      const cfg = { ...MOVABLE_DEFAULTS, ...m };
      const item = {
        id: m.id, type: m.type, cfg, level: m.level, y: this.Y[m.level],
        x: m.x, z: m.z, angle: ((m.rot || 0) * Math.PI) / 180,
        hw: m.w / 2, hd: m.d / 2, h: m.h, entry: m.entry,
        grips: m.grips || [],
        crewHeld: new Set(), // satveršanas punkti, ko tur citi (NPC)
        touching: false,
      };
      this.sync(item);
      return item;
    });
    this.byId = new Map(this.items.map((i) => [i.id, i]));
    this.held = null; // { item, grip }
    this.version = 0; // mainās pēc katras kustības (piem., lai „Atsprūst” pārrēķina sasniedzamību)
  }

  obb(item, pose = item) {
    return { cx: pose.x, cz: pose.z, angle: pose.angle, hw: item.hw, hd: item.hd };
  }

  /** Atjauno šķēršļa ierakstu (spēlētāja fizikai un citiem objektiem). */
  sync(item) {
    const o = this.obb(item);
    const b = bounds(o);
    // v20: hNow – pagaidu sadursmju augstums (paletes pacēlājs ar braucēju)
    Object.assign(item.entry, b, { obb: o, y0: item.y, y1: item.y + (item.hNow ?? item.h) });
  }

  gripWorld(item, gi, pose = item) {
    const g = item.grips[gi];
    return toWorld(this.obb(item, pose), g.u, g.v);
  }

  /** Vai objekts dotajā pozā sadursies ar kaut ko? Atgriež šķēršļa veidu vai null. */
  collides(item, pose) {
    const o = this.obb(item, pose);
    const b = bounds(o);
    const y0 = item.y + 0.02;
    const y1 = item.y + (item.hNow ?? item.h);
    let hit = null;
    this.physics.hash.query(b.x0, b.z0, b.x1, b.z1, (s) => {
      if (s.y1 <= y0 || s.y0 >= y1) return false;
      if (obbIntersectsBox(o, s)) {
        hit = s.kind;
        return true;
      }
      return false;
    });
    if (hit) return hit;
    for (const d of this.physics.dynamic) {
      if (!d.active || d === item.entry) continue;
      if (d.y1 <= y0 || d.y0 >= y1) continue;
      // v20: objekta paša filtrs (paletes pacēlāja dakšas ieslīd zem savas kastes)
      if (item.ignore && item.ignore(d, o)) continue;
      if (d.obb ? obbIntersectsObb(o, d.obb) : obbIntersectsBox(o, d)) return d.kind;
    }
    // grīda: visiem stūriem un centram jābūt tajā pašā līmenī (ne kāpnēs, ne atverē)
    const pts = [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, c]) => toWorld(o, a * (item.hw - 0.05), c * (item.hd - 0.05)));
    for (const p of pts) {
      if (Math.abs(this.physics.floorAt(p.x, p.z, item.y + 0.1, item.entry) - item.y) > 0.05) return 'floor';
    }
    return null;
  }

  /** Vai spēlētājs var stāvēt satveršanas punktā (objektu, ko tur, neskaitot). */
  playerFits(item, x, z, feet) {
    if (this.physics.blocked(x, z, feet, PLAYER.radius, PLAYER.height, item.entry)) return false;
    return Math.abs(this.physics.floorAt(x, z, feet + 0.1) - feet) < 0.3;
  }

  /** Tuvākais satveršanas punkts spēlētāja sasniedzamībā. */
  nearestGrip(x, z, feet, maxDist = null) {
    let best = null;
    for (const item of this.items) {
      if (Math.abs(item.y - feet) > 0.6 || item.ridden || item.raceHidden) continue; // v27: sacīkšu rokla ārpus sacīkstēm
      for (let gi = 0; gi < item.grips.length; gi++) {
        if (item.crewHeld.has(gi)) continue;
        const p = this.gripWorld(item, gi);
        const d = Math.hypot(p.x - x, p.z - z);
        const reach = maxDist ?? item.cfg.gripReach;
        if (d <= reach && (!best || d < best.d)) best = { item, gi, d, x: p.x, z: p.z };
      }
    }
    return best;
  }

  grab(item, gi) {
    if (item.crewHeld.has(gi)) return { ok: false, reason: 'taken' };
    if (item.crewHeld.size + 1 < item.cfg.crew) return { ok: false, reason: 'crew' };
    this.held = { item, gi };
    return { ok: true };
  }

  release() {
    const h = this.held;
    this.held = null;
    return h;
  }

  /** Virziens no satveršanas punkta uz objekta centru (kur spēlētājs skatās, turot objektu). */
  pushDir(item, gi, pose = item) {
    // pushAxis 'v' – taisni gar objekta garumu (no satveršanas puses uz otru); 'forward' – vienmēr uz priekšu (+v)
    if (item.cfg.pushAxis === 'v' || item.cfg.pushAxis === 'forward') {
      const sgn = item.cfg.pushAxis === 'forward' || item.grips[gi].v <= 0 ? 1 : -1;
      const f = toWorld(this.obb(item, pose), 0, sgn);
      return { x: f.x - pose.x, z: f.z - pose.z };
    }
    const g = this.gripWorld(item, gi, pose);
    const dx = pose.x - g.x;
    const dz = pose.z - g.z;
    const l = Math.hypot(dx, dz) || 1;
    return { x: dx / l, z: dz / l };
  }

  /**
   * Turētā objekta kustība. push: −1…1 (W/S), turn: −1…1 (A/D).
   * Atgriež { moved, blocked, player: {x, z}, dir } – spēlētājs paliek satveršanas punktā.
   */
  drive(dt, push, turn, feet, { slow = false } = {}) {
    if (!this.held || this.held.ride) return null;
    const { item, gi } = this.held;
    if (item.crewHeld.size + 1 < item.cfg.crew) {
      return { moved: false, blocked: 'crew', player: this.gripWorld(item, gi), dir: this.pushDir(item, gi) };
    }
    return this.move(item, gi, dt, push, turn, feet, { slow });
  }

  /** Objekta kustība (spēlētājs satveršanas punktā gi vai, ja gi = null, bez spēlētāja – piem., iestudēta epizode). */
  move(item, gi, dt, push, turn, feet, { slow = false, speed: ps = item.cfg.pushSpeed, turnRate: rs = item.cfg.rotateSpeed } = {}) {
    const k = slow ? item.cfg.slowFactor : 1;
    const dir = this.pushDir(item, gi ?? 0);
    const dx = dir.x * push * ps * k * dt;
    const dz = dir.z * push * ps * k * dt;
    const da = -turn * rs * k * dt;
    // ātrums, ar kādu objekta mala var atsisties (stumšana + griešanās stūrī)
    const speed = Math.abs(push) * ps * k + Math.abs(turn) * rs * k * Math.hypot(item.hw, item.hd);
    const where = () => (gi == null ? null : this.gripWorld(item, gi));
    if (!dx && !dz && !da) {
      return { moved: false, blocked: null, player: where(), dir };
    }
    const tries = [
      { x: item.x + dx, z: item.z + dz, angle: item.angle + da },
      { x: item.x + dx, z: item.z + dz, angle: item.angle },
      { x: item.x, z: item.z, angle: item.angle + da },
    ];
    let blocked = null;
    let aircraftHit = false;
    let result = null;
    for (const pose of tries) {
      if ((pose.x === item.x && pose.z === item.z && pose.angle === item.angle)) continue;
      const hit = this.collides(item, pose);
      if (hit) {
        if (AIRCRAFT_KINDS.has(hit)) aircraftHit = true;
        blocked = blocked || hit;
        continue;
      }
      if (gi != null) {
        const p = this.gripWorld(item, gi, pose);
        if (!this.playerFits(item, p.x, p.z, feet)) {
          blocked = blocked || 'player';
          continue;
        }
      }
      // v22: crewFit – arī palīgiem stūros jāsaiet (R2/L2 platformas nevar iestumt tā, ka palīgs iet cauri sienai)
      if (item.cfg.crewFit && [...item.crewHeld].some((cg) => { const q = this.gripWorld(item, cg, pose); return !this.playerFits(item, q.x, q.z, item.y); })) {
        blocked = blocked || 'crewRoom';
        continue;
      }
      Object.assign(item, pose);
      this.sync(item);
      this.version++;
      result = { moved: true, blocked: null, player: where(), dir: this.pushDir(item, gi ?? 0) };
      break;
    }
    result = result || { moved: false, blocked, player: where(), dir };
    // pirmais pieskāriens lidmašīnai ar lielu ātrumu – trieciens (defekts)
    if (aircraftHit && !item.touching && speed > item.cfg.crashSpeed + 1e-6) {
      const f = toWorld(this.obb(item), 0, item.hd);
      result.impact = { item: item.id, x: f.x, z: f.z, speed };
    }
    item.touching = aircraftHit;
    result.touching = aircraftHit;
    return result;
  }

  /** Cik tālu (m) objekta priekšējā mala ir no lidmašīnas (līdz maxDist), lai brīdinātu par lēnu pievešanu. */
  aircraftAhead(item, maxDist = 1.0, step = 0.1) {
    const dir = toWorld(this.obb(item), 0, 1);
    const fx = dir.x - item.x;
    const fz = dir.z - item.z;
    for (let s = step; s <= maxDist + 1e-6; s += step) {
      const hit = this.collides(item, { x: item.x + fx * s, z: item.z + fz * s, angle: item.angle });
      if (AIRCRAFT_KINDS.has(hit)) return s;
      if (hit) return null;
    }
    return null;
  }

  /**
   * Pie kurām lidmašīnas durvīm objekts (ar dock) ir pareizi pielikts: priekša pret durvīm (≤ 6°),
   * priekšējā mala ≤ 0,35 m no fizelāžas, durvis klāja platumā, klājs sliekšņa augstumā.
   */
  dockedDoor(item, doors) {
    if (!item.cfg.dock || !item.cfg.deckH) return null;
    const deckH = item.deckH ?? item.cfg.deckH; // v21: paceļams klājs (liftDeck)
    const o = this.obb(item);
    const f = toWorld(o, 0, item.hd);
    const fw = toWorld(o, 0, 1);
    const fx = fw.x - item.x;
    const fz = fw.z - item.z;
    for (const d of doors) {
      if (Math.abs(item.y + deckH - d.sill) > 0.06) continue;
      if (fx * -d.nx + fz * -d.nz < Math.cos((6 * Math.PI) / 180)) continue;
      const gap = (f.x - d.x) * d.nx + (f.z - d.z) * d.nz;
      if (gap < -0.05 || gap > 0.35) continue;
      const lat = Math.abs((f.x - d.x) * d.ux + (f.z - d.z) * d.uz);
      if (lat > Math.max(0.05, (item.hw * 2 - d.width) / 2) + 0.1) continue;
      return d;
    }
    return null;
  }

  /** NPC satver / atlaiž satveršanas punktu (vairāku cilvēku stumšana). */
  setCrew(item, grips) {
    item.crewHeld = new Set(grips);
  }

  /** Saglabāšanai: pozas. */
  serialize() {
    return Object.fromEntries(this.items.map((i) => [i.id, { x: +i.x.toFixed(4), z: +i.z.toFixed(4), a: +i.angle.toFixed(6) }]));
  }

  /** Atjauno saglabātās pozas (ja poza vairs neder – paliek sākuma vietā). */
  restore(poses) {
    let n = 0;
    for (const [id, p] of Object.entries(poses || {})) {
      const item = this.byId.get(id);
      if (!item) continue;
      const pose = { x: p.x, z: p.z, angle: p.a };
      const old = { x: item.x, z: item.z, angle: item.angle };
      // nemainīta poza (noapaļošanas robežās) – paliek precīzā sākuma vieta
      if (Math.abs(pose.x - old.x) < 1e-3 && Math.abs(pose.z - old.z) < 1e-3 && Math.abs(pose.angle - old.angle) < 1e-5) {
        n++;
        continue;
      }
      Object.assign(item, pose);
      this.sync(item);
      if (this.collides(item, pose)) {
        Object.assign(item, old);
        this.sync(item);
      } else n++;
    }
    this.version++;
    return n;
  }

  /** Vai punkts ir objekta iekšpusē (testiem / NPC). */
  contains(item, x, z, r = 0) {
    return circleIntersectsObb(x, z, Math.max(r, 1e-3), this.obb(item)) || (() => {
      const p = toLocal(this.obb(item), x, z);
      return Math.abs(p.u) <= item.hw && Math.abs(p.v) <= item.hd;
    })();
  }
}
