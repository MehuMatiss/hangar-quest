// Pagriezti taisnstūri plānā (OBB) pārvietojamiem objektiem. Bez Three.js – lieto arī testi.
// Leņķis = rotācija ap y asi (kā Three.js rotation.y): lokālais (u, v) → pasaule
//   x = cx + u·cos a + v·sin a,   z = cz − u·sin a + v·cos a
// u – platums (w, lokālā x ass), v – dziļums (d, lokālā z ass, "priekša" = +v).

export function toWorld(o, u, v) {
  const c = Math.cos(o.angle);
  const s = Math.sin(o.angle);
  return { x: o.cx + u * c + v * s, z: o.cz - u * s + v * c };
}

export function toLocal(o, x, z) {
  const c = Math.cos(o.angle);
  const s = Math.sin(o.angle);
  const dx = x - o.cx;
  const dz = z - o.cz;
  return { u: dx * c - dz * s, v: dx * s + dz * c };
}

export function corners(o) {
  return [[-o.hw, -o.hd], [o.hw, -o.hd], [o.hw, o.hd], [-o.hw, o.hd]].map(([u, v]) => toWorld(o, u, v));
}

/** Asīm paralēlā aptverošā kaste. */
export function bounds(o) {
  const c = corners(o);
  return {
    x0: Math.min(...c.map((p) => p.x)), x1: Math.max(...c.map((p) => p.x)),
    z0: Math.min(...c.map((p) => p.z)), z1: Math.max(...c.map((p) => p.z)),
  };
}

function project(points, ax, az) {
  let lo = Infinity;
  let hi = -Infinity;
  for (const p of points) {
    const d = p.x * ax + p.z * az;
    if (d < lo) lo = d;
    if (d > hi) hi = d;
  }
  return [lo, hi];
}

/** Atdalošo asu teorēma diviem izliektiem četrstūriem (punktu masīvi). */
function satQuads(a, b) {
  for (const poly of [a, b]) {
    for (let i = 0; i < 4; i++) {
      const p = poly[i];
      const q = poly[(i + 1) % 4];
      const ax = -(q.z - p.z);
      const az = q.x - p.x;
      const [a0, a1] = project(a, ax, az);
      const [b0, b1] = project(b, ax, az);
      if (a1 <= b0 + 1e-9 || b1 <= a0 + 1e-9) return false;
    }
  }
  return true;
}

export function obbIntersectsBox(o, b) {
  const box = [{ x: b.x0, z: b.z0 }, { x: b.x1, z: b.z0 }, { x: b.x1, z: b.z1 }, { x: b.x0, z: b.z1 }];
  return satQuads(corners(o), box);
}

export function obbIntersectsObb(a, b) {
  return satQuads(corners(a), corners(b));
}

/** Aplis (spēlētājs) pret OBB. */
export function circleIntersectsObb(x, z, r, o) {
  const p = toLocal(o, x, z);
  const du = Math.max(Math.abs(p.u) - o.hw, 0);
  const dv = Math.max(Math.abs(p.v) - o.hd, 0);
  return du * du + dv * dv < r * r - 1e-9;
}
