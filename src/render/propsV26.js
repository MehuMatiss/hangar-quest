// v26: Finance veļas aukla, HR tabulas tāfele, sertifikātu siena, IT sūtījuma kastu kaudzes, retro darbvirsmas plakāts,
// disketju kolekcija, „turn it off and on again” zīme, kājslauķis, šķīvju ratiņi. Uzraksti – angliski (kā citi plakāti).
// Lokāli: u = x (gar platumu w), v = z (gar dziļumu d, +v – priekša), y – augstums. Visi teksti uz tāfelēm – izdomāti.
import * as THREE from 'three';
import { addBox, addCyl, rng, hashString } from './common.js';
import { canvasTex, texMat, texPlane } from './propsV18.js';

const FONT = '"Segoe UI", Arial, sans-serif';
const HAND = '"Segoe Print", "Comic Sans MS", "Bradley Hand", cursive';
const SERIF = 'Georgia, "Times New Roman", serif';
const STEEL = 0xb9c2c9;
const CARD = 0xc49a64;

// ================================================================ Finance – veļas aukla
/** Banknote (zaļgana, ar tumšāku malu) – lieto arī animācija (src/game/scenesV26.js). */
export function banknoteTexture() {
  return canvasTex('v26-banknote', 128, 64, (c, w, h) => {
    c.fillStyle = '#7fae86'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#5d8f68'; c.fillRect(0, 0, w, 5); c.fillRect(0, h - 5, w, 5); c.fillRect(0, 0, 5, h); c.fillRect(w - 5, 0, 5, h);
    c.strokeStyle = '#3f6b4a'; c.lineWidth = 2; c.strokeRect(9, 9, w - 18, h - 18);
    c.fillStyle = '#c9e0c4'; c.beginPath(); c.ellipse(36, h / 2, 15, 18, 0, 0, 7); c.fill();
    c.fillStyle = '#2f5538'; c.font = 'bold 26px Georgia, serif'; c.textAlign = 'center'; c.fillText('100', 88, 42);
    c.fillStyle = 'rgba(40,80,140,0.18)'; c.fillRect(60, 10, 22, 44); // „slapjš” traips
  });
}
export const BANKNOTE = { w: 0.16, h: 0.075 };

