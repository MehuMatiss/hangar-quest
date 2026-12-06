// Angārs H04 – spēles ieejas punkts. Noklusējuma angārs = src/layout/h04Layout.js.
// Noklusējuma skats – trešās personas kamera (K pārslēdz uz pirmo personu).
import * as THREE from 'three';
import { H04 } from '../layout/h04Layout.js';
import { buildWorldModel, safetyTarget } from '../world/model.js';
import { Physics, PLAYER } from '../world/physics.js';
import { CameraCollider } from '../world/cameraCollision.js';
import { bfs, navBounds, findSafeSpot } from '../world/nav.js';
import { runAllChecks, formatReport } from '../world/validate.js';
import { buildWorld } from '../render/world.js';
import { createPump } from '../render/props.js';
import { mat, hashString } from '../render/common.js';
import { Humanoid } from '../render/character.js';
import { CameraRig, CAMERA } from './cameraRig.js';
import { Minimap } from './minimap.js';
import { TopView } from './topView.js';
import { loadI18n, applyDom } from '../i18n/i18n.js';
import { QuestRunner } from './questRunner.js';
import { QUESTS, DIALOGS, INTRO_CHAIN, JOBS, JOB_BOARD } from '../config/quests.js';
import { OUTFITS, QUEST_CHARACTERS } from '../config/characters.js';
import { PICK_HOLD } from '../render/propsV18.js';
import { DialogBox } from './dialog.js';
import { DefectList, defectFromImpact } from './defects.js';
import { createDefectLayer } from '../render/defects.js';
import { MovableSystem } from '../world/movables.js';
import { AccessSystem, emptyAccessProgress } from './access.js';
import { makeSave, writeSave, readSave, clearSave } from './save.js';
import { NpcSystem } from './npcs.js';
import { AmbientActors } from './ambient.js';
import { toWorld } from '../world/obb.js';
import { phraseList } from './npcBrain.js';
import { PalletLifterSystem } from '../world/palletLifters.js';
import { setScreenSites, updateAnimatedScreens, animatedScreenState, animatedScreenCanvas, ANIMATED_SCREENS } from '../render/propsV23.js';
import { CraneSystem } from '../world/cranes.js';
import { QuestPanel, questEntries } from './questPanel.js';
import { LiftDeckSystem } from '../world/liftDecks.js';
import { PlatformCrew, PLATFORM_DESKS } from './platformCrew.js';
import { SchoolVisit } from './schoolVisit.js';
import { MINIQUESTS, miniquestEntries } from '../config/miniquests.js';
import { Office13Scene } from './office13.js';
import { ReceptionBanter } from './sceneLogic.js';
import { RECEPTION } from '../config/scenes.js';
import { FinanceLaundryScene, QaTabletScene, MechRushScene, CanteenMeal } from './scenesV26.js';
import { AMBIENT_LOOKS } from '../config/characters.js';
import { MeetingRoomScene } from './meetingRoom.js';
import { RaceSystem } from './race.js';
import { RACE } from '../config/race.js';
// v28: ielāde / izvēlne / profili (viesis vai Google konts), iestatījumi, akvārija barošana, skaņa
import { runtime } from '../boot/runtime.js';
import { graphicsProfile } from '../boot/settings.js';
import { AquariumScene } from './aquarium.js';
import { setVolumeSource, tone } from './sound.js';

// --- Valoda: visi teksti no locales/<valoda>.json; izvēle saglabājas (localStorage 'h04.lang')
runtime.setProgress(0.4, 'texts');
const i18n = await loadI18n();
const t = (key, params) => i18n.t(key, params);
applyDom(i18n);

const layout = H04;
const Y = layout.levels.y;
const model = buildWorldModel(layout);
const physics = new Physics(model);
const camCollider = new CameraCollider(model);
const movables = new MovableSystem(physics, layout);
// v20: paletes pacēlāji (dakšas, kastes, braukšana) un tilta celtņi
const lifters = new PalletLifterSystem(movables, model);
const cranes = new CraneSystem(layout);
let moveEpoch = 0; // palielinās, kad objekts atlaists (NPC ceļu kešs)
let school = null; // v24: minikvests (izveido zemāk, kad gatavi tēli)
let race = null; // v27: The Rokla Grand Prix (izveido zemāk, kad gatavs dialogs)
let runner = null; // kvestu dzinējs (izveido zemāk, kad gatavi tēli un durvis)

// --- Saglabātais progress (kvests, inventārs, piekļuve, objektu pozas, spēlētāja vieta)
// v28: viesis – 'h04.save.v1' (kā līdz šim), Google konts – sava atslēga + mākonis (src/boot/profile.js, runtime.js)
const storage = runtime.saveStorage();
setVolumeSource(() => runtime.settings.volume());
const saved = storage ? readSave(storage, layout.version) : null;
const access = new AccessSystem(layout, saved?.access || emptyAccessProgress());
if (saved?.movables?.__cargo) lifters.restore(saved.movables.__cargo);
if (saved?.movables) movables.restore(saved.movables);
// v21: R2/L2 platformu paceļamie klāji un noņemamās galerijas margas (stāvoklis – saglabājumā)
const liftDecks = new LiftDeckSystem(movables);
if (saved?.movables?.__lifts) liftDecks.restore(saved.movables.__lifts);
const removableRails = new Map((model.removableRails || []).map((r) => [r.id, r]));
for (const [id, on] of Object.entries(saved?.movables?.__rails || {})) if (removableRails.has(id)) removableRails.get(id).entry.active = !!on;
if (saved?.movables?.__cranes) cranes.restore(saved.movables.__cranes);
const defects = new DefectList(saved?.defects || []);
let outfit = saved?.outfit || 'casual';

// --- Renderētājs un aina
// v28: grafikas iestatījums (high / balanced / low) – pikseļu blīvums uzreiz, antialias – pēc pārlādes
const gfx0 = graphicsProfile(runtime.settings.get().graphics, window.devicePixelRatio);
const renderer = new THREE.WebGLRenderer({ antialias: gfx0.antialias, preserveDrawingBuffer: true });
renderer.setPixelRatio(gfx0.pixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xa9c6e0);
scene.fog = new THREE.Fog(0xa9c6e0, 120, 420);
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f96, 2.2));
const sun = new THREE.DirectionalLight(0xffffff, 1.2);
sun.position.set(-60, 120, 40);
scene.add(sun);
scene.add(new THREE.AmbientLight(0xffffff, 0.35));

await runtime.step(0.5, 'world');
const world = buildWorld(model, scene, t);
await runtime.step(0.8, 'people');
function syncMovableMeshes() {
  for (const it of movables.items) {
    const g = world.movables.get(it.id);
    if (!g) continue;
    const tl = it.cfg.tilt;
    if (tl && it.tilt) {
      // v18: sasvēršana ap riteņu asi (lokāli y = axleY, v = axleV): pozīcija + Ry·(A − Rx·A), rotācija Ry·Rx
      const th = it.tilt;
      const ay = tl.axleY; const av = tl.axleV;
      const dy = ay - (ay * Math.cos(th) - av * Math.sin(th));
      const dz = av - (ay * Math.sin(th) + av * Math.cos(th));
      g.position.set(it.x + dz * Math.sin(it.angle), it.y + dy, it.z + dz * Math.cos(it.angle));
      g.rotation.set(th, it.angle, 0, 'YXZ');
    } else {
      g.position.set(it.x, it.y, it.z);
      g.rotation.set(0, it.angle, 0, 'YXZ');
    }
  }
  syncLifters();
}
/** v20: dakšu augstums un kastu pozas (nesot – uz dakšām). */
function syncLifters() {
  for (const it of lifters.lifters) {
    const g = world.movables.get(it.id);
    const forks = g?.userData.parts?.forks;
    if (forks) forks.position.y = it.cfg.lifter.lift * it.forkT;
  }
  for (const b of lifters.boxes.values()) {
    const m = world.cargo.get(b.id);
    if (!m) continue;
    const p = lifters.boxPose(b);
    m.position.set(p.x, p.y, p.z);
    m.rotation.set(0, p.angle, 0);
  }
}
function syncCranes(list = cranes.cranes) {
  for (const c of list) world.cranes.get(c.id)?.set(c);
}
/** v21: platformu klāju augstums (kāpnes, balsti, klājs) un margu redzamība pēc stāvokļa. */
function syncLiftMeshes(list = liftDecks.decks) {
  for (const d of list) world.movables.get(d.id)?.userData.setDeck?.(d.h);
}
function syncRails() {
  for (const [id, r] of removableRails) world.removableRails.get(id)?.set(r.entry.active);
}
syncLiftMeshes();
syncRails();
/** Noņem / uzliek margas posmu. Uzlikt nevar, ja posma vietā stāv spēlētājs. */
function toggleRail(id) {
  const r = removableRails.get(id);
  if (!r) return null;
  if (!r.entry.active) {
    const e = r.entry;
    const inside = st.x > e.x0 - PLAYER.radius && st.x < e.x1 + PLAYER.radius && st.z > e.z0 - PLAYER.radius && st.z < e.z1 + PLAYER.radius && st.feet < e.y1 && st.feet + PLAYER.height > e.y0;
    if (inside) { flash('msg.rail.blocked', null, 2.5); return false; }
  }
  r.entry.active = !r.entry.active;
  syncRails();
  moveEpoch++;
  reachCache = null;
  flash(r.entry.active ? 'msg.rail.restored' : 'msg.rail.removed', null, 2.5);
  saveNow();
  return r.entry.active;
}
/** Tuvākais noņemamās margas posms (≤ 1,6 m, tajā pašā augstumā – uz galerijas vai platformas joslas). */
function nearestRail() {
  let best = null;
  for (const [id, r] of removableRails) {
    const e = r.entry;
    if (st.feet < e.y0 - 0.7 || st.feet > e.y0 + 0.3) continue;
    const dx = Math.max(e.x0 - st.x, 0, st.x - e.x1);
    const dz = Math.max(e.z0 - st.z, 0, st.z - e.z1);
    const d = Math.hypot(dx, dz);
    if (d <= 1.6 && (!best || d < best.d)) best = { id, d };
  }
  return best?.id ?? null;
}
let platformCrew = null; // v22: R2/L2 pārvietošanas brigāde (izveido pēc tēliem)
function useLift(d, action = 'toggle') {
  // v22: kamēr brigāde pie platformas (gaida vai stumj), klāju nekustina – vispirms jāpabeidz pārvietošana
  if (platformCrew?.job?.item === d.item) { flash('msg.pcrew.liftLocked', null, 3); return null; }
  const a = liftDecks.command(d, action);
  flash(`msg.lift.${a}`, { id: d.id }, 2.5);
  return a;
}
/** v18: tvertņu sasvēršanās – turot un stumjot sasveras uz riteņiem, atlaižot atgriežas stāvus (atspere ar slāpēšanu). */
let heldMovedT = 0;
function updateTilts(dt) {
  let any = false;
  for (const it of movables.items) {
    const tl = it.cfg.tilt;
    if (!tl) continue;
    const held = movables.held?.item === it;
    const target = held ? -tl.angle * (heldMovedT > 0 ? 1 : 0.75) : 0;
    it.tilt = it.tilt || 0;
    it.tiltV = it.tiltV || 0;
    if (!held && Math.abs(it.tilt) < 1e-4 && Math.abs(it.tiltV) < 1e-4) { if (it.tilt) { it.tilt = 0; any = true; } continue; }
    const k = held ? 40 : 70;
    const c = held ? 12 : 7;
    it.tiltV += ((target - it.tilt) * k - it.tiltV * c) * dt;
    it.tilt += it.tiltV * dt;
    if (!held && it.tilt > 0.03) { it.tilt = 0.03; it.tiltV = -Math.abs(it.tiltV) * 0.3; } // priekšējās kājas atsitas pret grīdu
    any = true;
  }
  heldMovedT -= dt;
  if (any) syncMovableMeshes();
}
syncMovableMeshes();
syncCranes();

// v18: „Employee of the Year” portreti – katru NPC (tas pats Humanoid modelis un izskats kā spēlē) vienreiz uzzīmē tekstūrā
function paintPortraits() {
  const looks = new Map(QUEST_CHARACTERS.map((c) => [c.id, c.look]));
  const ps = new THREE.Scene();
  ps.add(new THREE.HemisphereLight(0xffffff, 0x6b5a4a, 2.4));
  const key = new THREE.DirectionalLight(0xffffff, 1.4);
  key.position.set(1.5, 3, 3);
  ps.add(key);
  const pc = new THREE.PerspectiveCamera(26, 0.78, 0.1, 20);
  for (const slot of world.portraitSlots) {
    const look = looks.get(slot.userData.portrait.npc);
    if (!look) continue;
    const h = new Humanoid(look);
    const sc = look.scale || 1;
    ps.background = new THREE.Color(0x2b4a6f);
    ps.add(h.root);
    pc.position.set(0.25 * sc, 1.62 * sc, 1.45 * sc);
    pc.lookAt(0, 1.5 * sc, 0);
    const rt = new THREE.WebGLRenderTarget(256, 328);
    rt.texture.colorSpace = THREE.SRGBColorSpace;
    renderer.setRenderTarget(rt);
    renderer.render(ps, pc);
    renderer.setRenderTarget(null);
    ps.remove(h.root);
    slot.material = new THREE.MeshBasicMaterial({ map: rt.texture });
    slot.userData.painted = true;
  }
}
paintPortraits();
const cam = new CameraRig(renderer.domElement, camCollider);
const camera = cam.camera;

// --- Spēlētājs
const params = new URLSearchParams(location.search);
const spawn = { ...layout.spawn };
if (saved?.player && !params.get('pos') && params.get('fresh') !== '1') {
  Object.assign(spawn, { x: saved.player.x, z: saved.player.z, level: saved.player.feet > Y[1] - 0.6 ? 1 : 0, yawDeg: (saved.player.yaw * 180) / Math.PI });
}
if (params.get('pos')) {
  const [x, z, lv] = params.get('pos').split(',').map(Number);
  Object.assign(spawn, { x, z, level: lv || 0 });
}
const st = {
  x: spawn.x, z: spawn.z, feet: Y[spawn.level], vy: 0, grounded: true,
  vx: 0, vz: 0, crouch: false, height: PLAYER.height,
  yaw: ((spawn.yawDeg || 0) * Math.PI) / 180, // tēla skata virziens: uz priekšu = (−sin, −cos)
};
st.feet = physics.floorAt(st.x, st.z, st.feet);
cam.yaw = st.yaw; // kamera aiz muguras
if (params.get('fp') === '1') cam.firstPerson = true;

