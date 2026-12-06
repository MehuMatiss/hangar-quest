// v14 priekšmeti: ēdnīcas pašapkalpošanās lete (ēdiens, paplātes, aizsargstikls, ēdienkarte), self-checkout kase,
// dušas kabīne un atsevišķa tualete pie pirts. Lokālās asis kā props.js: pamats y = 0, centrs (0, 0), platums w gar x,
// dziļums d gar z, priekša = +z (pret pircēju / ieeju).
import * as THREE from 'three';
import { addBox, addCyl, makeI18nText } from './common.js';

const STEEL = 0xb9c1c8;
const STEEL_DARK = 0x8f979f;
const DARK = 0x2b2f33;
const WHITE = 0xf4f6f6;

/** Ēdiena kaudzīte gastronomijas traukā (vairākas mazas formas, lai no tālienes izskatās pēc ēdiena). */
function foodPan(g, x, z, kind) {
  addBox(g, STEEL_DARK, 0.52, 0.07, 0.34, x, 0.875, z); // trauks iedobē
  const C = { potato: 0xe8c15a, salad: 0x5fa83a, meat: 0x7b4a2a, rice: 0xf1ead2, carrot: 0xe67e22, fish: 0xd9c7a8, peas: 0x6fae2f, beet: 0x8e1b3a };
  const col = C[kind] ?? 0xcccccc;
  addBox(g, col, 0.46, 0.03, 0.28, x, 0.915, z);
  // gabaliņi virspusē
  for (let i = 0; i < 6; i++) {
    const px = x - 0.17 + (i % 3) * 0.17;
    const pz = z - 0.07 + Math.floor(i / 3) * 0.14;
    if (kind === 'meat' || kind === 'potato' || kind === 'fish') addBox(g, col, 0.1, 0.04, 0.07, px, 0.945, pz);
    else addCyl(g, col, 0.035, 0.03, px, 0.94, pz, 'y');
  }
  if (kind === 'salad') for (let i = 0; i < 4; i++) addCyl(g, 0xc0392b, 0.025, 0.02, x - 0.15 + i * 0.1, 0.95, z + 0.05, 'y'); // tomāti
  addBox(g, STEEL, 0.03, 0.03, 0.22, x + 0.18, 0.96, z + 0.05); // karote
}

/**
 * Gara pašapkalpošanās lete: skapji, nerūsējoša virsma, paplāšu slīdne priekšā, aizsargstikls, ēdiena trauki,
 * zupas katls, maize, paplāšu kaudze un galda piederumi −x galā (pie ieejas), dzērieni +x galā; ēdienkarte pie sienas.
 */
