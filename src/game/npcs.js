// Tēli: kvestu tēli (Pete, Tony, Danny, Sheety Sam, Danny brigāde) un fona mehāniķi, runas burbuļi.
// Konfigurācija – src/config/characters.js; frāzes – locales/phrases/<valoda>.json; loģika – npcBrain.js.
// Kvestu tēli var: stāvēt (pagriežas pret spēlētāju), iet uz vietu (walkTo), sekot spēlētājam (follow – pa viņa
// pēdām) un turēt pārvietojama objekta satveršanas punktu (attach).
import * as THREE from 'three';
import { Humanoid } from '../render/character.js';
import { QUEST_CHARACTERS, BACKGROUND_MECHANICS, SPEECH, CREW, MINIQUEST_CHARACTERS } from '../config/characters.js';
import { pickStation, planPath, planPathJob, SpeechScheduler, stationAllowed } from './npcBrain.js';

// v16: tālu tēlu animācija retāk (sk. animateLod)
export const ANIM_LOD = { near: 30, farStep: 0.1 };
const yawOf = (deg) => ((deg || 0) * Math.PI) / 180;
function lerpAngle(a, b, t) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
const faceYaw = (dx, dz) => Math.atan2(-dx, -dz);

export class NpcSystem {
  /**
   * @param o.getAvoid () => [{x, z, level, r}] – punkti, pie kuriem fona mehāniķi neapstājas
   * @param o.movables MovableSystem (attach – satveršanas punkti)
   */
  constructor({ scene, physics, layout, camera, bubbleRoot, getAvoid, getVersion = () => 0, movables = null, rand = Math.random }) {
    this.scene = scene;
    this.physics = physics;
    this.layout = layout;
    this.camera = camera;
    this.bubbleRoot = bubbleRoot;
    this.getAvoid = getAvoid;
    this.movables = movables;
    this.rand = rand;
    this.Y = layout.levels.y;
    this.speech = new SpeechScheduler(SPEECH);
    // v14: nekustīgi tēli bez modeļa šajā sistēmā – sēdošie Checkrunners (talk – runāšanas punkts galda priekšā)
    // un ainu tēli (src/game/ambient.js – tikai runas burbuļi)
    this.statics = [];
    this.phrases = [];
    this.bag = [];
    this.planBudget = 0;
    // ceļi starp darba vietām tiek kešoti (BFS ~0,1 s); kešu atmet, ja pārvietots kāds objekts
    this.getVersion = getVersion;
    this.pathCache = new Map();
    this.planQueue = [];
    this.planJob = null;
    this.cacheVersion = getVersion();

    const makeQuestNpc = (c, visible = true) => {
      const model = new Humanoid(c.look);
      model.root.visible = visible;
      scene.add(model.root);
      const feet = this.Y[c.level ?? 0];
      const entry = { x0: c.x - 0.3, x1: c.x + 0.3, z0: c.z - 0.3, z1: c.z + 0.3, y0: feet, y1: feet + 1.8, kind: 'npc', id: c.id, active: visible };
      physics.dynamic.push(entry);
      const npc = {
        id: c.id, cfg: c, model, x: c.x, z: c.z, feet, yaw: yawOf(c.yawDeg), baseYaw: yawOf(c.yawDeg), entry, bubble: null,
        mode: 'idle', path: null, pi: 0, onArrive: null, trail: [], visible, speed: 0,
      };
      this.place(npc);
      return npc;
    };
    // kvestu tēli – stāv savās vietās, ir šķēršļi spēlētājam
    this.quest = QUEST_CHARACTERS.map((c) => makeQuestNpc(c));
    // v24: minikvestu tēli (Mary pie caurlaižu punkta, Amy) – paslēpti, līdz minikvests tos parāda
    this.quest.push(...MINIQUEST_CHARACTERS.map((c) => makeQuestNpc(c, false)));
    // Danny brigāde – parādās tikai Danny kvestā
    this.crew = CREW.map((c) => makeQuestNpc({ x: 0, z: 0, level: 0, ...c }, false));

    // fona mehāniķi – sāk dažādās atļautās darba vietās
    const used = new Set();
    this.bg = [];
    for (let i = 0; i < BACKGROUND_MECHANICS.count; i++) {
      const st = pickStation(BACKGROUND_MECHANICS.stations, this.getAvoid(), BACKGROUND_MECHANICS.avoidRadius, used, rand);
      if (!st) break;
      used.add(st.id);
      const look = BACKGROUND_MECHANICS.looks[i % BACKGROUND_MECHANICS.looks.length];
      const model = new Humanoid(look);
      scene.add(model.root);
      const npc = {
        id: `bg${i + 1}`, model, x: st.x, z: st.z, feet: this.Y[st.level], yaw: yawOf(st.face),
        station: st, state: 'idle', timer: this.idleTime() * rand(), path: null, pi: 0, bubble: null,
      };
      this.place(npc);
      this.bg.push(npc);
    }
    for (const n of this.bg) this.chooseNext(n); // pirmie ceļi rēķinās fonā, kamēr tēli stāv
  }