const hero = new Humanoid(OUTFITS[outfit] || OUTFITS.casual);
scene.add(hero.root);

const overlay = document.getElementById('overlay');
// Klikšķis paslēpj ievadu un mēģina fiksēt peli. Ja fiksēšana nav pieejama, kameru var grozīt, velkot ar peli.
overlay.addEventListener('click', () => {
  overlay.classList.add('hidden');
  cam.lock();
});
renderer.domElement.addEventListener('mousedown', (ev) => {
  if (!cam.isLocked) { cam.lock(); return; }
  if (ev.button === 0) clickAim();
});
// v21: klikšķis (fiksēta pele – ekrāna centrs) uz noņemamās margas posma vai platformas vadības pults
const aimRay = new THREE.Raycaster();
function clickAim(ndc = { x: 0, y: 0 }) {
  if (dialog.isOpen() || movables.held) return null;
  aimRay.setFromCamera(ndc, camera);
  aimRay.far = 40;
  const targets = [];
  for (const [, r] of world.removableRails) targets.push(r.hit); // neredzama trāpījuma kaste (marga vai ķēde)
  for (const d of liftDecks.decks) { const c = world.movables.get(d.id)?.userData.controller; if (c) targets.push(c); }
  const hit = aimRay.intersectObjects(targets, true)[0];
  if (!hit) return null;
  let o = hit.object;
  while (o && !o.userData.removableRail && o.name !== 'lift-controller' && !String(o.name).endsWith('-chain')) o = o.parent;
  if (!o) return null;
  const p = hit.point;
  // sasniedzamība: ≤ 4 m no tēla
  if (Math.hypot(p.x - st.x, p.z - st.z) > 4 || Math.abs(p.y - (st.feet + 1)) > 2.5) { flash('msg.click.far', null, 2); return 'far'; }
  if (o.name === 'lift-controller') {
    const d = liftDecks.decks.find((q) => world.movables.get(q.id)?.userData.controller === o);
    if (d && Math.abs(st.feet - (d.item.y + d.h)) < 0.45) { useLift(d); return d.id; }
    flash('msg.lift.boardFirst', null, 2.5);
    return 'far';
  }
  const id = o.userData.removableRail || String(o.name).replace(/-chain$/, '');
  toggleRail(id);
  return id;
}
let wasLocked = false;
document.addEventListener('pointerlockchange', () => {
  if (cam.isLocked) wasLocked = true;
  else if (wasLocked && !questPanel.isOpen()) overlay.classList.remove('hidden');
});

const keys = new Set();
let ePressed = false;
let jumpPressed = false;
let gPressed = false; // v20: uzkāpt / nokāpt no paletes pacēlāja
let fPressed = false; // v20: pacelt / nolaist dakšas
window.addEventListener('keydown', (ev) => {
  if (document.body.classList.contains('menu')) return; // v28: sākuma izvēlne – taustiņi pieder tai
  // iestatījumu izvēlnē taustiņi pieder izvēlnei (bultiņas maina valodu), nevis spēlei
  if (ev.target instanceof HTMLSelectElement) {
    if (ev.code === 'Escape') closeSettings();
    return;
  }
  if (ev.code === 'Escape' && !settingsEl.classList.contains('hidden')) closeSettings();
  if (ev.code === 'Space' || ev.code.startsWith('Arrow')) ev.preventDefault();
  // dialoga laikā dialogam pieder tikai 1–9 (izvēle) un E / Space / Enter (tālāk); v19: WASD, Shift, C un pele paliek
  // spēlei – sarunas laikā var staigāt un grozīt kameru (aizejot ārpus sarunas attāluma, dialogs aizveras – tick()).
  if (dialog.isOpen()) {
    if (ev.repeat && /^(Digit|Numpad)[1-9]$|^(KeyE|Space|Enter)$/.test(ev.code)) return;
    if (!ev.repeat && dialog.key(ev.code)) return;
  }
  // v20: kvestu panelis – kamēr atvērts, taustiņi pieder panelim (Q / Esc aizver un atdod vadību spēlei)
  if (questPanel.isOpen()) {
    if ((ev.code === 'KeyQ' || ev.code === 'Escape') && !ev.repeat) { ev.preventDefault(); closeQuestPanel(true); }
    return;
  }
  if (ev.code === 'KeyQ' && !ev.repeat) { openQuestPanel(); return; }
  if (ev.code === 'KeyG' && !ev.repeat) gPressed = true;
  if (ev.code === 'KeyF' && !ev.repeat) fPressed = true;
  if (ev.code === 'KeyJ' && !ev.repeat) openJobs();
  if (ev.repeat && ev.code !== 'KeyE') return;
  keys.add(ev.code);
  if (ev.code === 'KeyE' && !ev.repeat) ePressed = true;
  if (ev.code === 'Space') jumpPressed = true;
  if (ev.code === 'KeyV') toggleDoor();
  if (ev.code === 'KeyM') mapboxEl.classList.toggle('hidden');
  if (ev.code === 'KeyN') setMapTarget(!mapTargetEl.checked);
  if (ev.code === 'KeyR') { if (race?.active) raceRespawn(); else unstuck(); }
  if (ev.code === 'KeyX' && race?.active) race.quit(); // v27: iziet no sacīkstēm
  if (ev.code === 'KeyK') {
    cam.firstPerson = !cam.firstPerson;
    flash(cam.firstPerson ? 'msg.camera.firstPerson' : 'msg.camera.thirdPerson', null, 2);
  }
  if (ev.code === 'KeyH') helpEl.classList.toggle('hidden');
  if (ev.code === 'KeyT') topView.toggle();
  if (ev.code === 'F2') {
    ev.preventDefault();
    runChecks();
  }
});
window.addEventListener('keyup', (ev) => keys.delete(ev.code));
window.addEventListener('blur', () => keys.clear());

// --- Angāra vārti
let doorT = 0;
let doorTarget = 0;
function toggleDoor() {
  doorTarget = doorTarget > 0.5 ? 0 : 1;
  flash(doorTarget ? 'msg.door.opening' : 'msg.door.closing');
}

// --- HUD
const questEl = document.getElementById('quest');
const promptEl = document.getElementById('prompt');
const statusEl = document.getElementById('status');
const flashEl = document.getElementById('flash');
const holdEl = document.getElementById('holdbar');
const holdFill = holdEl.firstElementChild;
const mapboxEl = document.getElementById('mapbox');
const mapTargetEl = document.getElementById('mapTarget');
const unstuckEl = document.getElementById('unstuck');
const helpEl = document.getElementById('help');
const reportEl = document.getElementById('report');
const raceBigEl = document.getElementById('raceBig');
const settingsEl = document.getElementById('settings');
const langSelectEl = document.getElementById('langSelect');

// Īsa ziņa ekrāna augšā. Glabā atslēgu (nevis tekstu), lai, mainot valodu, ziņa uzreiz pārtulkojas.
let flashTimer = 0;
let flashMsg = null;
function flash(key, params = null, secs = 3.5) {
  flashMsg = { key, params };
  flashEl.textContent = t(key, params);
  flashEl.classList.remove('hidden');
  flashTimer = secs;
}

// --- Inventārs: sūknis rokās, darba drēbes
const inventory = { pump: false, clothes: false, hand: null, placed: {}, ...(saved?.inventory || {}) };
if (!inventory.placed || typeof inventory.placed !== 'object') inventory.placed = {};
const carried = createPump();
// savas materiālu kopijas: tēla caurspīdīgums nedrīkst skart kešotos materiālus, ko lieto visa pasaule
carried.traverse((o) => { if (o.material) o.material = o.material.clone(); });
carried.scale.setScalar(0.55);
carried.position.set(0, -0.3, 0.05);
carried.rotation.y = Math.PI / 2;
carried.visible = !!inventory.pump;
hero.handAnchor.add(carried);

// --- v18: paņemamie priekšmeti (pistoles ASG33, trauciņi) – tā pati inventāra / rokas sistēma kā sūknim:
// inventory.hand – kas rokās (id), inventory.placed – kur nolikti (ja ne sākuma vietā). E – paņemt / nolikt.
const PICK_REACH = 1.25;
const pickDefs = new Map((layout.pickables || []).map((p) => [p.id, p]));
const pickPos = new Map(); // id → { x, y, z, rot, level, lying }
for (const p of pickDefs.values()) pickPos.set(p.id, { x: p.x, y: p.y, z: p.z, rot: p.rot || 0, level: p.level, lying: false });
for (const [id, q] of Object.entries(inventory.placed)) if (pickPos.has(id)) pickPos.set(id, { ...pickPos.get(id), ...q });
if (inventory.hand && !pickDefs.has(inventory.hand)) inventory.hand = null;
function placePickMesh(id) {
  const m = world.pickables.get(id);
  const q = pickPos.get(id);
  if (!m || !q) return;
  if (m.parent !== world.root.getObjectByName('pickables')) world.root.getObjectByName('pickables').add(m);
  m.position.set(q.x, Y[q.level] + q.y, q.z);
  m.rotation.set(q.lying ? Math.PI / 2 : 0, (q.rot * Math.PI) / 180, 0);
}
function holdPickMesh(id) {
  const m = world.pickables.get(id);
  const def = pickDefs.get(id);
  const h = PICK_HOLD[def.kind] || PICK_HOLD.dripTray;
  hero.handAnchor.add(m);
  m.position.set(...h.pos);
  m.rotation.set(...h.rot);
}
for (const id of pickDefs.keys()) { if (id === inventory.hand) holdPickMesh(id); else placePickMesh(id); }
/** Tuvākais priekšmets, ko var paņemt (tajā pašā stāvā, rokas stiepienā). */
function nearestPickable() {
  let best = null;
  for (const [id, q] of pickPos) {
    if (id === inventory.hand || Math.abs(st.feet - Y[q.level]) > 0.6) continue;
    const d = Math.hypot(q.x - st.x, q.z - st.z);
    if (d <= PICK_REACH && (!best || d < best.d)) best = { id, d };
  }
  return best;
}
/** Brīva vieta statīvā tam pašam veidam (kāda priekšmeta sākuma vieta, kurā nekas nestāv) rokas stiepienā. */
function freeSlotNear(kind) {
  let best = null;
  for (const p of pickDefs.values()) {
    if (p.kind !== kind || Math.abs(st.feet - Y[p.level]) > 0.6) continue;
    const taken = [...pickPos].some(([id, q]) => id !== inventory.hand && Math.hypot(q.x - p.x, q.z - p.z) < 0.05 && Math.abs(q.y - p.y) < 0.05);
    if (taken) continue;
    const d = Math.hypot(p.x - st.x, p.z - st.z);
    if (d <= PICK_REACH && (!best || d < best.d)) best = { p, d };
  }
  return best?.p ?? null;
}
function pickUp(id) {
  inventory.hand = id;
  delete inventory.placed[id];
  holdPickMesh(id);
  flash('msg.pick.taken', { item: t(`item.${pickDefs.get(id).kind}`) }, 2.5);
  renderQuest();
  saveNow();
}
function putDown() {
  const id = inventory.hand;
  const def = pickDefs.get(id);
  const slot = freeSlotNear(def.kind);
  let q;
  if (slot) q = { x: slot.x, y: slot.y, z: slot.z, rot: slot.rot || 0, level: slot.level, lying: false };
  else {
    // uz grīdas 0,6 m priekšā tēlam (ja tur brīvs), citādi – pie kājām
    const fx = -Math.sin(st.yaw); const fz = -Math.cos(st.yaw);
    let x = st.x + fx * 0.6; let z = st.z + fz * 0.6;
    if (physics.blocked(x, z, st.feet, 0.15, 0.3)) { x = st.x + fx * 0.25; z = st.z + fz * 0.25; }
    const level = st.feet > Y[1] - 0.6 ? 1 : 0;
    const floorY = physics.floorAt(x, z, st.feet + 0.1) - Y[level];
    q = { x: +x.toFixed(3), y: +(floorY + (def.kind === 'greaseGun' ? 0.05 : 0.002)).toFixed(3), z: +z.toFixed(3), rot: (st.yaw * 180) / Math.PI, level, lying: def.kind === 'greaseGun' };
  }
  pickPos.set(id, q);
  const home = pickDefs.get(id);
  const atHome = Math.hypot(q.x - home.x, q.z - home.z) < 0.05 && Math.abs(q.y - home.y) < 0.05;
  if (atHome) delete inventory.placed[id]; else inventory.placed[id] = q;
  inventory.hand = null;
  placePickMesh(id);
  flash(slot ? 'msg.pick.returned' : 'msg.pick.dropped', { item: t(`item.${def.kind}`) }, 2.5);
  renderQuest();
  saveNow();
}

// --- v18: atveramie vārtiņi (E pie vārtiņiem); aizvērti – šķērslis
const gateStates = (model.gates || []).map((g) => ({ g, t: 0, target: 0 }));
function nearestGate() {
  let best = null;
  for (const s of gateStates) {
    if (Math.abs(st.feet - s.g.y0) > 0.6) continue;
    const d = Math.hypot(s.g.x - st.x, s.g.z - st.z);
    if (d <= 1.7 && (!best || d < best.d)) best = { s, d };
  }
  return best?.s ?? null;
}
function toggleGate(s) {
  s.target = s.target > 0.5 ? 0 : 1;
  flash(s.target ? 'msg.gate.opening' : 'msg.gate.closing', null, 2);
}
function updateGates(dt) {
  for (const s of gateStates) {
    const e = s.g.entry;
    // neaizveras, ja kāds stāv ailā
    const inWay = s.target === 0 && st.x + PLAYER.radius > e.x0 - 0.1 && st.x - PLAYER.radius < e.x1 + 0.1 && st.z + PLAYER.radius > e.z0 - 0.1 && st.z - PLAYER.radius < e.z1 + 0.1 && Math.abs(st.feet - s.g.y0) < 0.6;
    // aizverot – ja kāds stāv ailā, vērtne apstājas (neatveras pati no sevis)
    const target = s.target === 0 && inWay && s.t > 0 ? s.t : s.target;
    const old = s.t;
    s.t = target > s.t ? Math.min(1, s.t + dt * 1.1) : Math.max(0, s.t - dt * 1.1);
    const wasActive = e.active;
    e.active = s.t < 0.55;
    if (wasActive !== e.active) { reachCache = null; moveEpoch++; }
    if (old !== s.t) world.gates.get(s.g.id)?.set(s.t);
  }
}

