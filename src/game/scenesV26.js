// v26: animētās ainas un ēdnīcas šķīvis (Three.js). Konfigurācija – src/config/scenesV26.js, loģika – sceneLogicV26.js,
// statiskās mēbeles (aukla, grozs, kastes, tāfeles) – layout + src/render/propsV26.js.
//
//   FinanceLaundryScene – Finance (18): paņem slapju banknoti no groza → piesprauž pie auklas → atkāpjas un apbrīno.
//   QaTabletScene       – QA (15): inspektors ar planšeti; spēlētājs ienāk → paceļ galvu, pagriežas, uzdod jautājumu.
//   MechRushScene       – Mechanics room 14: mehāniķi pieceļas no datoriem, apskrien apli, sauc, apsēžas atpakaļ.
//   CanteenMeal         – ēdnīcas šķīvis spēlētāja rokās (ēdiens, čeks), kases pīkstiens; stāvokļi – MealFlow.
// Runas burbuļi – NpcSystem statiskie tēli (nebloķē kustību un kameru).
import * as THREE from 'three';
import { Humanoid } from '../render/character.js';
import { banknoteTexture, BANKNOTE } from '../render/propsV26.js';
import { FINANCE_LAUNDRY, QA_TABLET, MECH_RUSH, CANTEEN_MEAL } from '../config/scenesV26.js';
import { DoorwayQuestions, RushScheduler, MealFlow, rushRoute, inRect } from './sceneLogicV26.js';
import { yawTo, angleDelta } from './sceneLogic.js';
import { audio, volume } from './sound.js';

const lam = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const smooth = (cur, want, dt, rate = 8) => cur + (want - cur) * Math.min(1, dt * rate);
const turn = (cur, want, dt, rate = 8) => cur + angleDelta(cur, want) * Math.min(1, dt * rate);

/** Iet uz punktu ar ātrumu; atgriež true, kad galā. a = { x, z, h }. */
function stepTo(a, tgt, speed, dt, feet) {
  const dx = tgt.x - a.x;
  const dz = tgt.z - a.z;
  const d = Math.hypot(dx, dz);
  const s = speed * dt;
  if (d <= s) { a.x = tgt.x; a.z = tgt.z; } else { a.x += (dx / d) * s; a.z += (dz / d) * s; }
  if (d > 1e-3) a.h.root.rotation.y = turn(a.h.root.rotation.y, Math.atan2(dx, dz), dt, 12);
  a.h.root.position.set(a.x, feet, a.z);
  return d <= s;
}

function noteMesh() {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(BANKNOTE.w, BANKNOTE.h), new THREE.MeshLambertMaterial({ map: typeof document !== 'undefined' ? banknoteTexture() : null, color: 0xd8e8d8, side: THREE.DoubleSide }));
  m.name = 'v26-note';
  return m;
}

