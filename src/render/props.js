// Atkārtoti lietojami vienkārši 3D priekšmeti. Katra rūpnīca būvē objektu lokālās asīs:
// pamats y = 0, centrs (0, 0), platums w gar x, dziļums d gar z, "priekša" = +z.
import * as THREE from 'three';
import { addBox, addCyl, addBeam, hashString, rng, makeI18nText, mat } from './common.js';
import { Humanoid } from './character.js';
import { BUILDERS_V13 } from './propsV13.js';
import { BUILDERS_V14 } from './propsV14.js';
import { BUILDERS_V15 } from './propsV15.js';
import { BUILDERS_V16, caster as benchCaster, CASTER_H } from './propsV16.js';
import { BUILDERS_V17, makeApuPlatform } from './propsV17.js';
import { BUILDERS_V18 } from './propsV18.js';
import { BUILDERS_V20, addLRUs } from './propsV20.js';
import { BUILDERS_V21, deskScreen } from './propsV21.js';
import { BUILDERS_V22, deskPaperwork } from './propsV22.js';
import { BUILDERS_V23 } from './propsV23.js';
import { BUILDERS_V26 } from './propsV26.js';
import { BUILDERS_V28 } from './propsV28.js';

const YELLOW = 0xf2c230;
const STEEL = 0x6d7680;
const DARK = 0x2b2f33;
const RED = 0xc0392b;
const WOOD = 0xa0743f;
const BLUE = 0x2d5fa8;
const ORANGE = 0xe67e22;
const CARDBOARD = 0xc8a26a;
const RUBBER = 0x1b1b1b;
// Krāsas pēc foto (references/IMG20261203*.jpg): alumīnija platformas, zili ratiņi un galdi, pelēki plaukti.
const ALU = 0xc3c9cf;
const ALU_DARK = 0x9aa1a8;
const CART_BLUE = 0x2f6db5;
const BENCH_TOP = 0x8d97a0;
const SHELF_STEEL = 0x8f979f;

function caster(g, x, z) {
  addCyl(g, RUBBER, 0.06, 0.05, x, 0.06, z, 'z');
}

function platform(g, e) {
  const { w, d, h } = e;
  const deck = e.deckH ?? h - 1.1;
  const lx = w / 2 - 0.06;
  const lz = d / 2 - 0.06;
  const legsX = w > 3.2 ? [-lx, 0, lx] : [-lx, lx];
  for (const x of legsX) for (const z of [-lz, lz]) addBox(g, ALU, 0.1, deck, 0.1, x, deck / 2, z);
  addBox(g, ALU_DARK, w, 0.08, d, 0, deck, 0);
  addBox(g, ALU, w, 0.12, 0.03, 0, deck + 0.1, d / 2 - 0.015);
  addBox(g, ALU, w, 0.12, 0.03, 0, deck + 0.1, -d / 2 + 0.015);
  // margas (atvērta −x puse ar kāpnītēm)
  for (const z of [-d / 2 + 0.03, d / 2 - 0.03]) {
    addBox(g, ALU, w, 0.05, 0.05, 0, deck + 1.0, z);
    addBox(g, ALU, w, 0.04, 0.04, 0, deck + 0.5, z);
    const n = Math.max(2, Math.round(w / 1.0));
    for (let i = 0; i <= n; i++) addBox(g, ALU, 0.05, 1.0, 0.05, -w / 2 + 0.03 + (i * (w - 0.06)) / n, deck + 0.5, z);
  }
  addBox(g, ALU, 0.05, 0.05, d, w / 2 - 0.03, deck + 1.0, 0);
  addBox(g, ALU, 0.05, 1.0, 0.05, w / 2 - 0.03, deck + 0.5, 0);
  // kāpnītes −x galā
  for (const z of [-0.35, 0.35]) addBox(g, ALU, 0.05, deck + 1.0, 0.05, -w / 2 + 0.03, (deck + 1.0) / 2, z);
  for (let y = 0.3; y < deck; y += 0.3) addBox(g, ALU_DARK, 0.05, 0.04, 0.7, -w / 2 + 0.03, y, 0);
  // diagonāles garajās pusēs
  for (const z of [-lz, lz]) addBeam(g, ALU, [-lx, 0.2, z], [lx, deck - 0.15, z], 0.05);
  for (const x of [-lx, lx]) for (const z of [-lz, lz]) caster(g, x, z);
}

function toolCart(g, e) {
  const { w, d, h } = e;
  const bodyH = h - 0.25;
  addBox(g, CART_BLUE, w, bodyH, d, 0, 0.15 + bodyH / 2, 0);
  addBox(g, DARK, w, 0.04, d, 0, h - 0.08, 0);
  const drawers = 4;
  for (let i = 1; i < drawers; i++) addBox(g, DARK, w - 0.08, 0.015, 0.01, 0, 0.15 + (bodyH * i) / drawers, d / 2 + 0.005);
  for (let i = 0; i < drawers; i++) addBox(g, 0xcccccc, 0.25, 0.025, 0.03, 0, 0.15 + (bodyH * (i + 0.5)) / drawers, d / 2 + 0.02);
  addBox(g, 0xcccccc, 0.03, 0.03, d - 0.1, w / 2 - 0.03, h - 0.02, 0);
  addBox(g, 0x888888, 0.12, 0.1, 0.25, -w / 4, h + 0.0, 0);
  for (const x of [-w / 2 + 0.08, w / 2 - 0.08]) for (const z of [-d / 2 + 0.08, d / 2 - 0.08]) caster(g, x, z);
}

/** Darbagalds uz riteņiem (v16: kājas uz grozāmiem ritenīšiem ar bremzēm – redzams, ka galdu var stumt). */
function workbench(g, e) {
  const { w, d, h } = e;
  addBox(g, BENCH_TOP, w, 0.06, d, 0, h - 0.03, 0);
  const legH = h - 0.06 - CASTER_H;
  for (const x of [-w / 2 + 0.06, w / 2 - 0.06]) {
    for (const z of [-d / 2 + 0.06, d / 2 - 0.06]) {
      addBox(g, CART_BLUE, 0.06, legH, 0.06, x, CASTER_H + legH / 2, z);
      benchCaster(g, x, z, z > 0);
    }
  }
  // apakšējais plaukts un garenstieņi pie kājām (rāmis virs riteņiem)
  addBox(g, 0x55606b, w - 0.1, 0.03, d - 0.1, 0, 0.3, 0);
  for (const z of [-d / 2 + 0.06, d / 2 - 0.06]) addBox(g, CART_BLUE, w - 0.12, 0.05, 0.04, 0, CASTER_H + 0.03, z);
  addBox(g, DARK, 0.2, 0.12, 0.18, w / 2 - 0.25, h + 0.06, d / 2 - 0.12);
  addBox(g, RED, 0.5, 0.2, 0.25, -w / 4, h + 0.1, 0);
  addBox(g, 0x3b6ea5, 0.35, 0.12, 0.2, w / 8, h + 0.06, -d / 6);
}

function shelf(g, e) {
  const { w, d, h } = e;
  const r = rng(hashString(e.id || 'shelf'));
  for (const x of [-w / 2 + 0.04, w / 2 - 0.04]) for (const z of [-d / 2 + 0.04, d / 2 - 0.04]) addBox(g, SHELF_STEEL, 0.08, h, 0.08, x, h / 2, z);
  const levels = Math.max(2, Math.floor(h / 0.95));
  const ys = [0.12];
  for (let k = 1; k < levels; k++) ys.push((k * h) / levels);
  for (const y of ys) {
    for (const z of [-d / 2 + 0.04, d / 2 - 0.04]) addBox(g, SHELF_STEEL, w, 0.1, 0.05, 0, y, z);
    addBox(g, 0x9aa0a6, w - 0.1, 0.03, d - 0.1, 0, y + 0.04, 0);
    let x = -w / 2 + 0.12;
    while (x < w / 2 - 0.4) {
      const bw = 0.3 + r() * 0.5;
      const bh = 0.25 + r() * 0.35;
      if (x + bw > w / 2 - 0.1) break;
      const col = r() < 0.25 ? 0x4a78b5 : r() < 0.5 ? 0x8a8f96 : CARDBOARD;
      addBox(g, col, bw, Math.min(bh, h / levels - 0.2), d * (0.55 + r() * 0.3), x + bw / 2, y + 0.06 + Math.min(bh, h / levels - 0.2) / 2, 0);
      x += bw + 0.06 + r() * 0.15;
    }
  }
}

function partsBin(g, e) {
  const { w, d, h } = e;
  addBox(g, WOOD, w, 0.14, d, 0, 0.07, 0);
  const cols = 3;
  const rows = 2;
  const layers = 2;
  const bh = (h - 0.16) / layers - 0.02;
  for (let l = 0; l < layers; l++) {
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const col = (i + j + l) % 3 === 0 ? 0xf1c40f : 0x2f6fb5;
        addBox(g, col, w / cols - 0.05, bh, d / rows - 0.05, -w / 2 + (i + 0.5) * (w / cols), 0.15 + l * (bh + 0.02) + bh / 2, -d / 2 + (j + 0.5) * (d / rows));
      }
    }
  }
}

function wheelStand(g, e) {
  const { w, d } = e;
  addBox(g, 0x55606b, w, 0.08, d, 0, 0.04, 0);
  const cy = 0.66;
  for (const z of [-d / 2 + 0.04, d / 2 - 0.04]) addBox(g, 0x55606b, 0.08, cy, 0.06, 0, cy / 2 + 0.04, z);
  addCyl(g, 0x999999, 0.04, d, 0, cy, 0, 'z');
  for (const z of [-0.2, 0.2]) {
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.16, 10, 24), new THREE.MeshLambertMaterial({ color: RUBBER }));
    tire.position.set(0, cy, z);
    g.add(tire);
    addCyl(g, 0xb8bec4, 0.3, 0.26, 0, cy, z, 'z');
  }
}

