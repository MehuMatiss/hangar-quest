// Pasaules modeļa (src/world/model.js) attēlošana ar Three.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mat, addBox, addBeam, makeI18nText, makeTextPlane, refreshTexts, stripeTexture, COLORS, texMat, worldUV } from './common.js';
import { roomKey } from '../i18n/i18n.js';
import { createProp, createPump } from './props.js';
import { createAircraft } from './aircraft.js';
import { batchStatic } from './batch.js';
import { createGateLeaf, createPickable, createCarpet } from './propsV18.js';
import { createCrane, createCargoBox } from './propsV20.js';
import { rectMinusHoles, stairDirVec, stairLength, yawFor, STAIR_BUILD } from '../world/geom.js';
import { aircraftTypeOf, safetyNormal } from '../world/model.js';

function boxGeo(b) {
  const g = new THREE.BoxGeometry(Math.max(b.x1 - b.x0, 0.001), Math.max(b.y1 - b.y0, 0.001), Math.max(b.z1 - b.z0, 0.001));
  g.translate((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2);
  return g;
}

function mergedBoxes(boxes, material, name) {
  if (!boxes.length) return null;
  const geos = boxes.map(boxGeo);
  const merged = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  const m = new THREE.Mesh(merged, material);
  m.name = name;
  return m;
}

function floorPlane(x, z, y, color, opts = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(x[1] - x[0], z[1] - z[0]), mat(color, opts));
  m.rotation.x = -Math.PI / 2;
  m.position.set((x[0] + x[1]) / 2, y, (z[0] + z[1]) / 2);
  return m;
}

function markingMaterial(color, opacity = 1) {
  return new THREE.MeshBasicMaterial({
    color, transparent: opacity < 1, opacity, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
}

function flatStrip(parent, a, b, w, y, material) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(len, w), material);
  m.geometry.rotateX(-Math.PI / 2);
  m.rotation.y = yawFor(b[0] - a[0], b[1] - a[1]);
  m.position.set((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2);
  parent.add(m);
  return m;
}

function floorLabel(parent, lines, x, z, y, width, color = '#ffffff', rotY = 0) {
  const m = makeI18nText(lines, { width, color });
  m.rotation.x = -Math.PI / 2;
  m.rotation.z = rotY;
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

// ---------------------------------------------------------------------------------------------
// Izskats pēc foto (references/IMG20261203*.jpg):
//  – zāles grīda: gaišs, spīdīgs epoksīds ar šuvēm; palīgtelpās gaiši pelēks, birojos tumši zils linolejs;
//  – zāles sienas: apakšā (līdz 4,8 m) balti betona bloki, augšā pelēki sendvičpaneļi; palīgtelpās bloki;
//  – jumts: zila/pelēka profilloksne, baltas režģa kopnes, apaļi gaismekļi;
//  – mezanīns: pelēks klājs ar melniem gumijas paklājiem, dzelteni melna mala, alumīnija margas,
//    caurspīdīga plēve gar malu; kāpnes – alumīnija režģa pakāpieni ar augstām margām.
const ALU = 0xc3c9cf;
const ALU_DARK = 0x9aa1a8;
const WALL_SPLIT_Y = 4.8;

function texturedBoxes(boxes, material, tile, name) {
  if (!boxes.length) return null;
  const geos = boxes.map((b) => worldUV(boxGeo(b), tile));
  const merged = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  const m = new THREE.Mesh(merged, material);
  m.name = name;
  return m;
}

function texturedPlane(x, z, y, kind, tile, opts = {}) {
  const geo = new THREE.PlaneGeometry(x[1] - x[0], z[1] - z[0]);
  geo.rotateX(-Math.PI / 2);
  geo.translate((x[0] + x[1]) / 2, y, (z[0] + z[1]) / 2);
  const p = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / tile, p.getZ(i) / tile);
  return new THREE.Mesh(geo, texMat(kind, opts));
}

function buildGround(root, L) {
  root.add(floorPlane([-200, 280], [-220, 320], -0.03, 0x7d8188));
  const b = L.building;
  const off = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 };
  root.add(texturedPlane(b.x, b.z, 0.0, 'epoxy', 6, { color: 0xc9cdcf }));
  const hallMat = { standard: true, roughness: 0.32, metalness: 0.0, ...off };
  const hall = texturedPlane(L.hall.x, L.hall.z, 0.006, 'epoxy', 6, hallMat);
  hall.name = 'hall-floor';
  root.add(hall);
  // zāles paplašinājumi (piem., bijusī N1 telpa) – tā pati zāles grīda
  for (const e of L.hallExtensions || []) {
    const m = texturedPlane(e.x, e.z, 0.006, 'epoxy', 6, hallMat);
    m.name = `hall-floor-${e.id}`;
    root.add(m);
  }
  // Linolejs birojos / atpūtas telpās (abos stāvos)
  const Y = L.levels.y;
  for (const r of L.rooms) {
    if (r.floor === 'tile') root.add(texturedPlane(r.x, r.z, Y[r.level] + 0.004, 'tile', 1.2, off));
    // v21: 2. stāva telpas bez linoleja / flīzēm – neitrāli pelēks linolejs tajā pašā augstumā un ar to pašu nobīdi kā linolejam
    // (paklāji – virs tā ar lielāku nobīdi), tāpēc virsmas nemirgo; staigāšanas augstums nemainās (pārsegums 4,5 m)
    if (r.level === 1 && !r.floor && !r.outdoor) {
      const m = texturedPlane(r.x, r.z, Y[r.level] + 0.004, 'greyVinyl', 2, off);
      m.name = `floor-grey-${r.id}`;
      root.add(m);
    }
    if (r.floor !== 'vinyl') continue;
    root.add(texturedPlane(r.x, r.z, Y[r.level] + 0.004, 'vinyl', 2, off));
  }
  // Laukuma marķējums pie vārtiem
  const apron = markingMaterial(0xf5c518);
  for (const ac of L.aircraft) flatStrip(root, [-40, ac.nose[1]], [-0.5, ac.nose[1]], 0.15, 0.0, apron);
}

/**
 * v20: apkārtne – iebrauktuves ceļš (asfalts, malas, viduslīnija), ietves, gājēju pāreja (zebra, taktilās plāksnes)
 * no ēkas (z 123) līdz caurlaižu punktam (z 137) – layout.site.
 */