function clothesline(g, e) {
  const { w } = e;
  const lv = e.lineV ?? 0.35;
  const ly = 1.85;
  // āķis sienā (−u gals) un statnis ar krustveida pamatni (+u gals)
  addBox(g, 0x7f8c8d, 0.1, 0.06, 0.06, -w / 2 + 0.05, ly, lv);
  addCyl(g, 0x5d6d7e, 0.025, ly + 0.05, w / 2, (ly + 0.05) / 2, lv, 'y');
  addBox(g, 0x5d6d7e, 0.5, 0.04, 0.06, w / 2, 0.02, lv);
  addBox(g, 0x5d6d7e, 0.06, 0.04, 0.5, w / 2, 0.02, lv);
  addCyl(g, 0xf2f3f4, 0.004, w, 0, ly, lv, 'x'); // aukla
  // jau izžāvētā „parastā” veļa: krekls un zeķe (lai no gaiteņa izskatās pēc īstas veļas)
  const shirt = new THREE.Group();
  shirt.position.set(-w / 2 + 0.28, ly, lv);
  addBox(shirt, 0xf7f9fb, 0.34, 0.42, 0.02, 0, -0.23, 0);
  addBox(shirt, 0xf7f9fb, 0.12, 0.16, 0.02, -0.21, -0.09, 0).rotation.z = 0.5;
  addBox(shirt, 0xf7f9fb, 0.12, 0.16, 0.02, 0.21, -0.09, 0).rotation.z = -0.5;
  addBox(shirt, 0x2e86c1, 0.36, 0.03, 0.022, 0, -0.33, 0);
  for (const s of [-1, 1]) addBox(shirt, 0xd35400, 0.015, 0.05, 0.03, s * 0.13, -0.005, 0);
  g.add(shirt);
  const sock = new THREE.Group();
  sock.position.set(w / 2 - 0.2, ly, lv);
  addBox(sock, 0x34495e, 0.07, 0.26, 0.02, 0, -0.14, 0);
  addBox(sock, 0x34495e, 0.13, 0.07, 0.02, 0.03, -0.28, 0);
  addBox(sock, 0xecf0f1, 0.072, 0.03, 0.022, 0, -0.03, 0);
  addBox(sock, 0xd35400, 0.015, 0.05, 0.03, 0, 0, 0);
  g.add(sock);
  // groza: pīts, iekšā slapju banknošu kaudze
  const bu = e.basketU ?? -0.9;
  const bv = e.basketV ?? -0.35;
  const wick = 0xb98a4e;
  const B = { w: 0.55, d: 0.4, h: 0.36 };
  addBox(g, 0x8a6537, B.w - 0.04, 0.03, B.d - 0.04, bu, 0.02, bv);
  for (const [sx, sz, ww, dd] of [[0, -1, B.w, 0.025], [0, 1, B.w, 0.025], [-1, 0, 0.025, B.d], [1, 0, 0.025, B.d]]) {
    addBox(g, wick, ww, B.h, dd, bu + sx * (B.w / 2 - 0.012), B.h / 2, bv + sz * (B.d / 2 - 0.012));
  }
  for (let k = 0; k < 3; k++) addBox(g, 0x9c7240, B.w + 0.01, 0.012, B.d + 0.01, bu, 0.08 + k * 0.1, bv);
  const nm = texMat('v26-banknote', banknoteTexture());
  const r = rng(hashString(e.id));
  for (let i = 0; i < 14; i++) {
    const m = texPlane(g, nm, BANKNOTE.w, BANKNOTE.h, bu + (r() - 0.5) * 0.36, B.h - 0.06 + r() * 0.05, bv + (r() - 0.5) * 0.24, { rotX: -Math.PI / 2 });
    m.rotation.z = (r() - 0.5) * 2.4;
  }
  // peļķe zem auklas un brīdinājuma zīme
  const pud = new THREE.Mesh(new THREE.CircleGeometry(0.32, 20), new THREE.MeshLambertMaterial({ color: 0x8fb8d8, transparent: true, opacity: 0.45, depthWrite: false }));
  pud.rotation.x = -Math.PI / 2;
  pud.scale.set(2.0, 0.7, 1);
  pud.position.set(0.15, 0.004, lv - 0.05);
  g.add(pud);
  const sign = new THREE.Group();
  sign.position.set(w / 2 - 0.15, 0, -0.3);
  sign.rotation.y = -0.4;
  const st = canvasTex('v26-wet-assets', 128, 192, (c, cw, ch) => {
    c.fillStyle = '#f4c20d'; c.fillRect(0, 0, cw, ch);
    c.fillStyle = '#111'; c.textAlign = 'center';
    c.beginPath(); c.moveTo(cw / 2, 18); c.lineTo(cw / 2 + 34, 78); c.lineTo(cw / 2 - 34, 78); c.closePath(); c.fill();
    c.fillStyle = '#f4c20d'; c.font = 'bold 40px Arial'; c.fillText('!', cw / 2, 72);
    c.fillStyle = '#111'; c.font = 'bold 22px Arial'; c.fillText('CAUTION', cw / 2, 112); c.fillText('WET', cw / 2, 140); c.fillText('ASSETS', cw / 2, 166);
  });
  for (const s of [-1, 1]) {
    const p = texPlane(sign, texMat('v26-wet-assets', st), 0.3, 0.45, 0, 0.3, s * 0.08, { rotY: s > 0 ? 0 : Math.PI, rotX: -s * 0.18 });
    p.name = 'wet-assets-sign';
  }
  g.add(sign);
}

