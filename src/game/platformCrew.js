// v22: R2/L2 ieejas platformu pārvietošana ar brigādi. Spēlētājs runā ar mehāniķi pie mezanīna datora (MECH-G-NW – Bay 1,
// MECH-G-SE – Bay 2) un izvēlas platformu; mehāniķis izsauc trīs palīgus (npcs.crew), kas aiziet līdz platformai un
// satver trīs stūrus. Spēlētājs satver ceturto stūri un stumj (tās pašas vadības kā smagajai platformai: W/S – uz priekšu /
// atpakaļ, A/D – griezt, Shift – lēni). Platformu var kustināt tikai tad, kad klājs nolaists (liftDeck min) un uz tās /
// tās pamatnē neviena nav. Ja spēlētājs aiziet pirms kustības, brigāde gaida pie platformas (otrreiz saukt nevajag).
// Atlaižot pārvietotu platformu: ja tā ir ≤ SNAP no sākuma vietas (pie durvīm un galerijas malas), tā precīzi nostājas
// sākuma vietā (klājs atkal sakrīt ar slieksni un mezanīnu); brigāde atlaiž stūrus un aiziet. Bez Three.js.

import { toLocal } from '../world/obb.js';
import { ZONE_EPS } from '../world/physics.js';

export const CREW_GRIPS = [1, 2, 3]; // spēlētājam – 0 (aizmugurējais rietumu stūris pie kāpnēm)
export const SNAP = { dist: 0.6, deg: 8 };
/** Kurš mehāniķis kuru angāru apkalpo (abi sēž pie mezanīna datoriem). */
export const PLATFORM_DESKS = { 'MECH-G-NW': 'A', 'MECH-G-SE': 'C' };

const angDiff = (a, b) => Math.abs(((a - b + Math.PI * 3) % (Math.PI * 2)) - Math.PI);

export class PlatformCrew {
  constructor({ movables, liftDecks, npcs }) {
    this.movables = movables;
    this.liftDecks = liftDecks;
    this.npcs = npcs;
    this.job = null;
    // sākuma (pieliktā) poza – pie durvīm un galerijas malas
    this.home = new Map(movables.items.filter((it) => it.cfg.liftDeck).map((it) => [it.id, { x: it.x, z: it.z, angle: it.angle }]));
  }

  platforms(aircraft = null) {
    return this.movables.items.filter((it) => it.cfg.liftDeck && (!aircraft || it.cfg.aircraft === aircraft));
  }

  /** Vai brigāde ir aizņemta ar ko citu (piem., Danny kvests). */
  crewBusy() {
    return !this.job && this.npcs.crew.some((n) => n.visible);
  }

  /**
   * Kāpēc platformu tagad nevar kustināt: 'raised' – klājs nav nolaists (vai kustas), 'occupied' – kāds stāv uz platformas
   * vai tās pamatnē (spēlētājs vai cits tēls, izņemot brigādi pie stūriem). null – var.
   */
  blocker(item, player) {
    const d = this.liftDecks.byId.get(item.id);
    if (d && (d.target != null || d.h > d.min + 0.005)) return 'raised';
    const o = this.movables.obb(item);
    const inside = (x, z, feet) => {
      const p = toLocal(o, x, z);
      return Math.abs(p.u) <= item.hw + ZONE_EPS && Math.abs(p.v) <= item.hd + ZONE_EPS && feet > item.y - 0.3;
    };
    if (player && (inside(player.x, player.z, player.feet) || (d && this.liftDecks.standing(d, player)))) {
      // spēlētājs, kas tur platformas stūri, stāv ārpusē – tas nav šķērslis
      if (!(this.movables.held?.item === item)) return 'occupied';
    }
    const crew = new Set(this.npcs.crew);
    for (const n of this.npcs.all()) {
      if (n.visible === false || crew.has(n)) continue;
      if (inside(n.x, n.z, n.feet)) return 'occupied';
    }
    return null;
  }

