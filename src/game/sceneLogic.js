// v25: fona ainu loģika bez Three.js un DOM (lieto office13.js, main.js un tests/v25.test.js).
import { lineSeconds } from './ambientTalk.js';

const DEG = Math.PI / 180;

/** Loga centrs pasaulē (y – absolūtais augstums). */
export function windowCenter(cfg, b) {
  return { x: b.x, y: cfg.feet + b.sill + b.h / 2, z: b.wall };
}

/**
 * Vai spēlētājs no gaiteņa skatās kādā no gaiteņa logiem? Atgriež loga indeksu vai −1.
 * @param player { x, z, feet }
 * @param cam    { pos: { x, y, z }, dir: { x, y, z } } – kameras pozīcija un (normēts) skata virziens
 */
export function lookingAtWindow(cfg, player, cam) {
  const T = cfg.trigger;
  if (Math.abs(player.feet - cfg.feet) > 0.6) return -1;
  const C = cfg.corridor;
  if (player.x < C.x[0] || player.x > C.x[1] || player.z < C.z[0] || player.z > C.z[1]) return -1;
  const d = cam.dir;
  const hl = Math.hypot(d.x, d.z);
  // kamera vērsta uz telpas pusi (ziemeļi = −z), nevis gar gaiteni
  if (hl < 1e-6 || -d.z / hl < T.minNorth) return -1;
  const cos = Math.cos(T.maxAngleDeg * DEG);
  let best = -1;
  let bestCos = cos;
  cfg.blinds.forEach((b, i) => {
    if (!b.corridor) return;
    const w = windowCenter(cfg, b);
    if (Math.hypot(player.x - w.x, player.z - w.z) > T.maxDist) return;
    const vx = w.x - cam.pos.x;
    const vy = w.y - cam.pos.y;
    const vz = w.z - cam.pos.z;
    const n = Math.hypot(vx, vy, vz);
    if (n < 1e-6) return;
    const c = (vx * d.x + vy * d.y + vz * d.z) / n;
    if (c >= bestCos) { bestCos = c; best = i; }
  });
  return best;
}

/** Vienreizējs trigeris: nostrādā, kad nosacījums izpildīts dwell sekundes pēc kārtas; pēc tam vairs nekad (sesijā). */
export class OneShotLook {
  constructor(dwell) {
    this.dwell = dwell;
    this.t = 0;
    this.fired = false;
  }

  /** @returns true tikai tajā kadrā, kad nostrādā */
  update(dt, looking) {
    if (this.fired) return false;
    this.t = looking ? this.t + dt : 0;
    if (this.t >= this.dwell) { this.fired = true; return true; }
    return false;
  }
}

/**
 * v28: atkārtojams loga trigeris (Office 13). Stāvokļi:
 *   armed   – gaida: spēlētājs apstājies (stopped) un skatās logā dwell sekundes pēc kārtas → 'notice'
 *   noticed – aina aizver žalūzijas; kad aizvērtas, aina izsauc closed()
 *   closed  – žalūzijas ciet; skaita, cik ilgi spēlētājs NESKATĀS logā (aizgriezies vai aizgājis); skatoties – skaitītājs
 *             no nulles. awaySeconds pēc kārtas → 'reopen'
 *   reopening – aina atver žalūzijas un atgriežas pie darba; tad izsauc rearm() → armed
 */
export class WindowWatch {
  constructor({ dwell, awaySeconds }) {
    this.dwell = dwell;
    this.awaySeconds = awaySeconds;
    this.state = 'armed';
    this.t = 0;
    this.away = 0;
    this.notices = 0;
    this.reopens = 0;
  }

  /** @returns 'notice' | 'reopen' | null (tikai tajā kadrā, kad mainās) */
  update(dt, looking, stopped = true) {
    if (this.state === 'armed') {
      this.t = looking && stopped ? this.t + dt : 0;
      if (this.t >= this.dwell) { this.state = 'noticed'; this.t = 0; this.notices++; return 'notice'; }
      return null;
    }
    if (this.state === 'closed') {
      this.away = looking ? 0 : this.away + dt;
      if (this.away >= this.awaySeconds) { this.state = 'reopening'; this.away = 0; this.reopens++; return 'reopen'; }
    }
    return null;
  }

  closed() { if (this.state === 'noticed') { this.state = 'closed'; this.away = 0; } }

  rearm() { this.state = 'armed'; this.t = 0; }
}

/** Leņķis (rad), lai Humanoid (rotation.y = 0 → skatās uz +z) skatītos no (x, z) uz (tx, tz). */
export function yawTo(x, z, tx, tz) {
  return Math.atan2(tx - x, tz - z);
}

/** Īsākais pagrieziens no a uz b (rad). */
export function angleDelta(a, b) {
  let d = (b - a) % (2 * Math.PI);
  if (d > Math.PI) d -= 2 * Math.PI;
  if (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

/**
 * Recepcionistes replikas: tikai, kad spēlētājs dzird; pamīšus Friends atsauce un angāra joks; katrā grupā – sajaukts
 * „maiss” (visas pirms atkārtošanās), viena un tā pati replika nekad divreiz pēc kārtas; starp replikām – pauze.
 */
export class ReceptionBanter {
  constructor(cfg, { rand = Math.random, t = (k) => k } = {}) {
    this.cfg = cfg;
    this.rand = rand;
    this.t = t;
    this.timer = cfg.firstDelay;
    this.wasNear = false;
    this.group = rand() < 0.5 ? 'friends' : 'hangar';
    this.bags = { friends: [], hangar: [] };
    this.last = null;
    this.history = [];
  }

  nextKey() {
    const g = this.group;
    this.group = g === 'friends' ? 'hangar' : 'friends';
    let bag = this.bags[g];
    if (!bag.length) {
      bag = [...this.cfg[g]];
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(this.rand() * (i + 1)) % (i + 1);
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      // jaunā maisa pirmā (pop – pēdējā) nedrīkst būt tā pati, kas pēdējā izteiktā
      if (bag.length > 1 && bag[bag.length - 1] === this.last) [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
      this.bags[g] = bag;
    }
    return bag.pop();
  }

  /** @returns { key, text, secs } – ja šajā kadrā jāsaka replika, citādi null */
  update(dt, near) {
    if (near && !this.wasNear) this.timer = Math.max(this.timer, this.cfg.firstDelay);
    this.wasNear = near;
    if (!near) return null;
    this.timer -= dt;
    if (this.timer > 0) return null;
    const key = this.nextKey();
    const text = this.t(key);
    const secs = lineSeconds(text, this.cfg.lineSeconds);
    const [p0, p1] = this.cfg.pauseSeconds;
    this.timer = secs + p0 + (p1 - p0) * this.rand();
    this.last = key;
    this.history.push(key);
    if (this.history.length > 60) this.history.shift();
    return { key, text, secs };
  }

  snapshot() {
    return { timer: +this.timer.toFixed(2), last: this.last, history: [...this.history] };
  }
}
