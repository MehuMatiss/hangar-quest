// v13 priekšmeti: Cleaning room (reste, šļūtenes, mops / spainis / sūkļi), Paintshop (krāsošanas kamera, galdi,
// plaukti ar detaļām, krāsu skapis), Composite workshop (darbagaldi ar griešanas paklājiem, ruļļi, sagataves,
// vakuuma ratiņi, pievilkšanās stienis), PPE automāts un elektropieslēguma lūka grīdā.
// Lokālās asis kā props.js: pamats y = 0, centrs (0, 0), platums w gar x, dziļums d gar z, priekša = +z.
import * as THREE from 'three';
import { addBox, addCyl, addBeam, hashString, rng, makeI18nText, mat } from './common.js';

const STEEL = 0x8f979f;
const STEEL_LIGHT = 0xc3c9cf;
const DARK = 0x2b2f33;
const RUBBER = 0x1b1b1b;
const YELLOW = 0xf2c230;

function caster(g, x, z) {
  addCyl(g, RUBBER, 0.05, 0.04, x, 0.05, z, 'z');
}

/** Tors (gredzens) ar asi gar 'x' | 'y' | 'z'. */
function addTorus(parent, color, R, r, x, y, z, axis = 'z', arc = Math.PI * 2, opts) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(R, r, 8, 24, arc), mat(color, opts));
  if (axis === 'x') m.rotation.y = Math.PI / 2;
  if (axis === 'y') m.rotation.x = Math.PI / 2;
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

// ------------------------------------------------------------------------------------------ grīdas līmenis
/** Drenāžas reste: tumša notekas iedobe, nerūsējoša rāmja mala un gareniskās restes stieņi; ap to – mitrs slīpums. */
function floorDrain(g, e) {
  const { w, d } = e;
  addBox(g, 0x8e979c, w + 0.7, 0.004, d + 0.7, 0, 0.002, 0); // grīdas slīpums uz resti (nedaudz tumšāks)
  addBox(g, 0x15181b, w - 0.1, 0.006, d - 0.1, 0, 0.004, 0); // iedobe
  const t = 0.06;
  for (const s of [-1, 1]) {
    addBox(g, 0xb9c1c8, w, 0.01, t, 0, 0.006, s * (d / 2 - t / 2));
    addBox(g, 0xb9c1c8, t, 0.01, d, s * (w / 2 - t / 2), 0.006, 0);
  }
  const n = 9;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + t + ((w - 2 * t) * (i + 0.5)) / n;
    addBox(g, 0xa7b0b8, 0.03, 0.01, d - 2 * t, x, 0.007, 0);
  }
  addBox(g, 0xa7b0b8, w - 2 * t, 0.011, 0.03, 0, 0.007, 0); // šķērsstienis
}

/** Taisnstūra nošķelta piramīda (apakšā bw × bd, augšā tw × td, augstums h, pamats y = 0) – lūkas apmalei un vākam. */
function frustumBox(parent, color, bw, bd, tw, td, h, x, y, z, opts) {
  const geo = new THREE.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2, 1, 4, 1); // kvadrāts 1 × 1 (pēc 45° pagrieziena)
  geo.rotateY(Math.PI / 4);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const top = pos.getY(i) > 0;
    pos.setX(i, pos.getX(i) * (top ? tw : bw));
    pos.setZ(i, pos.getZ(i) * (top ? td : bd));
    pos.setY(i, top ? h : 0);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat(color, opts));
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

// Grīdas uzlikām (svītras, uzraksti) – nedaudz uz kameras pusi dziļuma buferī, lai tālumā nemirgo (z-fighting)
const DECAL = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };

/**
 * Elektropieslēguma (GPU 400 Hz) lūka grīdā: dzelteni melns rāmis, rievots tērauda vāks ar rokturi un eņģēm, uzraksts.
 * Vāks ir atsevišķa grupa `<id>-lid` ar eņģu asi pie −z malas (userData.lid) – vēlāk to var atvērt (rotation.x).
 * v16: viss nedaudz pacelts virs zāles grīdas (tās virsma y 0,006): slīpa tērauda apmale (no grīdas līdz 1,5 cm – nav
 * pakāpiena, pār ko aizķerties), svītras uz apmales, tumša blīvējuma sprauga un vāks ar nošķeltām malām (augša 2,3 cm).
 * Slāņi viens no otra ≥ 1,5 mm + polygonOffset uzlikām – lai tālumā nemirgo un vāks nesaplūst ar grīdu.
 */
