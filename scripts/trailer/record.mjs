// Hangar Quest – 26 s treileris no īstās spēles (Three.js aina, īsta spēles fizika un kamera spēles kadros).
// Kadri tiek renderēti ar virtuālo pulksteni (cine-init.js) – katrs kadrs tieši 1/30 s spēles laika (palēninājumā mazāk),
// neatkarīgi no tā, cik ātri pārlūks renderē. Skaņa sintezēta (score.js) ar sitieniem uz reāli izmērītajiem notikumiem.
//
// Palaišana (serverim jāstrādā: npm start → http://localhost:5173/):
//   node scripts/trailer/record.mjs                    – pilns treileris → ../trailer/hangar-quest-trailer.webm
//   node scripts/trailer/record.mjs --from 12 --to 16  – tikai priekšskatījuma kadri (bez video), ātrai pārbaudei
import { chromium } from 'file:///C:/Users/bauma/OneDrive/Desktop/AircraftMechanic/node_modules/playwright/index.mjs';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
const OUT = process.env.TRAILER_OUT || path.resolve(HERE, '../../../trailer');
const FFMPEG = process.env.FFMPEG || 'C:/Users/bauma/AppData/Local/ms-playwright/ffmpeg-1013/ffmpeg-win64.exe';
const BASE = process.env.PLAYTEST_URL || 'http://localhost:5173/';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? +process.argv[i + 1] : d; };
const FPS = 30;
const DUR = 26;
const FROM = arg('--from', 0);
const TO = arg('--to', DUR);
const PREVIEW = process.argv.includes('--from') || process.argv.includes('--to');
const W = PREVIEW ? 1280 : 1920;
const HGT = PREVIEW ? 720 : 1080;
fs.mkdirSync(path.join(OUT, 'review'), { recursive: true });

const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: W, height: HGT }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
page.setDefaultTimeout(300000);
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.message)));
await page.addInitScript({ path: path.join(HERE, 'cine-init.js') });
await page.goto(`${BASE}?&lang=en&trailer=${Date.now()}`);
await page.waitForFunction(() => window.hangar && window.hangar.layoutInfo, null, { timeout: 180000 });
await page.waitForTimeout(2000);
await page.evaluate(() => { document.getElementById('overlay')?.classList.add('hidden'); window.__hookRender(); window.__tl.start(); });
await page.addScriptTag({ path: path.join(HERE, 'overlay.js') });
if (PREVIEW) await page.addStyleTag({ content: '.tr-bar{height:92px} #tr-one{font-size:70px} #tr-fish{font-size:34px;bottom:130px} #tr-title .t{font-size:100px}' });

const H = (fn, a) => page.evaluate(fn, a);
/** Spēles laiks uz priekšu: n kadri pa ms. */
const step = (n = 1, ms = 1000 / FPS) => H(([n, ms]) => { for (let i = 0; i < n; i++) window.__tl.step(ms); }, [n, ms]);
const keys = new Set();
const down = async (k) => { if (!keys.has(k)) { keys.add(k); await page.keyboard.down(k); } };
const up = async (k) => { if (keys.has(k)) { keys.delete(k); await page.keyboard.up(k); } };
const releaseAll = async () => { for (const k of [...keys]) await up(k); };
const cine = (c) => H((c) => { window.__cineCam = c; }, c);
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const ease = (x) => x * x * (3 - 2 * x);
const easeOut = (x) => 1 - (1 - x) * (1 - x);

const ev = { kicks: [] };
const player = () => H(() => { const p = window.hangar.player; return { x: p.x, z: p.z, feet: p.feet, vy: p.vy, grounded: p.grounded, yaw: p.yaw }; });

