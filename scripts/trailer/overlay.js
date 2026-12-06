// Treilera virsslānis (letterbox, titri, melnais / baltais pārklājums, vinjete). Ievada record.mjs; window.__ov(T) – stāvoklis laikā T.
(() => {
  const css = `
    body > *:not(canvas):not(.tr) { display: none !important; }
    canvas { filter: contrast(1.12) saturate(1.14) brightness(0.97); }
    .tr { position: fixed; left: 0; right: 0; pointer-events: none; }
    .tr-bar { height: 138px; background: #000; z-index: 50; }
    #tr-top { top: 0; } #tr-bot { bottom: 0; }
    #tr-vig { inset: 0; z-index: 40; background: radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,0,0.55) 100%); }
    #tr-dim { inset: 0; z-index: 44; background: radial-gradient(ellipse at center, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.25) 70%); opacity: 0; }
    #tr-black { inset: 0; z-index: 45; background: #000; opacity: 0; }
    #tr-flash { inset: 0; z-index: 46; background: #fff; opacity: 0; }
    .tr-card { top: 0; bottom: 0; z-index: 48; display: flex; align-items: center; justify-content: center; opacity: 0;
      font-family: 'Bahnschrift', 'Segoe UI', sans-serif; color: #eef2f6; white-space: nowrap; }
    #tr-one { font-size: 104px; font-weight: 600; font-stretch: condensed; letter-spacing: 0.32em; padding-left: 0.32em;
      text-shadow: 0 0 28px rgba(0,0,0,0.65), 0 2px 4px rgba(0,0,0,0.8); }
    #tr-fish { font-size: 50px; font-weight: 400; letter-spacing: 0.04em; color: #f4f6f8; top: auto; bottom: 200px; height: 80px;
      text-shadow: 0 1px 3px rgba(0,0,0,0.85); }
    #tr-title { flex-direction: column; }
    #tr-title .t { font-size: 150px; font-weight: 700; font-stretch: condensed; letter-spacing: 0.22em; padding-left: 0.22em; color: #f3f6fa;
      text-shadow: 0 0 40px rgba(31,95,191,0.9), 0 0 6px rgba(31,95,191,0.8), 0 3px 6px rgba(0,0,0,0.9); }
    #tr-title .rule { width: 0; height: 3px; margin-top: 18px; background: linear-gradient(90deg, transparent, #f5c518, transparent); }
  `;
  const st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);
  const el = (id, cls, html = '') => { const d = document.createElement('div'); d.id = id; d.className = `tr ${cls}`; d.innerHTML = html; document.body.appendChild(d); return d; };
  el('tr-vig', '');
  const dim = el('tr-dim', '');
  const black = el('tr-black', '');
  const flash = el('tr-flash', '');
  el('tr-top', 'tr-bar');
  el('tr-bot', 'tr-bar');
  const one = el('tr-one', 'tr-card', 'ONE HANGAR.');
  const fish = el('tr-fish', 'tr-card', 'Fish');
  const title = el('tr-title', 'tr-card', '<div class="t">HANGAR QUEST</div><div class="rule"></div>');
  const rule = title.querySelector('.rule');
  const titleT = title.querySelector('.t');

  const clamp = (v) => Math.max(0, Math.min(1, v));
  const ramp = (t, a, b) => clamp((t - a) / (b - a));
  const ease = (x) => x * x * (3 - 2 * x);
  /** Logs [a, b] ar ieiešanu fi un iziešanu fo sekundēs. */
  const win = (t, a, b, fi, fo) => (t < a || t > b ? 0 : Math.min(fi ? ramp(t, a, a + fi) : 1, fo ? 1 - ramp(t, b - fo, b) : 1));

  window.__ov = (T, ev = {}) => {
    // ONE HANGAR. (zem spārna)
    const o1 = win(T, 2.45, 3.95, 0.12, 0.3);
    one.style.opacity = o1;
    const k1 = ramp(T, 2.45, 3.95);
    one.style.transform = `scale(${1.0 + 0.05 * k1})`;
    one.style.letterSpacing = `${0.42 - 0.1 * ease(k1)}em`;
    // Fish – bez kustības, bez efektiem
    fish.style.opacity = T >= 19.25 && T < 20.9 ? 1 : 0;
    // HANGAR QUEST
    const ot = win(T, 21.5, 26.1, 0.06, 0.45);
    title.style.opacity = ot;
    const kt = ramp(T, 21.5, 26);
    titleT.style.transform = `scale(${1.08 - 0.08 * ease(Math.min(1, kt * 1.6))})`;
    titleT.style.letterSpacing = `${0.3 - 0.08 * ease(kt)}em`;
    rule.style.width = `${Math.round(900 * ease(ramp(T, 21.7, 23.2)))}px`;
    // melns: sākuma iznāciens, pirms beigām, starp „Fish” un titru, beigu aizēnojums
    let b = 1 - ramp(T, 0, 0.35);
    if (T >= 20.9 && T < 21.5) b = 1;
    if (T >= 21.5) b = Math.max(0, 1 - ramp(T, 21.5, 21.56)) + 0.85 * ramp(T, 24.6, 25.6);
    black.style.opacity = clamp(b);
    dim.style.opacity = Math.max(o1, ot);
    // balti uzplaiksnījumi uz sitieniem
    let f = 0;
    for (const h of [10.0, ev.land ?? -9, 21.5]) if (T >= h && T < h + 0.1) f = Math.max(f, 0.85 * (1 - (T - h) / 0.1));
    flash.style.opacity = f;
  };
})();
