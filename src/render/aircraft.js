// Vienkāršots A320 mēroga lidmašīnas modelis (bez konkrētas aviokompānijas krāsojuma).
// Lokālās asis: deguns (0,0,0), fizelāža gar +x (u), spārni gar ±z (v), y – augstums.
import * as THREE from 'three';
import { addBox, addCyl, addBeam, mat, makeI18nText } from './common.js';
import { HEADING, yawFor } from '../world/geom.js';
import { createEngine, createCockpitWindows, createControlSurfaces, cutWindowOpenings, createCockpitInterior, cockpitBulkhead, radiusAt } from './aircraftDetail.js';

const WHITE = 0xf3f5f7;
const GREY = 0xb7bec6;
const DARK = 0x2b3138;
const FIN = 0x2f5d9e;
const METAL = 0x8c939b;
const TIRE = 0x1c1c1c;

function extruded(points, depth, color) {
  const shape = new THREE.Shape(points.map(([a, b]) => new THREE.Vector2(a, b)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  return new THREE.Mesh(geo, mat(color, { side: THREE.DoubleSide }));
}

export function createAircraft(type, placement) {
  const g = new THREE.Group();
  const LV = LIVERIES[placement.livery] || LIVERIES.default;
  const L = type.length;
  const R = type.fuselageDiameter / 2;
  const cy = 3.5; // fizelāžas ass augstums
  // Pagarinātam tipam (A321) viss aiz plugAt pārbīdās par plug; U() – A320 koordināta → šī tipa koordināta.
  const U = (u) => (u > (type.plugAt ?? Infinity) + 1e-9 ? u + (type.plug || 0) : u);
  const mid = (a, b) => (U(a) + U(b)) / 2;
  const spanLen = (a, b) => U(b) - U(a);

  // Fizelāža (rotācijas virsma) ar izgrieztām durvju ailām: atvērtas durvis atklāj īstu caurumu apšuvumā.
  const prof = type.profile || [[0.01, 0], [0.7, 0.35], [1.25, 1.0], [1.65, 2.0], [1.9, 3.2], [R, 4.6], [R, 27.5], [1.85, 30.5], [1.45, 33.2], [0.9, 35.8], [0.3, L]];
  // v16: deguns (līdz u 4,6) – atsevišķa, sīkāk sadalīta virsma (144 segmenti, rindas ik 5 cm logu joslā), kurā
  // izgrieztas kabīnes logu ailas; pārējā fizelāža – kā agrāk (72 segmenti, 144 = 2 × 72 – šuvē virsotnes sakrīt).
  const NOSE_END = 4.6;
  const split = prof.findIndex(([, u]) => u >= NOSE_END - 1e-6);
  const hasNose = type.cabin?.cockpit && split > 0 && Math.abs(prof[split][1] - NOSE_END) < 1e-6;
  const lathePart = (pts, segs) => {
    const geo = new THREE.LatheGeometry(pts.map(([r, u]) => new THREE.Vector2(r, u)), segs);
    geo.rotateZ(-Math.PI / 2);
    geo.translate(0, cy, 0);
    return geo;
  };
  const lathe = lathePart(hasNose ? prof.slice(split) : prof, 72);
  if (type.cabin && type.doors?.length) cutDoorOpenings(lathe, type, cy);
  const skin = new THREE.Mesh(lathe, mat(LV.skin, { side: THREE.DoubleSide }));
  skin.name = 'fuselage-skin';
  g.add(skin);
  if (hasNose) {
    const dense = [];
    for (let i = 0; i <= split; i++) {
      const [r1, u1] = prof[i];
      if (i > 0) {
        const [r0, u0] = prof[i - 1];
        const a = Math.max(u0, 0.6);
        const b = Math.min(u1, 3.9);
        const n = b > a ? Math.ceil((b - a) / 0.05) : 0;
        for (let k = 1; k < n; k++) {
          const u = a + ((b - a) * k) / n;
          if (u > u0 + 1e-6 && u < u1 - 1e-6) dense.push([r0 + ((r1 - r0) * (u - u0)) / (u1 - u0), u]);
        }
      }
      dense.push([r1, u1]);
    }
    const noseGeo = lathePart(dense, 144);
    cutWindowOpenings(noseGeo, cy);
    // ārpusē balts apšuvums, iekšpusē (kabīnē) pelēka apdare
    const nose = new THREE.Mesh(noseGeo, mat(LV.skin, { side: THREE.FrontSide }));
    nose.name = 'fuselage-nose';
    const lining = new THREE.Mesh(noseGeo, mat(0x8e969e, { side: THREE.BackSide }));
    lining.name = 'cockpit-lining';
    g.add(nose, lining);
  }

  // Logu josla un kabīne
  // v18: logu josla un garā krāsojuma līnija (cheatline) izliektas pēc fizelāžas (hullBand) – no sāniem izskatās
  // uzkrāsotas; pār durvju ailām nav (cheatline – uz durvju vērtnēm). Uzraksts (title) – virs logiem.
  const doorGaps = (side) => (type.doors || []).filter((d) => d.side === side).map((d) => [d.u[0] - 0.04, d.u[1] + 0.04]);
  for (const sd of [-1, 1]) {
    const wb = hullBand(prof, U(6.25) + 1.2, U(30.75), cy, R, 0.41, 0.69, sd, doorGaps(sd), LV.windows);
    wb.name = `window-band-${sd > 0 ? 'L' : 'R'}`;
    g.add(wb);
    if (LV.cheat != null) {
      const cl = hullBand(prof, U(3), U(33), cy, R, -0.44, -0.26, sd, doorGaps(sd), LV.cheat);
      cl.name = `cheatline-${sd > 0 ? 'L' : 'R'}`;
      g.add(cl);
    }
    if (LV.title) g.add(hullTitle(prof, LV.title, U(10), cy, R, sd, placement.livery));
  }
  addBox(g, GREY, spanLen(7, 29), 0.25, 2.6, mid(7, 29), cy - R + 0.15, 0);
  // v13: Airbus tipa kabīnes logi (vējstikli, bīdāmie un fiksētie sānu logi) – deguna daļa (pirms plugAt, U nemaina)
  g.add(createCockpitWindows(prof, cy));
  const controlSurfaces = {};

  // Spārni ar V formu
  const half = [[11.8, 1.5], [20.0, 17.5], [21.8, 17.5], [20.8, 6.3], [20.2, 1.5]];
  const dihedral = (5 * Math.PI) / 180;
  for (const s of [1, -1]) {
    const pivot = new THREE.Group();
    pivot.position.set(0, 3.75, 0);
    pivot.rotation.x = -s * dihedral;
    const wing = extruded(half.map(([u, v]) => [U(u), s * v]), 0.3, LV.wing ?? LV.skin);
    wing.geometry.rotateX(Math.PI / 2);
    pivot.add(wing);
    // spārna gala uzgalis (sharklet)
    addBox(pivot, LV.fin, 1.2, 2.2, 0.08, U(21.2), 1.1, s * 17.6);
    // v13: slats, spoileri, flaps, aileroni – atsevišķas grupas ar eņģēm (vēlākai animācijai)
    const sd = s > 0 ? 'L' : 'R';
    controlSurfaces[sd] = createControlSurfaces(pivot, U, s, `${placement.id}-wing${sd}`, LV.surfaces);
    g.add(pivot);
    // dzinējs ar pilonu (tieši fizelāžas grupā)
    const v = s * 5.75;
    // v13: dzinējs ar ventilatora lāpstiņām, fan cowl durvīm, C-duct un izplūdi (render/aircraftDetail.js)
    const eng = createEngine(`${placement.id}-engine${s > 0 ? 'L' : 'R'}`);
    eng.position.set(U(9.4), 1.7, v);
    g.add(eng);
    // v18: pilons – sānskata forma no gondolas augšas līdz spārna priekšmalai un zem spārna, aizmugurējais apvalks,
    // karstuma vairogs virs izplūdes, seglis uz gondolas un apvalks zem spārna (vizuāli savieno spārnu un dzinēju)
    const py = createPylon(LV.pylon ?? LV.skin);
    py.position.set(U(9.4), 0, v);
    py.name = `${placement.id}-pylon${s > 0 ? 'L' : 'R'}`;
    g.add(py);
  }

  // Vertikālais stabilizators
  const fin = extruded([[U(30.0), 5.2], [U(36.6), 5.2], [U(37.4), type.height], [U(35.3), type.height]], 0.35, LV.fin);
  fin.position.z = -0.175;
  g.add(fin);
  // Horizontālie stabilizatori
  const hs = [[33.0, 0.8], [36.3, type.tailplaneSpan / 2], [37.2, type.tailplaneSpan / 2], [37.4, 0.8]];
  for (const s of [1, -1]) {
    const tp = extruded(hs.map(([u, v]) => [U(u), s * v]), 0.2, LV.wing ?? LV.skin);
    tp.geometry.rotateX(Math.PI / 2);
    tp.position.y = 6.1;
    g.add(tp);
  }

  // Šasija
  addCyl(g, METAL, 0.12, 2.0, 5.1, 1.3, 0, 'y');
  for (const z of [-0.25, 0.25]) addCyl(g, TIRE, 0.38, 0.22, 5.1, 0.38, z, 'z');
  for (const s of [-1, 1]) {
    const v = s * (type.track / 2);
    addCyl(g, METAL, 0.16, 2.6, U(17.9), 1.6, v, 'y');
    for (const dz of [-0.45, 0.45]) addCyl(g, TIRE, 0.58, 0.38, U(17.9), 0.58, v + dz, 'z');
  }
  // Riteņu ķīļi
  for (const s of [-1, 1]) addBox(g, 0xf5c518, 0.25, 0.2, 1.6, U(17.1), 0.1, s * (type.track / 2));

  // Salons: grīda, sēdekļu rindas, griestu gaismas (redzams, ieejot pa durvīm)
  const doors = new Map();
  if (type.cabin) {
    const c = type.cabin;
    const len = c.u[1] - c.u[0];
    addBox(g, 0x4a5563, len, 0.04, c.v[1] * 2, (c.u[0] + c.u[1]) / 2, c.floorY - 0.02, 0);
    addBox(g, 0x7b2d3a, spanLen(7, 29), 0.01, 0.7, mid(7, 29), c.floorY + 0.005, 0); // celiņš ejā
    addBox(g, 0xf4f4f0, len, 0.03, 1.2, (c.u[0] + c.u[1]) / 2, c.doorTop + 0.02, 0, { emissive: 0x8a8a80 });
    // starpsienas pie deguna un astes; priekšējā – ar durvīm uz pilotu kabīni
    if (c.cockpit) {
      // v16: starpsiena ar durvju ailu pa visu šķērsgriezumu; aiz tās – pilotu kabīne (logi, krēsli, panelis)
      const rB = radiusAt(prof, c.u[0]) - 0.03;
      g.add(cockpitBulkhead(c.u[0] - 0.025, rB, cy, c.floorY, c.cockpitDoor.w / 2, c.cockpitDoor.h));
      g.add(createCockpitInterior(c));
    } else addBox(g, 0xd8dce0, 0.05, 1.9, c.v[1] * 2, c.u[0], c.floorY + 0.95, 0);
    addBox(g, 0xd8dce0, 0.05, 1.9, c.v[1] * 2, c.u[1], c.floorY + 0.95, 0);
    if (c.cockpitDoor) g.add(cockpitDoor(c));
    const seatPart = type.parts.filter((p) => p.id.startsWith('seats'));
    const rows = [];
    for (const p of seatPart) for (let u = p.u[0] + 0.4; u < p.u[1]; u += 0.81) rows.push([u, (p.v[0] + p.v[1]) / 2, p.v[1] - p.v[0]]);
    const cushion = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.15, 1), mat(0x2f4f86), rows.length);
    const back = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.65, 1), mat(0x2f4f86), rows.length);
    const m4 = new THREE.Matrix4();
    rows.forEach(([u, v, w], i) => {
      m4.makeScale(1, 1, w).setPosition(u, c.floorY + 0.45, v);
      cushion.setMatrixAt(i, m4);
      m4.makeScale(1, 1, w).setPosition(u + 0.28, c.floorY + 0.8, v);
      back.setMatrixAt(i, m4);
    });
    g.add(cushion, back);
    const galley = type.parts.find((p) => p.galley);
    if (galley) g.add(aftGalley(galley, c));
    // Durvis: rāmis uz fizelāžas un vērtne, kas atveroties pabīdās uz āru un uz priekšu
    for (const dr of type.doors || []) {
      const uc = (dr.u[0] + dr.u[1]) / 2;
      const w = dr.u[1] - dr.u[0];
      const hgt = c.doorTop - c.floorY - 0.02;
      // fizelāžas aplis: platums apakšā un augšā (durvis sasvērtas pa apvalku)
      const half = (y) => Math.sqrt(Math.max(0, R * R - (y - cy) ** 2));
      const vb = half(c.floorY) + 0.02;
      const vt = half(c.floorY + hgt) + 0.02;
      const tilt = Math.atan2(vb - vt, hgt);
      const v = dr.side * vb;
      const frame = new THREE.Group();
      frame.position.set(uc, c.floorY, v);
      frame.rotation.x = -dr.side * tilt; // augša sasveras uz fizelāžas asi
      for (const du of [-w / 2 - 0.03, w / 2 + 0.03]) addBox(frame, DARK, 0.04, hgt, 0.03, du, hgt / 2, 0);
      addBox(frame, DARK, w + 0.1, 0.04, 0.03, 0, hgt, 0);
      g.add(frame);
      const leaf = new THREE.Group();
      leaf.userData.noBatch = true; // v16: durvis atveras
      leaf.rotation.x = -dr.side * tilt;
      const panel = new THREE.Mesh(new THREE.BoxGeometry(w - 0.02, hgt - 0.05, 0.06), mat(0xe9ecef));
      panel.position.y = hgt / 2;
      leaf.add(panel);
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.3, 0.07), mat(DARK));
      win.position.set(0, hgt * 0.65, 0);
      leaf.add(win);
      // v18: krāsojuma līnija arī uz durvju vērtnes (tajā pašā augstumā kā uz fizelāžas)
      if (LV.cheat != null) {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(w - 0.02, 0.18, 0.064), mat(LV.cheat));
        stripe.position.y = cy - 0.35 - (c.floorY + 0.02);
        leaf.add(stripe);
      }
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.08), mat(0xc0392b));
      handle.position.set(0, hgt * 0.45, dr.side * 0.04);
      leaf.add(handle);
      leaf.position.set(uc, c.floorY + 0.02, v);
      g.add(leaf);
      const base = { u: uc, v };
      doors.set(dr.id, {
        set(t) {
          // plug durvis: vispirms uz āru, tad gar fizelāžu uz priekšu
          const out = Math.min(1, t * 2) * 0.25;
          const fwd = Math.max(0, t * 2 - 1) * (w + 0.15);
          leaf.position.set(base.u - fwd, c.floorY + 0.02, base.v + dr.side * out);
        },
      });
    }
  }
  g.userData.doors = doors;
  g.userData.controlSurfaces = controlSurfaces;

  const d = HEADING[placement.heading];
  g.rotation.y = yawFor(d[0], d[1]);
  // v21: lift – lidmašīna pacelta uz pacēlājiem (Bay 2)
  g.position.set(placement.nose[0], placement.lift || 0, placement.nose[1]);
  g.name = `aircraft-${placement.id}`;
  return g;
}