// ================================================================ HR tāfele
const HR_COLS = [
  { title: 'People Hired', names: ['Linda Kalniņa', 'Marek Tamm', 'Ilze Vītola', 'Toomas Rebane', 'Sanita Bērziņa'], tally: 7 },
  { title: 'People Fired', names: ['R. Shortcut', 'D. Overtorque', 'Mr. "It Was Like That"'], tally: 3 },
  { title: 'People Who Deserve to Be Fired', names: ['The 10 mm socket thief', 'Reply-All Raimonds', 'Microwave fish guy', 'The printer (yes)'], tally: 11 },
];
function drawTally(c, x, y, n, color) {
  c.strokeStyle = color; c.lineWidth = 4; c.lineCap = 'round';
  let gx = x;
  for (let i = 0; i < n; i++) {
    const k = i % 5;
    if (k < 4) { c.beginPath(); c.moveTo(gx + k * 11, y); c.lineTo(gx + k * 11 + 2, y + 34); c.stroke(); }
    else { c.beginPath(); c.moveTo(gx - 6, y + 28); c.lineTo(gx + 42, y + 6); c.stroke(); gx += 62; }
  }
}
function hrBoard(g, e) {
  const { w } = e;
  const y0 = e.mountY ?? 0.85;
  const bh = e.h - y0;
  const tex = canvasTex('v26-hr-board', 1024, Math.round((1024 * bh) / w), (c, cw, ch) => {
    c.fillStyle = '#fbfbf8'; c.fillRect(0, 0, cw, ch);
    c.fillStyle = 'rgba(180,190,200,0.18)'; c.fillRect(600, 20, 300, 60); // nenotīrīts traips
    c.fillStyle = '#1f3b63'; c.font = `bold 40px ${HAND}`; c.textAlign = 'center';
    c.fillText('HEADCOUNT 2026 – do NOT erase!!', cw / 2, 56);
    const top = 90;
    const colW = cw / 3;
    c.strokeStyle = '#222'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(20, top + 70); c.lineTo(cw - 20, top + 70); c.stroke();
    for (let i = 1; i < 3; i++) { c.beginPath(); c.moveTo(colW * i, top); c.lineTo(colW * i + (i - 1.5) * 4, ch - 24); c.stroke(); }
    const colors = ['#1e8449', '#c0392b', '#7d3c98'];
    HR_COLS.forEach((col, i) => {
      const cx = colW * i + colW / 2;
      c.fillStyle = colors[i]; c.textAlign = 'center';
      const size = col.title.length > 20 ? 25 : 32;
      c.font = `bold ${size}px ${HAND}`;
      if (col.title.length > 20) { c.fillText('People Who Deserve', cx, top + 30); c.fillText('to Be Fired', cx, top + 60); } else c.fillText(col.title, cx, top + 48);
      c.fillStyle = '#1b2631'; c.textAlign = 'left';
      // vārdi – fonts samazinās, līdz garākais ietilpst kolonnā
      let fs = 26;
      c.font = `${fs}px ${HAND}`;
      while (fs > 15 && Math.max(...col.names.map((n) => c.measureText(`• ${n}`).width)) > colW - 34) { fs--; c.font = `${fs}px ${HAND}`; }
      col.names.forEach((n, k) => c.fillText(`• ${n}`, colW * i + 18, top + 118 + k * 40));
      drawTally(c, colW * i + 30, ch - 92, col.tally, colors[i]);
      c.fillStyle = colors[i]; c.font = `bold 26px ${HAND}`; c.textAlign = 'right';
      c.fillText(`= ${col.tally}`, colW * (i + 1) - 20, ch - 60);
    });
    c.fillStyle = '#c0392b'; c.font = `22px ${HAND}`; c.textAlign = 'left';
    c.fillText('(column 3 is a joke. Mostly.)', colW * 2 + 24, ch - 120);
  });
  addBox(g, 0xb0b7bd, w + 0.06, bh + 0.06, 0.03, 0, y0 + bh / 2, 0.015);
  const m = texPlane(g, texMat('v26-hr-board', tex), w, bh, 0, y0 + bh / 2, 0.032);
  m.name = 'hr-board';
  m.userData.text = HR_COLS.map((c) => c.title).join(' | ');
  addBox(g, 0x9aa0a6, w * 0.8, 0.03, 0.08, 0, y0 - 0.02, 0.06);
  for (const [i, c] of [0x1e8449, 0xc0392b, 0x7d3c98, 0x1f3b63].entries()) addCyl(g, c, 0.01, 0.12, -0.45 + i * 0.15, y0 + 0.01, 0.07, 'x');
  addBox(g, 0x34495e, 0.12, 0.05, 0.05, 0.4, y0 + 0.02, 0.07); // tīrītājs
}

