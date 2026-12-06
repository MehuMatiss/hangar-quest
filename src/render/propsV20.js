// v20: jaunie modeļi – konferenču galds, ģērbtuves veļa, paletes plaukti, detaļu statīvi, akvārijs, ESD aproces
// pārbaudes galds, avionikas bloki (LRU), caurlaižu punkta iekārta (metāla detektors, skeneris „Explosives Detection”,
// barjeras, apsargu posteņi), darbnīcu un biroju iekārta, paletes pacēlājs ar dakšām, kastes paletēs, tilta celtnis.
// Lokāli: u = x (gar platumu w), v = z (gar dziļumu d, +v – priekša), y – augstums.
import * as THREE from 'three';
import { addBox, addCyl, addBeam, makeI18nText, makeTextPlane, rng, hashString, mat } from './common.js';
import { Humanoid } from './character.js';

const STEEL = 0x8c959e;
const DARK = 0x2d3436;
const RACK_BLUE = 0x1f5fa8;
const RACK_ORANGE = 0xe8731c;
const CARDBOARD = 0xc49a6c;
const WOOD = 0xb08655;
const YELLOW = 0xf5c518;

/** Stāvošs cilvēks (darbinieks / apsargs). pose: 'work' – rokas uz priekšu pie galda, 'guard' – rokas aiz muguras, 'wand'. */
export function standingPerson(look, pose = 'work') {
  const p = new Humanoid(look);
  p.root.name = 'standing-worker';
  if (pose === 'work') {
    p.leftArm.rotation.set(-0.85, 0, 0.1);
    p.rightArm.rotation.set(-0.7, 0, -0.1);
    p.torso.rotation.x = 0.12;
    p.head.rotation.x = 0.25;
  } else if (pose === 'guard') {
    p.leftArm.rotation.set(0.35, 0, 0.15);
    p.rightArm.rotation.set(0.35, 0, -0.15);
  } else if (pose === 'wand') {
    p.rightArm.rotation.set(-0.9, 0, -0.15);
    p.leftArm.rotation.set(0.1, 0, 0.08);
    const wand = new THREE.Group();
    addBox(wand, 0x1b1b1b, 0.05, 0.05, 0.28, 0, 0, 0.05);
    addBox(wand, 0x111111, 0.07, 0.03, 0.2, 0, 0, 0.27);
    addBox(wand, 0x2ecc71, 0.02, 0.01, 0.02, 0, 0.03, -0.02, { emissive: 0x2ecc71 });
    wand.position.y = -0.04;
    wand.rotation.x = 1.4;
    p.rightHand.add(wand);
  }
  return p.root;
}

/** Darbinieks pie galda: galds −v pusē (dziļums tableD), cilvēks +v pusē, seja pret galdu. Atgriež galda centra v. */
function addWorker(g, e, tableD) {
  if (!e.worker) return 0;
  const p = standingPerson(e.worker.look, e.worker.pose || 'work');
  p.position.set(e.worker.u ?? 0, 0, e.d / 2 - 0.3);
  p.rotation.y = Math.PI; // seja uz −v (pret galdu)
  g.add(p);
  return -e.d / 2 + tableD / 2;
}

function label(g, key, { width, aspect = 4, color = '#ffffff', bg = '#1f3b63', x = 0, y = 1, z = 0, ry = 0, text = null }) {
  const lab = text ? makeTextPlane(text, { width, aspect, color, bg }) : makeI18nText([{ key }], { width, aspect, color, bg });
  lab.position.set(x, y, z);
  lab.rotation.y = ry;
  g.add(lab);
  return lab;
}

// ---------------------------------------------------------------- birojs, sanāksmes
function chair(g, x, z, yaw, col = 0x2c3e50) {
  const c = new THREE.Group();
  c.position.set(x, 0, z);
  c.rotation.y = yaw;
  addCyl(c, 0x1b1b1b, 0.25, 0.03, 0, 0.05, 0, 'y');
  addCyl(c, 0x7f8c8d, 0.03, 0.38, 0, 0.24, 0, 'y');
  addBox(c, col, 0.48, 0.07, 0.46, 0, 0.47, 0);
  addBox(c, col, 0.46, 0.5, 0.06, 0, 0.78, -0.22);
  g.add(c);
  return c;
}

/** Garš konferenču galds ar krēsliem abās garajās malās un galos; attendees – krēsli, kuros sēž cilvēki. */
function conferenceTable(g, e) {
  const tw = e.w - 1.3;
  const td = e.d - 1.5;
  addBox(g, 0x5d4632, tw, 0.06, td, 0, 0.74, 0);
  addBox(g, 0x3e2f22, tw - 0.1, 0.02, td - 0.1, 0, 0.705, 0);
  for (const x of [-tw / 2 + 0.6, tw / 2 - 0.6]) addBox(g, 0x2d2d2d, 0.12, 0.7, td - 0.4, x, 0.35, 0);
  addBox(g, 0x2d2d2d, tw - 1.2, 0.08, 0.1, 0, 0.4, 0);
  // krēsli: 7 katrā garajā pusē + 1 katrā galā (16) – indeksi 0…6 ziemeļos, 7…13 dienvidos, 14, 15 galos
  const seats = [];
  const n = 7;
  for (let i = 0; i < n; i++) seats.push({ x: -tw / 2 + (tw * (i + 0.5)) / n, z: -td / 2 - 0.42, yaw: 0 });
  for (let i = 0; i < n; i++) seats.push({ x: -tw / 2 + (tw * (i + 0.5)) / n, z: td / 2 + 0.42, yaw: Math.PI });
  seats.push({ x: -tw / 2 - 0.42, z: 0, yaw: Math.PI / 2 }, { x: tw / 2 + 0.42, z: 0, yaw: -Math.PI / 2 });
  const busy = new Map((e.attendees || []).map((a) => [a.seat, a]));
  seats.forEach((s, i) => {
    chair(g, s.x, s.z, s.yaw, 0x1f2d3d);
    const a = busy.get(i);
    if (a && !e.liveAttendees) { // v27: liveAttendees – tēlus veido aina (src/game/meetingRoom.js)
      const p = new Humanoid(a.look);
      p.sit(0.48);
      p.root.position.set(s.x + Math.sin(s.yaw) * 0.05, 0, s.z + Math.cos(s.yaw) * 0.05);
      p.root.rotation.y = s.yaw;
      g.add(p.root);
    }
  });
  // klēpjdatori, ūdens pudeles, papīri
  const r = rng(hashString(e.id));
  for (let i = 0; i < n; i++) {
    const x = -tw / 2 + (tw * (i + 0.5)) / n;
    if (r() < 0.6) addBox(g, 0x34495e, 0.32, 0.02, 0.22, x, 0.78, -td / 2 + 0.25);
    if (r() < 0.5) addCyl(g, 0x9fd3ff, 0.03, 0.2, x + 0.2, 0.87, td / 2 - 0.2, 'y', { transparent: true, opacity: 0.7 });
    if (r() < 0.5) addBox(g, 0xffffff, 0.21, 0.005, 0.29, x - 0.1, 0.775, td / 2 - 0.3);
  }
  addCyl(g, DARK, 0.12, 0.05, 0, 0.8, 0, 'y'); // konferenču skaļrunis
}

/** Ekrāns pie sienas (priekša +v). lines – fiksēts teksts uz ekrāna. */
function tvScreen(g, e) {
  const y0 = e.mountY ?? 1.1;
  addBox(g, 0x111111, e.w, e.h, 0.05, 0, y0 + e.h / 2, 0.025);
  const lines = e.lines || ['H04'];
  const s = makeTextPlane(lines, { width: e.w - 0.1, aspect: (e.w - 0.1) / (e.h - 0.1), color: '#ffffff', bg: '#1d4f91' });
  s.position.set(0, y0 + e.h / 2, 0.052);
  g.add(s);
}

/** Marķieru tāfele (priekša +v). */
function whiteboard(g, e) {
  const y0 = e.mountY ?? 0.9;
  addBox(g, 0xb0b7bd, e.w + 0.06, e.h + 0.06, 0.03, 0, y0 + e.h / 2, 0.015);
  const s = makeTextPlane(e.lines || [''], { width: e.w, aspect: e.w / e.h, color: '#1f3b63', bg: '#fbfbf8' });
  s.position.set(0, y0 + e.h / 2, 0.035);
  g.add(s);
  addBox(g, 0x9aa0a6, e.w * 0.8, 0.03, 0.08, 0, y0 - 0.02, 0.06);
  for (const [i, c] of [0xc0392b, 0x2471a3, 0x1e8449].entries()) addCyl(g, c, 0.01, 0.12, -0.3 + i * 0.15, y0 + 0.01, 0.07, 'x');
}

