// Stāvu plāni no tiem pašiem plānojuma datiem, ko ielādē spēle (src/layout/h04Layout.js → buildWorldModel).
// Divi atsevišķi skati no augšas – 1. stāvs (0,0 m) un mezanīns / 2. stāvs (4,5 m) – vienā mērogā (S px/m) un ar vienādu
// orientāciju: x → austrumi (pa labi), z ↓ dienvidi (uz leju), ziemeļi augšā; koordinātu režģis ik 5 m (skaitļi ik 10 m
// visās četrās malās), mēroga josla, telpu numuri un nosaukumi, sienas (cietās sienas daļas 1 m virs stāva grīdas –
// tieši tās, kas spēlē ir kolīzijas), durvis ar vēršanās loku, ailas, logi, kāpnes, kolonnas, angāra vārti un personāla
// ieeja, nožogojums ar vārtiņiem un ar pārtrauktu līniju – iespējamā security gate vieta (layout.proposals).
// Lieto: node scripts/export-plans.mjs [izvades mape] [en|lv|et] [--no-png]   (noklusējums: docs/plans, en)
// PNG – ar Playwright (Edge), ja pieejams; SVG ir rediģējams (teksts, līnijas un grupas ar id).
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { H04 } from '../src/layout/h04Layout.js';
import { buildWorldModel, resolveOpenings, localRect } from '../src/world/model.js';
import { mapBounds } from '../src/world/geom.js';
import { stairDirVec } from '../src/world/geom.js';

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const noPng = process.argv.includes('--no-png');
const outDir = path.resolve(args[0] || 'docs/plans');
const lang = args[1] || 'en';
const T = JSON.parse(fs.readFileSync(new URL(`../locales/${lang}.json`, import.meta.url), 'utf8'));
const L = H04;
const model = buildWorldModel(L);
const Y = L.levels.y;
const S = 12; // pikseļi uz metru – abos plānos vienāds
const M = { l: 90, t: 120, r: 470, b: 150 };
// v20: laukums – ēka + apkārtne (gājēju pāreja, caurlaižu punkts – layout.site)
const MB = mapBounds(L);
const B = { x: [MB.x[0] - 6, Math.max(L.building.x[1], MB.x[1] - 2) + 2], z: [MB.z[0] - 2, MB.z[1] + 2] };
const W = Math.ceil((B.x[1] - B.x[0]) * S + M.l + M.r);
const H = Math.ceil((B.z[1] - B.z[0]) * S + M.t + M.b);
const X = (x) => +(M.l + (x - B.x[0]) * S).toFixed(1);
const Z = (z) => +(M.t + (z - B.z[0]) * S).toFixed(1);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const f1 = (v) => (Math.round(v * 10) / 10).toString();
const short = (s) => String(s || '').replace(/\s*\([^)]*\)\s*$/, '');
const tr = (k, fb) => T[k] ?? fb;

