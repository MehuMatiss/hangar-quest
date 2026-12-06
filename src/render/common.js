import * as THREE from 'three';

const matCache = new Map();

/** Kešots Lambert materiāls (atkārtoti lietojams visiem objektiem). */
export function mat(color, opts = {}) {
  const key = `${color}|${JSON.stringify(opts)}`;
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshLambertMaterial({ color, ...opts }));
  return matCache.get(key);
}

export const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
export const UNIT_CYL = new THREE.CylinderGeometry(1, 1, 1, 16);

export function addBox(parent, color, w, h, d, x, y, z, opts) {
  const m = new THREE.Mesh(UNIT_BOX, mat(color, opts));
  m.scale.set(Math.max(w, 0.001), Math.max(h, 0.001), Math.max(d, 0.001));
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

/** Cilindrs; axis – 'x' | 'y' | 'z' (garenass). */
export function addCyl(parent, color, r, h, x, y, z, axis = 'y', opts) {
  const m = new THREE.Mesh(UNIT_CYL, mat(color, opts));
  m.scale.set(r, h, r);
  if (axis === 'x') m.rotation.z = Math.PI / 2;
  if (axis === 'z') m.rotation.x = Math.PI / 2;
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

/** Slīpa sija starp diviem punktiem (piem., kāpņu vaigs, diagonāle). */
export function addBeam(parent, color, a, b, thick = 0.06, opts) {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const len = va.distanceTo(vb);
  const m = new THREE.Mesh(UNIT_BOX, mat(color, opts));
  m.scale.set(thick, thick, len);
  m.position.copy(va).add(vb).multiplyScalar(0.5);
  m.lookAt(vb);
  parent.add(m);
  return m;
}

export function hashString(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Deterministisks pseidogadījuma ģenerators (lai plaukti izskatās vienādi katrā ielādē). */
export function rng(seed) {
  let s = seed || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const COLORS = {
  yellow: 0xf5c518,
  red: 0xd63031,
  white: 0xf0f0f0,
  green: 0x27ae60,
  blue: 0x2980b9,
  black: 0x222222,
};

/** Teksta plāksne (canvas tekstūra). Plakne guļ XY plaknē; izmanto rotation, lai noliktu uz grīdas. */
export function makeTextPlane(lines, { width = 2, color = '#ffffff', bg = null, font = 'bold', aspect = 2 } = {}) {
  const cw = 512;
  const ch = Math.round(cw / aspect);
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const g = canvas.getContext('2d');
  if (bg) {
    g.fillStyle = bg;
    g.fillRect(0, 0, cw, ch);
  }
  g.fillStyle = color;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const arr = Array.isArray(lines) ? lines : [lines];
  const main = arr[0];
  const mainSize = Math.min(ch * (arr.length > 1 ? 0.55 : 0.8), (cw * 1.5) / Math.max(1, main.length));
  g.font = `${font} ${mainSize}px sans-serif`;
  g.fillText(main, cw / 2, arr.length > 1 ? ch * 0.36 : ch / 2);
  if (arr.length > 1) {
    const sub = arr.slice(1).join(' ');
    const subSize = Math.min(ch * 0.16, (cw * 1.7) / Math.max(1, sub.length));
    g.font = `${subSize}px sans-serif`;
    g.fillText(sub, cw / 2, ch * 0.78);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(width, width / aspect),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
  );
  return m;
}

/**
 * Tulkojams teksts pasaulē: grupa, kuras teksta plāksne tiek (pār)zīmēta ar refreshTexts().
 * @param lines rindas – vai nu tīrs teksts (piem., telpas numurs), vai { key: 'valodu atslēga' }
 */
export function makeI18nText(lines, opts = {}) {
  const g = new THREE.Group();
  g.userData.i18nText = { lines, opts };
  return g;
}

/** Pārzīmē visus tulkojamos tekstus zem root ar funkciju t(atslēga). */
export function refreshTexts(root, t) {
  root.traverse((g) => {
    const spec = g.userData.i18nText;
    if (!spec) return;
    for (const old of [...g.children]) {
      g.remove(old);
      old.geometry?.dispose();
      old.material?.map?.dispose();
      old.material?.dispose();
    }
    // short – bez paskaidrojuma iekavās (durvju plāksnēm: "Toolstore (instrumentu noliktava)" → "Toolstore")
    let lines = spec.lines.map((l) => (typeof l === 'string' ? l : t(l.key))).map((l) => (spec.opts.short ? l.replace(/\s*\([^)]*\)\s*$/, '') : l));
    // v15: nosaukums jau ietver numuru ("C3 — Trauku mazgātava") – grīdas uzrakstā viena rinda, numurs neatkārtojas
    if (lines.length === 2 && lines[1].startsWith(`${lines[0]} —`)) lines = [lines[1]];
    spec.current = lines;
    g.add(makeTextPlane(lines, spec.opts));
  });
}

// ---------------------------------------------------------------------------------------------
// Materiāli pēc foto (references/IMG20261203*.jpg). Tekstūras ir procedurālas (canvas), viena
// tekstūras flīze = `tile` metri; UV tiek rēķināti pasaules koordinātās (worldUV), tāpēc raksts
// ir vienā mērogā uz visām sienām un grīdām neatkarīgi no kastes izmēra.

function canvasTex(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function speckle(g, s, n, alpha, seed = 7) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const v = Math.floor(r() * 60) - 30;
    g.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${alpha * Math.abs(v) / 30})`;
    g.fillRect(r() * s, r() * s, 1 + r() * 2, 1 + r() * 2);
  }
}

const texCache = {};
/** Tekstūras: epoxy (zāles grīda, flīze 6 m), block (balti betona bloki, 2.4 m), panel (sendvičpaneļi, 4 m),
 *  deck (jumta profilloksne, 2 m), mat (gumijas paklājs, 1 m), vinyl (zils linolejs, 2 m), grating (režģis, 0.6 m). */
export function texture(kind) {
  if (texCache[kind]) return texCache[kind];
  const T = {
    epoxy: () => canvasTex(512, (g, s) => {
      g.fillStyle = '#dfe2e2'; g.fillRect(0, 0, s, s);
      speckle(g, s, 9000, 0.05, 3);
      g.strokeStyle = 'rgba(120,128,134,0.35)'; g.lineWidth = 2; // grīdas šuves ik 6 m
      g.strokeRect(1, 1, s - 2, s - 2);
    }),
    block: () => canvasTex(512, (g, s) => {
      g.fillStyle = '#eceeec'; g.fillRect(0, 0, s, s);
      speckle(g, s, 6000, 0.05, 11);
      g.strokeStyle = 'rgba(150,155,155,0.55)'; g.lineWidth = 2;
      const bh = s / 12; const bw = s / 6; // bloki 0.4 × 0.2 m (flīze 2.4 m)
      for (let row = 0; row <= 12; row++) {
        g.beginPath(); g.moveTo(0, row * bh); g.lineTo(s, row * bh); g.stroke();
        for (let col = 0; col <= 6; col++) {
          const x = col * bw + (row % 2 ? bw / 2 : 0);
          g.beginPath(); g.moveTo(x, row * bh); g.lineTo(x, row * bh + bh); g.stroke();
        }
      }
    }),
    panel: () => canvasTex(256, (g, s) => {
      g.fillStyle = '#c4cacf'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 4; i++) { // horizontāli paneļi 1 m
        const y = (i * s) / 4;
        g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(0, y + 2, s, 3);
        g.fillStyle = 'rgba(70,80,90,0.35)'; g.fillRect(0, y, s, 2);
        for (let k = 1; k < 4; k++) { g.fillStyle = 'rgba(90,100,110,0.12)'; g.fillRect(0, y + (k * s) / 16, s, 1); }
      }
    }),
    deck: () => canvasTex(256, (g, s) => {
      g.fillStyle = '#8f9ba7'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(40,50,60,0.25)'; g.fillRect((i * s) / 8, 0, s / 32, s); }
    }),
    mat: () => canvasTex(128, (g, s) => {
      g.fillStyle = '#1e2124'; g.fillRect(0, 0, s, s);
      g.fillStyle = 'rgba(255,255,255,0.06)';
      for (let i = 0; i < s; i += 8) for (let j = (i / 8) % 2 ? 4 : 0; j < s; j += 8) g.fillRect(i, j, 3, 3);
    }),
    vinyl: () => canvasTex(256, (g, s) => {
      g.fillStyle = '#2e3b52'; g.fillRect(0, 0, s, s);
      speckle(g, s, 4000, 0.08, 5);
    }),
    // v21: neitrāli pelēks linolejs 2. stāva telpām bez paklāja / linoleja (2 m)
    greyVinyl: () => canvasTex(256, (g, s) => {
      g.fillStyle = '#8e9396'; g.fillRect(0, 0, s, s);
      speckle(g, s, 5000, 0.06, 17);
      g.strokeStyle = 'rgba(60,66,70,0.18)'; g.lineWidth = 1; g.strokeRect(0.5, 0.5, s - 1, s - 1);
    }),
    // v14: flīzes dušā / tualetē (0,3 m)
    tile: () => canvasTex(128, (g, s) => {
      g.fillStyle = '#d8dde0'; g.fillRect(0, 0, s, s);
      g.strokeStyle = 'rgba(120,130,138,0.6)'; g.lineWidth = 2;
      for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(0, (i * s) / 4); g.lineTo(s, (i * s) / 4); g.stroke(); g.beginPath(); g.moveTo((i * s) / 4, 0); g.lineTo((i * s) / 4, s); g.stroke(); }
    }),
    grating: () => canvasTex(64, (g, s) => {
      g.fillStyle = '#b4bbc1'; g.fillRect(0, 0, s, s);
      g.fillStyle = 'rgba(40,45,50,0.55)';
      for (let i = 4; i < s; i += 10) for (let j = 3; j < s; j += 10) g.fillRect(i, j, 5, 6);
    }),
    hazard: () => canvasTex(64, (g, s) => {
      g.fillStyle = '#f2c230'; g.fillRect(0, 0, s, s);
      g.fillStyle = '#1b1b1b';
      for (let k = -s; k < s * 2; k += 32) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 16, 0); g.lineTo(k + 16 - s, s); g.lineTo(k - s, s); g.fill(); }
    }),
  };
  texCache[kind] = T[kind]();
  return texCache[kind];
}

/** UV no pasaules koordinātām (flīze `tile` metri) apvienotai kastu ģeometrijai. */
export function worldUV(geo, tile) {
  const p = geo.attributes.position;
  const n = geo.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)); const ay = Math.abs(n.getY(i)); const az = Math.abs(n.getZ(i));
    let u; let v;
    if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); } else if (ax >= az) { u = p.getZ(i); v = p.getY(i); } else { u = p.getX(i); v = p.getY(i); }
    uv[i * 2] = u / tile; uv[i * 2 + 1] = v / tile;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

/** Materiāls ar procedurālo tekstūru (krāsu var tonēt ar `color`). */
export function texMat(kind, opts = {}) {
  const key = `tex|${kind}|${JSON.stringify(opts)}`;
  if (!matCache.has(key)) {
    const M = opts.standard ? THREE.MeshStandardMaterial : THREE.MeshLambertMaterial;
    const { standard, ...rest } = opts;
    matCache.set(key, new M({ map: texture(kind), ...rest }));
  }
  return matCache.get(key);
}

let stripeTex = null;
export function stripeTexture() {
  if (stripeTex) return stripeTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#1e1e1e';
  g.fillRect(0, 0, 64, 64);
  g.strokeStyle = '#f5c518';
  g.lineWidth = 14;
  for (let i = -64; i <= 128; i += 32) {
    g.beginPath();
    g.moveTo(i, 64);
    g.lineTo(i + 64, 0);
    g.stroke();
  }
  stripeTex = new THREE.CanvasTexture(c);
  stripeTex.wrapS = THREE.RepeatWrapping;
  stripeTex.wrapT = THREE.RepeatWrapping;
  stripeTex.colorSpace = THREE.SRGBColorSpace;
  return stripeTex;
}
