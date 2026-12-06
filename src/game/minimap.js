// 2D minikarte: sienas, lidmašīnas, ekipējums, spēlētājs un kvesta mērķis (pa līmeņiem).
import { levelOf } from '../world/geom.js';
import { roomKey } from '../i18n/i18n.js';

// v18: 5 px/m (agrāk 2) – kartē redzami telpu nosaukumi; klikšķis uz kartes to palielina. K – marķieru mērogs.
const PX = 5;
const K = PX / 2;

export class Minimap {
  /** @param t tulkošanas funkcija (atslēga, parametri) → teksts; izsauc katrā kadrā, tāpēc valodas maiņa ir uzreiz */
  constructor(canvas, model, t = (k) => k) {
    this.t = t;
    this.canvas = canvas;
    this.model = model;
    const b = model.layout.building;
    this.x0 = b.x[0] - 4;
    this.z0 = b.z[0] - 4;
    canvas.width = (b.x[1] - b.x[0] + 8) * PX;
    canvas.height = (b.z[1] - b.z[0] + 8) * PX;
    this.layers = [0, 1].map((lv) => this.renderLevel(lv));
  }

  /** Valodas maiņa – telpu nosaukumi no jauna. */
  relabel() {
    this.layers = [0, 1].map((lv) => this.renderLevel(lv));
  }

  sx(x) { return (x - this.x0) * PX; }
  sz(z) { return (z - this.z0) * PX; }