// ------------------------------------------------------------------------------------------------ kadri (shots)
// Katram: [t0, t1), setup() pirms pirmā kadra (nefilmēti iestatīšanas kadri), frame(T) pirms katra kadra → atgriež spēles soli (ms).
const SHOTS = [
  {
    name: 'vārti', t0: 0, t1: 2.0,
    async setup() {
      await H(() => { const h = window.hangar; h.teleport(30, 60, 0); h.layout.hangarDoor.openSeconds = 2.5; h.setDoor(false); });
      await step(30);
    },
    async frame(T) {
      if (T >= 0.2) await H(() => window.hangar.setDoor(true));
      const k = T / 2.0;
      await cine({ pos: lerp3([-37, 0.9, 22.3], [-27.5, 1.25, 23.6], easeOut(k)), look: lerp3([10, 4.0, 25], [10, 4.6, 25], k), fov: lerp(40, 37, k) });
    },
  },
  {
    name: 'zem spārna', t0: 2.0, t1: 4.0,
    async setup() {},
    async frame(T) {
      const k = (T - 2.0) / 2.0;
      await cine({ pos: lerp3([33.2, 0.75, 3.6], [39.2, 1.05, 8.6], k), look: lerp3([42.5, 4.6, 20], [46, 3.9, 24], k), fov: 68, roll: lerp(0.05, -0.02, k) });
    },
  },
  {
    name: 'zābaks', t0: 4.0, t1: 5.3,
    async setup() {
      await releaseAll();
      await H(() => { const h = window.hangar; const it = h.lifters.byId.get('RJ-1'); it.x = 58.5; it.z = 103.7; it.angle = Math.PI / 2; it.vel = 0; h.movables.sync(it); h.teleport(58.5, 102.4, 0); });
      await step(4);
      await H(() => window.hangar.mountLifter('RJ-1'));
      await H(() => { const h = window.hangar; h.cam.firstPerson = false; h.cam.yaw = h.player.yaw; h.cam.pitch = 0.13; h.cam.distance = 4.6; });
      await step(40);
      await down('KeyW');
      for (let t = 4.0; t < 10.0; t += 0.55) ev.kicks.push(+t.toFixed(3));
    },
    async frame() {
      await H(() => {
        const h = window.hangar; const p = h.player;
        const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), rx = -fz, rz = fx;
        let d = p.yaw - h.cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); h.cam.yaw += d * 0.12;
        window.__cineCam = { pos: [p.x + rx * 0.95 + fx * 0.35, 0.26, p.z + rz * 0.95 + fz * 0.35], look: [p.x - fx * 0.15, 0.3, p.z - fz * 0.15], fov: 42 };
      });
    },
  },
  {
    name: 'brauciens', t0: 5.3, t1: 10.0,
    async setup() { await cine(null); },
    async frame(T) {
      const s = await H(() => {
        const h = window.hangar; const p = h.player;
        let d = p.yaw - h.cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); h.cam.yaw += d * 0.11;
        return { x: p.x, z: p.z };
      });
      // pēc plauktiem – pagrieziens pa labi ap C degunu
      if (s.x < 26.5 && !this.turnAt) { this.turnAt = T; await down('KeyD'); }
      if (this.turnAt && T - this.turnAt > 1.1) await up('KeyD');
    },
  },
  {
    name: 'mezanīns', t0: 10.0, t1: 12.0,
    async setup() { await releaseAll(); await H(() => window.hangar.dismountLifter()); },
    async frame(T) {
      const k = (T - 10.0) / 2.0;
      await cine({ pos: lerp3([54.6, 6.7, 55.5], [56.2, 6.3, 62.5], ease(k)), look: lerp3([64, 4.5, 73], [64.5, 4.9, 80], ease(k)), fov: 54 });
    },
  },
  {
    name: 'lēciens', t0: 12.0, t1: 16.0,
    async setup() {
      await releaseAll();
      await cine(null);
      await H(() => {
        const h = window.hangar;
        h.teleport(27.74, 14.8, 0);
        Object.assign(h.player, { x: 27.74, z: 14.8, feet: 2.9, vy: 0, grounded: true, crouch: false });
        h.cam.firstPerson = false; h.setCamera(Math.PI * 1.5, 0.12, 5.4); // profils: kamera rietumos, D – skrien uz priekšu (+z)
      });
      await step(12);
      this.phase = 'run';
      this.lf = 0;
    },
    async frame(T) {
      const lf = this.lf++;
      const p = await player();
      if (lf === 0) { await down('ShiftLeft'); await down('KeyD'); }
      if (lf === 4) { await down('Space'); ev.jump = T; }
      if (lf === 6) await up('Space');
      let dt = 1000 / FPS;
      if (this.phase === 'run' && lf > 6 && !p.grounded) this.phase = 'air';
      if (this.phase === 'air' && p.vy < 1.2) { this.phase = 'slow'; ev.apex = T; }
      if (this.phase === 'slow') {
        dt *= 0.3;
        if (p.feet < 1.6) await down('KeyC'); // „varoņa piezemēšanās” – spēles tupšanās
        if (p.grounded) { this.phase = 'landed'; ev.land = T; await up('KeyD'); await up('ShiftLeft'); }
      }
      if (this.phase === 'landed') {
        const a = T - ev.land;
        if (a > 0.75) await up('KeyC');
        const amp = a < 0.45 ? 0.22 * Math.pow(1 - a / 0.45, 2) : 0;
        const r = (s) => Math.sin(T * 91.7 + s * 13.1) * Math.cos(T * 57.3 + s * 7.7);
        await cine(amp ? { shake: [r(1) * amp, r(2) * amp, r(3) * amp, r(4) * amp * 0.12] } : null);
      }
      // kamera lēnām pieiet tuvāk lēciena laikā
      await H((k) => { const h = window.hangar; h.cam.distance = 5.4 - 1.2 * k; }, Math.min(1, lf / 60));
      return dt;
    },
  },
  {
    name: 'zivs', t0: 16.0, t1: 21.0,
    async setup() {
      await releaseAll();
      await cine(null);
      await H(async () => { window.__THREE = await import('three'); });
      await H(() => {
        const h = window.hangar;
        h.teleport(7.75, -10.2, 1);
        const fishes = h.scene.getObjectByName('aquarium-fish');
        // akvārija zivis ir apvienotas statiskajā ģeometrijā (batch) – treilerim tās „saspiež” punktā un aizstāj ar tādām pašām,
        // bet kustīgām zivīm (tā pati recepte kā render/propsV20.js aquarium())
        const T3 = window.__THREE;
        const cols = [0xff7f27, 0xffd400, 0xe74c3c, 0x3498db, 0xff7f27, 0xf1c40f];
        const colSet = new Set(cols);
        fishes.updateMatrixWorld(true);
        const centers = fishes.children.map((g) => g.getWorldPosition(new T3.Vector3()));
        const v = new T3.Vector3();
        let collapsed = 0;
        h.scene.traverse((o) => {
          if (!o.isMesh || !o.material?.color || !colSet.has(o.material.color.getHex())) return;
          const pos = o.geometry?.attributes?.position;
          if (!pos) return;
          o.updateMatrixWorld();
          const inv = o.matrixWorld.clone().invert();
          let changed = false;
          for (let i = 0; i < pos.count; i++) {
            v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
            for (const c of centers) {
              if (Math.abs(v.x - c.x) < 0.11 && Math.abs(v.y - c.y) < 0.045 && Math.abs(v.z - c.z) < 0.03) {
                const l = c.clone().applyMatrix4(inv); pos.setXYZ(i, l.x, l.y, l.z); changed = true; collapsed++; break;
              }
            }
          }
          if (changed) pos.needsUpdate = true;
        });
        const mk = (col, r = 0.035) => {
          const g = new T3.Group();
          const body = new T3.Mesh(new T3.SphereGeometry(r, 10, 8), new T3.MeshLambertMaterial({ color: col, emissive: new T3.Color(col).multiplyScalar(0.2) }));
          body.scale.set(1.6, 1, 0.6); g.add(body);
          const tail = new T3.Mesh(new T3.ConeGeometry(r * 0.72, r * 1.43, 4), new T3.MeshLambertMaterial({ color: col }));
          tail.rotation.z = Math.PI / 2; tail.position.x = -r * 2; g.add(tail);
          const eye = new T3.Mesh(new T3.SphereGeometry(r * 0.16, 6, 4), new T3.MeshLambertMaterial({ color: 0x111111 }));
          eye.position.set(r * 1.05, r * 0.25, r * 0.42); g.add(eye);
          return g;
        };
        const live = fishes.children.slice(0, 6).map((g, i) => { const f = mk(cols[i]); f.position.copy(g.position); f.rotation.y = g.rotation.y; fishes.add(f); return f; });
        const f0 = live[0];
        const pel = new T3.Mesh(new T3.SphereGeometry(0.011, 8, 6), new T3.MeshLambertMaterial({ color: 0x6b3f1d }));
        fishes.add(pel);
        const bubbles = [0, 1, 2].map(() => { const m = new T3.Mesh(new T3.SphereGeometry(0.006, 6, 4), new T3.MeshLambertMaterial({ color: 0xe8f6ff, transparent: true, opacity: 0.7 })); m.visible = false; fishes.add(m); return m; });
        window.__aq = { fishes, live, hero: f0, pel, bubbles, collapsed, home: live.map((f) => f.position.clone()) };
      });
      await step(6);
    },
    async frame(T) {
      const P = 18.35; // ēšanas brīdis
      ev.plop = P;
      await H(([T, P]) => {
        const A = window.__aq;
        const t = T - 16;
        // fona zivis lēni peld savās vietās
        A.live.slice(1, 6).forEach((f, i) => {
          const h = [[0.36, 0.62, -0.17], [-0.64, 1.12, -0.17], [0.62, 0.86, -0.12], [-0.72, 0.7, -0.17], [0.22, 1.22, -0.2]][i];
          f.position.set(h[0] + Math.sin(t * 0.35 + i * 1.7) * 0.12, h[1] + Math.sin(t * 0.8 + i) * 0.015, h[2]);
          f.rotation.y = Math.PI * (0.5 - 0.5 * Math.tanh(Math.cos(t * 0.35 + i * 1.7) * 6));
          f.children[1].rotation.y = Math.sin(t * 9 + i) * 0.35;
        });
        // granula grimst
        const px = 0.06, pz = 0.07;
        const py = 1.22 - 0.085 * Math.min(t, P - 16);
        A.pel.visible = T < P;
        A.pel.position.set(px + Math.sin(t * 2.1) * 0.006, py, pz);
        // varonis: pieslīd, gaida zem granulas, strauji paceļas un apēd, tad stāv un skatās
        const hero = A.hero;
        let hx, hy, hz = pz, ry = 0;
        const gulpStart = P - 0.22;
        if (T < gulpStart) {
          const k = Math.min(1, t / 1.9);
          const e = k * k * (3 - 2 * k);
          hx = -0.42 + (px - 0.1 - -0.42) * e;
          hy = 0.955 + 0.012 * Math.sin(t * 1.3);
          ry = 0;
        } else if (T < P) {
          const k = (T - gulpStart) / 0.22;
          hx = px - 0.1 + 0.04 * k;
          hy = 0.955 + (py - 0.955) * k * k;
        } else {
          const a = T - P;
          hx = px - 0.06;
          hy = py - 0.02 * Math.min(1, a / 0.6);
          ry = -0.75 * Math.min(1, Math.max(0, a - 0.35) / 0.5); // pagriežas pret kameru
        }
        hero.position.set(hx, hy + 0.003 * Math.sin(t * 3), hz);
        hero.rotation.y = ry;
        hero.children[1].rotation.y = Math.sin(t * (T < P && T > gulpStart ? 30 : 7)) * 0.4;
        // burbuļi pēc ēšanas
        A.bubbles.forEach((b, i) => {
          const a = T - P - i * 0.07;
          b.visible = a > 0 && a < 1.2;
          if (b.visible) b.position.set(px - 0.03 + i * 0.012, py + 0.02 + a * 0.22, pz + 0.01 * i);
        });
      }, [T, P]);
      const k = (T - 16) / 5;
      const base = [7.75, 4.5, -12.95];
      const look = [base[0] - 0.01, base[1] + 1.02, base[2] + 0.07];
      await cine({ pos: [base[0] + lerp(0.06, 0.03, k), base[1] + 1.03, base[2] + lerp(0.74, 0.64, k)], look, fov: 27 });
    },
  },
  {
    name: 'titrs', t0: 21.0, t1: 26.0,
    async setup() { await H(() => { const h = window.hangar; h.teleport(30, 60, 0); h.layout.hangarDoor.openSeconds = 8; }); await step(4); },
    async frame(T) {
      const k = Math.max(0, (T - 21.5) / 4.5);
      await cine({ pos: lerp3([7.5, 16.5, 101], [10.5, 14.2, 95.5], easeOut(k)), look: lerp3([40, 2, 50], [40, 2.6, 52], k), fov: 52 });
      if (T > 24.6) await H(() => window.hangar.setDoor(false));
    },
  },
];

