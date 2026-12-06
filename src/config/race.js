// v27: sacīkstes („Races” cilne kvestu žurnālā). „The Rokla Grand Prix” – 5 braucēji uz rokas paletes ratiem (rokla).
// v29: trase pārveidota par slalomu ap visām trim lidmašīnām un caur trim telpām (0. stāvs, plānojuma metri: x – no vārtiem
// uz austrumiem, z – uz dienvidiem):
//   starts dienvidu joslā → C garām RIETUMU (deguna) pusē → starp C un B uz austrumiem → B garām AUSTRUMU (deguna) pusē →
//   starp B un A uz rietumiem → A garām RIETUMU (deguna) pusē → Sheetmetal workshop (24) pa dienvidu durvīm, rietumu ejā uz
//   ziemeļiem → SMW office (vienīgās durvis 0,9 m: iebrauc ziemeļu joslā, apgriežas ap konusu, izbrauc dienvidu joslā) →
//   24 vidējā eja uz dienvidiem, austrumu durvis uz gaiteni K → K dienvidu aila atpakaļ zālē → Bay 1 storage (26) un
//   Bay 2 storage (30): katrā viena braucamā aila (dienvidu, 4,4 / 4,1 m; ziemeļu durvis 0,9 m – sacīkstēm neder) –
//   iebrauc rietumu joslā, apgriežas ap konusu telpas vidū, izbrauc austrumu joslā → finišs ziemeļu joslā.
// Kontrolpunkti secībā (izlaist nevar) nodrošina slaloma puses un telpu apmeklējumus. Trases līnija (path) un brīvā vieta tās
// posmos (tight) – scripts/race-route.mjs --write (A* ar rokas ratu klīrensu, šaurās vietās mazāku; pārbauda ar braucēja
// rokla OBB visā trasē). Loģika: src/game/raceLogic.js (bez Three.js), aina un vadība: src/game/race.js.

export const RACES = [
  { id: 'roklaGP', giver: 'RACE-MECH' },
];

/** Žurnāla ieraksti: nosaukums, devējs un labākā medaļa (gold | silver | bronze | null). */
export function raceEntries(best = {}, list = RACES) {
  return list.map((r) => ({ id: r.id, titleKey: `race.${r.id}.title`, giverKey: `npc.${r.giver}.name`, medal: medalFor(best[r.id]) }));
}

/** Vieta → medaļa (1 – zelts, 2 – sudrabs, 3 – bronza, citādi null). */
export function medalFor(place) {
  return place === 1 ? 'gold' : place === 2 ? 'silver' : place === 3 ? 'bronze' : null;
}

export const MEDAL_ICON = { gold: '🥇', silver: '🥈', bronze: '🥉' };

