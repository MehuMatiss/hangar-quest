// v25: Office 13 – „aizdomīgais birojs” (2. stāvs, telpa 13). Konfigurācija – src/config/scenes.js (OFFICE13),
// trigera loģika – sceneLogic.js. Aina ir tikai vizuāla (durvis aizvērtas, iekšā iekļūt nevar – sadursmes nevajag).
//
// Stāvokļi (phase): work → turn → stare → walk → press → closing → guard → reopenPress → opening → after → back → work.
// v28: aina atkārtojama (WindowWatch): žalūzijas paliek ciet, kamēr spēlētājs skatās; kad viņš OFFICE13.awaySeconds nav
// skatījies logā (aizgriezies vai aizgājis), vadītājs atkal nospiež slēdzi, žalūzijas atveras un visi turpina darbu;
// atgriežoties un ieskatoties vēlreiz – viss no jauna. Durvis visu laiku aizvērtas (telpa nav sasniedzama).
//   work    – sorter1 un lead šķiro mapes (paņem no vidus kaudzes, pāršķir, noliek pa kreisi / pa labi),
//             envelope – izvelk aploksni no žaketes, ieliek kastē „DEFINITELY NOT PAPERWORK”, paskatās apkārt;
//   turn    – spēlētājs skatās logā: visi sastingst, lead pagriežas pret spēlētāju, pārējie pagriež galvu;
//   stare   – īsa pauze (skatās);  walk – pasaka repliku un aiziet līdz slēdzim pie durvīm;
//   press   – nospiež slēdzi;  closing – visas žalūzijas nolaižas;  guard – stāv pie slēdža (pārējie strādā aiz žalūzijām);
//   reopenPress/opening – atver žalūzijas;  after/back – atgriežas pie galda.
import * as THREE from 'three';
import { Humanoid } from '../render/character.js';
import { SEATED_LOOKS } from '../config/characters.js';
import { OFFICE13 } from '../config/scenes.js';
import { lookingAtWindow, WindowWatch, yawTo, angleDelta } from './sceneLogic.js';

const lam = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const FOLDER_COLORS = [0xc0392b, 0x2e86c1, 0xf1c40f, 0x27ae60, 0x8e44ad, 0xe67e22];
const FOLDER_GEO = new THREE.BoxGeometry(0.24, 0.025, 0.32);
const ENVELOPE_GEO = new THREE.BoxGeometry(0.22, 0.006, 0.11);
const ENVELOPE_MAT = lam(0xe8d7a9);

function folderMesh(i) {
  const m = new THREE.Mesh(FOLDER_GEO, lam(FOLDER_COLORS[i % FOLDER_COLORS.length]));
  m.name = 'o13-folder';
  return m;
}

/** Žalūziju lameļu tekstūra (viena lamele = viens atkārtojums vertikāli). */
function slatTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 8;
  c.height = 16;
  const g = c.getContext('2d');
  g.fillStyle = '#d9dde0';
  g.fillRect(0, 0, 8, 16);
  g.fillStyle = '#eef1f3';
  g.fillRect(0, 2, 8, 6);
  g.fillStyle = '#9aa3a8';
  g.fillRect(0, 14, 8, 2);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.NearestFilter;
  return tex;
}

/** Kartona kastes uzraksts (marķieris), divās vienāda izmēra rindās. */
function boxLabel(text, width) {
  const words = text.split(' ');
  const lines = [words.slice(0, -1).join(' '), words[words.length - 1]];
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 200;
  const g = c.getContext('2d');
  g.fillStyle = '#f4ecd8';
  g.fillRect(0, 0, 512, 200);
  g.strokeStyle = '#7a5c2e';
  g.lineWidth = 6;
  g.strokeRect(6, 6, 500, 188);
  g.fillStyle = '#1a1a1a';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = 'bold 54px "Comic Sans MS", "Segoe Print", sans-serif';
  g.fillText(lines[0], 256, 64);
  g.fillText(lines[1], 256, 140);
  const tex = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(width, width * (200 / 512)), new THREE.MeshLambertMaterial({ map: tex }));
  m.name = 'o13-box-label';
  return m;
}

