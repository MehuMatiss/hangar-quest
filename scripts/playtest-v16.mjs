// v16 pārlūka izspēle: grīdas lūkas (pacelts vāks, apmale, šķērsošana kājām un ar ratiem), pilotu kabīnes (logu ailas,
// stikli, skats abos virzienos, ieeja no salona ar W), darbagaldi ar riteņiem (stumšana, sadursmes), atkritumu tvertnes,
// igauņu valoda (pārslēgšana kvesta laikā, saglabāšana pēc pārlādes) un kvestu izspēle līdz galam.
// Palaišana: node scripts/playtest-v16.mjs [sadaļas, piem. hatch,cockpit,bench,lang,quest]  (serverim jāstrādā)
import { chromium } from 'file:///C:/Users/bauma/OneDrive/Desktop/AircraftMechanic/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
const OUT = process.env.PLAYTEST_OUT || path.join(ROOT, '..', 'playtest-v16');
fs.mkdirSync(OUT, { recursive: true });
const BASE = process.env.PLAYTEST_URL || 'http://localhost:5173/';
const ONLY = (process.argv[2] || 'hatch,cockpit,bench,lang,quest').split(',');

const results = [];
const check = (name, ok, info = '') => { results.push({ name, ok: !!ok, info }); console.log(`${ok ? 'OK ' : 'FAIL'} ${name}${info ? ' – ' + info : ''}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 }, deviceScaleFactor: 1 });
let page;
const errors = [];
const H = (fn, arg) => page.evaluate(fn, arg);
const st = () => H(() => window.hangar.state());

async function open(query = '') {
  page = await ctx.newPage();
  page.setDefaultTimeout(120000);
  page.on('pageerror', (e) => errors.push(String(e.stack || e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(BASE + '?v16=' + Date.now() + query);
  await page.waitForFunction(() => window.hangar && window.hangar.layoutInfo, null, { timeout: 120000 });
  await sleep(1200);
  await H(() => document.getElementById('overlay')?.classList.add('hidden'));
}
async function hold(code, ms) { await page.keyboard.down(code); await sleep(ms); await page.keyboard.up(code); }
async function tp(x, z, lv = 0) { await H(([x, z, lv]) => window.hangar.teleport(x, z, lv), [x, z, lv]); await sleep(250); }
/** Novieto tēlu konkrētā augstumā (piem., salona grīda 2,9 m). */
async function place(x, z, feet) {
  await H(([x, z, feet]) => { const h = window.hangar; Object.assign(h.player, { x, z, feet, vy: 0, vx: 0, vz: 0, grounded: true }); h.cam.initialized = false; }, [x, z, feet]);
  await sleep(250);
}
async function view(yaw, pitch, dist, fp = false) {
  await H(([yaw, pitch, dist, fp]) => { const h = window.hangar; h.cam.firstPerson = fp; h.setCamera(yaw, pitch, dist); }, [yaw, pitch, dist, fp]);
  await sleep(500);
}
/** Kamera brīvi (tikai ekrānuzņēmumam – piem., „skatītājs uz platformas pie loga”); unfreeze() atjauno spēles kameru. */
async function freezeCam(p, t) {
  await H(([p, t]) => {
    const h = window.hangar;
    if (!h.cam._update) h.cam._update = h.cam.update;
    h.cam.update = () => {};
    h.cam.camera.position.set(...p);
    h.cam.camera.lookAt(...t);
  }, [p, t]);
  await sleep(400);
}
async function unfreeze() { await H(() => { const h = window.hangar; if (h.cam._update) { h.cam.update = h.cam._update; delete h.cam._update; } }); }
async function shot(name) { await sleep(250); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); }
async function waitFor(fn, arg, secs = 60, stepMs = 200) {
  for (let i = 0; i < (secs * 1000) / stepMs; i++) {
    if (await H(fn, arg)) return true;
    await sleep(stepMs);
  }
  return false;
}
async function setLang(code) {
  await page.click('#settingsBtn');
  await page.selectOption('#langSelect', code);
  await page.click('#settingsBtn');
  await sleep(200);
  const lang = await H(() => window.hangar.i18n.language);
  if (lang !== code) throw new Error(`valoda ${lang}, gaidīta ${code}`);
}
/** Iet pa BFS ceļu ar īstiem taustiņiem (autopilots groza tikai kameru). */
async function walkTo(x, z, lv = 0, r = 0.8, secs = 40) {
  const p = await H(([x, z, lv, r]) => window.hangar.pathTo(x, z, lv, r), [x, z, lv, r]);
  if (!p) return false;
  await H((p) => window.hangar.startAutopilot(p), p);
  await page.keyboard.down('KeyW');
  const ok = await waitFor(() => window.hangar.autopilotState()?.arrived, null, secs, 100);
  await page.keyboard.up('KeyW');
  await H(() => window.hangar.stopAutopilot());
  await sleep(200);
  return ok;
}

await open('&fresh=1');
await H(() => localStorage.clear());
await setLang('lv');

// =============================================================================================== 1. lūkas
if (ONLY.includes('hatch')) {
  const hatches = await H(() => window.hangar.layout.equipment.filter((e) => e.type === 'floorHatch').map((e) => ({ id: e.id, x: e.x, z: e.z, h: e.h, noCollide: !!e.noCollide })));
  check('lūkas: 2 (EP-BAY1, EP-BAY2), bez sadursmes', hatches.length === 2 && hatches.every((h) => h.noCollide), JSON.stringify(hatches));
  // ainā: vāka augša virs grīdas, slāņi atdalīti
  const geom = await H(() => {
    const out = {};
    window.hangar.scene.traverse((o) => {
      if (/^EP-BAY\d-lid$/.test(o.name)) {
        let top = -1; let low = 9;
        o.updateMatrixWorld(true);
        o.traverse((m) => {
          if (!m.isMesh || m.material.transparent) return;
          m.geometry.computeBoundingBox();
          const bb = m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld);
          top = Math.max(top, bb.max.y); low = Math.min(low, bb.min.y);
        });
        out[o.name] = { top: +top.toFixed(4), low: +low.toFixed(4) };
      }
    });
    return out;
  });
  check('lūkas: vāks pacelts virs zāles grīdas (0,006)', Object.values(geom).length === 2 && Object.values(geom).every((g) => g.low >= 0.0145 && g.top >= 0.022 && g.top <= 0.03), JSON.stringify(geom));
  for (const h of hatches) {
    // tuvplāns un skats no tālienes (mirgošana / saplūšana ar grīdu)
    await tp(h.x + 6, h.z + 4);
    await freezeCam([h.x + 1.1, 0.95, h.z + 0.9], [h.x, 0.0, h.z]);
    await shot(`lukas-${h.id}-tuvu`);
    await freezeCam([h.x + 0.9, 0.12, h.z + 0.35], [h.x - 0.3, 0.0, h.z]);
    await shot(`lukas-${h.id}-mala-zemu`);
    await unfreeze();
    await tp(h.x + 14, h.z + 2);
    await view(Math.atan2(14, 2), 0.2, 3.5);
    await shot(`lukas-${h.id}-talu`);
    // šķērsot kājām: no austrumiem uz rietumiem pāri lūkai ar W
    await tp(h.x + 2.5, h.z);
    await view(Math.PI / 2, -0.3, 4);
    const before = await st();
    await hold('KeyW', 1300);
    const after = await st();
    check(`lūka ${h.id}: spēlētājs šķērso (W 1,3 s)`, after.x < h.x - 0.8 && Math.abs(after.z - h.z) < 0.2 && Math.abs(after.feet) < 0.01, `x ${before.x.toFixed(2)} → ${after.x.toFixed(2)}, feet ${after.feet.toFixed(3)}`);
  }
  // rati (pārvietojams objekts) pāri lūkai: instrumentu ratiņi, novietoti 3,2 m austrumos no lūkas, stumj uz rietumiem
  for (const h of hatches) {
    const cart = await H(([hx, hz]) => {
      const M = window.hangar.movables;
      const it = M.items.filter((i) => i.level === 0 && !i.cfg.dock && (i.cfg.crew ?? 1) <= 1 && i.hw < 1 && i.hd < 1)
        .sort((a, b) => Math.hypot(a.x - hx, a.z - hz) - Math.hypot(b.x - hx, b.z - hz))[0];
      if (!it) return null;
      const from = { x: it.x, z: it.z, angle: it.angle };
      let best = null;
      for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
        M.restore({ [it.id]: { x: hx + 3.2, z: hz, a } });
        it.grips.forEach((g, gi) => {
          const d = M.pushDir(it, gi);
          if (!best || d.x < best.dx) best = { a, gi, dx: d.x, p: M.gripWorld(it, gi) };
        });
      }
      M.restore({ [it.id]: { x: hx + 3.2, z: hz, a: best.a } });
      return { id: it.id, type: it.type, from, ...best, at: { x: it.x, z: it.z } };
    }, [h.x, h.z]);
    if (!cart) { check(`lūka ${h.id}: rati`, false, 'nav ratu'); continue; }
    await tp(cart.p.x, cart.p.z);
    const g = await H(() => window.hangar.grabNearest());
    const a = await H(() => { const it = window.hangar.movables.held?.item; return it ? { x: it.x, z: it.z } : null; });
    await hold('KeyW', 4800);
    const b = await H(() => { const it = window.hangar.movables.held?.item; return it ? { x: it.x, z: it.z } : null; });
    await view(Math.PI / 2 + 0.6, 0.45, 4);
    await shot(`lukas-${h.id}-rati`);
    check(`lūka ${h.id}: rati (${cart.type}) pārbrauc pāri bez aizķeršanās`, g && a && b && b.x < h.x - 0.9 && Math.abs(b.z - h.z) < 0.3,
      `${JSON.stringify(g)} ratu centrs ${a?.x.toFixed(2)},${a?.z.toFixed(2)} → ${b?.x.toFixed(2)},${b?.z.toFixed(2)}`);
    await H(() => window.hangar.release());
    // atpakaļ sākuma vietā (lai neietekmē citas sadaļas)
    await H(([id, f]) => window.hangar.movables.restore({ [id]: { x: f.x, z: f.z, a: f.angle } }), [cart.id, cart.from]);
  }
}

// =============================================================================================== 2. kabīnes
if (ONLY.includes('cockpit')) {
  const ac = await H(() => window.hangar.model.aircraft.map((a) => {
    const ck = window.hangar.model.walkSlabs.find((s) => s.id === `cockpit-${a.id}`);
    return { id: a.id, heading: a.heading, nose: a.nose, ck: ck && { x: ck.x, z: ck.z } };
  }));
  check('kabīnes: grīda visām lidmašīnām', ac.every((a) => a.ck), JSON.stringify(ac.map((a) => a.id + ':' + !!a.ck)));
  const glass = await H(() => {
    const out = [];
    window.hangar.scene.traverse((o) => { if (/^cockpit-(windshield|sliding|fixed)-[LR]$/.test(o.name)) out.push({ n: o.name, tr: o.material.transparent, op: o.material.opacity }); });
    return out;
  });
  check('kabīnes: 6 caurspīdīgi stikli katrai lidmašīnai', glass.length === 18 && glass.every((g) => g.tr && g.op < 0.5), `${glass.length} stikli`);
  // logu ailas: stars no pilota acu augstuma uz loga centru – pirmais necaurspīdīgais šķērslis ir tālu aiz fizelāžas
  // (ailā nav apšuvuma); salīdzinājumam – stars uz apšuvumu starp logiem trāpa fizelāžai
  const rays = await H(async () => {
    const THREE = await import('three');
    const h = window.hangar;
    const out = [];
    for (const a of h.model.aircraft) {
      const T = h.layout.aircraftTypes[a.type] || h.layout.aircraftType;
      const g = h.world.aircraft.getObjectByName(`aircraft-${a.id}`);
      g.updateMatrixWorld(true);
      const eye = new THREE.Vector3(3.2, 4.5, 0).applyMatrix4(g.matrixWorld);
      const rAt = (u) => { const p = T.profile; for (let i = 1; i < p.length; i++) if (u <= p[i][1]) { const [r0, u0] = p[i - 1]; const [r1, u1] = p[i]; return r0 + ((r1 - r0) * (u - u0)) / (u1 - u0); } return 2; };
      const pt = (u, deg, side) => { const r = rAt(u); const al = (deg * Math.PI) / 180; return new THREE.Vector3(u, 3.5 + r * Math.cos(al), side * r * Math.sin(al)).applyMatrix4(g.matrixWorld); };
      const cast = (to) => {
        const dir = to.clone().sub(eye).normalize();
        const rc = new THREE.Raycaster(eye, dir, 0.05, 200);
        const hit = rc.intersectObject(h.scene, true).find((q) => q.object.visible && !q.object.material?.transparent && !(q.object.parent && q.object.parent.isGroup && q.object.parent === h.hero?.root));
        return { dist: hit ? +hit.distance.toFixed(2) : null, skin: +eye.distanceTo(to).toFixed(2) };
      };
      for (const side of [1, -1]) {
        out.push({ ac: a.id, side, win: 'windshield', ...cast(pt(1.4, 24, side)) });
        out.push({ ac: a.id, side, win: 'sliding', ...cast(pt(2.5, 58, side)) });
        out.push({ ac: a.id, side, win: 'fixed', ...cast(pt(3.38, 58, side)) });
        out.push({ ac: a.id, side, win: 'skin', ...cast(pt(3.0, 100, side)) });
      }
    }
    return out;
  });
  const winRays = rays.filter((r) => r.win !== 'skin');
  const skinRays = rays.filter((r) => r.win === 'skin');
  check('kabīnes: caur visām 18 logu ailām stars iziet ārā (no iekšpuses redz angāru)', winRays.every((r) => r.dist == null || r.dist > r.skin + 0.3),
    winRays.filter((r) => !(r.dist == null || r.dist > r.skin + 0.3)).map((r) => `${r.ac}${r.side}${r.win}:${r.dist}/${r.skin}`).join(' ') || `${winRays.length} stari`);
  check('kabīnes: kontrole – stars uz apšuvumu starp logiem trāpa fizelāžai', skinRays.every((r) => r.dist != null && r.dist <= r.skin + 0.1), JSON.stringify(skinRays.map((r) => r.dist + '/' + r.skin)));
  for (const a of ac.filter((q) => q.id !== 'B')) {
    const zc = a.nose[1];
    // ieiet no salona (pie L1/R1 durvīm) pa durvju ailu kabīnē ar W, 1. personā
    await place(27.4, zc, 2.9);
    await view(Math.PI / 2, -0.05, 4, true);
    await hold('KeyW', 1600);
    const s = await st();
    check(`${a.id}: no salona kabīnē ar W`, s.x < 26.2 && s.x > 25.2 && Math.abs(s.feet - 2.9) < 0.05, `x ${s.x.toFixed(2)} z ${s.z.toFixed(2)} feet ${s.feet.toFixed(2)}`);
    await view(Math.PI / 2, 0.12, 4, true);
    await shot(`kabine-${a.id}-1-uz-prieksu`);
    await view(Math.PI / 2 + 0.95, 0.05, 4, true); // pa kreisi (kapteiņa puse, +z)
    await shot(`kabine-${a.id}-2-kreisais-logs`);
    await view(Math.PI / 2 - 0.95, 0.05, 4, true); // pa labi
    await shot(`kabine-${a.id}-3-labais-logs`);
    // atpakaļ uz salonu ar S
    await view(Math.PI / 2, -0.05, 4, true);
    await hold('KeyS', 1400);
    const back = await st();
    check(`${a.id}: atpakaļ uz salonu`, back.x > 26.6 && Math.abs(back.feet - 2.9) < 0.05, `x ${back.x.toFixed(2)}`);
    await view(Math.PI / 2, 0.06, 4, true);
    await shot(`kabine-${a.id}-4-no-salona-uz-durvim`);
    // panelis un krēsli (skats lejup no stāvvietas aiz krēsliem)
    await place(25.6, zc, 2.9);
    await view(Math.PI / 2, 0.55, 4, true);
    await shot(`kabine-${a.id}-0-panelis-kresli`);
    // no ārpuses: tēls kabīnē, skatītājs pie vējstikla (acu augstums 4,4 m – kā no platformas) un no zemes
    await place(25.8, zc, 2.9);
    await view(-Math.PI / 2, 0, 4, false);
    await freezeCam([20.6, 4.5, zc - 2.6], [24.6, 4.0, zc + 0.2]);
    await shot(`kabine-${a.id}-5-no-arpuses-vejstikls`);
    await freezeCam([24.9, 4.35, zc + 4.6], [25.0, 4.05, zc]);
    await shot(`kabine-${a.id}-6-no-arpuses-sanu-logi`);
    await unfreeze();
    await tp(18.5, zc - 3.2);
    await view(Math.atan2(-(24.5 - 18.5), -(zc - (zc - 3.2))) + Math.PI, -0.2, 4.5, false);
    await shot(`kabine-${a.id}-7-no-zemes`);
  }
  // B (pretējā virzienā) – skats no iekšpuses
  const B = ac.find((q) => q.id === 'B');
  if (B) {
    await place((B.ck.x[0] + B.ck.x[1]) / 2 + 0.35, B.nose[1], 2.9);
    await view(-Math.PI / 2, 0.12, 4, true);
    await shot('kabine-B-1-uz-prieksu');
  }
  await view(0, 0.3, 5, false);
}

// =============================================================================================== 3. darbagaldi, tvertnes
/** Pagriež objektu tā, lai kāda roktura stumšanas virziens būtu (dx, dz); atgriež roktura indeksu. */
async function orient(id, x, z, dx, dz) {
  return H(([id, x, z, dx, dz]) => {
    const M = window.hangar.movables;
    const it = M.byId.get(id);
    let best = null;
    for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      M.restore({ [id]: { x, z, a } });
      it.grips.forEach((g, gi) => { const d = M.pushDir(it, gi); const s = d.x * dx + d.z * dz; if (!best || s > best.s) best = { a, gi, s }; });
    }
    M.restore({ [id]: { x, z, a: best.a } });
    return { ...best, grip: M.gripWorld(it, best.gi), pose: { x: it.x, z: it.z, a: it.angle } };
  }, [id, x, z, dx, dz]);
}
const heldPose = () => H(() => { const it = window.hangar.movables.held?.item; return it ? { id: it.id, x: it.x, z: it.z, a: it.angle, hw: it.hw, hd: it.hd } : null; });
if (ONLY.includes('bench')) {
  const benches = await H(() => window.hangar.movables.items.filter((i) => i.type === 'workbench').map((i) => ({ id: i.id, x: +i.x.toFixed(2), z: +i.z.toFixed(2), level: i.level })));
  const wheels = await H(() => {
    const out = {};
    for (const [id, g] of window.hangar.world.movables) { let n = 0; g.traverse((o) => { if (o.name === 'caster-wheel') n++; n += (o.userData.names || []).filter((q) => q === 'caster-wheel').length; }); if (n) out[id] = n; }
    return out;
  });
  const newOnes = ['WB-A2', 'WB-C2', 'WB-B2', 'WB-E2'];
  check('darbagaldi: 4 jauni darba zonās (pārvietojami)', newOnes.every((id) => benches.some((b) => b.id === id)), benches.map((b) => b.id).join(', '));
  check('darbagaldi: visiem redzami 4 riteņi', benches.every((b) => wheels[b.id] === 4), JSON.stringify(wheels));
  // tuvplāns ar riteņiem
  for (const id of ['WB-A2', 'WB-B2']) {
    const b = benches.find((q) => q.id === id);
    await tp(b.x + 4, b.z + 4);
    await freezeCam([b.x + 1.6, 0.75, b.z + 1.7], [b.x, 0.35, b.z]);
    await shot(`darbagalds-${id}-riteni`);
    await unfreeze();
  }
  // stumšana: WB-A2 satver un stumj (E + W) – pārvietojas
  const o1 = await orient('WB-A2', 15.5, 32.6, 0, 1);
  await tp(o1.grip.x, o1.grip.z);
  const g1 = await H(() => window.hangar.grabNearest());
  const p0 = await heldPose();
  await hold('KeyW', 1500);
  const p1 = await heldPose();
  check('darbagalds WB-A2: satver (E) un stumj (W)', g1?.id === 'WB-A2' && p1 && Math.hypot(p1.x - p0.x, p1.z - p0.z) > 0.6, `${JSON.stringify(p0)} → ${JSON.stringify(p1)}`);
  await H(() => window.hangar.release());
  // sadursme ar citu objektu: WB-A2 stumj uz austrumiem pret durvju platformu MP-A1
  const mp = await H(() => { const p = window.hangar.movables.byId.get('MP-A1'); return { x: p.x, z: p.z, hw: p.hw, hd: p.hd, a: p.angle }; });
  const o2 = await orient('WB-A2', 21.0, mp.z, 1, 0);
  await tp(o2.grip.x, o2.grip.z);
  await H(() => window.hangar.grabNearest());
  await page.keyboard.down('KeyW');
  await sleep(9000);
  const flashTxt = await H(() => document.getElementById('flash').textContent);
  await page.keyboard.up('KeyW');
  const p2 = await heldPose();
  const overlap2 = await H(() => { const M = window.hangar.movables; const a = M.held.item; return M.collides(a, a); });
  // kas aptur: tā pati poza 5 cm tālāk stumšanas virzienā
  const why2 = await H(() => { const M = window.hangar.movables; const a = M.held.item; return M.collides(a, { x: a.x + 0.05, z: a.z, angle: a.angle }); });
  const ext2 = await H(() => { const M = window.hangar.movables; const a = M.held.item; const o = M.obb(a); const c = Math.abs(Math.cos(o.angle)); const sn = Math.abs(Math.sin(o.angle)); return { bx1: a.x + o.hw * c + o.hd * sn }; });
  const mpRect = await H(() => { const e = window.hangar.movables.byId.get('MP-A1').entry; return { x0: e.x0, x1: e.x1 }; });
  await view(Math.PI / 2 + 0.8, 0.5, 5);
  await shot('darbagalds-sadursme-platforma');
  await H(() => window.hangar.release());
  const mpAfter = await H(() => { const p = window.hangar.movables.byId.get('MP-A1'); return { x: p.x, z: p.z }; });
  check('darbagalds: apstājas pie durvju platformas (nav cauri, platforma nekustas)', p2 && ext2.bx1 <= mpRect.x0 + 0.01 && ext2.bx1 > mpRect.x0 - 0.8 && !overlap2 && mpAfter.x === mp.x && mpAfter.z === mp.z,
    `galda priekša x ${ext2.bx1.toFixed(2)}, platformas mala x ${mpRect.x0.toFixed(2)}, aptur: ${why2}, ziņa "${flashTxt}"`);
  // sadursme ar lidmašīnu: WB-C2 lēni (Shift) uz dienvidiem pret C priekšējo šasiju (galds ir zemāks par fizelāžas
  // apakšu 1,5 m – zem fizelāžas tas pabrauc, bet šasija to aptur)
  const o3 = await orient('WB-C2', 27.6, 81.2, 0, 1);
  await tp(o3.grip.x, o3.grip.z);
  await H(() => window.hangar.grabNearest());
  const dentsBefore = (await st()).defects.length;
  await page.keyboard.down('ShiftLeft'); await page.keyboard.down('KeyW');
  await sleep(14000);
  await page.keyboard.up('KeyW'); await page.keyboard.up('ShiftLeft');
  const p3 = await heldPose();
  const why3 = await H(() => { const M = window.hangar.movables; const a = M.held.item; return M.collides(a, { x: a.x, z: a.z + 0.05, angle: a.angle }); });
  const ext3 = await H(() => { const M = window.hangar.movables; const a = M.held.item; const o = M.obb(a); return { bz1: a.z + o.hw * Math.abs(Math.sin(o.angle)) + o.hd * Math.abs(Math.cos(o.angle)) }; });
  const gear = await H(() => { const b = window.hangar.model.solids.find((q) => q.aircraft === 'C' && q.part === 'noseGear'); return { z0: b.z0, x0: b.x0, x1: b.x1 }; });
  const dentsAfter = (await st()).defects.length;
  await view(Math.PI + 0.7, 0.35, 4.5);
  await shot('darbagalds-sadursme-lidmasina');
  await H(() => window.hangar.release());
  check('darbagalds: lēni (Shift) pie C priekšējās šasijas apstājas, nav iespieduma', p3 && ext3.bz1 <= gear.z0 + 0.01 && ext3.bz1 > gear.z0 - 0.8 && dentsAfter === dentsBefore,
    `galda priekša z ${ext3.bz1.toFixed(2)}, šasija z ${gear.z0.toFixed(2)}, aptur: ${why3}, defekti ${dentsBefore}→${dentsAfter}`);
  // atpakaļ sākuma vietās
  await H(() => window.hangar.movables.restore({ 'WB-A2': { x: 15.5, z: 32.6, a: 0 }, 'WB-C2': { x: 15.5, z: 78.2, a: 0 } }));
  await H(() => { const h = window.hangar; for (const id of ['WB-A2', 'WB-C2']) { const it = h.movables.byId.get(id); const g = h.world.movables.get(id); g.position.set(it.x, it.y, it.z); g.rotation.y = it.angle; } });

  // tvertnes
  const bins = await H(() => window.hangar.layout.equipment.filter((e) => e.type === 'wasteBin').map((e) => ({ id: e.id, v: e.variant, x: e.x, z: e.z, rot: e.rot })));
  const red = bins.filter((b) => b.v === 'hazardous');
  const green = bins.filter((b) => b.v === 'general');
  check('tvertnes: sarkanās un zaļās vairākās vietās', red.length >= 4 && green.length >= 4, `${red.length} sarkanas, ${green.length} zaļas: ${bins.map((b) => b.id).join(', ')}`);
  const labels = await H(() => { const out = []; window.hangar.scene.traverse((o) => { if (/^waste-label-/.test(o.name)) out.push(o.userData.text); }); return out; });
  check('tvertnes: uzraksti angliski uz modeļiem', labels.filter((t) => t === 'Hazardous waste').length === red.length * 2 && labels.filter((t) => t === 'General waste').length === green.length * 2, `${labels.length} uzraksti`);
  for (const b of [bins.find((q) => q.id === 'WASTE-A-H'), bins.find((q) => q.id === 'WASTE-B-H')]) {
    const a = (b.rot * Math.PI) / 180;
    const fx = Math.sin(a); const fz = Math.cos(a); // priekša (+z lokāli)
    await tp(b.x + fx * 6, b.z + fz * 6);
    await freezeCam([b.x + fx * 2.4 + fz * 0.9, 1.45, b.z + fz * 2.4 - fx * 0.9], [b.x + (b.id.endsWith('-H') ? 0 : 0), 0.6, b.z]);
    await shot(`tvertnes-${b.id}`);
    await unfreeze();
  }
  // tvertne ir šķērslis: iet pret WASTE-B-H no dienvidiem
  const bh = bins.find((q) => q.id === 'WASTE-B-H');
  await tp(bh.x, bh.z + 2.2);
  await view(0, 0.3, 4);
  await hold('KeyW', 1400);
  const sb = await st();
  check('tvertne: spēlētājs neiziet cauri', sb.z > bh.z + 0.3 + 0.3 - 0.02, `z ${sb.z.toFixed(2)} (tvertnes priekša ${(bh.z + 0.37).toFixed(2)})`);
}

// =============================================================================================== 4. valodas
const LOC = Object.fromEntries(['lv', 'en', 'et'].map((c) => [c, JSON.parse(fs.readFileSync(path.join(ROOT, 'locales', `${c}.json`), 'utf8'))]));
/** Pārbauda, ka redzamā saskarne ir dotajā valodā (kvesta panelis, palīdzība, iestatījumi, uzvedne, statuss). */
async function uiIn(code, tag) {
  const L = LOC[code];
  const u = await H(() => ({
    quest: document.getElementById('quest').innerText, help: document.getElementById('help').textContent, settingsBtn: document.getElementById('settingsBtn').textContent,
    unstuck: document.getElementById('unstuck').textContent, status: document.getElementById('status').textContent, lang: document.documentElement.lang, title: document.title,
    prompt: window.hangar.prompt(), missing: window.hangar.state().missingKeys, q: window.hangar.runner.active?.id ?? null, step: window.hangar.runner.step?.id ?? null,
  }));
  const qTitle = u.q ? L[`quest.${u.q}.title`] : L['ui.jobs.title'];
  const ok = u.lang === L['meta.htmlLang'] && u.help === L['ui.help'] && u.unstuck === L['ui.unstuck'] && u.settingsBtn.includes(L['ui.settings']) && u.quest.includes(qTitle) && u.title === L['ui.title'] && u.missing.length === 0;
  check(`${tag}: saskarne ${code}`, ok, `kvests ${u.q}/${u.step} „${qTitle}”, uzvedne „${u.prompt}”, statuss „${u.status.slice(0, 40)}…”${u.missing.length ? ' TRŪKST ' + u.missing.join(',') : ''}`);
  return u;
}
if (ONLY.includes('lang')) {
  const opts = await H(() => [...document.querySelectorAll('#langSelect option')].map((o) => `${o.value}:${o.textContent}`));
  check('valodu izvēlnē: Latviešu, English, Eesti', opts.join('|') === 'lv:Latviešu|en:English|et:Eesti', opts.join(' | '));
  await setLang('et');
  await tp(50, 104);
  await view(0, 0.25, 5);
  await sleep(400);
  await uiIn('et', 'et sākumā');
  await shot('valoda-et-sakums');
  await page.click('#settingsBtn');
  await sleep(300);
  await shot('valoda-et-iestatijumi');
  await page.click('#settingsBtn');
  // saglabāšana pēc pārlādes (tā pati pārlūka krātuve)
  await page.reload();
  await page.waitForFunction(() => window.hangar && window.hangar.layoutInfo, null, { timeout: 120000 });
  await sleep(1200);
  const after = await H(() => ({ lang: window.hangar.i18n.language, sel: document.getElementById('langSelect').value, stored: localStorage.getItem('h04.lang'), intro: document.querySelector('#overlay h1').textContent, html: document.documentElement.lang }));
  check('valoda saglabājas pēc lapas pārlādes (et)', after.lang === 'et' && after.sel === 'et' && after.stored === 'et' && after.html === 'et' && after.intro === LOC.et['ui.overlay.title'], JSON.stringify(after));
  await shot('valoda-et-pec-parlades');
  await H(() => document.getElementById('overlay')?.classList.add('hidden'));
  // tvertņu uzraksti paliek angliski arī igauņu valodā
  const lab = await H(() => { const out = new Set(); window.hangar.scene.traverse((o) => { if (/^waste-label-/.test(o.name)) out.add(o.userData.text); }); return [...out]; });
  check('tvertnes: uzraksti angliski arī „Eesti” valodā', lab.sort().join('|') === 'General waste|Hazardous waste', lab.join('|'));
  const b = await H(() => window.hangar.layout.equipment.find((e) => e.id === 'WASTE-A-H'));
  await tp(b.x - 6, b.z);
  await freezeCam([b.x - 2.4, 1.45, b.z + 0.9], [b.x, 0.6, b.z - 0.6]);
  await shot('valoda-et-tvertnes-angliski');
  await unfreeze();
}

// =============================================================================================== 5. kvesti līdz galam + valodu maiņa kvestu laikā
async function key(code, ms = 110) { await page.keyboard.down(code); await sleep(ms); await page.keyboard.up(code); await sleep(160); }
async function face(x, z, dist = 5, pitch = 0.25) { await H(([x, z, d, p]) => { const s = window.hangar.player; window.hangar.setCamera(Math.atan2(-(x - s.x), -(z - s.z)), p, d); }, [x, z, dist, pitch]); await sleep(150); }
async function npc(id) { return H((id) => { const n = window.hangar.npcs.byId(id); return { x: n.x, z: n.z, feet: n.feet, mode: n.mode }; }, id); }
async function talk(id) { const n = await npc(id); await tp(n.x - 1.3, n.z, n.feet > 3 ? 1 : 0); await face(n.x, n.z); await key('KeyE'); }
async function runDialog(picks = [], log = []) {
  for (let i = 0; i < 40; i++) {
    const d = await H(() => window.hangar.state().dialog);
    if (!d) return log;
    if (d.line) log.push(d.line.text);
    if (d.choosing) await key(`Digit${picks.shift() ?? 1}`);
    else await key('KeyE');
  }
  return log;
}
/** Runā ar tēlu, līdz kvests pāriet uz soli `next` (vai pabeigts); atgriež true, ja izdevās. */
async function talkUntil(id, waitStep, next, picks = []) {
  await waitFor((w) => window.hangar.runner.step?.id === w, waitStep, 30, 250);
  for (let k = 0; k < 3; k++) {
    await talk(id);
    await runDialog([...picks]);
    const ok = await waitFor((n) => (n ? window.hangar.runner.step?.id === n : !window.hangar.runner.active), next, 4, 200);
    if (ok) return true;
  }
  console.log('  talkUntil neizdevās:', id, waitStep, '→', next, JSON.stringify(await H(() => ({ step: window.hangar.runner.step?.id, prompt: window.hangar.prompt() }))));
  return false;
}
/** Pārslēdz visas trīs valodas aktīva kvesta laikā; kvesta stāvoklis nemainās. */
async function cycleLangs(tag) {
  const before = await H(() => ({ q: window.hangar.runner.active?.id ?? null, i: window.hangar.runner.active?.index ?? -1, c: window.hangar.runner.completed.length }));
  for (const code of ['et', 'en', 'lv', 'et']) {
    await setLang(code);
    await sleep(250);
    await uiIn(code, `${tag} → ${code}`);
  }
  const after = await H(() => ({ q: window.hangar.runner.active?.id ?? null, i: window.hangar.runner.active?.index ?? -1, c: window.hangar.runner.completed.length }));
  check(`${tag}: kvesta stāvoklis pēc valodu maiņas nemainīgs`, JSON.stringify(before) === JSON.stringify(after), JSON.stringify(after));
}
if (ONLY.includes('quest')) {
  await H(() => localStorage.removeItem('h04.save.v1'));
  await page.close();
  await open('&fresh=1');
  await setLang('et');
  let s = await st();
  check('kvests: sākas Pete kvests', s.quest === 'intro-pete', s.quest);
  await cycleLangs('Pete kvests (1. solis)');
  // Pete – dialogs igauniski; valodas maiņa atvērta dialoga laikā
  await talk('pete');
  const d1 = await H(() => window.hangar.state().dialog);
  const t1 = await H(() => document.getElementById('dialog').innerText);
  await shot('kvests-et-pete-dialogs');
  await setLang('en');
  const t2 = await H(() => document.getElementById('dialog').innerText);
  await setLang('et');
  check('dialogs: igauniski un pārslēdzas uzreiz (et → en → et)', t1.includes(LOC.et[d1.line.key]) && t2.includes(LOC.en[d1.line.key]), `„${t1.split('\n')[1]}” / „${t2.split('\n')[1]}”`);
  await runDialog([2, 1]);
  s = await st();
  check('Pete: solis „drēbes”', s.step === 'clothes', s.step);
  let tg = await H(() => window.hangar.runner.target());
  await tp(tg.x, tg.z, 1); await face(83.7, 38.5);
  const pr = await H(() => window.hangar.prompt());
  check('uzvedne igauniski', pr === LOC.et['quest.intro-pete.clothes.prompt'], pr);
  await key('KeyE');
  tg = await H(() => window.hangar.runner.target());
  await tp(tg.x, tg.z, 1); await face(84, 16.6);
  await page.keyboard.down('KeyE');
  await waitFor(() => window.hangar.runner.step?.id !== 'change', null, 12, 200);
  await page.keyboard.up('KeyE'); await sleep(300);
  await talk('pete');
  await runDialog([1, 1]);
  s = await st();
  check('Pete kvests pabeigts → Toolstore', s.completed.includes('intro-pete') && s.quest === 'intro-toolstore', `${s.quest}`);
  await cycleLangs('Toolstore kvests');
  // Toolstore
  await tp(69.8, 48.9); await face(71, 48.9);
  await key('KeyE'); await sleep(900);
  for (let i = 0; i < 240 && (await H(() => window.hangar.runner.step?.id)) === 'tour'; i++) {
    const t = await npc('tony');
    const pl = await st();
    if (Math.hypot(pl.x - t.x, pl.z - t.z) > 2.5 && t.mode === 'idle') { await tp(t.x - 1.6, t.z + 0.3); await face(t.x, t.z, 4); }
    if (i === 6) await shot('kvests-et-tony');
    await sleep(500);
  }
  await tp(69.6, 48.9); await face(71, 48.9);
  await sleep(7000);
  await key('KeyE'); await sleep(900);
  s = await st();
  check('Toolstore kvests pabeigts → Danny', s.completed.includes('intro-toolstore') && s.quest === 'intro-danny', s.quest);
  // Danny
  await tp(46.8, -15.3); await face(46.8, -18.6, 5);
  await sleep(600);
  await runDialog([1, 1]);
  await cycleLangs('Danny kvests (stumšana)');
  await waitFor(() => window.hangar.movables.byId.get('MP-A2').crewHeld.size === 3, null, 90, 500);
  const g0 = await H(() => window.hangar.movables.gripWorld(window.hangar.movables.byId.get('MP-A2'), 0));
  await tp(g0.x, g0.z); await face(27.74, 30, 7, 0.35);
  await key('KeyE');
  await page.keyboard.down('KeyW');
  await waitFor(() => window.hangar.runner.step?.id !== 'push', null, 60, 200);
  await page.keyboard.up('KeyW');
  await waitFor(() => window.hangar.runner.step?.id === 'inspect', null, 20, 250);
  const plat = await H(() => { const p = window.hangar.movables.byId.get('MP-A2'); return { x: p.x, z: p.z, hd: p.hd }; });
  await tp(plat.x + 0.6, plat.z - plat.hd - 0.6);
  await H(() => window.hangar.setCamera(Math.PI, 0.3, 5));
  await page.keyboard.down('KeyW');
  await waitFor(() => window.hangar.player.feet > 2.8, null, 6, 100);
  await sleep(600);
  await page.keyboard.up('KeyW');
  const rep = await waitFor(() => window.hangar.runner.step?.id === 'report', null, 20, 200);
  check('Danny: uzkāpj uz platformas un apskata bojājumu', rep, await H(() => window.hangar.runner.step?.id));
  await tp(21, 13);
  check('Danny: ziņo par bojājumu', await talkUntil('danny', 'report', 'fetchSam', [1, 1]));
  check('Sam: sāk sekot', await talkUntil('sam', 'fetchSam', 'escort', []));
  const pathToBase = await H(() => { const h = window.hangar; const p = h.movables.byId.get('MP-A2'); const b = { x: p.x, z: p.z - p.hd - 1.4 }; return h.pathTo(b.x, b.z, 0, 0.6); });
  for (const p of (pathToBase || []).filter((_, k) => k % 4 === 0).concat(pathToBase ? [pathToBase[pathToBase.length - 1]] : [])) { await tp(p.x, p.z); await sleep(330); }
  await waitFor(() => window.hangar.runner.step?.id !== 'escort', null, 30, 250);
  await waitFor(() => window.hangar.runner.step?.id === 'finish', null, 40, 250);
  await talkUntil('danny', 'finish', null, []);
  s = await st();
  check('Danny kvests pabeigts; visi ievadkvesti pabeigti', ['intro-pete', 'intro-toolstore', 'intro-danny'].every((q) => s.completed.includes(q)) && !s.quest, JSON.stringify(s.completed));
  // darbu saraksts → sūknis (igauniski), valodu maiņa sūkņa kvesta laikā
  await key('KeyJ');
  for (let i = 0; i < 3 && !(await H(() => window.hangar.state().dialog?.choosing)); i++) await key('KeyE');
  await shot('kvests-et-darbu-saraksts');
  await key('Digit1');
  await runDialog([]);
  s = await st();
  check('darbu saraksts: sūkņa darbs uzsākts', s.quest === 'pump', s.quest);
  await cycleLangs('Sūkņa kvests');
  const stepT = () => H(() => window.hangar.runner.target());
  for (const [stepId, holdMs] of [['pickup', 0], ['deliver', 0], ['connect', 2600]]) {
    const t = await stepT();
    await tp(t.x, t.z, t.level ?? 0);
    await sleep(300);
    if (stepId === 'deliver') { await setLang('en'); await sleep(200); }
    if (stepId === 'connect') { await setLang('lv'); await sleep(200); await face(t.x + 3, t.z, 4); await shot('kvests-lv-sukna-pieslegsana'); }
    if (holdMs) await hold('KeyE', holdMs); else await key('KeyE');
    await sleep(300);
  }
  s = await st();
  check('sūkņa darbs pabeigts (valoda mainīta soļu starpā)', s.completed.includes('pump'), JSON.stringify(s.completed));
  await setLang('et');
  await shot('kvests-et-pabeigts');
  await H(() => localStorage.removeItem('h04.save.v1'));
}

// =============================================================================================== rezultāts
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} OK; kļūdas konsolē: ${errors.length}`);
if (errors.length) console.log(errors.slice(0, 10).join('\n'));
fs.writeFileSync(path.join(OUT, `results-${ONLY.join('-')}.json`), JSON.stringify({ results, errors }, null, 2));
await browser.close();