export const RACE = {
  id: 'roklaGP',
  jack: 'RJ-RACE', // spēlētāja rokla (layout.movables, raceOnly – paslēpta ārpus sacīkstēm)
  // Mehāniķis Warehouse (21) – „Stock” – ziemeļu daļā pie durvīm uz zāli; velk savu roklu turp un atpakaļ
  mechanic: { id: 'RACE-MECH', x: 30.4, z: 111.55, pullTo: { x: 26.8, z: 111.55 }, talkR: 2.5, speed: 0.55, pause: 2.2 },
  // Kur spēlētājs atgriežas pēc sacīkstēm / iziešanas (brīva vieta noliktavā pie mehāniķa)
  returnSpot: { x: 36.2, z: 111.5, yawDeg: 0 },
  // Starts: 5 joslas dienvidu joslā, visi ar seju uz rietumiem (−x)
  grid: { center: { x: 41.0, z: 103.5 }, x: 41.0, lanes: [101.3, 102.4, 103.5, 104.6, 105.7], playerLane: 2, yawDeg: 90 },
  countdown: 3, // s (3, 2, 1, GO)
  // Kontrolpunkti secībā (r – cik tuvu centram jāpabrauc); pēdējais – finišs. key – HUD uzraksts (ui.race.cp.<key>).
  // Telpu kontrolpunkti ir apgriešanās konusa tālākajā pusē – no ārpuses (caur sienu) tos nevar ieskaitīt.
  checkpoints: [
    { x: 15.0, z: 85.4, r: 3.5, key: 'cWest' }, // C deguna rietumu pusē (C nose x 22,5)
    { x: 52.5, z: 55.2, r: 3.2, key: 'bEast' }, // B deguna austrumu pusē (B nose x 47,4…48,5), pirms servisa zonas žoga x 55
    { x: 16.5, z: 25.0, r: 3.5, key: 'aWest' }, // A deguna rietumu pusē (A nose x 22,5)
    { x: 2.2, z: -9.0, r: 2.0, key: 'shop' }, // Sheetmetal workshop (24) – rietumu eja
    { x: 17.0, z: -15.6, r: 1.5, key: 'smw' }, // SMW office – apgriešanās tālākā puse
    { x: 15.6, z: -10.2, r: 2.0, key: 'corridor' }, // gaitenis K – izbraukšana no 24 pa austrumu durvīm
    { x: 27.2, z: -5.6, r: 1.5, key: 'bay1' }, // Bay 1 storage (26) – apgriešanās tālākā puse
    { x: 42.5, z: -5.6, r: 1.5, key: 'bay2' }, // Bay 2 storage (30) – apgriešanās tālākā puse
    { x: 52.0, z: 4.6, r: 3.5, finish: true, key: 'finish' },
  ],
  // Trases ceļa punkti secībā ([x, z] vai { cp: i } – kontrolpunkts). Starp tiem race-route.mjs meklē A* ceļu.
  route: [
    [41.0, 103.5], [24.0, 103.0], { cp: 0 },
    [15.5, 75.0], [30.0, 68.5], [48.5, 67.5], { cp: 1 },
    [52.0, 47.0], [45.0, 43.6], [24.0, 43.6], { cp: 2 },
    [6.6, 17.0], [5.6, 10.0], [6.0, 4.0], [6.0, 0.6], [5.0, -1.8], [2.3, -4.6], { cp: 3 },
    // 24 → SMW office: ienākšanas josla gar 24 ziemeļu sienu (z −17,5), durvis x 12, z −16
    [2.1, -13.3], [3.2, -17.4], [8.4, -17.5], [9.6, -16.0], [12.0, -16.0], [14.2, -16.0],
    // apgriešanās SMW office (pretēji pulksteņrādītājam plānā: ziemeļu puse → austrumu gals → dienvidu puse)
    [15.2, -17.0], [16.5, -16.9], { cp: 4 }, [16.5, -14.3], [15.2, -14.3], [14.6, -15.4], [14.2, -16.0],
    // izbraukšanas josla (z −16) → 24 vidējā eja starp liekšanas galdu un sola (x 7,7) → austrumu durvis uz K
    [12.0, -16.0], [9.4, -16.0], [7.7, -14.9], [7.7, -12.2], [8.7, -10.8], [11.0, -10.7], [12.0, -10.7], [13.4, -10.6], { cp: 5 },
    [15.8, -7.5], [15.8, -2.0], [16.8, 1.8],
    // Bay 1 storage (26): aila x 24,95…29,35 – iebrauc rietumu joslā (x 25,9), izbrauc austrumu joslā (x 28,4)
    [22.5, 3.0], [25.9, 1.4], [25.9, -0.3], [25.9, -3.6], [26.4, -5.1], { cp: 6 }, [28.0, -5.1], [28.5, -3.6], [28.4, -0.3], [28.6, 1.6],
    // Bay 2 storage (30): aila x 40,45…44,55 – rietumu josla x 41,4, austrumu josla x 43,6
    [34.0, 3.2], [41.4, 1.4], [41.4, -0.3], [41.4, -3.6], [41.9, -5.1], { cp: 7 }, [43.1, -5.1], [43.6, -3.6], [43.6, -0.3], [44.2, 1.8],
    { cp: 8 },
  ],
  // Vienīgās durvis telpā, pa kurām brauc abos virzienos (SMW office 0,9 m): NPC durvju zonā ir „spoki” (nesaduras ar
  // spēlētāju, lai durvīs nav aizsprostojuma) un, ja spēlētājs ir zonā, ienākošais NPC pagaida pirms durvīm. guide – durvju
  // vadotne spēlētāja roklai (raceLogic.doorGuide): nolīmeņotu roklu ievelk pa durvju asi (aila tikai 0,17 m plašāka katrā pusē).
  singleDoors: [{ id: 'SMW', x: 11.6, z: -16.0, r: 2.6, hold: 3.5, guide: { x: 12.0, z: -16.0, axis: [1, 0], len: 2.4, half: 0.6, maxDeg: 25 } }],
  // Slaloma marķējums: konusu rinda starp trasi un lidmašīnu (no deguna uz āru) + bultu zīme uz pareizo pusi.
  slalom: [
    { cp: 0, aircraft: 'C', side: 'W', cones: [[20.2, 81.4], [20.2, 83.4], [20.2, 85.4], [20.2, 87.4], [20.2, 89.4]], sign: { x: 20.2, z: 79.3 } },
    { cp: 1, aircraft: 'B', side: 'E', cones: [[49.6, 51.2], [49.6, 53.2], [49.6, 55.2], [49.6, 57.2], [49.6, 59.2]], sign: { x: 48.0, z: 62.0 } },
    { cp: 2, aircraft: 'A', side: 'W', cones: [[20.6, 29.0], [20.6, 31.0], [20.6, 21.0], [20.6, 19.0], [20.6, 17.0]], sign: { x: 23.0, z: 31.5 } },
  ],
  // Telpu apgriešanās: konuss centrā + konusu līnija starp ieejas un izejas joslu (no durvīm uz iekšu)
  turnarounds: [
    { room: 'SMW', pivot: [15.3, -15.65], divider: [[7.0, -16.4], [8.3, -16.4]], inArrow: [9.0, -17.5], outArrow: [9.0, -16.0] },
    { room: '26', pivot: [27.15, -3.3], divider: [[27.15, -1.8], [27.15, 1.0], [27.15, 2.6]], inArrow: [25.9, 2.6], outArrow: [28.4, 2.6] },
    { room: '30', pivot: [42.5, -3.3], divider: [[42.5, -1.8], [42.5, 1.0], [42.5, 2.6]], inArrow: [41.4, 2.6], outArrow: [43.6, 2.6] },
  ],
  // NPC braucēji (4) ar atšķirīgiem profiliem (spēlētāja rokla: līdz 11 m/s, paātr. 6,5 m/s², stūre 1,7 rad/s):
  //   top – ātrums taisnē (m/s), accel – paātrinājums (m/s²), grip – pagrieziena ātrums (rad/s; līkumā v ≤ grip · R),
  //   narrow – ātrums šaurās vietās (durvis, ejas ≤ 0,7 m klīrenss), jitter – nejauša tempa izkliede (± daļa no tempa
  //   katrā ~25 m posmā; 0 – vienmērīgs), offset – sānu nobīde no trases ass (šaurās vietās → 0). v29: NPC brauc ±0,65 m
  //   joslās savā starta pusē – trases ass (spēlētāja līnija) paliek brīva.
  riders: [
    { id: 'RACE-MECH', style: 'steady', top: 8.6, accel: 4.6, grip: 1.67, narrow: 2.35, jitter: 0, offset: 0.65 },
    { id: 'RACE-R2', style: 'launch', top: 8.4, accel: 8.0, grip: 1.57, narrow: 2.35, jitter: 0.05, offset: 0.65 },
    { id: 'RACE-R3', style: 'corners', top: 8.1, accel: 4.0, grip: 2.13, narrow: 2.8, jitter: 0.04, offset: -0.65 },
    { id: 'RACE-R4', style: 'straights', top: 10.75, accel: 3.8, grip: 1.42, narrow: 2.05, jitter: 0.05, offset: -0.65 },
  ],
  curveWindow: 2.5, // m – līkuma rādiusu mēra pēc virziena maiņas ±curveWindow m
  brake: 7.0,
  stuckSeconds: 2.5, // ja tik ilgi nav virzījies uz priekšu – atgriež trasē (ne tālāk par nākamo kontrolpunktu)
  ghostSeconds: 2.0, // pēc atgriešanas – īsi bez sadursmēm ar citiem
  finishWait: 12, // s pēc spēlētāja finiša, ko gaida pārējos
  resultsSeconds: 5, // rezultātu logs, tad atgriež pie noliktavas
  // path / tight – scripts/race-route.mjs --write; tight – posmi [s0, s1, klīrenss m], kur trases ass brīvā vieta < 1,15 m (+ izskrējiens aiz finiša, lai finišējušie NPC apstājas izklaidus)
  runout: [57.0, 5.0],
  path: [[41,103.5],[24,103],[15,85.4],[13.75,76.9],[15.5,75],[30,68.5],[48.5,67.5],[52.5,55.2],[52,47],[45,43.6],[24,43.6],[16.5,25],[6.6,17],[5.6,10],[6,4],[6,0.6],[5,-1.8],[2.3,-4.6],[2.2,-9],[2.1,-13.3],[3.2,-17.4],[8.4,-17.5],[9.6,-16],[12,-16],[14.2,-16],[15.2,-17],[16.5,-16.9],[17,-15.6],[16.5,-14.3],[15.2,-14.3],[14.6,-15.4],[14.2,-16],[12,-16],[9.4,-16],[7.7,-14.9],[7.7,-12.2],[8.7,-10.8],[11,-10.7],[12,-10.7],[13.4,-10.6],[15.6,-10.2],[15.8,-7.5],[15.8,-2],[16.8,1.8],[22.5,3],[25.9,1.4],[25.9,-0.3],[25.9,-3.6],[26.4,-5.1],[27.2,-5.6],[28,-5.1],[28.5,-3.6],[28.4,-0.3],[28.6,1.6],[34,3.2],[41.4,1.4],[41.4,-0.3],[41.4,-3.6],[41.9,-5.1],[42.5,-5.6],[43.1,-5.1],[43.6,-3.6],[43.6,-0.3],[44.2,1.8],[52,4.6],[57,5]],
  tight: [[42.75,45.25,0.5],[195.25,196.75,0.9],[208.25,208.5,0.9],[209.5,211.5,0.5],[222.75,224.75,0.5],[225.75,228,0.5],[231.5,232,0.9],[262.25,263.5,0.9],[274.5,276,0.9],[278.5,279.25,0.9],[286.25,289.5,0.5],[290.75,292,0.9],[302.5,304.5,0.7],[306,306.75,0.9]],
};
