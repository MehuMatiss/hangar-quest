// Tēlu konfigurācija – rediģē šeit (vietas, izskats, uzvedība). Koordinātas metros kā plānojumā
// (x – no vārtiem uz austrumiem, z – no ziemeļiem uz dienvidiem, level 0 = grīda, 1 = 2. stāvs).
// yawDeg – skata virziens: 0 = uz ziemeļiem (−z), 90 = uz rietumiem (−x), −90 = uz austrumiem (+x), 180 = uz dienvidiem.
// Krāsas – 0xRRGGBB. vest: null = bez vestes. scale – auguma mērogs (1 = 1,9 m ar ķiveri).
// Teksti (vārdi, dialogi) ir valodu failos: npc.<id>.name, npc.<id>.* ; frāzes – locales/phrases/<valoda>.json.
//
// v14: izskats (look) – apģērba komplekts (top / bottom), mati (hair + hairColor), uzacis (brows), bārda (beard),
// female, feet. Visas iespējas – LOOK_OPTIONS (modelis: src/render/character.js); gatavie komplekti – OUTFIT_SETS
// (krāsas var pārrakstīt katram tēlam: { ...S.coverall, shirt: 0x24466e, hair: 'curly', beard: 'moustache' }).

export const LOOK_OPTIONS = {
  top: ['longsleeve', 'tshirt', 'jacket', 'suit', 'blouse', 'cardigan', 'coverall', 'bare'],
  bottom: ['trousers', 'cargo', 'underwear', 'skirt'],
  hair: ['short', 'buzz', 'side', 'curly', 'bob', 'long', 'ponytail', 'bun', 'bald'],
  beard: ['none', 'stubble', 'moustache', 'goatee', 'full'],
  feet: ['boots', 'shoes', 'bare'],
};
export const HAIR_COLORS = { black: 0x1f1a17, darkBrown: 0x3b2618, brown: 0x6b4423, auburn: 0x8a3b1e, blond: 0xc9a25b, grey: 0x9a9a98, white: 0xdedbd2 };
const HC = HAIR_COLORS;

/** Apģērba komplekti: kombinezons, jaka + darba bikses ar sānu kabatām, T krekls + darba bikses, birojs, uzvalks, pirts. */
export const OUTFIT_SETS = {
  coverall: { top: 'coverall', shirt: 0x1f3a5f, stripes: 0xd5d8dc, feet: 'boots' },
  jacketCargo: { top: 'jacket', jacket: 0x22313f, shirt: 0x8a939b, bottom: 'cargo', pants: 0x3b4046, feet: 'boots' },
  tshirtCargo: { top: 'tshirt', shirt: 0x2f6fb5, bottom: 'cargo', pants: 0x2f3a44, feet: 'boots' },
  office: { top: 'blouse', shirt: 0xe9eef5, bottom: 'trousers', pants: 0x2c3440, feet: 'shoes', hat: null, vest: null },
  officeCardigan: { top: 'cardigan', jacket: 0x7d5a7a, shirt: 0xf4f1ea, bottom: 'trousers', pants: 0x333a44, feet: 'shoes', hat: null, vest: null },
  suit: { top: 'suit', bottom: 'trousers', feet: 'shoes', hat: null, vest: null },
  sauna: { top: 'bare', bottom: 'underwear', feet: 'bare', hat: null, vest: null, saunaHat: true },
};
const S = OUTFIT_SETS;

