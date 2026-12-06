// Plānojuma datu pārveide pasaules modelī: sienu gabali ar durvju/logu atverēm, pārsegumi,
// kāpnes, margas, lidmašīnu un ekipējuma kolīziju kastes. Bez Three.js – lieto arī testi.

import {
  HEADING, mergeIntervals, subtractIntervals, sameIntervals, footprint,
  stairColliders, STAIR_BUILD, segmentBox, levelOf,
} from './geom.js';
import { bounds as obbBounds } from './obb.js';

/** Telpu atveres (side/at) → absolūtas atveres uz sienu līnijām. */
export function resolveOpenings(layout) {
  const Y = layout.levels.y;
  const out = [];
  for (const r of layout.rooms) {
    const base = Y[r.level];
    for (const o of r.openings) {
      const axis = o.side === 'N' || o.side === 'S' ? 'x' : 'z';
      const c = o.side === 'N' ? r.z[0] : o.side === 'S' ? r.z[1] : o.side === 'W' ? r.x[0] : r.x[1];
      const y0 = base + (o.kind === 'window' ? (o.sill ?? 0.9) : 0);
      out.push({ kind: o.kind, axis, c, s: o.at, w: o.w, y0, h: o.h, level: r.level, room: r.id, side: o.side, matched: 0, closed: !!o.closed, doorId: o.id ?? null, access: o.access ?? null, leaves: o.leaves ?? null, frame: !!o.frame });
    }
  }
  for (const o of layout.hallOpenings || []) {
    out.push({ ...o, level: levelOf(Y, o.y0), room: 'zāle', matched: 0 });
  }
  return out;
}

/** Telpu malas → unikāli sienu segmenti (apvienoti kolineāri, atņemtas konstruktīvās sienas). */
export function generateWallSegments(layout) {
  const Y = layout.levels.y;
  const T = layout.wallThickness ?? 0.2;
  const groups = new Map();
  for (const r of layout.rooms) {
    const y0 = Y[r.level];
    // v20: r.h – zemāka ēka (caurlaižu punkts ārā); exterior – ārējās apdares krāsa (inner – telpas puse)
    const y1 = y0 + (r.h ?? layout.levels.storey);
    const cx = (r.x[0] + r.x[1]) / 2;
    const cz = (r.z[0] + r.z[1]) / 2;
    const edges = [
      ['x', r.z[0], r.x[0], r.x[1]],
      ['x', r.z[1], r.x[0], r.x[1]],
      ['z', r.x[0], r.z[0], r.z[1]],
      ['z', r.x[1], r.z[0], r.z[1]],
    ];
    for (const [axis, c, a, b] of edges) {
      const key = `${axis}|${c.toFixed(3)}|${y0}|${y1}`;
      if (!groups.has(key)) groups.set(key, { axis, c, y0, y1, iv: [] });
      const g = groups.get(key);
      g.iv.push([a, b]);
      if (r.exterior != null) {
        g.exterior = r.exterior;
        g.inner = (axis === 'x' ? cz : cx) > c ? 1 : -1;
      }
    }
  }
  const segs = [];
  for (const g of groups.values()) {
    let iv = mergeIntervals(g.iv);
    const cover = layout.structuralWalls
      .filter((w) => w.axis === g.axis && Math.abs(w.c - g.c) < 0.01 && w.y0 <= g.y0 + 1e-6 && w.y1 >= g.y1 - 1e-6)
      .map((w) => [w.s0, w.s1]);
    iv = subtractIntervals(iv, mergeIntervals(cover));
    for (const [s0, s1] of iv) {
      if (s1 - s0 > 0.05) segs.push({ axis: g.axis, c: g.c, s0, s1, y0: g.y0, y1: g.y1, t: T, kind: 'room', ...(g.exterior != null ? { exterior: g.exterior, inner: g.inner } : {}) });
    }
  }
  for (const w of layout.structuralWalls) segs.push({ ...w, kind: 'structural' });
  return segs;
}