function board(g, e) {
  const { w, h } = e;
  for (const x of [-w / 2 + 0.03, w / 2 - 0.03]) addBox(g, 0x55606b, 0.06, h, 0.06, x, h / 2, 0);
  addBox(g, 0x1f5f3a, w, 1.1, 0.04, 0, h - 0.6, 0);
  const papers = [[-0.45, 1.5], [-0.1, 1.55], [0.3, 1.45], [0.5, 1.2], [-0.35, 1.15]];
  for (const [x, y] of papers) addBox(g, 0xffffff, 0.24, 0.32, 0.01, x, y, 0.03);
  const label = makeI18nText([{ key: e.labelKey || 'world.board.title' }], { width: 1.3, aspect: 6, color: '#ffeb3b' });
  label.position.set(0, h - 0.12, 0.03);
  g.add(label);
}

function controlPanel(g, e) {
  const { w, d, h } = e;
  addBox(g, 0x55606b, 0.1, h - 0.6, 0.1, 0, (h - 0.6) / 2, 0);
  addBox(g, 0xd0d4d8, w, 0.7, d, 0, h - 0.35, 0);
  addCyl(g, 0x2ecc71, 0.06, 0.04, -0.15, h - 0.3, d / 2 + 0.02, 'z');
  addCyl(g, 0xe74c3c, 0.06, 0.04, 0.15, h - 0.3, d / 2 + 0.02, 'z');
  addBox(g, 0xf1c40f, w * 0.8, 0.12, 0.01, 0, h - 0.08, d / 2 + 0.005);
}

/** Hidrauliskais sūknis (kvesta priekšmets). */
export function createPump() {
  const g = new THREE.Group();
  const OR = 0xe8730c;
  addBox(g, OR, 0.9, 0.08, 0.6, 0, 0.22, 0);
  for (const x of [-0.35, 0.35]) for (const z of [-0.25, 0.25]) addCyl(g, RUBBER, 0.11, 0.06, x, 0.11, z, 'z');
  addBox(g, OR, 0.4, 0.42, 0.45, 0.18, 0.47, 0);
  addCyl(g, 0x4b5b6b, 0.17, 0.45, -0.18, 0.45, 0, 'x');
  addCyl(g, 0xffffff, 0.06, 0.02, 0.18, 0.62, 0.235, 'z');
  const hose = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.03, 8, 20), new THREE.MeshLambertMaterial({ color: RUBBER }));
  hose.position.set(0.18, 0.9, 0);
  hose.rotation.x = Math.PI / 2;
  g.add(hose);
  for (const z of [-0.22, 0.22]) addBox(g, 0x888888, 0.03, 0.8, 0.03, -0.43, 0.62, z);
  addBox(g, 0x888888, 0.03, 0.03, 0.47, -0.43, 1.0, 0);
  const light = addBox(g, 0xff3b30, 0.08, 0.08, 0.08, 0.3, 0.73, 0, { emissive: 0x550000 });
  g.userData.statusLight = light;
  return g;
}

/** Gara izlietne (tekne) pie sienas. Priekša = +z, siena aiz −z. */
function sink(g, e) {
  const { w, d, h } = e;
  const STEEL_S = 0xc9cfd4;
  const t = 0.04;
  // tekne: dibens, priekša, aizmugure, gali; iekšpuse tumšāka
  addBox(g, STEEL_S, w, t, d, 0, h - 0.22, 0);
  addBox(g, 0x8f979e, w - 2 * t, 0.01, d - 2 * t, 0, h - 0.2, 0);
  addBox(g, STEEL_S, w, 0.24, t, 0, h - 0.12, d / 2 - t / 2);
  addBox(g, STEEL_S, w, 0.24, t, 0, h - 0.12, -d / 2 + t / 2);
  for (const x of [-w / 2 + t / 2, w / 2 - t / 2]) addBox(g, STEEL_S, t, 0.24, d, x, h - 0.12, 0);
  addBox(g, STEEL_S, w, 0.03, d + 0.04, 0, h, 0); // apmale
  addBox(g, STEEL_S, w, 0.35, 0.03, 0, h + 0.17, -d / 2 - 0.0); // aizsargmala pret sienu
  // kājas un stiprinājums
  for (const x of [-w / 2 + 0.1, 0, w / 2 - 0.1]) for (const z of [-d / 2 + 0.08, d / 2 - 0.08]) addBox(g, 0x9aa1a8, 0.05, h - 0.22, 0.05, x, (h - 0.22) / 2, z);
  addBox(g, 0x9aa1a8, w - 0.2, 0.03, 0.03, 0, 0.25, d / 2 - 0.08);
  // krāni
  for (const x of [-w / 3, 0, w / 3]) {
    addCyl(g, 0xb0b6bb, 0.02, 0.3, x, h + 0.15, -d / 2 + 0.08, 'y');
    addCyl(g, 0xb0b6bb, 0.018, 0.18, x, h + 0.29, -d / 2 + 0.16, 'z');
    addBox(g, 0x2b6fc9, 0.05, 0.03, 0.03, x - 0.06, h + 0.27, -d / 2 + 0.08);
    addBox(g, 0xc0392b, 0.05, 0.03, 0.03, x + 0.06, h + 0.27, -d / 2 + 0.08);
  }
  // divi sifoni / noteku caurules zem tuvākā gala (kā zīmējumā)
  for (const x of [w / 2 - 0.55, w / 2 - 0.25]) {
    addCyl(g, 0xd7dbde, 0.08, 0.22, x, h - 0.38, 0, 'y');
    addCyl(g, 0xd7dbde, 0.035, h - 0.5, x, (h - 0.5) / 2, -d / 2 + 0.12, 'y');
  }
}

/** Pārvietojama durvju platforma: kāpnes aizmugurē (−z), klājs priekšā (+z) deckH augstumā, margas. */
function doorPlatform(g, e) {
  const { w, d } = e;
  const deck = e.deckH ?? 3.2;
  const deckD = 1.6; // klāja garums priekšā
  const z0 = d / 2 - deckD; // klāja aizmugures mala
  // rāmis ar riteņiem
  addBox(g, ALU_DARK, w, 0.12, d, 0, 0.25, 0);
  for (const x of [-w / 2 + 0.12, w / 2 - 0.12]) for (const z of [-d / 2 + 0.15, d / 2 - 0.15]) { addCyl(g, RUBBER, 0.12, 0.08, x, 0.12, z, 'x'); }
  // klāja balsti un klājs
  for (const x of [-w / 2 + 0.08, w / 2 - 0.08]) for (const z of [z0 + 0.08, d / 2 - 0.08]) addBox(g, ALU, 0.09, deck - 0.25, 0.09, x, 0.25 + (deck - 0.25) / 2, z);
  addBox(g, ALU_DARK, w, 0.08, deckD, 0, deck, z0 + deckD / 2);
  // margas klāja sānos un aizmugurē (priekša pret lidmašīnu atvērta, ar ķēdi)
  for (const x of [-w / 2 + 0.03, w / 2 - 0.03]) {
    addBox(g, ALU, 0.05, 0.05, deckD, x, deck + 1.05, z0 + deckD / 2);
    addBox(g, ALU, 0.04, 0.04, deckD, x, deck + 0.55, z0 + deckD / 2);
    for (const z of [z0 + 0.05, d / 2 - 0.05]) addBox(g, ALU, 0.05, 1.05, 0.05, x, deck + 0.52, z);
  }
  addBox(g, 0xf2c230, w - 0.1, 0.03, 0.03, 0, deck + 0.9, d / 2 - 0.03);
  // kāpnes no zemes līdz klājam (aizmugurē)
  const n = Math.round(deck / 0.22);
  const run = (d - deckD) / n;
  for (let i = 0; i < n; i++) addBox(g, ALU_DARK, w - 0.5, 0.04, run * 0.9, 0, 0.3 + ((i + 1) * (deck - 0.3)) / n, -d / 2 + run * (i + 0.5));
  for (const x of [-w / 2 + 0.2, w / 2 - 0.2]) {
    addBeam(g, ALU, [x, 0.3, -d / 2], [x, deck, z0], 0.08);
    addBeam(g, ALU, [x, 1.3, -d / 2], [x, deck + 1.05, z0], 0.05);
  }
  // stumšanas rokturi aizmugurē
  for (const x of [-0.55, 0.55]) addBox(g, 0xf2c230, 0.06, 1.0, 0.06, x, 0.75, -d / 2 - 0.02);
  addBox(g, 0xf2c230, 1.3, 0.06, 0.06, 0, 1.2, -d / 2 - 0.02);
}

/** Spārnu apkopes platforma: zema, plata, ar margām un kāpnītēm abos sānos. */
function wingPlatform(g, e) {
  const { w, d } = e;
  const deck = e.deckH ?? 1.6;
  for (const x of [-w / 2 + 0.1, 0, w / 2 - 0.1]) for (const z of [-d / 2 + 0.1, d / 2 - 0.1]) {
    addBox(g, ALU, 0.09, deck, 0.09, x, deck / 2, z);
    addCyl(g, RUBBER, 0.1, 0.07, x, 0.1, z, 'x');
  }
  addBox(g, ALU_DARK, w, 0.08, d, 0, deck, 0);
  for (const z of [-d / 2 + 0.03, d / 2 - 0.03]) {
    addBox(g, ALU, w, 0.05, 0.05, 0, deck + 0.95, z);
    for (let i = 0; i <= 4; i++) addBox(g, ALU, 0.05, 0.95, 0.05, -w / 2 + (i * w) / 4, deck + 0.47, z);
  }
  for (const x of [-w / 2 - 0.25, w / 2 + 0.25]) for (let y = 0.35; y < deck; y += 0.35) addBox(g, ALU_DARK, 0.4, 0.04, 0.6, x, y, 0);
  for (const z of [-d / 2 - 0.05, d / 2 + 0.05]) for (const x of [-1.2, 1.2]) addBox(g, 0xf2c230, 0.05, 0.9, 0.05, x, 0.55, z);
}

/** Smagā platforma (četri stumj): kā durvju platforma, bet ar dzelteniem stumšanas rokturiem visos stūros. */
function crewPlatform(g, e) {
  doorPlatform(g, e);
  for (const gp of e.grips || []) {
    const sx = Math.sign(gp.u);
    addBox(g, 0xf2c230, 0.36, 0.06, 0.06, sx * (e.w / 2 + 0.16), 1.05, gp.v);
    addBox(g, 0xf2c230, 0.06, 0.8, 0.06, sx * (e.w / 2 + 0.02), 0.65, gp.v);
  }
  addBox(g, 0x222222, e.w, 0.05, 0.25, 0, 0.42, -e.d / 2 + 0.12, { emissive: 0x000000 });
}

