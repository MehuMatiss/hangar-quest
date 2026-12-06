// v27: „The Rokla Grand Prix” (Three.js + spēles vadība). Konfigurācija – src/config/race.js, loģika – raceLogic.js.
//
//   Mehāniķis (RACE-MECH) Warehouse (21) velk savu roklu turp un atpakaļ; E – saruna („I'm in” / „Maybe later”).
//   start()  – sacīkšu instance: spēlētāja rokla RJ-RACE (layout.movables, raceOnly) uz starta joslas, spēlētājs uz tās
//              (tā pati braukšana kā RJ-1: PalletLifterSystem.scoot – W grūdieni, S bremze, A/D stūre), 4 NPC braucēji
//              blakus joslās, atskaite 3-2-1-GO (tikmēr stāv uz vietas).
//   update() – kontrolpunkti secībā (nākamais – zaļi vārti, kartē marķieris), vietas, NPC kustība un atgriešana trasē.
//   finišs   – vieta → medaļa (1–3), labākā saglabājas (serialize / restore); pēc rezultātiem – end().
//   end()    – spēlētājs nokāpj, rokla paslēpjas, spēlētājs – brīvā vietā pie noliktavas (returnSpot), parastā vadība.
import * as THREE from 'three';
import { Humanoid } from '../render/character.js';
import { createProp } from '../render/props.js';
import { MOVABLE_TYPES } from '../layout/h04Layout.js';
import { RACE, RACES, raceEntries, medalFor } from '../config/race.js';
import { Track, NpcRider, RiderProgress, standings, doorGuide } from './raceLogic.js';
import { yawTo, angleDelta } from './sceneLogic.js';
import { toWorld, bounds, obbIntersectsObb, obbIntersectsBox } from '../world/obb.js';
import { PLAYER } from '../world/physics.js';

const lam = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
const turnTo = (cur, want, dt, rate) => cur + angleDelta(cur, want) * Math.min(1, dt * rate);
const JACK = MOVABLE_TYPES.handJack;
const HW = JACK.w / 2;
const HD = JACK.d / 2;

// Braucēju izskats (mehāniķis – [0])
const LOOKS = [
  { top: 'coverall', shirt: 0x1f3a5f, stripes: 0xd5d8dc, feet: 'boots', skin: 0xe0b48f, hat: null, vest: 0xd9ff3d, hair: 'short', hairColor: 0x6b4423, beard: 'full', beardColor: 0x6b4423 },
  { top: 'tshirt', shirt: 0xc0392b, bottom: 'cargo', pants: 0x2f3a44, feet: 'boots', skin: 0xd9a57a, hat: null, vest: null, female: true, hair: 'ponytail', hairColor: 0x1f1a17 },
  { top: 'coverall', shirt: 0x27ae60, stripes: 0xf1c40f, feet: 'boots', skin: 0x8d5a3b, hat: 0xffffff, vest: null, hair: 'buzz', hairColor: 0x1f1a17 },
  { top: 'jacket', jacket: 0x8e44ad, shirt: 0xbdc3c7, bottom: 'cargo', pants: 0x3b4046, feet: 'boots', skin: 0xf0c8a0, hat: null, vest: 0xff7a1a, hair: 'curly', hairColor: 0xc9a25b, glasses: true },
];

function jackMesh(id) {
  const g = createProp({ ...JACK, type: 'handJack', id, x: 0, z: 0, rot: 0 }, 0);
  g.userData.noBatch = true;
  return g;
}

/** Braucēja kāju / roku poza uz rokas paletes ratiem (kā spēlētājam – main.js poseScooter). */
function poseRider(h, kickPhase, speed) {
  const push = speed > 0.3 ? Math.sin(kickPhase * Math.PI * 2) : 0;
  h.rightLeg.rotation.x = push > 0 ? 0.55 * push : 0.25 * push - 0.05;
  h.leftLeg.rotation.x = 0.06;
  h.body.position.y = -0.04 * Math.abs(push);
  h.torso.rotation.x = 0.18 + Math.min(0.12, speed * 0.012);
  h.leftArm.rotation.set(-1.25, 0, 0.12);
  h.rightArm.rotation.set(-1.25, 0, -0.12);
}

/** Vārtu karodziņa tekstūra (numurs vai START / FINISH). */
function bannerTexture(text, bg) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const g = c.getContext('2d');
  if (bg === 'checker') {
    for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#fff'; g.fillRect(i * 16, j * 16, 16, 16); }
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.fillRect(60, 10, 136, 44);
  } else {
    g.fillStyle = bg;
    g.fillRect(0, 0, 256, 64);
  }
  g.fillStyle = '#111';
  g.font = 'bold 40px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 34);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** v29: slaloma zīme – melnas / dzeltenas bultas (dir 1 – pa labi, −1 – pa kreisi) un lidmašīnas burts. */
