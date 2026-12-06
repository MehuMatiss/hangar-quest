// Spēles progresa saglabāšana (localStorage). Glabā: kvestu stāvokli (aktīvais kvests un solis, pabeigtie,
// karodziņi), inventāru, apģērbu, piekļuves progresu (apmācība, kartes), defektus uz lidmašīnām,
// pārvietojamo objektu pozas un spēlētāja vietu.
// Ja plānojuma versija mainījusies, progress paliek, bet pozas tiek atmestas.
// Bez Three.js – lieto arī testi (storage = jebkas ar getItem/setItem/removeItem).

export const SAVE_KEY = 'h04.save.v1';
export const SAVE_FORMAT = 2;

export function makeSave({ layoutVersion, quests, inventory, outfit = 'casual', access, defects = [], movables, player, miniquests = null, races = null }) {
  return {
    format: SAVE_FORMAT,
    savedAt: new Date().toISOString(),
    layoutVersion,
    quests: JSON.parse(JSON.stringify(quests)),
    inventory: { ...inventory },
    outfit,
    access: JSON.parse(JSON.stringify(access)),
    defects: JSON.parse(JSON.stringify(defects)),
    movables: movables || {},
    player: player ? { x: +player.x.toFixed(2), z: +player.z.toFixed(2), feet: +player.feet.toFixed(2), yaw: +player.yaw.toFixed(3) } : null,
    miniquests: miniquests ? JSON.parse(JSON.stringify(miniquests)) : { completed: [] }, // v24: pabeigtie minikvesti
    races: races ? JSON.parse(JSON.stringify(races)) : { best: {} }, // v27: labākā vieta katrās sacīkstēs (medaļa)
  };
}

export function writeSave(storage, data) {
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

/** Nolasa saglabājumu; ja plānojums cits – bez pozām. Bojāts vai cita formāta saglabājums → null. */
export function readSave(storage, layoutVersion) {
  let raw;
  try {
    raw = storage.getItem(SAVE_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!data || data.format !== SAVE_FORMAT || !data.quests) return null;
  if (data.layoutVersion !== layoutVersion) {
    data.movables = {};
    data.player = null;
    data.layoutChanged = true;
  }
  data.access = data.access || { training: {}, cards: {} };
  data.access.training = data.access.training || {};
  data.access.cards = data.access.cards || {};
  data.inventory = data.inventory || {};
  data.defects = Array.isArray(data.defects) ? data.defects : [];
  data.outfit = data.outfit || 'casual';
  return data;
}

export function clearSave(storage) {
  try {
    storage.removeItem(SAVE_KEY);
  } catch { /* */ }
}
