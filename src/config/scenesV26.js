// v26: fona ainas un ēdnīcas mijiedarbība (bez Three.js – lieto src/game/scenesV26.js, src/game/sceneLogicV26.js un testi).
// Koordinātas – plānojuma metri (x – austrumi, z – dienvidi), feet – stāva grīdas augstums (2. stāvs 4,5 m).
//
// 1) Finance (18, 2. stāvs) – darbiniece pie veļas auklas kar slapjas banknotes (aukla – layout FIN-LINE, laundry āķis).
// 2) QA (15, 2. stāvs) – otrs QA inspektors ar planšeti; kad spēlētājs ienāk telpā, paceļ galvu un uzdod jautājumu.
// 3) Mechanics room 14 (1. stāvs) – mehāniķi (desk.rusher) laiku pa laikam pieceļas un steigā apskrien apli telpā.
// 4) Ēdnīca C1 (2. stāvs) – šķīvis → ēdiens → pašapkalpošanās kase (bez naudas) → šķīvi noliek atpakaļ.

const L1 = 4.5;

export const FINANCE_LAUNDRY = {
  equipment: 'FIN-LINE',
  level: 1,
  feet: L1,
  /** Auklas augstums virs grīdas (m) un z (pasaulē); x – no layout ierīces (w). */
  lineY: 1.85,
  /** Banknošu vietas uz auklas (x pasaulē) – visas redzamas pa kreiso Finance logu (x 55,8…57,4). */
  slots: [56.3, 56.52, 56.74, 56.96, 57.18, 57.4],
  /** Darbinieces vietas: pie groza (paņem), pie auklas (piesprauž) – z, atkāpjas apbrīnot – z. */
  basket: { x: 56.0, z: -15.75 },
  takeAt: { x: 56.42, z: -15.62 },
  pegZ: -15.42,
  admireZ: -15.92,
  walkSpeed: 1.1,
  /** Fāžu ilgumi (s). */
  seconds: { take: 1.3, peg: 1.5, admire: 2.2 },
  lineKey: 'scene.finance.line',
  nameKey: 'scene.finance.who',
  lineSeconds: 5.0,
  /** Replika – ik pēc everyCycles apbrīnošanām, ne biežāk kā minGap s, tikai ja spēlētājs ir tuvāk par hearRadius. */
  everyCycles: 3,
  minGap: 22,
  hearRadius: 13,
  viewDist: 26,
};

export const QA_TABLET = {
  level: 1,
  feet: L1,
  room: { x: [49, 55.55], z: [-19.9, -13.3] },
  /** Telpas iekšpuse (ar 0,15 m atkāpi no sienām) – „ienāca”, kad pāriet no ārpuses uz iekšpusi. */
  inset: 0.15,
  /** Inspektors stāv telpā pa labi no durvīm (durvis S 52,3), ar planšeti; ķermenis pagriezts uz durvju pusi (faceTo). */
  at: { x: 54.35, z: -15.35 },
  faceTo: { x: 52.6, z: -14.2 },
  /** Pēc jautājuma – vismaz cooldown s līdz nākamajam (iziet un ieiet vēlreiz – nejautā uzreiz). */
  cooldown: 35,
  /** Burbulis redzams, kamēr spēlētājs tuvāk par bubbleDist (var aiziet, jautājums paliek redzams). */
  bubbleDist: 16,
  /** Pauze no ienākšanas līdz jautājumam (paceļ galvu, pagriežas). */
  delay: 0.6,
  lineSeconds: { base: 2.0, perChar: 0.055, min: 4.0, max: 7.0 },
  keys: ['scene.qa.q1', 'scene.qa.q2', 'scene.qa.q3', 'scene.qa.q4'],
  nameKey: 'scene.qa.who',
};

export const MECH_RUSH = {
  level: 0,
  feet: 0,
  room: { x: [71, 84.3], z: [66.2, 74.35] },
  /** Aplis telpas vidū (pulksteņrādītāja virzienā): rietumu mala x 73,6 – 2,6 m no durvīm W (x 71, z 69,7…70,9). */
  loop: [[73.6, 68.7], [78.4, 68.7], [78.4, 71.9], [73.6, 71.9]],
  laps: 1,
  runSpeed: 2.7,
  standSeconds: 0.55,
  sitSeconds: 0.5,
  /** Pirmais skrējiens pēc firstDelay s, nākamais – burstGap s pēc iepriekšējā sākuma; skrējienā 1–2 mehāniķi. */
  firstDelay: 4,
  burstGap: [20, 30],
  maxRunners: 2,
  /** Otrais mehāniķis sāk (un sauc) ne ātrāk kā stagger s pēc pirmā repliku – lai var saprast abas. */
  stagger: 5.2,
  lineSeconds: 4.4,
  /** Skrējienus sāk tikai, ja spēlētājs ir tuvāk par nearDist (tajā pašā stāvā) – lai tos var redzēt. */
  nearDist: 16,
  keys: ['scene.rush.l1', 'scene.rush.l2', 'scene.rush.l3', 'scene.rush.l4'],
  nameKey: 'scene.rush.who',
  /** Durvju zona, kurā skrējēji nekad neiet (pārbauda tests). */
  doorway: { x: [71, 72.6], z: [69.4, 71.2] },
};

export const CANTEEN_MEAL = {
  level: 1,
  feet: L1,
  /** Mijiedarbības punkti ejā gar leti (spēlētāja vieta) un rādiusi. */
  plates: { x: 72.3, z: -11.15, r: 1.25, equipment: 'PLATES-C1' },
  food: { x: 72.4, z: -14.6, r: 1.6, equipment: 'SERVERY-C1' },
  checkout: { x: 72.35, z: -19.2, r: 1.2, equipment: 'SCO-C1' },
  /** Pēc katras darbības – īss bloks, lai dubults E nepārlec pāri nākamajam solim. */
  lock: 0.45,
  beep: { freq: 1568, secs: 0.16, gap: 0.07, count: 2, volume: 0.16 },
};
