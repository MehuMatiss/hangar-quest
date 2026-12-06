// v15 priekšmeti: ēdnīcas trauku mazgātavas (C3) līnija. Lokālās asis kā props.js: pamats y = 0, centrs (0, 0),
// platums w gar x, dziļums d gar z, priekša = +z (pret eju). Līnija veidota no segmentiem (e.segments) secībā no −x uz
// +x: netīro paplāšu galds → dziļa izlietne ar skalošanas dušu → rūpnieciskā trauku mazgājamā mašīna → tīro trauku plaukts.
import * as THREE from 'three';
import { addBox, addCyl, makeI18nText } from './common.js';

const STEEL = 0xc9cfd4;
const STEEL_DARK = 0x8f979f;
const STEEL_LEG = 0x9aa1a8;
const WHITE = 0xf4f6f6;
const TRAY = 0x8d6e63;

/** Galda kājas + apakšējais plaukts (nerūsējošs tērauds). */
function legsAndShelf(g, x0, x1, d, h) {
  for (const x of [x0 + 0.05, x1 - 0.05]) for (const z of [-d / 2 + 0.06, d / 2 - 0.06]) addBox(g, STEEL_LEG, 0.04, h, 0.04, x, h / 2, z);
  addBox(g, STEEL, x1 - x0 - 0.04, 0.025, d - 0.08, (x0 + x1) / 2, 0.22, 0);
}

function plateStack(g, x, y, z, n = 5, r = 0.11) {
  addCyl(g, WHITE, r, 0.018 * n, x, y + 0.009 * n, z, 'y');
}

/** Netīrā paplāte: šķīvis ar ēdiena atliekām, krūze, galda piederumi. */
function dirtyTray(g, x, y, z, k) {
  addBox(g, TRAY, 0.42, 0.018, 0.3, x, y + 0.009, z);
  addCyl(g, WHITE, 0.1, 0.018, x - 0.07, y + 0.03, z, 'y');
  const scraps = [0xe8c15a, 0x7b4a2a, 0x5fa83a, 0x8e1b3a];
  addBox(g, scraps[k % 4], 0.06, 0.02, 0.04, x - 0.09, y + 0.048, z + 0.02);
  addBox(g, scraps[(k + 1) % 4], 0.04, 0.015, 0.05, x - 0.04, y + 0.046, z - 0.03);
  addCyl(g, WHITE, 0.033, 0.08, x + 0.13, y + 0.058, z - 0.06, 'y');
  addBox(g, STEEL, 0.02, 0.01, 0.16, x + 0.1, y + 0.025, z + 0.06);
}

/** Netīro paplāšu galds: atkritumu tvertne ēdiena atliekām segmenta sākumā (līnijas laukumā), tad galds ar apmali un paplātēm. */
function dirtyTable(g, xs, x1, d) {
  const h = 0.9;
  // atkritumu tvertne – līnijas laukuma iekšpusē (sadursme sakrīt ar redzamo)
  addCyl(g, 0x2e7d32, 0.2, 0.62, xs + 0.22, 0.31, 0.02, 'y');
  addCyl(g, 0x1b5e20, 0.21, 0.03, xs + 0.22, 0.63, 0.02, 'y');
  const x0 = xs + 0.45;
  const cx = (x0 + x1) / 2;
  const w = x1 - x0;
  addBox(g, STEEL, w, 0.04, d, cx, h - 0.02, 0);
  addBox(g, STEEL, w, 0.06, 0.02, cx, h + 0.03, d / 2 - 0.01); // apmale priekšā
  addBox(g, STEEL, w, 0.25, 0.02, cx, h + 0.12, -d / 2 + 0.01); // aizsargmala pret sienu
  addBox(g, STEEL, 0.02, 0.06, d, x0 + 0.01, h + 0.03, 0);
  legsAndShelf(g, x0, x1, d, h - 0.04);
  // paplātes uz galda (dažas sakrautas) un uz apakšējā plaukta
  let k = 0;
  for (let i = 0; i < 3; i++) {
    const x = x0 + 0.3 + i * 0.42;
    if (x + 0.21 > x1 - 0.05) break;
    dirtyTray(g, x, h, 0.08, k++);
    if (i === 1) dirtyTray(g, x + 0.02, h + 0.06, 0.06, k++);
  }
  for (let i = 0; i < 4; i++) addBox(g, TRAY, 0.42, 0.018, 0.3, x0 + 0.35, 0.25 + i * 0.022, 0);
  // krūzes un glāzes grozā aizmugurē
  addBox(g, 0x2c3e50, 0.5, 0.1, 0.25, x1 - 0.35, h + 0.05, -d / 2 + 0.17);
  for (let i = 0; i < 6; i++) addCyl(g, WHITE, 0.03, 0.08, x1 - 0.53 + (i % 3) * 0.17, h + 0.14, -d / 2 + 0.11 + Math.floor(i / 3) * 0.12, 'y');
}

