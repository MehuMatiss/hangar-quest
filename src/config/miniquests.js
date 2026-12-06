// v24: Minikvesti – īsi, neobligāti uzdevumi ārpus galvenās kvestu ķēdes (kvestu žurnālā – cilne „Miniquests”).
// Sarakstā katram ierakstam ir TIKAI nosaukums (miniquest.<id>.title) un uzdevuma devējs (npc.<giver>.name);
// mērķi un skaitītāji – tikai spēles mērķu panelī (HUD), kamēr minikvests notiek.
// Loģika: src/game/schoolVisit.js. Koordinātas – plānojuma metri (x – no vārtiem uz austrumiem, z – uz dienvidiem).

export const MINIQUESTS = [
  { id: 'schoolVisit', giver: 'HR-MARY' },
];

/** Žurnāla ieraksti: tikai nosaukuma un devēja atslēgas (bez statusa, mērķiem un progresa). */
export function miniquestEntries(list = MINIQUESTS) {
  return list.map((m) => ({ id: m.id, titleKey: `miniquest.${m.id}.title`, giverKey: `npc.${m.giver}.name` }));
}

// „8 Visitors, 0 Brakes” – skolas ekskursija (Mary no HR). Visas vietas pārbaudītas ar spēlētāja fiziku (tests v24).
export const SCHOOL_VISIT = {
  kids: 8,
  carryMax: 2,
  // HR (2. telpa, 2. stāvs) – Mary pie sava galda (DK-HR-2)
  giverDesk: 'DK-HR-2',
  // Caurlaižu punkts (CP): brīva josla starp ceļu (z ≤ 135,5) un CP ziemeļu sienu (z 138)
  gate: {
    player: { x: 79.6, z: 136.8, yawDeg: 90 }, // skatās uz rietumiem (uz gājēju pāreju / angāru)
    mary: { x: 78.4, z: 137.45, yawDeg: 0 },
    // pāri – austrumu pusē aiz spēlētāja (rinda gar x)
    lineStart: { x: 81.0, z: 136.8 },
    lineDir: { x: 1, z: 0 },
    // gala atskaite: grupa jāatved līdz šim punktam (rādiuss r)
    finish: { x: 79.0, z: 136.8, r: 5.5 },
  },
  // Galvenā zāle (layout.hall) – ieejot tajā, sākas skrējiens. margin – josla gar sienām, kur bērni neskrien.
  hallMargin: 0.6,
  // Skrējiena zona: bērni skrien tikai pa zāles grīdu šajā aplī (starp ieeju no 20E un gaidīšanas zonu).
  // v29: lielāka (r 17 → 22, centrs uz rietumiem) – garākiem skrējieniem; Bay 2 grīda zem C, starp B un C, dienvidu josla.
  playZone: { x: 57.0, z: 89.0, r: 22 },
  // Zonas, kurās bērni nedrīkst nonākt (eļļu / smērvielu nožogojums, gaidīšanas zona)
  noGo: [
    { id: 'FENCE-APK', x: [54.6, 60.4], z: [59.6, 70.4] },
    // v29: galerijas kāpnes G3 (y 0 → 4,5) skrējiena zonā – bērni neskrien uz kāpnēm
    { id: 'STAIRS-G3', x: [60.6, 64.4], z: [95.6, 104.4] },
  ],
  // Gaidīšanas zona (atsevišķs žogs) – austrumos no nožogotās apkopes zonas FENCE-APK (x 55…60), aiz galerijas
  // kolonnas x 61,2; atvērums austrumu pusē (pret eju K1). Brīva no eļļu konteinera un smērvielu statīviem.
  pen: {
    x: [61.9, 65.9], z: [62.6, 68.6], h: 1.0,
    gap: { side: 'E', z: [64.9, 66.3] },
    amy: { x: 65.45, z: 65.6, yawDeg: -90 },
    dropAt: { x: 66.75, z: 65.6, r: 2.6 }, // „Set down” – pie atvēruma (dāsns rādiuss: skrienot tēls vēl ~1,2 m slīd)
    exit: { x: 66.9, z: 65.6 },
    // 8 vietas (2 rindas × 4) – bērni sēž ar seju pret atvērumu
    slots: [
      [62.6, 63.4], [62.6, 64.8], [62.6, 66.2], [62.6, 67.6],
      [63.9, 63.4], [63.9, 64.8], [63.9, 66.2], [63.9, 67.6],
    ],
  },
  // Kustība (m/s; spēlētājs skrien 8,25)
  sprintSpeed: [10.2, 11.2],
  sprintSeconds: [0.9, 1.6],
  tumbleSeconds: 0.75,
  sitSeconds: [2.4, 4.0],
  // v29: katram bērnam savs skrējiena profils ([0] – Amy pirmais, paliek pa vecam). speed – sprinta ātrums m/s (± 0,3),
  // sprint – sprinta ilgums s, rest – sēdēšana pēc kūleņa s, range – mērķa attālums m, turnEvery – pēc cik s maina
  // virzienu sprinta vidū (null – skrien taisni līdz mērķim; sasniedzot mērķi pirms laika – turpina tajā pašā virzienā),
  // first – pirmā sprinta ilgums (atšķirīgs – kūleņi nesakrīt), firstRange – pirmā sprinta mērķa attālums.
  kidProfiles: [
    null,
    { style: 'dash', speed: 11.0, sprint: [1.6, 2.2], rest: [2.0, 2.8], range: [10, 20], turnEvery: null, first: 2.6, firstRange: [16, 26] },
    { style: 'zigzag', speed: 9.6, sprint: [1.4, 2.0], rest: [2.6, 3.4], range: [4, 9], turnEvery: 0.55, first: 2.0, firstRange: [6, 12] },
    { style: 'marathon', speed: 8.7, sprint: [2.6, 3.4], rest: [1.8, 2.4], range: [14, 24], turnEvery: null, first: 3.6, firstRange: [18, 30] },
    { style: 'darter', speed: 11.6, sprint: [0.8, 1.2], rest: [3.2, 4.2], range: [5, 10], turnEvery: 0.45, first: 1.6, firstRange: [8, 14] },
    { style: 'wanderer', speed: 9.0, sprint: [1.8, 2.6], rest: [2.4, 3.2], range: [8, 16], turnEvery: 0.9, first: 3.2, firstRange: [12, 22] },
    { style: 'rocket', speed: 12.0, sprint: [1.0, 1.5], rest: [3.6, 4.6], range: [12, 22], turnEvery: null, first: 2.2, firstRange: [16, 26] },
    { style: 'steady', speed: 9.8, sprint: [1.4, 2.0], rest: [2.8, 3.6], range: [8, 14], turnEvery: 1.2, first: 2.8, firstRange: [12, 20] },
  ],
  catchReach: 1.7,
  pairGap: 1.15, // attālums starp pāriem rindā
  firstGap: 1.6,
};

