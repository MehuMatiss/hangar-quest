// Dialoga logs: tēla rindas un spēlētāja atbilžu izvēle (1–9 vai klikšķis; E / Space / Enter – tālāk).
// Dialogu dati – src/config/quests.js (DIALOGS); teksti – valodu failos.
// v19: dialogs nebloķē kustību – spēlei paliek WASD, Shift, C un pele (key() atgriež false neapstrādātiem taustiņiem).
// Ja spēlētājs aiziet ārpus sarunas attāluma, main.js izsauc abort(): logs aizveras BEZ onEnd (kvesta solis
// netiek pabeigts), un nepabeigtā saruna (DIALOGS id) turpinās no tās pašas vietas, kad to atver vēlreiz.

export class DialogBox {
  constructor(el, { t, nameOf, dialogs, onLine = null }) {
    this.el = el;
    this.t = t;
    this.nameOf = nameOf;
    this.dialogs = dialogs;
    this.onLine = onLine; // (npcId, key) – piem., runas burbulis virs galvas
    this.cur = null;
    this.suspended = new Map(); // v19: pārtrauktās sarunas (DIALOGS id → stāvoklis), atsāk ar open(id)
    el.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const b = ev.target.closest('[data-choice]');
      if (b) this.choose(+b.dataset.choice);
      else this.advance();
    });
  }

  isOpen() {
    return !!this.cur;
  }

  /**
   * Atver dialogu (id no DIALOGS vai objekts). onEnd – kad saruna beigusies.
   * opts.anchor – kur saruna notiek ({ room: {level, room} } vai { x, z, level }); bez tā – runātāja (def.npc) vieta.
   * opts.onAbort – izsauc, ja saruna pārtraukta, aizejot (abort).
   */
  open(id, onEnd = null, opts = {}) {
    const def = typeof id === 'string' ? this.dialogs[id] : id;
    if (!def) {
      onEnd?.();
      return;
    }
    const held = typeof id === 'string' ? this.suspended.get(id) : null;
    if (held) {
      // v19: nepabeigtā saruna turpinās – pēdējā rinda (vai izvēles) atkal redzama
      this.suspended.delete(id);
      this.cur = { ...held, onEnd, anchor: opts.anchor ?? null, onAbort: opts.onAbort ?? null, resumed: true };
      if (this.cur.line) this.cur.queue.unshift(this.cur.line);
      else this.cur.choosing = false;
    } else {
      this.cur = { def, id, onEnd, anchor: opts.anchor ?? null, onAbort: opts.onAbort ?? null, queue: def.lines.map((key) => ({ who: def.npc, key })), asked: new Set(), choosing: false };
    }
    this.el.classList.remove('hidden');
    this.advance();
  }

  /** Sarunas vieta: opts.anchor vai runātājs (main.js pārbauda attālumu). */
  anchor() {
    const c = this.cur;
    return c ? c.anchor || { npc: c.def.npc } : null;
  }

  /**
   * v19: spēlētājs aizgāja – logs aizveras, bet saruna NAV pabeigta: onEnd un izvēles darbība (after) netiek izsauktas.
   * DIALOGS sarunu (id – teksts) var atsākt no tās pašas vietas ar open(id). Atgriež true, ja kaut kas tika aizvērts.
   */
  abort() {
    const c = this.cur;
    if (!c) return false;
    this.cur = null;
    this.el.classList.add('hidden');
    if (typeof c.id === 'string') {
      const { onEnd, onAbort, anchor, ...rest } = c;
      this.suspended.set(c.id, rest);
    }
    c.onAbort?.();
    return true;
  }

  /** Vai šai sarunai ir nepabeigts turpinājums. */
  isSuspended(id) {
    return this.suspended.has(id);
  }

  close() {
    const c = this.cur;
    if (c && typeof c.id === 'string') this.suspended.delete(c.id);
    this.cur = null;
    this.el.classList.add('hidden');
    c?.onEnd?.();
    c?.after?.();
  }

  /** Nākamā rinda vai izvēles. */
  advance() {
    const c = this.cur;
    if (!c || c.choosing) return;
    const line = c.queue.shift();
    if (line) {
      c.line = line;
      if (line.who !== 'you') this.onLine?.(line.who, line.key);
      this.render();
      return;
    }
    if (c.ending || !c.def.choices?.length) {
      this.close();
      return;
    }
    c.choosing = true;
    c.line = null;
    this.render();
  }

  options() {
    const c = this.cur;
    return (c?.def.choices || []).map((ch, i) => ({ ...ch, i })).filter((ch) => !c.asked.has(ch.i));
  }

  choose(n) {
    const c = this.cur;
    if (!c || !c.choosing) return;
    const ch = this.options()[n - 1];
    if (!ch) return;
    c.choosing = false;
    c.asked.add(ch.i);
    if (!ch.silent) c.queue.push({ who: 'you', key: ch.say });
    // v22: now – darbība uzreiz pēc izvēles (piem., mehāniķis sauc brigādi, kamēr vēl runā); var atgriezt atbildes rindas
    const now = ch.now?.();
    c.queue.push(...((Array.isArray(now) ? now : ch.reply) || []).map((key) => ({ who: c.def.npc, key })));
    if (ch.fn) c.after = ch.fn; // izvēles darbība (piem., darba izvēle no saraksta)
    if (ch.end || ch.fn || this.options().length === 0) c.ending = true;
    this.advance();
  }

  /**
   * Taustiņi, kamēr dialogs atvērts. true – taustiņš apstrādāts (spēlei netiek nodots). v19: tikai 1–9 (izvēles),
   * E / Space / Enter (tālāk); pārējie (WASD, Shift, C, bultiņas…) paliek spēlei – kustība sarunas laikā.
   */
  key(code) {
    if (!this.cur) return false;
    const m = /^(Digit|Numpad)([1-9])$/.exec(code);
    if (m && this.cur.choosing) {
      this.choose(+m[2]);
      return true;
    }
    if (code === 'KeyE' || code === 'Space' || code === 'Enter') {
      this.advance();
      return true;
    }
    return false;
  }

  render() {
    const c = this.cur;
    if (!c) return;
    const esc = (s) => String(s).replace(/[&<>"]/g, (q) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[q]);
    if (c.line) {
      const who = c.line.who === 'you' ? this.t('dlg.you') : this.nameOf(c.line.who);
      this.el.innerHTML = `<div class="who">${esc(who)}</div><div class="line">${esc(this.t(c.line.key))}</div><div class="hint">${esc(this.t('dlg.continue'))}</div>`;
    } else {
      const opts = this.options();
      this.el.innerHTML = `<div class="who">${esc(this.nameOf(c.def.npc))}</div>` + opts.map((o, k) => `<button type="button" data-choice="${k + 1}">${k + 1}. ${esc(this.t(o.say))}</button>`).join('');
    }
  }

  /** Testiem / atkļūdošanai. */
  state() {
    const c = this.cur;
    if (!c) return null;
    return { id: c.id, choosing: c.choosing, line: c.line && { who: c.line.who, key: c.line.key, text: this.t(c.line.key) }, options: c.choosing ? this.options().map((o) => o.say) : [] };
  }
}