function floorHatch(g, e) {
  const { w, d } = e;
  const F = 0.006; // zāles grīdas virsma (render/world.js – hall-floor)
  const RIM_TOP = F + 0.009; // apmales augša
  const LID_TOP = RIM_TOP + 0.008; // vāka augša
  const t = 0.09; // svītru joslas platums
  const ramp = 0.06; // slīpums ārpus rāmja (no grīdas līdz apmales augšai)
  // slīpā tērauda apmale (ārmala pieskaras grīdai)
  frustumBox(g, 0x8f979f, w + 2 * ramp, d + 2 * ramp, w, d, RIM_TOP - F + 0.002, 0, F - 0.002, 0);
  // dzelteni melnas svītras rāmī (uz apmales augšas)
  const stripes = 8;
  const sy = RIM_TOP + 0.0015;
  for (const s of [-1, 1]) {
    for (let i = 0; i < stripes; i++) {
      const col = i % 2 ? RUBBER : YELLOW;
      const seg = w / stripes;
      addBox(g, col, seg, 0.003, t, -w / 2 + seg * (i + 0.5), sy - 0.0015, s * (d / 2 - t / 2), DECAL);
      if (i > 0 && i < stripes - 1) addBox(g, col, t, 0.003, seg, s * (w / 2 - t / 2), sy - 0.0015, -d / 2 + seg * (i + 0.5), DECAL);
    }
  }
  const L = d - 2 * t - 0.02; // vāka garums (z)
  const W = w - 2 * t - 0.02;
  // tumša blīvējuma sprauga ap vāku (smalka apmale, kas vāku vizuāli atdala no rāmja)
  addBox(g, 0x15181b, W + 0.03, 0.003, L + 0.03, 0, sy - 0.0015, 0, DECAL);
  const lid = new THREE.Group();
  lid.name = `${e.id}-lid`;
  lid.position.set(0, RIM_TOP, -L / 2); // eņģu ass
  lid.userData.noBatch = true; // v16: vāks paliek atsevišķa grupa (vēlāk var atvērt)
  g.add(lid);
  // vāks ar nošķeltām malām (augšējā virsma par 1 cm šaurāka – mala uztver gaismu citādi nekā grīda)
  frustumBox(lid, 0x5f6b75, W, L, W - 0.02, L - 0.02, LID_TOP - RIM_TOP, 0, 0, L / 2);
  const top = LID_TOP - RIM_TOP;
  // rievojums (diamond plate imitācija)
  for (let i = 0; i < 6; i++) {
    for (let k = 0; k < 6; k++) {
      const b = addBox(lid, 0x7d8a95, 0.07, 0.003, 0.025, -W / 2 + 0.01 + ((W - 0.02) * (i + 0.5)) / 6, top + 0.0015, 0.01 + ((L - 0.02) * (k + 0.5)) / 6, DECAL);
      b.rotation.y = (i + k) % 2 ? 0.7 : -0.7;
    }
  }
  addBox(lid, 0x15181b, 0.22, 0.002, 0.06, 0, top + 0.001, L - 0.1, DECAL); // roktura iedobe
  addBox(lid, 0xc9ced4, 0.16, 0.004, 0.02, 0, top + 0.002, L - 0.1); // rokturis
  for (const x of [-W / 3, W / 3]) addBox(lid, 0x3a4148, 0.12, 0.008, 0.04, x, top + 0.002, 0.03); // eņģes
  const lab = makeI18nText([{ key: 'world.powerHatch' }], { width: W * 0.7, aspect: 4, color: '#ffd400', bg: '#2d3436' });
  lab.rotation.x = -Math.PI / 2;
  lab.position.set(0, top + 0.0035, L * 0.45);
  lid.add(lab);
  const id = makeI18nText([e.id], { width: W * 0.45, aspect: 3.5, color: '#ffffff', bg: '#2d3436' });
  id.rotation.x = -Math.PI / 2;
  id.position.set(0, top + 0.0035, L * 0.18);
  lid.add(id);
  // zibens zīme (dzeltens trijstūris)
  const tri = new THREE.Mesh(new THREE.CircleGeometry(0.09, 3), mat(YELLOW, DECAL));
  tri.rotation.x = -Math.PI / 2;
  tri.position.set(0, top + 0.0035, L * 0.7);
  lid.add(tri);
  g.userData.lid = lid;
  g.userData.hatch = { id: e.id, bay: e.bay, aircraft: e.aircraft, open: false, top: LID_TOP };
}

// ------------------------------------------------------------------------------------------ Cleaning room
/** Šļūtenes spole pie sienas: stiprinājuma plāksne, caurule no griestiem, vārsts, spole ar uztītu šļūteni, uzgalis, uzraksts. */
function hoseReel(g, e) {
  const { w, d, h } = e;
  const hot = e.variant === 'hot';
  const body = hot ? 0xc0392b : 0x1f5fa8;
  const hose = hot ? 0x7a1010 : 0xf2c230;
  const back = -d / 2;
  addBox(g, 0xd5dade, w, 1.25, 0.03, 0, 1.0, back + 0.015); // plāksne pie sienas
  addCyl(g, hot ? 0xb03a2e : 0x2e86c1, 0.035, 3.0, -w / 2 + 0.12, h - 0.3 + 1.5, back + 0.08, 'y'); // padeves caurule uz augšu
  addBox(g, DARK, 0.12, 0.12, 0.12, -w / 2 + 0.12, 1.55, back + 0.08); // vārsts
  addCyl(g, hot ? 0xe74c3c : 0x3498db, 0.07, 0.03, -w / 2 + 0.12, 1.55, back + 0.16, 'z'); // vārsta rokrats
  // spole: korpuss un divi diski ar asi gar z (perpendikulāri sienai)
  const cy = 1.05;
  addBox(g, body, 0.08, 0.5, 0.3, 0, 0.62, back + 0.18); // kronšteins
  for (const z of [back + 0.08, back + 0.34]) addCyl(g, body, 0.36, 0.025, 0.05, cy, z, 'z');
  addCyl(g, DARK, 0.15, 0.26, 0.05, cy, back + 0.21, 'z');
  for (let k = 0; k < 3; k++) addTorus(g, hose, 0.2 + k * 0.045, 0.022, 0.05, cy, back + 0.13 + k * 0.08, 'z');
  // nokareni šļūtenes gals ar uzgali / pistoli āķī
  addBeam(g, hose, [0.3, cy - 0.15, back + 0.3], [0.36, 0.45, back + 0.33], 0.045);
  addTorus(g, hose, 0.14, 0.022, 0.36, 0.32, back + 0.33, 'z', Math.PI);
  addBox(g, hot ? 0x2b2f33 : 0xf39c12, 0.06, 0.22, 0.07, 0.22, 0.42, back + 0.33); // uzgalis / pūšanas pistole
  // manometrs (gaiss) / termometrs (karstais ūdens)
  addCyl(g, 0xf4f6f6, 0.05, 0.02, -w / 2 + 0.12, 1.32, back + 0.15, 'z');
  addBox(g, hot ? 0xc0392b : 0x2c3e50, 0.006, 0.04, 0.005, -w / 2 + 0.12, 1.33, back + 0.161);
  // uzraksts virs spoles (abās valodās vienāds)
  const lab = makeI18nText([{ key: e.labelKey }], { width: w + 0.35, aspect: 6.5, color: '#ffffff', bg: hot ? '#c0392b' : '#1f5fa8' });
  lab.position.set(0, 1.72, back + 0.035);
  g.add(lab);
  // krāsaina josla uz grīdas pie sienas (vieta, kur stāvēt)
  addBox(g, body, w, 0.004, 0.08, 0, 0.002, d / 2 + 0.25);
}