/** Instrumentu galds ar izstādītiem instrumentiem: drill / torque / toolbox. */
function toolCounter(g, e) {
  const { w, d } = e;
  addBox(g, 0x5a6470, w, 0.05, d, 0, 0.92, 0);
  for (const x of [-w / 2 + 0.06, w / 2 - 0.06]) for (const z of [-d / 2 + 0.06, d / 2 - 0.06]) addBox(g, 0x2c3e50, 0.05, 0.92, 0.05, x, 0.46, z);
  addBox(g, 0x34495e, w - 0.1, 0.04, d - 0.1, 0, 0.3, 0);
  // ēnu dēlis aiz galda
  addBox(g, 0xdfe6e9, w, 0.9, 0.03, 0, 1.55, -d / 2 + 0.02);
  if (e.variant === 'drill') {
    for (let i = 0; i < 3; i++) {
      const x = -0.55 + i * 0.55;
      addBox(g, 0xe67e22, 0.24, 0.1, 0.07, x, 1.04, 0.02);
      addBox(g, 0x2d3436, 0.07, 0.18, 0.08, x - 0.06, 0.95 + 0.04, 0.02);
      addBox(g, 0x2d3436, 0.12, 0.08, 0.1, x - 0.06, 0.97, 0.02);
      addCyl(g, 0x95a5a6, 0.012, 0.12, x + 0.18, 1.04, 0.02, 'x');
    }
    addBox(g, 0x27ae60, 0.3, 0.12, 0.2, 0.65, 1.0, 0.05); // akumulatoru lādētājs
  } else if (e.variant === 'torque') {
    for (let i = 0; i < 5; i++) {
      addCyl(g, 0xb2bec3, 0.02, 0.6 - i * 0.06, -0.6 + i * 0.3, 1.55, -d / 2 + 0.06, 'y');
      addBox(g, 0xc0392b, 0.05, 0.12, 0.05, -0.6 + i * 0.3, 1.25 + i * 0.03, -d / 2 + 0.06);
    }
    addBox(g, 0x2d3436, 0.5, 0.08, 0.3, 0.4, 0.99, 0.05); // kalibrēšanas kaste
  } else if (e.variant === 'toolbox') {
    addBox(g, 0xc0392b, 0.8, 0.35, 0.4, -0.4, 1.12, 0.05);
    addBox(g, 0x2d3436, 0.5, 0.03, 0.04, -0.4, 1.31, 0.05);
    addBox(g, 0x2980b9, 0.6, 0.28, 0.35, 0.45, 1.08, 0.05);
  }
}

function clothesRack(g, e) {
  const { w, d, h } = e;
  for (const x of [-w / 2 + 0.03, w / 2 - 0.03]) addBox(g, 0x95a5a6, 0.04, h, 0.04, x, h / 2, 0);
  addCyl(g, 0xbdc3c7, 0.02, w, 0, h - 0.1, 0, 'x');
  for (let i = 0; i < 5; i++) {
    const x = -w / 2 + 0.25 + i * 0.27;
    addBox(g, i % 2 ? 0x1f3a5f : 0x22406a, 0.08, 1.0, 0.45, x, h - 0.65, 0); // darba kombinezoni uz pakaramiem
    addBox(g, 0xd9ff3d, 0.085, 0.3, 0.46, x, h - 0.45, 0);
  }
  addBox(g, 0x7f8c8d, w, 0.04, d, 0, 0.25, 0);
  for (let i = 0; i < 3; i++) addBox(g, 0x1f3a5f, 0.35, 0.1, 0.3, -0.45 + i * 0.45, 0.32, 0); // salocītas formas
}

function lockers(g, e) {
  const { w, d, h } = e;
  const n = Math.round(w / 0.4);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * (w / n);
    addBox(g, i % 2 ? 0x7f8c8d : 0x8e9ba0, w / n - 0.02, h, d, x, h / 2, 0);
    addBox(g, 0x2c3e50, 0.03, 0.12, 0.02, x + w / n / 2 - 0.08, h * 0.55, d / 2 + 0.01);
    for (const y of [h - 0.15, h - 0.25]) addBox(g, 0x34495e, w / n - 0.12, 0.02, 0.01, x, y, d / 2 + 0.01);
  }
  addBox(g, 0x8d6e63, w * 0.8, 0.05, 0.35, 0, 0.45, d / 2 + 0.55); // sols
  for (const x of [-w * 0.35, w * 0.35]) addBox(g, 0x5d4037, 0.05, 0.45, 0.3, x, 0.22, d / 2 + 0.55);
}

// ---------------------------------------------------------------- mēbeles

function chair(g, x, z, yaw = 0) {
  const c = new THREE.Group();
  c.position.set(x, 0, z);
  c.rotation.y = yaw;
  addCyl(c, 0x2d3436, 0.25, 0.05, 0, 0.04, 0, 'y');
  addCyl(c, 0x636e72, 0.03, 0.4, 0, 0.25, 0, 'y');
  addBox(c, 0x2c3e50, 0.48, 0.08, 0.46, 0, 0.48, 0);
  addBox(c, 0x2c3e50, 0.46, 0.5, 0.07, 0, 0.78, 0.22);
  g.add(c);
}

/** Galds ar datoru: monitors aizmugurē (−v), klaviatūra, sistēmbloks zem galda, krēsls priekšā (+v). */
function desk(g, e) {
  const { w, d } = e;
  const zb = -d / 2; // aizmugures mala
  const td = 0.8;
  const zc = zb + td / 2;
  addBox(g, 0xd8c6a5, w, 0.04, td, 0, 0.74, zc);
  for (const x of [-w / 2 + 0.04, w / 2 - 0.04]) addBox(g, 0x7f8c8d, 0.04, 0.72, td - 0.08, x, 0.36, zc);
  // monitori
  const ms = e.screen ? [] : w > 1.3 ? [-0.32, 0.32] : [0];
  if (e.screen) deskScreen(g, e, zb); // v21: viens liels monitors ar saturu (katalogs / rokasgrāmata)
  for (const x of ms) {
    addBox(g, 0x1e272e, 0.56, 0.34, 0.03, x, 1.0, zb + 0.18);
    addBox(g, 0x3c8dbc, 0.52, 0.3, 0.005, x, 1.0, zb + 0.197, { emissive: 0x1d4f73 });
    addBox(g, 0x2d3436, 0.05, 0.14, 0.05, x, 0.82, zb + 0.16);
    addBox(g, 0x2d3436, 0.2, 0.02, 0.14, x, 0.76, zb + 0.16);
  }
  addBox(g, 0x2d3436, 0.45, 0.02, 0.15, 0, 0.77, zb + 0.52);
  addBox(g, 0x2d3436, 0.07, 0.03, 0.1, 0.35, 0.77, zb + 0.52);
  addBox(g, 0x2d3436, 0.2, 0.45, 0.45, w / 2 - 0.2, 0.24, zc); // sistēmbloks
  addBox(g, 0x2ecc71, 0.02, 0.02, 0.005, w / 2 - 0.2, 0.42, zc + 0.226, { emissive: 0x2ecc71 });
  // papīri, krūze
  addBox(g, 0xffffff, 0.22, 0.01, 0.3, -w / 2 + 0.25, 0.765, zb + 0.55);
  addCyl(g, 0xc0392b, 0.04, 0.1, w / 2 - 0.15, 0.81, zb + 0.55, 'y');
  if (e.paperwork) deskPaperwork(g, e); // v22: papīru kaudzes, IN/OUT plaukts, atvērta mape (Paintshop Supervisor)
  chair(g, 0, zb + td + 0.25, 0); // atzveltne +v pusē (sēž ar seju pret monitoru)
  if (e.seated) {
    const p = seatedPerson(e.seated);
    p.position.set(0, 0, zb + td + 0.2);
    p.rotation.y = Math.PI; // seja pret monitoru (−v)
    // stabils NPC id (vēlākiem kvestiem / mijiedarbībai): scene.getObjectByName('npc-CR-BAY1')
    if (e.npc) {
      p.name = `npc-${e.npc.id}`;
      p.userData.npc = { ...e.npc, desk: e.id };
      if (e.npc.hideable) p.userData.noBatch = true; // v24: minikvests var tēlu paslēpt (Mary aiziet uz caurlaižu punktu)
    }
    // v26: Mechanics room 14 – mehāniķis laiku pa laikam pieceļas un apskrien apli (src/game/scenesV26.js paslēpj sēdošo)
    if (e.rusher) {
      p.name = `seated-${e.id}`;
      p.userData.noBatch = true;
    }
    g.add(p);
  }
  // galda plāksnīte (piem., "CHECKRUNNER") galda priekšējā malā, skatās uz krēsla pusi
  if (e.deskSign) {
    addBox(g, 0x2d3436, 0.5, 0.12, 0.04, -w / 2 + 0.4, 0.82, zb + td - 0.06);
    const s = makeI18nText([{ key: e.deskSign }], { width: 0.46, aspect: 4.2, color: '#ffffff', bg: '#1f3b63' });
    s.position.set(-w / 2 + 0.4, 0.82, zb + td - 0.035);
    g.add(s);
  }
}

function tableWithChairs(g, e, seats) {
  const { w } = e;
  const tw = w - 0.2;
  addBox(g, 0xecf0f1, tw, 0.04, 0.8, 0, 0.74, 0);
  for (const x of [-tw / 2 + 0.06, tw / 2 - 0.06]) for (const z of [-0.34, 0.34]) addBox(g, 0x95a5a6, 0.04, 0.72, 0.04, x, 0.36, z);
  const n = seats;
  for (let i = 0; i < n; i++) {
    const x = -tw / 2 + (tw * (i + 0.5)) / n;
    chairSimple(g, x, -0.62, 0);
    chairSimple(g, x, 0.62, Math.PI);
  }
  // galda piederumi
  addCyl(g, 0xffffff, 0.12, 0.02, -tw / 4, 0.77, 0, 'y');
  addCyl(g, 0x8e44ad, 0.04, 0.1, tw / 4, 0.81, 0.1, 'y');
}

