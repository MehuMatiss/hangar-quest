// v16: zīmēšanas izsaukumu sadalījums pa grupām (redzamie meši kameras skata piramīdā) dotajās vietās.
import { chromium } from 'file:///C:/Users/bauma/OneDrive/Desktop/AircraftMechanic/node_modules/playwright/index.mjs';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const H = (fn, arg) => page.evaluate(fn, arg);
await page.goto((process.env.PLAYTEST_URL || 'http://localhost:5173/') + '?fresh=1&' + (process.env.Q || ''));
await page.waitForFunction(() => window.hangar && window.hangar.layoutInfo, null, { timeout: 120000 });
await H(() => document.getElementById('overlay')?.classList.add('hidden'));
await sleep(1500);
for (const [name, x, z, lv, yaw, pitch, dist] of [['kopskats', 65.6, 55, 1, Math.PI / 2, 0.32, 7], ['ednica', 77.5, -13.5, 1, 0, 0.2, 4], ['gar-A', 30, 45.5, 0, -Math.PI / 2, 0.18, 4.5]]) {
  await H(([x, z, lv, yaw, pitch, dist]) => { const h = window.hangar; h.teleport(x, z, lv); h.setCamera(yaw, pitch, dist); }, [x, z, lv, yaw, pitch, dist]);
  await sleep(800);
  const r = await H(async () => {
    const THREE = await import('three');
    const h = window.hangar;
    const cam = h.cam.camera;
    cam.updateMatrixWorld();
    const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const groups = {};
    const isVisible = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
    h.scene.traverse((o) => {
      if (!o.isMesh || !isVisible(o)) return;
      if (o.frustumCulled && !fr.intersectsObject(o)) return;
      // grupa: augšējais priekštecis zem ainas / hangar-H04
      let top = o; while (top.parent && top.parent !== h.scene && top.parent.name !== 'hangar-H04') top = top.parent;
      let k = top.name || top.type;
      if (top.parent === h.scene && !top.name) k = o.material?.transparent ? 'scene(transp)' : 'scene-obj';
      if (/batch/.test(o.name)) k += ' [apvienots]';
      groups[k] = (groups[k] || 0) + 1;
    });
    h.renderer.render(h.scene, cam);
    return { calls: h.renderer.info.render.calls, groups: Object.entries(groups).sort((a, b) => b[1] - a[1]).slice(0, 14) };
  });
  console.log(name, 'calls', r.calls, JSON.stringify(r.groups));
}
// cik mešu ir katram tēlam
const hum = await H(() => { const h = window.hangar; let n = 0; let m = 0; h.hero.root.traverse((o) => { if (o.isMesh) n++; }); h.scene.children.forEach((c) => { if (c.type === 'Group' && c !== h.world.root) m++; }); return { heroMeshes: n, sceneGroups: m }; });
console.log(JSON.stringify(hum));
await browser.close();