const pumpStep = (id) => layout.quest.steps.find((q) => q.id === id);
function placePumpAtAircraft(connected) {
  const tg = pumpStep('deliver').target;
  world.pump.visible = true;
  world.pump.position.set(tg.x, Y[tg.level], tg.z);
  world.pump.rotation.y = Math.PI / 2;
  const light = world.pump.userData.statusLight;
  if (connected && light) light.material = mat(0x2ecc71, { emissive: 0x0a5a1a });
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function renderQuest() {
  // v27: sacīkšu laikā – tikai sacīkšu HUD (kontrolpunkts, vieta, laiks); pēc tām atpakaļ aktīvais kvests
  const rh = race?.hud(st);
  if (rh) {
    questEl.innerHTML = `<div class="race"><b>🏁 ${esc(t(rh.titleKey))}</b>` + rh.lines.map((l) => `<div class="${l.cls || ''}">${esc(t(l.key, l.params))}</div>`).join('') + '</div>';
    questEl.classList.remove('hidden');
    raceBigEl.textContent = rh.big || '';
    raceBigEl.classList.toggle('hidden', !rh.big);
    return;
  }
  raceBigEl.classList.add('hidden');
  const a = runner.active;
  let html = '';
  if (a) {
    const def = runner.def();
    html = `<b>${esc(t(`quest.${a.id}.title`))}</b>` + def.steps.map((s, i) => {
      const cls = i < a.index ? 'done' : i === a.index ? 'active' : '';
      return `<div class="${cls}">${i < a.index ? '✔' : i === a.index ? '▶' : '•'} ${esc(t(`quest.${a.id}.${s.id}.text`))}</div>`;
    }).join('');
  } else if (runner.introsDone()) {
    html = `<b>${esc(t('ui.jobs.title'))}</b><div class="active">${esc(t('ui.jobs.hint'))}</div>`;
  }
  // v24: minikvesta mērķis un galvu skaits (tikai, kamēr minikvests notiek)
  const mq = school?.hud();
  if (mq) html += `<div class="mq"><b>${esc(t(mq.titleKey))}</b>` + mq.lines.map((l) => `<div class="${l.cls || 'mq-count'}">${l.cls ? '▶ ' : ''}${esc(t(l.key, l.params))}</div>`).join('') + '</div>';
  questEl.innerHTML = html + renderInventory();
  questEl.classList.toggle('hidden', !html && !renderInventory());
}
function renderInventory() {
  const items = [];
  if (inventory.pump) items.push(t('item.pump'));
  if (inventory.clothes) items.push(t('item.clothes'));
  if (inventory.hand && pickDefs.has(inventory.hand)) items.push(t(`item.${pickDefs.get(inventory.hand).kind}`));
  for (const [card, has] of Object.entries(access.progress.cards)) if (has) items.push(t(`item.card.${card}`));
  return items.length ? `<div id="inventory">${esc(t('ui.inventory'))}: ${items.map(esc).join(', ')}</div>` : '';
}

// --- Kartes slēdzis: nākamā aktīvā kvesta mērķa marķieris
function setMapTarget(on) {
  mapTargetEl.checked = on;
  try { localStorage.setItem('h04.mapTarget', on ? '1' : '0'); } catch { /* privātais režīms */ }
}
try { if (localStorage.getItem('h04.mapTarget') === '0') mapTargetEl.checked = false; } catch { /* */ }
mapTargetEl.addEventListener('change', () => {
  setMapTarget(mapTargetEl.checked);
  mapTargetEl.blur(); // lai Space pēc tam lec, nevis pārslēdz rūtiņu
});

// --- Atsprūst: uz tuvāko drošo, no sākuma punkta sasniedzamo vietu. Inventārs un kvests netiek aiztikti.
let reachCache = null;
function reachable() {
  const doorClosed = model.dynamic.filter((d) => d.kind === 'hangarDoor' || d.kind === 'accessDoor').map((d) => `${+d.active}${d.kind === 'hangarDoor' ? Math.round(d.y0 || 0) : ''}`).join('') + ':' + movables.version + ':' + lifters.version;
  if (reachCache?.doorClosed === doorClosed) return reachCache.nodes;
  const start = { x: layout.spawn.x, z: layout.spawn.z, feet: Y[layout.spawn.level] };
  const res = bfs(physics, start, null, { bounds: navBounds(layout), collect: true });
  reachCache = { doorClosed, nodes: res.nodes };
  return res.nodes;
}

function unstuck() {
  const t0 = performance.now();
  const from = { x: st.x, z: st.z, feet: st.feet };
  if (movables.held?.ride) { movables.held.item.ridden = false; movables.held.item.hNow = undefined; movables.sync(movables.held.item); }
  if (movables.held) movables.release();
  const spot = findSafeSpot(physics, reachable(), st, Y);
  if (!spot) {
    flash('msg.unstuck.none');
    return null;
  }
  Object.assign(st, { x: spot.x, z: spot.z, feet: spot.feet, vy: 0, vx: 0, vz: 0, grounded: true, crouch: false, height: PLAYER.height });
  cam.initialized = false;
  cam.actual = Math.min(cam.actual, 1);
  const moved = Math.hypot(spot.x - from.x, spot.z - from.z);
  flash('msg.unstuck.done', { dist: moved.toFixed(1) });
  return { from, to: spot, moved, ms: performance.now() - t0 };
}
unstuckEl.addEventListener('click', (ev) => {
  ev.stopPropagation();
  unstuckEl.blur();
  if (race?.active) raceRespawn(); else unstuck();
});

// --- Plānojuma pārbaude (F2)
function runChecks() {
  reportEl.classList.remove('hidden');
  // Pati atskaite ir izstrādātāja rīks un paliek latviski; ietvara teksti – no valodu failiem.
  reportEl.textContent = t('ui.report.running');
  setTimeout(() => {
    const t0 = performance.now();
    const rep = runAllChecks(layout);
    reportEl.textContent = `${formatReport(rep)}\n\n${t('ui.report.footer', { secs: ((performance.now() - t0) / 1000).toFixed(1) })}`;
    console.log(rep);
  }, 30);
}
reportEl.addEventListener('click', () => reportEl.classList.add('hidden'));

const minimap = new Minimap(document.getElementById('minimap'), model, t);
// v18: klikšķis uz kartes – liela karte (telpu nosaukumi lasāmi), vēlreiz – atpakaļ
document.getElementById('minimap').addEventListener('click', (ev) => { ev.stopPropagation(); ev.currentTarget.classList.toggle('big'); });

// --- Skats no augšas (T vai ?view=top) un ielādētā plānojuma identifikācija
const topView = new TopView(world, model, document.getElementById('dims'), t);
if (params.get('view') === 'top') {
  topView.toggle(true);
  overlay.classList.add('hidden'); // skatīšanās režīms – bez ievada loga
}
const layoutHash = hashString(JSON.stringify(layout)).toString(16).padStart(8, '0');
const layoutInfoEl = document.getElementById('layoutInfo');
function renderLayoutInfo() {
  layoutInfoEl.textContent = t('ui.layoutInfo', { version: `${layout.version} #${layoutHash}`, w: layout.hall.x[1] - layout.hall.x[0], l: layout.hall.z[1] - layout.hall.z[0] });
}
renderLayoutInfo();
console.info(`[H04] ielādēts plānojums ${layout.version} #${layoutHash}; meši (statiskie) ${world.batchStats.before} → ${world.batchStats.after}`);

// --- Iestatījumi: valoda (Latviešu / English / … – saraksts no locales/index.json)
for (const { code, name } of i18n.languages()) {
  const o = document.createElement('option');
  o.value = code;
  o.textContent = name;
  langSelectEl.append(o);
}
langSelectEl.value = i18n.language;
function openSettings() {
  settingsEl.classList.remove('hidden');
  if (cam.isLocked) document.exitPointerLock();
  langSelectEl.focus();
}
function closeSettings() {
  settingsEl.classList.add('hidden');
  langSelectEl.blur();
}
document.getElementById('settingsBtn').addEventListener('click', (ev) => {
  ev.stopPropagation();
  ev.currentTarget.blur();
  if (settingsEl.classList.contains('hidden')) openSettings();
  else closeSettings();
});
document.getElementById('settingsClose').addEventListener('click', (ev) => {
  ev.stopPropagation();
  closeSettings();
});
settingsEl.addEventListener('click', (ev) => ev.stopPropagation());
langSelectEl.addEventListener('change', () => i18n.setLanguage(langSelectEl.value));
// v28: skaņa un grafika (tie paši iestatījumi, kas sākuma izvēlnē)
const volEl = document.getElementById('volSelect');
const muteEl = document.getElementById('muteSelect');
const gfxEl = document.getElementById('gfxSelect');
function syncSettingsUi(s = runtime.settings.get()) {
  volEl.value = String(Math.round(s.volume * 100));
  muteEl.checked = s.muted;
  gfxEl.value = s.graphics;
}
syncSettingsUi();
runtime.settings.onChange((s) => {
  syncSettingsUi(s);
  renderer.setPixelRatio(graphicsProfile(s.graphics, window.devicePixelRatio).pixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight);
});
volEl.addEventListener('input', () => runtime.settings.set({ volume: +volEl.value / 100, muted: false }));
muteEl.addEventListener('change', () => runtime.settings.set({ muted: muteEl.checked }));
gfxEl.addEventListener('change', () => runtime.settings.set({ graphics: gfxEl.value }));
for (const el of [volEl, muteEl, gfxEl]) el.addEventListener('keydown', (ev) => { if (ev.code === 'Escape') closeSettings(); ev.stopPropagation(); });
function renderProfileNote() {
  const el = document.getElementById('profileNote');
  if (el) el.textContent = runtime.profile.mode === 'google' ? t('ui.settings.profile.google', { name: runtime.profile.name || 'Google' }) : t('ui.settings.profile.guest');
}
renderProfileNote();
let noSave = false;
document.getElementById('newGame').addEventListener('click', (ev) => {
  ev.stopPropagation();
  if (!window.confirm(t('ui.settings.newGameConfirm'))) return;
  noSave = true;
  if (storage) clearSave(storage);
  // v28: kontā – arī mākoņa saglabājums (citādi nākamajā pierakstīšanās reizē atgrieztos vecais)
  const del = runtime.profile.mode === 'google' && runtime.cloud ? runtime.cloud.deleteSave(runtime.profile.uid).catch(() => {}) : null;
  Promise.resolve(del).finally(() => location.reload());
});

// Valodas maiņa jebkurā brīdī (arī aktīva kvesta laikā): pārtulko visu redzamo, kvesta stāvoklis netiek aiztikts.
i18n.onChange(() => {
  applyDom(i18n);
  renderProfileNote();
  renderLayoutInfo();
  langSelectEl.value = i18n.language;
  renderQuest();
  dialog.render(); // v16: atvērts dialogs uzreiz jaunajā valodā (ne tikai nākamā rinda)
  world.relabel(t);
  minimap.relabel();
  loadPhrases();
  if (flashMsg && flashTimer > 0) flashEl.textContent = t(flashMsg.key, flashMsg.params);
  else flash('msg.language', null, 2);
});

// --- Autopilots (tikai automātiskajai izspēlei): groza kameru uz ceļa punktiem; kustību dod īsti taustiņi.
let autopilot = null;
function steerAutopilot() {
  if (!autopilot) return;
  const p = autopilot.path;
  // tuvākais ceļa punkts nedaudz uz priekšu (lai, nogriežot stūri, neriņķotu ap izlaistu punktu)
  let best = autopilot.i;
  let bestD = Infinity;
  for (let k = autopilot.i; k < Math.min(p.length, autopilot.i + 16); k++) {
    const d = Math.hypot(p[k].x - st.x, p[k].z - st.z) + Math.abs(p[k].feet - st.feet);
    if (d < bestD) { bestD = d; best = k; }
  }
  autopilot.i = best;
  while (autopilot.i < p.length - 1 && Math.hypot(p[autopilot.i].x - st.x, p[autopilot.i].z - st.z) < 0.6) autopilot.i++;
  // skatāmies mazliet uz priekšu pa ceļu; ja tēls iestrēdzis pie stūra – taisni uz nākamo punktu
  const moving = Math.hypot(st.vx, st.vz) > 0.5;
  autopilot.stuck = moving ? 0 : (autopilot.stuck || 0) + 1;
  if (autopilot.stuck > 20) { autopilot.backoff = 25; autopilot.stuck = 0; }
  let j = autopilot.i;
  if (autopilot.backoff > 0) {
    // atkāpjas pa ceļu atpakaļ, tad mēģina vēlreiz (lai neiestrēgtu pie stūra)
    autopilot.backoff--;
    j = Math.max(0, autopilot.i - 6);
  } else {
    while (j < p.length - 1 && j < autopilot.i + 2) j++;
  }
  const wp = p[j];
  const dx = wp.x - st.x;
  const dz = wp.z - st.z;
  if (Math.hypot(dx, dz) > 1e-3) cam.yaw = Math.atan2(-dx, -dz);
  const end = p[p.length - 1];
  autopilot.arrived = Math.hypot(end.x - st.x, end.z - st.z) < 0.35 && Math.abs(end.feet - st.feet) < 0.3;
}

// --- Saglabāšana: pēc svarīgiem notikumiem, ik pēc 5 s un aizverot lapu
function saveNow() {
  if (!storage || noSave) return false;
  return writeSave(storage, makeSave({
    layoutVersion: layout.version,
    quests: runner.serialize(),
    inventory, outfit, access: access.progress, defects: defects.serialize(),
    movables: { ...movables.serialize(), __cargo: lifters.serialize(), __cranes: cranes.serialize(), __lifts: liftDecks.serialize(), __rails: Object.fromEntries([...removableRails].map(([id, r]) => [id, r.entry.active])) }, player: st,
    miniquests: school?.serialize(),
    races: race?.serialize(),
  }));
}
access.onChange(() => { renderQuest(); saveNow(); });
window.addEventListener('beforeunload', saveNow);
document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
if (saved) flash('msg.loaded', null, 2.5);

// --- Piekļuves durvis (Toolstore): pieklauvēt / Tony ielaiž / karte; no iekšpuses – vienmēr
const accessDoors = model.dynamic.filter((d) => d.kind === 'accessDoor').map((d) => ({
  entry: d, id: d.id, rule: d.access, t: 0, open: 0,
  x: (d.x0 + d.x1) / 2, z: (d.z0 + d.z1) / 2, feet: d.y0,
}));
function nearestAccessDoor() {
  let best = null;
  for (const d of accessDoors) {
    if (Math.abs(d.feet - st.feet) > 0.6) continue;
    const dist = Math.hypot(d.x - st.x, d.z - st.z);
    if (dist < 1.5 && (!best || dist < best.dist)) best = { door: d, dist };
  }
  return best?.door ?? null;
}
function useAccessDoor(d) {
  const act = access.doorAction(d.rule, access.inside(d.rule, st.x, st.z, st.feet));
  if (act.action === 'knock') flash(runner.completed.includes('intro-pete') ? 'msg.door.knockLocked' : 'msg.door.knockLockedEarly', null, 4);
  else if (act.action === 'trainer') {
    flash('npc.tony.letIn', null, 4);
    sayKey(layout.accessRules[d.rule].trainer, 'npc.tony.letIn', 4, true);
  } else if (act.action === 'card') flash('msg.door.card', null, 2);
  if (access.opens(act.action)) d.open = layout.accessRules[d.rule]?.openSeconds ?? 6;
  runner.onDoor(d.id, act.action);
  return act;
}
function updateAccessDoors(dt) {
  for (const d of accessDoors) {
    if (d.open > 0) d.open -= dt;
    // neaizveras, ja kāds stāv ailā
    const inWay = d.open <= 0 && d.t > 0 &&
      st.x + PLAYER.radius > d.entry.x0 - 0.15 && st.x - PLAYER.radius < d.entry.x1 + 0.15 && st.z + PLAYER.radius > d.entry.z0 - 0.15 && st.z - PLAYER.radius < d.entry.z1 + 0.15;
    const target = d.open > 0 || inWay ? 1 : 0;
    d.t = target > d.t ? Math.min(1, d.t + dt * 1.6) : Math.max(0, d.t - dt * 1.6);
    d.entry.active = d.t < 0.6;
    world.accessDoors.get(d.id)?.set(d.t);
  }
}

// --- Tēli un frāzes
const npcs = new NpcSystem({
  scene, physics, layout, camera, bubbleRoot: document.getElementById('bubbles'),
  getVersion: () => moveEpoch,
  movables,
  getAvoid: () => {
    const pts = [];
    const tg = runner ? runner.target() : null;
    if (tg) pts.push({ x: tg.x, z: tg.z, level: tg.level ?? 0, r: 1 });
    for (const q of layout.quest.steps) pts.push({ ...q.target, r: 0 });
    for (const q of Object.values(QUESTS)) for (const s of q.steps) if (s.target) pts.push({ ...s.target, r: 0 });
    for (const d of accessDoors) pts.push({ x: d.x, z: d.z, level: d.feet > Y[1] - 0.6 ? 1 : 0, r: 0 });
    for (const it of movables.items) pts.push({ x: it.x, z: it.z, level: it.level, r: Math.max(it.hw, it.hd) - 2 });
    return pts;
  },
});
async function loadPhrases() {
  try {
    const res = await fetch(new URL(`locales/phrases/${i18n.language}.json`, document.baseURI));
    npcs.setPhrases(res.ok ? phraseList(await res.json()) : []);
  } catch { npcs.setPhrases([]); }
}
loadPhrases();

// v14: sēdošie Checkrunners (Bay 1 / Bay 2 office) – runāt var no galda priekšas (telpas puses), sk. h04Layout.js CR()
for (const e of layout.equipment) {
  if (!e.npc?.talk) continue;
  const o = { cx: e.x, cz: e.z, angle: ((e.rot || 0) * Math.PI) / 180 };
  const seat = toWorld(o, 0, -e.d / 2 + 1.0);
  // v22: mezanīna mehāniķi (sēž ar muguru pret ziemeļu / dienvidu sienu) – runāšanas punkts galda sānos
  const front = e.npc.talkAt ? toWorld(o, e.npc.talkAt.u, e.npc.talkAt.v) : toWorld(o, 0, -e.d / 2 - 0.55);
  npcs.addStatic({ id: e.npc.id, role: e.npc.role, desk: e.id, x: seat.x, z: seat.z, feet: Y[e.level], bubbleY: 1.75, talk: { x: front.x, z: front.z, r: 1.25 } });
}
platformCrew = new PlatformCrew({ movables, liftDecks, npcs });
// v14: ainu tēli – ēdnīca, tualete, pirts (src/game/ambient.js)
const ambient = new AmbientActors({ scene, layout, physics, npcs, t });
// v23: animētie datoru ekrāni (kara filma, „trīs rindā”) – pārzīmē tikai, ja spēlētājs tuvu
const SCREEN_SITES = layout.equipment.filter((e) => e.type === 'desk' && ANIMATED_SCREENS.has(e.screen)).map((e) => ({ kind: e.screen, x: e.x, z: e.z, y: Y[e.level], id: e.id }));
setScreenSites(SCREEN_SITES);
// v15: valodas maiņa – iesāktās tualetes / pirts sarunas beidzas, nākamā skan izvēlētajā valodā
i18n.onChange(() => ambient.onLanguageChange());
// v25: fona ainas – Office 13 (žalūzijas, vienreiz sesijā) un recepcioniste Kim (Friends atsauces + angāra joki)
const office13 = new Office13Scene({ scene, npcs, t });
const receptionDesk = layout.equipment.find((e) => e.id === RECEPTION.desk);
const receptionNpc = (() => {
  if (!receptionDesk) return null;
  const o = { cx: receptionDesk.x, cz: receptionDesk.z, angle: ((receptionDesk.rot || 0) * Math.PI) / 180 };
  const seat = toWorld(o, 0.2, -receptionDesk.d / 2 + 0.45);
  return npcs.addStatic({ id: RECEPTION.npcId, role: 'administrator', x: seat.x, z: seat.z, feet: Y[receptionDesk.level], bubbleY: 1.55 });
})();
const reception = new ReceptionBanter(RECEPTION, { t });
// v26: Finance veļa (aiz stikla), QA inspektors ar planšeti, Mechanics room 14 skrējieni, ēdnīcas šķīvis (src/game/scenesV26.js)
const financeLaundry = new FinanceLaundryScene({ scene, layout, npcs, t });
const qaTablet = new QaTabletScene({ scene, npcs, physics, look: AMBIENT_LOOKS.qaTablet, t });
const mechRush = new MechRushScene({ scene, layout, npcs, t });
const canteen = new CanteenMeal({ hero, flash: (key, params, secs) => flash(key, params, secs) });
reception.log = [];
// v28: akvārijs pie HR – „Feed fish” (3. barošanā zivis multfilmas stilā uzpeld ar vēderu uz augšu, HR galds komentē)
const aquariumEq = layout.equipment.find((e) => e.id === 'AQ-HR');
const aquarium = new AquariumScene({
  eq: aquariumEq,
  feet: Y[aquariumEq.level],
  fishGroup: scene.getObjectByName('aquarium-fish'),
  say: (key, secs) => {
    // Mary pie HR galda (ja viņa ir pie caurlaižu punkta – HR vadītāja; tā pati HR galda replika)
    const mary = npcs.byId('HR-MARY');
    const n = mary && scene.getObjectByName('npc-HR-MARY')?.visible !== false ? mary : hrDeskVoice;
    npcs.say(n, t(key), secs, t(n === mary ? 'npc.HR-MARY.name' : 'scene.aquarium.hrWho'));
  },
  sound: (kind) => {
    if (kind === 'feed') { tone({ freq: 900, freq2: 500, secs: 0.09, gain: 0.08, type: 'triangle' }); tone({ freq: 760, freq2: 420, secs: 0.08, gain: 0.06, type: 'triangle', delay: 0.07 }); }
    if (kind === 'gulp') tone({ freq: 320, freq2: 620, secs: 0.07, gain: 0.05 });
  },
});
const hrDeskVoice = (() => {
  const d = layout.equipment.find((e) => e.id === 'DK-HR-3');
  return npcs.addStatic({ id: 'HR-DESK-VOICE', x: d ? d.x + 0.6 : 1.4, z: d ? d.z : -13.2, feet: Y[1], bubbleY: 1.75 });
})();
// v27: Meeting room 1 – neveikla slaida maiņa (src/game/meetingRoom.js)
const meetingRoom = new MeetingRoomScene({ scene, layout, npcs, t });
i18n.onChange(() => meetingRoom.redraw());
function updateReception(dt) {
  if (!receptionNpc) return;
  const near = Math.abs(st.feet - receptionNpc.feet) < 1.2 && Math.hypot(st.x - receptionNpc.x, st.z - receptionNpc.z) <= RECEPTION.hearRadius;
  const line = reception.update(dt, near);
  if (!line) return;
  npcs.say(receptionNpc, line.text, line.secs, t(`npc.${RECEPTION.npcId}.name`));
  reception.log.push({ key: line.key, text: line.text, at: +elapsed.toFixed(2), secs: +line.secs.toFixed(2), player: { x: +st.x.toFixed(2), z: +st.z.toFixed(2) } });
  if (reception.log.length > 40) reception.log.shift();
}
const talkCount = {};
/** Runas burbulis tēlam pēc valodu atslēgas (named – ar vārdu priekšā). */
function sayKey(npcId, key, secs = 4, named = false) {
  const n = npcs.byId(npcId);
  if (!n) return;
  npcs.say(n, t(key), secs, named && i18n.has(`npc.${npcId}.name`) ? t(`npc.${npcId}.name`) : null);
  npcs.speech.mark(npcId, elapsed);
}
function talkTo(npc) {
  const id = npc.id;
  if (runner.onTalk(id)) return;
  if (school.talk(npc)) return; // v24: minikvesti (Mary HR / pie vārtiem, Amy)
  if (id === RACE.mechanic.id) { openRaceOffer(); return; } // v27: The Rokla Grand Prix
  if (npc.static && npc.role === 'checkrunner') { openCheckrunner(npc); return; }
  if (npc.static && PLATFORM_DESKS[id]) { openPlatformDesk(npc); return; }
  const name = t(`npc.${id}.name`);
  let key;
  const rules = access.rulesForTrainer(id);
  if (rules.length) {
    const stt = access.state(rules[0]);
    key = stt === 'locked' ? 'npc.tony.locked' : stt === 'training' ? 'npc.tony.during' : 'npc.tony.after';
  } else {
    const keysFor = [];
    for (let i = 1; i <= 9 && i18n.has(`npc.${id}.talk${i}`); i++) keysFor.push(`npc.${id}.talk${i}`);
    const n = talkCount[id] = (talkCount[id] ?? -1) + 1;
    key = keysFor[n % keysFor.length];
  }
  npcs.say(npc, t(key), 6, name);
  npcs.speech.mark(npc.id, elapsed);
}
// --- Pārvietojamie objekti: E – satvert / atlaist; W/S – stumt / vilkt; A/D – griezt
let holdBlockedT = 0;
function tryGrab(g) {
  // v22: R2/L2 platformu kustina tikai ar brigādi (izsauc mehāniķis pie mezanīna datora); klājam jābūt nolaistam, uz tās neviena
  if (g.item.cfg.crewCall) {
    const job = platformCrew.job;
    if (!job || job.item !== g.item) { flash('msg.pcrew.askMechanic', null, 4); return; }
    if (!platformCrew.ready(g.item)) { flash('msg.pcrew.waitCrew', null, 3); return; }
    const b = platformCrew.blocker(g.item, st);
    if (b) { flash(`msg.pcrew.${b}`, null, 3.5); return; }
  }
  const res = movables.grab(g.item, g.gi);
  if (!res.ok) { flash(res.reason === 'crew' && runner?.step?.type === 'crewPush' ? 'msg.hold.waitCrew' : `msg.hold.${res.reason}`, null, 4); return; }
  const p = movables.gripWorld(g.item, g.gi);
  if (!movables.playerFits(g.item, p.x, p.z, st.feet)) {
    movables.release();
    flash('msg.hold.noRoom');
    return;
  }
  Object.assign(st, { x: p.x, z: p.z, vx: 0, vz: 0, crouch: false, height: PLAYER.height });
  flash('msg.hold.hint', null, 5);
}
function releaseHeld() {
  const h = movables.release();
  // v22: atlaista pārvietota R2/L2 platforma – pie sākuma vietas nostājas precīzi, brigāde aiziet
  if (h?.item.cfg.crewCall) {
    const r = platformCrew.released(h.item);
    if (r.done) {
      syncMovableMeshes();
      flash(r.snapped ? 'msg.pcrew.docked' : 'msg.pcrew.done', { id: h.item.id }, 4);
      sayKey(npcs.crew[0].id, 'dlg.pcrew.thanks', 3);
    } else flash('msg.pcrew.waiting', null, 3);
  }
  moveEpoch++;
  reachCache = null;
  saveNow();
}
/** Viens kadrs, kamēr objekts rokās. Atgriež spēlētāja ātrumu animācijai. */
function driveHeld(dt) {
  let push = 0;
  let turn = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) push += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) push -= 1;
  if (keys.has('KeyA')) turn -= 1;
  if (keys.has('KeyD')) turn += 1;
  const slow = keys.has('ShiftLeft') || keys.has('ShiftRight');
  const hi = movables.held.item;
  if (hi.cfg.crewCall && (push || turn)) {
    const b = platformCrew.blocker(hi, st);
    if (b) {
      holdBlockedT -= dt;
      if (holdBlockedT <= 0) { flash(`msg.pcrew.${b}`, null, 2.5); holdBlockedT = 2.5; }
      return 0;
    }
  }
  const r = movables.drive(dt, push, turn, st.feet, { slow });
  if (r.blocked === 'crew') {
    if (push || turn) {
      holdBlockedT -= dt;
      if (holdBlockedT <= 0) { flash('msg.hold.waitCrew', null, 2); holdBlockedT = 2; }
    }
    st.x = r.player.x;
    st.z = r.player.z;
    st.yaw = Math.atan2(-r.dir.x, -r.dir.z);
    return 0;
  }
  if (r.moved) heldMovedT = 0.25;
  if (r.impact) onImpact(r.impact, movables.held.item);
  else if (push > 0 && !slow && warnT <= 0) {
    const ahead = movables.aircraftAhead(movables.held.item, 1.2);
    if (ahead != null) { flash('msg.hold.slowDown', null, 3); warnT = 4; }
  }
  warnT -= dt;
  st.x = r.player.x;
  st.z = r.player.z;
  st.vx = 0; st.vz = 0; st.vy = 0;
  st.yaw = Math.atan2(-r.dir.x, -r.dir.z);
  if (r.moved) syncMovableMeshes();
  holdBlockedT -= dt;
  if (r.blocked && (push || turn) && holdBlockedT <= 0) {
    const k = i18n.has(`block.${r.blocked}`) ? `block.${r.blocked}` : 'block.wall';
    flash('msg.hold.blocked', { what: t(k) }, 2);
    holdBlockedT = 2;
  }
  return r.moved ? movables.held.item.cfg.pushSpeed * (slow ? movables.held.item.cfg.slowFactor : 1) : 0;
}
/** v20: braukšana ar paletes pacēlāju (stāvot uz platformas): W/S – braukt, A/D – stūrēt, Shift – lēni. */
function driveRide(dt) {
  let push = 0;
  let turn = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) push += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) push -= 1;
  if (keys.has('KeyA')) turn -= 1;
  if (keys.has('KeyD')) turn += 1;
  const slow = keys.has('ShiftLeft') || keys.has('ShiftRight');
  const it = movables.held.item;
  // v27: sacīkšu atskaites / rezultātu laikā rokla stāv
  if (race?.frozen()) { push = 0; turn = 0; it.vel = 0; }
  const r = lifters.ride(dt, push, turn, st.feet, { slow });
  if (r.impact) onImpact(r.impact, it);
  lastRide = r;
  st.x = r.player.x;
  st.z = r.player.z;
  st.vx = 0; st.vz = 0; st.vy = 0;
  st.yaw = Math.atan2(-r.dir.x, -r.dir.z);
  if (r.moved) { syncMovableMeshes(); heldMovedT = 0.25; }
  holdBlockedT -= dt;
  if (r.blocked && (push || turn) && holdBlockedT <= 0) {
    const k = i18n.has(`block.${r.blocked}`) ? `block.${r.blocked}` : 'block.wall';
    flash('msg.hold.blocked', { what: t(k) }, 2);
    holdBlockedT = 2;
  }
  if (it.cfg.lifter.scoot) {
    // v23: rokas paletes rati – ātrumā atsitoties: apstājas un ziņo
    if (r.hitSpeed > 2.5) { flash('msg.jack.bump', { what: t(i18n.has(`block.${r.blocked}`) ? `block.${r.blocked}` : 'block.wall') }, 2.5); holdBlockedT = 2; }
    return r.speed;
  }
  return r.moved ? it.cfg.lifter.rideSpeed * (slow ? it.cfg.slowFactor : 1) : 0;
}
let lastRide = null;
/** v23: braucēja kāju / roku poza uz rokas paletes ratiem – viena kāja uz dakšām, otra atgrūžas no grīdas (scoot.kick s). */
function poseScooter(it) {
  const S = it.cfg.lifter.scoot;
  const k = lastRide?.kicking ? (lastRide.kickT % S.kick) / S.kick : 0;
  const push = k > 0 ? Math.sin(k * Math.PI * 2) : 0;
  hero.rightLeg.rotation.x = push > 0 ? 0.55 * push : 0.25 * push - 0.05; // atgrūžas atpakaļ, tad nes uz priekšu
  hero.leftLeg.rotation.x = 0.06;
  hero.body.position.y = -0.04 * Math.abs(push);
  hero.torso.rotation.x = 0.18 + Math.min(0.12, (lastRide?.speed || 0) * 0.012);
  hero.leftArm.rotation.set(-1.25, 0, 0.12);
  hero.rightArm.rotation.set(-1.25, 0, -0.12);
}
function mountLifter(it) {
  const r = lifters.mount(it, st.feet);
  if (!r.ok) { flash(`msg.lifter.${r.reason}`, null, 3); return r; }
  Object.assign(st, { x: r.x, z: r.z, vx: 0, vz: 0, crouch: false, height: PLAYER.height });
  flash(it.cfg.lifter.scoot ? 'msg.jack.mounted' : 'msg.lifter.mounted', null, 5);
  lastRide = null;
  return r;
}
function dismountLifter() {
  const r = lifters.dismount(st.feet);
  if (!r.ok) { flash(`msg.lifter.${r.reason}`, null, 3); return r; }
  Object.assign(st, { x: r.x, z: r.z, vx: 0, vz: 0 });
  moveEpoch++;
  reachCache = null;
  flash('msg.lifter.dismounted', null, 2.5);
  saveNow();
  return r;
}
function toggleForks(it) {
  const r = lifters.toggleForks(it);
  const key = r.ok ? `msg.lifter.${r.action}` : `msg.lifter.${r.reason}`;
  flash(key, { box: r.box || it.boxId || '' }, 3);
  syncLifters();
  if (r.ok && (r.action === 'picked' || r.action === 'placed')) { moveEpoch++; reachCache = null; saveNow(); }
  return r;
}
let warnT = 0;
/** Platforma atsitās pret lidmašīnu par ātru – uz fizelāžas paliek iespiedums. */
function onImpact(imp, item) {
  const d = defectFromImpact(layout, imp, Math.min(3.6, item.y + (item.cfg.deckH ?? item.h * 0.8) + 0.25), 'dent');
  if (!d) return;
  const before = defects.items.length;
  defects.add({ ...d, source: 'player' });
  if (defects.items.length > before) { flash('msg.hold.crash', null, 5); holdBlockedT = 5; } // lai „Tālāk neiet” to neaizsedz
}

