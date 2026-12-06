// v21: R2/L2 ieejas platformas ar paceļamu klāju (liftDeck). Klāja augstums mainās starp min (slieksnis uz zemes, 2,9 m)
// un max (paceltas lidmašīnas slieksnis, 3,95 m); vadības pults uz klāja (E: pacelt / nolaist / apturēt). Kopā ar klāju
// kustas tā staigājamā virsma (entry.walk.deckH – kāpnes, klājs, josla, pakāpiens), sadursmju augstums un spēlētājs, kas
// stāv uz platformas. Bez Three.js – lieto arī testi.

import { toWorld, toLocal } from './obb.js';
import { zoneHeightAt, ZONE_EPS } from './physics.js';

export class LiftDeckSystem {
  constructor(movables) {
    this.movables = movables;
    this.version = 0;
    this.decks = movables.items.filter((it) => it.cfg.liftDeck).map((it) => {
      const L = it.cfg.liftDeck;
      const d = { id: it.id, item: it, min: L.min, max: L.max, speed: L.speed, h: it.cfg.deckH, target: null, last: 1, railH: it.cfg.walk?.railH ?? 1.1 };
      this.apply(d);
      return d;
    });
    this.byId = new Map(this.decks.map((d) => [d.id, d]));
  }

  apply(d) {
    const it = d.item;
    it.deckH = d.h;
    it.entry.walk.deckH = d.h;
    it.hNow = d.h + d.railH;
    this.movables.sync(it);
  }

  /** Vadības pults pasaules punkts (pults augšmala ~1,05 m virs klāja). */
  controller(d) {
    const it = d.item;
    const c = it.cfg.walk.controller;
    const p = toWorld(this.movables.obb(it), c.u, c.v);
    return { x: p.x, z: p.z, y: it.y + d.h + 1.05, feet: it.y + d.h };
  }

  /** Stāvoklis: 'up' | 'down' (kustas), 'top' | 'bottom' | 'mid' (stāv). */
  state(d) {
    if (d.target != null) return d.target > d.h ? 'up' : 'down';
    if (Math.abs(d.h - d.max) < 1e-3) return 'top';
    if (Math.abs(d.h - d.min) < 1e-3) return 'bottom';
    return 'mid';
  }

  /** Darbība, ko veiks E pie pults: kustībā – apturēt; apakšā – pacelt; augšā – nolaist; vidū – pretēji pēdējai kustībai. */
  nextAction(d) {
    const s = this.state(d);
    if (s === 'up' || s === 'down') return 'stop';
    if (s === 'bottom') return 'up';
    if (s === 'top') return 'down';
    return d.last > 0 ? 'down' : 'up';
  }

  command(id, action) {
    const d = typeof id === 'string' ? this.byId.get(id) : id;
    if (!d) return null;
    const a = action === 'toggle' ? this.nextAction(d) : action;
    if (a === 'stop') d.target = null;
    else if (a === 'up') { d.target = d.max; d.last = 1; } else if (a === 'down') { d.target = d.min; d.last = -1; } else if (typeof a === 'number') {
      d.target = Math.max(d.min, Math.min(d.max, a));
      d.last = d.target >= d.h ? 1 : -1;
    }
    return a;
  }

  /** Tuvākā pults spēlētāja sasniedzamībā (uz klāja, ≤ reach m). */
  nearest(x, z, feet, reach = 1.3) {
    let best = null;
    for (const d of this.decks) {
      const c = this.controller(d);
      if (Math.abs(feet - c.feet) > 0.45) continue;
      const dist = Math.hypot(x - c.x, z - c.z);
      if (dist <= reach && (!best || dist < best.dist)) best = { deck: d, dist };
    }
    return best?.deck ?? null;
  }

  /** Vai spēlētājs stāv uz šīs platformas (kāpnēs, klājā, joslā) – virsmas augstumā. */
  standing(d, player) {
    const e = d.item.entry;
    const p = toLocal(e.obb, player.x, player.z);
    if (Math.abs(p.u) > e.obb.hw + ZONE_EPS || Math.abs(p.v) > e.obb.hd + ZONE_EPS) return null;
    const zh = zoneHeightAt(e, p.u, p.v, ZONE_EPS);
    if (zh == null || Math.abs(player.feet - (e.y0 + zh)) > 0.06) return null;
    return p;
  }

  /** Kustība; spēlētājs uz platformas kustas līdzi. Atgriež sarakstu ar platformām, kas kustējās. */
  update(dt, player = null) {
    const moved = [];
    for (const d of this.decks) {
      if (d.target == null) continue;
      const on = player && player.grounded !== false ? this.standing(d, player) : null;
      const step = d.speed * dt;
      const old = d.h;
      d.h = d.target > d.h ? Math.min(d.target, d.h + step) : Math.max(d.target, d.h - step);
      if (Math.abs(d.h - d.target) < 1e-6) { d.h = d.target; d.target = null; }
      this.apply(d);
      if (on) {
        const e = d.item.entry;
        const zh = zoneHeightAt(e, on.u, on.v, ZONE_EPS);
        if (zh != null) player.feet = e.y0 + zh;
      }
      if (old !== d.h) moved.push(d);
    }
    if (moved.length) this.version++;
    return moved;
  }

  /** Uzreiz uzstāda augstumu (testiem / saglabājuma atjaunošanai). */
  set(id, h) {
    const d = this.byId.get(id);
    if (!d) return;
    d.h = Math.max(d.min, Math.min(d.max, h));
    d.target = null;
    this.apply(d);
    this.version++;
  }

  serialize() {
    return Object.fromEntries(this.decks.map((d) => [d.id, +d.h.toFixed(3)]));
  }

  restore(s) {
    for (const [id, h] of Object.entries(s || {})) if (this.byId.has(id) && Number.isFinite(h)) this.set(id, h);
  }

  snapshot() {
    return this.decks.map((d) => ({ id: d.id, h: +d.h.toFixed(3), min: d.min, max: d.max, state: this.state(d), next: this.nextAction(d), controller: this.controller(d) }));
  }
}