  idleTime() {
    const [a, b] = BACKGROUND_MECHANICS.idleSeconds;
    return a + (b - a) * this.rand();
  }

  setPhrases(list) {
    this.phrases = list;
    this.bag = [];
  }

  nextPhrase() {
    if (!this.phrases.length) return null;
    if (!this.bag.length) this.bag = [...this.phrases].sort(() => this.rand() - 0.5);
    return this.bag.pop();
  }

  place(npc) {
    npc.model.root.position.set(npc.x, npc.feet, npc.z);
    npc.model.root.rotation.y = npc.yaw + Math.PI;
    if (npc.entry) {
      Object.assign(npc.entry, { x0: npc.x - 0.3, x1: npc.x + 0.3, z0: npc.z - 0.3, z1: npc.z + 0.3, y0: npc.feet, y1: npc.feet + 1.8 });
    }
  }

  all() {
    return [...this.quest, ...this.crew.filter((n) => n.visible), ...this.bg];
  }

  /** Runas burbulis virs galvas. */
  say(npc, text, secs = SPEECH.showSeconds, name = null) {
    if (!text || !npc) return;
    if (!npc.bubble) {
      npc.bubble = document.createElement('div');
      npc.bubble.className = 'bubble';
      this.bubbleRoot.appendChild(npc.bubble);
    }
    npc.bubble.innerHTML = '';
    if (name) {
      const b = document.createElement('b');
      b.textContent = `${name}: `;
      npc.bubble.appendChild(b);
    }
    npc.bubble.appendChild(document.createTextNode(text));
    npc.bubble.classList.remove('hidden');
    npc.bubbleTimer = secs;
    npc.lastText = text;
  }

  /**
   * v14: nekustīgs tēls. s = { id, x, z, feet, bubbleY, talk?: { x, z, r }, role? }. Ar talk – var runāt (E), kad
   * spēlētājs ir r rādiusā ap runāšanas punktu (piem., Checkrunner – galda priekšā, telpas pusē).
   */
  addStatic(s) {
    const n = { mode: 'idle', visible: true, static: true, bubble: null, bubbleTimer: 0, ...s };
    this.statics.push(n);
    return n;
  }

  /** Tuvākais kvesta tēls (vai sēdošs tēls ar runāšanas punktu), ar kuru var runāt. */
  nearestTalk(x, z, feet, reach = 1.9) {
    let best = null;
    for (const n of this.quest) {
      if (!n.visible || Math.abs(n.feet - feet) > 0.8) continue;
      const d = Math.hypot(n.x - x, n.z - z);
      if (d <= reach && (!best || d < best.d)) best = { npc: n, d };
    }
    for (const n of this.statics) {
      if (!n.talk || Math.abs(n.feet - feet) > 0.8) continue;
      const d = Math.hypot(n.talk.x - x, n.talk.z - z);
      if (d <= n.talk.r && (!best || d < best.d)) best = { npc: n, d };
    }
    return best;
  }