/** Sienas segments mīnus atveres → cietie gabali (s0..s1 ar y intervāliem) un atveru caurumi. */
export function cutWall(seg, openings) {
  const holes = [];
  for (const o of openings) {
    if (o.axis !== seg.axis || Math.abs(o.c - seg.c) > 0.3) continue;
    if (o.s <= seg.s0 || o.s >= seg.s1) continue;
    const oy1 = o.y0 + o.h;
    if (o.y0 >= seg.y1 - 0.01 || oy1 <= seg.y0 + 0.01) continue;
    holes.push({
      a: Math.max(seg.s0, o.s - o.w / 2),
      b: Math.min(seg.s1, o.s + o.w / 2),
      y0: Math.max(seg.y0, o.y0),
      y1: Math.min(seg.y1, oy1),
      o,
    });
  }
  const bps = [seg.s0, seg.s1, ...holes.flatMap((h) => [h.a, h.b])].sort((a, b) => a - b);
  const pieces = [];
  for (let i = 0; i < bps.length - 1; i++) {
    const p = bps[i];
    const q = bps[i + 1];
    if (q - p < 1e-4) continue;
    const m = (p + q) / 2;
    const cov = holes.filter((h) => h.a < m && h.b > m).map((h) => [h.y0, h.y1]);
    const ys = subtractIntervals([[seg.y0, seg.y1]], mergeIntervals(cov)).filter(([a, b]) => b - a > 0.01);
    const last = pieces[pieces.length - 1];
    if (last && Math.abs(last.s1 - p) < 1e-4 && sameIntervals(last.ys, ys)) last.s1 = q;
    else pieces.push({ s0: p, s1: q, ys });
  }
  return { pieces, holes };
}

export function wallBox(seg, s0, s1, y0, y1, t = seg.t) {
  return seg.axis === 'x'
    ? { x0: s0, x1: s1, z0: seg.c - t / 2, z1: seg.c + t / 2, y0, y1 }
    : { x0: seg.c - t / 2, x1: seg.c + t / 2, z0: s0, z1: s1, y0, y1 };
}

/** Lidmašīnas tips konkrētai vietai (placement.type → layout.aircraftTypes), citādi noklusējuma layout.aircraftType. */
export function aircraftTypeOf(layout, ac) {
  const p = typeof ac === 'string' ? layout.aircraft.find((a) => a.id === ac) : ac;
  return (p?.type && layout.aircraftTypes?.[p.type]) || layout.aircraftType;
}

/** Objekta lokālais taisnstūris (u – gar w, v – gar d) → pasaules taisnstūris (rot – 0/90/180/270). */
export function localRect(e, u, v) {
  const a = ((e.rot || 0) * Math.PI) / 180;
  const c = Math.round(Math.cos(a));
  const s = Math.round(Math.sin(a));
  const xs = [];
  const zs = [];
  for (const lu of u) for (const lv of v) { xs.push(e.x + lu * c + lv * s); zs.push(e.z - lu * s + lv * c); }
  return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
}

/** Lidmašīnas daļu taisnstūri pasaules koordinātās. */
export function aircraftParts(type, placement) {
  const d = HEADING[placement.heading];
  const lift = placement.lift || 0; // v21: lidmašīna pacelta uz pacēlājiem
  const l = [-d[1], d[0]];
  return type.parts.map((p) => {
    const xs = [];
    const zs = [];
    for (const u of p.u) {
      for (const v of p.v) {
        xs.push(placement.nose[0] + d[0] * u + l[0] * v);
        zs.push(placement.nose[1] + d[1] * u + l[1] * v);
      }
    }
    return {
      id: p.id, cabin: !!p.cabin,
      x0: Math.min(...xs), x1: Math.max(...xs),
      z0: Math.min(...zs), z1: Math.max(...zs),
      y0: p.y[0] + lift, y1: p.y[1] + lift,
      collide: !!p.collide, overhead: !!p.overhead,
    };
  });
}