// ================================================================ Finance
export class FinanceLaundryScene {
  constructor({ scene, layout, npcs = null, t = (k) => k, rand = Math.random, cfg = FINANCE_LAUNDRY }) {
    this.cfg = cfg;
    this.t = t;
    this.npcs = npcs;
    this.rand = rand;
    const e = layout.equipment.find((q) => q.id === cfg.equipment);
    this.disabled = !e;
    if (!e) return;
    this.feet = layout.levels.y[e.level];
    this.lineZ = e.z + (e.lineV ?? 0.35);
    this.lineY = this.feet + cfg.lineY;
    this.root = new THREE.Group();
    this.root.name = 'v26-finance-laundry';
    this.root.userData.noBatch = true;
    scene.add(this.root);
    const h = new Humanoid(e.laundry.look);
    h.root.name = 'v26-finance-worker';
    this.root.add(h.root);
    this.w = { h, x: cfg.takeAt.x, z: cfg.takeAt.z };
    h.root.position.set(this.w.x, this.feet, this.w.z);
    h.root.rotation.y = yawTo(cfg.takeAt.x, cfg.takeAt.z, cfg.basket.x, cfg.basket.z);
    this.inHand = noteMesh();
    this.inHand.position.set(0, -0.06, 0.06);
    this.inHand.rotation.set(0.2, 0, Math.PI / 2);
    this.inHand.visible = false;
    h.rightHand.add(this.inHand);
    const pegMat = lam(0xe67e22);
    this.slots = cfg.slots.map((x, i) => {
      const g = new THREE.Group();
      g.name = `v26-slot-${i}`;
      g.position.set(x, this.lineY, this.lineZ + 0.004);
      const n = noteMesh();
      n.position.y = -BANKNOTE.h / 2 - 0.005;
      n.rotation.z = (i % 2 ? 1 : -1) * 0.04;
      g.add(n);
      const peg = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.05, 0.02), pegMat);
      peg.position.y = -0.008;
      g.add(peg);
      const drip = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 4), lam(0x9cc9ea, { transparent: true, opacity: 0.8 }));
      drip.name = 'drip';
      g.add(drip);
      g.visible = false;
      this.root.add(g);
      return { g, drip, used: false, stamp: 0, x, phase: this.rand() };
    });
    this.phase = 'take';
    this.pt = 0;
    this.cycles = 0;
    this.pegged = 0;
    this.replaced = 0;
    this.sinceLine = cfg.minGap; // pirmā apbrīnošana, kad spēlētājs tuvumā, jau var būt ar repliku
    this.cyclesSinceLine = cfg.everyCycles;
    this.lines = [];
    this.time = 0;
    this.bubble = npcs ? npcs.addStatic({ id: 'FIN-LAUNDRY', x: this.w.x, z: this.w.z, feet: this.feet, bubbleY: 1.95 }) : null;
    // sākumā uz auklas jau trīs banknotes (aina nav tukša, kad spēlētājs pienāk)
    for (const i of [0, 2, 3]) this.hang(i);
  }

  hang(i) {
    const s = this.slots[i];
    s.used = true;
    s.stamp = ++this.pegged;
    s.g.visible = true;
  }

  /** Nākamā vieta: brīvā tuvāk grozam, citādi – vecākā (to noņem un vietā piesprauž jauno). */
  pickSlot() {
    const free = this.slots.findIndex((s) => !s.used);
    if (free >= 0) return free;
    let k = 0;
    this.slots.forEach((s, i) => { if (s.stamp < this.slots[k].stamp) k = i; });
    return k;
  }

  setPhase(p) {
    this.phase = p;
    this.pt = 0;
  }

  update(dt, now, player) {
    if (this.disabled) return;
    this.time = now;
    const C = this.cfg;
    const W = this.w;
    const sameLevel = Math.abs(player.feet - this.feet) < 3;
    const dist = Math.hypot(player.x - W.x, player.z - W.z);
    const near = sameLevel && dist < C.viewDist;
    if (this.root.visible !== near) this.root.visible = near;
    this.sinceLine += dt;
    if (this.bubble) { this.bubble.x = W.x; this.bubble.z = W.z; this.bubble.visible = Math.abs(player.feet - this.feet) < 1.2 && dist < C.hearRadius + 4; }
    if (!near) return;
    this.pt += dt;
    const h = W.h;
    const S = C.seconds;
    switch (this.phase) {
      case 'take': {
        h.animate(dt, 0, false, false, false, now);
        h.root.rotation.y = turn(h.root.rotation.y, yawTo(W.x, W.z, C.basket.x, C.basket.z), dt, 10);
        const k = Math.min(1, this.pt / S.take);
        const b = Math.sin(k * Math.PI);
        h.torso.rotation.x = 0.85 * b;
        h.rightArm.rotation.set(-0.35 - 0.5 * b, 0, -0.05);
        h.leftArm.rotation.set(-0.2 - 0.3 * b, 0, 0.1);
        h.head.rotation.x = 0.35 * b;
        if (k >= 0.5 && !this.inHand.visible) this.inHand.visible = true;
        if (k >= 1) {
          this.target = this.pickSlot();
          this.setPhase('toLine');
        }
        break;
      }
      case 'toLine': {
        const tgt = { x: this.slots[this.target].x, z: C.pegZ };
        const done = stepTo(W, tgt, C.walkSpeed, dt, this.feet);
        h.animate(dt, done ? 0 : C.walkSpeed, false, false, false, now);
        h.rightArm.rotation.x = -0.75; // banknoti tur uzmanīgi priekšā (slapja)
        if (done) this.setPhase('peg');
        break;
      }
      case 'peg': {
        h.animate(dt, 0, false, false, false, now);
        h.root.rotation.y = turn(h.root.rotation.y, 0, dt, 12); // pret dienvidiem – pret auklu un logu
        const k = Math.min(1, this.pt / S.peg);
        const up = k < 0.7 ? ease(k / 0.35) : 1 - ease((k - 0.7) / 0.3);
        h.rightArm.rotation.set(-0.4 - 1.75 * up, 0, -0.1);
        h.leftArm.rotation.set(-0.3 - 1.6 * up, 0, 0.12);
        h.head.rotation.x = -0.35 * up;
        const s = this.slots[this.target];
        if (k >= 0.3 && s.used && !this.replacing && this.inHand.visible) {
          // pilna aukla – vecāko (jau „izžuvušo”) noņem
          s.g.visible = false;
          s.used = false;
          this.replacing = true;
          this.replaced++;
        }
        if (k >= 0.5 && this.inHand.visible) {
          this.inHand.visible = false;
          this.hang(this.target);
          this.replacing = false;
        }
        if (k >= 1) this.setPhase('admire');
        break;
      }
      case 'admire': {
        const k = Math.min(1, this.pt / S.admire);
        const backT = Math.min(1, this.pt / 0.45);
        const z = C.pegZ + (C.admireZ - C.pegZ) * ease(backT);
        W.z = z;
        h.root.position.set(W.x, this.feet, W.z);
        h.animate(dt, backT < 1 ? 1.0 : 0, false, false, false, now);
        h.root.rotation.y = turn(h.root.rotation.y, 0, dt, 12);
        // rokas uz gurniem, galva šķībi, apmierināts māj
        h.rightArm.rotation.set(-0.25, 0, 0.75);
        h.leftArm.rotation.set(-0.25, 0, -0.75);
        h.head.rotation.z = 0.22 * Math.sin(Math.min(1, k * 2) * Math.PI * 0.5);
        h.head.rotation.x = -0.1 + 0.08 * Math.sin(now * 5) * (k > 0.5 ? 1 : 0);
        if (this.pt <= dt + 1e-6) this.maybeSay(player);
        if (k >= 1) {
          h.head.rotation.z = 0;
          this.cycles++;
          this.setPhase('toBasket');
        }
        break;
      }
      case 'toBasket': {
        const done = stepTo(W, C.takeAt, C.walkSpeed, dt, this.feet);
        h.animate(dt, done ? 0 : C.walkSpeed, false, false, false, now);
        if (done) this.setPhase('take');
        break;
      }
      default:
        break;
    }
    // pilieni no tikko piespraustajām (slapjām) banknotēm
    for (const s of this.slots) {
      if (!s.used) continue;
      const fresh = this.pegged - s.stamp < 4;
      s.drip.visible = fresh;
      if (!fresh) continue;
      const p = (now * 0.9 + s.phase) % 1;
      s.drip.position.y = -BANKNOTE.h - 0.01 - p * (C.lineY - BANKNOTE.h);
    }
  }

  maybeSay(player) {
    const C = this.cfg;
    this.cyclesSinceLine++;
    const hear = Math.abs(player.feet - this.feet) < 1.2 && Math.hypot(player.x - this.w.x, player.z - this.w.z) <= C.hearRadius;
    if (!hear || this.sinceLine < C.minGap || this.cyclesSinceLine < C.everyCycles) return false;
    this.say();
    return true;
  }

  say() {
    const C = this.cfg;
    const text = this.t(C.lineKey);
    if (this.npcs && this.bubble) this.npcs.say(this.bubble, text, C.lineSeconds, this.t(C.nameKey));
    this.sinceLine = 0;
    this.cyclesSinceLine = 0;
    this.lines.push({ key: C.lineKey, text, at: +this.time.toFixed(2) });
    if (this.lines.length > 20) this.lines.shift();
  }

  snapshot() {
    if (this.disabled) return { disabled: true };
    return {
      phase: this.phase, cycles: this.cycles, pegged: this.pegged, replaced: this.replaced,
      onLine: this.slots.filter((s) => s.used).length, inHand: this.inHand.visible, visible: this.root.visible,
      worker: { x: +this.w.x.toFixed(2), z: +this.w.z.toFixed(2) }, lines: this.lines.slice(), sinceLine: +this.sinceLine.toFixed(1),
    };
  }
}

