// Valodu failu testi: vienādas atslēgas visās valodās, vietturi, kvestu un telpu teksti.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { H04 } from '../src/layout/h04Layout.js';
import { createI18n, format, questKey, roomKey } from '../src/i18n/i18n.js';

const dir = new URL('../locales/', import.meta.url);
const index = JSON.parse(fs.readFileSync(new URL('index.json', dir), 'utf8'));
const locales = Object.fromEntries(index.languages.map((c) => [c, JSON.parse(fs.readFileSync(new URL(`${c}.json`, dir), 'utf8'))]));
const base = locales[index.default];
const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

test('valodu saraksts: noklusējuma valoda ir sarakstā, katram kodam ir fails', () => {
  assert.ok(index.languages.includes(index.default));
  assert.ok(index.languages.length >= 2);
  for (const c of index.languages) assert.ok(locales[c], `${c}.json`);
  // sarakstā neiekļauts valodas fails būtu nepamanīts – brīdina
  const files = fs.readdirSync(dir).filter((f) => /^[a-z]{2,3}(-[A-Z]{2})?\.json$/.test(f)).map((f) => f.replace('.json', ''));
  assert.deepEqual(files.sort(), [...index.languages].sort(), 'locales/index.json languages jāsakrīt ar failiem');
});

test('visām valodām tieši tās pašas atslēgas un vietturi', () => {
  const keys = Object.keys(base).sort();
  for (const [code, loc] of Object.entries(locales)) {
    const k = Object.keys(loc).sort();
    const missing = keys.filter((x) => !(x in loc));
    const extra = k.filter((x) => !(x in base));
    assert.deepEqual({ missing, extra }, { missing: [], extra: [] }, `${code}.json atslēgas`);
    for (const key of keys) {
      assert.equal(typeof loc[key], 'string', `${code}: ${key}`);
      assert.ok(loc[key].trim().length > 0, `${code}: ${key} ir tukšs`);
      assert.deepEqual(placeholders(loc[key]), placeholders(base[key]), `${code}: ${key} vietturi`);
    }
    assert.notEqual(loc['meta.name'], undefined);
  }
});

test('katram kvesta solim ir teksts un uzvedne visās valodās (shēma quest.<kvests>.<solis>.*)', () => {
  const q = H04.quest;
  assert.ok(q.id, 'kvestam vajag id');
  for (const loc of Object.values(locales)) {
    assert.ok(questKey(q.id, null, 'title') in loc);
    assert.ok(questKey(q.id, null, 'complete') in loc);
    for (const s of q.steps) {
      assert.ok(questKey(q.id, s.id, 'text') in loc, `${s.id}.text`);
      assert.ok(questKey(q.id, s.id, 'prompt') in loc, `${s.id}.prompt`);
    }
  }
  // plānojuma datos teksta vairs nav
  for (const s of q.steps) assert.equal(s.text ?? s.prompt ?? q.title, undefined);
});

test('telpu nosaukumi un grīdas uzraksti ir valodu failos', () => {
  for (const r of H04.rooms) {
    assert.equal(r.name, undefined, `telpai ${r.level}/${r.id} nosaukums vēl ir plānojumā`);
    for (const [code, loc] of Object.entries(locales)) assert.ok(roomKey(r.level, r.id) in loc, `${code}: ${roomKey(r.level, r.id)}`);
  }
  for (const m of H04.markings) if (m.labelKey) for (const loc of Object.values(locales)) assert.ok(m.labelKey in loc, m.labelKey);
  assert.ok('world.board.title' in base);
});

test('tulkošana: valodas maiņa, vietturi un rezerves valoda', () => {
  const i = createI18n({ lv: { a: 'Sveiki, {who}!', b: 'tikai lv' }, en: { a: 'Hello, {who}!' } }, 'lv', 'en');
  assert.equal(i.t('a', { who: 'Anna' }), 'Hello, Anna!');
  assert.equal(i.t('b'), 'tikai lv', 'trūkstošo ņem no noklusējuma valodas');
  assert.equal(i.t('nav'), 'nav', 'nezināma atslēga atgriež pašu atslēgu');
  let changed = null;
  i.onChange((c) => { changed = c; });
  assert.equal(i.setLanguage('lv'), true);
  assert.equal(changed, 'lv');
  assert.equal(i.t('a', { who: 'Anna' }), 'Sveiki, Anna!');
  assert.equal(i.setLanguage('xx'), false, 'nezināma valoda netiek iestatīta');
  assert.equal(createI18n({ lv: {} }, 'lv', 'xx').language, 'lv', 'saglabāta, bet vairs neesoša valoda → noklusējums');
  assert.equal(format('{a}/{b}', { a: 1 }), '1/{b}');
});