export function buildWorldModel(layout, opts = {}) {
  const disabled = new Set(opts.disabledStairs || []);
  const Y = layout.levels.y;
  const openings = resolveOpenings(layout);
  const segments = generateWallSegments(layout);

  const solids = [];
  // Dinamiskie šķērsļi (spēle maina stāvokli): angāra vārti, piekļuves durvis, pārvietojamie objekti.
  const dynamic = [];
  const add = (b, kind, extra = {}) => {
    const o = { ...b, kind, ...extra };
    solids.push(o);
    return o;
  };

  const wallPieces = [];
  const glass = [];
  const doors = [];
  for (const seg of segments) {
    const { pieces, holes } = cutWall(seg, openings);
    for (const p of pieces) {
      for (const [y0, y1] of p.ys) {
        wallPieces.push(add(wallBox(seg, p.s0, p.s1, y0, y1), 'wall', { wallKind: seg.kind, level: levelOf(Y, seg.y0), ...(seg.exterior != null ? { exterior: seg.exterior, axis: seg.axis, inner: seg.inner } : {}) }));
      }
    }
    for (const h of holes) {
      h.o.matched += 1;
      if (h.o.kind === 'window') {
        // v22: frame – fiksēts logs ar redzamu rāmi (SMW office); stikls ir sadursmju kaste visā ailas augstumā
        glass.push(add(wallBox(seg, h.a, h.b, h.y0, h.y1, 0.05), 'glass', h.o.frame ? { frame: true, axis: seg.axis, c: seg.c, a: h.a, b: h.b, t: seg.t, room: h.o.room } : {}));
      } else if (h.o.kind === 'door') {
        doors.push({ axis: seg.axis, c: seg.c, t: seg.t, a: h.a, b: h.b, y0: h.y0, y1: h.y1, opening: h.o, closed: !!h.o.closed, access: h.o.access, doorId: h.o.doorId });
        // piekļuves durvis: vērtne ir šķērslis, kamēr durvis nav atvērtas
        if (h.o.access) dynamic.push({ ...wallBox(seg, h.a, h.b, h.y0, h.y1, 0.1), kind: 'accessDoor', id: h.o.doorId, access: h.o.access, active: true });
        // aizvērtas durvis: vērtne ailā – cauri iet nevar
        if (h.o.closed) add(wallBox(seg, h.a, h.b, h.y0, h.y1, 0.08), 'door', { closed: true });
      }
    }
  }

  // v21: noņemamās margas (removable) – dinamisks šķērslis (spēle maina active), nevis statisks
  const rails = (layout.rails || []).filter((r) => !r.removable).map((r) => add(segmentBox(r.a, r.b, 0.08, r.y, r.y + (r.h ?? 1.1)), 'rail', { id: r.id }));
  const removableRails = (layout.rails || []).filter((r) => r.removable).map((r) => {
    const entry = { ...segmentBox(r.a, r.b, 0.08, r.y, r.y + (r.h ?? 1.1)), kind: 'rail', id: r.id, removable: true, active: true };
    dynamic.push(entry);
    return { ...r, entry };
  });

  const columns = [];
  const col = layout.gallery?.columns;
  if (col) {
    for (const z of col.z) {
      columns.push(add({
        x0: col.x - col.size / 2, x1: col.x + col.size / 2,
        z0: z - col.size / 2, z1: z + col.size / 2,
        y0: 0, y1: layout.gallery.y - layout.levels.slabThickness,
      }, 'column'));
    }
  }

  // Grīdas augstums zem punkta (augstākais staigājamais pārsegums ≤ yMax, ne atverē; citādi zāles grīda).
  const floorBelow = (x, z, yMax) => {
    let best = Y[0];
    for (const s of layout.slabs) {
      if (!s.walkable || s.y > yMax + 1e-6 || s.y <= best) continue;
      if (x < s.x[0] || x > s.x[1] || z < s.z[0] || z > s.z[1]) continue;
      if ((s.holes || []).some((h) => x > h.x[0] && x < h.x[1] && z > h.z[0] && z < h.z[1])) continue;
      best = s.y;
    }
    return best;
  };

  // v17: kāpņu kolīzijas pēc redzamās konstrukcijas (geom.js stairColliders): vaigi ar margām, plāna plātne zem
  // pakāpieniem, balsta statņi. Agrākā lielā kaste zem kāpnēm un pilna augstuma sānu sienas – noņemtas, lai zem
  // augstākajiem pakāpieniem var ieiet (vai tupus palīst), bet cauri pakāpieniem iet nevar.
  const stairs = layout.stairs.filter((s) => !disabled.has(s.id)).map((s) => ({ ...s }));
  const stairPosts = [];
  for (const st of stairs) {
    const c = stairColliders(st, (x, z) => floorBelow(x, z, st.y0));
    st.guards = c.guards.map((b) => add(b, 'stairGuard', { stair: st.id }));
    st.unders = c.unders.map((b) => add(b, 'stairUnder', { stair: st.id }));
    st.posts = c.posts.map((b) => add(b, 'stairPost', { stair: st.id }));
    stairPosts.push(...st.posts);
  }
  // Kāpņu starplaukumi (landing): plātnes apakša (biezums t) – šķērslis no apakšas; stūros balsta statņi līdz grīdai.
  for (const s of layout.slabs.filter((q) => q.landing)) {
    const t = s.t ?? 0.15;
    const base = floorBelow((s.x[0] + s.x[1]) / 2, (s.z[0] + s.z[1]) / 2, s.y - 0.5);
    add({ x0: s.x[0], x1: s.x[1], z0: s.z[0], z1: s.z[1], y0: s.y - t, y1: s.y - 0.02 }, 'stairUnder', { landing: s.id });
    const p = STAIR_BUILD.post;
    for (const x of [s.x[0] + p / 2, s.x[1] - p / 2]) {
      for (const z of [s.z[0] + p / 2, s.z[1] - p / 2]) {
        stairPosts.push(add({ x0: x - p / 2, x1: x + p / 2, z0: z - p / 2, z1: z + p / 2, y0: base, y1: s.y - t }, 'stairPost', { landing: s.id }));
      }
    }
  }

  // v23: solid – nestaigājams pārsegums (33c jumts): visa plātne ir šķērslis (griesti no apakšas, virsma no augšas)
  for (const s of layout.slabs.filter((q) => q.solid)) {
    add({ x0: s.x[0], x1: s.x[1], z0: s.z[0], z1: s.z[1], y0: s.y - (s.t ?? layout.levels.slabThickness), y1: s.y }, 'roof', { slab: s.id });
  }
  const walkSlabs = layout.slabs.filter((s) => s.walkable);

  const aircraft = layout.aircraft.map((p) => {
    const T = aircraftTypeOf(layout, p);
    const parts = aircraftParts(T, p);
    // visas daļas ir šķēršļi savā augstumā: uz grīdas spārni (no 3,4 m) netraucē, bet uz mezanīna
    // (4,5 m) virs klāja esošais stabilizators gan
    for (const part of parts) add(part, 'aircraft', { aircraft: p.id, part: part.id, overhead: !part.collide });
    const out = { ...p, type: T.id, length: T.length, parts, doors: [] };
    if (T.cabin) {
      const c = T.cabin;
      const [floor] = aircraftParts({ parts: [{ id: 'cabin', u: c.u, v: c.v, y: [c.floorY, c.floorY] }] }, p);
      walkSlabs.push({ id: `cabin-${p.id}`, y: floor.y0, x: [floor.x0, floor.x1], z: [floor.z0, floor.z1], walkable: true, cabin: true, aircraft: p.id });
      // v16: pilotu kabīnes grīda (sienas, krēsli un panelis – daļas ar collide)
      if (c.cockpit) {
        const [cf] = aircraftParts({ parts: [{ id: 'cockpit', u: c.cockpit.u, v: c.cockpit.v, y: [c.floorY, c.floorY] }] }, p);
        walkSlabs.push({ id: `cockpit-${p.id}`, y: cf.y0, x: [cf.x0, cf.x1], z: [cf.z0, cf.z1], walkable: true, cabin: true, cockpit: true, aircraft: p.id });
      }
      // durvju vērtnes: aizvērtas = šķērslis; atver spēle (pielikta platforma)
      const d = HEADING[p.heading];
      const l = [-d[1], d[0]];
      for (const dr of T.doors || []) {
        const v = dr.side < 0 ? [-c.wallV[1], -c.wallV[0]] : c.wallV;
        const [r] = aircraftParts({ parts: [{ id: dr.id, u: dr.u, v, y: [c.floorY, c.doorTop] }] }, p);
        const uc = (dr.u[0] + dr.u[1]) / 2;
        const ox = p.nose[0] + d[0] * uc + l[0] * dr.side * c.wallV[1];
        const oz = p.nose[1] + d[1] * uc + l[1] * dr.side * c.wallV[1];
        const entry = { ...r, kind: 'aircraftDoor', id: `${p.id}-${dr.id}`, aircraft: p.id, active: true };
        // slieksnis: staigājams cauri sienai un 0,4 m uz āru (sprauga līdz pieliktas platformas klājam)
        const sv = dr.side < 0 ? [-c.wallV[1] - 0.4, -c.v[1] + 0.05] : [c.v[1] - 0.05, c.wallV[1] + 0.4];
        const [th] = aircraftParts({ parts: [{ id: 'sill', u: dr.u, v: sv, y: [c.floorY, c.floorY] }] }, p);
        walkSlabs.push({ id: `sill-${p.id}-${dr.id}`, y: th.y0, x: [th.x0, th.x1], z: [th.z0, th.z1], walkable: true, cabin: true, aircraft: p.id });
        dynamic.push(entry);
        out.doors.push({
          id: `${p.id}-${dr.id}`, door: dr.id, aircraft: p.id, entry, width: dr.u[1] - dr.u[0], sill: +(c.floorY + (p.lift || 0)).toFixed(3), top: c.doorTop + (p.lift || 0),
          // ārējās virsmas centrs un normāle (uz āru)
          x: ox, z: oz, nx: l[0] * dr.side, nz: l[1] * dr.side, ux: d[0], uz: d[1],
        });
      }
    }
    return out;
  });

  const equipment = layout.equipment.map((e) => {
    const r = footprint(e);
    const y0 = Y[e.level];
    const item = { ...e, rect: r, y0, y1: y0 + e.h };
    // colliders – vairākas kastes lokālās asīs (piem., tualetes kabīnes, kurās var ieiet); noCollide – tikai attēls
    if (e.colliders) {
      for (const c of e.colliders) add({ ...localRect(e, c.u, c.v), y0: y0 + c.y[0], y1: y0 + c.y[1] }, 'equipment', { id: e.id });
    } else if (!e.noCollide) add({ ...r, y0: y0 + (e.mountY ?? 0), y1: y0 + e.h }, 'equipment', { id: e.id });
    return item;
  });

  // Drošības aprīkojums (ugunsdzēšamie aparāti, aptieciņas): stabili id, piestiprināti pie sienas; priekšā – brīva
  // grīdas zīme (access), kur jāstāv, lai to paņemtu / atvērtu (kvestiem: layout.safety + safetyTarget()).
  const safety = (layout.safety || []).map((s) => {
    const y0 = Y[s.level];
    const box = safetyBox(s);
    add({ ...box, y0: y0 + s.mountY, y1: y0 + s.mountY + s.h }, 'equipment', { id: s.id, safety: s.kind });
    return { ...s, rect: box, y0, access: safetyAccess(s) };
  });

  // Angāra vārtu vērtnes (aizvērtas = šķērslis). Spēle maina `active`.
  const hd = layout.hangarDoor;
  dynamic.push({ x0: hd.x - 2.0, x1: hd.x - 0.2, z0: hd.z[0], z1: hd.z[1], y0: 0, y1: hd.height, kind: 'hangarDoor', active: true });

  // v18: atveramie vārtiņi (nožogojumos). Aizvērti – šķērslis; spēle maina `active` (main.js).
  const gates = (layout.gates || []).map((g) => {
    const y0 = Y[g.level];
    const t = 0.05;
    const box = g.axis === 'x'
      ? { x0: g.s - g.w / 2, x1: g.s + g.w / 2, z0: g.c - t, z1: g.c + t }
      : { x0: g.c - t, x1: g.c + t, z0: g.s - g.w / 2, z1: g.s + g.w / 2 };
    const entry = { ...box, y0, y1: y0 + g.h, kind: 'gate', id: g.id, active: true };
    dynamic.push(entry);
    const n = g.axis === 'x' ? [0, 1] : [1, 0];
    return { ...g, entry, y0, x: g.axis === 'x' ? g.s : g.c, z: g.axis === 'x' ? g.c : g.s, normal: n };
  });

  // Pārvietojamie objekti (platformas, galdi, ratiņi): sākuma vieta; spēlē tos pārvieto MovableSystem.
  const movables = (layout.movables || []).map((m) => {
    const r = footprint(m);
    const y0 = Y[m.level];
    const entry = { ...r, y0, y1: y0 + m.h, kind: 'movable', id: m.id, active: true };
    // staigājama platforma: kāpnes aizmugurē, klājs priekšā (sk. physics.walkHeightAt)
    if (m.walk) entry.walk = { deckH: m.deckH, deckD: m.walk.deckD ?? 1.6, rail: m.walk.rail ?? 0.12, railH: m.walk.railH ?? 1.1, ...(m.walk.zones ? { zones: m.walk.zones, rails: m.walk.rails } : {}) };
    // v19: nekustīgām (fixed) platformām pagrieztais taisnstūris jau modelī – fizika strādā arī bez MovableSystem
    if (m.fixed) entry.obb = { cx: m.x, cz: m.z, angle: ((m.rot || 0) * Math.PI) / 180, hw: m.w / 2, hd: m.d / 2 };
    dynamic.push(entry);
    return { ...m, rect: r, y0, y1: y0 + m.h, entry };
  });

  // v20: kastes paletēs (CARGO) – šķērslis uz grīdas; paletes pacēlājs tās paņem (entry.active = false) un noliek citur
  const cargo = (layout.cargo || []).map((c) => {
    const obb = { cx: c.x, cz: c.z, angle: ((c.rot || 0) * Math.PI) / 180, hw: c.w / 2, hd: c.d / 2 };
    const y0 = Y[c.level];
    const entry = { ...obbBounds(obb), obb, y0, y1: y0 + c.h, kind: 'cargo', id: c.id, active: true };
    dynamic.push(entry);
    return { ...c, type: 'cargoBox', rect: footprint(c), y0, y1: y0 + c.h, entry };
  });

  // Nekustīgas staigājamas konstrukcijas (spārnu doki): tā pati staigāšanas fizika kā platformām, bez satveršanas.
  const structures = (layout.structures || []).map((m) => {
    const obb = { cx: m.x, cz: m.z, angle: ((m.rot || 0) * Math.PI) / 180, hw: m.w / 2, hd: m.d / 2 };
    const y0 = Y[m.level];
    const entry = { ...obbBounds(obb), obb, y0, y1: y0 + m.h, kind: 'structure', id: m.id, active: true };
    if (m.walk) entry.walk = { deckH: m.deckH, deckD: m.walk.deckD ?? 1.6, rail: m.walk.rail ?? 0.12, railH: m.walk.railH ?? 1.1 };
    dynamic.push(entry);
    // v17: margas klāja priekšā (APU platforma) – no klāja nevar nokāpt pa priekšu
    if (m.walk?.frontRail) add({ ...localRect(m, [-m.w / 2, m.w / 2], [m.d / 2 - 0.06, m.d / 2]), y0: y0 + m.deckH, y1: y0 + m.deckH + (m.walk.railH ?? 1.0) }, 'structureRail', { id: m.id });
    return { ...m, rect: footprint(m), y0, y1: y0 + m.h, entry };
  });

  return {
    layout,
    levelsY: Y,
    bounds: layout.worldBounds,
    openings,
    segments,
    solids,
    wallPieces,
    glass,
    doors,
    rails,
    removableRails,
    columns,
    stairs,
    stairPosts,
    walkSlabs,
    aircraft,
    equipment,
    safety,
    movables,
    structures,
    gates,
    cargo,
    dynamic,
  };
}

