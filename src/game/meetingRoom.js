// v27: Meeting room 1 (6/7) – „neveikla slaida maiņa” (Three.js). Stāvokļi – meetingLogic.js, konfigurācija –
// src/config/meetingRoom.js. Sēdošie dalībnieki (CT-67 attendees, layout liveAttendees) un prezentētājs ir dzīvi tēli:
// sarunas laikā skatās uz runātāju / ekrānu, ienākot spēlētājam – pagriež galvas pret viņu. Slaids – kanvas tekstūra
// virs TV-67 ekrāna (divas: 'plan' – Cost Reduction Plan, 'happy' – varavīksnes, vienradži, lidmašīnas).
// Runas burbuļi – NpcSystem statiskie tēli (nebloķē kustību un kameru).
import * as THREE from 'three';
import { Humanoid } from '../render/character.js';
import { MEETING_ROOM } from '../config/meetingRoom.js';
import { MeetingSlideLogic } from './meetingLogic.js';
import { yawTo, angleDelta } from './sceneLogic.js';

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const turnTo = (cur, want, dt, rate) => cur + angleDelta(cur, want) * Math.min(1, dt * rate);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Sēdvietas (tā pati formula kā propsV20.conferenceTable) – pasaules koordinātās (galds bez pagrieziena). */
export function conferenceSeats(e) {
  const tw = e.w - 1.3;
  const td = e.d - 1.5;
  const n = 7;
  const seats = [];
  for (let i = 0; i < n; i++) seats.push({ x: -tw / 2 + (tw * (i + 0.5)) / n, z: -td / 2 - 0.42, yaw: 0 });
  for (let i = 0; i < n; i++) seats.push({ x: -tw / 2 + (tw * (i + 0.5)) / n, z: td / 2 + 0.42, yaw: Math.PI });
  seats.push({ x: -tw / 2 - 0.42, z: 0, yaw: Math.PI / 2 }, { x: tw / 2 + 0.42, z: 0, yaw: -Math.PI / 2 });
  return seats.map((s) => ({ x: e.x + s.x + Math.sin(s.yaw) * 0.05, z: e.z + s.z + Math.cos(s.yaw) * 0.05, yaw: s.yaw }));
}

// ------------------------------------------------------------------ slaidi (kanvas)
function wrapLines(g, text, maxW) {
  const words = String(text).split(' ');
  const out = [];
  let cur = '';
  for (const w of words) {
    const tryS = cur ? `${cur} ${w}` : w;
    if (g.measureText(tryS).width > maxW && cur) { out.push(cur); cur = w; } else cur = tryS;
  }
  if (cur) out.push(cur);
  return out;
}