export class Office13Scene {
  constructor({ scene, npcs = null, t = (k) => k, rand = Math.random, cfg = OFFICE13 }) {
    this.cfg = cfg;
    this.npcs = npcs;
    this.t = t;
    this.rand = rand;
    this.root = new THREE.Group();
    this.root.name = 'office13-scene';
    this.root.userData.noBatch = true;
    scene.add(this.root);
    this.feet = cfg.feet;
    this.watch = new WindowWatch({ dwell: cfg.trigger.dwell, awaySeconds: cfg.awaySeconds ?? 2.5 });
    this.rounds = 0;
    this.phase = 'work';
    this.pt = 0;
    this.log = [];
    this.time = 0;
    this.lookingAt = -1;
    this.buildFurniture();
    this.buildBlinds();
    this.buildPeople();
    this.bubble = npcs ? npcs.addStatic({ id: 'OFFICE13-LEAD', x: this.lead.x, z: this.lead.z, feet: this.feet, bubbleY: 2.0 }) : null;
  }

  // ---------------------------------------------------------------- būve
  buildFurniture() {
    const C = this.cfg;
    const y0 = this.feet;
    const T = C.table;
    const tbl = new THREE.Group();
    tbl.position.set(T.x, y0, T.z);
    const top = new THREE.Mesh(new THREE.BoxGeometry(T.w, 0.04, T.d), lam(0xd8c6a5));
    top.position.y = T.h - 0.02;
    tbl.add(top);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, T.h - 0.04, 0.05), lam(0x5d6d7e));
      leg.position.set(sx * (T.w / 2 - 0.06), (T.h - 0.04) / 2, sz * (T.d / 2 - 0.06));
      tbl.add(leg);
    }
    this.root.add(tbl);
    this.tableTop = y0 + T.h;
    // kaste „DEFINITELY NOT PAPERWORK” – vaļēja augša ar atlocītiem vākiem, iekšpuse tumša (saturs paliek noslēpums)
    const B = C.box;
    const box = new THREE.Group();
    box.name = 'o13-box';
    box.position.set(B.x, y0, B.z);
    const card = lam(0xb58b57);
    const wall = (w, d, x, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, B.h, d), card); m.position.set(x, B.h / 2, z); box.add(m); };
    wall(B.w, 0.012, 0, B.d / 2);
    wall(B.w, 0.012, 0, -B.d / 2);
    wall(0.012, B.d, B.w / 2, 0);
    wall(0.012, B.d, -B.w / 2, 0);
    const bottom = new THREE.Mesh(new THREE.BoxGeometry(B.w, 0.012, B.d), card);
    bottom.position.y = 0.006;
    box.add(bottom);
    const dark = new THREE.Mesh(new THREE.BoxGeometry(B.w - 0.03, 0.01, B.d - 0.03), lam(0x1b1410));
    dark.position.y = B.h * 0.55;
    box.add(dark);
    for (const s of [-1, 1]) {
      // gari vāki, gandrīz aizvērti (spraudziņa aploksnēm)
      const flap = new THREE.Mesh(new THREE.BoxGeometry(B.w, 0.01, B.d / 2 - 0.03), card);
      flap.position.set(0, B.h + 0.01, s * (B.d / 4 + 0.01));
      flap.rotation.x = s * 0.18;
      box.add(flap);
    }
    if (typeof document !== 'undefined') {
      const lab = boxLabel(B.label, B.w * 0.92);
      lab.position.set(0, B.h * 0.5, B.d / 2 + 0.008);
      box.add(lab);
      const lab2 = boxLabel(B.label, B.d * 0.92);
      lab2.position.set(-B.w / 2 - 0.008, B.h * 0.5, 0);
      lab2.rotation.y = -Math.PI / 2;
      box.add(lab2);
    }
    this.root.add(box);
    this.boxMesh = box;
    // privātuma režīma slēdzis pie durvīm (dienvidu sienas iekšpusē)
    const S = C.switchAt;
    const sw = new THREE.Group();
    sw.position.set(S.x, y0 + S.y, -13.3 - C.wallThickness / 2 - 0.01);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.02), lam(0xf2f3f4));
    sw.add(plate);
    this.switchKey = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, 0.025), lam(0x2ecc71, { emissive: 0x0b3d1f }));
    this.switchKey.position.z = -0.012;
    sw.add(this.switchKey);
    this.root.add(sw);
  }

  buildBlinds() {
    const C = this.cfg;
    const O = C.blindOverlap;
    const tex = slatTexture();
    this.blinds = C.blinds.map((b) => {
      const face = b.wall + b.inward * (C.wallThickness / 2);
      const W = b.w + 2 * O.side;
      const full = b.h + O.top + O.bottom;
      const g = new THREE.Group();
      g.name = `o13-blind-${b.id}`;
      // grupa – aizsegs pie žalūzijas augšmalas, panelis karājas uz leju (scale.y = augstums)
      g.position.set(b.x, this.feet + b.sill + b.h + O.top, face + b.inward * 0.02);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(W + 0.04, 0.07, 0.06), lam(0xcfd4d8));
      rail.position.set(0, 0.035, b.inward * 0.01);
      g.add(rail);
      const t = tex ? tex.clone() : null;
      if (t) t.needsUpdate = true;
      const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: t, side: THREE.DoubleSide });
      // panelis 0,03 m biezs, aizmugure pieskaras sienai – sāniski spraugas nav, skats no gaiteņa pilnībā aizsegts
      const geo = new THREE.BoxGeometry(W, 1, 0.03);
      geo.translate(0, -0.5, 0);
      const panel = new THREE.Mesh(geo, mat);
      panel.position.z = -b.inward * 0.002;
      g.add(panel);
      this.root.add(g);
      const blind = { cfg: b, g, panel, tex: t, full, open: C.blindOpenHeight, k: 0 };
      this.setBlind(blind, 0);
      return blind;
    });
  }

  setBlind(bl, k) {
    bl.k = k;
    const h = bl.open + (bl.full - bl.open) * k;
    bl.panel.scale.y = h;
    if (bl.tex) bl.tex.repeat.set(1, Math.max(1, h / 0.045));
  }

  buildPeople() {
    const C = this.cfg;
    const L = SEATED_LOOKS.staff || SEATED_LOOKS.office;
    const look = (i, extra = {}) => ({ ...L[i % L.length], ...extra });
    const mk = (id, lk, x, z, yaw) => {
      const h = new Humanoid(lk);
      h.root.name = `o13-${id}`;
      h.root.position.set(x, this.feet, z);
      h.root.rotation.y = yaw;
      this.root.add(h.root);
      return { id, h, x, z, yaw, home: { x, z, yaw }, t: 0 };
    };
    // šķirotāji: ziemeļos no galda, seja pret dienvidiem (galds, aiz tā – logi uz gaiteni)
    const tz = C.table.z;
    this.sorters = C.sorters.map((s, i) => {
      const a = mk(s.id, look(i + 2, { scale: i ? 1.02 : 0.96 }), s.x, s.z, 0);
      a.piles = [0, -0.36, 0.36].map((du, k) => this.folderPile(s.x + du, tz - 0.12 + (k ? 0.08 : 0), k ? 2 + i : 8));
      a.counts = [8, 0, 0];
      a.phase = 'take';
      a.seq = i;
      a.sorted = 0;
      a.speed = 1.6 + 0.25 * i; // steigā – katram savs temps
      a.inHand = folderMesh(i + 3);
      a.inHand.position.set(0, -0.06, 0.1);
      a.inHand.rotation.x = 0.5;
      a.inHand.visible = false;
      a.h.rightHand.add(a.inHand);
      this.syncPiles(a);
      return a;
    });
    this.lead = this.sorters.find((s) => s.id === 'lead');
    const E = C.envelope;
    const yawBox = yawTo(E.x, E.z, C.box.x, C.box.z);
    this.env = mk(E.id, look(5, { scale: 1.04 }), E.x, E.z, yawBox);
    this.env.phase = 'hold';
    this.env.stuffed = 0;
    this.env.letter = new THREE.Mesh(ENVELOPE_GEO, ENVELOPE_MAT);
    this.env.letter.position.set(0, -0.07, 0.07);
    this.env.letter.rotation.set(0.3, 0, Math.PI / 2);
    this.env.h.rightHand.add(this.env.letter);
    this.people = [...this.sorters, this.env];
  }

  folderPile(x, z, n) {
    const g = new THREE.Group();
    g.position.set(x, this.tableTop, z);
    g.rotation.y = (this.rand() - 0.5) * 0.2;
    for (let i = 0; i < 10; i++) {
      const m = folderMesh(Math.floor(this.rand() * 6));
      m.position.y = 0.013 + i * 0.026;
      m.rotation.y = (this.rand() - 0.5) * 0.25;
      g.add(m);
    }
    this.root.add(g);
    return g;
  }

  syncPiles(a) {
    a.piles.forEach((g, k) => g.children.forEach((m, i) => { m.visible = i < Math.min(10, a.counts[k] + (k ? 2 : 0)); }));
  }

  // ---------------------------------------------------------------- atjaunošana
  /**
   * @param player { x, z, feet }
   * @param camera THREE.Camera (pozīcija + skata virziens trigerim)
   */
  update(dt, now, player, camera) {
    this.time = now;
    const C = this.cfg;
    const near = Math.abs(player.feet - this.feet) < 3 && Math.hypot(player.x - C.table.x, player.z - C.table.z) < C.viewDist;
    if (this.root.visible !== near) this.root.visible = near;
    if (this.bubble) { this.bubble.x = this.lead.h.root.position.x; this.bubble.z = this.lead.h.root.position.z; }
    if (!near) {
      // tālu – skatīties nevar; ja žalūzijas jāatver, to izdara uzreiz (neviens neredz)
      if (this.watch.update(dt, false, false) === 'reopen' || this.watch.state === 'reopening') this.snapHome();
      return;
    }
    let looking = -1;
    if (camera) {
      const dir = new THREE.Vector3();
      camera.getWorldDirection(dir);
      looking = lookingAtWindow(C, player, { pos: camera.position, dir });
    }
    this.lookingAt = looking;
    const speed = Math.hypot(player.vx || 0, player.vz || 0);
    this.stopped = speed <= (C.trigger.maxSpeed ?? Infinity);
    const ev = this.watch.update(dt, looking >= 0, this.stopped);
    if (ev === 'notice') this.start(player, looking);
    else if (ev === 'reopen') this.reopen();
    this.player = { x: player.x, z: player.z };
    this.step(dt, now);
  }

  /** Spēlētājs pamanīts (arī testiem / izspēlei: hangar.office13.start()). */
  start(player = this.player, win = 0) {
    if (this.phase !== 'work') return false;
    if (this.watch.state === 'armed') { this.watch.state = 'noticed'; this.watch.notices++; }
    this.pressed = false;
    this.phase = 'turn';
    this.pt = 0;
    this.seenAt = { x: player?.x ?? 45, z: player?.z ?? -11.6 };
    this.lead.turnFrom = this.lead.h.root.rotation.y;
    this.lead.turnTo = yawTo(this.lead.x, this.lead.z, this.seenAt.x, this.seenAt.z);
    this.log.push({ phase: 'turn', at: +this.time.toFixed(2), window: win });
    return true;
  }

  /** v28: spēlētājs pietiekami ilgi nav skatījies – vadītājs atver žalūzijas. */
  reopen() {
    if (this.phase !== 'guard') return false;
    this.pressed = false;
    this.setPhase('reopenPress');
    return true;
  }

  /** v28: uzreiz atpakaļ darbā (žalūzijas vaļā, vadītājs pie galda) – kad spēlētājs tālu un aina nav redzama. */
  snapHome() {
    const L = this.lead;
    for (const b of this.blinds) this.setBlind(b, 0);
    L.x = L.home.x; L.z = L.home.z;
    L.h.root.position.set(L.x, this.feet, L.z);
    L.h.root.rotation.y = L.home.yaw;
    L.phase = 'take';
    L.t = 0;
    this.switchKey.material.color.setHex(0x2ecc71);
    this.switchKey.material.emissive.setHex(0x0b3d1f);
    if (this.phase !== 'work') { this.rounds++; this.setPhase('work'); }
    this.watch.rearm();
  }

  setPhase(p) {
    this.phase = p;
    this.pt = 0;
    this.log.push({ phase: p, at: +this.time.toFixed(2) });
  }

  step(dt, now) {
    const C = this.cfg;
    const L = this.lead;
    this.pt += dt;
    const frozen = this.phase === 'turn' || this.phase === 'stare';
    for (const s of this.sorters) {
      if (s === L && this.phase !== 'work') continue;
      if (frozen) this.poseFrozen(s, dt); else this.poseSort(s, dt, now);
    }
    if (frozen) this.poseFrozen(this.env, dt); else this.poseEnvelope(this.env, dt, now);

    switch (this.phase) {
      case 'turn': {
        const k = ease(this.pt / C.turnSeconds);
        L.h.root.rotation.y = L.turnFrom + angleDelta(L.turnFrom, L.turnTo) * k;
        this.idleArms(L, dt);
        L.h.head.rotation.x += (0 - L.h.head.rotation.x) * Math.min(1, dt * 6);
        if (this.pt >= C.turnSeconds) this.setPhase('stare');
        break;
      }
      case 'stare':
        this.idleArms(L, dt);
        L.h.head.rotation.x = -0.05;
        if (this.pt >= C.stareSeconds) {
          this.say();
          this.path = C.leadPath.map(([x, z]) => ({ x, z }));
          this.pathFrom = { x: L.x, z: L.z };
          this.setPhase('walk');
        }
        break;
      case 'walk':
        if (this.walkAlong(L, dt)) {
          this.faceTo(L, Math.PI * 0, dt, true); // pret dienvidiem – pret slēdzi uz sienas
          this.setPhase('press');
        }
        break;
      case 'press': {
        const k = Math.min(1, this.pt / C.pressSeconds);
        L.h.root.rotation.y += angleDelta(L.h.root.rotation.y, 0) * Math.min(1, dt * 10);
        L.h.rightArm.rotation.set(-1.45 * Math.sin(k * Math.PI), 0, -0.1);
        L.h.leftArm.rotation.set(-0.1, 0, 0.08);
        if (k >= 0.5 && !this.pressed) {
          this.pressed = true;
          this.switchKey.material.color.setHex(0xc0392b);
          this.switchKey.material.emissive.setHex(0x3d0b0b);
        }
        if (k >= 1) this.setPhase('closing');
        break;
      }
      case 'closing': {
        const k = Math.min(1, this.pt / C.blindSeconds);
        for (const b of this.blinds) this.setBlind(b, ease(k));
        this.idleArms(L, dt);
        if (k >= 1) { this.watch.closed(); this.setPhase('guard'); }
        break;
      }
      case 'guard':
        // stāv pie slēdža ar seju pret žalūzijām, galva nedaudz šūpojas (klausās, vai spēlētājs vēl tur)
        this.idleArms(L, dt);
        L.h.root.rotation.y += angleDelta(L.h.root.rotation.y, 0) * Math.min(1, dt * 6);
        L.h.head.rotation.y = Math.sin(now * 0.9) * 0.35;
        break;
      case 'reopenPress': {
        const k = Math.min(1, this.pt / C.pressSeconds);
        L.h.head.rotation.y += (0 - L.h.head.rotation.y) * Math.min(1, dt * 6);
        L.h.rightArm.rotation.set(-1.45 * Math.sin(k * Math.PI), 0, -0.1);
        if (k >= 0.5 && !this.pressed) {
          this.pressed = true;
          this.switchKey.material.color.setHex(0x2ecc71);
          this.switchKey.material.emissive.setHex(0x0b3d1f);
        }
        if (k >= 1) this.setPhase('opening');
        break;
      }
      case 'opening': {
        const k = Math.min(1, this.pt / C.blindSeconds);
        for (const b of this.blinds) this.setBlind(b, 1 - ease(k));
        this.idleArms(L, dt);
        if (k >= 1) this.setPhase('after');
        break;
      }
      case 'after':
        this.idleArms(L, dt);
        if (this.pt >= (C.reopenPause ?? C.afterSeconds)) {
          this.path = [...C.leadPath].reverse().slice(1).map(([x, z]) => ({ x, z }));
          this.path.push({ x: L.home.x, z: L.home.z });
          this.setPhase('back');
        }
        break;
      case 'back':
        if (this.walkAlong(L, dt)) {
          L.h.root.rotation.y = L.home.yaw;
          L.phase = 'take';
          L.t = 0;
          this.setPhase('work');
          this.done = true;
          this.rounds++;
          this.watch.rearm();
        }
        break;
      default:
        break;
    }
  }

  say() {
    const C = this.cfg;
    // v28: katrā nākamajā reizē cita replika (pēdējā atkārtojas)
    const keys = C.lineKeys || [C.lineKey];
    const key = keys[Math.min(this.watch.notices - 1, keys.length - 1)] || C.lineKey;
    const text = this.t(key);
    if (this.npcs && this.bubble) this.npcs.say(this.bubble, text, C.lineSeconds, this.t(C.nameKey));
    this.said = { key, text, at: +this.time.toFixed(2) };
  }

  /** Iet pa this.path; atgriež true, kad galā. */
  walkAlong(a, dt) {
    const C = this.cfg;
    const tgt = this.path[0];
    if (!tgt) { a.h.animate(dt, 0, false, false, false, this.time); return true; }
    const dx = tgt.x - a.x;
    const dz = tgt.z - a.z;
    const d = Math.hypot(dx, dz);
    const stepLen = C.walkSpeed * dt;
    if (d <= stepLen) { a.x = tgt.x; a.z = tgt.z; this.path.shift(); } else { a.x += (dx / d) * stepLen; a.z += (dz / d) * stepLen; }
    if (d > 1e-3) this.faceTo(a, Math.atan2(dx, dz), dt);
    a.h.root.position.set(a.x, this.feet, a.z);
    a.h.animate(dt, this.path.length ? C.walkSpeed : 0, false, false, false, this.time);
    return this.path.length === 0;
  }

  faceTo(a, yaw, dt, snap = false) {
    const r = a.h.root.rotation;
    r.y = snap ? yaw : r.y + angleDelta(r.y, yaw) * Math.min(1, dt * 10);
  }

  idleArms(a, dt) {
    const k = Math.min(1, dt * 6);
    a.h.rightArm.rotation.x += (-0.15 - a.h.rightArm.rotation.x) * k;
    a.h.leftArm.rotation.x += (-0.15 - a.h.leftArm.rotation.x) * k;
    a.h.torso.rotation.x += (0 - a.h.torso.rotation.x) * k;
    a.h.torso.rotation.y += (0 - a.h.torso.rotation.y) * k;
  }

  /** Sastingst: rokas pusceļā, galva pagriežas uz spēlētāja pusi. */
  poseFrozen(a, dt) {
    const p = this.seenAt;
    const want = angleDelta(a.h.root.rotation.y, yawTo(a.x, a.z, p.x, p.z));
    const head = Math.max(-1.1, Math.min(1.1, want));
    a.h.head.rotation.y += (head - a.h.head.rotation.y) * Math.min(1, dt * 5);
    a.h.head.rotation.x += (-0.05 - a.h.head.rotation.x) * Math.min(1, dt * 5);
  }

  /** Steidzīga mapju šķirošana (kā AmbientActors.poseSort, tikai ātrāk un ar mapēm). */
  poseSort(a, dt, now) {
    const h = a.h;
    a.t += dt * a.speed;
    h.head.rotation.y += (0 - h.head.rotation.y) * Math.min(1, dt * 6);
    const dst = 1 + (a.seq % 3 === 1 ? 1 : 0);
    let reach = 0; let turn = 0;
    if (a.phase === 'take') {
      const k = Math.min(1, a.t / 0.6);
      reach = Math.sin(k * Math.PI);
      if (k >= 0.5 && !a.inHand.visible && a.counts[0] > 0) { a.counts[0]--; a.inHand.visible = true; this.syncPiles(a); }
      if (k >= 1) { a.phase = 'read'; a.t = 0; }
    } else if (a.phase === 'read') {
      reach = 0.3 + 0.05 * Math.sin(now * 14);
      h.head.rotation.x = 0.55;
      if (a.t >= 0.7) { a.phase = 'put'; a.t = 0; }
    } else if (a.phase === 'put') {
      const k = Math.min(1, a.t / 0.6);
      reach = Math.sin(k * Math.PI);
      turn = (dst === 1 ? 0.5 : -0.5) * Math.sin(k * Math.PI);
      if (k >= 0.5 && a.inHand.visible) { a.inHand.visible = false; a.counts[dst]++; a.sorted++; a.seq++; this.syncPiles(a); }
      if (k >= 1) { a.phase = 'pause'; a.t = 0; }
    } else if (a.t >= 0.15) {
      a.phase = 'take'; a.t = 0;
      if (a.counts[0] === 0) { a.counts = [8, 0, 0]; this.syncPiles(a); }
    }
    h.torso.rotation.y = turn;
    h.torso.rotation.x = 0.18 + 0.25 * reach;
    h.rightArm.rotation.set(-0.85 - 0.6 * reach, 0, -0.08);
    h.leftArm.rotation.set(-0.8 + 0.06 * Math.sin(now * 9 + a.seq), 0, 0.1);
    if (a.phase !== 'read') h.head.rotation.x = 0.45;
    h.body.position.y = Math.abs(Math.sin(now * 6 + a.seq)) * 0.008; // nervozi mīņājas
  }

  /** Aploksne kastē: noliecas, iemet, iztaisnojas, aizdomīgi paskatās apkārt, izvelk nākamo no žaketes. */
  poseEnvelope(a, dt, now) {
    const h = a.h;
    a.t += dt;
    const P = { hold: 0.8, drop: 0.9, rise: 0.5, glance: 1.6, fetch: 0.7 };
    const k = Math.min(1, a.t / P[a.phase]);
    let bend = 0; let arm = -0.6; let armZ = -0.1; let headY = 0;
    if (a.phase === 'hold') {
      arm = -0.6;
    } else if (a.phase === 'drop') {
      bend = Math.sin(k * Math.PI * 0.5);
      arm = -0.6 - 0.55 * bend;
      if (k >= 0.85 && a.letter.visible) { a.letter.visible = false; a.stuffed++; }
    } else if (a.phase === 'rise') {
      bend = 1 - ease(k);
      arm = -1.15 + 0.85 * ease(k);
    } else if (a.phase === 'glance') {
      arm = -0.3;
      headY = Math.sin(k * Math.PI * 2) * 0.8; // pa kreisi, pa labi
    } else if (a.phase === 'fetch') {
      // roka pie krūtīm (iekškabata), aploksne parādās
      const s = Math.sin(k * Math.PI);
      arm = -0.3 - 1.0 * s;
      armZ = -0.1 + 0.7 * s;
      if (k >= 0.5 && !a.letter.visible) a.letter.visible = true;
    }
    if (k >= 1) {
      const order = ['hold', 'drop', 'rise', 'glance', 'fetch'];
      a.phase = order[(order.indexOf(a.phase) + 1) % order.length];
      a.t = 0;
    }
    h.torso.rotation.x = 0.1 + 0.55 * bend;
    h.rightArm.rotation.set(arm, 0, armZ);
    h.leftArm.rotation.set(-0.15, 0, 0.08);
    h.head.rotation.y += (headY - h.head.rotation.y) * Math.min(1, dt * 8);
    h.head.rotation.x = 0.2 + 0.3 * bend;
  }

  /** Pārbaudei pārlūkā / testos. */
  snapshot() {
    return {
      phase: this.phase,
      fired: this.watch.notices > 0,
      done: !!this.done,
      watch: this.watch.state,
      notices: this.watch.notices,
      reopens: this.watch.reopens,
      rounds: this.rounds,
      away: +this.watch.away.toFixed(2),
      stopped: this.stopped ?? null,
      lookingAt: this.lookingAt,
      dwell: +this.watch.t.toFixed(2),
      blinds: this.blinds.map((b) => ({ id: b.cfg.id, k: +b.k.toFixed(2), height: +b.panel.scale.y.toFixed(2), full: +b.full.toFixed(2) })),
      lead: { x: +this.lead.x.toFixed(2), z: +this.lead.z.toFixed(2), yaw: +this.lead.h.root.rotation.y.toFixed(2) },
      sorted: this.sorters.map((s) => s.sorted),
      stuffed: this.env.stuffed,
      said: this.said || null,
      visible: this.root.visible,
      log: this.log.slice(),
    };
  }
}
