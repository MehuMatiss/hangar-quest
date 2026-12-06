// v22: jaunie modeļi – ierāmētas eļļas gleznas ar lidmašīnām (Paintshop Supervisor, 31), sānu galdiņš ar papīru kaudzēm,
// aviācijas detaļu plaukti ar uzrakstiem „SERVICEABLE” / „UNSERVICEABLE → TO COMPOSITE WORKSHOP” (eja P2), papīri uz galda.
// Lokāli: u = x (gar platumu w), v = z (gar dziļumu d, +v – priekša), y – augstums.
import * as THREE from 'three';
import { addBox, addCyl, rng, hashString } from './common.js';
import { canvasTex, texMat, texPlane } from './propsV18.js';

const FONT = '"Segoe UI", Arial, sans-serif';
const GOLD = 0xb8862f;
const GOLD_DARK = 0x7a5418;

// ================================================================ eļļas gleznas
/** Gleznu sižeti: debesu krāsas (augša → apakša), zeme / jūra, lidmašīnas krāsa un tips. */
const SCENES = {
  sunset: { sky: ['#2b3a67', '#c8553d', '#f2a541', '#f6d08b'], ground: ['#3d405b', '#262735'], sun: { x: 0.72, y: 0.62, r: 0.11, c: '#ffe8a3' }, plane: { kind: 'jet', x: 0.38, y: 0.36, s: 0.42, a: -0.12, c: '#1b1b2f' } },
  storm: { sky: ['#1f2a36', '#3e5468', '#6b7f8e', '#a3b1b8'], ground: ['#24343f', '#18222a'], sun: null, plane: { kind: 'prop', x: 0.5, y: 0.42, s: 0.5, a: 0.08, c: '#d9d4c7' } },
  dusk: { sky: ['#14213d', '#3c4f76', '#9a7197', '#e9b872'], ground: ['#2f3e46', '#1b262c'], sun: { x: 0.2, y: 0.7, r: 0.07, c: '#fbe7b5' }, plane: { kind: 'jet', x: 0.6, y: 0.4, s: 0.48, a: 0.05, c: '#e8e4dc', apron: true } },
  dawn: { sky: ['#9dc3e6', '#cfe0ec', '#f5d6ba', '#f0b48a'], ground: ['#6b8f71', '#3e5c4a'], sun: { x: 0.8, y: 0.72, r: 0.09, c: '#fff4d6' }, plane: { kind: 'biplane', x: 0.42, y: 0.4, s: 0.42, a: -0.18, c: '#a33b2b' } },
};

function lerpColor(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (sh) => Math.round(((pa >> sh) & 255) * (1 - t) + ((pb >> sh) & 255) * t);
  return [ch(16), ch(8), ch(0)];
}
function gradAt(stops, t) {
  const n = stops.length - 1;
  const i = Math.min(n - 1, Math.floor(t * n));
  return lerpColor(stops[i], stops[i + 1], t * n - i);
}

/** Lidmašīnas siluets (gleznas koordinātās, centrs 0,0, garums ~1). */
function planeShape(c, kind) {
  c.beginPath();
  if (kind === 'prop' || kind === 'biplane') {
    c.ellipse(0, 0, 0.42, 0.06, 0, 0, Math.PI * 2); // fizelāža
    c.moveTo(-0.05, 0); c.lineTo(0.1, -0.32); c.lineTo(0.2, -0.32); c.lineTo(0.12, 0); c.closePath(); // spārns (tālākais)
    c.moveTo(-0.38, -0.02); c.lineTo(-0.45, -0.18); c.lineTo(-0.38, -0.18); c.lineTo(-0.3, -0.02); c.closePath(); // stabilizators
    if (kind === 'biplane') { c.rect(-0.02, -0.16, 0.26, 0.03); c.rect(-0.04, 0.05, 0.28, 0.03); }
  } else {
    c.ellipse(0.02, 0, 0.48, 0.05, 0, 0, Math.PI * 2);
    c.moveTo(-0.08, 0); c.lineTo(-0.28, -0.3); c.lineTo(-0.2, -0.3); c.lineTo(0.08, 0); c.closePath();
    c.moveTo(-0.08, 0.02); c.lineTo(-0.22, 0.2); c.lineTo(-0.15, 0.2); c.lineTo(0.06, 0.02); c.closePath();
    c.moveTo(-0.38, -0.02); c.lineTo(-0.5, -0.2); c.lineTo(-0.44, -0.2); c.lineTo(-0.32, -0.02); c.closePath(); // kīlis
    c.ellipse(-0.06, 0.07, 0.07, 0.025, 0, 0, Math.PI * 2); // dzinējs
  }
  c.fill();
}