export const QUEST_CHARACTERS = [
  {
    id: 'pete',
    role: 'Maiņas vadītājs – sagaida jauno mehāniķi pie ieejas (ievadkvests)',
    level: 0, x: 52.5, z: 101.5, yawDeg: 160,
    look: { ...S.jacketCargo, jacket: 0x1f3a5f, shirt: 0xf2f2f2, skin: 0xe8c09a, hat: 0xd63031, vest: 0xff7a1a, scale: 1.0, hair: 'short', hairColor: HC.grey, beard: 'stubble' },
  },
  {
    id: 'tony',
    role: 'Toolstore – instrumentu izsniegšana un apmācība (stāv Toolstore iekšpusē)',
    level: 0, x: 74.2, z: 50.6, yawDeg: 90,
    look: { ...S.tshirtCargo, shirt: 0x6d7680, pants: 0x1f2a36, skin: 0xd9a57a, hat: 0x2f6fb5, vest: 0xd9ff3d, scale: 1.05, hair: 'buzz', hairColor: HC.black, beard: 'goatee' },
  },
  {
    id: 'danny',
    role: 'Liels un spēcīgs – četru cilvēku stumšana (kvests vēlāk)',
    level: 0, x: 26.5, z: 47.0, yawDeg: -90,
    look: { ...S.tshirtCargo, shirt: 0xb83227, print: 0xf2f2f2, pants: 0x2b3440, skin: 0xc68e62, hat: 0xf5c518, vest: 0xd9ff3d, scale: 1.12, hair: 'bald', hairColor: HC.darkBrown, beard: 'full' },
  },
  {
    id: 'sam',
    role: 'Sheety Sam – skārda darbnīca (24)',
    level: 0, x: 6.0, z: -12.0, yawDeg: 180,
    look: { ...S.coverall, shirt: 0x24466e, skin: 0xf0c8a0, hat: 0xffffff, vest: null, scale: 0.95, hair: 'curly', hairColor: HC.auburn, beard: 'moustache' },
  },
];

// Danny brigāde – trīs mehāniķi, kas palīdz stumt smago platformu (parādās Danny kvestā).
// meet – vieta sapulcē (Check Runners' Room), yawDeg – skats sapulcē.
export const CREW = [
  { id: 'crew1', role: 'Brigāde', meet: { x: 44.4, z: -17.0 }, yawDeg: -90, look: { ...S.coverall, shirt: 0x2f6fb5, skin: 0xe8c09a, hat: 0xffffff, vest: 0xff7a1a, scale: 1.0, hair: 'short', hairColor: HC.brown, beard: 'full' } },
  { id: 'crew2', role: 'Brigāde', meet: { x: 49.2, z: -17.0 }, yawDeg: 90, look: { ...S.jacketCargo, jacket: 0x3b3f45, skin: 0x8d5a3b, hat: 0xf5c518, vest: 0xd9ff3d, scale: 1.04, hair: 'buzz', hairColor: HC.black } },
  { id: 'crew3', role: 'Brigāde', meet: { x: 46.8, z: -14.6 }, yawDeg: 0, look: { ...S.tshirtCargo, shirt: 0x2f6fb5, skin: 0xd9a57a, hat: 0x2ecc71, vest: 0xd9ff3d, scale: 0.96, female: true, hair: 'ponytail', hairColor: HC.blond } },
];

// Spēlētāja apģērbs: civilās drēbes sākumā (T krekls, džinsi), darba forma pēc pārģērbšanās (Pete kvests) – kombinezons.
export const OUTFITS = {
  casual: { top: 'tshirt', shirt: 0x8e44ad, print: 0xf5c518, bottom: 'trousers', pants: 0x3b5b8c, skin: 0xe0b48f, hat: null, vest: null, feet: 'shoes', hair: 'side', hairColor: HC.brown },
  uniform: { ...S.coverall, shirt: 0x1f3a5f, skin: 0xe0b48f, hat: 0xf5c518, vest: 0xd9ff3d, hair: 'side', hairColor: HC.brown },
};

