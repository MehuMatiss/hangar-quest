// v23: datoru ekrāni (kara filmas cilpa, ēdiena pasūtīšana, e-pasts, izklājlapa, pasjanss, „trīs rindā” spēle), ienākošo
// detaļu inspekcijas galds un apzīmētās kaudzes (Serviceable / Unserviceable), vienkārši rokas paletes rati (rokla).
// Lokāli: u = x (gar platumu w), v = z (gar dziļumu d, +v – priekša), y – augstums.
//
// Ekrānu ātrdarbība: statiskās tekstūras – viena katram veidam (kešotas, materiāls kopīgs visiem galdiem). Animētās
// (war, match3) – viens mazs audekls katram veidam, ko pārzīmē ar zemu kadru ātrumu (war 8 k/s, match3 – solis ik pēc
// 0,7 s) un tikai tad, ja spēlētājs ir tuvu kādam šī veida ekrānam (setScreenSites / updateAnimatedScreens).
import * as THREE from 'three';
import { addBox, addCyl, makeTextPlane } from './common.js';
import { canvasTex } from './propsV18.js';

const FONT = '"Segoe UI", Arial, sans-serif';
const MONO = 'Consolas, "Courier New", monospace';

// ================================================================ statiskie ekrāni
const FOOD = [
  ['Chicken schnitzel, potatoes', '€ 7.90'], ['Beef burger + fries', '€ 8.50'], ['Margherita pizza (30 cm)', '€ 9.20'],
  ['Caesar salad', '€ 6.40'], ['Grey peas with bacon', '€ 5.10'], ['Pelmeni, sour cream', '€ 6.20'], ['Rye bread pudding', '€ 2.80'],
];
const MAILS = [
  ['Planning', 'Bay 2 – revised shift plan for night', '07:42', true],
  ['Stores', 'Your order WO-48213: parts arrived', '07:15', true],
  ['Quality', 'Reminder: tool calibration due Friday', 'Yesterday', false],
  ['Training', 'Human factors refresher – sign up', 'Yesterday', false],
  ['Canteen', 'Soup of the day: solyanka', 'Mon', false],
  ['IT Service', 'Password expires in 5 days', 'Mon', false],
  ['Engineering', 'Re: deferred item MEL 32-1 extension', 'Sun', false],
];

function drawFood(c, cw, ch) {
  c.fillStyle = '#fff8ef'; c.fillRect(0, 0, cw, ch);
  c.fillStyle = '#c0392b'; c.fillRect(0, 0, cw, 52);
  c.fillStyle = '#ffffff'; c.font = `bold 26px ${FONT}`; c.textAlign = 'left'; c.fillText('LUNCH ORDER · H04 canteen', 16, 35);
  c.font = `15px ${FONT}`; c.textAlign = 'right'; c.fillText('Delivery to hangar 11:45', cw - 14, 33);
  c.textAlign = 'left';
  FOOD.forEach(([n, p], i) => {
    const y = 70 + i * 36;
    if (i === 1) { c.fillStyle = '#fde3cf'; c.fillRect(10, y - 4, 410, 32); }
    c.fillStyle = ['#e67e22', '#8d5a3b', '#e74c3c', '#27ae60', '#7f8c8d', '#f1c40f', '#a0522d'][i];
    c.beginPath(); c.arc(30, y + 12, 11, 0, 7); c.fill();
    c.fillStyle = '#222222'; c.font = `18px ${FONT}`; c.fillText(n, 50, y + 18);
    c.font = `bold 18px ${FONT}`; c.textAlign = 'right'; c.fillText(p, 412, y + 18); c.textAlign = 'left';
  });
  // grozs
  c.fillStyle = '#ffffff'; c.fillRect(432, 66, 196, 250); c.strokeStyle = '#d9cbb8'; c.lineWidth = 2; c.strokeRect(432, 66, 196, 250);
  c.fillStyle = '#222222'; c.font = `bold 18px ${FONT}`; c.fillText('Your basket', 446, 92);
  c.font = `15px ${FONT}`;
  [['1 × Burger + fries', '8.50'], ['1 × Rye pudding', '2.80'], ['1 × Coffee', '1.20']].forEach(([n, p], i) => { c.fillText(n, 446, 124 + i * 26); c.textAlign = 'right'; c.fillText(p, 616, 124 + i * 26); c.textAlign = 'left'; });
  c.fillStyle = '#d9cbb8'; c.fillRect(446, 208, 170, 2);
  c.fillStyle = '#222222'; c.font = `bold 18px ${FONT}`; c.fillText('Total', 446, 234); c.textAlign = 'right'; c.fillText('€ 12.50', 616, 234); c.textAlign = 'left';
  c.fillStyle = '#27ae60'; c.fillRect(446, 254, 170, 44); c.fillStyle = '#ffffff'; c.font = `bold 20px ${FONT}`; c.textAlign = 'center'; c.fillText('ORDER NOW', 531, 283);
  c.textAlign = 'left'; c.fillStyle = '#7f8c8d'; c.font = `13px ${FONT}`; c.fillText('Order before 10:30 · pay with staff card', 16, ch - 12);
}

