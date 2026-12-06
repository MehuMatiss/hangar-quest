// v21: jaunie modeļi – R2/L2 platforma ar paceļamu klāju, instrumentu plaukti (atslēgas, urbjmašīnas, jaukti), ledusskapji,
// pedāļa atkritumu tvertne, „Dirty Dozen” plakāti, Bay 2 projekta lapa, datoru ekrāni (motociklu katalogs, apkopes
// rokasgrāmatas), evolūcijas laika līnijas plakāti, Facility rasējumi, šujmašīnas, ādas / auduma plaukts, paklāju ruļļi,
// grieztais paklājs, kūkas galds, reģistratūra ar lidmašīnu modeļiem.
// Lokāli: u = x (gar platumu w), v = z (gar dziļumu d, +v – priekša), y – augstums.
import * as THREE from 'three';
import { addBox, addCyl, addBeam, makeTextPlane, rng, hashString, mat } from './common.js';
import { canvasTex, texMat, texPlane } from './propsV18.js';
import { receptionDesk } from './propsV20.js';
import { screenTexV23 } from './propsV23.js';

const YELLOW = 0xf5c518;
const STEEL = 0x8c959e;
const DARK = 0x2d3436;
const FONT = '"Segoe UI", Arial, sans-serif';

/** Ekrāna / plakāta materiāls, kas nav atkarīgs no apgaismojuma (lasāms arī tumšākā telpā). */
const basicCache = new Map();
function basicMat(key, tex) {
  if (!basicCache.has(key)) basicCache.set(key, new THREE.MeshBasicMaterial({ map: tex }));
  return basicCache.get(key);
}
function wrapText(c, text, x, y, maxW, lh) {
  const words = String(text).split(' ');
  let line = '';
  let yy = y;
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (c.measureText(t).width > maxW && line) { c.fillText(line, x, yy); line = w; yy += lh; } else line = t;
  }
  if (line) c.fillText(line, x, yy);
  return yy + lh;
}

// ================================================================ R2/L2 platforma ar paceļamu klāju
/**
 * Pamatne (rāmis, riteņi) uz grīdas; teleskopiski balsti; kāpnes (pakāpieni, vaigi, margas) no grīdas līdz klājam;
 * klājs, josla gar galeriju ar dzelteni melnu pakāpienu, margas un vadības pults. g.userData.setDeck(h) pārbīda klāju un
 * pārveido kāpnes (pakāpienu skaits nemainās).
 */
function liftPlatform(g, e) {
  const W = e.walk;
  const z = Object.fromEntries(W.zones.map((q) => [q.id, q]));
  const railH = W.railH ?? 1.1;
  const hw = e.w / 2;
  const hd = e.d / 2;
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const box = (parent, color, opts) => { const m = new THREE.Mesh(unit, mat(color, opts)); parent.add(m); return m; };
  const setBox = (m, u0, u1, y0, y1, v0, v1) => { m.scale.set(Math.max(1e-3, u1 - u0), Math.max(1e-3, y1 - y0), Math.max(1e-3, v1 - v0)); m.position.set((u0 + u1) / 2, (y0 + y1) / 2, (v0 + v1) / 2); };
  // pamatne
  for (const [u0, u1, v0, v1] of [[-hw, hw, -hd, -hd + 0.12], [-hw, hw, hd - 0.12, hd], [-hw, -hw + 0.12, -hd, hd], [hw - 0.12, hw, -hd, hd]]) addBox(g, YELLOW, u1 - u0, 0.14, v1 - v0, (u0 + u1) / 2, 0.16, (v0 + v1) / 2);
  for (const u of [-hw + 0.15, hw - 0.15]) for (const v of [-hd + 0.15, hd - 0.15]) { addCyl(g, 0x1b1b1b, 0.08, 0.06, u, 0.08, v, 'x'); addBox(g, DARK, 0.1, 0.06, 0.1, u, 0.12, v); }
  // klāja grupa (y = h)
  const deck = new THREE.Group();
  deck.name = 'lift-deck';
  g.add(deck);
  const plate = (q, color, dh = 0) => {
    const m = box(deck, color);
    setBox(m, q.u[0], q.u[1], dh - 0.08, dh, q.v[0], q.v[1]);
    return m;
  };
  plate(z.deck, 0x9aa1a8);
  plate(z.strip, 0x9aa1a8);
  // pakāpiens (josla pie galerijas) – dzelteni melnas joslas virsū
  const st = z.step;
  const stepM = box(deck, 0x2d3436);
  setBox(stepM, st.u[0], st.u[1], -0.08, st.dh, st.v[0], st.v[1]);
  const nStripe = Math.max(2, Math.round((st.v[1] - st.v[0]) / 0.25));
  for (let i = 0; i < nStripe; i += 2) {
    const s = box(deck, YELLOW);
    const a = st.v[0] + ((st.v[1] - st.v[0]) * i) / nStripe;
    setBox(s, st.u[0] + 0.01, st.u[1] - 0.01, st.dh, st.dh + 0.004, a, a + (st.v[1] - st.v[0]) / nStripe);
  }
  // klāja apmale (dzeltena)
  for (const q of [z.deck, z.strip]) {
    const m = box(deck, YELLOW);
    setBox(m, q.u[0], q.u[1], -0.2, -0.08, q.v[0], q.v[1]);
  }
  // margas uz klāja līmeņa daļām: E (klāja austrumu mala), stripEnd, W (klāja daļa), mid (joslas daļa)
  const railParts = [];
  const flatRail = (u0, u1, v0, v1, base = 0) => {
    const alongV = v1 - v0 > u1 - u0;
    const len = alongV ? v1 - v0 : u1 - u0;
    const n = Math.max(1, Math.round(len / 0.9));
    const cu = (u0 + u1) / 2;
    const cv = (v0 + v1) / 2;
    for (let i = 0; i <= n; i++) {
      const s = (alongV ? v0 : u0) + (i * len) / n;
      const p = box(deck, YELLOW);
      setBox(p, alongV ? cu - 0.025 : s - 0.025, alongV ? cu + 0.025 : s + 0.025, base, base + railH, alongV ? s - 0.025 : cv - 0.025, alongV ? s + 0.025 : cv + 0.025);
    }
    for (const y of [railH - 0.04, railH * 0.5]) {
      const b = box(deck, YELLOW);
      setBox(b, alongV ? cu - 0.025 : u0, alongV ? cu + 0.025 : u1, base + y, base + y + 0.045, alongV ? v0 : cv - 0.025, alongV ? v1 : cv + 0.025);
    }
    railParts.push({ u0, u1, v0, v1 });
  };
  const v0 = z.deck.v[0];
  const rail = (id) => W.rails.find((r) => r.id === id);
  const rE = rail('E');
  flatRail(rE.u[0], rE.u[1], rE.v[0], rE.v[1]);
  const rS = rail('stripEnd');
  flatRail(rS.u[0], rS.u[1], rS.v[0], rS.v[1]);
  const rW = rail('W');
  flatRail(rW.u[0], rW.u[1], v0, rW.v[1]);
  const rM = rail('mid');
  flatRail(rM.u[0], rM.u[1], z.strip.v[0], rM.v[1]);
  // vadības pults (pie rietumu margas): korpuss, ▲ / ▼ pogas, avārijas stop, uzraksts
  const c = W.controller;
  const ctl = new THREE.Group();
  ctl.position.set(c.u, 0, c.v);
  ctl.rotation.y = c.u < 0 ? Math.PI / 2 : -Math.PI / 2; // seja uz klāja vidu
  deck.add(ctl);
  addBox(ctl, 0x5d6d7e, 0.06, 0.9, 0.06, 0, 0.45, -0.05);
  addBox(ctl, 0xecf0f1, 0.34, 0.42, 0.14, 0, 1.05, 0);
  addBox(ctl, 0x2ecc71, 0.12, 0.08, 0.03, -0.07, 1.14, 0.08, { emissive: 0x1e8449 });
  addBox(ctl, 0xc0392b, 0.12, 0.08, 0.03, -0.07, 0.98, 0.08, { emissive: 0x922b21 });
  addCyl(ctl, 0xe74c3c, 0.045, 0.04, 0.09, 1.06, 0.085, 'z');
  const tag = makeTextPlane(['▲ RAISE', '▼ LOWER'], { width: 0.3, aspect: 1.6, color: '#1b1b1b', bg: '#f2c230' });
  tag.position.set(0, 1.39, 0.03);
  ctl.add(tag);
  ctl.name = 'lift-controller';
  // kāpnes un slīpās margas (pārzīmē setDeck)
  const S = z.stairs;
  const nT = 14;
  const treads = Array.from({ length: nT }, () => box(g, 0x9aa1a8));
  const strings = [box(g, YELLOW), box(g, YELLOW)];
  const handrails = [box(g, YELLOW), box(g, YELLOW)];
  const posts = [];
  const railUs = [rW.u, rM.u].map((r) => (r[0] + r[1]) / 2);
  for (const ru of railUs) for (let i = 0; i < 4; i++) posts.push({ m: box(g, YELLOW), u: ru, k: i / 3 });
  // teleskopiskie balsti: ārējā caurule (fiksēta) + iekšējais virzulis (līdz klājam)
  const legPts = [[z.deck.u[0] + 0.15, hd - 0.15], [z.deck.u[1] - 0.15, hd - 0.15], [z.deck.u[0] + 0.15, v0 + 0.15], [z.deck.u[1] - 0.15, v0 + 0.15], [(z.strip.u[0] + z.step.u[1]) / 2, z.strip.v[0] + 0.15]];
  const inner = [];
  for (const [u, v] of legPts) {
    addCyl(g, 0x5d6d7e, 0.09, 1.6, u, 0.95, v, 'y');
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 12), mat(0xd5dbe0));
    m.position.set(u, 0, v);
    g.add(m);
    inner.push(m);
  }
  const sloped = (m, u, ya, yb, va, vb, th) => {
    const len = Math.hypot(yb - ya, vb - va);
    m.scale.set(th, th, len);
    m.position.set(u, (ya + yb) / 2, (va + vb) / 2);
    m.rotation.set(-Math.atan2(yb - ya, vb - va), 0, 0);
  };
  const setDeck = (h) => {
    deck.position.y = h;
    const run = S.v[1] - S.v[0];
    const su = [Math.min(S.u[0], S.u[1]), Math.max(S.u[0], S.u[1])];
    treads.forEach((m, i) => {
      const k = (i + 1) / (nT + 1);
      const y = h * k;
      setBox(m, su[0] + 0.06, su[1] - 0.06, y - 0.04, y, S.v[0] + run * k - 0.14, S.v[0] + run * k + 0.14);
    });
    sloped(strings[0], su[0] + 0.04, 0.1, h - 0.05, S.v[0], S.v[1], 0.08);
    sloped(strings[1], su[1] - 0.04, 0.1, h - 0.05, S.v[0], S.v[1], 0.08);
    railUs.forEach((u, i) => sloped(handrails[i], u, railH, h + railH, S.v[0], S.v[1], 0.05));
    for (const p of posts) {
      const v = S.v[0] + run * p.k;
      const y = h * p.k;
      setBox(p.m, p.u - 0.025, p.u + 0.025, y, y + railH, v - 0.025, v + 0.025);
    }
    for (const m of inner) { m.scale.y = Math.max(0.05, h - 0.2); m.position.y = (h - 0.2) / 2 + 0.05; }
    g.userData.deckH = h;
  };
  setDeck(e.deckH);
  g.userData.setDeck = setDeck;
  g.userData.controller = ctl;
}

