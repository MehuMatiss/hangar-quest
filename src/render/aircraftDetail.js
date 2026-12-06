// v13 lidmašīnas detaļas (render/aircraft.js): dzinēji ar ventilatora lāpstiņām, fan cowl durvīm, C-duct un izplūdi;
// Airbus tipa pilotu kabīnes logi; spārnu vadības virsmas (slats, spoileri, flaps, aileroni) kā atsevišķas detaļas.
// Lokālās asis kā aircraft.js: x = u (no deguna uz asti), y – augstums, z = v (+ kreisā puse, L).
import * as THREE from 'three';
import { addBox, addCyl, addBeam, mat } from './common.js';
import { ENGINE_SECTIONS, COCKPIT_WINDOWS, CONTROL_SURFACES } from '../world/aircraftDetailSpec.js';

export { ENGINE_SECTIONS, COCKPIT_WINDOWS, CONTROL_SURFACES };

const DS = { side: THREE.DoubleSide };

/** Rotācijas virsma ap x asi: profils [[r, x], ...]. */
function latheX(profile, color, opts = DS, segs = 48) {
  const geo = new THREE.LatheGeometry(profile.map(([r, x]) => new THREE.Vector2(r, x)), segs);
  geo.rotateZ(-Math.PI / 2); // lathe y → x
  return new THREE.Mesh(geo, mat(color, opts));
}
/** Gredzens (šuve) ap x asi. */
function ringX(parent, color, R, tube, x) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(R, tube, 6, 48), mat(color));
  m.rotation.y = Math.PI / 2;
  m.position.x = x;
  parent.add(m);
  return m;
}
/** Plakans gredzens (disks ar caurumu), vērsts gar x. */
function annulusX(parent, color, r0, r1, x, opts = DS) {
  const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 48), mat(color, opts));
  m.rotation.y = Math.PI / 2;
  m.position.x = x;
  parent.add(m);
  return m;
}
/** Punkts uz rotācijas virsmas: leņķis φ no augšas (0 = augša, π/2 = sāns +z). */
const onRing = (x, r, phi) => [x, r * Math.cos(phi), r * Math.sin(phi)];

// ------------------------------------------------------------------------------------------ dzinējs
const NAC = {
  WHITE: 0xf3f5f7, // ieplūdes apvalks
  FAN_COWL: 0xd3dbe3, // fan cowl durvis (nedaudz pelēkākas)
  C_DUCT: 0xb3bec9, // C-duct / reversa apvalks (vēl pelēkāks)
  LIP: 0xc9ced4,
  SEAM: 0x3b434c,
  INSIDE: 0x2a3038,
  BLADE: 0xb4bcc4,
  CORE: 0x8f969d,
  HOT: 0x4a3f38,
};

/**
 * Dzinēja grupa (CFM56 / LEAP stilā). Priekša – −x. Atgriež grupu ar nosauktām daļām: inlet, fan (griežama grupa),
 * fanCowl, cDuct, exhaust. Pozīciju (ieplūdes priekšas centru) uzliek izsaucējs.
 */