function drawEmail(c, cw, ch) {
  c.fillStyle = '#f3f5f8'; c.fillRect(0, 0, cw, ch);
  c.fillStyle = '#1f5fbf'; c.fillRect(0, 0, cw, 34);
  c.fillStyle = '#ffffff'; c.font = `bold 17px ${FONT}`; c.textAlign = 'left'; c.fillText('Mail · Inbox (2)', 12, 23);
  c.fillStyle = '#e1e6ee'; c.fillRect(0, 34, 120, ch - 34);
  c.fillStyle = '#1f2d3d'; c.font = `14px ${FONT}`;
  ['Inbox  2', 'Sent', 'Drafts', 'Archive', 'Work orders', 'Training'].forEach((s, i) => { if (i === 0) { c.fillStyle = '#c9d6ea'; c.fillRect(0, 44, 120, 24); c.fillStyle = '#1f2d3d'; } c.fillText(s, 12, 61 + i * 26); });
  MAILS.forEach(([from, subj, when, unread], i) => {
    const y = 40 + i * 32;
    c.fillStyle = i === 1 ? '#dbe8fb' : '#ffffff'; c.fillRect(124, y, 260, 30);
    c.fillStyle = '#1f2d3d'; c.font = `${unread ? 'bold ' : ''}13px ${FONT}`; c.fillText(from, 132, y + 13);
    c.font = `11px ${FONT}`; c.fillStyle = '#5d6d7e'; c.fillText(subj.slice(0, 36), 132, y + 26);
    c.textAlign = 'right'; c.fillText(when, 378, y + 13); c.textAlign = 'left';
  });
  // atvērtā vēstule
  c.fillStyle = '#ffffff'; c.fillRect(390, 40, 244, ch - 48);
  c.fillStyle = '#1f2d3d'; c.font = `bold 15px ${FONT}`; c.fillText('Parts arrived – WO-48213', 400, 64);
  c.font = `12px ${FONT}`; c.fillStyle = '#5d6d7e'; c.fillText('From: Stores · To: Bay 1 office', 400, 84);
  c.fillStyle = '#1f2d3d'; c.font = `13px ${FONT}`;
  ['Hello,', 'the brake assembly and two', 'seals for WO-48213 passed', 'incoming inspection and are', 'ready for pick-up at Stores.', '', 'Please sign the CoC copy.', '', 'Regards, Stores'].forEach((l, i) => c.fillText(l, 400, 110 + i * 20));
}

function drawSheet(c, cw, ch) {
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, cw, ch);
  c.fillStyle = '#1e7145'; c.fillRect(0, 0, cw, 30);
  c.fillStyle = '#ffffff'; c.font = `bold 15px ${FONT}`; c.textAlign = 'left'; c.fillText('Spreadsheet · WO_tracking_week49', 10, 20);
  c.fillStyle = '#eef3ef'; c.fillRect(0, 30, cw, 22);
  c.fillStyle = '#333333'; c.font = `12px ${MONO}`; c.fillText('fx  =SUM(E3:E12)', 10, 46);
  const cols = [34, 110, 236, 330, 420, 520];
  const head = ['WO', 'Aircraft', 'Task', 'Hours', 'Status'];
  c.fillStyle = '#d9e7dd'; c.fillRect(0, 56, cw, 22);
  c.fillStyle = '#1b1b1b'; c.font = `bold 13px ${FONT}`;
  head.forEach((h, i) => c.fillText(h, cols[i], 72));
  const rows = [
    ['48201', 'YL-AAA', 'Wheel change', '3.5', 'Done'], ['48202', 'YL-AAA', 'Hyd. servicing', '1.0', 'Done'],
    ['48207', 'YL-BBB', 'Door rigging', '6.0', 'Open'], ['48213', 'YL-CCC', 'Brake assy', '4.5', 'Parts OK'],
    ['48215', 'YL-CCC', 'Lubrication', '2.0', 'Open'], ['48219', 'YL-BBB', 'Cabin defects', '7.5', 'Open'],
    ['48220', 'YL-AAA', 'Borescope', '3.0', 'Planned'], ['48224', 'YL-CCC', 'Seat repair', '1.5', 'Done'],
  ];
  c.font = `13px ${FONT}`;
  rows.forEach((r, k) => {
    const y = 96 + k * 24;
    c.fillStyle = k % 2 ? '#f7f9f8' : '#ffffff'; c.fillRect(0, y - 16, cw, 24);
    c.fillStyle = '#1b1b1b'; r.forEach((v, i) => c.fillText(v, cols[i], y));
    c.fillStyle = r[4] === 'Done' ? '#27ae60' : r[4] === 'Open' ? '#e67e22' : '#2980b9'; c.fillRect(cols[4] - 12, y - 10, 7, 7);
  });
  c.strokeStyle = '#cfd8d3'; c.lineWidth = 1;
  for (const x of cols.slice(1)) { c.beginPath(); c.moveTo(x - 8, 56); c.lineTo(x - 8, 290); c.stroke(); }
  c.fillStyle = '#1b1b1b'; c.font = `bold 13px ${FONT}`; c.fillText('Total', cols[2], 300); c.fillText('29.0', cols[3], 300);
  c.strokeStyle = '#1e7145'; c.lineWidth = 2; c.strokeRect(cols[3] - 8, 286, 90, 22);
  // mazs stabiņu grafiks
  c.fillStyle = '#1e7145'; c.font = `11px ${FONT}`; c.fillText('Hours / day', 520, 110);
  [3, 5, 4, 7, 6].forEach((v, i) => { c.fillStyle = i === 3 ? '#e67e22' : '#58a27c'; c.fillRect(522 + i * 20, 230 - v * 15, 14, v * 15); });
  c.fillStyle = '#5d6d7e'; c.fillRect(518, 230, 104, 2);
  c.fillStyle = '#5d6d7e'; c.font = `12px ${FONT}`; c.fillText('Sheet1   Hours   Parts   +', 10, ch - 10);
}