// ------------------------------------------------------------------------------------------ v18: krāsojumi
const PRIMER = 0xb4cf9a; // gaiši zaļa gruntskrāsa (zinc chromate stilā)
/**
 * Krāsojumi (layout aircraft[].livery). title – aviokompānijas uzraksts uz fizelāžas virs logiem: 'australian' – sarkans,
 * slīps (Austrian Airlines iedvesmots: trekns kursīvs ar papildu slīpumu), 'sus' – trekns, plats, tumši zils (SAS
 * iedvesmots). Nosaukumi izdomāti, fonti – vispārīgi sistēmas fonti; aviokompāniju logotipi netiek atdarināti.
 */
export const LIVERIES = {
  default: { skin: WHITE, fin: FIN, cheat: FIN, windows: DARK },
  australian: { skin: WHITE, fin: FIN, cheat: FIN, windows: DARK,
    title: { text: 'Australian', color: '#d0142c', weight: 'italic 900', family: '"Segoe UI Black", "Arial Black", Arial, sans-serif', skew: -0.3, spacing: 0.02 } },
  sus: { skin: WHITE, fin: FIN, cheat: FIN, windows: DARK,
    title: { text: 'SUS', color: '#0c2a6b', weight: '900', family: '"Arial Black", "Segoe UI Black", Arial, sans-serif', skew: 0, spacing: 0.16, wide: 1.25 } },
  primer: { skin: PRIMER, fin: PRIMER, wing: PRIMER, pylon: PRIMER, cheat: null, windows: DARK,
    surfaces: { slats: 0xa9c48f, spoilers: 0x9fba86, flaps: 0xaac690, ailerons: 0xa3bf8a } },
};

