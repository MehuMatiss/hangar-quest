// v18 priekšmeti: nožogota apkopes zona (sieta žogs, vārtiņu vērtne, smērvielas pistoļu statīvs, trauciņu plaukts,
// konteiners „Fuel/Oil Disposal”), paņemamie priekšmeti (pistole ASG33, šķidrumu savākšanas trauciņš), avārijas duša,
// pirmās palīdzības stacija, šļūtenes rullis pie kolonnas, biroju mēbeles (vadītāja galds, grāmatu plaukti, lāčāda,
// paklājs, šaha galdiņš, kafijas stūrītis, vitrīna ar viskiju, dīvāns, žurnālgaldiņš), plakāti, mārketinga materiāli,
// naudas galds / kaudze / seifs un „Employee of the Year” galerija.
// Lokālās asis kā props.js: pamats y = 0, centrs (0, 0), platums w gar x, dziļums d gar z, priekša = +z.
// Atkārtotie priekšmeti lieto kopīgas ģeometrijas (UNIT_BOX / UNIT_CYL caur addBox / addCyl, kešotas formas) un kešotus
// materiālus (mat) un tekstūras (canvasTex ar atslēgu) – visi vienāda veida objekti tos koplieto.
// Uzraksti, kas ir uz paša priekšmeta (ASG33, Fuel/Oil Disposal, plakāta teksts), – fiksēti angliski kā īstam priekšmetam.
import * as THREE from 'three';
import { addBox, addCyl, addBeam, mat, makeI18nText, rng, hashString } from './common.js';
import { Humanoid } from './character.js';
import { screenTexV23 } from './propsV23.js';

const STEEL = 0x9aa3ab;
const GALV = 0xb8bfc5;
const DARK = 0x2b2f33;
const BLACK = 0x151515;
const WALNUT = 0x5b3a24;
const WALNUT_DARK = 0x3e2716;
const LEATHER = 0x3a2418;
const BRASS = 0xc9a227;

// ------------------------------------------------------------------------------------------ kopīgās tekstūras / formas
const texCache = new Map();
/** Kešota canvas tekstūra (viena katrai atslēgai – visi objekti ar to pašu atslēgu to koplieto). */
export function canvasTex(key, w, h, draw, { repeat = false } = {}) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  texCache.set(key, t);
  return t;
}
const texMatCache = new Map();
/** Kešots materiāls ar tekstūru (Lambert; alpha – izgriezums pēc alfa, bez caurspīdīguma kārtošanas). */
export function texMat(key, tex, { alpha = false, side = THREE.FrontSide } = {}) {
  const k = `${key}|${alpha}|${side}`;
  if (!texMatCache.has(k)) texMatCache.set(k, new THREE.MeshLambertMaterial({ map: tex, alphaTest: alpha ? 0.5 : 0, side }));
  return texMatCache.get(k);
}
/** Plakne ar tekstūru (UV mērogs – repeat flīzes), vērsta uz +z. */
export function texPlane(parent, material, w, h, x, y, z, { ru = 1, rv = 1, rotY = 0, rotX = 0 } = {}) {
  const geo = new THREE.PlaneGeometry(w, h);
  if (ru !== 1 || rv !== 1) {
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ru, uv.getY(i) * rv);
  }
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.rotation.set(rotX, rotY, 0);
  parent.add(m);
  return m;
}
const glassMat = () => mat(0xbfe3f2, { transparent: true, opacity: 0.22, depthWrite: false });

/** Teksta plāksne (fiksēts teksts, kešota tekstūra). */
function fixedLabel(parent, lines, { width = 1, aspect = 4, color = '#ffffff', bg = '#1f3b63', font = 'bold' }, x, y, z, rotY = 0) {
  const key = `lbl|${lines.join('|')}|${aspect}|${color}|${bg}|${font}`;
  const tex = canvasTex(key, 512, Math.round(512 / aspect), (g, cw, ch) => {
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, cw, ch); }
    g.fillStyle = color;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const n = lines.length;
    for (let i = 0; i < n; i++) {
      const size = Math.min((ch / n) * 0.72, (cw * 1.6) / Math.max(4, lines[i].length));
      g.font = `${font} ${size}px "Segoe UI", Arial, sans-serif`;
      g.fillText(lines[i], cw / 2, (ch * (i + 0.5)) / n);
    }
  });
  const m = texPlane(parent, texMat(key, tex), width, width / aspect, x, y, z, { rotY });
  m.userData.text = lines.join(' ');
  return m;
}
/** Tulkojams uzraksts (valodu atslēga). */
function i18nLabel(parent, key, width, aspect, x, y, z, { bg = '#1f3b63', color = '#ffffff', rotY = 0 } = {}) {
  const t = makeI18nText([{ key }], { width, aspect, color, bg });
  t.position.set(x, y, z);
  t.rotation.y = rotY;
  parent.add(t);
  return t;
}

// ------------------------------------------------------------------------------------------ nožogojums
/** Sieta tekstūra (stieples 5 cm acis, caurspīdīgas spraugas). */
function meshTex() {
  return canvasTex('fence-mesh', 64, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#c3cad0';
    g.fillRect(0, 0, w, 5);
    g.fillRect(0, 0, 5, h);
  }, { repeat: true });
}
/** Sieta panelis (plakne gar x, abās pusēs redzama). */
function meshPanel(parent, w, h, x, y, z, rotY = 0) {
  const m = texMat('fence-mesh', meshTex(), { alpha: true, side: THREE.DoubleSide });
  return texPlane(parent, m, w, h, x, y, z, { ru: w / 0.06, rv: h / 0.06, rotY });
}
export const FENCE = { post: 0.06, color: 0xf2c230, rail: GALV };
/** Viena žoga mala no a līdz b (lokāli x/z), ar stabiem ik ≤ 1,3 m; skip – [s0, s1] posms bez sieta (vārtiņu aila). */
function fenceSide(g, a, b, h, skip = null) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const dx = (b[0] - a[0]) / len;
  const dz = (b[1] - a[1]) / len;
  const rotY = -Math.atan2(dz, dx);
  const parts = skip ? [[0, skip[0]], [skip[1], len]] : [[0, len]];
  for (const [s0, s1] of parts) {
    const n = Math.max(1, Math.ceil((s1 - s0) / 1.3));
    for (let i = 0; i <= n; i++) {
      const s = s0 + ((s1 - s0) * i) / n;
      addBox(g, FENCE.color, FENCE.post, h + 0.05, FENCE.post, a[0] + dx * s, (h + 0.05) / 2, a[1] + dz * s);
      addBox(g, BLACK, FENCE.post + 0.004, 0.08, FENCE.post + 0.004, a[0] + dx * s, 0.04, a[1] + dz * s); // pamatne
    }
    const mid = (s0 + s1) / 2;
    const cx = a[0] + dx * mid;
    const cz = a[1] + dz * mid;
    for (const y of [0.12, h - 0.02]) {
      const r = addBox(g, FENCE.rail, s1 - s0, 0.035, 0.035, cx, y, cz);
      r.rotation.y = rotY;
    }
    meshPanel(g, s1 - s0, h - 0.16, cx, 0.12 + (h - 0.16) / 2, cz, rotY);
  }
}
/** Nožogojums w × d ar vārtiņu ailu ziemeļu (−z) pusē (e.gate vērtne – atsevišķi, createGateLeaf). */
function fenceEnclosure(g, e) {
  const { w, d, h } = e;
  const gw = 1.2;
  fenceSide(g, [-w / 2, -d / 2], [w / 2, -d / 2], h, [w / 2 - gw / 2, w / 2 + gw / 2]);
  fenceSide(g, [w / 2, -d / 2], [w / 2, d / 2], h);
  fenceSide(g, [w / 2, d / 2], [-w / 2, d / 2], h);
  fenceSide(g, [-w / 2, d / 2], [-w / 2, -d / 2], h);
  // dzelteni melnas joslas uz vārtiņu stabiem un uzraksts uz žoga pie vārtiņiem (no ārpuses)
  for (const s of [-1, 1]) addBox(g, BLACK, 0.07, 0.12, 0.07, s * (gw / 2), h - 0.2, -d / 2);
  if (e.labelKey) i18nLabel(g, e.labelKey, 1.3, 4.5, -gw / 2 - 1.0, h - 0.35, -d / 2 - 0.03, { bg: '#f2c230', color: '#1b1b1b', rotY: Math.PI });
}

