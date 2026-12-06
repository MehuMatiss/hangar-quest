// v28: ielādes un izvēlnes kopīgais stāvoklis (viens eksemplārs – to importē boot.js, main.js un startMenu.js).
//   • ielādes ekrāns (#loader): step(p, key) – progress 0…1 un posma nosaukums; await ļauj pārlūkam uzzīmēt joslu;
//   • profils (viesis / Google konts) un saglabājumu glabātuve spēlei (saveStorage());
//   • iestatījumi (skaņa, grafika) – settings;
//   • mākonis (cloud.js) – ielādējas fonā; konta saglabājumi tiek augšupielādēti ne biežāk kā reizi UPLOAD_EVERY s.
import { readProfile, ProfileStorage, RESUME_KEY } from './profile.js';
import { createSettingsStore } from './settings.js';
import { loadCloud } from './cloud.js';

const UPLOAD_EVERY = 15;

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}
const ls = (() => {
  try { const s = window.localStorage; s.getItem('x'); return s; } catch { return memoryStorage(); }
})();

/** Ielādes ekrāna teksti (pirms valodu failiem – tāpēc šeit, nevis locales/). */
const LOADER_TEXT = {
  lv: { engine: 'Ielādē 3D dzinēju…', code: 'Ielādē spēles kodu…', texts: 'Ielādē tekstus…', layout: 'Būvē angāra plānu…', world: 'Būvē angāru…', people: 'Ierodas komanda…', scenes: 'Sagatavo ainas…', shaders: 'Sagatavo grafiku…', ready: 'Gatavs', error: 'Neizdevās ielādēt spēli.' },
  en: { engine: 'Loading 3D engine…', code: 'Loading game code…', texts: 'Loading texts…', layout: 'Planning the hangar…', world: 'Building the hangar…', people: 'The crew is arriving…', scenes: 'Setting up scenes…', shaders: 'Preparing graphics…', ready: 'Ready', error: 'The game failed to load.' },
  et: { engine: 'Laadin 3D-mootorit…', code: 'Laadin mängu koodi…', texts: 'Laadin tekste…', layout: 'Planeerin angaari…', world: 'Ehitan angaari…', people: 'Meeskond saabub…', scenes: 'Valmistan stseene…', shaders: 'Valmistan graafikat…', ready: 'Valmis', error: 'Mängu laadimine ebaõnnestus.' },
};
function loaderLang() {
  let l = null;
  try { l = ls.getItem('h04.lang'); } catch { /* */ }
  if (LOADER_TEXT[l]) return l;
  const nav = (typeof navigator !== 'undefined' && navigator.language || 'lv').slice(0, 2);
  return LOADER_TEXT[nav] ? nav : 'lv';
}

const params = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');
const resumed = (() => { try { const r = sessionStorage.getItem(RESUME_KEY); sessionStorage.removeItem(RESUME_KEY); return !!r; } catch { return false; } })();
// automātiskās pārbaudes (Playwright – navigator.webdriver) un vecie URL parametri: izvēlni izlaiž, ja vien nav ?menu=1
const automated = typeof navigator !== 'undefined' && navigator.webdriver;
const skipMenu = resumed || params.get('menu') === '0' || (automated && params.get('menu') !== '1');

let uploadTimer = null;
let pendingRaw = null;
let lastUpload = -Infinity;

export const runtime = {
  ls,
  params,
  resumed,
  skipMenu,
  settings: createSettingsStore(ls),
  /** Profils, ar kuru spēle ielādēja saglabājumu (mainās tikai ar pārlādi). */
  profile: readProfile(ls),
  cloud: null,
  cloudStatus: { available: false, reason: 'loading' },
  cloudReady: null,
  uploads: { ok: 0, failed: 0, last: null, error: null },
  progress: 0,
  stepKey: null,

  /** Spēles saglabājumu glabātuve pašreizējam profilam (main.js – readSave / writeSave / clearSave). */
  saveStorage() {
    return new ProfileStorage(ls, this.profile, {
      onWrite: (raw) => this.queueUpload(raw),
    });
  },

  startCloud() {
    if (!this.cloudReady) {
      // automātiskajām pārbaudēm (Playwright addInitScript) – lokāls aizstājējs ar to pašu API; īstajā spēlē nav
      const mock = typeof window !== 'undefined' && window.__h04CloudMock;
      this.cloudReady = (mock ? Promise.resolve(mock) : loadCloud()).then((c) => {
        this.cloud = c.available ? c : null;
        this.cloudStatus = c.available ? { available: true, projectId: c.projectId } : c;
        if (c.available) console.info('[H04] mākonis: Firebase', c.projectId);
        else console.info('[H04] mākonis nav pieejams:', c.reason, c.missing || c.error || '');
        return c;
      });
    }
    return this.cloudReady;
  },

  queueUpload(raw) {
    if (this.profile.mode !== 'google') return;
    pendingRaw = raw;
    if (uploadTimer) return;
    const now = performance.now() / 1000;
    const wait = Math.max(0, UPLOAD_EVERY - (now - lastUpload));
    uploadTimer = setTimeout(() => this.flushUpload(), wait * 1000);
  },

  async flushUpload() {
    clearTimeout(uploadTimer);
    uploadTimer = null;
    if (!pendingRaw || this.profile.mode !== 'google') return false;
    const raw = pendingRaw;
    pendingRaw = null;
    lastUpload = performance.now() / 1000;
    try {
      await this.startCloud();
      if (!this.cloud) return false;
      const ok = await this.cloud.uploadSave(this.profile.uid, raw);
      if (ok) { this.uploads.ok++; this.uploads.last = new Date().toISOString(); } else this.uploads.failed++;
      return ok;
    } catch (e) {
      this.uploads.failed++;
      this.uploads.error = String(e?.message || e);
      pendingRaw = pendingRaw || raw; // nākamajā reizē mēģina vēlreiz
      return false;
    }
  },

  // ---------------------------------------------------------------- ielādes ekrāns
  text(key) {
    return LOADER_TEXT[loaderLang()][key] || key;
  },

  setProgress(p, key = this.stepKey) {
    this.progress = Math.max(this.progress, Math.min(1, p));
    if (key) this.stepKey = key;
    const bar = document.getElementById('loaderBar');
    const pct = document.getElementById('loaderPct');
    const st = document.getElementById('loaderStep');
    if (bar) bar.style.width = `${(this.progress * 100).toFixed(1)}%`;
    if (pct) pct.textContent = `${Math.round(this.progress * 100)}%`;
    if (st && key) st.textContent = this.text(key);
    document.getElementById('loader')?.setAttribute('aria-valuenow', String(Math.round(this.progress * 100)));
  },

  /** Progresa solis no main.js; ļauj pārlūkam uzzīmēt kadru (citādi josla sinhronajā būvē nemainītos). */
  async step(p, key) {
    this.setProgress(p, key);
    await new Promise((r) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => setTimeout(r, 0)) : setTimeout(r, 0)));
  },

  fail(err) {
    const st = document.getElementById('loaderStep');
    const box = document.getElementById('loader');
    if (box) box.classList.add('failed');
    if (st) st.textContent = `${this.text('error')} ${err ? String(err.message || err) : ''}`;
  },

  hideLoader() {
    const box = document.getElementById('loader');
    if (!box) return;
    box.classList.add('done');
    setTimeout(() => box.remove(), 600);
  },

  /** Aizvieto startMenu.js (boot.js). Pēc noklusējuma – bez izvēlnes. */
  async menu() { this.hideLoader(); },
};

export function markResume() {
  try { sessionStorage.setItem(RESUME_KEY, '1'); } catch { /* */ }
}