/** Fizelāžas virsmas josla: u0…u1 (bez gaps posmiem), augstumā yLo…yHi virs ass (pie R), puse side (±1). Leņķis uz
 *  rotācijas virsmas ir konstants, rādiuss – pēc profila, tāpēc josla seko izliekumam un sašaurinājumam pie deguna / astes. */
function hullBandGeometry(prof, u0, u1, cy, R, yLo, yHi, side, gaps = [], rOff = 0.008, nA = 5) {
  const a0 = Math.asin(yLo / R);
  const a1 = Math.asin(yHi / R);
  const stops = new Set([u0, u1]);
  for (let u = Math.ceil(u0 / 0.25) * 0.25; u < u1; u += 0.25) stops.add(+u.toFixed(3));
  for (const [, u] of prof) if (u > u0 && u < u1) stops.add(u);
  for (const [a, b] of gaps) { if (a > u0 && a < u1) stops.add(a); if (b > u0 && b < u1) stops.add(b); }
  const us = [...stops].sort((a, b) => a - b);
  const pos = [];
  const idx = [];
  for (let i = 0; i < us.length - 1; i++) {
    const ua = us[i];
    const ub = us[i + 1];
    const m = (ua + ub) / 2;
    if (gaps.some(([a, b]) => m > a && m < b)) continue;
    const base = pos.length / 3;
    for (const u of [ua, ub]) {
      const r = radiusAt(prof, u) + rOff;
      for (let k = 0; k <= nA; k++) {
        const a = a0 + ((a1 - a0) * k) / nA;
        pos.push(u, cy + r * Math.sin(a), side * r * Math.cos(a));
      }
    }
    for (let k = 0; k < nA; k++) {
      const p0 = base + k;
      const p1 = p0 + 1;
      const q0 = base + nA + 1 + k;
      const q1 = q0 + 1;
      if (side > 0) idx.push(p0, q0, p1, p1, q0, q1);
      else idx.push(p0, p1, q0, p1, q1, q0);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}
function hullBand(prof, u0, u1, cy, R, yLo, yHi, side, gaps, color) {
  const m = new THREE.Mesh(hullBandGeometry(prof, u0, u1, cy, R, yLo, yHi, side, gaps), mat(color, { side: THREE.DoubleSide }));
  return m;
}
const titleTex = new Map();
/** Uzraksta tekstūra (caurspīdīgs fons): kursīvs + slīpums (skew), burtu atstarpe (spacing), platums (wide). */
function titleTexture(T) {
  const key = JSON.stringify(T);
  if (titleTex.has(key)) return titleTex.get(key);
  const cw = 2048;
  const ch = 400;
  const c = document.createElement('canvas');
  c.width = cw;
  c.height = ch;
  const x = c.getContext('2d');
  let size = 320;
  const setFont = () => { x.font = `${T.weight} ${size}px ${T.family}`; };
  setFont();
  const measure = () => [...T.text].reduce((w, chr) => w + x.measureText(chr).width + size * (T.spacing || 0), 0) * (T.wide || 1);
  while (measure() > cw * 0.86 && size > 40) { size -= 10; setFont(); }
  const total = measure();
  const base = ch * 0.8;
  x.fillStyle = T.color;
  x.textBaseline = 'alphabetic';
  // slīpums: x' = wide·x + skew·y (+ nobīde, lai teksts paliek centrā)
  x.setTransform(T.wide || 1, 0, T.skew || 0, 1, (cw - total) / 2 - (T.skew || 0) * base * 0.6, 0);
  let px = 0;
  for (const chr of T.text) {
    x.fillText(chr, px, base);
    px += x.measureText(chr).width + size * (T.spacing || 0);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  titleTex.set(key, t);
  return t;
}
const titleMats = new Map();
function titleMat(T) {
  const key = JSON.stringify(T);
  if (!titleMats.has(key)) {
    titleMats.set(key, new THREE.MeshLambertMaterial({ map: titleTexture(T), alphaTest: 0.45, side: THREE.DoubleSide }));
  }
  return titleMats.get(key);
}
/** Uzraksts uz fizelāžas: izliekta virsma (kā joslas) virs logu joslas, centrs uc; abās pusēs lasāms (nav spoguļots). */
function hullTitle(prof, T, uc, cy, R, side, livery) {
  const len = 7.4;
  const a0 = 0.4;
  const a1 = 1.0; // leņķis no sāna (rad): y ≈ cy + 0,8 … cy + 1,6
  const u0 = uc - len / 2;
  const u1 = uc + len / 2;
  const nU = 24;
  const nA = 6;
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i <= nU; i++) {
    const u = u0 + ((u1 - u0) * i) / nU;
    const r = radiusAt(prof, u) + 0.012;
    for (let k = 0; k <= nA; k++) {
      const a = a0 + ((a1 - a0) * k) / nA;
      pos.push(u, cy + r * Math.sin(a), side * r * Math.cos(a));
      uv.push(side > 0 ? i / nU : 1 - i / nU, k / nA);
    }
  }
  for (let i = 0; i < nU; i++) {
    for (let k = 0; k < nA; k++) {
      const p0 = i * (nA + 1) + k;
      const p1 = p0 + 1;
      const q0 = p0 + nA + 1;
      const q1 = q0 + 1;
      if (side > 0) idx.push(p0, q0, p1, p1, q0, q1);
      else idx.push(p0, p1, q0, p1, q1, q0);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, titleMat(T));
  m.name = `title-${livery}-${side > 0 ? 'L' : 'R'}`;
  m.userData.title = T.text;
  m.userData.noBatch = true; // atsevišķs mešs (4 lidmašīnu sānos) – pārbaudei pārlūkā
  return m;
}

// ------------------------------------------------------------------------------------------ v18: pilons
// Lokāli: x – no dzinēja ieplūdes priekšas (U(9,4)) uz asti, y – absolūtais augstums, z – sāniski no dzinēja ass.
// Gondolas augša y ≈ 2,87 (dzinēja ass 1,7 + 1,17), spārna apakšējā virsma pilona vietā (|v| 5,75, V forma 5°) ≈ 3,95,
// spārna priekšmala x ≈ 4,58, aizmugurējā mala x ≈ 11,3. Ģeometrija kopīga visiem 6 piloniem (A320 un A321).
const PYLON_SIDE = [[0.9, 2.84], [3.6, 2.79], [4.05, 2.69], [4.85, 2.33], [5.4, 2.4], [7.3, 3.14], [9.6, 3.66], [9.0, 3.93], [4.6, 4.06], [1.65, 3.2], [1.1, 3.0]];
const HEAT_SHIELD = [[4.05, 2.69], [4.85, 2.33], [5.4, 2.4], [7.3, 3.14], [7.0, 3.26], [5.2, 2.66]];
const pylonGeo = {};
function pylonGeometries() {
  if (pylonGeo.body) return pylonGeo;
  const shape = (pts) => new THREE.Shape(pts.map(([px, py]) => new THREE.Vector2(px, py)));
  const ex = (pts, depth, bevel) => {
    const geo = new THREE.ExtrudeGeometry(shape(pts), { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 3, curveSegments: 4 });
    geo.translate(0, 0, -depth / 2);
    geo.computeVertexNormals();
    return geo;
  };
  pylonGeo.body = ex(PYLON_SIDE, 0.26, 0.07);
  pylonGeo.shield = ex(HEAT_SHIELD, 0.3, 0.05);
  // seglis – cilindra daļa pār gondolas augšu (pilona pamatne pieguļ gondolai)
  const saddle = new THREE.CylinderGeometry(1.2, 1.2, 2.9, 24, 1, true, Math.PI / 2 - 0.32, 0.64); // loks ap +y (augša)
  saddle.rotateZ(Math.PI / 2);
  pylonGeo.saddle = saddle;
  // apvalks zem spārna (savienojums ar spārnu) – saplacināta kapsula gar x
  const fair = new THREE.CapsuleGeometry(0.28, 4.1, 4, 12);
  fair.rotateZ(Math.PI / 2);
  pylonGeo.fairing = fair;
  return pylonGeo;
}
export function createPylon(color) {
  const G = pylonGeometries();
  const g = new THREE.Group();
  const body = new THREE.Mesh(G.body, mat(color));
  body.name = 'pylon-body';
  g.add(body);
  const shield = new THREE.Mesh(G.shield, mat(0x8c939b));
  shield.name = 'pylon-heat-shield';
  g.add(shield);
  const saddle = new THREE.Mesh(G.saddle, mat(color, { side: THREE.DoubleSide }));
  saddle.position.set(2.3, 1.7 + 0.005, 0);
  saddle.name = 'pylon-saddle';
  g.add(saddle);
  const fair = new THREE.Mesh(G.fairing, mat(color));
  fair.scale.set(1, 0.32, 1);
  fair.position.set(6.9, 3.95, 0);
  fair.name = 'pylon-wing-fairing';
  g.add(fair);
  // paneļu šuves un apkopes lūciņa abos sānos
  for (const sd of [-1, 1]) {
    for (const [x0, y0, x1, y1] of [[2.4, 2.86, 3.0, 3.55], [3.6, 2.85, 4.3, 3.95], [5.6, 2.55, 6.2, 3.95], [7.6, 3.24, 7.9, 3.95]]) {
      addBeam(g, 0x6f7880, [x0, y0, sd * 0.205], [x1, y1, sd * 0.205], 0.014);
    }
    addBox(g, 0x7f8890, 0.42, 0.22, 0.01, 6.6, 3.55, sd * 0.207);
  }
  return g;
}

/**
 * Izgriež durvju ailas fizelāžas rotācijas virsmā (indeksēta LatheGeometry pēc rotateZ/translate):
 * lokāli x = u, y – augstums, z – sānis. Izmet trijstūrus, kuru centrs ir durvju ailā (u, puse, augstums).
 */
function cutDoorOpenings(geo, type, cy) {
  const c = type.cabin;
  const pos = geo.attributes.position;
  const idx = geo.index.array;
  const keep = [];
  const holes = type.doors.map((d) => ({ u0: d.u[0], u1: d.u[1], side: d.side }));
  for (let i = 0; i < idx.length; i += 3) {
    let x = 0; let y = 0; let z = 0;
    for (let k = 0; k < 3; k++) {
      x += pos.getX(idx[i + k]); y += pos.getY(idx[i + k]); z += pos.getZ(idx[i + k]);
    }
    x /= 3; y /= 3; z /= 3;
    const inHole = y > c.floorY + 0.03 && y < c.doorTop - 0.03 && holes.some((h) => x > h.u0 && x < h.u1 && Math.sign(z) === h.side && Math.abs(z) > 0.5);
    if (!inHole) keep.push(idx[i], idx[i + 1], idx[i + 2]);
  }
  geo.setIndex(keep);
  geo.computeVertexNormals();
  return cy;
}

/**
 * Kompakta aizmugurējā galley pie aft pressure bulkhead (daļa `galley`, u0…u1 × v0…v1). Priekša – pret salonu (−u).
 * Pa kreisi (−v) augsts skapis ar 2 krāsnīm un nodalījumiem; pārējā platumā darba virsma ar ūdens vārītāju un kafijas
 * automātu, zem tās atvilktnes un ratiņu niša (2 ratiņi + brīva vieta), virs tās augšējie skapīši. Augšējās daļas
 * sašaurinātas, lai paliktu fizelāžas apvalkā.
 */
function aftGalley(part, c) {
  const g = new THREE.Group();
  g.name = 'aft-galley';
  const [u0, u1] = part.u;
  const [v0, v1] = part.v;
  const F = c.floorY;
  const D = u1 - u0;
  const uc = (u0 + u1) / 2;
  const front = u0; // priekšējā virsma (pret salonu)
  const CAB = 0xd9dde2;
  const CAB_LINE = 0xaab2ba;
  const STEEL_G = 0xb8c0c8;
  const tallV = [v0, v0 + 0.88];
  const topY = F + 0.94;
  // aizmugures panelis (pie starpsienas)
  addBox(g, 0xcfd4d9, 0.03, 1.8, v1 - v0, u1 - 0.02, F + 0.9, (v0 + v1) / 2);
  // augstais skapis ar krāsnīm
  const tv = (tallV[0] + tallV[1]) / 2;
  const tw = tallV[1] - tallV[0];
  addBox(g, CAB, D, 1.5, tw, uc, F + 0.75, tv);
  for (const [y, hh, col] of [[F + 0.2, 0.3, CAB_LINE], [F + 0.62, 0.36, 0x5a6270], [F + 1.02, 0.36, 0x5a6270], [F + 1.36, 0.22, CAB_LINE]]) {
    addBox(g, col, 0.012, hh, tw - 0.08, front - 0.006, y, tv);
    addBox(g, 0xe5e8eb, 0.02, 0.025, tw * 0.5, front - 0.018, y + hh / 2 - 0.05, tv); // rokturis
  }
  addBox(g, 0xff9f43, 0.006, 0.02, 0.06, front - 0.014, F + 0.62 + 0.14, tv + tw / 2 - 0.1, { emissive: 0xaa5a10 }); // krāsns indikators
  // darba virsma
  const wv0 = tallV[1] + 0.02;
  const wv = (wv0 + v1) / 2;
  const ww = v1 - wv0;
  addBox(g, STEEL_G, D + 0.02, 0.04, ww, uc - 0.01, topY, wv);
  // apakšā: atvilktnes (wv0 … nicheV0) un ratiņu niša (nicheV0 … v1)
  const nicheV0 = v1 - 1.05;
  addBox(g, CAB, D, topY - F - 0.02, nicheV0 - wv0, uc, F + (topY - F - 0.02) / 2, (wv0 + nicheV0) / 2);
  for (let i = 0; i < 3; i++) {
    const y = F + 0.16 + i * 0.27;
    addBox(g, CAB_LINE, 0.01, 0.22, nicheV0 - wv0 - 0.06, front - 0.005, y, (wv0 + nicheV0) / 2);
    addBox(g, 0xe5e8eb, 0.02, 0.02, 0.18, front - 0.016, y + 0.06, (wv0 + nicheV0) / 2);
  }
  // niša: tumšāka iekšpuse, starpsienas, 2 ratiņi un viena brīva vieta
  addBox(g, 0x8a939c, D - 0.05, 0.02, v1 - nicheV0, uc + 0.025, F + 0.01, (nicheV0 + v1) / 2);
  addBox(g, 0x9aa3ab, 0.02, topY - F - 0.04, v1 - nicheV0, u1 - 0.06, F + (topY - F) / 2, (nicheV0 + v1) / 2);
  const slot = (v1 - nicheV0) / 3;
  for (let i = 0; i <= 3; i++) addBox(g, CAB, D, topY - F - 0.02, 0.02, uc, F + (topY - F - 0.02) / 2, nicheV0 + i * slot);
  for (let i = 0; i < 2; i++) {
    const vc = nicheV0 + slot * (i + 0.5);
    addBox(g, 0xc9ced4, D - 0.1, 0.82, slot - 0.06, uc + 0.02, F + 0.47, vc); // ratiņi
    addBox(g, 0x2b3138, 0.012, 0.05, slot - 0.12, front + 0.03, F + 0.8, vc); // rokturis / bremzes josla
    addBox(g, 0xc0392b, 0.012, 0.06, 0.08, front + 0.03, F + 0.12, vc); // bremzes pedālis
    addBox(g, 0x2f6db5, 0.01, 0.08, slot - 0.16, front + 0.03, F + 0.55, vc); // aviokompānijai neitrāla zila josla
  }
  // uz darba virsmas: ūdens vārītājs un kafijas automāts pie aizmugures, krūzes
  addBox(g, 0x7f8c8d, 0.3, 0.34, 0.32, u1 - 0.2, topY + 0.19, wv0 + 0.3);
  addBox(g, 0x1b1f24, 0.01, 0.1, 0.18, u1 - 0.355, topY + 0.25, wv0 + 0.3, { emissive: 0x0b2030 });
  addBox(g, 0x95a5a6, 0.28, 0.3, 0.26, u1 - 0.19, topY + 0.17, wv0 + 0.75);
  addCyl(g, 0xffffff, 0.035, 0.08, front + 0.15, topY + 0.06, wv0 + 1.15, 'y');
  addCyl(g, 0xffffff, 0.035, 0.08, front + 0.22, topY + 0.06, wv0 + 1.25, 'y');
  // augšējie skapīši (sašaurināti līdz |v| ≤ 1,2 – fizelāžas apvalks)
  const uv0 = Math.max(wv0, -1.2);
  const uv1 = Math.min(v1, 1.2);
  addBox(g, CAB, 0.42, 0.4, uv1 - uv0, u1 - 0.23, F + 1.62, (uv0 + uv1) / 2);
  const nDoors = Math.max(2, Math.round((uv1 - uv0) / 0.5));
  for (let i = 0; i < nDoors; i++) {
    const vv = uv0 + ((uv1 - uv0) * (i + 0.5)) / nDoors;
    addBox(g, CAB_LINE, 0.01, 0.34, (uv1 - uv0) / nDoors - 0.04, u1 - 0.445, F + 1.62, vv);
    addBox(g, 0xe5e8eb, 0.02, 0.02, 0.12, u1 - 0.455, F + 1.47, vv);
  }
  addBox(g, 0xfffbe6, 0.3, 0.015, uv1 - uv0 - 0.1, u1 - 0.3, F + 1.415, (uv0 + uv1) / 2, { emissive: 0x8a8370 }); // gaisma zem skapīšiem
  const lab = makeI18nText([{ key: 'world.galley' }], { width: 0.5, aspect: 4, color: '#ffffff', bg: '#1f3b63' });
  lab.position.set(u1 - 0.445 - 0.012, F + 1.76, (uv0 + uv1) / 2);
  lab.rotation.y = -Math.PI / 2;
  g.add(lab);
  return g;
}

/**
 * Durvis uz pilotu kabīni salona priekšējā starpsienā, ar uzrakstu. v16: d.open – vērtne atvērta (90° uz salona pusi,
 * pie labās jeb otrā pilota puses aplodas), aila brīva – no salona var ieiet kabīnē.
 */
function cockpitDoor(c) {
  const d = c.cockpitDoor;
  const g = new THREE.Group();
  g.name = 'cockpit-door';
  g.position.set(c.u[0] + 0.03, c.floorY, 0);
  for (const z of [-d.w / 2 - 0.04, d.w / 2 + 0.04]) addBox(g, DARK, 0.06, d.h + 0.05, 0.06, 0, (d.h + 0.05) / 2, z);
  addBox(g, DARK, 0.06, 0.06, d.w + 0.14, 0, d.h + 0.05, 0);
  // vērtne: aizvērta – ailā (lokāli x = 0); atvērta – gar salona pusi (x 0…w) pie eņģes −w/2
  const leaf = new THREE.Group();
  if (d.open) {
    leaf.position.set(0.03, 0, -d.w / 2 - 0.025);
    leaf.rotation.y = -Math.PI / 2; // lokālais −z → +u (salona pusē), lokālais +x → +v
  }
  g.add(leaf);
  const lw = d.w - 0.02;
  // vērtnes lokālās asis: z – gar vērtni, x – biezums; atvērtai eņģe pie lokālā z = 0, vērtne z −lw…0
  addBox(leaf, 0x6b7a8c, 0.05, d.h, lw, 0, d.h / 2, d.open ? -lw / 2 : 0);
  const hz = (k) => (d.open ? -lw / 2 : 0) + k; // vieta gar vērtni no tās centra
  addBox(leaf, 0xc9ced4, 0.12, 0.04, 0.16, 0, 1.0, hz(lw / 2 - 0.12)); // rokturis (abās pusēs)
  addBox(leaf, 0x1b1f24, 0.07, 0.12, 0.08, 0, 1.2, hz(lw / 2 - 0.25), { emissive: 0x102030 }); // kodu panelis
  addBox(leaf, 0x1b1f24, 0.07, 0.18, 0.18, 0, 1.55, hz(0)); // skata lodziņš
  const label = makeI18nText([{ key: 'world.cockpitDoor' }], { width: 0.7, aspect: 5, color: '#ffffff', bg: '#1f3b63' });
  label.position.set(0.04, d.h - 0.18, hz(0));
  label.rotation.y = Math.PI / 2;
  leaf.add(label);
  return g;
}