// ------------------------------------------------------------------------------------------------ ierakstīšana
// Playwright ffmpeg būvējumam nav stdin (pipe) protokola – kadrus raksta vienā .mjpeg failā (JPEG pēc kārtas), image2pipe to nolasa
const videoPath = path.join(OUT, 'video-only.webm');
const mjpegPath = path.join(OUT, 'frames.mjpeg');
const ff = PREVIEW ? null : fs.openSync(mjpegPath, 'w');
const write = async (buf) => { fs.writeSync(ff, buf); };
const run = (args) => new Promise((res, rej) => { const p = spawn(FFMPEG, args, { stdio: 'inherit' }); p.on('close', (c) => (c === 0 ? res() : rej(new Error('ffmpeg ' + c)))); });

const frames = Math.round(DUR * FPS);
const t0 = Date.now();
let cur = null;
for (let i = 0; i < frames; i++) {
  const T = i / FPS;
  if (T < FROM - 1e-6 || T >= TO - 1e-6) continue;
  const shot = SHOTS.find((s) => T >= s.t0 - 1e-6 && T < s.t1 - 1e-6);
  if (shot !== cur) { cur = shot; await shot.setup(); console.log(`[${T.toFixed(2)}] ${shot.name}`); }
  const dt = (await shot.frame(T)) ?? 1000 / FPS;
  await step(1, dt);
  await H(([T, ev]) => window.__ov(T, ev), [T, ev]);
  const jpg = await page.screenshot({ type: 'jpeg', quality: 93 });
  if (ff) await write(jpg);
  if (i % 15 === 0 || PREVIEW && i % 5 === 0) fs.writeFileSync(path.join(OUT, 'review', `f${String(i).padStart(3, '0')}-${T.toFixed(2)}.jpg`), jpg);
  if (i % 60 === 0) console.log(`  kadrs ${i}/${frames}  ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
await releaseAll();
console.log('notikumi', JSON.stringify(ev));
if (errors.length) console.log('lapas kļūdas:', errors.slice(0, 5));
fs.writeFileSync(path.join(OUT, 'events.json'), JSON.stringify(ev, null, 1));

if (!PREVIEW) {
  fs.closeSync(ff);
  console.log('video: VP9 kodēšana…');
  await run(['-y', '-hide_banner', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', mjpegPath,
    '-vf', 'format=yuv420p', '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '20', '-deadline', 'good', '-cpu-used', '4', '-row-mt', '1', '-g', '60', videoPath]);
  fs.unlinkSync(mjpegPath);
  // skaņa: tukšā lapā (bez virtuālā pulksteņa), reālā laikā ierakstīta webm/opus
  const ap = await ctx.newPage();
  await ap.goto('about:blank');
  await ap.addScriptTag({ path: path.join(HERE, 'score.js') });
  console.log('skaņa: renderē un ieraksta (~28 s)…');
  const a = await ap.evaluate((ev) => window.recordScore(ev), ev);
  console.log('skaņa', JSON.stringify({ trim: a.trim, click: a.click, peak: a.peak, secs: a.decodedSecs }));
  const audioPath = path.join(OUT, 'audio-only.webm');
  fs.writeFileSync(audioPath, Buffer.from(a.b64, 'base64'));
  const final = path.join(OUT, 'hangar-quest-trailer.webm');
  await run(['-y', '-hide_banner', '-loglevel', 'error', '-i', videoPath, '-ss', a.trim.toFixed(3), '-i', audioPath,
    '-map', '0:v:0', '-map', '1:a:0', '-c', 'copy', '-t', String(DUR), final]);
  console.log('GATAVS:', final);
}
await browser.close();
