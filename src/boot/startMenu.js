// v28: sākuma izvēlne virs kustīga angāra fona (lēns kameras slīdējums gar lidmašīnu A, Bay 1). Uz vājām ierīcēm
// (grafika 'low', prefers-reduced-motion vai lēni kadri) – nekustīgs attēls (viens uzzīmēts kadrs).
// Darbības: „Sign in with Google” (mākoņa saglabājums kontā) un „Play as guest” (saglabājums šajā pārlūkā).
// Iestatījumi: valoda (lv / en / et – pieejama pirms pierakstīšanās), skaņa, grafika.
// Saglabājumu izvēle: ja viesim ir progress un kontam nav – piedāvā pārnest; ja abi – spēlētājs izvēlas, ar kuru turpināt,
// pirms kaut kas tiek aizvietots. Profila maiņa → saglabājums ierakstīts profila vietā un lapa pārlādējas (main.js to ielādē).
// Three.js netiek importēts šeit (lai boot.js varētu rādīt tā lejupielādes progresu) – to padod main.js (ctx.THREE).
import { runtime, markResume } from './runtime.js';
import { GUEST, LINK_KEY, writeProfile, saveKeyFor, readRawSave, newerSave, decideSignIn, summarizeSave } from './profile.js';
import { SAVE_KEY } from '../game/save.js';
import { graphicsProfile } from './settings.js';

const $ = (id) => document.getElementById(id);

/** Kameras ceļš (x, y, z) un skata punkts: no deguna priekšas gar ziemeļu sānu līdz spārnam un atpakaļ. */
const GLIDE = [
  { p: [17.5, 2.4, 13.0], look: [30.0, 2.6, 25.0] },
  { p: [26.0, 3.2, 9.5], look: [38.0, 3.0, 25.0] },
  { p: [36.0, 4.2, 8.5], look: [46.0, 2.8, 22.0] },
  { p: [40.5, 4.8, 8.0], look: [50.0, 3.2, 24.0] },
];
const GLIDE_SECONDS = 38;