function serveryCounter(g, e) {
  const { w, d } = e;
  addBox(g, 0xd5dbe0, w, 0.82, d - 0.06, 0, 0.41, -0.03); // korpuss
  for (let i = 0; i < Math.round(w / 0.8); i++) addBox(g, 0xc3cad0, 0.76, 0.7, 0.01, -w / 2 + 0.4 + i * 0.8, 0.43, d / 2 - 0.055);
  addBox(g, 0x3b4046, w, 0.08, d - 0.06, 0, 0.04, -0.03); // cokols
  addBox(g, STEEL, w, 0.04, d, 0, 0.84, 0); // virsma
  // paplāšu slīdne (3 caurules) priekšā ar kronšteiniem
  for (const k of [0, 1, 2]) addCyl(g, STEEL, 0.015, w, 0, 0.8, d / 2 + 0.08 + k * 0.08, 'x');
  for (let i = 0; i <= Math.round(w / 1.1); i++) addBox(g, STEEL_DARK, 0.03, 0.03, 0.26, -w / 2 + 0.05 + i * ((w - 0.1) / Math.round(w / 1.1)), 0.79, d / 2 + 0.13);
  // aizsargstikls ar statņiem un augšējo plauktu (virs ēdiena)
  const gx0 = -w / 2 + 1.2;
  const gx1 = w / 2 - 0.9;
  const glass = new THREE.Mesh(new THREE.BoxGeometry(gx1 - gx0, 0.42, 0.012), new THREE.MeshLambertMaterial({ color: 0xcfe8f5, transparent: true, opacity: 0.35 }));
  glass.position.set((gx0 + gx1) / 2, 1.2, d / 2 - 0.12);
  glass.rotation.x = -0.25;
  g.add(glass);
  for (let x = gx0; x <= gx1 + 1e-6; x += (gx1 - gx0) / 4) addBox(g, STEEL_DARK, 0.03, 0.6, 0.03, x, 1.14, -0.05);
  addBox(g, STEEL, gx1 - gx0 + 0.1, 0.03, 0.34, (gx0 + gx1) / 2, 1.44, -0.08);
  for (let x = gx0 + 0.3; x < gx1; x += 0.6) addBox(g, 0xffe8b0, 0.3, 0.01, 0.08, x, 1.425, -0.08, { emissive: 0x806020 }); // siltuma lampas
  // ēdiens
  const kinds = ['salad', 'beet', 'potato', 'meat', 'fish', 'rice', 'carrot', 'peas'];
  const n = Math.max(1, Math.floor((gx1 - gx0 - 0.2) / 0.56));
  for (let i = 0; i < n; i++) foodPan(g, gx0 + 0.36 + i * 0.56, -0.02, kinds[i % kinds.length]);
  // zupas katls ar kausu (stikla zonas sākumā)
  addCyl(g, STEEL, 0.17, 0.26, gx0 - 0.3, 0.99, -0.02, 'y');
  addCyl(g, 0xc0532b, 0.155, 0.01, gx0 - 0.3, 1.12, -0.02, 'y'); // zupa
  const ladle = addBox(g, STEEL_DARK, 0.03, 0.03, 0.34, gx0 - 0.3, 1.2, 0.05);
  ladle.rotation.x = 0.6;
  // paplāšu kaudze un galda piederumi −x galā (pie ieejas)
  for (let i = 0; i < 9; i++) addBox(g, i % 2 ? 0x8d6e63 : 0x6d4c41, 0.46, 0.018, 0.34, -w / 2 + 0.35, 0.87 + i * 0.02, 0.05);
  const lab = makeI18nText([{ key: 'world.trays' }], { width: 0.42, aspect: 3.5, color: '#ffffff', bg: '#5d4037' });
  lab.position.set(-w / 2 + 0.35, 0.6, d / 2 - 0.045);
  g.add(lab);
  addBox(g, 0x4b4f54, 0.32, 0.14, 0.16, -w / 2 + 0.85, 0.93, -0.15); // galda piederumu kaste
  for (let i = 0; i < 4; i++) addBox(g, STEEL, 0.015, 0.12, 0.015, -w / 2 + 0.74 + i * 0.07, 1.04, -0.15);
  addBox(g, 0xc8a26a, 0.36, 0.1, 0.24, -w / 2 + 0.85, 0.91, 0.14); // maizes grozs
  for (let i = 0; i < 3; i++) addBox(g, 0xa0662b, 0.1, 0.06, 0.08, -w / 2 + 0.75 + i * 0.1, 0.97, 0.14);
  // dzērieni +x galā (pie kases)
  for (let i = 0; i < 6; i++) addCyl(g, [0xe74c3c, 0xf39c12, 0x27ae60][i % 3], 0.03, 0.2, w / 2 - 0.65 + (i % 3) * 0.09, 0.96, -0.1 + Math.floor(i / 3) * 0.12, 'y');
  addCyl(g, WHITE, 0.04, 0.09, w / 2 - 0.3, 0.905, 0.1, 'y'); // krūzes
  addCyl(g, WHITE, 0.04, 0.09, w / 2 - 0.2, 0.905, 0.1, 'y');
  // uzraksts uz stikla augšējā plaukta un ēdienkarte pie sienas
  const sign = makeI18nText([{ key: 'world.servery' }], { width: 1.6, aspect: 7, color: '#ffffff', bg: '#2e7d32' });
  sign.position.set((gx0 + gx1) / 2, 1.53, 0.1);
  g.add(sign);
  addBox(g, 0x1d2a22, 2.0, 0.8, 0.03, 0, 2.25, -d / 2 + 0.02);
  const menu = makeI18nText([{ key: 'world.menu' }, { key: 'world.menu.line1' }, { key: 'world.menu.line2' }, { key: 'world.menu.line3' }], { width: 1.9, aspect: 2.5, color: '#f5f0dc', bg: '#1d2a22' });
  menu.position.set(0, 2.25, -d / 2 + 0.04);
  g.add(menu);
}

