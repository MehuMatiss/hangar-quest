// Valodas: visi spēles teksti glabājas locales/<kods>.json ar vienādām atslēgām.
// Jaunu valodu pievieno ar jaunu failu locales/<kods>.json un tā kodu locales/index.json sarakstā.
// Šī moduļa kodols (createI18n, format, questKey) darbojas arī Node vidē – to lieto testi.

export const STORAGE_KEY = 'h04.lang';

/** Aizvieto {nosaukums} ar params vērtībām. */
export function format(str, params) {
  if (!params) return str;
  return str.replace(/\{(\w+)\}/g, (m, k) => (params[k] !== undefined ? String(params[k]) : m));
}

/**
 * Kvestu atslēgu vienošanās (lieto visiem kvestiem):
 *   quest.<kvests>.title                – nosaukums
 *   quest.<kvests>.<solis>.text         – soļa apraksts kvestu sarakstā
 *   quest.<kvests>.<solis>.prompt       – uzvedne pie mērķa (mijiedarbība)
 *   quest.<kvests>.<solis>.done         – ziņa pēc soļa izpildes
 *   quest.<kvests>.complete             – ziņa pēc kvesta pabeigšanas
 */
export function questKey(questId, stepId, field) {
  return stepId ? `quest.${questId}.${stepId}.${field}` : `quest.${questId}.${field}`;
}

/** Telpas nosaukuma atslēga (plānojuma telpas id + līmenis). */
export function roomKey(level, id) {
  return `world.room.${level}.${id}`;
}

/**
 * @param locales  { lv: {...}, en: {...} }
 * @param def      noklusējuma (bāzes) valoda – trūkstošās atslēgas ņem no tās
 */
export function createI18n(locales, def, initial = def) {
  const listeners = new Set();
  let lang = locales[initial] ? initial : def;
  const api = {
    get language() { return lang; },
    languages: () => Object.keys(locales).map((code) => ({ code, name: locales[code]['meta.name'] || code })),
    has: (key, code = lang) => key in (locales[code] || {}) || key in locales[def],
    t(key, params) {
      const s = locales[lang]?.[key] ?? locales[def]?.[key];
      if (s === undefined) {
        if (!api.missing.has(key)) {
          api.missing.add(key);
          if (typeof console !== 'undefined') console.warn(`[i18n] trūkst atslēgas: ${key}`);
        }
        return key;
      }
      return format(s, params);
    },
    setLanguage(code) {
      if (!locales[code] || code === lang) return false;
      lang = code;
      for (const fn of listeners) fn(lang);
      return true;
    },
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    missing: new Set(),
  };
  return api;
}

function readStored() {
  try { return localStorage.getItem(STORAGE_KEY); } catch { return null; }
}

function writeStored(code) {
  try { localStorage.setItem(STORAGE_KEY, code); } catch { /* privātais režīms */ }
}

/** Pārlūkā: ielādē locales/index.json un visus valodu failus, atjauno saglabāto izvēli. */
export async function loadI18n(base = new URL('locales/', document.baseURI)) {
  const index = await (await fetch(new URL('index.json', base))).json();
  const entries = await Promise.all(index.languages.map(async (code) => {
    const res = await fetch(new URL(`${code}.json`, base));
    if (!res.ok) throw new Error(`Valodas fails ${code}.json nav atrasts (${res.status})`);
    return [code, await res.json()];
  }));
  const locales = Object.fromEntries(entries);
  const i18n = createI18n(locales, index.default, readStored() || index.default);
  i18n.onChange(writeStored);
  return i18n;
}

/**
 * Pārtulko HTML elementus ar atribūtiem:
 *   data-i18n="atslēga"        → textContent
 *   data-i18n-html="atslēga"   → innerHTML (tikai mūsu pašu valodu failu teksti ar <kbd>/<b>)
 *   data-i18n-title="atslēga"  → title
 */
export function applyDom(i18n, root = document) {
  for (const el of root.querySelectorAll('[data-i18n]')) el.textContent = i18n.t(el.dataset.i18n);
  for (const el of root.querySelectorAll('[data-i18n-html]')) el.innerHTML = i18n.t(el.dataset.i18nHtml);
  for (const el of root.querySelectorAll('[data-i18n-title]')) el.title = i18n.t(el.dataset.i18nTitle);
  if (root === document) {
    document.documentElement.lang = i18n.t('meta.htmlLang');
    document.title = i18n.t('ui.title');
  }
}