// ================================================================ Toolstore – instrumentu plaukti
/** Plaukts ar instrumentiem: variant 'spanners' (atslēgu komplekti, uzgriežņu atslēgas), 'drills' (akumulatora
 * urbjmašīnas ar akumulatoriem un lādētājiem), 'mixed' (galatslēgu kastes, skrūvgrieži, knaibles, dinamometriskās atslēgas). */
function toolShelf(g, e) {
  const { w, d, h } = e;
  const r = rng(hashString(e.id));
  const levels = [0.12, 0.62, 1.12, 1.62];
  for (const s of [-1, 1]) addBox(g, 0x1f5fa8, 0.05, h, 0.05, s * (w / 2 - 0.03), h / 2, -d / 2 + 0.03), addBox(g, 0x1f5fa8, 0.05, h, 0.05, s * (w / 2 - 0.03), h / 2, d / 2 - 0.03);
  addBox(g, 0xbfc5ca, w, h - 0.1, 0.02, 0, h / 2, -d / 2 + 0.01); // perforēta aizmugure
  for (const y of levels) addBox(g, 0xd0d4d8, w - 0.04, 0.03, d - 0.04, 0, y, 0);
  addBox(g, 0xe8731c, w - 0.06, 0.06, 0.02, 0, h - 0.06, d / 2 - 0.01); // etiķetes josla
  const v = e.variant || 'mixed';
  for (const [li, y] of levels.entries()) {
    if (li === 0 && v !== 'drills') {
      // apakšā – instrumentu kastes
      for (let x = -w / 2 + 0.3; x < w / 2 - 0.2; x += 0.55) { addBox(g, r() < 0.5 ? 0xc0392b : 0x2c3e50, 0.48, 0.24, d * 0.7, x, y + 0.14, 0); addBox(g, 0xbdc3c7, 0.2, 0.025, 0.04, x, y + 0.27, 0); }
      continue;
    }
    if (v === 'spanners') {
      // atslēgu turētāji: kombinētās atslēgas rindā, pēc izmēra
      for (let x = -w / 2 + 0.12, k = 0; x < w / 2 - 0.08; x += 0.07, k++) {
        const len = 0.12 + (k % 12) * 0.012;
        const m = addBox(g, 0xd5dbe0, 0.018, 0.006, len, x, y + 0.035, -0.02, { emissive: 0x111111 });
        m.rotation.y = 0.12;
        addCyl(g, 0xc3c9cf, 0.022, 0.012, x, y + 0.04, -0.02 + len / 2, 'y');
      }
      addBox(g, 0x2c3e50, w - 0.1, 0.008, 0.06, 0, y + 0.02, d / 2 - 0.08); // izmēru uzlīme
    } else if (v === 'drills') {
      // akumulatora urbjmašīnas: korpuss, rokturis, akumulators, patrona
      for (let x = -w / 2 + 0.22; x < w / 2 - 0.15; x += 0.34) {
        const col = li % 2 ? 0x1f8a4c : 0xe8731c;
        const dr = new THREE.Group();
        dr.position.set(x, y + 0.015, 0.02);
        dr.rotation.y = (r() - 0.5) * 0.3;
        addBox(dr, col, 0.08, 0.1, 0.22, 0, 0.21, 0);
        addBox(dr, DARK, 0.06, 0.14, 0.06, 0, 0.1, -0.05);
        addBox(dr, DARK, 0.1, 0.06, 0.12, 0, 0.03, -0.04);
        addCyl(dr, 0x7f8c8d, 0.022, 0.07, 0, 0.21, 0.14, 'z');
        addCyl(dr, 0xbdc3c7, 0.006, 0.08, 0, 0.21, 0.21, 'z');
        g.add(dr);
      }
      // akumulatori un lādētāji aizmugurē
      for (let x = -w / 2 + 0.15; x < w / 2 - 0.1; x += 0.2) addBox(g, DARK, 0.09, 0.06, 0.12, x, y + 0.045, -d / 2 + 0.12);
    } else {
      // jaukti: galatslēgu kastes, skrūvgriežu statīvs, knaibles, dinamometriskās atslēgas
      if (li === 1) for (let x = -w / 2 + 0.25; x < w / 2 - 0.2; x += 0.45) { addBox(g, 0xc0392b, 0.38, 0.08, 0.22, x, y + 0.055, 0); addBox(g, 0xbdc3c7, 0.3, 0.01, 0.15, x, y + 0.1, 0); }
      if (li === 2) for (let x = -w / 2 + 0.1; x < w / 2 - 0.08; x += 0.045) { const c = [0xe74c3c, 0xf1c40f, 0x2980b9, 0x27ae60][Math.floor(r() * 4)]; addCyl(g, c, 0.014, 0.1, x, y + 0.065, 0.02, 'y'); addCyl(g, 0xbdc3c7, 0.004, 0.1, x, y + 0.16, 0.02, 'y'); }
      if (li === 3) for (let x = -w / 2 + 0.15; x < w / 2 - 0.1; x += 0.28) { addBox(g, 0x95a5a6, 0.04, 0.02, 0.45, x, y + 0.03, 0); addCyl(g, DARK, 0.02, 0.12, x, y + 0.04, 0.2, 'z'); }
    }
  }
  const lab = makeTextPlane([{ spanners: 'SPANNERS', drills: 'CORDLESS DRILLS', mixed: 'SOCKETS · DRIVERS · PLIERS' }[v] || 'TOOLS'], { width: Math.min(w - 0.1, 1.6), aspect: 8, color: '#ffffff', bg: '#1f5fa8' });
  lab.position.set(0, h - 0.06, d / 2 + 0.003);
  g.add(lab);
}

