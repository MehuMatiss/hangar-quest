// Tīras (bez Three.js) ģeometrijas palīgfunkcijas. Izmanto gan spēle, gan Node testi.

export const EPS = 1e-6;

/** Virziens no deguna uz asti katram lidmašīnas novietojumam ("heading" = kurp skatās deguns). */
export const HEADING = { W: [1, 0], E: [-1, 0], N: [0, 1], S: [0, -1] };

/** Three.js rotation.y, kas lokālo +x ass virzienu pagriež uz (dx, dz). */
export function yawFor(dx, dz) {
  return Math.atan2(-dz, dx);
}

export function mergeIntervals(list) {
  const s = list.map(([a, b]) => [Math.min(a, b), Math.max(a, b)]).sort((p, q) => p[0] - q[0]);
  const out = [];
  for (const iv of s) {
    const last = out[out.length - 1];
    if (last && iv[0] <= last[1] + EPS) last[1] = Math.max(last[1], iv[1]);
    else out.push([iv[0], iv[1]]);
  }
  return out;
}

export function subtractIntervals(base, cut) {
  let cur = base.map((i) => [i[0], i[1]]);
  for (const [c0, c1] of cut) {
    const next = [];
    for (const [a, b] of cur) {
      if (c1 <= a + EPS || c0 >= b - EPS) {
        next.push([a, b]);
        continue;
      }
      if (c0 > a + EPS) next.push([a, c0]);
      if (c1 < b - EPS) next.push([c1, b]);
    }
    cur = next;
  }
  return cur;
}

export function sameIntervals(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (Math.abs(a[i][0] - b[i][0]) > EPS || Math.abs(a[i][1] - b[i][1]) > EPS) return false;
  }
  return true;
}

export function uniqSorted(vals) {
  const s = [...vals].sort((a, b) => a - b);
  const out = [];
  for (const v of s) if (!out.length || v - out[out.length - 1] > EPS) out.push(v);
  return out;
}

/** Taisnstūris mīnus caurumi → taisnstūru flīzes ({x:[..], z:[..]}). */
export function rectMinusHoles(x, z, holes = []) {
  const inside = (v, r) => v >= r[0] - EPS && v <= r[1] + EPS;
  const xs = uniqSorted([x[0], x[1], ...holes.flatMap((h) => h.x)].filter((v) => inside(v, x)));
  const zs = uniqSorted([z[0], z[1], ...holes.flatMap((h) => h.z)].filter((v) => inside(v, z)));
  const tiles = [];
  for (let j = 0; j < zs.length - 1; j++) {
    const zm = (zs[j] + zs[j + 1]) / 2;
    let run = null;
    for (let i = 0; i < xs.length - 1; i++) {
      const xm = (xs[i] + xs[i + 1]) / 2;
      const inHole = holes.some((h) => xm > h.x[0] && xm < h.x[1] && zm > h.z[0] && zm < h.z[1]);
      if (inHole) {
        if (run) tiles.push(run);
        run = null;
        continue;
      }
      if (run) run.x[1] = xs[i + 1];
      else run = { x: [xs[i], xs[i + 1]], z: [zs[j], zs[j + 1]] };
    }
    if (run) tiles.push(run);
  }
  return tiles;
}

export function toRect(x, z) {
  return { x0: x[0], x1: x[1], z0: z[0], z1: z[1] };
}

/** Vai divi taisnstūri ({x0,x1,z0,z1}) pārklājas (margin > 0 – prasa atstarpi). */
export function rectOverlap(a, b, margin = 0) {
  return (
    a.x0 < b.x1 + margin - EPS &&
    a.x1 > b.x0 - margin + EPS &&
    a.z0 < b.z1 + margin - EPS &&
    a.z1 > b.z0 - margin + EPS
  );
}

export function rectDistance(a, b) {
  const dx = Math.max(0, b.x0 - a.x1, a.x0 - b.x1);
  const dz = Math.max(0, b.z0 - a.z1, a.z0 - b.z1);
  return Math.hypot(dx, dz);
}

export function pointRectDistance(x, z, r) {
  const dx = Math.max(r.x0 - x, 0, x - r.x1);
  const dz = Math.max(r.z0 - z, 0, z - r.z1);
  return Math.hypot(dx, dz);
}

export function pointInRect(x, z, r) {
  return x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;
}

export function segmentRectDistance(a, b, r, step = 0.1) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.max(1, Math.ceil(L / step));
  let m = Infinity;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    m = Math.min(m, pointRectDistance(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, r));
  }
  return m;
}