// --- Lidmašīnu durvis: atveras, kad pie tām pareizi pielikta durvju platforma
const aircraftDoors = model.aircraft.flatMap((a) => a.doors);
const aircraftDoorState = new Map(aircraftDoors.map((d) => [d.id, { t: 0, docked: null }]));
const aircraftGroups = new Map();
for (const a of layout.aircraft) aircraftGroups.set(a.id, world.aircraft.getObjectByName(`aircraft-${a.id}`)); // v16: pēc nosaukuma (grupā ir arī apvienotie meši)
// v19: nekustīgās ieejas platformas (cfg.manualDoor) – durvis atver / aizver spēlētājs ar E (uz klāja vai salonā pie durvīm)
const manualOpen = new Set();
function manualDock(d) {
  const id = aircraftDoorState.get(d.id)?.docked;
  const it = id && movables.byId.get(id);
  return it?.cfg.manualDoor ? it : null;
}
/** Tuvākās ar roku atveramās lidmašīnas durvis (spēlētājs sliekšņa augstumā, ≤ 1,7 m no durvju ailas). */
function nearestManualDoor() {
  let best = null;
  for (const d of aircraftDoors) {
    if (!manualDock(d) || Math.abs(st.feet - d.sill) > 0.35) continue;
    const dist = Math.hypot(st.x - d.x, st.z - d.z);
    if (dist <= 1.7 && (!best || dist < best.dist)) best = { d, dist };
  }
  return best?.d ?? null;
}
function toggleAircraftDoor(d) {
  if (manualOpen.has(d.id)) manualOpen.delete(d.id);
  else manualOpen.add(d.id);
  return manualOpen.has(d.id);
}
function updateAircraftDoors(dt) {
  const dockedNow = new Map();
  for (const it of movables.items) {
    if (!it.cfg.dock) continue;
    const d = movables.dockedDoor(it, aircraftDoors);
    if (d) dockedNow.set(d.id, it.id);
  }
  for (const d of aircraftDoors) {
    const s = aircraftDoorState.get(d.id);
    const was = s.docked;
    s.docked = dockedNow.get(d.id) || null;
    const manual = s.docked && movables.byId.get(s.docked)?.cfg.manualDoor;
    if (s.docked && !was && !manual) flash('msg.aircraftDoor.docked', { door: d.door, aircraft: d.aircraft }, 3);
    const target = s.docked ? (manual ? (manualOpen.has(d.id) ? 1 : 0) : 1) : 0;
    s.t = target > s.t ? Math.min(1, s.t + dt * 0.7) : Math.max(0, s.t - dt * 0.7);
    // ieiet var tikai, kad durvis gandrīz atvērtas; aizveras tikai, ja ailā neviena nav
    const inWay = Math.hypot(st.x - d.x, st.z - d.z) < 1.0 && Math.abs(st.feet - d.sill) < 0.5;
    if (!s.docked && inWay) s.t = Math.max(s.t, 0.95);
    // v19: ar roku aizvērtas durvis neaizveras uz spēlētāja, kas stāv pašā ailā (bet tuvošanās tās neatver)
    if (manual && !manualOpen.has(d.id) && s.t > 0.05) {
      const n = (st.x - d.x) * d.nx + (st.z - d.z) * d.nz;
      const lat = (st.x - d.x) * d.ux + (st.z - d.z) * d.uz;
      if (n > -0.55 && n < 0.45 && Math.abs(lat) < 0.6 && Math.abs(st.feet - d.sill) < 0.5) s.t = Math.max(s.t, 0.95);
    }
    d.entry.active = s.t < 0.9;
    aircraftGroups.get(d.aircraft)?.userData.doors?.get(d.door)?.set(s.t);
  }
}