function card(c, x, y, rank, suit, up = true) {
  c.fillStyle = up ? '#ffffff' : '#2a5db0'; c.fillRect(x, y, 54, 74);
  c.strokeStyle = '#1b1b1b'; c.lineWidth = 1; c.strokeRect(x + 0.5, y + 0.5, 53, 73);
  if (!up) { c.strokeStyle = '#8fb0e8'; c.strokeRect(x + 5, y + 5, 44, 64); return; }
  c.fillStyle = suit === '♥' || suit === '♦' ? '#c0392b' : '#1b1b1b';
  c.font = `bold 15px ${FONT}`; c.textAlign = 'left'; c.fillText(`${rank}${suit}`, x + 4, y + 16);
  c.font = `26px ${FONT}`; c.textAlign = 'center'; c.fillText(suit, x + 27, y + 52); c.textAlign = 'left';
}
function drawSolitaire(c, cw, ch) {
  c.fillStyle = '#1f7a3a'; c.fillRect(0, 0, cw, ch);
  c.fillStyle = '#145c2a'; c.fillRect(0, 0, cw, 26);
  c.fillStyle = '#ffffff'; c.font = `bold 14px ${FONT}`; c.textAlign = 'left'; c.fillText('Solitaire', 10, 18);
  c.font = `13px ${FONT}`; c.textAlign = 'right'; c.fillText('Score 435   Time 06:12', cw - 10, 18); c.textAlign = 'left';
  card(c, 14, 36, '', '', false); card(c, 76, 36, '7', '♣');
  const found = [['A', '♥'], ['3', '♠'], ['2', '♦'], null];
  found.forEach((f, i) => { const x = 262 + i * 62; if (f) card(c, x, 36, f[0], f[1]); else { c.strokeStyle = '#7fc092'; c.strokeRect(x + 0.5, 36.5, 53, 73); } });
  const cols = [[['K', '♠']], [['Q', '♥'], ['J', '♣']], [['9', '♦']], [['10', '♠'], ['9', '♥'], ['8', '♣']], [['6', '♦']], [['J', '♥'], ['10', '♣']], [['5', '♠'], ['4', '♥']]];
  cols.forEach((up, i) => {
    const x = 14 + i * 88;
    let y = 124;
    for (let k = 0; k < i; k++) { card(c, x, y, '', '', false); y += 12; }
    for (const [r, s] of up) { card(c, x, y, r, s); y += 24; }
  });
}

/** Statiska ekrāna tekstūra v23 veidiem (vai null – tad propsV21 zīmē savu). */
export function screenTexV23(kind) {
  const draw = { food: drawFood, email: drawEmail, sheet: drawSheet, solitaire: drawSolitaire }[kind];
  if (draw) return canvasTex(`screen|${kind}`, 640, 380, draw);
  if (ANIMATED[kind]) return animated(kind).tex;
  return null;
}

// ================================================================ animētie ekrāni
const WAR_LOOP = 12; // s
const BLASTS = [3.0, 6.9, 9.8]; // sprādzienu laiki cilpā
/** Sprādziena stiprums kara filmā laikā t (0…1) – mehāniķis pie ekrāna saraujas (ambient watch). */
export function warBlast(t) {
  const p = ((t % WAR_LOOP) + WAR_LOOP) % WAR_LOOP;
  let k = 0;
  for (const b of BLASTS) { const d = p - b; if (d >= 0 && d < 0.8) k = Math.max(k, 1 - d / 0.8); }
  return k;
}
const SUBS = [[0, 2.2, ''], [2.2, 4.6, '"Incoming!"'], [4.6, 7.4, '"Hold the line, boys!"'], [7.4, 9.6, '"Where is our air support?"'], [9.6, 12, '"Here they come…"']];

