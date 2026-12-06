// v26: ainu un ēdnīcas loģika bez Three.js un DOM (lieto scenesV26.js, main.js un tests/v26.test.js).
import { lineSeconds } from './ambientTalk.js';

/** Vai punkts (x, z) ir taisnstūrī { x: [a, b], z: [c, d] } ar atkāpi m. */
export function inRect(r, x, z, m = 0) {
  return x > r.x[0] + m && x < r.x[1] - m && z > r.z[0] + m && z < r.z[1] - m;
}

/** Nākamais elements „maisā”: visi pēc kārtas sajaukti, pirms atkārtojas; jaunā maisa pirmais ≠ iepriekšējais. */
export class LineBag {
  constructor(keys, rand = Math.random) {
    this.keys = keys;
    this.rand = rand;
    this.bag = [];
    this.last = null;
  }

  next() {
    if (!this.bag.length) {
      const b = [...this.keys];
      for (let i = b.length - 1; i > 0; i--) {
        const j = Math.floor(this.rand() * (i + 1)) % (i + 1);
        [b[i], b[j]] = [b[j], b[i]];
      }
      if (b.length > 1 && b[b.length - 1] === this.last) [b[0], b[b.length - 1]] = [b[b.length - 1], b[0]];
      this.bag = b;
    }
    this.last = this.bag.pop();
    return this.last;
  }
}

/**
 * QA: jautājums, kad spēlētājs ienāk telpā (pāreja ārpuse → iekšpuse). Jautājumi – pēc kārtas pa apli (rotējošs saraksts).
 * Pēc jautājuma – cooldown s, kuru laikā jauna ienākšana jautājumu neizraisa. Nekad nebloķē spēlētāju.
 */
export class DoorwayQuestions {
  constructor(cfg, { t = (k) => k } = {}) {
    this.cfg = cfg;
    this.t = t;
    this.index = 0;
    this.since = Infinity; // s kopš pēdējā jautājuma
    this.wasInside = null; // null – vēl nav zināms (spēle sākas telpā – tā nav „ienākšana”)
    this.pending = -1; // s līdz jautājumam (paceļ galvu); −1 – nekas negaida
    this.asked = [];
    this.entries = 0;
    this.skipped = 0;
  }

  /** @returns { key, text, secs } – jautājums šajā kadrā; { look: true } – tikko ienāca (jāpaceļ galva); citādi null */
  update(dt, inside) {
    this.since += dt;
    const entered = this.wasInside === false && inside;
    this.wasInside = inside;
    let out = null;
    if (entered) {
      this.entries++;
      if (this.since >= this.cfg.cooldown && this.pending < 0) {
        this.pending = this.cfg.delay;
        out = { look: true };
      } else this.skipped++;
    }
    if (this.pending >= 0) {
      this.pending -= dt;
      if (this.pending < 0) {
        const key = this.cfg.keys[this.index % this.cfg.keys.length];
        this.index++;
        this.since = 0;
        const text = this.t(key);
        const q = { key, text, secs: lineSeconds(text, this.cfg.lineSeconds) };
        this.asked.push(key);
        return q;
      }
    }
    return out;
  }

  snapshot() {
    return { index: this.index, since: Number.isFinite(this.since) ? +this.since.toFixed(2) : null, asked: [...this.asked], entries: this.entries, skipped: this.skipped, pending: this.pending >= 0 };
  }
}

/**
 * Mechanics room 14 – skrējienu plānotājs. Kad spēlētājs tuvumā, ik pēc burstGap s sāk „skrējienu”: 1…maxRunners brīvi
 * mehāniķi; pirmais sāk uzreiz, katrs nākamais – ne ātrāk kā stagger s pēc iepriekšējā replikas (replikas nepārklājas).
 */
export class RushScheduler {
  constructor(cfg, { rand = Math.random } = {}) {
    this.cfg = cfg;
    this.rand = rand;
    this.timer = cfg.firstDelay;
    this.queue = [];
    this.sinceLine = Infinity;
    this.lines = new LineBag(cfg.keys, rand);
    this.bursts = 0;
  }

