// v27: Meeting room 1 slaida maiņas stāvokļi (bez Three.js – lieto arī testi). Konfigurācija – src/config/meetingRoom.js.
//
//   meeting  – spēlētājs ārā: sanāksmes saruna pa rindām (talk), slaids 'plan'
//   stare    – spēlētājs ienāca: saruna apstājas, visi skatās (stare s)
//   reach    – prezentētājs lēnām paceļ pulti (reach s) → slaids 'happy' + rinda (line)
//   line     – prezentētājs saka rindu (lineSeconds)
//   cheerful – spēlētājs telpā, slaids jau nomainīts (rinda vairs neatkārtojas)
//   leaving  – spēlētājs izgāja: pēc resumeDelay s → 'plan' slaids, atpakaļ uz meeting
// Ātra iziešana / ienākšana: viens stāvoklis vienlaikus (nekas nesakrājas). Ja slaids jau 'happy', atgriežoties tas
// netiek mainīts un rinda netiek atkārtota (cheerful); ja vēl 'plan' – pauze sākas no jauna.
// update() atgriež notikumu sarakstu: { type: 'talk', speaker, key } | 'stop' | 'click' | { type: 'line', key } | 'restore'.

export class MeetingSlideLogic {
  constructor(cfg) {
    this.cfg = cfg;
    this.phase = 'meeting';
    this.pt = 0;
    this.slide = 'plan';
    this.talkIdx = 0;
    this.talkT = 1.0; // pirmā rinda drīz
    this.outT = 0;
    this.visits = 0;
    this.clicks = 0;
    this.lines = 0;
    this.restores = 0;
  }

  /** Vai visi skatās uz spēlētāju. */
  staring() {
    return this.phase !== 'meeting';
  }

  set(p) {
    this.phase = p;
    this.pt = 0;
  }

  update(dt, inside) {
    const C = this.cfg;
    const ev = [];
    this.pt += dt;
    switch (this.phase) {
      case 'meeting':
        if (inside) {
          this.visits++;
          this.set('stare');
          ev.push({ type: 'stop' });
          break;
        }
        this.talkT -= dt;
        if (this.talkT <= 0) {
          const [speaker, key] = C.talk[this.talkIdx % C.talk.length];
          this.talkIdx++;
          this.talkT = C.talkGap;
          ev.push({ type: 'talk', speaker, key });
        }
        break;
      case 'stare':
        if (!inside) { this.leave(); break; }
        if (this.pt >= C.stare) this.set('reach');
        break;
      case 'reach':
        if (!inside) { this.leave(); break; }
        if (this.pt >= C.reach) {
          this.slide = 'happy';
          this.clicks++;
          this.lines++;
          this.set('line');
          ev.push({ type: 'click' }, { type: 'line', key: C.lineKey });
        }
        break;
      case 'line':
        if (!inside) { this.leave(); break; }
        if (this.pt >= C.lineSeconds) this.set('cheerful');
        break;
      case 'cheerful':
        if (!inside) this.leave();
        break;
      case 'leaving':
        if (inside) {
          this.visits++;
          this.set(this.slide === 'happy' ? 'cheerful' : 'stare');
          break;
        }
        this.outT += dt;
        if (this.outT >= C.resumeDelay) {
          this.slide = 'plan';
          this.restores++;
          this.talkT = 1.2;
          this.set('meeting');
          ev.push({ type: 'restore' });
        }
        break;
      default:
        break;
    }
    return ev;
  }

  leave() {
    this.outT = 0;
    this.set('leaving');
  }

  snapshot() {
    return { phase: this.phase, pt: +this.pt.toFixed(2), slide: this.slide, visits: this.visits, clicks: this.clicks, lines: this.lines, restores: this.restores, talkIdx: this.talkIdx };
  }
}
