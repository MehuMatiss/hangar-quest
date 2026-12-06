// v28: spēlētāja profils (viesis / Google konts) un saglabājumu vietas. Bez DOM un Three.js – lieto boot.js, startMenu.js,
// main.js un tests/v28.test.js.
//
// Viesis:  progress pārlūka localStorage atslēgā 'h04.save.v1' (tā pati, kas līdz v27 – esošie saglabājumi saglabājas).
// Konts:   lokālā kopija 'h04.save.v1@<uid>' + mākonī (Firestore saves/<uid>, sk. cloud.js). Spēle (main.js) vienmēr
//          lasa / raksta caur ProfileStorage, kas SAVE_KEY pārvērš par pašreizējā profila atslēgu.
import { SAVE_KEY, SAVE_FORMAT } from '../game/save.js';

export const PROFILE_KEY = 'h04.profile';
/** Pēc pārlādes (profila maiņa izvēlnē) – izvēlni nerāda vēlreiz (sessionStorage). */
export const RESUME_KEY = 'h04.resume';
/** Kurš viesa saglabājums jau ir sasaistīts ar kontu (pārnests vai apzināti izvēlēts) – lai nejautātu katru reizi. */
export const LINK_KEY = 'h04.guestLinked';

export const GUEST = Object.freeze({ mode: 'guest' });

export function readProfile(storage) {
  try {
    const p = JSON.parse(storage.getItem(PROFILE_KEY) || 'null');
    if (p && p.mode === 'google' && typeof p.uid === 'string' && p.uid) return { mode: 'google', uid: p.uid, name: String(p.name || '') };
  } catch { /* */ }
  return { ...GUEST };
}

export function writeProfile(storage, profile) {
  try { storage.setItem(PROFILE_KEY, JSON.stringify(profile.mode === 'google' ? { mode: 'google', uid: profile.uid, name: profile.name || '' } : GUEST)); } catch { /* */ }
}

/** localStorage atslēga, kurā glabājas šī profila saglabājums. */
export function saveKeyFor(profile) {
  return profile?.mode === 'google' ? `${SAVE_KEY}@${profile.uid}` : SAVE_KEY;
}

/**
 * localStorage ietinums vienam profilam: SAVE_KEY → saveKeyFor(profile), citas atslēgas – bez izmaiņām.
 * onWrite(raw) – izsauc pēc katra saglabājuma ierakstīšanas (mākoņa sinhronizācijai).
 */
export class ProfileStorage {
  constructor(base, profile, { onWrite = null, onClear = null } = {}) {
    this.base = base;
    this.profile = profile;
    this.key = saveKeyFor(profile);
    this.onWrite = onWrite;
    this.onClear = onClear;
  }

  map(k) { return k === SAVE_KEY ? this.key : k; }

  getItem(k) { return this.base.getItem(this.map(k)); }

  setItem(k, v) {
    this.base.setItem(this.map(k), v);
    if (k === SAVE_KEY && this.onWrite) this.onWrite(v);
  }

  removeItem(k) {
    this.base.removeItem(this.map(k));
    if (k === SAVE_KEY && this.onClear) this.onClear();
  }
}

/** Neapstrādāts (bet derīgs) saglabājums no atslēgas vai null. */
export function readRawSave(storage, key) {
  try {
    const d = JSON.parse(storage.getItem(key) || 'null');
    return validSave(d) ? d : null;
  } catch {
    return null;
  }
}

export function validSave(d) {
  return !!d && typeof d === 'object' && d.format === SAVE_FORMAT && !!d.quests;
}

const MEDAL_MAX = 3;

/** Kopsavilkums izvēlei: pabeigtie mērķi, piekļuves kartes, medaļas, saglabāšanas laiks. */
export function summarizeSave(d) {
  if (!validSave(d)) return null;
  const quests = Array.isArray(d.quests.completed) ? d.quests.completed.length : 0;
  const minis = Array.isArray(d.miniquests?.completed) ? d.miniquests.completed.length : 0;
  const cards = Object.values(d.access?.cards || {}).filter(Boolean).length;
  const medals = Object.values(d.races?.best || {}).filter((p) => Number.isInteger(p) && p >= 1 && p <= MEDAL_MAX).length;
  return {
    objectives: quests + minis,
    quests, miniquests: minis, cards, medals,
    active: d.quests.active?.id || null,
    savedAt: d.savedAt || null,
  };
}

/** Vai saglabājumā ir kas tāds, ko būtu žēl zaudēt (ne tikai spēlētāja vieta). */
export function hasProgress(d) {
  const s = summarizeSave(d);
  return !!s && (s.objectives > 0 || s.cards > 0 || s.medals > 0 || !!s.active);
}

/** Jaunākais no diviem tā paša konta saglabājumiem (mākonis pret lokālo kopiju). */
export function newerSave(a, b) {
  if (!validSave(a)) return validSave(b) ? b : null;
  if (!validSave(b)) return a;
  return Date.parse(b.savedAt || 0) > Date.parse(a.savedAt || 0) ? b : a;
}

function sameProgress(a, b) {
  const x = summarizeSave(a);
  const y = summarizeSave(b);
  return !!x && !!y && JSON.stringify(a.quests) === JSON.stringify(b.quests) && JSON.stringify(a.access?.cards || {}) === JSON.stringify(b.access?.cards || {})
    && JSON.stringify(a.races?.best || {}) === JSON.stringify(b.races?.best || {}) && JSON.stringify(a.miniquests?.completed || []) === JSON.stringify(b.miniquests?.completed || []);
}

/**
 * Ko darīt, kad viesis pierakstās ar kontu.
 * @param guest   viesa saglabājums šajā pārlūkā (vai null)
 * @param account konta saglabājums (jaunākais no mākoņa / lokālās kopijas) vai null
 * @param linked  { uid, savedAt } – viesa saglabājums, kas jau sasaistīts ar kontu (LINK_KEY)
 * @returns 'fresh' (jauna spēle kontā) | 'useAccount' | 'offerCarry' (piedāvāt pārnest viesa progresu)
 *          | 'choose' (abi pastāv – spēlētājs izvēlas, ar kuru turpināt; neko neaizvieto pirms izvēles)
 */
export function decideSignIn({ guest, account, uid = null, linked = null }) {
  const g = hasProgress(guest) ? guest : null;
  const alreadyLinked = g && linked && linked.uid === uid && linked.savedAt === g.savedAt;
  if (!validSave(account)) return g && !alreadyLinked ? 'offerCarry' : 'fresh';
  if (!g || alreadyLinked || sameProgress(g, account)) return 'useAccount';
  return 'choose';
}