// --- Defekti uz fizelāžas
const defectLayer = createDefectLayer(scene, layout);
defectLayer.sync(defects);
defects.onChange(() => { defectLayer.sync(defects); saveNow(); });

// --- Dialogi un kvesti
const dialog = new DialogBox(document.getElementById('dialog'), {
  t, dialogs: DIALOGS,
  nameOf: (id) => (id === 'board' ? t('ui.jobs.title') : t(`npc.${id}.name`)),
  onLine: (id, key) => { const n = npcs.byId(id); if (n) npcs.say(n, t(key), 5); },
});
// v24: minikvests „8 Visitors, 0 Brakes” (Mary no HR, bērni, Amy, gaidīšanas zona) – src/game/schoolVisit.js
school = new SchoolVisit({
  scene, physics, layout, npcs, Y, t, sayKey: (...a) => sayKey(...a), flash: (key, p, secs) => { if (i18n.has(key)) flash(key, p, secs); }, dialog, player: st,
  reachNodes: () => reachable(),
  teleportPlayer: (x, z, yaw) => {
    if (movables.held) releaseHeld();
    Object.assign(st, { x, z, feet: physics.floorAt(x, z, 0), vy: 0, vx: 0, vz: 0, grounded: true, crouch: false, height: PLAYER.height, yaw });
    cam.yaw = yaw;
    cam.initialized = false;
  },
  // Mary pie galda HR – paslēpta, kamēr viņa ir pie caurlaižu punkta (ar viņu tad var runāt tur)
  hideDeskMary: (hide) => {
    const o = scene.getObjectByName('npc-HR-MARY');
    if (o) o.visible = !hide;
    const n = npcs.byId('HR-MARY');
    if (n) { if (hide && n.talk) { n.talkSaved = n.talk; n.talk = null; } else if (!hide && n.talkSaved) n.talk = n.talkSaved; }
  },
  onChange: () => { renderQuestIfChanged(); questPanel?.refresh(); },
  onComplete: () => { saveNow(); questPanel?.refresh(); },
});
school.restore(saved?.miniquests);

// v27: „The Rokla Grand Prix” – mehāniķis noliktavā (21), sacīkšu instance ar 4 NPC braucējiem (src/game/race.js)
race = new RaceSystem({
  scene, physics, movables, lifters, npcs, world, t,
  hooks: {
    mount: (it) => {
      if (movables.held) releaseHeld();
      const r = lifters.mount(it, st.feet);
      if (!r.ok) return false;
      Object.assign(st, { x: r.x, z: r.z, vx: 0, vz: 0, vy: 0, crouch: false, height: PLAYER.height, yaw: it.angle });
      cam.yaw = it.angle;
      cam.initialized = false;
      lastRide = null;
      syncMovableMeshes();
      return true;
    },
    release: () => { if (movables.held) movables.release(); lastRide = null; },
    syncJack: () => {
      syncMovableMeshes();
      const rp = lifters.ridePoint(race.jack);
      Object.assign(st, { x: rp.x, z: rp.z, yaw: race.jack.angle });
      cam.yaw = race.jack.angle;
    },
    teleport: (x, z, yaw) => {
      Object.assign(st, { x, z, feet: physics.floorAt(x, z, 0), vy: 0, vx: 0, vz: 0, grounded: true, crouch: false, height: PLAYER.height, yaw });
      cam.yaw = yaw;
      cam.initialized = false;
      syncMovableMeshes();
    },
    onStart: () => { if (questPanel?.isOpen()) closeQuestPanel(false); renderQuest(); flash('msg.race.started', null, 3); },
    onFinish: (r) => { saveNow(); questPanel?.refresh(); flash(r.medal ? `msg.race.finish.${r.medal}` : 'msg.race.finish.place', { place: race.ordinal(r.place) }, 5); },
    onEnd: (r) => {
      moveEpoch++;
      reachCache = null;
      renderQuest();
      saveNow();
      questPanel?.refresh();
      flash(r.reason === 'quit' ? 'msg.race.quit' : 'msg.race.back', null, 3.5);
    },
  },
});
race.restore(saved?.races);
/** Mehāniķa piedāvājums: „I'm in” – sākas sacīkstes, „Maybe later” – nekas. */
function openRaceOffer() {
  if (dialog.isOpen() || race.active) return;
  race.offer(dialog, () => startRace());
}
function startRace() {
  if (race.active) return { ok: false, reason: 'busy' };
  if (school.active) { flash('msg.race.busySchool', null, 4); return { ok: false, reason: 'school' }; }
  if (canteen.holding || inventory.pump || inventory.hand || school.carrying() > 0) { flash('msg.race.handsFull', null, 4); return { ok: false, reason: 'hands' }; }
  const r = race.start();
  if (!r.ok) flash('msg.race.noRoom', null, 4);
  return r;
}
function raceRespawn() {
  const r = race.respawnPlayer();
  if (r) flash('msg.race.respawn', null, 2.5);
  return r;
}

/**
 * v19: sarunas attālums. Dialogs paliek atvērts, kamēr spēlētājs ir tuvu runātājam (DIALOG_RANGE.npc m tajā pašā
 * līmenī) vai – sarunām, kas sākas, ieejot telpā (anchor.room) – telpā (+ DIALOG_RANGE.room m). Aizejot dialogs
 * aizveras bez onEnd (kvesta solis netiek pabeigts); sarunu var atsākt, atgriežoties pie tēla.
 */
