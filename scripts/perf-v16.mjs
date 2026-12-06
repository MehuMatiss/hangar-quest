// v16 veiktspējas mērījums pārlūkā: viens un tas pats maršruts pirms un pēc optimizācijas.
//   1) kopskats pāri angāram no galerijas (kamera lēni griežas)
//   2) gājiens gar A (Bay 1) un 3) gar C (Bay 2) ar īstu W taustiņu (autopilots groza tikai kameru)
//   4) tuvošanās ēdnīcai (C1) ar vairākiem NPC
// Visu maršrutu iziet divreiz vienā lapā: 1. gājiens – pirmā ieiešana zonā (šeideru / tekstūru kompilācija),
// 2. gājiens – atkārtota. Izšķirtspēja 1280×760, DPR 1, Edge (ANGLE D3D11, GPU).
// Palaišana: node scripts/perf-v16.mjs <birka>   (serverim jāstrādā; PLAYTEST_URL=...)
import { chromium } from 'file:///C:/Users/bauma/OneDrive/Desktop/AircraftMechanic/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
const OUT = process.env.PLAYTEST_OUT || path.join(ROOT, '..', 'playtest-v16');
fs.mkdirSync(OUT, { recursive: true });
const BASE = process.env.PLAYTEST_URL || 'http://localhost:5173/';
const LABEL = process.argv[2] || 'run';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
page.setDefaultTimeout(120000);
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const H = (fn, arg) => page.evaluate(fn, arg);

const t0 = Date.now();
await page.goto(BASE + '?fresh=1&perf=' + Date.now());
await page.waitForFunction(() => window.hangar && window.hangar.layoutInfo, null, { timeout: 120000 });
const loadMs = Date.now() - t0;
await H(() => { document.getElementById('overlay')?.classList.add('hidden'); localStorage.clear(); });
await sleep(1500);

const gpu = await H(() => {
  const gl = window.hangar.renderer.getContext();
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
});