  /** Mehāniķis izsauc brigādi uz platformu. Atgriež { ok, reason }. */
  call(item, player, from = null) {
    if (this.job) return { ok: this.job.item === item, reason: this.job.item === item ? 'waiting' : 'busy', job: this.job };
    if (this.crewBusy()) return { ok: false, reason: 'crewBusy' };
    const b = this.blocker(item, player);
    if (b) return { ok: false, reason: b };
    const job = { item, from, phase: 'walking', moved: false, start: { x: item.x, z: item.z, angle: item.angle }, attached: new Set() };
    this.job = job;
    this.movables.setCrew(item, []);
    const home = this.home.get(item.id);
    // palīgi nāk no gareniskās ejas zem galerijas (K1, x 68,4) platformas augstumā
    const spawnZ = home ? home.z : item.z;
    this.npcs.crew.forEach((n, k) => {
      this.npcs.stop(n);
      this.npcs.teleport(n, 68.4, spawnZ + (k - 1) * 1.1, item.y, -90);
      this.npcs.show(n, true);
      const gi = CREW_GRIPS[k];
      const g = this.movables.gripWorld(item, gi);
      this.npcs.walkTo(n, { x: g.x, z: g.z, feet: item.y }, {
        onArrive: () => {
          if (this.job !== job) return;
          this.npcs.attach(n, item, gi);
          item.crewHeld.add(gi);
          job.attached.add(gi);
        },
      });
    });
    return { ok: true, reason: 'called' };
  }

  /** Vai brigāde jau tur visus trīs stūrus. */
  ready(item = this.job?.item) {
    return !!this.job && this.job.item === item && CREW_GRIPS.every((gi) => item.crewHeld.has(gi));
  }

  /** Brigāde atlaiž stūrus un aiziet (paslēpjas ejā zem galerijas). */
  dismiss() {
    const job = this.job;
    if (!job) return false;
    this.job = null;
    this.movables.setCrew(job.item, []);
    this.npcs.crew.forEach((n, k) => {
      this.npcs.stop(n);
      this.npcs.walkTo(n, { x: 68.4, z: n.z + (k - 1) * 0.8, feet: 0 }, { onArrive: (q) => this.npcs.show(q, false) });
    });
    return true;
  }

  /** Vai poza ir tuvu sākuma vietai (lai nostātos precīzi). */
  nearHome(item) {
    const h = this.home.get(item.id);
    if (!h) return false;
    return Math.hypot(item.x - h.x, item.z - h.z) <= SNAP.dist && angDiff(item.angle, h.angle) <= (SNAP.deg * Math.PI) / 180;
  }

  /** Nostāda platformu precīzi sākuma vietā (ja tur nekas netraucē). */
  snapHome(item) {
    const h = this.home.get(item.id);
    if (!h || !this.nearHome(item)) return false;
    if (item.x === h.x && item.z === h.z && item.angle === h.angle) return true;
    if (this.movables.collides(item, h)) return false;
    Object.assign(item, h);
    this.movables.sync(item);
    this.movables.version++;
    return true;
  }

  atHome(item) {
    const h = this.home.get(item.id);
    return !!h && Math.abs(item.x - h.x) < 1e-6 && Math.abs(item.z - h.z) < 1e-6 && Math.abs(item.angle - h.angle) < 1e-6;
  }

  /**
   * Spēlētājs atlaida platformu. Ja tā pa šo laiku pārvietota – pie sākuma vietas nostājas precīzi, brigāde aiziet
   * (darbs pabeigts). Ja nav kustināta – brigāde turpina gaidīt. Atgriež { done, snapped }.
   */
  released(item) {
    const job = this.job;
    if (!job || job.item !== item) return { done: false, snapped: false };
    const moved = Math.hypot(item.x - job.start.x, item.z - job.start.z) > 0.02 || angDiff(item.angle, job.start.angle) > 1e-3;
    if (!moved) return { done: false, snapped: false };
    const snapped = this.snapHome(item);
    this.dismiss();
    return { done: true, snapped };
  }

  /** Atjauno fāzi (pēc tam, kad palīgi pienākuši). */
  update() {
    const job = this.job;
    if (!job) return null;
    if (job.phase === 'walking' && this.ready(job.item)) job.phase = 'ready';
    if (this.movables.held?.item === job.item) job.phase = 'moving';
    return job.phase;
  }

  snapshot() {
    const j = this.job;
    return {
      job: j ? { id: j.item.id, phase: j.phase, crew: [...j.item.crewHeld], ready: this.ready(j.item), from: j.from } : null,
      crewVisible: this.npcs.crew.map((n) => n.visible),
      home: Object.fromEntries([...this.home].map(([id, h]) => [id, { ...h, atHome: this.atHome(this.movables.byId.get(id)) }])),
    };
  }
}
