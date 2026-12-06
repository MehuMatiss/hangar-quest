// v24: minikvests „8 Visitors, 0 Brakes” (devējs – Mary no HR). Dati un vietas – src/config/miniquests.js,
// teksti – valodu failos (miniquest.schoolVisit.*, dlg.mary.*, dlg.amy.*, dlg.kid.*).
//
// Fāzes: available → lead (grupa pie caurlaižu punkta, pāri sadevušies rokās seko spēlētājam) → chase (ieejot galvenajā
// zālē bērni izklīst; Amy noķer pirmo un uzrauga gaidīšanas zonu; spēlētājs nes ≤ 2 bērnus, „Set down” zonā) →
// escort (visi 8 – pāri no jauna, atpakaļ uz caurlaižu punktu) → report (saruna ar Mary) → done.
// Bērni skrien ar spēlētāja fiziku (Physics.step – sienas, iekārtas, lidmašīnas), tikai pa zāles grīdu skrējiena zonā;
// iesprūdušu / izkritušu bērnu pārceļ uz tuvāko no sākuma punkta sasniedzamo vietu.
// Saglabājas tikai „pabeigts”; pārlādējot lapu minikvesta vidū, tas atkal ir pieejams no sākuma pie Mary.
import * as THREE from 'three';
import { Humanoid } from '../render/character.js';
import { makeTextPlane } from '../render/common.js';
import { PLAYER } from '../world/physics.js';
import { SCHOOL_VISIT, KID_LOOKS } from '../config/miniquests.js';

const C = SCHOOL_VISIT;
const Q = 'miniquest.schoolVisit';
const rnd = (a, b, r = Math.random) => a + (b - a) * r();
const yawRad = (deg) => ((deg || 0) * Math.PI) / 180;
const fwdOf = (yaw) => ({ x: -Math.sin(yaw), z: -Math.cos(yaw) });
const yawOfDir = (dx, dz) => Math.atan2(-dx, -dz);
function lerpAngle(a, b, t) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
const inRect = (x, z, r, m = 0) => x > r.x[0] - m && x < r.x[1] + m && z > r.z[0] - m && z < r.z[1] + m;

/** Bez Three.js: vai punkts ir galvenās zāles grīdā (layout.hall, ar malu). */
export function inMainHall(layout, x, z, margin = 0) {
  const h = layout.hall;
  return x > h.x[0] + margin && x < h.x[1] - margin && z > h.z[0] + margin && z < h.z[1] - margin;
}

/** Bez Three.js: gaidīšanas zonas sadursmju kastes (žogs ar atvērumu austrumu pusē). */
export function penColliders(pen = C.pen, th = 0.08) {
  const [x0, x1] = pen.x;
  const [z0, z1] = pen.z;
  const box = (ax, bx, az, bz) => ({ x0: ax, x1: bx, z0: az, z1: bz, y0: 0, y1: pen.h, kind: 'pen', id: 'MQ-PEN', active: false });
  return [
    box(x0 - th / 2, x0 + th / 2, z0, z1), // W
    box(x0, x1, z0 - th / 2, z0 + th / 2), // N
    box(x0, x1, z1 - th / 2, z1 + th / 2), // S
    box(x1 - th / 2, x1 + th / 2, z0, pen.gap.z[0]), // E (ziemeļu daļa)
    box(x1 - th / 2, x1 + th / 2, pen.gap.z[1], z1), // E (dienvidu daļa)
  ];
}

export class SchoolVisit {
  /**
   * o: { scene, physics, layout, npcs, Y, t, sayKey, flash, dialog, player, reachNodes, teleportPlayer, onChange, rand }
   */
  constructor(o) {
    Object.assign(this, o);
    this.rand = o.rand || Math.random;
    this.phase = 'available';
    this.completed = false;
    this.kids = [];
    this.trail = [];
    this.cand = null;
    this.amyState = 'off';
    this.escortT = -1;
    this.hideT = -1;
    this.sigN = 0;
    this.buildPen();
    this.buildKids();
  }

  // ------------------------------------------------------------------ modeļi
  buildPen() {
    const P = C.pen;
    const g = new THREE.Group();
    g.name = 'mq-pen';
    const steel = new THREE.MeshStandardMaterial({ color: 0xd5dbe0, roughness: 0.45, metalness: 0.4 });
    const mesh = new THREE.MeshStandardMaterial({ color: 0xb8c4ce, roughness: 0.6, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false });
    const mat = new THREE.MeshStandardMaterial({ color: 0x2e7d5b, roughness: 0.95 });
    const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
    const w = P.x[1] - P.x[0];
    const d = P.z[1] - P.z[0];
    const cx = (P.x[0] + P.x[1]) / 2;
    const cz = (P.z[0] + P.z[1]) / 2;
    add(new THREE.BoxGeometry(w - 0.1, 0.02, d - 0.1), mat, cx, 0.012, cz); // tīrs gumijas paklājs
    const H = P.h;
    const segs = [
      [[P.x[0], P.z[0]], [P.x[0], P.z[1]]],
      [[P.x[0], P.z[0]], [P.x[1], P.z[0]]],
      [[P.x[0], P.z[1]], [P.x[1], P.z[1]]],
      [[P.x[1], P.z[0]], [P.x[1], P.gap.z[0]]],
      [[P.x[1], P.gap.z[1]], [P.x[1], P.z[1]]],
    ];
    for (const [[ax, az], [bx, bz]] of segs) {
      const len = Math.hypot(bx - ax, bz - az);
      const n = Math.max(1, Math.round(len / 1.0));
      for (let i = 0; i <= n; i++) add(new THREE.CylinderGeometry(0.025, 0.025, H, 8), steel, ax + ((bx - ax) * i) / n, H / 2, az + ((bz - az) * i) / n);
      const along = Math.abs(bx - ax) > 0.01;
      for (const y of [H, H * 0.5]) add(along ? new THREE.BoxGeometry(len, 0.035, 0.035) : new THREE.BoxGeometry(0.035, 0.035, len), steel, (ax + bx) / 2, y, (az + bz) / 2);
      add(along ? new THREE.BoxGeometry(len, H * 0.85, 0.01) : new THREE.BoxGeometry(0.01, H * 0.85, len), mesh, (ax + bx) / 2, H * 0.5, (az + bz) / 2);
    }
    // uzraksts uz žoga (fiksēts angliski – kā īsta zīme, sk. propsV18 uzrakstus)
    const sign = makeTextPlane(['VISITOR WAITING AREA', 'Please stay inside'], { width: 1.5, aspect: 3, color: '#1b1b1b', bg: '#ffb300' });
    sign.position.set(P.x[1] + 0.03, H * 0.72, (P.z[0] + P.gap.z[0]) / 2);
    sign.rotation.y = Math.PI / 2;
    g.add(sign);
    g.visible = false;
    this.scene.add(g);
    this.pen = g;
    this.penEntries = penColliders();
    this.physics.dynamic.push(...this.penEntries);
  }