  byId(id) {
    return this.quest.find((n) => n.id === id) || this.crew.find((n) => n.id === id) || this.statics.find((n) => n.id === id) || null;
  }

  // ---------------------------------------------------------------- kvestu tēlu vadība

  show(npc, on = true) {
    npc.visible = on;
    npc.model.root.visible = on;
    npc.entry.active = on && npc.mode === 'idle';
    if (!on && npc.bubble) npc.bubble.classList.add('hidden');
  }

  /** Nekavējoties novieto (piem., pēc saglabājuma ielādes vai „aizgāja uz sapulci”). */
  teleport(npc, x, z, feet = 0, yawDeg = null) {
    Object.assign(npc, { x, z, feet, path: null, onArrive: null, trail: [], attach: null });
    if (yawDeg != null) npc.yaw = npc.baseYaw = yawOf(yawDeg);
    this.setMode(npc, 'idle');
    this.place(npc);
  }

  setMode(npc, mode) {
    npc.mode = mode;
    // ejot / sekojot / turot objektu tēls nav šķērslis (lai neiesprostotu spēlētāju un pats sevi BFS)
    npc.entry.active = npc.visible && mode === 'idle';
  }

  /** Iet uz punktu pa BFS ceļu (step – režģa solis; kāpnēm / platformām vajag 0.25). */
  walkTo(npc, to, { onArrive = null, step = 0.5, faceDeg = null } = {}) {
    this.setMode(npc, 'walk');
    const feet = to.feet ?? 0;
    let path = planPath(this.physics, this.layout, { x: npc.x, z: npc.z, feet: npc.feet }, { x: to.x, z: to.z, feet }, { step });
    const found = !!path;
    if (!path) path = [{ x: npc.x, z: npc.z, feet: npc.feet }, { x: to.x, z: to.z, feet }]; // rezerve: taisni
    npc.path = path;
    npc.pi = 1;
    npc.onArrive = onArrive;
    npc.faceAfter = faceDeg;
    return found;
  }

  goHome(npc, onArrive = null) {
    const c = npc.cfg;
    this.walkTo(npc, { x: c.x, z: c.z, feet: this.Y[c.level ?? 0] }, { onArrive, faceDeg: c.yawDeg });
  }

  /** Sekot spēlētājam (pa viņa pēdām), turot ~dist m atstarpi. */
  follow(npc, dist = 2.0) {
    this.setMode(npc, 'follow');
    npc.followDist = dist;
    npc.trail = [];
    npc.path = null;
  }

  /** Turēt objekta satveršanas punktu (stāv tur, rokas uz priekšu). */
  attach(npc, item, gi) {
    this.setMode(npc, 'attach');
    npc.attach = { item, gi };
  }

  stop(npc) {
    npc.path = null;
    npc.attach = null;
    this.setMode(npc, 'idle');
    npc.baseYaw = npc.yaw;
  }

  /**
   * v16: tēla animācija pēc attāluma – tuvāk par ANIM_LOD.near katrā kadrā, tālāk ~1/ANIM_LOD.farStep reizes sekundē
   * (uzkrātais dt, tāpēc kustības ātrums nemainās). Pozīcija (place) joprojām katrā kadrā.
   */
  animateLod(n, dt, player, speed, carrying, now) {
    const far = Math.hypot(player.x - n.x, player.z - n.z) + Math.abs(player.feet - n.feet) * 3 > ANIM_LOD.near;
    n.animAcc = (n.animAcc || 0) + dt;
    if (far && n.animAcc < ANIM_LOD.farStep) return;
    n.model.animate(Math.min(n.animAcc, 0.25), speed, carrying, false, false, now);
    n.animAcc = 0;
  }

  // ---------------------------------------------------------------- fona mehāniķi