/** Mops, spainis ar presi uz riteņiem, sūkļu plaukts un sienas turētājs. */
function cleaningStation(g, e) {
  const { w, d } = e;
  const back = -d / 2;
  // sienas plaukts ar sūkļiem
  addBox(g, 0xbfc5ca, w * 0.55, 0.03, 0.3, -w / 4, 1.25, back + 0.16);
  for (const s of [-1, 1]) addBox(g, 0x95a5a6, 0.03, 0.18, 0.28, -w / 4 + s * (w * 0.27 - 0.02), 1.17, back + 0.16);
  const sponge = [0xf1c40f, 0x27ae60, 0xf1c40f, 0x2980b9, 0xf1c40f];
  sponge.forEach((c, i) => {
    addBox(g, c, 0.13, 0.05, 0.09, -w / 4 - 0.33 + i * 0.16, 1.3, back + 0.14);
    if (c !== 0x2980b9) addBox(g, 0x1e8449, 0.13, 0.015, 0.09, -w / 4 - 0.33 + i * 0.16, 1.33, back + 0.14); // abrazīvā puse
  });
  addBox(g, 0x2980b9, 0.25, 0.12, 0.18, -w / 4 + 0.35, 1.33, back + 0.16); // smidzinātājs / tīrīšanas līdzeklis
  // sienas turētājs ar mopu (statiski atspiests)
  addBox(g, 0x7f8c8d, 0.5, 0.06, 0.06, w / 4, 1.45, back + 0.05);
  const mopX = w / 4 + 0.1;
  addBeam(g, 0x3498db, [mopX, 0.18, back + 0.32], [mopX - 0.05, 1.55, back + 0.07], 0.03); // kāts
  addBox(g, 0xe5e5e0, 0.45, 0.08, 0.14, mopX, 0.07, back + 0.33); // plakanā mopa galva
  addBox(g, 0x3b6ea5, 0.47, 0.03, 0.15, mopX, 0.12, back + 0.33);
  // dzeltens spainis ar presi uz riteņiem (priekšā mopam)
  const bx = -w / 2 + 0.45;
  const bz = d / 2 - 0.3;
  addBox(g, 0xf1c40f, 0.55, 0.06, 0.42, bx, 0.12, bz);
  for (const [x, z] of [[-0.24, -0.17], [0.24, -0.17], [-0.24, 0.17], [0.24, 0.17]]) caster(g, bx + x, bz + z);
  const pail = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.34, 18, 1, true), mat(0xf1c40f, { side: THREE.DoubleSide }));
  pail.position.set(bx - 0.05, 0.33, bz);
  g.add(pail);
  addCyl(g, 0x5dade2, 0.185, 0.01, bx - 0.05, 0.42, bz, 'y'); // ūdens
  addBox(g, 0x7f8c8d, 0.16, 0.26, 0.28, bx + 0.17, 0.6, bz); // prese
  addBeam(g, 0x7f8c8d, [bx + 0.2, 0.72, bz], [bx + 0.12, 1.0, bz], 0.03); // preses svira
  addBeam(g, 0x3498db, [bx - 0.1, 0.44, bz], [bx - 0.15, 1.38, bz - 0.05], 0.028); // otrs mops spainī
  addBox(g, 0xe5e5e0, 0.18, 0.12, 0.18, bx - 0.09, 0.4, bz);
  // dzeltena "slidena grīda" zīme salocīta pie sienas
  addBox(g, 0xf1c40f, 0.3, 0.6, 0.03, w / 2 - 0.2, 0.3, back + 0.05);
  addBox(g, 0x1b1b1b, 0.12, 0.12, 0.005, w / 2 - 0.2, 0.42, back + 0.067);
}

// ------------------------------------------------------------------------------------------ Paintshop
/** Nosūces režģis: tumšs rāmis ar horizontālām lamelēm (filtrs aiz tām). */
function grille(parent, w, h, x, y, z) {
  addBox(parent, 0x2c3e50, w, h, 0.04, x, y, z);
  addBox(parent, 0x8a8f8a, w - 0.12, h - 0.12, 0.02, x, y, z + 0.015); // filtra materiāls
  const n = Math.round(h / 0.09);
  for (let i = 0; i < n; i++) addBox(parent, 0x4d5656, w - 0.1, 0.025, 0.04, x, y - h / 2 + 0.07 + ((h - 0.14) * i) / (n - 1), z + 0.035);
  for (const s of [-1, 1]) addBox(parent, 0x1c2833, 0.05, h, 0.06, x + s * (w / 2 - 0.025), y, z + 0.03);
}

/** Krāsošanas pistole (HVLP): rokturis, korpuss, sprausla, krāsas kauss augšā. */
function sprayGun(parent, x, y, z, cup = 0xbdc3c7) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  addBox(g, 0x2c3e50, 0.04, 0.16, 0.05, 0, -0.08, 0); // rokturis
  addBox(g, 0x95a5a6, 0.2, 0.06, 0.05, 0.06, 0.02, 0); // korpuss
  addCyl(g, 0x7f8c8d, 0.018, 0.06, 0.18, 0.02, 0, 'x'); // sprausla
  addCyl(g, cup, 0.05, 0.12, 0.06, 0.12, 0, 'y'); // kauss
  addBox(g, 0xbdc3c7, 0.015, 0.06, 0.03, 0.04, -0.04, 0.02); // mēlīte
  addBeam(g, 0x1b1b1b, [0, -0.16, 0], [-0.05, -0.55, 0], 0.02); // gaisa šļūtene
  parent.add(g);
  return g;
}