function chevronTexture(dir, letter) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 112;
  const g = c.getContext('2d');
  g.fillStyle = '#ffd400';
  g.fillRect(0, 0, 256, 112);
  g.fillStyle = '#111';
  for (let k = 0; k < 3; k++) {
    const x0 = 40 + k * 56;
    g.beginPath();
    if (dir > 0) { g.moveTo(x0, 14); g.lineTo(x0 + 30, 14); g.lineTo(x0 + 62, 56); g.lineTo(x0 + 30, 98); g.lineTo(x0, 98); g.lineTo(x0 + 32, 56); } else { g.moveTo(x0 + 62, 14); g.lineTo(x0 + 32, 14); g.lineTo(x0, 56); g.lineTo(x0 + 32, 98); g.lineTo(x0 + 62, 98); g.lineTo(x0 + 30, 56); }
    g.fill();
  }
  g.fillStyle = '#111';
  g.fillRect(dir > 0 ? 0 : 216, 0, 40, 112);
  g.fillStyle = '#ffd400';
  g.font = 'bold 34px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(letter, dir > 0 ? 20 : 236, 58);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** v29: grīdas uzraksts IN / OUT ar bultu (bulta – tekstūras augšā = braukšanas virziens). */
function floorLabelTexture(text) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = text === 'IN' ? 'rgba(46,204,113,0.9)' : 'rgba(255,212,0,0.9)';
  g.beginPath();
  g.moveTo(64, 6); g.lineTo(104, 46); g.lineTo(80, 46); g.lineTo(80, 70); g.lineTo(48, 70); g.lineTo(48, 46); g.lineTo(24, 46);
  g.fill();
  g.fillStyle = 'rgba(17,17,17,0.85)';
  g.fillRect(14, 78, 100, 44);
  g.fillStyle = '#fff';
  g.font = 'bold 34px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 64, 101);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class RaceSystem {
  /**
   * o: { scene, physics, movables, lifters, npcs, world, t, Y, cfg, hooks }
   * hooks: player() → st, mount(item) → bool, release(), syncJack(), flash(key, params, secs), say(npc, key, secs),
   *        onStart(), onEnd(result), teleport(x, z, yaw)
   */
  constructor({ scene, physics, movables, lifters, npcs, world, t = (k) => k, cfg = RACE, hooks = {} }) {
    this.cfg = cfg;
    this.t = t;
    this.physics = physics;
    this.movables = movables;
    this.lifters = lifters;
    this.npcs = npcs;
    this.world = world;
    this.hooks = hooks;
    this.track = new Track(cfg.path, cfg.checkpoints, { tight: cfg.tight, curveWindow: cfg.curveWindow });
    this.best = {}; // race id → labākā vieta (1…5)
    this.state = 'idle'; // idle | countdown | racing | results
    this.log = [];
    this.root = new THREE.Group();
    this.root.name = 'v27-race';
    this.root.userData.noBatch = true;
    scene.add(this.root);
    this.jack = movables.byId.get(cfg.jack);
    if (this.jack) this.hideJack();
    this.buildMechanic();
    this.buildRiders();
    this.buildMarkers();
  }

  // ------------------------------------------------------------------ mehāniķis pie noliktavas
  buildMechanic() {
    const M = this.cfg.mechanic;
    const h = new Humanoid(LOOKS[0]);
    h.root.name = 'v27-race-mechanic';
    const j = jackMesh('RACE-MECH');
    j.name = 'v27-race-mechanic-jack';
    this.root.add(h.root, j);
    this.mech = { h, j, x: M.x, z: M.z, dir: -1, pauseT: 1, yaw: -Math.PI / 2 };
    this.mechNpc = this.npcs.addStatic({ id: M.id, role: 'mechanic', x: M.x, z: M.z, feet: 0, bubbleY: 2.0, talk: { x: M.x, z: M.z, r: M.talkR } });
    // sadursme (mehāniķis + rokla) – lai cauri neiet
    this.mechEntry = { kind: 'npc', id: 'RACE-MECH', active: true, y0: 0, y1: 1.8, x0: 0, x1: 0, z0: 0, z1: 0 };
    this.physics.dynamic.push(this.mechEntry);
    this.placeMechanic();
  }

  placeMechanic() {
    const m = this.mech;
    // rokla aiz mehāniķa (rokturis pie viņa) – austrumu pusē, dakšas uz austrumiem
    const a = Math.PI / 2; // rokla: −v (rokturis) uz rietumiem
    const jc = { x: m.x + 1.1, z: m.z };
    m.j.position.set(jc.x, 0, jc.z);
    m.j.rotation.y = a;
    m.h.root.position.set(m.x, 0, m.z);
    m.h.root.rotation.y = m.yaw;
    this.mechNpc.x = m.x;
    this.mechNpc.z = m.z;
    this.mechNpc.talk.x = m.x;
    this.mechNpc.talk.z = m.z;
    const b = bounds({ cx: m.x + 0.75, cz: m.z, angle: a, hw: 0.35, hd: 1.35 });
    Object.assign(this.mechEntry, b);
  }

  updateMechanic(dt, now, player) {
    const M = this.cfg.mechanic;
    const m = this.mech;
    const show = this.state === 'idle';
    m.h.root.visible = show;
    m.j.visible = show;
    this.mechEntry.active = show;
    // sacīkšu laikā mehāniķis brauc līdzi (RACE-MECH braucējs) – pie noliktavas viņa nav, runāt nevar
    this.mechNpc.talk = show ? { x: m.x, z: m.z, r: M.talkR } : null;
    if (!show) return;
    const near = Math.abs(player.feet) < 1 && Math.hypot(player.x - m.x, player.z - m.z) < 7;
    const far = Math.hypot(player.x - m.x, player.z - m.z) > 45;
    if (far) return;
    let speed = 0;
    if (near) {
      // pienākot – apstājas un pagriežas pret spēlētāju
      m.yaw = turnTo(m.yaw, yawTo(m.x, m.z, player.x, player.z), dt, 4);
    } else if (m.pauseT > 0) {
      m.pauseT -= dt;
      m.yaw = turnTo(m.yaw, -Math.PI / 2, dt, 3);
    } else {
      // velk uz rietumiem (iet uz priekšu), tad stumj atpakaļ (atkāpjas, joprojām ar seju pret rietumiem)
      const tx = m.dir < 0 ? M.pullTo.x : M.x;
      const step = M.speed * dt;
      if (Math.abs(tx - m.x) <= step) { m.x = tx; m.dir = -m.dir; m.pauseT = M.pause; } else { m.x += Math.sign(tx - m.x) * step; speed = M.speed; }
      m.yaw = turnTo(m.yaw, -Math.PI / 2, dt, 3);
    }
    m.h.animate(dt, speed, false, false, false, now);
    // viena roka aiz muguras pie roktura (velk)
    m.h.rightArm.rotation.set(0.55, 0, -0.15);
    this.placeMechanic();
  }

  // ------------------------------------------------------------------ NPC braucēji
  buildRiders() {
    this.riders = this.cfg.riders.map((rc, k) => {
      const h = new Humanoid(LOOKS[k % LOOKS.length]);
      h.root.name = `v27-rider-${rc.id}`;
      const j = jackMesh(rc.id);
      j.name = `v27-rider-jack-${rc.id}`;
      const g = new THREE.Group();
      g.add(j, h.root);
      g.visible = false;
      this.root.add(g);
      const bubble = this.npcs.addStatic({ id: `${rc.id}-BUBBLE`, x: 0, z: 0, feet: 0, bubbleY: 2.1 });
      const entry = { kind: 'npc', id: rc.id, active: false, y0: 0, y1: 2.0, x0: 0, x1: 0, z0: 0, z1: 0 };
      this.physics.dynamic.push(entry);
      return { cfg: rc, h, j, g, bubble, entry, logic: null, kick: 0 };
    });
  }

  riderObb(x, z, yaw, grow = 0) {
    return { cx: x, cz: z, angle: yaw, hw: HW + grow, hd: HD + grow };
  }

  placeRider(r) {
    const p = r.logic.pose();
    r.x = p.x;
    r.z = p.z;
    r.yaw = p.yaw;
    r.j.position.set(p.x, 0, p.z);
    r.j.rotation.y = p.yaw;
    // braucējs stāv uz dakšām pie sūkņa (rideV), seja pret rokturi
    const s = toWorld(this.riderObb(p.x, p.z, p.yaw), 0, JACK.lifter.rideV);
    r.h.root.position.set(s.x, JACK.lifter.deck, s.z);
    r.h.root.rotation.y = p.yaw + Math.PI;
    r.bubble.x = s.x;
    r.bubble.z = s.z;
    const o = this.riderObb(p.x, p.z, p.yaw);
    Object.assign(r.entry, bounds(o), { obb: o });
  }

  // ------------------------------------------------------------------ trases marķējums
  /** Brīvais platums uz sāniem no punkta (līdz max m), lai vārtu stabi nestāv sienā vai ekipējumā. */
  freeSide(x, z, nx, nz, max) {
    let d = 0.6;
    while (d < max && !this.physics.blocked(x + nx * (d + 0.25), z + nz * (d + 0.25), 0, 0.2, 2.5)) d += 0.25;
    return d;
  }

  buildMarkers() {
    const tr = this.track;
    const C = this.cfg;
    this.markers = new THREE.Group();
    this.markers.name = 'v27-race-markers';
    this.markers.visible = false;
    this.root.add(this.markers);
    // grīdas bultas pa trases asi (ik 6 m)
    const arrowGeo = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, 0.55), new THREE.Vector2(0.45, -0.1), new THREE.Vector2(0.18, -0.1), new THREE.Vector2(0.18, -0.5), new THREE.Vector2(-0.18, -0.5), new THREE.Vector2(-0.18, -0.1), new THREE.Vector2(-0.45, -0.1)]));
    arrowGeo.rotateX(-Math.PI / 2);
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0xffd400, transparent: true, opacity: 0.85, depthWrite: false });
    const arrows = [];
    // v29: telpās un līkumos bultas biežāk (ik 2,5 m), lai apgriešanās virziens skaidrs
    for (let s = 4; s < tr.length - 2; s += tr.clearance(s) < 1.15 || tr.turnAt(s) > 0.5 ? 2.5 : 6) {
      const p = tr.at(s);
      const m = new THREE.Mesh(arrowGeo, arrowMat);
      m.position.set(p.x, 0.025, p.z);
      // ShapeGeometry „uz priekšu” (+y) pēc rotateX = −z; pagriež uz braukšanas virzienu
      m.rotation.y = Math.atan2(-p.dx, -p.dz);
      m.renderOrder = 2;
      this.markers.add(m);
      arrows.push(m);
    }
    this.arrows = arrows;
    // vārti katram kontrolpunktam: divi stabi + karodziņš; starta līnija
    const postGeo = new THREE.CylinderGeometry(0.09, 0.09, 2.6, 8);
    this.gates = C.checkpoints.map((cp, i) => {
      const s = tr.cpS[i];
      const p = tr.at(Math.max(0, s - 0.01));
      const nx = -p.dz;
      const nz = p.dx;
      const L = this.freeSide(cp.x, cp.z, nx, nz, cp.r);
      const R = this.freeSide(cp.x, cp.z, -nx, -nz, cp.r);
      const g = new THREE.Group();
      g.name = `v27-gate-${i}`;
      const mat = lam(0xff8c1a, { emissive: 0x331a00 });
      const a = new THREE.Mesh(postGeo, mat);
      a.position.set(cp.x + nx * L, 1.3, cp.z + nz * L);
      const b = new THREE.Mesh(postGeo, mat);
      b.position.set(cp.x - nx * R, 1.3, cp.z - nz * R);
      const width = L + R;
      const banner = new THREE.Mesh(new THREE.PlaneGeometry(width, 0.5), new THREE.MeshBasicMaterial({ map: bannerTexture(cp.finish ? 'FINISH' : String(i + 1), cp.finish ? 'checker' : '#ffd400'), side: THREE.DoubleSide }));
      banner.position.set(cp.x + (nx * (L - R)) / 2, 2.4, cp.z + (nz * (L - R)) / 2);
      banner.rotation.y = Math.atan2(nx, nz) + Math.PI / 2;
      const line = new THREE.Mesh(new THREE.PlaneGeometry(width, 0.25), new THREE.MeshBasicMaterial({ color: cp.finish ? 0xffffff : 0xffd400, transparent: true, opacity: 0.8, depthWrite: false }));
      line.rotation.x = -Math.PI / 2;
      line.rotation.z = Math.atan2(nx, nz) + Math.PI / 2;
      line.position.set(banner.position.x, 0.03, banner.position.z);
      g.add(a, b, banner, line);
      this.markers.add(g);
      return { g, mat, banner, line };
    });
    // starta līnija (rūtaina) pie režģa
    const st = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 5.6), new THREE.MeshBasicMaterial({ map: bannerTexture('', 'checker') }));
    st.rotation.x = -Math.PI / 2;
    st.position.set(C.grid.x - 1.4, 0.028, (C.grid.lanes[0] + C.grid.lanes[C.grid.lanes.length - 1]) / 2);
    st.name = 'v27-start-line';
    this.markers.add(st);
    this.buildCourseMarks();
  }

  /**
   * v29: slaloma un telpu marķējums – konusi (tikai vizuāli, bez sadursmēm), bultu zīmes pie lidmašīnām (uz kuru pusi
   * apbraukt), apgriešanās konuss telpas vidū, konusu līnija starp ieejas un izejas joslu, grīdas uzraksti IN / OUT.
   */
  buildCourseMarks() {
    const C = this.cfg;
    const tr = this.track;
    const coneMat = lam(0xff6a00, { emissive: 0x2a1000 });
    const bandMat = lam(0xffffff);
    const baseMat = lam(0x222222);
    const cone = (x, z, big = false) => {
      const k = big ? 1.5 : 1;
      const g = new THREE.Group();
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.17 * k, 0.55 * k, 14), coneMat);
      c.position.y = 0.03 + 0.275 * k;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.085 * k, 0.11 * k, 0.1 * k, 14), bandMat);
      band.position.y = 0.03 + 0.3 * k;
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.4 * k, 0.04, 0.4 * k), baseMat);
      base.position.y = 0.02;
      g.add(base, c, band);
      g.position.set(x, 0, z);
      g.name = 'v29-cone';
      this.markers.add(g);
      return g;
    };
    this.cones = [];
    // slaloms: konusi + zīme ar bultām uz pareizo pusi (zīme vērsta pret braucējiem, kas tuvojas kontrolpunktam)
    this.signs = (C.slalom || []).map((sl) => {
      for (const [x, z] of sl.cones) this.cones.push(cone(x, z));
      const cp = C.checkpoints[sl.cp];
      const s0 = tr.cpS[sl.cp];
      const a = tr.at(Math.max(0, s0 - 10));
      const b = tr.at(s0);
      const dl = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const d = { x: (b.x - a.x) / dl, z: (b.z - a.z) / dl };
      const right = { x: -d.z, z: d.x };
      const toCp = (cp.x - sl.sign.x) * right.x + (cp.z - sl.sign.z) * right.z;
      const g = new THREE.Group();
      g.name = `v29-slalom-sign-${sl.aircraft}`;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 8), lam(0x666a70));
      post.position.y = 0.75;
      const board = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.7), new THREE.MeshBasicMaterial({ map: chevronTexture(toCp > 0 ? 1 : -1, sl.aircraft), side: THREE.DoubleSide }));
      board.position.y = 1.75;
      g.add(post, board);
      g.position.set(sl.sign.x, 0, sl.sign.z);
      g.rotation.y = Math.atan2(-d.x, -d.z); // plaknes normāle (+z) → pret braucēju (−d)
      this.markers.add(g);
      return { g, aircraft: sl.aircraft, side: sl.side, arrow: toCp > 0 ? 'right' : 'left' };
    });
    // telpu apgriešanās: konuss centrā (lielāks), dalītājkonusi, IN / OUT uz grīdas
    for (const ta of C.turnarounds || []) {
      this.cones.push(cone(ta.pivot[0], ta.pivot[1], true));
      for (const [x, z] of ta.divider) this.cones.push(cone(x, z));
      for (const [label, p] of [['IN', ta.inArrow], ['OUT', ta.outArrow]]) {
        const q = tr.project(p[0], p[1]);
        const at = tr.at(q.s);
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), new THREE.MeshBasicMaterial({ map: floorLabelTexture(label), transparent: true, depthWrite: false }));
        m.rotation.x = -Math.PI / 2;
        m.rotation.z = Math.atan2(-at.dx, -at.dz);
        m.position.set(p[0], 0.032, p[1]);
        m.renderOrder = 3;
        m.name = `v29-${ta.room}-${label}`;
        this.markers.add(m);
      }
    }
  }

  updateMarkers(now) {
    const next = this.player?.progress.next ?? 0;
    this.gates.forEach((q, i) => {
      q.g.visible = i >= next;
      const isNext = i === next;
      q.mat.color.setHex(isNext ? 0x2ecc71 : 0xff8c1a);
      q.mat.emissive.setHex(isNext ? 0x0d4d22 : 0x331a00);
      q.line.material.opacity = isNext ? 0.55 + 0.35 * Math.sin(now * 6) ** 2 : 0.5;
      q.g.scale.y = 1;
    });
  }

  // ------------------------------------------------------------------ rokla RJ-RACE
  hideJack() {
    const it = this.jack;
    it.raceHidden = true;
    it.entry.active = false;
    const m = this.world?.movables.get(it.id);
    if (m) m.visible = false;
  }

  showJack() {
    const it = this.jack;
    it.raceHidden = false;
    it.entry.active = true;
    const m = this.world?.movables.get(it.id);
    if (m) m.visible = true;
  }

  // ------------------------------------------------------------------ dialogs
  /** Mehāniķa piedāvājums (dialogs). start – izsauc, ja spēlētājs piekrīt. */
  offer(dialog, start) {
    dialog.open({
      npc: this.cfg.mechanic.id,
      lines: [this.best[this.cfg.id] ? 'dlg.race.offerAgain' : 'dlg.race.offer'],
      choices: [
        { say: 'dlg.race.yes', fn: start },
        { say: 'dlg.race.no', reply: ['dlg.race.later'], end: true },
      ],
    });
  }

  // ------------------------------------------------------------------ sacīkstes
  get active() {
    return this.state !== 'idle';
  }

  /** Vai spēlētāja braukšana vēl bloķēta (atskaite). */
  frozen() {
    return this.state === 'countdown' || this.state === 'results';
  }

  start() {
    if (this.active || !this.jack) return { ok: false, reason: 'busy' };
    const C = this.cfg;
    const G = C.grid;
    const it = this.jack;
    const yaw = (G.yawDeg * Math.PI) / 180;
    // spēlētāja rokla vidējā joslā
    this.showJack();
    Object.assign(it, { x: G.x, z: G.lanes[G.playerLane], angle: yaw, vel: 0 });
    it.y = 0;
    this.movables.sync(it);
    if (!this.hooks.mount(it)) {
      this.hideJack();
      return { ok: false, reason: 'noRoom' };
    }
    this.hooks.onStart?.();
    this.mechNpc.bubbleTimer = 0; // mehāniķa piedāvājuma burbulis nepaliek virs noliktavas
    this.mechNpc.bubble?.classList.add('hidden');
    // NPC – pārējās joslas (sānu nobīde pret trases asi: pa labi no braukšanas virziena = pozitīva)
    const lanes = G.lanes.filter((_, i) => i !== G.playerLane);
    this.riders.forEach((r, k) => {
      const laneZ = lanes[k];
      const p0 = this.track.at(0);
      const right = { x: -p0.dz, z: p0.dx };
      const off = (laneZ - p0.z) * right.z + (G.x - p0.x) * right.x;
      r.logic = new NpcRider(this.track, r.cfg, { laneOffset: off, brake: C.brake, stuckSeconds: C.stuckSeconds, ghostSeconds: C.ghostSeconds, rng: this.rng || Math.random });
      r.kick = 0;
      r.g.visible = true;
      r.entry.active = true;
      this.placeRider(r);
    });
    this.player = { id: 'player', progress: new RiderProgress(C.checkpoints), s: 0 };
    this.state = 'countdown';
    this.guided = 0;
    this.timer = C.countdown;
    this.raceTime = 0;
    this.lastCount = null;
    this.result = null;
    this.markers.visible = true;
    this.log = [{ ev: 'start' }];
    this.updateMarkers(0);
    return { ok: true };
  }

  /** Spēlētāja s trasē (projekcija pašreizējā posmā). */
  playerS(st) {
    const n = this.player.progress.next;
    const lo = n > 0 ? this.track.cpS[n - 1] - 4 : 0;
    const hi = this.track.cpS[Math.min(n, this.track.cpS.length - 1)] + 4;
    return this.track.project(st.x, st.z, Math.max(0, lo), hi).s;
  }

  /** Vai NPC braucēja nākamā poza sadurtos ar spēlētāja roklu vai citu dinamisku šķērsli (ne citu braucēju). */
  /** v29: sānu nobīde apdzīšanai (m, kā NpcRider.extraOff) vai null, ja spēlētājs nav priekšā / nav vietas. */
  dodgeFor(r) {
    const pj = this.jack;
    if (!pj || pj.raceHidden || r.x == null) return null;
    const L = r.logic;
    const p = this.track.at(L.s);
    const rel = { x: pj.x - r.x, z: pj.z - r.z };
    const ahead = rel.x * p.dx + rel.z * p.dz;
    const side = rel.x * -p.dz + rel.z * p.dx; // + – spēlētājs pa labi
    if (ahead < -0.5 || ahead > 7 || Math.abs(side) > 1.1) return null;
    const room = this.track.clearance(L.s + Math.max(0, ahead)) - 0.45;
    if (room < 0.8) return null;
    const base = L.offsetAt(L.s) - L.extraOff;
    const want = side > 0 ? -1.15 : 1.15; // uz pretējo pusi no spēlētāja
    const tgt = Math.max(-room, Math.min(room, want)) - base;
    return tgt;
  }

  /** v29: vienīgo durvju zona (SMW office), kurā atrodas punkts, vai null. */
  doorAt(x, z) {
    return (this.cfg.singleDoors || []).find((d) => Math.hypot(x - d.x, z - d.z) <= d.r) || null;
  }

  riderBlocked(r, x, z, yaw, ns = null) {
    const o = this.riderObb(x, z, yaw, 0.08);
    const pj = this.jack;
    const live = pj && !pj.raceHidden;
    // v29: vienīgās durvis – NPC zonā ir „spoks” pret spēlētāju (nav aizsprostojuma); ienākošais NPC pagaida, kamēr spēlētājs
    // ir zonā (ne ilgāk par door.hold s, tad brauc cauri kā spoks)
    const here = r.logic ? this.doorAt(r.x ?? x, r.z ?? z) : null;
    const there = this.doorAt(x, z);
    if (there && !here && live && this.doorAt(pj.x, pj.z) === there && r.logic.holdT < there.hold) return 'hold';
    if (live && !here && !there && obbIntersectsObb(o, { cx: pj.x, cz: pj.z, angle: pj.angle, hw: pj.hw, hd: pj.hd })) {
      // v29: spēlētājs priekšā, apdzīt nevar (šaura vieta) – NPC īsi pagaida (hold ≤ 1 s, ne „iestrēdzis” → atpakaļ),
      // tad brauc cauri kā „spoks” (pass) – nav sastrēguma
      const fx0 = -Math.sin(yaw);
      const fz0 = -Math.cos(yaw);
      if ((pj.x - x) * fx0 + (pj.z - z) * fz0 > -0.2) return this.track.clearance(ns ?? r.logic.s) < 0.9 && r.logic.holdT < 1 ? 'hold' : 'pass'; // plašā vietā – uzreiz garām
      // (spēlētājs aiz NPC – NPC nebremzē)
    }
    const own = new Set(this.riders.map((q) => q.entry));
    for (const d of this.physics.dynamic) {
      if (!d.active || own.has(d) || d === pj?.entry || d === this.mechEntry) continue;
      if (d.y0 > 1.8 || d.y1 < 0.05) continue;
      if (d.obb ? obbIntersectsObb(o, d.obb) : obbIntersectsBox(o, d)) return true;
    }
    return false;
  }

  update(dt, now, st) {
    this.updateMechanic(dt, now, st);
    if (!this.active) return null;
    const C = this.cfg;
    let ev = null;
    if (this.state === 'countdown') {
      this.timer -= dt;
      const n = Math.ceil(this.timer);
      if (n !== this.lastCount && n > 0) { this.lastCount = n; ev = { type: 'count', n }; }
      if (this.timer <= 0) { this.state = 'racing'; this.goT = 1.2; ev = { type: 'go' }; this.log.push({ ev: 'go' }); }
    } else if (this.state === 'racing' || this.state === 'results') {
      this.raceTime += dt;
      if (this.goT > 0) this.goT -= dt;
    }
    // spēlētāja kontrolpunkti (tikai sacīkšu laikā)
    if (this.state === 'racing') {
      const pe = this.player.progress.check(st.x, st.z, this.raceTime);
      if (pe) {
        this.log.push({ ev: 'cp', who: 'player', cp: pe.cp, t: +this.raceTime.toFixed(2) });
        if (pe.finish) ev = this.finishPlayer();
        else ev = { type: 'cp', cp: pe.cp };
      }
      this.player.s = this.playerS(st);
    }
    // NPC braucēji
    const go = this.state === 'racing' || this.state === 'results';
    // v29: durvju vadotne spēlētāja roklai (SMW office 0,9 m)
    if (this.state === 'racing' && this.jack?.ridden && Math.abs(this.jack.vel || 0) > 0.1) {
      for (const d of C.singleDoors || []) {
        const p = d.guide && doorGuide(this.jack, d.guide, dt);
        if (p && !this.movables.collides(this.jack, p)) {
          Object.assign(this.jack, p);
          this.movables.sync(this.jack); // (spēlētāja vieta un rokla mesh – nākamajā driveRide kadrā)
          this.guided = (this.guided || 0) + dt;
          break;
        }
      }
    }
    for (const r of this.riders) {
      // v29: spēlētājs priekšā (≤ 7 m, sāniski ≤ 1,1 m) – NPC apdzen pa brīvāko pusi (ja trasē vieta), nevis uzbrauc virsū
      r.logic.dodge = go ? this.dodgeFor(r) : null;
      const e = r.logic.step(dt, {
        go, time: this.raceTime,
        isBlocked: (x, z, yaw, ns) => this.riderBlocked(r, x, z, yaw, ns),
        isFree: (x, z, yaw) => !this.riderBlocked(r, x, z, yaw) && Math.hypot(x - st.x, z - st.z) > 1.6,
      });
      if (e) this.log.push({ ev: 'cp', who: r.cfg.id, cp: e.cp, t: +this.raceTime.toFixed(2) });
      r.kick = (r.kick + dt / 0.55) % 1;
      this.placeRider(r);
      poseRider(r.h, r.kick, r.logic.v);
      r.inDoor = !!this.doorAt(r.x, r.z);
      // v29: finišējušie (stāv aiz finiša) – bez sadursmēm, lai neaizšķērso ceļu pārējiem
      r.entry.active = r.logic.ghostT <= 0 && !r.inDoor && !r.logic.progress.finished;
    }
    if (this.state === 'results') {
      this.timer -= dt;
      if (this.timer <= 0) this.end('finished');
    }
    this.updateMarkers(now);
    return ev;
  }

  finishPlayer() {
    const ahead = this.riders.filter((r) => r.logic.progress.finished && r.logic.progress.finishTime <= this.raceTime).length;
    const place = ahead + 1;
    const medal = medalFor(place);
    const prev = this.best[this.cfg.id];
    const improved = !prev || place < prev;
    if (improved) this.best[this.cfg.id] = place;
    this.result = { place, medal, time: +this.raceTime.toFixed(2), improved, best: this.best[this.cfg.id] };
    this.state = 'results';
    this.timer = this.cfg.resultsSeconds;
    this.log.push({ ev: 'finish', ...this.result });
    this.hooks.onFinish?.(this.result);
    return { type: 'finish', ...this.result };
  }

  standings(st) {
    const all = [this.player, ...this.riders.map((r) => ({ id: r.cfg.id, progress: r.logic.progress, s: r.logic.s }))];
    if (st && this.state !== 'results') this.player.s = this.playerS(st);
    return standings(all, this.track);
  }

  place(st) {
    if (this.result) return this.result.place;
    return this.standings(st).indexOf('player') + 1;
  }

  /** Kartes / 3D marķieris – nākamais kontrolpunkts. */
  target() {
    if (!this.active || !this.player || this.player.progress.finished) return null;
    const c = this.cfg.checkpoints[this.player.progress.next];
    return { x: c.x, z: c.z, level: 0 };
  }

  /** R sacīkšu laikā: spēlētājs atpakaļ trasē pie pēdējā kontrolpunkta (ne tālāk par nākamo). */
  respawnPlayer() {
    if (this.state !== 'racing' || !this.jack) return null;
    const n = this.player.progress.next;
    const s0 = n > 0 ? this.track.cpS[n - 1] : 0;
    const it = this.jack;
    for (const ds of [0.5, 2, 4, 6]) {
      const s = Math.min(s0 + ds, this.track.cpS[n] - 0.5);
      for (const off of [0, 0.8, -0.8]) {
        const p = this.track.at(s, off);
        const yaw = Math.atan2(-p.dx, -p.dz);
        const pose = { x: p.x, z: p.z, angle: yaw };
        if (this.movables.collides(it, pose)) continue;
        Object.assign(it, pose, { vel: 0 });
        this.movables.sync(it);
        this.hooks.syncJack?.();
        const rp = this.lifters.ridePoint(it);
        this.log.push({ ev: 'respawn', s: +s.toFixed(1), next: n });
        return { x: rp.x, z: rp.z, yaw, s, next: n };
      }
    }
    return null;
  }

  quit() {
    if (!this.active) return false;
    this.log.push({ ev: 'quit' });
    this.end('quit');
    return true;
  }

  end(reason) {
    const C = this.cfg;
    this.state = 'idle';
    this.hooks.release?.();
    const it = this.jack;
    it.ridden = false;
    it.vel = 0;
    it.hNow = undefined;
    this.hideJack();
    for (const r of this.riders) { r.g.visible = false; r.entry.active = false; r.logic = null; r.bubble.bubbleTimer = 0; }
    this.markers.visible = false;
    // brīva vieta pie noliktavas (returnSpot vai tuvākā brīvā apkārt)
    const R = C.returnSpot;
    let spot = { x: R.x, z: R.z };
    if (this.physics.blocked(R.x, R.z, 0, PLAYER.radius, PLAYER.height)) {
      outer: for (let d = 0.5; d <= 3; d += 0.5) for (let a = 0; a < 8; a++) {
        const x = R.x + Math.cos((a * Math.PI) / 4) * d;
        const z = R.z + Math.sin((a * Math.PI) / 4) * d;
        if (!this.physics.blocked(x, z, 0, PLAYER.radius, PLAYER.height)) { spot = { x, z }; break outer; }
      }
    }
    this.hooks.teleport?.(spot.x, spot.z, (R.yawDeg * Math.PI) / 180);
    const result = { reason, ...(this.result || {}) };
    this.log.push({ ev: 'end', reason });
    this.hooks.onEnd?.(result);
    return result;
  }

  // ------------------------------------------------------------------ HUD, žurnāls, saglabāšana
  /** HUD rindas (atslēgas + parametri) – main.js renderē #quest panelī. */
  hud(st) {
    if (!this.active) return null;
    const C = this.cfg;
    const p = this.player.progress;
    const lines = [];
    if (this.state === 'results' && this.result) {
      const r = this.result;
      lines.push({ key: r.medal ? `ui.race.medal.${r.medal}` : 'ui.race.place.final', params: { place: this.ordinal(r.place) }, cls: 'race-result' });
      lines.push({ key: 'ui.race.time', params: { time: r.time.toFixed(1) } });
      if (r.improved && r.medal) lines.push({ key: 'ui.race.newBest', cls: 'race-best' });
      return { titleKey: `race.${C.id}.title`, lines, big: null };
    }
    lines.push({ key: 'ui.race.checkpoint', params: { n: Math.min(p.next + 1, p.total), total: p.total }, cls: 'race-cp' });
    const nk = C.checkpoints[Math.min(p.next, p.total - 1)]?.key;
    if (nk) lines.push({ key: `ui.race.cp.${nk}`, cls: 'race-hint' }); // v29: kur jābrauc (slaloma puse / telpa)
    lines.push({ key: 'ui.race.place', params: { place: this.place(st), total: this.riders.length + 1 }, cls: 'race-place' });
    lines.push({ key: 'ui.race.time', params: { time: this.raceTime.toFixed(1) } });
    lines.push({ key: 'ui.race.keys' });
    const big = this.state === 'countdown' ? String(Math.max(1, Math.ceil(this.timer))) : this.goT > 0 ? this.t('ui.race.go') : null;
    return { titleKey: `race.${C.id}.title`, lines, big };
  }

  ordinal(n) {
    return this.t(`ui.race.ord.${n}`);
  }

  entries() {
    return raceEntries(this.best, RACES);
  }

  serialize() {
    return { best: { ...this.best } };
  }

  restore(s) {
    const b = s?.best || {};
    for (const [id, place] of Object.entries(b)) if (Number.isInteger(place) && place >= 1 && place <= 5) this.best[id] = place;
  }

  snapshot(st) {
    return {
      state: this.state,
      timer: +(this.timer || 0).toFixed(2),
      time: +(this.raceTime || 0).toFixed(2),
      player: this.player ? { next: this.player.progress.next, finished: this.player.progress.finished, log: this.player.progress.log.slice(), s: +this.player.s.toFixed(1) } : null,
      riders: this.riders.map((r) => (r.logic ? { id: r.cfg.id, style: r.cfg.style, finishTime: r.logic.progress.finishTime, holding: !!r.logic.holding, inDoor: !!r.inDoor, s: +r.logic.s.toFixed(1), v: +r.logic.v.toFixed(2), next: r.logic.progress.next, finished: r.logic.progress.finished, log: r.logic.progress.log.slice(), x: +r.x.toFixed(2), z: +r.z.toFixed(2), recoveries: r.logic.recoveries.slice(), visible: r.g.visible } : { id: r.cfg.id, visible: r.g.visible })),
      standings: this.active && this.player ? this.standings(st) : null,
      place: this.active && this.player ? this.place(st) : null,
      result: this.result,
      best: { ...this.best },
      jack: this.jack ? { x: +this.jack.x.toFixed(2), z: +this.jack.z.toFixed(2), hidden: !!this.jack.raceHidden, ridden: !!this.jack.ridden } : null,
      mechanic: { x: +this.mech.x.toFixed(2), z: +this.mech.z.toFixed(2), visible: this.mech.h.root.visible },
      markers: this.markers.visible,
      guided: +(this.guided || 0).toFixed(2),
      cones: this.cones?.length || 0,
      signs: (this.signs || []).map((q) => ({ aircraft: q.aircraft, side: q.side, arrow: q.arrow })),
      log: this.log.slice(-40),
    };
  }
}
