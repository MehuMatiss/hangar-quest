// v28: skaņas un grafikas iestatījumi (valoda – i18n.js, 'h04.lang'). Glabājas localStorage 'h04.settings'.
// Bez DOM / Three.js (Node testi): storage – jebkas ar getItem/setItem.

export const SETTINGS_KEY = 'h04.settings';
export const GRAPHICS = ['high', 'balanced', 'low'];

const DEFAULTS = { volume: 0.8, muted: false, graphics: null };

/** Noklusējuma grafika pēc ierīces: vāja (≤ 4 kodoli vai mazs ekrāns ar lielu DPR) → 'low', citādi 'high'. */
export function autoGraphics(nav = typeof navigator !== 'undefined' ? navigator : {}) {
  const cores = nav.hardwareConcurrency || 4;
  const mem = nav.deviceMemory || 8;
  if (cores <= 2 || mem <= 2) return 'low';
  if (cores <= 4 || mem <= 4) return 'balanced';
  return 'high';
}

export function readSettings(storage, nav) {
  let s = {};
  try { s = JSON.parse(storage?.getItem(SETTINGS_KEY) || '{}') || {}; } catch { s = {}; }
  const out = { ...DEFAULTS, ...s };
  out.volume = Number.isFinite(+out.volume) ? Math.min(1, Math.max(0, +out.volume)) : DEFAULTS.volume;
  out.muted = !!out.muted;
  if (!GRAPHICS.includes(out.graphics)) out.graphics = autoGraphics(nav);
  return out;
}

export function writeSettings(storage, s) {
  try { storage?.setItem(SETTINGS_KEY, JSON.stringify({ volume: s.volume, muted: s.muted, graphics: s.graphics })); } catch { /* */ }
}

/** Grafikas līmenis → renderētāja parametri. still – izvēlnes fons nekustīgs (attēls). */
export function graphicsProfile(level, devicePixelRatio = 1) {
  const dpr = devicePixelRatio || 1;
  if (level === 'low') return { pixelRatio: Math.min(dpr, 0.85), antialias: false, still: true };
  if (level === 'balanced') return { pixelRatio: Math.min(dpr, 1.25), antialias: true, still: false };
  return { pixelRatio: Math.min(dpr, 2), antialias: true, still: false };
}

/** Kopīgais iestatījumu objekts pārlūkā (izvēlne un spēles iestatījumu panelis maina vienu un to pašu). */
export function createSettingsStore(storage, nav) {
  const listeners = new Set();
  const state = readSettings(storage, nav);
  return {
    get: () => ({ ...state }),
    set(patch) {
      Object.assign(state, patch);
      const clean = readSettings({ getItem: () => JSON.stringify(state) }, nav);
      Object.assign(state, clean);
      writeSettings(storage, state);
      for (const fn of listeners) fn({ ...state });
    },
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    /** Efektīvais skaļums 0…1 (izslēgts → 0). */
    volume: () => (state.muted ? 0 : state.volume),
  };
}