function drawWar(c, cw, ch, t) {
  const p = ((t % WAR_LOOP) + WAR_LOOP) % WAR_LOOP;
  // titru kartīte
  if (p < 1.6) {
    c.fillStyle = '#000000'; c.fillRect(0, 0, cw, ch);
    c.fillStyle = `rgba(230,190,90,${Math.min(1, p * 1.5)})`; c.font = `bold 30px ${FONT}`; c.textAlign = 'center';
    c.fillText('OPERATION', cw / 2, ch / 2 - 10); c.fillText('IRON DAWN', cw / 2, ch / 2 + 26);
    c.font = `11px ${FONT}`; c.fillStyle = '#888888'; c.fillText('a fictional war movie', cw / 2, ch - 22); c.textAlign = 'left';
    return;
  }
  const sky = c.createLinearGradient(0, 0, 0, ch);
  sky.addColorStop(0, '#3b2a4a'); sky.addColorStop(0.55, '#d9783a'); sky.addColorStop(1, '#5a3a22');
  c.fillStyle = sky; c.fillRect(0, 0, cw, ch);
  // pakalni
  c.fillStyle = '#2a1e1a';
  c.beginPath(); c.moveTo(0, ch * 0.72);
  for (let x = 0; x <= cw; x += 20) c.lineTo(x, ch * 0.7 - Math.sin(x * 0.03 + 1) * 10 - Math.sin(x * 0.011) * 14);
  c.lineTo(cw, ch); c.lineTo(0, ch); c.fill();
  // lidmašīnas
  for (let i = 0; i < 2; i++) {
    const x = ((p * 55 + i * 170) % (cw + 120)) - 60;
    const y = 40 + i * 22;
    c.fillStyle = '#1a1414';
    c.fillRect(x, y, 34, 5); c.fillRect(x + 12, y - 6, 6, 17); c.fillRect(x - 2, y - 4, 4, 8);
  }
  // tanks
  const tx = ((p * 26) % (cw + 140)) - 90;
  const ty = ch * 0.74;
  c.fillStyle = '#1f1a12'; c.fillRect(tx, ty - 18, 76, 18); c.fillRect(tx + 18, ty - 30, 34, 13); c.fillRect(tx + 50, ty - 26, 36, 4);
  c.fillStyle = '#0f0d0a'; for (let k = 0; k < 6; k++) { c.beginPath(); c.arc(tx + 8 + k * 12, ty, 6, 0, 7); c.fill(); }
  // kareivji skrien
  for (let i = 0; i < 4; i++) {
    const sx = ((p * 40 + i * 70) % (cw + 60)) - 30;
    const sy = ch * 0.78 + (i % 2) * 8;
    const leg = Math.sin(p * 14 + i) * 5;
    c.fillStyle = '#120e0b';
    c.fillRect(sx, sy - 20, 6, 12); c.beginPath(); c.arc(sx + 3, sy - 24, 4, 0, 7); c.fill();
    c.fillRect(sx + 1 + leg / 2, sy - 8, 2, 9); c.fillRect(sx + 3 - leg / 2, sy - 8, 2, 9);
    c.fillRect(sx + 4, sy - 18, 10, 2); // šautene
  }
  // sprādzieni
  for (const [k, b] of BLASTS.entries()) {
    const d = p - b;
    if (d < 0 || d > 2.2) continue;
    const bx = [cw * 0.7, cw * 0.3, cw * 0.55][k];
    const by = ch * 0.72;
    const r = 10 + d * 40;
    if (d < 0.35) { c.fillStyle = `rgba(255,250,220,${0.55 * (1 - d / 0.35)})`; c.fillRect(0, 0, cw, ch); }
    const g = c.createRadialGradient(bx, by, 2, bx, by, r);
    g.addColorStop(0, `rgba(255,240,170,${Math.max(0, 1 - d)})`);
    g.addColorStop(0.5, `rgba(240,120,30,${Math.max(0, 0.9 - d * 0.6)})`);
    g.addColorStop(1, 'rgba(60,40,30,0)');
    c.fillStyle = g; c.beginPath(); c.arc(bx, by - d * 18, r, 0, 7); c.fill();
    c.fillStyle = `rgba(40,34,30,${Math.min(0.7, d * 0.5)})`; c.beginPath(); c.arc(bx - 10, by - 30 - d * 30, 14 + d * 18, 0, 7); c.fill();
  }
  // kino joslas un subtitri
  c.fillStyle = '#000000'; c.fillRect(0, 0, cw, 18); c.fillRect(0, ch - 30, cw, 30);
  const sub = SUBS.find(([a, b]) => p >= a && p < b);
  if (sub && sub[2]) { c.fillStyle = '#ffffff'; c.font = `bold 15px ${FONT}`; c.textAlign = 'center'; c.fillText(sub[2], cw / 2, ch - 10); c.textAlign = 'left'; }
  // atskaņotāja josla
  c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(10, 8, cw - 20, 3);
  c.fillStyle = '#e74c3c'; c.fillRect(10, 8, (cw - 20) * (p / WAR_LOOP), 3);
}

