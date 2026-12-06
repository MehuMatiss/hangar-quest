// Spēles loģikas testi (bez pārlūka): kameras sadursmes, tupēšana, „Atsprūst”, ceļš.
import test from 'node:test';
import assert from 'node:assert/strict';
import { H04 } from '../src/layout/h04Layout.js';
import { buildWorldModel } from '../src/world/model.js';
import { Physics, PLAYER } from '../src/world/physics.js';
import { CameraCollider } from '../src/world/cameraCollision.js';
import { bfs, navBounds, findSafeSpot } from '../src/world/nav.js';

const model = buildWorldModel(H04);
const phys = new Physics(model);
const cc = new CameraCollider(model);
const Y = H04.levels.y;

test('kamera neiziet cauri zāles sienai', () => {
  // tēls zālē pie ziemeļu sienas (z = 0), kamera "aiz muguras" ārpusē
  const from = { x: 20, y: 1.55, z: 1.0 };
  const to = { x: 20, y: 3.0, z: -5.0 };
  const { t, hit } = cc.clip(from, to, 0.25);
  assert.ok(t < 1, 'stars jāaptur');
  const p = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, z: from.z + (to.z - from.z) * t };
  assert.ok(p.z > 0, `kamera palika zālē (z=${p.z.toFixed(2)}, šķērslis ${hit?.kind})`);
  assert.equal(cc.pointInside(p), null);
});

test('kamera neiziet cauri lidmašīnai un pārsegumam', () => {
  // A fizelāža: x 29.4…67, z 23…27, y 1.5…5.5. Tēls dienvidos no tās, kamera aiz fizelāžas.
  const r1 = cc.clip({ x: 45, y: 1.6, z: 28 }, { x: 45, y: 3.5, z: 19 }, 0.25);
  assert.ok(r1.t < 1 && r1.hit.kind === 'aircraft', `trāpīts: ${r1.hit?.kind}`);
  // zem galerijas (x 61…71, y 4.5): kamera nedrīkst pacelties caur galerijas grīdu
  const r2 = cc.clip({ x: 67, y: 1.6, z: 30 }, { x: 67, y: 8, z: 36 }, 0.25);
  assert.ok(r2.t < 1, 'galerijas grīdai jāaptur kamera');
  // brīvā zālē – nekas netraucē
  const r3 = cc.clip({ x: 56, y: 1.6, z: 92 }, { x: 56, y: 3.5, z: 97 }, 0.25);
  assert.equal(r3.t, 1, `brīvā vietā trāpīts ${r3.hit?.kind}`);
});

test('tupus var paiet zem fizelāžas, stāvus – nē', () => {
  const x = 45;
  const z = 24;
  assert.equal(phys.blocked(x, z, 0, PLAYER.radius, PLAYER.height), true);
  assert.equal(phys.blocked(x, z, 0, PLAYER.radius, PLAYER.crouchHeight), false);
  assert.equal(phys.canStand({ x, z, feet: 0 }), false);
});

test('Atsprūst: no iesprūšanas vietas uz sasniedzamu drošu vietu', () => {
  const start = { x: H04.spawn.x, z: H04.spawn.z, feet: Y[H04.spawn.level] };
  const res = bfs(phys, start, null, { bounds: navBounds(H04), collect: true });
  assert.ok(res.nodes.x.length > 50000, `sasniedzamas ${res.nodes.x.length} vietas`);
  const cases = [
    { name: 'ekipējumā', ...(() => { const e = model.equipment.find((q) => q.level === 0 && q.h > 1.5); return { x: (e.rect.x0 + e.rect.x1) / 2, z: (e.rect.z0 + e.rect.z1) / 2, feet: 0 }; })() },
    { name: 'zem fizelāžas tupus', x: 25, z: 24, feet: 0 },
    { name: 'ārpus ēkas', x: -30, z: 50, feet: 0 },
    { name: '2. stāvā noliktavā 34', x: 72, z: 26.5, feet: Y[1] },
  ];
  for (const c of cases) {
    const s = findSafeSpot(phys, res.nodes, c, Y);
    assert.ok(s, `${c.name}: vieta nav atrasta`);
    assert.equal(phys.blocked(s.x, s.z, s.feet, 0.6), false, `${c.name}: vieta nav brīva`);
    assert.ok(Y.includes(s.feet), `${c.name}: nav uz grīdas (${s.feet})`);
    if (c.name.startsWith('2.')) assert.equal(s.feet, Y[1], 'jāpaliek tajā pašā stāvā');
  }
});

test('ceļš līdz sūknim iet pa kāpnēm (autopilotam)', () => {
  const t = H04.quest.steps[1].target;
  const res = bfs(phys, { x: H04.spawn.x, z: H04.spawn.z, feet: 0 },
    (x, z, f) => Math.abs(f - Y[t.level]) < 0.05 && Math.hypot(x - t.x, z - t.z) <= t.r - 0.5,
    { bounds: navBounds(H04), path: true });
  assert.ok(res.found);
  for (let i = 1; i < res.path.length; i++) {
    const a = res.path[i - 1];
    const b = res.path[i];
    assert.ok(Math.abs(a.x - b.x) + Math.abs(a.z - b.z) <= 0.26, 'ceļa punkti ir blakus');
  }
  assert.equal(res.path.at(-1).feet, Y[1]);
});