// ================================================================ QA
export class QaTabletScene {
  constructor({ scene, npcs = null, physics = null, look, t = (k) => k, cfg = QA_TABLET }) {
    this.cfg = cfg;
    this.t = t;
    this.npcs = npcs;
    this.feet = cfg.feet;
    const h = new Humanoid(look);
    h.root.name = 'v26-qa-tablet';
    h.root.userData.noBatch = true;
    this.homeYaw = yawTo(cfg.at.x, cfg.at.z, cfg.faceTo.x, cfg.faceTo.z);
    h.root.position.set(cfg.at.x, this.feet, cfg.at.z);
    h.root.rotation.y = this.homeYaw;
    scene.add(h.root);
    this.h = h;
    const tab = new THREE.Group();
    tab.name = 'v26-tablet';
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.016, 0.22), lam(0xaab4bd));
    tab.add(body);
    const scr = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.004, 0.19), lam(0x85c1e9, { emissive: 0x2e6a99 }));
    scr.position.y = 0.008;
    tab.add(scr);
    // planšete krūšu augstumā rokās, ekrāns pret seju
    tab.position.set(0, 0.04, -0.17);
    tab.rotation.x = -1.05;
    h.handAnchor.add(tab);
    this.tablet = tab;
    this.logic = new DoorwayQuestions(cfg, { t });
    this.attn = 0; // 0 – skatās planšetē, 1 – skatās uz spēlētāju
    this.attnT = 0; // s, cik ilgi vēl skatās uz spēlētāju
    this.time = 0;
    this.log = [];
    this.bubble = npcs ? npcs.addStatic({ id: 'QA-TABLET', x: cfg.at.x, z: cfg.at.z, feet: this.feet, bubbleY: 1.95 }) : null;
    if (physics) physics.dynamic.push({ x0: cfg.at.x - 0.28, x1: cfg.at.x + 0.28, z0: cfg.at.z - 0.28, z1: cfg.at.z + 0.28, y0: this.feet, y1: this.feet + 1.8, kind: 'npc', id: 'QA-TABLET', active: true });
  }

  inside(player) {
    return Math.abs(player.feet - this.feet) < 0.6 && inRect(this.cfg.room, player.x, player.z, this.cfg.inset);
  }

  update(dt, now, player) {
    this.time = now;
    const C = this.cfg;
    const ev = this.logic.update(dt, this.inside(player));
    if (ev?.look) { this.attnT = Math.max(this.attnT, C.delay + 1.0); this.log.push({ ev: 'look', at: +now.toFixed(2) }); }
    if (ev?.key) {
      if (this.npcs && this.bubble) this.npcs.say(this.bubble, ev.text, ev.secs, this.t(C.nameKey));
      this.attnT = ev.secs + 0.6;
      this.log.push({ ev: 'ask', key: ev.key, text: ev.text, at: +now.toFixed(2), secs: +ev.secs.toFixed(2) });
      if (this.log.length > 30) this.log.shift();
    }
    if (this.attnT > 0) this.attnT -= dt;
    if (this.bubble) this.bubble.visible = Math.abs(player.feet - this.feet) < 1.2 && Math.hypot(player.x - C.at.x, player.z - C.at.z) < C.bubbleDist;
    const far = Math.hypot(player.x - C.at.x, player.z - C.at.z) > 30 || Math.abs(player.feet - this.feet) > 3;
    if (far) return;
    const h = this.h;
    h.animate(dt, 0, false, false, false, now);
    this.attn = smooth(this.attn, this.attnT > 0 ? 1 : 0, dt, 5);
    const a = this.attn;
    const wantYaw = this.attnT > 0 ? yawTo(C.at.x, C.at.z, player.x, player.z) : this.homeYaw;
    h.root.rotation.y = turn(h.root.rotation.y, wantYaw, dt, 4);
    h.head.rotation.x = 0.5 * (1 - a) - 0.05 * a;
    // tur planšeti abās rokās; ja nerunā – ar labo roku „klikšķina”
    h.leftArm.rotation.set(-1.2 + 0.25 * a, 0, 0.34);
    h.rightArm.rotation.set(-1.2 + 0.25 * a + (1 - a) * 0.07 * Math.max(0, Math.sin(now * 6)), 0, -0.34);
    this.tablet.rotation.x = -1.05 + 0.3 * a;
    this.tablet.position.y = 0.04 - 0.06 * a;
  }

  snapshot() {
    return { ...this.logic.snapshot(), attention: +this.attn.toFixed(2), log: this.log.slice() };
  }
}