/** Self-checkout kase: statīvs, slīps skārienekrāns, karšu terminālis, skeneris, paplātes plaukts, gaismas stabs ar zīmi. */
function selfCheckout(g, e) {
  const { w, d } = e;
  addBox(g, 0xdfe4e8, 0.5, 0.95, 0.45, -0.1, 0.475, -0.05); // korpuss
  addBox(g, DARK, 0.52, 0.04, 0.47, -0.1, 0.97, -0.05);
  addBox(g, 0x1e272e, 0.1, 0.05, 0.3, 0.28, 0.85, 0); // paplātes plaukta balsts
  addBox(g, STEEL, 0.32, 0.03, 0.5, 0.25, 0.88, 0); // paplātes plaukts
  addBox(g, 0x8d6e63, 0.3, 0.02, 0.36, 0.25, 0.905, 0.02); // nolikta paplāte
  const scr = new THREE.Group();
  scr.position.set(-0.1, 1.25, -0.02);
  scr.rotation.x = -0.45;
  addBox(scr, DARK, 0.4, 0.3, 0.04, 0, 0, 0);
  addBox(scr, 0x58b368, 0.36, 0.26, 0.005, 0, 0, 0.022, { emissive: 0x2c6b37 });
  addBox(scr, 0xffffff, 0.24, 0.04, 0.006, 0, 0.06, 0.025, { emissive: 0x777777 });
  addBox(scr, 0xf1c40f, 0.14, 0.05, 0.006, 0, -0.06, 0.025, { emissive: 0x6b5300 });
  g.add(scr);
  addBox(g, DARK, 0.04, 0.3, 0.04, -0.1, 1.08, -0.1); // ekrāna statnis
  addBox(g, 0x2d3436, 0.11, 0.05, 0.16, -0.3, 1.02, 0.1); // karšu terminālis
  addBox(g, 0x00d084, 0.07, 0.006, 0.05, -0.3, 1.048, 0.08, { emissive: 0x00a060 });
  addBox(g, 0x111111, 0.2, 0.01, 0.15, 0.0, 0.995, 0.1); // skenera stikls
  addBox(g, 0xc0392b, 0.18, 0.004, 0.004, 0.0, 1.0, 0.1, { emissive: 0xc0392b });
  // gaismas stabs ar zīmi
  addCyl(g, DARK, 0.02, 0.75, -0.32, 1.35, -0.2, 'y');
  addBox(g, 0x27ae60, 0.08, 0.1, 0.08, -0.32, 1.76, -0.2, { emissive: 0x1e8449 });
  const lab = makeI18nText([{ key: 'world.selfCheckout' }], { width: Math.min(0.78, w), aspect: 3.2, color: '#ffffff', bg: '#1f3b63' });
  lab.position.set(-0.05, 1.55, -d / 2 + 0.12);
  g.add(lab);
}