function plan(level) {
  const o = [];
  const g0 = (id) => o.push(`<g id="${id}">`);
  const g1 = () => o.push('</g>');
  const rect = (x, z, attrs) => o.push(`<rect x="${X(x[0])}" y="${Z(z[0])}" width="${+((x[1] - x[0]) * S).toFixed(1)}" height="${+((z[1] - z[0]) * S).toFixed(1)}" ${attrs}/>`);
  const text = (x, y, s, attrs = '') => o.push(`<text x="${x}" y="${y}" ${attrs}>${esc(s)}</text>`);
  const line = (x1, y1, x2, y2, attrs) => o.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${attrs}/>`);
  const yRef = Y[level] + 1.0;

  o.push(`<rect width="${W}" height="${H}" fill="#ffffff"/>`);
  // --- koordinātu režģis (5 m smalks, 10 m ar skaitļiem visās malās)
  g0('grid');
  for (let x = Math.ceil(B.x[0] / 5) * 5; x <= B.x[1]; x += 5) {
    const major = x % 10 === 0;
    line(X(x), Z(B.z[0]), X(x), Z(B.z[1]), `stroke="${major ? '#d5dbe0' : '#eef1f3'}" stroke-width="1"`);
    if (major) {
      text(X(x), Z(B.z[0]) - 8, `x ${x}`, 'font-size="11" fill="#6c7a86" text-anchor="middle"');
      text(X(x), Z(B.z[1]) + 18, `x ${x}`, 'font-size="11" fill="#6c7a86" text-anchor="middle"');
    }
  }
  for (let z = Math.ceil(B.z[0] / 5) * 5; z <= B.z[1]; z += 5) {
    const major = z % 10 === 0;
    line(X(B.x[0]), Z(z), X(B.x[1]), Z(z), `stroke="${major ? '#d5dbe0' : '#eef1f3'}" stroke-width="1"`);
    if (major) {
      text(X(B.x[0]) - 8, Z(z) + 4, `z ${z}`, 'font-size="11" fill="#6c7a86" text-anchor="end"');
      text(X(B.x[1]) + 8, Z(z) + 4, `z ${z}`, 'font-size="11" fill="#6c7a86" text-anchor="start"');
    }
  }
  rect(B.x, B.z, 'fill="none" stroke="#c3ccd4" stroke-width="1"');
  g1();

  // --- grīdas: zāle / tukšums virs zāles, telpas
  g0('floors');
  if (level === 0) {
    rect(L.hall.x, L.hall.z, 'fill="#f4f6f7"');
    for (const e of L.hallExtensions || []) rect(e.x, e.z, 'fill="#f4f6f7"');
  } else {
    rect(L.hall.x, L.hall.z, 'fill="url(#void)"');
    const gal = L.slabs.find((s) => s.mezzanine);
    rect(gal.x, gal.z, 'fill="#fff3df"');
    for (const h of gal.holes || []) rect(h.x, h.z, 'fill="url(#void)" stroke="#e08a00" stroke-width="1"');
  }
  // v20: ceļš un gājēju pāreja (1. stāvā)
  if (level === 0 && L.site?.road) {
    const r = L.site.road;
    rect([Math.max(B.x[0], r.x[0]), Math.min(B.x[1], r.x[1])], r.z, 'fill="#9aa1a8"');
    const c = L.site.crossing;
    for (let z = r.z[0] + 0.5; z + 0.5 <= r.z[1] - 0.5 + 1e-6; z += 1) rect([c.x - c.w / 2, c.x + c.w / 2], [z, z + 0.5], 'fill="#ffffff"');
    text(X(c.x + c.w / 2 + 0.8), Z((r.z[0] + r.z[1]) / 2) + 4, `${T['world.crossing'] || 'crossing'} (77;123 → 77;137)`, 'font-size="11" fill="#1f3b63" font-weight="bold"');
  }
  const rooms = L.rooms.filter((r) => r.level === level);
  for (const r of rooms) rect(r.x, r.z, `fill="${r.floor === 'vinyl' ? '#e3e9f3' : r.floor === 'tile' ? '#eef2f2' : '#fafafa'}"`);
  for (const c of (L.carpets || []).filter((q) => q.level === level)) rect(c.x, c.z, c.open?.length ? 'fill="#cdb6e3"' : 'fill="#cdb6e3" stroke="#5b2a86" stroke-width="1"');
  g1();

  // --- lidmašīnas (1. stāvā – kontūras), ekipējums (gaiši)
  g0('aircraft-equipment');
  if (level === 0) {
    for (const ac of model.aircraft) {
      for (const p of ac.parts) if (p.y0 < 4) rect([p.x0, p.x1], [p.z0, p.z1], `fill="${p.overhead ? 'none' : '#e6ecf2'}" stroke="#b5c3d1" stroke-width="0.8"`);
      text(X(ac.nose[0] + (ac.heading === 'W' ? 3 : -14)), Z(ac.nose[1] - 3), `${ac.type} ${ac.id}`, 'font-size="15" font-weight="bold" fill="#5d7189"');
    }
  }
  for (const e of [...model.equipment, ...model.movables, ...model.structures, ...(model.cargo || [])]) {
    if (e.level !== level || e.type === 'fenceEnclosure' || e.flush) continue;
    rect([e.rect.x0, e.rect.x1], [e.rect.z0, e.rect.z1], 'fill="#eceff1" stroke="#b0bac3" stroke-width="0.6"');
  }
  g1();

  // --- sienas (cietās daļas 1 m virs stāva grīdas)
  g0('walls');
  for (const w of model.wallPieces) {
    if (!(w.y0 <= yRef && w.y1 > yRef)) continue;
    rect([w.x0, w.x1], [w.z0, w.z1], `fill="#1f2328" stroke="none"`);
  }
  for (const c of model.columns) if (level === 0) rect([c.x0, c.x1], [c.z0, c.z1], 'fill="#1f2328"');
  if (level === 1) for (const r of model.rails) if (r.y0 >= Y[1] - 0.01 && r.y0 < Y[1] + 0.5) rect([r.x0, r.x1], [r.z0, r.z1], 'fill="#e08a00"');
  g1();

  // --- atveres: logi (zili), ailas (bez sienas), durvis ar vēršanās loku (aizvērtas – sarkanas)
  g0('openings');
  for (const op of model.openings) {
    if (op.level !== level || !op.matched) continue;
    const a = op.s - op.w / 2;
    const b = op.s + op.w / 2;
    if (op.kind === 'window') {
      if (op.axis === 'x') line(X(a), Z(op.c), X(b), Z(op.c), 'stroke="#5dade2" stroke-width="3"');
      else line(X(op.c), Z(a), X(op.c), Z(b), 'stroke="#5dade2" stroke-width="3"');
      continue;
    }
    if (op.kind === 'gap') {
      if (op.axis === 'x') line(X(a), Z(op.c), X(b), Z(op.c), 'stroke="#2c7be5" stroke-width="1.5" stroke-dasharray="3 3"');
      else line(X(op.c), Z(a), X(op.c), Z(b), 'stroke="#2c7be5" stroke-width="1.5" stroke-dasharray="3 3"');
      continue;
    }
    // durvis: vērtne (līnija) un ceturtdaļloka vēršanās telpas iekšpusē (eņģe – ailas sākumā)
    const col = op.closed ? '#d63031' : '#27ae60';
    const r = Math.min(op.w, 1.6) * S;
    const into = op.side === 'N' || op.side === 'W' ? 1 : -1; // uz telpas iekšpusi
    if (op.axis === 'x') {
      const hx = X(a); const hz = Z(op.c);
      if (op.closed) line(X(a), hz, X(b), hz, `stroke="${col}" stroke-width="4"`);
      else {
        line(hx, hz, hx, hz + into * r, `stroke="${col}" stroke-width="2"`);
        o.push(`<path d="M ${hx} ${hz + into * r} A ${r} ${r} 0 0 ${into > 0 ? 0 : 1} ${hx + r} ${hz}" fill="none" stroke="${col}" stroke-width="1" stroke-dasharray="2 2"/>`);
      }
    } else {
      const hx = X(op.c); const hz = Z(a);
      if (op.closed) line(hx, Z(a), hx, Z(b), `stroke="${col}" stroke-width="4"`);
      else {
        line(hx, hz, hx + into * r, hz, `stroke="${col}" stroke-width="2"`);
        o.push(`<path d="M ${hx + into * r} ${hz} A ${r} ${r} 0 0 ${into > 0 ? 1 : 0} ${hx} ${hz + r}" fill="none" stroke="${col}" stroke-width="1" stroke-dasharray="2 2"/>`);
      }
    }
  }
  g1();

  // --- kāpnes (bultiņa – uz augšu)
  g0('stairs');
  for (const st of L.stairs) {
    const lv = st.y0 >= Y[1] - 0.01 ? 1 : 0;
    if (lv !== level && !(level === 1 && st.y1 >= Y[1] - 0.01 && st.y0 < Y[1] - 0.01)) continue;
    if (level === 1 && st.y0 > Y[1] + 0.01) continue;
    rect(st.x, st.z, 'fill="url(#stairs)" stroke="#555" stroke-width="1"');
    const [dx, dz] = stairDirVec(st.dir);
    const cx = (st.x[0] + st.x[1]) / 2; const cz = (st.z[0] + st.z[1]) / 2;
    const len = Math.max(st.x[1] - st.x[0], st.z[1] - st.z[0]) * 0.35;
    line(X(cx - dx * len), Z(cz - dz * len), X(cx + dx * len), Z(cz + dz * len), 'stroke="#333" stroke-width="2" marker-end="url(#arrow)"');
    text(X(st.x[1]) + 3, Z(st.z[0]) + 10, st.id, 'font-size="10" fill="#333"');
  }
  g1();

  // --- nožogojums un vārtiņi (1. stāvs)
  g0('fences');
  for (const e of model.equipment.filter((q) => q.type === 'fenceEnclosure' && q.level === level)) {
    for (const c of e.colliders || []) {
      const r = localRect(e, c.u, c.v);
      rect([r.x0, r.x1], [r.z0, r.z1], 'fill="#c9a227"');
    }
    text(X(e.x), Z(e.z) + 4, short(tr(e.labelKey, 'SERVICE AREA')), 'font-size="10" fill="#7a5d00" text-anchor="middle" font-weight="bold"');
  }
  for (const gt of (model.gates || []).filter((q) => q.level === level)) {
    const e = gt.entry;
    rect([e.x0, e.x1], [e.z0, e.z1], 'fill="#e67e22"');
    const r = gt.w * S;
    const hx = X(gt.s - gt.w / 2); const hz = Z(gt.c);
    o.push(`<path d="M ${hx} ${hz - r} A ${r} ${r} 0 0 1 ${hx + r} ${hz}" fill="none" stroke="#e67e22" stroke-width="1" stroke-dasharray="2 2"/>`);
    text(X(gt.s), Z(gt.c) - r / S * S - 4, 'gate', 'font-size="9" fill="#a04000" text-anchor="middle"');
  }
  g1();

  // --- ieejas: angāra vārti (lidmašīnām) un personāla ieeja (South lobby ārdurvis); security gate priekšlikums
  g0('entrances');
  if (level === 0) {
    const hd = L.hangarDoor;
    rect([-0.7, -0.15], hd.z, 'fill="#c9a227"');
    const mz = (hd.z[0] + hd.z[1]) / 2;
    text(X(-2.6), Z(mz), `HANGAR ENTRANCE – hangar doors ${hd.z[1] - hd.z[0]} m × ${hd.height} m (aircraft)`, `font-size="13" font-weight="bold" fill="#7a5d00" text-anchor="middle" transform="rotate(-90 ${X(-2.6)} ${Z(mz)})"`);
    for (const z of [hd.z[0] + 6, hd.z[1] - 6]) line(X(-5), Z(z), X(-1.2), Z(z), 'stroke="#7a5d00" stroke-width="2" marker-end="url(#arrowY)"');
    // v19: personāla ieeja – durvis ar personnel: true (20E austrumu ārdurvis)
    for (const r of L.rooms.filter((q) => q.level === 0)) {
      for (const o of r.openings.filter((q) => q.kind === 'door' && q.personnel)) {
        if (o.side === 'E') {
          line(X(r.x[1]) + 70, Z(o.at), X(r.x[1]) + 6, Z(o.at), 'stroke="#0b6e4f" stroke-width="2.5" marker-end="url(#arrowG)"');
          text(X(r.x[1]) + 74, Z(o.at) + 4, 'PERSONNEL ENTRANCE', 'font-size="12" font-weight="bold" fill="#0b6e4f"');
        } else if (o.side === 'S') {
          line(X(o.at), Z(r.z[1]) + 70, X(o.at), Z(r.z[1]) + 6, 'stroke="#0b6e4f" stroke-width="2.5" marker-end="url(#arrowG)"');
          text(X(o.at) + 8, Z(r.z[1]) + 66, 'PERSONNEL ENTRANCE', 'font-size="12" font-weight="bold" fill="#0b6e4f"');
        }
      }
    }
  }
  for (const p of (L.proposals || []).filter((q) => q.level === level)) {
    rect(p.x, p.z, 'fill="rgba(214,48,49,0.06)" stroke="#d63031" stroke-width="2.5" stroke-dasharray="10 6"');
    const lines = short(tr(p.labelKey, 'SECURITY GATE – possible location')).split(' – ');
    // v19: labelSide 'W' – uzraksts pa kreisi no rāmja (piem., pie austrumu ārdurvīm, kur labajā pusē ir ieejas bulta)
    const lx = p.labelSide === 'W' ? X(p.x[0]) - 6 : X(p.x[1]) + 6;
    const anchor = p.labelSide === 'W' ? ' text-anchor="end"' : '';
    lines.forEach((t, i) => text(lx, Z(p.z[0]) + 10 + i * 13, t, `font-size="11" font-weight="bold" fill="#d63031"${anchor}`));
    text(lx, Z(p.z[0]) + 10 + lines.length * 13, `x ${p.x[0]}…${p.x[1]}, z ${p.z[0]}…${p.z[1]}`, `font-size="9" fill="#d63031"${anchor}`);
  }
  g1();

  // --- telpu numuri un nosaukumi
  g0('room-labels');
  for (const r of rooms) {
    if (r.label === false) continue;
    const w = (r.x[1] - r.x[0]) * S; const h = (r.z[1] - r.z[0]) * S;
    const cx = X((r.x[0] + r.x[1]) / 2); const cy = Z((r.z[0] + r.z[1]) / 2);
    const size = Math.max(10, Math.min(20, Math.min(w, h) * 0.4));
    text(cx, cy + size * 0.1, r.id, `font-size="${f1(size)}" font-weight="bold" fill="#c0392b" text-anchor="middle"`);
    const name = short(tr(`world.room.${r.level}.${r.id}`, ''));
    const fs1 = Math.max(7.5, Math.min(11, (w - 6) / Math.max(4, name.length) * 1.9));
    if (name && h > 26) text(cx, cy + size * 0.1 + fs1 + 3, name, `font-size="${f1(fs1)}" fill="#333" text-anchor="middle"`);
  }
  g1();

  // --- virsraksts, ziemeļi, mēroga josla, leģenda
  g0('frame');
  const title = level === 0 ? '1st floor (ground, 0.0 m)' : 'Mezzanine / 2nd floor (4.5 m)';
  text(M.l, 38, `Hangar H04 – ${title}`, 'font-size="24" font-weight="bold" fill="#222"');
  text(M.l, 62, `Top view from layout data (${L.version}) · same scale and orientation on both plans: ${S} px = 1 m · x → east, z ↓ south, north ↑ · grid 5 m (labels 10 m)`, 'font-size="12" fill="#555"');
  text(M.l, 80, 'Walls = solid wall parts 1 m above this floor (as collided in game). Coordinates in metres (game units).', 'font-size="11" fill="#777"');
  const nx = X(B.x[1]) - 20;
  o.push(`<path d="M ${nx} 30 L ${nx + 9} 56 L ${nx} 50 L ${nx - 9} 56 Z" fill="#222"/>`);
  text(nx, 24, 'N', 'font-size="16" font-weight="bold" fill="#222" text-anchor="middle"');
  // mēroga josla 0–5–10–20 m
  const sy = H - 50;
  const sx0 = X(B.x[0]);
  for (const [a, b, fill] of [[0, 5, '#222'], [5, 10, '#fff'], [10, 20, '#222']]) o.push(`<rect x="${sx0 + a * S}" y="${sy}" width="${(b - a) * S}" height="8" fill="${fill}" stroke="#222" stroke-width="1"/>`);
  for (const m of [0, 5, 10, 20]) text(sx0 + m * S, sy + 22, `${m}`, 'font-size="11" fill="#222" text-anchor="middle"');
  text(sx0 + 20 * S + 10, sy + 8, 'm', 'font-size="12" fill="#222"');
  text(sx0, sy - 8, `Scale bar (${S} px = 1 m)`, 'font-size="11" fill="#555"');

  let ly = M.t;
  const lx = X(B.x[1]) + 50;
  text(lx, ly, 'Rooms', 'font-size="15" font-weight="bold" fill="#222"'); ly += 20;
  for (const r of [...rooms].filter((q) => q.label !== false).sort((a, b) => String(a.id).localeCompare(String(b.id), 'en', { numeric: true }))) {
    text(lx, ly, `${r.id}`, 'font-size="12" font-weight="bold" fill="#c0392b"');
    text(lx + 42, ly, tr(`world.room.${r.level}.${r.id}`, ''), 'font-size="12" fill="#333"');
    ly += 16;
  }
  ly += 14;
  text(lx, ly, 'Legend', 'font-size="15" font-weight="bold" fill="#222"'); ly += 20;
  const sw = (draw, label) => { draw(ly); text(lx + 40, ly, label, 'font-size="12" fill="#333"'); ly += 19; };
  sw((y) => o.push(`<rect x="${lx}" y="${y - 9}" width="30" height="6" fill="#1f2328"/>`), 'wall');
  sw((y) => line(lx, y - 6, lx + 30, y - 6, 'stroke="#27ae60" stroke-width="2"'), 'door (with swing), open');
  sw((y) => line(lx, y - 6, lx + 30, y - 6, 'stroke="#d63031" stroke-width="4"'), 'door, closed');
  sw((y) => line(lx, y - 6, lx + 30, y - 6, 'stroke="#2c7be5" stroke-width="1.5" stroke-dasharray="3 3"'), 'opening / passage (no door)');
  sw((y) => line(lx, y - 6, lx + 30, y - 6, 'stroke="#5dade2" stroke-width="3"'), 'window');
  sw((y) => o.push(`<rect x="${lx}" y="${y - 12}" width="30" height="12" fill="url(#stairs)" stroke="#555"/>`), 'stairs (arrow = up)');
  sw((y) => o.push(`<rect x="${lx}" y="${y - 10}" width="30" height="8" fill="#c9a227"/>`), level === 0 ? 'hangar doors / fence' : 'fence');
  sw((y) => o.push(`<rect x="${lx}" y="${y - 10}" width="30" height="8" fill="#e67e22"/>`), 'gate (opens with E in game)');
  sw((y) => o.push(`<rect x="${lx}" y="${y - 12}" width="30" height="12" fill="none" stroke="#d63031" stroke-width="2" stroke-dasharray="6 4"/>`), 'security gate – possible location');
  sw((y) => o.push(`<rect x="${lx}" y="${y - 12}" width="30" height="12" fill="#eceff1" stroke="#b0bac3"/>`), 'equipment / furniture');
  sw((y) => o.push(`<rect x="${lx}" y="${y - 12}" width="30" height="12" fill="#e3e9f3"/>`), 'office / break room floor');
  if (level === 1) sw((y) => o.push(`<rect x="${lx}" y="${y - 12}" width="30" height="12" fill="#cdb6e3" stroke="#5b2a86"/>`), 'purple carpet (Corridor K)');
  g1();

  const defs = `<defs>
  <pattern id="stairs" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#e9e9e9"/><line x1="0" y1="0" x2="0" y2="6" stroke="#999" stroke-width="2"/></pattern>
  <pattern id="void" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="10" height="10" fill="#ffffff"/><line x1="0" y1="0" x2="0" y2="10" stroke="#eceff1" stroke-width="3"/></pattern>
  <marker id="arrow" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#333"/></marker>
  <marker id="arrowY" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#7a5d00"/></marker>
  <marker id="arrowG" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#0b6e4f"/></marker>
</defs>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Segoe UI, Arial, sans-serif">${defs}\n${o.join('\n')}\n</svg>\n`;
}