/** Dziļa izlietne ar skalošanas dušu (pre-rinse): stāvcaurule, atspere, dušas galva, nolietne uz mašīnas pusi. */
function rinseSink(g, x0, x1, d) {
  const h = 0.9;
  const t = 0.03;
  const bw = 0.6; // izlietnes trauks
  const bx = x0 + 0.08 + bw / 2;
  const cx = (x0 + x1) / 2;
  const w = x1 - x0;
  // korpuss / kājas
  legsAndShelf(g, x0, x1, d, h - 0.04);
  // virsma (nolietne) visā garumā, izņemot izlietni
  const dbx0 = bx + bw / 2;
  addBox(g, STEEL, x1 - dbx0, 0.04, d, (dbx0 + x1) / 2, h - 0.02, 0);
  for (let i = 0; i < 5; i++) addBox(g, 0xb3bac0, x1 - dbx0 - 0.1, 0.004, 0.012, (dbx0 + x1) / 2, h + 0.001, -d / 2 + 0.15 + i * 0.1);
  addBox(g, STEEL, 0.08, 0.04, d, x0 + 0.04, h - 0.02, 0);
  // dziļais trauks (0,4 m)
  const bd = d - 0.12;
  const deep = 0.4;
  addBox(g, STEEL, bw, t, bd, bx, h - deep, 0);
  addBox(g, 0x7f878e, bw - 2 * t, 0.005, bd - 2 * t, bx, h - deep + 0.02, 0);
  addBox(g, STEEL, bw, deep, t, bx, h - deep / 2, bd / 2);
  addBox(g, STEEL, bw, deep, t, bx, h - deep / 2, -bd / 2);
  for (const x of [bx - bw / 2, bx + bw / 2]) addBox(g, STEEL, t, deep, bd, x, h - deep / 2, 0);
  addBox(g, STEEL, w, 0.04, 0.04, cx, h - 0.02, d / 2 - 0.02); // priekšējā mala
  addBox(g, STEEL, w, 0.3, 0.02, cx, h + 0.15, -d / 2 + 0.01); // aizsargmala pret sienu
  // trauku grozs uz nolietnes (gatavs bīdīšanai mašīnā)
  addBox(g, 0x34495e, 0.5, 0.08, 0.5, x1 - 0.32, h + 0.04, 0.02);
  for (let i = 0; i < 4; i++) addCyl(g, WHITE, 0.1, 0.012, x1 - 0.47 + i * 0.1, h + 0.13, 0.02, 'x');
  // skalošanas duša: stāvcaurule no sienas, kronšteins, atspere, dušas galva virs izlietnes
  const px = bx;
  const pz = -d / 2 + 0.08;
  addCyl(g, STEEL, 0.018, 0.75, px, h + 0.45, pz, 'y');
  addBox(g, STEEL_DARK, 0.07, 0.04, 0.08, px, h + 0.82, pz - 0.02); // sienas kronšteins
  addBox(g, 0xc0392b, 0.05, 0.03, 0.03, px - 0.07, h + 0.12, pz + 0.02); // karstais
  addBox(g, 0x2b6fc9, 0.05, 0.03, 0.03, px + 0.07, h + 0.12, pz + 0.02); // aukstais
  addCyl(g, STEEL, 0.012, 0.2, px, h + 0.12, pz + 0.1, 'z'); // pildkrāns
  for (let i = 0; i < 9; i++) {
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.006, 6, 14), new THREE.MeshLambertMaterial({ color: STEEL_DARK }));
    coil.rotation.x = Math.PI / 2;
    coil.position.set(px, h + 0.42 + i * 0.03, pz + 0.12);
    g.add(coil);
  }
  addCyl(g, 0x3b4046, 0.012, 0.22, px, h + 0.3, pz + 0.12, 'y'); // šļūtene
  addCyl(g, STEEL_DARK, 0.04, 0.09, px, h + 0.17, pz + 0.12, 'y'); // dušas galva
  addBox(g, 0x2b2f33, 0.07, 0.02, 0.025, px + 0.05, h + 0.2, pz + 0.12); // rokturis
  addCyl(g, STEEL, 0.01, 0.42, px, h + 0.82, pz + 0.06, 'z'); // augšējā konsole
}