export function createEngine(name) {
  const g = new THREE.Group();
  g.name = name;
  const parts = {};
  const part = (id) => {
    const p = new THREE.Group();
    p.name = `${name}-${id}`;
    g.add(p);
    parts[id] = p;
    return p;
  };
  // --- ieplūde: metāla lūpa, balts apvalks, tumša iekšpuse
  const inlet = part('inlet');
  inlet.add(latheX([[0.94, 0.9], [0.96, 0.3], [1.0, 0.06], [1.05, 0.0], [1.1, 0.04]], NAC.INSIDE));
  inlet.add(latheX([[1.1, 0.04], [1.15, 0.2], [1.17, 0.9]], NAC.WHITE));
  ringX(inlet, NAC.LIP, 1.05, 0.045, 0.02);
  // --- ventilators: konusveida spineris un 24 sasvērtas lāpstiņas; aiz tām tumšs disks (nevar redzēt cauri)
  const fan = new THREE.Group();
  fan.name = `${name}-fan`;
  fan.position.x = 0.62;
  inlet.add(fan);
  parts.fanRotor = fan;
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.5, 24), mat(0xdfe3e7));
  spinner.rotation.z = Math.PI / 2; // smaile uz −x
  spinner.position.x = -0.15;
  fan.add(spinner);
  addBox(fan, 0x1b1b1b, 0.2, 0.03, 0.012, -0.2, 0.1, 0.0).rotation.z = -0.5; // spinera spirāles zīme
  const bladeGeo = new THREE.BoxGeometry(0.025, 0.66, 0.26);
  bladeGeo.translate(0, 0.27 + 0.33, 0);
  const bladeMat = mat(NAC.BLADE);
  const N = 24;
  for (let k = 0; k < N; k++) {
    const arm = new THREE.Group();
    arm.rotation.x = (k * Math.PI * 2) / N;
    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    blade.rotation.y = 0.75; // lāpstiņas leņķis – starp lāpstiņām redzamas spraugas
    arm.add(blade);
    fan.add(arm);
  }
  addCyl(fan, 0x9aa1a8, 0.3, 0.12, 0.08, 0, 0, 'x'); // rumba
  annulusX(inlet, 0x15191d, 0.0, 0.95, 0.98);
  // --- fan cowl durvis: divas puses (šuve apakšā un pie pilona), aizbīdņi apakšā, šķērsšuves
  const fc = part('fanCowl');
  fc.add(latheX([[1.17, 0.9], [1.175, 1.6], [1.17, 2.4]], NAC.FAN_COWL));
  ringX(fc, NAC.SEAM, 1.172, 0.012, 0.9);
  ringX(fc, NAC.SEAM, 1.172, 0.012, 2.4);
  for (const phi of [Math.PI, 0.45, -0.45]) addBeam(fc, NAC.SEAM, onRing(0.9, 1.182, phi), onRing(2.4, 1.182, phi), 0.022);
  for (const x of [1.15, 1.65, 2.15]) {
    const [, y, z] = onRing(x, 1.18, Math.PI);
    addBox(fc, 0x1f252b, 0.22, 0.02, 0.08, x, y - 0.005, z); // aizbīdņi (latches)
  }
  for (const s of [-1, 1]) {
    // atvēršanas punktu atzīmes sānos un apkopes lūciņa (oil check) labajā / kreisajā durvī
    const [, y, z] = onRing(1.65, 1.185, s * 1.25);
    addBox(fc, NAC.SEAM, 0.3, 0.2, 0.01, 1.65, y, z).rotation.x = -s * 1.25;
  }
  // --- C-duct (reversa apvalks): konuss, šuve apakšā / augšā, translating sleeve šuve, 4 kaskāžu paneļu kontūras
  const cd = part('cDuct');
  cd.add(latheX([[1.17, 2.4], [1.16, 3.0], [1.11, 3.6], [1.02, 4.0]], NAC.C_DUCT));
  ringX(cd, NAC.SEAM, 1.15, 0.016, 3.05); // translating sleeve
  ringX(cd, NAC.SEAM, 1.03, 0.012, 3.98);
  for (const phi of [Math.PI, 0.45, -0.45]) addBeam(cd, NAC.SEAM, onRing(2.4, 1.18, phi), onRing(3.98, 1.03, phi), 0.022);
  for (const phi of [1.0, 2.0, -1.0, -2.0]) {
    const a = onRing(2.55, 1.176, phi);
    const b = onRing(2.95, 1.168, phi);
    addBeam(cd, 0x6f7b85, a, b, 0.05); // kaskāžu nodalījumu atzīmes (blocker doors)
  }
  // --- izplūde: tumšs ventilatora sprauslas gredzens, primārā sprausla (metāls), karstais gals un konuss
  const ex = part('exhaust');
  annulusX(ex, 0x1b1f24, 0.74, 1.01, 3.95);
  ex.add(latheX([[0.76, 3.85], [0.72, 4.3], [0.58, 4.8]], NAC.CORE));
  ringX(ex, 0x5d6670, 0.74, 0.012, 4.3);
  annulusX(ex, NAC.HOT, 0.36, 0.585, 4.8);
  const plug = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.6, 24), mat(0x9a8f85));
  plug.rotation.z = -Math.PI / 2; // smaile uz +x
  plug.position.x = 5.1;
  ex.add(plug);
  g.userData.engineParts = parts;
  return g;
}