// ================================================================ Mechanics room 14
export class MechRushScene {
  constructor({ scene, layout, npcs = null, t = (k) => k, rand = Math.random, cfg = MECH_RUSH }) {
    this.cfg = cfg;
    this.t = t;
    this.npcs = npcs;
    this.feet = layout.levels.y[cfg.level];
    this.sched = new RushScheduler(cfg, { rand });
    this.center = { x: (cfg.room.x[0] + cfg.room.x[1]) / 2, z: (cfg.room.z[0] + cfg.room.z[1]) / 2 };
    this.log = [];
    this.time = 0;
    this.root = new THREE.Group();
    this.root.name = 'v26-mech-rush';
    this.root.userData.noBatch = true;
    scene.add(this.root);
    const v = new THREE.Vector3();
    const paperMat = lam(0xffffff);
    this.runners = layout.equipment.filter((e) => e.rusher && e.seated && e.level === cfg.level).map((e) => {
      const seated = scene.getObjectByName(`seated-${e.id}`);
      if (seated) seated.getWorldPosition(v); else v.set(e.x, 0, e.z);
      const a = (e.rot || 0) * Math.PI / 180;
      const out = { x: Math.sin(a), z: Math.cos(a) }; // galda +v pasaulē (krēsla puse)
      const seat = { x: v.x, z: v.z };
      const stand = { x: seat.x + out.x * 0.4, z: seat.z + out.z * 0.4 };
      const h = new Humanoid(e.seated);
      h.root.name = `v26-rusher-${e.id}`;
      h.root.visible = false;
      this.root.add(h.root);
      const paper = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.003, 0.29), paperMat);
      paper.position.set(0, -0.05, 0.08);
      paper.rotation.x = 0.9;
      h.rightHand.add(paper);
      const r = { id: e.id, seated, seat, stand, h, x: seat.x, z: seat.z, state: 'seated', t: 0, faceSeat: Math.atan2(-out.x, -out.z), laps: 0 };
      r.bubble = npcs ? npcs.addStatic({ id: `RUSH-${e.id}`, x: seat.x, z: seat.z, feet: this.feet, bubbleY: 1.95 }) : null;
      return r;
    });
  }

  start(r, key) {
    r.state = 'stand';
    r.t = 0;
    r.route = rushRoute(r.stand, this.cfg.loop, this.cfg.laps);
    if (r.seated) r.seated.visible = false;
    r.h.root.visible = true;
    r.h.sit(0.48);
    r.h.root.position.set(r.seat.x, this.feet, r.seat.z);
    r.h.root.rotation.y = r.faceSeat;
    r.x = r.seat.x;
    r.z = r.seat.z;
    const text = this.t(key);
    if (this.npcs && r.bubble) this.npcs.say(r.bubble, text, this.cfg.lineSeconds, this.t(this.cfg.nameKey));
    this.log.push({ id: r.id, key, text, at: +this.time.toFixed(2) });
    if (this.log.length > 40) this.log.shift();
  }

  update(dt, now, player) {
    this.time = now;
    const C = this.cfg;
    const sameLevel = Math.abs(player.feet - this.feet) < 1.2;
    const near = sameLevel && Math.hypot(player.x - this.center.x, player.z - this.center.z) < C.nearDist;
    const free = this.runners.filter((r) => r.state === 'seated').map((r) => r.id);
    const ev = this.sched.update(dt, near, free);
    if (ev) this.start(this.runners.find((r) => r.id === ev.id), ev.key);
    for (const r of this.runners) {
      if (r.bubble) { r.bubble.x = r.x; r.bubble.z = r.z; r.bubble.visible = sameLevel && Math.hypot(player.x - r.x, player.z - r.z) < C.nearDist + 4; }
      if (r.state === 'seated') continue;
      r.t += dt;
      const h = r.h;
      if (r.state === 'stand') {
        const k = ease(r.t / C.standSeconds);
        r.x = r.seat.x + (r.stand.x - r.seat.x) * k;
        r.z = r.seat.z + (r.stand.z - r.seat.z) * k;
        h.root.position.set(r.x, this.feet, r.z);
        h.body.position.y = (0.48 - 0.84) * (1 - k);
        h.leftLeg.rotation.x = -1.35 * (1 - k);
        h.rightLeg.rotation.x = -1.3 * (1 - k);
        h.torso.rotation.x = 0.3 * Math.sin(k * Math.PI);
        if (r.t >= C.standSeconds) { r.state = 'run'; r.t = 0; }
      } else if (r.state === 'run') {
        const tgt = r.route[0];
        if (stepTo(r, tgt, C.runSpeed, dt, this.feet)) r.route.shift();
        h.animate(dt, r.route.length ? C.runSpeed : 0, false, false, false, now);
        // papīrs labajā rokā, kreisā žestikulē
        h.rightArm.rotation.x = -0.9 + 0.15 * Math.sin(now * 9);
        h.leftArm.rotation.z = -0.25 - 0.25 * Math.max(0, Math.sin(now * 4));
        h.head.rotation.y = 0.35 * Math.sin(now * 2.3);
        if (!r.route.length) { r.state = 'sit'; r.t = 0; r.laps++; h.head.rotation.y = 0; }
      } else if (r.state === 'sit') {
        const k = ease(r.t / C.sitSeconds);
        r.x = r.stand.x + (r.seat.x - r.stand.x) * k;
        r.z = r.stand.z + (r.seat.z - r.stand.z) * k;
        h.root.position.set(r.x, this.feet, r.z);
        h.root.rotation.y = turn(h.root.rotation.y, r.faceSeat, dt, 14);
        h.body.position.y = (0.48 - 0.84) * k;
        h.leftLeg.rotation.x = -1.35 * k;
        h.rightLeg.rotation.x = -1.3 * k;
        if (r.t >= C.sitSeconds) {
          r.state = 'seated';
          h.root.visible = false;
          if (r.seated) r.seated.visible = true;
        }
      }
    }
  }

  snapshot() {
    return {
      runners: this.runners.map((r) => ({ id: r.id, state: r.state, x: +r.x.toFixed(2), z: +r.z.toFixed(2), laps: r.laps, hasSeated: !!r.seated, seatedVisible: r.seated ? r.seated.visible : null })),
      bursts: this.sched.bursts, timer: +this.sched.timer.toFixed(1), queue: [...this.sched.queue], log: this.log.slice(),
    };
  }
}