/** Rūpnieciskā (kupola tipa) trauku mazgājamā mašīna: korpuss, paceļams kupols, vadības panelis, grozs iekšā. */
function dishwasher(g, x0, x1, d) {
  const cx = (x0 + x1) / 2;
  const w = x1 - x0;
  const base = 0.85;
  addBox(g, STEEL, w, base, d - 0.05, cx, base / 2, -0.025);
  addBox(g, 0xb3bac0, w - 0.06, base - 0.25, 0.01, cx, 0.45, d / 2 - 0.05); // priekšējais panelis
  addBox(g, 0x3b4046, w, 0.06, d - 0.05, cx, 0.03, -0.025); // cokols
  addBox(g, STEEL, w, 0.03, d, cx, base + 0.015, 0); // darba virsma / ieeja
  // kupols (pacelts – grozs redzams)
  const hood = 0.62;
  const lift = 0.36;
  const y0 = base + lift;
  addBox(g, STEEL, w - 0.02, 0.03, d - 0.1, cx, y0 + hood, -0.04);
  addBox(g, STEEL, w - 0.02, hood, 0.02, cx, y0 + hood / 2, -d / 2 + 0.06);
  addBox(g, STEEL, w - 0.02, hood, 0.02, cx, y0 + hood / 2, d / 2 - 0.06);
  addBox(g, STEEL_DARK, w * 0.5, 0.03, 0.04, cx, y0 + 0.08, d / 2 - 0.03); // kupola rokturis
  // vadotnes / statņi
  for (const x of [x0 + 0.03, x1 - 0.03]) addBox(g, STEEL_DARK, 0.03, lift + hood, 0.04, x, base + (lift + hood) / 2, -d / 2 + 0.1);
  // tvaika nosūcējs augšā
  addBox(g, STEEL, 0.3, 0.2, 0.3, cx, y0 + hood + 0.12, -d / 2 + 0.2);
  addCyl(g, STEEL_DARK, 0.08, 0.06, cx, y0 + hood + 0.25, -d / 2 + 0.2, 'y');
  // grozs ar šķīvjiem iekšā (uz rāmja)
  addBox(g, 0x34495e, w - 0.2, 0.08, d - 0.25, cx, base + 0.07, -0.02);
  for (let i = 0; i < 5; i++) addCyl(g, WHITE, 0.1, 0.012, x0 + 0.2 + i * ((w - 0.4) / 4), base + 0.17, -0.02, 'x');
  // vadības panelis (displejs, pogas) un uzraksts
  addBox(g, 0x2b2f33, 0.36, 0.14, 0.02, cx, 0.72, d / 2 - 0.035);
  addBox(g, 0x1abc9c, 0.14, 0.06, 0.005, cx - 0.08, 0.73, d / 2 - 0.023, { emissive: 0x0e6655 });
  addCyl(g, 0x27ae60, 0.02, 0.01, cx + 0.06, 0.73, d / 2 - 0.022, 'z');
  addCyl(g, 0xc0392b, 0.02, 0.01, cx + 0.12, 0.73, d / 2 - 0.022, 'z');
  // pievadi pie sienas (ūdens, tvaika izvads)
  addCyl(g, 0xd7dbde, 0.025, 1.4, x1 - 0.12, base + 0.7, -d / 2 + 0.04, 'y');
}