// Sēdošie tēli (render/props.js seatedPerson; vietas – src/layout/h04Layout.js). Checkrunners – zolīds uzvalks ar
// kaklasaiti; 2. stāva biroji – pārsvarā sievietes biroja apģērbā; avionika un galerija – darba apģērbā.
export const SEATED_LOOKS = {
  checkrunner: [
    { ...S.suit, jacket: 0x1c2530, shirt: 0x1c2530, pants: 0x1c2530, skin: 0xe8c09a, collar: 0xf4f6f8, tie: 0x8e1b2a, hair: 'side', hairColor: HC.darkBrown, role: 'checkrunner' },
    { ...S.suit, jacket: 0x2b2f36, shirt: 0x2b2f36, pants: 0x2b2f36, skin: 0xc68e62, collar: 0xdfe9f5, tie: 0x1f4e8c, hair: 'short', hairColor: HC.black, beard: 'stubble', role: 'checkrunner' },
  ],
  office: [
    { ...S.office, shirt: 0xe9eef5, skin: 0xf0c8a0, female: true, hair: 'bob', hairColor: HC.blond },
    { ...S.officeCardigan, jacket: 0x7d5a7a, skin: 0xe0b48f, female: true, hair: 'long', hairColor: HC.brown },
    { ...S.office, shirt: 0xc8dcef, skin: 0x8d5a3b, female: true, hair: 'bun', hairColor: HC.black },
    { ...S.officeCardigan, jacket: 0x3d5a73, shirt: 0xfaf7f0, skin: 0xe8c09a, female: true, hair: 'ponytail', hairColor: HC.auburn },
    { ...S.office, top: 'longsleeve', shirt: 0xdfe6ee, skin: 0xd9a57a, hair: 'short', hairColor: HC.darkBrown, beard: 'stubble' },
    { ...S.office, shirt: 0xf3e5e9, skin: 0xe8c09a, female: true, hair: 'long', hairColor: HC.darkBrown },
    { ...S.officeCardigan, jacket: 0x55636e, shirt: 0xeef2f5, skin: 0xf0c8a0, female: true, hair: 'bob', hairColor: HC.grey },
    { ...S.office, shirt: 0xf6efe2, skin: 0xd9a57a, female: true, hair: 'bun', hairColor: HC.brown },
  ],
  avionics: [
    { ...S.jacketCargo, jacket: 0x34495e, shirt: 0xbdc3c7, skin: 0xe0b48f, hat: null, vest: null, hair: 'short', hairColor: HC.brown, beard: 'goatee' },
    { ...S.tshirtCargo, shirt: 0x7f8c8d, skin: 0x8d5a3b, hat: null, vest: null, hair: 'buzz', hairColor: HC.black },
    { ...S.tshirtCargo, shirt: 0x2f6fb5, skin: 0xd9a57a, hat: null, vest: null, female: true, hair: 'ponytail', hairColor: HC.darkBrown },
    { ...S.jacketCargo, jacket: 0x16a085, shirt: 0x2c3e50, skin: 0xf1c27d, hat: null, vest: null, hair: 'side', hairColor: HC.blond, beard: 'full' },
  ],
  mechanic: [
    { ...S.coverall, shirt: 0x1f3a5f, skin: 0xe0b48f, hat: null, vest: 0xd9ff3d, hair: 'short', hairColor: HC.brown, beard: 'stubble', role: 'mechanic' },
    { ...S.coverall, shirt: 0x1f3a5f, skin: 0x8d5a3b, hat: null, vest: 0xd9ff3d, female: true, hair: 'bun', hairColor: HC.black, role: 'mechanic' },
  ],
  // v20: HR (2. telpa, 2. stāvs) – Johnny (pliks, rudi bārda, smagā roka T krekls), Mary (tetovējumi, auskari) un
  // HR vadītāja (žakete, brilles, matu mezgls – oficiālākais tēls telpā, pie viņas nāk uz pārrunām)
  hr: {
    johnny: { top: 'tshirt', shirt: 0x141414, printArt: 'rock', bottom: 'trousers', pants: 0x2b3a55, feet: 'shoes', skin: 0xf0c8a0, hat: null, vest: null, hair: 'bald', hairColor: 0xb4532a, beard: 'full', beardColor: 0xc4622d, scale: 1.04, name: 'Johnny' },
    mary: { top: 'tshirt', shirt: 0x5b2a86, bottom: 'trousers', pants: 0x1f1f24, feet: 'shoes', skin: 0xf3d2b6, hat: null, vest: null, female: true, hair: 'long', hairColor: HC.black, tattoos: 0x1d3557, earrings: 0xd4af37, name: 'Mary' },
    lead: { ...S.suit, jacket: 0x3a4a5c, shirt: 0x3a4a5c, pants: 0x3a4a5c, collar: 0xf4f6f8, skin: 0xc68e62, female: true, hair: 'bun', hairColor: HC.darkBrown, glasses: 0x6b2d2d, name: 'HR lead' },
  },
  // v20: drošības dienests (Security telpa un caurlaižu punkts) – tumši zils krekls, sarkans plecu atzīmes tonis
  security: [
    { ...S.office, top: 'longsleeve', shirt: 0x1d2c4a, pants: 0x1a1f2b, feet: 'boots', skin: 0xe0b48f, hair: 'buzz', hairColor: HC.brown, beard: 'stubble' },
    { ...S.office, top: 'longsleeve', shirt: 0x1d2c4a, pants: 0x1a1f2b, feet: 'boots', skin: 0x8d5a3b, female: true, hair: 'bun', hairColor: HC.black },
  ],
  // v20: biroju papildu darbinieki (12, 28, 11, Engineering office, SMW office, Bay 2 storage, South lobby)
  staff: [
    { ...S.office, top: 'longsleeve', shirt: 0xcfd8e3, skin: 0xe8c09a, hair: 'side', hairColor: HC.brown, glasses: true },
    { ...S.officeCardigan, jacket: 0x2e5e4e, skin: 0xf0c8a0, female: true, hair: 'bob', hairColor: HC.auburn },
    { ...S.office, top: 'longsleeve', shirt: 0xf2e6d0, skin: 0x8d5a3b, hair: 'short', hairColor: HC.black, beard: 'goatee' },
    { ...S.office, shirt: 0xdfeaf5, skin: 0xd9a57a, female: true, hair: 'ponytail', hairColor: HC.darkBrown },
    { ...S.jacketCargo, jacket: 0x2b3440, shirt: 0x8a939b, skin: 0xe0b48f, hat: null, vest: null, hair: 'short', hairColor: HC.grey, beard: 'moustache' },
    { ...S.tshirtCargo, shirt: 0x2f6fb5, skin: 0xf1c27d, hat: null, vest: null, female: true, hair: 'bun', hairColor: HC.blond },
    { ...S.office, top: 'longsleeve', shirt: 0xe8e8e8, skin: 0xc68e62, hair: 'curly', hairColor: HC.black, glasses: 0x2c3e50 },
    { ...S.officeCardigan, jacket: 0x6b4f7a, skin: 0xe8c09a, female: true, hair: 'long', hairColor: HC.blond },
  ],
  // v18: priekšnieks (19. telpa) – tumšs uzvalks, kaklasaite, sirms
  boss: { ...S.suit, jacket: 0x2a2f3a, shirt: 0x2a2f3a, pants: 0x2a2f3a, skin: 0xe8c09a, collar: 0xf4f6f8, tie: 0x6b1d2a, hair: 'side', hairColor: HC.grey, beard: 'moustache', scale: 1.04 },
};