/**
 * Krāsošanas kamera: sānu sienas, aizmugurējā sienā 3 nosūces režģi, griestos filtru / gaismas paneļi, grīdā 2 nosūces
 * restes, priekšā portāls ar uzrakstu (atvērts – var ieiet). Pie rietumu iekšsienas – āķi ar 3 krāsošanas pistolēm.
 */
function paintBooth(g, e) {
  const { w, d, h } = e;
  const t = 0.12;
  const WALL = 0xe9edf0;
  // sānu sienas un aizmugurējā plenuma siena
  for (const s of [-1, 1]) {
    addBox(g, WALL, t, h, d, s * (w / 2 - t / 2), h / 2, 0);
    for (let i = 1; i < 4; i++) addBox(g, 0xc9d1d8, t + 0.01, h, 0.02, s * (w / 2 - t / 2), h / 2, -d / 2 + (d * i) / 4); // paneļu šuves
  }
  const backZ = -d / 2 + 0.4;
  addBox(g, 0xdfe4e8, w - 2 * t, h, 0.4, 0, h / 2, -d / 2 + 0.2);
  // nosūces režģi aizmugurē (3 gab.)
  for (const x of [-w / 3, 0, w / 3]) grille(g, 1.7, 2.0, x, 1.25, backZ + 0.005);
  // jumts ar filtru / gaismas paneļiem
  addBox(g, 0xdfe4e8, w, 0.12, d, 0, h + 0.06, 0);
  for (const x of [-w / 3, 0, w / 3]) addBox(g, 0xfffdf2, 1.7, 0.02, d - 1.0, x, h - 0.01, 0.1, { emissive: 0xb8b39a });
  // nosūces restes grīdā (2 garas)
  for (const x of [-w / 4, w / 4]) {
    addBox(g, 0x15181b, 1.2, 0.006, d - 1.2, x, 0.003, 0.1);
    for (let i = 0; i < 10; i++) addBox(g, 0x7f8c8d, 0.03, 0.01, d - 1.25, x - 0.55 + i * 0.122, 0.006, 0.1);
  }
  // priekšas portāls ar uzrakstu
  addBox(g, 0x34495e, w, 0.35, 0.16, 0, h - 0.17, d / 2 - 0.08);
  const lab = makeI18nText([{ key: 'world.paintBooth' }], { width: 2.4, aspect: 7, color: '#ffffff', bg: '#34495e' });
  lab.position.set(0, h - 0.17, d / 2 + 0.005);
  g.add(lab);
  // pistoļu turētājs pie rietumu (−x) iekšsienas + šļūtenes spole
  const ix = -w / 2 + t + 0.02;
  addBox(g, 0x7f8c8d, 0.04, 0.08, 1.4, ix + 0.02, 1.55, 0.2);
  [0xbdc3c7, 0x8fbc5a, 0xf4f6f6].forEach((c, i) => {
    const gun = sprayGun(g, ix + 0.12, 1.42, -0.3 + i * 0.5, c);
    gun.rotation.y = -Math.PI / 2;
  });
  addTorus(g, 0x1b1b1b, 0.25, 0.02, ix + 0.04, 0.85, 0.2, 'x');
  addTorus(g, 0x1b1b1b, 0.2, 0.02, ix + 0.06, 0.85, 0.2, 'x');
  // spiediena regulators un manometrs pie austrumu (+x) iekšsienas
  addBox(g, 0x5d6d7e, 0.05, 0.3, 0.25, w / 2 - t - 0.03, 1.4, -0.8);
  addCyl(g, 0xf4f6f6, 0.06, 0.02, w / 2 - t - 0.06, 1.45, -0.8, 'x');
  // brīdinājuma zīme (respirators) uz portāla stabiem
  for (const s of [-1, 1]) addBox(g, 0x2471a3, 0.3, 0.3, 0.01, s * (w / 2 - 0.5), 1.8, d / 2 + 0.002);
}

/** Plaukts ar lidmašīnas detaļām (paneļi gruntējumā, kronšteini, apvalki, kastes ar marķējumu). */
function partsShelf(g, e) {
  const { w, d, h } = e;
  const r = rng(hashString(e.id || 'partsShelf'));
  for (const x of [-w / 2 + 0.03, w / 2 - 0.03]) for (const z of [-d / 2 + 0.03, d / 2 - 0.03]) addBox(g, 0x34495e, 0.05, h, 0.05, x, h / 2, z);
  const ys = [0.12, 0.7, 1.28, h - 0.04];
  const cols = [0x8fbc5a, 0xb7c94a, 0xbdc3c7, 0x95a5a6, 0xd5d8dc];
  for (const [k, y] of ys.entries()) {
    addBox(g, 0x5d6d7e, w, 0.035, d, 0, y, 0);
    if (k === ys.length - 1) break;
    let x = -w / 2 + 0.1;
    while (x < w / 2 - 0.25) {
      const kind = r();
      const bw = 0.2 + r() * 0.35;
      if (x + bw > w / 2 - 0.08) break;
      const col = cols[Math.floor(r() * cols.length)];
      if (kind < 0.35) addBox(g, col, bw, 0.4, 0.03, x + bw / 2, y + 0.22, -d / 4 + r() * 0.2).rotation.x = -0.15; // panelis stāvus
      else if (kind < 0.65) addBox(g, col, bw, 0.08, d * 0.6, x + bw / 2, y + 0.06, 0); // kronšteins / profils
      else { addBox(g, 0xc8a26a, bw, 0.22, d * 0.7, x + bw / 2, y + 0.13, 0); addBox(g, 0xffffff, bw * 0.5, 0.08, 0.005, x + bw / 2, y + 0.15, d * 0.35 + 0.003); }
      x += bw + 0.07;
    }
  }
}