/** Tīro trauku plaukts: 4 režģa plaukti ar šķīvju kaudzēm, krūzēm, glāzēm un paplātēm. */
function cleanShelf(g, x0, x1, dShelf, d) {
  const z = -d / 2 + dShelf / 2;
  const w = x1 - x0;
  const cx = (x0 + x1) / 2;
  const H = 1.85;
  for (const x of [x0 + 0.02, x1 - 0.02]) for (const dz of [-dShelf / 2 + 0.02, dShelf / 2 - 0.02]) addCyl(g, 0xbfc5ca, 0.013, H, x, H / 2, z + dz, 'y');
  const ys = [0.18, 0.62, 1.06, 1.5];
  for (const y of ys) {
    addBox(g, 0xc3c9ce, w, 0.015, dShelf, cx, y, z);
    for (let i = 0; i < 6; i++) addBox(g, 0xaab1b7, w, 0.008, 0.008, cx, y + 0.01, z - dShelf / 2 + 0.05 + i * ((dShelf - 0.1) / 5));
  }
  // apakšā – tīrās paplātes; 2. – šķīvju kaudzes; 3. – krūzes; 4. – glāzes un bļodiņas
  for (let i = 0; i < 2; i++) for (let k = 0; k < 6; k++) addBox(g, TRAY, 0.42, 0.018, 0.3, x0 + 0.3 + i * 0.6, ys[0] + 0.02 + k * 0.022, z);
  for (let i = 0; i < 5; i++) plateStack(g, x0 + 0.17 + i * ((w - 0.34) / 4), ys[1] + 0.01, z, 7 + (i % 3));
  for (let i = 0; i < 12; i++) addCyl(g, WHITE, 0.035, 0.09, x0 + 0.12 + (i % 6) * ((w - 0.24) / 5), ys[2] + 0.055, z - 0.1 + Math.floor(i / 6) * 0.18, 'y');
  const glass = new THREE.MeshLambertMaterial({ color: 0xd6eaf8, transparent: true, opacity: 0.6 });
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.026, 0.11, 10), glass);
    m.position.set(x0 + 0.1 + (i % 5) * ((w - 0.6) / 4), ys[3] + 0.065, z - 0.08 + Math.floor(i / 5) * 0.16);
    g.add(m);
  }
  for (let i = 0; i < 3; i++) addCyl(g, WHITE, 0.07, 0.05 * 3, x1 - 0.3 + 0.0 * i, ys[3] + 0.01 + 0.075, z - 0.1 + i * 0.1, 'y');
}

/**
 * Trauku mazgāšanas līnija. e.segments – [{ kind, w }] secībā no −x uz +x (kind: dirtyTable | rinseSink |
 * dishwasher | gap | cleanShelf). Virs netīrā un tīrā gala pie sienas – uzraksti (world.dish.*), lai plūsma ir
 * saprotama jau no durvīm.
 */
function dishLine(g, e) {
  const { w, d } = e;
  let x = -w / 2;
  for (const s of e.segments || []) {
    const x0 = x;
    const x1 = x + s.w;
    x = x1;
    if (s.kind === 'dirtyTable') dirtyTable(g, x0, x1, d);
    else if (s.kind === 'rinseSink') rinseSink(g, x0, x1, d);
    else if (s.kind === 'dishwasher') dishwasher(g, x0, x1, d);
    else if (s.kind === 'cleanShelf') cleanShelf(g, x0, x1, s.depth ?? 0.55, d);
    if (s.labelKey) {
      const lw = Math.min(1.2, s.w * 0.85);
      const lab = makeI18nText([{ key: s.labelKey }], { width: lw, aspect: lw / 0.22, color: '#ffffff', bg: s.labelBg ?? '#1f3b63' });
      lab.position.set((x0 + x1) / 2, s.labelY ?? 2.15, -d / 2 + 0.012);
      g.add(lab);
    }
  }
}

export const BUILDERS_V15 = { dishLine };