// ================================================================ sertifikāti
const CERTS = [
  { kind: 'caa', head: 'CIVIL AVIATION AUTHORITY', sub: 'CAA · Part-66 style', title: 'Aircraft Maintenance Licence', body: ['Category B1 – Aeroplanes, Turbine', 'Holder: J. Fictional · No. CAA/H04/0001'], foot: 'SPECIMEN – decorative, not a valid licence', color: '#1f3b63' },
  { kind: 'faa', head: 'FAA-STYLE CERTIFICATE OF COMPLETION', sub: 'Airframe & Powerplant (A&P) – training replica', title: 'Airframe & Powerplant', body: ['Completed 1,900 hrs of “ask the old guy”', 'Ref. FAA A&P curriculum (fictional record)'], foot: 'Not issued by the FAA · hangar wall copy', color: '#7b241c' },
  { kind: 'caa', head: 'CAA-APPROVED TRAINING (FICTIONAL)', sub: 'Human Factors – Continuation Training', title: 'Human Factors 2026', body: ['Dirty Dozen: all 12 recognised', 'Complacency: noticed, eventually'], foot: 'Record kept by HR · not an official document', color: '#145a32' },
  { kind: 'joke', head: 'H04 EXCELLENCE AWARDS', sub: 'Communications Division', title: 'Advanced Reply-All Management', body: ['For restraint shown on 47 company-wide threads', 'and only one “Please remove me from this list”'], foot: 'Presented by HR', color: '#6c3483' },
  { kind: 'joke', head: 'H04 EXCELLENCE AWARDS', sub: 'Breakroom Quality System', title: 'Certified Cake Portion Inspector', body: ['Tolerance ±2 mm per slice', 'Calibrated fork · traceable to the birthday cake'], foot: 'Presented by HR', color: '#b9770e' },
  { kind: 'joke', head: 'H04 EXCELLENCE AWARDS', sub: 'Line Maintenance', title: 'Distinguished Torque Stripe Artist', body: ['Straightest lines on the whole fleet', 'Not one smudge since 2019'], foot: 'Presented by HR', color: '#1a5276' },
];
function certTexture(i) {
  const C = CERTS[i];
  return canvasTex(`v26-cert-${i}`, 512, 384, (c, w, h) => {
    c.fillStyle = '#fbf7ea'; c.fillRect(0, 0, w, h);
    c.strokeStyle = C.color; c.lineWidth = 10; c.strokeRect(14, 14, w - 28, h - 28);
    c.lineWidth = 2; c.strokeRect(28, 28, w - 56, h - 56);
    c.textAlign = 'center';
    c.fillStyle = C.color; c.font = `bold 21px ${FONT}`; c.fillText(C.head, w / 2, 66);
    c.fillStyle = '#4d5656'; c.font = `italic 17px ${SERIF}`; c.fillText(C.sub, w / 2, 92);
    c.fillStyle = '#17202a'; c.font = `bold ${C.title.length > 26 ? 27 : 32}px ${SERIF}`; c.fillText(C.title, w / 2, 150);
    c.fillStyle = '#333'; c.font = `18px ${SERIF}`;
    C.body.forEach((l, k) => c.fillText(l, w / 2, 196 + k * 28));
    // zīmogs un paraksts
    c.fillStyle = C.kind === 'joke' ? '#d4ac0d' : '#a93226';
    c.beginPath(); c.arc(w - 96, h - 92, 34, 0, 7); c.fill();
    c.fillStyle = '#fff'; c.font = `bold 15px ${FONT}`; c.fillText(C.kind === 'faa' ? 'A&P' : C.kind === 'caa' ? 'CAA' : 'H04', w - 96, h - 87);
    c.strokeStyle = '#1b2631'; c.lineWidth = 2; c.beginPath(); c.moveTo(70, h - 82); c.bezierCurveTo(110, h - 120, 140, h - 60, 190, h - 95); c.stroke();
    c.beginPath(); c.moveTo(60, h - 70); c.lineTo(230, h - 70); c.stroke();
    c.fillStyle = '#566573'; c.font = `13px ${FONT}`; c.fillText(C.foot, w / 2 - 40, h - 44);
  });
}
function certificateWall(g, e) {
  const { w } = e;
  const y0 = e.mountY ?? 1.0;
  const H = e.h - y0;
  const cols = 3;
  const rows = 2;
  const fw = w / cols - 0.08;
  const fh = H / rows - 0.08;
  CERTS.forEach((C, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = -w / 2 + (w / cols) * (col + 0.5);
    const y = y0 + H - (H / rows) * (row + 0.5) + (col === 1 ? 0.02 : 0);
    const tilt = [0.012, -0.008, 0.0, -0.015, 0.01, 0.006][i];
    const fr = new THREE.Group();
    fr.position.set(x, y, 0);
    fr.rotation.z = tilt;
    addBox(fr, C.kind === 'joke' ? 0xb7950b : 0x3e2716, fw, fh, 0.03, 0, 0, 0.015);
    addBox(fr, 0xf4f1e8, fw - 0.05, fh - 0.05, 0.005, 0, 0, 0.032);
    const m = texPlane(fr, texMat(`v26-cert-${i}`, certTexture(i)), fw - 0.09, fh - 0.09, 0, 0, 0.036);
    m.name = 'certificate';
    m.userData.text = `${C.head} ${C.title}`;
    g.add(fr);
  });
}