// ================================================================ Breakroom – ledusskapis, pedāļa tvertne
function fridge(g, e) {
  const { w, d, h } = e;
  addBox(g, 0xecf0f1, w, h, d - 0.04, 0, h / 2, -0.02);
  addBox(g, 0xf7f9f9, w - 0.02, h * 0.62, 0.04, 0, h * 0.36, d / 2 - 0.02); // apakšējās durvis
  addBox(g, 0xf7f9f9, w - 0.02, h * 0.34, 0.04, 0, h * 0.84, d / 2 - 0.02); // saldētava
  for (const y of [h * 0.52, h * 0.74]) addBox(g, 0x95a5a6, 0.03, 0.32, 0.04, w / 2 - 0.08, y, d / 2 + 0.02);
  // magnēti un zīmīte
  addBox(g, 0xe74c3c, 0.05, 0.05, 0.01, -0.15, h * 0.6, d / 2 + 0.005);
  addBox(g, 0xf1c40f, 0.05, 0.05, 0.01, 0.05, h * 0.5, d / 2 + 0.005);
  const note = makeTextPlane([e.note2 || 'LABEL YOUR FOOD', '– Facility'], { width: 0.26, aspect: 1.3, color: '#1b1b1b', bg: '#fff59d' });
  note.position.set(-0.08, h * 0.42, d / 2 + 0.006);
  g.add(note);
}
function pedalBin(g, e) {
  const { w, h } = e;
  addCyl(g, 0xbdc3c7, w / 2, h - 0.04, 0, (h - 0.04) / 2, 0, 'y');
  addCyl(g, 0x7f8c8d, w / 2 + 0.01, 0.04, 0, h - 0.02, 0, 'y');
  addBox(g, DARK, 0.12, 0.02, 0.08, 0, 0.03, w / 2 + 0.02);
}

// ================================================================ Mechanics room – Dirty Dozen, projekta lapa, ekrāni
export const DIRTY_DOZEN = [
  ['Lack of Communication', 'Say it, write it, read it back.'],
  ['Complacency', 'Expect to find a fault. Never sign for what you did not see.'],
  ['Lack of Knowledge', 'Check the current manual. Ask when unsure.'],
  ['Distraction', 'Mark where you stopped. Re-check the last step.'],
  ['Lack of Teamwork', 'Share the plan. Brief the next shift.'],
  ['Fatigue', 'Know your limits. Get a second check when tired.'],
  ['Lack of Resources', 'Right tool, right part, right data – or stop.'],
  ['Pressure', 'Ask if the deadline is real. Safety is not negotiable.'],
  ['Lack of Assertiveness', 'Speak up. Refuse to compromise standards.'],
  ['Stress', 'Take a breath. Look at the job rationally.'],
  ['Lack of Awareness', 'Think what could happen. Check what others did.'],
  ['Norms', 'Do it by the book – not by habit.'],
];
const DD_ICONS = ['talk', 'sleep', 'book', 'phone', 'team', 'sleep', 'box', 'clock', 'hand', 'heart', 'eye', 'loop'];
function ddIcon(c, kind, x, y, s) {
  c.save();
  c.translate(x, y);
  c.strokeStyle = '#ffffff'; c.fillStyle = '#ffffff'; c.lineWidth = s * 0.07;
  const circle = (cx, cy, r, fill = false) => { c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); fill ? c.fill() : c.stroke(); };
  if (kind === 'talk') { c.beginPath(); c.ellipse(-s * 0.1, -s * 0.05, s * 0.32, s * 0.22, 0, 0, 7); c.stroke(); c.beginPath(); c.moveTo(-s * 0.25, s * 0.13); c.lineTo(-s * 0.35, s * 0.32); c.lineTo(-s * 0.08, s * 0.16); c.stroke(); }
  else if (kind === 'sleep') { c.font = `bold ${s * 0.5}px ${FONT}`; c.textAlign = 'center'; c.fillText('Z z', 0, s * 0.15); }
  else if (kind === 'book') { c.strokeRect(-s * 0.32, -s * 0.25, s * 0.3, s * 0.5); c.strokeRect(s * 0.02, -s * 0.25, s * 0.3, s * 0.5); }
  else if (kind === 'phone') { c.strokeRect(-s * 0.15, -s * 0.32, s * 0.3, s * 0.6); circle(0, s * 0.2, s * 0.03, true); }
  else if (kind === 'team') { for (const dx of [-0.22, 0, 0.22]) { circle(dx * s, -s * 0.12, s * 0.09); c.beginPath(); c.arc(dx * s, s * 0.2, s * 0.14, Math.PI, 0); c.stroke(); } }
  else if (kind === 'box') { c.strokeRect(-s * 0.3, -s * 0.2, s * 0.6, s * 0.42); c.beginPath(); c.moveTo(-s * 0.3, -s * 0.2); c.lineTo(0, s * 0.02); c.lineTo(s * 0.3, -s * 0.2); c.stroke(); }
  else if (kind === 'clock') { circle(0, 0, s * 0.3); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -s * 0.2); c.moveTo(0, 0); c.lineTo(s * 0.15, s * 0.05); c.stroke(); }
  else if (kind === 'hand') { c.beginPath(); c.moveTo(-s * 0.2, s * 0.3); c.lineTo(-s * 0.2, -s * 0.1); for (let i = 0; i < 4; i++) { c.lineTo(-s * 0.2 + i * s * 0.12, -s * 0.3); c.lineTo(-s * 0.14 + i * s * 0.12, -s * 0.1); } c.lineTo(s * 0.25, s * 0.3); c.closePath(); c.stroke(); }
  else if (kind === 'heart') { c.beginPath(); c.moveTo(0, s * 0.28); c.bezierCurveTo(-s * 0.45, -s * 0.05, -s * 0.2, -s * 0.38, 0, -s * 0.12); c.bezierCurveTo(s * 0.2, -s * 0.38, s * 0.45, -s * 0.05, 0, s * 0.28); c.stroke(); }
  else if (kind === 'eye') { c.beginPath(); c.ellipse(0, 0, s * 0.34, s * 0.18, 0, 0, 7); c.stroke(); circle(0, 0, s * 0.09, true); }
  else { c.beginPath(); c.arc(0, 0, s * 0.27, 0.3, Math.PI * 1.8); c.stroke(); c.beginPath(); c.moveTo(s * 0.27, -s * 0.12); c.lineTo(s * 0.3, s * 0.08); c.lineTo(s * 0.1, -s * 0.02); c.stroke(); }
  c.restore();
}
/** Human factors „Dirty Dozen” plakāts (e.index 0…11): numurs, piktogramma, nosaukums, padoms. */
function hfPlacard(g, e) {
  const { w, h } = e;
  const y0 = e.mountY ?? 1.45;
  const ph = h - y0;
  const [title, tip] = DIRTY_DOZEN[e.index];
  const key = `dd|${e.index}`;
  const tex = canvasTex(key, 300, Math.round((300 * ph) / w), (c, cw, ch) => {
    c.fillStyle = '#fdfdfd'; c.fillRect(0, 0, cw, ch);
    c.fillStyle = '#c0392b'; c.fillRect(0, 0, cw, ch * 0.42);
    c.fillStyle = '#ffffff'; c.font = `bold 20px ${FONT}`; c.textAlign = 'left';
    c.fillText('THE DIRTY DOZEN', 14, 28);
    c.textAlign = 'right'; c.font = `bold 44px ${FONT}`; c.fillText(String(e.index + 1), cw - 14, 50);
    ddIcon(c, DD_ICONS[e.index], cw / 2, ch * 0.25, 90);
    c.fillStyle = '#1b1b1b'; c.textAlign = 'center';
    c.font = `bold ${title.length > 18 ? 22 : 26}px ${FONT}`;
    c.fillText(title.toUpperCase(), cw / 2, ch * 0.52);
    c.fillStyle = '#c0392b'; c.fillRect(30, ch * 0.555, cw - 60, 3);
    c.fillStyle = '#2d3436'; c.font = `18px ${FONT}`;
    wrapText(c, `Safety net: ${tip}`, cw / 2, ch * 0.64, cw - 36, 23);
    c.fillStyle = '#7f8c8d'; c.font = `12px ${FONT}`; c.fillText('Human factors in aviation maintenance', cw / 2, ch - 12);
    c.strokeStyle = '#1b1b1b'; c.lineWidth = 4; c.strokeRect(2, 2, cw - 4, ch - 4);
  });
  const m = texPlane(g, basicMat(key, tex), w, ph, 0, y0 + ph / 2, 0.018);
  m.name = 'dirty-dozen';
  m.userData.noBatch = true; // unikāla tekstūra – apvienošana neko nedod, teksts paliek pārbaudāms
  m.userData.text = `${e.index + 1}. ${title} – ${tip}`;
  addBox(g, 0x1b1b1b, w + 0.03, ph + 0.03, 0.015, 0, y0 + ph / 2, 0.007);
}
/** Projekta lapa uz korķa dēļa: e.lines – precīzi teksti (Bay 2 projekts). */
function projectSheet(g, e) {
  const { w, h } = e;
  const y0 = e.mountY ?? 1.05;
  const ph = h - y0;
  const lines = e.lines || [];
  const key = `sheet|${lines.join('|')}`;
  const tex = canvasTex(key, 420, Math.round((420 * ph) / w), (c, cw, ch) => {
    c.fillStyle = '#b8895a'; c.fillRect(0, 0, cw, ch);
    const r = rng(5);
    for (let i = 0; i < 1500; i++) { c.fillStyle = `rgba(80,50,20,${r() * 0.3})`; c.fillRect(r() * cw, r() * ch, 2, 2); }
    // lapa
    c.fillStyle = '#ffffff'; c.fillRect(26, 22, cw - 52, ch - 44);
    c.fillStyle = '#1f5fbf'; c.fillRect(26, 22, cw - 52, 54);
    c.fillStyle = '#ffffff'; c.font = `bold 30px ${FONT}`; c.textAlign = 'center';
    c.fillText(lines[0] || '', cw / 2, 60);
    c.textAlign = 'left'; c.fillStyle = '#111111';
    const rows = lines.slice(1).map((l) => { const [k, ...rest] = l.split(':'); return [`${k}:`, rest.join(':').trim()]; });
    let size = 30;
    const fits = () => {
      c.font = `bold ${size}px ${FONT}`;
      const kw = Math.max(...rows.map(([k]) => c.measureText(k).width));
      c.font = `${size}px Consolas, "Courier New", monospace`;
      const vw = Math.max(...rows.map(([, v]) => c.measureText(v).width));
      return { kw, ok: 50 + kw + 24 + vw <= cw - 46 };
    };
    while (size > 16 && !fits().ok) size -= 1;
    const { kw } = fits();
    rows.forEach(([k, v], i) => {
      const y = 76 + 52 + i * (size + 22);
      c.font = `bold ${size}px ${FONT}`; c.fillText(k, 50, y);
      c.font = `${size}px Consolas, "Courier New", monospace`; c.fillText(v, 50 + kw + 24, y);
      c.fillStyle = '#d0d7de'; c.fillRect(46, y + 12, cw - 92, 2); c.fillStyle = '#111111';
    });
    c.fillStyle = '#c0392b'; for (const x of [40, cw - 40]) { c.beginPath(); c.arc(x, 34, 7, 0, 7); c.fill(); }
  });
  const m = texPlane(g, basicMat(key, tex), w, ph, 0, y0 + ph / 2, 0.02);
  m.name = 'project-sheet';
  m.userData.noBatch = true;
  m.userData.text = lines.join('\n');
  addBox(g, 0x6e4b2a, w + 0.06, ph + 0.06, 0.02, 0, y0 + ph / 2, 0.008);
}

