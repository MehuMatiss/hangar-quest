// v27: Meeting room 1 (2. stāvs, telpa 6/7) – „neveikla slaida maiņa”. Kamēr spēlētājs ārā, sanāksme apspriež slaidu
// „Cost Reduction Plan” (Reduce salaries / Cut staff). Spēlētājs ienāk → saruna apstājas, visi skatās uz viņu, pauze,
// prezentētājs lēnām paceļ pulti → slaids ar varavīksnēm, vienradžiem un lidmašīnām → „As I was saying, the outlook is
// extremely colorful.” Spēlētājs iziet → pēc resumeDelay s sākotnējais slaids un sanāksme turpinās (atkārtojas katrā
// apmeklējumā). Loģika – src/game/meetingLogic.js, aina – src/game/meetingRoom.js. Teksti – valodu failos (mtg.*).

export const MEETING_ROOM = {
  level: 1,
  room: { level: 1, id: '6/7', x: [0, 15.25], z: [-5, 0] },
  inset: 0.35, // ienākšana – dziļāk par durvju slieksni (durvis ziemeļu sienā z −5)
  table: 'CT-67',
  screen: 'TV-67',
  // prezentētājs stāv pie ekrāna dienvidu malas, seja pret galdu (austrumiem)
  presenter: {
    id: 'MTG-PRESENTER', x: 1.0, z: -0.75, yawDeg: 90,
    look: { top: 'suit', shirt: 0x34495e, tie: 0xc0392b, bottom: 'trousers', pants: 0x2c3e50, feet: 'shoes', skin: 0xe8c09a, hat: null, hair: 'side', hairColor: 0x4a3426, brows: true, glasses: true },
  },
  // attendees: sēdvietu indeksi (conferenceTable: 0…6 ziemeļos, 7…13 dienvidos, 14/15 galos); izskats – no layout
  speakers: ['presenter', 0, 1, 2, 3], // sarunas rindu runātāji (0… – attendees secībā)
  // sanāksmes saruna (kamēr spēlētājs ārā): [runātājs, atslēga]
  talk: [
    ['presenter', 'mtg.talk.1'],
    [1, 'mtg.talk.2'],
    ['presenter', 'mtg.talk.3'],
    [2, 'mtg.talk.4'],
    [0, 'mtg.talk.5'],
    ['presenter', 'mtg.talk.6'],
    [3, 'mtg.talk.7'],
  ],
  talkGap: 3.4, // s starp rindām
  talkSeconds: 3.0,
  hearRadius: 16, // sarunas burbuļi redzami, ja spēlētājs tuvāk (tajā pašā stāvā)
  stare: 2.2, // s – neveikla pauze (visi skatās)
  reach: 1.8, // s – prezentētājs lēnām paceļ pulti un nospiež
  lineKey: 'mtg.line',
  lineSeconds: 4.8,
  resumeDelay: 2.5, // s pēc iziešanas – atpakaļ sākotnējais slaids, sanāksme turpinās
  slideKeys: { title: 'mtg.slide.title', bullets: ['mtg.slide.b1', 'mtg.slide.b2'], happy: 'mtg.slide.happy' },
  nameKey: 'npc.MTG-PRESENTER.name',
};