// ================================================================ IT – sūtījuma kastes
const SHIP = {
  tv: { bw: 1.22, bh: 0.78, bd: 0.17, layers: 2, print: 'tv' },
  pc: { bw: 0.3, bh: 0.52, bd: 0.56, layers: 3, print: 'pc' },
  monitor: { bw: 0.72, bh: 0.48, bd: 0.2, layers: 3, print: 'monitor' },
};
function shipLabel(kind) {
  return canvasTex(`v26-ship-${kind}`, 256, 160, (c, w, h) => {
    c.fillStyle = '#c49a64'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#1b1b1b'; c.strokeStyle = '#1b1b1b'; c.lineWidth = 5;
    if (kind === 'tv') {
      c.strokeRect(30, 26, 120, 76); c.fillRect(78, 104, 24, 10); c.fillRect(60, 114, 60, 6);
      c.font = `bold 30px ${FONT}`; c.textAlign = 'left'; c.fillText('55"', 166, 60); c.font = `bold 18px ${FONT}`; c.fillText('ULTRA HD', 160, 88);
    } else if (kind === 'pc') {
      c.strokeRect(70, 18, 60, 104); c.fillRect(84, 34, 32, 6); c.fillRect(84, 48, 32, 6); c.beginPath(); c.arc(100, 100, 6, 0, 7); c.fill();
      c.font = `bold 18px ${FONT}`; c.textAlign = 'left'; c.fillText('WORKSTATION', 140, 60); c.fillText('i9 · 64 GB', 144, 86);
    } else if (kind === 'monitor') {
      c.strokeRect(34, 24, 110, 66); c.fillRect(82, 92, 14, 18); c.fillRect(62, 110, 54, 6);
      c.font = `bold 24px ${FONT}`; c.textAlign = 'left'; c.fillText('27" IPS', 156, 60); c.font = `16px ${FONT}`; c.fillText('144 Hz', 162, 86);
    } else {
      c.font = `bold 22px ${FONT}`; c.textAlign = 'center'; c.fillText('ELECTRONICS', w / 2, 60); c.font = `16px ${FONT}`; c.fillText('keyboards · docks · cables', w / 2, 88);
    }
    c.fillStyle = '#c0392b'; c.font = `bold 16px ${FONT}`; c.textAlign = 'left'; c.fillText('FRAGILE', 12, h - 14);
    c.fillStyle = '#1b1b1b'; c.fillText('↑↑ THIS SIDE UP', 110, h - 14);
  });
}
function shipBox(g, x, y, z, bw, bh, bd, color, labelKind, r) {
  addBox(g, color, bw, bh, bd, x, y + bh / 2, z);
  addBox(g, 0xd9c7a1, bw + 0.004, 0.012, Math.min(0.06, bd * 0.4), x, y + bh, z); // līmlente augšā
  if (labelKind && r() < 0.92) texPlane(g, texMat(`v26-ship-${labelKind}`, shipLabel(labelKind)), Math.min(bw * 0.86, bh * 1.5), Math.min(bh * 0.6, bw * 0.55), x, y + bh / 2, z + bd / 2 + 0.002);
}
function shipmentStack(g, e) {
  const { w, d } = e;
  const r = rng(hashString(e.id));
  const v = e.variant || 'mixed';
  if (v === 'mixed') {
    // dažāda izmēra kastes, burbuļplēves rullis, atvērta kaste ar kabeļiem
    let u = -w / 2 + 0.05;
    while (u < w / 2 - 0.35) {
      const bw = 0.3 + r() * 0.35;
      let y = 0;
      const n = 1 + Math.floor(r() * 3);
      for (let k = 0; k < n; k++) {
        const bh = 0.2 + r() * 0.3;
        const bd = Math.min(d - 0.1, 0.35 + r() * 0.5);
        shipBox(g, u + bw / 2, y, d / 2 - bd / 2 - 0.05, bw, bh, bd, k % 2 ? 0xb88a55 : CARD, 'mixed', r);
        y += bh;
      }
      u += bw + 0.04;
    }
    addCyl(g, 0xdfe9ef, 0.22, 0.9, w / 2 - 0.25, 0.45, -d / 2 + 0.3, 'y', { transparent: true, opacity: 0.8 });
    addBox(g, CARD, 0.5, 0.3, 0.4, -w / 2 + 0.35, 0.15, -d / 2 + 0.3);
    for (let k = 0; k < 5; k++) addCyl(g, [0x1b1b1b, 0x2e86c1, 0xf1c40f][k % 3], 0.012, 0.35, -w / 2 + 0.2 + k * 0.06, 0.38, -d / 2 + 0.3, 'z');
    return;
  }
  const S = SHIP[v];
  const nu = Math.max(1, Math.floor((w - 0.04) / (S.bw + 0.02)));
  const nv = Math.max(1, Math.floor((d - 0.04) / (S.bd + 0.02)));
  const u0 = -((nu - 1) * (S.bw + 0.02)) / 2;
  for (let j = 0; j < nv; j++) {
    const z = d / 2 - 0.02 - S.bd / 2 - j * (S.bd + 0.02);
    for (let i = 0; i < nu; i++) {
      const x = u0 + i * (S.bw + 0.02) + (r() - 0.5) * 0.03;
      // virsējais slānis ne visur – nelīdzena siluete
      const layers = S.layers - (r() < 0.3 ? 1 : 0);
      for (let k = 0; k < layers; k++) shipBox(g, x, k * S.bh, z, S.bw, S.bh, S.bd, (i + j + k) % 3 === 0 ? 0xb88a55 : CARD, j === 0 ? S.print : null, r);
    }
  }
}