function buildSite(root, L) {
  const S = L.site;
  if (!S) return;
  const g = new THREE.Group();
  g.name = 'site';
  const off = (n) => ({ polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n });
  const r = S.road;
  if (r) {
    g.add(floorPlane(r.x, r.z, 0.004, 0x3b3f44, off(1)));
    // ietves gar ceļu
    g.add(floorPlane(r.x, [r.z[0] - 1.3, r.z[0]], 0.006, 0xa9adb1, off(1)));
    g.add(floorPlane(r.x, [r.z[1], r.z[1] + 1.4], 0.006, 0xa9adb1, off(1)));
    const white = markingMaterial(0xf4f4f4);
    for (const z of [r.z[0] + 0.25, r.z[1] - 0.25]) flatStrip(g, [r.x[0], z], [r.x[1], z], 0.15, 0.01, white);
    if (r.centerDash) {
      const zc = (r.z[0] + r.z[1]) / 2;
      for (let x = r.x[0]; x < r.x[1]; x += 6) {
        if (S.crossing && Math.abs(x + 1.5 - S.crossing.x) < S.crossing.w / 2 + 3) continue;
        flatStrip(g, [x, zc], [x + 3, zc], 0.15, 0.01, white);
      }
    }
    // apmales (kerbs)
    for (const z of [r.z[0], r.z[1]]) {
      const k = new THREE.Mesh(new THREE.BoxGeometry(r.x[1] - r.x[0], 0.12, 0.2), mat(0xc8ccd0));
      k.position.set((r.x[0] + r.x[1]) / 2, 0.0, z);
      g.add(k);
    }
  }
  const c = S.crossing;
  if (c) {
    const white = markingMaterial(0xffffff);
    const x0 = c.x - c.w / 2;
    const x1 = c.x + c.w / 2;
    // zebras joslas: 0,5 m platas, gar ceļa virzienu (x), solis 1 m gar pāreju (z)
    const z0 = r ? r.z[0] + 0.5 : c.z[0];
    const z1 = r ? r.z[1] - 0.5 : c.z[1];
    for (let z = z0; z + 0.5 <= z1 + 1e-6; z += 1.0) flatStrip(g, [x0, z + 0.25], [x1, z + 0.25], 0.5, 0.012, white);
    // taktilās plāksnes un ceļa zīmes pārejas galos
    const tactile = markingMaterial(0xf5c518);
    for (const [za, zb] of [[c.z[0], c.z[0] + 0.6], [c.z[1] - 0.6, c.z[1]]]) g.add(floorPlane([x0, x1], [za, zb], 0.014, 0xf5c518, off(3)));
    void tactile;
    for (const [z, s] of [[c.z[0] + 0.3, 1], [c.z[1] - 0.3, -1]]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 8), mat(0x9aa0a6));
      pole.position.set(x1 + 0.6, 1.3, z);
      g.add(pole);
      const sign = makeI18nText([{ key: 'world.crossing' }], { width: 0.7, aspect: 1, color: '#ffffff', bg: '#1f5fbf' });
      sign.position.set(x1 + 0.6, 2.4, z + s * 0.03);
      if (s < 0) sign.rotation.y = Math.PI;
      g.add(sign);
    }
    // ceļš no personāla ieejas (20E austrumu durvis) līdz pārejai – ietve
    g.add(floorPlane([71, x1], [113.4, 116.4], 0.006, 0xa9adb1, off(1)));
    g.add(floorPlane([x0 + 0.5, x1 - 0.5], [113.4, c.z[0]], 0.006, 0xa9adb1, off(1)));
    // no pārejas līdz caurlaižu punkta durvīm
    if (S.checkpoint) g.add(floorPlane([x0 + 0.5, x1 - 0.5], [c.z[1], S.checkpoint.z[0]], 0.006, 0xa9adb1, off(1)));
  }
  if (S.checkpoint) {
    const cp = S.checkpoint;
    // ietve ap caurlaižu punktu un ceļš uz stāvvietu dienvidos
    g.add(floorPlane([cp.x[0] - 1.5, cp.x[1] + 1.5], [cp.z[0] - 1.0, cp.z[1] + 1.5], 0.003, 0xa9adb1, off(1)));
    g.add(floorPlane([c ? c.x - 1.5 : cp.x[0], c ? c.x + 1.5 : cp.x[1]], [cp.z[1] + 1.5, cp.z[1] + 3.0], 0.003, 0xa9adb1, off(1)));
  }
  root.add(g);
}

function buildWalls(root, model) {
  const lower = [];
  const upper = [];
  const rooms = [];
  const exterior = new Map(); // v20: krāsa → sienu gabali (caurlaižu punkts – zila ārpuse)
  const lining = [];
  for (const p of model.wallPieces) {
    if (p.exterior != null) {
      if (!exterior.has(p.exterior)) exterior.set(p.exterior, []);
      exterior.get(p.exterior).push(p);
      // iekšējā apdare (balta) – plāna kārta telpas pusē
      const t = 0.02;
      lining.push(p.axis === 'x'
        ? { ...p, z0: p.inner > 0 ? p.z1 : p.z0 - t, z1: p.inner > 0 ? p.z1 + t : p.z0 }
        : { ...p, x0: p.inner > 0 ? p.x1 : p.x0 - t, x1: p.inner > 0 ? p.x1 + t : p.x0 });
      continue;
    }
    if (p.wallKind !== 'structural') {
      rooms.push(p);
      continue;
    }
    // zāles siena: līdz 4,8 m bloki, virs – sendvičpaneļi
    if (p.y1 <= WALL_SPLIT_Y) lower.push(p);
    else if (p.y0 >= WALL_SPLIT_Y) upper.push(p);
    else {
      lower.push({ ...p, y1: WALL_SPLIT_Y });
      upper.push({ ...p, y0: WALL_SPLIT_Y });
    }
  }
  const add = (m) => m && root.add(m);
  add(texturedBoxes(lower, texMat('block'), 2.4, 'walls-hall-lower'));
  add(texturedBoxes(upper, texMat('panel'), 4, 'walls-hall-panels'));
  add(texturedBoxes(rooms, texMat('block'), 2.4, 'walls-rooms'));
  for (const [color, list] of exterior) add(texturedBoxes(list, texMat('panel', { color }), 2, 'walls-exterior'));
  // v21: visa angāra ārpuse zila – plāna apdares kārta uz katras sienas skaldnes, kas vērsta uz āru
  add(texturedBoxes(exteriorSkins(model), texMat('panel', { color: EXTERIOR_BLUE }), 2, 'walls-exterior-blue'));
  add(texturedBoxes(lining, texMat('block', { color: 0xf4f6f7 }), 2.4, 'walls-lining'));
  add(mergedBoxes(model.glass, new THREE.MeshLambertMaterial({ color: 0x9cc9e8, transparent: true, opacity: 0.35, depthWrite: false }), 'glass'));
  // v22: logu rāmji (opening.frame) – stenderes, augšējā un apakšējā sija, palodze abās pusēs, vertikāls impostis ik pa ~1,3 m
  const winFrames = [];
  for (const gl of model.glass) {
    if (!gl.frame) continue;
    const ft = 0.07;
    const t = gl.t + 0.06;
    const box = (s0, s1, y0, y1, tt = t, off = 0) => (gl.axis === 'x'
      ? { x0: s0, x1: s1, z0: gl.c + off - tt / 2, z1: gl.c + off + tt / 2, y0, y1 }
      : { x0: gl.c + off - tt / 2, x1: gl.c + off + tt / 2, z0: s0, z1: s1, y0, y1 });
    winFrames.push(box(gl.a, gl.a + ft, gl.y0, gl.y1), box(gl.b - ft, gl.b, gl.y0, gl.y1));
    winFrames.push(box(gl.a, gl.b, gl.y1 - ft, gl.y1), box(gl.a, gl.b, gl.y0, gl.y0 + ft));
    for (const sgn of [-1, 1]) winFrames.push(box(gl.a - 0.05, gl.b + 0.05, gl.y0 - 0.03, gl.y0 + 0.01, 0.14, sgn * (gl.t / 2 + 0.07)));
    const n = Math.max(1, Math.round((gl.b - gl.a) / 1.3));
    for (let i = 1; i < n; i++) { const s = gl.a + ((gl.b - gl.a) * i) / n; winFrames.push(box(s - 0.03, s + 0.03, gl.y0, gl.y1, 0.09)); }
  }
  if (winFrames.length) add(mergedBoxes(winFrames, mat(0x4a5560), 'window-frames'));
}

export const EXTERIOR_BLUE = 0x1f5fbf;
/**
 * v21: ārējās apdares kārtas. Katrai sienas gabala skaldnei (abās pusēs) – plakne 0,25 m ārpus tās; tās daļas (s × y), kas
 * nav nevienā telpā / zālē / zāles paplašinājumā, ir ārpuse. Rezultāts – 3 cm biezas kastes 2 mm no skaldnes. Gabala galos
 * (stūros) kārta pagarināta par sienas pusbiezumu, ja tajā pašā plaknē nav cita gabala (tad stūris noslēgts).
 */
