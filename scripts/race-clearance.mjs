// v27: brīvās vietas karte zāles grīdai (rokla ar braucēju: rādiuss r, augstums 2,0 m) – trases plānošanai.
import { H04 } from '../src/layout/h04Layout.js';
import { buildWorldModel } from '../src/world/model.js';
import { Physics } from '../src/world/physics.js';
import { MovableSystem } from '../src/world/movables.js';
const model = buildWorldModel(H04);
const physics = new Physics(model);
new MovableSystem(physics, H04);
const r = +(process.argv[2] || 1.0);
const rows = [];
for (let z = -2; z <= 122; z += 1) {
  let s = String(z).padStart(4) + ' ';
  for (let x = -2; x <= 74; x += 1) s += physics.blocked(x, z, 0, r, 2.0) ? '#' : (Math.abs(physics.floorAt(x, z, 0.1)) > 0.05 ? '~' : '.');
  rows.push(s);
}
console.log('     ' + Array.from({ length: 77 }, (_, i) => ((i - 2) % 10 === 0 ? String(((i - 2) / 10) % 10) : ' ')).join(''));
console.log(rows.join('\n'));