// ================================================================ IT – plakāti un sīkumi
function retroOsPoster(g, e) {
  const { w } = e;
  const y0 = e.mountY ?? 1.15;
  const ph = e.h - y0;
  const tex = canvasTex('v26-hangar95', 400, Math.round((400 * ph) / w), (c, cw, ch) => {
    c.fillStyle = '#008080'; c.fillRect(0, 0, cw, ch);
    // ikonas uz darbvirsmas
    const icon = (x, y, label, col) => {
      c.fillStyle = col; c.fillRect(x, y, 34, 28); c.fillStyle = '#fff'; c.fillRect(x + 4, y + 4, 26, 16);
      c.fillStyle = '#fff'; c.font = `13px ${FONT}`; c.textAlign = 'center'; c.fillText(label, x + 17, y + 46);
    };
    icon(22, 20, 'My Hangar', '#c0c0c0');
    icon(22, 90, 'FOD Bin', '#808080');
    icon(22, 160, 'Tasks.txt', '#ffffff');
    // logs
    const x = 86; const y = 70; const ww = cw - 104; const wh = ch * 0.5;
    c.fillStyle = '#c0c0c0'; c.fillRect(x, y, ww, wh);
    c.fillStyle = '#ffffff'; c.fillRect(x, y, ww, 2); c.fillRect(x, y, 2, wh);
    c.fillStyle = '#404040'; c.fillRect(x, y + wh - 2, ww, 2); c.fillRect(x + ww - 2, y, 2, wh);
    const grd = c.createLinearGradient(x, 0, x + ww, 0); grd.addColorStop(0, '#000080'); grd.addColorStop(1, '#1084d0');
    c.fillStyle = grd; c.fillRect(x + 4, y + 4, ww - 8, 24);
    c.fillStyle = '#fff'; c.font = `bold 15px ${FONT}`; c.textAlign = 'left'; c.fillText('Welcome to Hangar 95', x + 10, y + 21);
    c.fillStyle = '#c0c0c0'; c.fillRect(x + ww - 26, y + 7, 18, 18); c.fillStyle = '#000'; c.fillText('x', x + ww - 21, y + 21);
    c.fillStyle = '#000'; c.font = `bold 17px ${FONT}`; c.fillText('Did you know…', x + 14, y + 60);
    c.font = `15px ${FONT}`;
    ['It is now safe to turn off', 'your aircraft.', '', 'Tip: if it hangs, press', 'CTRL+ALT+TORQUE.'].forEach((l, k) => c.fillText(l, x + 14, y + 88 + k * 22));
    c.fillStyle = '#c0c0c0'; c.fillRect(x + ww - 92, y + wh - 40, 76, 28);
    c.fillStyle = '#000'; c.textAlign = 'center'; c.fillText('OK', x + ww - 54, y + wh - 21);
    // uzdevumjosla
    c.fillStyle = '#c0c0c0'; c.fillRect(0, ch - 40, cw, 40); c.fillStyle = '#fff'; c.fillRect(0, ch - 40, cw, 2);
    c.fillStyle = '#c0c0c0'; c.fillRect(6, ch - 34, 84, 28);
    c.fillStyle = '#fff'; c.fillRect(6, ch - 34, 84, 2); c.fillRect(6, ch - 34, 2, 28);
    c.fillStyle = '#000'; c.font = `bold 16px ${FONT}`; c.textAlign = 'left'; c.fillText('▣ Start', 16, ch - 14);
    c.fillStyle = '#808080'; c.fillRect(cw - 86, ch - 34, 80, 28);
    c.fillStyle = '#000'; c.font = `15px ${FONT}`; c.fillText('08:00', cw - 66, ch - 14);
    c.fillStyle = '#ffffff'; c.font = `bold 30px ${FONT}`; c.textAlign = 'center'; c.fillText('HANGAR 95', cw / 2 + 30, ch * 0.68);
    c.font = `16px ${FONT}`; c.fillText('Starting up since the last reboot', cw / 2 + 30, ch * 0.68 + 26);
  });
  const m = texPlane(g, texMat('v26-hangar95', tex), w, ph, 0, y0 + ph / 2, 0.02);
  m.name = 'retro-poster';
  addBox(g, 0x1b1b1b, w + 0.04, ph + 0.04, 0.018, 0, y0 + ph / 2, 0.009);
}

