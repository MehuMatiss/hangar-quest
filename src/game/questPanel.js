// v20: kvestu panelis („Quests”). Saraksts no esošā kvestu stāvokļa (QuestRunner: active, completed) un kvestu datiem
// (src/config/quests.js): ievadkvesti secībā, tad pieejamie darbi. Katram – nosaukums, statuss, izpildītie mērķi no
// kopējā skaita un mērķu saraksts, kurā aktīvais mērķis ir izcelts (▶, „Pašreizējais mērķis”). Pabeigtie kvesti paliek
// sarakstā. Teksti – valodu failos (ui.quests.*, quest.<id>.title, quest.<id>.<solis>.text).
// questEntries() – bez DOM (lieto testi); QuestPanel – logs (role="dialog"), atver / aizver Q vai poga „Quests”.
// v24: cilnes „Quests” un „Miniquests”. Minikvestu sarakstā katram ierakstam – TIKAI nosaukums un uzdevuma devējs
// (bez statusa, mērķiem, skaitītājiem un stāsta); minikvesta mērķi redzami spēles mērķu panelī (HUD).
// v27: cilne „Races” – sacīkstes: nosaukums, devējs un labākā iegūtā medaļa blakus nosaukumam.

import { MEDAL_ICON } from '../config/race.js';

/**
 * @returns [{ id, status: 'completed' | 'active' | 'available' | 'upcoming', done, total, activeIndex,
 *             steps: [{ id, key, state: 'done' | 'active' | 'todo' }] }]
 */
export function questEntries(runner, { quests, chain = [], jobs = [] }) {
  const ids = [...chain, ...jobs.filter((j) => j.available).map((j) => j.id)].filter((id, i, a) => quests[id] && a.indexOf(id) === i);
  const firstOpenIntro = chain.find((q) => !runner.completed.includes(q));
  return ids.map((id) => {
    const steps = quests[id].steps;
    const total = steps.length;
    const completed = runner.completed.includes(id);
    const active = runner.active?.id === id;
    const index = completed ? total : active ? runner.active.index : 0;
    let status = completed ? 'completed' : active ? 'active' : 'available';
    if (!completed && !active && chain.includes(id) && id !== firstOpenIntro) status = 'upcoming';
    if (!completed && !active && !chain.includes(id) && !runner.introsDone?.()) status = 'upcoming';
    return {
      id, status, done: index, total, activeIndex: active ? index : -1,
      steps: steps.map((s, i) => ({ id: s.id, key: `quest.${id}.${s.id}.text`, state: i < index ? 'done' : active && i === index ? 'active' : 'todo' })),
    };
  });
}