/** Ekipējuma pamata laukums (rot – 0/90/180/270 grādi). w – gar lokālo x, d – gar lokālo z. */
export function footprint(e) {
  const r = (((Math.round(e.rot || 0) % 360) + 360) % 360);
  const swap = r === 90 || r === 270;
  const hw = (swap ? e.d : e.w) / 2;
  const hd = (swap ? e.w : e.d) / 2;
  return { x0: e.x - hw, x1: e.x + hw, z0: e.z - hd, z1: e.z + hd };
}

export function stairDirVec(dir) {
  return { '+x': [1, 0], '-x': [-1, 0], '+z': [0, 1], '-z': [0, -1] }[dir];
}

export function stairLength(st) {
  return st.dir === '+z' || st.dir === '-z' ? st.z[1] - st.z[0] : st.x[1] - st.x[0];
}

/** Kāpņu virsmas augstums punktā (lineāra rampa fizikai). */
export function stairHeight(st, x, z) {
  let f;
  switch (st.dir) {
    case '+z': f = (z - st.z[0]) / (st.z[1] - st.z[0]); break;
    case '-z': f = (st.z[1] - z) / (st.z[1] - st.z[0]); break;
    case '+x': f = (x - st.x[0]) / (st.x[1] - st.x[0]); break;
    case '-x': f = (st.x[1] - x) / (st.x[1] - st.x[0]); break;
    default: f = 0;
  }
  f = Math.min(1, Math.max(0, f));
  return st.y0 + (st.y1 - st.y0) * f;
}

/** Punkti `off` metrus pirms kāpņu apakšas un aiz augšas (pieejas punkti). */
export function stairEnds(st, off = 1.0) {
  const cx = (st.x[0] + st.x[1]) / 2;
  const cz = (st.z[0] + st.z[1]) / 2;
  switch (st.dir) {
    case '+z': return { bottom: [cx, st.z[0] - off], top: [cx, st.z[1] + off] };
    case '-z': return { bottom: [cx, st.z[1] + off], top: [cx, st.z[0] - off] };
    case '+x': return { bottom: [st.x[0] - off, cz], top: [st.x[1] + off, cz] };
    case '-x': return { bottom: [st.x[1] + off, cz], top: [st.x[0] - off, cz] };
    default: return null;
  }
}

/** Brīvās pieejas zonas pie kāpņu apakšas (līmenis 0) un augšas (līmenis 1). */
export function stairApproachRects(st, depth = 1.5) {
  const [x0, x1] = st.x;
  const [z0, z1] = st.z;
  switch (st.dir) {
    case '+z': return { bottom: { x0, x1, z0: z0 - depth, z1: z0 }, top: { x0, x1, z0: z1, z1: z1 + depth } };
    case '-z': return { bottom: { x0, x1, z0: z1, z1: z1 + depth }, top: { x0, x1, z0: z0 - depth, z1: z0 } };
    case '+x': return { bottom: { x0: x0 - depth, x1: x0, z0, z1 }, top: { x0: x1, x1: x1 + depth, z0, z1 } };
    case '-x': return { bottom: { x0: x1, x1: x1 + depth, z0, z1 }, top: { x0: x0 - depth, x1: x0, z0, z1 } };
    default: return null;
  }
}

/** Kāpņu sānu norobežojumi (kolīzijai) – no grīdas līdz augšējam līmenim + margas augstums. */
export function stairGuards(st, t = 0.08, rail = 1.0) {
  const y0 = st.y0;
  const y1 = st.y1 + rail;
  if (st.dir === '+z' || st.dir === '-z') {
    return st.x.map((x) => ({ x0: x - t / 2, x1: x + t / 2, z0: st.z[0], z1: st.z[1], y0, y1 }));
  }
  return st.z.map((z) => ({ x0: st.x[0], x1: st.x[1], z0: z - t / 2, z1: z + t / 2, y0, y1 }));
}

/**
 * v17: kāpņu konstrukcijas izmēri (kopīgi kolīzijai – stairColliders – un zīmējumam – render/world.js buildStairs).
 *   under  – cik dziļi zem staigāšanas līnijas (rampas) sniedzas redzamā konstrukcija (vaigs + pakāpiens);
 *   rail   – margas augstums virs rampas (kolīzijai); slice – kolīzijas posmu garums gar kāpnēm;
 *   supportMinRun – garākām kāpnēm zem vaigiem ir balsta statņi (supportAt – daļa no garuma no apakšas).
 */
export const STAIR_BUILD = { under: 0.22, rail: 1.0, slice: 0.15, guardT: 0.08, post: 0.1, supportMinRun: 4.0, supportAt: 0.6 };