/** Datora ekrāna tekstūra: 'moto' – motociklu katalogs; 'amm:<n>' – izdomāta apkopes rokasgrāmata ar shēmu. */
const MANUALS = [
  { ata: '32-42-27', title: 'Main Gear Wheel – Removal', fig: 'wheel', steps: ['Jack aircraft per 07-11-00.', 'Release brake pressure.', 'Remove axle nut, keep the washer.', 'Slide wheel off the axle.'], warn: 'DEFLATE TYRE BEFORE AXLE NUT REMOVAL' },
  { ata: '29-11-00', title: 'Green Hydraulic Reservoir – Servicing', fig: 'tank', steps: ['Depressurise system.', 'Read quantity gauge.', 'Fill through ground service panel.', 'Fluid: Hyjet-5A only.'], warn: 'DO NOT MIX HYDRAULIC FLUIDS' },
  { ata: '52-11-00', title: 'Passenger Door – Rigging Check', fig: 'door', steps: ['Close door, check gaps A–D.', 'Measure stop fittings.', 'Adjust roller eccentric.', 'Record values on sheet 3.'], warn: 'KEEP HANDS CLEAR OF DOOR MECHANISM' },
  { ata: '12-22-32', title: 'Landing Gear – Lubrication', fig: 'grease', steps: ['Clean grease nipples.', 'Apply grease ASG33.', 'Until clean grease exits.', 'Wipe excess, record task.'], warn: 'USE APPROVED GREASE ONLY' },
];
function screenTex(kind) {
  const v23 = screenTexV23(kind); // v23: kara filma, ēdiens, e-pasts, izklājlapa, pasjanss, „trīs rindā”
  if (v23) return v23;
  const key = `screen|${kind}`;
  return canvasTex(key, 640, 380, (c, cw, ch) => {
    if (kind === 'moto') {
      c.fillStyle = '#111418'; c.fillRect(0, 0, cw, ch);
      c.fillStyle = '#e8731c'; c.fillRect(0, 0, cw, 58);
      c.fillStyle = '#111418'; c.font = `bold 30px ${FONT}`; c.textAlign = 'left'; c.fillText('MOTORCYCLE CATALOGUE 2027', 18, 40);
      c.font = `16px ${FONT}`; c.textAlign = 'right'; c.fillText('Basket (3)  ♥ Wishlist', cw - 16, 36);
      const bikes = [['Roadster 900', '€ 11 490', '#c0392b'], ['Trail X 700', '€ 9 990', '#2980b9'], ['Café 650', '€ 8 750', '#16a085'], ['Tourer 1300', '€ 18 200', '#8e44ad'], ['Enduro 450', '€ 7 300', '#f39c12'], ['Naked 1000', '€ 13 900', '#ecf0f1']];
      bikes.forEach(([n, p, col], i) => {
        const x = 16 + (i % 3) * 206;
        const y = 72 + Math.floor(i / 3) * 150;
        c.fillStyle = '#1f252c'; c.fillRect(x, y, 196, 140);
        // motocikls: riteņi, rāmis, tvertne, stūre
        c.strokeStyle = '#dfe6e9'; c.lineWidth = 5;
        for (const wx of [x + 48, x + 148]) { c.beginPath(); c.arc(wx, y + 78, 24, 0, 7); c.stroke(); }
        c.strokeStyle = col; c.lineWidth = 7; c.beginPath(); c.moveTo(x + 48, y + 78); c.lineTo(x + 88, y + 52); c.lineTo(x + 130, y + 52); c.lineTo(x + 148, y + 78); c.stroke();
        c.fillStyle = col; c.beginPath(); c.ellipse(x + 104, y + 46, 24, 11, -0.1, 0, 7); c.fill();
        c.strokeStyle = '#dfe6e9'; c.lineWidth = 4; c.beginPath(); c.moveTo(x + 136, y + 40); c.lineTo(x + 146, y + 30); c.stroke();
        c.fillStyle = '#ffffff'; c.font = `bold 17px ${FONT}`; c.textAlign = 'left'; c.fillText(n, x + 8, y + 124);
        c.fillStyle = '#e8731c'; c.textAlign = 'right'; c.fillText(p, x + 188, y + 124);
      });
      c.fillStyle = '#7f8c8d'; c.font = `13px ${FONT}`; c.textAlign = 'left'; c.fillText('Free delivery to hangar H04 · Finance from € 99/month', 18, ch - 10);
      return;
    }
    const M = MANUALS[Number(kind.split(':')[1]) % MANUALS.length];
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, cw, ch);
    c.fillStyle = '#1f3b63'; c.fillRect(0, 0, cw, 40);
    c.fillStyle = '#ffffff'; c.font = `bold 17px ${FONT}`; c.textAlign = 'left';
    c.fillText(`H04 MAINTENANCE MANUAL · TASK ${M.ata}`, 12, 26);
    c.textAlign = 'right'; c.font = `13px ${FONT}`; c.fillText('Rev 12 · Training copy', cw - 10, 26);
    // sānjosla
    c.fillStyle = '#eef2f6'; c.fillRect(0, 40, 150, ch - 40);
    c.fillStyle = '#1f3b63'; c.font = `12px ${FONT}`; c.textAlign = 'left';
    ['1. General', '2. Job set-up', '3. Procedure', '4. Close-up', 'Figures', 'Effectivity'].forEach((s, i) => { if (i === 2) { c.fillStyle = '#d6e4f5'; c.fillRect(0, 52 + i * 24, 150, 22); c.fillStyle = '#1f3b63'; } c.fillText(s, 12, 68 + i * 24); });
    // virsraksts un soļi
    c.fillStyle = '#111111'; c.font = `bold 20px ${FONT}`; c.fillText(M.title, 164, 70);
    c.font = `14px ${FONT}`;
    M.steps.forEach((s, i) => c.fillText(`(${String.fromCharCode(97 + i)}) ${s}`, 170, 102 + i * 24));
    c.fillStyle = '#fff3cd'; c.fillRect(164, 206, 290, 40); c.strokeStyle = '#e0a800'; c.lineWidth = 2; c.strokeRect(164, 206, 290, 40);
    c.fillStyle = '#8a5a00'; c.font = `bold 12px ${FONT}`; c.fillText('WARNING', 172, 222); c.font = `12px ${FONT}`; c.fillText(M.warn, 172, 238);
    // shēma (attēls)
    const fx = 470; const fy = 60; const fw = 160; const fh = 200;
    c.strokeStyle = '#1f3b63'; c.lineWidth = 1.5; c.strokeRect(fx, fy, fw, fh);
    c.fillStyle = '#1f3b63'; c.font = `11px ${FONT}`; c.fillText(`FIGURE 401 · ${M.ata}`, fx + 6, fy + fh + 16);
    c.strokeStyle = '#2d3436'; c.lineWidth = 2;
    const cx = fx + fw / 2; const cy = fy + fh / 2;
    const callout = (x, y, n) => { c.beginPath(); c.moveTo(x, y); c.lineTo(x + 22, y - 18); c.stroke(); c.beginPath(); c.arc(x + 30, y - 24, 9, 0, 7); c.stroke(); c.fillStyle = '#2d3436'; c.font = `bold 10px ${FONT}`; c.textAlign = 'center'; c.fillText(String(n), x + 30, y - 20); c.textAlign = 'left'; };
    if (M.fig === 'wheel') { for (const r of [60, 44, 18]) { c.beginPath(); c.arc(cx, cy, r, 0, 7); c.stroke(); } for (let a = 0; a < 6; a++) { c.beginPath(); c.arc(cx + Math.cos(a) * 30, cy + Math.sin(a) * 30, 4, 0, 7); c.stroke(); } callout(cx + 40, cy - 40, 1); callout(cx + 14, cy - 8, 2); }
    else if (M.fig === 'tank') { c.strokeRect(cx - 40, cy - 60, 80, 110); c.fillStyle = '#9ad0f5'; c.fillRect(cx - 38, cy - 10, 76, 58); c.beginPath(); c.moveTo(cx, cy + 50); c.lineTo(cx, cy + 85); c.lineTo(cx + 50, cy + 85); c.stroke(); c.beginPath(); c.arc(cx + 55, cy - 40, 14, 0, 7); c.stroke(); callout(cx + 40, cy - 10, 1); callout(cx + 60, cy + 80, 2); }
    else if (M.fig === 'door') { c.strokeRect(cx - 45, cy - 80, 90, 160); c.beginPath(); c.arc(cx + 30, cy, 6, 0, 7); c.stroke(); for (const y of [-60, 60]) { c.beginPath(); c.moveTo(cx - 55, cy + y); c.lineTo(cx - 45, cy + y); c.stroke(); } c.setLineDash([4, 3]); c.strokeRect(cx - 52, cy - 87, 104, 174); c.setLineDash([]); callout(cx + 30, cy, 1); callout(cx - 45, cy - 60, 2); }
    else { c.beginPath(); c.moveTo(cx - 50, cy + 70); c.lineTo(cx - 10, cy - 60); c.lineTo(cx + 30, cy - 60); c.stroke(); c.beginPath(); c.arc(cx - 10, cy - 60, 8, 0, 7); c.stroke(); c.beginPath(); c.moveTo(cx + 30, cy - 60); c.lineTo(cx + 55, cy - 80); c.stroke(); callout(cx - 10, cy - 60, 1); callout(cx + 55, cy - 80, 2); }
    c.fillStyle = '#7f8c8d'; c.font = `11px ${FONT}`; c.fillText('Fictional document for training · not for real aircraft use', 164, ch - 12);
  });
}
/** Liels monitors datorgaldā ar ekrāna saturu (izsauc props.js desk, ja e.screen). */
export function deskScreen(g, e, zb) {
  const tex = screenTex(e.screen);
  addBox(g, 0x1e272e, 0.86, 0.52, 0.03, 0, 1.08, zb + 0.18);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.487), basicMat(`screen|${e.screen}`, tex));
  m.position.set(0, 1.08, zb + 0.197);
  m.name = `screen-${e.screen}`;
  m.userData.noBatch = true;
  m.userData.screen = e.screen;
  g.add(m);
  addBox(g, 0x2d3436, 0.06, 0.2, 0.05, 0, 0.84, zb + 0.16);
  addBox(g, 0x2d3436, 0.26, 0.02, 0.16, 0, 0.76, zb + 0.16);
}

