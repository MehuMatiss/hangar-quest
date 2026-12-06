// v14: ainu tēli – nekustīgi NPC ar vienkāršu, atkārtojamu animāciju un tuvumā dzirdamām frāzēm.
//   diners   (ēdnīcas galds) – sēž pie galda, ik pēc brīža pieceļ dakšu pie mutes un košļā
//   occupant (tualetes kabīne) – sēž aiz aizvērtām durvīm ar telefonu; runā no kabīnes
//   user     (pisuārs) – stāv ar muguru pret telpu, runājot pagriež galvu pret kabīni
//   bathers  (pirts lāva) – divi pērēji pamīšus viens otram uzper ar bērzu slotiņu (3 sitieni, pauze, maiņa)
// Vietas un izskats – plānojumā pie mēbelēm (src/layout/h04Layout.js), laiki un frāzes – AMBIENT (src/config/characters.js),
// teksti – valodu failos (amb.*). Runas burbuļi – NpcSystem (addStatic / say). Modelis – render/character.js (Humanoid).
// v15: tualetē un pirtī – sarunas (AMBIENT.*.conversations) caur Conversations (ambientTalk.js) – pa vienai, kad
// spēlētājs tuvumā, ar pauzi starp tām, bez vienas un tās pašas sarunas divreiz pēc kārtas.
import * as THREE from 'three';
import { Humanoid } from '../render/character.js';
import { toWorld } from '../world/obb.js';
import { AMBIENT } from '../config/characters.js';
import { Conversations } from './ambientTalk.js';
import { bundleMesh, BUNDLE } from '../render/propsV18.js';
import { partMesh, warBlast, screenTime } from '../render/propsV23.js';

// v23: papīra lapa (A4) un atvērta mape asistentēm
const PAPER_MAT = new THREE.MeshLambertMaterial({ color: 0xf8f8f4 });
const PAPER_GEO = new THREE.BoxGeometry(0.21, 0.004, 0.297);
function paperSheet() {
  const m = new THREE.Mesh(PAPER_GEO, PAPER_MAT);
  m.name = 'paper';
  return m;
}
/** Atvērta mape: vāki (zili) ar lapām, pāršķiramā lapa (page pivots pie muguriņas, x = 0). */
function openFolder() {
  const g = new THREE.Group();
  g.name = 'open-folder';
  const cover = new THREE.MeshLambertMaterial({ color: 0x1f4e8c });
  for (const s of [-1, 1]) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.008, 0.3), cover);
    c.position.set(s * 0.112, 0, 0);
    c.rotation.z = -s * 0.12;
    g.add(c);
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.012, 0.28), PAPER_MAT);
    p.position.set(s * 0.108, 0.01, 0);
    p.rotation.z = -s * 0.12;
    g.add(p);
  }
  const pivot = new THREE.Group();
  pivot.position.y = 0.018;
  const page = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.003, 0.28), PAPER_MAT);
  page.position.x = 0.1;
  pivot.add(page);
  g.add(pivot);
  g.userData.pivot = pivot;
  return g;
}
const rr = (r, [a, b]) => a + (b - a) * r();
const tmpV = new THREE.Vector3();

// v16: ainu tēlus zīmē tikai, ja spēlētājs ir tuvāk (m) un līdzīgā augstumā
export const AMBIENT_VIEW = { dist: 28, dy: 3.5 };
const rad = (deg) => (deg * Math.PI) / 180;
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

/** Bērzu slotiņa (pirts venik) – kāts gar plaukstas asi (−y), lapu kušķis galā. */
function birchWhisk() {
  const g = new THREE.Group();
  g.name = 'birch-whisk';
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.22, 8), new THREE.MeshLambertMaterial({ color: 0x8b5a2b }));
  handle.position.y = -0.08;
  g.add(handle);
  const leafMat = new THREE.MeshLambertMaterial({ color: 0x4f7a28 });
  const bunch = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), leafMat);
  bunch.scale.set(1, 2.1, 0.7);
  bunch.position.y = -0.38;
  g.add(bunch);
  const leaf = new THREE.MeshLambertMaterial({ color: 0x6b9a35 });
  for (let i = 0; i < 7; i++) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.1, 0.01), leaf);
    const a = (i / 7) * Math.PI * 2;
    l.position.set(Math.cos(a) * 0.11, -0.3 - (i % 3) * 0.08, Math.sin(a) * 0.08);
    l.rotation.set(0.3, a, 0.4);
    g.add(l);
  }
  return g;
}

/** v21: paklāja nazis (rokturis + asmens) – labajā rokā. */
function carpetKnife() {
  const g = new THREE.Group();
  g.name = 'carpet-knife';
  const h = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.025), new THREE.MeshLambertMaterial({ color: 0xf2c230 }));
  h.position.y = -0.05;
  g.add(h);
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.05, 0.03), new THREE.MeshLambertMaterial({ color: 0xdfe6e9 }));
  b.position.set(0, -0.13, 0.01);
  g.add(b);
  return g;
}
/** v21: tvaika daļiņu tekstūra (mīksts balts aplis). */
let steamTex = null;
function steamTexture() {
  if (steamTex) return steamTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  gr.addColorStop(0, 'rgba(255,255,255,0.9)');
  gr.addColorStop(0.5, 'rgba(255,255,255,0.35)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  steamTex = new THREE.CanvasTexture(c);
  return steamTex;
}

/** v18: picas šķēle (trīsstūris ar garoziņu) – rokā. */
function pizzaSlice() {
  const g = new THREE.Group();
  const crust = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.015, 6, 1, false, -0.3, 0.6), new THREE.MeshLambertMaterial({ color: 0xe8a33d }));
  crust.rotation.x = Math.PI / 2;
  crust.position.set(0, -0.02, -0.06);
  g.add(crust);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.017, 6, 1, false, -0.27, 0.54), new THREE.MeshLambertMaterial({ color: 0xc0392b }));
  top.rotation.x = Math.PI / 2;
  top.position.set(0, -0.02, -0.06);
  g.add(top);
  g.name = 'pizza-slice';
  return g;
}