// „Trīs rindā” – 8 × 6 dārgakmeņi; katrā solī: iezīmē maiņu → samaina → izgaismo trijnieku → izņem, krīt jauni
const GEMS = ['#e74c3c', '#f1c40f', '#2ecc71', '#3498db', '#9b59b6', '#e67e22'];
const M3 = { cols: 8, rows: 6 };
function m3New(seed = 1) {
  let s = seed;
  const rand = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const g = [];
  for (let y = 0; y < M3.rows; y++) {
    g.push([]);
    for (let x = 0; x < M3.cols; x++) {
      let v;
      do { v = Math.floor(rand() * GEMS.length); } while ((x >= 2 && g[y][x - 1] === v && g[y][x - 2] === v) || (y >= 2 && g[y - 1][x] === v && g[y - 2][x] === v));
      g[y].push(v);
    }
  }
  return { g, rand, step: 0, swap: null, clear: [], score: 1240, moves: 18 };
}
function m3Matches(g) {
  const out = new Set();
  for (let y = 0; y < M3.rows; y++) for (let x = 0; x < M3.cols - 2; x++) if (g[y][x] >= 0 && g[y][x] === g[y][x + 1] && g[y][x] === g[y][x + 2]) [0, 1, 2].forEach((k) => out.add(`${x + k},${y}`));
  for (let x = 0; x < M3.cols; x++) for (let y = 0; y < M3.rows - 2; y++) if (g[y][x] >= 0 && g[y][x] === g[y + 1][x] && g[y][x] === g[y + 2][x]) [0, 1, 2].forEach((k) => out.add(`${x},${y + k}`));
  return [...out].map((k) => k.split(',').map(Number));
}
function m3FindSwap(S) {
  const cand = [];
  for (let y = 0; y < M3.rows; y++) for (let x = 0; x < M3.cols; x++) for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const x2 = x + dx; const y2 = y + dy;
    if (x2 >= M3.cols || y2 >= M3.rows) continue;
    const g = S.g.map((r) => [...r]);
    [g[y][x], g[y2][x2]] = [g[y2][x2], g[y][x]];
    if (m3Matches(g).length) cand.push([x, y, x2, y2]);
  }
  return cand.length ? cand[Math.floor(S.rand() * cand.length)] : null;
}
/** Viens spēles solis (izsauc ik pēc ~0,7 s). */
function m3Step(S) {
  if (S.step === 0) {
    S.swap = m3FindSwap(S);
    if (!S.swap) { Object.assign(S, m3New(Math.floor(S.rand() * 1e6) + 1)); return; }
    S.step = 1;
  } else if (S.step === 1) {
    const [x, y, x2, y2] = S.swap;
    [S.g[y][x], S.g[y2][x2]] = [S.g[y2][x2], S.g[y][x]];
    S.clear = m3Matches(S.g);
    S.step = 2;
  } else if (S.step === 2) {
    for (const [x, y] of S.clear) S.g[y][x] = -1;
    S.score += S.clear.length * 20;
    S.moves = S.moves > 1 ? S.moves - 1 : 18;
    S.step = 3;
  } else {
    // krišana un jauni dārgakmeņi; ja rodas jauni trijnieki – kaskāde
    for (let x = 0; x < M3.cols; x++) {
      const col = [];
      for (let y = M3.rows - 1; y >= 0; y--) if (S.g[y][x] >= 0) col.push(S.g[y][x]);
      for (let y = M3.rows - 1, k = 0; y >= 0; y--, k++) S.g[y][x] = k < col.length ? col[k] : Math.floor(S.rand() * GEMS.length);
    }
    S.swap = null;
    S.clear = m3Matches(S.g);
    S.step = S.clear.length ? 2 : 0;
  }
}
function drawMatch3(c, cw, ch, S) {
  const bg = c.createLinearGradient(0, 0, 0, ch);
  bg.addColorStop(0, '#2b1055'); bg.addColorStop(1, '#7597de');
  c.fillStyle = bg; c.fillRect(0, 0, cw, ch);
  c.fillStyle = '#ffffff'; c.font = `bold 16px ${FONT}`; c.textAlign = 'left'; c.fillText('JEWEL JAM', 10, 22);
  c.font = `13px ${FONT}`; c.fillText(`Score ${S.score}`, 10, 48); c.fillText(`Moves ${S.moves}`, 10, 66);
  const cs = 27; const ox = 110; const oy = 18;
  c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(ox - 4, oy - 4, cs * M3.cols + 8, cs * M3.rows + 8);
  const lit = new Set(S.step === 2 ? S.clear.map(([x, y]) => `${x},${y}`) : []);
  for (let y = 0; y < M3.rows; y++) for (let x = 0; x < M3.cols; x++) {
    const v = S.g[y][x];
    const cx = ox + x * cs + cs / 2; const cy = oy + y * cs + cs / 2;
    if (S.swap && S.step === 1 && ((S.swap[0] === x && S.swap[1] === y) || (S.swap[2] === x && S.swap[3] === y))) { c.strokeStyle = '#ffffff'; c.lineWidth = 2; c.strokeRect(cx - cs / 2 + 1, cy - cs / 2 + 1, cs - 2, cs - 2); }
    if (v < 0) continue;
    c.fillStyle = lit.has(`${x},${y}`) ? '#ffffff' : GEMS[v];
    c.beginPath();
    if (v % 3 === 0) c.arc(cx, cy, 10, 0, 7);
    else if (v % 3 === 1) { c.moveTo(cx, cy - 11); c.lineTo(cx + 10, cy); c.lineTo(cx, cy + 11); c.lineTo(cx - 10, cy); }
    else c.rect(cx - 9, cy - 9, 18, 18);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.45)'; c.fillRect(cx - 5, cy - 7, 4, 4);
  }
}