// mērītājs lapā: kadru intervāli (rAF), renderer.render() CPU laiks, zīmēšanas izsaukumi un trijstūri
await H(() => {
  const r = window.hangar.renderer;
  const P = window.__perf = { on: false, frames: [], renderMs: [], calls: [], tris: [], last: 0 };
  const orig = r.render.bind(r);
  r.render = (s, c) => {
    const a = performance.now();
    orig(s, c);
    if (P.on) { P.renderMs.push(performance.now() - a); P.calls.push(r.info.render.calls); P.tris.push(r.info.render.triangles); }
  };
  const loop = (ts) => {
    if (P.on && P.last) P.frames.push(ts - P.last);
    P.last = ts;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
});
const startMeasure = () => H(() => Object.assign(window.__perf, { on: true, frames: [], renderMs: [], calls: [], tris: [], last: 0 }));
const stopMeasure = () => H(() => { const P = window.__perf; P.on = false; return { frames: P.frames, renderMs: P.renderMs, calls: P.calls, tris: P.tris }; });

function stats(raw) {
  const f = [...raw.frames].sort((a, b) => a - b);
  const q = (arr, p) => (arr.length ? arr[Math.min(arr.length - 1, Math.floor(p * arr.length))] : 0);
  const sum = raw.frames.reduce((s, x) => s + x, 0);
  const rm = [...raw.renderMs].sort((a, b) => a - b);
  const avg = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
  return {
    frames: f.length,
    fps: +(f.length / (sum / 1000)).toFixed(1),
    frameMs: { avg: +(sum / f.length).toFixed(2), p50: +q(f, 0.5).toFixed(2), p95: +q(f, 0.95).toFixed(2), p99: +q(f, 0.99).toFixed(2), max: +f[f.length - 1].toFixed(1) },
    over33: f.filter((x) => x > 33.4).length,
    over50: f.filter((x) => x > 50).length,
    renderCpuMs: { avg: +avg(rm).toFixed(2), p95: +q(rm, 0.95).toFixed(2), max: +(rm[rm.length - 1] || 0).toFixed(1) },
    calls: { avg: Math.round(avg(raw.calls)), max: Math.max(...raw.calls) },
    tris: { avg: Math.round(avg(raw.tris)), max: Math.max(...raw.tris) },
  };
}

async function tp(x, z, lv = 0) { await H(([x, z, lv]) => window.hangar.teleport(x, z, lv), [x, z, lv]); await sleep(300); }

async function overview() {
  await tp(65.6, 55, 1);
  await H(() => window.hangar.setCamera(Math.PI / 2, -0.32, 7));
  await sleep(600);
  await startMeasure();
  for (let i = 0; i <= 50; i++) {
    await H((a) => window.hangar.setCamera(a, null, null), Math.PI / 2 - 0.7 + (1.4 * i) / 50);
    await sleep(100);
  }
  return stopMeasure();
}

async function walk(from, to, maxSecs = 25) {
  await tp(from[0], from[1], from[2]);
  const pth = await H(([x, z, lv]) => window.hangar.pathTo(x, z, lv, 1.0), to);
  if (!pth) return { error: `nav ceļa ${from} → ${to}` };
  await H((p) => window.hangar.startAutopilot(p), pth);
  await H(() => window.hangar.setCamera(null, -0.18, 4.5));
  await startMeasure();
  await page.keyboard.down('ShiftLeft');
  await page.keyboard.down('KeyW');
  const t = Date.now();
  while (Date.now() - t < maxSecs * 1000) {
    await sleep(200);
    const a = await H(() => window.hangar.autopilotState());
    if (a?.arrived) break;
  }
  await page.keyboard.up('KeyW');
  await page.keyboard.up('ShiftLeft');
  const raw = await stopMeasure();
  const p = await H(() => ({ x: window.hangar.player.x, z: window.hangar.player.z }));
  await H(() => window.hangar.stopAutopilot());
  raw.end = p;
  raw.secs = (Date.now() - t) / 1000;
  return raw;
}

const ROUTE = [
  ['kopskats', () => overview()],
  ['gar-A', () => walk([10, 45.5, 0], [60, 45.5, 0])],
  ['gar-C', () => walk([10, 76, 0], [60, 76, 0])],
  ['ednica-NPC', () => walk([66.2, 4, 1], [78.2, -15.5, 1])],
];

const out = { label: LABEL, gpu, loadMs, when: new Date().toISOString(), viewport: '1280x760@1', passes: [] };
for (let pass = 1; pass <= 2; pass++) {
  const res = {};
  for (const [name, fn] of ROUTE) {
    const raw = await fn();
    res[name] = raw.error ? raw : { ...stats(raw), secs: raw.secs, end: raw.end };
    console.log(`pass ${pass} ${name}:`, JSON.stringify(res[name]));
  }
  out.passes.push(res);
}
out.scene = await H(() => {
  const s = window.hangar.scene;
  let meshes = 0; let inst = 0; let transp = 0; let castShadow = 0;
  const mats = new Set(); const geos = new Set();
  s.traverse((o) => {
    if (!o.isMesh) return;
    meshes++;
    if (o.isInstancedMesh) inst++;
    if (o.castShadow) castShadow++;
    geos.add(o.geometry.uuid);
    for (const m of [].concat(o.material)) { mats.add(m.uuid); if (m.transparent) transp++; }
  });
  const r = window.hangar.renderer;
  return { meshes, instanced: inst, transparentMeshes: transp, castShadow, materials: mats.size, geometries: geos.size, shadowMap: r.shadowMap.enabled, programs: r.info.programs?.length, memory: { ...r.info.memory } };
});
out.errors = errors;
fs.writeFileSync(path.join(OUT, `perf-${LABEL}.json`), JSON.stringify(out, null, 2));
console.log(JSON.stringify(out.scene), 'gpu:', gpu, 'errors:', errors.length);
await browser.close();