/** Krāsotavas darba galds: virsma, uz tās detaļa (apvalka panelis gruntējumā), maskēšanas lentes, papīrs, smidzinātājs. */
function paintBench(g, e) {
  const { w, d, h } = e;
  addBox(g, 0x7f8c8d, w, 0.05, d, 0, h - 0.025, 0);
  for (const x of [-w / 2 + 0.06, w / 2 - 0.06]) for (const z of [-d / 2 + 0.06, d / 2 - 0.06]) addBox(g, 0x34495e, 0.06, h - 0.05, 0.06, x, (h - 0.05) / 2, z);
  addBox(g, 0x34495e, w - 0.15, 0.03, d - 0.15, 0, 0.2, 0);
  // detaļa: izliekts panelis (cilindra segments) gruntējumā uz koka paliktņiem
  for (const x of [-0.45, 0.45]) addBox(g, 0xa0743f, 0.12, 0.08, d * 0.7, x - 0.15, h + 0.04, 0);
  // cilindra segments ap asi x, izliekums uz augšu (θ ap π/2); malas balstās uz paliktņiem
  const panel = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 1.3, 16, 1, true, Math.PI / 2 - 0.35, 0.7), mat(0xb7c94a, { side: THREE.DoubleSide }));
  panel.rotation.z = Math.PI / 2;
  panel.position.set(-0.15, h + 0.16 - 1.2, 0);
  g.add(panel);
  // maskēšanas lentes, papīra rullis, aerosols
  for (const [x, z] of [[w / 2 - 0.25, d / 2 - 0.2], [w / 2 - 0.42, d / 2 - 0.22]]) addTorus(g, 0xe8d8a8, 0.05, 0.022, x, h + 0.022, z, 'y');
  addCyl(g, 0xd7c49e, 0.07, 0.5, w / 2 - 0.35, h + 0.07, -d / 2 + 0.2, 'x');
  addCyl(g, 0x2e86c1, 0.032, 0.2, w / 2 - 0.15, h + 0.1, -0.05, 'y');
  addCyl(g, 0xbdc3c7, 0.012, 0.03, w / 2 - 0.15, h + 0.215, -0.05, 'y');
}

/** Krāsu skapis (dzeltens, ugunsdrošs) ar atvērtām durvīm; plauktos krāsu bundžas. */
function paintCabinet(g, e) {
  const { w, d, h } = e;
  const t = 0.04;
  addBox(g, YELLOW, w, h, t, 0, h / 2, -d / 2 + t / 2); // aizmugure
  for (const s of [-1, 1]) addBox(g, YELLOW, t, h, d, s * (w / 2 - t / 2), h / 2, 0);
  addBox(g, YELLOW, w, t, d, 0, h - t / 2, 0);
  addBox(g, YELLOW, w, 0.1, d, 0, 0.05, 0);
  // atvērtas durvis (90°)
  for (const s of [-1, 1]) {
    addBox(g, YELLOW, 0.03, h - 0.12, w / 2 - 0.02, s * (w / 2 + 0.015), h / 2, d / 2 + w / 4 - 0.01);
    addBox(g, 0xc0392b, 0.005, 0.3, 0.3, s * (w / 2 + 0.033), h * 0.7, d / 2 + w / 4); // brīdinājuma zīme
  }
  const cans = [0xc0392b, 0x2980b9, 0xf4f6f6, 0x8fbc5a, 0x2c3e50, 0xe67e22, 0xb7c94a, 0x7f8c8d];
  const r = rng(hashString(e.id || 'paintCabinet'));
  for (const [k, y] of [0.1, 0.62, 1.14, 1.6].entries()) {
    addBox(g, 0xd4ac0d, w - 2 * t, 0.03, d - 0.05, 0, y, 0);
    let x = -w / 2 + 0.16;
    while (x < w / 2 - 0.16) {
      const big = r() < 0.4;
      const rr = big ? 0.12 : 0.08;
      const hh = big ? 0.26 : 0.16;
      const c = cans[Math.floor(r() * cans.length)];
      addCyl(g, c, rr, hh, x, y + 0.015 + hh / 2, -0.02 + (k % 2) * 0.05, 'y');
      addCyl(g, 0xbdc3c7, rr * 0.98, 0.012, x, y + 0.02 + hh, -0.02 + (k % 2) * 0.05, 'y'); // vāks
      addBox(g, 0xf4f6f6, rr * 1.2, hh * 0.4, 0.005, x, y + 0.015 + hh / 2, -0.02 + (k % 2) * 0.05 + rr); // etiķete
      x += rr * 2 + 0.05;
    }
  }
}