// Ainu tēli (src/game/ambient.js; vietas – plānojumā pie mēbelēm: diners / occupant / user / bathers).
export const AMBIENT_LOOKS = {
  diners: [
    { ...S.coverall, shirt: 0x1f3a5f, skin: 0xe8c09a, hat: null, vest: null, hair: 'short', hairColor: HC.darkBrown, beard: 'full' },
    { ...S.tshirtCargo, shirt: 0x7a1f1f, skin: 0xd9a57a, hat: null, vest: null, female: true, hair: 'ponytail', hairColor: HC.brown },
    { ...S.jacketCargo, jacket: 0x2b3440, shirt: 0xbdc3c7, skin: 0x8d5a3b, hat: null, vest: null, hair: 'buzz', hairColor: HC.black, beard: 'goatee' },
  ],
  toiletStall: { ...S.coverall, shirt: 0x24466e, skin: 0xe0b48f, hat: null, vest: null, hair: 'short', hairColor: HC.brown, beard: 'stubble' },
  urinal: { ...S.jacketCargo, jacket: 0x2f3a44, shirt: 0x6d7680, skin: 0xd9a57a, hat: null, vest: null, hair: 'buzz', hairColor: HC.darkBrown },
  // v17: galda futbola spēlētāji KA kāpņu telpā (pauzē – darba formā, bez ķiverēm)
  foosball: [
    { ...S.coverall, shirt: 0x24466e, skin: 0xe0b48f, hat: null, vest: 0xd9ff3d, hair: 'short', hairColor: HC.brown, beard: 'stubble' },
    { ...S.tshirtCargo, shirt: 0xb03a2e, skin: 0x8d5a3b, hat: null, vest: null, hair: 'curly', hairColor: HC.black },
  ],
  sauna: [
    { ...S.sauna, underwear: 0x1f4e8c, skin: 0xf0c8a0, hair: 'short', hairColor: HC.blond, beard: 'full', beardColor: HC.auburn, scale: 1.04 },
    { ...S.sauna, underwear: 0x8e1b2a, skin: 0xe0b48f, hair: 'bald', hairColor: HC.darkBrown, beard: 'moustache', scale: 1.0 },
  ],
  // v18: Finance (18) – skaita naudu (stāv pie galda); Breakroom (10, 2. stāvs) – ēd picu
  // v26: Finance (18) – kar „veļu” (slapjas banknotes) uz auklas; QA (15) – otrs QA inspektors ar planšeti
  financeLaundry: { ...S.office, shirt: 0xf3d6df, pants: 0x2c3440, skin: 0xf0c8a0, female: true, hair: 'bun', hairColor: HC.auburn, earrings: 0xd4af37 },
  qaTablet: { ...S.office, top: 'longsleeve', shirt: 0xdde6ef, pants: 0x30363d, skin: 0xe0b48f, hair: 'side', hairColor: HC.brown, glasses: true, vest: 0xd9ff3d },
  finance: { ...S.office, shirt: 0xe9eef5, pants: 0x2c3440, skin: 0xe0b48f, hair: 'short', hairColor: HC.darkBrown, glasses: true },
  pizza: { ...S.tshirtCargo, shirt: 0x2f6fb5, print: 0xf2f2f2, skin: 0xd9a57a, hat: null, vest: null, hair: 'curly', hairColor: HC.black, beard: 'stubble' },
  // v20: stāvoši darbinieki pie galdiem / darba vietām (render/propsV20.js addWorker) un apsargi caurlaižu punktā
  workers: [
    { ...S.coverall, shirt: 0x1f3a5f, skin: 0xe0b48f, hat: null, vest: 0xd9ff3d, hair: 'short', hairColor: HC.brown, beard: 'stubble' },
    { ...S.jacketCargo, jacket: 0x22313f, shirt: 0x8a939b, skin: 0x8d5a3b, hat: null, vest: null, hair: 'buzz', hairColor: HC.black },
    { ...S.tshirtCargo, shirt: 0x3b3f45, skin: 0xf0c8a0, hat: null, vest: 0xff7a1a, female: true, hair: 'ponytail', hairColor: HC.auburn },
    { ...S.coverall, shirt: 0x2f6fb5, skin: 0xd9a57a, hat: 0xffffff, vest: null, hair: 'side', hairColor: HC.darkBrown, beard: 'full' },
    { ...S.tshirtCargo, shirt: 0x6d7680, skin: 0xe8c09a, hat: null, vest: 0xd9ff3d, hair: 'curly', hairColor: HC.blond },
  ],
  // v23: Bay 1 / Bay 2 office asistentes pie Checkrunner – eleganti (žakete vai blūze, svārki, kurpes); Bay 1: [0] pie
  // datora, [1] pārbauda mapi; Bay 2: [2] pie datora, [3] šķiro dokumentus
  assistants: [
    { top: 'suit', jacket: 0x1f2a44, shirt: 0x1f2a44, collar: 0xf4f6f8, bottom: 'skirt', pants: 0x1f2a44, tights: 0x2b2522, feet: 'shoes', skin: 0xf0c8a0, hat: null, vest: null, female: true, hair: 'bun', hairColor: HC.blond, earrings: 0xd4af37 },
    { top: 'blouse', shirt: 0xf3e9ee, bottom: 'skirt', pants: 0x2c2f36, tights: 0x2b2522, feet: 'shoes', skin: 0xc68e62, hat: null, vest: null, female: true, hair: 'long', hairColor: HC.black, glasses: 0x2c3e50 },
    { top: 'suit', jacket: 0x5a2a3a, shirt: 0x5a2a3a, collar: 0xf6efe2, bottom: 'skirt', pants: 0x2a2226, tights: 0x2b2522, feet: 'shoes', skin: 0xe8c09a, hat: null, vest: null, female: true, hair: 'bob', hairColor: HC.auburn, earrings: 0xd4af37 },
    { top: 'cardigan', jacket: 0x2e4a62, shirt: 0xfaf7f0, bottom: 'skirt', pants: 0x3a3f48, tights: 0x2b2522, feet: 'shoes', skin: 0xe0b48f, hat: null, vest: null, female: true, hair: 'ponytail', hairColor: HC.darkBrown },
  ],
  // v23: ienākošo detaļu inspektors (South lobby) – jaka, darba bikses, brilles, bez ķiveres
  inspector: { ...S.jacketCargo, jacket: 0x2b3440, shirt: 0xdfe6ee, pants: 0x30363d, skin: 0xd9a57a, hat: null, vest: 0xd9ff3d, hair: 'short', hairColor: HC.grey, beard: 'stubble', glasses: true },
  guards: [
    { top: 'longsleeve', shirt: 0x1d2c4a, bottom: 'cargo', pants: 0x1a1f2b, feet: 'boots', skin: 0xe0b48f, hat: null, vest: 0x1c66d6, hair: 'buzz', hairColor: HC.brown, beard: 'stubble', scale: 1.05 },
    { top: 'longsleeve', shirt: 0x1d2c4a, bottom: 'cargo', pants: 0x1a1f2b, feet: 'boots', skin: 0x8d5a3b, hat: null, vest: 0x1c66d6, female: true, hair: 'bun', hairColor: HC.black },
    { top: 'longsleeve', shirt: 0x1d2c4a, bottom: 'cargo', pants: 0x1a1f2b, feet: 'boots', skin: 0xf1c27d, hat: null, vest: 0x1c66d6, hair: 'short', hairColor: HC.grey, beard: 'moustache', glasses: true },
  ],
};