// ================================================================ Evolūcijas laika līnija
const STAGES = {
  organisms: (c, w, h) => { c.fillStyle = '#0e4d64'; c.fillRect(0, 0, w, h); for (let i = 0; i < 14; i++) { const x = (i * 97) % w; const y = 60 + ((i * 53) % (h - 120)); c.strokeStyle = '#7fe7c4'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 14 + (i % 3) * 6, 0, 7); c.stroke(); c.fillStyle = '#c8f7e8'; c.beginPath(); c.arc(x + 3, y - 2, 4, 0, 7); c.fill(); c.beginPath(); c.moveTo(x - 16, y); c.quadraticCurveTo(x - 30, y + 14, x - 40, y + 4); c.stroke(); } c.fillStyle = '#ffd166'; c.font = `bold 22px ${FONT}`; c.fillText('?', w * 0.72, h * 0.3); },
  dinos: (c, w, h) => { c.fillStyle = '#f6d6a8'; c.fillRect(0, 0, w, h); c.fillStyle = '#6a994e'; c.fillRect(0, h * 0.72, w, h * 0.28); c.fillStyle = '#3d7a3a'; c.beginPath(); c.ellipse(w * 0.45, h * 0.55, w * 0.2, h * 0.12, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(w * 0.6, h * 0.5); c.quadraticCurveTo(w * 0.72, h * 0.2, w * 0.8, h * 0.24); c.lineWidth = 16; c.strokeStyle = '#3d7a3a'; c.stroke(); c.beginPath(); c.moveTo(w * 0.27, h * 0.55); c.lineTo(w * 0.12, h * 0.62); c.stroke(); for (const x of [0.36, 0.52]) c.fillRect(w * x, h * 0.6, 12, h * 0.13); c.fillStyle = '#ffffff'; c.fillRect(w * 0.12, h * 0.12, 70, 34); c.fillStyle = '#c0392b'; c.font = `bold 16px ${FONT}`; c.fillText('AOG', w * 0.12 + 14, h * 0.12 + 23); },
  tools: (c, w, h) => { c.fillStyle = '#f2e3c6'; c.fillRect(0, 0, w, h); c.fillStyle = '#d35400'; c.beginPath(); c.moveTo(w * 0.7, h * 0.78); c.lineTo(w * 0.78, h * 0.55); c.lineTo(w * 0.86, h * 0.78); c.fill(); c.fillStyle = '#8d5a3b'; c.beginPath(); c.arc(w * 0.38, h * 0.38, 26, 0, 7); c.fill(); c.fillRect(w * 0.33, h * 0.44, 50, 90); c.strokeStyle = '#8d5a3b'; c.lineWidth = 12; c.beginPath(); c.moveTo(w * 0.42, h * 0.5); c.lineTo(w * 0.58, h * 0.4); c.stroke(); c.fillStyle = '#7f8c8d'; c.beginPath(); c.moveTo(w * 0.57, h * 0.34); c.lineTo(w * 0.66, h * 0.36); c.lineTo(w * 0.6, h * 0.46); c.fill(); c.fillStyle = '#5d4632'; c.fillRect(0, h * 0.8, w, h * 0.2); },
  wheel: (c, w, h) => { c.fillStyle = '#e6d5b8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#6e4b2a'; c.lineWidth = 12; c.beginPath(); c.arc(w * 0.5, h * 0.5, 70, 0, 7); c.stroke(); c.lineWidth = 7; for (let a = 0; a < 6; a++) { c.beginPath(); c.moveTo(w * 0.5, h * 0.5); c.lineTo(w * 0.5 + Math.cos(a) * 66, h * 0.5 + Math.sin(a) * 66); c.stroke(); } c.fillStyle = '#c0392b'; c.font = `bold 20px ${FONT}`; c.textAlign = 'center'; c.fillText('Mk I', w * 0.5, h * 0.88); c.textAlign = 'left'; },
  industrial: (c, w, h) => { c.fillStyle = '#9aa3ab'; c.fillRect(0, 0, w, h); c.fillStyle = '#4a4f55'; c.fillRect(w * 0.1, h * 0.45, w * 0.8, h * 0.4); for (const x of [0.2, 0.45, 0.7]) { c.fillRect(w * x, h * 0.18, 26, h * 0.3); c.fillStyle = '#d5dbe0'; for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(w * x + 13 + k * 10, h * 0.14 - k * 16, 14 + k * 5, 0, 7); c.fill(); } c.fillStyle = '#4a4f55'; } c.strokeStyle = '#f2c230'; c.lineWidth = 8; c.beginPath(); c.arc(w * 0.3, h * 0.66, 30, 0, 7); c.stroke(); c.beginPath(); c.arc(w * 0.6, h * 0.66, 20, 0, 7); c.stroke(); },
  aviation: (c, w, h) => { c.fillStyle = '#bfe3f7'; c.fillRect(0, 0, w, h); c.fillStyle = '#e9d8a6'; c.fillRect(0, h * 0.78, w, h * 0.22); c.fillStyle = '#ecf0f1'; c.fillRect(w * 0.18, h * 0.32, w * 0.64, 10); c.fillRect(w * 0.18, h * 0.44, w * 0.64, 10); c.strokeStyle = '#6e4b2a'; c.lineWidth = 3; for (const x of [0.25, 0.45, 0.6, 0.75]) { c.beginPath(); c.moveTo(w * x, h * 0.33); c.lineTo(w * x, h * 0.45); c.stroke(); } c.fillStyle = '#d5b98a'; c.fillRect(w * 0.3, h * 0.38, w * 0.45, 8); c.fillStyle = '#8d5a3b'; c.beginPath(); c.arc(w * 0.82, h * 0.6, 12, 0, 7); c.fill(); c.strokeStyle = '#2d3436'; c.beginPath(); c.moveTo(w * 0.82, h * 0.72); c.lineTo(w * 0.82, h * 0.78); c.stroke(); },
  jet: (c, w, h) => { c.fillStyle = '#d6dde3'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(w * 0.5, h * 0.42, w * 0.38, 22, 0, 0, 7); c.fill(); c.strokeStyle = '#1f3b63'; c.lineWidth = 3; c.stroke(); c.fillStyle = '#1f3b63'; c.beginPath(); c.moveTo(w * 0.45, h * 0.42); c.lineTo(w * 0.3, h * 0.62); c.lineTo(w * 0.42, h * 0.62); c.lineTo(w * 0.6, h * 0.42); c.fill(); c.beginPath(); c.moveTo(w * 0.82, h * 0.4); c.lineTo(w * 0.9, h * 0.22); c.lineTo(w * 0.86, h * 0.42); c.fill(); c.fillStyle = '#f2c230'; c.fillRect(w * 0.2, h * 0.7, 40, 50); c.fillStyle = '#2d3436'; c.fillRect(w * 0.2 + 10, h * 0.7 - 14, 20, 14); },
  space: (c, w, h) => { c.fillStyle = '#0b1026'; c.fillRect(0, 0, w, h); const r = rng(7); for (let i = 0; i < 80; i++) { c.fillStyle = '#ffffff'; c.fillRect(r() * w, r() * h, 2, 2); } c.fillStyle = '#ecf0f1'; c.beginPath(); c.moveTo(w * 0.5, h * 0.15); c.quadraticCurveTo(w * 0.62, h * 0.35, w * 0.58, h * 0.66); c.lineTo(w * 0.42, h * 0.66); c.quadraticCurveTo(w * 0.38, h * 0.35, w * 0.5, h * 0.15); c.fill(); c.fillStyle = '#c0392b'; c.beginPath(); c.moveTo(w * 0.42, h * 0.55); c.lineTo(w * 0.33, h * 0.7); c.lineTo(w * 0.42, h * 0.66); c.fill(); c.beginPath(); c.moveTo(w * 0.58, h * 0.55); c.lineTo(w * 0.67, h * 0.7); c.lineTo(w * 0.58, h * 0.66); c.fill(); c.fillStyle = '#f39c12'; c.beginPath(); c.moveTo(w * 0.44, h * 0.67); c.lineTo(w * 0.5, h * 0.86); c.lineTo(w * 0.56, h * 0.67); c.fill(); c.fillStyle = '#2980b9'; c.beginPath(); c.arc(w * 0.5, h * 0.36, 9, 0, 7); c.fill(); },
  galactic: (c, w, h) => { const gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#2c0b4f'); gr.addColorStop(1, '#0b3a5f'); c.fillStyle = gr; c.fillRect(0, 0, w, h); const r = rng(11); for (let i = 0; i < 70; i++) { c.fillStyle = '#ffffff'; c.fillRect(r() * w, r() * h, 2, 2); } c.strokeStyle = '#f5c518'; c.lineWidth = 4; c.beginPath(); c.ellipse(w * 0.75, h * 0.25, 40, 12, -0.3, 0, 7); c.stroke(); c.fillStyle = '#e67e22'; c.beginPath(); c.arc(w * 0.75, h * 0.25, 22, 0, 7); c.fill(); c.fillStyle = '#7fe7c4'; c.beginPath(); c.ellipse(w * 0.38, h * 0.55, 34, 44, 0, 0, 7); c.fill(); c.fillStyle = '#0b1026'; for (const dx of [-12, 12]) { c.beginPath(); c.arc(w * 0.38 + dx, h * 0.5, 7, 0, 7); c.fill(); } c.fillStyle = '#d9ff3d'; c.fillRect(w * 0.38 - 30, h * 0.6, 60, 18); c.strokeStyle = '#bdc3c7'; c.lineWidth = 6; c.beginPath(); c.moveTo(w * 0.47, h * 0.62); c.lineTo(w * 0.62, h * 0.5); c.stroke(); c.beginPath(); c.arc(w * 0.64, h * 0.48, 9, 0, 7); c.stroke(); },
};
/** Laika līnijas plakāts: e.stage (STAGES atslēga), e.era (gads / laikmets), e.title, e.caption; apakšā – laika līnijas bulta. */
function timelinePoster(g, e) {
  const { w, h } = e;
  const y0 = e.mountY ?? 1.1;
  const ph = h - y0;
  const key = `evo|${e.stage}|${e.caption}`;
  const tex = canvasTex(key, 420, Math.round((420 * ph) / w), (c, cw, ch) => {
    c.fillStyle = '#fbf7ef'; c.fillRect(0, 0, cw, ch);
    c.fillStyle = '#1f3b63'; c.font = `bold 15px ${FONT}`; c.textAlign = 'left'; c.fillText(`${e.n} / ${e.of}  ·  ${e.era}`, 18, 26);
    c.save(); c.beginPath(); c.rect(18, 36, cw - 36, ch * 0.52); c.clip(); c.translate(18, 36);
    (STAGES[e.stage] || STAGES.organisms)(c, cw - 36, ch * 0.52);
    c.restore();
    c.strokeStyle = '#1b1b1b'; c.lineWidth = 3; c.strokeRect(18, 36, cw - 36, ch * 0.52);
    c.fillStyle = '#111111'; c.font = `bold 26px ${FONT}`; c.textAlign = 'center';
    c.fillText(e.title, cw / 2, 36 + ch * 0.52 + 36);
    c.fillStyle = '#34495e'; c.font = `italic 19px ${FONT}`;
    wrapText(c, e.caption, cw / 2, 36 + ch * 0.52 + 66, cw - 40, 24);
    // laika līnijas bulta
    c.fillStyle = '#e8731c'; c.fillRect(0, ch - 20, cw, 8);
    c.beginPath(); c.moveTo(cw - 2, ch - 16); c.lineTo(cw - 22, ch - 30); c.lineTo(cw - 22, ch - 2); c.fill();
    c.beginPath(); c.arc(cw / 2, ch - 16, 9, 0, 7); c.fill();
  });
  const m = texPlane(g, basicMat(key, tex), w, ph, 0, y0 + ph / 2, 0.018);
  m.name = 'timeline-poster';
  m.userData.noBatch = true;
  m.userData.text = `${e.title}: ${e.caption}`;
  addBox(g, 0x2d3436, w + 0.04, ph + 0.04, 0.015, 0, y0 + ph / 2, 0.007);
}