// ------------------------------------------------------------------------------------------ kabīnes logi
export function radiusAt(profile, u) {
  for (let i = 1; i < profile.length; i++) {
    if (u <= profile[i][1]) {
      const [r0, u0] = profile[i - 1];
      const [r1, u1] = profile[i];
      return r0 + ((r1 - r0) * (u - u0)) / Math.max(1e-9, u1 - u0);
    }
  }
  return profile[profile.length - 1][0];
}
const DEG = Math.PI / 180;
/**
 * Fizelāžas virsmai pieguļošs četrstūris (u, α – leņķis no augšas) ar nobīdi off uz āru; side ±1.
 * corners: [[u, α°] × 4] secībā p00, p10, p11, p01.
 */
function skinPatch(profile, cy, side, corners, off, color, N = 8, material = null) {
  const pos = [];
  const idx = [];
  const lerp = (a, b, t) => a + (b - a) * t;
  for (let j = 0; j <= N; j++) {
    for (let i = 0; i <= N; i++) {
      const s = i / N; const t = j / N;
      const u = lerp(lerp(corners[0][0], corners[1][0], s), lerp(corners[3][0], corners[2][0], s), t);
      const a = lerp(lerp(corners[0][1], corners[1][1], s), lerp(corners[3][1], corners[2][1], s), t) * DEG;
      const r = radiusAt(profile, u) + off;
      pos.push(u, cy + r * Math.cos(a), side * r * Math.sin(a));
    }
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = j * (N + 1) + i; const b = a + 1; const c = a + N + 1; const d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, material || mat(color, DS));
}
/** Četrstūris, paplašināts no centra par du (u) un da (grādi). */
function inflate(c, du, da) {
  const cu = c.reduce((s, p) => s + p[0], 0) / 4;
  const ca = c.reduce((s, p) => s + p[1], 0) / 4;
  return c.map(([u, a]) => [u + Math.sign(u - cu) * du, a + Math.sign(a - ca) * da]);
}
/** Vai punkts (u, α) ir izliektā četrstūrī c. */
function inQuad(c, u, a) {
  let sgn = 0;
  for (let k = 0; k < 4; k++) {
    const [u0, a0] = c[k];
    const [u1, a1] = c[(k + 1) % 4];
    const cr = (u1 - u0) * (a - a0) - (a1 - a0) * (u - u0);
    if (Math.abs(cr) < 1e-12) continue;
    if (sgn === 0) sgn = Math.sign(cr);
    else if (Math.sign(cr) !== sgn) return false;
  }
  return true;
}
/** Gredzens uz fizelāžas virsmas starp ārējo (outer) un iekšējo (inner) četrstūri – loga rāmis ap ailu. */
function skinRing(profile, cy, side, outer, inner, off, color, N = 6) {
  const g = new THREE.Group();
  for (let k = 0; k < 4; k++) {
    const k1 = (k + 1) % 4;
    g.add(skinPatch(profile, cy, side, [outer[k], outer[k1], inner[k1], inner[k]], off, color, N));
  }
  return g;
}

/**
 * v16: izgriež kabīnes logu ailas deguna rotācijas virsmā (pēc rotateZ/translate: x = u, y – augstums, z – sānis).
 * Izmet trijstūrus, kuriem kaut viena virsotne ir loga četrstūrī (u, α): aila ir nedaudz lielāka par stiklu, un tās
 * robainā mala (≤ viens trijstūris: 5 cm × 2,5°) paliek zem rāmja gredzeniem ārpusē un iekšpusē (createCockpitWindows).
 * Virsmai jābūt pietiekami sīki sadalītai (sk. aircraft.js).
 */
