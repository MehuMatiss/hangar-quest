// v20: tilta celtņi virs Bay 1 un Bay 2 (layout.cranes). Stāvoklis un kustība bez Three.js (lieto arī testi):
//   bridge  – tilts brauc pa sliežu ceļu (runway) gar z,
//   trolley – ratiņi brauc pa tiltu gar x,
//   hook    – āķis (trose) vertikāli, hookY – āķa augstums virs grīdas.
// Vēlākiem kvestiem: moveTo(id, {x, z, hookY}) – vienmērīga kustība uz mērķi, jog(...) – vadības pults, attach / detach –
// smagā krava (piem., dzinējs) piekabināta pie āķa; hookWorld(id) – āķa punkts pasaulē. Attēls – render/propsV20.js
// createCrane (atsevišķi adresējamas daļas: runwayRails, bridge, trolley, hook).

export const CRANE_DEFAULTS = {
  speed: { bridge: 0.6, trolley: 0.5, hook: 0.35 }, // m/s
  endClear: 1.4, // tilta gala sijas pusplatums no sliežu ceļa galiem
  trolleyClear: 1.3, // ratiņi no tilta galiem
  hookMin: 1.0, // āķa zemākais punkts (virs grīdas)
  hookTopGap: 1.4, // āķis zem sliežu augstuma (trose pilnībā satīta)
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class CraneSystem {
  constructor(layout) {
    this.cranes = (layout.cranes || []).map((c) => {
      const lim = CraneSystem.limits(c);
      return {
        id: c.id, cfg: c, lim,
        z: clamp(c.start.z, ...lim.z), x: clamp(c.start.x, ...lim.x), hookY: clamp(c.start.hookY, ...lim.hookY),
        target: null, attached: null, moving: false,
      };
    });
    this.byId = new Map(this.cranes.map((c) => [c.id, c]));
    this.listeners = new Set();
  }

  static limits(c) {
    const D = CRANE_DEFAULTS;
    return {
      z: [c.z[0] + D.endClear, c.z[1] - D.endClear],
      x: [c.railX[0] + D.trolleyClear, c.railX[1] - D.trolleyClear],
      hookY: [D.hookMin, c.railY - D.hookTopGap],
    };
  }

  get(id) {
    return this.byId.get(id) || null;
  }

  onChange(fn) {
    this.listeners.add(fn);
  }

  emit(c) {
    for (const fn of this.listeners) fn(c);
  }

  /** Mērķis (jebkura ass var būt izlaista). Atgriež mērķi pēc ierobežošanas robežās. */
  moveTo(id, { x, z, hookY } = {}) {
    const c = this.get(id);
    if (!c) return null;
    c.target = {
      x: clamp(x ?? c.x, ...c.lim.x),
      z: clamp(z ?? c.z, ...c.lim.z),
      hookY: clamp(hookY ?? c.hookY, ...c.lim.hookY),
    };
    c.moving = true;
    return { ...c.target };
  }

  /** Tūlītēja poza (bez kustības) – iestatīšanai un testiem. */
  set(id, { x, z, hookY } = {}) {
    const c = this.get(id);
    if (!c) return null;
    c.x = clamp(x ?? c.x, ...c.lim.x);
    c.z = clamp(z ?? c.z, ...c.lim.z);
    c.hookY = clamp(hookY ?? c.hookY, ...c.lim.hookY);
    c.target = null;
    c.moving = false;
    this.emit(c);
    return this.state(id);
  }

  /** Vadības pults: axis 'bridge' | 'trolley' | 'hook', dir −1 / +1, dt sekundes. */
  jog(id, axis, dir, dt) {
    const c = this.get(id);
    if (!c) return null;
    const v = CRANE_DEFAULTS.speed[axis] * dir * dt;
    if (axis === 'bridge') c.z = clamp(c.z + v, ...c.lim.z);
    if (axis === 'trolley') c.x = clamp(c.x + v, ...c.lim.x);
    if (axis === 'hook') c.hookY = clamp(c.hookY + v, ...c.lim.hookY);
    c.target = null;
    this.emit(c);
    return this.state(id);
  }

  /** Kustība uz mērķi; atgriež celtņus, kas mainījās. */
  update(dt) {
    const changed = [];
    const S = CRANE_DEFAULTS.speed;
    for (const c of this.cranes) {
      if (!c.target) continue;
      const step = (cur, tgt, sp) => (Math.abs(tgt - cur) <= sp * dt ? tgt : cur + Math.sign(tgt - cur) * sp * dt);
      // drošā secība: vispirms pacelt āķi (ja jābrauc augstāk), tad braukt, beigās nolaist
      const up = c.target.hookY > c.hookY;
      if (up) c.hookY = step(c.hookY, c.target.hookY, S.hook);
      else {
        c.z = step(c.z, c.target.z, S.bridge);
        c.x = step(c.x, c.target.x, S.trolley);
        if (c.z === c.target.z && c.x === c.target.x) c.hookY = step(c.hookY, c.target.hookY, S.hook);
      }
      if (c.x === c.target.x && c.z === c.target.z && c.hookY === c.target.hookY) {
        c.target = null;
        c.moving = false;
      }
      changed.push(c);
      this.emit(c);
    }
    return changed;
  }

  hookWorld(id) {
    const c = this.get(id);
    return c ? { x: c.x, y: c.hookY, z: c.z } : null;
  }

  attach(id, payload) {
    const c = this.get(id);
    if (!c) return false;
    c.attached = payload;
    this.emit(c);
    return true;
  }

  detach(id) {
    const c = this.get(id);
    if (!c) return null;
    const p = c.attached;
    c.attached = null;
    this.emit(c);
    return p;
  }

  state(id) {
    const c = this.get(id);
    return c ? { id: c.id, x: +c.x.toFixed(3), z: +c.z.toFixed(3), hookY: +c.hookY.toFixed(3), moving: c.moving, attached: c.attached, limits: c.lim } : null;
  }

  serialize() {
    return Object.fromEntries(this.cranes.map((c) => [c.id, { x: +c.x.toFixed(3), z: +c.z.toFixed(3), hookY: +c.hookY.toFixed(3), attached: c.attached }]));
  }

  restore(s) {
    for (const [id, p] of Object.entries(s || {})) {
      if (!this.get(id)) continue;
      this.set(id, p);
      if (p.attached) this.get(id).attached = p.attached;
    }
  }
}