const DIALOG_RANGE = { npc: 4.5, room: 1.0, level: 1.2 };
function dialogAnchorPos(a) {
  if (!a) return null;
  if (a.room) {
    const r = layout.rooms.find((q) => q.level === a.room.level && q.id === a.room.room);
    return r ? { room: r } : null;
  }
  if (a.x != null) return { x: a.x, z: a.z, feet: Y[a.level ?? 0] };
  if (a.npc === 'board') return { x: JOB_BOARD.x, z: JOB_BOARD.z, feet: Y[JOB_BOARD.level ?? 0] };
  const n = npcs.byId(a.npc);
  if (!n) return null;
  return n.talk ? { x: n.talk.x, z: n.talk.z, feet: n.feet } : { x: n.x, z: n.z, feet: n.feet };
}
function inDialogRange() {
  const p = dialogAnchorPos(dialog.anchor());
  if (!p) return true;
  if (p.room) {
    const r = p.room;
    const m = DIALOG_RANGE.room;
    return Math.abs(st.feet - Y[r.level]) < DIALOG_RANGE.level && st.x > r.x[0] - m && st.x < r.x[1] + m && st.z > r.z[0] - m && st.z < r.z[1] + m;
  }
  return Math.abs(st.feet - p.feet) < DIALOG_RANGE.level && Math.hypot(st.x - p.x, st.z - p.z) <= DIALOG_RANGE.npc;
}
function checkDialogRange() {
  if (!dialog.isOpen() || inDialogRange()) return;
  dialog.abort();
  flash('msg.dialog.left', null, 3);
}

const QUEST_ACTIONS = {
  takeClothes() {
    inventory.clothes = true;
    flash('msg.clothes.taken', null, 3);
  },
  changeClothes() {
    inventory.clothes = false;
    outfit = 'uniform';
    hero.setLook(OUTFITS.uniform);
    flash('msg.clothes.changed', null, 4);
  },
  startToolstoreTraining() {
    access.startTraining('toolstore');
    const tony = npcs.byId('tony');
    if (tony && tony.mode === 'idle') npcs.teleport(tony, tony.cfg.x, tony.cfg.z, 0, tony.cfg.yawDeg);
  },
  giveCard() {
    access.completeTraining('toolstore');
    flash('msg.card.received', null, 5);
  },
  setupMeeting(s, r, resume) {
    platformCrew?.dismiss(); // v22: brigāde vajadzīga Danny sanāksmei
    const danny = npcs.byId('danny');
    npcs.teleport(danny, 46.8, -18.6, 0, 180);
    npcs.crew.forEach((n) => { npcs.show(n, true); npcs.teleport(n, n.cfg.meet.x, n.cfg.meet.z, 0, n.cfg.yawDeg); });
  },
  releaseHeld() { releaseHeld(); },
  syncMovables() { syncMovableMeshes(); },
  crewStandBy(s) {
    const item = movables.byId.get(s.platform);
    movables.setCrew(item, []);
    npcs.crew.forEach((n, k) => { npcs.stop(n); npcs.walkTo(n, { x: 21.66 - k * 1.2, z: 13.2 + k * 0.6, feet: 0 }, { faceDeg: -90 }); });
    moveEpoch++;
    reachCache = null;
  },
  samFollow() {
    const sam = npcs.byId('sam');
    npcs.follow(sam, 2.0);
  },
  crewDismiss() {
    const danny = npcs.byId('danny');
    npcs.goHome(danny);
    npcs.crew.forEach((n) => { npcs.stop(n); npcs.walkTo(n, { x: 40, z: 9, feet: 0 }, { onArrive: (q) => npcs.show(q, false) }); });
  },
  pumpPickup() {
    world.pump.visible = false;
    inventory.pump = true;
    carried.visible = true;
  },
  pumpDeliver() {
    inventory.pump = false;
    carried.visible = false;
    placePumpAtAircraft(false);
  },
  pumpConnect() {
    placePumpAtAircraft(true);
  },
  questComplete(id) {
    if (id === INTRO_CHAIN[INTRO_CHAIN.length - 1]) flash('msg.jobs.unlocked', null, 6);
    saveNow();
  },
};

runner = new QuestRunner(QUESTS, {
  layout, Y, player: st, npcs, movables, access, defects, dialog, accessDoors,
  actions: QUEST_ACTIONS,
  flash: (key, p, secs) => { if (i18n.has(key)) flash(key, p, secs); },
  sayKey,
  defectFromImpact: (at, y, kind) => defectFromImpact(layout, at, y, kind),
  inRoom: (level, id) => {
    const r = layout.rooms.find((q) => q.level === level && q.id === id);
    return !!r && Math.abs(st.feet - Y[level]) < 1 && st.x > r.x[0] && st.x < r.x[1] && st.z > r.z[0] && st.z < r.z[1];
  },
}, { chain: INTRO_CHAIN, jobs: JOBS });
runner.onChange(() => { renderQuest(); saveNow(); });

// saglabātā stāvokļa sekas pasaulē (sūkņa darbs, apģērbs)
if (saved?.quests) {
  const pc = saved.quests.completed?.includes('pump');
  const pa = saved.quests.active?.id === 'pump' ? saved.quests.active.index : -1;
  if (pc) placePumpAtAircraft(true);
  else if (pa >= 2) placePumpAtAircraft(false);
  else if (pa >= 1 || inventory.pump) { world.pump.visible = false; carried.visible = true; inventory.pump = true; }
}
runner.restore(saved?.quests);
renderQuest();

// --- v20: kvestu panelis (Q vai poga „Quests”): nosaukumi, statuss, izpildīto mērķu skaits, aktīvais mērķis
const questPanel = new QuestPanel(document.getElementById('questPanel'), {
  t,
  entries: () => questEntries(runner, { quests: QUESTS, chain: INTRO_CHAIN, jobs: JOBS }),
  miniquests: () => miniquestEntries(MINIQUESTS),
  races: () => race.entries(),
  onOpen: () => {
    keys.clear();
    if (cam.isLocked) document.exitPointerLock();
  },
  onClose: () => {
    keys.clear();
  },
});
function openQuestPanel() {
  questPanel.show();
}
/** Aizver paneli un atdod vadību spēlei (peles fiksācija, ja aizvēra ar taustiņu / pogu – lietotāja darbība). */
function closeQuestPanel(relock = true) {
  questPanel.close();
  overlay.classList.add('hidden');
  if (relock) { try { cam.lock(); } catch { /* ja pārlūks neļauj – pele velkot */ } }
}
document.getElementById('questsBtn').addEventListener('click', (ev) => {
  ev.stopPropagation();
  ev.currentTarget.blur();
  if (questPanel.isOpen()) closeQuestPanel(true);
  else openQuestPanel();
});
document.getElementById('questPanel').addEventListener('click', (ev) => {
  if (ev.target.closest('[data-close]')) { overlay.classList.add('hidden'); try { cam.lock(); } catch { /* */ } }
});
runner.onChange(() => questPanel.refresh());
i18n.onChange(() => questPanel.refresh(true));

/** Darbu saraksts (pēc ievadkvestiem) – maiņas dēlis vai J. */
function openJobs() {
  if (dialog.isOpen()) return;
  if (!runner.introsDone()) {
    flash('msg.jobs.locked', null, 4);
    return;
  }
  const choices = JOBS.map((j) => {
    const done = runner.completed.includes(j.id);
    const active = runner.active?.id === j.id;
    const label = j.available ? (done ? 'ui.jobs.done' : active ? 'ui.jobs.active' : 'ui.jobs.open') : 'ui.jobs.soon';
    return {
      say: `job.${j.id}`, silent: true, reply: [label],
      fn: j.available && !done && !runner.active ? () => { runner.start(j.id); flash('msg.jobs.started', { job: t(`job.${j.id}`) }, 4); } : null,
    };
  });
  choices.push({ say: 'ui.jobs.close', silent: true, end: true });
  // v19: saraksts atvērts tur, kur spēlētājs stāv (dēlis vai J jebkur) – aizejot no šīs vietas, aizveras
  dialog.open({ npc: 'board', lines: ['ui.jobs.intro'], choices }, null, { anchor: { x: st.x, z: st.z, level: st.feet > Y[1] - 0.6 ? 1 : 0 } });
}

/**
 * v14: saruna ar Checkrunner (dialoga logs). „Vai ir darbs?” – ja šim tēlam piesaistīts pieejams darbs (JOBS[].givers),
 * to var uzsākt tieši sarunā; citādi atbilde paskaidro, kāpēc ne (ievadkvesti, cits darbs procesā, viss padarīts).
 */
function openCheckrunner(npc) {
  if (dialog.isOpen()) return;
  const id = npc.id;
  const bay = id === 'CR-BAY2' ? 'bay2' : 'bay1';
  const jobs = JOBS.filter((j) => (j.givers || []).includes(id));
  const open = jobs.find((j) => j.available && !runner.completed.includes(j.id));
  let work;
  if (!runner.introsDone()) work = { reply: ['dlg.cr.job.locked'] };
  else if (runner.active && open && runner.active.id === open.id) work = { reply: ['dlg.cr.job.active'] };
  else if (runner.active) work = { reply: ['dlg.cr.job.busy'] };
  else if (open) {
    work = {
      reply: [`dlg.cr.job.offer.${open.id}`],
      fn: () => { runner.start(open.id); flash('msg.jobs.started', { job: t(`job.${open.id}`) }, 4); },
    };
  } else work = { reply: ['dlg.cr.job.none'] };
  dialog.open({
    npc: id,
    lines: [`dlg.cr.${bay}.hello`],
    choices: [
      { say: 'dlg.cr.q.work', ...work },
      { say: 'dlg.cr.q.role', reply: [`dlg.cr.${bay}.role`] },
      { say: 'dlg.cr.q.bye', reply: ['dlg.cr.bye'], end: true },
    ],
  });
}

/**
 * v22: saruna ar mehāniķi pie mezanīna datora – R2 / L2 platformas pārvietošana. Izvēloties platformu, mehāniķis uzreiz
 * sauc brigādi (choice.now); spēlētājs var staigāt sarunas laikā. Ja brigāde jau gaida – to var atsaukt.
 */
function requestCrew(npc, item) {
  const r = platformCrew.call(item, st, npc.id);
  if (r.ok && r.reason === 'called') {
    sayKey(npc.id, 'dlg.pmech.shout', 4);
    setTimeout(() => sayKey(npcs.crew[1].id, 'dlg.pcrew.onWay', 3), 900);
    flash('msg.pcrew.called', { id: item.id }, 5);
    return ['dlg.pmech.calling'];
  }
  if (r.reason === 'waiting') return ['dlg.pmech.waiting'];
  if (r.reason === 'busy') return ['dlg.pmech.busy'];
  return [`dlg.pmech.${r.reason}`];
}
function openPlatformDesk(npc) {
  if (dialog.isOpen()) return;
  const ac = PLATFORM_DESKS[npc.id];
  const job = platformCrew.job;
  const choices = platformCrew.platforms(ac).map((it) => ({ say: `dlg.pmech.q.${it.cfg.door}`, now: () => requestCrew(npc, it), end: true }));
  if (job) choices.push({ say: 'dlg.pmech.q.cancel', now: () => { platformCrew.dismiss(); if (movables.held?.item === job.item) releaseHeld(); return ['dlg.pmech.cancelled']; }, end: true });
  choices.push({ say: 'dlg.pmech.q.bye', reply: ['dlg.pmech.bye'], end: true });
  dialog.open({ npc: npc.id, lines: [job ? 'dlg.pmech.helloBusy' : `dlg.pmech.hello.${ac === 'A' ? 'bay1' : 'bay2'}`], choices });
}
// v22: sākuma vieta (pie durvīm un galerijas malas), kamēr brigāde pārvieto platformu
const homeMesh = (() => {
  const g = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({ color: 0x2ecc71 });
  const T = layout.movables.find((q) => q.crewCall) || { w: 3.04, d: 4.6 };
  for (const [w, d, x, z] of [[T.w, 0.1, 0, -T.d / 2], [T.w, 0.1, 0, T.d / 2], [0.1, T.d, -T.w / 2, 0], [0.1, T.d, T.w / 2, 0]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, d), m);
    b.position.set(x, 0.035, z);
    g.add(b);
  }
  g.visible = false;
  scene.add(g);
  return g;
})();

// zona, kur jāpiestumj smagā platforma (redzama tikai šajā solī)
const zoneMesh = (() => {
  const g = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({ color: 0xf5c518 });
  for (const [w, d, x, z] of [[3.4, 0.12, 0, -2.2], [3.4, 0.12, 0, 2.2], [0.12, 4.4, -1.7, 0], [0.12, 4.4, 1.7, 0]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, d), m);
    b.position.set(x, 0.03, z);
    g.add(b);
  }
  g.visible = false;
  scene.add(g);
  return g;
})();

// --- Cikls
const clock = new THREE.Clock();
let saveTimer = 5;
let elapsed = 0;
let moveState = 'idle'; // kods; teksts – state.<kods> valodu failā

function lerpAngle(a, b, t) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

let questSig = '';
let raceHudT = 0;
function renderQuestIfChanged() {
  if (race?.active) return;
  const sig = JSON.stringify(runner.active) + runner.completed.length + i18n.language + inventory.pump + inventory.clothes + (school ? school.sig() : '');
  if (sig !== questSig) { questSig = sig; renderQuest(); }
}