// Ainu uzvedība: ēšanas žests (sekundes), pirts pēršanās (sitieni pamīšus, pauzes starp sitieniem un starp maiņām).
// v15: tualetes un pirts sarunas (conversations). Kad spēlētājs ir hearRadius rādiusā tajā pašā stāvā, izvēlas vienu
// sarunu (ne to pašu, kas bija iepriekšējā), rāda tās replikas runas burbuļos virs runātāja (ar runātāja apzīmējumu
// amb.who.<who>) norādītajā secībā, tad – pauze (talk.pauseSeconds) pirms nākamās. who: tualetē stall / urinal;
// pirtī bench – tas, kuru per (sēž pie lāvas), whisk – tas, kurš per ar slotiņu. Teksti – valodu failos (amb.*), tos
// nolasa replikas brīdī spēles izvēlētajā valodā; valodu mainot, iesāktā saruna beidzas un nākamā skan jaunajā valodā.
const convo = (prefix, who) => [1, 2, 3].map((c) => who.map((w, i) => ({ who: w, key: `${prefix}.c${c}.${i + 1}` })));
export const AMBIENT = {
  eat: { cycle: [3.2, 4.6], bite: 1.1 },
  // v18: Finance – saišķa paņemšana, pārskaitīšana, nolikšana otrā kaudzē (sekundes)
  count: { take: 0.7, count: 1.3, put: 0.7, maxStack: 12 },
  // v17: galda futbols – stieņu kustība (stūmiens/rotācija, s), roku pārlikšana uz citu stieni ik pēc switch s
  foosball: { stroke: 0.9, switch: [2.2, 3.6], slide: 0.09 },
  talk: {
    // replikas ilgums: base + perChar × rakstzīmes, robežās [min, max] s; starp replikām gap s
    lineSeconds: { base: 1.8, perChar: 0.055, min: 2.4, max: 5.6 }, gapSeconds: 0.45,
    pauseSeconds: [14, 22], // pauze pēc pabeigtas sarunas
    firstDelay: 1.2, // spēlētājs pienāk – pirmā replika pēc tik sekundēm (ja pauze jau beigusies)
    resumeDelay: 3, // spēlētājs aizgāja sarunas vidū vai mainīja valodu – saruna pārtraukta, nākamā ne ātrāk
  },
  toiletTalk: {
    hearRadius: 7.5,
    conversations: convo('amb.wc', ['stall', 'urinal', 'stall']),
  },
  sauna: {
    strikes: 3, windUp: 0.55, hit: 0.14, recover: 0.5, pauseBetween: 0.35, swapPause: 2.4, hearRadius: 8,
    // v21: + divas latviešu atziņas (c4, c5 – viena replika; tulkojumi – valodu failos)
    conversations: [...convo('amb.sauna', ['bench', 'whisk']), [{ who: 'whisk', key: 'amb.sauna.c4.1' }], [{ who: 'bench', key: 'amb.sauna.c5.1' }]],
    // v21: dziedājumi – songs (amb.sauna.chant.N.1 / .2), tad abi uzsauc amb.sauna.shout; pirmais pēc first s, tālāk – pēc silence s
    // klusuma (skaita tikai, kamēr spēlētājs dzird un neviens nerunā)
    chant: { songs: 3, first: [20, 35], silence: [75, 120], lineSeconds: 3.4, shoutSeconds: 2.6 },
  },
  // v21: paklāja griešana (Interior workshop) – vilcienu cikls, atpūtas brīdis, slīdēšana gar joslu
  cutter: { cycle: 5.5, strokes: 3, rest: 1.4, slide: 0.35 },
  // v23: asistentes (Bay office) un ienākošo detaļu inspektors (South lobby), sekundes.
  // type – rakstīšana (ik pa laikam pauze, paskatās uz dokumentu); folder – lapas pāršķiršana; sort – lapa no ienākošās
  // kaudzes, apskata, noliek vienā no divām kaudzēm; inspect – paņem detaļu, apskata, iemet „Serviceable” vai „Unserviceable”
  type: { burst: [3, 7], pause: [1.2, 2.6] },
  folder: { page: [2.6, 4.2], flip: 0.6 },
  sort: { take: 0.8, read: 1.6, put: 0.8, pause: 0.5, maxStack: 10 },
  inspect: { take: 0.9, look: 2.4, turn: 0.45, toss: 0.4, fly: 0.6, pause: 0.6, parts: 8, restock: 2.5,
    // detaļu secība: S – serviceable, U – unserviceable (cikliski)
    verdicts: 'SSUSUSSU' },
  // v23: mehāniķis Mechanics room 32b skatās kara filmu – ik pa laikam saraujas (sprādziens ekrānā)
  watch: { flinch: 0.5 },
  // v21: tvaiks virs pirts krāsns – daļiņas dzīves ilgums (s), pacelšanās (m), maksimālā necaurredzamība
  steam: { seconds: 3.4, rise: 1.3, opacity: 0.62, size: [0.35, 1.15] },
};