const TABS = ['quests', 'miniquests', 'races'];
const STATUS_ORDER = { active: 0, available: 1, upcoming: 2, completed: 3 };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export class QuestPanel {
  /**
   * @param el   konteiners (#questPanel)
   * @param o.t  tulkošana; o.entries () => questEntries(...); o.onOpen / o.onClose – spēles vadības atdošana
   */
  constructor(el, { t, entries, miniquests = () => [], races = () => [], onOpen = () => {}, onClose = () => {} }) {
    this.el = el;
    this.t = t;
    this.entries = entries;
    this.miniquests = miniquests;
    this.races = races;
    this.tab = 'quests';
    this.onOpen = onOpen;
    this.onClose = onClose;
    this.open = false;
    this.sig = '';
    el.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (ev.target.closest('[data-close]')) this.close();
      const tb = ev.target.closest('[data-tab]');
      if (tb) this.setTab(tb.dataset.tab, true);
    });
    el.addEventListener('keydown', (ev) => {
      // cilnes ar bultiņām (pa kreisi / pa labi)
      if ((ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') && ev.target.closest('[data-tab]')) {
        ev.preventDefault();
        const order = TABS;
        const i = order.indexOf(this.tab);
        this.setTab(order[(i + (ev.key === 'ArrowRight' ? 1 : order.length - 1)) % order.length], true);
        return;
      }
      // fokusa slazds dialogā (Tab paliek panelī)
      if (ev.key !== 'Tab') return;
      const f = [...el.querySelectorAll('button, [tabindex="0"]')];
      if (!f.length) return;
      const i = f.indexOf(document.activeElement);
      if (ev.shiftKey && i <= 0) { ev.preventDefault(); f[f.length - 1].focus(); }
      else if (!ev.shiftKey && i === f.length - 1) { ev.preventDefault(); f[0].focus(); }
    });
  }

  isOpen() {
    return this.open;
  }

  toggle() {
    if (this.open) this.close();
    else this.show();
  }

  show() {
    if (this.open) return;
    this.open = true;
    this.prevFocus = document.activeElement;
    this.render(true);
    this.el.classList.remove('hidden');
    this.onOpen();
    this.el.querySelector('[data-close]')?.focus();
  }

  close() {
    if (!this.open) return;
    this.open = false;
    this.el.classList.add('hidden');
    this.onClose();
    if (this.prevFocus && this.prevFocus !== document.body) this.prevFocus.blur?.();
  }

  /** v24: cilne 'quests' | 'miniquests'; v27: 'races'. */
  setTab(name, focus = false) {
    if (!TABS.includes(name)) return this.tab;
    this.tab = name;
    if (this.open) {
      this.render(true);
      if (focus) this.el.querySelector(`[data-tab="${name}"]`)?.focus();
    }
    return this.tab;
  }

  /** Pārzīmē (ja atvērts un kaut kas mainījies – kvesta solis, valoda). */
  refresh(force = false) {
    if (this.open) this.render(force);
  }

  render(force = false) {
    const t = this.t;
    const list = this.entries().slice().sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status]);
    const minis = this.miniquests();
    const races = this.races();
    const sig = JSON.stringify(list) + JSON.stringify(minis) + JSON.stringify(races) + this.tab + t('meta.name');
    if (!force && sig === this.sig) return;
    this.sig = sig;
    const items = list.map((q) => {
      const pct = q.total ? Math.round((q.done / q.total) * 100) : 0;
      const title = esc(t(`quest.${q.id}.title`));
      const status = esc(t(`ui.quests.status.${q.status}`));
      const steps = q.steps.map((s) => {
        const mark = s.state === 'done' ? '✔' : s.state === 'active' ? '▶' : '○';
        const cur = s.state === 'active' ? ` <span class="qp-current">${esc(t('ui.quests.current'))}</span>` : '';
        return `<li class="qp-step ${s.state}"${s.state === 'active' ? ' aria-current="step"' : ''}><span class="qp-mark" aria-hidden="true">${mark}</span> <span class="qp-text">${esc(t(s.key))}</span>${cur}<span class="sr-only"> – ${esc(t(`ui.quests.step.${s.state}`))}</span></li>`;
      }).join('');
      const progress = esc(t('ui.quests.progress', { done: q.done, total: q.total }));
      return `<li class="qp-quest ${q.status}" data-quest="${esc(q.id)}">
        <div class="qp-head"><h3 class="qp-title">${title}</h3><span class="qp-status ${q.status}">${status}</span></div>
        <div class="qp-progress"><div class="qp-bar" role="progressbar" aria-label="${title}" aria-valuemin="0" aria-valuemax="${q.total}" aria-valuenow="${q.done}" aria-valuetext="${progress}"><div style="width:${pct}%"></div></div><span class="qp-count">${progress}</span></div>
        <ol class="qp-steps">${steps}</ol>
      </li>`;
    }).join('');
    const counts = list.filter((q) => q.status === 'completed').length;
    // v24: minikvesti – tikai nosaukums un devējs
    const miniItems = minis.map((m) => `<li class="qp-mini" data-miniquest="${esc(m.id)}"><h3 class="qp-title">${esc(t(m.titleKey))}</h3><p class="qp-giver"><span class="sr-only">${esc(t('ui.quests.giver'))}: </span><span aria-hidden="true">👤 </span>${esc(t(m.giverKey))}</p></li>`).join('');
    const tab = (id, key) => `<button type="button" role="tab" class="qp-tab${this.tab === id ? ' on' : ''}" id="qp-tab-${id}" data-tab="${id}" aria-selected="${this.tab === id}" aria-controls="qp-pane" tabindex="${this.tab === id ? 0 : -1}">${esc(t(key))}</button>`;
    // v27: sacīkstes – nosaukums, labākā medaļa blakus nosaukumam, devējs
    const raceItems = races.map((r) => {
      const medal = r.medal ? `<span class="qp-medal ${r.medal}" title="${esc(t(`ui.race.best.${r.medal}`))}"><span aria-hidden="true">${MEDAL_ICON[r.medal]}</span> ${esc(t(`ui.race.best.${r.medal}`))}</span>` : `<span class="qp-medal none">${esc(t('ui.race.best.none'))}</span>`;
      return `<li class="qp-mini qp-race" data-race="${esc(r.id)}"><div class="qp-head"><h3 class="qp-title">${esc(t(r.titleKey))}</h3>${medal}</div><p class="qp-giver"><span class="sr-only">${esc(t('ui.quests.giver'))}: </span><span aria-hidden="true">👤 </span>${esc(t(r.giverKey))}</p></li>`;
    }).join('');
    const pane = this.tab === 'races'
      ? (races.length ? `<ul class="qp-list qp-races">${raceItems}</ul>` : `<p>${esc(t('ui.quests.raceNone'))}</p>`)
      : this.tab === 'miniquests'
      ? (minis.length ? `<ul class="qp-list qp-minis">${miniItems}</ul>` : `<p>${esc(t('ui.quests.miniNone'))}</p>`)
      : `<p class="qp-summary">${esc(t('ui.quests.summary', { done: counts, total: list.length }))}</p>
      ${list.length ? `<ul class="qp-list">${items}</ul>` : `<p>${esc(t('ui.quests.none'))}</p>`}`;
    this.el.innerHTML = `<div class="qp-card">
      <div class="qp-top"><h2 id="questPanelTitle">${esc(t('ui.quests.title'))}</h2>
        <button type="button" class="qp-close" data-close aria-label="${esc(t('ui.quests.close'))}">✕ ${esc(t('ui.quests.close'))}</button></div>
      <div class="qp-tabs" role="tablist" aria-label="${esc(t('ui.quests.title'))}">${tab('quests', 'ui.quests.tab.quests')}${tab('miniquests', 'ui.quests.tab.miniquests')}${tab('races', 'ui.quests.tab.races')}</div>
      <div id="qp-pane" role="tabpanel" aria-labelledby="qp-tab-${this.tab}">${pane}</div>
      <p class="qp-hint">${esc(t('ui.quests.hint'))}</p>
    </div>`;
  }
}
