// Kvestu dzinējs: aktīvais kvests un solis, soļu tipu apstrāde, ievadkvestu ķēde un darbu saraksts.
// Kvestu dati – src/config/quests.js. Spēle (main.js) dod kontekstu ctx ar sistēmām un darbībām.
// Katrs solis ir atkārtoti sākams (resume), lai pēc saglabājuma ielādes kvests turpinās no soļa sākuma.
// Bez Three.js – lieto arī testi (ar viltotu ctx).
import { toWorld } from '../world/obb.js';
import { safetyTarget } from '../world/model.js';
import { defectPose } from './defects.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * v19: mērķis pie plānojuma objekta (layout.equipment id) – punkts objekta priekšā (+v puse, d/2 + 0,7 m). Ja objektu
 * plānojumā pārvieto, kvesta mērķis un kartes marķieris pārvietojas līdzi.
 */
export function equipmentTarget(layout, id, r = 1.4) {
  const e = layout.equipment.find((q) => q.id === id);
  if (!e) return null;
  const a = ((e.rot || 0) * Math.PI) / 180;
  const off = e.d / 2 + 0.7;
  return { x: +(e.x + Math.round(Math.sin(a)) * off).toFixed(2), z: +(e.z + Math.round(Math.cos(a)) * off).toFixed(2), level: e.level, r };
}

export class QuestRunner {
  /**
   * ctx: { layout, Y, player, npcs, movables, access, defects, dialog, actions, flash, inRoom, isOnLevel }
   */
  constructor(defs, ctx, { chain = [], jobs = [] } = {}) {
    this.defs = defs;
    this.ctx = ctx;
    this.chain = chain;
    this.jobs = jobs;
    this.active = null; // { id, index }
    this.completed = [];
    this.flags = {};
    this.st = {}; // soļa iekšējais stāvoklis (netiek saglabāts)
    this.listeners = new Set();
  }

  onChange(fn) {
    this.listeners.add(fn);
  }

  emit(what) {
    for (const fn of this.listeners) fn(what, this);
  }

  def(id = this.active?.id) {
    return id ? this.defs[id] : null;
  }

  get step() {
    const d = this.def();
    return d ? d.steps[this.active.index] || null : null;
  }

  /** Soļa mērķis no plānojuma (pump: layout.quest.steps). */
  layoutTarget(s) {
    if (s.safety) return safetyTarget(this.ctx.layout, s.safety, s.r);
    if (s.equip) return equipmentTarget(this.ctx.layout, s.equip, s.r);
    if (!s.layoutStep) return s.target;
    return this.ctx.layout.quest.steps.find((q) => q.id === s.layoutStep)?.target;
  }

  introsDone() {
    return this.chain.every((q) => this.completed.includes(q));
  }

  start(id, { index = 0, resume = false } = {}) {
    this.active = { id, index };
    this.enterStep(resume);
    this.emit('start');
  }

  /** Pirmais nepabeigtais ievadkvests (vai null). */
  nextIntro() {
    return this.chain.find((q) => !this.completed.includes(q)) || null;
  }

  enterStep(resume = false) {
    const s = this.step;
    this.st = {};
    if (!s) return;
    if (s.enter) this.ctx.actions[s.enter]?.(s, this, resume);
    TYPES[s.type]?.enter?.(s, this, resume);
  }

  next() {
    const s = this.step;
    if (s?.do) this.ctx.actions[s.do]?.(s, this);
    this.active.index += 1;
    if (!this.step) {
      const id = this.active.id;
      this.completed.push(id);
      this.active = null;
      this.st = {};
      this.ctx.flash?.(`quest.${id}.complete`, null, 6);
      this.ctx.actions.questComplete?.(id, this);
      const nxt = this.nextIntro();
      if (nxt) this.start(nxt);
      else this.emit('complete');
      return;
    }
    this.enterStep(false);
    this.emit('step');
  }

  update(dt, input) {
    const s = this.step;
    if (!s) return null;
    return TYPES[s.type]?.update?.(s, this, dt, input) ?? null;
  }

  /** Spēlētājs runā ar tēlu. true – kvests to apstrādāja. */
  onTalk(npcId) {
    const s = this.step;
    if (!s) return false;
    return !!TYPES[s.type]?.talk?.(s, this, npcId);
  }

  onDoor(doorId, action) {
    const s = this.step;
    if (s) TYPES[s.type]?.door?.(s, this, doorId, action);
  }

  /** Aktīvā mērķa punkts (kartei un 3D marķierim). */
  target() {
    const s = this.step;
    if (!s) return null;
    return TYPES[s.type]?.target?.(s, this) ?? null;
  }