export function cutWindowOpenings(geo, cy) {
  const pos = geo.attributes.position;
  const idx = geo.index.array;
  const keep = [];
  const holes = Object.values(COCKPIT_WINDOWS).map((c) => inflate(c, 0.012, 0.6));
  const inside = new Uint8Array(pos.count);
  for (let v = 0; v < pos.count; v++) {
    const a = Math.atan2(Math.abs(pos.getZ(v)), pos.getY(v) - cy) / DEG;
    inside[v] = holes.some((h) => inQuad(h, pos.getX(v), a)) ? 1 : 0;
  }
  for (let i = 0; i < idx.length; i += 3) {
    if (!(inside[idx[i]] || inside[idx[i + 1]] || inside[idx[i + 2]])) keep.push(idx[i], idx[i + 1], idx[i + 2]);
  }
  geo.setIndex(keep);
  geo.computeVertexNormals();
}

// Stikli: caurspīdīgi (no ārpuses redz kabīnes iekšpusi, no iekšpuses – angāru); vējstikli biezāki / zaļganāki.
const GLASS_MAT = {
  windshield: new THREE.MeshStandardMaterial({ color: 0x9fc6c0, roughness: 0.06, metalness: 0.2, transparent: true, opacity: 0.26, depthWrite: false, side: THREE.DoubleSide }),
  side: new THREE.MeshStandardMaterial({ color: 0xb4d2e6, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }),
};
/**
 * Airbus tipa kabīnes logi abās pusēs: rāmji, stikli, vējstiklu tīrītāji, bīdāmā loga sliedes un rokturis.
 * v16: fizelāžā – īstas ailas (cutWindowOpenings), rāmis ir gredzens ap ailu, stikls caurspīdīgs. Atšķiras: vējstikls
 * (tumšs biezs rāmis, zaļgans stikls, tīrītājs), bīdāmais logs (gaišs rāmis, sliedes, sarkans rokturis), fiksētais
 * sānu logs (tumšs rāmis, bez sliedēm).
 */
export function createCockpitWindows(profile, cy) {
  const g = new THREE.Group();
  g.name = 'cockpit-windows';
  for (const side of [1, -1]) {
    const sd = side > 0 ? 'L' : 'R';
    for (const [kind, c] of Object.entries(COCKPIT_WINDOWS)) {
      const frameCol = kind === 'sliding' ? 0x9aa3ab : 0x3a4048;
      const width = kind === 'windshield' ? [0.085, 3.8] : [0.075, 3.4];
      const outer = inflate(c, width[0], width[1]);
      const inner = inflate(c, -0.025, -1.2);
      const frame = skinRing(profile, cy, side, outer, inner, 0.01, frameCol);
      frame.name = `cockpit-${kind}-${sd}-frame`;
      // iekšējā apdare (no kabīnes puses) – sedz ailas robaino malu
      const trim = skinRing(profile, cy, side, outer, inner, -0.02, kind === 'sliding' ? 0x6b747d : 0x2b3138);
      trim.name = `cockpit-${kind}-${sd}-trim`;
      g.add(trim);
      const glass = skinPatch(profile, cy, side, inflate(c, 0.015, 0.8), 0.006, 0, 8, GLASS_MAT[kind === 'windshield' ? 'windshield' : 'side']);
      glass.name = `cockpit-${kind}-${sd}`;
      glass.renderOrder = 2; // pēc kabīnes iekšpuses
      g.add(frame, glass);
    }
    // vējstikla tīrītājs (pie apakšējās malas)
    const r = (u) => radiusAt(profile, u) + 0.03;
    const p = (u, a) => [u, cy + r(u) * Math.cos(a * DEG), side * r(u) * Math.sin(a * DEG)];
    addBeam(g, 0x15181b, p(1.0, 46), p(1.35, 22), 0.025);
    // bīdāmā loga sliede (zem un virs loga, uz aizmuguri) un rokturis
    addBeam(g, 0x8a939b, p(2.1, 73.5), p(3.35, 73.5), 0.02);
    addBeam(g, 0x8a939b, p(2.1, 42.5), p(3.35, 44.5), 0.02);
    addBeam(g, 0xc0392b, p(2.85, 56), p(2.85, 62), 0.025);
  }
  return g;
}

