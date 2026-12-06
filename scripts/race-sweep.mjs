// v29: „The Rokla Grand Prix” – braucēja rokas ratu pārbaude visā trasē (lieto race-route.mjs un tests/v29.test.js).
// Rokla (OBB 0,56 × 1,7 m, augstums ar braucēju 2,0 m) tiek novietota trases punktā ik 0,1 m, pagriezta kā NPC braucējs
// (uz punktu 1,6 m priekšā) – nedrīkst saskarties ar sienām, durvju ailām, plauktiem, galdiem, lidmašīnām.
import { Track } from '../src/game/raceLogic.js';
import { RACE } from '../src/config/race.js';

/** Lielākais brīvais rādiuss (m) punktā no saraksta. */
export function clearanceAt(physics, x, z) {
  for (const r of [1.5, 1.15, 0.9, 0.7, 0.5, 0.4, 0.33, 0.25]) if (!physics.blocked(x, z, 0, r, 2.0)) return r;
  return 0;
}

export function sweepJack(physics, movables, path, { step = 0.1, jackId = RACE.jack } = {}) {
  const it = movables.byId.get(jackId);
  const save = { x: it.x, z: it.z, angle: it.angle, hNow: it.hNow, active: it.entry.active, hw: it.hw };
  it.entry.active = false;
  it.hNow = it.cfg.lifter.rideH;
  const tr = new Track(path, []);
  const hits = [];
  let minMargin = Infinity;
  let minAt = [0, 0];
  for (let s = 0; s <= tr.length; s += step) {
    const p = tr.at(s);
    const a = tr.at(Math.min(tr.length, s + 1.6));
    const dx = a.x - p.x; const dz = a.z - p.z;
    const angle = Math.hypot(dx, dz) > 1e-3 ? Math.atan2(-dx, -dz) : Math.atan2(-p.dx, -p.dz);
    const pose = { x: p.x, z: p.z, angle };
    it.hw = save.hw;
    const kind = movables.collides(it, pose);
    if (kind) { hits.push({ s, x: p.x, z: p.z, kind }); continue; }
    let m = 0;
    for (const g of [0.1, 0.2, 0.3]) { it.hw = save.hw + g; if (movables.collides(it, pose)) break; m = g; }
    if (m < minMargin) { minMargin = m; minAt = [p.x, p.z]; }
  }
  Object.assign(it, { x: save.x, z: save.z, angle: save.angle, hNow: save.hNow, hw: save.hw });
  it.entry.active = save.active;
  return { hits, minMargin, minAt };
}