// ------------------------------------------------------------------------------------------ Composite workshop
/** Kompozītu darbagalds: zaļš griešanas paklājs ar režģi, oglekļšķiedras audums, nazis, lineāls, šķēres. */
function compositeBench(g, e) {
  const { w, d, h } = e;
  addBox(g, 0xd5d8dc, w, 0.05, d, 0, h - 0.025, 0);
  for (const x of [-w / 2 + 0.06, w / 2 - 0.06]) for (const z of [-d / 2 + 0.06, d / 2 - 0.06]) addBox(g, 0x5d6d7e, 0.06, h - 0.05, 0.06, x, (h - 0.05) / 2, z);
  addBox(g, 0x5d6d7e, w - 0.15, 0.03, d - 0.15, 0, 0.18, 0);
  // griešanas paklājs
  const mw = w - 0.2;
  const md = d - 0.2;
  addBox(g, 0x1e8449, mw, 0.006, md, 0, h + 0.003, 0);
  for (let i = 1; i < 12; i++) addBox(g, 0x52be80, 0.006, 0.002, md, -mw / 2 + (mw * i) / 12, h + 0.0065, 0);
  for (let i = 1; i < 6; i++) addBox(g, 0x52be80, mw, 0.002, 0.006, 0, h + 0.0065, -md / 2 + (md * i) / 6);
  // oglekļšķiedras audums, stikla šķiedras loksne, rīki
  addBox(g, 0x1c1c1c, 0.9, 0.004, 0.6, -0.35, h + 0.01, -0.05).rotation.y = 0.08;
  addBox(g, 0xf2f3f4, 0.55, 0.004, 0.4, 0.55, h + 0.009, 0.15).rotation.y = -0.1;
  addBox(g, 0xbdc3c7, 1.0, 0.006, 0.05, -0.2, h + 0.016, 0.33); // lineāls
  addBox(g, 0xf39c12, 0.14, 0.02, 0.03, 0.4, h + 0.017, -0.3); // nazis
  addBox(g, 0xbdc3c7, 0.05, 0.004, 0.01, 0.49, h + 0.017, -0.3);
  addBox(g, 0xc0392b, 0.18, 0.015, 0.05, 0.75, h + 0.015, -0.25).rotation.y = 0.5; // šķēres
  addCyl(g, 0xf1c40f, 0.05, 0.03, 0.95, h + 0.02, 0.35, 'y'); // hermētiķa lente
}

/** Materiālu ruļļu statīvs: tērauda rāmis ar 3 stieņu līmeņiem, ruļļi (oglekļšķiedra, stikla šķiedra, plēve, vilna). */
function materialRolls(g, e) {
  const { w, d, h } = e;
  for (const x of [-w / 2 + 0.04, w / 2 - 0.04]) {
    for (const z of [-d / 2 + 0.04, d / 2 - 0.04]) addBox(g, 0x2e86c1, 0.06, h, 0.06, x, h / 2, z);
    addBox(g, 0x2e86c1, 0.06, 0.06, d, x, 0.08, 0);
  }
  const rolls = [
    [0.45, [[0x1c1c1c, 0.17], [0x1c1c1c, 0.15]]],
    [1.05, [[0xf2f3f4, 0.16], [0x5dade2, 0.12]]],
    [1.6, [[0xe67e22, 0.11], [0xecf0f1, 0.14]]],
  ];
  for (const [y, list] of rolls) {
    list.forEach(([c, rr], i) => {
      const z = -d / 4 + i * (d / 2);
      addCyl(g, 0x7f8c8d, 0.025, w - 0.05, 0, y, z, 'x'); // stienis
      addCyl(g, c, rr, w - 0.4, 0, y, z, 'x'); // rullis
      addCyl(g, 0xa0743f, 0.04, w - 0.35, 0, y, z, 'x'); // kartona serde galos
    });
  }
  // atritināta daļa līdz grīdai no apakšējā oglekļa ruļļa
  addBox(g, 0x1c1c1c, w - 0.45, 0.4, 0.004, 0, 0.25, d / 2 - 0.05).rotation.x = 0.25;
}

/** Sagatavju plaukts: plakni sakrautas loksnes (šūnu paneļi, prepreg, stikla šķiedra) 4 līmeņos. */
function blankShelf(g, e) {
  const { w, d, h } = e;
  const r = rng(hashString(e.id || 'blankShelf'));
  for (const x of [-w / 2 + 0.03, w / 2 - 0.03]) for (const z of [-d / 2 + 0.03, d / 2 - 0.03]) addBox(g, 0x7f8c8d, 0.05, h, 0.05, x, h / 2, z);
  const cols = [0xd4b45a, 0x1c1c1c, 0xf2f3f4, 0xd4b45a, 0x6c7a89];
  for (const [k, y] of [0.1, 0.55, 1.0, 1.45, 1.95].entries()) {
    addBox(g, 0x95a5a6, w, 0.03, d, 0, y, 0);
    if (y > 1.9) break;
    let yy = y + 0.015;
    const n = 2 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const th = cols[(k + i) % cols.length] === 0xd4b45a ? 0.05 : 0.015;
      addBox(g, cols[(k + i) % cols.length], w * (0.6 + r() * 0.3), th, d * (0.7 + r() * 0.2), (r() - 0.5) * 0.2, yy + th / 2, 0);
      yy += th + 0.004;
    }
  }
  const lab = makeI18nText(['BLANKS / PREPREG'], { width: 0.9, aspect: 6, color: '#1b1b1b', bg: '#f2c230' });
  lab.position.set(0, h - 0.12, d / 2 + 0.005);
  g.add(lab);
}