const ANIMATED = {
  war: { w: 320, h: 190, fps: 8, draw: (c, w, h, s) => drawWar(c, w, h, s.time) },
  match3: { w: 320, h: 190, fps: 1 / 0.7, init: () => m3New(7), step: m3Step, draw: (c, w, h, s) => drawMatch3(c, w, h, s.game) },
};
const animState = new Map();
function animated(kind) {
  if (animState.has(kind)) return animState.get(kind);
  const A = ANIMATED[kind];
  const canvas = document.createElement('canvas');
  canvas.width = A.w;
  canvas.height = A.h;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = { kind, A, canvas, ctx: canvas.getContext('2d'), tex, time: 0, acc: 0, frames: 0, sites: [], game: A.init ? A.init() : null };
  A.draw(s.ctx, A.w, A.h, s);
  animState.set(kind, s);
  return s;
}
export const ANIMATED_SCREENS = new Set(Object.keys(ANIMATED));
let screenSites = [];
/** Animēto ekrānu vietas pasaulē ({ kind, x, y, z }) – pārzīmē tikai, ja spēlētājs tuvu kādai. */
export function setScreenSites(list) {
  screenSites = list.filter((s) => ANIMATED[s.kind]);
}
export const SCREEN_VIEW = { dist: 22, dy: 3 };
/** Kadra atjaunināšana; atgriež pārzīmēto veidu sarakstu (pārbaudēm). */
export function updateAnimatedScreens(dt, player) {
  const out = [];
  for (const kind of Object.keys(ANIMATED)) {
    const near = screenSites.some((s) => s.kind === kind && Math.abs(player.feet - s.y) < SCREEN_VIEW.dy && Math.hypot(player.x - s.x, player.z - s.z) < SCREEN_VIEW.dist);
    if (!near || !animState.has(kind)) continue;
    const s = animState.get(kind);
    s.time += dt;
    s.acc += dt;
    if (s.acc < 1 / s.A.fps) continue;
    s.acc %= 1 / s.A.fps;
    if (s.A.step) s.A.step(s.game);
    s.A.draw(s.ctx, s.A.w, s.A.h, s);
    s.tex.needsUpdate = true;
    s.frames++;
    out.push(kind);
  }
  return out;
}
/** Pārbaudēm: animēto ekrānu stāvoklis. */
export function animatedScreenState() {
  return Object.fromEntries([...animState.values()].map((s) => [s.kind, { time: +s.time.toFixed(2), frames: s.frames, score: s.game?.score, step: s.game?.step }]));
}
/** Pārbaudēm: animētā ekrāna audekls (piem., lai nolasītu pikseļus). */
export function animatedScreenCanvas(kind) {
  return animState.get(kind)?.canvas ?? null;
}

// ================================================================ ienākošo detaļu inspekcija
/** Maza lidmašīnas detaļa (inspektora rokā / kaudzēs): 0 – vārsts, 1 – kronšteins, 2 – izpildmehānisms, 3 – filtrs, 4 – bloks. */
export function partMesh(kind = 0) {
  const g = new THREE.Group();
  g.name = 'inspection-part';
  const m = (c, metal = 0.3) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: metal });
  const add = (geo, mm, x = 0, y = 0, z = 0, rx = 0, rz = 0) => { const o = new THREE.Mesh(geo, mm); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); g.add(o); return o; };
  switch (kind % 5) {
    case 0: add(new THREE.CylinderGeometry(0.045, 0.045, 0.16, 10), m(0xb0b6bb, 0.7), 0, 0, 0, 0, Math.PI / 2); add(new THREE.CylinderGeometry(0.03, 0.03, 0.08, 8), m(0xc0392b, 0.2), 0, 0.05, 0); break;
    case 1: add(new THREE.BoxGeometry(0.18, 0.025, 0.07), m(0x9aa1a8, 0.6)); add(new THREE.BoxGeometry(0.025, 0.08, 0.07), m(0x9aa1a8, 0.6), -0.08, 0.035, 0); break;
    case 2: add(new THREE.CylinderGeometry(0.04, 0.04, 0.22, 10), m(0x6d7680, 0.6), 0, 0, 0, 0, Math.PI / 2); add(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 6), m(0xdfe6e9, 0.9), 0.15, 0, 0, 0, Math.PI / 2); break;
    case 3: add(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 12), m(0xf2c230, 0.3)); add(new THREE.CylinderGeometry(0.025, 0.025, 0.11, 8), m(0x2d3436, 0.3)); break;
    default: add(new THREE.BoxGeometry(0.12, 0.08, 0.09), m(0x2f6db5, 0.2)); add(new THREE.BoxGeometry(0.04, 0.03, 0.03), m(0x1b1b1b, 0.2), 0, 0.055, 0);
  }
  return g;
}