function cctvWall(g, e) {
  const y0 = e.mountY ?? 1.0;
  const cols = 3;
  const rows = 2;
  const cw = e.w / cols;
  const ch = e.h / rows;
  const tints = ['#24343f', '#2f3e2a', '#3a2f2a', '#26303b', '#2b2b38', '#33302a'];
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const x = -e.w / 2 + cw * (i + 0.5);
      const y = y0 + ch * (j + 0.5);
      addBox(g, 0x111111, cw - 0.03, ch - 0.03, 0.05, x, y, 0.025);
      const cam = makeTextPlane([`CAM ${j * cols + i + 1}`, ['GATE', 'BAY 1', 'BAY 2', 'CHECKPOINT', 'LOBBY', 'APRON'][j * cols + i]], { width: cw - 0.1, aspect: (cw - 0.1) / (ch - 0.1), color: '#cfe8cf', bg: tints[(i + j * cols) % tints.length] });
      cam.position.set(x, y, 0.052);
      g.add(cam);
    }
  }
}

// ---------------------------------------------------------------- ģērbtuve (veļa)
const WORKWEAR = [0x1f3a5f, 0x24466e, 0x2f6fb5, 0x1f3a5f, 0xff7a1a, 0xd9ff3d];
/** Salocītu darba drēbju kaudze (u, v centrs, y apakša). */
function foldedStack(g, x, y, z, n, r) {
  for (let i = 0; i < n; i++) {
    const c = WORKWEAR[Math.floor(r() * WORKWEAR.length)];
    addBox(g, c, 0.36 + r() * 0.04, 0.055, 0.28, x + (r() - 0.5) * 0.03, y + 0.03 + i * 0.058, z + (r() - 0.5) * 0.02);
  }
}

function laundryShelf(g, e) {
  const { w, d, h } = e;
  const r = rng(hashString(e.id));
  for (const x of [-w / 2 + 0.02, w / 2 - 0.02]) addBox(g, 0xd5d8dc, 0.03, h, d, x, h / 2, 0);
  addBox(g, 0xd5d8dc, w, h, 0.02, 0, h / 2, -d / 2 + 0.01);
  for (const y of [0.1, 0.55, 1.0, 1.45, h - 0.02]) addBox(g, 0xe9ecef, w - 0.04, 0.025, d - 0.02, 0, y, 0);
  for (const y of [0.1, 0.55, 1.0, 1.45]) for (const x of [-w / 2 + 0.3, 0, w / 2 - 0.3]) foldedStack(g, x, y + 0.012, 0.02, 3 + Math.floor(r() * 4), r);
  if (e.labelKey) label(g, e.labelKey, { width: Math.min(1.2, w - 0.1), aspect: 6, bg: '#1e7a4c', y: h + 0.12, z: 0 });
}

/** Pīts veļas grozs ar netīrām darba drēbēm. */
function laundryBasket(g, e) {
  const { w, d, h } = e;
  const wick = 0xb98a4e;
  addBox(g, shadeHex(wick, 0.8), w - 0.06, 0.04, d - 0.06, 0, 0.03, 0);
  for (const [sx, sz, ww, dd] of [[0, -1, w, 0.03], [0, 1, w, 0.03], [-1, 0, 0.03, d], [1, 0, 0.03, d]]) {
    const b = addBox(g, wick, ww, h - 0.08, dd, sx * (w / 2 - 0.015), (h - 0.08) / 2 + 0.02, sz * (d / 2 - 0.015));
    b.rotation.x = sz * 0.06;
  }
  for (let k = 0; k < 4; k++) addBox(g, shadeHex(wick, 0.7), w + 0.01, 0.015, d + 0.01, 0, 0.12 + k * 0.12, 0);
  // drēbes pāri malai
  addBox(g, 0x24466e, w - 0.12, 0.14, d - 0.12, 0, h - 0.1, 0);
  const sleeve = addBox(g, 0x1f3a5f, 0.12, 0.3, 0.12, w / 2 - 0.02, h - 0.12, 0.05);
  sleeve.rotation.z = -0.6;
  addBox(g, 0xff7a1a, 0.3, 0.05, 0.2, -0.05, h - 0.02, -0.05);
  for (const s of [-1, 1]) addBox(g, wick, 0.12, 0.03, 0.04, s * (w / 2 - 0.02), h + 0.02, 0);
  if (e.labelKey) label(g, e.labelKey, { width: 0.5, aspect: 3.5, bg: '#7d5a3a', y: h * 0.5, z: d / 2 + 0.02 });
}

/** Ģērbtuves sols ar drēbēm: salocīta jaka, kombinezons, ķivere, zābaki zem sola. */
function garmentBench(g, e) {
  const { w, d } = e;
  addBox(g, WOOD, w, 0.05, d, 0, 0.45, 0);
  for (const x of [-w / 2 + 0.15, w / 2 - 0.15]) addBox(g, 0x7f8c8d, 0.05, 0.43, d - 0.08, x, 0.215, 0);
  const r = rng(hashString(e.id));
  foldedStack(g, -w / 2 + 0.35, 0.475, 0, 3, r);
  // izklāts kombinezons
  addBox(g, 0x1f3a5f, 0.7, 0.03, 0.34, 0.15, 0.49, 0);
  addBox(g, 0xd5d8dc, 0.7, 0.031, 0.03, 0.15, 0.495, 0.06);
  const leg = addBox(g, 0x1f3a5f, 0.5, 0.025, 0.13, 0.65, 0.49, 0.08);
  leg.rotation.y = 0.2;
  // dzeltena veste un ķivere
  addBox(g, 0xd9ff3d, 0.4, 0.03, 0.3, w / 2 - 0.3, 0.49, -0.02);
  const hat = addCyl(g, YELLOW, 0.13, 0.11, w / 2 - 0.3, 0.56, 0.03, 'y');
  hat.scale.y = 0.11;
  // zābaki zem sola
  for (const x of [-0.2, 0.0]) addBox(g, 0x222222, 0.11, 0.14, 0.28, x, 0.07, 0.06);
}

function shadeHex(hex, k) {
  return new THREE.Color(hex).multiplyScalar(k).getHex();
}

// ---------------------------------------------------------------- noliktava, angārs
/** Paletes plaukts (stāvplaukts): zili statņi, oranžas sijas, paletes ar kastēm 3 līmeņos. */
function storageRack(g, e) {
  const { w, d, h } = e;
  const r = rng(hashString(e.id));
  const bays = Math.max(1, Math.round(w / 1.8));
  for (let i = 0; i <= bays; i++) {
    const x = -w / 2 + 0.05 + ((w - 0.1) * i) / bays;
    for (const z of [-d / 2 + 0.05, d / 2 - 0.05]) addBox(g, RACK_BLUE, 0.08, h, 0.08, x, h / 2, z);
    for (let y = 0.4; y < h; y += 0.6) addBeam(g, RACK_BLUE, [x, y, -d / 2 + 0.06], [x, y + 0.5, d / 2 - 0.06], 0.03);
  }
  const levels = [0.15, h * 0.37, h * 0.7];
  for (const y of levels) {
    if (y > 0.2) for (const z of [-d / 2 + 0.05, d / 2 - 0.05]) addBox(g, RACK_ORANGE, w, 0.1, 0.06, 0, y, z);
    for (let i = 0; i < bays; i++) {
      const x0 = -w / 2 + 0.05 + ((w - 0.1) * i) / bays;
      const bw = (w - 0.1) / bays;
      if (r() < 0.15) continue;
      addBox(g, WOOD, bw - 0.25, 0.12, d - 0.15, x0 + bw / 2, y + 0.11, 0);
      const bh = 0.35 + r() * (h * 0.3 - 0.45);
      const col = r() < 0.6 ? CARDBOARD : r() < 0.5 ? 0x4a78b5 : 0x7f8c8d;
      addBox(g, col, bw - 0.35, bh, d - 0.25, x0 + bw / 2, y + 0.17 + bh / 2, 0);
      addBox(g, 0xffffff, 0.2, 0.12, 0.005, x0 + bw / 2, y + 0.17 + bh * 0.6, d / 2 - 0.12);
    }
  }
  // drošības norobežotājs (dzeltens) apakšā
  addBox(g, YELLOW, w, 0.12, 0.08, 0, 0.06, d / 2 + 0.02);
}