/** Vakuuma aprīkojuma ratiņi: sūknis, resīveris, manometrs, uztītas šļūtenes, hermētiķa lentes, vakuuma maisa plēve. */
function vacuumCart(g, e) {
  const { w, d, h } = e;
  for (const [x, z] of [[-w / 2 + 0.08, -d / 2 + 0.08], [w / 2 - 0.08, -d / 2 + 0.08], [-w / 2 + 0.08, d / 2 - 0.08], [w / 2 - 0.08, d / 2 - 0.08]]) {
    caster(g, x, z);
    addBox(g, 0x7f8c8d, 0.04, h - 0.25, 0.04, x, 0.1 + (h - 0.25) / 2, z);
  }
  addBox(g, 0x5d6d7e, w, 0.04, d, 0, 0.2, 0);
  addBox(g, 0x5d6d7e, w, 0.04, d, 0, 0.62, 0);
  addCyl(g, 0x2e86c1, 0.14, 0.42, -0.12, 0.38, 0, 'x'); // sūkņa motors
  addCyl(g, 0x1b4f72, 0.11, 0.08, 0.15, 0.38, 0, 'x');
  addCyl(g, 0xbdc3c7, 0.12, 0.32, 0.2, 0.82, -0.05, 'y'); // resīveris
  addCyl(g, 0xf4f6f6, 0.075, 0.025, -0.2, 0.92, d / 2 - 0.05, 'z'); // manometrs
  addCyl(g, 0x1b1b1b, 0.08, 0.01, -0.2, 0.92, d / 2 - 0.035, 'z');
  addBox(g, 0xc0392b, 0.006, 0.05, 0.004, -0.19, 0.93, d / 2 - 0.025);
  addTorus(g, 0x1b1b1b, 0.18, 0.02, -0.15, 0.7, 0.05, 'y');
  addTorus(g, 0x1b1b1b, 0.13, 0.02, -0.15, 0.72, 0.05, 'y');
  addTorus(g, 0xf1c40f, 0.05, 0.02, 0.28, 0.66, 0.15, 'y');
  addBox(g, 0xe59866, 0.3, 0.06, 0.25, 0.25, 0.25, 0.05); // vakuuma plēves rullis / maiss
  addBox(g, 0x7f8c8d, w, 0.03, 0.03, 0, h - 0.05, -d / 2 + 0.02); // rokturis
  const lab = makeI18nText(['VACUUM'], { width: 0.4, aspect: 4, color: '#ffffff', bg: '#1b4f72' });
  lab.position.set(0.18, 0.5, d / 2 + 0.005);
  g.add(lab);
}

/**
 * Pievilkšanās trenažieris pie sienas: divi statņi pie sienas (−z), konsoles uz priekšu, stienis ar rokturiem,
 * priekšā gumijas paklājs uz grīdas (brīvā vieta trenējoties).
 */
function pullUpBar(g, e) {
  const { w, d, h } = e;
  const back = -d / 2 + 0.05;
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.06);
    addBox(g, 0x1b1b1b, 0.08, h - 0.1, 0.08, x, (h - 0.1) / 2, back);
    for (const y of [0.4, 1.3, h - 0.2]) addBox(g, 0x7f8c8d, 0.14, 0.04, 0.06, x, y, back - 0.02); // sienas stiprinājumi
    addBeam(g, 0x1b1b1b, [x, h - 0.15, back], [x, h - 0.2, d / 2 - 0.08], 0.07); // konsole
    addBeam(g, 0x1b1b1b, [x, h - 0.75, back], [x, h - 0.2, d / 2 - 0.15], 0.05); // atsaite
  }
  addCyl(g, 0xbdc3c7, 0.018, w, 0, h - 0.2, d / 2 - 0.08, 'x'); // stienis
  for (const s of [-1, 1]) addCyl(g, 0x1b1b1b, 0.026, 0.25, s * 0.42, h - 0.2, d / 2 - 0.08, 'x'); // putu rokturi
  // gumijas paklājs priekšā (ārpus objekta laukuma – tikai attēls)
  addBox(g, 0x2c2c2c, w + 0.2, 0.012, 1.4, 0, 0.006, d / 2 + 0.75);
  addBox(g, YELLOW, w + 0.2, 0.013, 0.05, 0, 0.0065, d / 2 + 1.42);
}

// ------------------------------------------------------------------------------------------ PPE automāts
/** Ķivere: kupols, nags, tumša iekšējā josla. */
function helmet(parent, color, x, y, z, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(color));
  dome.scale.set(1, 0.95, 1.15);
  g.add(dome);
  addBox(g, color, 0.22, 0.015, 0.1, 0, 0.005, 0.16); // nags
  addCyl(g, 0x2c2c2c, 0.13, 0.03, 0, 0.0, 0, 'y'); // iekšējā josla
  addBox(g, 0xffffff, 0.05, 0.03, 0.005, 0, 0.08, 0.14); // uzlīme
  parent.add(g);
  return g;
}
/** Cimdu pāris: plaukstas plātne ar pirkstiem un aproci. */
function glove(parent, color, x, y, z, flip = 1) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  addBox(g, color, 0.1, 0.12, 0.025, 0, 0, 0);
  for (let i = 0; i < 4; i++) addBox(g, color, 0.02, 0.075, 0.022, -0.036 + i * 0.024, 0.095, 0);
  addBox(g, color, 0.02, 0.05, 0.022, flip * 0.06, 0.02, 0).rotation.z = -flip * 0.6; // īkšķis
  addBox(g, 0x2c3e50, 0.11, 0.05, 0.03, 0, -0.08, 0); // aproce
  parent.add(g);
  return g;
}
/** Dzirdes aizsargaustiņas: lanka un divi kausiņi. */
function earDefender(parent, color, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  addTorus(g, 0x2c2c2c, 0.09, 0.012, 0, 0, 0, 'z', Math.PI);
  for (const s of [-1, 1]) {
    addCyl(g, color, 0.05, 0.05, s * 0.09, -0.02, 0, 'x');
    addCyl(g, 0x1b1b1b, 0.04, 0.02, s * 0.065, -0.02, 0, 'x');
  }
  parent.add(g);
  return g;
}

/**
 * Liels PPE automāts: korpuss ar caurspīdīgu stikla priekšu, 4 apgaismoti plaukti (ķiveres, cimdi, austiņas),
 * vadības panelis labajā pusē (ekrāns, karšu lasītājs), izsniegšanas nodalījums apakšā, uzraksts PPE augšā un sānos.
 */