function chairSimple(g, x, z, yaw) {
  const c = new THREE.Group();
  c.position.set(x, 0, z);
  c.rotation.y = yaw;
  addBox(c, 0x34495e, 0.42, 0.05, 0.42, 0, 0.45, 0);
  for (const dx of [-0.18, 0.18]) for (const dz of [-0.18, 0.18]) addBox(c, 0x7f8c8d, 0.03, 0.45, 0.03, dx, 0.22, dz);
  addBox(c, 0x34495e, 0.42, 0.4, 0.04, 0, 0.7, -0.2);
  g.add(c);
}

const diningTable = (g, e) => tableWithChairs(g, e, 2);
const meetingTable = (g, e) => tableWithChairs(g, e, 3);

function vending(g, e) {
  const { w, d, h } = e;
  const coffee = e.variant !== 'snacks';
  addBox(g, coffee ? 0x3d2b1f : 0xb71c1c, w, h, d, 0, h / 2, 0);
  // priekša (+v): apgaismots panelis
  addBox(g, coffee ? 0xf5deb3 : 0xfafafa, w - 0.16, h * 0.45, 0.02, 0, h * 0.68, d / 2 + 0.005, { emissive: coffee ? 0x5a4630 : 0x555555 });
  if (!coffee) for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) addBox(g, [0xf1c40f, 0x27ae60, 0x2980b9, 0xe67e22][(r + c) % 4], 0.1, 0.08, 0.02, -0.24 + c * 0.16, h * 0.52 + r * 0.17, d / 2 + 0.02);
  else addBox(g, 0x222222, 0.3, 0.3, 0.06, -0.1, h * 0.32, d / 2 + 0.03); // kafijas niša
  addBox(g, 0x111111, 0.16, 0.24, 0.02, w / 2 - 0.14, h * 0.4, d / 2 + 0.01);
  const label = makeI18nText([{ key: coffee ? 'world.coffee' : 'world.snacks' }], { width: w - 0.1, aspect: 4, color: '#ffffff' });
  label.position.set(0, h - 0.13, d / 2 + 0.02);
  g.add(label);
}

function fileCabinet(g, e) {
  const { w, d, h } = e;
  addBox(g, 0x95a5a6, w, h, d, 0, h / 2, 0);
  for (let i = 0; i < 3; i++) {
    const y = 0.22 + i * 0.42;
    addBox(g, 0x7f8c8d, w - 0.06, 0.38, 0.01, 0, y, d / 2 + 0.005);
    addBox(g, 0x2d3436, 0.18, 0.03, 0.03, 0, y + 0.1, d / 2 + 0.02);
  }
}


// ---------------------------------------------------------------- v11: platformas, doki, telpu iekārta, drošība

/** Lielāki, labi redzami riteņi ar dakšu (pārvietojamām platformām). */
function wheel(g, x, z, r = 0.11) {
  addBox(g, 0x5d646b, 0.05, 0.12, 0.12, x, 2 * r + 0.05, z); // dakša
  addCyl(g, RUBBER, r, 0.07, x, r, z, 'x');
  addCyl(g, 0xb8bec4, r * 0.45, 0.075, x, r, z, 'x');
}

/**
 * Maza trīsstūrveida dzinēja platforma (durvju platformu stilā): sānos trīsstūra rāmji (aizmugurē pie zemes →
 * priekšā klāja augstumā), kāpnes, mazs klājs priekšā (+z), margas, 4 riteņi, stumšanas rokturis aizmugurē.
 */
function enginePlatform(g, e, { fixed = false } = {}) {
  const { w, d } = e;
  const deck = e.deckH ?? 1.25;
  const deckD = e.walk?.deckD ?? 0.7;
  const z0 = d / 2 - deckD;
  const base = 0.27;
  // apakšējais rāmis ar riteņiem
  for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) addBox(g, ALU_DARK, 0.07, 0.08, d, x, base, 0);
  for (const z of [-d / 2 + 0.05, d / 2 - 0.05]) addBox(g, ALU_DARK, w, 0.08, 0.07, 0, base, z);
  // v17: nekustīga (APU platforma) – pēdas ar plāksnēm riteņu vietā
  for (const x of [-w / 2 + 0.12, w / 2 - 0.12]) for (const z of [-d / 2 + 0.15, d / 2 - 0.15]) {
    if (!fixed) { wheel(g, x, z); continue; }
    addBox(g, ALU_DARK, 0.06, base, 0.06, x, base / 2, z);
    addBox(g, 0x444b52, 0.18, 0.03, 0.18, x, 0.015, z);
  }
  // trīsstūra sānu rāmji: slīpā sija (kāpņu vaigs), vertikālais priekšējais statnis, klāja sija
  for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) {
    addBeam(g, ALU, [x, base, -d / 2 + 0.05], [x, deck, z0], 0.07);
    addBox(g, ALU, 0.07, deck - base, 0.07, x, (deck + base) / 2, d / 2 - 0.05);
    addBox(g, ALU, 0.07, 0.07, deckD, x, deck - 0.04, z0 + deckD / 2);
    addBeam(g, ALU, [x, base, d / 2 - 0.05], [x, deck - 0.1, z0], 0.05); // diagonāle trīsstūrī
    // margas: no kāpņu apakšas līdz klājam un ap klāju
    addBeam(g, ALU, [x, base + 0.9, -d / 2 + 0.05], [x, deck + 1.0, z0], 0.045);
    addBox(g, ALU, 0.045, 0.045, deckD, x, deck + 1.0, z0 + deckD / 2);
    addBox(g, ALU, 0.045, 1.0, 0.045, x, deck + 0.5, d / 2 - 0.05);
    addBox(g, ALU, 0.045, 1.0, 0.045, x, deck + 0.5, z0);
  }
  addBox(g, ALU_DARK, w, 0.06, deckD, 0, deck, z0 + deckD / 2);
  addBox(g, YELLOW, w - 0.1, 0.03, 0.03, 0, deck + 0.85, d / 2 - 0.03); // ķēde priekšā
  // pakāpieni
  const n = Math.max(3, Math.round((deck - base) / 0.22));
  for (let i = 1; i <= n; i++) {
    const f = i / (n + 1);
    addBox(g, ALU_DARK, w - 0.16, 0.035, 0.22, 0, base + (deck - base) * f, -d / 2 + 0.05 + (z0 + d / 2 - 0.05) * f);
  }
  if (fixed) return;
  // stumšanas rokturis aizmugurē (dzeltens)
  for (const x of [-0.35, 0.35]) addBox(g, YELLOW, 0.05, 0.75, 0.05, x, base + 0.4, -d / 2 - 0.03);
  addBox(g, YELLOW, 0.8, 0.05, 0.05, 0, base + 0.78, -d / 2 - 0.03);
}

/** Spārnu doks: lielas sastatnes ar platu klāju priekšā (+z), kāpnēm aizmugurē, sānu margām un statņiem. */
function wingDock(g, e) {
  const { w, d } = e;
  const deck = e.deckH ?? 2.0;
  const deckD = e.walk?.deckD ?? 3.0;
  const z0 = d / 2 - deckD;
  const railH = e.walk?.railH ?? 1.0;
  // statņi zem klāja (režģis) ar riteņiem / atbalsta pēdām
  const xs = [-w / 2 + 0.08, -w / 6, w / 6, w / 2 - 0.08];
  for (const x of xs) for (const z of [z0 + 0.08, z0 + deckD / 2, d / 2 - 0.08]) {
    addBox(g, ALU, 0.1, deck, 0.1, x, deck / 2, z);
    addBox(g, 0x444b52, 0.22, 0.05, 0.22, x, 0.025, z);
  }
  for (const x of [-w / 2 + 0.08, w / 2 - 0.08]) {
    addBeam(g, ALU, [x, 0.2, z0 + 0.08], [x, deck - 0.1, d / 2 - 0.08], 0.06);
    addBeam(g, ALU, [x, 0.2, d / 2 - 0.08], [x, deck - 0.1, z0 + 0.08], 0.06);
  }
  addBox(g, ALU_DARK, w, 0.1, deckD, 0, deck - 0.05, z0 + deckD / 2);
  addBox(g, YELLOW, w, 0.12, 0.04, 0, deck - 0.12, d / 2 - 0.02); // dzeltena apmale priekšā
  // margas sānos (visā garumā – kāpnes un klājs) un priekšā zema atdure
  for (const x of [-w / 2 + 0.03, w / 2 - 0.03]) {
    addBox(g, ALU, 0.05, 0.05, deckD, x, deck + railH, z0 + deckD / 2);
    addBox(g, ALU, 0.04, 0.04, deckD, x, deck + railH / 2, z0 + deckD / 2);
    for (let k = 0; k <= 3; k++) addBox(g, ALU, 0.05, railH, 0.05, x, deck + railH / 2, z0 + (k * deckD) / 3);
    addBeam(g, ALU, [x, 0.9, -d / 2], [x, deck + railH, z0], 0.05);
    addBeam(g, ALU_DARK, [x, 0.05, -d / 2], [x, deck, z0], 0.09);
  }
  addBox(g, ALU, w - 0.1, 0.15, 0.04, 0, deck + 0.08, d / 2 - 0.02);
  // kāpnes
  const n = Math.round(deck / 0.2);
  for (let i = 1; i <= n; i++) {
    const f = i / (n + 1);
    addBox(g, ALU_DARK, w - 0.2, 0.04, 0.24, 0, deck * f, -d / 2 + (z0 + d / 2) * f);
  }
  // uzraksts "WING DOCK" sānos
  for (const s of [-1, 1]) {
    const lab = makeI18nText([{ key: 'world.wingDock' }], { width: 1.6, aspect: 5, color: '#1b1b1b', bg: '#f2c230' });
    lab.position.set(s * (w / 2 + 0.03), deck - 0.25, z0 + deckD / 2);
    lab.rotation.y = s * Math.PI / 2;
    g.add(lab);
  }
}