function tick() {
  // nākamo kadru pieprasa uzreiz – ja kadrā rodas kļūda, spēle neapstājas (kļūda redzama konsolē)
  requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;

  // kamera ar bultiņām pa kreisi/pa labi (bez peles)
  if (keys.has('ArrowLeft')) cam.yaw += 1.8 * dt;
  if (keys.has('ArrowRight')) cam.yaw -= 1.8 * dt;
  steerAutopilot();

  let holdSpeed = 0;
  const holding = !!movables.held;
  const riding = !!movables.held?.ride;
  if (holding) holdSpeed = riding ? driveRide(dt) : driveHeld(dt);
  // tupēšana (turēt C); pieceļas tikai, ja virs galvas ir vieta
  const wantCrouch = keys.has('KeyC') && !holding;
  if (wantCrouch && st.grounded) st.crouch = true;
  else if (!wantCrouch && st.crouch && physics.canStand(st)) st.crouch = false;
  st.height = st.crouch ? PLAYER.crouchHeight : PLAYER.height;

  // ievade attiecībā pret kameru
  const fwd = cam.forward();
  const rx = -fwd.z;
  const rz = fwd.x;
  let f = 0;
  let r = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) f += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) f -= 1;
  if (keys.has('KeyD')) r += 1;
  if (keys.has('KeyA')) r -= 1;
  let dx = fwd.x * f + rx * r;
  let dz = fwd.z * f + rz * r;
  const len = Math.hypot(dx, dz);
  const running = (keys.has('ShiftLeft') || keys.has('ShiftRight')) && !st.crouch;
  const maxSpeed = st.crouch ? PLAYER.crouch : running ? PLAYER.run : PLAYER.walk;
  let tx = 0;
  let tz = 0;
  if (len > 1e-6) {
    tx = (dx / len) * maxSpeed;
    tz = (dz / len) * maxSpeed;
  }
  // vienmērīgs paātrinājums / bremzēšana (kā oriģinālajā prototipā)
  const rate = len > 1e-6 ? PLAYER.acceleration : PLAYER.deceleration;
  const dvx = tx - st.vx;
  const dvz = tz - st.vz;
  const dl = Math.hypot(dvx, dvz);
  if (dl <= rate * dt) {
    st.vx = tx;
    st.vz = tz;
  } else {
    st.vx += (dvx / dl) * rate * dt;
    st.vz += (dvz / dl) * rate * dt;
  }

  if (holding) { st.vx = 0; st.vz = 0; jumpPressed = false; }
  const x0 = st.x;
  const z0 = st.z;
  if (!holding) physics.step(st, st.vx, st.vz, dt, jumpPressed && !st.crouch);
  // v21: paceļamie klāji – klājs, tā virsma un uz tā stāvošais spēlētājs kustas kopā
  const liftMoved = liftDecks.update(dt, st);
  if (liftMoved.length) {
    syncLiftMeshes(liftMoved);
    if (liftMoved.some((d) => d.target == null)) { moveEpoch++; reachCache = null; flash('msg.lift.stopped', { h: liftMoved[0].h.toFixed(2) }, 2.5); }
  }
  if (jumpPressed && st.crouch && physics.canStand(st) && !wantCrouch) st.crouch = false;
  jumpPressed = false;
  // faktiskais ātrums (pret sienu skrienot tēls nekustas un neanimē soļus)
  if (dt > 0) {
    const ax = (st.x - x0) / dt;
    const az = (st.z - z0) / dt;
    if (Math.abs(ax) < Math.abs(st.vx)) st.vx = ax;
    if (Math.abs(az) < Math.abs(st.vz)) st.vz = az;
  }
  const speed = Math.hypot(st.vx, st.vz);
  if (!holding && len > 1e-6 && speed > 0.15) st.yaw = lerpAngle(st.yaw, Math.atan2(-st.vx, -st.vz), 1 - Math.exp(-PLAYER.turnSpeed * dt));
  moveState = riding ? 'ride' : holding ? 'push' : !st.grounded ? (st.vy > 0 ? 'jump' : 'fall') : st.crouch ? (speed > 0.1 ? 'crouchWalk' : 'crouch') : speed < 0.1 ? 'idle' : speed > (PLAYER.walk + PLAYER.run) / 2 ? 'run' : 'walk';

  hero.animate(dt, riding ? 0 : holding ? holdSpeed : speed, inventory.pump || holding || !!inventory.hand || canteen.holding, st.crouch, !st.grounded, elapsed);
  school.poseCarrier(hero); // v24: bērni zem rokām
  if (holding) syncMovableMeshes();
  if (riding && movables.held.item.cfg.lifter.scoot) poseScooter(movables.held.item);
  hero.root.position.set(st.x, st.feet + (riding ? movables.held.item.cfg.lifter.deck : 0), st.z);
  hero.root.rotation.y = st.yaw + Math.PI;

  // vārti
  if (doorT !== doorTarget) {
    const sp = dt / layout.hangarDoor.openSeconds;
    doorT = doorTarget > doorT ? Math.min(doorTarget, doorT + sp) : Math.max(doorTarget, doorT - sp);
    world.hangarDoor.set(doorT);
  }
  // v20: vērtnes paceļas – sadursmes apakšmala seko sekciju apakšmalai (zem tās var iziet, tiklīdz tā ir virs galvas)
  for (const d of model.dynamic) {
    if (d.kind !== 'hangarDoor') continue;
    if (layout.hangarDoor.mode === 'lift') {
      d.y0 = layout.hangarDoor.height * doorT;
      d.active = doorT < 0.999;
    } else d.active = doorT < 0.98;
  }

  cam.update(dt, st.x, st.feet, st.z, st.height);
  // tēlu paslēpj tikai pirmajā personā vai ja kamera iespiesta pašā galvā (pie sienas – pleca skats paliek)
  const headDist = Math.hypot(camera.position.x - st.x, camera.position.y - (st.feet + st.height * 0.9), camera.position.z - st.z);
  hero.root.visible = !cam.firstPerson && headDist > 0.3;
  // tuvu pie šķēršļa tēls kļūst caurspīdīgs, lai neaizsegtu skatu (bet paliek redzams)
  const fade = THREE.MathUtils.clamp((cam.actual - 0.6) / 1.2, 0, 1);
  hero.setOpacity(Math.round((0.3 + 0.7 * fade) * 20) / 20);

  // durvis, tēli, kvests
  updateAccessDoors(dt);
  updateGates(dt);
  updateTilts(dt);
  if (lifters.update(dt)) syncLifters();
  const craneMoved = cranes.update(dt);
  if (craneMoved.length) syncCranes(craneMoved);
  updateAircraftDoors(dt);
  npcs.update(dt, elapsed, st);
  ambient.update(dt, elapsed, st);
  office13.update(dt, elapsed, st, camera);
  financeLaundry.update(dt, elapsed, st);
  qaTablet.update(dt, elapsed, st);
  mechRush.update(dt, elapsed, st);
  canteen.update(dt);
  aquarium.update(dt, elapsed, st);
  updateReception(dt);
  school.update(dt, elapsed);
  meetingRoom.update(dt, elapsed, st);
  const raceEv = race.update(dt, elapsed, st);
  if (raceEv?.type === 'cp') flash('msg.race.cp', { n: raceEv.cp + 1, total: RACE.checkpoints.length }, 1.5);
  if (race.active || raceEv) { raceHudT -= dt; if (raceHudT <= 0 || raceEv) { raceHudT = 0.1; renderQuest(); } }
  updateAnimatedScreens(dt, st);
  checkDialogRange();
  const eHeld = keys.has('KeyE') && !dialog.isOpen();
  const eNow = ePressed && !dialog.isOpen();
  ePressed = false;
  const gNow = gPressed && !dialog.isOpen();
  const fNow = fPressed && !dialog.isOpen();
  gPressed = false;
  fPressed = false;
  // prioritāte: turētais objekts → kvesta mērķis → tēls → durvis → darbu dēlis → satveršana
  let prompt = '';
  let hf = 0;
  const qa = runner.active ? runner.update(dt, { ePressed: !holding && eNow, eHeld: !holding && eHeld }) : null;
  renderQuestIfChanged();
  const mqa = !holding ? school.interaction(st) : null; // v24: noķert bērnu / „Set down”
  const handsBusy = inventory.pump || school.carrying() > 0 || canteen.holding;
  // v26: ēdnīcas šķīvis (paņemt → ēdiens → kase → nolikt atpakaļ); citi priekšmeti rokās – šķīvi paņemt nevar
  const cta = !holding && st.grounded ? canteen.interaction(st, inventory.pump || !!inventory.hand || school.carrying() > 0) : null;
  const aqa = !holding && st.grounded && !cta ? aquarium.interaction(st) : null; // v28: akvārija barošana
  if (dialog.isOpen()) {
    prompt = '';
  } else if (movables.held?.ride && race.active) {
    // v27: sacīkstes – nokāpt nevar (X – iziet, R – atpakaļ trasē)
    prompt = t(race.state === 'countdown' ? 'interact.race.countdown' : 'interact.race.riding', { speed: (lastRide?.speed || 0).toFixed(1) });
  } else if (movables.held?.ride) {
    // v20: brauc ar paletes pacēlāju – G nokāpt, F dakšas
    const it = movables.held.item;
    prompt = it.cfg.lifter.scoot ? t('interact.jack.riding', { speed: (lastRide?.speed || 0).toFixed(1) }) : t('interact.lifter.riding', { box: it.boxId || '' });
    if (fNow) toggleForks(it);
    if (gNow || eNow) dismountLifter();
  } else if (movables.held) {
    // (kvesta epizode var objektu atņemt šajā pašā kadrā – tāpēc pārbauda vēlreiz)
    const it = movables.held.item;
    prompt = it.cfg.lifter ? t('interact.lifter.holding', { box: it.boxId || '' }) : t(it.cfg.crew > 1 ? 'interact.releaseCrew' : 'interact.release');
    if (it.cfg.lifter && fNow) toggleForks(it);
    if (it.cfg.lifter && gNow) mountLifter(it);
    else if (eNow) releaseHeld();
  } else if (qa?.prompt && runner.active && runner.step) {
    // (kvests var beigties šajā pašā kadrā – piem., turot E pēdējā solī – tad uzvednes vairs nav)
    const s = runner.step;
    const key = `quest.${runner.active.id}.${s.id}.prompt`;
    prompt = t(i18n.has(key) ? key : 'interact.fallback');
    hf = qa.hold || 0;
  } else if (mqa && !qa?.consumed) {
    prompt = t(mqa.key, mqa.params);
    if (eNow) mqa.act();
  } else if (cta && !qa?.consumed) {
    prompt = t(cta.key);
    if (eNow && cta.act) cta.act();
  } else if (aqa && !qa?.consumed) {
    prompt = t(aqa.key);
    if (eNow && aqa.act) aqa.act();
  } else if (!qa?.consumed) {
    const talk = npcs.nearestTalk(st.x, st.z, st.feet);
    const door = !talk && nearestAccessDoor();
    const acDoor = !talk && !door ? nearestManualDoor() : null;
    // v21: platformas pults (uz klāja) un noņemamā margas posms
    const liftCtl = !talk && !door && !acDoor && st.grounded ? liftDecks.nearest(st.x, st.z, st.feet) : null;
    const railId = !talk && !door && !acDoor && !liftCtl && st.grounded ? nearestRail() : null;
    const board = !talk && !door && !acDoor && !liftCtl && !railId && Math.hypot(st.x - JOB_BOARD.x, st.z - JOB_BOARD.z) <= JOB_BOARD.r && Math.abs(st.feet - Y[JOB_BOARD.level]) < 0.6;
    const gate = !talk && !door && !acDoor && !liftCtl && !railId && !board ? nearestGate() : null;
    const pick = !talk && !door && !acDoor && !board && !gate && !handsBusy && !inventory.hand && st.grounded ? nearestPickable() : null;
    const drop = !talk && !door && !acDoor && !board && !gate && inventory.hand && st.grounded;
    const grip = !talk && !door && !acDoor && !board && !gate && !pick && !drop && !handsBusy && st.grounded ? movables.nearestGrip(st.x, st.z, st.feet) : null;
    // v20: paletes pacēlājs tuvumā – E stumt (satvert), G uzkāpt
    const lift = !talk && !door && !acDoor && !board && !gate && !pick && !drop && !handsBusy && st.grounded ? lifters.nearest(st.x, st.z, st.feet) : null;
    if (talk) {
      prompt = t('interact.talk', { name: t(`npc.${talk.npc.id}.name`) });
      if (eNow) talkTo(talk.npc);
    } else if (door) {
      prompt = t(access.doorAction(door.rule, access.inside(door.rule, st.x, st.z, st.feet)).promptKey);
      if (eNow) useAccessDoor(door);
    } else if (acDoor) {
      prompt = t(manualOpen.has(acDoor.id) ? 'interact.acDoorClose' : 'interact.acDoorOpen', { door: `${acDoor.aircraft} ${acDoor.door}` });
      if (eNow) toggleAircraftDoor(acDoor);
    } else if (liftCtl) {
      const a = liftDecks.nextAction(liftCtl);
      prompt = t(`interact.lift.${a}`, { id: liftCtl.id, h: (liftCtl.item.y + liftCtl.h).toFixed(2) });
      if (eNow) useLift(liftCtl);
    } else if (railId) {
      prompt = t(removableRails.get(railId).entry.active ? 'interact.rail.remove' : 'interact.rail.restore');
      if (eNow) toggleRail(railId);
    } else if (board) {
      prompt = t('interact.jobs');
      if (eNow) openJobs();
    } else if (gate) {
      prompt = t(gate.target > 0.5 ? 'interact.gateClose' : 'interact.gateOpen');
      if (eNow) toggleGate(gate);
    } else if (pick) {
      prompt = t('interact.pick', { name: t(`item.${pickDefs.get(pick.id).kind}`) });
      if (eNow) pickUp(pick.id);
    } else if (drop) {
      const kind = pickDefs.get(inventory.hand).kind;
      prompt = t(freeSlotNear(kind) ? 'interact.putBack' : 'interact.drop', { name: t(`item.${kind}`) });
      if (eNow) putDown();
    } else if (lift && (!grip || grip.item === lift)) {
      prompt = t(lift.cfg.lifter.scoot ? 'interact.jack.near' : 'interact.lifter.near', { name: t(`movable.${lift.type}`), id: lift.id });
      if (gNow) mountLifter(lift);
      else if (eNow && grip) tryGrab(grip);
    } else if (grip) {
      const v = grip.item.cfg.variant;
      const mk = v && i18n.has(`movable.${grip.item.type}.${v}`) ? `movable.${grip.item.type}.${v}` : `movable.${grip.item.type}`;
      prompt = t('interact.grab', { name: t(mk) });
      if (eNow) tryGrab(grip);
    }
  }
  promptEl.textContent = prompt;
  promptEl.classList.toggle('hidden', !prompt);
  holdEl.classList.toggle('hidden', !(prompt && hf > 0));
  holdFill.style.width = `${(hf * 100).toFixed(0)}%`;

  const target = (race.active && race.target()) || (school.active && school.target()) || runner.target();
  world.marker.visible = !!target && !dialog.isOpen();
  if (target) {
    world.marker.position.set(target.x, (target.feet ?? Y[target.level ?? 0]) + 0.02, target.z);
    world.marker.userData.cone.position.y = 2.4 + Math.sin(elapsed * 3) * 0.2;
    world.marker.userData.cone.rotation.y = elapsed;
  }
  platformCrew.update();
  const pj = platformCrew.job;
  homeMesh.visible = !!pj && !platformCrew.atHome(pj.item);
  if (homeMesh.visible) {
    const h = platformCrew.home.get(pj.item.id);
    homeMesh.position.set(h.x, pj.item.y, h.z);
    homeMesh.rotation.y = h.angle;
  }
  const ps = runner.step;
  zoneMesh.visible = ps?.type === 'crewPush';
  if (zoneMesh.visible) {
    zoneMesh.position.set(ps.zone.x, 0, ps.zone.z);
    zoneMesh.rotation.y = (ps.zone.angleDeg * Math.PI) / 180;
  }

  saveTimer -= dt;
  if (saveTimer <= 0) { saveTimer = 5; saveNow(); }

  if (flashTimer > 0) {
    flashTimer -= dt;
    if (flashTimer <= 0) flashEl.classList.add('hidden');
  }

  const lv = st.feet > Y[1] - 0.6 ? 1 : 0;
  statusEl.textContent = t('ui.status', {
    state: t(`state.${moveState}`),
    x: st.x.toFixed(1), z: st.z.toFixed(1), y: st.feet.toFixed(2), level: lv,
    camera: cam.firstPerson ? t('ui.camera.firstPerson')
      : t('ui.camera.distance', { actual: cam.actual.toFixed(1), desired: cam.distance.toFixed(1) }) + (cam.blocked ? t('ui.camera.blocked') : ''),
    door: t(doorT >= 0.98 ? 'ui.door.open' : doorT <= 0.02 ? 'ui.door.closed' : 'ui.door.moving'),
  });
  if (!mapboxEl.classList.contains('hidden')) minimap.draw(st, target ? { x: target.x, z: target.z, level: target.level ?? 0 } : null, Y, doorT >= 0.98, mapTargetEl.checked, elapsed);

  if (topView.enabled) topView.render(renderer, scene);
  else renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  cam.resize();
  topView.resize();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Konsolei / atkļūdošanai un automātiskajai izspēlei