/** Vārtiņu vērtne: grupa ar eņģi sākumpunktā; vērtne gar +x (platums w). set(t) – 0 aizvērta … 1 atvērta. */
export function createGateLeaf(gate) {
  const root = new THREE.Group();
  root.name = `gate-${gate.id}`;
  root.userData.noBatch = true;
  const leaf = new THREE.Group();
  root.add(leaf);
  const w = gate.w - 0.06;
  const h = gate.h;
  addBox(leaf, FENCE.color, 0.05, h, 0.05, 0.03, h / 2 + 0.03, 0); // eņģes stabs
  addBox(leaf, FENCE.color, 0.05, h, 0.05, w, h / 2 + 0.03, 0);
  for (const y of [0.1, h, h / 2]) addBox(leaf, FENCE.color, w, 0.04, 0.04, w / 2, y + 0.03, 0);
  meshPanel(leaf, w - 0.05, h - 0.12, w / 2, 0.1 + (h - 0.12) / 2, 0);
  addBox(leaf, BLACK, 0.06, 0.16, 0.1, w - 0.08, 1.0, 0); // rokturis / aizbīdnis
  // novietojums: eņģe pie s − w/2 (hinge −1) vai s + w/2; vērtne aizvērta gar līniju
  const along = gate.axis === 'x' ? [1, 0] : [0, 1];
  const sgn = gate.hinge < 0 ? 1 : -1;
  const hx = gate.axis === 'x' ? gate.s - sgn * (gate.w / 2) : gate.c;
  const hz = gate.axis === 'x' ? gate.c : gate.s - sgn * (gate.w / 2);
  root.position.set(hx, 0, hz);
  const base = Math.atan2(-along[1] * sgn, along[0] * sgn); // lokālais +x → virzienā gar ailu
  root.rotation.y = base;
  // atvēršana: grozās uz opens pusi (normāle) par 100°
  const n = gate.axis === 'x' ? [0, gate.opens] : [gate.opens, 0];
  const cross = along[0] * sgn * n[1] - along[1] * sgn * n[0];
  const dir = cross > 0 ? -1 : 1;
  root.userData.set = (t) => { leaf.rotation.y = dir * t * ((100 * Math.PI) / 180); };
  return root;
}

// ------------------------------------------------------------------------------------------ apkopes zonas aprīkojums
/** Smērvielas pistoļu statīvs: perforēts aizmugures panelis, augšējais plaukts ar kārtridžiem, 4 āķi, uzraksts ASG33. */
function greaseRack(g, e) {
  const { w, d, h } = e;
  const zb = -d / 2 + 0.05;
  for (const x of [-w / 2 + 0.03, w / 2 - 0.03]) addBox(g, 0x34495e, 0.05, h, d - 0.05, x, h / 2, -0.025);
  const peg = canvasTex('pegboard', 64, 64, (c, cw) => {
    c.fillStyle = '#8f979f'; c.fillRect(0, 0, cw, cw);
    c.fillStyle = '#3d444b';
    for (let i = 8; i < cw; i += 16) for (let j = 8; j < cw; j += 16) { c.beginPath(); c.arc(i, j, 2.4, 0, 7); c.fill(); }
  }, { repeat: true });
  texPlane(g, texMat('pegboard', peg), w - 0.1, h - 0.25, 0, 0.2 + (h - 0.25) / 2, zb, { ru: (w - 0.1) / 0.25, rv: (h - 0.25) / 0.25 });
  addBox(g, 0x34495e, w - 0.06, 0.03, d - 0.08, 0, 1.72, -0.02); // augšējais plaukts
  addBox(g, 0x34495e, w - 0.06, 0.03, d - 0.08, 0, 0.35, -0.02); // apakšējais plaukts
  // kārtridži (kopīgs cilindrs) un smērvielas spainis apakšā
  for (let i = 0; i < 10; i++) addCyl(g, i % 2 ? 0xc0392b : 0xd35400, 0.028, 0.3, -w / 2 + 0.2 + i * 0.06, 1.89, zb + 0.12, 'y');
  addCyl(g, 0x1f5fa8, 0.16, 0.36, -w / 2 + 0.35, 0.55, 0, 'y');
  addCyl(g, 0x123c6b, 0.165, 0.04, -w / 2 + 0.35, 0.74, 0, 'y');
  addCyl(g, 0x1f5fa8, 0.16, 0.36, w / 2 - 0.35, 0.55, 0, 'y');
  addCyl(g, 0x123c6b, 0.165, 0.04, w / 2 - 0.35, 0.74, 0, 'y');
  // āķi (4) – pistoles karājas priekšā (PICKABLES)
  for (const u of [-0.75, -0.25, 0.25, 0.75]) {
    addBox(g, DARK, 0.02, 0.02, 0.2, u, 1.5, zb + 0.1);
    addBox(g, DARK, 0.02, 0.05, 0.02, u, 1.52, zb + 0.2);
    fixedLabel(g, [e.label || 'ASG33'], { width: 0.2, aspect: 3, color: '#1b1b1b', bg: '#f2c230' }, u, 1.62, zb + 0.006);
  }
  fixedLabel(g, [`${e.label || 'ASG33'} GREASE GUNS`], { width: w - 0.3, aspect: 9, color: '#ffffff', bg: '#c0392b' }, 0, h - 0.07, zb + 0.01);
}
/** Plaukts trauciņiem: 2 plaukti (y 0,38 / 0,79), uzraksts. Trauciņi – PICKABLES. */
function dripTrayRack(g, e) {
  const { w, d, h } = e;
  for (const x of [-w / 2 + 0.025, w / 2 - 0.025]) for (const z of [-d / 2 + 0.025, d / 2 - 0.025]) addBox(g, GALV, 0.04, h, 0.04, x, h / 2, z);
  for (const y of [0.05, 0.38, 0.79]) addBox(g, 0x7f8c8d, w - 0.02, 0.025, d - 0.02, 0, y, 0);
  addBox(g, GALV, w, 0.04, 0.04, 0, h - 0.02, -d / 2 + 0.025);
  if (e.labelKey) i18nLabel(g, e.labelKey, w - 0.15, 5, 0, h - 0.1, d / 2 + 0.005, { bg: '#1b1b1b', color: '#f2c230' });
}
/** Konteiners „Fuel/Oil Disposal”: tērauda tvertne ar piltuvi un sietu, brīdinājuma zīme, liels uzraksts priekšā un augšā. */
function oilDisposal(g, e) {
  const { w, d, h } = e;
  addBox(g, 0x2c3e50, w, h - 0.12, d, 0, 0.12 + (h - 0.12) / 2, 0);
  for (const x of [-w / 2 + 0.12, w / 2 - 0.12]) addBox(g, BLACK, 0.1, 0.12, d - 0.1, x, 0.06, 0); // dakšu kājas
  addBox(g, 0x1f2d3a, w + 0.02, 0.04, d + 0.02, 0, h - 0.02, 0); // apmale
  addCyl(g, BLACK, 0.28, 0.1, -0.2, h + 0.04, 0, 'y'); // piltuve
  addCyl(g, 0x3a3a3a, 0.24, 0.012, -0.2, h + 0.095, 0, 'y'); // siets
  addCyl(g, 0xc0392b, 0.08, 0.08, 0.4, h + 0.02, 0.15, 'y'); // vāciņš
  for (const z of [-d / 2, d / 2]) addBox(g, 0xf2c230, w + 0.004, 0.05, 0.01, 0, h * 0.18, z); // josla
  const front = fixedLabel(g, ['Fuel/Oil Disposal'], { width: w - 0.12, aspect: 4.4, color: '#ffffff', bg: '#b03a2e' }, 0, h * 0.58, d / 2 + 0.006);
  front.name = 'oil-disposal-label';
  const top = fixedLabel(g, ['Fuel/Oil Disposal'], { width: 0.6, aspect: 4.4, color: '#ffffff', bg: '#b03a2e' }, 0.33, h + 0.005, -0.2);
  top.rotation.x = -Math.PI / 2;
  // brīdinājuma rombs (uzliesmojošs)
  const tri = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), mat(0xd35400));
  tri.rotation.z = Math.PI / 4;
  tri.position.set(w / 2 - 0.2, h * 0.3, d / 2 + 0.007);
  g.add(tri);
  g.userData.text = 'Fuel/Oil Disposal';
}