// --- Tualete
function toiletBowl(g, x, z, yaw = 0) {
  const t = new THREE.Group();
  t.position.set(x, 0, z);
  t.rotation.y = yaw;
  addCyl(t, 0xf4f6f6, 0.17, 0.4, 0, 0.2, 0.05, 'y');
  addBox(t, 0xf4f6f6, 0.38, 0.05, 0.46, 0, 0.42, 0.08); // sēdeklis
  addBox(t, 0xf4f6f6, 0.4, 0.38, 0.18, 0, 0.6, -0.2); // tvertne
  addBox(t, 0xbdc3c7, 0.08, 0.02, 0.04, 0.1, 0.8, -0.2);
  g.add(t);
}

/** Tualetes kabīņu rinda (count kabīnes): starpsienas, priekšējie paneļi ar atvērtām durvīm, pods katrā. */
function toiletCubicles(g, e) {
  const { w, d } = e;
  const n = e.count ?? 3;
  const cw = w / n;
  const h = 2.0;
  const PART = 0x7a8fa6;
  const dw = e.doorW ?? 0.72;
  for (let i = 0; i <= n; i++) addBox(g, PART, 0.05, h - 0.15, d, -w / 2 + i * cw, 0.15 + (h - 0.15) / 2, 0);
  for (let i = 0; i < n; i++) {
    const a = -w / 2 + i * cw;
    const c = a + cw / 2;
    const pl = c - dw / 2 - a;
    addBox(g, PART, pl, h - 0.15, 0.05, a + pl / 2, 0.15 + (h - 0.15) / 2, d / 2 - 0.025);
    addBox(g, PART, pl, h - 0.15, 0.05, a + cw - pl / 2, 0.15 + (h - 0.15) / 2, d / 2 - 0.025);
    if ((e.occupied || []).includes(i)) {
      // v14: aizņemta – durvis aizvērtas (zem durvīm 0,15 m sprauga – redzamas kājas), aizbīdnis sarkans
      addBox(g, 0x5d7a99, dw - 0.02, h - 0.3, 0.04, c, 0.15 + (h - 0.3) / 2, d / 2 - 0.025);
      addBox(g, 0xc0392b, 0.08, 0.05, 0.02, c + dw / 2 - 0.1, 1.05, d / 2 + 0.005, { emissive: 0x550000 });
      addBox(g, 0xbdc3c7, 0.03, 0.12, 0.03, c + dw / 2 - 0.1, 0.95, d / 2 + 0.01); // rokturis
    } else {
      // durvis atvērtas uz iekšu (90°) pie labās malas
      addBox(g, 0x5d7a99, 0.04, h - 0.3, dw - 0.04, c + dw / 2 - 0.03, 0.15 + (h - 0.3) / 2, d / 2 - 0.05 - (dw - 0.04) / 2);
      addBox(g, 0x27ae60, 0.06, 0.04, 0.04, c + dw / 2 - 0.03, 1.0, d / 2 - 0.05 - dw + 0.12); // aizbīdnis (brīvs)
    }
    toiletBowl(g, c, -d / 2 + 0.35);
    addCyl(g, 0xdfe6e9, 0.07, 0.1, c + 0.38, 0.75, -d / 2 + 0.08, 'z'); // papīra turētājs
  }
  addBox(g, 0xb0bec5, w, 0.04, 0.06, 0, h, d / 2 - 0.03); // augšējā sija
}

function urinals(g, e) {
  const { w, d } = e;
  const n = e.count ?? 3;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * (w / n);
    addBox(g, 0xf4f6f6, 0.4, 0.6, 0.3, x, 0.85, -d / 2 + 0.15);
    addBox(g, 0xe3e8ea, 0.32, 0.4, 0.05, x, 0.85, -d / 2 + 0.31);
    addCyl(g, 0xbdc3c7, 0.02, 0.35, x, 1.35, -d / 2 + 0.05, 'y');
    if (i < n - 1) addBox(g, 0x7a8fa6, 0.04, 0.8, 0.42, x + w / n / 2, 1.0, -d / 2 + 0.21); // starpsieniņa
  }
}

function washbasins(g, e) {
  const { w, d, h } = e;
  const n = e.count ?? 3;
  addBox(g, 0xd5d8dc, w, 0.06, d, 0, h - 0.03, 0); // virsma
  addBox(g, 0x95a5a6, w, h - 0.1, 0.04, 0, (h - 0.1) / 2, -d / 2 + 0.03);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * (w / n);
    addCyl(g, 0xf4f6f6, 0.2, 0.08, x, h - 0.02, 0.03, 'y');
    addCyl(g, 0xbdc3c7, 0.02, 0.22, x, h + 0.1, -d / 2 + 0.1, 'y');
    addBox(g, 0xbdc3c7, 0.03, 0.03, 0.14, x, h + 0.2, -d / 2 + 0.16);
    addBox(g, 0xa9cce3, w / n - 0.15, 0.7, 0.02, x, h + 0.75, -d / 2 + 0.01, { emissive: 0x1d2e3a }); // spogulis
  }
  addBox(g, 0xecf0f1, 0.25, 0.3, 0.15, w / 2 + 0.2, 1.3, -d / 2 + 0.08); // roku žāvētājs
}

/** Virtuves darba virsma ar izlietni, krānu, mikroviļņu krāsnīm un augšējiem skapīšiem. */
function kitchenCounter(g, e) {
  const { w, d, h } = e;
  addBox(g, 0xf0ede6, w, h - 0.05, d - 0.03, 0, (h - 0.05) / 2, -0.015); // skapji
  for (let i = 0; i < Math.round(w / 0.6); i++) {
    const x = -w / 2 + 0.3 + i * 0.6;
    addBox(g, 0xd9d3c7, 0.56, h - 0.2, 0.01, x, (h - 0.05) / 2, d / 2 - 0.02);
    addBox(g, 0x7f8c8d, 0.12, 0.02, 0.02, x, h - 0.2, d / 2);
  }
  addBox(g, 0x4b4f54, w, 0.05, d, 0, h - 0.025, 0); // darba virsma
  // izlietne ar krānu (kreisajā pusē)
  const sx = -w / 2 + 0.7;
  addBox(g, 0xc9cfd4, 0.6, 0.02, 0.42, sx, h + 0.005, 0.02);
  addBox(g, 0x7f8c8d, 0.52, 0.01, 0.34, sx, h + 0.012, 0.02);
  addCyl(g, 0xbdc3c7, 0.02, 0.3, sx, h + 0.15, -d / 2 + 0.08, 'y');
  addBox(g, 0xbdc3c7, 0.03, 0.03, 0.2, sx, h + 0.3, -d / 2 + 0.17);
  // mikroviļņu krāsnis (2)
  for (const x of [w / 2 - 0.45, w / 2 - 1.1]) {
    addBox(g, 0x2d3436, 0.5, 0.3, 0.38, x, h + 0.15, -0.05);
    addBox(g, 0x111111, 0.3, 0.2, 0.01, x - 0.06, h + 0.15, 0.14, { emissive: 0x050505 });
    addBox(g, 0x00d084, 0.08, 0.03, 0.01, x + 0.17, h + 0.24, 0.14, { emissive: 0x00a060 });
  }
  addBox(g, 0xffffff, 0.3, 0.25, 0.25, 0.1, h + 0.13, -0.05); // tējkanna / kafijas kanna
  // augšējie skapīši
  addBox(g, 0xf0ede6, w, 0.7, 0.35, 0, h + 0.95, -d / 2 + 0.18);
  for (let i = 0; i < Math.round(w / 0.6); i++) addBox(g, 0xd9d3c7, 0.56, 0.62, 0.01, -w / 2 + 0.3 + i * 0.6, h + 0.95, -d / 2 + 0.36);
  const lab = makeI18nText([{ key: 'world.kitchen' }], { width: 1.2, aspect: 6, color: '#2d3436' });
  lab.position.set(0, h + 1.4, -d / 2 + 0.37);
  g.add(lab);
}

// --- Sheetmetal workshop
/** Lokšņu metāla darbagalds: bieza virsma, skrūvspīles, metāla loksne, āmuri, šķēres, kniedētājs. */
function smBench(g, e) {
  const { w, d, h } = e;
  addBox(g, 0x5d6d7e, w, 0.08, d, 0, h - 0.04, 0);
  for (const x of [-w / 2 + 0.08, w / 2 - 0.08]) for (const z of [-d / 2 + 0.08, d / 2 - 0.08]) addBox(g, 0x34495e, 0.08, h - 0.08, 0.08, x, (h - 0.08) / 2, z);
  addBox(g, 0x34495e, w - 0.2, 0.04, d - 0.2, 0, 0.18, 0);
  addBox(g, 0xc0c6cc, 1.1, 0.01, 0.7, -0.25, h + 0.006, 0.05); // alumīnija loksne
  addBox(g, 0x2c3e50, 0.18, 0.16, 0.24, w / 2 - 0.2, h + 0.08, d / 2 - 0.2); // skrūvspīles
  addBox(g, 0x7f8c8d, 0.3, 0.05, 0.08, w / 2 - 0.2, h + 0.17, d / 2 - 0.2);
  addBox(g, 0x8e5a2b, 0.05, 0.05, 0.32, 0.55, h + 0.03, -0.2); // āmura kāts
  addBox(g, 0x2d3436, 0.12, 0.08, 0.06, 0.55, h + 0.04, -0.38);
  addBox(g, 0xc0392b, 0.18, 0.03, 0.05, 0.8, h + 0.02, 0.15); // šķēres
  addBox(g, 0xf1c40f, 0.07, 0.25, 0.22, -0.95, h + 0.12, -0.3); // kniedētājs
  addBox(g, 0x2c3e50, 0.25, 0.1, 0.1, -0.7, h + 0.05, -0.35); // urbis
}

