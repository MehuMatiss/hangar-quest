// Skats no augšas (T vai ?view=top): ortogrāfiska kamera bez jumta, virsū – izmēri, atstarpes
// starp lidmašīnām un pieņēmumi. Visi skaitļi tiek rēķināti no plānojuma datiem (nav ierakstīti ar roku).
import * as THREE from 'three';
import { rectDistance } from '../world/geom.js';
import { aircraftTypeOf } from '../world/model.js';

const HIDE = ['roofs', 'trusses', 'lamps'];

/** Tuvākie punkti starp diviem taisnstūriem (plānā). */
function closestPoints(a, b) {
  const cx = (lo1, hi1, lo2, hi2) => {
    if (hi1 < lo2) return [hi1, lo2];
    if (hi2 < lo1) return [lo1, hi2];
    const m = (Math.max(lo1, lo2) + Math.min(hi1, hi2)) / 2;
    return [m, m];
  };
  const [ax, bx] = cx(a.x0, a.x1, b.x0, b.x1);
  const [az, bz] = cx(a.z0, a.z1, b.z0, b.z1);
  return [[ax, az], [bx, bz]];
}

export class TopView {
  constructor(world, model, canvas, t) {
    this.world = world;
    this.model = model;
    this.canvas = canvas;
    this.t = t;
    this.enabled = false;
    const L = model.layout;
    const b = L.building;
    this.bounds = { x: [b.x[0] - 26, b.x[1] + 6], z: [b.z[0] - 7, b.z[1] + 5] };
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 200);
    this.camera.up.set(0, 0, -1); // ziemeļi (−z) – ekrāna augšā, austrumi (+x) – pa labi
    this.camera.position.set((b.x[0] + b.x[1]) / 2, 120, (b.z[0] + b.z[1]) / 2);
    this.camera.lookAt((b.x[0] + b.x[1]) / 2, 0, (b.z[0] + b.z[1]) / 2);
    this.resize();
  }

  toggle(on = !this.enabled) {
    this.enabled = on;
    for (const c of this.world.root.children) if (HIDE.includes(c.name)) c.visible = !on;
    this.canvas.classList.toggle('hidden', !on);
    document.body.classList.toggle('topview', on);
    this.resize();
  }

  resize() {
    const vw = innerWidth;
    const vh = innerHeight;
    const legendW = Math.min(420, vw * 0.34); // vieta leģendai pa labi
    const avail = vw - legendW;
    const bw = this.bounds.x[1] - this.bounds.x[0];
    const bh = this.bounds.z[1] - this.bounds.z[0];
    const s = Math.min(avail / bw, vh / bh); // pikseļi uz metru
    this.pxPerM = s;
    const halfW = vw / s / 2;
    const halfH = vh / s / 2;
    // kreisā mala = bounds.x[0]
    const cx = this.bounds.x[0] + halfW;
    const cz = (this.bounds.z[0] + this.bounds.z[1]) / 2;
    this.camera.left = -halfW; this.camera.right = halfW; this.camera.top = halfH; this.camera.bottom = -halfH;
    this.camera.position.set(cx, 120, cz);
    this.camera.lookAt(cx, 0, cz);
    this.camera.updateProjectionMatrix();
    this.canvas.width = vw * devicePixelRatio;
    this.canvas.height = vh * devicePixelRatio;
    this.canvas.style.width = `${vw}px`;
    this.canvas.style.height = `${vh}px`;
  }

  /** Pasaules (x, z) → ekrāna pikseļi. */
  px(x, z) {
    const v = new THREE.Vector3(x, 0, z).project(this.camera);
    return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
  }

  /** Dati, ko rāda skatā (lieto arī pārbaudes). */
  measurements() {
    const L = this.model.layout;
    const ac = this.model.aircraft;
    const gaps = [];
    for (let i = 0; i < ac.length; i++) {
      for (let j = i + 1; j < ac.length; j++) {
        let best = null;
        for (const p of ac[i].parts) for (const q of ac[j].parts) {
          const d = rectDistance(p, q);
          if (!best || d < best.d) best = { d, p, q };
        }
        gaps.push({ a: ac[i].id, b: ac[j].id, d: best.d, pts: closestPoints(best.p, best.q) });
      }
    }
    const ext = (a) => ({
      x0: Math.min(...a.parts.map((p) => p.x0)), x1: Math.max(...a.parts.map((p) => p.x1)),
      z0: Math.min(...a.parts.map((p) => p.z0)), z1: Math.max(...a.parts.map((p) => p.z1)),
    });
    const H = L.hall;
    const g = L.gallery;
    const b = L.building;
    const e = ac.map((a) => ({ id: a.id, docked: !!a.tailDock, heading: a.heading, ...ext(a) }));
    const free = e.filter((q) => !q.docked);
    const docks = (L.tailDocks || []).map((d) => {
      const a = e.find((q) => ac.find((x) => x.id === q.id)?.tailDock === d.id);
      return { id: d.id, cutout: d.cutout, levels: d.levels, aircraft: a?.id, into: a ? a.x1 - g.x[0] : 0, behind: a ? d.cutout.x[1] - a.x1 : 0 };
    });
    return {
      hall: { w: H.x[1] - H.x[0], l: H.z[1] - H.z[0], h: H.height },
      building: { w: b.x[1] - b.x[0], l: b.z[1] - b.z[0] },
      gallery: g.x[1] - g.x[0],
      annex: { north: H.z[0] - b.z[0], east: b.x[1] - H.x[1], south: b.z[1] - H.z[1] },
      door: L.hangarDoor.z[1] - L.hangarDoor.z[0],
      gaps,
      noseToDoor: Math.min(...e.map((q) => q.x0)) - H.x[0],
      noseToGallery: free.length ? g.x[0] - Math.max(...free.map((q) => q.x1)) : null,
      docks,
      tipToNorth: Math.min(...e.map((q) => q.z0)) - H.z[0],
      tipToSouth: H.z[1] - Math.max(...e.map((q) => q.z1)),
      extents: e,
      equipment: this.model.equipment.length,
      stairs: L.stairs.length,
    };
  }

  draw() {
    const c = this.canvas.getContext('2d');
    const dpr = devicePixelRatio;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, innerWidth, innerHeight);
    const m = this.measurements();
    const L = this.model.layout;
    const t = this.t;
    const f1 = (v) => (Math.round(v * 10) / 10).toLocaleString(t('meta.htmlLang'));
    const H = L.hall;
    const b = L.building;

    const dim = (a, bb, text, color = '#ffd400', off = 0, at = 0.5) => {
      const [x1, y1] = this.px(...a);
      const [x2, y2] = this.px(...bb);
      c.strokeStyle = color; c.fillStyle = color; c.lineWidth = 2;
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
      for (const [x, y] of [[x1, y1], [x2, y2]]) { c.beginPath(); c.arc(x, y, 3, 0, Math.PI * 2); c.fill(); }
      const mx = x1 + (x2 - x1) * at;
      const my = y1 + (y2 - y1) * at;
      c.font = 'bold 13px system-ui, sans-serif';
      const w = c.measureText(text).width + 10;
      const vertical = Math.abs(x2 - x1) < Math.abs(y2 - y1);
      const bx = vertical ? (off < 0 ? mx - w - 6 : mx + 6 + off) : mx - w / 2;
      const by = vertical ? my - 10 : my - 22 - off;
      c.fillStyle = 'rgba(0,0,0,0.78)'; c.fillRect(bx, by, w, 20);
      c.fillStyle = color; c.fillText(text, bx + 5, by + 15);
    };

    // Ēka un zāle
    dim([b.x[0], b.z[0] - 1.5], [b.x[1], b.z[0] - 1.5], `${t('ui.top.building')} ${f1(m.building.w)} m`, '#9fd3ff');
    dim([b.x[1] + 2, b.z[0]], [b.x[1] + 2, b.z[1]], `${f1(m.building.l)} m`, '#9fd3ff');
    dim([H.x[0], H.z[0] + 1.2], [H.x[1], H.z[0] + 1.2], `${t('ui.top.hall')} ${f1(m.hall.w)} m`);
    dim([H.x[0] - 9, H.z[0]], [H.x[0] - 9, H.z[1]], `${t('ui.top.hall')} ${f1(m.hall.l)} m`, '#ffd400', -1, 0.3);
    dim([L.gallery.x[0], H.z[1] - 3], [L.gallery.x[1], H.z[1] - 3], `${t('ui.top.gallery')} ${f1(m.gallery)} m`, '#ffb86b');
    dim([H.x[1], -6], [b.x[1], -6], `${f1(m.annex.east)} m`, '#9fd3ff');
    dim([4, b.z[0]], [4, H.z[0]], `${f1(m.annex.north)} m`, '#9fd3ff');
    dim([4, H.z[1]], [4, b.z[1]], `${f1(m.annex.south)} m`, '#9fd3ff');
    dim([-3, L.hangarDoor.z[0]], [-3, L.hangarDoor.z[1]], `${t('ui.top.door')} ${f1(m.door)} m`, '#ffffff', -1, 0.7);

    // Atstarpes starp lidmašīnām un līdz sienām
    for (const g of m.gaps) {
      if (g.d > 15) continue;
      dim(g.pts[0], g.pts[1], `${g.a}–${g.b} ${f1(g.d)} m`, '#ff5c5c');
    }
    // tuvākā lidmašīna vārtiem (B aste)
    const W = m.extents.reduce((p, q) => (q.x0 < p.x0 ? q : p));
    const wz = this.model.aircraft.find((a) => a.id === W.id).nose[1] - 3;
    dim([H.x[0], wz], [W.x0, wz], `${W.id} ${f1(m.noseToDoor)} m`, '#ff5c5c');
    const B = m.extents.filter((q) => !q.docked).reduce((p, q) => (q.x1 > p.x1 ? q : p), { x1: -1e9 });
    if (B.id) dim([B.x1, (B.z0 + B.z1) / 2 - 6], [L.gallery.x[0], (B.z0 + B.z1) / 2 - 6], `${f1(m.noseToGallery)} m`, '#ff5c5c');
    // Astes doki: izgriezuma kontūra un izmēri
    for (const d of m.docks) {
      const c = d.cutout;
      const [x0, y0] = this.px(c.x[0], c.z[0]);
      const [x1, y1] = this.px(c.x[1], c.z[1]);
      const ctx = this.canvas.getContext('2d');
      ctx.strokeStyle = '#ffb86b'; ctx.setLineDash([5, 4]); ctx.lineWidth = 2; ctx.strokeRect(x0, y0, x1 - x0, y1 - y0); ctx.setLineDash([]);
      dim([c.x[1] + 0.6, c.z[0]], [c.x[1] + 0.6, c.z[1]], `${t('ui.top.dock')} ${f1(c.z[1] - c.z[0])} m`, '#ffb86b');
    }
    const C = m.extents.reduce((p, q) => (q.z1 > p.z1 ? q : p));
    dim([20, C.z1], [20, H.z[1]], `${f1(m.tipToSouth)} m`, '#ff5c5c');
    for (const e of m.extents) {
      // uzraksts pie deguna, nedaudz zem ass (nepārklājas ar atstarpju izmēriem starp spārniem)
      const ac = this.model.aircraft.find((a) => a.id === e.id);
      const toE = ac.heading === 'W';
      const [x, y] = this.px(toE ? ac.nose[0] + 1 : ac.nose[0] - 16, ac.nose[1] + 4.5);
      c.font = 'bold 13px system-ui, sans-serif';
      const T = aircraftTypeOf(L, e.id);
      const txt = `${e.id}: ${T.id} ${f1(T.length)} × ${f1(T.span)} m`;
      c.fillStyle = 'rgba(0,0,0,0.72)'; c.fillRect(x - 4, y - 14, c.measureText(txt).width + 8, 19);
      c.fillStyle = '#ffffff'; c.fillText(txt, x, y);
    }

    // Mēroga josla 10 m
    const [sx0, sy] = this.px(b.x[0], b.z[1] + 2.5);
    const [sx1] = this.px(b.x[0] + 10, b.z[1] + 2.5);
    c.fillStyle = '#fff'; c.fillRect(sx0, sy, sx1 - sx0, 5);
    c.font = '12px system-ui, sans-serif'; c.fillText('10 m', sx0, sy - 4);

    // Leģenda: izmēri un pieņēmumi
    const n = L.scaleNotes;
    const lines = [
      [t('ui.top.title'), 'h'],
      [t('ui.top.version', { version: L.version }), 's'],
      [t('ui.top.scale', { s2: n.drawingScale.floor2, s1: n.drawingScale.floor1 })],
      [t('ui.top.hallLine', { w: f1(m.hall.w), l: f1(m.hall.l), h: f1(m.hall.h), dw: n.drawingHall.x, dl: n.drawingHall.z })],
      [t('ui.top.annexLine', { n: f1(m.annex.north), e: f1(m.annex.east), s: f1(m.annex.south) })],
      [t('ui.top.aircraftLine', { gap: f1(L.clearances.aircraftToAircraft), wall: f1(Math.min(...[m.noseToDoor, m.noseToGallery, m.tipToSouth, m.tipToNorth].filter((v) => v !== null))) })],
      [t('ui.top.mezzLine', { w: f1(m.gallery), main: L.stairs.filter((q) => q.y0 === 0).length, dock: L.stairs.filter((q) => q.y0 > 0).length })],
      ...(m.docks.length ? [[t('ui.top.dockLine', {
        ids: m.docks.map((d) => d.aircraft).join(', '),
        w: f1(m.docks[0].cutout.z[1] - m.docks[0].cutout.z[0]), d: f1(m.docks[0].cutout.x[1] - m.docks[0].cutout.x[0]),
        into: f1(m.docks[0].into), levels: m.docks[0].levels.map((v) => f1(v)).join(' / '),
      })]] : []),
      [t('ui.top.equipLine', { n: m.equipment, cart: f1(L.clearances.cartWidth), eq: f1(L.clearances.equipmentToEquipment) })],
      [t('ui.top.photoLine')],
      [t('ui.top.hint'), 's'],
    ];
    const lx = innerWidth - Math.min(420, innerWidth * 0.34) + 8;
    const lw = innerWidth - lx - 10;
    c.font = '13px system-ui, sans-serif';
    const wrap = (text, font) => {
      c.font = font;
      const words = text.split(' ');
      const out = [];
      let line = '';
      for (const w of words) {
        const tryLine = line ? `${line} ${w}` : w;
        if (c.measureText(tryLine).width > lw - 20 && line) { out.push(line); line = w; } else line = tryLine;
      }
      if (line) out.push(line);
      return out;
    };
    const blocks = lines.map(([text, kind]) => {
      const font = kind === 'h' ? 'bold 16px system-ui, sans-serif' : kind === 's' ? '12px system-ui, sans-serif' : '13px system-ui, sans-serif';
      return { font, kind, rows: wrap(text, font) };
    });
    const height = blocks.reduce((h, bl) => h + bl.rows.length * 18 + 6, 16);
    c.fillStyle = 'rgba(20,24,28,0.9)';
    c.fillRect(lx, 56, lw, height);
    let y = 78;
    for (const bl of blocks) {
      c.font = bl.font;
      c.fillStyle = bl.kind === 'h' ? '#ffd400' : bl.kind === 's' ? '#9aa6b2' : '#e6e6e6';
      for (const r of bl.rows) { c.fillText(r, lx + 10, y); y += 18; }
      y += 6;
    }
  }

  render(renderer, scene) {
    renderer.render(scene, this.camera);
    this.draw();
  }
}