/** Inspekcijas galds (priekša +v – inspektora puse): ESD paklājs, palielināmā lampa, mape ar kontrolsarakstu, paplāte „UNCHECKED”. */
function inspectionBench(g, e) {
  const { w, d } = e;
  addBox(g, 0x8d97a0, w, 0.05, d, 0, 0.9, 0);
  addBox(g, 0x2f6d5a, w - 0.1, 0.006, d - 0.1, 0, 0.928, 0); // ESD paklājs
  for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) for (const z of [-d / 2 + 0.05, d / 2 - 0.05]) addBox(g, 0x5d6d7e, 0.05, 0.88, 0.05, x, 0.44, z);
  addBox(g, 0x5d6d7e, w - 0.1, 0.04, 0.04, 0, 0.18, -d / 2 + 0.05);
  addBox(g, 0x8d97a0, w - 0.1, 0.03, d - 0.15, 0, 0.2, 0); // apakšējais plaukts
  // aizmugures panelis ar uzrakstu
  addBox(g, 0x5d6d7e, w, 0.7, 0.04, 0, 1.28, -d / 2 + 0.02);
  const sign = makeTextPlane(['INCOMING INSPECTION', 'Check: CoC / Form 1 · P/N · S/N · damage'], { width: w - 0.2, aspect: 6.5, color: '#ffffff', bg: '#1f3b63' });
  sign.position.set(0, 1.45, -d / 2 + 0.045);
  g.add(sign);
  // paplāte ar nepārbaudītām detaļām (kreisā puse, −u) – detaļas uz tās liek ambient (inspektors)
  addBox(g, 0xf2c230, 0.62, 0.05, 0.42, -w / 2 + 0.42, 0.955, -0.05);
  addBox(g, 0xe0b020, 0.58, 0.01, 0.38, -w / 2 + 0.42, 0.985, -0.05);
  const tray = makeTextPlane(['UNCHECKED'], { width: 0.5, aspect: 5, color: '#1b1b1b', bg: '#f2c230' });
  tray.position.set(-w / 2 + 0.42, 0.955, 0.165);
  g.add(tray);
  // palielināmā lampa (labā puse)
  const lx = w / 2 - 0.35;
  addCyl(g, 0x2d3436, 0.08, 0.03, lx, 0.945, -d / 2 + 0.15, 'y');
  addBox(g, 0xdfe6e9, 0.025, 0.5, 0.025, lx, 1.18, -d / 2 + 0.15);
  const arm = addBox(g, 0xdfe6e9, 0.025, 0.025, 0.4, lx, 1.43, -d / 2 + 0.33);
  arm.rotation.x = 0.25;
  addCyl(g, 0xf4f6f7, 0.11, 0.035, lx, 1.36, -d / 2 + 0.52, 'y', { emissive: 0x777766 });
  // mape ar kontrolsarakstu un pildspalva
  addBox(g, 0x6e4b2a, 0.24, 0.012, 0.32, 0.05, 0.935, 0.12);
  addBox(g, 0xffffff, 0.2, 0.004, 0.27, 0.05, 0.943, 0.13);
  for (let i = 0; i < 6; i++) addBox(g, 0x2d3436, 0.14, 0.002, 0.008, 0.06, 0.946, 0.03 + i * 0.04);
  addBox(g, 0x1f5fbf, 0.012, 0.012, 0.14, 0.22, 0.94, 0.12);
  g.userData.inspectionBench = true;
}