/** Kastu grupa uz paletēm (dažādi izmēri, dzeltenas siksnas). */
function boxGroup(g, e) {
  const { w, d } = e;
  const r = rng(hashString(e.id) + (e.variant || 0));
  const n = 2;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (w / n) * (i + 0.5);
    addBox(g, WOOD, w / n - 0.1, 0.14, d, x, 0.07, 0);
    let y = 0.14;
    const layers = 1 + Math.floor(r() * 2);
    for (let k = 0; k < layers; k++) {
      const bh = 0.35 + r() * 0.3;
      const bw = w / n - 0.2 - r() * 0.15;
      addBox(g, k % 2 ? 0xb38a5a : CARDBOARD, bw, bh, d - 0.12 - r() * 0.1, x, y + bh / 2, 0);
      addBox(g, 0xf1c40f, bw + 0.005, 0.03, 0.02, x, y + bh * 0.5, d / 2 - 0.05);
      y += bh;
    }
    addBox(g, 0xffffff, 0.22, 0.15, 0.005, x, 0.5, d / 2 - 0.04);
  }
}

/** Detaļu statīvi: engine – dzinējs uz transportēšanas ratiem, flap – aizplāksnis uz statīva, gear – šasijas statne. */
function partCradle(g, e) {
  const { w, d, h } = e;
  const v = e.variant || 'engine';
  const frame = 0x2c5aa0;
  // pamatne ar riteņiem
  addBox(g, frame, w - 0.1, 0.12, 0.12, 0, 0.25, -d / 2 + 0.12);
  addBox(g, frame, w - 0.1, 0.12, 0.12, 0, 0.25, d / 2 - 0.12);
  for (const x of [-w / 2 + 0.12, w / 2 - 0.12]) addBox(g, frame, 0.12, 0.12, d - 0.1, x, 0.25, 0);
  for (const x of [-w / 2 + 0.15, w / 2 - 0.15]) for (const z of [-d / 2 + 0.15, d / 2 - 0.15]) {
    addCyl(g, 0x1b1b1b, 0.1, 0.07, x, 0.1, z, 'x');
    addBox(g, 0x7f8c8d, 0.04, 0.12, 0.04, x, 0.2, z);
  }
  addBox(g, YELLOW, 0.1, 0.06, 0.5, 0, 0.3, d / 2 + 0.2); // vilkšanas stienis
  if (v === 'engine') {
    // šūpulis: divi U balsti, dzinēja korpuss (nacelle bez pārsega) ar ventilatoru priekšā
    for (const z of [-d / 2 + 0.9, d / 2 - 0.9]) {
      addBox(g, frame, w - 0.3, 0.12, 0.14, 0, 0.45, z);
      for (const x of [-w / 2 + 0.3, w / 2 - 0.3]) addBox(g, frame, 0.12, 0.9, 0.14, x, 0.85, z);
    }
    const r = Math.min(w / 2 - 0.2, h / 2 - 0.2);
    const cy = 0.45 + r + 0.05;
    const body = addCyl(g, 0xa7adb3, r, d - 0.7, 0, cy, 0, 'z');
    body.scale.set(r, d - 0.7, r);
    addCyl(g, 0x5d6d7e, r * 1.02, 0.25, 0, cy, -(d - 0.7) / 2 + 0.2, 'z');
    const fan = addCyl(g, 0x2c3e50, r * 0.92, 0.04, 0, cy, -(d - 0.7) / 2 - 0.01, 'z');
    fan.scale.set(r * 0.92, 0.04, r * 0.92);
    addCyl(g, 0xd5d8dc, r * 0.25, 0.06, 0, cy, -(d - 0.7) / 2 - 0.03, 'z');
    addCyl(g, 0x6e4b2a, r * 0.6, 0.4, 0, cy, (d - 0.7) / 2 + 0.1, 'z');
    for (let i = 0; i < 6; i++) addBox(g, 0xd35400, 0.05, 0.05, d - 1.2, Math.cos(i) * r * 0.98, cy + Math.sin(i) * r * 0.98, 0); // vadi / caurules
    const tag = makeTextPlane(['ENGINE STAND', 'CFM56 – U/S'], { width: 0.9, aspect: 2.2, color: '#ffffff', bg: '#c0392b' });
    tag.position.set(w / 2 - 0.05, 0.6, 0);
    tag.rotation.y = Math.PI / 2;
    g.add(tag);
  } else if (v === 'flap') {
    for (const x of [-w / 2 + 0.6, 0, w / 2 - 0.6]) {
      addBox(g, frame, 0.1, h - 0.4, 0.1, x, 0.3 + (h - 0.4) / 2, 0);
      addBox(g, 0x1b1b1b, 0.18, 0.08, 0.4, x, h - 0.15, 0);
    }
    const flap = addBox(g, 0xdfe6e9, w - 0.2, 0.18, d - 0.35, 0, h - 0.02, 0);
    flap.rotation.x = -0.12;
    addBox(g, 0x95a5a6, w - 0.25, 0.04, 0.12, 0, h + 0.06, d / 2 - 0.25);
    const tag = makeTextPlane(['FLAP', 'P/N D57-1207'], { width: 0.7, aspect: 2.2, color: '#1b1b1b', bg: '#f5c518' });
    tag.position.set(0, 0.6, d / 2 + 0.01);
    g.add(tag);
  } else {
    // šasijas statne: vertikāls amortizators ar dakšu un ritenis blakus
    addBox(g, frame, w - 0.3, 0.1, d - 0.4, 0, 0.36, 0);
    addCyl(g, 0xbdc3c7, 0.12, h - 0.7, 0, 0.4 + (h - 0.7) / 2, -0.3, 'y');
    addCyl(g, 0x7f8c8d, 0.16, 0.6, 0, h - 0.4, -0.3, 'y');
    addBox(g, 0x95a5a6, 0.5, 0.12, 0.2, 0, 0.55, -0.3);
    const tyre = addCyl(g, 0x1b1b1b, 0.55, 0.38, 0, 0.98, 0.55, 'x');
    tyre.scale.set(0.55, 0.38, 0.55);
    addCyl(g, 0xbdc3c7, 0.3, 0.4, 0, 0.98, 0.55, 'x').scale.set(0.3, 0.4, 0.3);
    for (const x of [-0.35, 0.35]) addBox(g, frame, 0.08, 0.7, 0.08, x, 0.7, 0.55);
  }
}

/** Garš darba galds (var būt ar strādnieku +v pusē). */
function longWorktable(g, e) {
  const td = 0.9;
  const vc = addWorker(g, e, td);
  const { w } = e;
  addBox(g, 0x7a5c3e, w, 0.06, td, 0, 0.92, vc);
  for (const x of [-w / 2 + 0.08, w / 2 - 0.08]) for (const z of [vc - td / 2 + 0.08, vc + td / 2 - 0.08]) addBox(g, 0x5d6d7e, 0.06, 0.89, 0.06, x, 0.445, z);
  addBox(g, 0x5d6d7e, w - 0.2, 0.04, td - 0.2, 0, 0.18, vc);
  const r = rng(hashString(e.id));
  // uz galda: detaļa, instrumentu kaste, papīri, kastītes
  addBox(g, 0xc0392b, 0.5, 0.2, 0.25, -w / 2 + 0.5, 1.05, vc - 0.15);
  addBox(g, 0xbdc3c7, 0.7, 0.08, 0.4, 0.2, 0.99, vc);
  addBox(g, 0xffffff, 0.21, 0.005, 0.3, w / 2 - 0.5, 0.955, vc + 0.1);
  for (let i = 0; i < 3; i++) addBox(g, CARDBOARD, 0.3 + r() * 0.2, 0.25, 0.3, -w / 2 + 1.3 + i * 0.45, 0.32, vc);
  addCyl(g, 0x2f6fb5, 0.03, 0.4, w / 2 - 0.2, 1.2, vc - 0.35, 'y'); // lampas statnis
  addBox(g, 0x2f6fb5, 0.3, 0.04, 0.12, w / 2 - 0.3, 1.4, vc - 0.3);
}