function ppeVending(g, e) {
  const { w, d, h } = e;
  const BODY = 0x1e8449;
  const fz = d / 2;
  const t = 0.05;
  const gw = w - 0.48; // stikla daļas platums (kreisajā pusē)
  const gx = -w / 2 + gw / 2 + 0.03;
  // korpuss (dobs): aizmugure, sāni, jumts, pamatne, starpsiena pret paneli
  addBox(g, BODY, w, h, t, 0, h / 2, -d / 2 + t / 2);
  for (const s of [-1, 1]) addBox(g, BODY, t, h, d, s * (w / 2 - t / 2), h / 2, 0);
  addBox(g, BODY, w, 0.36, d, 0, h - 0.18, 0); // galva ar uzrakstu
  addBox(g, BODY, w, 0.5, d, 0, 0.25, 0); // apakšdaļa
  addBox(g, BODY, 0.42, h - 0.86, d, w / 2 - 0.24, 0.5 + (h - 0.86) / 2, 0); // vadības paneļa korpuss
  addBox(g, 0xf4f6f6, gw, h - 0.86, 0.02, gx, 0.5 + (h - 0.86) / 2, -d / 2 + t + 0.01, { emissive: 0x6a6f73 }); // gaiša iekšsiena
  addBox(g, 0xf2c230, w + 0.01, 0.06, d + 0.01, 0, 0.03, 0); // dzeltena pamatnes josla
  // plaukti ar precēm
  const rows = [0.72, 1.06, 1.38, 1.68];
  const iz = -0.05;
  for (const y of rows) addBox(g, 0xbdc3c7, gw, 0.02, d - 0.25, gx, y - 0.01, iz);
  const cols = 4;
  const cx = (i) => gx - gw / 2 + (gw * (i + 0.5)) / cols;
  // augšējā rinda – ķiveres (baltas, dzeltenas), 2. – ķiveres (oranžas, zilas)
  [0xf4f6f6, 0xf1c40f, 0xf4f6f6, 0xf1c40f].forEach((c, i) => helmet(g, c, cx(i), rows[3] + 0.01, iz + 0.05));
  [0xe67e22, 0x2e86c1, 0xe67e22, 0xf4f6f6].forEach((c, i) => helmet(g, c, cx(i), rows[2] + 0.01, iz + 0.05));
  // 3. rinda – cimdi (pāri)
  [0xe67e22, 0x2e86c1, 0xf1c40f, 0x7f8c8d].forEach((c, i) => {
    glove(g, c, cx(i) - 0.055, rows[1] + 0.1, iz + 0.12, -1);
    glove(g, c, cx(i) + 0.055, rows[1] + 0.1, iz + 0.12, 1);
  });
  // apakšējā rinda – dzirdes aizsargaustiņas
  [0xc0392b, 0xf1c40f, 0x27ae60, 0xc0392b].forEach((c, i) => earDefender(g, c, cx(i), rows[0] + 0.13, iz + 0.08));
  // cenu / numuru zīmītes zem precēm
  for (const y of rows) for (let i = 0; i < cols; i++) addBox(g, 0xffffff, 0.08, 0.025, 0.005, cx(i), y - 0.035, fz - 0.14);
  // stikla priekša (caurspīdīga) ar rāmi
  const glass = new THREE.Mesh(new THREE.BoxGeometry(gw, h - 0.86, 0.015), new THREE.MeshLambertMaterial({ color: 0xd6eaf8, transparent: true, opacity: 0.18, depthWrite: false }));
  glass.position.set(gx, 0.5 + (h - 0.86) / 2, fz - 0.02);
  glass.name = `${e.id}-glass`;
  g.add(glass);
  for (const s of [-1, 1]) addBox(g, 0x145a32, 0.04, h - 0.86, 0.04, gx + s * (gw / 2 + 0.01), 0.5 + (h - 0.86) / 2, fz - 0.02);
  addBox(g, 0xfdfefe, gw - 0.05, 0.02, 0.02, gx, h - 0.39, fz - 0.06, { emissive: 0xd0d3d4 }); // gaismas līste
  // vadības panelis: ekrāns, tastatūra, karšu lasītājs
  const px = w / 2 - 0.24;
  addBox(g, 0x0b3d2e, 0.3, 0.2, 0.01, px, 1.55, fz + 0.006, { emissive: 0x0f7a4f });
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) addBox(g, 0xdfe6e9, 0.06, 0.04, 0.012, px - 0.075 + c * 0.075, 1.32 - r * 0.06, fz + 0.006);
  addBox(g, 0x1b1f24, 0.16, 0.2, 0.03, px, 0.92, fz + 0.015);
  addBox(g, 0x2ecc71, 0.05, 0.015, 0.005, px, 0.98, fz + 0.032, { emissive: 0x2ecc71 });
  // izsniegšanas nodalījums
  addBox(g, 0x111417, w - 0.6, 0.22, 0.02, -0.15, 0.27, fz + 0.002);
  addBox(g, 0x5d6d7e, w - 0.64, 0.05, 0.04, -0.15, 0.38, fz + 0.012);
  // uzraksti: PPE augšā (liels, ar apakšvirsrakstu) un sānos
  const top = makeI18nText([{ key: e.labelKey || 'world.ppe' }, { key: 'world.ppeSub' }], { width: w - 0.08, aspect: 5, color: '#ffffff', bg: '#145a32' });
  top.position.set(0, h - 0.18, fz + 0.006);
  g.add(top);
  for (const s of [-1, 1]) {
    const side = makeI18nText([{ key: e.labelKey || 'world.ppe' }], { width: d - 0.1, aspect: 2.6, color: '#ffffff', bg: '#145a32' });
    side.position.set(s * (w / 2 + 0.006), h - 0.2, 0);
    side.rotation.y = (s * Math.PI) / 2;
    g.add(side);
  }
  const id = makeI18nText([e.id], { width: 0.36, aspect: 3, color: '#ffffff', bg: '#2d3436' });
  id.position.set(px, 0.62, fz + 0.006);
  g.add(id);
  g.userData.ppe = { id: e.id, interact: e.interact };
}

export const BUILDERS_V13 = {
  floorDrain, floorHatch, hoseReel, cleaningStation, paintBooth, partsShelf, paintBench, paintCabinet,
  compositeBench, materialRolls, blankShelf, vacuumCart, pullUpBar, ppeVending,
};
