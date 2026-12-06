// Iestrēgšanas meklētājs: lēcieni pie šķēršļiem un no mezanīna (Node, ar spēles fiziku).
import { H04 } from '../src/layout/h04Layout.js';
import { buildWorldModel } from '../src/world/model.js';
import { Physics, PLAYER } from '../src/world/physics.js';
import { MovableSystem } from '../src/world/movables.js';

const model = buildWorldModel(H04);
const ph = new Physics(model);
new MovableSystem(ph, H04);
for (const d of model.dynamic) if (d.kind === 'hangarDoor') d.active = true;
const dt = 1 / 60;

function sim(x, z, feet, ang, speed, frames = 120, jumpAt = 0) {
  const st = { x, z, feet, vy: 0, grounded: true, height: PLAYER.height };
  st.feet = ph.floorAt(x, z, feet);
  const vx = Math.sin(ang) * speed, vz = Math.cos(ang) * speed;
  for (let i = 0; i < frames; i++) {
    const moving = i < 50;
    ph.step(st, moving ? vx : 0, moving ? vz : 0, dt, i === jumpAt);
  }
  return st;
}
function canLeave(st) {
  // vai pēc piezemēšanās var paiet ≥ 0,5 m kaut vienā virzienā
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    const s = { ...st };
    for (let i = 0; i < 30; i++) ph.step(s, Math.sin(a) * 4.2, Math.cos(a) * 4.2, dt, false);
    if (Math.hypot(s.x - st.x, s.z - st.z) > 0.5) return true;
  }
  return false;
}
const overlap = (st) => ph.blocked(st.x, st.z, st.feet, PLAYER.radius, PLAYER.height);

const found = [];
function probe(tag, x, z, feet) {
  if (Math.abs(ph.floorAt(x, z, feet) - feet) > 0.01 || ph.blocked(x, z, feet)) return;
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    for (const sp of [2.0, 4.2, 7.5]) {
      const st = sim(x, z, feet, a, sp);
      if (!st.grounded) continue;
      const ov = overlap(st);
      const leave = canLeave(st);
      if (ov || !leave) { found.push({ tag, from: [x.toFixed(2), z.toFixed(2), feet], dir: k, sp, at: [st.x.toFixed(2), st.z.toFixed(2), st.feet.toFixed(2)], overlap: ov, leave }); return; }
    }
  }
}
// 1) pie margām un barjerām (abos līmeņos)
for (const r of model.rails) {
  const y = r.y0;
  for (let t = 0.1; t < 1; t += 0.2) {
    const cx = r.x0 + (r.x1 - r.x0) * t, cz = r.z0 + (r.z1 - r.z0) * t;
    for (const [ox, oz] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) probe(`rail ${r.id}`, cx + ox, cz + oz, y);
  }
}
// 2) mezanīna mala un pie sienām mezanīnā
for (let z = 0.5; z < 110; z += 1.0) for (const x of [61.5, 62.5, 64.5, 70.5]) probe('gallery', x, z, 4.5);
console.log('atrasts', found.length);
const byTag = {};
for (const f of found) (byTag[f.tag] ||= []).push(f);
for (const [k, v] of Object.entries(byTag)) console.log(k, v.length, JSON.stringify(v[0]));
// 3) pie ekipējuma, kolonnām, kāpņu norobežojumiem un sienām uz grīdas
const before = found.length;
const near = [...model.equipment.map((e) => ({ ...e.rect, y0: e.y0, id: e.id })), ...model.columns.map((c, i) => ({ ...c, id: 'col' + i })), ...model.stairs.flatMap((s) => s.guards.map((g) => ({ ...g, id: s.id })))];
for (const b of near) {
  const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
  for (const [x, z] of [[b.x0 - 0.45, cz], [b.x1 + 0.45, cz], [cx, b.z0 - 0.45], [cx, b.z1 + 0.45]]) probe(`obj ${b.id}`, x, z, b.y0 ?? 0);
}
for (const w of model.wallPieces.filter((w) => w.y0 < 0.1 || Math.abs(w.y0 - 4.5) < 0.1)) {
  const along = w.x1 - w.x0 > w.z1 - w.z0;
  for (let t = 0.25; t < 1; t += 0.5) {
    const cx = w.x0 + (w.x1 - w.x0) * t, cz = w.z0 + (w.z1 - w.z0) * t;
    for (const s of [-1, 1]) probe('wall', along ? cx : (s < 0 ? w.x0 - 0.4 : w.x1 + 0.4), along ? (s < 0 ? w.z0 - 0.4 : w.z1 + 0.4) : cz, w.y0 < 0.1 ? 0 : 4.5);
  }
}
console.log('zeme/sienas: atrasts', found.length - before);
for (const f of found.slice(before, before + 10)) console.log(JSON.stringify(f));
