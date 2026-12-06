// v28: IT Office – datoru piederumu plaukts (aizstāj zemējuma vadu plauktu IT-RACK). Apakšā – marķētas kastes ar
// saritinātiem vadiem (USB-A, USB-C, HDMI, DisplayPort, Ethernet, Power), augšā – perforēts dēlis ar āķiem, uz katra
// – saritināts tāds pats vads ar spraudni un birku. Virsraksts – tulkojams (world.itCables), kastu birkas – angliski kā
// uz īstām etiķetēm. Lokāli: u = x (gar platumu w), v = z (+v – priekša), y – augstums.
import * as THREE from 'three';
import { addBox, addCyl, makeI18nText } from './common.js';
import { canvasTex, texMat, texPlane } from './propsV18.js';

const FONT = '"Segoe UI", Arial, sans-serif';
const STEEL = 0x8f989f;

/** Vadu veidi: krāsa (vads), spraudņa krāsa / izmērs, kastes krāsa. */
export const IT_CABLES = [
  { id: 'usba', label: 'USB-A', cable: 0x1c1c1c, plug: 0xc9ced3, plugSize: [0.016, 0.03, 0.008], bin: 0x2e86c1 },
  { id: 'usbc', label: 'USB-C', cable: 0xf2f2f2, plug: 0xb0b6bb, plugSize: [0.012, 0.026, 0.006], bin: 0x2e86c1 },
  { id: 'hdmi', label: 'HDMI', cable: 0x111111, plug: 0x2b2b2b, plugSize: [0.024, 0.036, 0.012], bin: 0xe67e22 },
  { id: 'dp', label: 'DisplayPort', cable: 0x262626, plug: 0x8a9399, plugSize: [0.022, 0.036, 0.011], bin: 0xe67e22 },
  { id: 'eth', label: 'Ethernet', cable: 0x2f7fd6, plug: 0xdfe8ee, plugSize: [0.016, 0.03, 0.016], bin: 0x27ae60 },
  { id: 'power', label: 'Power', cable: 0x0d0d0d, plug: 0x1f1f1f, plugSize: [0.036, 0.05, 0.026], bin: 0xc0392b, thick: true },
];

function labelTex(text, bg = '#ffffff', fg = '#111111') {
  return canvasTex(`v28-label-${text}-${bg}`, 256, 80, (c, w, h) => {
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#555'; c.lineWidth = 4; c.strokeRect(2, 2, w - 4, h - 4);
    c.fillStyle = fg;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    const size = Math.min(54, (w * 1.55) / Math.max(4, text.length));
    c.font = `bold ${size}px ${FONT}`;
    c.fillText(text, w / 2, h / 2 + 2);
  });
}

function pegboardTex() {
  return canvasTex('v28-pegboard', 64, 64, (c, w, h) => {
    c.fillStyle = '#d8d2c4'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#6d675c';
    for (const x of [16, 48]) for (const y of [16, 48]) { c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); }
  }, { repeat: true });
}

/** Saritināts vads (2 cilpas) + brīvais gals ar spraudni; grupa centrēta cilpas centrā, cilpa – XY plaknē. */
function coil(c, r = 0.085) {
  const g = new THREE.Group();
  const tube = c.thick ? 0.011 : 0.0075;
  const m = new THREE.MeshLambertMaterial({ color: c.cable });
  for (let i = 0; i < 2; i++) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(r - i * 0.012, tube, 6, 22), m);
    t.position.z = i * tube * 1.6;
    t.rotation.z = i * 0.4;
    g.add(t);
  }
  // brīvais gals nokarājas lejā ar spraudni
  const tail = 0.09;
  addCyl(g, c.cable, tube, tail, r * 0.55, -r - tail / 2 + 0.02, 0.01, 'y');
  const [pw, ph, pd] = c.plugSize;
  addBox(g, c.plug, pw, ph, pd, r * 0.55, -r - tail - ph / 2 + 0.02, 0.01);
  // Ethernet – arī otrs (dzeltenais) gals; Power – kontaktdakša ar diviem tapiņiem
  if (c.id === 'power') for (const s of [-1, 1]) addCyl(g, 0xc9ced3, 0.0035, 0.02, r * 0.55 + s * 0.009, -r - tail - ph - 0.0, 0.01, 'y');
  return g;
}