// ---------------------------------------------------------------------------------------------
// Drošības aprīkojums pie sienas. wall: 'N' | 'S' | 'E' | 'W' – pie kuras sienas (siena ir šajā pusē no objekta);
// x/z – sienas virsmas punkts. Objekts izvirzīts no sienas par d, grīdas zīme (sq × sq) – uzreiz priekšā.
export const SAFETY_DIMS = {
  extinguisher: { w: 0.4, d: 0.28, h: 0.75, mountY: 0.85, sq: 1.0 },
  firstAid: { w: 0.6, d: 0.22, h: 0.6, mountY: 1.2, sq: 1.0 },
};
/** Virziens no sienas uz telpu (normāle). */
export function safetyNormal(s) {
  return { N: [0, 1], S: [0, -1], W: [1, 0], E: [-1, 0] }[s.wall];
}
export function safetyBox(s) {
  const [nx, nz] = safetyNormal(s);
  const D = SAFETY_DIMS[s.kind];
  const along = nx === 0;
  const hw = D.w / 2;
  return along
    ? { x0: s.x - hw, x1: s.x + hw, z0: Math.min(s.z, s.z + nz * D.d), z1: Math.max(s.z, s.z + nz * D.d) }
    : { x0: Math.min(s.x, s.x + nx * D.d), x1: Math.max(s.x, s.x + nx * D.d), z0: s.z - hw, z1: s.z + hw };
}
/** Grīdas zīme (kvadrāts pie sienas, priekšā objektam) un punkts, kur stāvēt (objekts + 0,45 m – tēls tam nepieskaras). */
export function safetyAccess(s) {
  const [nx, nz] = safetyNormal(s);
  const D = SAFETY_DIMS[s.kind];
  const cx = s.x + (nx * D.sq) / 2;
  const cz = s.z + (nz * D.sq) / 2;
  const k = D.d + 0.45;
  return { x: s.x + nx * k, z: s.z + nz * k, level: s.level, square: { x: cx, z: cz, size: D.sq }, rect: { x0: cx - D.sq / 2, x1: cx + D.sq / 2, z0: cz - D.sq / 2, z1: cz + D.sq / 2 } };
}
/** Kvesta mērķis konkrētam ugunsdzēšamajam aparātam / aptieciņai pēc id (piem., 'FE-03', 'FA-01'). */
export function safetyTarget(layout, id, r = 1.2) {
  const s = (layout.safety || []).find((q) => q.id === id);
  if (!s) return null;
  const a = safetyAccess(s);
  return { x: +a.x.toFixed(3), z: +a.z.toFixed(3), level: s.level, r, safety: s.kind, id: s.id };
}