// ================================================================ Facility – rasējumi
/** Rasējums uz sienas: variant 'hangar' (vispārējs izkārtojums), 'water', 'air', 'electric' – ar humoristiskiem uzrakstiem. */
function blueprint(g, e) {
  const { w, h } = e;
  const y0 = e.mountY ?? 0.9;
  const ph = h - y0;
  const v = e.variant || 'hangar';
  const key = `bp|${v}`;
  const W = 640;
  const H = Math.round((W * ph) / w);
  const pal = { hangar: '#164a8a', water: '#0e5b78', air: '#2d5f3a', electric: '#5b2a17' }[v];
  const tex = canvasTex(key, W, H, (c, cw, ch) => {
    c.fillStyle = pal; c.fillRect(0, 0, cw, ch);
    c.strokeStyle = 'rgba(255,255,255,0.12)'; c.lineWidth = 1;
    for (let x = 0; x < cw; x += 20) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, ch); c.stroke(); }
    for (let y = 0; y < ch; y += 20) { c.beginPath(); c.moveTo(0, y); c.lineTo(cw, y); c.stroke(); }
    c.strokeStyle = '#ffffff'; c.fillStyle = '#ffffff'; c.lineWidth = 3; c.textAlign = 'left';
    const T = (t, x, y, s = 16, b = false) => { c.font = `${b ? 'bold ' : ''}${s}px ${FONT}`; c.fillText(t, x, y); };
    if (v === 'hangar') {
      T('HANGAR H04 – GENERAL ARRANGEMENT', 20, 34, 26, true);
      T('Scale: approximately · Sheet 1 of 1 (we lost sheet 2)', 20, 58, 14);
      const ox = 40; const oy = 90; const sw = cw - 220; const sh = ch - 150;
      c.strokeRect(ox, oy, sw, sh);
      c.strokeRect(ox, oy, sw, sh * 0.16); T('Offices / corridor', ox + 10, oy + 26, 14);
      c.strokeRect(ox + sw * 0.86, oy + sh * 0.16, sw * 0.14, sh * 0.84); c.save(); c.translate(ox + sw * 0.94, oy + sh * 0.6); c.rotate(-Math.PI / 2); T('Workshops', -30, 6, 14); c.restore();
      c.setLineDash([10, 6]); c.beginPath(); c.moveTo(ox, oy + sh * 0.2); c.lineTo(ox, oy + sh * 0.96); c.stroke(); c.setLineDash([]);
      T('DOORS (102 m)', ox + 8, oy + sh * 0.58, 13);
      for (const [k, y] of [['BAY 1', 0.33], ['B', 0.58], ['BAY 2', 0.83]]) {
        const yy = oy + sh * y; c.beginPath(); c.moveTo(ox + sw * 0.15, yy); c.lineTo(ox + sw * 0.8, yy); c.stroke();
        c.beginPath(); c.moveTo(ox + sw * 0.5, yy - 40); c.lineTo(ox + sw * 0.56, yy); c.lineTo(ox + sw * 0.5, yy + 40); c.stroke();
        T(k, ox + sw * 0.2, yy - 8, 15, true);
      }
      T('Coffee machine (critical infrastructure)', cw - 175, oy + 40, 12);
      T('↑ North-ish', cw - 140, oy + sh * 0.5, 14);
      T('Space for future hangar (ask CEO)', cw - 175, oy + sh - 20, 12);
    } else if (v === 'water') {
      T('WATER – DISTRIBUTION', 20, 34, 24, true);
      const y = 120;
      c.beginPath(); c.moveTo(40, y); c.lineTo(cw - 40, y); c.stroke();
      [['Toilets', 0.15], ['Breakroom', 0.33], ['Sauna', 0.52], ['Washdown', 0.72]].forEach(([n, x]) => { c.beginPath(); c.moveTo(cw * x, y); c.lineTo(cw * x, y + 90); c.stroke(); c.beginPath(); c.arc(cw * x, y + 100, 10, 0, 7); c.stroke(); T(n, cw * x - 30, y + 135, 14); });
      c.setLineDash([8, 6]); c.beginPath(); c.moveTo(cw * 0.86, y); c.lineTo(cw * 0.86, y + 160); c.lineTo(cw * 0.6, y + 160); c.stroke(); c.setLineDash([]);
      T('Mystery pipe — ask Facility', cw * 0.55, y + 185, 16, true);
      T('Main valve: behind the boxes that are "temporary" since 2019', 30, ch - 30, 13);
    } else if (v === 'air') {
      T('COMPRESSED AIR – 7 bar', 20, 34, 24, true);
      c.strokeRect(30, 70, 90, 60); T('COMP.', 46, 106, 15, true);
      c.beginPath(); c.moveTo(120, 100); c.lineTo(cw - 40, 100); c.stroke();
      [0.3, 0.5, 0.7, 0.88].forEach((x, i) => { c.beginPath(); c.moveTo(cw * x, 100); c.lineTo(cw * x, 170); c.stroke(); c.strokeRect(cw * x - 12, 170, 24, 18); T(`Drop ${i + 1}`, cw * x - 22, 206, 13); });
      T('Drop 3: hisses in D minor (normal)', 30, 250, 14);
      T('Do NOT use to dust off colleagues', 30, 280, 16, true);
      T('Leak test: the soap bubble method, not the ear method', 30, ch - 30, 13);
    } else {
      T('ELECTRICAL – SINGLE LINE (simplified)', 20, 34, 22, true);
      c.strokeRect(30, 70, 110, 70); T('MAIN', 58, 112, 16, true);
      c.beginPath(); c.moveTo(140, 105); c.lineTo(cw - 40, 105); c.stroke();
      [['400 Hz GPU', 0.3], ['Hangar lights', 0.48], ['Offices', 0.66], ['Coffee', 0.84]].forEach(([n, x]) => { c.beginPath(); c.moveTo(cw * x, 105); c.lineTo(cw * x, 150); c.stroke(); c.beginPath(); c.moveTo(cw * x - 8, 150); c.lineTo(cw * x + 8, 165); c.stroke(); c.beginPath(); c.moveTo(cw * x, 165); c.lineTo(cw * x, 200); c.stroke(); T(n, cw * x - 36, 222, 13); });
      T('Coffee circuit has priority over everything (by popular vote)', 30, 262, 14);
      T('Breaker 13: unlabelled. Nobody knows. Nobody touches.', 30, 290, 14, true);
      c.fillStyle = '#f2c230'; c.beginPath(); c.moveTo(cw - 70, ch - 70); c.lineTo(cw - 40, ch - 20); c.lineTo(cw - 100, ch - 20); c.fill(); c.fillStyle = '#1b1b1b'; T('!', cw - 74, ch - 28, 24, true);
    }
    c.fillStyle = '#ffffff'; c.strokeStyle = '#ffffff';
    c.strokeRect(cw - 210, ch - 70, 200, 60); T('DRAWN: Facility', cw - 200, ch - 48, 12); T('CHECKED: probably', cw - 200, ch - 30, 12); T(`DWG H04-${{ hangar: 'GA', water: 'W', air: 'CA', electric: 'E' }[v]}-001`, cw - 200, ch - 14, 12);
  });
  const m = texPlane(g, basicMat(key, tex), w, ph, 0, y0 + ph / 2, 0.018);
  m.name = `blueprint-${v}`;
  m.userData.noBatch = true;
  m.userData.text = v;
  addBox(g, 0xd5dbe0, w + 0.05, ph + 0.05, 0.015, 0, y0 + ph / 2, 0.007);
}