/** Dušas kabīne: paliktnis, notece, vertikāla caurule ar dušas galvu, maisītājs, aizkara stienis un aizkars, ziepju plaukts. */
function showerStall(g, e) {
  const { w, d } = e;
  addBox(g, WHITE, w, 0.06, d, 0, 0.03, 0);
  addCyl(g, STEEL_DARK, 0.05, 0.005, 0, 0.062, 0, 'y');
  addCyl(g, STEEL, 0.018, 1.3, 0, 1.4, -d / 2 + 0.05, 'y');
  addBox(g, STEEL, 0.03, 0.03, 0.22, 0, 2.03, -d / 2 + 0.15);
  addCyl(g, STEEL, 0.1, 0.03, 0, 2.02, -d / 2 + 0.26, 'y');
  addBox(g, STEEL, 0.16, 0.08, 0.06, 0, 1.05, -d / 2 + 0.04); // maisītājs
  addBox(g, 0xc0392b, 0.03, 0.03, 0.05, -0.05, 1.05, -d / 2 + 0.09);
  addBox(g, 0x2980b9, 0.03, 0.03, 0.05, 0.05, 1.05, -d / 2 + 0.09);
  addCyl(g, STEEL, 0.012, w, 0, 2.08, d / 2 - 0.02, 'x');
  addCyl(g, STEEL, 0.012, d, -w / 2 + 0.02, 2.08, 0, 'z');
  const cm = new THREE.MeshLambertMaterial({ color: 0x5dade2, transparent: true, opacity: 0.75, side: THREE.DoubleSide });
  const cur = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.45, 1.75), cm);
  cur.position.set(-w / 2 + w * 0.225, 1.2, d / 2 - 0.02);
  g.add(cur);
  const side = new THREE.Mesh(new THREE.PlaneGeometry(d * 0.9, 1.75), cm);
  side.position.set(-w / 2 + 0.02, 1.2, 0);
  side.rotation.y = Math.PI / 2;
  g.add(side);
  addBox(g, STEEL, 0.25, 0.02, 0.1, w / 2 - 0.2, 1.3, -d / 2 + 0.06); // plaukts
  addBox(g, 0x27ae60, 0.06, 0.16, 0.05, w / 2 - 0.25, 1.39, -d / 2 + 0.06); // šampūns
  addBox(g, 0xf5e6a8, 0.08, 0.04, 0.05, w / 2 - 0.13, 1.33, -d / 2 + 0.06); // ziepes
  const lab = makeI18nText([{ key: 'world.shower' }], { width: 0.5, aspect: 3.5, color: '#ffffff', bg: '#2471a3' });
  lab.position.set(w / 2 - 0.25, 1.9, -d / 2 + 0.01);
  g.add(lab);
}

/** Atsevišķa tualete: pods pie aizmugurējās sienas, maza izlietne ar spoguli, papīra turētājs. */
function wcSingle(g, e) {
  const { d } = e;
  const t = new THREE.Group();
  t.position.set(-0.12, 0, -d / 2 + 0.3);
  addCyl(t, WHITE, 0.17, 0.4, 0, 0.2, 0.05, 'y');
  addBox(t, WHITE, 0.38, 0.05, 0.46, 0, 0.42, 0.08);
  addBox(t, WHITE, 0.4, 0.38, 0.18, 0, 0.6, -0.2);
  addBox(t, 0xbdc3c7, 0.08, 0.02, 0.04, 0.1, 0.8, -0.2);
  g.add(t);
  addCyl(g, 0xdfe6e9, 0.06, 0.1, 0.25, 0.7, -d / 2 + 0.06, 'z');
  addBox(g, WHITE, 0.26, 0.1, 0.24, 0.31, 0.82, -d / 2 + 0.14); // izlietne (pie aizmugurējās sienas)
  addCyl(g, STEEL, 0.015, 0.14, 0.31, 0.93, -d / 2 + 0.05, 'y');
  addBox(g, 0xa9cce3, 0.24, 0.34, 0.015, 0.31, 1.3, -d / 2 + 0.01, { emissive: 0x1d2e3a });
  const lab = makeI18nText([{ key: 'world.wc' }], { width: 0.3, aspect: 2, color: '#ffffff', bg: '#2d3436' });
  lab.position.set(-0.12, 1.55, -d / 2 + 0.01);
  g.add(lab);
}

export const BUILDERS_V14 = { serveryCounter, selfCheckout, showerStall, wcSingle };