// Fona mehāniķi: staigā starp darba vietām (stations) un brīžiem apstājas pie ekipējuma.
// Darba vietas, kas tuvāk par avoidRadius kādam kvesta mērķim, netiek izmantotas, kamēr mērķis aktīvs.
export const BACKGROUND_MECHANICS = {
  count: 8,
  walkSpeed: 1.25, // m/s
  idleSeconds: [6, 16], // cik ilgi stāv darba vietā (no–līdz)
  avoidRadius: 4.0, // m no kvesta mērķiem un mijiedarbības punktiem
  // pārsvarā vīrieši, dažas sievietes; komplekti – kombinezons, jaka + darba bikses, T krekls + darba bikses
  looks: [
    { ...S.coverall, shirt: 0x1f3a5f, skin: 0xe0b48f, hat: 0xf5c518, vest: 0xd9ff3d, scale: 1.0, hair: 'short', hairColor: HC.brown, beard: 'stubble' },
    { ...S.jacketCargo, jacket: 0x2b3440, shirt: 0x2f6fb5, skin: 0xc68e62, hat: 0xffffff, vest: 0xff7a1a, scale: 0.97, hair: 'buzz', hairColor: HC.black, beard: 'goatee' },
    { ...S.tshirtCargo, shirt: 0x3b3f45, skin: 0xf0c8a0, hat: 0xf5c518, vest: 0xd9ff3d, scale: 0.95, female: true, hair: 'ponytail', hairColor: HC.auburn },
    { ...S.coverall, shirt: 0x2f6fb5, skin: 0x8d5a3b, hat: 0x2ecc71, vest: 0xd9ff3d, scale: 1.0, hair: 'short', hairColor: HC.black, beard: 'full' },
    { ...S.tshirtCargo, shirt: 0x7a1f1f, print: 0xf2f2f2, skin: 0xe8c09a, hat: 0xf5c518, vest: null, scale: 0.98, hair: 'side', hairColor: HC.blond },
    { ...S.jacketCargo, jacket: 0x1f3a5f, shirt: 0xd5d8dc, skin: 0xd9a57a, hat: 0xffffff, vest: 0xd9ff3d, scale: 1.06, hair: 'short', hairColor: HC.grey, beard: 'moustache' },
    { ...S.coverall, shirt: 0x1f3a5f, skin: 0xe0b48f, hat: 0xffffff, vest: 0xd9ff3d, scale: 0.94, female: true, hair: 'bun', hairColor: HC.darkBrown },
    { ...S.jacketCargo, jacket: 0x3b3f45, shirt: 0x2f6fb5, skin: 0xf1c27d, hat: 0xf5c518, vest: 0xd9ff3d, scale: 1.02, hair: 'curly', hairColor: HC.darkBrown, beard: 'full' },
  ],
  // Darba vietas pie ekipējuma (face – skata virziens grādos, kā yawDeg)
  stations: [
    { id: 'A-dzinejs-N', level: 0, x: 41.0, z: 14.6, face: 180 },
    { id: 'A-dzinejs-S', level: 0, x: 37.9, z: 33.4, face: -90 },
    { id: 'A-spārns', level: 0, x: 44.2, z: 37.5, face: -90 },
    { id: 'B-ratiņi', level: 0, x: 25.2, z: 51.5, face: 90 },
    { id: 'B-dzinejs-S', level: 0, x: 35.7, z: 65.5, face: 0 },
    { id: 'C-dzinejs-N', level: 0, x: 41.0, z: 75.1, face: 180 },
    { id: 'C-dzinejs-S', level: 0, x: 38.2, z: 93.8, face: -90 },
    { id: 'zem-galerijas-N', level: 0, x: 68.9, z: 23.0, face: -90 },
    { id: 'zem-galerijas-S', level: 0, x: 68.9, z: 95.5, face: -90 },
    { id: 'instrumenti-N', level: 0, x: 39.0, z: 2.2, face: 0 },
    { id: 'darbagaldi-S', level: 0, x: 28.0, z: 107.6, face: 180 },
    { id: 'riteņi-36', level: 0, x: 7.7, z: 106.0, face: 180 },
    // v14: papildu vietas tālāk no pārvietojamiem objektiem (lai visi 8 fona mehāniķi atrod darba vietu)
    { id: 'A-deguns', level: 0, x: 16.0, z: 25.0, face: -90 },
    { id: 'C-deguns', level: 0, x: 16.0, z: 85.4, face: -90 },
    { id: 'zem-galerijas-vidus', level: 0, x: 68.9, z: 61.0, face: -90 },
    { id: 'S-josla-W', level: 0, x: 17.0, z: 107.6, face: 180 },
    { id: 'B-aste', level: 0, x: 8.0, z: 55.2, face: 90 },
  ],
};