/** Materiālu plaukts: vertikālas lokšņu nodalījumi un stieņi / profili augšā. */
function sheetRack(g, e) {
  const { w, d, h } = e;
  for (const x of [-w / 2 + 0.04, 0, w / 2 - 0.04]) addBox(g, 0xd35400, 0.08, h, d, x, h / 2, 0);
  addBox(g, 0xd35400, w, 0.08, d, 0, 0.1, 0);
  for (let i = 0; i < 10; i++) {
    const x = -w / 2 + 0.2 + i * ((w - 0.4) / 9);
    const sh = 1.1 + (i % 3) * 0.15;
    addBox(g, i % 2 ? 0xbfc5ca : 0xd0d5d9, 0.02, sh, d - 0.15, x, 0.15 + sh / 2, 0);
  }
  for (let k = 0; k < 2; k++) {
    const y = 1.6 + k * 0.4;
    addBox(g, 0xd35400, w, 0.05, d, 0, y, 0);
    for (let i = 0; i < 6; i++) addCyl(g, 0xaab7b8, 0.025, w - 0.1, 0, y + 0.07, -d / 2 + 0.12 + i * 0.12, 'x');
  }
}

/** Lokšņu liekšanas prese (brake): masīvs korpuss, augšējā sija, kāju pedālis. */
function metalBrake(g, e) {
  const { w, d, h } = e;
  for (const x of [-w / 2 + 0.15, w / 2 - 0.15]) addBox(g, 0x2e86c1, 0.3, h, d, x, h / 2, 0);
  addBox(g, 0x5d6d7e, w - 0.3, 0.15, d * 0.6, 0, h * 0.62, 0.05);
  addBox(g, 0x7f8c8d, w - 0.3, 0.2, 0.15, 0, h * 0.78, -0.1);
  addBox(g, 0x2e86c1, w, 0.15, d, 0, h - 0.07, 0);
  addBox(g, 0xf1c40f, 0.3, 0.05, 0.25, 0, 0.05, d / 2 - 0.1);
  addBox(g, 0xc0392b, 0.06, 0.06, 0.02, w / 2 - 0.15, h * 0.75, d / 2 + 0.01, { emissive: 0x550000 });
}

/** Giljotīnas šķēres: galds ar nažu siju un atbalsta rokām. */
function metalShear(g, e) {
  const { w, d, h } = e;
  addBox(g, 0x27ae60, w, h * 0.75, d * 0.6, 0, (h * 0.75) / 2, -d * 0.2);
  addBox(g, 0x5d6d7e, w, 0.05, d, 0, h * 0.78, 0);
  addBox(g, 0x95a5a6, w - 0.1, 0.12, 0.08, 0, h * 0.92, -0.1);
  for (const x of [-w / 2 + 0.2, w / 2 - 0.2]) addBox(g, 0x7f8c8d, 0.04, 0.04, 0.5, x, h * 0.78, d / 2 + 0.2);
  addBox(g, 0xf1c40f, w, 0.02, 0.04, 0, h * 0.8, d / 2);
}

/** Instrumentu dēlis pie sienas (perforēts), ar instrumentiem. Pamats y = mountY (piestiprināts). */
function toolBoard(g, e) {
  const { w, h } = e;
  const y0 = e.mountY ?? 1.0;
  const bh = h - y0;
  addBox(g, 0xd5c4a1, w, bh, 0.03, 0, y0 + bh / 2, 0);
  const r = rng(hashString(e.id));
  const cols = [0xc0392b, 0x2c3e50, 0x7f8c8d, 0xf39c12, 0x2980b9];
  for (let i = 0; i < 14; i++) {
    const x = -w / 2 + 0.15 + r() * (w - 0.3);
    const y = y0 + 0.15 + r() * (bh - 0.35);
    const long = r() < 0.5;
    addBox(g, cols[i % cols.length], long ? 0.04 : 0.16, long ? 0.28 : 0.06, 0.03, x, y, 0.03);
  }
  const lab = makeI18nText([{ key: 'world.toolBoard' }], { width: 1.0, aspect: 6, color: '#2d3436' });
  lab.position.set(0, h - 0.1, 0.02);
  g.add(lab);
}

/**
 * Retro plakāts (garāžas interjera parodija): mazdetalizēts, stilizēts tēls peldkostīmā ar bikini, saule un
 * palmas vienkāršās figūrās. Zīmēts uz kanvas; bez detaļām.
 */
function poster(g, e) {
  const { w, h } = e;
  const y0 = e.mountY ?? 1.3;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 352;
  const x = c.getContext('2d');
  const grd = x.createLinearGradient(0, 0, 0, 352);
  grd.addColorStop(0, '#f6a04d'); grd.addColorStop(0.55, '#f9d29d'); grd.addColorStop(0.56, '#6fb7c9'); grd.addColorStop(1, '#3d8fa6');
  x.fillStyle = grd; x.fillRect(0, 0, 256, 352);
  x.fillStyle = '#fff3b0'; x.beginPath(); x.arc(190, 70, 34, 0, Math.PI * 2); x.fill(); // saule
  x.fillStyle = '#3b2a1a'; x.fillRect(28, 120, 8, 150); // palma
  x.fillStyle = '#2e7d32';
  for (const a of [-0.9, -0.3, 0.3, 0.9]) { x.save(); x.translate(32, 122); x.rotate(a); x.fillRect(0, -6, 60, 12); x.restore(); }
  // stilizēts tēls: vienkāršas formas (galva, mati, ķermenis, rokas, kājas) – bez detaļām
  const skin = '#e8b48a';
  x.fillStyle = '#7a3e1d'; x.beginPath(); x.ellipse(128, 118, 26, 30, 0, 0, Math.PI * 2); x.fill(); // mati
  x.fillStyle = skin; x.beginPath(); x.arc(128, 122, 18, 0, Math.PI * 2); x.fill(); // galva
  x.fillRect(121, 138, 14, 12); // kakls
  x.beginPath(); x.moveTo(104, 150); x.lineTo(152, 150); x.lineTo(146, 210); x.lineTo(110, 210); x.closePath(); x.fill(); // rumpis
  x.beginPath(); x.moveTo(110, 205); x.lineTo(146, 205); x.lineTo(150, 232); x.lineTo(106, 232); x.closePath(); x.fill(); // gurni
  x.save(); x.translate(152, 152); x.rotate(-2.4); x.fillRect(0, -6, 52, 12); x.restore(); // roka pie galvas
  x.save(); x.translate(104, 154); x.rotate(1.9); x.fillRect(0, -6, 56, 12); x.restore();
  x.fillRect(110, 230, 15, 80); x.fillRect(132, 230, 15, 80); // kājas
  x.fillStyle = '#d7263d'; // bikini (sarkans ar baltiem punktiem)
  x.fillRect(106, 160, 20, 14); x.fillRect(130, 160, 20, 14);
  x.beginPath(); x.moveTo(108, 214); x.lineTo(148, 214); x.lineTo(128, 236); x.closePath(); x.fill();
  x.fillStyle = '#ffffff'; for (const [px, py] of [[112, 166], [140, 168], [124, 220], [134, 219]]) { x.beginPath(); x.arc(px, py, 2, 0, 7); x.fill(); }
  x.fillStyle = '#1d3557'; x.font = 'bold 30px serif'; x.textAlign = 'center';
  x.fillText('RIVET ROSIE', 128, 36);
  x.font = 'italic 15px serif'; x.fillText('Sheetmetal Calendar 1957', 128, 336);
  x.strokeStyle = '#fdf0d5'; x.lineWidth = 8; x.strokeRect(4, 4, 248, 344);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h - y0), new THREE.MeshLambertMaterial({ map: tex }));
  m.position.set(0, y0 + (h - y0) / 2, 0.02);
  g.add(m);
  addBox(g, 0xbca37f, w + 0.04, h - y0 + 0.04, 0.015, 0, y0 + (h - y0) / 2, 0.005);
}

// --- Avionics room
/** Plaukts ar redzamiem zemējuma vadiem (zaļi dzelteni, saritināti) un kastēm. */
function wireShelf(g, e) {
  const { w, d, h } = e;
  for (const x of [-w / 2 + 0.03, w / 2 - 0.03]) for (const z of [-d / 2 + 0.03, d / 2 - 0.03]) addBox(g, SHELF_STEEL, 0.05, h, 0.05, x, h / 2, z);
  const ys = [0.15, 0.75, 1.35, 1.95];
  for (const y of ys) addBox(g, 0x9aa0a6, w, 0.03, d, 0, y, 0);
  const gy = new THREE.MeshLambertMaterial({ color: 0x2ecc71 });
  const yl = new THREE.MeshLambertMaterial({ color: 0xf1c40f });
  // saritināti zemējuma vadi (tori) uz plauktiem un piekārti pie priekšējās malas
  // v20: lru – plauktos avionikas bloki (LRU) divos vidējos līmeņos, vadi – tikai augšā
  if (e.lru) {
    addLRUs(g, w, d, [0.75, 1.35], hashString(e.id || 'lru'));
    const lt = makeI18nText([{ key: 'world.avionicsLru' }], { width: Math.min(1.4, w - 0.1), aspect: 7, color: '#ffffff', bg: '#1f3b63' });
    lt.position.set(0, 1.3, d / 2 + 0.02);
    g.add(lt);
  }
  for (const [k, y] of (e.lru ? [[2, 1.95]] : [[0, 0.75], [1, 1.35], [2, 1.95]])) {
    for (let i = 0; i < 3; i++) {
      const tor = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.018, 6, 18), (i + k) % 2 ? gy : yl);
      tor.rotation.x = Math.PI / 2;
      tor.position.set(-w / 2 + 0.3 + i * (w - 0.6) / 2, y + 0.04, 0);
      g.add(tor);
      const tor2 = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.014, 6, 16), (i + k) % 2 ? yl : gy);
      tor2.rotation.x = Math.PI / 2;
      tor2.position.set(-w / 2 + 0.3 + i * (w - 0.6) / 2, y + 0.075, 0);
      g.add(tor2);
    }
  }
  for (let i = 0; i < 5; i++) {
    const x = -w / 2 + 0.2 + i * ((w - 0.4) / 4);
    addCyl(g, i % 2 ? 0x2ecc71 : 0xf1c40f, 0.012, 0.5, x, 1.1, d / 2 + 0.01, 'y'); // nokareni vadi
    addBox(g, 0x7f8c8d, 0.05, 0.04, 0.03, x, 0.85, d / 2 + 0.01); // krokodilskava
  }
  addBox(g, 0x2c3e50, 0.4, 0.2, 0.3, 0.4, 0.27, 0);
  addBox(g, 0x2c3e50, 0.4, 0.2, 0.3, -0.3, 0.27, 0);
  const lab = makeI18nText([{ key: 'world.groundCables' }], { width: Math.min(1.4, w - 0.1), aspect: 7, color: '#ffffff', bg: '#1e8449' });
  lab.position.set(0, h - 0.12, d / 2 + 0.02);
  g.add(lab);
}

