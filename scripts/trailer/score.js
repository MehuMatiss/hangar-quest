// Treilera skaņa – viss sintezēts ar Web Audio (OfflineAudioContext), sitieni tieši uz kadru laikiem.
// window.renderScore(ev) → AudioBuffer (PRE s priekšā ar sinhronizācijas klikšķi); window.recordScore(ev) → { b64, trim }.
// ev: { kicks: [s], jump: s, apex: s, land: s, plop: s }
(() => {
  const SR = 48000;
  const PRE = 0.5;
  const LEN = 26;

  function noiseBuf(ctx, secs, brown = false) {
    const b = ctx.createBuffer(2, Math.ceil(secs * SR), SR);
    let seed = 12345;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 * 2 - 1; };
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      let last = 0;
      for (let i = 0; i < d.length; i++) {
        const w = rnd();
        if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
      }
    }
    return b;
  }
  function impulse(ctx, secs, decay) {
    const b = ctx.createBuffer(2, Math.ceil(secs * SR), SR);
    let seed = 777;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 * 2 - 1; };
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < d.length; i++) d[i] = rnd() * Math.pow(1 - i / d.length, decay);
    }
    return b;
  }

  window.renderScore = async (ev) => {
    const ctx = new OfflineAudioContext(2, Math.ceil((PRE + LEN) * SR), SR);
    const T = (t) => t + PRE;
    const WHITE = noiseBuf(ctx, 3);
    const BROWN = noiseBuf(ctx, 3, true);

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.3; comp.knee.value = 6;
    comp.connect(ctx.destination);
    const master = ctx.createGain(); master.gain.value = 0.9; master.connect(comp);
    // galvenā kopne: 16,0 s – asa izslēgšana („cut to silence”), atpakaļ pirms titra
    const bus = ctx.createGain(); bus.connect(master);
    bus.gain.setValueAtTime(1, 0);
    bus.gain.setValueAtTime(1, T(15.985));
    bus.gain.linearRampToValueAtTime(0, T(16.0));
    bus.gain.setValueAtTime(0, T(21.45));
    bus.gain.setValueAtTime(1, T(21.46));
    bus.gain.setValueAtTime(1, T(25.0));
    bus.gain.linearRampToValueAtTime(0, T(25.97));
    const quiet = ctx.createGain(); quiet.gain.value = 1; quiet.connect(master); // „plop” – ārpus kopnes
    const verb = ctx.createConvolver(); verb.buffer = impulse(ctx, 3.4, 3.2);
    const verbG = ctx.createGain(); verbG.gain.value = 0.55; verb.connect(verbG); verbG.connect(bus);

    const out = (node, wet = 0.25, pan = 0) => {
      const p = ctx.createStereoPanner(); p.pan.value = pan; node.connect(p); p.connect(bus);
      if (wet > 0) { const w = ctx.createGain(); w.gain.value = wet; node.connect(w); w.connect(verb); }
      return p;
    };
    const gain = (v = 0) => { const g = ctx.createGain(); g.gain.value = v; return g; };
    const filt = (type, f, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
    const noise = (t, dur, brown = false) => { const s = ctx.createBufferSource(); s.buffer = brown ? BROWN : WHITE; s.loop = true; s.start(T(t), Math.random() * 0); s.stop(T(t + dur)); return s; };
    const osc = (type, f, t, dur) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, T(t)); o.start(T(t)); o.stop(T(t + dur)); return o; };
    /** Perkusīvs apvalks: uzbrukums a, eksponenciāla norimšana līdz t+d. */
    const perc = (g, t, peak, a, d) => { g.gain.setValueAtTime(0, T(t)); g.gain.linearRampToValueAtTime(peak, T(t + a)); g.gain.exponentialRampToValueAtTime(0.0001, T(t + d)); g.gain.setValueAtTime(0, T(t + d + 0.01)); };
    const shaper = (k = 2.5) => { const w = ctx.createWaveShaper(); const c = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; c[i] = Math.tanh(k * x) / Math.tanh(k); } w.curve = c; return w; };

    // ---- skaņas elementi
    function braam(t, s = 1, root = 55, len = 3.2) {
      const lp = filt('lowpass', 150, 3);
      lp.frequency.setValueAtTime(140, T(t));
      lp.frequency.exponentialRampToValueAtTime(1700, T(t + 0.1));
      lp.frequency.exponentialRampToValueAtTime(320, T(t + len * 0.75));
      const sh = shaper(2.2);
      const g = gain(); perc(g, t, 0.2 * s, 0.03, len);
      lp.connect(sh); sh.connect(g); out(g, 0.45);
      for (const [m, det] of [[1, 0], [1, 7], [2, -6], [2, 5], [3, 3], [1.5, -4], [0.5, 0]]) {
        const o = osc('sawtooth', root * m, t, len + 0.1); o.detune.value = det; o.connect(lp);
      }
      const sub = osc('sine', root * 1.0, t, len); sub.frequency.exponentialRampToValueAtTime(root * 0.58, T(t + 1.3));
      const sg = gain(); perc(sg, t, 0.75 * s, 0.01, len * 0.8); sub.connect(sg); out(sg, 0);
      const n = noise(t, 0.6); const nf = filt('lowpass', 3200); const ng = gain(); perc(ng, t, 0.35 * s, 0.003, 0.5);
      n.connect(nf); nf.connect(ng); out(ng, 0.6);
    }
    function whoosh(t, dur, f0, f1, peak, pan = 0) {
      const n = noise(t, dur); const bp = filt('bandpass', f0, 1.3);
      bp.frequency.setValueAtTime(f0, T(t)); bp.frequency.exponentialRampToValueAtTime(f1, T(t + dur));
      const g = gain(); g.gain.setValueAtTime(0, T(t)); g.gain.linearRampToValueAtTime(peak, T(t + dur * 0.6)); g.gain.linearRampToValueAtTime(0, T(t + dur));
      n.connect(bp); bp.connect(g); out(g, 0.3, pan);
    }
    function metal(t, parts, peak, d) {
      for (const [i, f] of parts.entries()) {
        const o = osc('sine', f, t, d); const g = gain(); perc(g, t, peak / (1 + i * 0.6), 0.002, d * (1 - i * 0.12)); o.connect(g); out(g, 0.5, (i % 2 ? 0.2 : -0.2));
      }
      const n = noise(t, 0.05); const hp = filt('highpass', 1500); const ng = gain(); perc(ng, t, peak * 0.8, 0.001, 0.04); n.connect(hp); hp.connect(ng); out(ng, 0.4);
    }
    function taiko(t, s = 1) {
      const o = osc('sine', 78, t, 0.6); o.frequency.exponentialRampToValueAtTime(41, T(t + 0.35));
      const g = gain(); perc(g, t, 0.6 * s, 0.004, 0.55); o.connect(g); out(g, 0.2);
      const n = noise(t, 0.2); const lp = filt('lowpass', 520); const ng = gain(); perc(ng, t, 0.35 * s, 0.002, 0.16); n.connect(lp); lp.connect(ng); out(ng, 0.25);
    }
    function hat(t, s = 1) {
      const n = noise(t, 0.08); const hp = filt('highpass', 7000); const g = gain(); perc(g, t, 0.07 * s, 0.001, 0.05); n.connect(hp); hp.connect(g); out(g, 0.1, 0.25);
    }
    function scuff(t, s = 1) {
      // gumijas zole pret betonu: īss, raupjš troksnis + maigs belziens
      const n = noise(t, 0.2); const bp = filt('bandpass', 950, 0.9); bp.frequency.setValueAtTime(1300, T(t)); bp.frequency.exponentialRampToValueAtTime(600, T(t + 0.12));
      const g = gain(); perc(g, t, 0.42 * s, 0.006, 0.14); n.connect(bp); bp.connect(g); out(g, 0.08, -0.15);
      const o = osc('sine', 110, t, 0.15); o.frequency.exponentialRampToValueAtTime(55, T(t + 0.1)); const og = gain(); perc(og, t, 0.3 * s, 0.003, 0.12); o.connect(og); out(og, 0);
    }

    // ---- 0–4: vārti, spārns, ONE HANGAR.
    { // dūkoņa
      const lp = filt('lowpass', 260); const g = gain(); g.gain.setValueAtTime(0, T(0)); g.gain.linearRampToValueAtTime(0.16, T(2.4)); g.gain.linearRampToValueAtTime(0.1, T(3.9)); g.gain.linearRampToValueAtTime(0, T(4.05));
      osc('sine', 41.2, 0, 4.1).connect(g); osc('sawtooth', 82.4, 0, 4.1).connect(lp); lp.connect(g); out(g, 0.2);
    }
    { // vārtu motors un rīboņa
      const n = noise(0.1, 2.1, true); const lp = filt('lowpass', 170); const g = gain();
      g.gain.setValueAtTime(0, T(0.1)); g.gain.linearRampToValueAtTime(0.75, T(0.5)); g.gain.setValueAtTime(0.75, T(1.8)); g.gain.linearRampToValueAtTime(0, T(2.15));
      n.connect(lp); lp.connect(g); out(g, 0.3);
      const m = osc('sawtooth', 88, 0.2, 2.0); m.frequency.linearRampToValueAtTime(112, T(2.0)); const ml = filt('lowpass', 420); const mg = gain();
      mg.gain.setValueAtTime(0, T(0.2)); mg.gain.linearRampToValueAtTime(0.05, T(0.6)); mg.gain.linearRampToValueAtTime(0, T(2.1));
      m.connect(ml); ml.connect(mg); out(mg, 0.2, 0.2);
    }
    metal(0.2, [196, 463, 811, 1327], 0.35, 1.1); // atslēgas klikšķis – vārti sāk celties
    whoosh(1.78, 0.4, 350, 3200, 0.45, -0.3);
    braam(2.45, 1.0, 55, 2.6);

    // ---- 4–10: zābaks, brauciens
    const B = 0.55;
    const kicks = ev.kicks || [];
    kicks.forEach((k, i) => { if (k < 9.95) scuff(k, i === 0 ? 1.5 : 0.75); });
    for (let i = 0; ; i++) {
      const t = 4.0 + i * B;
      if (t > 9.9) break;
      if (i >= 2) taiko(t, i % 4 === 2 ? 1.25 : 0.85);
      if (i >= 2) { hat(t + B / 2, 1.2); hat(t + B / 4, 0.5); hat(t + 3 * B / 4, 0.5); }
    }
    { // ostinato (8-daļas), harmonija pa taktīm
      const roots = [55, 43.65, 65.41, 49.0, 55, 43.65, 65.41, 49.0];
      for (let i = 0; ; i++) {
        const t = 5.1 + i * (B / 2);
        if (t > 9.95) break;
        const bar = Math.floor(i / 8);
        const f = roots[bar % roots.length] * (i % 2 ? 2 : 1);
        const o = osc('sawtooth', f, t, 0.3); const lp = filt('lowpass', 900 + 140 * bar, 4); const g = gain(); perc(g, t, 0.11 + 0.012 * bar, 0.005, 0.24);
        o.connect(lp); lp.connect(g); out(g, 0.15);
      }
    }
    { // riteņu rūkoņa
      const n = noise(4.1, 5.9, true); const lp = filt('lowpass', 300); const g = gain();
      g.gain.setValueAtTime(0, T(4.1)); g.gain.linearRampToValueAtTime(0.35, T(5.8)); g.gain.setValueAtTime(0.35, T(9.85)); g.gain.linearRampToValueAtTime(0, T(9.98));
      n.connect(lp); lp.connect(g); out(g, 0.1);
    }
    { // pacēlājs (riser) uz 10,0
      const n = noise(8.2, 1.78); const hp = filt('highpass', 400); hp.frequency.setValueAtTime(400, T(8.2)); hp.frequency.exponentialRampToValueAtTime(7000, T(9.97));
      const g = gain(); g.gain.setValueAtTime(0.0001, T(8.2)); g.gain.exponentialRampToValueAtTime(0.4, T(9.96)); g.gain.setValueAtTime(0, T(9.98));
      n.connect(hp); hp.connect(g); out(g, 0.2);
      const o = osc('sawtooth', 110, 8.2, 1.78); o.frequency.exponentialRampToValueAtTime(440, T(9.97)); const lp = filt('lowpass', 1500);
      const og = gain(); og.gain.setValueAtTime(0.0001, T(8.2)); og.gain.exponentialRampToValueAtTime(0.12, T(9.96)); og.gain.setValueAtTime(0, T(9.98));
      o.connect(lp); lp.connect(og); out(og, 0.3);
    }

    // ---- 10–16: mezanīns, lēciens, piezemēšanās
    braam(10.0, 0.75, 49, 2.2);
    { // spriedze: stīgu tremolo + pulkstenis
      const lp = filt('lowpass', 2600); const g = gain(); g.gain.setValueAtTime(0, T(10.0)); g.gain.linearRampToValueAtTime(0.08, T(11.9)); g.gain.setValueAtTime(0.08, T(ev.jump ?? 12.1)); g.gain.linearRampToValueAtTime(0, T((ev.jump ?? 12.1) + 0.08));
      const trem = gain(0.5); const lfo = osc('sine', 11, 10.0, 2.4); const lfoG = gain(0.5); lfo.connect(lfoG); lfoG.connect(trem.gain);
      for (const f of [440, 659.3, 220]) { const o = osc('sawtooth', f, 10.0, 2.4); o.detune.value = f === 440 ? 4 : -3; o.connect(trem); }
      trem.connect(lp); lp.connect(g); out(g, 0.35);
      for (let t = 10.55; t < (ev.jump ?? 12.1) - 0.05; t += B) {
        const n = noise(t, 0.05); const hp = filt('highpass', 2800); const ng = gain(); perc(ng, t, 0.13, 0.001, 0.035); n.connect(hp); hp.connect(ng); out(ng, 0.2, 0.3);
        taiko(t, 0.45);
      }
    }
    const jump = ev.jump ?? 12.13;
    const land = ev.land ?? 14.1;
    whoosh(jump - 0.05, 0.45, 250, 1800, 0.38, 0.1);
    { // apgriezts uzbriedums (palēninājumā) līdz piezemēšanās brīdim
      const t0 = ev.apex ?? jump + 0.35;
      const n = noise(t0, land - t0); const hp = filt('highpass', 700); hp.frequency.setValueAtTime(700, T(t0)); hp.frequency.exponentialRampToValueAtTime(4500, T(land));
      const g = gain(); g.gain.setValueAtTime(0.0001, T(t0)); g.gain.exponentialRampToValueAtTime(0.5, T(land - 0.01)); g.gain.setValueAtTime(0, T(land));
      n.connect(hp); hp.connect(g); out(g, 0.3);
      const o = osc('sawtooth', 196, t0, land - t0); o.frequency.exponentialRampToValueAtTime(392, T(land)); const lp = filt('lowpass', 1800);
      const og = gain(); og.gain.setValueAtTime(0.0001, T(t0)); og.gain.exponentialRampToValueAtTime(0.1, T(land - 0.01)); og.gain.setValueAtTime(0, T(land));
      o.connect(lp); lp.connect(og); out(og, 0.4);
      const d = osc('sine', 36.7, t0, land - t0); const dg = gain(); dg.gain.setValueAtTime(0.0001, T(t0)); dg.gain.exponentialRampToValueAtTime(0.35, T(land - 0.01)); dg.gain.setValueAtTime(0, T(land));
      d.connect(dg); out(dg, 0);
    }
    { // PIEZEMĒŠANĀS
      braam(land, 1.25, 41.2, 2.6);
      const sub = osc('sine', 72, land, 2.2); sub.frequency.exponentialRampToValueAtTime(27, T(land + 0.9));
      const sg = gain(); perc(sg, land, 1.0, 0.004, 2.0); sub.connect(sg); out(sg, 0);
      const n = noise(land, 0.8); const lp = filt('lowpass', 2400); const ng = gain(); perc(ng, land, 0.9, 0.002, 0.7); n.connect(lp); lp.connect(ng); out(ng, 0.7);
      metal(land + 0.005, [131, 287, 509, 797, 1181], 0.28, 1.7); // tērauda grīdas / platformas atbalss
      const tail = osc('sine', 55, land + 0.2, 1.6); const tg = gain(); tg.gain.setValueAtTime(0.0001, T(land + 0.2)); tg.gain.exponentialRampToValueAtTime(0.12, T(land + 0.6)); tg.gain.exponentialRampToValueAtTime(0.001, T(15.98));
      tail.connect(tg); out(tg, 0.3);
    }

    // ---- 16–21: klusums, viens maigs „plop”
    {
      const p = ev.plop ?? 18.35;
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(240, T(p)); o.frequency.exponentialRampToValueAtTime(880, T(p + 0.05));
      const lp = filt('lowpass', 2000); const g = gain();
      g.gain.setValueAtTime(0, T(p)); g.gain.linearRampToValueAtTime(0.32, T(p + 0.004)); g.gain.exponentialRampToValueAtTime(0.0005, T(p + 0.12)); g.gain.setValueAtTime(0, T(p + 0.13));
      o.connect(lp); lp.connect(g); g.connect(quiet); o.start(T(p)); o.stop(T(p + 0.14));
      const o2 = ctx.createOscillator(); o2.type = 'sine';
      o2.frequency.setValueAtTime(620, T(p + 0.085)); o2.frequency.exponentialRampToValueAtTime(1250, T(p + 0.12));
      const g2 = gain(); g2.gain.setValueAtTime(0, T(p + 0.085)); g2.gain.linearRampToValueAtTime(0.07, T(p + 0.088)); g2.gain.exponentialRampToValueAtTime(0.0005, T(p + 0.15)); g2.gain.setValueAtTime(0, T(p + 0.16));
      o2.connect(g2); g2.connect(quiet); o2.start(T(p + 0.085)); o2.stop(T(p + 0.17));
    }

    // ---- 21,5: titrs
    braam(21.5, 1.35, 41.2, 4.2);
    { const n = noise(21.5, 3.5); const hp = filt('highpass', 4000); const g = gain(); perc(g, 21.5, 0.16, 0.004, 3.2); n.connect(hp); hp.connect(g); out(g, 0.6); }
    {
      const g = gain(); g.gain.setValueAtTime(0, T(21.5)); g.gain.linearRampToValueAtTime(0.09, T(22.2)); g.gain.linearRampToValueAtTime(0.06, T(25.9));
      const lp = filt('lowpass', 700);
      for (const f of [82.4, 123.5, 164.8, 246.9]) { const o = osc('sawtooth', f, 21.5, 4.5); o.detune.value = (f % 7) - 3; o.connect(lp); }
      lp.connect(g); out(g, 0.5);
    }
    metal(25.1, [196, 463, 811, 1327], 0.12, 0.8); // vārti aizveras (atbalss sākumam)

    const buf = await ctx.startRendering();
    // normalizē uz −1 dBFS, tad sinhronizācijas klikšķis PRE sākumā (10 ms, 1 kHz)
    let peak = 0;
    for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i])); }
    const k = peak > 0 ? 0.89 / peak : 1;
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < d.length; i++) d[i] *= k;
      for (let i = 0; i < SR * 0.01; i++) d[i] = 0.95 * Math.sin((2 * Math.PI * 1000 * i) / SR);
    }
    return { buf, peak };
  };

  /** Atskaņo buferi reālajā laikā MediaRecorder (webm/opus), atgriež base64 un nogriežamo sākumu (s). */
  window.recordScore = async (ev) => {
    const { buf, peak } = await window.renderScore(ev);
    const ctx = new AudioContext({ sampleRate: SR });
    const dest = ctx.createMediaStreamDestination();
    const src = ctx.createBufferSource(); src.buffer = buf; src.connect(dest);
    const rec = new MediaRecorder(dest.stream, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 256000 });
    const chunks = [];
    rec.ondataavailable = (e) => chunks.push(e.data);
    const done = new Promise((r) => (rec.onstop = r));
    rec.start();
    src.start(ctx.currentTime + 0.4);
    await new Promise((r) => setTimeout(r, (PRE + LEN + 1.4) * 1000));
    rec.stop();
    await done;
    const ab = await new Blob(chunks, { type: 'audio/webm' }).arrayBuffer();
    const dec = await new AudioContext({ sampleRate: SR }).decodeAudioData(ab.slice(0));
    const d = dec.getChannelData(0);
    let click = -1;
    for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) > 0.3) { click = i / dec.sampleRate; break; }
    const u = new Uint8Array(ab);
    let s = '';
    for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return { b64: btoa(s), trim: click + PRE, click, peak, decodedSecs: dec.duration };
  };
})();
