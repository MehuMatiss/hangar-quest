// v28: akvārija barošanas loģika bez Three.js un DOM (lieto aquarium.js, main.js un tests/v28.test.js).
//
// Noteikumi:
//  • Katra apzināta barošana (E nospiešana stāvoklī 'ready') tiek skaitīta vienreiz. Kamēr granulas vēl krīt / zivis ēd
//    (cooldown), atkārtota E nospiešana neko neskaita.
//  • Trešajā barošanā zivis lēni uzpeld virspusē ar vēderu uz augšu (multfilmas joks) un HR galds komentē.
//  • Joks notiek vienreiz apmeklējumā: kamēr spēlētājs ir tuvumā, zivis paliek „guļam”; aizejot (ārpus visitRadius vai citā
//    stāvā) un atgriežoties – jauns apmeklējums: zivis atkal peld, skaitītājs no nulles.

export const AQUARIUM = {
  id: 'AQ-HR',
  /** Mijiedarbības punkts – akvārija priekšā (lokāli: v = d/2 + 0.55). */
  reach: 1.7,
  levelTolerance: 0.6,
  /** Apmeklējums beidzas, kad spēlētājs tālāk par šo (m) vai citā stāvā. */
  visitRadius: 9,
  pelletsPerFeed: 8,
  /** Pēc barošanas – pauze, pirms var barot vēlreiz (s); beidzas agrāk, ja visas granulas apēstas (bet ne ātrāk par minCooldown). */
  cooldown: 4.5,
  minCooldown: 1.2,
  gagFeed: 3,
  /** Joka laiki (s): cik ilgi pēc 3. barošanas zivis vēl ēd, cik ilgi peld augšup, kad HR komentē (no joka sākuma). */
  gagDelay: 2.2,
  floatSeconds: 6.5,
  hrLineAt: 3.0,
  hrLineKey: 'scene.aquarium.hr',
  hrLineSeconds: 5,
};

export class AquariumFeeding {
  constructor(cfg = AQUARIUM) {
    this.cfg = cfg;
    this.feeds = 0; // šajā apmeklējumā
    this.totalFeeds = 0; // sesijā (pārbaudei)
    this.cool = 0;
    this.visit = 0;
    this.near = false;
    this.gag = null; // null | { t, phase: 'wait' | 'float' | 'done', lineSaid }
    this.gagsPlayed = 0;
  }

  get state() {
    if (this.gag) return this.gag.phase === 'done' ? 'bellyUp' : 'gag';
    return this.cool > 0 ? 'eating' : 'ready';
  }

  /** Vai spēlētājs var barot tieši tagad (uzvednes izvēlei). */
  canFeed() {
    return this.state === 'ready';
  }

  /**
   * Viena apzināta barošana. @returns { fed: true, n, gag } vai { fed: false, reason }
   * (reason: 'eating' – vēl ēd; 'gag' / 'bellyUp' – joks jau notiek šajā apmeklējumā).
   */
  feed() {
    const s = this.state;
    if (s !== 'ready') return { fed: false, reason: s };
    this.feeds++;
    this.totalFeeds++;
    this.cool = this.cfg.cooldown;
    this.coolMin = this.cfg.minCooldown;
    const gag = this.feeds >= this.cfg.gagFeed;
    if (gag) {
      this.gag = { t: 0, phase: 'wait', lineSaid: false };
      this.gagsPlayed++;
    }
    return { fed: true, n: this.feeds, gag };
  }

  /**
   * @param near       vai spēlētājs ir apmeklējuma zonā (visitRadius, tas pats stāvs)
   * @param pelletsLeft cik granulu vēl nav apēstas (ļauj cooldown beigties agrāk)
   * @returns notikumu saraksts: 'visitStart' | 'visitEnd' | 'floatStart' | 'hrLine' | 'bellyUp'
   */
  update(dt, near, pelletsLeft = 0) {
    const ev = [];
    if (near && !this.near) {
      this.visit++;
      ev.push('visitStart');
    }
    if (!near && this.near) {
      // apmeklējums beidzies – nākamajā reizē zivis atkal dzīvas, skaitīšana no sākuma
      this.feeds = 0;
      this.cool = 0;
      this.gag = null;
      ev.push('visitEnd');
    }
    this.near = near;
    if (this.cool > 0) {
      this.cool -= dt;
      this.coolMin -= dt;
      if (pelletsLeft === 0 && this.coolMin <= 0 && !this.gag) this.cool = 0;
      if (this.cool < 0) this.cool = 0;
    }
    const g = this.gag;
    if (g && g.phase !== 'done') {
      g.t += dt;
      if (g.phase === 'wait' && g.t >= this.cfg.gagDelay) { g.phase = 'float'; g.t = 0; ev.push('floatStart'); }
      if (g.phase === 'float') {
        if (!g.lineSaid && g.t >= this.cfg.hrLineAt) { g.lineSaid = true; ev.push('hrLine'); }
        if (g.t >= this.cfg.floatSeconds) { g.phase = 'done'; ev.push('bellyUp'); }
      }
    }
    return ev;
  }

  /** 0…1 – cik tālu zivis uzpeldējušas / apgriezušās (aquarium.js lieto animācijai). */
  floatK() {
    const g = this.gag;
    if (!g || g.phase === 'wait') return 0;
    if (g.phase === 'done') return 1;
    return Math.min(1, g.t / this.cfg.floatSeconds);
  }

  snapshot() {
    return {
      state: this.state, feeds: this.feeds, totalFeeds: this.totalFeeds, visit: this.visit, near: this.near,
      cooldown: +this.cool.toFixed(2), gagsPlayed: this.gagsPlayed, floatK: +this.floatK().toFixed(2),
      gagPhase: this.gag?.phase ?? null, lineSaid: !!this.gag?.lineSaid,
    };
  }
}