// ================================================================ Interior workshop
/** Rūpnieciskā šujmašīna uz galda ar motoru zem tā, pedāli, diega spolēm un krēslu (+v). */
function sewingMachine(g, e) {
  const { w, d } = e;
  const td = 0.6;
  const zc = -d / 2 + td / 2;
  addBox(g, 0xd8c6a5, w, 0.04, td, 0, 0.76, zc);
  for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) addBox(g, 0x7f8c8d, 0.04, 0.74, td - 0.1, x, 0.37, zc);
  addBox(g, 0x2d3436, 0.3, 0.22, 0.25, 0.2, 0.55, zc); // motors
  addBox(g, 0x2d3436, 0.25, 0.03, 0.15, 0, 0.06, zc + 0.15); // pedālis
  // mašīna: pamatne, statnis, roka, galva, adata, rats
  const m = new THREE.Group();
  m.position.set(-0.05, 0.78, zc);
  g.add(m);
  addBox(m, 0x1e5f4a, 0.55, 0.06, 0.2, 0, 0.03, 0);
  addBox(m, 0x1e5f4a, 0.1, 0.3, 0.14, 0.2, 0.2, 0);
  addBox(m, 0x1e5f4a, 0.48, 0.1, 0.13, -0.02, 0.33, 0);
  addBox(m, 0x1e5f4a, 0.1, 0.2, 0.13, -0.22, 0.22, 0);
  addCyl(m, 0xbdc3c7, 0.004, 0.08, -0.22, 0.08, 0.03, 'y');
  addCyl(m, 0x2d3436, 0.07, 0.03, 0.27, 0.32, 0, 'x');
  for (const [x, col] of [[0.05, 0xc0392b], [0.12, 0xf1c40f]]) addCyl(m, col, 0.02, 0.05, x, 0.42, -0.03, 'y');
  // ādas gabals zem pēdiņas
  addBox(g, 0x7b4a2a, 0.35, 0.006, 0.25, -0.25, 0.785, zc + 0.05);
  // krēsls
  const ch = new THREE.Group();
  ch.position.set(0, 0, zc + td / 2 + 0.3);
  addCyl(ch, 0x1b1b1b, 0.2, 0.03, 0, 0.03, 0, 'y');
  addCyl(ch, 0x7f8c8d, 0.03, 0.42, 0, 0.24, 0, 'y');
  addCyl(ch, 0x2c3e50, 0.19, 0.06, 0, 0.47, 0, 'y');
  g.add(ch);
}
/** Plaukts ar ādas ruļļiem / ādām un auduma ruļļiem. */
function fabricRack(g, e) {
  const { w, d, h } = e;
  const r = rng(hashString(e.id));
  for (const s of [-1, 1]) for (const t of [-1, 1]) addBox(g, 0x5d6d7e, 0.05, h, 0.05, s * (w / 2 - 0.03), h / 2, t * (d / 2 - 0.03));
  const levels = [0.35, 1.0, 1.65];
  for (const y of levels) addBox(g, 0xbdc3c7, w - 0.04, 0.03, d - 0.04, 0, y, 0);
  // apakšā – salocītas ādas (brūnas, melnas, bēšas)
  for (let x = -w / 2 + 0.25; x < w / 2 - 0.2; x += 0.42) for (let k = 0; k < 4; k++) addBox(g, [0x7b4a2a, 0x3b2a20, 0xa47149, 0x1b1b1b][(k + Math.floor(x * 3)) & 3], 0.38, 0.04, d - 0.15, x, 0.39 + k * 0.045, 0);
  // vidū un augšā – auduma ruļļi (gar w)
  for (const [i, y] of levels.slice(1).entries()) {
    for (let k = 0; k < 3; k++) {
      const col = [0x5b2a86, 0x1f3b63, 0x95a5a6, 0x2c3e50, 0xb03a2e, 0x7f8c8d][Math.floor(r() * 6)];
      addCyl(g, col, 0.11, w - 0.2, 0, y + 0.13, -d / 2 + 0.16 + k * 0.24, 'x');
      addCyl(g, 0xd5dbe0, 0.03, w - 0.12, 0, y + 0.13, -d / 2 + 0.16 + k * 0.24, 'x');
    }
    if (i === 1) addBox(g, 0x7b4a2a, 0.6, 0.02, 0.4, w / 2 - 0.4, y + 0.27, 0);
  }
  const lab = makeTextPlane(['LEATHER · FABRIC'], { width: 1.1, aspect: 7, color: '#ffffff', bg: '#5b2a86' });
  lab.position.set(0, h - 0.1, d / 2 + 0.003);
  g.add(lab);
}
/** Stāvus pret sienu atbalstīti paklāju ruļļi (−v – siena). */
function carpetRolls(g, e) {
  const { w, d, h } = e;
  const r = rng(hashString(e.id));
  const n = Math.max(3, Math.round(w / 0.36));
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * (w / n);
    const col = [0x5b2a86, 0x5b2a86, 0x1f3b63, 0x7f8c8d, 0x2c3e50][Math.floor(r() * 5)];
    const rr = 0.12 + r() * 0.05;
    const len = h - 0.1 - r() * 0.4;
    const roll = new THREE.Group();
    roll.position.set(x, 0, -d / 2 + rr + 0.05);
    roll.rotation.x = -0.12 - r() * 0.06; // atbalstīts pret sienu
    addCyl(roll, col, rr, len, 0, len / 2, 0, 'y');
    addCyl(roll, 0xd8c6a5, 0.04, len + 0.02, 0, len / 2, 0, 'y');
    addBox(roll, 0xecf0f1, 0.12, 0.08, 0.005, 0, len * 0.6, rr + 0.002);
    g.add(roll);
  }
}
/** Uz grīdas izklāts paklājs, ko griež joslās: atgrieztas joslas sānis, lineāls, krīta līnijas. */
function carpetCut(g, e) {
  const { w, d } = e;
  addBox(g, 0x5b2a86, w, 0.012, d * 0.6, 0, 0.006, -d * 0.1);
  for (let k = 0; k < 3; k++) addBox(g, 0xecf0f1, w - 0.1, 0.002, 0.012, 0, 0.0135, -d * 0.1 - d * 0.2 + k * d * 0.2); // krīta līnijas
  addBox(g, 0xbdc3c7, w * 0.8, 0.01, 0.05, -0.05, 0.018, -d * 0.1 + d * 0.1); // lineāls
  for (let k = 0; k < 2; k++) addBox(g, 0x5b2a86, w * 0.95, 0.012, 0.12, 0.02, 0.006, d * 0.32 + k * 0.15); // nogrieztas joslas
  addCyl(g, 0x5b2a86, 0.14, d * 0.6, -w / 2 - 0.1, 0.14, -d * 0.1, 'z'); // ruļļa atlikums
  for (const c of g.children) c.position.y += 0.012; // virs 2. stāva pelēkā linoleja (4,504 m) – nemirgo
}

