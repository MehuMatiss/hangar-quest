// v28: akvārijs pie HR (AQ-HR) – „Feed fish”. Loģika – aquariumLogic.js (skaitīšana, joks, apmeklējumi), šeit – zivju
// kustība, granulas un multfilmas joks (3. barošanā zivis lēni uzpeld ar vēderu uz augšu).
// Zivju grupa 'aquarium-fish' (render/propsV20.js) ir userData.noBatch – tās paliek atsevišķi objekti, ko var kustināt.
// Koordinātas – akvārija grupas lokālajā sistēmā (x gar tvertni, y no grīdas, +z – priekša pret gaiteni).
import * as THREE from 'three';
import { toWorld } from '../world/obb.js';
import { AquariumFeeding, AQUARIUM } from './aquariumLogic.js';

const PELLET_GEO = new THREE.SphereGeometry(0.016, 6, 4);
const PELLET_MAT = new THREE.MeshLambertMaterial({ color: 0x8a5a2b, emissive: 0x2a1606 });

export class AquariumScene {
  /**
   * @param eq    plānojuma aprīkojums AQ-HR ({ x, z, level, rot, w, d, h })
   * @param feet  grīdas augstums
   * @param fishGroup  THREE.Group 'aquarium-fish'
   * @param say   (key, secs) => void – HR galda replika
   * @param sound (kind) => void – neobligāta skaņa
   */
  constructor({ eq, feet, fishGroup, say = () => {}, sound = () => {}, rand = Math.random, cfg = AQUARIUM }) {
    this.cfg = cfg;
    this.eq = eq;
    this.feet = feet;
    this.group = fishGroup;
    this.say = say;
    this.sound = sound;
    this.rand = rand;
    this.logic = new AquariumFeeding(cfg);
    const o = { cx: eq.x, cz: eq.z, angle: ((eq.rot || 0) * Math.PI) / 180 };
    this.front = toWorld(o, 0, eq.d / 2 + 0.55);
    // tvertnes iekšpuse (lokāli) – sk. propsV20 aquarium(): skapītis 0,75, smiltis līdz 0,81, ūdens virsma ≈ h − 0,12
    const cab = 0.75;
    this.box = { x0: -eq.w / 2 + 0.12, x1: eq.w / 2 - 0.12, z0: -eq.d / 2 + 0.07, z1: eq.d / 2 - 0.07, sand: cab + 0.075, surface: eq.h - 0.13, swim0: cab + 0.14, swim1: eq.h - 0.26 };
    this.pellets = [];
    this.fish = (fishGroup?.children || []).map((f, i) => {
      const mats = [];
      f.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); mats.push({ m: m.material, color: m.material.color.clone() }); } });
      return {
        f, i, mats,
        home: f.position.clone(),
        homeYaw: f.rotation.y,
        yaw: f.rotation.y, roll: 0,
        speed: 0.1 + 0.04 * (i % 3),
        target: null,
        phase: rand() * 6.28,
      };
    });
    for (const fi of this.fish) fi.target = this.randomSpot();
    this.events = [];
  }

  randomSpot() {
    const b = this.box;
    return new THREE.Vector3(b.x0 + this.rand() * (b.x1 - b.x0), b.swim0 + this.rand() * (b.swim1 - b.swim0), b.z0 + this.rand() * (b.z1 - b.z0));
  }

  /** Uzvedne / darbība, ja spēlētājs akvārija priekšā (tas pats stāvs). Citādi null. */
  interaction(player) {
    if (!this.group) return null;
    if (Math.abs(player.feet - this.feet) > this.cfg.levelTolerance) return null;
    if (Math.hypot(player.x - this.front.x, player.z - this.front.z) > this.cfg.reach) return null;
    const s = this.logic.state;
    if (s === 'ready') return { key: 'interact.aquarium.feed', act: () => this.feed() };
    if (s === 'eating') return { key: 'interact.aquarium.eating', act: null };
    return { key: 'interact.aquarium.resting', act: null };
  }

  feed() {
    const r = this.logic.feed();
    if (!r.fed) return r;
    const b = this.box;
    for (let i = 0; i < this.cfg.pelletsPerFeed; i++) {
      const m = new THREE.Mesh(PELLET_GEO, PELLET_MAT);
      m.name = 'aq-pellet';
      const x = -0.25 + this.rand() * 0.5;
      m.position.set(x, b.surface, b.z0 + 0.05 + this.rand() * (b.z1 - b.z0 - 0.1));
      this.group.add(m);
      this.pellets.push({ m, t: -i * 0.06, float: 0.6 + this.rand() * 0.5, vx: (this.rand() - 0.5) * 0.05, eaten: false });
    }
    this.sound('feed');
    this.events.push({ ev: 'feed', n: r.n, gag: r.gag });
    return r;
  }

  update(dt, now, player) {
    if (!this.group) return;
    const near = Math.abs(player.feet - this.feet) < 1.2 && Math.hypot(player.x - this.eq.x, player.z - this.eq.z) <= this.cfg.visitRadius;
    const left = this.pellets.length;
    const ev = this.logic.update(dt, near, left);
    for (const e of ev) {
      this.events.push({ ev: e, at: +now.toFixed(2) });
      if (e === 'hrLine') this.say(this.cfg.hrLineKey, this.cfg.hrLineSeconds);
      if (e === 'visitEnd') this.reset();
    }
    if (this.events.length > 60) this.events.splice(0, this.events.length - 60);
    // daleko – neanimē (zivis tik un tā neredz)
    if (!near && Math.hypot(player.x - this.eq.x, player.z - this.eq.z) > 30) return;
    this.stepPellets(dt);
    const k = this.logic.floatK();
    const gag = this.logic.gag;
    for (const fi of this.fish) {
      if (gag && gag.phase !== 'wait') this.stepFloat(fi, dt, now, k);
      else this.stepSwim(fi, dt, now);
      fi.f.rotation.set(fi.roll, fi.yaw, 0, 'YXZ');
    }
  }

  stepPellets(dt) {
    const b = this.box;
    for (const p of this.pellets) {
      p.t += dt;
      if (p.t < 0) { p.m.visible = false; continue; }
      p.m.visible = true;
      if (p.t < p.float) { p.m.position.y = b.surface + Math.sin(p.t * 9) * 0.003; continue; }
      p.m.position.y = Math.max(b.sand, p.m.position.y - 0.07 * dt);
      p.m.position.x = Math.min(b.x1, Math.max(b.x0, p.m.position.x + p.vx * dt));
    }
    // apēstās granulas – prom
    for (let i = this.pellets.length - 1; i >= 0; i--) {
      const p = this.pellets[i];
      if (p.eaten) { this.group.remove(p.m); this.pellets.splice(i, 1); }
    }
  }

  stepSwim(fi, dt, now) {
    const b = this.box;
    // tuvākā redzamā granula (barošanas laikā zivis peld pie tās ātrāk)
    let food = null;
    let best = Infinity;
    for (const p of this.pellets) {
      if (p.t < 0 || p.eaten || p.claimedBy && p.claimedBy !== fi && p.claimedBy.food === p) continue;
      const d = fi.f.position.distanceTo(p.m.position);
      if (d < best) { best = d; food = p; }
    }
    fi.food = food;
    if (food) food.claimedBy = fi;
    const tgt = food ? food.m.position : fi.target;
    const v = new THREE.Vector3().subVectors(tgt, fi.f.position);
    const dist = v.length();
    const sp = food ? 0.34 : fi.speed;
    if (food && dist < 0.045) {
      food.eaten = true;
      fi.food = null;
      this.sound('gulp');
    } else if (!food && dist < 0.05) {
      fi.target = this.randomSpot();
    }
    if (dist > 1e-4) {
      const step = Math.min(dist, sp * dt);
      fi.f.position.addScaledVector(v, step / dist);
      // pagriežas pa kustības virzienu (horizontāli)
      if (Math.hypot(v.x, v.z) > 0.01) {
        const want = Math.atan2(-v.z, v.x);
        let d = (want - fi.yaw) % (Math.PI * 2);
        if (d > Math.PI) d -= Math.PI * 2;
        if (d < -Math.PI) d += Math.PI * 2;
        fi.yaw += d * Math.min(1, dt * (food ? 8 : 3));
      }
    }
    fi.f.position.x = Math.min(b.x1, Math.max(b.x0, fi.f.position.x));
    fi.f.position.z = Math.min(b.z1, Math.max(b.z0, fi.f.position.z));
    fi.f.position.y = Math.min(b.surface - 0.03, Math.max(b.sand + 0.04, fi.f.position.y + Math.sin(now * 2 + fi.phase) * 0.004 * dt * 10));
    fi.roll += (0 - fi.roll) * Math.min(1, dt * 4);
    const tail = fi.f.children[1];
    if (tail) tail.rotation.y = Math.sin(now * (food ? 22 : 9) + fi.phase) * 0.45;
  }

  /** Joks: lēni uz augšu, apgriežas ar vēderu uz augšu, bāli; galā – viegli šūpojas virspusē. */
  stepFloat(fi, dt, now, k) {
    const b = this.box;
    if (!fi.floatFrom) fi.floatFrom = { y: fi.f.position.y, x: fi.f.position.x, z: fi.f.position.z };
    const e = k * k * (3 - 2 * k);
    const surfaceY = b.surface - 0.02 + Math.sin(now * 1.3 + fi.phase) * 0.004;
    // izklīst pa visu virsmu (lai katra zivs redzama), viegli šūpojas
    const n = this.fish.length;
    const tx = b.x0 + 0.08 + ((fi.i + 0.5) / n) * (b.x1 - b.x0 - 0.16) + Math.sin(now * 0.4 + fi.phase) * 0.02;
    const tz = (fi.i % 2 ? 0.06 : -0.06);
    fi.f.position.y = fi.floatFrom.y + (surfaceY - fi.floatFrom.y) * e;
    fi.f.position.x = fi.floatFrom.x + (tx - fi.floatFrom.x) * e;
    fi.f.position.z = fi.floatFrom.z + (tz - fi.floatFrom.z) * e;
    fi.roll = Math.PI * Math.min(1, k * 1.25);
    const tail = fi.f.children[1];
    if (tail) tail.rotation.y = (1 - k) * Math.sin(now * 4 + fi.phase) * 0.3;
    const pale = new THREE.Color(0xdfe6e9);
    for (const { m, color } of fi.mats) m.color.copy(color).lerp(pale, 0.45 * k);
  }

  /** Jauns apmeklējums: zivis atkal dzīvas mājas vietās, granulas prom. */
  reset() {
    for (const p of this.pellets) this.group.remove(p.m);
    this.pellets = [];
    for (const fi of this.fish) {
      fi.f.position.copy(fi.home);
      fi.yaw = fi.homeYaw;
      fi.roll = 0;
      fi.floatFrom = null;
      fi.target = this.randomSpot();
      for (const { m, color } of fi.mats) m.color.copy(color);
      fi.f.rotation.set(0, fi.yaw, 0, 'YXZ');
    }
  }

  /** Pārbaudei pārlūkā. */
  snapshot() {
    return {
      ...this.logic.snapshot(),
      front: { x: +this.front.x.toFixed(2), z: +this.front.z.toFixed(2) },
      pellets: this.pellets.map((p) => ({ y: +p.m.position.y.toFixed(3), visible: p.m.visible })),
      fish: this.fish.map((fi) => ({ y: +fi.f.position.y.toFixed(3), x: +fi.f.position.x.toFixed(3), roll: +fi.roll.toFixed(2) })),
      events: this.events.slice(-20),
    };
  }
}