export function drawPlanSlide(c, t, keys) {
  const g = c.getContext('2d');
  const W = c.width;
  const H = c.height;
  g.fillStyle = '#f7f8fa';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#1d4f91';
  g.fillRect(0, 0, W, 118);
  g.fillStyle = '#ffffff';
  g.font = 'bold 60px system-ui, sans-serif';
  g.textBaseline = 'middle';
  const title = wrapLines(g, t(keys.title), W - 80);
  g.fillText(title[0] || '', 40, 60);
  g.fillStyle = '#c0392b';
  g.fillRect(0, 118, W, 8);
  g.fillStyle = '#1b1b1b';
  g.font = '50px system-ui, sans-serif';
  keys.bullets.forEach((k, i) => {
    const y = 210 + i * 100;
    g.fillStyle = '#c0392b';
    g.beginPath();
    g.arc(70, y, 12, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#1b1b1b';
    g.fillText(t(k), 105, y);
  });
  // lejupejošs grafiks labajā apakšā (izmaksas ↓)
  g.strokeStyle = '#7f8c8d';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(720, 470); g.lineTo(980, 470); g.moveTo(720, 470); g.lineTo(720, 330);
  g.stroke();
  g.strokeStyle = '#c0392b';
  g.lineWidth = 7;
  g.beginPath();
  g.moveTo(735, 345); g.lineTo(800, 380); g.lineTo(860, 372); g.lineTo(930, 450); g.lineTo(965, 455);
  g.stroke();
  g.fillStyle = '#95a5a6';
  g.font = '22px system-ui, sans-serif';
  g.fillText('CONFIDENTIAL · Q4', 40, H - 28);
}

function unicorn(g, x, y, s, flip = 1) {
  g.save();
  g.translate(x, y);
  g.scale(s * flip, s);
  g.fillStyle = '#ffffff';
  g.strokeStyle = '#d9c7e8';
  g.lineWidth = 3;
  g.beginPath(); g.ellipse(0, 0, 60, 32, 0, 0, Math.PI * 2); g.fill(); g.stroke(); // ķermenis
  for (const lx of [-38, -18, 22, 42]) { g.fillRect(lx - 6, 20, 12, 48); g.strokeRect(lx - 6, 20, 12, 48); }
  g.beginPath(); g.ellipse(62, -36, 26, 18, -0.5, 0, Math.PI * 2); g.fill(); g.stroke(); // galva
  g.fillRect(44, -30, 20, 34);
  g.fillStyle = '#f5c518';
  g.beginPath(); g.moveTo(70, -52); g.lineTo(92, -96); g.lineTo(80, -48); g.closePath(); g.fill(); // rags
  const mane = ['#e74c3c', '#f39c12', '#f1c40f', '#2ecc71', '#3498db', '#9b59b6'];
  mane.forEach((col, i) => { g.fillStyle = col; g.beginPath(); g.ellipse(40 - i * 6, -40 + i * 7, 9, 14, 0.6, 0, Math.PI * 2); g.fill(); });
  mane.forEach((col, i) => { g.fillStyle = col; g.beginPath(); g.ellipse(-62 - i * 3, -6 + i * 6, 7, 16, -0.4, 0, Math.PI * 2); g.fill(); }); // aste
  g.fillStyle = '#1b1b1b';
  g.beginPath(); g.arc(70, -40, 3.5, 0, Math.PI * 2); g.fill();
  g.restore();
}

function plane(g, x, y, s, rot = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.scale(s, s);
  g.fillStyle = '#ffffff';
  g.strokeStyle = '#2c3e50';
  g.lineWidth = 3;
  g.beginPath(); g.ellipse(0, 0, 80, 13, 0, 0, Math.PI * 2); g.fill(); g.stroke(); // fizelāža
  g.beginPath(); g.moveTo(-10, 0); g.lineTo(-40, 48); g.lineTo(-22, 48); g.lineTo(22, 4); g.closePath(); g.fill(); g.stroke(); // spārns
  g.beginPath(); g.moveTo(-62, -4); g.lineTo(-80, -38); g.lineTo(-68, -38); g.lineTo(-50, -6); g.closePath(); g.fill(); g.stroke(); // stabilizators
  g.fillStyle = '#1d4f91';
  for (let i = 0; i < 7; i++) g.fillRect(-30 + i * 12, -5, 6, 5);
  g.restore();
}

export function drawHappySlide(c, t, keys) {
  const g = c.getContext('2d');
  const W = c.width;
  const H = c.height;
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#8fd3ff');
  sky.addColorStop(1, '#e8f8ff');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  // varavīksne
  const rb = ['#e74c3c', '#f39c12', '#f1c40f', '#2ecc71', '#3498db', '#9b59b6'];
  g.lineWidth = 26;
  rb.forEach((col, i) => { g.strokeStyle = col; g.beginPath(); g.arc(W / 2, H + 60, 430 - i * 26, Math.PI, 0); g.stroke(); });
  // otrā mazā varavīksne
  g.lineWidth = 10;
  rb.forEach((col, i) => { g.strokeStyle = col; g.beginPath(); g.arc(150, 230, 110 - i * 10, Math.PI, 0); g.stroke(); });
  // saule un mākoņi
  g.fillStyle = '#ffd400';
  g.beginPath(); g.arc(W - 110, 95, 55, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffffff';
  for (const [x, y, r] of [[250, 90, 34], [285, 80, 40], [322, 92, 30], [690, 150, 26], [720, 140, 32], [752, 152, 24]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  plane(g, 560, 110, 1.0, -0.12);
  plane(g, 860, 250, 0.6, -0.25);
  plane(g, 330, 190, 0.45, 0.05);
  unicorn(g, 300, 410, 1.0, 1);
  unicorn(g, 760, 420, 0.85, -1);
  // zvaigznītes
  g.fillStyle = '#ff69b4';
  for (const [x, y] of [[480, 300], [520, 260], [610, 330], [90, 120], [940, 380]]) { g.beginPath(); g.arc(x, y, 7, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#1d4f91';
  g.font = 'bold 46px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(t(keys.happy), W / 2, H - 40);
  g.textAlign = 'left';
}

export class MeetingRoomScene {
  constructor({ scene, layout, npcs = null, t = (k) => k, cfg = MEETING_ROOM }) {
    this.cfg = cfg;
    this.t = t;
    this.npcs = npcs;
    this.feet = layout.levels.y[cfg.level];
    const table = layout.equipment.find((e) => e.id === cfg.table);
    const screen = layout.equipment.find((e) => e.id === cfg.screen);
    this.disabled = !table || !screen;
    this.logic = new MeetingSlideLogic(cfg);
    this.log = [];
    if (this.disabled) return;
    this.root = new THREE.Group();
    this.root.name = 'v27-meeting';
    this.root.userData.noBatch = true;
    scene.add(this.root);
    // dalībnieki
    const seats = conferenceSeats(table);
    this.attendees = (table.attendees || []).map((a, k) => {
      const s = seats[a.seat];
      const h = new Humanoid(a.look);
      h.sit(0.48);
      h.root.position.set(s.x, this.feet, s.z);
      h.root.rotation.y = s.yaw;
      h.root.name = `v27-mtg-attendee-${k}`;
      this.root.add(h.root);
      const bubble = npcs ? npcs.addStatic({ id: `MTG-A${k}`, x: s.x, z: s.z, feet: this.feet, bubbleY: 1.35 }) : null;
      return { h, x: s.x, z: s.z, yaw: s.yaw, bubble, phase: k * 1.7, headY: 0, torsoY: 0 };
    });
    // prezentētājs ar pulti
    const P = cfg.presenter;
    const ph = new Humanoid(P.look);
    ph.root.name = 'v27-mtg-presenter';
    ph.root.position.set(P.x, this.feet, P.z);
    this.homeYaw = (P.yawDeg * Math.PI) / 180;
    ph.root.rotation.y = this.homeYaw;
    this.root.add(ph.root);
    const clicker = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.11, 0.025), new THREE.MeshLambertMaterial({ color: 0x1b1b1b }));
    clicker.name = 'v27-clicker';
    clicker.position.set(0, -0.05, 0.03);
    ph.rightHand.add(clicker);
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.012), new THREE.MeshBasicMaterial({ color: 0xff2020 }));
    led.position.set(0, -0.1, 0.045);
    led.visible = false;
    ph.rightHand.add(led);
    this.led = led;
    this.presenter = { h: ph, x: P.x, z: P.z, bubble: npcs ? npcs.addStatic({ id: P.id, x: P.x, z: P.z, feet: this.feet, bubbleY: 1.95 }) : null };
    // slaids virs TV-67 ekrāna (ekrāna priekša – lokālais +v; pagrieziens rot)
    const a = ((screen.rot || 0) * Math.PI) / 180;
    const sw = (screen.w || 2.0) - 0.1;
    const sh = (screen.h || 1.15) - 0.1;
    const y0 = screen.mountY ?? 1.1;
    this.canvases = { plan: document.createElement('canvas'), happy: document.createElement('canvas') };
    this.textures = {};
    for (const k of ['plan', 'happy']) {
      this.canvases[k].width = 1024;
      this.canvases[k].height = 512;
      this.textures[k] = new THREE.CanvasTexture(this.canvases[k]);
      this.textures[k].colorSpace = THREE.SRGBColorSpace;
    }
    // nedaudz priekšā TV-67 tekstam (citādi dziļuma „cīņa” ar apvienoto ekrāna mešu)
    this.slideMat = new THREE.MeshBasicMaterial({ map: this.textures.plan, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    this.slide = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), this.slideMat);
    this.slide.name = 'v27-slide';
    this.slide.position.set(screen.x + Math.sin(a) * 0.085, this.feet + y0 + (screen.h || 1.15) / 2, screen.z + Math.cos(a) * 0.085);
    this.slide.rotation.y = a;
    this.root.add(this.slide);
    this.screenPos = { x: screen.x, z: screen.z };
    this.redraw();
    this.shown = 'plan';
    this.time = 0;
  }

  /** Slaidu teksti pašreizējā valodā. */
  redraw() {
    if (this.disabled) return;
    drawPlanSlide(this.canvases.plan, this.t, this.cfg.slideKeys);
    drawHappySlide(this.canvases.happy, this.t, this.cfg.slideKeys);
    this.textures.plan.needsUpdate = true;
    this.textures.happy.needsUpdate = true;
  }

  inside(player) {
    const r = this.cfg.room;
    const m = this.cfg.inset;
    return Math.abs(player.feet - this.feet) < 0.8 && player.x > r.x[0] + m && player.x < r.x[1] - m && player.z > r.z[0] + m && player.z < r.z[1] - m;
  }

  speaker(id) {
    return id === 'presenter' ? this.presenter : this.attendees[id];
  }

  say(who, key, secs) {
    const s = this.speaker(who);
    if (!s?.bubble || !this.npcs) return;
    const name = who === 'presenter' ? this.t(this.cfg.nameKey) : null;
    this.npcs.say(s.bubble, this.t(key), secs, name);
    s.talkUntil = this.time + secs;
    this.lastSpeaker = who;
  }

  hush() {
    for (const s of [this.presenter, ...this.attendees]) {
      if (s.bubble) { s.bubble.bubbleTimer = 0; s.bubble.bubble?.classList.add('hidden'); }
      s.talkUntil = 0;
    }
  }

  setSlide(k) {
    this.shown = k;
    this.slideMat.map = this.textures[k];
    this.slideMat.needsUpdate = true;
  }

  update(dt, now, player) {
    if (this.disabled) return;
    this.time = now;
    const C = this.cfg;
    const inside = this.inside(player);
    const events = this.logic.update(dt, inside);
    const near = Math.abs(player.feet - this.feet) < 1.2 && Math.hypot(player.x - 7.6, player.z + 2.5) < C.hearRadius;
    for (const e of events) {
      if (e.type === 'talk') { if (near) this.say(e.speaker, e.key, C.talkSeconds); }
      else if (e.type === 'stop') this.hush();
      else if (e.type === 'click') { this.setSlide('happy'); this.pressT = 0.25; }
      else if (e.type === 'line') this.say('presenter', e.key, C.lineSeconds);
      else if (e.type === 'restore') { this.hush(); this.setSlide('plan'); }
      this.log.push({ ev: e.type, key: e.key ?? null, at: +now.toFixed(2), inside });
      if (this.log.length > 60) this.log.shift();
    }
    // runas burbuļi redzami tikai tuvumā (statiskos burbuļus citādi rāda caur sienām jebkurā attālumā)
    for (const s of [this.presenter, ...this.attendees]) if (s.bubble) s.bubble.visible = near;
    const far = Math.abs(player.feet - this.feet) > 3 || Math.hypot(player.x - 7.6, player.z + 2.5) > 40;
    this.root.visible = !far;
    if (far) return;
    this.animate(dt, now, player);
  }

  animate(dt, now, player) {
    const L = this.logic;
    const staring = L.staring();
    // dalībnieki: sanāksmē – skatās uz runātāju (vai ekrānu), ienākot spēlētājam – galvas un pleci pret viņu
    for (const a of this.attendees) {
      let tx;
      let tz;
      if (staring) { tx = player.x; tz = player.z; } else {
        const sp = this.lastSpeaker != null && this.speaker(this.lastSpeaker);
        const tgt = sp && sp !== a && (sp.talkUntil || 0) > now ? sp : this.presenter;
        tx = tgt === this.presenter && (Math.sin(now * 0.4 + a.phase) > 0.2) ? this.screenPos.x : tgt.x;
        tz = tgt === this.presenter && (Math.sin(now * 0.4 + a.phase) > 0.2) ? this.screenPos.z : tgt.z;
      }
      const rel = clamp(angleDelta(a.yaw, yawTo(a.x, a.z, tx, tz)), -1.9, 1.9);
      a.headY = turnTo(a.headY, clamp(rel * 0.65, -1.1, 1.1), dt, staring ? 5 : 3);
      a.torsoY = turnTo(a.torsoY, rel * 0.35, dt, staring ? 4 : 2);
      a.h.head.rotation.y = a.headY;
      a.h.torso.rotation.y = a.torsoY;
      const talking = (a.talkUntil || 0) > now;
      a.h.head.rotation.x = staring ? -0.05 : talking ? Math.sin(now * 7 + a.phase) * 0.06 : 0.08 + Math.sin(now * 0.8 + a.phase) * 0.04;
      // runājot – žestikulē ar labo roku; skatoties uz spēlētāju – sastingst
      a.h.rightArm.rotation.x = -0.9 + (talking && !staring ? Math.sin(now * 5 + a.phase) * 0.25 - 0.2 : 0);
    }
    // prezentētājs
    const P = this.presenter;
    const h = P.h;
    h.animate(dt, 0, false, false, false, now);
    let yawWant = this.homeYaw;
    let armX = -0.15;
    let armZ = -0.1;
    let leftX = -0.1;
    if (L.phase === 'meeting') {
      // stāsta: ik pa laikam pagriežas un norāda uz ekrānu
      const point = Math.sin(now * 0.7) > 0.3;
      if (point) { yawWant = yawTo(P.x, P.z, this.screenPos.x, this.screenPos.z); leftX = -1.35; }
      const talking = (P.talkUntil || 0) > now;
      armX = talking ? -0.55 + Math.sin(now * 4) * 0.25 : -0.3;
    } else if (L.phase === 'stare' || L.phase === 'leaving') {
      yawWant = L.phase === 'stare' ? yawTo(P.x, P.z, player.x, player.z) : h.root.rotation.y;
      armX = -0.3; // sastindzis
    } else if (L.phase === 'reach') {
      // lēnām paceļ pulti (ease), pēdējā mirklī – nospiež
      yawWant = yawTo(P.x, P.z, player.x, player.z);
      const k = ease(L.pt / this.cfg.reach);
      armX = -0.3 - 1.05 * k;
      armZ = -0.1 + 0.15 * k;
    } else {
      // line / cheerful: plaši smaidīgi rāda uz jauno slaidu
      yawWant = yawTo(P.x, P.z, (player.x + this.screenPos.x) / 2, (player.z + this.screenPos.z) / 2);
      leftX = -1.45 + Math.sin(now * 3) * 0.08;
      armX = -0.9;
    }
    h.root.rotation.y = turnTo(h.root.rotation.y, yawWant, dt, L.phase === 'reach' ? 1.2 : 2.5);
    if (this.pressT > 0) { this.pressT -= dt; armX -= 0.12; }
    this.led.visible = this.pressT > 0;
    h.rightArm.rotation.set(armX, 0, armZ);
    h.leftArm.rotation.set(leftX, 0, 0.12);
    h.head.rotation.x = L.phase === 'stare' ? 0.06 : 0;
  }

  snapshot() {
    if (this.disabled) return { disabled: true };
    const P = this.presenter.h;
    return {
      ...this.logic.snapshot(), shown: this.shown, visible: this.root.visible,
      presenterArm: +P.rightArm.rotation.x.toFixed(2), presenterYaw: +P.root.rotation.y.toFixed(2),
      attendeeHeads: this.attendees.map((a) => +a.headY.toFixed(2)),
      log: this.log.slice(),
    };
  }
}