export function exteriorSkins(model) {
  const L = model.layout;
  const Y = L.levels.y;
  const inside = [
    { x: L.hall.x, z: L.hall.z, y: [0, L.hall.height] },
    ...L.rooms.filter((r) => !r.outdoor).map((r) => ({ x: r.x, z: r.z, y: [Y[r.level], Y[r.level] + (r.h ?? L.levels.storey)] })),
    ...(L.hallExtensions || []).map((e) => ({ x: e.x, z: e.z, y: [0, L.levels.storey] })),
  ];
  const pieces = model.wallPieces.filter((p) => p.exterior == null);
  const out = [];
  const uniq = (a) => [...new Set(a.map((v) => +v.toFixed(4)))].sort((q, w) => q - w);
  for (const p of pieces) {
    const alongZ = p.x1 - p.x0 < p.z1 - p.z0;
    const s0 = alongZ ? p.z0 : p.x0;
    const s1 = alongZ ? p.z1 : p.x1;
    const half = alongZ ? (p.x1 - p.x0) / 2 : (p.z1 - p.z0) / 2;
    const c = alongZ ? (p.x0 + p.x1) / 2 : (p.z0 + p.z1) / 2;
    const coplanar = (end) => pieces.some((q) => q !== p && (q.x1 - q.x0 < q.z1 - q.z0) === alongZ && Math.abs((alongZ ? (q.x0 + q.x1) / 2 : (q.z0 + q.z1) / 2) - c) < 0.05
      && Math.abs((alongZ ? (end < 0 ? q.z1 : q.z0) : (end < 0 ? q.x1 : q.x0)) - (end < 0 ? s0 : s1)) < 0.02);
    for (const sgn of [-1, 1]) {
      const face = c + sgn * half;
      const probe = face + sgn * 0.25;
      const rects = inside.filter((b) => (alongZ ? probe > b.x[0] && probe < b.x[1] : probe > b.z[0] && probe < b.z[1])).map((b) => ({ s: alongZ ? b.z : b.x, y: b.y }));
      const ss = uniq([s0, s1, ...rects.flatMap((r) => r.s)].filter((v) => v >= s0 - 1e-6 && v <= s1 + 1e-6));
      const ys = uniq([p.y0, p.y1, ...rects.flatMap((r) => r.y)].filter((v) => v >= p.y0 - 1e-6 && v <= p.y1 + 1e-6));
      for (let i = 0; i < ss.length - 1; i++) {
        const sm = (ss[i] + ss[i + 1]) / 2;
        let y0 = null;
        const flush = (y1) => {
          const a = ss[i] - (i === 0 && !coplanar(-1) ? half : 0);
          const b = ss[i + 1] + (i === ss.length - 2 && !coplanar(1) ? half : 0);
          const f0 = face + sgn * 0.002;
          const f1 = face + sgn * 0.032;
          out.push(alongZ ? { x0: Math.min(f0, f1), x1: Math.max(f0, f1), z0: a, z1: b, y0, y1 } : { x0: a, x1: b, z0: Math.min(f0, f1), z1: Math.max(f0, f1), y0, y1 });
          y0 = null;
        };
        for (let k = 0; k < ys.length - 1; k++) {
          const ym = (ys[k] + ys[k + 1]) / 2;
          const covered = rects.some((r) => sm > r.s[0] && sm < r.s[1] && ym > r.y[0] && ym < r.y[1]);
          if (!covered && y0 == null) y0 = ys[k];
          if (covered && y0 != null) flush(ys[k]);
        }
        if (y0 != null) flush(ys[ys.length - 1]);
      }
    }
  }
  return out;
}

/** Vai punkts ir kāda piekļuves noteikuma zonā (lai durvis vērtos uz āru no tās). */
function inAccessArea(L, x, z, level) {
  for (const rule of Object.values(L.accessRules || {})) {
    for (const a of rule.areas || []) {
      const r = L.rooms.find((q) => q.level === a.level && q.id === a.room);
      if (r && a.level === level && x > r.x[0] && x < r.x[1] && z > r.z[0] && z < r.z[1]) return true;
    }
  }
  return false;
}

/** Piekļuves durvju vērtnes ar eņģēm; set(t): 0 = aizvērtas, 1 = atvērtas (90°, uz āru no zonas). */
function buildAccessDoor(root, L, d, level) {
  const w = d.b - d.a;
  const ft = 0.06;
  const h = d.y1 - d.y0 - ft - 0.01;
  const u = d.axis === 'x' ? [1, 0] : [0, 1]; // virziens gar sienu
  const n = d.axis === 'x' ? [0, 1] : [1, 0]; // normāle
  const mid = (d.a + d.b) / 2;
  const cx = d.axis === 'x' ? mid : d.c;
  const cz = d.axis === 'x' ? d.c : mid;
  const out = inAccessArea(L, cx + n[0] * 0.6, cz + n[1] * 0.6, level) ? -1 : 1; // uz āru = prom no zonas
  const leaves = [];
  const hinges = w > 1.5 ? [[d.a, 1], [d.b, -1]] : [[d.a, 1]];
  const lw = w > 1.5 ? w / 2 : w;
  const material = mat(0x5f7184);
  for (const [hs, dir] of hinges) {
    const pivot = new THREE.Group();
    const px = d.axis === 'x' ? hs : d.c;
    const pz = d.axis === 'x' ? d.c : hs;
    pivot.position.set(px, d.y0 + 0.01, pz);
    pivot.userData.noBatch = true; // v16: vērtne griežas
    const leaf = new THREE.Mesh(UNIT(), material);
    leaf.scale.set(d.axis === 'x' ? lw - 0.02 : 0.05, h, d.axis === 'x' ? 0.05 : lw - 0.02);
    leaf.position.set(u[0] * dir * lw / 2, h / 2, u[1] * dir * lw / 2);
    pivot.add(leaf);
    // rokturis un kartes lasītājs
    const handle = new THREE.Mesh(UNIT(), mat(0xdddddd));
    handle.scale.set(d.axis === 'x' ? 0.14 : 0.08, 0.03, d.axis === 'x' ? 0.08 : 0.14);
    handle.position.set(u[0] * dir * (lw - 0.12), 1.05, u[1] * dir * (lw - 0.12));
    pivot.add(handle);
    root.add(pivot);
    // leņķis, kas vērtni pagriež uz "out" pusi: vektors gar sienu (u·dir) → normāle·out
    const vx = u[0] * dir;
    const vz = u[1] * dir;
    const tx = n[0] * out;
    const tz = n[1] * out;
    const ang = Math.atan2(vz * tx - vx * tz, vx * tx + vz * tz); // rotācija ap y: (vx,vz) → (tx,tz)
    leaves.push({ pivot, ang });
  }
  // kartes lasītājs ārpusē pie durvīm
  const reader = new THREE.Mesh(UNIT(), mat(0x1b1f24, { emissive: 0x102030 }));
  reader.scale.set(d.axis === 'x' ? 0.12 : 0.04, 0.18, d.axis === 'x' ? 0.04 : 0.12);
  const rs = d.b + 0.25;
  reader.position.set(d.axis === 'x' ? rs : d.c + n[0] * out * (d.t / 2 + 0.03), d.y0 + 1.25, d.axis === 'x' ? d.c + n[1] * out * (d.t / 2 + 0.03) : rs);
  root.add(reader);
  return {
    set(t) {
      for (const l of leaves) l.pivot.rotation.y = l.ang * t;
    },
  };
}

function buildDoors(root, model) {
  const frames = [];
  const leaves = [];
  const accessDoors = new Map();
  const kick = [];
  const vision = [];
  for (const d of model.doors) {
    const w = d.b - d.a;
    const ft = 0.06;
    const t = d.t + 0.04;
    const jamb = (s) => (d.axis === 'x'
      ? { x0: s - ft / 2, x1: s + ft / 2, z0: d.c - t / 2, z1: d.c + t / 2, y0: d.y0, y1: d.y1 }
      : { x0: d.c - t / 2, x1: d.c + t / 2, z0: s - ft / 2, z1: s + ft / 2, y0: d.y0, y1: d.y1 });
    frames.push(jamb(d.a), jamb(d.b));
    frames.push(d.axis === 'x'
      ? { x0: d.a, x1: d.b, z0: d.c - t / 2, z1: d.c + t / 2, y0: d.y1 - ft, y1: d.y1 }
      : { x0: d.c - t / 2, x1: d.c + t / 2, z0: d.a, z1: d.b, y0: d.y1 - ft, y1: d.y1 });
    if (d.access) {
      accessDoors.set(d.doorId, buildAccessDoor(root, model.layout, d, d.opening.level));
      continue;
    }
    if (d.closed) {
      // aizvērta vērtne sienas plaknē
      leaves.push(d.axis === 'x'
        ? { x0: d.a + 0.03, x1: d.b - 0.03, z0: d.c - 0.04, z1: d.c + 0.04, y0: d.y0 + 0.01, y1: d.y1 - ft }
        : { x0: d.c - 0.04, x1: d.c + 0.04, z0: d.a + 0.03, z1: d.b - 0.03, y0: d.y0 + 0.01, y1: d.y1 - ft });
      continue;
    }
    if (w > 2.6) {
      // lielas (rullo) durvis – sarullēta vērtne virs ailas
      leaves.push(d.axis === 'x'
        ? { x0: d.a, x1: d.b, z0: d.c - 0.35, z1: d.c - 0.05, y0: d.y1 - 0.4, y1: d.y1 - 0.05 }
        : { x0: d.c - 0.35, x1: d.c - 0.05, z0: d.a, z1: d.b, y0: d.y1 - 0.4, y1: d.y1 - 0.05 });
      continue;
    }
    // atvērta vērtne (90°) – pie eņģes d.a, vērsta uz +normāles pusi
    const lw = w > 1.5 ? w / 2 : w;
    const hinges = w > 1.5 ? [d.a, d.b] : [d.a];
    for (const hs of hinges) {
      const off = hs === d.a ? 0.03 : -0.03;
      leaves.push(d.axis === 'x'
        ? { x0: hs + off - 0.025, x1: hs + off + 0.025, z0: d.c + d.t / 2, z1: d.c + d.t / 2 + lw, y0: d.y0 + 0.01, y1: d.y1 - ft }
        : { x0: d.c + d.t / 2, x1: d.c + d.t / 2 + lw, z0: hs + off - 0.025, z1: hs + off + 0.025, y0: d.y0 + 0.01, y1: d.y1 - ft });
    }
    // v13: divviru durvis (opening.leaves = 2, piem., Cleaning room) – vērtnēm skata logs un tērauda spārda plāksne
    if (d.opening.leaves === 2) {
      for (const hs of hinges) {
        const off = hs === d.a ? 0.03 : -0.03;
        const seg = (z0, z1, y0, y1, k) => (d.axis === 'x'
          ? { x0: hs + off - k, x1: hs + off + k, z0: d.c + d.t / 2 + z0, z1: d.c + d.t / 2 + z1, y0: d.y0 + y0, y1: d.y0 + y1 }
          : { x0: d.c + d.t / 2 + z0, x1: d.c + d.t / 2 + z1, z0: hs + off - k, z1: hs + off + k, y0: d.y0 + y0, y1: d.y0 + y1 });
        kick.push(seg(0.08, lw - 0.08, 0.02, 0.32, 0.032));
        vision.push(seg(lw * 0.3, lw * 0.7, 1.3, 1.95, 0.031));
      }
    }
  }
  const f = mergedBoxes(frames, mat(0x4a5560), 'door-frames');
  const l = mergedBoxes(leaves, mat(0x8fa3b5), 'door-leaves');
  const k = kick.length ? mergedBoxes(kick, mat(0xb9c1c8), 'door-kickplates') : null;
  const v = vision.length ? mergedBoxes(vision, mat(0x1f2d3a), 'door-vision') : null;
  if (k) root.add(k);
  if (v) root.add(v);
  if (f) root.add(f);
  if (l) root.add(l);
  return accessDoors;
}

