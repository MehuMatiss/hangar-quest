// Kvesti un dialogi – datu fails (rediģē šeit). Teksti ir valodu failos:
//   quest.<kvests>.title, quest.<kvests>.<solis>.text (mērķis), .prompt (uzvedne), quest.<kvests>.complete
//   dlg.* – dialogu rindas (sk. DIALOGS zemāk)
// Soļu tipi (src/game/questRunner.js):
//   talk      – runāt ar tēlu (npc), atveras dialogs (dialog); auto: {level, room} – dialogs sākas, ieejot telpā
//   interact  – E pie mērķa (target); hold: sekundes – turēt E; do: darbība pēc soļa
//               safety: 'FE-03' | 'FA-01' – mērķis ir konkrēts ugunsdzēšamais aparāts / aptieciņa (layout.safety)
//   door      – darbība pie durvīm (door, action: 'trainer' | 'card')
//   tour      – tēls (npc) ved pa punktiem (points: {x, z, face, say}); spēlētājam jābūt tuvāk par radius
//   crewPush  – brigāde ieņem 3 stūrus, spēlētājs 4. (grip), stumj platformu līdz zonai (zone)
//   cutscene  – iestudēta epizode (platforma paripo, defekts)
//   inspect   – uzkāpt un apskatīt defektu (flag)
//   escort    – tēls seko spēlētājam līdz vietai
//   npcRepair – tēls apskata defektu un uzliek remonta uzliku
// enter / do – nosauktas darbības main.js (QUEST_ACTIONS).

export const INTRO_CHAIN = ['intro-pete', 'intro-toolstore', 'intro-danny'];
// Darbu saraksts (brīvā secībā, pēc ievadkvestiem): maiņas dēlis zem galerijas vai taustiņš J.
// givers – tēli, kas šo darbu var arī iedot sarunā (v14: Checkrunners abos Bay office).
export const JOBS = [
  { id: 'pump', available: true, givers: ['CR-BAY1', 'CR-BAY2'] },
  { id: 'wheel', available: false }, // vieta nākamajiem kvestiem („drīzumā”)
  { id: 'panel', available: false },
];
export const JOB_BOARD = { x: 69.0, z: 52.45, level: 0, r: 1.8 };