function floppyDisplay(g, e) {
  const { w } = e;
  const y0 = e.mountY ?? 1.25;
  const H = e.h - y0;
  addBox(g, 0x2c2c2c, w, H, 0.03, 0, y0 + H / 2, 0.015);
  addBox(g, 0x14213d, w - 0.06, H - 0.06, 0.004, 0, y0 + H / 2, 0.032);
  const colors = [0x1b1b1b, 0x2e86c1, 0xc0392b, 0xf1c40f, 0x27ae60, 0x8e44ad];
  for (let i = 0; i < 6; i++) {
    const x = -w / 2 + 0.16 + (i % 3) * 0.2;
    const y = y0 + H - 0.2 - Math.floor(i / 3) * 0.22;
    addBox(g, colors[i], 0.09, 0.09, 0.006, x, y, 0.038);
    addBox(g, 0xbdc3c7, 0.045, 0.03, 0.007, x, y + 0.028, 0.039); // metāla aizvars
    addBox(g, 0xf4f6f7, 0.07, 0.035, 0.007, x, y - 0.02, 0.039); // etiķete
  }
  // 5,25" disketes
  addBox(g, 0x111111, 0.13, 0.13, 0.004, w / 2 - 0.13, y0 + H - 0.22, 0.037);
  addCyl(g, 0x555555, 0.02, 0.006, w / 2 - 0.13, y0 + H - 0.22, 0.04, 'z');
  const lab = canvasTex('v26-floppy-label', 512, 96, (c, cw, ch) => {
    c.fillStyle = '#14213d'; c.fillRect(0, 0, cw, ch);
    c.fillStyle = '#f1c40f'; c.font = `bold 28px ${FONT}`; c.textAlign = 'center'; c.fillText('LEGACY BACKUP – DO NOT RESTORE', cw / 2, 40);
    c.fillStyle = '#d6dbdf'; c.font = `20px ${FONT}`; c.fillText('Total capacity: 8.64 MB · last verified 1998', cw / 2, 76);
  });
  const m = texPlane(g, texMat('v26-floppy-label', lab), w - 0.1, (w - 0.1) * (96 / 512), 0, y0 + 0.1, 0.04);
  m.name = 'floppy-label';
}