// ------------------------------------------------------------------------------------------ spārnu vadības virsmas
// Spārna plāns (A320, u – no deguna, v – no ass): priekšmala LE(v), aizmugurējā mala TE(v) ar lūzumu pie v 6,3.
const LE = (v) => 11.8 + ((v - 1.5) * 8.2) / 16;
const TE = (v) => (v <= 6.3 ? 20.2 + ((v - 1.5) * 0.6) / 4.8 : 20.8 + ((v - 6.3) * 1.0) / 11.2);
const flapChord = (v) => (v <= 6.3 ? 1.6 : 1.45 - ((v - 6.3) * 0.45) / 6.5);
const SURF_COL = { slats: 0xa9b6c3, spoilers: 0x86929f, flaps: 0xd0d7de, ailerons: 0x7fa6cc };

/** Plāksne (u, v) → (x = U(u), z = s·v); biezums D no y = top − D līdz top. */
function wingPlate(quad, U, s, top, D, color) {
  const shape = new THREE.Shape(quad.map(([u, v]) => new THREE.Vector2(U(u), s * v)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: D, bevelEnabled: false });
  geo.rotateX(Math.PI / 2); // forma xy → xz, izspiedums uz −y
  geo.translate(0, top, 0);
  return new THREE.Mesh(geo, mat(color, DS));
}

/**
 * Vadības virsmas vienam spārnam (pievieno spārna V formas grupai `pivot`, kur augšējā virsma ir y = 0).
 * Katra virsma ir sava grupa ar eņģi (position – eņģes ass viduspunkts; userData.hingeAxis – vienības vektors),
 * lai vēlāk to varētu pagriezt (animācija). Atgriež { slats: [], spoilers: [], flaps: [], ailerons: [] }.
 */
export function createControlSurfaces(pivot, U, s, prefix, colors = null) {
  const COL = colors || SURF_COL; // v18: krāsojums (piem., gruntskrāsa)
  const out = { slats: [], spoilers: [], flaps: [], ailerons: [] };
  const SEAM = 0x2f363d;
  const add = (kind, i, quad, hingeA, hingeB, top, D, seamTop = true) => {
    const hinge = new THREE.Group();
    const ha = new THREE.Vector3(U(hingeA[0]), 0, s * hingeA[1]);
    const hb = new THREE.Vector3(U(hingeB[0]), 0, s * hingeB[1]);
    hinge.position.copy(ha).add(hb).multiplyScalar(0.5);
    hinge.name = `${prefix}-${kind.slice(0, -1)}-${i + 1}`;
    hinge.userData = { controlSurface: kind.slice(0, -1), index: i + 1, hingeAxis: hb.clone().sub(ha).normalize() };
    const panel = wingPlate(quad, U, s, top, D, COL[kind]);
    panel.position.sub(hinge.position);
    hinge.add(panel);
    if (seamTop) {
      // tumša šuve ap paneli (nedaudz lielāka plāksne zem tā)
      const cu = quad.reduce((a, p) => a + p[0], 0) / 4;
      const cv = quad.reduce((a, p) => a + p[1], 0) / 4;
      const big = quad.map(([u, v]) => [u + Math.sign(u - cu) * 0.05, v + Math.sign(v - cv) * 0.05]);
      pivot.add(wingPlate(big, U, s, 0.008, 0.006, SEAM));
    }
    pivot.add(hinge);
    out[kind].push(hinge);
  };
  // slats – gar priekšmalu, aptver malu (redzami no augšas, priekšas un apakšas)
  CONTROL_SURFACES.slats.forEach(([v0, v1], i) => {
    const q = [[LE(v0) - 0.04, v0], [LE(v0) + 0.55, v0], [LE(v1) + 0.55, v1], [LE(v1) - 0.04, v1]];
    add('slats', i, q, [LE(v0) + 0.55, v0], [LE(v1) + 0.55, v1], 0.012, 0.325, false);
    pivot.add(wingPlate([[LE(v0) + 0.55, v0], [LE(v0) + 0.6, v0], [LE(v1) + 0.6, v1], [LE(v1) + 0.55, v1]], U, s, 0.009, 0.006, SEAM));
  });
  // flaps – iekšējā aizmugurējā mala (abās pusēs redzami, aptver TE)
  CONTROL_SURFACES.flaps.forEach(([v0, v1], i) => {
    const q = [[TE(v0) - flapChord(v0), v0], [TE(v0) + 0.02, v0], [TE(v1) + 0.02, v1], [TE(v1) - flapChord(v1), v1]];
    add('flaps', i, q, [TE(v0) - flapChord(v0), v0], [TE(v1) - flapChord(v1), v1], 0.014, 0.33);
  });
  // aileroni – ārējā aizmugurējā mala
  CONTROL_SURFACES.ailerons.forEach(([v0, v1], i) => {
    const c0 = 0.95; const c1 = 0.7;
    const q = [[TE(v0) - c0, v0], [TE(v0) + 0.02, v0], [TE(v1) + 0.02, v1], [TE(v1) - c1, v1]];
    add('ailerons', i, q, [TE(v0) - c0, v0], [TE(v1) - c1, v1], 0.014, 0.33);
  });
  // spoileri – augšējā virsmā tieši priekšā flaps
  CONTROL_SURFACES.spoilers.forEach(([v0, v1], i) => {
    const f0 = TE(v0) - flapChord(v0) - 0.08;
    const f1 = TE(v1) - flapChord(v1) - 0.08;
    const q = [[f0 - 0.8, v0], [f0, v0], [f1, v1], [f1 - 0.8, v1]];
    add('spoilers', i, q, [f0 - 0.8, v0], [f1 - 0.8, v1], 0.016, 0.012);
  });
  return out;
}