/** Kalibrēšanas galds: dinamometrisko atslēgu testeris, mērinstrumenti, dators. */
function calibrationBench(g, e) {
  const td = 0.8;
  const vc = addWorker(g, e, td);
  const { w } = e;
  addBox(g, 0x95a5a6, w, 0.05, td, 0, 0.9, vc);
  addBox(g, 0x5d6d7e, w, 0.85, 0.05, 0, 0.45, vc - td / 2 + 0.03);
  for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) addBox(g, 0x5d6d7e, 0.06, 0.88, td - 0.06, x, 0.44, vc);
  // testeris
  addBox(g, 0x2c3e50, 0.5, 0.22, 0.35, -w / 2 + 0.45, 1.04, vc);
  addBox(g, 0x1abc9c, 0.2, 0.08, 0.005, -w / 2 + 0.45, 1.07, vc + 0.178, { emissive: 0x0e6655 });
  addBox(g, 0x7f8c8d, 0.6, 0.03, 0.03, -w / 2 + 0.95, 1.0, vc); // atslēga testerī
  // mērinstrumenti
  addBox(g, 0xf1c40f, 0.25, 0.12, 0.15, 0.1, 1.0, vc - 0.1);
  addBox(g, 0x1b1b1b, 0.2, 0.2, 0.15, 0.45, 1.03, vc + 0.05);
  addBox(g, 0x3c8dbc, 0.45, 0.3, 0.03, w / 2 - 0.4, 1.2, vc - 0.25, { emissive: 0x1d4f73 });
  const tag = makeTextPlane(['CALIBRATION'], { width: 0.9, aspect: 6, color: '#ffffff', bg: '#16a085' });
  tag.position.set(0, 1.45, vc - td / 2 + 0.06);
  g.add(tag);
  addBox(g, 0x5d6d7e, w, 0.05, 0.05, 0, 1.38, vc - td / 2 + 0.03);
}

// ---------------------------------------------------------------- avionika
/** Avionikas bloki (LRU) plauktā: melni / pelēki korpusi ar priekšējiem paneļiem, savienotājiem un daļu etiķetēm. */
export function addLRUs(g, w, d, ys, seed) {
  const r = rng(seed);
  const names = ['FMGC', 'ADIRU', 'VHF', 'DMC', 'ELAC', 'SEC', 'FWC', 'MCDU', 'ATC', 'WXR', 'GPWS', 'DFDR'];
  for (const y of ys) {
    let x = -w / 2 + 0.08;
    while (x < w / 2 - 0.25) {
      const bw = 0.13 + r() * 0.16;
      if (x + bw > w / 2 - 0.06) break;
      const bh = 0.17 + r() * 0.14;
      const bd = Math.min(d - 0.06, 0.32 + r() * 0.12);
      const col = r() < 0.55 ? 0x1f2328 : r() < 0.5 ? 0x5a6470 : 0x8a7a5a;
      addBox(g, col, bw, bh, bd, x + bw / 2, y + 0.02 + bh / 2, 0);
      addBox(g, 0xaab2bb, bw - 0.02, 0.03, 0.006, x + bw / 2, y + 0.02 + bh * 0.75, bd / 2 + 0.003); // rokturis
      addCyl(g, 0xd4af37, 0.018, 0.02, x + bw / 2, y + 0.02 + bh * 0.35, bd / 2 + 0.006, 'z'); // savienotājs
      if (r() < 0.5) addBox(g, 0xffffff, bw * 0.7, 0.04, 0.004, x + bw / 2, y + 0.02 + bh * 0.55, bd / 2 + 0.004);
      if (r() < 0.25) addBox(g, 0xe74c3c, 0.05, 0.05, 0.004, x + bw / 2 + bw * 0.3, y + 0.02 + bh * 0.2, bd / 2 + 0.005); // „U/S” birka
      x += bw + 0.04;
    }
  }
  return names;
}

/** ESD aproces pārbaudes galds: aproce ar spirālvadu, testeris ar pirksta pogu un indikatoriem, zemējuma punkts, uzraksts. */
function esdTestTable(g, e) {
  const { w, d } = e;
  const top = 0.9;
  addBox(g, 0x2e86c1, w, 0.04, d, 0, top, 0); // zils ESD paklājs
  addBox(g, 0x7f8c8d, w + 0.02, 0.03, d + 0.02, 0, top - 0.035, 0);
  for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) for (const z of [-d / 2 + 0.05, d / 2 - 0.05]) addBox(g, 0x5d6d7e, 0.05, top - 0.05, 0.05, x, (top - 0.05) / 2, z);
  // aizmugurējais panelis ar uzrakstu
  addBox(g, 0xe9ecef, w, 0.5, 0.03, 0, top + 0.27, -d / 2 + 0.02);
  label(g, e.labelKey || 'world.esdTest', { width: w - 0.1, aspect: 6.5, color: '#1b1b1b', bg: '#f5c518', y: top + 0.36, z: -d / 2 + 0.04 });
  // testeris: korpuss, pirksta plāksne, PASS / FAIL indikatori, aproces ligzda
  const tx = 0.25;
  addBox(g, 0x1b1b1b, 0.34, 0.16, 0.24, tx, top + 0.1, -0.08);
  addBox(g, 0xbdc3c7, 0.1, 0.012, 0.1, tx - 0.08, top + 0.185, -0.03); // pirksta plāksne
  addBox(g, 0x2ecc71, 0.05, 0.03, 0.01, tx + 0.06, top + 0.15, 0.045, { emissive: 0x27ae60 });
  addBox(g, 0xe74c3c, 0.05, 0.03, 0.01, tx + 0.12, top + 0.15, 0.045, { emissive: 0x6e1b14 });
  addCyl(g, 0xd4af37, 0.012, 0.02, tx - 0.12, top + 0.1, 0.045, 'z');
  const ttag = makeTextPlane(['TESTER', 'PASS  FAIL'], { width: 0.3, aspect: 2.6, color: '#ffffff', bg: '#1b1b1b' });
  ttag.position.set(tx, top + 0.21, 0.043);
  ttag.rotation.x = -0.4;
  g.add(ttag);
  // aproce uz neliela statīva (rokas atdarinājums) – zaļa / melna aproce ar spiedpogu un biezs spirālvads līdz testerim
  const wx = -0.35;
  addBox(g, 0x5d6d7e, 0.16, 0.02, 0.16, wx, top + 0.03, 0.02);
  addCyl(g, 0xe0b48f, 0.04, 0.22, wx, top + 0.15, 0.02, 'y'); // „plaukstas locītava”
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.02, 10, 24), mat(0x1f7a3a));
  band.position.set(wx, top + 0.16, 0.02);
  band.rotation.x = Math.PI / 2;
  g.add(band);
  addBox(g, 0xd4af37, 0.04, 0.04, 0.03, wx, top + 0.16, 0.085); // spiedpoga (snap)
  const cord = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    cord.push(new THREE.Vector3(wx + (tx - 0.12 - wx) * t, top + 0.16 - t * 0.06 + Math.sin(t * Math.PI) * 0.05, 0.085 + Math.sin(t * Math.PI) * 0.12 - t * 0.04));
  }
  const curve = new THREE.CatmullRomCurve3(cord);
  const coil = new THREE.Mesh(new THREE.TubeGeometry(curve, 60, 0.012, 6, false), mat(0x111111));
  g.add(coil);
  for (let i = 1; i < 14; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 5, 10), mat(0x1b1b1b));
    ring.position.copy(curve.getPoint(i / 14));
    ring.lookAt(curve.getPoint(Math.min(1, i / 14 + 0.02)).add(new THREE.Vector3(0, 0, 0)));
    g.add(ring);
  }
  // zemējuma vads uz galda stūri (zaļi dzeltens) un pēdas plāksne uz grīdas
  addCyl(g, 0x2ecc71, 0.008, top - 0.05, w / 2 - 0.08, (top - 0.05) / 2, d / 2 - 0.08, 'y');
  addBox(g, 0x2e86c1, 0.5, 0.01, 0.35, 0, 0.005, d / 2 + 0.25);
  addBox(g, 0xf1c40f, 0.06, 0.04, 0.04, w / 2 - 0.08, top - 0.02, d / 2 - 0.08);
}

