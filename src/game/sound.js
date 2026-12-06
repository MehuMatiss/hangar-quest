// v28: kopīga Web Audio skaņa (sintezēta, bez failiem) ar skaļuma iestatījumu (izvēlne / iestatījumu panelis – boot/settings.js).
let ctx = null;
let volumeOf = () => 1;

/** main.js piesaista iestatījumu skaļumu (0…1; izslēgts → 0). */
export function setVolumeSource(fn) { volumeOf = fn; }
export function volume() { try { return Math.max(0, Math.min(1, +volumeOf() || 0)); } catch { return 1; } }

/** Kopīgais AudioContext (vai null, ja skaņa izslēgta / nav pieejama). */
export function audio() {
  if (volume() <= 0) return null;
  try {
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return null;
    if (!ctx) ctx = new AC();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** Īss tonis: freq → freq2 (Hz), secs, gain (pirms skaļuma), type. */
export function tone({ freq = 600, freq2 = null, secs = 0.12, gain = 0.15, type = 'sine', delay = 0 } = {}) {
  const c = audio();
  if (!c) return false;
  const v = gain * volume();
  const t0 = c.currentTime + 0.01 + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (freq2) o.frequency.exponentialRampToValueAtTime(freq2, t0 + secs);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(v, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + secs);
  o.connect(g).connect(c.destination);
  o.start(t0);
  o.stop(t0 + secs + 0.02);
  return true;
}