function itSign(g, e) {
  const { w } = e;
  const y0 = e.mountY ?? 1.7;
  const H = e.h - y0;
  const tex = canvasTex('v26-it-sign', 512, Math.round((512 * H) / w), (c, cw, ch) => {
    c.fillStyle = '#b03a2e'; c.fillRect(0, 0, cw, ch);
    c.strokeStyle = '#fff'; c.lineWidth = 8; c.strokeRect(10, 10, cw - 20, ch - 20);
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `bold 40px ${FONT}`;
    c.fillText('HAVE YOU TRIED', cw / 2, ch * 0.33); c.fillText('TURNING IT OFF', cw / 2, ch * 0.56); c.fillText('AND ON AGAIN?', cw / 2, ch * 0.79);
  });
  const m = texPlane(g, texMat('v26-it-sign', tex), w, H, 0, y0 + H / 2, 0.018);
  m.name = 'it-sign';
  m.userData.text = 'Have you tried turning it off and on again?';
}

function nerdMat(g, e) {
  const { w, d } = e;
  const tex = canvasTex('v26-nerd-mat', 512, Math.round((512 * d) / w), (c, cw, ch) => {
    c.fillStyle = '#3b3b3b'; c.fillRect(0, 0, cw, ch);
    c.strokeStyle = '#7f8c8d'; c.lineWidth = 6; c.strokeRect(14, 14, cw - 28, ch - 28);
    c.fillStyle = '#2ecc71'; c.font = `bold 34px Consolas, "Courier New", monospace`; c.textAlign = 'center';
    c.fillText('THERE’S NO PLACE', cw / 2, ch * 0.42); c.fillText('LIKE 127.0.0.1', cw / 2, ch * 0.7);
  });
  texPlane(g, texMat('v26-nerd-mat', tex), w, d, 0, 0.012, 0, { rotX: -Math.PI / 2 });
}

function plateDispenser(g, e) {
  const { w } = e;
  addBox(g, STEEL, w - 0.04, 0.04, w - 0.04, 0, 0.16, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    addCyl(g, 0x2d3436, 0.035, 0.03, sx * (w / 2 - 0.08), 0.04, sz * (w / 2 - 0.08), 'x');
    addBox(g, STEEL, 0.03, 0.1, 0.03, sx * (w / 2 - 0.08), 0.11, sz * (w / 2 - 0.08));
  }
  addCyl(g, STEEL, 0.17, 0.72, 0, 0.54, 0, 'y');
  addCyl(g, 0x95a5a6, 0.175, 0.03, 0, 0.9, 0, 'y');
  for (let i = 0; i < 9; i++) addCyl(g, i % 2 ? 0xf4f6f7 : 0xe8ecef, 0.13, 0.012, 0, 0.92 + i * 0.013, 0, 'y');
  addCyl(g, STEEL, 0.012, 0.36, w / 2 - 0.04, 0.75, 0, 'z');
}

export const BUILDERS_V26 = { clothesline, hrBoard, certificateWall, shipmentStack, retroOsPoster, floppyDisplay, itSign, nerdMat, plateDispenser };