/** Akvārijs uz skapīša: stikla tvertne ar ūdeni, smiltis, augi, akmeņi, zivtiņas, apgaismojuma vāks. */
function aquarium(g, e) {
  const { w, d, h } = e;
  const cab = 0.75;
  addBox(g, 0x2c2c34, w, cab, d, 0, cab / 2, 0);
  for (const x of [-w / 4, w / 4]) addBox(g, 0x3b3b46, w / 2 - 0.06, cab - 0.1, 0.01, x, cab / 2, d / 2 + 0.005);
  const th = h - cab - 0.06;
  const gy = cab + th / 2;
  const water = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, th - 0.06, d - 0.04), new THREE.MeshLambertMaterial({ color: 0x3aa6c8, transparent: true, opacity: 0.45, emissive: 0x0c3a4a }));
  water.position.set(0, gy - 0.03, 0);
  g.add(water);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(w, th, d), new THREE.MeshLambertMaterial({ color: 0xcfe8f0, transparent: true, opacity: 0.18, depthWrite: false }));
  glass.position.set(0, gy, 0);
  g.add(glass);
  addBox(g, 0xd9c79a, w - 0.04, 0.06, d - 0.04, 0, cab + 0.03, 0); // smiltis
  const r = rng(hashString(e.id));
  for (let i = 0; i < 7; i++) {
    const x = -w / 2 + 0.12 + r() * (w - 0.24);
    const ph = 0.15 + r() * (th - 0.3);
    addBox(g, r() < 0.5 ? 0x2e8b57 : 0x3cb371, 0.03, ph, 0.03, x, cab + 0.06 + ph / 2, -d / 2 + 0.08 + r() * 0.2);
  }
  for (let i = 0; i < 3; i++) addBox(g, 0x7f8c8d, 0.12, 0.08, 0.1, -w / 2 + 0.3 + i * 0.6, cab + 0.1, 0.05);
  const fishCols = [0xff7f27, 0xffd400, 0xe74c3c, 0x3498db, 0xff7f27, 0xf1c40f];
  const fishes = new THREE.Group();
  fishes.name = 'aquarium-fish';
  fishes.userData.noBatch = true; // v28: zivis kustas (game/aquarium.js – barošana)
  for (let i = 0; i < 6; i++) {
    const f = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), mat(fishCols[i], { emissive: shadeHex(fishCols[i], 0.2) }));
    body.scale.set(1.6, 1, 0.6);
    f.add(body);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.05, 4), mat(fishCols[i]));
    tail.rotation.z = Math.PI / 2;
    tail.position.x = -0.07;
    f.add(tail);
    f.position.set(-w / 2 + 0.2 + r() * (w - 0.4), cab + 0.15 + r() * (th - 0.35), (r() - 0.5) * (d - 0.15));
    f.rotation.y = r() < 0.5 ? 0 : Math.PI;
    fishes.add(f);
  }
  g.add(fishes);
  addBox(g, 0x1b1b1b, w + 0.02, 0.06, d + 0.02, 0, h - 0.03, 0); // vāks ar lampu
  addBox(g, 0xe8f6ff, w - 0.1, 0.01, d - 0.1, 0, h - 0.065, 0, { emissive: 0x9fd3ff });
}

// ---------------------------------------------------------------- caurlaižu punkts
/** Metāla detektora vārti: divas paneļu kolonnas, augšējā sija ar indikatoriem, aila vidū (|u| < 0,45). */
function metalDetector(g, e) {
  const { w, d, h } = e;
  const pw = 0.2;
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - pw / 2);
    addBox(g, 0xdfe6e9, pw, h - 0.2, d, x, (h - 0.2) / 2, 0);
    addBox(g, 0x95a5a6, pw + 0.02, 0.05, d + 0.02, x, 0.025, 0);
    for (let k = 0; k < 6; k++) addBox(g, 0x2c3e50, 0.01, 0.12, d - 0.1, x - s * (pw / 2 + 0.004), 0.3 + k * 0.3, 0); // zonu LED
  }
  addBox(g, 0xdfe6e9, w, 0.2, d, 0, h - 0.1, 0);
  addBox(g, 0x2ecc71, 0.08, 0.05, 0.02, -0.12, h - 0.1, d / 2 + 0.01, { emissive: 0x27ae60 });
  addBox(g, 0x7f1d1d, 0.08, 0.05, 0.02, 0.0, h - 0.1, d / 2 + 0.01);
  addBox(g, 0x1b1b1b, 0.3, 0.1, 0.02, 0.18, h - 0.1, d / 2 + 0.01);
  label(g, e.labelKey || 'world.metalDetector', { width: 0.95, aspect: 7, color: '#ffffff', bg: '#1f5fbf', y: h + 0.12, z: 0 });
  // pēdu nospiedumi grīdā (kur iet cauri)
  for (const z of [-0.25, 0.25]) addBox(g, 0xf5c518, 0.12, 0.005, 0.22, z < 0 ? -0.1 : 0.1, 0.004, z * 3);
}

/** Mantu skeneris „Explosives Detection”: rullīšu padeve (+v, nepārbaudītā puse), tunelis ar aizkariem, saņemšanas rullīši (−v). */
function xrayScanner(g, e) {
  const { w, d } = e;
  const beltY = 0.78;
  const tunnelD = 1.8;
  // rullīšu galdi abos galos
  for (const s of [-1, 1]) {
    const len = (d - tunnelD) / 2;
    const zc = s * (tunnelD / 2 + len / 2);
    addBox(g, 0xbdc3c7, w, 0.05, len, 0, beltY - 0.04, zc);
    for (let k = 0; k < Math.floor(len / 0.12); k++) addCyl(g, 0x95a5a6, 0.025, w - 0.1, 0, beltY, zc - len / 2 + 0.06 + k * 0.12, 'x');
    for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) for (const z of [zc - len / 2 + 0.1, zc + len / 2 - 0.1]) addBox(g, 0x7f8c8d, 0.05, beltY - 0.06, 0.05, x, (beltY - 0.06) / 2, z);
    for (const x of [-w / 2 + 0.02, w / 2 - 0.02]) addBox(g, 0x7f8c8d, 0.03, 0.08, len, x, beltY + 0.04, zc); // malas
  }
  // tunelis
  addBox(g, 0xe9ecef, w, 1.75 - 0.35, tunnelD, 0, 0.35 + (1.75 - 0.35) / 2, 0);
  addBox(g, 0x1b1b1b, w - 0.2, 0.55, 0.02, 0, beltY + 0.3, tunnelD / 2 + 0.005);
  addBox(g, 0x1b1b1b, w - 0.2, 0.55, 0.02, 0, beltY + 0.3, -tunnelD / 2 - 0.005);
  for (let k = 0; k < 6; k++) for (const s of [-1, 1]) addBox(g, 0x3b3b3b, (w - 0.24) / 6 - 0.01, 0.5, 0.01, -w / 2 + 0.12 + ((w - 0.24) / 6) * (k + 0.5), beltY + 0.28, s * (tunnelD / 2 + 0.015)); // svina aizkari
  addBox(g, 0xf1c40f, 0.25, 0.08, 0.02, 0, 1.55, tunnelD / 2 + 0.01, { emissive: 0x7a6200 }); // radiācijas indikators
  label(g, e.labelKey || 'world.explosivesDetection', { width: tunnelD - 0.2, aspect: 6, color: '#ffffff', bg: '#c0392b', x: -w / 2 - 0.01, y: 1.4, z: 0, ry: -Math.PI / 2 });
  label(g, e.labelKey || 'world.explosivesDetection', { width: tunnelD - 0.2, aspect: 6, color: '#ffffff', bg: '#c0392b', x: w / 2 + 0.01, y: 1.4, z: 0, ry: Math.PI / 2 });
  // paplātes ar somām: padevē (bags in) un saņemšanā (collect)
  const len = (d - tunnelD) / 2;
  const tray = (z, bag) => {
    addBox(g, 0x7f8c8d, w - 0.25, 0.06, 0.55, 0, beltY + 0.06, z);
    if (bag) addBox(g, bag, w - 0.45, 0.25, 0.4, 0, beltY + 0.22, z);
  };
  tray(tunnelD / 2 + len * 0.3, 0x2c3e50);
  tray(tunnelD / 2 + len * 0.75, 0x8e44ad);
  tray(-tunnelD / 2 - len * 0.6, 0x16a085);
  label(g, 'world.bagsIn', { width: 0.8, aspect: 4, bg: '#1f5fbf', x: -w / 2 - 0.01, y: beltY + 0.3, z: tunnelD / 2 + len / 2, ry: -Math.PI / 2 });
  label(g, 'world.bagsCollect', { width: 0.8, aspect: 4, bg: '#1e8449', x: -w / 2 - 0.01, y: beltY + 0.3, z: -tunnelD / 2 - len / 2, ry: -Math.PI / 2 });
}