  serialize() {
    return { active: this.active ? { ...this.active } : null, completed: [...this.completed], flags: { ...this.flags } };
  }

  restore(state) {
    this.completed = [...(state?.completed || [])].filter((id) => this.defs[id]);
    this.flags = { ...(state?.flags || {}) };
    const a = state?.active;
    if (a && this.defs[a.id] && a.index < this.defs[a.id].steps.length) this.start(a.id, { index: a.index, resume: true });
    else {
      const nxt = this.nextIntro();
      if (nxt) this.start(nxt, { resume: true });
    }
  }
}

const npcTarget = (r, id) => {
  const n = r.ctx.npcs.byId(id);
  return n ? { x: n.x, z: n.z, level: n.feet > r.ctx.Y[1] - 0.6 ? 1 : 0, feet: n.feet } : null;
};

function nearTarget(r, t) {
  const p = r.ctx.player;
  return t && dist(p, t) <= t.r && Math.abs(p.feet - r.ctx.Y[t.level]) < 1.0;
}

/** Soļu tipi. */
const TYPES = {
  talk: {
    enter(s, r) {
      r.st.opened = false;
    },
    update(s, r) {
      if (s.auto && !r.st.opened && !r.ctx.dialog.isOpen() && r.ctx.inRoom(s.auto.level, s.auto.room)) {
        r.st.opened = true;
        // v19: saruna notiek telpā; aizejot – solis nepabeigts, ienākot atkal – dialogs turpinās
        r.ctx.dialog.open(s.dialog, () => r.next(), { anchor: { room: s.auto }, onAbort: () => { r.st.opened = false; } });
      }
      return null;
    },
    talk(s, r, npcId) {
      if (npcId !== s.npc || r.ctx.dialog.isOpen()) return false;
      r.st.opened = true;
      r.ctx.dialog.open(s.dialog, () => r.next(), { onAbort: () => { r.st.opened = false; } });
      return true;
    },
    target(s, r) {
      if (s.auto && !r.ctx.inRoom(s.auto.level, s.auto.room)) {
        const room = r.ctx.layout.rooms.find((q) => q.level === s.auto.level && q.id === s.auto.room);
        if (room) return { x: (room.x[0] + room.x[1]) / 2, z: (room.z[0] + room.z[1]) / 2, level: s.auto.level };
      }
      return npcTarget(r, s.npc);
    },
  },

  interact: {
    enter(s, r) {
      r.st.hold = 0;
    },
    update(s, r, dt, input) {
      const t = r.layoutTarget(s);
      if (!nearTarget(r, t)) {
        r.st.hold = 0;
        return null;
      }
      if (s.hold) {
        if (input.eHeld) {
          r.st.hold += dt;
          if (r.st.hold >= s.hold) r.next();
        } else r.st.hold = 0;
        return { prompt: true, hold: Math.min(1, r.st.hold / s.hold) };
      }
      if (input.ePressed) {
        r.next();
        return { prompt: false, consumed: true };
      }
      return { prompt: true, hold: 0 };
    },
    target(s, r) {
      return r.layoutTarget(s);
    },
  },

  door: {
    door(s, r, doorId, action) {
      const ids = [].concat(s.door);
      if (ids.includes(doorId) && action === s.action) r.next();
    },
    target(s, r) {
      const d = r.ctx.accessDoors.find((q) => q.id === [].concat(s.door)[0]);
      return d ? { x: d.x - 0.9, z: d.z, level: 0 } : null;
    },
  },

  tour: {
    enter(s, r, resume) {
      const tony = r.ctx.npcs.byId(s.npc);
      r.st.i = 0;
      r.st.wait = 0;
      r.st.walking = false;
      if (resume) r.ctx.npcs.teleport(tony, s.points[0].x, s.points[0].z, 0, s.points[0].face);
    },
    update(s, r, dt) {
      const npcs = r.ctx.npcs;
      const n = npcs.byId(s.npc);
      const p = s.points[r.st.i];
      if (!p) return null;
      if (r.st.walking) return null;
      const here = Math.hypot(n.x - p.x, n.z - p.z) < 0.3;
      if (!here) {
        r.st.walking = true;
        npcs.walkTo(n, { x: p.x, z: p.z, feet: 0 }, { faceDeg: p.face, onArrive: () => { r.st.walking = false; } });
        return null;
      }
      // gaida spēlētāju tuvumā, tad stāsta un pēc brīža iet tālāk
      const near = dist(r.ctx.player, n) <= s.radius && Math.abs(r.ctx.player.feet - n.feet) < 1;
      if (!r.st.told) {
        if (!near) {
          r.st.waitHint = (r.st.waitHint || 0) + dt;
          if (r.st.waitHint > 6) {
            r.st.waitHint = 0;
            r.ctx.sayKey(s.npc, 'dlg.tony.tour.comeHere', 3);
          }
          return null;
        }
        r.st.told = true;
        r.st.wait = 0;
        r.ctx.sayKey(s.npc, p.say, 5.5, true);
        if (p.do) r.ctx.actions[p.do]?.(p, r);
        return null;
      }
      r.st.wait += dt;
      if (r.st.wait >= 5.5 && near) {
        r.st.i += 1;
        r.st.told = false;
        r.emit('tour');
        if (r.st.i >= s.points.length) r.next();
      }
      return null;
    },
    target(s, r) {
      return npcTarget(r, s.npc);
    },
  },

  crewPush: {
    enter(s, r, resume) {
      const { npcs, movables } = r.ctx;
      const item = movables.byId.get(s.platform);
      r.st.item = item;
      movables.setCrew(item, []);
      const crew = npcs.crew;
      s.crewGrips.forEach((gi, k) => {
        const n = crew[k];
        npcs.show(n, true);
        const g = movables.gripWorld(item, gi);
        const attach = () => {
          npcs.attach(n, item, gi);
          item.crewHeld.add(gi);
          r.emit('crew');
        };
        if (resume) {
          npcs.teleport(n, g.x, g.z, item.y);
          attach();
        } else npcs.walkTo(n, { x: g.x, z: g.z, feet: item.y }, { onArrive: attach });
      });
      const sv = s.supervisor;
      if (sv) {
        const d = npcs.byId(sv.npc);
        if (resume) npcs.teleport(d, sv.x, sv.z, 0, sv.face);
        else npcs.walkTo(d, { x: sv.x, z: sv.z, feet: 0 }, { faceDeg: sv.face });
      }
    },
    update(s, r) {
      const item = r.st.item;
      const z = s.zone;
      const da = Math.abs(((item.angle - (z.angleDeg * Math.PI) / 180 + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      r.st.inZone = Math.hypot(item.x - z.x, item.z - z.z) <= z.r && da <= (6 * Math.PI) / 180;
      r.st.crewReady = item.crewHeld.size >= s.crewGrips.length;
      if (r.st.inZone && r.st.crewReady) r.next();
      return null;
    },
    target(s, r) {
      const { movables } = r.ctx;
      const item = movables.byId.get(s.platform);
      if (movables.held?.item === item) return { x: s.zone.x, z: s.zone.z, level: 0 };
      const g = movables.gripWorld(item, s.grip);
      return { x: g.x, z: g.z, level: 0 };
    },
  },

  cutscene: {
    enter(s, r, resume) {
      const { movables } = r.ctx;
      const item = movables.byId.get(s.platform);
      if (movables.held?.item === item) r.ctx.actions.releaseHeld?.();
      r.st.item = item;
      r.st.t = 0;
      r.st.hit = !!r.flags[s.flag];
      if (resume && r.st.hit) r.st.t = 99;
      r.ctx.flash?.('msg.cutscene.roll', null, 3);
    },
    update(s, r, dt) {
      const { movables, defects, layout } = r.ctx;
      const item = r.st.item;
      r.st.t += dt;
      if (!r.st.hit) {
        // platforma pati paripo uz priekšu (bremzes nav nospiestas), līdz atsitas pret fizelāžu
        const res = movables.move(item, null, dt, 0.9, 0, item.y);
        r.ctx.actions.syncMovables?.();
        if (res.touching || r.st.t > 6) {
          r.st.hit = true;
          r.st.t = 0;
          const f = toWorld(movables.obb(item), 0, item.hd);
          // trieciens stūrī (margas stūris) – blakus durvīm
          const side = toWorld(movables.obb(item), 1, 0);
          const ux = side.x - item.x;
          const uz = side.z - item.z;
          const at = { x: f.x + ux * s.defect.du, z: f.z + uz * s.defect.du };
          const d = r.ctx.defectFromImpact(at, s.defect.y, s.defect.kind);
          if (d) r.flags[s.flag] = defects.add({ ...d, source: 'danny' }).id;
          r.ctx.flash?.('msg.cutscene.hit', null, 5);
          for (const n of r.ctx.npcs.crew) r.ctx.sayKey(n.id, 'dlg.crew.oops', 3);
          r.emit('defect');
        }
        return null;
      }
      if (r.st.t > 2.5) {
        // brigāde atlaiž platformu un nostājas malā
        r.ctx.actions.crewStandBy?.(s, r);
        r.next();
      }
      return null;
    },
    target(s, r) {
      const item = r.ctx.movables.byId.get(s.platform);
      return { x: item.x, z: item.z, level: 0 };
    },
  },

  inspect: {
    update(s, r) {
      const d = r.ctx.defects.get(r.flags[s.flag]);
      if (!d) {
        r.next();
        return null;
      }
      const p = defectPose(r.ctx.layout, d);
      const pl = r.ctx.player;
      if (Math.hypot(pl.x - p.x, pl.z - p.z) <= s.radius && pl.feet >= p.y - 1.2) {
        r.ctx.flash?.('msg.inspect.done', null, 4);
        r.next();
      }
      return null;
    },
    target(s, r) {
      const d = r.ctx.defects.get(r.flags[s.flag]);
      if (!d) return null;
      const p = defectPose(r.ctx.layout, d);
      return { x: p.x, z: p.z, level: 0 };
    },
  },

  escort: {
    enter(s, r, resume) {
      const { npcs, player } = r.ctx;
      const n = npcs.byId(s.npc);
      if (resume) npcs.teleport(n, player.x, player.z, player.feet);
      npcs.follow(n, 2.0);
      r.st.hintT = 0;
    },
    update(s, r, dt) {
      const { npcs, movables, player } = r.ctx;
      const n = npcs.byId(s.npc);
      const item = movables.byId.get(s.platform);
      const base = toWorld(movables.obb(item), 0, -item.hd - 0.8);
      const gap = Math.hypot(player.x - n.x, player.z - n.z);
      r.st.hintT += dt;
      if (gap > 12 && r.st.hintT > 8) {
        r.st.hintT = 0;
        r.ctx.sayKey(s.npc, 'dlg.sam.wait', 3);
        r.ctx.flash?.('msg.escort.behind', null, 3);
      }
      if (Math.hypot(n.x - base.x, n.z - base.z) <= s.radius && Math.abs(n.feet - item.y) < 0.5) {
        npcs.stop(n);
        r.next();
      }
      return null;
    },
    target(s, r) {
      const { movables } = r.ctx;
      const item = movables.byId.get(s.platform);
      const base = toWorld(movables.obb(item), 0, -item.hd - 0.8);
      return { x: base.x, z: base.z, level: 0 };
    },
  },

  npcRepair: {
    enter(s, r, resume) {
      const { npcs, movables, defects, layout } = r.ctx;
      const n = npcs.byId(s.npc);
      const item = movables.byId.get(s.platform);
      const d = defects.get(r.flags[s.flag]);
      r.st.phase = 'walk';
      r.st.t = 0;
      if (!d) {
        r.st.phase = 'done';
        return;
      }
      // vieta uz klāja tuvāk defektam (iekšpusē no margām)
      const p = defectPose(layout, d);
      const loc = { u: 0, v: item.hd - 0.5 };
      const o = movables.obb(item);
      const dl = { x: p.x - item.x, z: p.z - item.z };
      const c = Math.cos(o.angle);
      const sn = Math.sin(o.angle);
      loc.u = Math.max(-(item.hw - 0.5), Math.min(item.hw - 0.5, dl.x * c - dl.z * sn));
      const spot = toWorld(o, loc.u, loc.v);
      r.st.spot = { x: spot.x, z: spot.z, feet: item.y + item.cfg.deckH };
      if (resume) npcs.teleport(n, spot.x, spot.z, item.y + item.cfg.deckH);
      else npcs.walkTo(n, r.st.spot, { step: 0.25, onArrive: () => { r.st.phase = 'look'; r.st.t = 0; r.ctx.sayKey(s.npc, 'dlg.sam.look', 3.5); } });
      if (resume) r.st.phase = 'look';
    },
    update(s, r, dt) {
      const { npcs, defects } = r.ctx;
      const n = npcs.byId(s.npc);
      r.st.t += dt;
      if (r.st.phase === 'look' && r.st.t >= s.seconds) {
        defects.repair(r.flags[s.flag]);
        r.ctx.sayKey(s.npc, 'dlg.sam.patched', 5, true);
        r.ctx.flash?.('msg.repair.done', null, 4);
        r.st.phase = 'done';
        r.st.t = 0;
        r.emit('repair');
      }
      if (r.st.phase === 'done' && r.st.t > 1.5) {
        npcs.goHome(n);
        r.next();
      }
      return null;
    },
    target(s, r) {
      return npcTarget(r, s.npc);
    },
  },
};

export const STEP_TYPES = Object.keys(TYPES);