// ------------------------------------------------------------------------------------------ paņemamie priekšmeti
const pickTemplates = {};
/** Smērvielas pistole (sviras tips): stobrs vertikāli, galva ar sviru, šļūtene ar uzgali; uzlīme ASG33. Izcelsme – āķis. */
function greaseGunTemplate(label = 'ASG33') {
  const g = new THREE.Group();
  addCyl(g, 0xc0392b, 0.042, 0.36, 0, -0.3, 0, 'y'); // stobrs
  addCyl(g, DARK, 0.046, 0.03, 0, -0.49, 0, 'y'); // dibens
  addCyl(g, STEEL, 0.03, 0.06, 0, -0.52, 0, 'y'); // virzuļa rokturis
  addBox(g, DARK, 0.1, 0.07, 0.09, 0, -0.08, 0); // galva
  const lever = addBox(g, STEEL, 0.025, 0.025, 0.28, 0, -0.06, 0.15); // svira
  lever.rotation.x = 0.25;
  addBeam(g, BLACK, [0, -0.06, -0.04], [0, -0.22, -0.16], 0.022); // šļūtene
  addBeam(g, BLACK, [0, -0.22, -0.16], [0, -0.42, -0.1], 0.022);
  addCyl(g, BRASS, 0.016, 0.05, 0, -0.45, -0.1, 'y'); // uzgalis
  addBox(g, DARK, 0.02, 0.06, 0.02, 0, -0.01, 0); // cilpa āķim
  const tag = fixedLabel(g, [label], { width: 0.11, aspect: 2.2, color: '#1b1b1b', bg: '#f2c230' }, 0, -0.3, 0.044);
  tag.name = 'asg33-label';
  const back = tag.clone();
  back.position.z = -0.044;
  back.rotation.y = Math.PI;
  g.add(back);
  return g;
}
/** Melns šķidrumu savākšanas trauciņš (0,55 × 0,4 × 0,07 m) ar slīpām malām. Izcelsme – dibena centrs. */
function dripTrayTemplate() {
  const g = new THREE.Group();
  const W = 0.55; const D = 0.4; const H = 0.07;
  addBox(g, BLACK, W - 0.04, 0.008, D - 0.04, 0, 0.004, 0);
  for (const s of [-1, 1]) {
    addBox(g, BLACK, W, H, 0.012, 0, H / 2, s * (D / 2 - 0.006)).rotation.x = s * 0.25;
    addBox(g, BLACK, 0.012, H, D, s * (W / 2 - 0.006), H / 2, 0).rotation.z = -s * 0.25;
  }
  addBox(g, 0x2a2a2a, 0.1, 0.01, 0.03, 0, H, D / 2 + 0.01); // rokturis
  return g;
}
/** Paņemamā priekšmeta modelis (kopīgas ģeometrijas un materiāli – katram veidam viens paraugs, kopijas to koplieto). */
export function createPickable(p) {
  const key = `${p.kind}|${p.label || ''}`;
  if (!pickTemplates[key]) pickTemplates[key] = p.kind === 'greaseGun' ? greaseGunTemplate(p.label) : dripTrayTemplate();
  const g = pickTemplates[key].clone();
  g.name = `pick-${p.id}`;
  g.userData.pickable = p.id;
  g.userData.noBatch = true;
  return g;
}
/** Kā priekšmetu tur rokā (lokāli pret hero.handAnchor). */
export const PICK_HOLD = {
  greaseGun: { pos: [0, 0.12, 0.05], rot: [0.2, 0, 0] },
  dripTray: { pos: [0, -0.2, 0.08], rot: [0, 0, 0] },
};

// ------------------------------------------------------------------------------------------ drošība
function floorSquare(g, kind, size, x, z) {
  const tex = canvasTex(`floor-${kind}`, 128, 128, (c, s) => {
    c.fillStyle = '#1e8449'; c.fillRect(0, 0, s, s);
    c.strokeStyle = '#ffffff'; c.lineWidth = 6; c.strokeRect(6, 6, s - 12, s - 12);
    c.fillStyle = '#ffffff';
    if (kind === 'shower') {
      c.fillRect(60, 20, 8, 40); c.fillRect(40, 20, 28, 8); // caurule
      c.beginPath(); c.arc(42, 36, 14, Math.PI, 0); c.fill(); // galva
      for (let i = 0; i < 5; i++) c.fillRect(30 + i * 6, 54 + (i % 2) * 6, 3, 10); // lāses
      c.beginPath(); c.arc(42, 84, 9, 0, 7); c.fill(); c.fillRect(34, 94, 16, 26); // cilvēks
    } else {
      c.fillRect(52, 24, 24, 80); c.fillRect(24, 52, 80, 24);
    }
  });
  const m = texPlane(g, texMat(`floor-${kind}`, tex), size, size, x, 0.016, z, { rotX: -Math.PI / 2 });
  m.material = new THREE.MeshBasicMaterial({ map: tex, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  return m;
}
const SHOWER_PIPE = 0xf2c230;
/** Avārijas duša ar acu skalotni: pamatne, dzeltena caurule, dušas galva ar sviru virs galvas, acu skalotne 1 m augstumā. */
function emergencyShower(g, e) {
  addCyl(g, DARK, 0.16, 0.04, -0.15, 0.02, -0.15, 'y');
  addCyl(g, SHOWER_PIPE, 0.035, 2.3, -0.15, 1.17, -0.15, 'y');
  addBeam(g, SHOWER_PIPE, [-0.15, 2.3, -0.15], [0.12, 2.3, 0.12], 0.06);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.06, 0.12, 20, 1, true), mat(0x1e8449, { side: THREE.DoubleSide }));
  head.position.set(0.12, 2.22, 0.12);
  g.add(head);
  addBeam(g, STEEL, [0.0, 2.28, 0.0], [0.0, 1.75, 0.0], 0.015); // vilkšanas stienis
  addBox(g, 0x1e8449, 0.16, 0.025, 0.025, 0, 1.75, 0); // trīsstūra rokturis (vienkāršots)
  addBeam(g, SHOWER_PIPE, [-0.15, 0.95, -0.15], [0.1, 0.95, 0.1], 0.04); // acu skalotne
  addCyl(g, 0x1e8449, 0.14, 0.07, 0.12, 0.99, 0.12, 'y');
  addCyl(g, 0xf4f6f6, 0.11, 0.02, 0.12, 1.03, 0.12, 'y');
  addBox(g, 0x1e8449, 0.16, 0.12, 0.02, 0.12, 0.88, 0.25); // nospiešanas plāksne
  i18nLabel(g, e.labelKey || 'world.emergencyShower', 0.55, 2.4, -0.33, 1.95, 0.03, { bg: '#1e8449', rotY: Math.PI / 2 });
  floorSquare(g, 'shower', 0.68, 0, 0);
}
/** Pirmās palīdzības stacija: balts skapis ar zaļu krustu, acu skalošanas pudeles, defibrilators, nestuves, zīme. */
function firstAidStation(g, e) {
  const { w, d, h } = e;
  const zb = -d / 2;
  addBox(g, 0xeef2f3, w, 1.6, 0.04, 0, 0.5 + 0.8, zb + 0.02); // aizmugures panelis
  addBox(g, 0xffffff, 0.7, 0.62, 0.26, -0.2, 1.55, zb + 0.15); // skapis
  addBox(g, 0x1e8449, 0.24, 0.07, 0.01, -0.2, 1.55, zb + 0.285);
  addBox(g, 0x1e8449, 0.07, 0.24, 0.01, -0.2, 1.55, zb + 0.285);
  addBox(g, 0x1e8449, 0.3, 0.4, 0.14, 0.38, 1.6, zb + 0.09); // defibrilatora kaste
  addBox(g, 0xf2c230, 0.18, 0.22, 0.01, 0.38, 1.6, zb + 0.165);
  for (const x of [0.28, 0.42]) addCyl(g, 0x5dade2, 0.045, 0.22, x, 1.08, zb + 0.08, 'y'); // acu skalošanas pudeles
  addBox(g, 0x1e8449, 0.36, 0.04, 0.12, 0.35, 0.95, zb + 0.08);
  addBox(g, 0xe67e22, 0.12, 1.15, 0.12, -w / 2 + 0.1, 0.65, zb + 0.08); // nestuves (salocītas)
  addBox(g, 0xbdc3c7, 0.5, 0.4, 0.35, 0.05, 0.2, 0); // apakšējā kaste (segas)
  i18nLabel(g, e.labelKey || 'world.firstAidStation', w - 0.1, 4.8, 0, h - 0.12, zb + 0.045, { bg: '#1e8449' });
  floorSquare(g, 'firstAid', 1.0, 0, d / 2 + 0.5);
}
/** Ūdens šļūtenes rullis pie kolonnas (e.column – kolonnas centrs pasaulē): skava ap kolonnu, plecs, rullis ar šļūteni. */
function overheadHoseReel(g, e) {
  const a = ((e.rot || 0) * Math.PI) / 180;
  const c = Math.round(Math.cos(a));
  const s = Math.round(Math.sin(a));
  const dx = e.column.x - e.x;
  const dz = e.column.z - e.z;
  const cu = dx * c - dz * s; // kolonnas centrs lokāli
  const cv = dx * s + dz * c;
  const hs = e.column.size / 2 + 0.02;
  const y = 2.5;
  for (const yy of [y - 0.12, y + 0.12]) {
    addBox(g, STEEL, hs * 2 + 0.04, 0.05, 0.02, cu, yy, cv - hs);
    addBox(g, STEEL, hs * 2 + 0.04, 0.05, 0.02, cu, yy, cv + hs);
    addBox(g, STEEL, 0.02, 0.05, hs * 2 + 0.04, cu - hs, yy, cv);
    addBox(g, STEEL, 0.02, 0.05, hs * 2 + 0.04, cu + hs, yy, cv);
  }
  addBeam(g, STEEL, [cu, y, cv + hs], [0, y, -0.05], 0.05); // plecs līdz rullim
  // rullis: ass gar z (disks paralēli kolonnas skaldnei), divi diski, bungas ar šļūtenes vijumiem
  addCyl(g, DARK, 0.03, 0.34, 0, y, 0, 'z');
  for (const z of [-0.15, 0.15]) addCyl(g, 0xc0392b, 0.28, 0.015, 0, y, z, 'z');
  const coil = new THREE.TorusGeometry(0.19, 0.022, 8, 28);
  for (let i = 0; i < 5; i++) {
    const t = new THREE.Mesh(coil, mat(0x2e8b57));
    t.position.set(0, y, -0.11 + i * 0.055);
    g.add(t);
  }
  addBeam(g, 0x2e8b57, [0, y - 0.21, 0.13], [0.1, y - 0.3, 0.2], 0.04); // šļūtenes gals
  addCyl(g, BRASS, 0.025, 0.12, 0.13, y - 0.33, 0.22, 'y'); // uzgalis (apakšmala ≥ 2,15 m)
  if (e.labelKey) i18nLabel(g, e.labelKey, 0.4, 3.2, 0, y + 0.38, 0.0, { bg: '#2471a3' });
}