/** Stikla barjera (kontroles līnija): nerūsējoši statņi un stikla panelis. */
function glassBarrier(g, e) {
  const { w, h } = e;
  const n = Math.max(1, Math.round(w / 1.2));
  for (let i = 0; i <= n; i++) addCyl(g, 0xbdc3c7, 0.03, h, -w / 2 + 0.03 + ((w - 0.06) * i) / n, h / 2, 0, 'y');
  const p = new THREE.Mesh(new THREE.BoxGeometry(w - 0.06, h - 0.2, 0.02), new THREE.MeshLambertMaterial({ color: 0xbfe3f2, transparent: true, opacity: 0.35, depthWrite: false }));
  p.position.set(0, h / 2 + 0.05, 0);
  g.add(p);
  addBox(g, 0xbdc3c7, w, 0.04, 0.05, 0, h, 0);
}

/** Apsarga postenis: variant 'id' – pults ar dokumentu skeneri priekšā (+v) un apsargs aiz tās; 'wand' – apsargs ar rokas detektoru. */
function guardPost(g, e) {
  const { d } = e;
  const v = e.variant || 'id';
  if (v === 'id') {
    addBox(g, 0x1f5fbf, 0.8, 1.05, 0.5, 0, 0.525, d / 2 - 0.25);
    addBox(g, 0xdfe6e9, 0.86, 0.04, 0.56, 0, 1.07, d / 2 - 0.25);
    addBox(g, 0x1b1b1b, 0.22, 0.05, 0.16, 0.18, 1.1, d / 2 - 0.25); // dokumentu skeneris
    addBox(g, 0x3c8dbc, 0.3, 0.2, 0.02, -0.15, 1.2, d / 2 - 0.4, { emissive: 0x1d4f73 });
    label(g, 'world.idCheck', { width: 0.7, aspect: 4, bg: '#1f3b63', y: 0.75, z: d / 2 + 0.005 });
    const p = standingPerson(e.guard, 'guard');
    p.position.set(0, 0, -d / 2 + 0.3);
    g.add(p);
  } else {
    addBox(g, 0xf5c518, 0.6, 0.005, 0.6, 0, 0.003, 0); // stāvēšanas vieta
    const p = standingPerson(e.guard, 'wand');
    g.add(p);
  }
  if (e.npcId) g.userData.npc = { id: e.npcId, role: 'guard' };
}

// ---------------------------------------------------------------- noliktavas, darbnīcas
function flammableCabinet(g, e) {
  const { w, d, h } = e;
  const corr = e.variant === 'corrosive';
  const col = corr ? 0x2f6fb5 : 0xf1c40f;
  addBox(g, col, w, h, d, 0, h / 2, 0);
  for (const s of [-1, 1]) addBox(g, shadeHex(col, 0.9), w / 2 - 0.03, h - 0.1, 0.01, s * (w / 4), h / 2, d / 2 + 0.005);
  addBox(g, 0x1b1b1b, 0.03, 0.2, 0.03, -0.05, h / 2, d / 2 + 0.02);
  addBox(g, 0x1b1b1b, 0.03, 0.2, 0.03, 0.05, h / 2, d / 2 + 0.02);
  const tag = makeTextPlane(corr ? ['CORROSIVE', '⚠'] : ['FLAMMABLE', 'KEEP FIRE AWAY'], { width: 0.6, aspect: 1.6, color: corr ? '#ffffff' : '#c0392b', bg: corr ? '#1b1b1b' : '#ffffff' });
  tag.position.set(0, h * 0.7, d / 2 + 0.012);
  g.add(tag);
  addBox(g, 0x1b1b1b, w, 0.08, d, 0, 0.04, 0);
}

function batteryBench(g, e) {
  const { w, d } = e;
  addBox(g, 0x7f8c8d, w, 0.05, d, 0, 0.9, 0);
  for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) for (const z of [-d / 2 + 0.05, d / 2 - 0.05]) addBox(g, 0x5d6d7e, 0.05, 0.88, 0.05, x, 0.44, z);
  for (let i = 0; i < 3; i++) {
    const x = -w / 2 + 0.45 + i * 0.75;
    addBox(g, 0x1b1b1b, 0.42, 0.28, 0.3, x, 1.07, 0);
    addBox(g, 0xc0392b, 0.05, 0.03, 0.05, x - 0.12, 1.22, 0);
    addBox(g, 0x2c3e50, 0.05, 0.03, 0.05, x + 0.12, 1.22, 0);
    addBox(g, 0x34495e, 0.25, 0.15, 0.18, x, 0.4, 0);
    addBox(g, 0x2ecc71, 0.04, 0.02, 0.005, x, 0.45, 0.095, { emissive: 0x27ae60 });
  }
  const tag = makeTextPlane(['BATTERY CHARGING', 'Ni-Cd / Li-ion'], { width: 1.1, aspect: 3, color: '#ffffff', bg: '#c0392b' });
  tag.position.set(0, 0.7, d / 2 + 0.01);
  g.add(tag);
}

export function receptionDesk(g, e) {
  const { w, d } = e;
  // lete +v pusē (pret apmeklētāju), darba virsma −v pusē, administratore sēž −v pusē
  addBox(g, 0xecf0f1, w, 1.1, 0.12, 0, 0.55, d / 2 - 0.06);
  addBox(g, 0x5d4632, w + 0.06, 0.04, 0.35, 0, 1.12, d / 2 - 0.12);
  addBox(g, 0x1f5fbf, w - 0.2, 0.12, 0.01, 0, 0.85, d / 2 + 0.005);
  addBox(g, 0xd8c6a5, w, 0.04, 0.6, 0, 0.74, d / 2 - 0.42);
  for (const s of [-1, 1]) addBox(g, 0xecf0f1, 0.08, 1.1, d - 0.1, s * (w / 2 - 0.04), 0.55, 0);
  addBox(g, 0x1e272e, 0.5, 0.32, 0.03, 0.2, 1.0, d / 2 - 0.55);
  addBox(g, 0x3c8dbc, 0.46, 0.28, 0.005, 0.2, 1.0, d / 2 - 0.533, { emissive: 0x1d4f73 });
  const tag = makeTextPlane(['RECEPTION'], { width: 1.0, aspect: 6, color: '#ffffff', bg: '#1f5fbf' });
  tag.position.set(0, 0.85, d / 2 + 0.008);
  g.add(tag);
  if (e.seated) {
    const p = new Humanoid(e.seated);
    p.sit(0.5);
    p.root.position.set(0.2, 0, -d / 2 + 0.45);
    g.add(p.root);
    chair(g, 0.2, -d / 2 + 0.4, Math.PI);
  }
}

function plant(g, e) {
  const { w, h } = e;
  addCyl(g, 0xecf0f1, w / 2 - 0.05, 0.4, 0, 0.2, 0, 'y');
  addCyl(g, 0x5d4632, w / 2 - 0.08, 0.02, 0, 0.4, 0, 'y');
  const leaf = 0x2e8b57;
  const r = rng(hashString(e.id));
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const l = addBox(g, i % 2 ? leaf : 0x3cb371, 0.08, 0.5 + r() * 0.4, 0.02, Math.cos(a) * 0.1, 0.65 + r() * 0.4, Math.sin(a) * 0.1);
    l.rotation.set(Math.sin(a) * 0.5, -a, Math.cos(a) * 0.5);
  }
  addCyl(g, 0x6e4b2a, 0.02, h - 0.4, 0, 0.4 + (h - 0.4) / 2, 0, 'y');
}

function lathe(g, e) {
  const { w, d } = e;
  addBox(g, 0x2c3e50, w, 0.7, d - 0.2, 0, 0.35, 0);
  addBox(g, 0x5d6d7e, w - 0.2, 0.15, 0.4, 0, 0.78, 0);
  addBox(g, 0x34495e, 0.6, 0.6, d - 0.2, -w / 2 + 0.3, 1.15, 0);
  addCyl(g, 0xbdc3c7, 0.12, 0.2, -w / 2 + 0.7, 1.1, 0, 'x');
  addBox(g, 0x7f8c8d, 0.3, 0.3, 0.3, w / 2 - 0.3, 1.0, 0);
  addBox(g, 0xe67e22, 0.25, 0.2, 0.25, 0, 0.98, 0.05);
}