function buildSlabs(root, L) {
  const t = L.levels.slabThickness;
  const floor = [];
  const steel = [];
  const dock = [];
  for (const s of L.slabs) {
    for (const tile of rectMinusHoles(s.x, s.z, s.holes || [])) {
      const b = { x0: tile.x[0], x1: tile.x[1], z0: tile.z[0], z1: tile.z[1], y0: s.y - (s.t ?? t), y1: s.y };
      (s.dock ? dock : s.steel ? steel : floor).push(b);
    }
  }
  const roofs = (L.roofs || []).filter((r) => r.color == null).map((r) => ({ x0: r.x[0], x1: r.x[1], z0: r.z[0], z1: r.z[1], y0: r.y, y1: r.y + (r.t ?? 0.4) }));
  // v20: krāsaini jumti (caurlaižu punkts – zils)
  for (const r of (L.roofs || []).filter((q) => q.color != null)) {
    root.add(mergedBoxes([{ x0: r.x[0], x1: r.x[1], z0: r.z[0], z1: r.z[1], y0: r.y, y1: r.y + (r.t ?? 0.4) }], mat(r.color), `roof-${r.id}`));
    root.add(mergedBoxes([{ x0: r.x[0] + 0.3, x1: r.x[1] - 0.3, z0: r.z[0] + 0.3, z1: r.z[1] - 0.3, y0: r.y - 0.02, y1: r.y }], mat(0xf4f6f7), `ceiling-${r.id}`));
  }
  const add = (m) => m && root.add(m);
  add(texturedBoxes(floor, texMat('epoxy', { color: 0xd4d7d9 }), 6, 'slabs'));
  add(mergedBoxes(steel, mat(0xa7adb3), 'gallery-deck'));
  add(texturedBoxes(dock, texMat('grating'), 0.6, 'tail-dock-platforms'));
  add(texturedBoxes(roofs, texMat('deck', { side: THREE.DoubleSide }), 2, 'roofs'));

  // Mezanīns: dzelteni melna mala un caurspīdīga plēve gar margu (kā foto), ar pārtraukumiem
  // astes doku izgriezumos. Gumijas paklāju nav – tos uzliks kvestā.
  const gal = L.slabs.find((s) => s.mezzanine);
  if (gal) {
    const y = gal.y + 0.012;
    const off3 = { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 };
    const edgeTiles = rectMinusHoles([gal.x[0], gal.x[0] + 0.25], gal.z, gal.holes || []);
    for (const tile of edgeTiles) {
      const e = texturedPlane(tile.x, tile.z, y + 0.001, 'hazard', 0.5, off3);
      e.name = 'gallery-hazard-edge';
      root.add(e);
    }
    // ap astes doku izgriezumiem – arī dzelteni melna mala
    for (const d of L.tailDocks || []) {
      const c = d.cutout;
      for (const r of [
        { x: [c.x[0], c.x[1] + 0.25], z: [c.z[0] - 0.25, c.z[0]] },
        { x: [c.x[0], c.x[1] + 0.25], z: [c.z[1], c.z[1] + 0.25] },
        { x: [c.x[1], c.x[1] + 0.25], z: c.z },
      ]) root.add(texturedPlane(r.x, r.z, y + 0.001, 'hazard', 0.5, off3));
    }
    const cm = new THREE.MeshLambertMaterial({ color: 0xf4f6f8, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false });
    // v21: noņemamās margas posmos plēve ir margas grupā (pazūd kopā ar margu)
    const remHoles = (L.rails || []).filter((r) => r.removable).map((r) => ({ x: [gal.x[0] - 0.3, gal.x[0] + 0.3], z: [r.a[1], r.b[1]] }));
    for (const tile of rectMinusHoles([gal.x[0] - 0.1, gal.x[0]], gal.z, [...(gal.holes || []).filter((h) => h.x[1] - h.x[0] > 3.5), ...remHoles])) {
      const len = tile.z[1] - tile.z[0];
      const curtain = new THREE.Mesh(new THREE.PlaneGeometry(len, 1.15), cm);
      curtain.rotation.y = Math.PI / 2;
      curtain.position.set(gal.x[0] - 0.06, gal.y + 0.58, (tile.z[0] + tile.z[1]) / 2);
      curtain.name = 'gallery-curtain';
      root.add(curtain);
    }
  }
  // Astes doku platformas ir iekārtas jumta konstrukcijā: tērauda stieņi no platformu stūriem līdz kopnēm.
  const hangers = [];
  for (const d of L.tailDocks || []) {
    const top = L.hall.height - 2.1;
    const fx = d.footprint.x;
    const fz = d.footprint.z;
    for (const x of [fx[0] + 0.1, fx[1] - 0.1]) {
      for (const z of [fz[0] + 0.1, fz[1] - 0.1]) hangers.push({ x0: x - 0.05, x1: x + 0.05, z0: z - 0.05, z1: z + 0.05, y0: d.levels[0] - 0.15, y1: top });
    }
    for (const lv of d.levels) {
      // apmale (dzeltena, kā platformām foto) – platformas mala no apakšas redzama
      hangers.push({ x0: fx[0], x1: fx[1], z0: fz[0] - 0.04, z1: fz[0] + 0.04, y0: lv - 0.3, y1: lv - 0.15 });
      hangers.push({ x0: fx[0], x1: fx[1], z0: fz[1] - 0.04, z1: fz[1] + 0.04, y0: lv - 0.3, y1: lv - 0.15 });
    }
  }
  add(mergedBoxes(hangers, mat(ALU_DARK), 'tail-dock-hangers'));

  // Zāles jumta kopnes (baltas režģa kopnes) un apaļi gaismekļi rindās (kā foto)
  const H = L.hall;
  const truss = [];
  for (let z = H.z[0] + 6; z < H.z[1]; z += 12) {
    truss.push({ x0: H.x[0], x1: H.x[1], z0: z - 0.15, z1: z + 0.15, y0: H.height - 2.4, y1: H.height - 2.1 });
    truss.push({ x0: H.x[0], x1: H.x[1], z0: z - 0.12, z1: z + 0.12, y0: H.height - 0.25, y1: H.height });
    for (let x = H.x[0] + 3; x < H.x[1]; x += 3) {
      truss.push({ x0: x - 0.05, x1: x + 0.05, z0: z - 0.08, z1: z + 0.08, y0: H.height - 2.1, y1: H.height - 0.25 });
    }
  }
  for (let x = H.x[0] + 6; x < H.x[1]; x += 6) truss.push({ x0: x - 0.06, x1: x + 0.06, z0: H.z[0], z1: H.z[1], y0: H.height - 0.5, y1: H.height - 0.3 });
  add(mergedBoxes(truss, mat(0xeef0f2), 'trusses'));
  const lampGeo = new THREE.CylinderGeometry(0.32, 0.38, 0.18, 16);
  const lamps = [];
  for (let x = H.x[0] + 5; x < H.x[1] - 2; x += 6) {
    for (let z = H.z[0] + 3; z < H.z[1]; z += 6) {
      lamps.push(lampGeo.clone().translate(x, H.height - 2.0, z));
    }
  }
  const lm = new THREE.Mesh(mergeGeometries(lamps, false), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  lm.name = 'lamps';
  root.add(lm);
}

function railPartsOf(r, railParts = []) {
  {
    const y0 = r.y0;
    const top = r.y1;
    const alongX = r.x1 - r.x0 > r.z1 - r.z0;
    const len = alongX ? r.x1 - r.x0 : r.z1 - r.z0;
    const cx = (r.x0 + r.x1) / 2;
    const cz = (r.z0 + r.z1) / 2;
    const bar = (yA, yB, th) => (alongX
      ? { x0: r.x0, x1: r.x1, z0: cz - th, z1: cz + th, y0: yA, y1: yB }
      : { x0: cx - th, x1: cx + th, z0: r.z0, z1: r.z1, y0: yA, y1: yB });
    // alumīnija marga: rokturis, divas starpjoslas, apmale (kā foto)
    railParts.push(bar(top - 0.05, top, 0.03), bar(y0 + 0.72, y0 + 0.76, 0.02), bar(y0 + 0.38, y0 + 0.42, 0.02), bar(y0, y0 + 0.12, 0.01));
    const n = Math.max(1, Math.round(len / 1.2));
    for (let i = 0; i <= n; i++) {
      const s = (alongX ? r.x0 : r.z0) + (i * len) / n;
      railParts.push(alongX
        ? { x0: s - 0.03, x1: s + 0.03, z0: cz - 0.03, z1: cz + 0.03, y0, y1: top }
        : { x0: cx - 0.03, x1: cx + 0.03, z0: s - 0.03, z1: s + 0.03, y0, y1: top });
    }
  }
  return railParts;
}

function buildColumnsAndRails(root, model) {
  const add = (m) => m && root.add(m);
  add(mergedBoxes(model.columns, mat(0x7b858f), 'columns'));
  const railParts = [];
  for (const r of model.rails) railPartsOf(r, railParts);
  add(mergedBoxes(railParts, mat(ALU), 'rails'));
}

/**
 * v21: noņemamās margas posmi (galerijas malā pie R2/L2 platformām) – katrs sava grupa (spēle to paslēpj / parāda) ar
 * dzeltenu margu, caurspīdīgās plēves gabalu un birku „REMOVABLE”. Kad posms noņemts – redzama dzelteni melna ķēde.
 */
function buildRemovableRails(root, model) {
  const out = new Map();
  const grp = new THREE.Group();
  grp.name = 'removable-rails';
  grp.userData.noBatch = true;
  const cm = new THREE.MeshLambertMaterial({ color: 0xf4f6f8, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false });
  for (const r of model.removableRails || []) {
    const e = r.entry;
    const g = new THREE.Group();
    g.name = r.id;
    g.userData.removableRail = r.id;
    const m = mergedBoxes(railPartsOf(e, []), mat(0xf2c230), `${r.id}-rail`);
    m.userData.removableRail = r.id;
    g.add(m);
    const len = e.z1 - e.z0;
    const curtain = new THREE.Mesh(new THREE.PlaneGeometry(len, 1.15), cm);
    curtain.rotation.y = Math.PI / 2;
    curtain.position.set(e.x0 + 0.02, e.y0 + 0.58, (e.z0 + e.z1) / 2);
    curtain.userData.removableRail = r.id;
    g.add(curtain);
    const tag = makeTextPlane(['REMOVABLE', 'click / E'], { width: 0.5, aspect: 2.2, color: '#1b1b1b', bg: '#f2c230' });
    tag.position.set(e.x0 - 0.01, e.y0 + 0.9, (e.z0 + e.z1) / 2);
    tag.rotation.y = -Math.PI / 2;
    tag.userData.removableRail = r.id;
    g.add(tag);
    grp.add(g);
    const chain = new THREE.Group();
    chain.name = `${r.id}-chain`;
    const n = Math.max(4, Math.round(len / 0.12));
    for (let i = 0; i < n; i++) {
      const b = new THREE.Mesh(UNIT(), mat(i % 2 ? 0x1b1b1b : 0xf2c230));
      const z = e.z0 + ((i + 0.5) * len) / n;
      const sag = Math.sin((Math.PI * (i + 0.5)) / n) * 0.18;
      b.scale.set(0.03, 0.03, len / n);
      b.position.set(e.x0 + 0.04, e.y0 + 1.0 - sag, z);
      chain.add(b);
    }
    chain.visible = false;
    grp.add(chain);
    // klikšķa mērķis (neredzams, bet Raycaster to trāpa abos stāvokļos – arī tad, kad redzama tikai plānā ķēde)
    const hit = new THREE.Mesh(UNIT(), new THREE.MeshBasicMaterial({ visible: false }));
    hit.scale.set(0.35, 1.2, len);
    hit.position.set((e.x0 + e.x1) / 2, e.y0 + 0.6, (e.z0 + e.z1) / 2);
    hit.name = `${r.id}-hit`;
    hit.userData.removableRail = r.id;
    grp.add(hit);
    out.set(r.id, { group: g, chain, hit, set(on) { g.visible = on; chain.visible = !on; } });
  }
  root.add(grp);
  return out;
}

function buildStairs(root, model) {
  const steps = [];
  const metal = [];
  for (const st of model.stairs) {
    const [dx, dz] = stairDirVec(st.dir);
    const len = stairLength(st);
    const rise = st.y1 - st.y0;
    const n = Math.max(1, Math.round(rise / 0.18));
    const going = len / n;
    const startX = dx > 0 ? st.x[0] : dx < 0 ? st.x[1] : null;
    const startZ = dz > 0 ? st.z[0] : dz < 0 ? st.z[1] : null;
    for (let i = 0; i < n; i++) {
      const yTop = st.y0 + ((i + 1) * rise) / n;
      const b = { y0: yTop - 0.05, y1: yTop };
      const s0 = i * going;
      const s1 = (i + 1) * going;
      if (dz !== 0) {
        const za = startZ + dz * s0;
        const zb = startZ + dz * s1;
        Object.assign(b, { x0: st.x[0] + 0.08, x1: st.x[1] - 0.08, z0: Math.min(za, zb), z1: Math.max(za, zb) });
      } else {
        const xa = startX + dx * s0;
        const xb = startX + dx * s1;
        Object.assign(b, { x0: Math.min(xa, xb), x1: Math.max(xa, xb), z0: st.z[0] + 0.08, z1: st.z[1] - 0.08 });
      }
      steps.push(b); // režģa pakāpiens (bez priekšplāksnes – atvērtas kāpnes kā foto)
    }
    // vaigi un margas ar statņiem (alumīnijs). v17: vaigs (U profils) zem pakāpieniem – tā apakša ir
    // STAIR_BUILD.under zem rampas, tieši kā kolīzijā (geom.js stairColliders); zem augstākajiem pakāpieniem – brīvs.
    const sides = dz !== 0 ? st.x.map((x) => [x, null]) : st.z.map((z) => [null, z]);
    const bottom = [dz !== 0 ? 0 : startX, dz !== 0 ? startZ : 0];
    const slope = Math.atan2(rise, len);
    const sDepth = STAIR_BUILD.under - 0.02; // vertikālais vaiga augstums
    const sThick = sDepth * Math.cos(slope);
    for (const [sx, sz] of sides) {
      const p0 = [sx ?? bottom[0], st.y0 + 0.1, sz ?? bottom[1]];
      const p1 = [sx ?? bottom[0] + dx * len, st.y1 + 0.1, sz ?? bottom[1] + dz * len];
      const yc = -0.02 - sDepth / 2; // vaiga ass attiecībā pret rampu
      const beam = addBeam(root, ALU_DARK, [p0[0], st.y0 + yc, p0[2]], [p1[0], st.y1 + yc, p1[2]], 0.07);
      beam.scale.y = sThick;
      addBeam(root, ALU, [p0[0], p0[1] + 1.0, p0[2]], [p1[0], p1[1] + 1.0, p1[2]], 0.05);
      addBeam(root, ALU, [p0[0], p0[1] + 0.5, p0[2]], [p1[0], p1[1] + 0.5, p1[2]], 0.035);
      const posts = Math.max(2, Math.round(len / 1.0));
      for (let k = 0; k <= posts; k++) {
        const f = k / posts;
        const px = p0[0] + (p1[0] - p0[0]) * f;
        const pz = p0[2] + (p1[2] - p0[2]) * f;
        const py = p0[1] + (p1[1] - p0[1]) * f;
        metal.push({ x0: px - 0.025, x1: px + 0.025, z0: pz - 0.025, z1: pz + 0.025, y0: py, y1: py + 1.0 });
      }
    }
  }
  // v17: balsta statņi zem garo kāpņu vaigiem un starplaukumu stūros (tās pašas kastes kā kolīzijā) ar pēdu plāksnēm
  for (const p of model.stairPosts || []) {
    metal.push({ ...p });
    const cx = (p.x0 + p.x1) / 2;
    const cz = (p.z0 + p.z1) / 2;
    metal.push({ x0: cx - 0.11, x1: cx + 0.11, z0: cz - 0.11, z1: cz + 0.11, y0: p.y0, y1: p.y0 + 0.02 });
  }
  const sm = texturedBoxes(steps, texMat('grating'), 0.6, 'stair-steps');
  if (sm) root.add(sm);
  const mm = mergedBoxes(metal, mat(ALU), 'stair-posts');
  if (mm) root.add(mm);
}

function buildHangarDoor(root, L) {
  const hd = L.hangarDoor;
  if (hd.mode === 'lift') return buildLiftDoor(root, L);
  const n = hd.leaves;
  const leafW = (hd.z[1] - hd.z[0]) / n;
  const half = n / 2;
  const group = new THREE.Group();
  group.name = 'hangar-door';
  group.userData.noBatch = true;
  const leaves = [];
  const panelMat = texMat('panel', { color: 0xd2d7db });
  const ribMat = mat(0x8c959e);
  for (let i = 0; i < n; i++) {
    const k = i < half ? i : n - 1 - i;
    const x = hd.x - 0.45 - 0.4 * k;
    const closedZ = hd.z[0] + leafW * (i + 0.5);
    const openZ = i < half ? hd.z[0] - leafW / 2 : hd.z[1] + leafW / 2;
    const leaf = new THREE.Group();
    const geo = worldUV(new THREE.BoxGeometry(0.25, hd.height - 0.05, leafW + 0.2), 4);
    const body = new THREE.Mesh(geo, panelMat);
    body.position.y = (hd.height - 0.05) / 2;
    leaf.add(body);
    for (let y = 1.5; y < hd.height; y += 2.5) {
      const rib = new THREE.Mesh(UNIT(), ribMat);
      rib.scale.set(0.32, 0.12, leafW + 0.2);
      rib.position.y = y;
      leaf.add(rib);
    }
    // logu josla
    const glass = new THREE.Mesh(UNIT(), mat(0x7fb3d5));
    glass.scale.set(0.3, 1.2, leafW - 1);
    glass.position.y = 9;
    leaf.add(glass);
    leaf.position.set(x, 0, closedZ);
    group.add(leaf);
    leaves.push({ leaf, closedZ, openZ });
  }
  root.add(group);
  return {
    group,
    set(t) {
      for (const l of leaves) l.leaf.position.z = l.closedZ + (l.openZ - l.closedZ) * t;
    },
  };
}

/**
 * v20: vērtnes paceļas uz augšu. Katra no 8 vērtnēm – sections teleskopiskas sekcijas (augstums height/sections); atverot
 * sekcija i paceļas no y = i·h līdz y = height (visas sakrājas virs ailas, katra savā attālumā no sienas). Apakšējās
 * sekcijas mala = height · t – tāpat kā sadursmei (main.js: hangarDoor.y0).
 */
function buildLiftDoor(root, L) {
  const hd = L.hangarDoor;
  const n = hd.leaves;
  const ns = hd.sections || 4;
  const sh = hd.height / ns;
  const leafW = (hd.z[1] - hd.z[0]) / n;
  const group = new THREE.Group();
  group.name = 'hangar-door';
  group.userData.noBatch = true;
  const panelMat = texMat('panel', { color: 0xd2d7db });
  const outerMat = texMat('panel', { color: EXTERIOR_BLUE });
  const ribMat = mat(0x8c959e);
  const sections = [];
  for (let i = 0; i < n; i++) {
    const zc = hd.z[0] + leafW * (i + 0.5);
    for (let k = 0; k < ns; k++) {
      const sec = new THREE.Group();
      sec.name = `door-leaf-${i + 1}-section-${k + 1}`;
      const x = hd.x - 0.45 - 0.32 * (ns - 1 - k); // augšējā sekcija – vistuvāk sienai
      const body = new THREE.Mesh(worldUV(new THREE.BoxGeometry(0.22, sh - 0.04, leafW - 0.04), 4), panelMat);
      body.position.y = sh / 2;
      sec.add(body);
      // v21: vārtu ārējā skaldne (uz rietumiem, −x) – zila, kā visa angāra ārpuse
      const skin = new THREE.Mesh(worldUV(new THREE.BoxGeometry(0.02, sh - 0.04, leafW - 0.04), 4), outerMat);
      skin.position.set(-0.12, sh / 2, 0);
      skin.name = 'door-exterior-blue';
      sec.add(skin);
      for (const y of [0.25, sh - 0.25]) {
        const rib = new THREE.Mesh(UNIT(), ribMat);
        rib.scale.set(0.28, 0.12, leafW - 0.04);
        rib.position.y = y;
        sec.add(rib);
      }
      if (k === ns - 2) {
        const glass = new THREE.Mesh(UNIT(), mat(0x7fb3d5));
        glass.scale.set(0.26, 1.0, leafW - 1.2);
        glass.position.y = sh / 2;
        sec.add(glass);
      }
      if (k === 0) {
        // apakšmala ar dzelteni melnu brīdinājuma joslu un gumijas blīvi
        const strip = new THREE.Mesh(UNIT(), mat(0xf5c518));
        strip.scale.set(0.24, 0.18, leafW - 0.04);
        strip.position.y = 0.11;
        sec.add(strip);
        const seal = new THREE.Mesh(UNIT(), mat(0x1b1b1b));
        seal.scale.set(0.24, 0.04, leafW - 0.04);
        seal.position.y = 0.02;
        sec.add(seal);
      }
      sec.position.set(x, k * sh, zc);
      group.add(sec);
      sections.push({ sec, y0: k * sh, k });
    }
  }
  // virs ailas – vadotņu kārba, kurā sakrājas sekcijas
  const head = new THREE.Mesh(UNIT(), mat(0x9aa3ab));
  head.scale.set(1.5, 0.3, hd.z[1] - hd.z[0] + 0.4);
  head.position.set(hd.x - 1.0, hd.height + sh + 0.2, (hd.z[0] + hd.z[1]) / 2);
  group.add(head);
  root.add(group);
  return {
    group,
    sections,
    /** t: 0 – aizvērti, 1 – atvērti. Apakšmala = height · t. */
    set(t) {
      for (const s of sections) s.sec.position.y = s.y0 + (hd.height - s.y0) * t;
    },
    bottomY: (t) => hd.height * t,
  };
}

let unitBox = null;
function UNIT() {
  if (!unitBox) unitBox = new THREE.BoxGeometry(1, 1, 1);
  return unitBox;
}

function buildLabels(root, L) {
  const Y = L.levels.y;
  for (const r of L.rooms) {
    if (r.label === false) continue; // L veida telpu daļas, gaiteņu paplašinājumi
    const w = r.x[1] - r.x[0];
    const d = r.z[1] - r.z[0];
    const size = Math.min(w * 0.8, d * 1.4, 4.5);
    if (size < 0.8) continue;
    const lines = size >= 2 ? [r.id, { key: roomKey(r.level, r.id) }] : [r.id];
    floorLabel(root, lines, (r.x[0] + r.x[1]) / 2, (r.z[0] + r.z[1]) / 2, Y[r.level] + 0.015, size, '#3b3b3b');
  }
}

/** Uzraksti uz sienām (zāles pusē virs durvīm). Teksts no valodu failiem, pārzīmējas līdz ar valodu. */
function buildSigns(root, L) {
  for (const sg of L.signs || []) {
    const g = new THREE.Group();
    g.name = sg.id;
    const face = sg.c + sg.face * (L.hall.wallThickness / 2 + 0.03);
    // plāksne ar rāmi
    const board = new THREE.Mesh(UNIT(), mat(0x1f3b63));
    board.scale.set(0.04, sg.h + 0.12, sg.w + 0.12);
    board.position.set(sg.axis === 'z' ? face - sg.face * 0.02 : 0, 0, 0);
    g.add(board);
    const text = makeI18nText([{ key: sg.key }], { width: sg.w, aspect: sg.w / sg.h, color: '#ffffff', bg: '#1f3b63' });
    text.position.set(face + sg.face * 0.005, 0, 0);
    text.rotation.y = sg.face < 0 ? -Math.PI / 2 : Math.PI / 2;
    g.add(text);
    g.position.set(0, sg.y, sg.s);
    root.add(g);
  }
}

function buildMarkings(root, L) {
  const Y = L.levels.y;
  for (const m of L.markings) {
    const y = Y[m.level || 0] + 0.012;
    const color = COLORS[m.color] ?? COLORS.yellow;
    if (m.type === 'line') {
      flatStrip(root, m.a, m.b, m.w ?? 0.12, y, markingMaterial(color));
    } else if (m.type === 'rect') {
      const mm = markingMaterial(color);
      const w = m.w ?? 0.12;
      const [x0, x1] = m.x;
      const [z0, z1] = m.z;
      flatStrip(root, [x0, z0], [x1, z0], w, y, mm);
      flatStrip(root, [x0, z1], [x1, z1], w, y, mm);
      flatStrip(root, [x0, z0], [x0, z1], w, y, mm);
      flatStrip(root, [x1, z0], [x1, z1], w, y, mm);
      if (m.label || m.labelKey) {
        const lw = Math.min(x1 - x0, 6);
        floorLabel(root, [m.labelKey ? { key: m.labelKey } : m.label], (x0 + x1) / 2, (z0 + z1) / 2, y + 0.001, lw, '#f5c518');
      }
    } else if (m.type === 'fill') {
      const p = floorPlane(m.x, m.z, y - 0.002, color);
      p.material = markingMaterial(color, 0.28);
      root.add(p);
    } else if (m.type === 'hatch') {
      const tex = stripeTexture().clone();
      tex.needsUpdate = true;
      tex.repeat.set((m.x[1] - m.x[0]) / 1.2, (m.z[1] - m.z[0]) / 1.2);
      const p = floorPlane(m.x, m.z, y, 0xffffff);
      p.material = new THREE.MeshBasicMaterial({ map: tex, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      root.add(p);
    } else if (m.type === 'label') {
      floorLabel(root, [m.text], m.x, m.z, y + 0.002, m.size ?? 2, '#f5c518');
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Telpu nosaukumu plāksnes pie katras ieejas (durvis / aila): katrā ailas pusē – tās telpas nosaukums, kas ir
// OTRĀ pusē (t. i., kurā ieiet). Gaiteņos un zālē pašu plāksni nerāda; ja abās pusēs viena telpa – plāksnes nav.
const NO_PLATE = new Set(['K', 'KW', 'KN', 'KS', 'K2', 'K3', 'K4', '20E']);
function roomAt(L, level, x, z) {
  return L.rooms.find((r) => r.level === level && x > r.x[0] && x < r.x[1] && z > r.z[0] && z < r.z[1]) || null;
}
function wallThicknessAt(L, axis, c, s, y) {
  const sw = L.structuralWalls.find((w) => w.axis === axis && Math.abs(w.c - c) < 0.01 && s >= w.s0 && s <= w.s1 && y >= w.y0 && y <= w.y1);
  return sw ? sw.t : (L.wallThickness ?? 0.2);
}
function buildRoomPlates(root, model) {
  const L = model.layout;
  const Y = L.levels.y;
  const plates = [];
  const group = new THREE.Group();
  group.name = 'room-plates';
  for (const o of model.openings) {
    if (o.kind === 'window' || !o.matched || o.room === 'zāle') continue;
    const level = o.level;
    const y0 = o.y0;
    const t = wallThicknessAt(L, o.axis, o.c, o.s, y0 + 1);
    const n = o.axis === 'x' ? [0, 1] : [1, 0];
    const px = o.axis === 'x' ? o.s : o.c;
    const pz = o.axis === 'x' ? o.c : o.s;
    const rooms = [1, -1].map((sd) => roomAt(L, level, px + n[0] * sd * 0.6, pz + n[1] * sd * 0.6));
    for (const [k, sd] of [[0, 1], [1, -1]]) {
      const target = rooms[1 - k]; // telpa otrā pusē
      const here = rooms[k];
      if (!target || NO_PLATE.has(target.id)) continue;
      if (here && roomKey(level, here.id) === roomKey(level, target.id)) continue;
      if (here && roomKey(here.level, here.id).replace(/b$|c$/, '') === roomKey(target.level, target.id).replace(/b$|c$/, '')) continue;
      // šajā vietā jau ir liels uzraksts (Toolstore, Mechanics room, Bay 2 office)
      if ((L.signs || []).some((g) => g.axis === o.axis && Math.abs(g.c - o.c) < 0.3 && Math.abs(g.s - o.s) < 1.6 && Math.sign(g.face) === sd)) continue;
      const pw = Math.min(2.4, Math.max(1.3, o.w * 0.9));
      const ph = 0.3;
      const top = Y[level] + 4.15;
      const above = y0 + o.h + 0.1 + ph / 2;
      const y = above + ph / 2 <= top ? above : y0 + o.h - 0.08 - ph / 2;
      const face = o.c + sd * (t / 2 + 0.015);
      const m = makeI18nText([{ key: roomKey(level, target.id) }], { width: pw, aspect: pw / ph, color: '#ffffff', bg: '#1f3b63', short: true });
      const g = new THREE.Group();
      g.add(m);
      const backing = new THREE.Mesh(UNIT(), mat(0xdfe6ee));
      backing.scale.set(pw + 0.06, ph + 0.06, 0.02);
      backing.position.z = -0.012;
      g.add(backing);
      g.position.set(o.axis === 'x' ? o.s : face, y, o.axis === 'x' ? face : o.s);
      // plāksne skatās prom no sienas uz sd pusi (+z lokāli)
      g.rotation.y = o.axis === 'x' ? (sd > 0 ? 0 : Math.PI) : (sd > 0 ? Math.PI / 2 : -Math.PI / 2);
      g.name = `plate-${level}-${target.id}`;
      g.userData.plate = { level, room: target.id, x: g.position.x, z: g.position.z, y };
      group.add(g);
      plates.push(g.userData.plate);
    }
  }
  root.add(group);
  return plates;
}

/** Drošības aprīkojums: objekts pie sienas + grīdas kvadrāts ar simbolu (sarkans ar liesmu / zaļš ar krustu). */
function safetyFloorTexture(kind) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = kind === 'extinguisher' ? '#d0021b' : '#1e8449';
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.strokeRect(6, 6, 116, 116);
  g.fillStyle = '#ffffff';
  if (kind === 'extinguisher') {
    // stilizēta liesma
    g.beginPath();
    g.moveTo(64, 18);
    g.bezierCurveTo(88, 44, 98, 62, 92, 84);
    g.bezierCurveTo(88, 102, 74, 110, 64, 110);
    g.bezierCurveTo(46, 110, 34, 98, 34, 80);
    g.bezierCurveTo(34, 64, 46, 54, 50, 40);
    g.bezierCurveTo(56, 52, 60, 58, 64, 60);
    g.bezierCurveTo(66, 46, 64, 32, 64, 18);
    g.fill();
    g.fillStyle = '#d0021b';
    g.beginPath(); g.ellipse(64, 92, 12, 16, 0, 0, Math.PI * 2); g.fill();
  } else {
    g.fillRect(52, 24, 24, 80);
    g.fillRect(24, 52, 80, 24);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
function buildSafety(root, model) {
  const Y = model.levelsY;
  const group = new THREE.Group();
  group.name = 'safety';
  const tex = { extinguisher: safetyFloorTexture('extinguisher'), firstAid: safetyFloorTexture('firstAid') };
  const byId = new Map();
  for (const s of model.safety || []) {
    const [nx, nz] = safetyNormal(s);
    const rot = Math.atan2(nx, nz) * 180 / Math.PI; // lokālais +z → normāle (prom no sienas)
    const prop = createProp({ ...s, type: s.kind, rot: 0 }, Y[s.level]);
    prop.position.set(s.x, Y[s.level], s.z);
    prop.rotation.y = (rot * Math.PI) / 180;
    prop.name = s.id;
    prop.userData.safety = { id: s.id, kind: s.kind };
    group.add(prop);
    const sq = s.access.square;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(sq.size, sq.size), new THREE.MeshBasicMaterial({
      map: tex[s.kind], depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    }));
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = (rot * Math.PI) / 180 + Math.PI; // simbols "stāv kājās" skatoties uz sienu
    m.position.set(sq.x, Y[s.level] + 0.014, sq.z);
    m.name = `${s.id}-floor`;
    group.add(m);
    byId.set(s.id, prop);
  }
  root.add(group);
  return byId;
}

// ---------------------------------------------------------------------------------------------
/** @param t tulkošanas funkcija (atslēga → teksts) telpu nosaukumiem un uzrakstiem */
export function buildWorld(model, scene, t = (k) => k) {
  const L = model.layout;
  const Y = L.levels.y;
  const root = new THREE.Group();
  root.name = 'hangar-H04';
  scene.add(root);

  buildGround(root, L);
  buildWalls(root, model);
  const accessDoors = buildDoors(root, model);
  buildSlabs(root, L);
  buildColumnsAndRails(root, model);
  const removableRails = buildRemovableRails(root, model);
  buildStairs(root, model);
  buildLabels(root, L);
  buildMarkings(root, L);
  buildSigns(root, L);
  const plates = buildRoomPlates(root, model);
  const safety = buildSafety(root, model);
  const hangarDoor = buildHangarDoor(root, L);
  buildSite(root, L);

  const props = new THREE.Group();
  props.name = 'equipment';
  for (const e of L.equipment) props.add(createProp(e, Y[e.level]));
  root.add(props);

  // Pārvietojamie objekti – katrs savs modelis (pozu katru kadru atjauno spēle)
  const movables = new Map();
  const movableGroup = new THREE.Group();
  movableGroup.name = 'movables';
  movableGroup.userData.noBatch = true;
  const noBatch = typeof location !== 'undefined' && new URLSearchParams(location.search).get('batch') === '0';
  for (const m of L.movables || []) {
    const g = createProp(m, Y[m.level]);
    movableGroup.add(g);
    movables.set(m.id, g);
    // v16: objekta detaļas apvieno tā lokālajās asīs (kustas kā viens vesels – grupas matrica paliek automātiska)
    // v20: paletes pacēlājam – kustīgas daļas (dakšas), tāpēc bez apvienošanas
    if (!noBatch && !m.lifter && !m.liftDeck) batchStatic(g, { cell: 1000, name: `${m.id}-batch`, movingRoot: true });
  }
  root.add(movableGroup);
  // v20: kastes paletēs (pārvieto paletes pacēlāji) un tilta celtņi
  const cargo = new Map();
  const cargoGroup = new THREE.Group();
  cargoGroup.name = 'cargo';
  cargoGroup.userData.noBatch = true;
  for (const c of L.cargo || []) {
    const g = createCargoBox(c);
    g.position.set(c.x, Y[c.level], c.z);
    g.rotation.y = ((c.rot || 0) * Math.PI) / 180;
    cargoGroup.add(g);
    cargo.set(c.id, g);
  }
  root.add(cargoGroup);
  const cranes = new Map();
  const craneGroup = new THREE.Group();
  craneGroup.name = 'cranes';
  craneGroup.userData.noBatch = true;
  const trussZ = [];
  for (let z = L.hall.z[0] + 6; z < L.hall.z[1]; z += 12) trussZ.push(z);
  for (const c of L.cranes || []) {
    const cr = createCrane(c, { trussZ, roofY: L.hall.height - 2.4 });
    cr.set(c.start);
    craneGroup.add(cr.root);
    cranes.set(c.id, cr);
  }
  root.add(craneGroup);
  // v18: vārtiņu vērtnes (atver spēle – gates.get(id).set(t)), paņemamie priekšmeti (pārvieto spēle), paklāji
  const gates = new Map();
  const gateGroup = new THREE.Group();
  gateGroup.name = 'gates';
  gateGroup.userData.noBatch = true;
  for (const gt of L.gates || []) {
    const leaf = createGateLeaf(gt);
    leaf.position.y = Y[gt.level];
    gateGroup.add(leaf);
    gates.set(gt.id, { set: leaf.userData.set, group: leaf });
  }
  root.add(gateGroup);
  const pickables = new Map();
  const pickGroup = new THREE.Group();
  pickGroup.name = 'pickables';
  pickGroup.userData.noBatch = true;
  for (const p of L.pickables || []) {
    const m = createPickable(p);
    m.position.set(p.x, Y[p.level] + p.y, p.z);
    m.rotation.y = ((p.rot || 0) * Math.PI) / 180;
    pickGroup.add(m);
    pickables.set(p.id, m);
  }
  root.add(pickGroup);
  const carpetGroup = new THREE.Group();
  carpetGroup.name = 'carpets';
  for (const c of L.carpets || []) carpetGroup.add(createCarpet(c, Y[c.level]));
  root.add(carpetGroup);

  // Nekustīgas staigājamas konstrukcijas (spārnu doki)
  const structGroup = new THREE.Group();
  structGroup.name = 'structures';
  for (const m of L.structures || []) structGroup.add(createProp(m, Y[m.level]));
  root.add(structGroup);

  const aircraft = new THREE.Group();
  aircraft.name = 'aircraft';
  for (const p of L.aircraft) aircraft.add(createAircraft(aircraftTypeOf(L, p), p));
  root.add(aircraft);

  // Kvesta priekšmeti
  const q = L.quest;
  const pump = createPump();
  pump.position.set(q.pump.x, Y[q.pump.level], q.pump.z);
  pump.rotation.y = ((q.pump.rot || 0) * Math.PI) / 180;
  pump.userData.noBatch = true;
  root.add(pump);

  const marker = new THREE.Group();
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.7, 16), new THREE.MeshBasicMaterial({ color: 0xffd400 }));
  cone.rotation.x = Math.PI;
  marker.add(cone);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.1, 32), new THREE.MeshBasicMaterial({ color: 0xffd400, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2;
  marker.add(ring);
  marker.userData = { cone, ring, noBatch: true };
  root.add(marker);

  // Ārā – vienkārša ēkas ārējā čaula virs annexu jumtiem netiek būvēta; zāles sienas ir 16 m augstas.
  refreshTexts(root, t);
  // v16: nekustīgās daļas apvieno pēc materiāla (mazāk zīmēšanas izsaukumu), katru augšējā līmeņa grupu atsevišķi
  // (skats no augšas slēpj grupas pēc nosaukuma). ?batch=0 – bez apvienošanas (salīdzināšanai).
  const batchStats = { before: 0, after: 0 };
  if (!(typeof location !== 'undefined' && new URLSearchParams(location.search).get('batch') === '0')) {
    for (const c of [...root.children]) {
      if (!c.isGroup || c.userData.noBatch) continue;
      const r = batchStatic(c, { name: `${c.name || 'group'}-batch` });
      batchStats.before += r.before;
      batchStats.after += r.after;
    }
  }
  // Valodas maiņa: pārzīmē visus tulkojamos uzrakstus (telpas, marķējumi, dēlis).
  const relabel = (tr) => refreshTexts(root, tr);
  // v18: portretu vietas (Employee of the Year) – tekstūras iezīmē main.js (NPC portreti)
  const portraitSlots = [];
  root.traverse((o) => { if (o.userData.portrait) portraitSlots.push(o); });
  return { root, hangarDoor, pump, marker, props, aircraft, relabel, movables, accessDoors, plates, safety, batchStats, gates, pickables, portraitSlots, cargo, cranes, removableRails };
}

export { addBox };
