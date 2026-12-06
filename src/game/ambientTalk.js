// v15: ainu tēlu sarunas (tualete, pirts). Bez Three.js un DOM – lieto ambient.js un testi (tests/v15.test.js).
//   – sarunu sāk tikai tad, kad spēlētājs ir tuvumā (near = true);
//   – izvēlas vienu sarunu nejauši, bet ne to pašu, kas bija iepriekšējā (arī ja iepriekšējā tika pārtraukta);
//   – replikas rāda pēc kārtas ar runātāju (who), katru – ilgumu pēc teksta garuma, starp tām neliela atstarpe;
//   – pēc pabeigtas sarunas – pauze (pauseSeconds); ja spēlētājs aiziet vai maina valodu – saruna pārtraukta;
//   – teksts tiek nolasīts (t) replikas brīdī, tātad vienmēr spēles izvēlētajā valodā.

export function lineSeconds(text, cfg) {
  const s = cfg.base + cfg.perChar * String(text).length;
  return Math.min(cfg.max, Math.max(cfg.min, s));
}

export class Conversations {
  /**
   * @param o.conversations [[{ who, key }, ...], ...]
   * @param o.talk          AMBIENT.talk (ilgumi, pauzes)
   * @param o.speak         (who, text, secs, line, convIndex) => void – parāda repliku
   * @param o.hush          (who) => void – paslēpj runātāja burbuli (pārtraucot)
   * @param o.t             tulkošana (atslēga → teksts izvēlētajā valodā)
   */
  constructor({ conversations, talk, speak, hush = () => {}, t = (k) => k, rand = Math.random, name = '' }) {
    this.list = conversations;
    this.cfg = talk;
    this.speak = speak;
    this.hush = hush;
    this.t = t;
    this.rand = rand;
    this.name = name;
    this.cur = null; // pašreizējās sarunas indekss
    this.line = 0; // nākamās replikas indekss
    this.timer = talk.firstDelay;
    this.last = -1; // iepriekšējās (sāktās) sarunas indekss
    this.wasNear = false;
    this.history = []; // sāktās sarunas (indeksi) – pārbaudei
  }

  get active() { return this.cur != null; }

  pick() {
    const n = this.list.length;
    if (n <= 1) return 0;
    let i = Math.floor(this.rand() * (n - 1)) % (n - 1);
    if (i >= this.last && this.last >= 0) i += 1; // izlaiž iepriekšējo
    return i;
  }

  /** Pārtrauc iesākto sarunu (spēlētājs aizgāja / valodas maiņa). Nākamā – ne ātrāk kā pēc resumeDelay. */
  interrupt() {
    if (this.cur == null) return;
    for (const l of this.list[this.cur]) this.hush(l.who);
    this.cur = null;
    this.timer = Math.max(this.timer, this.cfg.resumeDelay);
  }

  update(dt, near) {
    if (near && !this.wasNear && this.cur == null) this.timer = Math.max(this.timer, this.cfg.firstDelay);
    this.wasNear = near;
    if (this.cur != null && !near) { this.interrupt(); return; }
    this.timer -= dt;
    if (this.timer > 0) return;
    if (this.cur == null) {
      if (!near) { this.timer = 0; return; }
      this.cur = this.pick();
      this.last = this.cur;
      this.line = 0;
      this.history.push(this.cur);
      if (this.history.length > 50) this.history.shift();
    }
    const lines = this.list[this.cur];
    if (this.line < lines.length) {
      const l = lines[this.line];
      const text = this.t(l.key);
      const secs = lineSeconds(text, this.cfg.lineSeconds);
      this.speak(l.who, text, secs, l, this.cur, this.line);
      this.line += 1;
      this.timer = secs + this.cfg.gapSeconds;
      return;
    }
    // saruna beigusies – pauze pirms nākamās
    this.cur = null;
    const [p0, p1] = this.cfg.pauseSeconds;
    this.timer = p0 + (p1 - p0) * this.rand();
  }

  snapshot() {
    return { name: this.name, cur: this.cur, line: this.line, last: this.last, timer: +this.timer.toFixed(2), history: [...this.history] };
  }
}