  /**
   * Kešots ceļš starp darba vietām: masīvs, null (ceļa nav) vai undefined – vēl nav aprēķināts (tad tas tiek ielikts
   * rindā un aprēķināts fonā ar plan(), sk. zemāk). v16: agrāk BFS rēķināja sinhroni (0,1–1 s) – kadri aizķērās.
   */
  pathBetween(a, b, urgent = false) {
    this.checkCache();
    const key = `${a.id}>${b.id}`;
    if (this.pathCache.has(key)) return this.pathCache.get(key);
    if (this.planJob?.key !== key && !this.planQueue.some((q) => q.key === key)) {
      const item = { a, b, key };
      if (urgent) this.planQueue.unshift(item);
      else this.planQueue.push(item);
    }
    return undefined;
  }

  /** Kešu atmet, ja pārvietots kāds objekts (ceļi var būt mainījušies). */
  checkCache() {
    if (this.cacheVersion === this.getVersion()) return;
    this.pathCache.clear();
    this.planQueue = [];
    this.planJob = null;
    this.cacheVersion = this.getVersion();
  }

  /** v16: ceļu aprēķins fonā – ne ilgāk par budgetMs milisekundēm kadrā (BFS pa daļām, planPathJob). */
  plan(budgetMs = 2) {
    this.checkCache();
    const t0 = performance.now();
    for (;;) {
      const left = budgetMs - (performance.now() - t0);
      if (left <= 0) return;
      if (!this.planJob) {
        const next = this.planQueue.shift();
        if (!next) return;
        if (this.pathCache.has(next.key)) continue;
        const { a, b } = next;
        next.job = planPathJob(this.physics, this.layout, { x: a.x, z: a.z, feet: this.Y[a.level] }, { x: b.x, z: b.z, feet: this.Y[b.level] });
        this.planJob = next;
      }
      if (!this.planJob.job.step(left)) return;
      const { a, b, key, job } = this.planJob;
      this.planJob = null;
      this.pathCache.set(key, job.path);
      if (job.path) this.pathCache.set(`${b.id}>${a.id}`, [...job.path].reverse());
    }
  }

  /** Nākamā darba vieta (izvēlas jau ierodoties, lai ceļu paspēj aprēķināt, kamēr tēls stāv). */
  chooseNext(npc, avoid = this.getAvoid()) {
    const taken = (s) => this.bg.some((b) => b !== npc && (b.station?.id === s.id || b.next?.id === s.id));
    const ok = (s) => s && s.id !== npc.station?.id && !taken(s) && stationAllowed(s, avoid, BACKGROUND_MECHANICS.avoidRadius);
    if (!ok(npc.next)) {
      const exclude = new Set([npc.station?.id, ...this.bg.filter((b) => b !== npc).flatMap((b) => [b.station?.id, b.next?.id])]);
      npc.next = pickStation(BACKGROUND_MECHANICS.stations, avoid, BACKGROUND_MECHANICS.avoidRadius, exclude, this.rand);
    }
    if (npc.next) this.pathBetween(npc.station, npc.next);
    return npc.next;
  }

  startWalk(npc) {
    const st = this.chooseNext(npc);
    if (!st) {
      npc.timer = 3;
      return;
    }
    const path = this.pathBetween(npc.station, st, true);
    if (path === undefined) {
      npc.timer = 0.3; // vēl rēķina – pastāv vēl mirkli
      return;
    }
    if (!path) {
      npc.next = null;
      npc.timer = 4;
      return;
    }
    npc.station = st;
    npc.next = null;
    npc.path = path;
    npc.pi = 1;
    npc.state = 'walk';
  }

  /** Viens solis pa ceļu; atgriež true, kad ceļš beidzies. */
  stepPath(n, dt, speed) {
    const p = n.path[n.pi];
    const dx = p.x - n.x;
    const dz = p.z - n.z;
    const d = Math.hypot(dx, dz);
    const step = speed * dt;
    if (d <= step) {
      n.x = p.x;
      n.z = p.z;
      if (p.feet != null) n.feet = p.feet;
      n.pi++;
      return n.pi >= n.path.length;
    }
    n.x += (dx / d) * step;
    n.z += (dz / d) * step;
    // pa kāpnēm / rampām – grīdas augstums tieši zem kājām
    const f = this.physics.floorAt(n.x, n.z, n.feet + 0.3);
    if (Math.abs(f - n.feet) < 0.6) n.feet = f;
    n.yaw = lerpAngle(n.yaw, faceYaw(dx, dz), Math.min(1, dt * 8));
    return false;
  }