function millingMachine(g, e) {
  const { w, d, h } = e;
  addBox(g, 0x2c3e50, 0.7, h * 0.8, 0.6, 0, h * 0.4, -d / 2 + 0.3);
  addBox(g, 0x34495e, 0.6, 0.5, 0.9, 0, h - 0.25, -0.1);
  addCyl(g, 0xbdc3c7, 0.07, 0.4, 0, h - 0.65, 0.2, 'y');
  addBox(g, 0x5d6d7e, w, 0.12, 0.6, 0, 0.95, 0.25);
  addBox(g, 0x2c3e50, 0.4, 0.85, 0.5, 0, 0.45, 0.25);
}

function ndtCart(g, e) {
  const { w, d, h } = e;
  addBox(g, 0x7f8c8d, w, 0.04, d, 0, 0.75, 0);
  addBox(g, 0x7f8c8d, w, 0.04, d, 0, 0.25, 0);
  for (const x of [-w / 2 + 0.03, w / 2 - 0.03]) for (const z of [-d / 2 + 0.03, d / 2 - 0.03]) addBox(g, 0x5d6d7e, 0.03, 0.75, 0.03, x, 0.4, z);
  addBox(g, 0xf1c40f, 0.4, 0.3, 0.3, -0.1, 0.92, 0);
  addBox(g, 0x1abc9c, 0.25, 0.15, 0.01, -0.1, 0.95, 0.155, { emissive: 0x0e6655 });
  addCyl(g, 0x1b1b1b, 0.02, 0.6, 0.3, h - 0.3, 0, 'y');
}

function archiveShelf(g, e) {
  const { w, d, h } = e;
  const r = rng(hashString(e.id));
  for (const x of [-w / 2 + 0.02, w / 2 - 0.02]) addBox(g, 0x9aa0a6, 0.03, h, d, x, h / 2, 0);
  const cols = [0x1f3a5f, 0xc0392b, 0x27ae60, 0xf1c40f, 0x7f8c8d, 0x2f6fb5];
  for (let k = 0; k < 5; k++) {
    const y = 0.05 + k * (h / 5);
    addBox(g, 0xb0b7bd, w - 0.04, 0.025, d, 0, y, 0);
    let x = -w / 2 + 0.06;
    while (x < w / 2 - 0.12) {
      const bw = 0.06 + r() * 0.03;
      addBox(g, cols[Math.floor(r() * cols.length)], bw - 0.005, h / 5 - 0.12, d - 0.1, x + bw / 2, y + 0.02 + (h / 5 - 0.12) / 2, 0);
      x += bw;
    }
  }
}

function hvacUnit(g, e) {
  const { w, d, h } = e;
  addBox(g, 0xbdc3c7, w, h, d, 0, h / 2, 0);
  for (let k = 0; k < 8; k++) addBox(g, 0x7f8c8d, w - 0.2, 0.02, 0.01, 0, 0.3 + k * 0.2, d / 2 + 0.005);
  addCyl(g, 0x95a5a6, 0.35, 0.8, 0, h + 0.4, 0, 'y');
}

function plotter(g, e) {
  const { w, d } = e;
  addBox(g, 0x2c3e50, w, 0.35, d, 0, 0.95, 0);
  for (const x of [-w / 2 + 0.08, w / 2 - 0.08]) addBox(g, 0x34495e, 0.06, 0.78, 0.4, x, 0.39, 0);
  addBox(g, 0xffffff, w - 0.3, 0.005, 0.6, 0, 0.8, d / 2 + 0.2);
}

function gpuCart(g, e) {
  const { w, d, h } = e;
  addBox(g, 0xf5c518, w, h - 0.35, d - 0.3, 0, 0.35 + (h - 0.35) / 2, 0);
  for (const x of [-w / 2 + 0.15, w / 2 - 0.15]) for (const z of [-d / 2 + 0.35, d / 2 - 0.35]) addCyl(g, 0x1b1b1b, 0.2, 0.15, x, 0.2, z, 'x');
  addBox(g, 0x1b1b1b, 0.08, 0.08, 0.7, 0, 0.35, d / 2 + 0.2);
  const tag = makeTextPlane(['GPU 400 Hz', '90 kVA'], { width: 0.9, aspect: 2.5, color: '#1b1b1b', bg: '#ffffff' });
  tag.position.set(w / 2 + 0.01, 0.9, 0);
  tag.rotation.y = Math.PI / 2;
  g.add(tag);
}

function bench(g, e) {
  const { w, d } = e;
  addBox(g, WOOD, w, 0.05, d, 0, 0.43, 0);
  for (const x of [-w / 2 + 0.12, w / 2 - 0.12]) addBox(g, 0x5d6d7e, 0.05, 0.41, d - 0.06, x, 0.205, 0);
  if (e.variant === 'trays') for (let k = 0; k < 6; k++) addBox(g, 0x7f8c8d, 0.55, 0.06, 0.38, -w / 2 + 0.4, 0.49 + k * 0.065, 0);
}

// ---------------------------------------------------------------- paletes pacēlājs un kastes
/**
 * Paletes pacēlājs (rokla): platforma aizmugurē, korpuss (oranžs) ar stūres rokturi, dakšas priekšā. userData.parts:
 * forks (paceļas dakšas), tiller (stūre), deck (platforma) – spēle maina forks.position.y.
 */
function palletLifter(g, e) {
  const { w, d } = e;
  const L = e.lifter || { chassisV: [-1.05, -0.1], lift: 0.12, deck: 0.16 };
  const hd = d / 2;
  const [c0, c1] = L.chassisV;
  // platforma (aizmugurē, v −hd … c0 + 0,35)
  const deck = new THREE.Group();
  deck.name = 'deck';
  addBox(deck, 0x2d3436, w - 0.06, 0.05, 0.33, 0, L.deck ?? 0.16, -hd + 0.17);
  addBox(deck, 0x1b1b1b, w - 0.1, 0.012, 0.3, 0, (L.deck ?? 0.16) + 0.03, -hd + 0.17);
  for (const s of [-1, 1]) addCyl(deck, 0x1b1b1b, 0.06, 0.05, s * (w / 2 - 0.1), 0.06, -hd + 0.1, 'x');
  for (const s of [-1, 1]) addBox(deck, 0xe8731c, 0.04, 0.6, 0.04, s * (w / 2 - 0.04), 0.5, -hd + 0.33); // margas
  g.add(deck);
  // korpuss
  const bodyV = c0 + 0.35;
  addBox(g, 0xe8731c, w, 0.95, c1 - bodyV, 0, 0.55, (bodyV + c1) / 2);
  addBox(g, 0x2d3436, w + 0.01, 0.12, c1 - bodyV + 0.01, 0, 0.12, (bodyV + c1) / 2);
  addBox(g, 0x1b1b1b, w - 0.2, 0.08, 0.25, 0, 1.06, (bodyV + c1) / 2);
  addBox(g, 0x2ecc71, 0.06, 0.03, 0.02, 0.2, 0.9, bodyV - 0.005, { emissive: 0x27ae60 }); // akumulatora indikators
  addCyl(g, 0x1b1b1b, 0.11, 0.08, 0, 0.11, (bodyV + c1) / 2, 'x'); // dzenošais ritenis
  // stūres rokturis (tiller) – sliecas uz aizmuguri virs platformas
  const tiller = new THREE.Group();
  tiller.name = 'tiller';
  tiller.position.set(0, 1.0, bodyV + 0.12);
  const arm = addBox(tiller, 0x2d3436, 0.07, 0.5, 0.07, 0, 0.2, -0.05);
  arm.rotation.x = -0.35;
  addBox(tiller, 0x1b1b1b, 0.55, 0.06, 0.08, 0, 0.42, -0.18);
  for (const s of [-1, 1]) addBox(tiller, 0xc0392b, 0.08, 0.05, 0.09, s * 0.24, 0.42, -0.18);
  addBox(tiller, 0xf5c518, 0.12, 0.05, 0.05, 0, 0.47, -0.16);
  g.add(tiller);
  // dakšas (paceļamas)
  const forks = new THREE.Group();
  forks.name = 'forks';
  const fl = hd - c1;
  for (const s of [-1, 1]) {
    addBox(forks, 0x2d3436, 0.16, 0.07, fl, s * 0.2, 0.05, c1 + fl / 2);
    addCyl(forks, 0x7f8c8d, 0.035, 0.12, s * 0.2, 0.035, hd - 0.12, 'x'); // vadrullīši
  }
  addBox(forks, 0x2d3436, w - 0.1, 0.35, 0.06, 0, 0.22, c1 + 0.03); // dakšu plāksne
  g.add(forks);
  const tag = makeTextPlane([e.id], { width: 0.55, aspect: 3, color: '#1b1b1b', bg: '#f5c518' });
  tag.position.set(w / 2 + 0.006, 0.6, (bodyV + c1) / 2);
  tag.rotation.y = Math.PI / 2;
  g.add(tag);
  g.userData.parts = { forks, tiller, deck };
}