/** Bonding Station (ESD zemēšanas punkts pie sienas): panelis ar zemējuma ligzdām, aproces vadi, uzraksts. */
function bondingStation(g, e) {
  const { w, h } = e;
  const y0 = e.mountY ?? 0.8;
  const bh = h - y0;
  addBox(g, 0xf1c40f, w, bh, 0.04, 0, y0 + bh / 2, 0);
  addBox(g, 0x1b1b1b, w - 0.08, bh - 0.4, 0.02, 0, y0 + (bh - 0.4) / 2 + 0.04, 0.025);
  for (let i = 0; i < 4; i++) {
    const x = -w / 2 + 0.2 + i * ((w - 0.4) / 3);
    addCyl(g, 0xbdc3c7, 0.03, 0.03, x, y0 + 0.45, 0.04, 'z'); // ligzda
    addCyl(g, 0x2ecc71, 0.012, 0.4, x, y0 + 0.22, 0.05, 'y'); // aproces vads
    addBox(g, 0x2c3e50, 0.07, 0.03, 0.05, x, y0 + 0.02, 0.06);
  }
  const lab = makeI18nText([{ key: 'world.bondingStation' }], { width: w - 0.06, aspect: 4, color: '#1b1b1b', bg: '#f1c40f' });
  lab.position.set(0, h - 0.2, 0.05);
  g.add(lab);
}

// --- Drošība
/** Ugunsdzēšamais aparāts uz sienas kronšteina + sarkana zīme virs tā. Priekša = +z (prom no sienas). */
function extinguisher(g, e) {
  const y0 = e.mountY ?? 0.85;
  addBox(g, 0x555555, 0.25, 0.12, 0.05, 0, y0 + 0.5, 0.025); // kronšteins
  addCyl(g, 0xd0021b, 0.09, 0.55, 0, y0 + 0.3, 0.14, 'y');
  addCyl(g, 0x1b1b1b, 0.035, 0.1, 0, y0 + 0.62, 0.14, 'y');
  addBox(g, 0x1b1b1b, 0.14, 0.03, 0.03, 0.03, y0 + 0.68, 0.14);
  addBox(g, 0x1b1b1b, 0.02, 0.3, 0.02, 0.1, y0 + 0.45, 0.2); // šļūtene
  addBox(g, 0xffffff, 0.12, 0.14, 0.005, 0, y0 + 0.32, 0.232);
  const lab = makeI18nText([{ key: 'world.extinguisherShort' }, { key: 'world.extinguisher' }], { width: 0.42, aspect: 1, color: '#ffffff', bg: '#c0392b' });
  lab.position.set(0, y0 + 1.15, 0.02);
  g.add(lab);
  const id = makeI18nText([e.id], { width: 0.3, aspect: 3, color: '#ffffff', bg: '#2d3436' });
  id.position.set(0, y0 + 0.85, 0.02);
  g.add(id);
}

/** Pirmās palīdzības skapītis (zaļš ar baltu krustu). Priekša = +z. */
function firstAid(g, e) {
  const { w, d, h } = e;
  const y0 = e.mountY ?? 1.2;
  addBox(g, 0x1e8449, w, h, d, 0, y0 + h / 2, d / 2);
  addBox(g, 0xffffff, 0.3, 0.09, 0.01, 0, y0 + h / 2, d + 0.005);
  addBox(g, 0xffffff, 0.09, 0.3, 0.01, 0, y0 + h / 2, d + 0.005);
  addBox(g, 0xdfe6e9, 0.04, 0.12, 0.03, w / 2 - 0.06, y0 + h / 2, d + 0.015);
  const lab = makeI18nText([{ key: 'world.firstAid' }], { width: 0.6, aspect: 4, color: '#ffffff', bg: '#1e8449' });
  lab.position.set(0, y0 + h + 0.15, 0.02);
  g.add(lab);
  const id = makeI18nText([e.id], { width: 0.3, aspect: 3, color: '#ffffff', bg: '#2d3436' });
  id.position.set(0, y0 - 0.12, 0.02);
  g.add(id);
}

/** Sēdošs tēls pie datorgalda (avioniķis). Lokāli skatās uz +z; novieto krēsla vietā. */
function seatedPerson(look) {
  // zolīds apģērbs (Checkrunner): žakete ar baltu kreklu V izgriezumā un kaklasaiti (look.collar / look.tie) –
  // vecajās konfigurācijās bez top tiek pārvērsts par uzvalku (character.js, top: 'suit')
  const l = look.top == null && (look.collar != null || look.tie != null) ? { ...look, top: 'suit', jacket: look.shirt, feet: 'shoes' } : look;
  const p = new Humanoid(l);
  p.root.name = 'seated-worker';
  p.sit(0.48);
  return p.root;
}

// ---------------------------------------------------------------- v12: sauna, urbju automāts, pacēlāji
const PINE = 0xd9b77e;
const PINE_DARK = 0xb98a4e;

/**
 * Divpakāpju pirts lāva: apakšējā pakāpe priekšā (0,45 m), augšējā aizmugurē (0,9 m), dēlīšu virsmas ar spraugām,
 * balsti, atzveltnes dēļi pie sienas (−z). Priekša = +z.
 */
function saunaBench(g, e) {
  const { w, d } = e;
  const slats = (y, z0, z1) => {
    const n = Math.max(3, Math.round((z1 - z0) / 0.11));
    const sd = (z1 - z0) / n;
    for (let i = 0; i < n; i++) addBox(g, PINE, w, 0.03, sd - 0.015, 0, y, z0 + sd * (i + 0.5));
    for (const x of [-w / 2 + 0.05, -w / 6, w / 6, w / 2 - 0.05]) addBox(g, PINE_DARK, 0.05, 0.06, z1 - z0, x, y - 0.045, (z0 + z1) / 2);
  };
  const zSplit = d / 2 - 0.55; // apakšējā pakāpe: zSplit … d/2
  slats(0.45, zSplit, d / 2);
  slats(0.9, -d / 2 + 0.02, zSplit);
  // balsti
  for (const x of [-w / 2 + 0.05, w / 2 - 0.05, 0]) {
    addBox(g, PINE_DARK, 0.06, 0.42, 0.06, x, 0.21, d / 2 - 0.05);
    addBox(g, PINE_DARK, 0.06, 0.42, 0.06, x, 0.21, zSplit + 0.05);
    addBox(g, PINE_DARK, 0.06, 0.87, 0.06, x, 0.435, zSplit - 0.05);
    addBox(g, PINE_DARK, 0.06, 0.87, 0.06, x, 0.435, -d / 2 + 0.06);
  }
  // priekšējais pakāpiena dēlis (apakšējās pakāpes vaigs) un augšējās pakāpes vaigs
  addBox(g, PINE_DARK, w, 0.3, 0.025, 0, 0.27, d / 2 - 0.012);
  addBox(g, PINE_DARK, w, 0.38, 0.025, 0, 0.67, zSplit + 0.012);
  // atzveltne pie sienas
  for (let i = 0; i < 4; i++) addBox(g, PINE, w, 0.08, 0.025, 0, 1.08 + i * 0.12, -d / 2 + 0.015);
  for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) addBox(g, PINE_DARK, 0.05, 0.6, 0.03, x, 1.2, -d / 2 + 0.03);
  // dvielis un spainītis uz lāvas
  addBox(g, 0xf4f1ea, 0.55, 0.03, 0.4, -w / 2 + 0.6, 0.93, -0.1);
  addCyl(g, PINE_DARK, 0.11, 0.18, w / 2 - 0.45, 0.55, d / 2 - 0.25, 'y');
  addCyl(g, 0x9a9a9a, 0.112, 0.02, w / 2 - 0.45, 0.6, d / 2 - 0.25, 'y');
  const lab = makeI18nText([{ key: 'world.sauna' }], { width: 0.9, aspect: 4, color: '#3b2a1a', bg: '#e8d3a8' });
  lab.position.set(0, 1.62, -d / 2 + 0.04);
  g.add(lab);
}

/** Pirts krāsns: tumšs metāla korpuss ar kvēlojošu kurtuvi, akmeņi augšā, dūmvads, koka aizsargmarga apkārt. */
function saunaStove(g, e) {
  const { w, d, h } = e;
  const bw = w - 0.36;
  const bd = d - 0.36;
  addBox(g, 0x2f3236, bw, 0.72, bd, 0, 0.42, 0); // korpuss
  addBox(g, 0x1c1e21, bw + 0.04, 0.06, bd + 0.04, 0, 0.06, 0); // kājas / pamatne
  addBox(g, 0xff7a1a, 0.22, 0.14, 0.01, 0, 0.3, bd / 2 + 0.006, { emissive: 0xc2410c }); // kurtuves lodziņš
  addBox(g, 0x7f8c8d, 0.06, 0.03, 0.03, 0.15, 0.42, bd / 2 + 0.02); // rokturis
  // akmeņu grozs un akmeņi
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) addBox(g, 0x3a3d42, 0.03, 0.22, 0.03, (x * bw) / 2, 0.88, (z * bd) / 2);
  const r = rng(hashString(e.id || 'stove'));
  for (let i = 0; i < 14; i++) {
    const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.05 + r() * 0.035), mat(r() < 0.5 ? 0x6b6e73 : 0x8a8d91));
    s.position.set((r() - 0.5) * (bw - 0.08), 0.82 + r() * 0.12, (r() - 0.5) * (bd - 0.08));
    g.add(s);
  }
  addCyl(g, 0x2f3236, 0.07, 3.3, -bw / 4, 0.78 + 1.65, -bd / 4, 'y'); // dūmvads līdz griestiem
  // koka aizsargmarga (gar abām brīvajām malām: −x un −z; pret sienām +x, +z – nav)
  for (const z of [-d / 2 + 0.03]) {
    addBox(g, PINE, w, 0.08, 0.03, 0, 0.35, z);
    addBox(g, PINE, w, 0.08, 0.03, 0, 0.75, z);
    for (const x of [-w / 2 + 0.03, 0, w / 2 - 0.03]) addBox(g, PINE_DARK, 0.04, h - 0.25, 0.04, x, (h - 0.25) / 2, z);
  }
  for (const x of [-w / 2 + 0.03]) {
    addBox(g, PINE, 0.03, 0.08, d, x, 0.35, 0);
    addBox(g, PINE, 0.03, 0.08, d, x, 0.75, 0);
    for (const z of [0, d / 2 - 0.03]) addBox(g, PINE_DARK, 0.04, h - 0.25, 0.04, x, (h - 0.25) / 2, z);
  }
}