// ------------------------------------------------------------------------------------------ biroji
/** Ādas biroja krēsls ar augstu atzveltni (lokāli skatās uz +z). */
function execChair(parent, x, z, yaw) {
  const c = new THREE.Group();
  c.position.set(x, 0, z);
  c.rotation.y = yaw;
  addCyl(c, DARK, 0.3, 0.05, 0, 0.05, 0, 'y');
  addCyl(c, 0x636e72, 0.035, 0.38, 0, 0.27, 0, 'y');
  addBox(c, LEATHER, 0.56, 0.12, 0.52, 0, 0.5, 0);
  addBox(c, LEATHER, 0.56, 0.78, 0.12, 0, 0.95, -0.26);
  for (const s of [-1, 1]) addBox(c, LEATHER, 0.08, 0.06, 0.4, s * 0.3, 0.68, -0.02);
  parent.add(c);
}
/** v23: vadītāja galda ekrāns – e-pasts (kopīgā tekstūra ar biroju datoriem). */
const bossScreenMat = new Map();
function bossScreen(g, x, y, z) {
  if (!bossScreenMat.has('m')) bossScreenMat.set('m', new THREE.MeshBasicMaterial({ map: screenTexV23('email') }));
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.32), bossScreenMat.get('m'));
  m.position.set(x, y, z);
  m.name = 'screen-email';
  m.userData.noBatch = true;
  m.userData.screen = 'email';
  g.add(m);
}
/** Vadītāja galds: masīvs riekstkoks, ādas ieliktnis, priekšējais panelis, zaļa galda lampa, monitors, krēsls (+v). */
function executiveDesk(g, e) {
  const { w, d } = e;
  const td = 0.95;
  const zb = -d / 2;
  const zc = zb + td / 2;
  addBox(g, WALNUT, w, 0.06, td, 0, 0.75, zc);
  addBox(g, 0x1f4d3a, w - 0.4, 0.005, td - 0.3, 0, 0.783, zc + 0.05); // ādas ieliktnis
  for (const s of [-1, 1]) addBox(g, WALNUT_DARK, 0.5, 0.72, td - 0.06, s * (w / 2 - 0.27), 0.36, zc); // atvilktņu bloki
  addBox(g, WALNUT_DARK, w - 1.0, 0.55, 0.04, 0, 0.45, zb + 0.04); // priekšējais (apmeklētāju pusē, −v) panelis
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) addBox(g, BRASS, 0.12, 0.02, 0.02, s * (w / 2 - 0.27), 0.18 + i * 0.22, zc + td / 2 + 0.005);
  addBox(g, 0x1e272e, 0.6, 0.36, 0.03, 0.35, 1.02, zb + 0.22); // monitors
  bossScreen(g, 0.35, 1.02, zb + 0.237); // v23: e-pasts (bija vienkāršs zils ekrāns)
  addBox(g, 0x2d3436, 0.05, 0.16, 0.05, 0.35, 0.86, zb + 0.2);
  // banku lampa
  addCyl(g, BRASS, 0.08, 0.02, -0.75, 0.79, zb + 0.3, 'y');
  addCyl(g, BRASS, 0.012, 0.3, -0.75, 0.94, zb + 0.3, 'y');
  addBox(g, 0x1e6b3a, 0.36, 0.08, 0.14, -0.75, 1.1, zb + 0.36, { emissive: 0x0a2a14 });
  addBox(g, 0xffffff, 0.3, 0.01, 0.22, -0.2, 0.79, zc + 0.05); // dokumenti
  addCyl(g, 0x2c3e50, 0.04, 0.12, 0.85, 0.84, zc - 0.1, 'y'); // pildspalvu turētājs
  addBox(g, BRASS, 0.32, 0.07, 0.04, 0, 0.82, zb + 0.08); // vārda plāksnīte
  execChair(g, 0, zb + td + 0.3, Math.PI);
  if (e.seated) {
    const p = new Humanoid(e.seated);
    p.root.name = e.npc ? `npc-${e.npc.id}` : 'seated-boss';
    p.root.userData.npc = e.npc ? { ...e.npc, desk: e.id } : null;
    p.sit(0.52);
    p.root.position.set(0, 0, zb + td + 0.25);
    p.root.rotation.y = Math.PI;
    g.add(p.root);
  }
}
/** Grāmatu muguriņu tekstūra (viena kopīga). */
function spinesTex() {
  return canvasTex('book-spines', 256, 64, (c, w, h) => {
    const r = rng(77);
    const cols = ['#7b241c', '#1a5276', '#145a32', '#6e2c00', '#4a235a', '#b7950b', '#2c3e50', '#a04000', '#d5d8dc'];
    let x = 0;
    c.fillStyle = '#2b1d12'; c.fillRect(0, 0, w, h);
    while (x < w) {
      const bw = 5 + Math.floor(r() * 9);
      const bh = h * (0.7 + r() * 0.3);
      c.fillStyle = cols[Math.floor(r() * cols.length)];
      c.fillRect(x, h - bh, bw - 1, bh);
      c.fillStyle = 'rgba(255,215,120,0.6)';
      c.fillRect(x + 1, h - bh + 6, bw - 3, 2);
      x += bw;
    }
  }, { repeat: true });
}
/** Grāmatu plaukts (w – jebkurš garums): korpuss, 5 plaukti, grāmatas (muguriņu tekstūra), daži dekoratīvi priekšmeti. */
function bookcase(g, e) {
  const { w, d, h } = e;
  addBox(g, WALNUT, w, h, 0.03, 0, h / 2, -d / 2 + 0.015);
  const n = Math.max(1, Math.round(w / 1.0));
  for (let i = 0; i <= n; i++) addBox(g, WALNUT, 0.04, h, d, -w / 2 + 0.02 + ((w - 0.04) * i) / n, h / 2, 0);
  const shelves = [0.06, 0.48, 0.9, 1.32, 1.74, h - 0.03];
  for (const y of shelves) addBox(g, WALNUT, w, 0.03, d, 0, y, 0);
  const bm = texMat('book-spines', spinesTex());
  for (let k = 0; k < shelves.length - 1; k++) {
    const y0 = shelves[k] + 0.015;
    const bh = shelves[k + 1] - y0 - 0.06;
    addBox(g, 0x3a2618, w - 0.08, bh, d - 0.12, 0, y0 + bh / 2, -0.02);
    texPlane(g, bm, w - 0.08, bh, 0, y0 + bh / 2, d / 2 - 0.05, { ru: (w - 0.08) / 0.9 }); // priekšā tumšajai kastei (z 0,12)
  }
  const r = rng(hashString(e.id));
  for (let i = 0; i < Math.round(w); i++) {
    const x = -w / 2 + 0.4 + r() * (w - 0.8);
    const k = 1 + Math.floor(r() * 3);
    addBox(g, r() > 0.5 ? BRASS : 0xd5d8dc, 0.1, 0.16, 0.1, x, shelves[k] + 0.095, d / 2 - 0.06); // trofejas / vāzes
  }
}
/** Lāčāda: plakana silueta forma (ķermenis, 4 ķepas) + 3D galva ar purnu un ausīm (+z). */
let bearShape = null;
function bearRug(g, e) {
  if (!bearShape) {
    const s = new THREE.Shape();
    const P = [[0, -1.2], [0.35, -1.12], [0.42, -0.95], [0.85, -1.15], [0.95, -0.95], [0.55, -0.6], [0.6, 0.2], [0.95, 0.45], [0.9, 0.65],
      [0.5, 0.55], [0.3, 0.85], [0.2, 1.0]];
    const full = [...P, ...P.slice().reverse().map(([x, z]) => [-x, z])];
    s.moveTo(full[0][0], full[0][1]);
    for (const [x, z] of full.slice(1)) s.lineTo(x, z);
    const geo = new THREE.ShapeGeometry(s, 4);
    geo.rotateX(Math.PI / 2);
    bearShape = geo;
  }
  const m = new THREE.Mesh(bearShape, mat(0x4a2f1c, { side: THREE.DoubleSide }));
  m.scale.set(e.w / 1.9, 1, e.d / 2.5);
  // v21: pacelta (agrāk 0,012 – vietām iegrima linolejā / mirgoja)
  m.position.y = 0.03;
  m.renderOrder = 1;
  g.add(m);
  const inner = new THREE.Mesh(bearShape, mat(0x6b4a30, { side: THREE.DoubleSide }));
  inner.scale.set((e.w / 1.9) * 0.7, 1, (e.d / 2.5) * 0.72);
  inner.position.y = 0.036;
  g.add(inner);
  const head = new THREE.Group();
  head.position.set(0, 0.025, (e.d / 2.5) * 1.08);
  const sk = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), mat(0x4a2f1c));
  sk.scale.set(1, 0.6, 1.1);
  sk.position.y = 0.11;
  head.add(sk);
  addBox(head, 0x3a2414, 0.14, 0.1, 0.18, 0, 0.08, 0.2); // purns
  addBox(head, BLACK, 0.06, 0.04, 0.03, 0, 0.11, 0.3); // deguns
  for (const s of [-1, 1]) {
    addCyl(head, 0x3a2414, 0.05, 0.03, s * 0.13, 0.2, -0.05, 'z');
    addBox(head, 0xf4f4f0, 0.02, 0.04, 0.02, s * 0.04, 0.03, 0.27); // ilkņi
    addBox(head, BLACK, 0.03, 0.02, 0.02, s * 0.08, 0.18, 0.14); // acis
  }
  g.add(head);
}
/** Paklājs ar ornamentālu apmali (kopīga tekstūra). */
function rug(g, e) {
  const tex = canvasTex('rug-persian', 256, 192, (c, w, h) => {
    c.fillStyle = '#7b1e1e'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#d4ac6e'; c.lineWidth = 10; c.strokeRect(10, 10, w - 20, h - 20);
    c.strokeStyle = '#1f3a5f'; c.lineWidth = 6; c.strokeRect(26, 26, w - 52, h - 52);
    c.fillStyle = '#d4ac6e';
    c.beginPath(); c.moveTo(w / 2, 50); c.lineTo(w - 70, h / 2); c.lineTo(w / 2, h - 50); c.lineTo(70, h / 2); c.closePath(); c.fill();
    c.fillStyle = '#1f3a5f';
    c.beginPath(); c.moveTo(w / 2, 72); c.lineTo(w - 100, h / 2); c.lineTo(w / 2, h - 72); c.lineTo(100, h / 2); c.closePath(); c.fill();
  });
  const m = texPlane(g, texMat('rug-persian', tex), e.w, e.d, 0, 0.011, 0, { rotX: -Math.PI / 2 });
  m.material = new THREE.MeshLambertMaterial({ map: tex, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
}
/** Vienkāršs krēsls (lokāli skatās uz +z). */
function sideChair(parent, x, z, yaw, color = WALNUT) {
  const c = new THREE.Group();
  c.position.set(x, 0, z);
  c.rotation.y = yaw;
  addBox(c, color, 0.44, 0.05, 0.42, 0, 0.46, 0);
  addBox(c, LEATHER, 0.4, 0.04, 0.38, 0, 0.5, 0);
  for (const dx of [-0.19, 0.19]) for (const dz of [-0.18, 0.18]) addBox(c, color, 0.04, 0.46, 0.04, dx, 0.23, dz);
  addBox(c, color, 0.44, 0.45, 0.04, 0, 0.72, -0.2);
  parent.add(c);
}
/** Neliels apaļš galdiņš ar šaha dēli un figūrām, divi krēsli sānos (±x). */
function chessTable(g, e) {
  addCyl(g, WALNUT_DARK, 0.25, 0.04, 0, 0.02, 0, 'y');
  addCyl(g, WALNUT_DARK, 0.04, 0.66, 0, 0.35, 0, 'y');
  addCyl(g, WALNUT, 0.42, 0.04, 0, 0.7, 0, 'y');
  const tex = canvasTex('chessboard', 128, 128, (c, s) => {
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { c.fillStyle = (i + j) % 2 ? '#3b2412' : '#e9d8b4'; c.fillRect(i * 16, j * 16, 16, 16); }
  });
  texPlane(g, texMat('chessboard', tex), 0.4, 0.4, 0, 0.723, 0, { rotX: -Math.PI / 2 });
  const r = rng(5);
  for (let i = 0; i < 12; i++) {
    const white = i < 6;
    const px = -0.175 + Math.floor(r() * 8) * 0.05;
    const pz = (white ? 0.125 : -0.125) + (r() - 0.5) * 0.1;
    addCyl(g, white ? 0xf4f1ea : 0x1b1b1b, 0.012, 0.035 + (i % 3) * 0.015, px, 0.745 + (i % 3) * 0.008, pz, 'y');
  }
  sideChair(g, -0.68, 0, Math.PI / 2);
  sideChair(g, 0.68, 0, -Math.PI / 2);
}
/** Kafijas stūrītis: skapītis ar darba virsmu, espresso automāts, dzirnaviņas, tējkanna, krūzes, plaukts, ledusskapis. */
function coffeeCorner(g, e) {
  const { w, d, h } = e;
  addBox(g, 0xecf0f1, w, 0.86, d, 0, 0.43, 0);
  addBox(g, 0x5d4037, w + 0.02, 0.04, d + 0.02, 0, 0.88, 0);
  addBox(g, 0xdfe6e9, 0.58, 0.8, 0.01, w / 2 - 0.32, 0.43, d / 2 + 0.005); // ledusskapja durvis
  addBox(g, STEEL, 0.02, 0.3, 0.03, w / 2 - 0.08, 0.55, d / 2 + 0.02);
  for (const x of [-0.6, -0.15]) addBox(g, 0xb2bec3, 0.4, 0.75, 0.01, x, 0.43, d / 2 + 0.005);
  // espresso automāts
  addBox(g, 0x2d3436, 0.5, 0.45, 0.42, -0.45, 1.125, -0.05);
  addBox(g, 0xc8d6e5, 0.46, 0.06, 0.38, -0.45, 1.38, -0.05);
  addBox(g, 0x111111, 0.24, 0.16, 0.02, -0.45, 1.05, 0.165);
  addBox(g, 0x7ed6df, 0.12, 0.05, 0.01, -0.45, 1.27, 0.165, { emissive: 0x1c5a60 });
  addCyl(g, 0x4e342e, 0.08, 0.3, -0.05, 1.05, -0.1, 'y'); // dzirnaviņas
  addCyl(g, 0xb2bec3, 0.07, 0.2, 0.3, 1.0, -0.1, 'y'); // tējkanna
  const r = rng(11);
  for (let i = 0; i < 6; i++) addCyl(g, [0xffffff, 0xc0392b, 0x2980b9, 0xf1c40f][i % 4], 0.04, 0.09, 0.15 + (i % 3) * 0.1, 0.945, 0.1 + Math.floor(i / 3) * 0.1 + r() * 0.01, 'y');
  addBox(g, 0x5d4037, w - 0.2, 0.03, 0.25, 0, 1.65, -d / 2 + 0.13); // plaukts
  for (let i = 0; i < 4; i++) addCyl(g, [0x8d6e63, 0xd7ccc8, 0x6d4c41, 0xbcaaa4][i], 0.06, 0.16, -0.6 + i * 0.3, 1.745, -d / 2 + 0.13, 'y');
  const lab = makeI18nText([{ key: 'world.coffee' }], { width: 0.6, aspect: 4, color: '#ffffff', bg: '#3d2b1f' });
  lab.position.set(0, h - 0.08, -d / 2 + 0.02);
  g.add(lab);
}
/** Stikla vitrīna: koka rāmis, stikla durvis, 3 plaukti; viskija pudele, karafe, glāzes. */
function glassCabinet(g, e) {
  const { w, d, h } = e;
  addBox(g, WALNUT_DARK, w, 0.12, d, 0, 0.06, 0);
  addBox(g, WALNUT_DARK, w, 0.06, d, 0, h - 0.03, 0);
  addBox(g, WALNUT_DARK, w, h, 0.02, 0, h / 2, -d / 2 + 0.01);
  for (const s of [-1, 1]) addBox(g, WALNUT_DARK, 0.04, h, d, s * (w / 2 - 0.02), h / 2, 0);
  for (const y of [0.6, 1.1, 1.55]) addBox(g, 0xd6eaf8, w - 0.08, 0.012, d - 0.04, 0, y, 0, { transparent: true, opacity: 0.5 });
  // viskija pudele (dzintara šķidrums, kakls, etiķete, korķis)
  const bx = -0.2;
  addBox(g, 0xb9770e, 0.1, 0.22, 0.1, bx, 1.23, 0, { transparent: true, opacity: 0.85 });
  addCyl(g, 0x9c640c, 0.022, 0.08, bx, 1.38, 0, 'y');
  addCyl(g, 0x5d4037, 0.025, 0.03, bx, 1.435, 0, 'y');
  addBox(g, 0xf5ecd7, 0.085, 0.08, 0.005, bx, 1.22, 0.051);
  const tag = fixedLabel(g, ['WHISKY', '18 YO'], { width: 0.08, aspect: 1.1, color: '#4a2c0c', bg: '#f5ecd7', font: 'bold' }, bx, 1.22, 0.054);
  tag.name = 'whisky-label';
  addCyl(g, 0xd6eaf8, 0.07, 0.2, 0.15, 1.21, 0, 'y', { transparent: true, opacity: 0.5 }); // karafe
  for (const x of [0.0, 0.32]) addCyl(g, 0xd6eaf8, 0.035, 0.08, x, 0.65, 0.05, 'y', { transparent: true, opacity: 0.55 });
  const door = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.08, h - 0.2), glassMat());
  door.position.set(0, h / 2 + 0.03, d / 2);
  g.add(door);
  addBox(g, BRASS, 0.02, 0.12, 0.03, w / 2 - 0.1, 1.0, d / 2 + 0.015);
  g.userData.whisky = true;
}
/** Ādas dīvāns (priekša +z). */
function sofa(g, e) {
  const { w, d } = e;
  addBox(g, LEATHER, w, 0.3, d, 0, 0.2, 0);
  for (const s of [-0.5, 0.5]) addBox(g, 0x4a2c1d, w / 2 - 0.2, 0.14, d - 0.25, s * (w / 2 - 0.1), 0.42, 0.08);
  addBox(g, LEATHER, w, 0.5, 0.22, 0, 0.6, -d / 2 + 0.11);
  for (const s of [-1, 1]) addBox(g, LEATHER, 0.16, 0.32, d, s * (w / 2 - 0.08), 0.5, 0);
  for (const s of [-1, 1]) for (const z of [-1, 1]) addBox(g, BLACK, 0.05, 0.06, 0.05, s * (w / 2 - 0.1), 0.03, z * (d / 2 - 0.1));
}
/** Žurnālgaldiņš ar stikla virsmu un žurnāliem. */
function coffeeTable(g, e) {
  const { w, d, h } = e;
  for (const s of [-1, 1]) for (const z of [-1, 1]) addBox(g, WALNUT_DARK, 0.05, h - 0.03, 0.05, s * (w / 2 - 0.06), (h - 0.03) / 2, z * (d / 2 - 0.06));
  addBox(g, WALNUT_DARK, w, 0.02, d, 0, 0.12, 0);
  addBox(g, 0xd6eaf8, w, 0.02, d, 0, h - 0.01, 0, { transparent: true, opacity: 0.45 });
  addBox(g, 0xc0392b, 0.3, 0.012, 0.22, -0.2, 0.137, 0);
  addBox(g, 0x2980b9, 0.28, 0.012, 0.2, 0.15, 0.137, 0.05);
}
/** Plakāts ar tekstu (e.title, e.lines) – tipogrāfisks, melns ar baltu tekstu un dzeltenu svītru. */
function textPoster(g, e) {
  const { w, h } = e;
  const y0 = e.mountY ?? 1.2;
  const ph = h - y0;
  const key = `poster|${e.title}|${e.lines.join('|')}`;
  const tex = canvasTex(key, 360, Math.round((360 * ph) / w), (c, cw, ch) => {
    c.fillStyle = '#111418'; c.fillRect(0, 0, cw, ch);
    c.fillStyle = '#f2c230'; c.fillRect(30, 70, cw - 60, 8);
    c.fillStyle = '#f2c230'; c.font = 'bold 54px "Segoe UI", Arial, sans-serif'; c.textAlign = 'center';
    c.fillText(e.title || '', cw / 2, 58);
    c.fillStyle = '#ffffff';
    const lines = e.lines || [];
    const size = Math.min(40, (cw * 1.7) / Math.max(...lines.map((l) => l.length), 8));
    c.font = `bold ${size}px "Segoe UI", Arial, sans-serif`;
    lines.forEach((l, i) => c.fillText(l, cw / 2, ch * 0.42 + i * size * 1.35));
    c.fillStyle = '#8a949e'; c.font = '18px "Segoe UI", Arial, sans-serif';
    c.fillText('Quality Assurance · H04', cw / 2, ch - 30);
    c.strokeStyle = '#f2c230'; c.lineWidth = 6; c.strokeRect(10, 10, cw - 20, ch - 20);
  });
  const m = texPlane(g, texMat(key, tex), w, ph, 0, y0 + ph / 2, 0.022);
  m.name = 'poster-text';
  m.userData.text = `${e.title} ${(e.lines || []).join(' ')}`;
  addBox(g, 0x1b1b1b, w + 0.05, ph + 0.05, 0.02, 0, y0 + ph / 2, 0.008);
}
/** Plakātu maketi uz korķa dēļa (vairākas krāsainas maketu lapas ar spraudītēm). */
function mockupBoard(g, e) {
  const { w, h } = e;
  const y0 = e.mountY ?? 0.9;
  const bh = h - y0;
  const tex = canvasTex('mockups', 512, Math.round((512 * bh) / w), (c, cw, ch) => {
    c.fillStyle = '#b8895a'; c.fillRect(0, 0, cw, ch);
    const r = rng(9);
    for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(90,60,30,${r() * 0.3})`; c.fillRect(r() * cw, r() * ch, 2, 2); }
    const sheets = [
      ['#1f3b63', '#f2c230', 'FLY H04'], ['#c0392b', '#ffffff', 'SUMMER'], ['#16a085', '#ffffff', 'NEW ROUTES'],
      ['#f4f1ea', '#1b1b1b', 'MRO 24/7'], ['#8e44ad', '#ffffff', 'BRAND v3'], ['#f39c12', '#1b1b1b', 'OPEN DAY'],
    ];
    sheets.forEach(([bg, fg, t], i) => {
      const x = 20 + (i % 3) * 165;
      const y = 20 + Math.floor(i / 3) * (ch / 2 - 5);
      const sw = 140; const sh = ch / 2 - 40;
      c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x + 4, y + 4, sw, sh);
      c.fillStyle = bg; c.fillRect(x, y, sw, sh);
      c.fillStyle = fg; c.font = 'bold 22px "Segoe UI", Arial'; c.textAlign = 'center'; c.fillText(t, x + sw / 2, y + 40);
      c.fillRect(x + 20, y + sh - 50, sw - 40, 6); c.fillRect(x + 20, y + sh - 36, sw - 60, 4);
      c.beginPath(); c.arc(x + sw / 2, y + sh / 2 + 5, 26, 0, 7); c.globalAlpha = 0.5; c.fill(); c.globalAlpha = 1;
      c.fillStyle = '#e74c3c'; c.beginPath(); c.arc(x + sw / 2, y + 6, 5, 0, 7); c.fill();
    });
  });
  texPlane(g, texMat('mockups', tex), w, bh, 0, y0 + bh / 2, 0.03);
  addBox(g, 0x6e4a2a, w + 0.06, bh + 0.06, 0.03, 0, y0 + bh / 2, 0.012);
}
/** Krāsu paraugu dēlis: krāsu kvadrātu režģis ar kodiem. */
function swatchBoard(g, e) {
  const { w, h } = e;
  const y0 = e.mountY ?? 0.9;
  const bh = h - y0;
  const tex = canvasTex('swatches', 512, Math.round((512 * bh) / w), (c, cw, ch) => {
    c.fillStyle = '#f7f7f5'; c.fillRect(0, 0, cw, ch);
    c.fillStyle = '#222'; c.font = 'bold 26px "Segoe UI", Arial'; c.fillText('COLOUR SWATCHES', 20, 36);
    const cols = 8; const rows = 4;
    const sw = (cw - 40) / cols;
    const sh = (ch - 70) / rows;
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        const hue = (j * 45 + i * 12) % 360;
        c.fillStyle = `hsl(${hue}, ${45 + i * 12}%, ${30 + i * 13}%)`;
        c.fillRect(20 + j * sw + 4, 52 + i * sh + 4, sw - 8, sh - 24);
        c.fillStyle = '#444'; c.font = '11px Arial';
        c.fillText(`C-${String(i * cols + j + 1).padStart(2, '0')}`, 24 + j * sw, 52 + (i + 1) * sh - 6);
      }
    }
  });
  texPlane(g, texMat('swatches', tex), w, bh, 0, y0 + bh / 2, 0.03);
  addBox(g, 0xdfe6e9, w + 0.05, bh + 0.05, 0.025, 0, y0 + bh / 2, 0.012);
}
/** Mārketinga galds: krāsu vēdekļi (izvērsti), brošūru kaudzes, plakātu maketi, klēpjdators. */
function marketingTable(g, e) {
  const { w, d } = e;
  addBox(g, 0xf4f1ea, w, 0.04, d, 0, 0.74, 0);
  for (const s of [-1, 1]) for (const z of [-1, 1]) addBox(g, 0x2d3436, 0.04, 0.72, 0.04, s * (w / 2 - 0.06), 0.36, z * (d / 2 - 0.06));
  // krāsu vēdekļi – plānas krāsainas lapiņas, pagrieztas ap vienu punktu
  for (const [cx, cz, base] of [[-0.75, 0.2, 0], [0.55, -0.25, 1.2]]) {
    for (let i = 0; i < 9; i++) {
      const strip = addBox(g, new THREE.Color().setHSL((i / 9 + base * 0.1) % 1, 0.7, 0.5).getHex(), 0.045, 0.004, 0.24, cx, 0.765 + i * 0.002, cz);
      strip.rotation.y = -0.8 + i * 0.2;
      strip.position.x += Math.sin(strip.rotation.y) * 0.1;
      strip.position.z += Math.cos(strip.rotation.y) * 0.1;
    }
  }
  for (let i = 0; i < 4; i++) addBox(g, [0x1f3b63, 0xc0392b, 0x16a085, 0xf39c12][i], 0.21, 0.04 + i * 0.01, 0.3, -0.2 + i * 0.25, 0.78 + i * 0.005, 0.32); // brošūras
  addBox(g, 0xffffff, 0.6, 0.005, 0.42, 0.1, 0.763, -0.15).rotation.y = 0.15; // plakāta makets
  addBox(g, 0xc0392b, 0.5, 0.006, 0.12, 0.1, 0.766, -0.25).rotation.y = 0.15;
  addBox(g, 0x2d3436, 0.34, 0.015, 0.24, -0.85, 0.77, -0.3); // klēpjdators
  const scr = addBox(g, 0x1e272e, 0.34, 0.22, 0.01, -0.85, 0.88, -0.42);
  scr.rotation.x = -0.25;
  for (const s of [-1, 1]) sideChair(g, s * 0.6, d / 2 + 0.35, Math.PI, 0x2d3436);
  sideChair(g, 0, -d / 2 - 0.35, 0, 0x2d3436);
}
/** Roll-up baneris (2 dizaini – e.variant). */
function rollupBanner(g, e) {
  const { w, h } = e;
  addBox(g, 0xb2bec3, w, 0.08, 0.2, 0, 0.04, 0);
  addCyl(g, STEEL, 0.012, h, 0, h / 2, -0.06, 'y');
  const v = e.variant || 1;
  const tex = canvasTex(`rollup-${v}`, 200, 470, (c, cw, ch) => {
    const grd = c.createLinearGradient(0, 0, 0, ch);
    grd.addColorStop(0, v === 1 ? '#1f3b63' : '#c0392b'); grd.addColorStop(1, v === 1 ? '#2e86c1' : '#f39c12');
    c.fillStyle = grd; c.fillRect(0, 0, cw, ch);
    c.fillStyle = '#ffffff'; c.textAlign = 'center';
    c.font = 'bold 34px "Segoe UI", Arial'; c.fillText(v === 1 ? 'HANGAR' : 'WE FIX', cw / 2, 80);
    c.fillText(v === 1 ? 'H04' : 'PLANES', cw / 2, 122);
    c.beginPath(); c.moveTo(30, 280); c.lineTo(170, 230); c.lineTo(120, 280); c.lineTo(170, 330); c.closePath(); c.fill();
    c.font = '18px "Segoe UI", Arial'; c.fillText('maintenance · repair', cw / 2, ch - 60);
  });
  texPlane(g, texMat(`rollup-${v}`, tex), w - 0.05, h - 0.12, 0, 0.08 + (h - 0.12) / 2, 0.012);
}

// ------------------------------------------------------------------------------------------ Finance
/** Banknošu saišķis (kopīga ģeometrija un materiāls – lieto arī ambient.js skaitītājs). */
export const BUNDLE = { w: 0.16, h: 0.035, d: 0.075 };
let bundleGeo = null;
export function bundleMesh() {
  if (!bundleGeo) bundleGeo = new THREE.BoxGeometry(BUNDLE.w, BUNDLE.h, BUNDLE.d);
  const tex = canvasTex('banknote', 128, 64, (c, cw, ch) => {
    c.fillStyle = '#5e9c6a'; c.fillRect(0, 0, cw, ch);
    c.fillStyle = '#3d6e48'; c.fillRect(6, 6, cw - 12, ch - 12);
    c.fillStyle = '#a9d3a0'; c.beginPath(); c.arc(cw * 0.7, ch / 2, 14, 0, 7); c.fill();
    c.fillStyle = '#e8e2c4'; c.fillRect(cw / 2 - 6, 0, 12, ch); // papīra lente
    c.fillStyle = '#e8f5e9'; c.font = 'bold 18px Arial'; c.fillText('100', 10, 26);
  });
  const m = new THREE.Mesh(bundleGeo, texMat('banknote', tex));
  m.name = 'bundle';
  return m;
}
/** Naudas kaudze uz paletes: koka palete, saišķu ķieģeļi kārtās, daži vaļīgi saišķi augšā. */
function moneyPallet(g, e) {
  const { w, d } = e;
  for (const z of [-d / 2 + 0.06, 0, d / 2 - 0.06]) addBox(g, 0xb08a5a, w, 0.1, 0.1, 0, 0.05, z);
  addBox(g, 0xc8a26a, w, 0.03, d, 0, 0.115, 0);
  const tex = canvasTex('money-brick', 128, 128, (c, s) => {
    c.fillStyle = '#4f8a5b'; c.fillRect(0, 0, s, s);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) {
      c.fillStyle = (i + j) % 2 ? '#5e9c6a' : '#558f61'; c.fillRect(i * 32 + 1, j * 16 + 1, 30, 14);
      c.fillStyle = '#e8e2c4'; c.fillRect(i * 32 + 14, j * 16 + 1, 4, 14);
    }
  }, { repeat: true });
  const bm = texMat('money-brick', tex);
  const layers = 7;
  for (let k = 0; k < layers; k++) {
    const shrink = k > 4 ? 0.2 : 0;
    const b = new THREE.Mesh(UNIT_BRICK(), bm);
    b.scale.set(w - 0.08 - shrink, 0.14, d - 0.08 - shrink * 0.8);
    b.position.set(0, 0.13 + 0.07 + k * 0.14, 0);
    g.add(b);
  }
  const r = rng(3);
  for (let i = 0; i < 8; i++) {
    const m = bundleMesh();
    m.position.set((r() - 0.5) * 0.6, 0.13 + layers * 0.14 + 0.02, (r() - 0.5) * 0.5);
    m.rotation.y = r() * 3;
    g.add(m);
  }
}
let unitBrick = null;
function UNIT_BRICK() {
  if (!unitBrick) unitBrick = new THREE.BoxGeometry(1, 1, 1);
  return unitBrick;
}
/** Skaitīšanas galds: virsma, kājas, banknošu skaitītājs, gumijas; saišķu kaudzes zīmē ambient.js (counter). */
function moneyTable(g, e) {
  const { w, d } = e;
  addBox(g, 0xe5e8e8, w, 0.04, d, 0, 0.76, 0);
  for (const s of [-1, 1]) for (const z of [-1, 1]) addBox(g, 0x2d3436, 0.05, 0.74, 0.05, s * (w / 2 - 0.06), 0.37, z * (d / 2 - 0.06));
  addBox(g, 0x2d3436, 0.3, 0.16, 0.26, 0, 0.86, -0.22); // skaitītājs
  addBox(g, 0x7ed6df, 0.12, 0.04, 0.01, 0, 0.9, -0.089, { emissive: 0x1c5a60 });
  addBox(g, 0xf4f6f6, 0.2, 0.01, 0.28, 0.0, 0.785, 0.22); // reģistra lapa
  // pastāvīgas kaudzes galda malās (lai nauda redzama arī no tālienes)
  for (const [x, n] of [[-0.75, 9], [0.75, 7]]) {
    for (let i = 0; i < n; i++) {
      const m = bundleMesh();
      m.position.set(x + (i % 2) * 0.005, 0.8 + i * BUNDLE.h, 0.28 - (i % 3) * 0.004);
      g.add(m);
    }
  }
}
/** Seifs: tumšs korpuss, ciparripa, rokturis. */
function safe(g, e) {
  const { w, d, h } = e;
  addBox(g, 0x3b4249, w, h, d, 0, h / 2, 0);
  addBox(g, 0x2b3036, w - 0.08, h - 0.08, 0.02, 0, h / 2, d / 2 + 0.01);
  addCyl(g, 0xc9ced4, 0.07, 0.03, -0.1, h * 0.6, d / 2 + 0.03, 'z');
  addBox(g, 0xc9ced4, 0.03, 0.2, 0.04, 0.18, h * 0.55, d / 2 + 0.04);
}

// ------------------------------------------------------------------------------------------ galerija
/** „Employee of the Year”: virsraksta plāksne, 4 ierāmēti portreti (tekstūru iezīmē main.js – NPC portreti), vārdi, gadi. */
function employeeGallery(g, e) {
  const { w } = e;
  const n = e.portraits.length;
  const fw = 0.58; const fh = 0.74;
  const y = 1.55;
  fixedLabel(g, ['EMPLOYEE OF THE YEAR'], { width: 1.9, aspect: 7.5, color: '#f5d77a', bg: '#1b1f2a' }, 0, 2.28, 0.02);
  addBox(g, BRASS, 1.96, 0.3, 0.02, 0, 2.28, 0.008);
  const portraitGeo = new THREE.PlaneGeometry(fw - 0.1, fh - 0.1);
  const slots = [];
  e.portraits.forEach((p, i) => {
    const x = -w / 2 + (w * (i + 0.5)) / n;
    addBox(g, BRASS, fw, fh, 0.04, x, y, 0.02); // rāmis
    addBox(g, 0x5b3a24, fw - 0.05, fh - 0.05, 0.045, x, y, 0.022);
    const m = new THREE.Mesh(portraitGeo, new THREE.MeshBasicMaterial({ color: 0xdddddd }));
    m.position.set(x, y, 0.046);
    m.name = `portrait-${p.npc}`;
    m.userData.portrait = p;
    m.userData.noBatch = true;
    g.add(m);
    slots.push(m);
    const nm = makeI18nText([{ key: `npc.${p.npc}.name` }], { width: 0.5, aspect: 4.5, color: '#1b1b1b', bg: '#e9d8a6' });
    nm.position.set(x, y - fh / 2 - 0.1, 0.03);
    g.add(nm);
    fixedLabel(g, [String(p.year)], { width: 0.22, aspect: 2.6, color: '#f5d77a', bg: '#1b1f2a' }, x, y + fh / 2 + 0.07, 0.03);
  });
  g.userData.portraitSlots = slots;
}

// ------------------------------------------------------------------------------------------ paklājs gaitenī
/** Violets paklājs ar apmali (layout.carpets) – plakne nedaudz virs grīdas. */
export function createCarpet(c, y) {
  const w = c.x[1] - c.x[0];
  const d = c.z[1] - c.z[0];
  const key = `carpet|${c.color}|${c.border}`;
  const col = new THREE.Color(c.color);
  const bcol = new THREE.Color(c.border ?? 0xc9a227);
  const tex = canvasTex(key, 64, 64, (g, s) => {
    g.fillStyle = `#${col.getHexString()}`; g.fillRect(0, 0, s, s);
    const r = rng(21);
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.12})`; g.fillRect(r() * s, r() * s, 1, 1); }
    g.strokeStyle = 'rgba(255,255,255,0.06)'; g.strokeRect(0.5, 0.5, s - 1, s - 1);
  }, { repeat: true });
  const grp = new THREE.Group();
  grp.name = c.id;
  const off = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshLambertMaterial({ map: tex, ...off }));
  const uv = m.geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 0.8, uv.getY(i) * d / 0.8);
  m.rotation.x = -Math.PI / 2;
  m.position.set((c.x[0] + c.x[1]) / 2, y + 0.008, (c.z[0] + c.z[1]) / 2);
  m.name = `${c.id}-carpet`;
  m.userData.carpet = { id: c.id, color: c.color };
  grp.add(m);
  // apmale (4 joslas)
  const bm = new THREE.MeshLambertMaterial({ color: bcol, ...off });
  const bw = 0.07;
  // v19: open – malas bez apmales (kur paklājs turpinās blakus gabalā)
  const open = new Set(c.open || []);
  const edges = [['N', c.x[0], c.x[1], c.z[0], c.z[0] + bw], ['S', c.x[0], c.x[1], c.z[1] - bw, c.z[1]], ['W', c.x[0], c.x[0] + bw, c.z[0], c.z[1]], ['E', c.x[1] - bw, c.x[1], c.z[0], c.z[1]]];
  for (const [, x0, x1, z0, z1] of edges.filter(([sd]) => !open.has(sd))) {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), bm);
    b.rotation.x = -Math.PI / 2;
    b.position.set((x0 + x1) / 2, y + 0.01, (z0 + z1) / 2);
    grp.add(b);
  }
  return grp;
}

export const BUILDERS_V18 = {
  fenceEnclosure, greaseRack, dripTrayRack, oilDisposal, emergencyShower, firstAidStation, overheadHoseReel,
  executiveDesk, bookcase, bearRug, rug, chessTable, coffeeCorner, glassCabinet, sofa, coffeeTable, textPoster,
  mockupBoard, swatchBoard, marketingTable, rollupBanner, moneyTable, moneyPallet, safe, employeeGallery,
};