// ------------------------------------------------------------------------------------------ v16: pilotu kabīne
const CK = {
  FLOOR: 0x3a4048, PANEL: 0x2b3138, PANEL_FACE: 0x353d46, SCREEN: 0x0b1620, SKY: 0x2f7fd0, GROUND: 0x8a5a2b,
  SEAT: 0x2a3340, SEAT_BASE: 0x5b636b, SHEEP: 0xcfc6b5, CONSOLE: 0x30373f, LINING: 0xc9ced4,
};
/** Displejs uz paneļa (u – virsmas vieta, skats uz +u – pret pilotiem). kind: 'pfd' | 'nd' | 'ecam' */
function screen(g, kind, u, v, y, s = 0.2) {
  addBox(g, 0x111417, 0.012, s + 0.03, s + 0.03, u, y, v); // rāmis
  addBox(g, CK.SCREEN, 0.014, s, s, u + 0.002, y, v, { emissive: 0x06121c });
  if (kind === 'pfd') {
    addBox(g, CK.SKY, 0.016, s * 0.48, s * 0.8, u + 0.003, y + s * 0.2, v, { emissive: 0x174a80 });
    addBox(g, CK.GROUND, 0.016, s * 0.4, s * 0.8, u + 0.003, y - s * 0.22, v, { emissive: 0x4a2c10 });
    addBox(g, 0xf5c518, 0.018, 0.012, s * 0.4, u + 0.004, y, v, { emissive: 0x806000 });
  } else if (kind === 'nd') {
    for (const k of [0.25, 0.5, 0.75]) addBox(g, 0x2ecc71, 0.016, 0.006, s * 0.7 * k + 0.02, u + 0.003, y - s * 0.3 + s * 0.55 * k, v, { emissive: 0x0f6a30 });
    addBox(g, 0xff7ad9, 0.016, s * 0.5, 0.006, u + 0.003, y, v, { emissive: 0x803070 });
  } else {
    for (let k = 0; k < 4; k++) addBox(g, k % 2 ? 0x2ecc71 : 0xffffff, 0.016, 0.01, s * 0.6, u + 0.003, y + s * 0.3 - k * s * 0.18, v, { emissive: k % 2 ? 0x0f6a30 : 0x707070 });
  }
}
/** Pilota krēsls (centrs u, v; seja uz −u – pret paneli). */
function pilotSeat(g, u, v, F) {
  addCyl(g, CK.SEAT_BASE, 0.09, 0.36, u + 0.05, F + 0.18, v, 'y'); // statnis
  addBox(g, CK.SEAT_BASE, 0.5, 0.05, 0.12, u + 0.05, F + 0.02, v - 0.18); // sliedes
  addBox(g, CK.SEAT_BASE, 0.5, 0.05, 0.12, u + 0.05, F + 0.02, v + 0.18);
  addBox(g, CK.SEAT, 0.52, 0.12, 0.52, u, F + 0.42, v); // sēdeklis
  addBox(g, CK.SHEEP, 0.48, 0.02, 0.46, u, F + 0.49, v); // aitādas pārklājs
  const back = addBox(g, CK.SEAT, 0.12, 0.68, 0.5, u + 0.3, F + 0.82, v); // atzveltne
  back.rotation.z = -0.12;
  addBox(g, CK.SHEEP, 0.02, 0.6, 0.44, u + 0.235, F + 0.82, v).rotation.z = -0.12;
  addBox(g, CK.SEAT, 0.1, 0.18, 0.3, u + 0.36, F + 1.26, v); // pagalvis
  for (const s of [-1, 1]) addBox(g, CK.SEAT_BASE, 0.36, 0.05, 0.06, u + 0.02, F + 0.66, v + s * 0.28); // roku balsti
}
/**
 * Pilotu kabīnes iekšpuse (c = type.cabin, c.cockpit = { u, v }): grīda, instrumentu panelis ar 6 displejiem un
 * pretatspīduma vairogu (FCU), centrālā pults ar dzinēju vadības svirām, divi pilotu krēsli, sānu konsoles ar sānu
 * vadības svirām (sidestick), griestu panelis. Sadursmes – plānojuma daļas (h04Layout.js COCKPIT_PARTS).
 */