  updateQuestNpc(n, dt, now, player) {
    let speed = 0;
    let holding = false;
    if (n.mode === 'walk' && n.path) {
      speed = BACKGROUND_MECHANICS.walkSpeed * 1.1 * (n.speedMul || 1); // v24: speedMul – steidzīgs solis (Amy)
      if (this.stepPath(n, dt, speed)) {
        n.path = null;
        this.setMode(n, 'idle');
        n.baseYaw = n.faceAfter != null ? yawOf(n.faceAfter) : n.yaw;
        const cb = n.onArrive;
        n.onArrive = null;
        cb?.(n);
      }
    } else if (n.mode === 'follow') {
      // pēdas: spēlētāja punkti ik pēc 0,4 m; teleportācija (lēciens > 3 m) – ceļš no jauna
      const last = n.trail[n.trail.length - 1];
      const pp = { x: player.x, z: player.z, feet: player.feet };
      if (!last || Math.hypot(last.x - pp.x, last.z - pp.z) > 0.4 || Math.abs(last.feet - pp.feet) > 0.3) {
        if (last ? Math.hypot(last.x - pp.x, last.z - pp.z) > 3 : Math.hypot(n.x - pp.x, n.z - pp.z) > 3) {
          const path = planPath(this.physics, this.layout, { x: n.x, z: n.z, feet: n.feet }, pp, { step: 0.5 });
          n.trail = path ? path.slice(1) : [pp];
        } else n.trail.push(pp);
      }
      const dPlayer = Math.hypot(player.x - n.x, player.z - n.z) + Math.abs(player.feet - n.feet) * 2;
      if (dPlayer > n.followDist && n.trail.length) {
        speed = BACKGROUND_MECHANICS.walkSpeed * (dPlayer > 8 ? 2.0 : 1.4); // atpalicis – iet ātrāk
        let budget = speed * dt;
        while (budget > 1e-4 && n.trail.length) {
          const t = n.trail[0];
          const d = Math.hypot(t.x - n.x, t.z - n.z);
          if (d <= budget) {
            n.x = t.x;
            n.z = t.z;
            n.feet = t.feet;
            budget -= d;
            n.trail.shift();
          } else {
            n.x += ((t.x - n.x) / d) * budget;
            n.z += ((t.z - n.z) / d) * budget;
            const f = this.physics.floorAt(n.x, n.z, n.feet + 0.3);
            if (Math.abs(f - n.feet) < 0.6) n.feet = f;
            n.yaw = lerpAngle(n.yaw, faceYaw(t.x - n.x, t.z - n.z), Math.min(1, dt * 8));
            budget = 0;
          }
        }
      } else {
        n.yaw = lerpAngle(n.yaw, faceYaw(player.x - n.x, player.z - n.z), Math.min(1, dt * 4));
      }
    } else if (n.mode === 'attach' && n.attach && this.movables) {
      const { item, gi } = n.attach;
      const p = this.movables.gripWorld(item, gi);
      const dir = this.movables.pushDir(item, gi);
      speed = Math.hypot(p.x - n.x, p.z - n.z) / Math.max(dt, 1e-3);
      n.x = p.x;
      n.z = p.z;
      n.feet = item.y;
      n.yaw = lerpAngle(n.yaw, faceYaw(dir.x, dir.z), Math.min(1, dt * 8));
      holding = true;
    } else {
      // stāv: pagriežas pret spēlētāju, ja tas ir tuvu
      const d = Math.hypot(player.x - n.x, player.z - n.z);
      const target = d < 5 && Math.abs(player.feet - n.feet) < 1 ? faceYaw(player.x - n.x, player.z - n.z) : n.baseYaw;
      n.yaw = lerpAngle(n.yaw, target, Math.min(1, dt * 4));
    }
    n.speed = speed;
    this.animateLod(n, dt, player, Math.min(speed, 3), holding || !!n.carry, now);
    this.place(n);
  }