  showPen(on) {
    this.pen.visible = on;
    for (const e of this.penEntries) e.active = on;
  }

  buildKids() {
    const vestLabel = () => makeTextPlane(['VISITOR'], { width: 0.44, aspect: 3.2, color: '#ffffff', bg: '#ff6a00' });
    for (let i = 0; i < C.kids; i++) {
      const h = new Humanoid(KID_LOOKS[i]);
      h.root.name = `mq-kid-${i + 1}`;
      // uzraksts VISITOR uz vestes priekšas un muguras (veste: torso y 0,36, biezums (D + 0,06) / 2 = 0,18)
      for (const s of [1, -1]) {
        const l = vestLabel();
        l.position.set(0, 0.37, s * 0.186);
        if (s < 0) l.rotation.y = Math.PI;
        l.name = 'visitor-label';
        h.torso.add(l);
      }
      h.root.visible = false;
      this.scene.add(h.root);
      const bubble = this.npcs.addStatic({ id: `kid${i + 1}`, x: 0, z: 0, feet: -100, bubbleY: 1.35, kid: true });
      this.kids.push({
        i, pair: i >> 1, side: i % 2 ? 1 : -1, h, bubble,
        s: { x: 0, z: 0, feet: 0, vy: 0, grounded: true, height: PLAYER.height },
        yaw: 0, mode: 'off', t: 0, dur: 0, speed: 0, dir: { x: 0, z: 0 }, target: null, reunited: false, slot: -1, carrySide: 0, lastX: 0, lastZ: 0, stuckT: 0, checkT: 0,
      });
    }
    // rokās sadevušies pāri – savienojums starp iekšējām plaukstām
    const skin = new THREE.MeshStandardMaterial({ color: 0xe0b48f, roughness: 0.7 });
    this.links = Array.from({ length: C.kids / 2 }, () => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), skin);
      m.visible = false;
      this.scene.add(m);
      return m;
    });
  }

  setKidVisible(k, on) {
    k.h.root.visible = on;
    if (!on) k.bubble.feet = -100;
  }

  // ------------------------------------------------------------------ stāvoklis
  get active() {
    return !['available', 'done'].includes(this.phase);
  }

  reunited() {
    return this.kids.filter((k) => k.reunited).length;
  }

  carried() {
    return this.kids.filter((k) => k.mode === 'carried');
  }

  carrying() {
    return this.carried().length;
  }

  headcount() {
    return this.kids.filter((k) => k.mode === 'line').length;
  }

  free() {
    return this.kids.filter((k) => ['sprint', 'tumble', 'sit', 'getup'].includes(k.mode));
  }

  setPhase(p) {
    this.phase = p;
    this.sigN++;
    this.onChange?.(p);
  }

  /** HUD / renderQuest izmaiņu paraksts. */
  sig() {
    return `${this.phase}|${this.carrying()}|${this.reunited()}|${this.amyState}|${this.headcount()}|${this.sigN}`;
  }

  serialize() {
    return { completed: this.completed ? ['schoolVisit'] : [] };
  }

  restore(s) {
    if (s?.completed?.includes('schoolVisit')) {
      this.completed = true;
      this.phase = 'done';
    }
  }

  // ------------------------------------------------------------------ sarunas
  /** Saruna ar tēlu; true – minikvests to apstrādāja. */
  talk(npc) {
    const id = npc.id;
    if (id === C.giverId || id === 'HR-MARY') return this.talkHr(npc);
    if (id === 'mary' && this.active) {
      if (this.phase === 'report') {
        this.dialog.open({
          npc: 'mary',
          lines: ['dlg.mary.end1'],
          choices: [
            { say: 'dlg.mary.q.end', reply: ['dlg.mary.a.end'], end: true },
          ],
        }, () => this.finish());
        return true;
      }
      this.sayKey('mary', this.phase === 'lead' ? 'dlg.mary.lead' : this.phase === 'chase' ? 'dlg.mary.chase' : 'dlg.mary.escort', 5, true);
      return true;
    }
    if (id === 'amy' && this.active) {
      this.sayKey('amy', this.phase === 'chase' ? 'dlg.amy.busy' : 'dlg.amy.bye', 5, true);
      return true;
    }
    return false;
  }

  talkHr(npc) {
    if (this.dialog.isOpen()) return true;
    if (this.phase === 'done') {
      this.dialog.open({ npc: npc.id, lines: ['dlg.mary.after'] });
      return true;
    }
    if (this.active) return true; // Mary ir pie caurlaižu punkta (galds tukšs)
    this.dialog.open({
      npc: npc.id,
      lines: ['dlg.mary.offer1'],
      choices: [
        { say: 'dlg.mary.q.sure', reply: ['dlg.mary.a.sure'], fn: () => this.accept() },
        { say: 'dlg.mary.q.later', reply: ['dlg.mary.a.later'], end: true },
      ],
    });
    return true;
  }

  // ------------------------------------------------------------------ fāzes
  accept() {
    if (this.active || this.completed) return;
    const G = C.gate;
    this.teleportPlayer(G.player.x, G.player.z, yawRad(G.player.yawDeg));
    const mary = this.npcs.byId('mary');
    this.npcs.show(mary, true);
    this.npcs.teleport(mary, G.mary.x, G.mary.z, 0, G.mary.yawDeg);
    this.hideDeskMary?.(true);
    // pēdas: taisna rinda no spēlētāja uz austrumiem (bērni stāv pāros aiz viņa)
    const p = this.player;
    this.trail = [];
    for (let d = 14; d >= 0; d -= 0.25) this.trail.push({ x: p.x + G.lineDir.x * d, z: p.z + G.lineDir.z * d, feet: 0 });
    for (const k of this.kids) {
      Object.assign(k, { mode: 'line', reunited: false, slot: -1, carrySide: 0 });
      const q = this.linePos(k);
      Object.assign(k.s, { x: q.x, z: q.z, feet: q.feet, vy: 0, grounded: true });
      k.yaw = yawOfDir(q.dx, q.dz);
      this.setKidVisible(k, true);
      this.resetPose(k);
    }
    this.amyState = 'off';
    this.cand = null;
    this.setPhase('lead');
    this.flash(`${Q}.msg.arrived`, null, 5);
    this.sayKey('mary', 'dlg.mary.gate', 6, true);
    // sasniedzamās vietas skrējienam aprēķina jau tagad (BFS ~0,5 s – kamēr spēlētājs tikko „ieradies”)
    setTimeout(() => this.prepareCandidates(), 50);
  }

  startChase() {
    this.setPhase('chase');
    this.showPen(true);
    this.prepareCandidates();
    this.links.forEach((m) => { m.visible = false; });
    // ja kāds vēl nav zālē (iesprūdis durvīs) – pārceļ blakus spēlētājam
    const p = this.player;
    const n = this.kids.length;
    this.kids.forEach((k, idx) => {
      // v29: arī tie, kas stāv pie pašas sienas (ārpus skrējiena malas) – uz tuvāko skrējiena vietu (≤ ~1 m), citādi no
      // turienes nav brīvas taisnes un pirmais (garais) skrējiens nesanāk
      if (!inMainHall(this.layout, k.s.x, k.s.z, 0.3) || !inMainHall(this.layout, k.s.x, k.s.z, C.hallMargin + 0.1)) {
        const spot = (inMainHall(this.layout, k.s.x, k.s.z, 0.3) && this.nearestCand(k.s.x, k.s.z)) || this.nearestCand(p.x, p.z) || { x: p.x, z: p.z };
        Object.assign(k.s, { x: spot.x, z: spot.z, feet: 0 });
      }
      // pirmais skrējiens – katrs savā virzienā; bērns 1 – uz ziemeļiem (pret Amy). v29: pārējiem – garāks pirmais
      // skrējiens (profila first / firstRange), katram cits ilgums – kūleņi nesakrīt
      const a = (idx / n) * Math.PI * 2 + rnd(-0.25, 0.25, this.rand);
      const dir = idx === 0 ? this.dirTo(k, C.pen.exit) : { x: Math.cos(a), z: Math.sin(a) };
      k.stats = { firstTumbleT: null, firstRun: 0, dist: 0, sprints: 0, tumbles: 0, turns: 0 };
      k.chaseT = 0;
      this.startSprint(k, dir, true);
    });
    this.kids[0].reserved = true; // pirmo noķer Amy
    this.sayKids(true);
    this.flash(`${Q}.msg.chase`, null, 6);
    // Amy – gaidīšanas zonas atvērumā
    const amy = this.npcs.byId('amy');
    this.npcs.show(amy, true);
    this.npcs.teleport(amy, C.pen.amy.x, C.pen.amy.z, 0, C.pen.amy.yawDeg);
    amy.speedMul = 2.6;
    this.amyState = 'wait';
  }

  sayKids(first = false) {
    this.kids.forEach((k, i) => {
      const key = first && i === 0 ? 'dlg.kid.bigWing' : `dlg.kid.yell${(i % 4) + 1}`;
      this.npcs.say(k.bubble, this.t(key), i === 0 ? 5.5 : 3, this.t(`${Q}.child`));
    });
  }

  startEscort() {
    this.setPhase('escort');
    const P = C.pen;
    // pēdas: no zonas iekšpuses caur atvērumu līdz spēlētājam
    const p = this.player;
    this.trail = [];
    const zc = (P.gap.z[0] + P.gap.z[1]) / 2;
    for (let x = P.x[0] + 0.4; x <= P.x[1] + 0.2; x += 0.25) this.trail.push({ x, z: zc, feet: 0 });
    this.trail.push({ x: p.x, z: p.z, feet: p.feet });
    for (const k of this.kids) {
      k.mode = 'line';
      k.reserved = false;
      this.resetPose(k);
    }
    this.sayKey('amy', 'dlg.amy.allHere', 6, true);
    this.flash(`${Q}.msg.escort`, null, 5);
  }

  finish() {
    if (this.phase !== 'report') return;
    this.completed = true;
    this.setPhase('done');
    this.flash(`${Q}.complete`, null, 7);
    this.onComplete?.();
    this.hideT = 8; // grupa vēl mirkli stāv pie Mary, tad „aiziet uz autobusu”
  }

  cleanup() {
    for (const k of this.kids) { k.mode = 'off'; this.setKidVisible(k, false); }
    this.links.forEach((m) => { m.visible = false; });
    for (const id of ['mary', 'amy']) {
      const n = this.npcs.byId(id);
      if (n) { n.carry = false; this.npcs.stop(n); this.npcs.show(n, false); }
    }
    this.showPen(false);
    this.hideDeskMary?.(false);
    this.amyState = 'off';
  }

  // ------------------------------------------------------------------ spēlētāja darbības
  /** Uzvedne un darbība (E). null – nekas. */
  interaction(p) {
    if (this.phase !== 'chase') return null;
    const n = this.carrying();
    const D = C.pen.dropAt;
    if (n > 0 && Math.hypot(p.x - D.x, p.z - D.z) <= D.r && Math.abs(p.feet) < 0.6) {
      return { key: `${Q}.prompt.setDown`, params: { n }, act: () => this.setDown() };
    }
    if (n >= C.carryMax) return null;
    let best = null;
    for (const k of this.free()) {
      if (k.reserved) continue;
      const d = Math.hypot(k.s.x - p.x, k.s.z - p.z);
      if (d <= C.catchReach && Math.abs(k.s.feet - p.feet) < 0.8 && (!best || d < best.d)) best = { k, d };
    }
    if (!best) return null;
    return { key: `${Q}.prompt.catch`, params: { n: n + 1, max: C.carryMax }, act: () => this.catchKid(best.k) };
  }

  catchKid(k) {
    if (this.carrying() >= C.carryMax || !this.free().includes(k) || k.reserved) return false;
    const used = new Set(this.carried().map((q) => q.carrySide));
    k.carrySide = used.has(1) ? -1 : 1;
    k.mode = 'carried';
    this.resetPose(k);
    this.npcs.say(k.bubble, this.t(`dlg.kid.caught${(k.i % 3) + 1}`), 2.5, this.t(`${Q}.child`));
    this.sigN++;
    return true;
  }

  setDown() {
    const list = this.carried();
    if (!list.length) return 0;
    for (const k of list) this.toPen(k);
    this.flash(`${Q}.msg.setDown`, { n: list.length, r: this.reunited(), total: C.kids }, 4);
    if (this.reunited() >= C.kids) this.escortT = 1.6;
    this.sigN++;
    return list.length;
  }

  toPen(k) {
    const usedSlots = new Set(this.kids.filter((q) => q.slot >= 0).map((q) => q.slot));
    let slot = 0;
    while (usedSlots.has(slot)) slot++;
    k.slot = slot;
    k.mode = 'pen';
    k.reunited = true; // katrs bērns skaitās vienreiz
    k.reserved = false;
    k.carrySide = 0;
    const [x, z] = C.pen.slots[slot];
    Object.assign(k.s, { x, z, feet: 0, vy: 0, grounded: true });
    k.yaw = -Math.PI / 2; // seja pret atvērumu (austrumi)
    this.resetPose(k);
  }

  // ------------------------------------------------------------------ mērķi / HUD
  target() {
    const p = this.player;
    switch (this.phase) {
      case 'lead':
        return inMainHall(this.layout, p.x, p.z) ? null : { x: 61.5, z: 109.0, level: 0 };
      case 'chase': {
        const n = this.carrying();
        const free = this.free().filter((k) => !k.reserved);
        if (n >= C.carryMax || (n > 0 && !free.length)) return { x: C.pen.dropAt.x, z: C.pen.dropAt.z, level: 0 };
        let best = null;
        for (const k of free) {
          const d = Math.hypot(k.s.x - p.x, k.s.z - p.z);
          if (!best || d < best.d) best = { k, d };
        }
        if (best) return { x: best.k.s.x, z: best.k.s.z, level: 0 };
        return { x: C.pen.dropAt.x, z: C.pen.dropAt.z, level: 0 };
      }
      case 'escort':
        return { x: C.gate.finish.x, z: C.gate.finish.z, level: 0 };
      case 'report': {
        const m = this.npcs.byId('mary');
        return m ? { x: m.x, z: m.z, level: 0 } : null;
      }
      default:
        return null;
    }
  }

  /** Mērķu paneļa (HUD) rindas: [{ key, params, cls }]. */
  hud() {
    if (!this.active) return null;
    const lines = [];
    const total = C.kids;
    if (this.phase === 'lead') {
      lines.push({ key: `${Q}.obj.lead`, cls: 'active' });
      lines.push({ key: `${Q}.count.group`, params: { n: this.headcount(), total } });
    } else if (this.phase === 'chase') {
      lines.push({ key: this.amyState === 'guard' ? `${Q}.obj.bring` : `${Q}.obj.chase`, params: { max: C.carryMax }, cls: 'active' });
      lines.push({ key: `${Q}.count.chase`, params: { c: this.carrying(), max: C.carryMax, r: this.reunited(), total } });
    } else if (this.phase === 'escort') {
      lines.push({ key: `${Q}.obj.escort`, cls: 'active' });
      lines.push({ key: `${Q}.count.group`, params: { n: this.headcount(), total } });
    } else if (this.phase === 'report') {
      lines.push({ key: `${Q}.obj.report`, cls: 'active' });
      lines.push({ key: `${Q}.count.group`, params: { n: this.headcount(), total } });
    }
    return { titleKey: `${Q}.title`, lines };
  }

  // ------------------------------------------------------------------ skrējiena vietas
  prepareCandidates() {
    if (this.cand) return this.cand;
    const nodes = this.reachNodes();
    const Z = C.playZone;
    const seen = new Set();
    const out = [];
    for (let i = 0; i < nodes.x.length; i++) {
      const x = nodes.x[i];
      const z = nodes.z[i];
      if (Math.abs(nodes.feet[i]) > 0.02) continue;
      if (Math.hypot(x - Z.x, z - Z.z) > Z.r) continue;
      if (!inMainHall(this.layout, x, z, C.hallMargin)) continue;
      const key = `${Math.round(x * 2)}:${Math.round(z * 2)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (this.forbidden(x, z, 0.8)) continue;
      if (this.physics.blocked(x, z, 0, 0.55)) continue;
      out.push({ x, z });
    }
    this.cand = out;
    return out;
  }

  forbidden(x, z, m = 0) {
    if (inRect(x, z, C.pen, m)) return true;
    return C.noGo.some((r) => inRect(x, z, r, m));
  }

  nearestCand(x, z) {
    let best = null;
    let bd = Infinity;
    for (const c of this.cand || []) {
      const d = (c.x - x) ** 2 + (c.z - z) ** 2;
      if (d < bd) { bd = d; best = c; }
    }
    return best ? { ...best, d: Math.sqrt(bd) } : null;
  }

  clearLine(a, b) {
    const d = Math.hypot(b.x - a.x, b.z - a.z);
    const n = Math.max(1, Math.ceil(d / 0.4));
    for (let i = 1; i <= n; i++) {
      const x = a.x + ((b.x - a.x) * i) / n;
      const z = a.z + ((b.z - a.z) * i) / n;
      if (this.forbidden(x, z, 0.4) || !inMainHall(this.layout, x, z, C.hallMargin)) return false;
      if (this.physics.blocked(x, z, 0, PLAYER.radius + 0.05)) return false;
    }
    return true;
  }

  dirTo(k, p) {
    const dx = p.x - k.s.x;
    const dz = p.z - k.s.z;
    const l = Math.hypot(dx, dz) || 1;
    return { x: dx / l, z: dz / l };
  }

  /** v29: bērna skrējiena profils (kidProfiles[i]; null – kopējie SCHOOL_VISIT parametri). */
  profile(k) {
    return C.kidProfiles?.[k.i] || null;
  }

  /** Skrējiena mērķis: sasniedzama vieta range m attālumā (noklusēti 4,5…16), pēc iespējas norādītajā virzienā, taisns ceļš brīvs. */
  pickTarget(k, pref = null, range = [4.5, 16]) {
    const cand = this.prepareCandidates();
    if (!cand.length) return null;
    let best = null;
    for (let n = 0; n < 70; n++) {
      const c = cand[Math.floor(this.rand() * cand.length) % cand.length];
      const dx = c.x - k.s.x;
      const dz = c.z - k.s.z;
      const d = Math.hypot(dx, dz);
      if (d < range[0] || d > range[1]) continue;
      const align = pref ? (dx * pref.x + dz * pref.z) / d : this.rand();
      const score = align + this.rand() * 0.3;
      if (best && score <= best.score) continue;
      if (!this.clearLine(k.s, c)) continue;
      best = { ...c, score };
    }
    return best;
  }

  startSprint(k, pref = null, first = false) {
    const P = this.profile(k);
    const range = P ? (first ? P.firstRange : P.range) : undefined;
    // ja vēlamajā attālumā nav brīva taisna ceļa – mēģina tuvāk (zonas malā)
    let tg = this.pickTarget(k, pref, range);
    if (!tg && range) tg = this.pickTarget(k, pref, [4, range[0] + 4]);
    if (!tg && range) tg = this.pickTarget(k, null, [3, 16]);
    // v29: no šīs vietas nav brīvas taisnes (piem., stāv cieši pie ieejas malas) – uz tuvāko skrējiena vietu un vēlreiz
    if (!tg) {
      const c = this.nearestCand(k.s.x, k.s.z);
      if (c && c.d > 0.05 && c.d < 3) {
        Object.assign(k.s, { x: c.x, z: c.z, feet: 0, vy: 0, grounded: true });
        tg = this.pickTarget(k, pref, range) || this.pickTarget(k, null, [3, 16]);
      }
    }
    k.mode = 'sprint';
    k.t = 0;
    k.stuckT = 0;
    k.target = tg;
    k.speed = P ? P.speed + rnd(-0.3, 0.3, this.rand) : rnd(C.sprintSpeed[0], C.sprintSpeed[1], this.rand);
    k.dur = P ? (first ? P.first : rnd(P.sprint[0], P.sprint[1], this.rand)) : rnd(C.sprintSeconds[0], C.sprintSeconds[1], this.rand);
    k.turnT = P?.turnEvery ?? Infinity;
    if (k.stats) k.stats.sprints++;
    if (!tg) { k.noTarget = { x: +k.s.x.toFixed(2), z: +k.s.z.toFixed(2), first }; this.startTumble(k, 'noTarget'); return; }
    k.dir = this.dirTo(k, tg);
    this.resetPose(k);
  }

  /** v29: sprinta vidū – jauns mērķis (zigzags: pagrieziens 60…130° pa kreisi / labi; garais skrējiens: tajā pašā virzienā). */
  retarget(k, zig) {
    const P = this.profile(k);
    let pref = k.dir;
    if (zig) {
      const a = (this.rand() < 0.5 ? -1 : 1) * rnd(1.05, 2.27, this.rand);
      pref = { x: k.dir.x * Math.cos(a) - k.dir.z * Math.sin(a), z: k.dir.x * Math.sin(a) + k.dir.z * Math.cos(a) };
    }
    const tg = this.pickTarget(k, pref, P?.range);
    if (!tg) return false;
    k.target = tg;
    k.dir = this.dirTo(k, tg);
    if (k.stats && zig) k.stats.turns++;
    return true;
  }

  startTumble(k, why = '') {
    if (k.stats) {
      k.stats.tumbles++;
      if (k.stats.firstTumbleT == null) { k.stats.firstTumbleT = +(k.chaseT || 0).toFixed(2); k.stats.firstRun = +k.stats.dist.toFixed(1); k.stats.firstWhy = why; }
    }
    k.mode = 'tumble';
    k.t = 0;
    k.dur = C.tumbleSeconds;
  }

  /** Viens fizikas solis bērnam; ja tas aizved ārpus zāles grīdas / aizliegtā zonā – atceļ. true – izdevās pakustēties. */
  moveKid(k, vx, vz, dt) {
    const s = k.s;
    const x0 = s.x;
    const z0 = s.z;
    const f0 = s.feet;
    this.physics.step(s, vx, vz, dt, false);
    const bad = !inMainHall(this.layout, s.x, s.z, C.hallMargin * 0.5) || this.forbidden(s.x, s.z, 0.35) || Math.abs(s.feet) > 0.5 || !s.grounded;
    if (bad) {
      Object.assign(s, { x: x0, z: z0, feet: f0, vy: 0, grounded: true });
      return false;
    }
    return Math.hypot(s.x - x0, s.z - z0) > Math.hypot(vx, vz) * dt * 0.3;
  }

  /** Iesprūdis / izkritis / ārpus sasniedzamās zonas – uz tuvāko sasniedzamo vietu. */
  recover(k, force = false) {
    const s = k.s;
    const near = this.nearestCand(s.x, s.z);
    const bad = force || !near || near.d > 1.6 || s.feet < -0.4 || Math.abs(s.feet) > 0.6 || !inMainHall(this.layout, s.x, s.z) || this.forbidden(s.x, s.z) ||
      this.physics.blocked(s.x, s.z, Math.max(0, s.feet), PLAYER.radius, PLAYER.height);
    if (!bad || !near) return false;
    Object.assign(s, { x: near.x, z: near.z, feet: 0, vy: 0, grounded: true });
    k.recovered = (k.recovered || 0) + 1;
    return true;
  }

  // ------------------------------------------------------------------ pēdas un pāri
  trailPush(p) {
    const last = this.trail[this.trail.length - 1];
    if (last && Math.hypot(last.x - p.x, last.z - p.z) < 0.15 && Math.abs(last.feet - p.feet) < 0.2) return;
    this.trail.push({ x: p.x, z: p.z, feet: p.feet });
    if (this.trail.length > 700) this.trail.splice(0, this.trail.length - 700);
  }

  /** Punkts dist m aiz spēlētāja pa viņa pēdām + virziens (uz spēlētāju). */
  pointBehind(dist) {
    const p = this.player;
    let cur = { x: p.x, z: p.z, feet: p.feet };
    let left = dist;
    let dir = { x: 0, z: -1 };
    for (let i = this.trail.length - 1; i >= 0; i--) {
      const q = this.trail[i];
      const d = Math.hypot(cur.x - q.x, cur.z - q.z);
      if (d > 1e-4) dir = { x: (cur.x - q.x) / d, z: (cur.z - q.z) / d };
      if (d >= left) {
        const u = left / d;
        return { x: cur.x + (q.x - cur.x) * u, z: cur.z + (q.z - cur.z) * u, feet: q.feet, dx: dir.x, dz: dir.z };
      }
      left -= d;
      cur = q;
    }
    return { x: cur.x, z: cur.z, feet: cur.feet, dx: dir.x, dz: dir.z };
  }

  linePos(k) {
    const q = this.pointBehind(C.firstGap + k.pair * C.pairGap);
    // pāra biedri blakus (pa labi / pa kreisi no kustības virziena)
    const rx = -q.dz;
    const rz = q.dx;
    return { x: q.x + rx * k.side * 0.27, z: q.z + rz * k.side * 0.27, feet: q.feet, dx: q.dx, dz: q.dz };
  }

  // ------------------------------------------------------------------ cikls
  update(dt, now) {
    if (this.hideT > 0) {
      this.hideT -= dt;
      if (this.hideT <= 0) this.cleanup();
    }
    if (!this.active && this.hideT <= 0) return;
    const p = this.player;
    if (this.phase === 'lead' || this.phase === 'escort' || this.phase === 'report') this.trailPush(p);

    // fāžu pārejas
    if (this.phase === 'lead' && inMainHall(this.layout, p.x, p.z, 0.3) && Math.abs(p.feet) < 0.6) {
      this.inHallT = (this.inHallT || 0) + dt;
      const allIn = this.kids.every((k) => inMainHall(this.layout, k.s.x, k.s.z, 0.3));
      if (allIn || this.inHallT > 4) this.startChase();
    } else if (this.phase === 'lead') this.inHallT = 0;
    if (this.phase === 'escort') {
      const F = C.gate.finish;
      const near = Math.hypot(p.x - F.x, p.z - F.z) <= F.r;
      const together = this.kids.every((k) => Math.hypot(k.s.x - p.x, k.s.z - p.z) < 10);
      if (near && together) {
        this.setPhase('report');
        this.sayKey('mary', 'dlg.mary.back', 5, true);
      }
    }
    if (this.escortT > 0) {
      this.escortT -= dt;
      if (this.escortT <= 0 && this.phase === 'chase') this.startEscort();
    }
    this.updateAmy(dt);

    for (const k of this.kids) this.updateKid(k, dt, now);
    this.updateLinks();
  }

  updateAmy() {
    if (this.phase !== 'chase') return;
    const amy = this.npcs.byId('amy');
    const k0 = this.kids[0];
    if (this.amyState === 'wait' && k0.mode === 'sit') {
      this.amyState = 'go';
      const d = this.dirTo(k0, amy);
      this.npcs.walkTo(amy, { x: k0.s.x + d.x * 0.55, z: k0.s.z + d.z * 0.55, feet: 0 }, {
        onArrive: () => {
          this.amyState = 'carry';
          k0.mode = 'amy';
          amy.carry = true;
          this.npcs.say(k0.bubble, this.t('dlg.kid.caught1'), 2.5, this.t(`${Q}.child`));
          this.npcs.walkTo(amy, { x: C.pen.amy.x, z: C.pen.amy.z, feet: 0 }, {
            faceDeg: C.pen.amy.yawDeg,
            onArrive: () => {
              amy.carry = false;
              this.toPen(k0);
              this.amyState = 'guard';
              this.sigN++;
              this.sayKey('amy', 'dlg.amy.first', 8, true);
              this.flash('dlg.amy.first.flash', null, 7);
            },
          });
        },
      });
    }
  }

  resetPose(k) {
    const h = k.h;
    h.root.rotation.set(0, 0, 0, 'YXZ');
    h.root.rotation.order = 'YXZ';
    h.body.position.y = 0;
    h.body.rotation.set(0, 0, 0);
    h.torso.rotation.set(0, 0, 0);
    for (const l of [h.leftLeg, h.rightLeg, h.leftArm, h.rightArm]) l.rotation.set(0, 0, 0);
  }

  updateKid(k, dt, now) {
    if (k.mode === 'off') return;
    if (this.phase === 'chase') k.chaseT = (k.chaseT || 0) + dt;
    const s = k.s;
    const h = k.h;
    let speed = 0;
    let roll = 0;
    let hop = 0;
    let pitch = 0;
    let carrier = null;
    k.t += dt;

    switch (k.mode) {
      case 'line': {
        const q = this.linePos(k);
        const dx = q.x - s.x;
        const dz = q.z - s.z;
        const d = Math.hypot(dx, dz);
        if (d > 7) Object.assign(s, { x: q.x, z: q.z });
        else if (d > 1e-3) {
          const step = Math.min(d, Math.max(4.5, d * 5) * dt);
          s.x += (dx / d) * step;
          s.z += (dz / d) * step;
          speed = step / Math.max(dt, 1e-3);
        }
        s.feet += (q.feet - s.feet) * Math.min(1, dt * 12);
        const face = speed > 0.3 ? yawOfDir(dx, dz) : yawOfDir(q.dx, q.dz);
        k.yaw = lerpAngle(k.yaw, face, Math.min(1, dt * 8));
        break;
      }
      case 'sprint': {
        const tg = k.target;
        if (tg) k.dir = this.dirTo(k, tg);
        const bx = s.x;
        const bz = s.z;
        const ok = this.moveKid(k, k.dir.x * k.speed, k.dir.z * k.speed, dt);
        speed = ok ? k.speed : 0;
        if (k.stats) k.stats.dist += Math.hypot(s.x - bx, s.z - bz);
        if (dt > 0.005) k.topSpeed = Math.max(k.topSpeed || 0, Math.hypot(s.x - bx, s.z - bz) / dt); // izmērītais (testiem)
        k.stuckT = ok ? 0 : k.stuckT + dt;
        k.yaw = lerpAngle(k.yaw, yawOfDir(k.dir.x, k.dir.z), Math.min(1, dt * 12));
        const arrived = tg && Math.hypot(tg.x - s.x, tg.z - s.z) < 0.6;
        // v29: zigzags – ik turnEvery s jauns virziens; garais skrējiens – mērķis sasniegts, bet laiks vēl ir → skrien tālāk
        k.turnT -= dt;
        let goOn = false;
        if (k.t < k.dur - 0.25 && this.profile(k)) {
          if (k.turnT <= 0) { goOn = this.retarget(k, true); k.turnT = this.profile(k).turnEvery ?? Infinity; } else if (arrived) goOn = this.retarget(k, false);
        }
        if (!goOn && (arrived || k.t >= k.dur || k.stuckT > 0.2)) this.startTumble(k, arrived ? 'arrived' : k.t >= k.dur ? 'time' : 'stuck');
        break;
      }
      case 'tumble': {
        const u = Math.min(1, k.t / k.dur);
        const v = k.speed * 0.4 * (1 - u);
        this.moveKid(k, k.dir.x * v, k.dir.z * v, dt);
        speed = 0;
        roll = u * Math.PI * 2; // kūlenis uz priekšu
        hop = Math.sin(Math.PI * u) * 0.32;
        if (u >= 1) {
          k.mode = 'sit';
          k.t = 0;
          const R = this.profile(k)?.rest || C.sitSeconds;
          k.dur = k.reserved ? Infinity : rnd(R[0], R[1], this.rand);
          this.recover(k);
          this.resetPose(k);
        }
        break;
      }
      case 'sit':
        if (k.t >= k.dur) {
          k.mode = 'getup';
          k.t = 0;
          this.recover(k);
        }
        break;
      case 'getup':
        if (k.t >= 0.35) {
          this.resetPose(k);
          // prom no spēlētāja (ja tuvu), citādi – nejaušs virziens
          const p = this.player;
          const away = Math.hypot(p.x - s.x, p.z - s.z) < 6 ? this.dirTo({ s: p }, s) : null;
          this.startSprint(k, away);
        }
        break;
      case 'carried':
        carrier = { x: this.player.x, z: this.player.z, feet: this.player.feet, yaw: this.player.yaw, side: k.carrySide };
        break;
      case 'amy': {
        const a = this.npcs.byId('amy');
        carrier = { x: a.x, z: a.z, feet: a.feet, yaw: a.yaw, side: 1 };
        break;
      }
      case 'pen':
        k.yaw = lerpAngle(k.yaw, -Math.PI / 2, Math.min(1, dt * 4));
        break;
      default:
        break;
    }

    // iesprūšanas / izkrišanas pārbaude skrējiena laikā (ik pēc ~0,5 s)
    if (this.phase === 'chase' && ['sprint', 'sit', 'getup'].includes(k.mode)) {
      k.checkT -= dt;
      if (k.checkT <= 0) {
        k.checkT = 0.5;
        if (this.recover(k) && k.mode === 'sprint') this.startTumble(k, 'recover');
      }
    }

    // poza
    h.root.rotation.order = 'YXZ';
    if (carrier) {
      // zem rokas: ķermenis horizontāli, galva uz priekšu, seja uz leju, kājas spārdās
      const f = fwdOf(carrier.yaw);
      const r = { x: -f.z, z: f.x };
      const torso = 0.62;
      const hx = carrier.x + r.x * carrier.side * 0.38;
      const hz = carrier.z + r.z * carrier.side * 0.38;
      s.x = hx; s.z = hz; s.feet = carrier.feet;
      k.yaw = carrier.yaw;
      h.animate(dt, 3.2, false, false, false, now);
      h.root.position.set(hx - f.x * torso, carrier.feet + 0.92, hz - f.z * torso);
      h.root.rotation.set(Math.PI / 2 - 0.12, k.yaw + Math.PI, 0);
    } else {
      if (k.mode === 'sit' || k.mode === 'pen') {
        h.animate(dt, 0, false, false, false, now);
        h.sit(0.16);
        h.head.rotation.y = Math.sin(now * 1.7 + k.i) * 0.35;
      } else if (k.mode === 'getup') {
        h.animate(dt, 0, false, true, false, now);
      } else {
        h.animate(dt, Math.min(speed, 6), false, false, k.mode === 'tumble', now);
      }
      pitch = roll;
      // kūlenis ap gurniem (0,5 m · mērogs)
      const hip = 0.86 * (h.root.scale.y || 0.6);
      const f = fwdOf(k.yaw);
      const cy = Math.cos(pitch);
      const sy = Math.sin(pitch);
      h.root.position.set(s.x - f.x * hip * sy, s.feet + hop + hip - hip * cy, s.z - f.z * hip * sy);
      h.root.rotation.set(pitch, k.yaw + Math.PI, 0);
    }
    // runas burbulis seko bērnam
    Object.assign(k.bubble, { x: s.x, z: s.z, feet: s.feet });
  }

  updateLinks() {
    const show = this.phase === 'lead' || this.phase === 'escort' || this.phase === 'report' || (this.phase === 'done' && this.hideT > 0);
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    for (let pi = 0; pi < this.links.length; pi++) {
      const m = this.links[pi];
      const L = this.kids[pi * 2];
      const R = this.kids[pi * 2 + 1];
      const on = show && L.mode === 'line' && R.mode === 'line';
      m.visible = on;
      if (!on) continue;
      // iekšējās rokas pret pāra biedru (leftArm – tēla −x puse)
      for (const [k, other] of [[L, R], [R, L]]) {
        k.h.root.updateMatrixWorld(true);
        k.h.leftHand.getWorldPosition(a);
        k.h.rightHand.getWorldPosition(b);
        const po = other.h.root.position;
        const leftInner = (a.x - po.x) ** 2 + (a.z - po.z) ** 2 < (b.x - po.x) ** 2 + (b.z - po.z) ** 2;
        if (leftInner) { k.h.leftArm.rotation.z = -0.32; k.h.leftArm.rotation.x = -0.15; k.inner = k.h.leftHand; }
        else { k.h.rightArm.rotation.z = 0.32; k.h.rightArm.rotation.x = -0.15; k.inner = k.h.rightHand; }
        k.h.root.updateMatrixWorld(true);
      }
      L.inner.getWorldPosition(a);
      R.inner.getWorldPosition(b);
      m.position.copy(a).add(b).multiplyScalar(0.5);
    }
  }

  /** Spēlētāja rokas, nesot bērnus zem rokas (pēc hero.animate). */
  poseCarrier(hero) {
    for (const k of this.carried()) {
      // pasaules labā puse (side +1) = tēla lokālā −x (leftArm)
      if (k.carrySide > 0) { hero.leftArm.rotation.x = -0.35; hero.leftArm.rotation.z = -0.42; }
      else { hero.rightArm.rotation.x = -0.35; hero.rightArm.rotation.z = 0.42; }
    }
  }

  /** Testiem / atkļūdošanai. */
  snapshot() {
    return {
      phase: this.phase, completed: this.completed, carrying: this.carrying(), reunited: this.reunited(), headcount: this.headcount(), amy: this.amyState,
      pen: this.pen.visible,
      kids: this.kids.map((k) => ({ i: k.i, mode: k.mode, x: +k.s.x.toFixed(2), z: +k.s.z.toFixed(2), feet: +k.s.feet.toFixed(2), reunited: k.reunited, slot: k.slot, side: k.carrySide, reserved: !!k.reserved, recovered: k.recovered || 0, top: +(k.topSpeed || 0).toFixed(2), visible: k.h.root.visible, style: this.profile(k)?.style || 'amy-first', stats: k.stats ? { ...k.stats, dist: +k.stats.dist.toFixed(1) } : null })),
      cand: this.cand?.length ?? 0,
    };
  }
}