export function createCockpitInterior(c) {
  const g = new THREE.Group();
  g.name = 'cockpit-interior';
  const F = c.floorY;
  // grīda (seko fizelāžas sašaurinājumam pret degunu)
  for (const [u0, u1, w] of [[1.1, 2.0, 1.12], [2.0, 2.8, 1.45], [2.8, c.cockpit.u[1], 1.6]]) addBox(g, CK.FLOOR, u1 - u0, 0.03, w * 2, (u0 + u1) / 2, F - 0.015, 0);
  // instrumentu panelis: korpuss u 1,0…1,55 (priekšā – zem vējstikla), virsma pret pilotiem nedaudz atgāzta
  addBox(g, CK.PANEL, 0.55, F + 1.08 - F, 1.84, 1.27, F + 0.54, 0);
  const face = new THREE.Group();
  face.position.set(1.55, F + 0.62, 0);
  face.rotation.z = 0.18; // augša uz priekšu (prom no pilotiem)
  g.add(face);
  addBox(face, CK.PANEL_FACE, 0.02, 0.62, 1.84, 0.0, 0.0, 0);
  for (const [kind, v] of [['pfd', 0.72], ['nd', 0.45], ['ecam', 0.1], ['ecam', -0.1], ['nd', -0.45], ['pfd', -0.72]]) {
    screen(face, kind, 0.01, v, kind === 'ecam' ? (v > 0 ? 0.08 : -0.18) : 0.05, 0.2);
  }
  for (const v of [0.6, -0.6]) for (let k = 0; k < 4; k++) addBox(face, k % 2 ? 0x15181b : 0x6b7580, 0.014, 0.03, 0.05, 0.01, -0.22, v - 0.09 + k * 0.06); // slēdži
  // pretatspīduma vairogs (glareshield) ar FCU
  addBox(g, 0x1d2228, 0.38, 0.07, 1.9, 1.52, F + 1.12, 0);
  addBox(g, 0x2b3138, 0.03, 0.08, 1.2, 1.72, F + 1.1, 0);
  for (const v of [-0.4, -0.15, 0.1, 0.35]) addBox(g, 0xff9f43, 0.034, 0.02, 0.1, 1.73, F + 1.11, v, { emissive: 0xaa5a10 }); // FCU cipari
  // centrālā pults (pedestal) ar dzinēju svirām, MCDU un radio
  addBox(g, CK.CONSOLE, 0.95, 0.62, 0.42, 2.02, F + 0.31, 0);
  const top = addBox(g, 0x262c33, 0.95, 0.03, 0.44, 2.02, F + 0.63, 0);
  top.rotation.z = 0.06;
  for (const v of [-0.07, 0.07]) {
    addBox(g, 0x9aa3ab, 0.04, 0.16, 0.035, 1.82, F + 0.72, v); // dzinēju sviras
    addBox(g, 0x1b1f24, 0.06, 0.04, 0.05, 1.82, F + 0.81, v);
  }
  for (const v of [-0.13, 0.13]) addBox(g, 0x8fd18f, 0.16, 0.012, 0.12, 1.66, F + 0.655, v, { emissive: 0x1d4a1d }); // MCDU ekrāni
  addBox(g, 0x15181b, 0.2, 0.012, 0.3, 2.3, F + 0.66, 0); // radio panelis
  // krēsli: kapteinis pa kreisi (v +), otrais pilots pa labi
  pilotSeat(g, 2.42, 0.625, F);
  pilotSeat(g, 2.42, -0.625, F);
  // sānu konsoles ar sidestick (pie sienas, krēsla priekšā)
  for (const s of [1, -1]) {
    addBox(g, CK.CONSOLE, 0.75, 0.5, 0.2, 2.1, F + 0.25, s * 1.05);
    addBox(g, 0x1b1f24, 0.12, 0.012, 0.12, 2.0, F + 0.51, s * 1.05);
    addCyl(g, 0x15181b, 0.022, 0.16, 2.0, F + 0.6, s * 1.05, 'y');
    addBox(g, 0x15181b, 0.05, 0.06, 0.04, 2.0, F + 0.7, s * 1.05);
  }
  // griestu panelis (overhead) ar slēdžu rindām
  addBox(g, 0x56606a, 0.75, 0.08, 0.86, 2.22, F + 2.0, 0);
  for (let k = 0; k < 4; k++) for (const v of [-0.26, 0, 0.26]) addBox(g, k % 2 ? 0xdfe3e7 : 0x15181b, 0.06, 0.012, 0.18, 1.94 + k * 0.18, F + 1.955, v);
  addBox(g, 0xfffbe6, 0.5, 0.015, 0.25, 3.3, F + 1.9, 0, { emissive: 0x8a8370 }); // griestu gaisma kabīnes aizmugurē
  return g;
}