// Bērnu izskats (scale – auguma mērogs; veste – spilgti oranža ar uzrakstu VISITOR, render: schoolVisit.js)
const KID_HAIR = [0x1f1a17, 0xc9a25b, 0x6b4423, 0x8a3b1e];
const KID_SHIRTS = [0x2f6fb5, 0xe84393, 0x27ae60, 0x8e44ad, 0xf1c40f, 0x16a085, 0xc0392b, 0x34495e];
const KID_SKIN = [0xf0c8a0, 0xe0b48f, 0x8d5a3b, 0xf3d2b6, 0xc68e62, 0xe8c09a, 0xd9a57a, 0xf1c27d];
const KID_HAIRSTYLE = ['ponytail', 'short', 'curly', 'bob', 'buzz', 'long', 'side', 'bun'];
export const KID_VEST = 0xff6a00;
export const KID_LOOKS = Array.from({ length: 8 }, (_, i) => ({
  top: 'tshirt', shirt: KID_SHIRTS[i], bottom: 'trousers', pants: i % 3 === 0 ? 0x3b5b8c : i % 3 === 1 ? 0x2c3440 : 0x6d4c41,
  feet: 'shoes', skin: KID_SKIN[i], hat: null, vest: KID_VEST, female: [0, 3, 5, 7].includes(i),
  hair: KID_HAIRSTYLE[i], hairColor: KID_HAIR[i % KID_HAIR.length], brows: true, scale: 0.6 + (i % 3) * 0.03,
}));