  renderLevel(level) {
    const c = document.createElement('canvas');
    c.width = this.canvas.width;
    c.height = this.canvas.height;
    const g = c.getContext('2d');
    const m = this.model;
    const Y = m.levelsY;
    const y = Y[level];
    const rect = (b, fill) => {
      g.fillStyle = fill;
      g.fillRect(this.sx(b.x0), this.sz(b.z0), Math.max(1, (b.x1 - b.x0) * PX), Math.max(1, (b.z1 - b.z0) * PX));
    };
    g.fillStyle = 'rgba(20,24,28,0.85)';
    g.fillRect(0, 0, c.width, c.height);
    if (level === 1) {
      for (const s of m.walkSlabs.filter((q) => !q.cabin)) {
        rect({ x0: s.x[0], x1: s.x[1], z0: s.z[0], z1: s.z[1] }, '#3d4650');
        for (const h of s.holes || []) rect({ x0: h.x[0], x1: h.x[1], z0: h.z[0], z1: h.z[1] }, '#151a1f');
      }
    } else {
      const b = m.layout.building;
      rect({ x0: b.x[0], x1: b.x[1], z0: b.z[0], z1: b.z[1] }, '#3d4650');
      for (const ac of m.aircraft) for (const p of ac.parts) rect(p, p.overhead ? 'rgba(200,215,235,0.35)' : 'rgba(230,235,245,0.8)');
    }
    for (const st of m.stairs) rect({ x0: st.x[0], x1: st.x[1], z0: st.z[0], z1: st.z[1] }, '#c9a227');
    for (const e of m.equipment) if (e.level === level) rect(e.rect, '#e67e22');
    // v19: nekustīgās konstrukcijas (spārnu doki, APU platformas) un ieejas platformas pie R2/L2 (fixed – nepārvietojas)
    for (const e of [...(m.structures || []), ...(m.movables || []).filter((q) => q.fixed)]) if (e.level === level) rect(e.entry ?? e.rect, '#f1c40f'); // v22: R2/L2 – pašreizējā vieta
    for (const b of m.solids) {
      if (b.kind !== 'wall' && b.kind !== 'rail' && b.kind !== 'glass' && b.kind !== 'column') continue;
      if (b.y0 > y + 1.5 || b.y1 < y + 0.6) continue;
      rect(b, b.kind === 'glass' ? '#6fb1e0' : b.kind === 'rail' ? '#f2c230' : '#e8e8e8');
    }
    // v18: durvis un ailas (zaļas – var iziet cauri; sarkanas – aizvērtas) – piem., L1 Lounge ↔ gaitenis K
    for (const o of m.openings) {
      if (o.kind === 'window' || !o.matched || o.level !== level) continue;
      g.fillStyle = o.closed ? '#d63031' : '#2ecc71';
      const a = o.s - o.w / 2;
      if (o.axis === 'x') g.fillRect(this.sx(a), this.sz(o.c) - K, o.w * PX, 2 * K);
      else g.fillRect(this.sx(o.c) - K, this.sz(a), 2 * K, o.w * PX);
    }
    // v18: vārtiņi (apkopes zona)
    for (const gt of m.gates || []) {
      if (gt.level !== level) continue;
      g.fillStyle = '#f2c230';
      g.fillRect(this.sx(gt.entry.x0), this.sz(gt.entry.z0) - K, (gt.entry.x1 - gt.entry.x0) * PX + 1, (gt.entry.z1 - gt.entry.z0) * PX + 2 * K);
    }
    // v18: telpu nosaukumi (īsie – bez paskaidrojuma iekavās); ja nesaiet – numurs
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const r of m.layout.rooms) {
      if (r.level !== level || r.label === false || /^K/.test(r.id) && r.id !== 'KA' && r.id !== 'KB' && r.id !== 'K') continue;
      const w = (r.x[1] - r.x[0]) * PX - 4;
      const hgt = (r.z[1] - r.z[0]) * PX;
      const name = this.t(roomKey(level, r.id)).replace(/\s*\([^)]*\)\s*$/, '');
      const cx = this.sx((r.x[0] + r.x[1]) / 2);
      const cz = this.sz((r.z[0] + r.z[1]) / 2);
      // izvēle: vienā rindā → pagriezts (šaurām, garām telpām) → divās rindās (vārds ar defisi) → numurs
      const minF = 2.4 * K;
      const fit = (lines, maxW, maxH) => {
        let size = Math.min(6 * K, maxH / lines.length * 0.8);
        for (; size >= minF; size -= 0.5) {
          g.font = `bold ${size}px sans-serif`;
          if (lines.every((l) => g.measureText(l).width <= maxW)) return size;
        }
        return 0;
      };
      const split = (s) => {
        const sp = s.lastIndexOf(' ', Math.ceil(s.length / 2) + 2);
        if (sp > 0) return [s.slice(0, sp), s.slice(sp + 1)];
        const k = Math.ceil(s.length / 2);
        return [`${s.slice(0, k)}-`, s.slice(k)];
      };
      let lines = [name];
      let rot = false;
      let size = fit(lines, w, hgt);
      if (!size && hgt > w) { size = fit(lines, hgt - 4, w + 4); rot = size > 0; }
      if (!size) { lines = split(name); size = fit(lines, w, hgt); }
      if (!size) { lines = [r.id]; size = Math.max(minF, Math.min(6 * K, hgt * 0.4)); }
      g.font = `bold ${size}px sans-serif`;
      g.save();
      g.translate(cx, cz);
      if (rot) g.rotate(-Math.PI / 2);
      lines.forEach((l, i) => {
        const y = (i - (lines.length - 1) / 2) * size * 1.05;
        g.fillStyle = 'rgba(0,0,0,0.6)';
        g.fillText(l, 1, y + 1);
        g.fillStyle = '#ffe9a8';
        g.fillText(l, 0, y);
      });
      g.restore();
    }
    g.textAlign = 'start';
    g.textBaseline = 'alphabetic';
    this.labels = this.labels || {};
    return c;
  }

  /**
   * @param target     aktīvā kvesta soļa mērķis vai null (kvests pabeigts / nav aktīva mērķa)
   * @param showTarget kartes slēdzis „Mērķa marķieris”
   * @param time       sekundes (marķiera pulsēšanai)
   */
  draw(st, target, levelsY, doorOpen, showTarget = true, time = 0) {
    const g = this.canvas.getContext('2d');
    const lv = levelOf(levelsY, st.feet + 0.3);
    g.drawImage(this.layers[lv], 0, 0);
    if (!doorOpen) {
      const hd = this.model.layout.hangarDoor;
      g.fillStyle = '#9aa7b3';
      g.fillRect(this.sx(hd.x - 1.2), this.sz(hd.z[0]), 1.2 * PX, (hd.z[1] - hd.z[0]) * PX);
    }
    // Ko marķieris šobrīd rāda (lieto arī pārbaudes): null = marķiera nav.
    this.lastMarker = showTarget && target ? { x: target.x, z: target.z, level: target.level, sameLevel: target.level === lv } : null;
    if (this.lastMarker) {
      const tx = this.sx(target.x);
      const tz = this.sz(target.z);
      const same = target.level === lv;
      const pulse = (5 + (Math.sin(time * 4) + 1) * 2.5) * K;
      g.strokeStyle = same ? '#ffd400' : 'rgba(255,212,0,0.55)';
      g.fillStyle = same ? 'rgba(255,212,0,0.35)' : 'rgba(255,212,0,0.15)';
      g.lineWidth = 2 * K;
      g.beginPath();
      g.arc(tx, tz, pulse, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.beginPath();
      g.moveTo(tx - 4 * K, tz); g.lineTo(tx + 4 * K, tz);
      g.moveTo(tx, tz - 4 * K); g.lineTo(tx, tz + 4 * K);
      g.stroke();
      if (!same) {
        g.fillStyle = '#ffd400';
        g.font = `${11 * K}px sans-serif`;
        g.fillText(this.t(target.level > lv ? 'map.targetUp' : 'map.targetDown', { floor: target.level + 1 }), tx + 9 * K, tz + 4 * K);
      }
    }
    g.save();
    g.translate(this.sx(st.x), this.sz(st.z));
    g.rotate(-st.yaw);
    g.scale(K, K);
    g.fillStyle = '#2ecc71';
    g.beginPath();
    g.moveTo(0, -7);
    g.lineTo(4.5, 5);
    g.lineTo(-4.5, 5);
    g.closePath();
    g.fill();
    g.restore();
    g.fillStyle = '#fff';
    g.font = `${12 * K}px sans-serif`;
    g.fillText(this.t('map.level', { level: lv }), 6 * K, 14 * K);
  }
}