/** Apzīmētā kaste uz paletes (BOX n). */
export function createCargoBox(c) {
  const g = new THREE.Group();
  g.name = c.id;
  const { w, d, h } = c;
  addBox(g, WOOD, w, 0.14, d, 0, 0.07, 0);
  for (const x of [-w / 2 + 0.06, 0, w / 2 - 0.06]) addBox(g, 0x8a6a45, 0.1, 0.1, d, x, 0.05, 0);
  addBox(g, CARDBOARD, w - 0.06, h - 0.16, d - 0.06, 0, 0.14 + (h - 0.16) / 2, 0);
  for (const z of [-d / 4, d / 4]) addBox(g, 0xf1c40f, w - 0.05, 0.02, 0.04, 0, h - 0.01, z);
  for (const s of [-1, 1]) {
    const tag = makeTextPlane([c.label || c.id], { width: 0.6, aspect: 2.2, color: '#ffffff', bg: '#c0392b' });
    tag.position.set(0, h * 0.6, s * (d / 2 - 0.025));
    tag.rotation.y = s > 0 ? 0 : Math.PI;
    g.add(tag);
  }
  const top = makeTextPlane([c.label || c.id], { width: 0.6, aspect: 2.2, color: '#ffffff', bg: '#c0392b' });
  top.rotation.x = -Math.PI / 2;
  top.position.set(0, h - 0.005, 0);
  g.add(top);
  g.userData.noBatch = true;
  return g;
}

// ---------------------------------------------------------------- tilta celtnis
/**
 * Tilta celtnis: sliežu ceļa sijas (runwayRails, gar z pie railX), piekares pie jumta kopnēm, tilts (bridge – kārbveida
 * sija pāri x ar gala sijām), ratiņi (trolley – ar vinču), trose un āķa bloks (hook). Daļas – grupas ar nosaukumiem;
 * set({x, z, hookY}) novieto tiltu, ratiņus un āķi. Pozīcijas pasaules koordinātās.
 */
export function createCrane(cfg, { trussZ = [], roofY = 15.6 } = {}) {
  const root = new THREE.Group();
  root.name = cfg.id;
  root.userData.noBatch = true;
  const y = cfg.railY;
  const [x0, x1] = cfg.railX;
  const [z0, z1] = cfg.z;
  const rails = [];
  for (const x of [x0, x1]) {
    const rg = new THREE.Group();
    rg.name = `${cfg.id}-runway-${x === x0 ? 'W' : 'E'}`;
    addBox(rg, 0xf5c518, 0.5, 0.55, z1 - z0, x, y - 0.275, (z0 + z1) / 2); // sija (dzeltena)
    addBox(rg, 0x5d6d7e, 0.1, 0.08, z1 - z0, x, y + 0.04, (z0 + z1) / 2); // sliede
    for (const z of [z0 + 0.1, z1 - 0.1]) addBox(rg, 0xc0392b, 0.5, 0.35, 0.2, x, y + 0.17, z); // gala atdures
    for (const tz of trussZ.filter((q) => q > z0 && q < z1)) addBox(rg, 0x7f8c8d, 0.12, roofY - y + 0.55, 0.12, x, (y - 0.55 + roofY) / 2, tz); // piekares
    root.add(rg);
    rails.push(rg);
  }
  // tilts
  const bridge = new THREE.Group();
  bridge.name = `${cfg.id}-bridge`;
  const span = x1 - x0 + 0.6;
  addBox(bridge, 0xf5c518, span, 0.85, 0.55, (x0 + x1) / 2, 0.55, 0.4);
  addBox(bridge, 0xf5c518, span, 0.85, 0.55, (x0 + x1) / 2, 0.55, -0.4);
  addBox(bridge, 0x2d3436, span, 0.05, 1.4, (x0 + x1) / 2, 1.0, 0); // staigāšanas klājs
  for (const x of [x0, x1]) {
    addBox(bridge, 0xe0b000, 0.7, 0.55, 2.8, x, 0.3, 0); // gala sijas ar riteņiem
    for (const z of [-1.1, 1.1]) addCyl(bridge, 0x1b1b1b, 0.18, 0.12, x, 0.14, z, 'x');
  }
  for (let k = 0; k < 4; k++) {
    const tag = makeTextPlane([`${cfg.capacityT ?? 10} t`], { width: 1.2, aspect: 2.2, color: '#1b1b1b', bg: '#f5c518' });
    tag.position.set(x0 + (span * (k + 0.5)) / 4, 0.55, k % 2 ? 0.68 : -0.68);
    tag.rotation.y = k % 2 ? 0 : Math.PI;
    bridge.add(tag);
  }
  const bayTag = makeTextPlane([cfg.bay === 'BAY1' ? 'BAY 1 CRANE' : 'BAY 2 CRANE'], { width: 3.2, aspect: 6, color: '#1b1b1b', bg: '#f5c518' });
  bayTag.position.set((x0 + x1) / 2 - 6, 0.55, 0.69);
  bridge.add(bayTag);
  root.add(bridge);
  // ratiņi (uz tilta, brauc gar x)
  const trolley = new THREE.Group();
  trolley.name = `${cfg.id}-trolley`;
  addBox(trolley, 0xe67e22, 1.6, 0.55, 1.5, 0, 1.25, 0);
  addCyl(trolley, 0x7f8c8d, 0.3, 1.2, 0, 1.25, 0, 'x'); // vinča
  addBox(trolley, 0x2d3436, 0.5, 0.35, 0.4, 0.6, 1.62, 0.3); // motors
  bridge.add(trolley);
  // āķis: trose (mērogota pēc garuma) + āķa bloks
  const hook = new THREE.Group();
  hook.name = `${cfg.id}-hook`;
  const cable = new THREE.Group();
  cable.name = `${cfg.id}-cable`;
  for (const s of [-1, 1]) addCyl(cable, 0x2d3436, 0.025, 1, s * 0.12, -0.5, 0, 'y');
  const block = new THREE.Group();
  block.name = `${cfg.id}-hookBlock`;
  addBox(block, 0xf5c518, 0.45, 0.5, 0.3, 0, 0.25, 0);
  addCyl(block, 0x95a5a6, 0.14, 0.32, 0, 0.32, 0, 'z');
  const hk = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.05, 8, 16, Math.PI * 1.4), mat(0x2d3436));
  hk.position.set(0, -0.15, 0);
  hk.rotation.z = Math.PI * 0.8;
  block.add(hk);
  addBox(block, 0xc0392b, 0.05, 0.12, 0.05, 0.1, -0.05, 0); // drošības mēlīte
  hook.add(cable, block);
  root.add(hook);
  const parts = { runwayRails: rails, bridge, trolley, hook, cable, hookBlock: block };
  root.userData.parts = parts;
  const set = ({ x, z, hookY }) => {
    bridge.position.set(0, y, z);
    trolley.position.set(x, 0, 0);
    const top = y + 1.0; // vinčas augstums
    const len = Math.max(0.2, top - (hookY + 0.5));
    cable.position.set(x, top, z);
    cable.scale.set(1, len, 1);
    block.position.set(x, hookY, z);
  };
  return { root, parts, set };
}

export const BUILDERS_V20 = {
  conferenceTable, tvScreen, whiteboard, cctvWall, laundryShelf, laundryBasket, garmentBench, storageRack, boxGroup, partCradle,
  longWorktable, calibrationBench, esdTestTable, aquarium, metalDetector, xrayScanner, glassBarrier, guardPost, flammableCabinet,
  batteryBench, receptionDesk, plant, lathe, millingMachine, ndtCart, archiveShelf, hvacUnit, plotter, gpuCart, bench, palletLifter,
};
