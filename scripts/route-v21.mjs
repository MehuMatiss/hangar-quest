// v21: bezgalvas pārbaude – maršruts salons → R2/L2 → platformas klājs → josla → mezanīns (abos virzienos), abos angāros
import { H04 } from '../src/layout/h04Layout.js';
import { buildWorldModel } from '../src/world/model.js';
import { Physics } from '../src/world/physics.js';
import { MovableSystem } from '../src/world/movables.js';
import { LiftDeckSystem } from '../src/world/liftDecks.js';
import { bfs, navBounds } from '../src/world/nav.js';

const model = buildWorldModel(H04);
const ph = new Physics(model);
const mv = new MovableSystem(ph, H04);
const lifts = new LiftDeckSystem(mv);
const out = [];
for (const ac of ['A', 'C']) {
  const a = model.aircraft.find((q) => q.id === ac);
  for (const door of ['R2', 'L2']) {
    const id = `EP-${ac}-${door}`;
    const d = a.doors.find((q) => q.door === door);
    lifts.set(id, d.sill); // klājs sliekšņa augstumā (A – 2,9; C – 3,95)
    d.entry.active = false; // durvis atvērtas
    const rail = model.removableRails.find((r) => r.id === `RAIL-${ac}-${door}`);
    rail.entry.active = false; // marga noņemta
    const cabin = { x: d.x - d.nx * 1.4, z: d.z - d.nz * 1.4 };
    const start = { x: cabin.x, z: cabin.z, feet: ph.floorAt(cabin.x, cabin.z, d.sill + 0.1) };
    const gz = (rail.entry.z0 + rail.entry.z1) / 2;
    const goal = (x, z, f) => Math.abs(f - 4.5) < 0.02 && x > 61.6 && x < 62.6 && Math.abs(z - gz) < 0.5;
    const nb = navBounds(H04);
    const r1 = bfs(ph, start, goal, { bounds: { x: [55, 64], z: [a.nose[1] - 9, a.nose[1] + 9] }, path: true });
    let r2 = { found: false };
    if (r1.found) {
      const end = r1.path[r1.path.length - 1];
      r2 = bfs(ph, { x: end.x, z: end.z, feet: end.feet }, (x, z, f) => Math.abs(f - d.sill) < 0.02 && Math.hypot(x - cabin.x, z - cabin.z) < 0.6, { bounds: { x: [55, 64], z: [a.nose[1] - 9, a.nose[1] + 9] }, path: true });
    }
    // marga uzlikta – nevar pāriet
    rail.entry.active = true;
    const r3 = bfs(ph, start, goal, { bounds: { x: [55, 64], z: [a.nose[1] - 9, a.nose[1] + 9] } });
    rail.entry.active = false;
    out.push({ id, sill: d.sill, deck: lifts.byId.get(id).h, start: { ...start, feet: +start.feet.toFixed(2) }, toMezz: r1.found, back: r2.found, blockedWithRail: !r3.found, maxStep: r1.found ? Math.max(...r1.path.slice(1).map((p, i) => Math.abs(p.feet - r1.path[i].feet))).toFixed(3) : null });
    rail.entry.active = true;
    d.entry.active = true;
  }
}
console.log(JSON.stringify(out, null, 1));