/**
 * Starpsiena starp kabīni un salonu (u0 – priekšējā virsma) ar durvju ailu |v| < half, augstumā līdz h: aizpilda visu
 * fizelāžas šķērsgriezumu virs grīdas (rādiuss R), lai no kabīnes neredz salona griestu konstrukcijas.
 */
export function cockpitBulkhead(u0, R, cy, floorY, half, h, color = 0xd8dce0) {
  const shape = new THREE.Shape();
  const wf = Math.sqrt(Math.max(0, R * R - (floorY - cy) ** 2));
  const a0 = Math.atan2(floorY - cy, wf); // leņķis grīdas līmenī (labā puse, v +)
  shape.moveTo(half, floorY);
  shape.lineTo(wf, floorY);
  const n = 32;
  for (let i = 1; i < n; i++) {
    const a = a0 + ((Math.PI - 2 * a0) * i) / n;
    shape.lineTo(R * Math.cos(a), cy + R * Math.sin(a));
  }
  shape.lineTo(-wf, floorY);
  shape.lineTo(-half, floorY);
  shape.lineTo(-half, floorY + h);
  shape.lineTo(half, floorY + h);
  shape.lineTo(half, floorY);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: false });
  geo.rotateY(-Math.PI / 2); // forma: x → v (z), y → y; izspiedums → −u
  geo.translate(u0 + 0.05, 0, 0);
  const m = new THREE.Mesh(geo, mat(color, DS));
  m.name = 'cockpit-bulkhead';
  return m;
}