export const QUESTS = {
  'intro-pete': {
    steps: [
      { id: 'meet', type: 'talk', npc: 'pete', dialog: 'pete.welcome' },
      // v19: mērķi no plānojuma objektiem (darba drēbju plaukts CL-34, skapīši LK-24) – pārvietojot objektu, pārvietojas arī mērķis
      { id: 'clothes', type: 'interact', equip: 'CL-34', r: 1.4, do: 'takeClothes' },
      { id: 'change', type: 'interact', equip: 'LK-24', r: 1.4, hold: 2.0, do: 'changeClothes' },
      { id: 'back', type: 'talk', npc: 'pete', dialog: 'pete.back' },
    ],
  },
  'intro-toolstore': {
    steps: [
      { id: 'knock', type: 'door', door: 'toolstore-main', action: 'trainer', enter: 'startToolstoreTraining' },
      {
        id: 'tour', type: 'tour', npc: 'tony', radius: 4.5,
        points: [
          { x: 72.6, z: 47.6, face: 90, say: 'dlg.tony.tour.entrance' },
          { x: 77.6, z: 41.4, face: 0, say: 'dlg.tony.tour.drill' },
          { x: 81.0, z: 41.4, face: 0, say: 'dlg.tony.tour.torque' },
          { x: 82.6, z: 56.2, face: -90, say: 'dlg.tony.tour.toolbox' },
          { x: 82.9, z: 52.0, face: -90, say: 'dlg.tony.tour.defects' },
          { x: 74.2, z: 50.6, face: 90, say: 'dlg.tony.tour.card', do: 'giveCard' },
        ],
      },
      { id: 'exit', type: 'door', door: ['toolstore-main', 'toolstore-11'], action: 'card' },
    ],
  },
  'intro-danny': {
    steps: [
      { id: 'meeting', type: 'talk', npc: 'danny', dialog: 'danny.meeting', auto: { level: 0, room: '31' }, enter: 'setupMeeting' },
      // zona – pretī A R1 durvīm (A321: L1/R1 x 27,74; v11 – deguns 6,94 m tuvāk vārtiem)
      { id: 'push', type: 'crewPush', platform: 'MP-A2', grip: 0, crewGrips: [1, 2, 3], zone: { x: 27.74, z: 20.25, angleDeg: 0, r: 0.3 }, supervisor: { npc: 'danny', x: 23.66, z: 16.0, face: -90 } },
      { id: 'roll', type: 'cutscene', platform: 'MP-A2', defect: { du: 1.2, y: 3.2, kind: 'scratchDent' }, flag: 'dannyDefect' },
      { id: 'inspect', type: 'inspect', flag: 'dannyDefect', radius: 2.2 },
      { id: 'report', type: 'talk', npc: 'danny', dialog: 'danny.report' },
      { id: 'fetchSam', type: 'talk', npc: 'sam', dialog: 'sam.fetch', do: 'samFollow' },
      { id: 'escort', type: 'escort', npc: 'sam', platform: 'MP-A2', radius: 4.0 },
      { id: 'repair', type: 'npcRepair', npc: 'sam', flag: 'dannyDefect', platform: 'MP-A2', seconds: 4 },
      { id: 'finish', type: 'talk', npc: 'danny', dialog: 'danny.done', do: 'crewDismiss' },
    ],
  },
  // Darbs no saraksta: hidrauliskais sūknis (soļu mērķi – layout.quest, teksti quest.pump.*)
  pump: {
    fromLayout: true,
    steps: [
      { id: 'pickup', type: 'interact', layoutStep: 'pickup', do: 'pumpPickup' },
      { id: 'deliver', type: 'interact', layoutStep: 'deliver', do: 'pumpDeliver' },
      { id: 'connect', type: 'interact', layoutStep: 'connect', hold: 2.0, do: 'pumpConnect' },
    ],
  },
};

// Dialogi: lines – tēla rindas (valodu atslēgas); choices – spēlētāja atbildes (say), tēla atbilde (reply);
// end: true – izvēle beidz sarunu. Jau uzdotais jautājums pazūd no saraksta.
export const DIALOGS = {
  'pete.welcome': {
    npc: 'pete',
    lines: ['dlg.pete.welcome1', 'dlg.pete.welcome2'],
    choices: [
      { say: 'dlg.pete.q.fit', reply: ['dlg.pete.a.fit'] },
      { say: 'dlg.pete.q.where', reply: ['dlg.pete.a.where'] },
      { say: 'dlg.pete.q.ok', reply: ['dlg.pete.a.ok'], end: true },
    ],
  },
  'pete.back': {
    npc: 'pete',
    lines: ['dlg.pete.back1'],
    choices: [
      { say: 'dlg.pete.q.looks', reply: ['dlg.pete.a.looks'] },
      { say: 'dlg.pete.q.next', reply: ['dlg.pete.a.next'], end: true },
    ],
  },
  'danny.meeting': {
    npc: 'danny',
    lines: ['dlg.danny.meet1', 'dlg.danny.meet2', 'dlg.danny.meet3'],
    choices: [
      { say: 'dlg.danny.q.why', reply: ['dlg.danny.a.why'] },
      { say: 'dlg.danny.q.ok', reply: ['dlg.danny.a.ok'], end: true },
    ],
  },
  'danny.report': {
    npc: 'danny',
    lines: ['dlg.danny.report1'],
    choices: [
      { say: 'dlg.danny.q.fault', reply: ['dlg.danny.a.fault'] },
      { say: 'dlg.danny.q.sam', reply: ['dlg.danny.a.sam'], end: true },
    ],
  },
  'sam.fetch': {
    npc: 'sam',
    lines: ['dlg.sam.fetch1', 'dlg.sam.fetch2'],
  },
  'danny.done': {
    npc: 'danny',
    lines: ['dlg.danny.done1', 'dlg.danny.done2'],
  },
};