  /**
   * @param free   brīvo (sēdošo) mehāniķu id saraksts
   * @returns { id, key } – šim mehāniķim tagad jāsāk skriet un jāsauc replika; citādi null
   */
  update(dt, near, free) {
    this.sinceLine += dt;
    if (this.queue.length) {
      if (this.sinceLine < this.cfg.stagger) return null;
      const id = this.queue.shift();
      if (!free.includes(id)) return null;
      return this.fire(id);
    }
    if (!near) return null;
    this.timer -= dt;
    if (this.timer > 0 || !free.length) return null;
    const pool = [...free];
    const n = Math.min(pool.length, 1 + Math.floor(this.rand() * this.cfg.maxRunners));
    const pick = [];
    for (let i = 0; i < n; i++) pick.push(pool.splice(Math.floor(this.rand() * pool.length) % pool.length, 1)[0]);
    const [g0, g1] = this.cfg.burstGap;
    this.timer = g0 + (g1 - g0) * this.rand();
    this.bursts++;
    this.queue = pick.slice(1);
    // pirmais var sākt tikai, ja iepriekšējā replika jau izlasīta
    if (this.sinceLine < this.cfg.stagger) { this.queue.unshift(pick[0]); return null; }
    return this.fire(pick[0]);
  }

  fire(id) {
    this.sinceLine = 0;
    return { id, key: this.lines.next() };
  }
}

/** Apļa maršruts: no sākuma punkta uz tuvāko apļa stūri, laps apļi pulksteņrādītāja virzienā, atpakaļ uz sākumu. */
export function rushRoute(start, loop, laps = 1) {
  let k = 0;
  let best = Infinity;
  loop.forEach(([x, z], i) => {
    const d = Math.hypot(x - start.x, z - start.z);
    if (d < best) { best = d; k = i; }
  });
  const pts = [];
  for (let i = 0; i <= loop.length * laps; i++) {
    const [x, z] = loop[(k + i) % loop.length];
    pts.push({ x, z });
  }
  pts.push({ x: start.x, z: start.z });
  return pts;
}

/**
 * Ēdnīca: šķīvis → ēdiens → kase (bez naudas) → šķīvi atpakaļ. Stāvokļi: none, plate, served, paid.
 * Katru soli var izdarīt tikai vienreiz katrā aplī; atkārtots E tajā pašā stāvoklī neko nedod.
 */
export class MealFlow {
  constructor(cfg) {
    this.cfg = cfg;
    this.state = 'none';
    this.lockT = 0;
    this.rounds = 0;
    this.served = 0;
    this.paid = 0;
    this.log = [];
  }

  get holding() {
    return this.state !== 'none';
  }

  update(dt) {
    if (this.lockT > 0) this.lockT = Math.max(0, this.lockT - dt);
  }

  /** Kura vieta (plates / food / checkout) ir tuvumā – tuvākā rādiusā. */
  spotAt(x, z) {
    let best = null;
    for (const id of ['plates', 'food', 'checkout']) {
      const s = this.cfg[id];
      const d = Math.hypot(s.x - x, s.z - z);
      if (d <= s.r && (!best || d < best.d)) best = { id, d };
    }
    return best?.id ?? null;
  }

  /**
   * Ko var darīt šajā vietā: { action, key } (action – null, ja tikai padoms) vai null.
   * @param busy – rokas aizņemtas ar ko citu (sūknis, priekšmets) – šķīvi paņemt nevar
   */
  available(x, z, busy = false) {
    const spot = this.spotAt(x, z);
    if (!spot) return null;
    const s = this.state;
    if (spot === 'plates') {
      if (s === 'none') return busy ? null : { action: 'take', key: 'interact.canteen.take' };
      return { action: 'return', key: 'interact.canteen.return' };
    }
    if (spot === 'food') {
      if (s === 'plate') return { action: 'serve', key: 'interact.canteen.serve' };
      return null;
    }
    if (spot === 'checkout') {
      if (s === 'served') return { action: 'pay', key: 'interact.canteen.pay' };
      if (s === 'plate') return { action: null, key: 'interact.canteen.needFood' };
      if (s === 'none') return busy ? null : { action: null, key: 'interact.canteen.needPlate' };
      return null;
    }
    return null;
  }

  /** Izpilda darbību; atgriež ziņas atslēgu vai null (nav atļauts / dublikāts / bloķēts). */
  act(action) {
    if (!action || this.lockT > 0) return null;
    const from = this.state;
    const ok = { take: from === 'none', serve: from === 'plate', pay: from === 'served', return: from !== 'none' }[action];
    if (!ok) return null;
    this.state = { take: 'plate', serve: 'served', pay: 'paid', return: 'none' }[action];
    if (action === 'serve') this.served++;
    if (action === 'pay') this.paid++;
    if (action === 'return' && from === 'paid') this.rounds++;
    this.lockT = this.cfg.lock;
    this.log.push({ action, from, to: this.state });
    if (this.log.length > 40) this.log.shift();
    return { take: 'msg.canteen.taken', serve: 'msg.canteen.served', pay: 'msg.canteen.paid', return: 'msg.canteen.returned' }[action];
  }

  snapshot() {
    return { state: this.state, rounds: this.rounds, served: this.served, paid: this.paid, lock: +this.lockT.toFixed(2), log: this.log.slice() };
  }
}