export class AmbientActors {
  /** @param o.npcs NpcSystem (burbuļi), o.t – tulkošana, o.physics – sadursmes (lai cauri tēliem neiet) */
  constructor({ scene, layout, physics = null, npcs = null, t = (k) => k, rand = Math.random }) {
    this.scene = scene;
    this.layout = layout;
    this.npcs = npcs;
    this.t = t;
    this.rand = rand;
    this.Y = layout.levels.y;
    this.actors = [];
    this.talkers = {};
    this.time = 0;
    this.talkLog = []; // pēdējās replikas (pārbaudei pārlūkā): { place, conv, line, who, npc, key, text }
    for (const e of layout.equipment) {
      const o = { cx: e.x, cz: e.z, angle: rad(e.rot || 0) };
      const feet = this.Y[e.level];
      const W = (u, v) => toWorld(o, u, v);
      if (e.diners) {
        const tw = e.w - 0.2;
        for (const d of e.diners) {
          const u = -tw / 2 + (tw * (d.seat + 0.5)) / 2;
          const p = W(u, d.side * 0.57);
          const a = this.add('eat', d.look, p, feet, o.angle + (d.side < 0 ? 0 : Math.PI), { seatH: 0.47, level: e.level, id: `${e.id}-${d.seat}${d.side}` });
          a.period = AMBIENT.eat.cycle[0] + (AMBIENT.eat.cycle[1] - AMBIENT.eat.cycle[0]) * this.rand();
          a.offset = this.rand() * a.period;
          if (d.food === 'pizza') {
            // v18: picas šķēle rokā un atvērta picas kaste uz galda
            a.food = 'pizza';
            a.h.rightHand.add(pizzaSlice());
            this.addPizzaBox(scene, W(u, d.side * 0.12), feet, o.angle);
          } else {
            const fork = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.18), new THREE.MeshLambertMaterial({ color: 0xc3c9cf }));
            fork.position.set(0, -0.03, 0.08);
            a.h.rightHand.add(fork);
            this.addTray(scene, W(u, d.side * 0.2), feet, o.angle);
          }
        }
      }
      if (e.occupant) {
        const n = e.count ?? 3;
        const cw = e.w / n;
        const u = -e.w / 2 + cw * (e.occupant.stall + 0.5);
        const p = W(u, -e.d / 2 + 0.42);
        const a = this.add('stall', e.occupant.look, p, feet, o.angle, { seatH: 0.44, level: e.level, id: `${e.id}-occupant` });
        const phone = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.015, 0.15), new THREE.MeshLambertMaterial({ color: 0x1b1b1b, emissive: 0x2c4a6b }));
        phone.position.set(0, -0.02, 0.05);
        a.h.rightHand.add(phone);
        this.talker(e.occupant.talkId, a, 1.5);
      }
      if (e.user) {
        const n = e.count ?? 3;
        const u = -e.w / 2 + (e.user.slot + 0.5) * (e.w / n);
        const p = W(u, e.d / 2 + 0.28);
        const a = this.add('urinal', e.user.look, p, feet, o.angle + Math.PI, { level: e.level, id: `${e.id}-user` });
        this.talker(e.user.talkId, a, 2.15);
        if (physics) physics.dynamic.push({ x0: p.x - 0.28, x1: p.x + 0.28, z0: p.z - 0.28, z1: p.z + 0.28, y0: feet, y1: feet + 1.8, kind: 'npc', id: a.id, active: true });
      }
      if (e.players) {
        // v17: galda futbols – divi spēlētāji stāv garajās malās viens pret otru un kustina savas komandas stieņus
        const rodsGroup = scene.getObjectByName(`${e.id}-rods`);
        const rods = rodsGroup ? rodsGroup.children : [];
        for (const [i, pl] of e.players.entries()) {
          const p = W(0, pl.side * (e.d / 2 + 0.3));
          const a = this.add('foosball', pl.look, p, feet, o.angle + (pl.side < 0 ? 0 : Math.PI), { level: e.level, id: `${e.id}-player${i + 1}` });
          a.side = pl.side;
          a.rods = rods.filter((r) => r.userData.side === pl.side);
          a.lateral = { x: Math.cos(o.angle), z: -Math.sin(o.angle) }; // galda lokālā +x pasaulē
          a.offset = i * 0.37 + this.rand() * 0.2;
          a.hold = 0; // kuru stieņu pāri tur (0 – vārtu puse, 1 – uzbrukums)
          a.switchT = AMBIENT.foosball.switch[0] + this.rand() * (AMBIENT.foosball.switch[1] - AMBIENT.foosball.switch[0]);
          a.spin = 0;
          if (physics) physics.dynamic.push({ x0: p.x - 0.28, x1: p.x + 0.28, z0: p.z - 0.28, z1: p.z + 0.28, y0: feet, y1: feet + 1.8, kind: 'npc', id: a.id, active: true });
        }
      }
      if (e.counter) {
        // v18: Finance – stāv pie galda ziemeļu malā ar seju pret logiem (dienvidi), ņem saišķi no vienas kaudzes, pārskaita,
        // noliek otrā; kad avota kaudze tukša – virziens mainās (pārkrauj atpakaļ)
        const p = W(0, -(e.d / 2 + 0.3));
        const a = this.add('count', e.counter.look, p, feet, o.angle, { level: e.level, id: `${e.id}-counter` });
        const top = feet + 0.78;
        const pile = (u) => {
          const grp = new THREE.Group();
          const q = W(u, 0.05);
          grp.position.set(q.x, top, q.z);
          grp.rotation.y = o.angle;
          grp.name = `${e.id}-stack`;
          for (let i = 0; i < AMBIENT.count.maxStack; i++) { const m = bundleMesh(); m.position.y = BUNDLE.h / 2 + i * BUNDLE.h; grp.add(m); }
          scene.add(grp);
          return grp;
        };
        a.stacks = [pile(-0.38), pile(0.38)];
        a.counts = [AMBIENT.count.maxStack, 0];
        a.from = 0;
        a.phase = 'take';
        a.t = 0;
        a.moved = 0;
        a.inHand = bundleMesh();
        a.inHand.position.set(0, -0.05, 0.06);
        a.inHand.visible = false;
        a.h.rightHand.add(a.inHand);
        this.syncStacks(a);
        if (physics) physics.dynamic.push({ x0: p.x - 0.28, x1: p.x + 0.28, z0: p.z - 0.28, z1: p.z + 0.28, y0: feet, y1: feet + 1.8, kind: 'npc', id: a.id, active: true });
      }
      if (e.sitter) {
        // v23: sēž pie datorgalda (krēsla vietā, seja pret monitoru): type – raksta; watch – skatās filmu (Mechanics room 32b)
        const p = W(0, -e.d / 2 + 0.8 + 0.2);
        const a = this.add(e.sitter.kind, e.sitter.look, p, feet, o.angle + Math.PI, { seatH: 0.48, level: e.level, id: `${e.id}-sitter` });
        a.screen = e.screen;
        a.offset = this.rand() * 10;
        a.burst = rr(this.rand, AMBIENT.type.burst);
        a.t = 0;
        a.typing = true;
      }
      if (e.assistant) {
        // v23: stāvoša asistente pie mēbeles: folder – pāršķir mapi; sort – šķiro lapas pa divām kaudzēm uz galda
        const A = e.assistant;
        const p = W(A.u, A.v);
        const a = this.add(A.kind, A.look, p, feet, o.angle + rad(A.face || 0), { level: e.level, id: `${e.id}-assistant` });
        a.t = 0;
        if (A.kind === 'folder') {
          a.folder = openFolder();
          a.folder.position.set(0, 0.16, 0.36);
          a.folder.rotation.x = -0.95;
          a.h.torso.add(a.folder);
          a.next = rr(this.rand, AMBIENT.folder.page);
          a.pages = 0;
        } else if (A.kind === 'sort') {
          const top = feet + 0.762;
          const C = AMBIENT.sort;
          const pile = (u, v, n) => {
            const grp = new THREE.Group();
            const q = W(u, v);
            grp.position.set(q.x, top, q.z);
            grp.rotation.y = o.angle + rad(A.face || 0);
            grp.name = `${e.id}-papers`;
            for (let i = 0; i < C.maxStack; i++) { const m = paperSheet(); m.position.y = 0.002 + i * 0.005; m.rotation.y = (i % 3 - 1) * 0.04; grp.add(m); }
            scene.add(grp);
            return grp;
          };
          // ienākošā kaudze vidū, šķirotās – pa kreisi / pa labi (A.piles – lokālie u, v)
          a.stacks = A.piles.map(([u, v]) => pile(u, v));
          a.counts = [C.maxStack, 0, 0];
          a.phase = 'take';
          a.seq = 0;
          a.sorted = 0;
          a.inHand = paperSheet();
          a.inHand.position.set(0, -0.06, 0.08);
          a.inHand.rotation.x = 0.6;
          a.inHand.visible = false;
          a.h.rightHand.add(a.inHand);
          this.syncStacks(a);
        }
        if (physics) physics.dynamic.push({ x0: p.x - 0.28, x1: p.x + 0.28, z0: p.z - 0.28, z1: p.z + 0.28, y0: feet, y1: feet + 1.8, kind: 'npc', id: a.id, active: true });
      }
      if (e.inspector) this.addInspector(scene, e, o, W, feet, physics);
      if (e.cutters) {
        // v21: divi darbinieki uz grīdas (ceļos) griež paklāju joslās – nazis labajā rokā, kreisā tur lineālu
        for (const [i, c] of e.cutters.entries()) {
          const p = W(c.u, c.v);
          const a = this.add('cutter', c.look, p, feet, o.angle + rad(c.face || 0), { level: e.level, id: `${e.id}-cutter${i + 1}` });
          a.offset = i * 0.6 + this.rand() * 0.3;
          a.knife = carpetKnife();
          a.h.rightHand.add(a.knife);
          a.lateral = { x: Math.cos(o.angle), z: -Math.sin(o.angle) };
          if (physics) physics.dynamic.push({ x0: p.x - 0.35, x1: p.x + 0.35, z0: p.z - 0.35, z1: p.z + 0.35, y0: feet, y1: feet + 1.2, kind: 'npc', id: a.id, active: true });
        }
      }
      if (e.type === 'saunaStove' && typeof document !== 'undefined') {
        // v21: viegls tvaiks virs krāsns akmeņiem (daļiņas paceļas, izplešas un izgaist)
        const grp = new THREE.Group();
        grp.name = `${e.id}-steam`;
        const base = { x: e.x, y: feet + e.h + 0.05, z: e.z };
        const parts = [];
        for (let k = 0; k < 18; k++) {
          const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamTexture(), transparent: true, depthWrite: false, opacity: 0 }));
          m.userData.life = k / 18;
          grp.add(m);
          parts.push(m);
        }
        scene.add(grp);
        this.steam = { grp, parts, base, feet, level: e.level };
      }
      if (e.bathers) {
        const zSplit = e.d / 2 - 0.55;
        const v = (zSplit + e.d / 2) / 2 + 0.02;
        const pair = e.bathers.map((b, i) => {
          const p = W(b.u, v);
          const a = this.add('bather', b.look, p, feet, o.angle, { seatH: 0.47, level: e.level, id: `${e.id}-bather${i + 1}` });
          a.u = b.u;
          a.whisk = birchWhisk();
          a.h.rightHand.add(a.whisk);
          this.talker(`bather${i + 1}`, a, 1.65);
          if (physics) {
            const q = W(b.u, e.d / 2 + 0.2);
            physics.dynamic.push({ x0: q.x - 0.28, x1: q.x + 0.28, z0: Math.min(p.z, q.z) - 0.05, z1: Math.max(p.z, q.z) + 0.25, y0: feet, y1: feet + 1.6, kind: 'npc', id: a.id, active: true });
          }
          return a;
        });
        if (pair.length === 2) this.sauna = { pair, by: 0, phase: 'swapPause', t: 1.5, strike: 0, center: W((pair[0].u + pair[1].u) / 2, v), feet, level: e.level };
      }
    }
    const st = this.talkers.stall;
    const ur = this.talkers.urinal;
    if (st && ur) {
      this.toilet = { center: { x: (st.x + ur.x) / 2, z: (st.z + ur.z) / 2 }, feet: st.feet };
      this.toilet.talk = this.conversations('toilet', AMBIENT.toiletTalk.conversations, (who) => who);
    }
    if (this.sauna) {
      // bench – tas, kuru per; whisk – pērējs. Lomas piesaista sarunas sākumā (S.roles), lai runātāji nemainās tās vidū.
      const S = this.sauna;
      const roleOf = (who) => {
        const striker = S.roles ? S.roles.by : S.by;
        const idx = who === 'whisk' ? striker : 1 - striker;
        return `bather${idx + 1}`;
      };
      S.talk = this.conversations('sauna', AMBIENT.sauna.conversations, roleOf, () => { S.roles = { by: S.by }; });
    }
  }

  /** Sarunu vadītājs vienai vietai; whoToTalker – sarunas runātājs (who) → talkers atslēga. */
  conversations(place, list, whoToTalker, onStart = () => {}) {
    return new Conversations({
      name: place,
      conversations: list,
      talk: AMBIENT.talk,
      t: (k) => this.t(k),
      rand: this.rand,
      speak: (who, text, secs, l, conv, line) => {
        if (line === 0) onStart();
        const key = whoToTalker(who);
        this.say(key, l.key, secs, `amb.who.${who}`, text);
        this.talkLog.push({ place, conv, line, who, npc: `amb-${key}`, key: l.key, text, at: +this.time.toFixed(2), secs: +secs.toFixed(2) });
        if (this.talkLog.length > 40) this.talkLog.shift();
      },
      hush: (who) => {
        const s = this.talkers[whoToTalker(who)];
        if (s) s.bubbleTimer = 0;
      },
    });
  }

  /** Valodas maiņa: iesāktās sarunas beidzas, nākamās skan jaunajā valodā. */
  onLanguageChange() {
    for (const T of [this.toilet?.talk, this.sauna?.talk]) T?.interrupt();
    if (this.sauna) this.sauna.roles = null;
  }

  add(kind, look, p, feet, yaw, { seatH = null, level = 0, id }) {
    const h = new Humanoid(look);
    h.root.name = `ambient-${id}`;
    h.root.position.set(p.x, feet, p.z);
    h.root.rotation.y = yaw;
    if (seatH != null) h.sit(seatH);
    this.scene.add(h.root);
    const a = { id, kind, h, x: p.x, z: p.z, feet, yaw, seatH, level, jolt: 0, look };
    this.actors.push(a);
    return a;
  }

  /** Paplāte ar šķīvi, ēdienu un krūzi uz galda ēdāja priekšā. */
  addTray(scene, p, feet, angle) {
    const g = new THREE.Group();
    g.position.set(p.x, feet + 0.76, p.z);
    g.rotation.y = angle;
    const m = (c) => new THREE.MeshLambertMaterial({ color: c });
    const box = (c, w, h, d, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m(c)); o.position.set(x, y, z); g.add(o); };
    box(0x8d6e63, 0.44, 0.018, 0.32, 0, 0.01, 0);
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.02, 16), m(0xf4f6f6));
    plate.position.set(-0.06, 0.03, 0);
    g.add(plate);
    box(0xe8c15a, 0.08, 0.03, 0.06, -0.09, 0.05, 0.02);
    box(0x7b4a2a, 0.07, 0.03, 0.05, -0.02, 0.05, -0.02);
    box(0x5fa83a, 0.06, 0.025, 0.05, -0.06, 0.05, -0.05);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.09, 10), m(0xffffff));
    cup.position.set(0.14, 0.06, -0.05);
    g.add(cup);
    g.name = 'canteen-tray';
    scene.add(g);
  }

  /** v18: atvērta picas kaste ar dažām šķēlēm. */
  addPizzaBox(scene, p, feet, angle) {
    const g = new THREE.Group();
    g.position.set(p.x, feet + 0.765, p.z);
    g.rotation.y = angle;
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.03, 0.4), new THREE.MeshLambertMaterial({ color: 0xd7b98a }));
    g.add(box);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.012, 0.4), new THREE.MeshLambertMaterial({ color: 0xc9a46c }));
    lid.position.set(0, 0.2, 0.2);
    lid.rotation.x = -1.3;
    g.add(lid);
    const pizza = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 24, 1, false, 0, Math.PI * 1.5), new THREE.MeshLambertMaterial({ color: 0xe8a33d }));
    pizza.position.y = 0.025;
    g.add(pizza);
    const sauce = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.022, 24, 1, false, 0, Math.PI * 1.5), new THREE.MeshLambertMaterial({ color: 0xc0392b }));
    sauce.position.y = 0.027;
    g.add(sauce);
    for (let i = 0; i < 7; i++) {
      const pep = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.006, 10), new THREE.MeshLambertMaterial({ color: 0x8e1b1b }));
      const a = (i / 7) * Math.PI * 1.4 + 0.1;
      pep.position.set(Math.sin(a) * 0.09, 0.04, Math.cos(a) * 0.09);
      g.add(pep);
    }
    g.name = 'pizza-box';
    scene.add(g);
  }

  /** v18: Finance kaudžu augstums pēc skaita. */
  syncStacks(a) {
    a.stacks.forEach((grp, k) => grp.children.forEach((m, i) => { m.visible = i < a.counts[k]; }));
  }

  /** Runājošs tēls → NpcSystem statisks ieraksts (burbulis virs galvas). */
  talker(key, a, bubbleY) {
    if (!key) return;
    const s = this.npcs ? this.npcs.addStatic({ id: `amb-${key}`, x: a.x, z: a.z, feet: a.feet, bubbleY }) : { id: `amb-${key}`, x: a.x, z: a.z, feet: a.feet };
    s.actor = a;
    this.talkers[key] = s;
  }

  say(key, textKey, secs, nameKey = null, resolved = null) {
    const s = this.talkers[key];
    if (!s) return;
    const text = resolved ?? this.t(textKey);
    s.lastKey = textKey;
    if (this.npcs) this.npcs.say(s, text, secs, nameKey ? this.t(nameKey) : null);
    else { s.lastText = text; s.bubbleTimer = secs; }
  }

  near(player, c, feet, r) {
    return Math.abs(player.feet - feet) < 1.2 && Math.hypot(player.x - c.x, player.z - c.z) <= r;
  }

  update(dt, now, player) {
    this.time = now;
    // v16: visi ainu tēli ir slēgtās telpās (ēdnīca, tualete, pirts) – tālumā tos nezīmē un nepozē (skata piramīda
    // neņem vērā sienas; mērījumā tie gar lidmašīnām deva ~160 lieku zīmēšanas izsaukumu)
    for (const a of this.actors) {
      const near = Math.hypot(player.x - a.x, player.z - a.z) < AMBIENT_VIEW.dist && Math.abs(player.feet - a.feet) < AMBIENT_VIEW.dy;
      if (a.h.root.visible !== near) a.h.root.visible = near;
      if (near) this.pose(a, dt, now);
    }
    this.updateToilet(dt, player);
    this.updateSauna(dt, player);
    this.updateSteam(dt, player);
  }

  /** v21: tvaiks virs pirts krāsns – tikai, ja spēlētājs tuvumā. */
  updateSteam(dt, player) {
    const S = this.steam;
    if (!S) return;
    const near = Math.hypot(player.x - S.base.x, player.z - S.base.z) < 14 && Math.abs(player.feet - S.feet) < 2.5;
    S.grp.visible = near;
    if (!near) return;
    const cfg = AMBIENT.steam;
    for (const [i, m] of S.parts.entries()) {
      let life = m.userData.life + dt / cfg.seconds;
      if (life >= 1) life -= 1;
      m.userData.life = life;
      const sway = Math.sin(this.time * 0.8 + i * 1.7) * 0.12 * life;
      m.position.set(S.base.x + Math.cos(i * 2.4) * 0.18 * (0.3 + life) + sway, S.base.y + life * cfg.rise, S.base.z + Math.sin(i * 2.4) * 0.18 * (0.3 + life));
      const sc = cfg.size[0] + life * (cfg.size[1] - cfg.size[0]);
      m.scale.set(sc, sc, 1);
      m.material.opacity = cfg.opacity * Math.sin(Math.PI * life);
    }
  }

  // ---------------------------------------------------------------- pozas
  pose(a, dt, now) {
    const h = a.h;
    if (a.kind === 'eat') {
      // dakša pie mutes (bite s), tad košļā; kreisā roka uz galda
      const p = (now + a.offset) % a.period;
      const b = AMBIENT.eat.bite;
      const up = p < b ? Math.sin((p / b) * Math.PI) : 0;
      h.rightArm.rotation.x = -0.85 - 0.95 * up;
      h.rightArm.rotation.z = -0.45 * up;
      h.leftArm.rotation.x = -0.95;
      h.leftArm.rotation.z = 0.05;
      const chew = p > b && p < b + 1.6 ? Math.sin(now * 11) * 0.035 : 0;
      h.head.rotation.x = 0.18 * up + chew + 0.08;
      h.torso.rotation.x = 0.08 + 0.1 * up;
    } else if (a.kind === 'stall') {
      const speaking = this.talkers.stall?.bubbleTimer > 0;
      h.rightArm.rotation.x = -1.15;
      h.rightArm.rotation.z = -0.25;
      h.leftArm.rotation.x = -0.6;
      h.head.rotation.x = speaking ? -0.05 : 0.35 + Math.sin(now * 0.7) * 0.04; // skatās telefonā
      h.torso.rotation.x = 0.2;
    } else if (a.kind === 'urinal') {
      const speaking = this.talkers.urinal?.bubbleTimer > 0;
      h.body.position.y = Math.sin(now * 1.7) * 0.006;
      h.root.rotation.y = a.yaw + Math.sin(now * 0.9) * 0.03;
      h.leftArm.rotation.x = -0.35;
      h.rightArm.rotation.x = -0.35;
      h.leftArm.rotation.z = 0.12;
      h.rightArm.rotation.z = -0.12;
      // runājot pagriež galvu uz kabīnes pusi (pār plecu), citādi skatās griestos
      const target = speaking ? 0.9 : 0;
      h.head.rotation.y += (target - h.head.rotation.y) * Math.min(1, dt * 5);
      h.head.rotation.x = speaking ? 0 : -0.25 + Math.sin(now * 0.5) * 0.08;
    } else if (a.kind === 'count') {
      this.poseCount(a, dt, now);
    } else if (a.kind === 'type') {
      this.poseType(a, dt, now);
    } else if (a.kind === 'watch') {
      this.poseWatch(a, dt, now);
    } else if (a.kind === 'folder') {
      this.poseFolder(a, dt, now);
    } else if (a.kind === 'sort') {
      this.poseSort(a, dt, now);
    } else if (a.kind === 'inspect') {
      this.poseInspect(a, dt, now);
    } else if (a.kind === 'foosball') {
      this.poseFoosball(a, dt, now);
    } else if (a.kind === 'cutter') {
      this.poseCutter(a, dt, now);
    } else if (a.kind === 'bather') {
      // pērēja pozas iestata updateSauna; šeit – lēciens pēc sitiena dziest
      a.jolt = Math.max(0, a.jolt - dt * 3.5);
      h.body.position.y = a.seatH - 0.84 + 0.07 * a.jolt;
    }
  }

  // ---------------------------------------------------------------- v23: asistentes un mehāniķis pie filmas
  /** Raksta (pirksti uz klaviatūras), pēc rakstīšanas brīža – pauze: paskatās uz dokumentu sānis, tad atkal raksta. */
  poseType(a, dt, now) {
    const h = a.h;
    a.t += dt;
    if (a.t > a.burst) { a.typing = !a.typing; a.t = 0; a.burst = rr(this.rand, a.typing ? AMBIENT.type.burst : AMBIENT.type.pause); }
    const tap = a.typing ? Math.sin((now + a.offset) * 19) : 0;
    h.leftArm.rotation.set(-0.98 + 0.05 * tap, 0, 0.16);
    h.rightArm.rotation.set(-0.98 - 0.05 * tap, 0, -0.16);
    const glance = a.typing ? 0 : Math.sin(Math.min(1, a.t / 0.4) * Math.PI / 2);
    h.head.rotation.y += ((a.typing ? 0 : 0.55 * glance) - h.head.rotation.y) * Math.min(1, dt * 6);
    h.head.rotation.x = a.typing ? 0.12 : 0.3;
    h.torso.rotation.x = 0.1;
  }

  /** Atzveltnē ar sakrustotām rokām skatās kara filmu; sprādzienā ekrānā saraujas (warBlast). */
  poseWatch(a, dt, now) {
    const h = a.h;
    const k = warBlast(screenTime('war'));
    a.jolt = Math.max(a.jolt - dt * 3, k > 0.85 ? 1 : 0);
    const j = a.jolt * AMBIENT.watch.flinch;
    h.torso.rotation.x = -0.14 - 0.25 * j;
    h.leftArm.rotation.set(-1.05 - 0.6 * j, 0, 0.62 - 0.3 * j);
    h.rightArm.rotation.set(-0.95 - 0.6 * j, 0, -0.62 + 0.3 * j);
    h.head.rotation.x = 0.06 - 0.2 * j + Math.sin(now * 0.7) * 0.02;
    h.head.rotation.y = Math.sin(now * 0.31) * 0.05;
  }

  /** Tur atvērtu mapi abās rokās un lasa; ik pēc brīža pāršķir lapu (labā roka), reizēm paceļ skatienu. */
  poseFolder(a, dt, now) {
    const h = a.h;
    const C = AMBIENT.folder;
    a.t += dt;
    let flip = 0;
    if (a.t > a.next) {
      flip = Math.min(1, (a.t - a.next) / C.flip);
      if (flip >= 1) { a.t = 0; a.next = rr(this.rand, C.page); a.pages++; flip = 0; }
    }
    a.folder.userData.pivot.rotation.z = flip * Math.PI;
    h.leftArm.rotation.set(-1.0, 0, 0.32);
    h.rightArm.rotation.set(-1.0 - 0.25 * Math.sin(flip * Math.PI), 0, -0.32 - 0.3 * Math.sin(flip * Math.PI));
    const up = a.t > 1 && a.t < 1.8 && a.pages % 3 === 2 ? Math.sin(((a.t - 1) / 0.8) * Math.PI) : 0;
    h.head.rotation.x = 0.5 - 0.55 * up;
    h.torso.rotation.x = 0.06;
    h.body.position.y = Math.sin(now * 1.3) * 0.004;
  }

  /** Paņem lapu no ienākošās kaudzes (vidū), izlasa, noliek pa kreisi vai pa labi; kad ienākošā tukša – kaudzes atpakaļ. */
  poseSort(a, dt) {
    const C = AMBIENT.sort;
    const h = a.h;
    a.t += dt;
    const dst = 1 + (a.seq % 3 === 1 ? 1 : 0); // kreisā (1) vai labā (2) kaudze
    let reach = 0; let turn = 0;
    if (a.phase === 'take') {
      const k = Math.min(1, a.t / C.take);
      reach = Math.sin(k * Math.PI);
      if (k >= 0.5 && !a.inHand.visible && a.counts[0] > 0) { a.counts[0]--; a.inHand.visible = true; this.syncStacks(a); }
      if (k >= 1) { a.phase = 'read'; a.t = 0; }
    } else if (a.phase === 'read') {
      reach = 0.25;
      h.head.rotation.x = 0.5;
      if (a.t >= C.read) { a.phase = 'put'; a.t = 0; }
    } else if (a.phase === 'put') {
      const k = Math.min(1, a.t / C.put);
      reach = Math.sin(k * Math.PI);
      turn = (dst === 1 ? 0.5 : -0.5) * Math.sin(k * Math.PI);
      if (k >= 0.5 && a.inHand.visible) { a.inHand.visible = false; a.counts[dst]++; a.sorted++; a.seq++; this.syncStacks(a); }
      if (k >= 1) { a.phase = 'pause'; a.t = 0; }
    } else if (a.t >= C.pause) {
      a.phase = 'take'; a.t = 0;
      if (a.counts[0] === 0) { a.counts = [C.maxStack, 0, 0]; this.syncStacks(a); }
    }
    h.torso.rotation.y = turn;
    h.torso.rotation.x = 0.15 + 0.22 * reach;
    h.rightArm.rotation.set(-0.85 - 0.6 * reach, 0, -0.08);
    h.leftArm.rotation.set(-0.75, 0, 0.1);
    if (a.phase !== 'read') h.head.rotation.x = 0.4;
  }

  // ---------------------------------------------------------------- v23: ienākošo detaļu inspektors
  addInspector(scene, e, o, W, feet, physics) {
    const I = e.inspector;
    const C = AMBIENT.inspect;
    const p = W(0, e.d / 2 + 0.38);
    const a = this.add('inspect', I.look, p, feet, o.angle + Math.PI, { level: e.level, id: `${e.id}-inspector` });
    // nepārbaudīto detaļu paplāte uz galda (lokāli u −w/2 + 0,42)
    const tray = new THREE.Group();
    tray.name = `${e.id}-unchecked`;
    const tp = W(-e.w / 2 + 0.42, -0.05);
    tray.position.set(tp.x, feet + 0.99, tp.z);
    tray.rotation.y = o.angle;
    for (let i = 0; i < C.parts; i++) {
      const m = partMesh(i);
      m.position.set(-0.21 + (i % 4) * 0.14, 0.04, -0.09 + Math.floor(i / 4) * 0.18);
      m.rotation.y = i * 0.9;
      tray.add(m);
    }
    scene.add(tray);
    const eqById = (id) => this.layout.equipment.find((q) => q.id === id);
    const piles = {};
    for (const [k, id] of Object.entries(I.piles)) {
      const pe = eqById(id);
      const grp = new THREE.Group();
      grp.name = `${id}-tossed`;
      grp.position.set(pe.x, this.Y[pe.level], pe.z);
      scene.add(grp);
      const spots = [];
      for (let i = 0; i < C.parts; i++) {
        const m = partMesh(i);
        m.visible = false;
        grp.add(m);
        spots.push({ x: (((i * 37) % 7) / 7 - 0.43) * (pe.w - 0.35), y: 0.13 + Math.floor(i / 4) * 0.06, z: (((i * 53) % 5) / 5 - 0.4) * (pe.d - 0.3) });
      }
      piles[k] = { id, eq: pe, grp, spots, count: 0, x: pe.x, z: pe.z, y: this.Y[pe.level] };
    }
    const inHand = [];
    for (let i = 0; i < 5; i++) { const m = partMesh(i); m.visible = false; m.position.set(0, -0.08, 0.06); a.h.rightHand.add(m); inHand.push(m); }
    Object.assign(a, { tray, piles, inHand, phase: 'take', t: 0, idx: 0, remaining: C.parts, flights: [], sorted: { S: 0, U: 0 }, log: [], baseYaw: o.angle + Math.PI, trayPos: tp });
    this.inspector = a;
    if (physics) physics.dynamic.push({ x0: p.x - 0.3, x1: p.x + 0.3, z0: p.z - 0.3, z1: p.z + 0.3, y0: feet, y1: feet + 1.8, kind: 'npc', id: a.id, active: true });
  }

  /** Leņķis (rad) no tēla skata virziena uz pasaules punktu (x, z) – torso / ķermeņa pagriešanai. */
  bearing(a, yaw, x, z) {
    const dx = x - a.x;
    const dz = z - a.z;
    return Math.atan2(dx * Math.cos(yaw) - dz * Math.sin(yaw), dx * Math.sin(yaw) + dz * Math.cos(yaw));
  }

  /**
   * take – sniedzas pēc detaļas paplātē; look – pieceļ pie acīm un groza; turn – pagriežas pret kaudzi (C.verdicts: S –
   * Serviceable, U – Unserviceable); toss – iemet (detaļa lido pa loku un paliek kaudzē). Paplāte tukša – restock: pēc
   * pauzes paplāte atkal pilna, kaudzes iztukšotas (aiznestas uz noliktavu / karantīnu).
   */
  poseInspect(a, dt, now) {
    const C = AMBIENT.inspect;
    const h = a.h;
    a.t += dt;
    const verdict = C.verdicts[a.idx % C.verdicts.length];
    const pile = a.piles[verdict];
    const kind = a.idx % 5;
    const sideAng = Math.max(-1.6, Math.min(1.6, this.bearing(a, a.baseYaw, pile.x, pile.z)));
    const trayAng = Math.max(-0.9, Math.min(0.9, this.bearing(a, a.baseYaw, a.trayPos.x, a.trayPos.z)));
    let reach = 0; let turn = 0; let lift = 0; let throwK = 0;
    if (a.phase === 'take') {
      const k = Math.min(1, a.t / C.take);
      reach = Math.sin(k * Math.PI);
      turn = trayAng * 0.7 * Math.sin(k * Math.PI);
      if (k >= 0.5 && !a.inHand[kind].visible) {
        a.inHand[kind].visible = true;
        a.remaining--;
        a.tray.children.forEach((m, i) => { m.visible = i < a.remaining; });
      }
      if (k >= 1) { a.phase = 'look'; a.t = 0; }
    } else if (a.phase === 'look') {
      const k = Math.min(1, a.t / C.look);
      lift = Math.sin(Math.min(1, k * 4) * Math.PI / 2);
      a.inHand[kind].rotation.set(Math.sin(now * 1.7) * 0.6, now * 1.4, 0);
      h.head.rotation.y = Math.sin(now * 1.1) * 0.15;
      if (k >= 1) { a.phase = 'turn'; a.t = 0; a.inHand[kind].rotation.set(0, 0, 0); }
    } else if (a.phase === 'turn') {
      const k = ease(Math.min(1, a.t / C.turn));
      turn = sideAng * k;
      lift = 1 - k;
      if (k >= 1) { a.phase = 'toss'; a.t = 0; }
    } else if (a.phase === 'toss') {
      const k = Math.min(1, a.t / C.toss);
      turn = sideAng;
      throwK = k < 0.5 ? -k * 2 : (k - 0.5) * 2; // atvēziens atpakaļ, tad uz priekšu
      if (k >= 0.6 && a.inHand[kind].visible) {
        // atlaiž: lido no plaukstas uz brīvo vietu kaudzē
        h.root.updateMatrixWorld(true);
        a.inHand[kind].getWorldPosition(tmpV);
        a.inHand[kind].visible = false;
        const slot = pile.count % pile.spots.length;
        const m = pile.grp.children[slot];
        const sp = pile.spots[slot];
        m.visible = true;
        m.userData.flight = { from: { x: tmpV.x, y: tmpV.y, z: tmpV.z }, to: { x: pile.x + sp.x, y: pile.y + sp.y, z: pile.z + sp.z }, t: 0 };
        a.flights.push(m);
        pile.count++;
        a.sorted[verdict]++;
        a.log.push({ part: a.idx, verdict, at: +now.toFixed(2) });
        if (a.log.length > 20) a.log.shift();
      }
      if (k >= 1) { a.phase = 'pause'; a.t = 0; a.idx++; }
    } else if (a.phase === 'pause') {
      turn = sideAng * (1 - ease(Math.min(1, a.t / C.pause)));
      if (a.t >= C.pause) {
        a.t = 0;
        a.phase = a.remaining > 0 ? 'take' : 'restock';
      }
    } else if (a.phase === 'restock' && a.t >= C.restock) {
      a.remaining = C.parts;
      a.tray.children.forEach((m) => { m.visible = true; });
      for (const p of Object.values(a.piles)) { p.count = 0; p.grp.children.forEach((m) => { m.visible = false; }); }
      a.phase = 'take'; a.t = 0;
    }
    // lidojošās detaļas (parabola)
    a.flights = a.flights.filter((m) => {
      const F = m.userData.flight;
      F.t = Math.min(1, F.t + dt / C.fly);
      const q = F.t;
      m.position.set(F.from.x + (F.to.x - F.from.x) * q - m.parent.position.x, F.from.y + (F.to.y - F.from.y) * q + 0.9 * 4 * q * (1 - q) - m.parent.position.y, F.from.z + (F.to.z - F.from.z) * q - m.parent.position.z);
      m.rotation.set(q * 6, q * 4, 0);
      return q < 1;
    });
    // ķermenis: lielu pagriezienu dala starp kājām (root) un torso
    const bodyTurn = Math.max(-0.8, Math.min(0.8, turn * 0.55));
    h.root.rotation.y = a.baseYaw + bodyTurn;
    h.torso.rotation.y = turn - bodyTurn;
    h.torso.rotation.x = 0.12 + 0.3 * reach - 0.05 * lift;
    h.rightArm.rotation.set(-0.7 - 0.7 * reach - 0.75 * lift + (throwK < 0 ? -0.5 * throwK : -1.4 * throwK), 0, -0.1 - 0.15 * lift);
    h.leftArm.rotation.set(-0.55 - 0.8 * lift, 0, 0.1 + 0.35 * lift);
    if (a.phase !== 'look') h.head.rotation.y *= 0.9;
    h.head.rotation.x = a.phase === 'look' ? 0.05 : a.phase === 'take' ? 0.45 : 0.2;
  }

  // ---------------------------------------------------------------- v21: paklāja griešana
  /**
   * Ceļos uz grīdas, noliecies pār paklāju: kreisā roka tur lineālu, labā velk nazi gar to (vilciens AMBIENT.cutter.stroke s),
   * pēc vilciena pārvietojas gar joslu (slide m) un sāk nākamo; ik pa laikam iztaisnojas un paskatās uz darbu.
   */
  poseCutter(a, dt, now) {
    const C = AMBIENT.cutter;
    const h = a.h;
    const t = now + a.offset;
    const cyc = t % C.cycle;
    h.body.position.y = -0.52;
    h.leftLeg.rotation.x = -1.42;
    h.rightLeg.rotation.x = 1.25;
    const rest = cyc > C.cycle - C.rest; // iztaisnojas
    const k = rest ? 0 : Math.sin((cyc / (C.cycle - C.rest)) * Math.PI * 2 * C.strokes);
    h.torso.rotation.x = rest ? 0.3 : 0.78;
    h.head.rotation.x = rest ? 0.1 : 0.45;
    h.leftArm.rotation.set(rest ? -0.5 : -1.05, 0, 0.25);
    h.rightArm.rotation.set(rest ? -0.4 : -1.0 + 0.32 * k, 0, -0.12 - 0.12 * k);
    // slīd gar joslu (tur un atpakaļ)
    const along = Math.sin((t / (C.cycle * 3)) * Math.PI * 2) * C.slide;
    h.root.position.x = a.x + a.lateral.x * along;
    h.root.position.z = a.z + a.lateral.z * along;
  }

  // ---------------------------------------------------------------- v18: naudas skaitīšana
  /** take – sniedzas pēc saišķa avota kaudzē; count – tur abās rokās un pāršķirsta; put – noliek otrā kaudzē. */
  poseCount(a, dt, now) {
    const C = AMBIENT.count;
    const h = a.h;
    a.t += dt;
    const side = a.from === 0 ? -1 : 1; // avota kaudze: −1 – pa kreisi no galda centra (lokāli −u)
    const dst = -side;
    let reach = 0; let turn = 0;
    if (a.phase === 'take') {
      const k = Math.min(1, a.t / C.take);
      reach = Math.sin(k * Math.PI);
      turn = side * 0.45 * Math.sin(k * Math.PI);
      if (k >= 0.5 && !a.inHand.visible && a.counts[a.from] > 0) { a.counts[a.from]--; a.inHand.visible = true; this.syncStacks(a); }
      if (k >= 1) { a.phase = 'count'; a.t = 0; }
    } else if (a.phase === 'count') {
      const k = Math.min(1, a.t / C.count);
      h.leftArm.rotation.x = -1.05 + Math.sin(now * 18) * 0.05;
      h.leftArm.rotation.z = -0.35;
      reach = 0.15;
      h.head.rotation.x = 0.45;
      if (k >= 1) { a.phase = 'put'; a.t = 0; }
    } else {
      const k = Math.min(1, a.t / C.put);
      reach = Math.sin(k * Math.PI);
      turn = dst * 0.45 * Math.sin(k * Math.PI);
      if (k >= 0.5 && a.inHand.visible) { a.inHand.visible = false; a.counts[1 - a.from]++; a.moved++; this.syncStacks(a); }
      if (k >= 1) {
        a.phase = 'take'; a.t = 0;
        if (a.counts[a.from] === 0) a.from = 1 - a.from; // pārkrauj atpakaļ
      }
    }
    h.torso.rotation.y = turn;
    h.torso.rotation.x = 0.18 + 0.2 * reach;
    h.rightArm.rotation.x = -0.9 - 0.6 * reach;
    h.rightArm.rotation.z = -0.1;
    if (a.phase !== 'count') { h.leftArm.rotation.x = -0.7; h.leftArm.rotation.z = 0.05; h.head.rotation.x = 0.35; }
  }

  // ---------------------------------------------------------------- galda futbols (v17)
  /**
   * Cilpa: rokas uz rokturiem, stieņi slīd uz priekšu/atpakaļ (stroke), ik pa laikam strauja rotācija (sitiens); ik pēc
   * switch sekundēm tēls pārvieto rokas uz citu stieņu pāri (ķermenis pasliecas uz sāniem).
   */
  poseFoosball(a, dt, now) {
    const cfg = AMBIENT.foosball;
    const h = a.h;
    const t = now + a.offset;
    a.switchT -= dt;
    if (a.switchT <= 0) {
      a.hold = 1 - a.hold;
      a.spin = 1;
      a.switchT = cfg.switch[0] + this.rand() * (cfg.switch[1] - cfg.switch[0]);
    }
    // sānis pret galdu: rokas pie diviem blakus stieņiem; ķermenis pārvietojas gar galdu pie turētā pāra
    const held = a.rods.length >= 4 ? (a.side < 0 ? [a.hold * 2, a.hold * 2 + 1] : [3 - a.hold * 2, 2 - a.hold * 2]).map((k) => a.rods[k]) : a.rods.slice(0, 2);
    const cx = held.length ? held.reduce((s, r) => s + r.userData.x, 0) / held.length : 0;
    a.sway = (a.sway ?? cx) + (cx - (a.sway ?? cx)) * Math.min(1, dt * 3);
    h.root.position.x = a.x + a.lateral.x * a.sway * 0.5;
    h.root.position.z = a.z + a.lateral.z * a.sway * 0.5;
    const w = (Math.PI * 2) / cfg.stroke;
    const p1 = Math.sin(t * w);
    const p2 = Math.sin(t * w + 1.3);
    h.torso.rotation.x = 0.22 + 0.03 * Math.sin(t * w * 0.5);
    h.head.rotation.x = 0.35;
    h.leftArm.rotation.set(-0.72 + 0.12 * p1, 0, 0.16);
    h.rightArm.rotation.set(-0.72 + 0.12 * p2, 0, -0.16);
    a.spin = Math.max(0, a.spin - dt * 2.2);
    for (const r of a.rods) {
      const k = held.indexOf(r);
      const target = k < 0 ? 0 : (k === 0 ? p1 : p2) * cfg.slide * -a.side;
      r.position.z += (target - r.position.z) * Math.min(1, dt * 10);
      // sitiens: turētie stieņi strauji apgriežas; pārējie lēni atgriežas vertikāli
      if (k >= 0 && a.spin > 0) r.rotation.z += dt * 18 * a.spin * a.side;
      else {
        r.rotation.z = Math.atan2(Math.sin(r.rotation.z), Math.cos(r.rotation.z));
        r.rotation.z *= 1 - Math.min(1, dt * 4);
      }
    }
  }

  // ---------------------------------------------------------------- tualetes saruna (v15: Conversations)
  updateToilet(dt, player) {
    const T = this.toilet;
    if (!T) return;
    T.talk.update(dt, this.near(player, T.center, T.feet, AMBIENT.toiletTalk.hearRadius));
  }

  // ---------------------------------------------------------------- pirts
  updateSauna(dt, player) {
    const S = this.sauna;
    if (!S) return;
    const cfg = AMBIENT.sauna;
    const hear = this.near(player, S.center, S.feet, cfg.hearRadius);
    this.updateChant(dt, hear);
    if (!S.chant) S.talk.update(dt, hear);
    else if (S.talk.active) S.talk.interrupt();
    const [A, B] = S.by === 0 ? S.pair : [S.pair[1], S.pair[0]]; // A per B
    const dir = Math.sign(B.u - A.u) || 1; // pret otru (+x → yaw +)
    S.t -= dt;
    const turnK = S.phase === 'swapPause' ? 0 : 1;
    // abi pagriežas: pērējs – pret otru, pērtais – ar muguru pret pērēju; pērtais noliecas uz priekšu
    for (const q of S.pair) {
      const want = q.yaw + dir * 0.95 * turnK;
      q.h.root.rotation.y += (want - q.h.root.rotation.y) * Math.min(1, dt * 6);
    }
    B.h.torso.rotation.x += ((0.05 + 0.4 * turnK) - B.h.torso.rotation.x) * Math.min(1, dt * 6);
    A.h.torso.rotation.x += (0.05 - A.h.torso.rotation.x) * Math.min(1, dt * 6);
    // pērtā rokas uz ceļiem / pēc sitiena izplestas
    B.h.leftArm.rotation.set(-0.7 - 0.6 * B.jolt, 0, 0.1 + 0.6 * B.jolt);
    B.h.rightArm.rotation.set(-0.7 - 0.6 * B.jolt, 0, -0.1 - 0.6 * B.jolt);
    B.h.head.rotation.x = 0.15 - 0.4 * B.jolt;
    A.h.leftArm.rotation.set(-0.5, 0, 0.1);
    A.h.head.rotation.x = 0;
    // pērēja labā roka: atvēziens → sitiens → atpakaļ
    const arm = A.h.rightArm;
    let ax = -0.4;
    if (S.phase === 'windUp') ax = -0.6 - 2.3 * ease(1 - S.t / cfg.windUp);
    else if (S.phase === 'hit') ax = -2.9 + 2.0 * ease(1 - S.t / cfg.hit);
    else if (S.phase === 'recover') ax = -0.9 + 0.3 * ease(1 - S.t / cfg.recover);
    else if (S.phase === 'turn') ax = -0.4 - 0.2 * ease(1 - S.t / 0.5);
    arm.rotation.set(ax, 0, -0.15);
    const idleArm = B.h.rightArm; // pērtā slotiņa nokareni
    idleArm.rotation.z = Math.min(idleArm.rotation.z, -0.1);
    if (S.t > 0) return;
    const next = (phase, t) => { S.phase = phase; S.t = t; };
    switch (S.phase) {
      case 'swapPause': next('turn', 0.5); break;
      case 'turn': S.strike = 0; next('windUp', cfg.windUp); break;
      case 'windUp': next('hit', cfg.hit); break;
      case 'hit': {
        B.jolt = 1;
        S.strike += 1;
        next('recover', cfg.recover);
        break;
      }
      case 'recover':
        if (S.strike < cfg.strikes) next('windUp', cfg.windUp + cfg.pauseBetween);
        else if (S.talk.active) { S.strike = 0; next('windUp', cfg.windUp + cfg.swapPause); } // sarunas laikā lomas nemaina
        else next('swapPause', cfg.swapPause);
        if (S.phase === 'swapPause') S.by = 1 - S.by; // nākamajā reizē per otrs
        break;
      default: next('swapPause', cfg.swapPause);
    }
  }

  /**
   * v21: pirts dziesmas – reti (pēc AMBIENT.sauna.chant.silence sekundēm klusuma, tikai, ja spēlētājs dzird): viens no
   * pērējiem uzsāk īsu dziedājumu (amb.sauna.chant.N), otrs atbild, beigās abi kopā uzsauc „Bara, bada, bastu!”.
   * Dziedājuma laikā sarunas negaida rindā (pēc tā – parastā pauze); burbuļi neaizņem vadību (nav dialoga).
   */
  updateChant(dt, hear) {
    const S = this.sauna;
    const C = AMBIENT.sauna.chant;
    if (S.chantT == null) S.chantT = C.first[0] + (C.first[1] - C.first[0]) * this.rand();
    if (!S.chant) {
      if (hear && !S.talk.active) S.chantT -= dt;
      if (S.chantT > 0 || !hear || S.talk.active) return;
      const n = C.songs;
      let k = Math.floor(this.rand() * n) % n;
      if (k === S.lastChant && n > 1) k = (k + 1) % n;
      S.lastChant = k;
      const lead = Math.floor(this.rand() * 2);
      S.chant = { k, step: 0, t: 0, lead };
      S.chantCount = (S.chantCount || 0) + 1;
    }
    const ch = S.chant;
    ch.t -= dt;
    if (!hear) { ch.step = 99; ch.t = 0; }
    if (ch.t > 0) return;
    const who = (i) => `bather${((ch.lead + i) % 2) + 1}`;
    const line = (talker, key, secs) => {
      this.say(talker, key, secs, null);
      this.talkLog.push({ place: 'sauna-chant', conv: ch.k, line: ch.step, who: talker, npc: `amb-${talker}`, key, text: this.t(key), at: +this.time.toFixed(2), secs });
      if (this.talkLog.length > 40) this.talkLog.shift();
    };
    if (ch.step === 0) { line(who(0), `amb.sauna.chant.${ch.k + 1}.1`, C.lineSeconds); ch.t = C.lineSeconds + 0.3; } else if (ch.step === 1) { line(who(1), `amb.sauna.chant.${ch.k + 1}.2`, C.lineSeconds); ch.t = C.lineSeconds + 0.3; } else if (ch.step === 2) {
      line('bather1', 'amb.sauna.shout', C.shoutSeconds);
      line('bather2', 'amb.sauna.shout', C.shoutSeconds);
      for (const a of S.pair) a.jolt = 1; // abi palec uz lāvas
      ch.t = C.shoutSeconds;
    } else {
      S.chant = null;
      S.chantT = C.silence[0] + (C.silence[1] - C.silence[0]) * this.rand();
      S.talk.timer = Math.max(S.talk.timer, AMBIENT.talk.pauseSeconds[0]);
      return;
    }
    ch.step += 1;
  }

  /** Testiem / pārbaudei pārlūkā. */
  snapshot() {
    return {
      actors: this.actors.map((a) => ({ id: a.id, kind: a.kind, counts: a.counts ? [...a.counts] : undefined, moved: a.moved, sorted: typeof a.sorted === 'number' ? a.sorted : undefined, pages: a.pages, typing: a.typing, jolt: a.kind === 'watch' ? +a.jolt.toFixed(2) : undefined, food: a.food, x: +a.x.toFixed(2), z: +a.z.toFixed(2), feet: a.feet, yaw: +a.h.root.rotation.y.toFixed(2), arm: +a.h.rightArm.rotation.x.toFixed(2), visible: a.h.root.visible })),
      toilet: this.toilet ? this.toilet.talk.snapshot() : null,
      sauna: this.sauna ? { by: this.sauna.by, phase: this.sauna.phase, strike: this.sauna.strike, roles: this.sauna.roles, chant: this.sauna.chant ? { ...this.sauna.chant } : null, chantT: this.sauna.chantT != null ? +this.sauna.chantT.toFixed(1) : null, chantCount: this.sauna.chantCount || 0, ...this.sauna.talk.snapshot() } : null,
      steam: this.steam ? { visible: this.steam.grp.visible, n: this.steam.parts.length, maxY: +Math.max(...this.steam.parts.map((m) => m.position.y)).toFixed(2) } : null,
      log: this.talkLog.map((l) => ({ ...l })),
      inspector: this.inspector ? { phase: this.inspector.phase, remaining: this.inspector.remaining, sorted: { ...this.inspector.sorted }, piles: Object.fromEntries(Object.entries(this.inspector.piles).map(([k, p]) => [k, p.count])), log: this.inspector.log.slice(), visible: this.inspector.h.root.visible, inHand: this.inspector.inHand.some((m) => m.visible), flying: this.inspector.flights.length, yaw: +this.inspector.h.root.rotation.y.toFixed(2) } : null,
      talk: Object.fromEntries(Object.entries(this.talkers).map(([k, s]) => [k, s.bubbleTimer > 0 ? s.lastText : null])),
    };
  }
}
