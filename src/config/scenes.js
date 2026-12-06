// v25: divas īsas fona ainas 2. stāvā (bez Three.js – lieto src/game/office13.js, src/game/sceneLogic.js un testi).
//
// 1) Office 13 – „aizdomīgais birojs” (telpa 13, līmenis 1: x 41,4…49, z −19,9…−13,3; durvis S 45,2 – vienmēr aizvērtas).
//    Pie galda divi darbinieki steigā šķiro mapes, trešais met aploksnes kastē „DEFINITELY NOT PAPERWORK”.
//    Kad spēlētājs no gaiteņa K (dienvidos) apstājas pie loga un skatās iekšā, viens darbinieks pārtrauc darbu, pagriežas
//    pret spēlētāju, pēc pauzes pasaka repliku un ar slēdzi pie durvīm nolaiž visas žalūzijas.
//    v28: atkārtojams – kad spēlētājs awaySeconds nav skatījies logā (aizgriezies / aizgājis), žalūzijas atkal atveras un
//    aina turpinās; atgriežoties un ieskatoties vēlreiz, viss atkārtojas. Durvis visu laiku aizvērtas.
// 2) Recepcija L1 (FD-L1, 2. stāvs) – recepcioniste Kim, dzirdama tuvumā, pamīšus Friends atsauces un angāra joki.

const FEET = 4.5;

export const OFFICE13 = {
  level: 1,
  feet: FEET,
  room: { x: [41.4, 49], z: [-19.9, -13.3] },
  /** Gaitenis K telpas 13 priekšā – no kurienes spēlētājs skatās logā (z > −13,3). */
  corridor: { x: [41.0, 49.4], z: [-13.3, -9.95] },
  /** Žalūzijas: s – loga centrs gar sienu (x), wall – sienas ass z, inward – virziens telpā (+1 / −1). */
  blinds: [
    { id: 'S1', x: 43.0, wall: -13.3, inward: -1, w: 1.8, h: 1.7, sill: 0.6, corridor: true },
    { id: 'S2', x: 47.4, wall: -13.3, inward: -1, w: 1.8, h: 1.7, sill: 0.6, corridor: true },
    { id: 'N', x: 45.2, wall: -19.9, inward: 1, w: 1.8, h: 1.4, sill: 0.9, corridor: false },
  ],
  wallThickness: 0.2,
  /** Žalūzija pārklāj ailu ar rezervi (m) uz sāniem un augšā/apakšā; atvērta – sarullēta paka augšā (m). */
  blindOverlap: { side: 0.12, top: 0.1, bottom: 0.08 },
  blindOpenHeight: 0.16,
  blindSeconds: 1.6,
  /** Trigeris: skatās logā (leņķis starp kameras virzienu un loga centru), kamera vērsta uz ziemeļiem (telpas pusē),
   *  spēlētājs gaitenī tuvu logam; jāskatās dwell sekundes pēc kārtas. */
  trigger: { maxDist: 4.2, maxAngleDeg: 18, minNorth: 0.6, dwell: 0.8, maxSpeed: 1.3 },
  /** v28: cik sekundes pēc kārtas spēlētājam jāneskatās logā, lai žalūzijas atkal atvērtu. */
  awaySeconds: 2.5,
  /** v28: pēc atvēršanas – pauze pie slēdža, pirms iet atpakaļ pie galda (s). */
  reopenPause: 0.6,
  // galds pretī logam S1, kaste un aploksnes – pretī logam S2 (no gaiteņa redzams, ka kaut kas notiek)
  table: { x: 43.2, z: -16.3, w: 1.8, d: 0.85, h: 0.76 },
  box: { x: 47.85, z: -16.2, w: 0.55, d: 0.45, h: 0.42, label: 'DEFINITELY NOT PAPERWORK' },
  switchAt: { x: 46.3, y: 1.2 },
  sorters: [
    { id: 'sorter1', x: 42.65, z: -17.1 },
    { id: 'lead', x: 43.75, z: -17.1 },
  ],
  envelope: { id: 'envelope', x: 47.05, z: -16.45 },
  /** Vadītāja ceļš līdz slēdzim (no galda ziemeļu puses, apkārt galda austrumu galam) un pauzes, s. */
  leadPath: [[44.55, -17.1], [44.55, -14.6], [46.3, -13.9]],
  walkSpeed: 1.6,
  turnSeconds: 0.5,
  stareSeconds: 1.3,
  pressSeconds: 0.6,
  afterSeconds: 1.2,
  lineKey: 'scene.office13.line',
  /** v28: 1., 2., 3.+ reize */
  lineKeys: ['scene.office13.line', 'scene.office13.line2', 'scene.office13.line3'],
  nameKey: 'scene.office13.who',
  lineSeconds: 4.2,
  /** Ainu zīmē / animē tikai, ja spēlētājs tuvāk par to (m) un tajā pašā stāvā. */
  viewDist: 24,
};

export const RECEPTION = {
  desk: 'FD-L1',
  npcId: 'FRONT-DESK',
  level: 1,
  hearRadius: 9,
  firstDelay: 1.5,
  /** Pauze starp replikām (s, pēc replikas parādīšanas ilguma). */
  pauseSeconds: [6, 10],
  lineSeconds: { base: 2.0, perChar: 0.055, min: 3.0, max: 6.5 },
  /** Replikas mijas: Friends atsauce → angāra joks → Friends … (atslēgas – valodu failos). */
  friends: ['scene.reception.f1', 'scene.reception.f2', 'scene.reception.f3', 'scene.reception.f4', 'scene.reception.f5', 'scene.reception.f6'],
  hangar: ['scene.reception.h1', 'scene.reception.h2', 'scene.reception.h3', 'scene.reception.h4', 'scene.reception.h5', 'scene.reception.h6'],
};