fs.mkdirSync(outDir, { recursive: true });
const files = [];
for (const [lv, name] of [[0, 'plan-1st-floor'], [1, 'plan-2nd-floor']]) {
  const file = path.join(outDir, `${name}.svg`);
  fs.writeFileSync(file, plan(lv));
  files.push(file);
  console.log(file, `${W}×${H}`);
}

// PNG: SVG atver pārlūkā (Playwright + Edge) un saglabā ekrānuzņēmumu tajā pašā izmērā
if (!noPng) {
  const pw = process.env.PLAYWRIGHT_MODULE || 'C:/Users/bauma/OneDrive/Desktop/AircraftMechanic/node_modules/playwright/index.mjs';
  try {
    const { chromium } = await import(pathToFileURL(pw).href);
    const browser = await chromium.launch({ channel: 'msedge', headless: true, timeout: 60000, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
    try {
    const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    for (const svg of files) {
      await page.goto(pathToFileURL(svg).href, { waitUntil: 'load', timeout: 60000 });
      const png = svg.replace(/\.svg$/, '.png');
      await page.screenshot({ path: png, clip: { x: 0, y: 0, width: W, height: H } });
      console.log(png);
    }
    } finally { await browser.close(); }
  } catch (e) {
    console.warn(`PNG netika izveidots (${e.message}). SVG ir gatavs; PNG – ar --no-png izlaist vai iestatīt PLAYWRIGHT_MODULE.`);
  }
}