export function startMenu(ctx) {
  const { THREE, renderer, scene, i18n, t } = ctx;
  const menu = $('startMenu');
  const ls = runtime.ls;
  const state = {
    open: true, still: false, frames: 0, slowFrames: 0, glideT: 0, mode: null, user: null, busy: false, modal: null, result: null,
  };
  runtime.menuState = () => ({
    open: state.open, still: state.still, mode: state.mode, busy: state.busy, modal: state.modal, frames: state.frames,
    cloud: runtime.cloudStatus, profile: runtime.profile, user: state.user, googleEnabled: !$('smGoogle').disabled,
    result: state.result,
  });
  if (runtime.skipMenu) {
    state.open = false;
    state.result = 'skipped';
    runtime.hideLoader();
    return Promise.resolve('skipped');
  }

  document.body.classList.add('menu');
  menu.classList.remove('hidden');

  // ---------------------------------------------------------------- fons
  const bcam = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 600);
  const curveP = new THREE.CatmullRomCurve3(GLIDE.map((k) => new THREE.Vector3(...k.p)));
  const curveL = new THREE.CatmullRomCurve3(GLIDE.map((k) => new THREE.Vector3(...k.look)));
  const lookV = new THREE.Vector3();
  function placeCam(u) {
    curveP.getPoint(u, bcam.position);
    curveL.getPoint(u, lookV);
    bcam.lookAt(lookV);
  }
  const onResize = () => { bcam.aspect = window.innerWidth / window.innerHeight; bcam.updateProjectionMatrix(); if (state.still) drawStill(); };
  window.addEventListener('resize', onResize);
  let raf = 0;
  let last = performance.now();
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function drawStill() {
    placeCam(0.42);
    renderer.render(scene, bcam);
  }
  function goStill(reason) {
    state.still = true;
    state.stillReason = reason;
    cancelAnimationFrame(raf);
    menu.classList.add('still');
    drawStill();
  }
  function loop(now) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    state.frames++;
    // lēni kadri (pēc iesildīšanās): ja > 40 % no 60 kadriem ilgāki par 50 ms – nekustīgs fons
    if (state.frames > 15 && state.frames <= 75 && dt > 0.05) state.slowFrames++;
    if (state.frames === 75 && state.slowFrames > 24) { goStill('slow'); return; }
    state.glideT += dt;
    const ph = (state.glideT / GLIDE_SECONDS) % 2;
    const u = ph < 1 ? ph : 2 - ph; // turp un atpakaļ
    placeCam(u * u * (3 - 2 * u) * 0.98 + 0.01);
    renderer.render(scene, bcam);
  }
  if (graphicsProfile(runtime.settings.get().graphics).still || reduced) goStill(reduced ? 'reduced-motion' : 'graphics-low');
  else raf = requestAnimationFrame(loop);
  runtime.hideLoader();

  // ---------------------------------------------------------------- iestatījumi
  const langSel = $('smLang');
  langSel.innerHTML = '';
  for (const { code, name } of i18n.languages()) {
    const o = document.createElement('option');
    o.value = code;
    o.textContent = name;
    langSel.append(o);
  }
  langSel.value = i18n.language;
  langSel.addEventListener('change', () => i18n.setLanguage(langSel.value));
  const offLang = i18n.onChange(() => { langSel.value = i18n.language; renderTexts(); });
  const vol = $('smVolume');
  const mute = $('smMute');
  const gfx = $('smGraphics');
  const syncSettings = (s) => {
    vol.value = String(Math.round(s.volume * 100));
    mute.checked = s.muted;
    gfx.value = s.graphics;
    $('smVolumeVal').textContent = s.muted ? '—' : `${Math.round(s.volume * 100)}%`;
  };
  syncSettings(runtime.settings.get());
  const offSettings = runtime.settings.onChange(syncSettings);
  vol.addEventListener('input', () => runtime.settings.set({ volume: +vol.value / 100, muted: false }));
  mute.addEventListener('change', () => runtime.settings.set({ muted: mute.checked }));
  gfx.addEventListener('change', () => {
    runtime.settings.set({ graphics: gfx.value });
    const g = graphicsProfile(gfx.value);
    if (g.still && !state.still) goStill('graphics-low');
    else if (!g.still && state.still && state.stillReason === 'graphics-low') {
      state.still = false; menu.classList.remove('still'); state.frames = 0; state.slowFrames = 0; last = performance.now(); raf = requestAnimationFrame(loop);
    }
  });

  // ---------------------------------------------------------------- teksti un stāvoklis
  const btnG = $('smGoogle');
  const btnGuest = $('smGuest');
  const note = $('smGoogleNote');
  const info = $('smSaveInfo');
  const acct = $('smAccount');
  function summaryText(s) {
    if (!s) return t('ui.menu.summary.none');
    return t('ui.menu.summary', { objectives: s.objectives, cards: s.cards, medals: s.medals });
  }
  function renderTexts() {
    const c = runtime.cloudStatus;
    const label = btnG.querySelector('.sm-label');
    if (state.user) label.textContent = t('ui.menu.googleContinue', { name: state.user.name || state.user.email || 'Google' });
    else label.textContent = t('ui.menu.google');
    btnG.disabled = !c.available || state.busy;
    btnG.setAttribute('aria-disabled', String(!c.available));
    if (c.reason === 'loading') note.textContent = t('ui.menu.googleChecking');
    else if (!c.available) note.textContent = t('ui.menu.googleUnavailable');
    else note.textContent = state.status ? t(state.status.key, state.status.params) : '';
    note.classList.toggle('err', !!state.status?.err);
    // pašreizējā profila progress
    const loaded = readRawSave(ls, saveKeyFor(runtime.profile));
    const guest = readRawSave(ls, SAVE_KEY);
    info.textContent = t('ui.menu.guestSave', { summary: summaryText(summarizeSave(guest)) });
    if (state.user) {
      acct.classList.remove('hidden');
      $('smAccountName').textContent = t('ui.menu.signedInAs', { name: state.user.name || state.user.email });
    } else acct.classList.add('hidden');
    state.loadedSummary = summarizeSave(loaded);
  }
  renderTexts();
  runtime.startCloud().then(async () => {
    if (runtime.cloud) {
      try { state.user = await runtime.cloud.currentUser(); } catch { state.user = null; }
    }
    renderTexts();
  });

  // ---------------------------------------------------------------- modālais logs (izvēle)
  function modal({ title, body, options }) {
    const box = $('smModal');
    $('smModalTitle').textContent = title;
    $('smModalBody').textContent = body || '';
    const opts = $('smModalOptions');
    opts.innerHTML = '';
    box.classList.remove('hidden');
    state.modal = { title, options: options.map((o) => o.id) };
    return new Promise((resolve) => {
      for (const o of options) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `sm-opt${o.primary ? ' primary' : ''}`;
        b.dataset.choice = o.id;
        const l = document.createElement('span');
        l.className = 'sm-label';
        l.textContent = o.label;
        b.append(l);
        if (o.desc) {
          const d = document.createElement('span');
          d.className = 'sm-desc';
          d.textContent = o.desc;
          b.append(d);
        }
        b.addEventListener('click', () => { box.classList.add('hidden'); state.modal = null; resolve(o.id); });
        opts.append(b);
      }
      opts.querySelector('button')?.focus();
    });
  }

  // ---------------------------------------------------------------- spēles sākšana
  let resolveMenu;
  const done = new Promise((r) => { resolveMenu = r; });
  function close(result, { lock = false } = {}) {
    state.open = false;
    state.result = result;
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', onResize);
    offLang();
    offSettings();
    menu.classList.add('hidden');
    document.body.classList.remove('menu');
    if (lock) ctx.onPlay?.({ lock: true });
    else ctx.onPlay?.({ lock: false });
    resolveMenu(result);
  }
  function reloadInto(result) {
    state.result = result;
    state.busy = true;
    markResume();
    location.reload();
  }

  btnGuest.addEventListener('click', () => {
    if (state.busy) return;
    if (runtime.profile.mode === 'guest') { close('guest', { lock: true }); return; }
    writeProfile(ls, GUEST);
    reloadInto('guest-switch');
  });

  async function commit(user, data, { upload = false, linkGuest = null } = {}) {
    const profile = { mode: 'google', uid: user.uid, name: user.name || '' };
    const key = saveKeyFor(profile);
    const before = ls.getItem(key);
    const raw = data ? JSON.stringify(data) : null;
    if (raw) ls.setItem(key, raw); else ls.removeItem(key);
    if (upload && raw) {
      state.status = { key: 'ui.menu.status.uploading' };
      renderTexts();
      await runtime.cloud.uploadSave(user.uid, raw);
    }
    if (linkGuest) ls.setItem(LINK_KEY, JSON.stringify({ uid: user.uid, savedAt: linkGuest.savedAt }));
    writeProfile(ls, profile);
    const sameLoaded = runtime.profile.mode === 'google' && runtime.profile.uid === user.uid && before === raw;
    if (sameLoaded) close('google', { lock: false });
    else reloadInto('google');
  }

  btnG.addEventListener('click', async () => {
    if (state.busy || !runtime.cloud) return;
    const cloud = runtime.cloud;
    state.busy = true;
    state.status = null;
    renderTexts();
    try {
      let user = state.user || cloud.user();
      if (!user) {
        state.status = { key: 'ui.menu.status.signingIn' };
        renderTexts();
        user = await cloud.signIn();
        state.user = user;
      }
      state.status = { key: 'ui.menu.status.checking' };
      renderTexts();
      const remote = await cloud.fetchSave(user.uid);
      const cache = readRawSave(ls, saveKeyFor({ mode: 'google', uid: user.uid }));
      const account = newerSave(remote, cache);
      const guest = readRawSave(ls, SAVE_KEY);
      let linked = null;
      try { linked = JSON.parse(ls.getItem(LINK_KEY) || 'null'); } catch { linked = null; }
      const d = decideSignIn({ guest, account, uid: user.uid, linked });
      state.mode = d;
      if (d === 'offerCarry') {
        const c = await modal({
          title: t('ui.menu.carry.title'),
          body: t('ui.menu.carry.body', { summary: summaryText(summarizeSave(guest)) }),
          options: [
            { id: 'carry', label: t('ui.menu.carry.yes'), desc: t('ui.menu.carry.yesDesc'), primary: true },
            { id: 'fresh', label: t('ui.menu.carry.no'), desc: t('ui.menu.carry.noDesc') },
            { id: 'cancel', label: t('ui.menu.cancel') },
          ],
        });
        if (c === 'cancel') { state.busy = false; state.status = null; renderTexts(); return; }
        await commit(user, c === 'carry' ? { ...guest, savedAt: new Date().toISOString() } : null, { upload: c === 'carry', linkGuest: guest });
      } else if (d === 'choose') {
        const sa = summarizeSave(account);
        const sg = summarizeSave(guest);
        const c = await modal({
          title: t('ui.menu.choose.title'),
          body: t('ui.menu.choose.body'),
          options: [
            { id: 'account', label: t('ui.menu.choose.account'), desc: `${summaryText(sa)} · ${fmtDate(sa.savedAt, i18n.language)}`, primary: true },
            { id: 'guest', label: t('ui.menu.choose.guest'), desc: `${summaryText(sg)} · ${fmtDate(sg.savedAt, i18n.language)} — ${t('ui.menu.choose.guestNote')}` },
            { id: 'cancel', label: t('ui.menu.cancel') },
          ],
        });
        if (c === 'cancel') { state.busy = false; state.status = null; renderTexts(); return; }
        if (c === 'account') await commit(user, account, { upload: account !== remote, linkGuest: guest });
        else await commit(user, { ...guest, savedAt: new Date().toISOString() }, { upload: true, linkGuest: guest });
      } else if (d === 'useAccount') {
        await commit(user, account, { upload: !!account && account !== remote, linkGuest: guest && summarizeSave(guest) ? guest : null });
      } else {
        await commit(user, null, {});
      }
    } catch (e) {
      console.warn('[H04] Google pierakstīšanās', e);
      state.busy = false;
      const code = String(e?.code || '');
      state.status = { key: code.includes('popup-closed') || code.includes('cancelled') ? 'ui.menu.status.cancelled' : 'ui.menu.status.error', params: { code: code || String(e?.message || e) }, err: true };
      renderTexts();
    }
  });

  $('smSignOut').addEventListener('click', async () => {
    if (!runtime.cloud) return;
    try { await runtime.cloud.signOut(); } catch { /* */ }
    state.user = null;
    if (runtime.profile.mode === 'google') { writeProfile(ls, GUEST); location.reload(); return; }
    renderTexts();
  });

  btnGuest.focus();
  return done;
}

function fmtDate(iso, lang) {
  if (!iso) return '';
  try { return new Date(iso).toLocaleString(lang === 'lv' ? 'lv-LV' : lang === 'et' ? 'et-EE' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }); } catch { return iso; }
}