window.hangar = {
  layout, model, physics, player: st, cam, camCollider, inventory, PLAYER, CAMERA, i18n, renderer, scene, world,
  school,
  office13, reception, receptionNpc,
  financeLaundry, qaTablet, mechRush, canteen,
  // v28: akvārijs, ielāde / izvēlne / profils
  aquarium,
  aquariumState: () => aquarium.snapshot(),
  office13State: () => office13.snapshot(),
  runtime,
  menuState: () => runtime.menuState?.() ?? null,
  profile: () => ({ ...runtime.profile, saveKey: storage.key, cloud: runtime.cloudStatus, uploads: { ...runtime.uploads } }),
  // v27: Meeting room slaids, sacīkstes
  meetingRoom, race,
  raceOffer: () => openRaceOffer(),
  raceStart: () => startRace(),
  raceRespawn: () => raceRespawn(),
  raceState: () => race.snapshot(st),
  meetingState: () => meetingRoom.snapshot(),
  movables, access, npcs, ambient, openCheckrunner, accessDoors, saveNow, runner, dialog, defects, aircraftDoors, aircraftDoorState, hero, openJobs,
  outfit: () => outfit,
  readSave: () => (storage ? readSave(storage, layout.version) : null),
  grabNearest: () => { const g = movables.nearestGrip(st.x, st.z, st.feet, 3); if (g) tryGrab(g); return g ? { id: g.item.id, gi: g.gi } : null; },
  release: releaseHeld,
  talk: (id) => { const n = npcs.byId(id); if (n) talkTo(n); return n?.lastText ?? null; },
  doorUse: (id) => { const d = accessDoors.find((q) => q.id === id); return d ? useAccessDoor(d) : null; },
  prompt: () => promptEl.textContent,
  runChecks: () => formatReport(runAllChecks(layout)),
  unstuck,
  topView,
  /** Drošības aprīkojums (stabili id): ugunsdzēšamie aparāti un aptieciņas; safetyTarget(id) – kvesta mērķis. */
  safety: () => model.safety.map((s) => ({ id: s.id, kind: s.kind, level: s.level, x: s.x, z: s.z, wall: s.wall, access: { x: s.access.x, z: s.access.z } })),
  safetyTarget: (id) => safetyTarget(layout, id),
  plates: () => world.plates,
  /** v18: vārtiņi, paņemamie priekšmeti, tvertņu sasvēršanās (pārbaudei pārlūkā). */
  gates: () => gateStates.map((s) => ({ id: s.g.id, t: +s.t.toFixed(2), target: s.target, blocking: s.g.entry.active, x: s.g.x, z: s.g.z })),
  pickState: () => ({ hand: inventory.hand, items: Object.fromEntries([...pickPos].map(([id, q]) => [id, { ...q, inHand: id === inventory.hand }])) }),
  tilts: () => Object.fromEntries(movables.items.filter((i) => i.cfg.tilt).map((i) => [i.id, +(i.tilt || 0).toFixed(3)])),
  interact: () => { ePressed = true; },
  /** v19: ieejas platformas un ar roku atveramās durvis. */
  entryDoors: () => aircraftDoors.filter((d) => manualDock(d)).map((d) => ({ id: d.id, x: +d.x.toFixed(2), z: +d.z.toFixed(2), sill: d.sill, platform: aircraftDoorState.get(d.id).docked, open: manualOpen.has(d.id), t: +aircraftDoorState.get(d.id).t.toFixed(2), blocking: d.entry.active })),
  dialogRange: () => ({ open: dialog.isOpen(), inRange: dialog.isOpen() ? inDialogRange() : null, anchor: dialog.anchor() }),
  // v20: paletes pacēlāji, celtņi, vārti, kvestu panelis (pārbaudei pārlūkā un vēlākiem kvestiem)
  lifters,
  cranes,
  // v21: paceļamie klāji, noņemamās margas, pacelta lidmašīna (pārbaudei pārlūkā)
  liftDecks,
  // v22: R2/L2 pārvietošana ar brigādi
  platformCrew,
  crewState: () => ({ ...platformCrew.snapshot(), held: movables.held?.item.id ?? null, crew: npcs.crew.map((n) => ({ id: n.id, x: +n.x.toFixed(2), z: +n.z.toFixed(2), mode: n.mode, visible: n.visible })) }),
  openPlatformDesk: (id) => { const n = npcs.byId(id); if (n) openPlatformDesk(n); return !!n; },
  platformPose: (id) => { const it = movables.byId.get(id); return it ? { x: it.x, z: it.z, angle: it.angle } : null; },
  dockState: () => movables.items.filter((it) => it.cfg.crewCall).map((it) => ({ id: it.id, door: movables.dockedDoor(it, aircraftDoors)?.id ?? null })),
  liftState: () => liftDecks.snapshot(),
  liftCommand: (id, action) => { const d = liftDecks.byId.get(id); return d ? useLift(d, action) : null; },
  railState: () => Object.fromEntries([...removableRails].map(([id, r]) => [id, { active: r.entry.active, visible: world.removableRails.get(id)?.group.visible, z: [r.entry.z0, r.entry.z1] }])),
  toggleRail,
  clickAim: (x = 0, y = 0) => clickAim({ x, y }),
  aircraftLift: () => layout.aircraft.map((a) => ({ id: a.id, lift: a.lift || 0, groupY: aircraftGroups.get(a.id)?.position.y ?? null, sills: model.aircraft.find((q) => q.id === a.id).doors.map((d) => [d.door, d.sill]) })),
  craneParts: (id) => {
    const p = world.cranes.get(id)?.parts;
    return p ? { runwayRails: p.runwayRails.map((r) => r.name), bridge: p.bridge.name, trolley: p.trolley.name, hook: p.hook.name, hookBlock: p.hookBlock.name } : null;
  },
  lifterState: () => lifters.lifters.map((it) => ({ id: it.id, type: it.type, x: +it.x.toFixed(3), z: +it.z.toFixed(3), angle: +it.angle.toFixed(4), forkT: +it.forkT.toFixed(2), load: it.load, ridden: !!it.ridden, box: it.boxId, vel: +(it.vel || 0).toFixed(2) })),
  // v23: animētie ekrāni un pēdējā brauciena kadrs (rokas paletes rati)
  screens: animatedScreenState,
  elapsed: () => elapsed,
  screenCanvas: (k) => animatedScreenCanvas(k)?.toDataURL() ?? null,
  /** Pārbaudei: animēto ekrānu atjaunināšana ieslēgta / izslēgta (FPS salīdzinājumam). */
  screenUpdates: (on) => setScreenSites(on ? SCREEN_SITES : []),
  lastRide: () => (lastRide ? { speed: +lastRide.speed?.toFixed(2), blocked: lastRide.blocked, hitSpeed: lastRide.hitSpeed, kicking: lastRide.kicking } : null),
  boxState: () => [...lifters.boxes.values()].map((b) => ({ id: b.id, ...lifters.boxPose(b), carriedBy: b.carriedBy, blocking: b.entry.active })),
  mountLifter: (id) => mountLifter(lifters.byId.get(id)),
  dismountLifter: () => dismountLifter(),
  toggleForks: (id) => toggleForks(lifters.byId.get(id) || movables.held?.item),
  pressKey: (code) => { if (code === 'KeyG') gPressed = true; if (code === 'KeyF') fPressed = true; if (code === 'KeyE') ePressed = true; },
  hangarDoorState: () => {
    const d = model.dynamic.find((q) => q.kind === 'hangarDoor');
    return { t: +doorT.toFixed(3), target: doorTarget, bottomY: +(d.y0 || 0).toFixed(2), blocking: d.active, mode: layout.hangarDoor.mode };
  },
  setDoor: (open) => { doorTarget = open ? 1 : 0; },
  questPanel: {
    open: () => openQuestPanel(),
    close: () => closeQuestPanel(false),
    isOpen: () => questPanel.isOpen(),
    entries: () => questEntries(runner, { quests: QUESTS, chain: INTRO_CHAIN, jobs: JOBS }),
    text: () => document.getElementById('questPanel').innerText,
    tab: (name) => questPanel.setTab(name),
    miniquests: () => miniquestEntries(MINIQUESTS),
    races: () => race.entries(),
  },
  structures: () => model.structures.map((s) => ({ id: s.id, x: s.x, z: s.z, deckH: s.deckH })),
  /** Kurš plānojums ir ielādēts (pārbaudei pēc pārlādes). */
  layoutInfo: () => ({
    id: layout.id, version: layout.version, hash: layoutHash,
    hall: { x: layout.hall.x, z: layout.hall.z }, building: layout.building,
    aircraft: layout.aircraft.map((a) => ({ id: a.id, nose: a.nose, heading: a.heading })),
    equipment: layout.equipment.length, stairs: layout.stairs.length, rooms: layout.rooms.length,
  }),
  /** Pašlaik uzzīmētais 3D uzraksts ar doto valodu atslēgu (piem., 'world.room.1.34'). */
  labelText: (key) => {
    let out = null;
    world.root.traverse((g) => {
      const spec = g.userData.i18nText;
      if (out === null && spec?.lines.some((l) => l.key === key)) out = spec.current.join(' | ');
    });
    return out;
  },
  state: () => {
    const head = new THREE.Vector3(st.x, st.feet + st.height * 0.6, st.z).project(camera);
    return {
      x: st.x, z: st.z, feet: st.feet, vy: st.vy, grounded: st.grounded, crouch: st.crouch, height: st.height,
      speed: Math.hypot(st.vx, st.vz), moveState, yaw: st.yaw,
      bodyY: hero.body.position.y,
      quest: runner.active?.id ?? null, step: runner.step?.id ?? null, questIndex: runner.active?.index ?? -1, completed: [...runner.completed], flags: { ...runner.flags },
      carrying: inventory.pump, outfit, dialog: dialog.state(), defects: defects.serialize(),
      aircraftDoors: Object.fromEntries([...aircraftDoorState].filter(([, v]) => v.docked || v.t > 0).map(([k, v]) => [k, { t: +v.t.toFixed(2), docked: v.docked }])),
      cam: {
        yaw: cam.yaw, pitch: cam.pitch, desired: cam.distance, actual: cam.actual, blocked: cam.blocked, hitKind: cam.hitKind,
        firstPerson: cam.firstPerson,
        pos: { x: camera.position.x, y: camera.position.y, z: camera.position.z },
        inside: camCollider.pointInside(camera.position, 0.02)?.kind ?? null,
      },
      heroVisible: hero.root.visible,
      heroOpacity: hero.opacity ?? 1,
      worldPumpOpaque: (() => { let ok = true; world.pump.traverse((o) => { if (o.material?.transparent) ok = false; }); return ok; })(),
      heroNdc: { x: head.x, y: head.y, z: head.z },
      mapMarker: minimap.lastMarker ?? null,
      mapToggle: mapTargetEl.checked,
      lang: i18n.language,
      missingKeys: [...i18n.missing],
      marker3d: world.marker.visible,
      held: movables.held ? movables.held.item.id : null,
      access: Object.fromEntries(Object.keys(layout.accessRules || {}).map((r) => [r, access.state(r)])),
      doors: Object.fromEntries(accessDoors.map((d) => [d.id, { t: d.t, blocking: d.entry.active }])),
    };
  },
  setCamera: (yaw, pitch, dist) => {
    if (yaw != null) cam.yaw = yaw;
    if (pitch != null) cam.pitch = pitch;
    if (dist != null) cam.distance = dist;
  },
  teleport: (x, z, level = 0) => {
    Object.assign(st, { x, z, feet: physics.floorAt(x, z, Y[level]), vy: 0, vx: 0, vz: 0, grounded: true });
    cam.initialized = false;
  },
  /** Ceļš no tēla līdz punktam (BFS ar spēlētāja fiziku). */
  pathTo: (x, z, level = 0, r = 1.0, feet = null) => {
    const ty = feet ?? Y[level];
    const res = bfs(physics, { x: st.x, z: st.z, feet: st.feet },
      (px, pz, f) => Math.abs(f - ty) < 0.05 && Math.hypot(px - x, pz - z) <= r,
      { bounds: navBounds(layout), path: true });
    return res.found ? res.path : null;
  },
  startAutopilot: (path) => { autopilot = { path, i: 0, arrived: false }; },
  autopilotState: () => (autopilot ? { i: autopilot.i, n: autopilot.path.length, arrived: autopilot.arrived } : null),
  stopAutopilot: () => { autopilot = null; },
};

// v16: visu ainas materiālu šeideri sagatavoti jau ielādē – citādi pirmā ieeja zonā ar jaunu materiālu (piem., kabīnes
// stikli) uz brīdi aizķeras (mērījumā 55–63 ms pirmajā reizē, otrajā – nē)
await runtime.step(0.9, 'shaders');
try { renderer.compile(scene, camera); } catch (e) { console.warn('[H04] compile', e); }
runtime.setProgress(1, 'ready');

// v28: sākuma izvēlne virs kustīga angāra fona; spēles cikls sākas pēc izvēles (Play as guest / Google)
await runtime.menu({
  THREE, renderer, scene, i18n, t,
  onPlay: ({ lock }) => {
    if (lock) { overlay.classList.add('hidden'); cam.lock(); } else overlay.classList.remove('hidden');
  },
});
tick();
