// Defekti uz lidmašīnas fizelāžas (iespiedumi / skrāpējumi pēc platformas trieciena) un to remonts.
// Dati glabājas spēles saglabājumā; atrašanās – lidmašīnas lokālajās asīs (u – no deguna, side, y),
// lai pasaules punktu var aprēķināt jebkurai lidmašīnai. Bez Three.js – lieto arī testi.
import { HEADING } from '../world/geom.js';
import { aircraftTypeOf } from '../world/model.js';

const AXIS_Y = 3.5; // fizelāžas ass augstums (sk. render/aircraft.js)

/** Fizelāžas pusplatums dotajā augstumā (apaļš šķērsgriezums). */
export function fuselageHalfWidth(type, y) {
  const R = type.fuselageDiameter / 2;
  return Math.sqrt(Math.max(0, R * R - (y - AXIS_Y) ** 2));
}

/** Pasaules punkts un normāle defektam. */
export function defectPose(layout, d) {
  const ac = layout.aircraft.find((a) => a.id === d.aircraft);
  const T = aircraftTypeOf(layout, ac);
  const dir = HEADING[ac.heading];
  const l = [-dir[1], dir[0]];
  const R = T.fuselageDiameter / 2;
  const lift = ac.lift || 0; // v21: pacelta lidmašīna
  const hw = fuselageHalfWidth(T, d.y - lift);
  const nh = hw / R;
  const ny = (d.y - lift - AXIS_Y) / R;
  return {
    x: ac.nose[0] + dir[0] * d.u + l[0] * d.side * hw,
    y: d.y,
    z: ac.nose[1] + dir[1] * d.u + l[1] * d.side * hw,
    nx: l[0] * d.side * nh, ny, nz: l[1] * d.side * nh,
  };
}

/** Trieciena punkts (x, z uz zemes) → defekts tuvākajai lidmašīnai. */
export function defectFromImpact(layout, impact, y, kind = 'dent') {
  let best = null;
  for (const ac of layout.aircraft) {
    const dir = HEADING[ac.heading];
    const l = [-dir[1], dir[0]];
    const dx = impact.x - ac.nose[0];
    const dz = impact.z - ac.nose[1];
    const u = dx * dir[0] + dz * dir[1];
    const v = dx * l[0] + dz * l[1];
    const T = aircraftTypeOf(layout, ac);
    if (u < 0 || u > T.length) continue;
    const dist = Math.abs(Math.abs(v) - T.fuselageDiameter / 2);
    if (!best || dist < best.dist) best = { dist, aircraft: ac.id, u, side: v >= 0 ? 1 : -1 };
  }
  if (!best || best.dist > 1.5) return null;
  return { aircraft: best.aircraft, u: +best.u.toFixed(2), side: best.side, y: +y.toFixed(2), kind, repaired: false };
}

export class DefectList {
  constructor(list = []) {
    this.items = list.map((d) => ({ ...d }));
    this.seq = this.items.reduce((m, d) => Math.max(m, +String(d.id).replace(/\D/g, '') || 0), 0);
    this.listeners = new Set();
  }

  onChange(fn) {
    this.listeners.add(fn);
  }

  emit(d) {
    for (const fn of this.listeners) fn(d, this);
  }

  add(d) {
    // tajā pašā vietā (≤ 0,5 m) otru neveido
    const near = this.items.find((q) => !q.repaired && q.aircraft === d.aircraft && q.side === d.side && Math.abs(q.u - d.u) < 0.5 && Math.abs(q.y - d.y) < 0.5);
    if (near) return near;
    const item = { id: d.id || `D${++this.seq}`, ...d };
    this.items.push(item);
    this.emit(item);
    return item;
  }

  get(id) {
    return this.items.find((d) => d.id === id) || null;
  }

  repair(id) {
    const d = this.get(id);
    if (!d || d.repaired) return false;
    d.repaired = true;
    this.emit(d);
    return true;
  }

  open() {
    return this.items.filter((d) => !d.repaired);
  }

  serialize() {
    return this.items.map((d) => ({ ...d }));
  }
}