/** Urbju izsniegšanas automāts: korpuss, apgaismots stikla logs ar urbju kasetēm, tastatūra, kartes lasītājs, nodalījums. */
function drillVending(g, e) {
  const { w, d, h } = e;
  addBox(g, 0x34495e, w, h, d, 0, h / 2, 0);
  addBox(g, 0xf2c230, w + 0.01, 0.06, d + 0.01, 0, 0.03, 0); // dzeltena pamatnes josla
  const fz = d / 2 + 0.006;
  // logs ar plauktiem un urbju kasetēm
  addBox(g, 0xdfe9f3, w - 0.36, 1.0, 0.01, -0.12, 1.15, fz, { emissive: 0x2a3a4a });
  for (let r = 0; r < 4; r++) {
    const y = 0.75 + r * 0.24;
    addBox(g, 0x95a5a6, w - 0.38, 0.015, 0.02, -0.12, y, fz + 0.01);
    for (let c = 0; c < 4; c++) {
      const x = -0.12 - (w - 0.36) / 2 + 0.1 + c * ((w - 0.56) / 3);
      addBox(g, [0xc0392b, 0x2980b9, 0x27ae60, 0xe67e22][(r + c) % 4], 0.11, 0.1, 0.012, x, y + 0.07, fz + 0.012);
      addCyl(g, 0xbdc3c7, 0.006, 0.09, x, y + 0.07, fz + 0.022, 'y');
    }
  }
  // vadības panelis labajā pusē: displejs, tastatūra, kartes lasītājs
  const px = w / 2 - 0.14;
  addBox(g, 0x0b3d2e, 0.16, 0.1, 0.01, px, 1.5, fz, { emissive: 0x0f7a4f });
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) addBox(g, 0xdfe6e9, 0.035, 0.03, 0.012, px - 0.045 + c * 0.045, 1.33 - r * 0.045, fz + 0.004);
  addBox(g, 0x1b1f24, 0.12, 0.16, 0.03, px, 1.02, fz + 0.01);
  addBox(g, 0x2ecc71, 0.03, 0.015, 0.005, px, 1.07, fz + 0.026, { emissive: 0x2ecc71 });
  // izsniegšanas nodalījums apakšā
  addBox(g, 0x111417, w - 0.3, 0.22, 0.02, 0, 0.36, fz);
  addBox(g, 0x5d6d7e, w - 0.34, 0.05, 0.03, 0, 0.46, fz + 0.012);
  // uzraksts "DRILL BITS" – augšā priekšā (liels) un abos sānos
  const key = e.labelKey || 'world.drillBits';
  const top = makeI18nText([{ key }], { width: w - 0.06, aspect: 4, color: '#1b1b1b', bg: '#f2c230' });
  top.position.set(0, h - 0.16, fz + 0.005);
  g.add(top);
  for (const s of [-1, 1]) {
    const side = makeI18nText([{ key }], { width: d - 0.1, aspect: 4, color: '#1b1b1b', bg: '#f2c230' });
    side.position.set(s * (w / 2 + 0.006), h - 0.16, 0);
    side.rotation.y = s * Math.PI / 2;
    g.add(side);
  }
  const id = makeI18nText([e.id], { width: 0.36, aspect: 3, color: '#ffffff', bg: '#2d3436' });
  id.position.set(-0.12, 0.6, fz + 0.005);
  g.add(id);
}

/**
 * Lidmašīnas pacēlājs (tripod jack) – viens atkārtoti lietojams modelis. Trīsstūrveida balstu rāmis (3 kājas ar
 * pēdām, apakšējais trīsstūris, slīpie balsti līdz cilindra apkaklei), centrālais cilindrs, izbīdāms virzulis ar
 * skrūves uzgriezni un atbalsta galvu, rokas sūknis. Augstums e.h (līdz atbalsta galvas virsmai) – pielāgojams arī
 * spēlē: group.userData.setHeight(h) pārbīda virzuli (cilindrs un rāmis paliek).
 */
function aircraftJack(g, e) {
  const R = Math.min(e.w, e.d) / 2 - 0.08; // pēdu rādiuss
  const H = e.h;
  const collar = Math.max(0.75, Math.min(2.3, H * 0.58)); // kur slīpie balsti satiekas ar cilindru
  const cylTop = collar + 0.25;
  const cylR = 0.09 + 0.02 * Math.min(1, H / 4);
  const feet = [0, 1, 2].map((k) => {
    const a = Math.PI / 2 + (k * 2 * Math.PI) / 3;
    return [Math.cos(a) * R, Math.sin(a) * R];
  });
  for (const [x, z] of feet) {
    addCyl(g, DARK, 0.11, 0.05, x, 0.025, z, 'y'); // pēda
    addBox(g, YELLOW, 0.08, 0.14, 0.08, x, 0.1, z);
    addBeam(g, YELLOW, [x, 0.16, z], [x * 0.12, collar, z * 0.12], 0.07); // slīpā kāja līdz apkaklei
    addBeam(g, YELLOW, [x, 0.14, z], [x * 0.1, 0.3, z * 0.1], 0.05); // apakšējā saite uz cilindra pamatni
  }
  for (let k = 0; k < 3; k++) {
    const [ax, az] = feet[k];
    const [bx, bz] = feet[(k + 1) % 3];
    addBeam(g, YELLOW, [ax, 0.14, az], [bx, 0.14, bz], 0.05); // apakšējais trīsstūris
  }
  addCyl(g, YELLOW, cylR, cylTop - 0.25, 0, (cylTop + 0.25) / 2, 0, 'y'); // cilindrs
  addCyl(g, DARK, cylR + 0.035, 0.08, 0, collar, 0, 'y'); // apkakle
  addCyl(g, DARK, cylR + 0.02, 0.06, 0, cylTop, 0, 'y');
  // rokas sūknis ar sviru un manometru pie pamatnes
  addBox(g, RED, 0.16, 0.14, 0.12, cylR + 0.12, 0.34, 0);
  addBeam(g, 0x9aa1a8, [cylR + 0.15, 0.42, 0], [cylR + 0.5, 0.75, 0], 0.025);
  addCyl(g, 0xf4f6f6, 0.04, 0.02, cylR + 0.12, 0.43, 0.07, 'z');
  // virzulis (izbīdāms), skrūves uzgrieznis, atbalsta galva – pārbīda setHeight()
  const ram = new THREE.Group();
  g.add(ram);
  const rodM = mat(0xd5dbe0);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(cylR * 0.6, cylR * 0.6, 1, 16), rodM);
  ram.add(rod);
  const nut = new THREE.Mesh(new THREE.CylinderGeometry(cylR + 0.03, cylR + 0.03, 0.07, 6), mat(RED));
  ram.add(nut);
  const head = new THREE.Group();
  addCyl(head, DARK, cylR * 0.9, 0.06, 0, -0.03, 0, 'y');
  addCyl(head, 0x4a4f55, cylR * 1.15, 0.03, 0, -0.005, 0, 'y'); // atbalsta paliktnis (pieskaras lidmašīnai)
  ram.add(head);
  const setHeight = (h) => {
    const top = Math.max(cylTop + 0.12, h);
    const len = top - 0.06 - cylTop;
    rod.scale.y = Math.max(0.01, len);
    rod.position.y = cylTop + len / 2;
    nut.position.y = cylTop + Math.min(0.12, len * 0.3);
    head.position.y = top;
    g.userData.jackHeight = top;
  };
  setHeight(H);
  g.userData.setHeight = setHeight;
  // uzraksts uz cilindra (id) un brīdinājuma josla
  const lab = makeI18nText([e.id], { width: 0.42, aspect: 3.2, color: '#1b1b1b', bg: '#f2c230' });
  lab.position.set(0, Math.min(collar - 0.2, 1.2), cylR + 0.012);
  g.add(lab);
  addCyl(g, RUBBER, cylR + 0.004, 0.05, 0, 0.42, 0, 'y');
}

const BUILDERS = { ...BUILDERS_V20, ...BUILDERS_V18, ...BUILDERS_V13, ...BUILDERS_V17, apuPlatform: makeApuPlatform(enginePlatform), ...BUILDERS_V14, ...BUILDERS_V15, ...BUILDERS_V16, saunaBench, saunaStove, drillVending, aircraftJack, enginePlatform, wingDock, toiletCubicles, urinals, washbasins, kitchenCounter, smBench, sheetRack, metalBrake, metalShear, toolBoard, poster, wireShelf, bondingStation, extinguisher, firstAid, desk, diningTable, meetingTable, vending, fileCabinet, platform, toolCart, workbench, shelf, partsBin, wheelStand, board, controlPanel, sink, doorPlatform, wingPlatform, crewPlatform, toolCounter, clothesRack, lockers, ...BUILDERS_V21, ...BUILDERS_V22, ...BUILDERS_V23, ...BUILDERS_V26, ...BUILDERS_V28 };

export function createProp(e, baseY = 0) {
  const g = new THREE.Group();
  const fn = BUILDERS[e.type];
  if (fn) fn(g, e);
  else addBox(g, 0xff00ff, e.w, e.h, e.d, 0, e.h / 2, 0);
  g.position.set(e.x, baseY, e.z);
  g.rotation.y = ((e.rot || 0) * Math.PI) / 180;
  g.userData.equipment = e;
  g.name = e.id;
  return g;
}