// ================================================================ ēdnīca
export class CanteenMeal {
  /**
   * @param o.hero    spēlētāja Humanoid (šķīvis – hero.handAnchor)
   * @param o.flash   (key, params, secs) – HUD ziņa (lokalizēta)
   */
  constructor({ hero, flash = () => {}, cfg = CANTEEN_MEAL }) {
    this.cfg = cfg;
    this.flash = flash;
    this.flow = new MealFlow(cfg);
    this.beeps = 0;
    const plate = new THREE.Group();
    plate.name = 'v26-plate';
    const white = lam(0xf7f9fa);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.018, 24), white);
    plate.add(base);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.008, 6, 24), white);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.01;
    plate.add(rim);
    const food = new THREE.Group();
    food.name = 'v26-food';
    const schnitzel = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.018, 0.08), lam(0xb9772f));
    schnitzel.position.set(-0.035, 0.02, -0.02);
    schnitzel.rotation.y = 0.3;
    food.add(schnitzel);
    const lemon = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.015, 0.02), lam(0xf4d03f));
    lemon.position.set(-0.07, 0.033, -0.04);
    food.add(lemon);
    for (const [x, z] of [[0.05, -0.04], [0.075, 0.0], [0.04, 0.01]]) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), lam(0xe9c46a));
      p.position.set(x, 0.025, z);
      food.add(p);
    }
    for (const [x, z, c] of [[-0.02, 0.06, 0x27ae60], [0.01, 0.07, 0x2ecc71], [-0.05, 0.05, 0xc0392b]]) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.02, 0.03), lam(c));
      s.position.set(x, 0.02, z);
      s.rotation.y = x * 20;
      food.add(s);
    }
    food.visible = false;
    plate.add(food);
    const receipt = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.002, 0.09), lam(0xffffff, { emissive: 0x222222 }));
    receipt.name = 'v26-receipt';
    receipt.position.set(0.1, 0.012, 0.05);
    receipt.rotation.y = -0.4;
    receipt.visible = false;
    plate.add(receipt);
    plate.position.set(0, -0.2, -0.04);
    plate.visible = false;
    if (hero?.handAnchor) hero.handAnchor.add(plate);
    this.plate = plate;
    this.food = food;
    this.receipt = receipt;
  }

  get holding() {
    return this.flow.holding;
  }

  update(dt) {
    this.flow.update(dt);
  }

  /** Uzvedne un darbība šajā vietā: { key, act } (act – null, ja tikai padoms) vai null. */
  interaction(st, busy = false) {
    if (Math.abs(st.feet - this.cfg.feet) > 0.6) return null;
    const a = this.flow.available(st.x, st.z, busy);
    if (!a) return null;
    return { key: a.key, act: a.action ? () => this.act(a.action) : null, action: a.action };
  }

  act(action) {
    const msg = this.flow.act(action);
    if (!msg) return false;
    this.sync();
    if (action === 'pay') this.beep();
    this.flash(msg, null, action === 'pay' ? 3.5 : 2.5);
    return true;
  }

  sync() {
    const s = this.flow.state;
    this.plate.visible = s !== 'none';
    this.food.visible = s === 'served' || s === 'paid';
    this.receipt.visible = s === 'paid';
  }

  /** Īss divkāršs kases pīkstiens (Web Audio – sintezēts, bez skaņas failiem). */
  beep() {
    this.beeps++;
    try {
      // v28: kopīgais AudioContext un skaļuma iestatījums (sound.js)
      const ctx = audio();
      if (!ctx) return;
      const B = { ...this.cfg.beep, volume: this.cfg.beep.volume * volume() };
      let t0 = ctx.currentTime + 0.02;
      for (let i = 0; i < B.count; i++) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'square';
        o.frequency.value = B.freq;
        g.gain.setValueAtTime(0, t0);
        g.gain.linearRampToValueAtTime(B.volume, t0 + 0.01);
        g.gain.setValueAtTime(B.volume, t0 + B.secs - 0.02);
        g.gain.linearRampToValueAtTime(0, t0 + B.secs);
        o.connect(g).connect(ctx.destination);
        o.start(t0);
        o.stop(t0 + B.secs + 0.02);
        t0 += B.secs + B.gap;
      }
    } catch { /* bez skaņas – nekas */ }
  }

  snapshot() {
    return { ...this.flow.snapshot(), beeps: this.beeps, plateVisible: this.plate.visible, foodVisible: this.food.visible, receiptVisible: this.receipt.visible };
  }
}