// ================================================================ HR – kūka un saldumi
function cakeTable(g, e) {
  const { w, d } = e;
  addBox(g, 0xf4f1ea, w, 0.04, d, 0, 0.75, 0);
  addBox(g, 0xffffff, w + 0.06, 0.2, d + 0.06, 0, 0.66, 0); // galdauts
  for (const s of [-1, 1]) for (const t of [-1, 1]) addBox(g, 0x7f8c8d, 0.04, 0.72, 0.04, s * (w / 2 - 0.06), 0.36, t * (d / 2 - 0.06));
  // kūka: divi stāvi, glazūra, sveces
  addCyl(g, 0xf8e1c8, 0.2, 0.12, 0, 0.83, 0, 'y');
  addCyl(g, 0xf06292, 0.205, 0.02, 0, 0.9, 0, 'y');
  addCyl(g, 0xf8e1c8, 0.13, 0.1, 0, 0.96, 0, 'y');
  addCyl(g, 0xffffff, 0.135, 0.015, 0, 1.015, 0, 'y');
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; addCyl(g, 0x5dade2, 0.006, 0.06, Math.cos(a) * 0.08, 1.05, Math.sin(a) * 0.08, 'y'); addCyl(g, 0xf39c12, 0.006, 0.015, Math.cos(a) * 0.08, 1.09, Math.sin(a) * 0.08, 'y', { emissive: 0xf39c12 }); }
  addBox(g, 0xbdc3c7, 0.24, 0.005, 0.03, 0.3, 0.775, 0.05); // kūkas lāpstiņa
  // saldumu bļodas un kēksiņi
  const r = rng(3);
  for (const [x, z] of [[-w / 2 + 0.25, -0.15], [w / 2 - 0.25, 0.15]]) {
    addCyl(g, 0xecf0f1, 0.13, 0.06, x, 0.8, z, 'y');
    for (let k = 0; k < 8; k++) addBox(g, [0xe74c3c, 0xf1c40f, 0x27ae60, 0x8e44ad][k % 4], 0.03, 0.02, 0.03, x + (r() - 0.5) * 0.15, 0.84, z + (r() - 0.5) * 0.15);
  }
  for (let k = 0; k < 4; k++) { const x = -0.2 + k * 0.13; addCyl(g, 0xd35400, 0.03, 0.04, x, 0.79, 0.3, 'y'); addCyl(g, 0xfadbd8, 0.033, 0.025, x, 0.82, 0.3, 'y'); }
  // šķīvīši, salvetes, sula
  for (let k = 0; k < 5; k++) addCyl(g, 0xffffff, 0.08, 0.01, -w / 2 + 0.15 + k * 0.03, 0.775 + k * 0.01, d / 2 - 0.15, 'y');
  addCyl(g, 0xf39c12, 0.05, 0.2, w / 2 - 0.15, 0.87, -0.25, 'y');
  const tag = makeTextPlane(['HAPPY BIRTHDAY!', 'Help yourself – HR'], { width: 0.5, aspect: 2.4, color: '#1b1b1b', bg: '#fff59d' });
  tag.position.set(0, 0.85, d / 2 + 0.04);
  g.add(tag);
}

// ================================================================ Reģistratūra ar lidmašīnu modeļiem
/** Mazs lidmašīnas modelis uz statīva (mērogs ~1:150). */
function aircraftModel(parent, x, z, yaw, col, tail) {
  const m = new THREE.Group();
  m.position.set(x, 0, z);
  m.rotation.y = yaw;
  m.scale.setScalar(1.6);
  addBox(m, 0x2d3436, 0.1, 0.01, 0.06, 0, 0.005, 0);
  addCyl(m, 0xbdc3c7, 0.005, 0.1, 0, 0.06, 0, 'y');
  addCyl(m, 0xf4f6f7, 0.014, 0.25, 0, 0.12, 0, 'x'); // fizelāža
  addBox(m, col, 0.06, 0.004, 0.24, 0.0, 0.115, 0); // spārni
  addBox(m, col, 0.03, 0.004, 0.09, -0.11, 0.125, 0); // stabilizators
  addBox(m, tail, 0.04, 0.05, 0.004, -0.11, 0.15, 0); // kils
  for (const s of [-1, 1]) addCyl(m, 0x7f8c8d, 0.008, 0.03, 0.02, 0.105, s * 0.05, 'x');
  parent.add(m);
}
function frontDesk(g, e) {
  receptionDesk(g, e);
  const y = 1.14;
  const top = new THREE.Group();
  top.position.y = y;
  g.add(top);
  const z = e.d / 2 - 0.12;
  aircraftModel(top, -0.85, z, 0.4, 0x1f5fbf, 0xf2c230);
  aircraftModel(top, -0.35, z, -0.3, 0xc0392b, 0xffffff);
  aircraftModel(top, 0.85, z, 0.2, 0x27ae60, 0x2d3436);
  const sign = makeTextPlane(['FRONT DESK · Level 2'], { width: 0.8, aspect: 7, color: '#ffffff', bg: '#5b2a86' });
  sign.position.set(0.35, 0.98, e.d / 2 + 0.008);
  g.add(sign);
}

export const BUILDERS_V21 = {
  entryPlatform: liftPlatform,
  toolShelf, fridge, pedalBin, hfPlacard, projectSheet, timelinePoster, blueprint, sewingMachine, fabricRack, carpetRolls, carpetCut, cakeTable, frontDesk,
};