/** Eļļas tehnika: tūkstošiem īsu otas triepienu ar krāsas troksni, pēc tam audekla faktūra. */
function paintCanvas(variant, cw, ch) {
  const sc = SCENES[variant] || SCENES.sunset;
  return (c) => {
    const r = rng(hashString(`oil-${variant}`));
    const horizon = 0.7;
    // pamatkrāsa
    for (let y = 0; y < ch; y += 4) {
      const t = y / ch;
      const col = t < horizon ? gradAt(sc.sky, t / horizon) : gradAt(sc.ground, (t - horizon) / (1 - horizon));
      c.fillStyle = `rgb(${col.join(',')})`;
      c.fillRect(0, y, cw, 4);
    }
    // otas triepieni (horizontāli debesīs, slīpi zemē)
    for (let i = 0; i < 4200; i++) {
      const x = r() * cw;
      const y = r() * ch;
      const t = y / ch;
      const base = t < horizon ? gradAt(sc.sky, t / horizon) : gradAt(sc.ground, (t - horizon) / (1 - horizon));
      const j = (r() - 0.5) * 46;
      c.strokeStyle = `rgba(${base.map((v) => Math.max(0, Math.min(255, Math.round(v + j + (r() - 0.5) * 20)))).join(',')},${0.35 + r() * 0.45})`;
      c.lineWidth = 2 + r() * 6;
      c.lineCap = 'round';
      const len = 8 + r() * 26;
      const ang = t < horizon ? (r() - 0.5) * 0.5 : 0.3 + (r() - 0.5) * 0.6;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + Math.cos(ang) * len * 0.5, y + Math.sin(ang) * len * 0.5 + (r() - 0.5) * 4, x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      c.stroke();
    }
    // saule ar oreolu
    if (sc.sun) {
      const sx = sc.sun.x * cw; const sy = (1 - sc.sun.y) * ch; const sr = sc.sun.r * cw;
      const gr = c.createRadialGradient(sx, sy, sr * 0.2, sx, sy, sr * 3);
      gr.addColorStop(0, sc.sun.c); gr.addColorStop(0.35, 'rgba(255,230,170,0.45)'); gr.addColorStop(1, 'rgba(255,230,170,0)');
      c.fillStyle = gr; c.fillRect(sx - sr * 3, sy - sr * 3, sr * 6, sr * 6);
      for (let i = 0; i < 160; i++) { const a = r() * Math.PI * 2; const d = r() * sr; c.fillStyle = `rgba(255,${235 + Math.round(r() * 20)},${170 + Math.round(r() * 60)},0.6)`; c.fillRect(sx + Math.cos(a) * d, sy + Math.sin(a) * d, 4, 3); }
    }
    // mākoņi – biezi triepieni
    for (let k = 0; k < 6; k++) {
      const cx = r() * cw; const cy = (0.1 + r() * 0.4) * ch;
      for (let i = 0; i < 70; i++) {
        c.fillStyle = `rgba(${variant === 'storm' ? '70,85,98' : '255,240,225'},${0.12 + r() * 0.2})`;
        c.beginPath(); c.ellipse(cx + (r() - 0.5) * cw * 0.25, cy + (r() - 0.5) * ch * 0.05, 6 + r() * 16, 3 + r() * 6, 0, 0, Math.PI * 2); c.fill();
      }
    }
    if (variant === 'storm') for (let i = 0; i < 300; i++) { c.strokeStyle = 'rgba(200,210,220,0.18)'; c.lineWidth = 1; const x = r() * cw; const y = r() * ch; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 6, y + 22); c.stroke(); }
    // skrejceļš / laukums
    if (sc.plane.apron) { c.fillStyle = 'rgba(230,200,120,0.5)'; for (let i = 0; i < 9; i++) c.fillRect(cw * (0.08 + i * 0.1), ch * 0.86, cw * 0.05, 3); }
    // lidmašīna ar ēnojumu (triepienu kārta virsū)
    const p = sc.plane;
    c.save();
    c.translate(p.x * cw, (1 - p.y) * ch - ch * 0.12);
    c.rotate(p.a);
    c.scale(p.s * cw, p.s * cw);
    c.fillStyle = p.c;
    planeShape(c, p.kind);
    c.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(${r() < 0.5 ? '255,240,210' : '0,0,0'},${0.06 + r() * 0.12})`; c.fillRect(-0.5 + r(), -0.35 + r() * 0.6, 0.06, 0.012); }
    c.restore();
    // laka / audekla faktūra
    for (let y = 0; y < ch; y += 3) { c.fillStyle = `rgba(0,0,0,${0.03 + (y % 6 ? 0 : 0.03)})`; c.fillRect(0, y, cw, 1); }
    for (let x = 0; x < cw; x += 3) { c.fillStyle = 'rgba(255,255,255,0.025)'; c.fillRect(x, 0, 1, ch); }
    // paraksts
    c.fillStyle = 'rgba(40,20,10,0.75)'; c.font = `italic ${Math.round(ch * 0.05)}px Georgia, serif`; c.textAlign = 'right';
    c.fillText('H. Vītols', cw - 14, ch - 12);
  };
}

/** Ierāmēta glezna pie sienas (aizmugure −v pret sienu, apakšmala mountY). */
function oilPainting(g, e) {
  const { w, d, h } = e;
  const y0 = e.mountY ?? 1.4;
  const ph = h - y0;
  const fr = Math.min(0.09, w * 0.08); // rāmja platums
  const iw = w - fr * 2;
  const ih = ph - fr * 2;
  const v = e.variant || 'sunset';
  const cw = 512;
  const ch = Math.round((cw * ih) / iw);
  const tex = canvasTex(`oil|${v}|${cw}x${ch}`, cw, ch, paintCanvas(v, cw, ch));
  const yc = y0 + ph / 2;
  const back = -d / 2;
  // audekls
  texPlane(g, texMat(`oil|${v}|${cw}x${ch}`, tex), iw, ih, 0, yc, back + 0.03);
  // zeltīts rāmis: ārējā mala, iekšējā pakāpe, stūru rotājumi
  for (const [bw, bh, x, y] of [[w, fr, 0, y0 + fr / 2], [w, fr, 0, y0 + ph - fr / 2], [fr, ph, -w / 2 + fr / 2, yc], [fr, ph, w / 2 - fr / 2, yc]]) {
    addBox(g, GOLD, bw, bh, d, x, y, 0, { emissive: 0x2a1a05 });
  }
  for (const [bw, bh, x, y] of [[iw, 0.018, 0, y0 + fr - 0.009], [iw, 0.018, 0, y0 + ph - fr + 0.009], [0.018, ih, -iw / 2 - 0.009 + 0.018, yc], [0.018, ih, iw / 2 + 0.009 - 0.018, yc]]) {
    addBox(g, GOLD_DARK, bw, bh, 0.015, x, y, d / 2 + 0.004);
  }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) addBox(g, 0xd4a64a, fr * 0.7, fr * 0.7, 0.02, sx * (w / 2 - fr / 2), yc + sy * (ph / 2 - fr / 2), d / 2 + 0.008, { emissive: 0x3a2508 });
  // misiņa plāksnīte
  addBox(g, 0xc9a227, Math.min(0.22, w * 0.2), 0.04, 0.008, 0, y0 + fr / 2, d / 2 + 0.006, { emissive: 0x2a1a05 });
}

// ================================================================ papīri
/** Papīru kaudze uz virsmas (augšā – nedaudz pagrieztas lapas). */
function paperPile(g, x, y, z, n, r, { w = 0.22, d = 0.3, color = 0xfafafa } = {}) {
  let yy = y;
  for (let i = 0; i < n; i++) {
    const m = addBox(g, i % 7 === 3 ? 0xfff4c2 : i % 9 === 5 ? 0xd6ecff : color, w, 0.006, d, x + (r() - 0.5) * 0.02, yy + 0.003, z + (r() - 0.5) * 0.02);
    m.rotation.y = (r() - 0.5) * 0.16;
    yy += 0.006;
  }
  return yy;
}
/** Papīri, mapes un plaukts „IN / OUT” uz rakstāmgalda (desk.paperwork). Galda virsma y 0,76. */
export function deskPaperwork(g, e) {
  const { w, d } = e;
  const r = rng(hashString(`${e.id}-papers`));
  const zb = -d / 2;
  const y = 0.76;
  // kaudzes galda malās (monitori vidū)
  paperPile(g, -w / 2 + 0.17, y, zb + 0.2, 14, r);
  paperPile(g, -w / 2 + 0.17, y, zb + 0.55, 9, r);
  paperPile(g, w / 2 - 0.17, y, zb + 0.2, 18, r);
  // „IN / OUT” plaukts
  for (let k = 0; k < 2; k++) {
    const yy = y + 0.01 + k * 0.07;
    addBox(g, 0x2d3436, 0.26, 0.008, 0.34, w / 2 - 0.2, yy, zb + 0.6);
    paperPile(g, w / 2 - 0.2, yy + 0.006, zb + 0.6, 5, r);
  }
  for (const s of [-1, 1]) addBox(g, 0x2d3436, 0.008, 0.15, 0.34, w / 2 - 0.2 + s * 0.13, y + 0.075, zb + 0.6);
  // atvērta mape un pildspalva priekšā
  addBox(g, 0x1f5fbf, 0.46, 0.006, 0.31, -0.05, y + 0.003, zb + 0.66);
  addBox(g, 0xffffff, 0.21, 0.004, 0.29, -0.16, y + 0.008, zb + 0.66);
  addBox(g, 0xffffff, 0.21, 0.004, 0.29, 0.07, y + 0.008, zb + 0.66);
  for (let i = 0; i < 6; i++) addBox(g, 0x7f8c8d, 0.15, 0.002, 0.008, 0.07, y + 0.011, zb + 0.56 + i * 0.035);
  const pen = addCyl(g, 0x111111, 0.006, 0.14, 0.2, y + 0.012, zb + 0.7, 'x');
  pen.rotation.y = 0.5;
  // krāsu paraugu vēdeklis
  for (let i = 0; i < 6; i++) {
    const m = addBox(g, [0xc0392b, 0xe67e22, 0xf1c40f, 0x27ae60, 0x2980b9, 0x8e44ad][i], 0.04, 0.004, 0.2, -w / 2 + 0.45, y + 0.004 + i * 0.002, zb + 0.6);
    m.rotation.y = -0.5 + i * 0.18;
  }
}

/** Sānu galdiņš ar papīru kaudzēm, mapju rindu un kasti ar darba kartēm. */
function paperTable(g, e) {
  const { w, d } = e;
  const r = rng(hashString(e.id));
  const ty = 0.74;
  addBox(g, 0xd8c6a5, w, 0.04, d, 0, ty, 0);
  for (const x of [-w / 2 + 0.04, w / 2 - 0.04]) for (const z of [-d / 2 + 0.04, d / 2 - 0.04]) addBox(g, 0x7f8c8d, 0.04, ty - 0.02, 0.04, x, (ty - 0.02) / 2, z);
  addBox(g, 0xd8c6a5, w - 0.1, 0.03, d - 0.1, 0, 0.2, 0); // apakšējais plaukts
  // kaudzes virsū
  const piles = [[-w / 2 + 0.2, -0.12, 22], [-w / 2 + 0.2, 0.15, 12], [-0.05, -0.1, 30], [0.2, 0.15, 8]];
  for (const [x, z, n] of piles) paperPile(g, x, ty + 0.02, z, n, r);
  // mapes stāvus pie aizmugures
  let x = w / 2 - 0.5;
  for (let i = 0; i < 7; i++) { addBox(g, [0x1f3a5f, 0xc0392b, 0x27ae60, 0xf1c40f][i % 4], 0.055, 0.3, 0.26, x, ty + 0.17, -d / 2 + 0.18); x += 0.06; }
  // kartona kastes apakšējā plauktā
  for (const bx of [-w / 4, w / 4]) { addBox(g, 0xb08a5a, w / 2 - 0.12, 0.28, d - 0.18, bx, 0.36, 0); addBox(g, 0xffffff, 0.16, 0.08, 0.002, bx, 0.38, (d - 0.18) / 2 + 0.002); }
  paperPile(g, w / 4, 0.5, 0, 10, r, { w: 0.3, d: 0.4 });
}

// ================================================================ aviācijas detaļu plaukti
const SHELF_STYLE = {
  serviceable: { color: '#1e8449', tag: 0x27ae60, title: 'SERVICEABLE', sub: 'Approved parts · ready for issue', frame: 0x1e8449 },
  unserviceable: { color: '#c0392b', tag: 0xe74c3c, title: 'UNSERVICEABLE', sub: '← TO COMPOSITE WORKSHOP · awaiting repair', frame: 0xa93226 },
};
/**
 * Stāvplaukts ar 3 līmeņiem (rāmis zaļš / sarkans pēc stāvokļa), detaļas ar birkām (kastes, paneļi, ritenis, izpildmehānismi),
 * virsū plāksne ar uzrakstu (abas puses); unserviceable – sarkana josla „U/S” un virziens uz Composite workshop.
 */
function partsShelving(g, e) {
  const { w, d } = e;
  const v = e.variant === 'unserviceable' ? 'unserviceable' : 'serviceable';
  const S = SHELF_STYLE[v];
  const r = rng(hashString(e.id));
  const top = 2.15;
  // rāmis
  for (const x of [-w / 2 + 0.03, w / 2 - 0.03]) for (const z of [-d / 2 + 0.03, d / 2 - 0.03]) addBox(g, S.frame, 0.06, top, 0.06, x, top / 2, z);
  const levels = [0.1, 0.8, 1.5, 2.12];
  for (const y of levels) {
    addBox(g, 0xa8b0b6, w - 0.04, 0.03, d - 0.04, 0, y, 0);
    addBox(g, S.frame, w, 0.06, 0.04, 0, y + 0.01, d / 2 - 0.02); // priekšējā sija
  }
  // detaļas līmeņos
  for (const [li, y] of levels.slice(0, 3).entries()) {
    let x = -w / 2 + 0.12;
    while (x < w / 2 - 0.35) {
      const kind = Math.floor(r() * 4);
      let bw;
      if (kind === 0) { // kaste ar detaļu
        bw = 0.38 + r() * 0.2;
        addBox(g, 0xc8a06a, bw, 0.3, d - 0.18, x + bw / 2, y + 0.165, 0);
        addBox(g, 0xffffff, 0.14, 0.09, 0.004, x + bw / 2, y + 0.2, (d - 0.18) / 2 + 0.003);
      } else if (kind === 1) { // kompozīta panelis (stāvus)
        bw = 0.1;
        const m = addBox(g, v === 'serviceable' ? 0xdfe6e9 : 0x8d8f7a, 0.04, 0.5, d - 0.15, x + 0.05, y + 0.27, 0);
        m.rotation.z = 0.08;
        if (v === 'unserviceable') addBox(g, 0x5c4033, 0.045, 0.12, 0.18, x + 0.05, y + 0.35, 0.05); // bojājuma vieta
      } else if (kind === 2 && li === 0) { // ritenis
        bw = 0.6;
        addCyl(g, 0x1b1b1b, 0.27, 0.22, x + 0.3, y + 0.29, 0, 'x');
        addCyl(g, 0xbdc3c7, 0.14, 0.24, x + 0.3, y + 0.29, 0, 'x');
      } else { // izpildmehānisms / LRU bloks
        bw = 0.42;
        addCyl(g, 0x95a5a6, 0.05, 0.36, x + 0.21, y + 0.08, 0, 'x');
        addBox(g, 0x2c3e50, 0.16, 0.14, 0.18, x + 0.21, y + 0.09, -0.12);
      }
      // birka (zaļa / sarkana) uz detaļas
      addBox(g, S.tag, 0.06, 0.09, 0.004, x + Math.min(bw, 0.3) / 2, y + 0.08, d / 2 - 0.07, { emissive: S.tag, emissiveIntensity: 0.15 });
      x += bw + 0.08;
    }
  }
  // grīdas līmeņa krāsu josla priekšā
  addBox(g, S.tag, w, 0.012, 0.08, 0, 0.006, d / 2 + 0.05);
  // uzrakstu plāksne virsū (abās pusēs) – lasāma no ejas
  const lab = canvasTex(`shelfsign|${v}|${e.part || 1}`, 768, 192, (c, cw, ch) => {
    c.fillStyle = S.color; c.fillRect(0, 0, cw, ch);
    c.fillStyle = '#ffffff'; c.fillRect(8, 8, cw - 16, ch - 16);
    c.fillStyle = S.color; c.fillRect(16, 16, cw - 32, ch - 32);
    c.fillStyle = '#ffffff'; c.textAlign = 'center';
    c.font = `900 ${Math.round(ch * 0.42)}px ${FONT}`;
    c.fillText(S.title, cw / 2, ch * 0.52);
    c.font = `600 ${Math.round(ch * 0.17)}px ${FONT}`;
    c.fillText(S.sub, cw / 2, ch * 0.82);
  });
  const sh = 0.5;
  const sw = Math.min(w - 0.1, 2.0);
  addBox(g, S.frame, sw + 0.06, sh + 0.06, 0.04, 0, top + 0.05 + sh / 2, 0);
  for (const sgn of [1, -1]) {
    const m = texPlane(g, texMat(`shelfsign|${v}|${e.part || 1}`, lab), sw, sh, 0, top + 0.05 + sh / 2, sgn * 0.025, { rotY: sgn > 0 ? 0 : Math.PI });
    m.name = `shelf-sign-${v}`;
  }
  for (const x of [-sw / 2 + 0.1, sw / 2 - 0.1]) addBox(g, S.frame, 0.04, 0.08, 0.04, x, top + 0.04, 0);
  g.userData.shelfLabel = v === 'serviceable' ? 'SERVICEABLE' : 'UNSERVICEABLE – TO COMPOSITE WORKSHOP';
  g.userData.noBatch = true;
}

export const BUILDERS_V22 = { oilPainting, paperTable, partsShelving };