/** Punkts uz kāpņu ass, s metri no apakšas: { x, z } ārējās malās (side 0 / 1) un augstums h. */
export function stairPoint(st, s) {
  const L = stairLength(st);
  const h = st.y0 + ((st.y1 - st.y0) * Math.max(0, Math.min(L, s))) / L;
  switch (st.dir) {
    case '+z': return { along: st.z[0] + s, h };
    case '-z': return { along: st.z[1] - s, h };
    case '+x': return { along: st.x[0] + s, h };
    case '-x': return { along: st.x[1] - s, h };
    default: return { along: 0, h };
  }
}

/**
 * v17: kāpņu kolīzijas pēc redzamās konstrukcijas (agrāk – pilna augstuma sānu sienas un liela kaste zem kāpnēm).
 *   guards – vaigs + marga katrā sānā, posmos: no konstrukcijas apakšas (rampa − under) līdz margas augšai;
 *   unders – plāna plātne zem pakāpieniem visā platumā (rampa − under … rampa − 0,18): no augšas pa kāpnēm iet brīvi
 *            (virsma vienmēr zem kājām), no apakšas – galva atduras tur, kur redzami pakāpieni;
 *   posts  – balsta statņi zem vaigiem (garām kāpnēm) no grīdas līdz vaigam.
 * floorBelow(x, z) – grīdas augstums zem kāpnēm (zāles grīda, mezanīns, astes doka līmenis).
 * Zem augstākajiem pakāpieniem var ieiet (stāvus, ja brīvs ≥ 1,8 m; tupus – ≥ 1,3 m).
 */
export function stairColliders(st, floorBelow = () => st.y0, o = STAIR_BUILD) {
  const L = stairLength(st);
  const alongZ = st.dir === '+z' || st.dir === '-z';
  const n = Math.max(1, Math.ceil(L / o.slice - 1e-9));
  const guards = [];
  const unders = [];
  const box = (a0, a1, c0, c1, y0, y1) => (alongZ
    ? { x0: c0, x1: c1, z0: Math.min(a0, a1), z1: Math.max(a0, a1), y0, y1 }
    : { x0: Math.min(a0, a1), x1: Math.max(a0, a1), z0: c0, z1: c1, y0, y1 });
  const sides = alongZ ? st.x : st.z;
  const [w0, w1] = sides;
  for (let i = 0; i < n; i++) {
    const sa = (i * L) / n;
    const sb = ((i + 1) * L) / n;
    const A = stairPoint(st, sa);
    const B = stairPoint(st, sb);
    const mid = (A.along + B.along) / 2;
    for (const c of sides) {
      const base = alongZ ? floorBelow(c, mid) : floorBelow(mid, c);
      const y0 = Math.max(base, A.h - o.under);
      guards.push(box(A.along, B.along, c - o.guardT / 2, c + o.guardT / 2, y0, B.h + o.rail));
    }
    const base = alongZ ? floorBelow((w0 + w1) / 2, mid) : floorBelow(mid, (w0 + w1) / 2);
    const y1 = A.h - 0.18;
    const y0 = Math.max(base, A.h - o.under);
    if (y1 > y0 + 1e-3) unders.push(box(A.along, B.along, w0 + o.guardT / 2, w1 - o.guardT / 2, y0, y1));
  }
  const posts = [];
  if (L >= o.supportMinRun) {
    const P = stairPoint(st, L * (st.supportAt ?? o.supportAt));
    const hp = o.post / 2;
    for (const c of sides) {
      const cc = c === w0 ? c + hp : c - hp; // statnis zem vaiga, kāpņu iekšpusē
      const base = alongZ ? floorBelow(cc, P.along) : floorBelow(P.along, cc);
      const top = P.h - o.under;
      if (top - base > 0.3) posts.push(box(P.along - hp, P.along + hp, cc - hp, cc + hp, base, top));
    }
  }
  return { guards, unders, posts };
}

/** Taisnas (asīm paralēlas) līnijas kaste. */
export function segmentBox(a, b, t, y0, y1) {
  return {
    x0: Math.min(a[0], b[0]) - t / 2,
    x1: Math.max(a[0], b[0]) + t / 2,
    z0: Math.min(a[1], b[1]) - t / 2,
    z1: Math.max(a[1], b[1]) + t / 2,
    y0,
    y1,
  };
}

export function levelOf(levelsY, y) {
  return y >= levelsY[1] - 0.01 ? 1 : 0;
}

/** v20: kartes / navigācijas laukums – ēka un tās apkārtne (layout.site: ceļš, gājēju pāreja, caurlaižu punkts). */
export function mapBounds(layout) {
  const b = layout.building;
  const s = layout.site;
  if (!s) return { x: [...b.x], z: [...b.z] };
  return { x: [Math.min(b.x[0], s.x[0]), Math.max(b.x[1], s.x[1])], z: [Math.min(b.z[0], s.z[0]), Math.max(b.z[1], s.z[1])] };
}