/** Atvērta plastmasas kaste (priekšā zemāka mala) ar birku un vadu cilpām iekšā. */
function bin(g, c, x, y, z, w, d, h) {
  const b = new THREE.Group();
  b.position.set(x, y, z);
  const col = c.bin;
  addBox(b, col, w, 0.012, d, 0, 0.006, 0); // dibens
  addBox(b, col, w, h, 0.012, 0, h / 2, -d / 2); // aizmugure
  for (const s of [-1, 1]) addBox(b, col, 0.012, h, d, s * (w / 2 - 0.006), h / 2, 0); // sāni
  addBox(b, col, w, h * 0.55, 0.012, 0, h * 0.275, d / 2); // zemā priekšmala
  // birkas turētājs + etiķete
  addBox(b, 0x222222, w * 0.78, 0.07, 0.006, 0, h * 0.3, d / 2 + 0.008);
  texPlane(b, texMat(`v28-label-${c.label}`, labelTex(c.label)), w * 0.74, 0.058, 0, h * 0.3, d / 2 + 0.0125);
  // iekšā – 3 cilpas, nedaudz sagāztas, augšmala redzama virs priekšmalas
  for (let i = 0; i < 3; i++) {
    const k = coil(c, 0.07);
    k.rotation.set(-1.15 + i * 0.12, 0, (i - 1) * 0.25);
    k.position.set((i - 1) * (w / 3.4), 0.075, -d * 0.12 + i * 0.03);
    b.add(k);
  }
  g.add(b);
  return b;
}

function itCableShelf(g, e) {
  const { w, d, h } = e;
  // statnes
  for (const x of [-w / 2 + 0.025, w / 2 - 0.025]) for (const z of [-d / 2 + 0.025, d / 2 - 0.025]) addBox(g, STEEL, 0.04, 1.25, 0.04, x, 0.625, z);
  // plaukti: apakšā – rezerves kastes, divās rindās – marķētās kastes
  const shelves = [0.08, 0.5, 0.92];
  for (const y of shelves) addBox(g, 0xa6aeb4, w, 0.025, d, 0, y, 0);
  addBox(g, 0xa6aeb4, w, 0.025, d, 0, 1.25, 0); // virsma
  const bw = (w - 0.12) / 3;
  IT_CABLES.forEach((c, i) => {
    const row = Math.floor(i / 3);
    const col = i % 3;
    bin(g, c, -w / 2 + 0.06 + bw / 2 + col * bw, shelves[row + 1] + 0.013, 0.02, bw - 0.04, d - 0.1, 0.26);
  });
  // apakšējais plaukts: adapteru kaste un pagarinātāji
  addBox(g, 0xc49a64, 0.5, 0.26, 0.36, -w / 2 + 0.35, 0.093 + 0.13, 0);
  texPlane(g, texMat('v28-label-Adapters', labelTex('Adapters', '#f4ecd8')), 0.34, 0.1, -w / 2 + 0.35, 0.24, 0.181);
  for (let i = 0; i < 2; i++) {
    addBox(g, 0xf2f2f2, 0.42, 0.045, 0.07, 0.25, 0.115 + i * 0.05, 0.05 - i * 0.08); // pagarinātājs
    for (let k = 0; k < 4; k++) addBox(g, 0x2b2b2b, 0.03, 0.006, 0.03, 0.1 + k * 0.09, 0.14 + i * 0.05, 0.05 - i * 0.08);
  }
  addBox(g, 0xc49a64, 0.4, 0.22, 0.34, w / 2 - 0.3, 0.093 + 0.11, 0);
  texPlane(g, texMat('v28-label-Mice & keyboards', labelTex('Mice & keyboards', '#f4ecd8')), 0.36, 0.08, w / 2 - 0.3, 0.22, 0.171);
  // perforētais dēlis ar āķiem (1,3…2,05 m) – katram vadu veidam āķis ar cilpu un birku virs tā
  const pbH = h - 1.33;
  const pb = texPlane(g, texMat('v28-pegboard', pegboardTex()), w, pbH, 0, 1.3 + pbH / 2, -d / 2 + 0.03, { ru: w / 0.05, rv: pbH / 0.05 });
  pb.name = 'it-pegboard';
  addBox(g, 0x6d675c, w, pbH, 0.015, 0, 1.3 + pbH / 2, -d / 2 + 0.02);
  for (const x of [-w / 2 + 0.01, w / 2 - 0.01]) addBox(g, STEEL, 0.03, pbH + 0.04, 0.04, x, 1.3 + pbH / 2, -d / 2 + 0.03);
  const hw = (w - 0.16) / IT_CABLES.length;
  IT_CABLES.forEach((c, i) => {
    const x = -w / 2 + 0.08 + hw / 2 + i * hw;
    const hookY = 1.86;
    addCyl(g, 0x9aa0a6, 0.006, 0.12, x, hookY, -d / 2 + 0.09, 'z'); // āķis
    addBox(g, 0x9aa0a6, 0.012, 0.03, 0.012, x, hookY + 0.012, -d / 2 + 0.15); // āķa gals uz augšu
    const k = coil(c, 0.08);
    k.position.set(x, hookY - 0.08, -d / 2 + 0.11);
    g.add(k);
    texPlane(g, texMat(`v28-label-${c.label}`, labelTex(c.label)), hw - 0.03, 0.05, x, hookY + 0.09, -d / 2 + 0.035);
  });
  // virsraksts
  const lab = makeI18nText([{ key: 'world.itCables' }], { width: w - 0.1, aspect: 9, color: '#ffffff', bg: '#1f3b63' });
  lab.position.set(0, h - 0.04, -d / 2 + 0.045);
  g.add(lab);
}

export const BUILDERS_V28 = { itCableShelf };