// Frāzes (runas burbuļi): ne biežāk kā minGapSeconds starp jebkurām divām frāzēm, vienam tēlam ne biežāk
// kā perNpcSeconds; tikai, ja spēlētājs ir hearRadius rādiusā.
export const SPEECH = { minGapSeconds: 10, perNpcSeconds: 30, hearRadius: 14, showSeconds: 4.5, talkSeconds: 6 };

// v24: minikvesta „8 Visitors, 0 Brakes” tēli – parādās tikai minikvestā (sākumā paslēpti; src/game/schoolVisit.js).
// mary – Mary no HR pie caurlaižu punkta (tas pats izskats kā pie galda + atstarojoša veste ārā);
// amy – uzrauga bērnu gaidīšanas zonu zālē pie apkopes nožogojuma.
export const MINIQUEST_CHARACTERS = [
  { id: 'mary', role: 'Mary (HR) – skolas ekskursija', level: 0, x: 78.4, z: 137.45, yawDeg: 0, look: { ...SEATED_LOOKS.hr.mary, vest: 0xd9ff3d } },
  {
    id: 'amy', role: 'Amy – gaidīšanas zonas uzraudzība', level: 0, x: 65.45, z: 65.6, yawDeg: -90,
    look: { ...S.tshirtCargo, shirt: 0x2f6fb5, pants: 0x2f3a44, skin: 0xe8c09a, hat: null, vest: 0xd9ff3d, female: true, hair: 'ponytail', hairColor: HC.auburn, scale: 0.97 },
  },
];
