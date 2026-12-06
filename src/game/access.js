// Durvju piekļuves prasības (konfigurācija: layout.accessRules, durvis ar { access: '<noteikums>' }).
// Trīs stāvokļi katram noteikumam:
//   'locked'   – nav apmācības: pie durvīm var tikai pieklauvēt (neviens neatver);
//   'training' – apmācības laikā treneris (piem., Tony) ielaiž, kad pieklauvē;
//   'card'     – saņemta piekļuves karte: durvis atver pats.
// No iekšpuses (areas) iziet var vienmēr. Progress glabājas spēles saglabājumā (save.js).
// Bez Three.js – lieto arī testi.

export function emptyAccessProgress() {
  return { training: {}, cards: {} };
}

export class AccessSystem {
  constructor(layout, progress = emptyAccessProgress()) {
    this.layout = layout;
    this.rules = layout.accessRules || {};
    this.progress = progress;
    this.listeners = new Set();
  }

  onChange(fn) {
    this.listeners.add(fn);
  }

  emit() {
    for (const fn of this.listeners) fn(this.progress);
  }

  state(ruleId) {
    const rule = this.rules[ruleId];
    if (!rule) return 'card';
    if (this.progress.cards[rule.card]) return 'card';
    if (this.progress.training[ruleId] === 'active') return 'training';
    return 'locked';
  }

  hasCard(card) {
    return !!this.progress.cards[card];
  }

  /** Vai punkts ir noteikuma aizsargātajā zonā (iekšpusē). */
  inside(ruleId, x, z, feet) {
    const rule = this.rules[ruleId];
    const Y = this.layout.levels.y;
    for (const a of rule?.areas || []) {
      const r = this.layout.rooms.find((q) => q.level === a.level && q.id === a.room);
      if (!r || Math.abs(feet - Y[a.level]) > 1) continue;
      if (x > r.x[0] && x < r.x[1] && z > r.z[0] && z < r.z[1]) return true;
    }
    return false;
  }

  /**
   * Ko spēlētājs var darīt pie durvīm. Atgriež { action, promptKey }:
   *   action: 'exit' | 'card' | 'trainer' | 'knock'
   */
  doorAction(ruleId, playerInside) {
    if (playerInside) return { action: 'exit', promptKey: 'interact.door.exit' };
    const st = this.state(ruleId);
    if (st === 'card') return { action: 'card', promptKey: 'interact.door.card' };
    if (st === 'training') return { action: 'trainer', promptKey: 'interact.door.knockTrainer' };
    return { action: 'knock', promptKey: 'interact.door.knock' };
  }

  /** Vai pēc šīs darbības durvis atveras. */
  opens(action) {
    return action === 'exit' || action === 'card' || action === 'trainer';
  }

  startTraining(ruleId) {
    if (this.state(ruleId) !== 'locked') return false;
    this.progress.training[ruleId] = 'active';
    this.emit();
    return true;
  }

  /** Apmācības noslēgums: piekļuves karte. */
  completeTraining(ruleId) {
    const rule = this.rules[ruleId];
    if (!rule || this.progress.training[ruleId] !== 'active') return false;
    this.progress.training[ruleId] = 'done';
    this.progress.cards[rule.card] = true;
    this.emit();
    return true;
  }

  /** Noteikumi, kuros treneris ir dotais tēls. */
  rulesForTrainer(npcId) {
    return Object.entries(this.rules).filter(([, r]) => r.trainer === npcId).map(([id]) => id);
  }
}