  update(dt, now, player) {
    const avoid = this.getAvoid();
    this.planBudget = 1; // ne vairāk kā viena ceļa plānošana kadrā
    this.plan(2); // v16: ceļu aprēķins fonā (≤ 2 ms kadrā)

    for (const n of this.bg) {
      let speed = 0;
      if (n.state === 'idle') {
        n.timer -= dt;
        // ja darba vieta tagad ir pie aktīva kvesta mērķa – aiziet uzreiz
        const mustLeave = !stationAllowed(n.station, avoid, BACKGROUND_MECHANICS.avoidRadius);
        if ((n.timer <= 0 || mustLeave) && this.planBudget > 0) {
          this.planBudget--;
          this.startWalk(n);
        }
        n.yaw = lerpAngle(n.yaw, yawOf(n.station.face), Math.min(1, dt * 3));
      } else if (n.state === 'walk') {
        if (this.stepPath(n, dt, BACKGROUND_MECHANICS.walkSpeed)) {
          n.state = 'idle';
          n.timer = this.idleTime();
          n.path = null;
          this.chooseNext(n, avoid);
        }
        speed = BACKGROUND_MECHANICS.walkSpeed;
      }
      this.animateLod(n, dt, player, speed, n.state === 'idle' && Math.sin(now * 1.3 + n.x) > 0.3, now);
      this.place(n);
    }

    for (const n of [...this.quest, ...this.crew]) if (n.visible) this.updateQuestNpc(n, dt, now, player);

    // frāzes: tikai dzirdamā attālumā, ar atstarpēm (kvestu tēli, kamēr iet / tur, nepļāpā)
    if (this.phrases.length) {
      const near = this.all().filter((n) => (n.mode ?? 'idle') === 'idle' && Math.hypot(player.x - n.x, player.z - n.z) < SPEECH.hearRadius && Math.abs(player.feet - n.feet) < 2 && !(n.bubbleTimer > 0));
      if (near.length && this.rand() < dt * 0.6) {
        const n = near[Math.floor(this.rand() * near.length) % near.length];
        if (this.speech.canSpeak(n.id, now)) {
          this.speech.mark(n.id, now);
          this.say(n, this.nextPhrase());
        }
      }
    }

    // burbuļu novietojums ekrānā
    const v = new THREE.Vector3();
    for (const n of [...this.quest, ...this.crew, ...this.bg, ...this.statics]) {
      if (!n.bubble) continue;
      if (n.bubbleTimer > 0) n.bubbleTimer -= dt;
      const show = n.bubbleTimer > 0 && n.visible !== false;
      v.set(n.x, n.feet + (n.bubbleY ?? 2.3 * (n.cfg?.look?.scale ?? 1)), n.z).project(this.camera);
      const vis = show && v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1;
      n.bubble.classList.toggle('hidden', !vis);
      if (vis) {
        n.bubble.style.left = `${((v.x + 1) / 2) * innerWidth}px`;
        n.bubble.style.top = `${((1 - v.y) / 2) * innerHeight}px`;
      }
    }
  }

  /** Atkļūdošanai / testiem. */
  snapshot() {
    const q = (n) => ({ id: n.id, x: n.x, z: n.z, feet: n.feet, mode: n.mode, visible: n.visible, text: n.bubbleTimer > 0 ? n.lastText : null });
    return {
      quest: this.quest.map(q),
      crew: this.crew.map(q),
      bg: this.bg.map((n) => ({ id: n.id, x: n.x, z: n.z, state: n.state, station: n.station?.id, text: n.bubbleTimer > 0 ? n.lastText : null })),
      statics: this.statics.map((n) => ({ id: n.id, x: n.x, z: n.z, feet: n.feet, talk: n.talk || null, text: n.bubbleTimer > 0 ? n.lastText : null })),
      lastAny: this.speech.lastAny,
    };
  }
}