/** Apzīmēta detaļu kaudze: zema kaste ar detaļām un zīme uz statņa (variant 'serviceable' – zaļa, 'unserviceable' – sarkana). */
function partsPile(g, e) {
  const { w, d } = e;
  const ok = e.variant !== 'unserviceable';
  const col = ok ? 0x1e8449 : 0xb03a2e;
  addBox(g, col, w, 0.06, d, 0, 0.03, 0);
  for (const [x, z, ww, dd] of [[-w / 2 + 0.03, 0, 0.06, d], [w / 2 - 0.03, 0, 0.06, d], [0, -d / 2 + 0.03, w, 0.06], [0, d / 2 - 0.03, w, 0.06]]) addBox(g, col, ww, 0.32, dd, x, 0.19, z);
  addBox(g, ok ? 0x2ecc71 : 0xe74c3c, w - 0.14, 0.02, d - 0.14, 0, 0.07, 0);
  // pāris detaļu jau kastē (statiski)
  for (let i = 0; i < 4; i++) {
    const p = partMesh(i + (ok ? 0 : 2));
    p.position.set(-w / 4 + (i % 2) * (w / 2), 0.12, -d / 5 + Math.floor(i / 2) * (d / 2.5));
    p.rotation.y = i * 1.3;
    g.add(p);
  }
  // zīme uz statņa aizmugurē
  addBox(g, 0x5d6d7e, 0.05, 1.5, 0.05, 0, 0.75, -d / 2 + 0.06);
  const label = ok ? 'SERVICEABLE' : 'UNSERVICEABLE';
  for (const s of [1, -1]) {
    const t = makeTextPlane([label, ok ? '✔ released to stores' : '✖ quarantine · do not use'], { width: 1.05, aspect: 2.6, color: '#ffffff', bg: ok ? '#1e8449' : '#b03a2e' });
    t.position.set(0, 1.32, -d / 2 + 0.06 + s * 0.03);
    if (s < 0) t.rotation.y = Math.PI;
    t.name = `pile-label-${label}`;
    t.userData.noBatch = true;
    t.userData.text = label;
    g.add(t);
  }
  g.userData.pile = label;
}

// ================================================================ rokas paletes rati (rokla)
/**
 * Vienkārši rokas paletes rati: dakšas (+v), hidrauliskais sūknis ar stūres riteņiem (−v gals) un garš rokturis, kas sliecas
 * uz −v. Braucējs stāv uz dakšām pie sūkņa ar seju pret rokturi (−v). userData.parts: forks (paceļas), tiller (rokturis).
 */
function handJack(g, e) {
  const { w, d } = e;
  const hd = d / 2;
  const L = e.lifter || { chassisV: [-0.8, -0.38] };
  const [c0, c1] = L.chassisV;
  const RED = 0xc0392b;
  const forks = new THREE.Group();
  forks.name = 'forks';
  const fl = hd - c1;
  for (const s of [-1, 1]) {
    addBox(forks, RED, 0.16, 0.06, fl, s * (w / 2 - 0.08), 0.055, c1 + fl / 2);
    addBox(forks, 0x8a1f1f, 0.12, 0.01, fl - 0.1, s * (w / 2 - 0.08), 0.088, c1 + fl / 2); // pretslīdes josla
    addCyl(forks, 0x7f8c8d, 0.035, 0.12, s * (w / 2 - 0.08), 0.035, hd - 0.1, 'x'); // slodzes rullīši
  }
  addBox(forks, RED, w, 0.08, 0.12, 0, 0.07, c1 + 0.06); // šķērssija
  g.add(forks);
  // sūknis un stūres riteņi
  const pv = (c0 + c1) / 2;
  addBox(g, RED, 0.3, 0.3, c1 - c0 - 0.06, 0, 0.27, pv);
  addCyl(g, 0x7f8c8d, 0.07, 0.32, 0, 0.3, pv, 'y');
  for (const s of [-1, 1]) addCyl(g, 0x1b1b1b, 0.09, 0.06, s * 0.11, 0.09, pv - 0.05, 'x');
  // rokturis (tiller) – sliecas atpakaļ (−v) virs sūkņa, galā cilpa ar sviru
  const tiller = new THREE.Group();
  tiller.name = 'tiller';
  tiller.position.set(0, 0.42, pv);
  tiller.rotation.x = -0.28;
  for (const s of [-1, 1]) addBox(tiller, 0x2d3436, 0.035, 0.75, 0.035, s * 0.06, 0.37, 0);
  addBox(tiller, 0x2d3436, 0.34, 0.04, 0.04, 0, 0.76, 0);
  for (const s of [-1, 1]) addBox(tiller, 0x2d3436, 0.04, 0.2, 0.04, s * 0.15, 0.86, 0);
  addBox(tiller, 0x1b1b1b, 0.34, 0.05, 0.05, 0, 0.97, 0); // satveramā cilpa
  addBox(tiller, 0xf5c518, 0.1, 0.02, 0.04, 0, 0.9, 0.02); // pacelšanas svira
  g.add(tiller);
  const tag = makeTextPlane([e.id], { width: 0.34, aspect: 3, color: '#1b1b1b', bg: '#f5c518' });
  tag.position.set(0.151, 0.3, pv);
  tag.rotation.y = Math.PI / 2;
  g.add(tag);
  g.userData.parts = { forks, tiller };
}

export const BUILDERS_V23 = { inspectionBench, partsPile, handJack };

/** Animētā ekrāna laiks (s) – mehāniķis pie kara filmas saraujas sinhroni ar sprādzieniem. */
export function screenTime(kind) {
  return animState.get(kind)?.time ?? 0;
}
