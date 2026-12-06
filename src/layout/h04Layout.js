/**
 * Angārs H04 – plānojuma dati (2. versija, 2026-12-03). Šis ir VIENĪGAIS fails, kur glabājas izmēri
 * un izvietojums: telpas, durvis, logi, mezanīns, kāpnes, lidmašīnu vietas, ekipējums, marķējumi, kvests.
 *
 * Koordinātas (metri): x – no angāra vārtiem (rietumu siena, x = 0) uz austrumiem; z – no ziemeļiem
 * uz dienvidiem; y – augstums. Līmenis 0 = grīda (y 0), līmenis 1 = 2. stāvs / mezanīns (y 4.5).
 *
 * MĒROGS (references/H04 2nd floor.png, H041st floor.png)
 *   Rasējumos nav izmēru skaitļu. Mērogs nolasīts no rasējumā ievilktajām A320 kontūrām
 *   (garums 37,57 m ≈ 228–250 px, spārnu platums 35,8 m ≈ 220–240 px): ~0,157 m/px 2. stāva un
 *   ~0,166 m/px 1. stāva rasējumā. Pēc šī mēroga reālā zāle ir ~53 × 90 m, un rasējumā vidējās
 *   lidmašīnas aste ir ārpus vārtiem.
 *   PALĪGKORPUSI (telpas, koridori, kāpņu telpas) – pēc rasējuma mēroga: ziemeļu korpuss 19,9 m,
 *   austrumu 13,3 m, dienvidu 13,3 m dziļš. Telpu izkārtojums un numuri – kā rasējumos.
 *   ZĀLE ir PALIELINĀTA līdz 71 × 110 m (t. sk. galerija 27 – 10 m), lai trīs A320 pilnībā
 *   ietilptu iekšā ar ≥ 6 m starp lidmašīnām un ≥ 5 m līdz sienām, vārtiem un galerijai.
 *   Tāpēc palīgkorpusu telpas gar zāli ir izstieptas zāles virzienā (garums gar zāli ×1,09 / ×1,02).
 *
 * IZSKATS – pēc foto (AircraftMechanic/public/references/IMG20261203*.jpg): gaiša epoksīda grīda ar
 * sarkanām līnijām, pelēki sendvičpaneļi zālē un balti betona bloki palīgtelpās, baltas jumta
 * kopnes ar apaļiem gaismekļiem, alumīnija margas un režģa kāpnes, mezanīns ar dzelteni melnu malu,
 * tumši zils linolejs birojos un atpūtas telpās.
 *
 * v3 (references/bay1 mezzanine.png): A un C stāv ar asti mezanīna izgriezumā (TAIL DOCK) ar
 * U veida platformām 3 līmeņos; G1 un G2 apgrieztas (apakša dienvidos); durvis no galerijas uz
 * 38. telpu aizstātas ar logu; gumijas paklāji noņemti (būs kvests).
 * v4 (references/bay1 mezzanine2.png): astes doks krietni šaurāks (7,6 m), izgriezums mezanīnā – fizelāža
 * ±2 m (8 m), kāpnes uz doku gar sienu tieši pie platformas; durvis no kāpņu telpas A uz galeriju noņemtas,
 * 23. telpas durvis pārceltas uz kāpņu telpu A (vecajā vietā tagad kāpnes).
 * v5: N1 pievienota zālei (siena noņemta); uzraksti virs 12. (TOOLSTORE), 14. (MECHANICS ROOM) un
 * 15. telpas (BAY 2 OFFICE); durvis uz 5. (NDT) un 8. (Machining) telpu aizvērtas; zāle 18 m augsta,
 * astes doka līmeņi 7,0 / 9,4 / 11,8 m (2,25 m brīvs augstums starp līmeņiem).
 * v6 (references/BREAKROOM OUTSIDE.png): 4. telpa = Breakroom; logs uz zāli ziemeļos no durvīm un gara
 * izlietne ārpusē zem loga (zem galerijas).
 * v7: durvis no galerijas uz 2. stāva telpām 26, 36 un X aizvērtas.
 * v8 (docs/plans/plan-1st-floor - UPDATED.png, plan-2nd-floor - updated.png): telpu pārplānojums abos
 * stāvos – sheetmetal/composite/paint/interior workshop, bay 1/2 storage, mechanics room, bay 1 office,
 * canteen, male lockers, toilet, GSE; 19. telpa noņemta; kāpnes S2 (L veida) un S3 (apgrieztas) pārvietotas.
 * v9: pārvietojami objekti (durvju platforma pie A, spārnu platformas, galdi, instrumentu ratiņi) un
 * Toolstore piekļuves noteikumi (pieklauvēt → Tony ielaiž apmācības laikā → piekļuves karte).
 * v10: lidmašīnām izstaigājams salons (grīda 2,9 m, 4 durvis), staigājamas durvju platformas (atver durvis, kad
 * pareizi pieliktas), smagā platforma (4 cilvēki, Danny kvests), ievadkvestu rekvizīti (drēbes, skapīši, Toolstore
 * instrumenti), mēbeles mechanics rooms, Bay 1/2 offices, Breakroom (kafijas automāti) un Canteen.
 * v11: nosaukumu plāksnes pie visām telpu ieejām (render/world.js), 16. telpa = Facility; tualetes, Breakroom virtuves,
 * Sheetmetal un Avionics iekārta; ugunsdzēšamie aparāti (FE-xx) un aptieciņas (FA-xx) ar grīdas zīmēm (SAFETY_ITEMS);
 * dzinēju platformas – mazas trīsstūra pārvietojamas (PL-*); spārnu doki (WD-*); astes doki +0,6 m; Bay 1 / Bay 2
 * uzraksti; A un C – A321 garums (+6,94 m priekšā spārnam), durvju ailas fizelāžā, pilotu kabīnes durvis, MP-C1.
 * v12: SR = Sauna (lāva, krāsns); aizmugurējā galley visās lidmašīnās (aiz L2/R2); mezanīna stūros datorgaldi (2 sēdoši
 * mehāniķi); Bay 1 / Bay 2 office – sēdošs Checkrunner (npc CR-BAY1/2); urbju automāts VM-DRILL pie 24. telpas ārsienas;
 * pacēlāji JK-<A|C>-<N|WL|WR|T> (augstums līdz atbalsta punktam, jackPointHeight).
 *
 * v13: Cleaning room (29) – platāka divviru aila, drenāžas reste, šļūtenes HOT WATER / COMPRESSED AIR, mops, spainis,
 * sūkļi; Paintshop (35) – krāsošanas kamera austrumu stūrī (nosūces režģi, pistoles), galdi, plaukti ar detaļām, krāsu
 * skapis; Composite workshop (1) – darbagaldi ar griešanas paklājiem, materiālu ruļļi, sagatavju plaukts, vakuuma
 * ratiņi, pievilkšanās stienis; PPE automāts VM-PPE pie Bay 2 office; elektropieslēguma lūkas EP-BAY1 / EP-BAY2.
 *
 * v14: Checkrunner galdi abos Bay office pagriezti ar muguru pret sienu – sēdošais skatās uz telpu, galds un monitors
 * priekšā, pieeja no telpas puses (talk – npc.CR-BAY1/2, kvests no darbu saraksta); Canteen (C1) – gara pašapkalpošanās
 * lete gar rietumu sienu ar paplātēm un ēdienu, self-checkout kase letes galā, 6 galdi ar ejām, ēdāji (diners);
 * tualetē aizņemta kabīne (aizvērtas durvis, occupied) un tēls pie pisuāra; Male lockers – duša (SH) un tualete (WC2)
 * blakus pirtij (SR), pirtī divi pērēji (bathers); 2. stāva birojos (13, 14, 15) – sēdoši biroja darbinieki.
 *
 * v15: C3 – ēdnīcas trauku mazgātava (flīžu grīda). Viena līnija gar dienvidu sienu, no durvīm (N siena) skatoties no
 * kreisās uz labo: netīro paplāšu galds → dziļa izlietne ar skalošanas dušu (pretī durvīm) → kupola tipa trauku
 * mazgājamā mašīna → tīro trauku plaukts; virs abiem galiem uzraksti. Starp durvīm un līniju ~4,4 m brīva eja.
 *
 * v16: elektropieslēguma lūkas (EP-BAY1/2) nedaudz paceltas ar slīpu apmali (bez sadursmes – pa tām var iet un braukt);
 * pilotu kabīnes (COCKPIT_PARTS): logu ailas fizelāžā ar caurspīdīgiem stikliem, divi krēsli, instrumentu panelis,
 * centrālā pults, starpsiena ar atvērtām durvīm u 3,9 (ieeja no salona); darbagaldi uz riteņiem darba zonās (WB-A2,
 * WB-C2, WB-B2, WB-E2 – pārvietojami); atkritumu tvertnes (WASTE-*: sarkana „Hazardous waste”, zaļa „General waste”).
 *
 * v17: kāpņu kolīzijas pēc redzamās konstrukcijas (vaigi, pakāpienu apakša, balsti – world/geom.js stairColliders; zem
 * augstajiem pakāpieniem var ieiet / tupus palīst); galda futbols TF-KA zem KA kāpnēm S2b ar 2 spēlētājiem; APU piekļuves
 * platformas APU-A / APU-C zem astes dokiem; astes kolīzijas pēc formas (TAIL_CONE_PARTS, TAILPLANE_PARTS, FIN_PARTS).
 *
 * v18: nožogota apkopes zona (FENCE-APK, x 55…60, z 60…70) ar atveramiem vārtiņiem (gates) – smērvielas pistoles ASG33
 * un melni šķidrumu savākšanas trauciņi ir atsevišķi paņemami (pickables); eja K5 apiet zonu rietumos. Atkritumu
 * tvertnes – pārvietojamas (MOVABLE_TYPES.wasteBin, satver aiz roktura, sasveras uz riteņiem). Avārijas duša (ESHOWER),
 * urbju automāts pārcelts pie 24. telpas austrumu sienas, pirmās palīdzības stacija (FAS-1), šļūtenes rullis pie kolonnas.
 * Lidmašīnu krāsojumi (aircraft[].livery). 2. stāvā: 19 – priekšnieka kabinets, 18 – Finance (aizvērtas durvis, lieli
 * logi uz gaiteni), 15 – QA, 10 – Breakroom, 2 – CEO, 3 – Marketing; violets paklājs gaitenī K (carpets); „Employee of
 * the Year” galerija. Plānos (scripts/export-plans.mjs) – iespējamā security gate vieta (proposals, spēlē nav).
 *
 * v19 (docs/plans/plan-1st-floor - updated2.png, plan-2nd-floor - updated2.png): 2. stāva ziemeļu korpuss pārplānots
 * (HR, CEO 5. telpā, liela L1 Lounge zona, šaurāka KB, garderobe 8, slepenā istaba 12b, tualete 29, Material planners 14/14b,
 * Facility supervisor 16, šaurāks 19, IT Office A); ģērbtuve – plaša duša SH, 2 tualetes WC2/WC2b, bez priekštelpas;
 * 34 sadalīta (34b – salona detaļu noliktava); galerijā darba stūri. 1. stāvā: 3. telpa slēgta, dienvidu ārdurvis
 * noņemtas, personāla ieeja – 20E austrumu durvis, GSE plaukti. Nekustīgas ieejas platformas pie A un C R2/L2 durvīm
 * (EP-*: klājs sliekšņa augstumā 2,9 m, 0,34 m sprauga durvju vērtnei; durvis atver ar E).
 *
 * v21: Mechanics room 14 – sēdoši mehāniķi, ekrāni (motociklu katalogs, izdomātas apkopes rokasgrāmatas), 12 „Dirty Dozen”
 * plakāti, Bay 2 projekta lapa; visa ārpuse zila (render/world.js exteriorSkins, vārtu ārējās skaldnes); Toolstore plaukti
 * (atslēgas, urbjmašīnas, jaukti); Breakroom 10 – 2 ledusskapji, tvertne, paklājs KS; evolūcijas plakāti gaitenī K4;
 * 2. stāva biroju iekšējie logi Finance stilā, front desk L1, lāčāda pacelta, pelēks linolejs, HR kūka, Facility rasējumi;
 * Interior workshop (šujmašīnas, āda / audumi, paklāju ruļļi, 2 griezēji); Bay 2 (C) pacelta par BAY2_LIFT (stabilizators
 * zem TD-C), R2/L2 platformas ar paceļamu klāju (world/liftDecks.js) un noņemamām galerijas margām (RAIL-*); pirts bez
 * loga, flīzes, tvaiks, dziesmas un divas latviešu atziņas.
 *
 * v22: 31 – Paintshop Supervisor (galds ar datoru, sēdošs vadītājs, papīru kaudzes, eļļas gleznas ar lidmašīnām); 33b ziemeļu
 * durvis aizmūrētas (ieeja – no zāles caur 33c); eja P2 (x 62,25…71, z −7,3…0) – telpa ar koridora apdari (baltas sienas,
 * nevis zilā ārpuse) un plaukti „Serviceable” / „Unserviceable → To Composite Workshop”; SMW office liela aila → fiksēts logs
 * ar rāmi (ieeja – durvis no Sheetmetal workshop 24); R2/L2 platformas pārvietojamas ar brigādi (src/game/platformCrew.js).
 *
 * v25: 2. stāva Office 13 – durvis aizvērtas, iekšā fona aina (mapes, kaste „Definitely Not Paperwork”, žalūzijas nolaižas,
 * kad spēlētājs no gaiteņa ieskatās logā; src/game/office13.js); recepcioniste L1 runā Friends atsauces un angāra jokus.
 *
 * Rediģēšana: maini skaitļus šeit un pārlādē lapu; `npm test` / `npm run check` pārbauda atstarpes,
 * kāpnes, ejas un kvesta maršrutu. Spēlē: T – skats no augšas ar izmēriem.
 */

import { SEATED_LOOKS, AMBIENT_LOOKS } from '../config/characters.js';

export const LAYOUT_VERSION = 'H04-v23-2026-12-06';

export const LEVELS = { y: [0, 4.5], storey: 4.5, slabThickness: 0.3 };

/** Mērogs un pieņēmumi (rāda skatā no augšas un F2 atskaitē). */
export const SCALE_NOTES = {
  drawingScale: { floor2: 0.157, floor1: 0.166, unit: 'm/px', source: 'A320 kontūras rasējumā' },
  drawingHall: { x: 53, z: 90 },
  annexFactor: 0.83,
  hallStretch: { x: 61 / 56, z: 110 / 108 },
};

// ---------------------------------------------------------------------------------------------
// Palīgi telpu aprakstam. side: 'N' (z min), 'S' (z max), 'W' (x min), 'E' (x max).
// at – absolūtā koordināta gar sienu (N/S sienām – x, W/E sienām – z).
const door = (side, at, w = 1.0, h = 2.1, extra = {}) => ({ kind: 'door', side, at, w, h, ...extra });
const win = (side, at, w = 1.8, h = 1.4, sill = 0.9, extra = {}) => ({ kind: 'window', side, at, w, h, sill, ...extra });
const gap = (side, at, w, h = 3.0) => ({ kind: 'gap', side, at, w, h });
// Telpas nosaukums nav šeit: tas ir valodu failos ar atslēgu world.room.<līmenis>.<id> (src/i18n/i18n.js, roomKey).
// { label: false } – telpas daļa (L veida telpām, gaiteņu paplašinājumiem) bez uzraksta uz grīdas.
const room = (id, level, x, z, openings = [], extra = {}) => ({ id, level, x, z, openings, ...extra });

// ---------------------------------------------------------------------------------------------
// Telpas: numuri un izkārtojums no rasējumiem (1. stāvs – "H041st floor.png", 2. stāvs – "H04 2nd floor.png").
// floor: 'vinyl' – tumši zils linolejs (biroji, atpūtas telpas – kā foto); pārējās – gaišs epoksīds.
const ROOMS_L0 = [
  // Ziemeļu korpuss (plan-1st-floor - UPDATED.png)
  room('24', 0, [0, 12], [-19.9, 0], [door('W', -2.75, 3, 3.5), door('E', -16, 1.0), door('E', -10.7, 3.8, 3), door('E', -6.6), door('S', 6, 4, 4), win('N', 3.25), win('N', 8.7), win('W', -16.6), win('W', -9.95)]),
  // v22: lielā aila uz gaiteni K → fiksēts stikla logs ar rāmi (frame); ieeja – durvis no 24 (24 E @ z −16)
  room('SMW', 0, [12, 19.3], [-19.9, -12.95], [win('S', 15.65, 3.7, 1.9, 0.7, { frame: true }), win('N', 14.15)]),
  room('25', 0, [19.3, 30.5], [-19.9, -12.95], [door('S', 28.3), win('N', 23.95)]),
  room('28', 0, [30.5, 34.85], [-19.9, -12.95], [door('S', 32.7), win('N', 32.7, 1.2)]),
  // v13: Cleaning room – paplašināta divviru aila 2,4 × 2,5 m (bija 1,0 × 2,1); id – durvju modelim (render/world.js)
  room('29', 0, [34.85, 42.5], [-19.9, -12.95], [door('S', 38.65, 2.4, 2.5, { id: 'cleaning-door', leaves: 2 }), win('N', 38.65, 1.2, 0.8, 1.6)]),
  room('31', 0, [42.5, 51.2], [-19.9, -12.95], [door('S', 46.85), door('E', -16), win('N', 44.65), win('N', 49)], { floor: 'vinyl' }),
  room('35', 0, [51.2, 71], [-19.9, -12.95], [door('S', 54.45), door('S', 67.25), win('N', 55.55), win('N', 60.45), win('N', 66)]),
  room('K', 0, [12, 71], [-12.95, -7.3], [gap('S', 15.8, 7.4), gap('S', 66.65, 6)]),
  room('26', 0, [19.6, 34.85], [-7.3, 0], [door('S', 27.15, 4.5, 3.5), door('N', 27.25)]),
  room('30', 0, [34.85, 50.1], [-7.3, 0], [door('S', 42.5, 4.2, 3.5), door('N', 42.5)]),
  // Mechanics room (L veida: 32 + 32b) un Bay 1 office (33 + 33b + izbūve zālē 33c)
  room('32', 0, [50.1, 53.4], [-7.3, 0], [door('S', 51.6, 1.6)]),
  room('32b', 0, [53.4, 56.1], [-7.3, -4.6], [door('N', 54.3, 0.9), gap('W', -5.95, 2.6)], { label: false }),
  // v22: 33b ziemeļu durvis (no gaiteņa K) aizmūrētas – ieeja Bay 1 office tikai no zāles caur 33c (W durvis)
  room('33b', 0, [56.1, 62.25], [-7.3, -4.6], [gap('S', 59.15, 6.0)], { label: false }),
  room('33', 0, [53.4, 62.25], [-4.6, 0], [gap('S', 58.2, 8.0, 2.6)]),
  // v22: eja P2 (starp 33 un 3, no zāles uz gaiteni K) – koridors ar tādu pašu apdari kā K (iekšsienas, gaiša grīda); atveres
  // – K dienvidu aila un zāles sienas aila (hallOpenings P2)
  room('P2', 0, [62.25, 71], [-7.3, 0], [], { corridor: true }),
  room('33c', 0, [54.2, 62.2], [0, 2.3], [door('W', 1.15, 1.0), win('S', 59, 2.5, 1.2, 1)], { label: false }),
  // Austrumu korpuss
  room('1', 0, [71, 84.3], [-19.9, -9.95], [door('N', 77.65, 1.8, 2.4), door('W', -11.45, 1.2), win('N', 73.5), win('N', 81.8), win('E', -14.95)]),
  room('2', 0, [77.65, 84.3], [-9.95, 0], [door('W', -5), win('E', -5)]),
  // v19 (plan-1st-floor - updated2.png): 3. telpa – durvis uz 1. telpu un uz ejas P2 pusi aizvērtas, durvis uz KA noņemtas
  room('3', 0, [71, 77.65], [-9.95, 0], [door('N', 74.3, 1.0, 2.1, { closed: true }), door('W', -4.4, 1.0, 2.1, { closed: true })]),
  room('KA', 0, [71, 84.3], [0, 9.6], [door('W', 6.75, 1.4, 2.4), door('S', 79.5, 1.2), win('E', 7.15)]),
  room('WC', 0, [71, 84.3], [9.6, 14.25], [win('E', 12, 1.2, 0.8, 1.5)]),
  room('4', 0, [71, 84.3], [14.25, 24.45], [door('W', 19.35), win('W', 16.95, 3.3, 1.1, 1.15), win('E', 19.35, 1.2, 0.8, 1.5)], { floor: 'vinyl' }),
  room('5', 0, [71, 84.3], [24.45, 29.55], [door('W', 27, 1.0, 2.1, { closed: true })]),
  room('8', 0, [71, 84.3], [29.55, 35.65], [door('W', 32.6, 1.0, 2.1, { closed: true }), win('E', 32.6, 1.2)]),
  room('11', 0, [71, 84.3], [35.65, 39.7], [door('W', 37.7), door('S', 79.1, 1.0, 2.1, { id: 'toolstore-11', access: 'toolstore' }), win('E', 37.7, 1.2)]),
  room('12', 0, [71, 84.3], [39.7, 58.05], [door('W', 48.9, 2, 2.4, { id: 'toolstore-main', access: 'toolstore' }), win('E', 43.8), win('E', 48.9), win('E', 54), win('W', 44.8, 2, 1.2, 1)], { floor: 'vinyl' }),
  room('13', 0, [77.65, 84.3], [58.05, 66.2], [door('W', 62.15)]),
  room('14', 0, [71, 84.3], [66.2, 74.35], [door('W', 70.3, 1.2), win('W', 72.3, 2, 1, 1), win('E', 70.3)]),
  room('15', 0, [71, 84.3], [74.35, 82.7], [door('W', 77.4), win('E', 77.4)]),
  room('16', 0, [71, 84.3], [82.7, 98.8], [door('W', 89.65, 2, 2.4), win('E', 84.55), win('E', 89.65), win('E', 94.7)]),
  room('17', 0, [71, 84.3], [98.8, 105.95], [door('W', 102.35)]),
  // Dienvidu korpuss
  room('22', 0, [0, 5.45], [110, 115.8], [door('N', 2.7, 1.2)]),
  room('23', 0, [0, 5.45], [115.8, 123.3], [door('E', 119.55), door('W', 119.55, 1.2)]),
  // v19 (updated2): South lobby, Warehouse un GSE ārdurvis dienvidu sienā noņemtas (vietā logi), durvis GSE ↔ 20E noņemtas;
  // personāla ieeja – 20E austrumu ārdurvis (personnel: true – plānos bulta „PERSONNEL ENTRANCE”)
  room('L', 0, [5.45, 21.8], [110, 123.3], [gap('N', 13.6, 3), win('S', 8.7), win('S', 13.6), win('S', 18.5)]),
  room('21', 0, [21.8, 45.75], [110, 123.3], [door('N', 33.75, 2, 3), door('W', 116.65, 1.2), win('N', 30.5, 3, 1.2, 1), win('S', 26.15), win('S', 33.75), win('S', 41.4)]),
  room('20', 0, [45.75, 61], [110, 123.3], [gap('N', 55.3, 7.8, 4), win('S', 50.1), win('S', 57.75)]),
  // Bijusī 20. telpas austrumu daļa – atvērta uz zāli (zem galerijas), ar ārdurvīm (v19 – personāla ieeja)
  // v20: caurlaižu punkts ārā pāri gājēju pārejai (outdoor – ārpus ēkas; h – sienu augstums; exterior – ārējās apdares krāsa)
  room('CP', 0, [72, 82], [138, 146], [door('N', 77, 1.6, 2.2), door('S', 77, 1.6, 2.2), win('E', 142, 1.6, 1.0, 1.1), win('W', 140, 1.4, 1.0, 1.1), win('S', 80.9, 1.2, 0.9, 1.2)],
    { floor: 'tile', h: 3.2, outdoor: true, exterior: 0x1f5fbf }),
  room('20E', 0, [61, 71], [110, 123.3], [gap('N', 66, 9.8, 4.2), door('E', 114.9, 3, 3.5, { personnel: true }), win('E', 111.65, 1.5), win('E', 119.75, 1.7), win('S', 66)], { label: false }),
];

// 2. stāvs (plan-2nd-floor - updated.png; v19 – plan-2nd-floor - updated2.png)
// v19 ziemeļu korpuss: 2 – HR, 5 – CEO, L1 Lounge – liela L/T veida atpūtas zona (L1, L1a, L1b, L1c) no 2./3. telpas līdz
// 28./29. telpai un uz ziemeļiem līdz ārsienai; KB sašaurināta (atvērta uz L1c), aiz tās 8 – garderobe, 12b – slepenā
// istaba (ieeja tikai no 12. biroja); 29 – tualete (durvis no L1b); 14 – Material planners (paplašināta uz austrumiem zem
// 16.), 16 – Facility supervisor, 19 – Maintenance director office (sašaurināta no rietumiem), A – IT Office.
const ROOMS_L1 = [
  // v21: HR, Marketing, CEO, biroji 12/13/15/28/11/14/16/19, IT un Engineering – lieli iekšējie logi Finance stilā (palodze 0,6 m,
  // augstums 1,7 m) abpus durvīm pret gaiteni / atpūtas zonu / galeriju; Meeting room 6/7 sienas paliek bez iekšējiem logiem
  room('2', 1, [0, 6.55], [-19.9, -9.95], [door('E', -11.6), win('N', 3.25), win('W', -17.45), win('W', -12.45), win('E', -12.72, 0.9, 1.7, 0.6), win('E', -10.5, 0.9, 1.7, 0.6)], { floor: 'vinyl' }),
  room('3', 1, [0, 6.55], [-9.95, -5], [door('E', -7.45), win('W', -7.45), win('E', -9, 1.2, 1.7, 0.6), win('E', -5.95, 1.2, 1.7, 0.6)], { floor: 'vinyl' }),
  room('6/7', 1, [0, 15.25], [-5, 0], [door('N', 10.25), win('W', -2.5), win('S', 4.0, 2.5, 1.4, 1), win('S', 11.0, 2.5, 1.4, 1)], { floor: 'vinyl' }),
  room('5', 1, [6.55, 12.5], [-19.9, -13.3], [door('S', 10.35), win('N', 9.5), win('S', 8, 1.6, 1.7, 0.6), win('S', 11.7, 1.2, 1.7, 0.6)], { floor: 'vinyl' }),
  room('L1c', 1, [12.5, 18.9], [-19.9, -13.3], [gap('S', 15.7, 6.4), win('N', 15.7)], { floor: 'vinyl', label: false }),
  room('L1a', 1, [6.55, 18.9], [-13.3, -9.95], [gap('S', 12.725, 12.35), gap('E', -11.625, 3.35)], { floor: 'vinyl', label: false }),
  room('L1', 1, [6.55, 23.95], [-9.95, -5], [gap('S', 19.6, 8.7)], { floor: 'vinyl' }),
  room('L1b', 1, [15.25, 23.95], [-5, 0], [win('S', 17.4, 2.5, 1.4, 1), win('S', 21.6, 2.5, 1.4, 1)], { floor: 'vinyl', label: false }),
  room('KB', 1, [18.9, 27.3], [-19.9, -13.3], [gap('W', -18.15, 3.5), win('N', 23.95)]),
  room('KBe', 1, [27.3, 32.4], [-19.9, -16.5], [gap('W', -18.2, 3.4), win('N', 29.85, 1.2)], { label: false }),
  room('8', 1, [27.3, 32.4], [-16.5, -13.3], [gap('S', 29.85, 3.0, 2.4)], { floor: 'vinyl' }),
  room('12b', 1, [32.4, 35.95], [-19.9, -13.3], [door('E', -17.9, 1.0), win('N', 34.2, 1.2)], { floor: 'vinyl' }),
  room('12', 1, [35.95, 41.4], [-19.9, -13.3], [door('S', 38.65), win('N', 38.65), win('S', 36.95, 1.6, 1.7, 0.6), win('S', 40.35, 1.6, 1.7, 0.6)], { floor: 'vinyl' }),
  // v25: Office 13 – „aizdomīgais birojs”: durvis vienmēr aizvērtas, iekšā aina ar žalūzijām (src/game/office13.js)
  room('13', 1, [41.4, 49], [-19.9, -13.3], [door('S', 45.2, 1.0, 2.1, { closed: true }), win('N', 45.2), win('S', 43, 1.8, 1.7, 0.6), win('S', 47.4, 1.8, 1.7, 0.6)], { floor: 'vinyl' }),
  room('15', 1, [49, 55.55], [-19.9, -13.3], [door('S', 52.3), win('N', 52.3), win('S', 50.6, 1.6, 1.7, 0.6), win('S', 54, 1.6, 1.7, 0.6)], { floor: 'vinyl' }),
  // v18: Finance – durvis aizvērtas, abpus durvīm lieli logi (palodze 0,6 m, augstums 1,7 m) uz gaiteni K
  room('18', 1, [55.55, 61], [-19.9, -13.3], [door('S', 58.3, 1.0, 2.1, { closed: true }), win('S', 56.6, 1.6, 1.7, 0.6), win('S', 59.95, 1.8, 1.7, 0.6), win('N', 58.3)], { floor: 'vinyl' }),
  room('K', 1, [18.9, 61], [-13.3, -9.95], [gap('S', 21.425, 5.05)]),
  room('K3', 1, [61, 64.4], [-19.9, -9.95], [gap('W', -11.6, 3.3), gap('S', 62.7, 3.3), win('N', 62.7, 1.5)], { label: false }),
  room('A', 1, [64.4, 71], [-19.9, -9.95], [door('S', 67.85, 2, 2.1), win('N', 67.7), win('S', 65.6, 1.6, 1.7, 0.6), win('S', 70, 1.4, 1.7, 0.6)], { floor: 'vinyl' }),
  room('C1', 1, [71, 84.3], [-19.9, -9.95], [win('N', 73.5), win('N', 78.45), win('N', 81.8), win('E', -16.6)], { floor: 'vinyl' }),
  room('C2', 1, [74.4, 84.3], [-9.95, -5.4], [gap('N', 79.35, 9.7), win('E', -7.7)], { floor: 'vinyl', label: false }),
  room('C3', 1, [74.4, 84.3], [-5.4, 0], [door('N', 81.6), win('E', -2.7)], { floor: 'tile' }), // v15: trauku mazgātava
  room('K2', 1, [61, 74.4], [-9.95, -6.65], [door('E', -8, 1.6), gap('S', 72.7, 3.2)], { label: false }),
  room('28', 1, [23.95, 30.5], [-9.95, -5], [door('N', 27.25), win('N', 25.4, 1.6, 1.7, 0.6), win('N', 29.1, 1.6, 1.7, 0.6)], { floor: 'vinyl' }),
  room('29', 1, [23.95, 30.5], [-5, 0], [door('W', -2.2), win('S', 27.25, 1.2, 0.6, 1.6)], { floor: 'tile' }),
  room('KS', 1, [30.5, 35.95], [-9.95, -5], [gap('N', 33.2, 5.4)], { label: false }),
  room('10', 1, [30.5, 35.95], [-5, 0], [door('N', 33.2), win('S', 33.2, 2.5, 1.4, 1)], { floor: 'vinyl' }),
  room('11', 1, [35.95, 41.4], [-9.95, 0], [door('N', 38.65), win('S', 38.65, 2.5, 1.4, 1), win('N', 36.95, 1.6, 1.7, 0.6), win('N', 40.35, 1.6, 1.7, 0.6)], { floor: 'vinyl' }),
  room('14', 1, [41.4, 52.3], [-9.95, 0], [door('N', 46.85, 1.2), win('S', 44.1, 2.5, 1.4, 1), win('S', 49.55, 2.5, 1.4, 1), win('N', 43.6, 2.4, 1.7, 0.6), win('N', 49.8, 2.4, 1.7, 0.6)], { floor: 'vinyl' }),
  room('14b', 1, [52.3, 57.9], [-6.65, 0], [gap('W', -4.0, 4.0), win('S', 55.1, 2.5, 1.4, 1)], { floor: 'vinyl', label: false }),
  room('16', 1, [52.3, 61], [-9.95, -6.65], [door('N', 56.65), win('N', 54.2, 1.8, 1.7, 0.6), win('N', 59, 1.8, 1.7, 0.6)], { floor: 'vinyl' }),
  room('19', 1, [57.9, 71], [-6.65, 0], [door('N', 62.6), win('S', 60.4, 2.5, 1.4, 1), win('S', 68.4, 2.5, 1.4, 1), win('N', 61.55, 0.8, 1.7, 0.6), win('N', 64.25, 1.6, 1.7, 0.6)], { floor: 'vinyl' }),
  room('KA', 1, [74.4, 84.3], [0, 7.2], [door('W', 2.7, 1.2), win('E', 4.5)]),
  room('K4', 1, [71, 74.4], [-6.65, 20.35], [], { label: false }),
  // v19 (updated2): Male lockers – priekštelpa LA noņemta; plaša dušas telpa SH (ieeja no ģērbtuves 24, no tās – pirts SR),
  // divas tualetes kabīnes WC2 / WC2b gar austrumu sienu (durvis no ģērbtuves); ģērbtuve 24 sniedzas līdz SH/SR sienai.
  room('SH', 1, [74.4, 78.85], [7.2, 11.8], [door('S', 76.6, 1.0)], { floor: 'tile' }),
  // v21: pirts logs aizmūrēts (siena), flīžu grīda
  room('SR', 1, [78.85, 84.3], [7.2, 11.8], [door('W', 10.3)], { floor: 'tile' }),
  room('WC2', 1, [81.9, 84.3], [11.8, 13.9], [door('W', 12.85, 0.8)], { floor: 'tile' }),
  room('WC2b', 1, [81.9, 84.3], [13.9, 16.0], [door('W', 14.95, 0.8)], { floor: 'tile', label: false }),
  room('24', 1, [74.4, 81.9], [11.8, 20.35], [door('W', 18)]),
  room('24b', 1, [81.9, 84.3], [16.0, 20.35], [gap('W', 18.175, 4.35), win('E', 18.2)], { label: false }),
  // v19 (updated2): 34 sadalīta – ziemeļu daļa Interior workshop (sūknis, darba drēbes), dienvidu daļa 34b – salona detaļu
  // noliktava (sēdekļi, paneļi, paklāji); durvis no galerijas uz 34b noņemtas, ieeja no 34 caur starpsienu.
  room('34', 1, [71, 84.3], [20.35, 40.1], [door('W', 27, 1.6, 2.4), door('N', 72.9, 1.5), door('S', 77.65, 1.6, 2.4), win('E', 23.45), win('E', 30.55), win('E', 37.0), win('W', 35.5, 3, 1.4, 1)]),
  room('34b', 1, [71, 84.3], [40.1, 65.2], [win('E', 44.8), win('E', 50.95), win('E', 57.05), win('W', 48.9, 3, 1.4, 1), win('W', 57.05, 3, 1.4, 1)]),
  room('26', 1, [71, 84.3], [65.2, 83.5], [door('W', 74.35, 1.2, 2.1, { closed: true }), win('E', 69.25), win('E', 79.45), win('W', 69.25, 2.5, 1.7, 0.6), win('W', 72.25, 1.6, 1.7, 0.6)], { floor: 'vinyl' }),
  room('36', 1, [71, 84.3], [83.5, 100.85], [door('W', 91.65, 1.2, 2.1, { closed: true }), win('E', 87.6), win('E', 96.75)]),
  room('X', 1, [71, 84.3], [100.85, 105.95], [door('W', 103.4, 1.0, 2.1, { closed: true })]),
];

// ---------------------------------------------------------------------------------------------
// Ekipējums. Tipu noklusējuma izmēri; katram objektam izmērus var pārrakstīt ar `over`.
export const EQUIPMENT_TYPES = {
  platform: { name: 'Apkopes platforma', w: 4.0, d: 2.0, h: 2.4, deckH: 1.3, dock: true },
  toolCart: { name: 'Instrumentu ratiņi', w: 1.0, d: 0.6, h: 1.0 },
  workbench: { name: 'Darbagalds', w: 2.0, d: 0.8, h: 0.95 },
  shelf: { name: 'Plaukts', w: 2.7, d: 1.0, h: 3.0 },
  partsBin: { name: 'Detaļu kastes uz paletes', w: 1.2, d: 0.8, h: 0.9 },
  wheelStand: { name: 'Riteņu statīvs', w: 1.4, d: 0.8, h: 1.4 },
  board: { name: 'Darba uzdevumu dēlis', w: 1.5, d: 0.12, h: 2.0 },
  controlPanel: { name: 'Vārtu vadības pults', w: 0.6, d: 0.3, h: 1.6 },
  sink: { name: 'Gara izlietne (nerūsējošs tērauds)', w: 4.0, d: 0.6, h: 0.9 },
  toolCounter: { name: 'Instrumentu plaukts / galds (variant: drill, torque, toolbox)', w: 1.8, d: 0.6, h: 1.0 },
  quarantineBin: { name: 'Bojāto instrumentu kaste', w: 0.7, d: 0.5, h: 0.8 },
  clothesRack: { name: 'Darba drēbju plaukts', w: 1.6, d: 0.6, h: 1.8 },
  lockers: { name: 'Skapīši', w: 3.2, d: 0.5, h: 2.0 },
  // Mēbeles (furniture – atstarpe līdz citiem objektiem ≥ furnitureGap, nevis equipmentToEquipment).
  // desk: galds ar datoru (monitors pie aizmugures −v malas) un krēsls priekšā (+v); d ietver krēsla vietu.
  desk: { name: 'Rakstāmgalds ar datoru un krēslu', w: 1.6, d: 1.4, h: 1.25, furniture: true },
  diningTable: { name: 'Galds ar krēsliem', w: 1.8, d: 1.8, h: 0.95, furniture: true },
  meetingTable: { name: 'Sanāksmju galds ar krēsliem', w: 2.6, d: 1.8, h: 0.95, furniture: true },
  vending: { name: 'Kafijas / uzkodu automāts (variant: coffee, snacks)', w: 0.9, d: 0.8, h: 1.9, furniture: true },
  fileCabinet: { name: 'Dokumentu skapis', w: 0.9, d: 0.6, h: 1.3, furniture: true },
  // v11 – telpu iekārta. wall: true – piekārts pie sienas (atstarpes ar mēbelēm neprasa); mountY – apakšmala;
  // noCollide – tikai attēls; colliders – vairākas sadursmju kastes (kabīnēs var ieiet).
  toiletCubicles: { name: 'Tualetes kabīnes ar podiem', w: 3.9, d: 1.7, h: 2.0, furniture: true },
  urinals: { name: 'Pisuāri', w: 2.4, d: 0.45, h: 1.3, furniture: true },
  washbasins: { name: 'Izlietnes ar spoguļiem', w: 2.8, d: 0.55, h: 0.9, furniture: true },
  kitchenCounter: { name: 'Darba virsma ar izlietni un mikroviļņu krāsnīm', w: 4.2, d: 0.65, h: 0.92, furniture: true },
  smBench: { name: 'Lokšņu metāla darbagalds', w: 2.4, d: 1.2, h: 0.95 },
  sheetRack: { name: 'Materiālu (lokšņu) plaukts', w: 3.0, d: 0.9, h: 2.2 },
  metalBrake: { name: 'Lokšņu liekšanas prese', w: 2.6, d: 0.9, h: 1.3 },
  metalShear: { name: 'Giljotīnas šķēres', w: 1.8, d: 1.0, h: 1.2 },
  toolBoard: { name: 'Instrumentu dēlis pie sienas', w: 2.0, d: 0.06, h: 2.2, mountY: 1.0, wall: true },
  poster: { name: 'Retro plakāts', w: 0.8, d: 0.03, h: 2.4, mountY: 1.3, wall: true, noCollide: true },
  wireShelf: { name: 'Plaukts ar zemējuma vadiem', w: 2.0, d: 0.5, h: 2.1, furniture: true },
  bondingStation: { name: 'Bonding Station (ESD zemēšana)', w: 1.2, d: 0.1, h: 2.2, mountY: 0.8, wall: true },
  // v12 – sauna (SR), urbju automāts, lidmašīnu pacēlāji
  saunaBench: { name: 'Divpakāpju koka lāva ar atzveltni pie sienas', w: 3.6, d: 1.2, h: 1.5, furniture: true },
  saunaStove: { name: 'Pirts krāsns ar akmeņiem un koka aizsargmargu', w: 0.9, d: 0.9, h: 1.1, furniture: true },
  drillVending: { name: 'Urbju (drill bits) izsniegšanas automāts', w: 1.0, d: 0.8, h: 2.0, furniture: true },
  // Trīskāju hidrauliskais pacēlājs (tripod jack). h – pacelšanas augstums līdz atbalsta punktam (pielāgojams,
  // minH…maxH); w = d = trīskāja pamatnes diametrs. jack: true – stāv zem lidmašīnas (validate.js: tikai zemās daļas).
  // v13 – Cleaning room, Paintshop, Composite workshop, PPE, grīdas lūkas. flush: true – vienā līmenī ar grīdu
  // (staigājams, bez sadursmes; validate.js tam neprasa atstarpes līdz citiem objektiem un lidmašīnām).
  floorDrain: { name: 'Drenāžas reste grīdā', w: 0.8, d: 0.8, h: 0.02, flush: true, noCollide: true },
  // v16: lūka nedaudz pacelta virs grīdas (slīpa apmale, vāka augša 2,3 cm) – vizuāli atdalās, bet pa to var iet un braukt
  floorHatch: { name: 'Elektropieslēguma lūka grīdā (GPU 400 Hz)', w: 1.0, d: 1.0, h: 0.025, flush: true, noCollide: true },
  hoseReel: { name: 'Šļūtenes spole pie sienas (variant: hot, air)', w: 0.9, d: 0.4, h: 1.8 },
  cleaningStation: { name: 'Mops, spainis ar presi un sūkļu plaukts', w: 1.7, d: 0.6, h: 1.6 },
  paintBooth: { name: 'Krāsošanas kamera (nosūces režģi, krāsošanas pistoles)', w: 6.9, d: 4.5, h: 3.2 },
  partsShelf: { name: 'Plaukts ar detaļām', w: 2.2, d: 0.6, h: 1.9 },
  paintBench: { name: 'Krāsotavas darba galds ar detaļu', w: 2.2, d: 1.0, h: 0.95 },
  paintCabinet: { name: 'Skapis ar krāsu bundžām', w: 1.8, d: 0.6, h: 2.0 },
  compositeBench: { name: 'Kompozītu detaļu darba galds ar griešanas paklāju', w: 2.4, d: 1.2, h: 0.95 },
  materialRolls: { name: 'Materiālu ruļļu statīvs', w: 2.6, d: 0.8, h: 1.9 },
  blankShelf: { name: 'Sagatavju plaukts', w: 2.4, d: 0.6, h: 2.0 },
  vacuumCart: { name: 'Vakuuma aprīkojuma ratiņi', w: 0.9, d: 0.6, h: 1.15 },
  pullUpBar: { name: 'Pievilkšanās trenažieris ar stieni', w: 1.4, d: 0.8, h: 2.5 },
  ppeVending: { name: 'PPE izsniegšanas automāts (ķiveres, cimdi, austiņas)', w: 1.8, d: 0.95, h: 2.1, furniture: true },
  // v14 – ēdnīca, duša, atsevišķa tualete
  serveryCounter: { name: 'Pašapkalpošanās lete ar ēdienu, paplātēm un aizsargstiklu', w: 6.6, d: 0.8, h: 1.45, furniture: true },
  selfCheckout: { name: 'Self-checkout kase (ekrāns, karšu termināls, paplātes plaukts)', w: 0.8, d: 0.7, h: 1.6, furniture: true },
  showerStall: { name: 'Dušas kabīne (paliktnis, dušas galva, aizkars)', w: 1.0, d: 1.0, h: 2.2, furniture: true, noCollide: true },
  wcSingle: { name: 'Tualetes pods ar izlietni', w: 0.9, d: 1.1, h: 1.0, furniture: true },
  // v15 – trauku mazgātava (C3): nepārtraukta līnija, segmenti – plānojumā (segments), zīmē render/propsV15.js
  dishLine: { name: 'Trauku mazgāšanas līnija (netīro paplāšu galds, izlietne ar skalošanas dušu, trauku mazgājamā mašīna, tīro trauku plaukts)', w: 5.35, d: 0.75, h: 2.0 },
  // v16 – atkritumu tvertnes uz riteņiem (variant: hazardous – sarkana „Hazardous waste”, general – zaļa „General waste”;
  // uzraksti vienmēr angliski, render/propsV16.js). furniture – starp blakus tvertnēm pietiek ar 0,7 m.
  wasteBin: { name: 'Atkritumu tvertne (240 l, riteņi aizmugurē)', w: 0.6, d: 0.74, h: 1.07, furniture: true },
  // v17 – galda futbols (w – no vārtiem līdz vārtiem, d – ar stieņu rokturiem abās pusēs; spēlētāji stāv garajās malās)
  tableFootball: { name: 'Galda futbols (8 stieņi, 2 spēlētāji)', w: 1.4, d: 1.1, h: 0.95, furniture: true },
  aircraftJack: { name: 'Lidmašīnas pacēlājs (trīskājis, dzeltens)', w: 1.4, d: 1.4, h: 3.0, jack: true, minH: 1.2, maxH: 5.2 },
  // v18 – apkopes zona, drošība, biroji (zīmē render/propsV18.js). within: '<id>' – objekts stāv cita objekta (nožogojuma)
  // iekšpusē: validate.js tam neprasa atstarpi līdz šim objektam.
  fenceEnclosure: { name: 'Nožogojums (sieta paneļi, stabi) ar vārtiņiem', w: 5.0, d: 10.0, h: 1.3 },
  greaseRack: { name: 'Smērvielas pistoļu statīvs (ASG33)', w: 2.4, d: 0.5, h: 1.85 },
  oilDisposal: { name: 'Konteiners „Fuel/Oil Disposal”', w: 1.4, d: 0.9, h: 1.2 },
  dripTrayRack: { name: 'Plaukts šķidrumu savākšanas trauciņiem', w: 1.3, d: 0.6, h: 1.05 },
  emergencyShower: { name: 'Avārijas duša ar acu skalotni', w: 0.7, d: 0.7, h: 2.45 },
  firstAidStation: { name: 'Pirmās palīdzības stacija (skapis, acu skalošana, defibrilators, nestuves)', w: 1.2, d: 0.5, h: 2.25, furniture: true },
  overheadHoseReel: { name: 'Ūdens šļūtenes rullis pie kolonnas (virs galvas)', w: 0.5, d: 0.45, h: 2.8, mountY: 2.15, wall: true },
  executiveDesk: { name: 'Vadītāja rakstāmgalds ar ādas krēslu', w: 2.4, d: 1.7, h: 1.25, furniture: true },
  bookcase: { name: 'Grāmatu plaukts', w: 2.0, d: 0.4, h: 2.2, furniture: true },
  bearRug: { name: 'Lāčāda uz grīdas', w: 1.9, d: 2.5, h: 0.25, flush: true, noCollide: true },
  rug: { name: 'Paklājs', w: 2.4, d: 1.7, h: 0.01, flush: true, noCollide: true },
  chessTable: { name: 'Neliels galdiņš ar šahu un diviem krēsliem', w: 1.7, d: 0.8, h: 0.95, furniture: true },
  coffeeCorner: { name: 'Kafijas stūrītis (lete, kafijas automāts, krūzes, ledusskapis)', w: 2.0, d: 0.6, h: 1.95, furniture: true },
  glassCabinet: { name: 'Stikla vitrīna ar viskija pudeli', w: 1.1, d: 0.45, h: 1.9, furniture: true },
  sofa: { name: 'Ādas dīvāns', w: 2.0, d: 0.9, h: 0.85, furniture: true },
  coffeeTable: { name: 'Žurnālgaldiņš', w: 1.1, d: 0.6, h: 0.45, furniture: true },
  textPoster: { name: 'Plakāts ar tekstu', w: 0.9, d: 0.03, h: 2.45, mountY: 1.2, wall: true, noCollide: true },
  mockupBoard: { name: 'Plakātu maketi pie sienas', w: 3.2, d: 0.05, h: 2.3, mountY: 0.9, wall: true, noCollide: true },
  swatchBoard: { name: 'Krāsu paraugu dēlis', w: 2.6, d: 0.05, h: 2.1, mountY: 0.9, wall: true, noCollide: true },
  marketingTable: { name: 'Mārketinga galds (krāsu vēdekļi, maketi, brošūras)', w: 2.4, d: 1.2, h: 0.95, furniture: true },
  rollupBanner: { name: 'Roll-up baneris', w: 0.85, d: 0.35, h: 2.05, furniture: true },
  moneyTable: { name: 'Naudas skaitīšanas galds ar banknošu saišķiem', w: 1.8, d: 0.9, h: 0.95, furniture: true },
  moneyPallet: { name: 'Naudas kaudze uz paletes', w: 1.2, d: 1.0, h: 1.25, furniture: true },
  safe: { name: 'Seifs', w: 0.8, d: 0.7, h: 1.4, furniture: true },
  employeeGallery: { name: '„Employee of the Year” galerija (ierāmēti NPC portreti)', w: 3.2, d: 0.06, h: 2.45, mountY: 1.05, wall: true, noCollide: true },
  // --- v20 (render/propsV20.js)
  conferenceTable: { name: 'Garš konferenču galds ar krēsliem visapkārt', w: 7.4, d: 2.8, h: 0.95, furniture: true },
  tvScreen: { name: 'Prezentāciju ekrāns pie sienas', w: 2.0, d: 0.06, h: 1.15, mountY: 1.1, wall: true, noCollide: true },
  whiteboard: { name: 'Tāfele (marķieru)', w: 2.0, d: 0.05, h: 1.2, mountY: 0.9, wall: true, noCollide: true },
  laundryShelf: { name: 'Plaukts ar salocītām darba drēbēm', w: 1.6, d: 0.5, h: 1.9, furniture: true },
  laundryBasket: { name: 'Veļas grozs', w: 0.65, d: 0.45, h: 0.6, furniture: true },
  garmentBench: { name: 'Ģērbtuves sols ar drēbēm', w: 2.0, d: 0.45, h: 0.5, furniture: true },
  storageRack: { name: 'Paletes plaukts (stāvplaukts) ar kastēm', w: 3.6, d: 1.1, h: 3.6 },
  partCradle: { name: 'Lidmašīnas detaļas statīvs / ratiņi (variant: engine, flap, gear)', w: 2.6, d: 4.2, h: 2.6 },
  aquarium: { name: 'Akvārijs uz skapīša', w: 2.0, d: 0.5, h: 1.45, furniture: true },
  esdTestTable: { name: 'ESD aproces pārbaudes galds (aproce, testeris, uzraksts)', w: 1.6, d: 0.8, h: 1.4, furniture: true },
  lruShelf: { name: 'Plaukts ar avionikas blokiem (LRU)', w: 2.0, d: 0.5, h: 2.0, furniture: true },
  longWorktable: { name: 'Garš darba galds', w: 4.0, d: 0.9, h: 0.95 },
  boxGroup: { name: 'Kastu grupa uz paletēm', w: 2.6, d: 1.0, h: 1.3 },
  guardPost: { name: 'Apsarga postenis (variant: id, wand)', w: 1.0, d: 1.2, h: 1.9, furniture: true },
  metalDetector: { name: 'Metāla detektora vārti (cilvēkiem)', w: 1.3, d: 0.7, h: 2.25, furniture: true },
  xrayScanner: { name: 'Mantu skeneris „Explosives Detection” ar padeves un saņemšanas rullīšiem', w: 1.1, d: 5.4, h: 1.75, furniture: true },
  glassBarrier: { name: 'Stikla barjera (kontroles līnija)', w: 1.2, d: 0.1, h: 1.1, furniture: true },
  cctvWall: { name: 'Videonovērošanas monitoru siena', w: 2.4, d: 0.08, h: 1.3, mountY: 1.0, wall: true, noCollide: true },
  flammableCabinet: { name: 'Uzliesmojošo vielu skapis (variant: flammable, corrosive)', w: 1.2, d: 0.6, h: 1.75, furniture: true },
  batteryBench: { name: 'Akumulatoru uzlādes galds', w: 2.4, d: 0.8, h: 1.25 },
  receptionDesk: { name: 'Reģistratūras lete', w: 2.6, d: 1.6, h: 1.15, furniture: true },
  // v23: ienākošo detaļu inspekcija (South lobby): galds ar palielināmo lampu un paplāti; apzīmētās kaudzes ar zīmi
  inspectionBench: { name: 'Ienākošo detaļu inspekcijas galds', w: 2.2, d: 0.8, h: 1.65, furniture: true },
  partsPile: { name: 'Detaļu kaudze ar zīmi (Serviceable / Unserviceable)', w: 1.0, d: 0.8, h: 1.6, furniture: true },
  plant: { name: 'Telpaugs podā', w: 0.55, d: 0.55, h: 1.4, furniture: true },
  lathe: { name: 'Virpa', w: 2.4, d: 0.9, h: 1.5 },
  millingMachine: { name: 'Frēzmašīna', w: 1.6, d: 1.4, h: 2.1 },
  ndtCart: { name: 'NDT ultraskaņas / virpuļstrāvu ratiņi', w: 0.9, d: 0.6, h: 1.3 },
  archiveShelf: { name: 'Arhīva plaukts ar mapēm', w: 2.4, d: 0.5, h: 2.2, furniture: true },
  hvacUnit: { name: 'Ventilācijas iekārta', w: 2.6, d: 1.4, h: 2.0 },
  plotter: { name: 'Plotteris (rasējumu printeris)', w: 1.6, d: 0.7, h: 1.2, furniture: true },
  calibrationBench: { name: 'Kalibrēšanas galds (dinamometru testeris, mērinstrumenti)', w: 2.4, d: 0.8, h: 1.3 },
  gpuCart: { name: 'Zemes barošanas bloks (GPU) uz ratiem', w: 1.4, d: 2.2, h: 1.4 },
  bench: { name: 'Sols', w: 1.8, d: 0.4, h: 0.45, furniture: true },
  // --- v21 (render/propsV21.js)
  toolShelf: { name: 'Instrumentu plaukts (variant: spanners, drills, mixed)', w: 2.0, d: 0.55, h: 2.0, furniture: true },
  fridge: { name: 'Ledusskapis', w: 0.75, d: 0.7, h: 1.85, furniture: true },
  pedalBin: { name: 'Atkritumu tvertne ar pedāli', w: 0.38, d: 0.38, h: 0.55, furniture: true },
  hfPlacard: { name: 'Human factors „Dirty Dozen” plakāts', w: 0.62, d: 0.03, h: 2.35, mountY: 1.45, wall: true, noCollide: true },
  projectSheet: { name: 'Projekta lapa uz korķa dēļa', w: 0.95, d: 0.03, h: 2.2, mountY: 1.05, wall: true, noCollide: true },
  timelinePoster: { name: 'Evolūcijas laika līnijas plakāts', w: 1.1, d: 0.03, h: 2.45, mountY: 1.0, wall: true, noCollide: true },
  blueprint: { name: 'Rasējums / shēma pie sienas (variant: hangar, water, air, electric)', w: 1.0, d: 0.03, h: 2.2, mountY: 1.0, wall: true, noCollide: true },
  sewingMachine: { name: 'Rūpnieciskā šujmašīna ar galdu un krēslu', w: 1.2, d: 1.3, h: 1.25, furniture: true },
  fabricRack: { name: 'Plaukts ar ādu un audumiem', w: 2.7, d: 0.8, h: 2.2, furniture: true },
  carpetRolls: { name: 'Paklāju ruļļi pret sienu', w: 1.8, d: 0.5, h: 2.2, furniture: true },
  carpetCut: { name: 'Uz grīdas izklāts paklājs (griež joslās)', w: 3.0, d: 1.6, h: 0.03, flush: true, noCollide: true },
  cakeTable: { name: 'Galds ar kūku un saldumiem', w: 1.6, d: 0.9, h: 1.0, furniture: true },
  frontDesk: { name: 'Reģistratūra ar lidmašīnu modeļiem', w: 2.6, d: 1.6, h: 1.15, furniture: true },
  // --- v22 (render/propsV22.js)
  oilPainting: { name: 'Ierāmēta eļļas glezna ar lidmašīnu (variant: sunset, storm, dusk, dawn)', w: 1.2, d: 0.06, h: 2.35, mountY: 1.4, wall: true, noCollide: true },
  paperTable: { name: 'Sānu galdiņš ar papīru kaudzēm un mapēm', w: 1.4, d: 0.7, h: 1.05, furniture: true },
  partsShelving: { name: 'Aviācijas detaļu plaukts ar uzrakstu (variant: serviceable, unserviceable)', w: 2.6, d: 0.7, h: 2.75 },
  // --- v26 (render/propsV26.js). Pie sienas: h – augšmala, mountY – apakšmala (virs grīdas).
  clothesline: { name: 'Veļas aukla (āķis sienā, statnis) ar grozu – Finance „žāvē” banknotes', w: 2.3, d: 1.0, h: 2.0, furniture: true, noCollide: true },
  hrBoard: { name: 'HR tāfele ar tabulu (Hired / Fired / Deserve to Be Fired) un svītriņām', w: 2.6, d: 0.05, h: 2.2, mountY: 0.85, wall: true, noCollide: true },
  certificateWall: { name: 'Ierāmēti sertifikāti (CAA / FAA stilā, izdomāti) un joku apbalvojumi', w: 2.2, d: 0.05, h: 2.25, mountY: 1.0, wall: true, noCollide: true },
  shipmentStack: { name: 'Jaunas tehnikas kastu kaudze (variant: tv, pc, monitor, mixed)', w: 1.6, d: 1.0, h: 1.7, furniture: true },
  retroOsPoster: { name: 'Retro operētājsistēmas plakāts (90. gadu darbvirsmas stilā)', w: 0.8, d: 0.03, h: 2.3, mountY: 1.15, wall: true, noCollide: true },
  floppyDisplay: { name: 'Ierāmēta disketju kolekcija', w: 0.9, d: 0.05, h: 1.95, mountY: 1.25, wall: true, noCollide: true },
  itSign: { name: 'Zīme „Have you tried turning it off and on again?”', w: 1.0, d: 0.03, h: 2.2, mountY: 1.7, wall: true, noCollide: true },
  nerdMat: { name: 'Kājslauķis „There’s no place like 127.0.0.1”', w: 1.2, d: 0.7, h: 0.015, flush: true, noCollide: true },
  plateDispenser: { name: 'Šķīvju ratiņi (šķīvju kaudze letes sākumā)', w: 0.55, d: 0.55, h: 1.0, furniture: true },
  // --- v28 (render/propsV28.js)
  itCableShelf: { name: 'IT piederumu plaukts: marķētas kastes un āķi ar USB-A/USB-C/HDMI/DisplayPort/Ethernet/Power vadiem', w: 2.0, d: 0.5, h: 2.2, furniture: true },
};

/** v18: nožogojuma sadursmes (lokāli: u – gar w, v – gar d): četras sienas, ziemeļu (−v) pusē aila vārtiņiem. */
function fenceColliders(w, d, h, gateU, gateW) {
  const t = 0.04;
  const y = [0, h];
  return [
    { u: [-w / 2, gateU - gateW / 2], v: [-d / 2 - t, -d / 2 + t], y },
    { u: [gateU + gateW / 2, w / 2], v: [-d / 2 - t, -d / 2 + t], y },
    { u: [-w / 2, w / 2], v: [d / 2 - t, d / 2 + t], y },
    { u: [-w / 2 - t, -w / 2 + t], v: [-d / 2, d / 2], y },
    { u: [w / 2 - t, w / 2 + t], v: [-d / 2, d / 2], y },
  ];
}

/** Tualetes kabīņu sadursmes: starpsienas, priekšējie paneļi ar durvju ailām, pods kabīnes aizmugurē. */
function cubicleColliders(w, d, n, doorW = 0.72, occupied = []) {
  const cw = w / n;
  const out = [];
  for (let i = 0; i <= n; i++) {
    const u = -w / 2 + i * cw;
    out.push({ u: [u - 0.025, u + 0.025], v: [-d / 2, d / 2], y: [0.15, 2.0] });
  }
  for (let i = 0; i < n; i++) {
    const a = -w / 2 + i * cw;
    const c = a + cw / 2;
    out.push({ u: [a, c - doorW / 2], v: [d / 2 - 0.05, d / 2], y: [0.15, 2.0] });
    out.push({ u: [c + doorW / 2, a + cw], v: [d / 2 - 0.05, d / 2], y: [0.15, 2.0] });
    out.push({ u: [c - 0.2, c + 0.2], v: [-d / 2, -d / 2 + 0.62], y: [0, 0.8] });
    // v14: aizņemta kabīne – durvis aizvērtas (aizbīdnis sarkans)
    if (occupied.includes(i)) out.push({ u: [c - doorW / 2, c + doorW / 2], v: [d / 2 - 0.05, d / 2], y: [0.15, 2.0] });
  }
  return out;
}

/** Krāsošanas kameras sadursmes: sānu sienas un aizmugure (režģu siena); priekša (+v) atvērta – iekšā var ieiet. */
function paintBoothColliders(w, d, h) {
  const t = 0.12;
  return [
    { u: [-w / 2, -w / 2 + t], v: [-d / 2, d / 2], y: [0, h] },
    { u: [w / 2 - t, w / 2], v: [-d / 2, d / 2], y: [0, h] },
    { u: [-w / 2, w / 2], v: [-d / 2, -d / 2 + 0.4], y: [0, h] },
  ];
}

// Sēdošo avioniķu izskats (krekls, bikses, āda; bez ķiveres – birojā)
const AVIONICS_LOOKS = SEATED_LOOKS.avionics;

// v12: sēdošs mehāniķis darba formā (kā OUTFITS.uniform, bet bez ķiveres pie galda) un Checkrunner – tumšs uzvalks,
// balts krekls, kaklasaite (seatedPerson render/props.js: tie / collar). v14: izskati – src/config/characters.js.
const MECHANIC_SEATED = SEATED_LOOKS.mechanic;
const CHECKRUNNER_LOOKS = SEATED_LOOKS.checkrunner;
// v14: 2. stāva biroju darbinieki (pārsvarā sievietes biroja apģērbā)
const OFFICE_LOOKS = SEATED_LOOKS.office;
// v14: Checkrunner sēž ar muguru pret sienu un skatās uz telpu (talk – pieejot no galda priekšas / monitora puses)
const CR = (look, id) => ({ seated: look, npc: { id, role: 'checkrunner', talk: true }, deskSign: 'world.checkrunner', facesRoom: true });

/** eq(id, tips, līmenis, x, z, rot°, {pārrakstījumi}) – x/z ir objekta centrs. */
const eq = (id, type, level, x, z, rot = 0, over = {}) => {
  const t = EQUIPMENT_TYPES[type];
  const base = { id, type, level, x, z, rot, w: t.w, d: t.d, h: t.h };
  if (t.deckH !== undefined) base.deckH = t.deckH;
  if (t.dock) base.dock = true;
  if (t.furniture) base.furniture = true;
  if (t.jack) base.jack = true;
  for (const k of ['mountY', 'wall', 'noCollide', 'flush']) if (t[k] !== undefined) base[k] = t[k];
  return { ...base, ...over };
};

// Retāk nekā foto: katrai lidmašīnai 2 dzinēju platformas (+ astes doks A un C), 1 ratiņi, 1 palete.
// Pārējais – gar sienām, ārpus ejām. Visas ejas – `keepClear` zemāk.
const EQUIPMENT = [
  eq('CP-1', 'controlPanel', 0, 0.6, 2.0, 90, { zone: 'vārti' }),

  // --- Ziemeļu instrumentu zona gar zāles sienu (z 0.2 … 2.2)
  eq('WB-N1', 'workbench', 0, 32, 0.8, 0, { zone: 'N-instrumenti' }),
  eq('WB-N2', 'workbench', 0, 39, 0.8, 0, { zone: 'N-instrumenti' }),
  eq('SH-N1', 'shelf', 0, 47, 0.75, 0, { zone: 'N-instrumenti' }),
  eq('TC-N1', 'toolCart', 0, 35.5, 1.0, 0, { zone: 'N-instrumenti' }),

  // --- Lidmašīna A (deguns pret vārtiem, aste mezanīna astes dokā, ass z 25). Dzinēju platformas – pārvietojamas
  // (MOVABLES, PL-*), zem spārniem – spārnu doki (STRUCTURES, WD-*); ratiņi un paletes aiz spārnu dokiem.
  eq('TC-A1', 'toolCart', 0, 53.6, 34.0, 0, { zone: 'A' }),
  eq('PB-A1', 'partsBin', 0, 53.6, 16.0, 0, { zone: 'A' }),

  // --- Lidmašīna B (vidū, deguns pret galeriju, aste pret vārtiem, ass z 55.2)
  eq('TC-B1', 'toolCart', 0, 23.4, 50.5, 0, { zone: 'B' }),
  eq('PB-B1', 'partsBin', 0, 23.4, 60, 0, { zone: 'B' }),

  // --- Lidmašīna C (deguns pret vārtiem, aste mezanīna astes dokā, ass z 85.4)
  eq('TC-C1', 'toolCart', 0, 53.6, 76.4, 0, { zone: 'C' }),
  eq('PB-C1', 'partsBin', 0, 53.6, 94.4, 0, { zone: 'C' }),

  // --- v16: darbagaldi uz riteņiem darba zonās pie lidmašīnām (pārvietojami – MOVABLE_FROM_EQUIPMENT, stumj ar E/W)
  eq('WB-A2', 'workbench', 0, 15.5, 32.6, 0, { zone: 'A', note: 'A deguna darba zona (Bay 1)' }),
  eq('WB-C2', 'workbench', 0, 15.5, 78.2, 0, { zone: 'C', note: 'C deguna darba zona (Bay 2)' }),
  eq('WB-B2', 'workbench', 0, 20.5, 47.4, 0, { zone: 'B', note: 'B astes / šasijas darba zona' }),
  eq('WB-E2', 'workbench', 0, 70.4, 35.15, 90, { zone: 'zem galerijas', note: 'zem galerijas, Bay 1 pusē' }),

  // --- v16: atkritumu tvertnes – pa pārim (sarkana bīstamajiem, zaļa sadzīves) pie darba zonām, gar sienām / aiz ejām
  eq('WASTE-B-H', 'wasteBin', 0, 20.5, 63.2, 0, { zone: 'B', variant: 'hazardous' }),
  eq('WASTE-B-G', 'wasteBin', 0, 21.85, 63.2, 0, { zone: 'B', variant: 'general' }),
  eq('WASTE-AN-H', 'wasteBin', 0, 53.6, 13.75, 270, { zone: 'A', variant: 'hazardous' }),
  eq('WASTE-AN-G', 'wasteBin', 0, 53.6, 12.4, 270, { zone: 'A', variant: 'general' }),
  eq('WASTE-A-H', 'wasteBin', 0, 53.6, 36.3, 270, { zone: 'A', variant: 'hazardous' }),
  eq('WASTE-A-G', 'wasteBin', 0, 53.6, 37.65, 270, { zone: 'A', variant: 'general' }),
  // v18: C pāris pabīdīts uz dienvidiem (eja K5 apiet nožogoto apkopes zonu z 70,6…72,6)
  eq('WASTE-C-H', 'wasteBin', 0, 53.6, 74.95, 270, { zone: 'C', variant: 'hazardous' }),
  eq('WASTE-C-G', 'wasteBin', 0, 53.6, 73.6, 270, { zone: 'C', variant: 'general' }),

  // --- Zona 36 (riteņi / riepas) un dienvidu darbagaldu josla (z 108.2 … 109.8)
  eq('WS-361', 'wheelStand', 0, 6, 107.5, 0, { zone: '36' }),
  eq('WS-362', 'wheelStand', 0, 9.5, 107.5, 0, { zone: '36' }),
  eq('SH-S1', 'shelf', 0, 28, 109.2, 0, { zone: 'S-josla' }),
  eq('SH-S2', 'shelf', 0, 39.5, 109.2, 0, { zone: 'S-josla' }),
  eq('WB-S1', 'workbench', 0, 45, 109.3, 0, { zone: 'S-josla' }),
  eq('TC-S1', 'toolCart', 0, 49, 109.2, 0, { zone: 'S-josla' }),
  eq('PB-S1', 'partsBin', 0, 23.5, 109.2, 0, { zone: 'S-josla' }),

  // --- Zem galerijas gar austrumu sienu (starp durvīm)
  eq('SINK-4', 'sink', 0, 70.48, 16.4, 270, { zone: 'zem galerijas', note: 'Breakroom ārpuse, zem loga (BREAKROOM OUTSIDE.png)' }),
  eq('SH-E1', 'shelf', 0, 70.2, 23, 90, { zone: 'zem galerijas' }),
  eq('BOARD', 'board', 0, 70.72, 52.45, 270, { zone: 'zem galerijas', note: 'kvests: darba uzdevumi' }),
  eq('SH-E2', 'shelf', 0, 70.2, 73.5, 90, { zone: 'zem galerijas' }),
  eq('WB-E1', 'workbench', 0, 70.4, 95.5, 90, { zone: 'zem galerijas' }),

  // --- Galerija / mezanīns (līmenis 1)
  eq('WB-G1', 'workbench', 1, 70.4, 37, 90, { zone: 'galerija' }),
  eq('SH-G1', 'shelf', 1, 70.2, 60, 90, { h: 2.2, zone: 'galerija' }),
  eq('TC-G1', 'toolCart', 1, 70.0, 73, 90, { zone: 'galerija' }),
  // v19 (plan-2nd-floor - updated2.png): galerijas darba stūri gar austrumu sienu – ārpus ejas K4 (x ≤ 68) un kāpņu pieejām
  eq('GAL-SH-N', 'shelf', 1, 70.25, 4.9, 90, { h: 2.2, zone: 'galerija', note: 'rezerves daļu plaukts pie G1' }),
  eq('GAL-WB-N', 'workbench', 1, 70.4, 8.65, 90, { w: 2.4, zone: 'galerija' }),
  eq('GAL-WB-M', 'workbench', 1, 70.4, 64.0, 90, { w: 2.6, zone: 'galerija' }),
  eq('GAL-WB-X', 'workbench', 1, 69.45, 67.5, 0, { w: 2.2, zone: 'galerija', note: 'šķērsgalds (L veida darba vieta)' }),
  eq('GAL-CAB', 'partsShelf', 1, 70.45, 70.2, 270, { zone: 'galerija' }),
  eq('GAL-SH-S', 'shelf', 1, 70.25, 100.6, 90, { w: 3.6, h: 2.2, zone: 'galerija', note: 'plaukts pie G3' }),

  // --- 34. telpa (2. stāvs) – detaļu noliktava, kur atrodas sūknis
  eq('SH-341', 'shelf', 1, 75.6, 21.15, 0, { zone: '34' }),
  // v21: Interior workshop – ādas un audumu plaukts (bijušā SH-342 vieta)
  eq('RACK-34-1', 'fabricRack', 1, 79.5, 20.85, 0, { zone: '34', note: 'āda un audumi' }),
  eq('SH-343', 'shelf', 1, 74.7, 32.9, 0, { zone: '34' }),
  eq('SH-344', 'shelf', 1, 79.5, 32.9, 0, { zone: '34' }),
  eq('PB-341', 'partsBin', 1, 83.2, 28.6, 90, { zone: '34' }),

  // --- Palīgtelpas 1. stāvā
  eq('SH-211', 'shelf', 0, 26, 113.5, 0, { zone: '21' }),
  eq('SH-212', 'shelf', 0, 40.5, 113.5, 0, { zone: '21' }),
  eq('SH-213', 'shelf', 0, 26, 119, 0, { zone: '21' }),
  eq('SH-214', 'shelf', 0, 40.5, 119, 0, { zone: '21' }),
  eq('WB-201', 'workbench', 0, 54.4, 122.7, 0, { zone: '20' }),
  // v19 (updated2): GSE – plaukti gar rietumu sienu (riteņu ķīļi, konusi, vilkšanas stieņu adapteri, GPU kabeļi)
  ...[112.6, 115.5, 118.4, 121.3].map((z, i) => eq(`SH-20-${i + 1}`, 'shelf', 0, 48.4, z, 0, { w: 2.8, h: 2.4, zone: '20', note: 'GSE plaukts' })),
  eq('WS-201', 'wheelStand', 0, 62, 114, 0, { zone: '20' }),
  eq('WB-161', 'workbench', 0, 78.5, 84.2, 0, { zone: '16' }),
  eq('WB-241', 'workbench', 0, 5.5, -19.25, 0, { zone: '24' }),
  eq('WB-121', 'workbench', 0, 83.6, 47, 90, { zone: '12' }),
  eq('REG-12', 'board', 0, 84.14, 52, 270, { zone: '12', labelKey: 'world.defectTools.title', note: 'bojāto instrumentu pieteikšana (Tony apmācība)' }),
  eq('TS-DRILL', 'toolCounter', 0, 77.6, 40.15, 0, { zone: '12', variant: 'drill', note: 'akumulatora urbjmašīnas' }),
  eq('TS-TORQUE', 'toolCounter', 0, 81.0, 40.15, 0, { zone: '12', variant: 'torque', note: 'dinamometriskās atslēgas' }),
  eq('TS-BOX', 'toolCounter', 0, 83.9, 56.2, 270, { zone: '12', variant: 'toolbox', note: 'instrumentu kastes' }),
  // --- Mēbeles: mechanics rooms (14, 32), Bay 1 office (33, 33b), Bay 2 office (15), Breakroom (4), Canteen (C1, C2)
  // v21: pie datoriem sēž mehāniķi; ekrānos – motociklu katalogs (DK-14-2) un izdomātas apkopes rokasgrāmatas ar shēmām
  ...[74.5, 77.6, 80.7].map((x, i) => eq(`DK-14-${i + 1}`, 'desk', 0, x, 67.05, 0, { zone: '14', screen: ['amm:0', 'moto', 'amm:1'][i], seated: [MECHANIC_SEATED[0], AMBIENT_LOOKS.workers[1], MECHANIC_SEATED[1]][i], ...(i !== 1 ? { rusher: true } : {}) })),
  ...[77.6, 80.7].map((x, i) => eq(`DK-14-${i + 4}`, 'desk', 0, x, 73.35, 180, { zone: '14', screen: ['amm:2', 'amm:3'][i], ...(i === 0 ? { seated: AMBIENT_LOOKS.workers[4], rusher: true } : {}) })),
  eq('MT-14', 'meetingTable', 0, 80.5, 70.3, 0, { zone: '14' }),
  eq('FC-14', 'fileCabinet', 0, 83.85, 70.3, 270, { zone: '14' }),
  // v23: Mechanics room 32 – trīs darbstacijas gar rietumu sienu (AMM lapas, ēdiena pasūtīšana), dokumentu skapis pie
  // austrumu sienas; „aiz stūra” (32b) – atsevišķs galds, pie kura mehāniķis skatās īsu kara filmas cilpu (screen 'war')
  eq('DK-32-1', 'desk', 0, 50.95, -6.25, 90, { zone: '32', group: 'DK-32', screen: 'amm:0', seated: MECHANIC_SEATED[0] }),
  eq('DK-32-2', 'desk', 0, 50.95, -4.5, 90, { zone: '32', group: 'DK-32', screen: 'food', seated: AMBIENT_LOOKS.workers[1] }),
  eq('DK-32-3', 'desk', 0, 50.95, -2.75, 90, { zone: '32', group: 'DK-32', screen: 'amm:2' }),
  eq('FC-32', 'fileCabinet', 0, 53.0, -1.2, 270, { zone: '32' }),
  eq('DK-32B-1', 'desk', 0, 55.3, -5.4, 270, { zone: '32b', w: 1.4, screen: 'war', sitter: { kind: 'watch', look: MECHANIC_SEATED[1] }, note: 'mehāniķis skatās kara filmu' }),
  // v12: Bay 1 office – pie datora sēž Checkrunner (stabils id: npc.id, vēlākiem kvestiem)
  // v14: Checkrunner galds pie rietumu sienas (rot 270: krēsls pie sienas, monitors uz austrumiem) – sēdošais skatās uz
  // telpu; pieeja no austrumiem (brīvs laukums līdz DK-33-2). Dokumentu skapis pārcelts uz 33b.
  eq('DK-33-1', 'desk', 0, 54.25, -2.6, 270, { zone: '33', ...CR(CHECKRUNNER_LOOKS[0], 'CR-BAY1') }),
  // v23: divas asistentes – pie datora (izklājlapa) un ar mapi pie dokumentu skapja 33b; eja pie Checkrunner brīva
  eq('DK-33-2', 'desk', 0, 61.4, -2.2, 270, { zone: '33', screen: 'sheet', sitter: { kind: 'type', look: AMBIENT_LOOKS.assistants[0] } }),
  eq('FC-33', 'fileCabinet', 0, 61.6, -6.87, 0, { zone: '33', assistant: { kind: 'folder', look: AMBIENT_LOOKS.assistants[1], u: -0.95, v: 0.75, face: 20 } }),
  // v14: Bay 2 office – Checkrunner galds pie austrumu sienas (rot 90: krēsls pie sienas), sēdošais skatās uz durvīm un
  // telpu; pieeja no rietumiem (starp sanāksmju galdu un Checkrunner galdu ≥ 2,8 m).
  // v23: asistente pie datora (e-pasts) DK-15-1 un otra šķiro dokumentus sanāksmju galda rietumu galā (eja uz CR – brīva)
  ...[75.5, 78.6, 81.7].map((x, i) => eq(`DK-15-${i + 1}`, 'desk', 0, x, 75.45, 0, { zone: '15', ...(i === 0 ? { screen: 'email', sitter: { kind: 'type', look: AMBIENT_LOOKS.assistants[2] } } : {}) })),
  ...[75.5, 78.6, 81.7].map((x, i) => eq(`DK-15-${i + 4}`, 'desk', 0, x, 81.85, 180, { zone: '15' })),
  eq('DK-15-CR', 'desk', 0, 83.45, 78.5, 90, { zone: '15', ...CR(CHECKRUNNER_LOOKS[1], 'CR-BAY2') }),
  eq('MT-15', 'meetingTable', 0, 78.6, 78.5, 0, { zone: '15', assistant: { kind: 'sort', look: AMBIENT_LOOKS.assistants[3], u: -1.55, v: 0, face: 90, piles: [[-0.88, 0], [-0.9, -0.3], [-0.9, 0.3]] } }),
  eq('FC-15', 'fileCabinet', 0, 83.85, 81.4, 270, { zone: '15' }),
  ...[[75.5, 16.5], [75.5, 21.5], [79.2, 16.5], [79.2, 21.5]].map(([x, z], i) => eq(`DT-4-${i + 1}`, 'diningTable', 0, x, z, 0, { zone: '4' })),
  eq('VM-4-1', 'vending', 0, 83.75, 16.0, 270, { zone: '4', variant: 'coffee' }),
  eq('VM-4-2', 'vending', 0, 83.75, 17.6, 270, { zone: '4', variant: 'coffee' }),
  eq('VM-4-3', 'vending', 0, 83.75, 19.2, 270, { zone: '4', variant: 'snacks' }),
  // v14: Canteen (C1) – pašapkalpošanās lete gar rietumu sienu (paplātes dienvidu galā pie ieejas, ēdiens gar leti),
  // self-checkout kase letes ziemeļu galā; eja gar leti ≥ 1,7 m, starp galdiem ≥ 1,5 m. Pie galdiem ēd 3 tēli (diners:
  // seat – krēsla indekss, side −1 – ziemeļu krēsls (skatās uz dienvidiem), +1 – dienvidu; look – AMBIENT_LOOKS.diners).
  eq('SERVERY-C1', 'serveryCounter', 1, 71.52, -14.7, 90, { zone: 'C1', group: 'C1-LINE', note: 'pašapkalpošanās lete' }),
  eq('SCO-C1', 'selfCheckout', 1, 71.47, -19.25, 90, { zone: 'C1', labelKey: 'world.selfCheckout', note: 'self-checkout kase letes galā' }),
  ...[74.9, 78.2, 81.5].flatMap((x, i) => [-17.4, -13.6].map((z, k) => eq(`DT-C1-${i * 2 + k + 1}`, 'diningTable', 1, x, z, 0, { zone: 'C1',
    ...(i === 1 && k === 0 ? { diners: [{ seat: 0, side: -1, look: AMBIENT_LOOKS.diners[0] }, { seat: 1, side: 1, look: AMBIENT_LOOKS.diners[1] }] } : {}),
    ...(i === 2 && k === 1 ? { diners: [{ seat: 1, side: -1, look: AMBIENT_LOOKS.diners[2] }] } : {}) }))),
  eq('DT-C2-1', 'diningTable', 1, 77.0, -7.6, 0, { zone: 'C2' }),
  // --- v15: C3 – trauku mazgātava. Līnija gar dienvidu sienu (rot 180 – priekša uz ziemeļiem, pret durvīm; lokālā −x =
  // austrumi). Segmenti austrumi → rietumi: netīrais galds x 84,1–82,5, izlietne 82,5–81,2 (pretī durvīm 81,1–82,1),
  // mašīna 81,2–80,3, tīrais plaukts 80,15–78,75. Rietumu daļa (74,4–78,7) un josla līdz durvīm – brīva.
  eq('DISH-C3', 'dishLine', 1, 81.425, -0.5, 180, { zone: 'C3', note: 'trauku mazgāšanas līnija', segments: [
    { kind: 'dirtyTable', w: 1.6, labelKey: 'world.dish.dirty', labelBg: '#8e3b2e' },
    { kind: 'rinseSink', w: 1.3 },
    { kind: 'dishwasher', w: 0.9 },
    { kind: 'gap', w: 0.15 },
    { kind: 'cleanShelf', w: 1.4, depth: 0.55, labelKey: 'world.dish.clean', labelBg: '#1e7a4c' },
  ] }),
  eq('DRAIN-C3', 'floorDrain', 1, 81.6, -1.7, 0, { zone: 'C3', note: 'grīdas trapa pie izlietnes' }),

  // --- v11: Tualete (WC): kabīnes ar podiem pie dienvidu sienas, pisuāri pie ziemeļu sienas, izlietnes
  // v14: kabīne 0 (austrumu) aizņemta – durvis aizvērtas, iekšā sēž tēls (occupant); pie pisuāra 2 stāv tēls ar muguru
  // pret telpu (user). Saruna – AMBIENT.toiletTalk (src/config/characters.js), teksti amb.wc.* valodu failos.
  eq('WC-CUB', 'toiletCubicles', 0, 73.16, 13.3, 180, { zone: 'WC', count: 3, occupied: [0], colliders: cubicleColliders(3.9, 1.7, 3, 0.72, [0]),
    occupant: { stall: 0, look: AMBIENT_LOOKS.toiletStall, talkId: 'stall' } }),
  eq('WC-UR', 'urinals', 0, 73.6, 9.93, 0, { zone: 'WC', count: 3, user: { slot: 2, look: AMBIENT_LOOKS.urinal, talkId: 'urinal' } }),
  eq('WC-SINK', 'washbasins', 0, 81.0, 13.87, 180, { zone: 'WC', count: 3 }),
  // --- Breakroom (4): darba virsma ar izlietni un 2 mikroviļņu krāsnīm pie dienvidu sienas
  eq('KC-4', 'kitchenCounter', 0, 77.8, 24.02, 180, { zone: '4' }),
  // --- Sheetmetal workshop (24): darbagaldi, prese, šķēres, materiālu plaukts, instrumentu dēlis, plakāts
  eq('SM-RACK', 'sheetRack', 0, 0.56, -13.3, 90, { zone: '24' }),
  eq('SM-BENCH-1', 'smBench', 0, 5.0, -13.6, 0, { zone: '24' }),
  eq('SM-BENCH-2', 'smBench', 0, 5.0, -8.6, 0, { zone: '24' }),
  eq('SM-BRAKE', 'metalBrake', 0, 9.4, -13.6, 270, { zone: '24' }),
  eq('SM-SHEAR', 'metalShear', 0, 9.4, -5.2, 270, { zone: '24' }),
  eq('SM-TOOLS', 'toolBoard', 0, 5.5, -19.77, 0, { zone: '24' }),
  eq('SM-POSTER', 'poster', 0, 0.115, -6.5, 90, { zone: '24', note: 'retro plakāts – garāžas interjera parodija' }),
  // --- Avionics room (13): datorgaldi gar ziemeļu un dienvidu sienu ar sēdošiem avioniķiem, plaukti ar zemējuma
  // vadiem, Bonding Station pie austrumu sienas (ar grīdas marķējumu)
  ...[80.2, 82.6].map((x, i) => eq(`DK-13-${i + 1}`, 'desk', 0, x, 58.85, 0, { zone: '13', seated: AVIONICS_LOOKS[i] })),
  ...[80.2, 82.6].map((x, i) => eq(`DK-13-${i + 3}`, 'desk', 0, x, 65.4, 180, { zone: '13', seated: AVIONICS_LOOKS[i + 2] })),
  // v20: plauktos – avionikas bloki (LRU: FMGC, ADIRU, radio, displeji ar daļu numuriem); AV-SHELF-1 pārcelts pie rietumu
  // sienas dienvidos no durvīm, lai austrumu sienas vidū ietilpst ESD aproces pārbaudes galds (bijusī Bonding Station vieta)
  eq('AV-SHELF-1', 'wireShelf', 0, 78.0, 64.9, 90, { zone: '13', lru: true }),
  eq('AV-SHELF-2', 'wireShelf', 0, 78.0, 59.15, 90, { zone: '13', lru: true }),
  eq('AV-ESD', 'esdTestTable', 0, 83.8, 62.15, 270, { zone: '13', labelKey: 'world.esdTest', note: 'ESD Wrist Strap Test – aproce, testeris, zemējuma punkts' }),

  // --- Pete kvests: darba drēbes (34, 2. stāvs) un skapīši (24 – Male lockers)
  eq('CL-34', 'clothesRack', 1, 83.7, 38.5, 270, { zone: '34', note: 'darba drēbes' }),
  // v19: skapīši pārcelti uz ģērbtuves austrumu nišu (24b), otra rinda pie rietumu sienas; kvesta mērķis – no LK-24 vietas
  eq('LK-24', 'lockers', 1, 83.9, 18.2, 270, { zone: '24', note: 'skapīši' }),
  eq('LK-24-2', 'lockers', 1, 74.8, 14.0, 90, { zone: '24', note: 'skapīši' }),

  // --- v12: Sauna (SR, 2. stāvs, Male lockers zonā; durvis W @ z 10,9). Lāva gar ziemeļu sienu, krāsns dienvidaustrumu
  // stūrī; durvju priekšā un telpas vidū brīvs laukums (~3,8 × 3,2 m) apgriezties.
  // v14: uz apakšējās pakāpes sēž divi pērēji (bathers: u – vieta gar lāvu), kas pamīšus viens otru per ar slotiņu
  eq('SAUNA-BENCH', 'saunaBench', 1, 81.9, 7.95, 0, { zone: 'SR', note: 'divpakāpju lāva', bathers: [{ u: -0.75, look: AMBIENT_LOOKS.sauna[0] }, { u: 0.35, look: AMBIENT_LOOKS.sauna[1] }] }),
  eq('SAUNA-STOVE', 'saunaStove', 1, 83.65, 11.0, 0, { zone: 'SR', note: 'pirts krāsns' }),
  // v19: dušas telpa SH (3 kabīnes) – ieeja no ģērbtuves (S), no tās pirts (SR); tualetes WC2 / WC2b – gar austrumu sienu
  eq('SHOWER-SH', 'showerStall', 1, 75.1, 7.85, 0, { zone: 'SH', note: 'duša' }),
  eq('SHOWER-SH-2', 'showerStall', 1, 76.8, 7.85, 0, { zone: 'SH', note: 'duša' }),
  eq('SHOWER-SH-3', 'showerStall', 1, 75.0, 9.9, 90, { zone: 'SH', note: 'duša' }),
  eq('WC2-POD', 'wcSingle', 1, 83.65, 12.85, 270, { zone: 'WC2', note: 'tualete pie ģērbtuves' }),
  eq('WC2-POD-2', 'wcSingle', 1, 83.65, 14.95, 270, { zone: 'WC2b', note: 'tualete pie ģērbtuves' }),
  // v19: 34b – salona detaļu noliktava (plaukti ar paneļiem, paletes ar sēdekļu detaļām, paklāju ruļļi)
  ...[44.0, 48.0, 52.0].map((z, i) => eq(`SH-34B-${i + 1}`, 'shelf', 1, 83.7, z, 270, { h: 2.6, zone: '34b' })),
  eq('PB-34B-1', 'partsBin', 1, 77.0, 47.5, 0, { zone: '34b', note: 'sēdekļu detaļas' }),
  eq('PB-34B-2', 'partsBin', 1, 77.0, 51.5, 0, { zone: '34b', note: 'sēdekļu detaļas' }),
  eq('ROLLS-34B', 'materialRolls', 1, 71.6, 61.5, 90, { zone: '34b', note: 'salona paklāju ruļļi' }),

  // v14: 2. stāva biroji – datorgaldi ar sēdošiem darbiniekiem (pārsvarā sievietes biroja apģērbā). 13 un 15 – pie
  // ziemeļu sienas (monitors pret logu), 14 – pie dienvidu sienas; durvju priekšā brīvs.
  ...[43.2, 47.2].map((x, i) => eq(`DK-L13-${i + 1}`, 'desk', 1, x, -19.05, 0, { zone: 'L13', seated: OFFICE_LOOKS[i] })),
  ...[50.9, 53.7].map((x, i) => eq(`DK-L15-${i + 1}`, 'desk', 1, x, -19.05, 0, { zone: 'L15', seated: OFFICE_LOOKS[2 + i] })),
  ...[43.0, 45.4, 48.3, 50.7].map((x, i) => eq(`DK-L14-${i + 1}`, 'desk', 1, x, -0.95, 180, { zone: 'L14', seated: OFFICE_LOOKS[4 + i] })),

  // --- v12: Mezanīna (galerija 27) stūri – datorgaldi ārpus galerijas ejas (K4) un kāpņu pieejām; pie diviem sēž
  // mehāniķi darba formā. Ziemeļu galdi – monitors pret ziemeļu sienu, dienvidu – pret dienvidu sienu.
  // v22: mehāniķi pie mezanīna datoriem pārvalda R2/L2 platformu pārvietošanu (talk – saruna; talkAt – punkts galda sānos)
  eq('DK-G-NW', 'desk', 1, 62.8, 0.9, 0, { zone: 'galerija', seated: MECHANIC_SEATED[0], npc: { id: 'MECH-G-NW', role: 'mechanic', talk: true, talkAt: { u: 1.25, v: 0.2 } } }),
  eq('DK-G-NE', 'desk', 1, 69.6, 0.9, 0, { zone: 'galerija' }),
  eq('DK-G-SW', 'desk', 1, 62.8, 109.05, 180, { zone: 'galerija' }),
  eq('DK-G-SE', 'desk', 1, 69.6, 109.05, 180, { zone: 'galerija', seated: MECHANIC_SEATED[1], npc: { id: 'MECH-G-SE', role: 'mechanic', talk: true, talkAt: { u: 1.25, v: 0.2 } } }),

  // --- v12: Urbju izsniegšanas automāts zālē pie Sheetmetal workshop (24) ārsienas (zāles ziemeļu siena, virsma z 0,2),
  // rietumos no darbnīcas vārtiem (x 4…8) – ieeja brīva. Stabils id kvestiem / mijiedarbībai: VM-DRILL.
  // --- v13: Cleaning room (29). Drenāžas reste telpas vidū; šļūtenes pie austrumu sienas (karstais ūdens – ziemeļos,
  // saspiestais gaiss – dienvidos), mops / spainis / sūkļi pie rietumu sienas; durvju priekšā un vidū brīvs.
  eq('DRAIN-29', 'floorDrain', 0, 38.675, -16.6, 0, { zone: '29', note: 'drenāžas reste (grīdas līmenī)' }),
  eq('HOSE-29-HOT', 'hoseReel', 0, 42.2, -17.9, 270, { zone: '29', variant: 'hot', labelKey: 'world.hotWater', note: 'HOT WATER' }),
  eq('HOSE-29-AIR', 'hoseReel', 0, 42.2, -15.3, 270, { zone: '29', variant: 'air', labelKey: 'world.compressedAir', note: 'COMPRESSED AIR' }),
  eq('CLEAN-29', 'cleaningStation', 0, 35.3, -16.6, 90, { zone: '29', note: 'grīdas mops, spainis, sūkļi' }),

  // --- v13: Paintshop (35). Krāsošanas kamera austrumu stūrī, atvērta uz dienvidiem – tieši pretī durvīm @ x 67,25 (eja
  // PAINT-EJA keepClear); telpas vidū 2 darba galdi (dienvidu rinda) un 2 plaukti ar detaļām (ziemeļu rinda); krāsu
  // skapis pie rietumu sienas.
  eq('PAINT-BOOTH', 'paintBooth', 0, 67.35, -17.5, 0, { zone: '35', note: 'krāsošanas kamera, atvērtā priekša (+v) uz dienvidiem',
    colliders: paintBoothColliders(6.9, 4.5, 3.2) }),
  eq('PS-BENCH-1', 'paintBench', 0, 55.6, -15.6, 0, { zone: '35' }),
  eq('PS-BENCH-2', 'paintBench', 0, 59.6, -15.6, 0, { zone: '35' }),
  eq('PS-SHELF-1', 'partsShelf', 0, 55.6, -18.4, 0, { zone: '35' }),
  eq('PS-SHELF-2', 'partsShelf', 0, 59.6, -18.4, 0, { zone: '35' }),
  eq('PS-CAB', 'paintCabinet', 0, 51.62, -18.65, 90, { zone: '35', note: 'krāsu bundžas' }),

  // --- v13: Composite workshop (1). Darbagaldi ar griešanas paklājiem abpus ejas no ziemeļu durvīm (x 77,65), ruļļi pie
  // ziemeļu sienas, sagatavju plaukts pie austrumu sienas, vakuuma ratiņi ZR stūrī; pievilkšanās stienis pie dienvidu
  // iekšsienas (pret 3. telpu) ar brīvu laukumu priekšā (keepClear PULLUP-priekša).
  eq('CW-BENCH-1', 'compositeBench', 0, 75.2, -15.4, 0, { zone: '1' }),
  eq('CW-BENCH-2', 'compositeBench', 0, 80.6, -15.4, 0, { zone: '1' }),
  eq('CW-ROLLS', 'materialRolls', 0, 81.75, -19.3, 0, { zone: '1' }),
  eq('CW-BLANKS', 'blankShelf', 0, 83.8, -12.2, 270, { zone: '1', note: 'sagataves (prepreg loksnes, šūnu paneļi)' }),
  eq('CW-VAC', 'vacuumCart', 0, 73.0, -18.9, 0, { zone: '1', note: 'vakuuma sūknis, manometrs, šļūtenes' }),
  eq('PULLUP-1', 'pullUpBar', 0, 76.0, -10.45, 180, { zone: '1', note: 'pievilkšanās stienis (priekšā brīvs laukums)' }),

  // --- v13: PPE automāts zālē pie Bay 2 office (15) ieejas (durvis W @ z 77,4) – dienvidos no durvīm, zem galerijas starp
  // eju K1 (x ≤ 69,4) un sienu; priekša pret zāli. Stabils id: VM-PPE (interact – vēlāk PPE izsniegšana).
  eq('VM-PPE', 'ppeVending', 0, 70.3, 79.7, 270, { zone: '15-ārpuse', labelKey: 'world.ppe', interact: 'ppeVending', note: 'PPE – vēlāk izsniegšana' }),

  // --- v13: Elektropieslēguma (GPU) lūkas grīdā pie A (Bay 1) un C (Bay 2) priekšgala: 2,1 m priekšā degunam (x 22,49),
  // 2,5 m sānis no ass. Stabili id kvestam (atvērt, izvilkt kabeli, pieslēgt lidmašīnai).
  eq('EP-BAY1', 'floorHatch', 0, 20.39, 27.5, 0, { zone: 'A', bay: 'BAY1', aircraft: 'A', interact: 'powerHatch', note: 'GPU lūka Bay 1' }),
  eq('EP-BAY2', 'floorHatch', 0, 20.39, 87.9, 0, { zone: 'C', bay: 'BAY2', aircraft: 'C', interact: 'powerHatch', note: 'GPU lūka Bay 2' }),

  // --- v17: KA kāpņu telpa – galda futbols zem kāpņu S2b augšējās daļas (brīvs augstums virs galda ≥ 3,2 m; spēlētāji
  // stāv z 1,8 un 3,6, abās garajās malās, galvas ≤ 1,85 m). Kāpnes (S2a apakša z 6,2), durvis W @ z 6,75 un S @ x 79,5 –
  // brīvas (eja z > 4,4). players: side −1 – ziemeļu mala (skatās uz dienvidiem), +1 – dienvidu.
  eq('TF-KA', 'tableFootball', 0, 76.35, 2.7, 0, { zone: 'KA', note: 'galda futbols zem kāpnēm S2b',
    players: [{ side: -1, look: AMBIENT_LOOKS.foosball[0] }, { side: 1, look: AMBIENT_LOOKS.foosball[1] }] }),

  // v18: urbju automāts pārcelts pie Sheetmetal workshop (24) austrumu sienas (virsma x 12,1), eja P1 starp zāli un gaiteni K;
  // priekša uz austrumiem (rot 90), 24. telpas durvis E @ z −6,6 paliek brīvas. Lietotājs: x 12,4, z −5.
  eq('VM-DRILL', 'drillVending', 0, 12.5, -5.0, 90, { zone: '24-ārpuse', labelKey: 'world.drillBits', interact: 'drillBitsVending', note: 'DRILL BITS – vēlāk mijiedarbība / kvests' }),

  // --- v18: Nožogota apkopes zona x 55…60, z 60…70. Vārtiņi ziemeļu pusē (x 56,9…58,1), iekšā eja x 56,3…58,6.
  // Rietumu pusē – smērvielas pistoļu statīvs (pistoles ASG33 – PICKABLES), austrumu pusē – trauciņu plaukts un
  // konteiners „Fuel/Oil Disposal”. Eja K5 apiet zonu rietumos (keepClear K5-apv-*).
  eq('FENCE-APK', 'fenceEnclosure', 0, 57.5, 65, 0, { zone: 'apkope', gate: 'GATE-APK', colliders: fenceColliders(5.0, 10.0, 1.3, 0, 1.2), labelKey: 'world.serviceArea', note: 'nožogojums ar vārtiņiem (ziemeļu puse)' }),
  eq('GREASE-RACK', 'greaseRack', 0, 55.4, 63.0, 90, { zone: 'apkope', within: 'FENCE-APK', label: 'ASG33', note: 'smērvielas pistoles ASG33 (paņemamas)' }),
  eq('DRIP-RACK', 'dripTrayRack', 0, 59.6, 63.0, 270, { zone: 'apkope', within: 'FENCE-APK', labelKey: 'world.dripTrays', note: 'melni šķidrumu savākšanas trauciņi (paņemami)' }),
  eq('OIL-DISP', 'oilDisposal', 0, 59.45, 67.6, 270, { zone: 'apkope', within: 'FENCE-APK', note: 'Fuel/Oil Disposal' }),

  // --- v18: drošība un aprīkojums zālē / ejās
  // Avārijas duša ejas P2 ziemeļrietumu stūrī (33. telpas un gaiteņa K sienu stūris; virsmas x 62,35 / z −7,2). Lietotājs: x 62,7, z −6,9.
  eq('ESHOWER', 'emergencyShower', 0, 62.7, -6.85, 90, { zone: 'P2-eja', labelKey: 'world.emergencyShower', note: 'avārijas duša ar acu skalotni' }),
  // v22: eja P2 – aviācijas detaļu plaukti. Rietumos (pie 33 sienas) „Serviceable” – derīgās detaļas izsniegšanai; austrumos (pie
  // 3. telpas sienas, abpus aizvērtajām durvīm) „Unserviceable → To Composite Workshop” – detaļas, kas gaida remontu. Vidū
  // brīva eja ≥ 7 m (zāle ↔ gaitenis K).
  eq('PS-SERV-1', 'partsShelving', 0, 62.7, -4.25, 90, { zone: 'P2-eja', group: 'PS-SERV', variant: 'serviceable', w: 2.0 }),
  eq('PS-SERV-2', 'partsShelving', 0, 62.7, -2.25, 90, { zone: 'P2-eja', group: 'PS-SERV', variant: 'serviceable', w: 2.0, part: 2 }),
  eq('PS-UNSERV-1', 'partsShelving', 0, 70.55, -6.05, 270, { zone: 'P2-eja', group: 'PS-UNSERV', variant: 'unserviceable', w: 2.1 }),
  eq('PS-UNSERV-2', 'partsShelving', 0, 70.55, -2.6, 270, { zone: 'P2-eja', group: 'PS-UNSERV', variant: 'unserviceable', w: 2.5, part: 2 }),
  // Pirmās palīdzības stacija zem galerijas pie austrumu sienas (virsma x 70,8). Lietotājs: 70,5; 104,7; 0.
  eq('FAS-1', 'firstAidStation', 0, 70.5, 104.7, 270, { zone: 'zem galerijas', labelKey: 'world.firstAidStation', note: 'pirmās palīdzības stacija' }),
  // Ūdens šļūtenes rullis pie galerijas kolonnas (61,2; 76,9) rietumu skaldnes, apakšmala 2,15 m. Lietotājs: 60,8; 77,3; 0.
  eq('HOSE-COL', 'overheadHoseReel', 0, 60.76, 77.25, 270, { zone: 'zem galerijas', column: { x: 61.2, z: 76.9, size: 0.4 }, labelKey: 'world.water', note: 'ūdens šļūtene virs galvas' }),

  // --- v18: 2. stāva biroji
  // 19 – priekšnieka kabinets: galds telpas rietumu galā (sēž ar muguru pret sienu, skatās uz telpu), grāmatu plaukti
  // gar ziemeļu un dienvidu sienu (starp logiem), lāčāda, šaha galdiņš telpas vidū, kafijas automāts pie austrumu sienas.
  // v19: 19 sašaurināta no rietumiem (x 57,9…71) – iekārta pārcelta līdzi, galds atkal pie rietumu sienas
  eq('DK-BOSS', 'executiveDesk', 1, 59.15, -3.33, 270, { zone: 'L19', seated: SEATED_LOOKS.boss, npc: { id: 'BOSS-19', role: 'boss' }, note: 'priekšnieks' }),
  eq('BOOKS-19-N', 'bookcase', 1, 68.2, -6.35, 0, { zone: 'L19', w: 5.4 }),
  eq('BOOKS-19-S', 'bookcase', 1, 64.45, -0.42, 180, { zone: 'L19', w: 5.0 }),
  eq('RUG-19', 'bearRug', 1, 62.0, -3.33, 90, { zone: 'L19', note: 'lāčāda' }),
  eq('CHESS-19', 'chessTable', 1, 66.6, -3.33, 0, { zone: 'L19' }),
  // v19: 14 – Material planners (austrumu daļa 14b), 16 – Facility supervisor, A – IT Office, 12b – slepenā istaba,
  // 8 – garderobe, 29 – tualete, L1 – atpūtas zona (dīvāni, kafija, automāti)
  ...[54.0, 56.6].map((x, i) => eq(`DK-L14-${i + 5}`, 'desk', 1, x, -0.95, 180, { zone: 'L14' })),
  eq('FC-14B', 'fileCabinet', 1, 57.3, -4.2, 270, { zone: 'L14' }),
  eq('DK-16', 'desk', 1, 59.6, -9.15, 0, { zone: 'L16', seated: OFFICE_LOOKS[4], note: 'Facility supervisor' }),
  eq('FC-16', 'fileCabinet', 1, 53.4, -7.15, 180, { zone: 'L16' }),
  ...[66.2, 69.0].map((x, i) => eq(`DK-IT-${i + 1}`, 'desk', 1, x, -19.05, 0, { zone: 'LA-IT', ...(i === 0 ? { seated: OFFICE_LOOKS[5] } : {}) })),
  eq('IT-RACK', 'itCableShelf', 1, 70.65, -13.5, 270, { zone: 'LA-IT', note: 'v28: datoru piederumi – vadi kastēs un uz āķiem (bijušais zemējuma vadu plaukts)' }),
  eq('SAFE-12B', 'safe', 1, 32.9, -19.0, 90, { zone: 'L12b' }),
  eq('BOOKS-12B', 'bookcase', 1, 32.7, -15.3, 90, { zone: 'L12b', w: 2.0 }),
  eq('GLASS-12B', 'glassCabinet', 1, 35.62, -15.2, 270, { zone: 'L12b' }),
  eq('CL-8', 'clothesRack', 1, 29.85, -15.95, 0, { zone: 'L8', w: 3.4, note: 'garderobe' }),
  eq('WC-CUB-29', 'toiletCubicles', 1, 27.8, -1.08, 180, { zone: 'L29', count: 3, colliders: cubicleColliders(3.9, 1.7, 3, 0.72) }),
  eq('WC-SINK-29', 'washbasins', 1, 27.25, -4.62, 0, { zone: 'L29', count: 3 }),
  // v21: dīvāni pabīdīti uz dienvidaustrumiem – ziemeļu malā (11,6; −9,5) reģistratūra; 6/7 durvju priekša (x 9,75…10,75) brīva
  eq('SOFA-L1-1', 'sofa', 1, 11.55, -6.4, 90, { zone: 'L1' }),
  eq('CT-L1', 'coffeeTable', 1, 13.15, -6.4, 90, { zone: 'L1' }),
  eq('SOFA-L1-2', 'sofa', 1, 14.75, -6.4, 270, { zone: 'L1' }),
  eq('COFFEE-L1', 'coffeeCorner', 1, 15.65, -2.5, 90, { zone: 'L1' }),
  eq('DT-L1', 'diningTable', 1, 19.5, -2.5, 0, { zone: 'L1' }),
  eq('VM-L1-1', 'vending', 1, 14.6, -19.4, 0, { zone: 'L1', variant: 'coffee' }),
  eq('VM-L1-2', 'vending', 1, 16.2, -19.4, 0, { zone: 'L1', variant: 'snacks' }),
  eq('VM-19', 'vending', 1, 70.45, -2.0, 270, { zone: 'L19', variant: 'coffee' }),
  // 18 – Finance: naudas kaudze uz paletes (redzama pa kreiso logu), galds ar saišķiem pretī labajam logam – pie tā NPC skaita
  // un pārkrauj saišķus (counter, seja pret gaiteni), seifs
  eq('MONEY-TABLE', 'moneyTable', 1, 59.95, -16.3, 0, { zone: 'L18', counter: { look: AMBIENT_LOOKS.finance }, note: 'skaita un pārkrauj banknošu saišķus' }),
  eq('MONEY-PALLET', 'moneyPallet', 1, 56.4, -18.85, 0, { zone: 'L18', note: 'naudas kaudze' }),
  eq('SAFE-18', 'safe', 1, 60.4, -19.4, 0, { zone: 'L18' }),
  // 15 – QA: plakāts pie rietumu sienas (virsma x 49,1)
  eq('QA-POSTER', 'textPoster', 1, 49.115, -16.6, 90, { zone: 'L15', title: 'QA', lines: ['If it isn’t documented,', 'it didn’t happen.'], note: 'QA plakāts' }),
  // 10 – Breakroom: kafijas stūrītis pie rietumu sienas, galds – pie tā NPC ēd picu (diners, food: 'pizza')
  eq('COFFEE-10', 'coffeeCorner', 1, 30.9, -2.5, 90, { zone: 'L10' }),
  eq('DT-10', 'diningTable', 1, 33.7, -2.0, 0, { zone: 'L10', diners: [{ seat: 0, side: -1, look: AMBIENT_LOOKS.pizza, food: 'pizza' }] }),
  // v19: CEO pārcelts uz 5. telpu (vadītāja galds, vitrīna ar viskiju, ādas dīvāns ar žurnālgaldiņu un paklāju, plaukts);
  // 2. telpā – HR (galds ar darbinieci, plaukti gar rietumu sienu, pārrunu galds)
  eq('DK-CEO', 'executiveDesk', 1, 9.5, -18.0, 180, { zone: 'L5', note: 'CEO galds (krēsls brīvs)' }),
  eq('GLASS-CEO', 'glassCabinet', 1, 12.17, -16.0, 270, { zone: 'L5', note: 'viskija pudele vitrīnā' }),
  eq('SOFA-CEO', 'sofa', 1, 7.1, -15.2, 90, { zone: 'L5' }),
  eq('CT-CEO', 'coffeeTable', 1, 8.6, -15.2, 90, { zone: 'L5' }),
  eq('RUG-CEO', 'rug', 1, 8.1, -15.2, 90, { zone: 'L5', w: 2.6, d: 2.0 }),
  eq('BOOKS-CEO', 'bookcase', 1, 12.2, -18.6, 270, { zone: 'L5', w: 2.0 }),
  // v20: HR – trīs galdi (krēsls pie sienas, darbinieks skatās uz telpu / apmeklētāju), pie katra sēž darbinieks: Johnny (pie ziemeļu loga), Mary (pie austrumu sienas), HR vadītāja (pie
  // rietumu sienas, pretī durvīm – pie viņas nāk uz pārrunām). Pārrunu galds un otrs plaukts noņemti, lai ietilpst galdi.
  eq('DK-HR', 'desk', 1, 4.6, -19.05, 180, { zone: 'L2', seated: SEATED_LOOKS.hr.johnny, npc: { id: 'HR-JOHNNY', role: 'hr' }, note: 'HR – Johnny' }),
  eq('DK-HR-2', 'desk', 1, 5.75, -16.6, 90, { zone: 'L2', seated: SEATED_LOOKS.hr.mary, npc: { id: 'HR-MARY', role: 'hr', talk: true, hideable: true }, note: 'HR – Mary (v24: minikvests „8 Visitors, 0 Brakes”)' }),
  eq('DK-HR-3', 'desk', 1, 0.8, -13.2, 270, { zone: 'L2', seated: SEATED_LOOKS.hr.lead, npc: { id: 'HR-LEAD', role: 'hr' }, note: 'HR vadītāja' }),
  eq('FC-HR', 'fileCabinet', 1, 6.0, -13.7, 270, { zone: 'L2' }),
  // akvārijs atpūtas zonā (L1a) pie HR durvīm, gar 5. telpas dienvidu sienu – redzams no gaiteņa, durvju pieeja brīva
  eq('AQ-HR', 'aquarium', 1, 7.75, -12.95, 0, { zone: 'L1', note: 'akvārijs pie HR ieejas' }),
  eq('BOOKS-HR-1', 'bookcase', 1, 0.33, -17.0, 90, { zone: 'L2', w: 3.0 }),
  // 3 – Marketing: galds ar krāsu vēdekļiem un maketiem, plakātu maketi un krāsu paraugi pie sienām, roll-up baneri
  eq('MKT-TABLE', 'marketingTable', 1, 3.1, -7.5, 0, { zone: 'L3' }),
  eq('MKT-MOCKUPS', 'mockupBoard', 1, 3.2, -9.82, 0, { zone: 'L3' }),
  eq('MKT-SWATCH', 'swatchBoard', 1, 3.2, -5.13, 180, { zone: 'L3' }),
  eq('MKT-ROLLUP-1', 'rollupBanner', 1, 5.6, -5.67, 180, { zone: 'L3', variant: 1 }),
  eq('MKT-ROLLUP-2', 'rollupBanner', 1, 0.6, -5.67, 180, { zone: 'L3', variant: 2 }),
  // Gaitenis K (2. stāvs): „Employee of the Year” galerija pie ziemeļu sienas (virsma z −13,2). Lietotājs: 22,5; −12,9; 4,5.
  eq('EOY-GALLERY', 'employeeGallery', 1, 22.8, -13.17, 0, { zone: 'K', portraits: [
    { npc: 'pete', year: 2023 }, { npc: 'tony', year: 2024 }, { npc: 'danny', year: 2025 }, { npc: 'sam', year: 2026 },
  ], note: 'Employee of the Year' }),
];

// ---------------------------------------------------------------------------------------------
// v20: telpu iekārtojums abos stāvos (pēc nodaļas), angāra plaukti / statīvi, caurlaižu punkts ārā.
// worker: { look } – pie galda stāv darbinieks (+v pusē; objekta d ietver stāvēšanas joslu 0,6 m).
// attendees – konferenču galda krēslu indeksi, kuros sēž cilvēki (sanāksme notiek).
const STAFF = SEATED_LOOKS.staff;
const WORKERS = AMBIENT_LOOKS.workers;
const GUARDS = AMBIENT_LOOKS.guards;
const W = (look, extra = {}) => ({ worker: { look, ...extra } });
const V20_EQUIPMENT = [
  // --- 1. stāvs: SMW office – divi datorgaldi (pie viena sēž meistars), dokumentu skapis, tāfele
  eq('DK-SMW-1', 'desk', 0, 13.6, -19.05, 0, { zone: 'SMW', seated: STAFF[4] }),
  eq('DK-SMW-2', 'desk', 0, 17.4, -19.05, 0, { zone: 'SMW' }),
  eq('FC-SMW', 'fileCabinet', 0, 18.9, -15.6, 270, { zone: 'SMW' }),
  eq('WB-SMW', 'whiteboard', 0, 12.13, -14.0, 90, { zone: 'SMW', w: 1.8, lines: ['SMW – WEEK 49', 'A: skin repair L/H', 'C: doubler fit'] }),
  // --- Changing room (28): skapīši, sols ar drēbēm, plaukts ar salocītām darba drēbēm, veļas grozs
  eq('LK-28', 'lockers', 0, 30.85, -17.3, 90, { zone: '28' }),
  eq('BENCH-28', 'garmentBench', 0, 32.65, -17.3, 90, { zone: '28', note: 'sols ar drēbēm' }),
  eq('LAUNDRY-28', 'laundryShelf', 0, 34.45, -18.4, 270, { zone: '28', labelKey: 'world.cleanWorkwear', note: 'salocītas darba drēbes' }),
  eq('BASKET-28', 'laundryBasket', 0, 34.3, -15.6, 270, { zone: '28', labelKey: 'world.laundry', note: 'veļas grozs' }),
  // --- v22: Paintshop Supervisor (31): tāfele, ekrāns, dokumentu skapis; ZA stūrī vadītāja galds ar datoru un papīru kaudzēm,
  // sānu galdiņš ar papīriem, arhīva plaukts, eļļas gleznas ar lidmašīnām (vidus brīvs Danny sanāksmei)
  eq('WB-31', 'whiteboard', 0, 42.63, -17.6, 90, { zone: '31', w: 2.4, lines: ['PAINT SCHEDULE', 'A – rudder strip & prime', 'B – touch-up L/H flap', 'C – livery stencil'] }),
  eq('TV-31', 'tvScreen', 0, 46.85, -19.765, 0, { zone: '31' }),
  eq('FC-31', 'fileCabinet', 0, 43.1, -19.4, 0, { zone: '31' }),
  eq('DK-31', 'desk', 0, 49.7, -19.05, 0, { zone: '31', group: 'SUP-31', paperwork: true, deskSign: 'world.paintSupervisor',
    seated: { ...MECHANIC_SEATED[0], shirt: 0x5d6d7e, vest: null, hair: 'side', hairColor: 0x9a9a9a, beard: 'full', beardColor: 0x8c8c8c, glasses: 0x2d3436, role: 'supervisor' },
    npc: { id: 'PAINT-SUP', role: 'supervisor' }, note: 'krāsotavas vadītājs pie datora' }),
  eq('PAPERS-31', 'paperTable', 0, 50.75, -17.6, 270, { zone: '31', group: 'SUP-31', note: 'papīru kaudzes, mapes' }),
  eq('ARCH-31', 'archiveShelf', 0, 44.0, -13.3, 180, { zone: '31', w: 2.0, note: 'darba kartes, krāsu specifikācijas' }),
  eq('ART-31-W', 'oilPainting', 0, 42.635, -14.4, 90, { zone: '31', variant: 'sunset' }),
  eq('ART-31-S', 'oilPainting', 0, 49.6, -13.085, 180, { zone: '31', variant: 'storm' }),
  eq('ART-31-E', 'oilPainting', 0, 51.065, -13.95, 270, { zone: '31', variant: 'dusk', w: 1.0 }),
  eq('ART-31-E2', 'oilPainting', 0, 51.065, -18.85, 270, { zone: '31', variant: 'dawn', w: 0.9, h: 2.25, mountY: 1.5 }),
  // --- Bay 1 storage (26): gari darba galdi abās pusēs, kastes, vidū brīva eja starp durvīm (N ↔ S)
  eq('LW-26-1', 'longWorktable', 0, 22.2, -6.4, 0, { zone: '26', d: 1.5, ...W(WORKERS[0]) }),
  eq('LW-26-2', 'longWorktable', 0, 22.2, -2.9, 0, { zone: '26' }),
  eq('BOX-26-1', 'boxGroup', 0, 21.6, -0.7, 0, { zone: '26' }),
  eq('LW-26-3', 'longWorktable', 0, 32.5, -6.4, 0, { zone: '26', d: 1.5, ...W(WORKERS[4]) }),
  eq('LW-26-4', 'longWorktable', 0, 32.5, -3.0, 0, { zone: '26' }),
  eq('BOX-26-2', 'boxGroup', 0, 33.2, -0.85, 0, { zone: '26', variant: 2 }),
  // --- Bay 2 storage (30): austrumu pusē datorgaldi ar strādājošiem, rietumu pusē noliktavas plaukti
  ...[-6.2, -3.85, -1.5].map((z, i) => eq(`DK-30-${i + 1}`, 'desk', 0, 49.2, z, 270, { zone: '30', seated: STAFF[[2, 3, 6][i]] })),
  ...[[35.55, -5.7], [35.55, -1.7], [38.25, -5.7], [38.25, -1.7]].map(([x, z], i) => eq(`SH-30-${i + 1}`, 'shelf', 0, x, z, 90, { zone: '30' })),
  // --- Security (2): videonovērošanas siena, galds ar dežurantu, atslēgu skapis
  eq('CCTV-2', 'cctvWall', 0, 84.155, -5.0, 270, { zone: '2' }),
  eq('DK-SEC', 'desk', 0, 82.9, -5.0, 270, { zone: '2', seated: SEATED_LOOKS.security[0] }),
  eq('FC-SEC', 'fileCabinet', 0, 78.3, -9.35, 0, { zone: '2', note: 'atslēgu skapis' }),
  // --- NDT (5) un Machining (8) – durvis aizvērtas, iekārta redzama pa logu (8)
  eq('NDT-CART-5', 'ndtCart', 0, 74.0, 25.15, 0, { zone: '5' }),
  eq('LW-5', 'longWorktable', 0, 80.0, 29.0, 180, { zone: '5' }),
  eq('LATHE-8', 'lathe', 0, 77.0, 30.2, 0, { zone: '8' }),
  eq('MILL-8', 'millingMachine', 0, 81.5, 34.8, 180, { zone: '8' }),
  // --- Tool calibration (11): kalibrēšanas galdi, pie viena strādā tehniķis
  eq('CAL-11-1', 'calibrationBench', 0, 75.5, 36.45, 0, { zone: '11', d: 1.4, ...W(WORKERS[1]) }),
  eq('CAL-11-2', 'calibrationBench', 0, 81.5, 36.15, 0, { zone: '11', variant: 2 }),
  // --- Facility (16): plaukti ar rezerves daļām, garš darba galds ar strādnieku, filtru kastes
  eq('SH-16-1', 'shelf', 0, 83.7, 88.0, 270, { zone: '16' }),
  eq('SH-16-2', 'shelf', 0, 83.7, 93.5, 270, { zone: '16' }),
  eq('LW-16', 'longWorktable', 0, 77.0, 97.95, 180, { zone: '16', d: 1.5, ...W(WORKERS[3]) }),
  eq('BOX-16', 'boxGroup', 0, 73.0, 84.0, 0, { zone: '16', variant: 3 }),
  // --- Chemical storage (17), Hazardous materials (22), Battery room (23)
  eq('FCAB-17-1', 'flammableCabinet', 0, 83.9, 100.5, 270, { zone: '17' }),
  eq('FCAB-17-2', 'flammableCabinet', 0, 83.9, 103.6, 270, { zone: '17', variant: 'corrosive' }),
  eq('FCAB-17-3', 'flammableCabinet', 0, 77.0, 99.2, 0, { zone: '17' }),
  eq('FCAB-17-4', 'flammableCabinet', 0, 79.6, 99.2, 0, { zone: '17', variant: 'corrosive' }),
  eq('HZ-22-1', 'flammableCabinet', 0, 1.0, 115.4, 180, { zone: '22' }),
  eq('HZ-22-2', 'flammableCabinet', 0, 3.8, 115.4, 180, { zone: '22', variant: 'corrosive' }),
  eq('HZ-22-3', 'flammableCabinet', 0, 5.05, 112.6, 270, { zone: '22' }),
  eq('BAT-23-1', 'batteryBench', 0, 2.7, 122.7, 180, { zone: '23' }),
  eq('BAT-23-2', 'batteryBench', 0, 2.7, 116.5, 0, { zone: '23', variant: 2 }),
  // --- South lobby (L). v23: reģistratūra, dīvāns, žurnālgaldiņš un sols noņemti – ienākošo detaļu inspekcijas vieta pie
  // dienvidu sienas starp logiem: galds ar nepārbaudīto detaļu paplāti, inspektors (ambient 'inspect') un divas apzīmētas
  // kaudzes. Ieeja no zāles (N aila) un caurbraukšana uz 21. (E durvis) un 23. (W durvis) telpu paliek brīva.
  eq('INSP-L', 'inspectionBench', 0, 11.15, 122.7, 180, { zone: 'L', inspector: { look: AMBIENT_LOOKS.inspector, piles: { S: 'PILE-L-S', U: 'PILE-L-U' } }, note: 'incoming inspection' }),
  eq('PILE-L-S', 'partsPile', 0, 8.75, 122.4, 180, { zone: 'L', variant: 'serviceable', group: 'INSP-L' }),
  eq('PILE-L-U', 'partsPile', 0, 13.55, 122.4, 180, { zone: 'L', variant: 'unserviceable', group: 'INSP-L' }),
  eq('TV-L', 'tvScreen', 0, 5.585, 116.6, 90, { zone: 'L', lines: ['INCOMING PARTS INSPECTION', 'Goods-in: CoC / Form 1 before release to stores'] }),
  eq('PLANT-L-1', 'plant', 0, 20.9, 111.0, 0, { zone: 'L' }),
  eq('PLANT-L-2', 'plant', 0, 6.1, 122.6, 0, { zone: 'L' }),
  eq('PLANT-L-3', 'plant', 0, 20.9, 122.6, 0, { zone: 'L' }),
  // --- Warehouse (21): paletes plaukti gar dienvidu sienu, kastu grupa (PLT-1 un BOX-1 – MOVABLES / CARGO)
  ...[25.7, 31.0, 40.5].map((x, i) => eq(`RACK-21-${i + 1}`, 'storageRack', 0, x, 122.6, 180, { zone: '21' })),
  eq('BOX-21', 'boxGroup', 0, 36.5, 113.5, 0, { zone: '21', variant: 4 }),
  // --- GSE (20): zemes barošanas bloks
  eq('GPU-20', 'gpuCart', 0, 56.0, 116.5, 0, { zone: '20' }),

  // --- Angārs: paletes plaukti (ziemeļu siena Bay 1, zem galerijas starp Bay 1 un Bay 2) un detaļu statīvi darba zonās
  eq('RACK-N1', 'storageRack', 0, 11.6, 0.85, 0, { zone: 'Bay 1', w: 2.0, note: 'stāvplaukts pie ziemeļu sienas' }),
  eq('RACK-G1', 'storageRack', 0, 64.6, 56.0, 0, { zone: 'zem galerijas' }),
  eq('RACK-G2', 'storageRack', 0, 64.6, 60.0, 0, { zone: 'zem galerijas' }),
  eq('CRADLE-A-ENG', 'partCradle', 0, 8.5, 11.0, 0, { zone: 'Bay 1', variant: 'engine', note: 'dzinēja transportēšanas statīvs (CFM56)' }),
  eq('CRADLE-A-FLAP', 'partCradle', 0, 15.5, 8.5, 0, { zone: 'Bay 1', variant: 'flap', w: 5.0, d: 1.4, h: 1.6, note: 'spārna aizplākša statīvs' }),
  eq('CRADLE-C-ENG', 'partCradle', 0, 8.5, 96.0, 0, { zone: 'Bay 2', variant: 'engine', note: 'dzinēja transportēšanas statīvs' }),
  eq('CRADLE-C-GEAR', 'partCradle', 0, 15.0, 96.0, 0, { zone: 'Bay 2', variant: 'gear', w: 2.0, d: 2.6, h: 2.2, note: 'šasijas statnes statīvs' }),

  // --- 2. stāvs: Meeting room 1 (6/7) – garš konferenču galds ar 16 krēsliem (sanāksmē – 4), ekrāns pie rietumu sienas
  // v27: dalībnieki – dzīvi tēli (liveAttendees: src/game/meetingRoom.js – saruna, slaida maiņa); 4. – galda austrumu galā pret ekrānu
  eq('CT-67', 'conferenceTable', 1, 7.0, -2.35, 0, { zone: 'L6/7', liveAttendees: true, attendees: [{ seat: 1, look: STAFF[0] }, { seat: 4, look: STAFF[1] }, { seat: 10, look: STAFF[5] }, { seat: 15, look: STAFF[7] }] }),
  eq('TV-67', 'tvScreen', 1, 0.135, -2.35, 90, { zone: 'L6/7', w: 2.2, lines: ['Q4 FLEET PLAN', 'A / B / C slots'] }),
  // --- Biroji 12, 28, 11 (2. stāvs) – datorgaldi ar darbiniekiem
  eq('DK-L12-1', 'desk', 1, 38.0, -19.05, 0, { zone: 'L12', seated: STAFF[0] }),
  eq('DK-L12-2', 'desk', 1, 40.5, -19.05, 0, { zone: 'L12' }),
  eq('FC-L12', 'fileCabinet', 1, 36.4, -14.3, 90, { zone: 'L12' }),
  eq('DK-L28-1', 'desk', 1, 25.3, -5.85, 180, { zone: 'L28', seated: STAFF[2] }),
  eq('DK-L28-2', 'desk', 1, 29.0, -5.85, 180, { zone: 'L28', seated: STAFF[7] }),
  eq('DK-L11-1', 'desk', 1, 37.3, -0.95, 180, { zone: 'L11', seated: STAFF[6] }),
  eq('DK-L11-2', 'desk', 1, 40.2, -0.95, 180, { zone: 'L11' }),
  eq('DK-L11-3', 'desk', 1, 36.75, -5.0, 90, { zone: 'L11', seated: STAFF[1] }),
  // --- Engineering office (26) – inženieri pie datoriem, plotteris, sanāksmju galds (redzams pa logu no galerijas)
  ...[67.6, 70.0, 74.2, 76.6].map((z, i) => eq(`DK-26-${i + 1}`, 'desk', 1, 83.4, z, 270, { zone: 'L26', ...(i !== 2 ? { seated: STAFF[[4, 5, 0, 2][i]] } : {}) })),
  ...[67.0, 71.5].map((z, i) => eq(`DK-26-${i + 5}`, 'desk', 1, 71.9, z, 90, { zone: 'L26', seated: STAFF[[6, 3][i]] })),
  eq('MT-26', 'meetingTable', 1, 77.5, 75.0, 0, { zone: 'L26' }),
  eq('PLOT-26', 'plotter', 1, 77.5, 83.0, 180, { zone: 'L26' }),
  // --- Documentation archive (36) – arhīva plaukti rindās; Plant room (X) – ventilācijas iekārtas
  ...[74.5, 79.5].flatMap((x, i) => [86, 89, 92, 95, 98].map((z, k) => eq(`ARC-36-${i * 5 + k + 1}`, 'archiveShelf', 1, x, z, 0, { zone: 'L36' }))),
  eq('HVAC-X-1', 'hvacUnit', 1, 75.0, 103.4, 0, { zone: 'LX' }),
  eq('HVAC-X-2', 'hvacUnit', 1, 80.5, 103.4, 0, { zone: 'LX' }),
  // --- Male lockers (24): sols starp skapīšiem
  eq('BENCH-24', 'bench', 1, 77.8, 15.5, 90, { zone: '24' }),
];
EQUIPMENT.push(...V20_EQUIPMENT);

// ---------------------------------------------------------------------------------------------
// v21: lietotāja punkti (x;z;y): front desk 11,6;−9,5;4,5 (L1 ziemeļu mala), Interior workshop 78,5;22,4;4,5 (34, pie ziemeļu
// sienas), paklāju ruļļi 71,5;31,6;4,5 (34 rietumu siena; zāles siena x 70,8…71,2 – virsma 71,2). Pārējais – pēc telpu numuriem updated2 plānos.
const DIRTY_DOZEN_X = [72.2, 74.2, 76.2, 78.2, 80.2, 82.2];
const EVOLUTION = [
  ['organisms', 'First organisms', '≈ 3.8 billion years ago', 'Day one of life on Earth. Still no tooling plan.'],
  ['dinos', 'Dinosaurs', '≈ 230–66 million years ago', 'Grounded for 165 million years. Classic AOG.'],
  ['tools', 'Early humans discover tools', '≈ 2.6 million years ago', 'First torque wrench: a rock. Calibration optional.'],
  ['wheel', 'The wheel', '≈ 3500 BC', 'Invented, inspected, still waiting for tyre pressure data.'],
  ['industrial', 'Industrial Revolution', '1760–1840', 'Steam, gears and the first “it worked yesterday”.'],
  ['aviation', 'Early aviation', '1903', 'The maintenance manual was one page. Mostly glue.'],
  ['jet', 'Jet-age maintenance', '1950s', 'Faster aircraft. Longer task cards.'],
  ['space', 'Spaceflight', '1961', 'The FOD walk now includes the whole orbit.'],
  ['galactic', 'Intergalactic maintenance', 'Some day', 'The part is in stock. Delivery in 12 light-years.'],
];
const V21_EQUIPMENT = [
  // --- 1. Mechanics room (14, 1. stāvs): Dirty Dozen – 6 pie ziemeļu sienas (virsma z 66,3), 6 pie dienvidu (z 74,25);
  // Bay 2 projekta lapa pie rietumu sienas (virsma x 71,1) starp telpas stūri un durvīm (z 69,7…70,9)
  ...DIRTY_DOZEN_X.map((x, i) => eq(`DD-14-${i + 1}`, 'hfPlacard', 0, x, 66.315, 0, { zone: '14', index: i })),
  ...DIRTY_DOZEN_X.map((x, i) => eq(`DD-14-${i + 7}`, 'hfPlacard', 0, x, 74.235, 180, { zone: '14', index: i + 6 })),
  eq('BAY2-SHEET', 'projectSheet', 0, 71.215, 68.0, 90, { zone: '14', lines: ['Bay 2 Project: SUS', 'TC: 15902', 'TH: 32984', 'Grease: ASG33', 'Hyd fluid: Hyjet-5A'], note: 'Bay 2 projekta lapa' }),
  // --- 2. Toolstore (12): plaukti ar atslēgām, urbjmašīnām un jauktiem instrumentiem gar sienām; Tony apmācības punkti un
  // TS-DRILL / TS-TORQUE / TS-BOX / REG-12 / WB-121 paliek brīvi pieejami (telpas vidus brīvs)
  eq('TS-SH-1', 'toolShelf', 0, 73.2, 57.6, 180, { zone: '12', variant: 'spanners' }),
  eq('TS-SH-2', 'toolShelf', 0, 75.9, 57.6, 180, { zone: '12', variant: 'drills' }),
  eq('TS-SH-3', 'toolShelf', 0, 78.6, 57.6, 180, { zone: '12', variant: 'mixed' }),
  eq('TS-SH-4', 'toolShelf', 0, 71.475, 54.0, 90, { zone: '12', variant: 'spanners' }),
  eq('TS-SH-5', 'toolShelf', 0, 71.475, 41.6, 90, { zone: '12', variant: 'drills' }),
  eq('TS-SH-6', 'toolShelf', 0, 83.925, 41.4, 270, { zone: '12', variant: 'mixed' }),
  // --- 2. Breakroom (10, 2. stāvs): divi ledusskapji pa labi no durvīm, atkritumu tvertne pie kafijas stūrīša
  eq('FRIDGE-10-1', 'fridge', 1, 34.15, -4.55, 0, { zone: 'L10', group: 'FRIDGES-10' }),
  eq('FRIDGE-10-2', 'fridge', 1, 34.93, -4.55, 0, { zone: 'L10', group: 'FRIDGES-10', note2: 'WHOSE YOGHURT IS THIS?' }),
  eq('BIN-10', 'pedalBin', 1, 31.4, -4.65, 0, { zone: 'L10' }),
  // --- 3. Evolūcijas laika līnija – gaitenis K4 (2. stāvs) gar sienu x 74,4 starp Stairwell A (KA) un Male lockers (24):
  // 9 plakāti z 4,45…16,85 (starp KA durvīm z 2,1…3,3 un 24 durvīm z 17,5…18,5), skatās uz rietumiem (gaiteni)
  ...EVOLUTION.map(([stage, title, era, caption], i) => eq(`EVO-${i + 1}`, 'timelinePoster', 1, 74.285, +(4.45 + i * 1.55).toFixed(3), 270, { zone: 'K4', stage, title, era, caption, n: i + 1, of: EVOLUTION.length })),
  // --- 4. 2. stāvs: reģistratūra L1 ziemeļu malā (lietotāja punkts 11,6; −9,5), lete pret austrumiem (no gaiteņa K / KB nākošie),
  // administratore sēž rietumu pusē; trīs lidmašīnu modeļi uz letes. L1a↔L1 aile (x 6,55…18,9) paliek izejama abpus letei
  eq('FD-L1', 'frontDesk', 1, 11.6, -9.5, 90, { zone: 'L1', seated: OFFICE_LOOKS[2], npc: { id: 'FRONT-DESK', role: 'administrator' }, openPlan: true, note: 'front desk (11,6; −9,5; 4,5)' }),
  // HR – galds ar kūku un saldumiem telpas vidū (apkārt ≥ 0,9 m)
  eq('CAKE-HR', 'cakeTable', 1, 3.25, -15.1, 0, { zone: 'L2', note: 'kūka un saldumi' }),
  // Facility supervisor (16): angāra rasējums un ūdens / saspiestā gaisa shēmas pie dienvidu sienas (virsma z −6,75),
  // elektrības shēma pie austrumu sienas (virsma x 60,9)
  eq('BP-16-GA', 'blueprint', 1, 56.0, -6.765, 180, { zone: 'L16', variant: 'hangar', w: 2.6, h: 2.6, mountY: 0.95 }),
  eq('BP-16-W', 'blueprint', 1, 58.35, -6.765, 180, { zone: 'L16', variant: 'water', w: 0.95, h: 2.3 }),
  eq('BP-16-A', 'blueprint', 1, 59.5, -6.765, 180, { zone: 'L16', variant: 'air', w: 0.95, h: 2.3 }),
  eq('BP-16-E', 'blueprint', 1, 60.885, -8.3, 270, { zone: 'L16', variant: 'electric', w: 0.95, h: 2.3 }),
  // --- 5. Interior workshop (34): divas šujmašīnas pie 78,5; 22,4, otrs ādas / auduma plaukts pie austrumu sienas, paklāju
  // ruļļi pie rietumu sienas (71,5; 31,6), uz grīdas – paklājs, ko divi darbinieki griež joslās (ārpus ejām durvis W → sūknis
  // z 26,2…27,8 un sūknis → durvis S x 77,65)
  eq('SEW-34-1', 'sewingMachine', 1, 77.2, 23.4, 0, { zone: '34', note: 'rūpnieciskā šujmašīna' }),
  eq('SEW-34-2', 'sewingMachine', 1, 79.6, 23.4, 0, { zone: '34', note: 'rūpnieciskā šujmašīna' }),
  eq('RACK-34-2', 'fabricRack', 1, 83.9, 25.3, 270, { zone: '34', w: 1.6, d: 0.6, note: 'āda' }),
  eq('CROLLS-34', 'carpetRolls', 1, 71.45, 31.6, 90, { zone: '34', note: 'paklāju ruļļi (71,5; 31,6; 4,5)' }),
  eq('CUT-34', 'carpetCut', 1, 74.3, 30.6, 0, { zone: '34', cutters: [{ u: -0.8, v: -1.05, look: AMBIENT_LOOKS.workers[0], face: 0 }, { u: 0.7, v: 0.95, look: AMBIENT_LOOKS.workers[2], face: 180 }], note: 'paklāja joslu griešana' }),
];
EQUIPMENT.push(...V21_EQUIPMENT);

// ---------------------------------------------------------------------------------------------
// v20: caurlaižu punkts (ārā, dienvidos no ēkas) un gājēju pāreja. Lietotāja punkti 77;123;00 → 77;137 (x;z;y):
// pārejas ass x 77 no ēkas dienvidu fasādes līnijas (z 123) līdz z 137 – pāri iebrauktuves ceļam (z 124,5…135,5).
// Caurlaižu punkts – otrā pusē (z 138…146), visa ārpuse zila. Iekšā: ieeja dienvidos (nepārbaudītā puse) → metāla
// detektora vārti (cilvēkiem) → izeja ziemeļos uz pāreju; blakus – mantu skeneris „Explosives Detection” (somas
// noliek padeves rullīšos dienvidos, saņem ziemeļos). Kontroles līnija z 142 (stikla barjeras, vārti, skeneris, operators).
const CP = { x: [72, 82], z: [138, 146], h: 3.2, color: 0x1f5fbf, line: 142 };
const cp = (id, type, x, z, rot = 0, over = {}) => eq(id, type, 0, x, z, rot, { zone: 'CP', outdoor: true, group: 'CP-LINE', ...over });
const CHECKPOINT_EQUIPMENT = [
  cp('CP-BAR-W', 'glassBarrier', 74.02, CP.line, 0, { w: 3.84 }),
  cp('CP-WTMD', 'metalDetector', 76.6, CP.line, 0, { labelKey: 'world.metalDetector', colliders: [
    { u: [-0.65, -0.45], v: [-0.35, 0.35], y: [0, 2.25] }, { u: [0.45, 0.65], v: [-0.35, 0.35], y: [0, 2.25] }, { u: [-0.65, 0.65], v: [-0.35, 0.35], y: [2.05, 2.25] },
  ] }),
  cp('CP-BAR-E', 'glassBarrier', 77.86, CP.line, 0, { w: 1.2 }),
  cp('CP-XRAY', 'xrayScanner', 79.02, CP.line, 0, { labelKey: 'world.explosivesDetection', note: 'Explosives Detection – somas: padeve z 142,9…144,7 (dienvidi), saņemšana z 139,3…141,1 (ziemeļi)' }),
  cp('CP-OPS', 'desk', 80.28, CP.line, 90, { w: 1.2, d: 1.4, seated: GUARDS[2], npc: { id: 'GUARD-XRAY', role: 'guard' }, note: 'skenera operators (3. apsargs)' }),
  cp('CP-BAR-E2', 'glassBarrier', 81.445, CP.line, 0, { w: 0.89 }),
  cp('CP-GUARD-ID', 'guardPost', 73.9, 144.6, 0, { group: null, variant: 'id', guard: GUARDS[0], npcId: 'GUARD-ID', note: 'dokumentu pārbaude pie ieejas (1. apsargs)' }),
  cp('CP-GUARD-WAND', 'guardPost', 74.9, 140.35, 0, { group: null, variant: 'wand', w: 0.7, d: 0.7, guard: GUARDS[1], npcId: 'GUARD-WAND', note: 'pie detektora izejas ar rokas detektoru (2. apsargs)' }),
  cp('CP-TRAYS', 'bench', 80.9, 145.55, 180, { group: null, w: 1.4, variant: 'trays', note: 'pelēkās paplātes somām' }),
];
EQUIPMENT.push(...CHECKPOINT_EQUIPMENT);

// ---------------------------------------------------------------------------------------------
// v26: biroju ainas un ēdnīcas mijiedarbība (animācijas – src/game/scenesV26.js, konfigurācija – src/config/scenesV26.js).
const V26_EQUIPMENT = [
  // Finance (18): veļas aukla aiz kreisā loga (x 55,8…57,4) – darbiniece kar slapjas banknotes; durvis paliek aizvērtas
  eq('FIN-LINE', 'clothesline', 1, 56.9, -15.4, 0, { zone: 'L18', laundry: { look: AMBIENT_LOOKS.financeLaundry }, lineV: 0.35, basketU: -0.9, basketV: -0.35, note: 'veļas aukla ar slapjām banknotēm' }),
  // HR (2): tāfele pie dienvidu sienas (z −9,95; virsma −10,05), skatās uz ziemeļiem – telpas pusē
  eq('HR-BOARD', 'hrBoard', 1, 3.1, -10.08, 180, { zone: 'L2', note: 'People Hired / People Fired / People Who Deserve to Be Fired' }),
  // Lietotāja punkts 18,5;−14,6;4,5 (x;z;y): siena x 18,9 starp Lounge (L1c) un Stairwell B (KB) – virsma Lounge pusē x 18,8,
  // sertifikāti skatās uz rietumiem (Lounge). Siena tur pastāv z −16,4…−13,3 (ziemeļos – aila uz KB).
  eq('CERT-WALL', 'certificateWall', 1, 18.77, -14.6, 270, { zone: 'L1', openPlan: true, note: 'sertifikāti (18,5; −14,6; 4,5)' }),
  // IT Office (A): tikko pienācis sūtījums – kastu kaudzes abpus ejai no durvīm (x 66,85…68,85) līdz galdiem
  // (rot 90 / 270: w – gar z, d – gar x; priekša (+v) pret eju)
  ...[[65.5, -11.0, 'tv', 1.5, 1.9], [65.5, -12.75, 'pc', 1.5, 1.9], [65.5, -14.5, 'monitor', 1.5, 1.9], [65.5, -16.25, 'mixed', 1.5, 1.9],
    [69.8, -11.05, 'tv', 1.1, 1.0], [69.8, -15.95, 'monitor', 1.1, 1.0]].map(([x, z, v, w, d], i) =>
    eq(`IT-BOX-${i + 1}`, 'shipmentStack', 1, x, z, i < 4 ? 90 : 270, { zone: 'LA-IT', group: 'IT-SHIPMENT', variant: v, w, d, note: 'jaunas tehnikas sūtījums' })),
  eq('IT-POSTER95', 'retroOsPoster', 1, 70.88, -17.3, 270, { zone: 'LA-IT', note: '90. gadu darbvirsmas stila plakāts' }),
  eq('IT-FLOPPY', 'floppyDisplay', 1, 70.87, -18.85, 270, { zone: 'LA-IT', note: 'disketju kolekcija' }),
  eq('IT-SIGN', 'itSign', 1, 64.515, -18.4, 90, { zone: 'LA-IT', note: 'Have you tried turning it off and on again?' }),
  eq('IT-MAT', 'nerdMat', 1, 67.85, -10.75, 0, { zone: 'LA-IT', note: 'kājslauķis pie durvīm' }),
  // Ēdnīca (C1): šķīvju ratiņi letes sākumā (pie paplātēm, dienvidu gals) – no tiem paņem šķīvi
  eq('PLATES-C1', 'plateDispenser', 1, 71.5, -10.85, 0, { zone: 'C1', group: 'C1-LINE', note: 'šķīvji – sākums pašapkalpošanās līnijai' }),
];
EQUIPMENT.push(...V26_EQUIPMENT);
const SITE = {
  // kartes / navigācijas laukums ārpus ēkas (ēka + caurlaižu punkts)
  x: [-2, 88], z: [-21.9, 149],
  road: { z: [124.5, 135.5], x: [-40, 125], centerDash: true },
  crossing: { x: 77, z: [123, 137], w: 4, from: [77, 123], to: [77, 137], note: 'lietotāja punkti 77;123;00 → 77;137' },
  checkpoint: { room: 'CP', ...CP },
};

// ---------------------------------------------------------------------------------------------
// v20: tilta celtņi virs Bay 1 un Bay 2. Sliežu ceļš (runway) gar z (divas sijas pie x 26 un 56, piekārtas pie jumta
// kopnēm), tilts (bridge) pārvietojas gar z, ratiņi (trolley) gar tiltu (x), āķis (hook) – vertikāli. Visi parametri un
// stāvoklis – src/world/cranes.js (CraneSystem), daļas – world.cranes.get(id).parts (runwayRails, bridge, trolley, hook).
const CRANES = [
  { id: 'CRANE-BAY1', bay: 'BAY1', railX: [26, 56], z: [1.5, 52.5], railY: 13.4, start: { z: 20, x: 41, hookY: 9.5 }, capacityT: 10 },
  { id: 'CRANE-BAY2', bay: 'BAY2', railX: [26, 56], z: [57.5, 108.5], railY: 13.4, start: { z: 85.4, x: 41, hookY: 9.5 }, capacityT: 10 },
];

// v20: apzīmētās kastes paletēs (katru pārvieto tikai savs paletes pacēlājs – lifter)
const CARGO = [
  { id: 'BOX-1', lifter: 'PLT-1', level: 0, x: 31.0, z: 118.6, rot: 0, w: 0.8, d: 1.1, h: 1.0, label: 'BOX 1', zone: '21' },
  { id: 'BOX-2', lifter: 'PLT-2', level: 0, x: 15.4, z: 17.0, rot: 90, w: 0.8, d: 1.1, h: 1.0, label: 'BOX 2', zone: 'Bay 1' },
  { id: 'BOX-3', lifter: 'PLT-3', level: 0, x: 12.4, z: 101.5, rot: 90, w: 0.8, d: 1.1, h: 1.0, label: 'BOX 3', zone: 'Bay 2' },
];

// ---------------------------------------------------------------------------------------------
// v18: Atveramie vārtiņi (spēlētājs atver / aizver ar E). axis 'x' – vārtiņi gar x ass līniju z = c (centrs s, platums w);
// hinge −1 – eņģe pie s − w/2; opens −1 – veras uz −z pusi (uz āru no nožogojuma). Aizvērti – šķērslis (model.dynamic).
const GATES = [
  { id: 'GATE-APK', level: 0, axis: 'x', c: 60, s: 57.5, w: 1.2, h: 1.25, hinge: -1, opens: -1, fence: 'FENCE-APK' },
];

// v18: Atsevišķi paņemami priekšmeti (E – paņemt rokās, E – nolikt atpakaļ vietā vai uz grīdas). Spēlē – inventārs
// (main.js: inventory.hand / inventory.placed). x, z, y – sākuma vieta (y – augstums virs līmeņa grīdas), rot – grādi,
// slot – statīvs, kurā priekšmetu var nolikt atpakaļ. Pistoles karājas uz āķiem (GREASE-RACK priekša – x 55,65),
// trauciņi – DRIP-RACK plauktos (priekša – x 59,3).
const PICKABLES = [
  ...[62.25, 62.75, 63.25, 63.75].map((z, i) => ({ id: `ASG33-${i + 1}`, kind: 'greaseGun', level: 0, x: 55.72, z, y: 1.42, rot: 90, slot: 'GREASE-RACK', label: 'ASG33' })),
  ...[[62.68, 0.42], [63.32, 0.42], [62.68, 0.83], [63.32, 0.83]].map(([z, y], i) => ({ id: `DT-${i + 1}`, kind: 'dripTray', level: 0, x: 59.62, z, y, rot: 90, slot: 'DRIP-RACK' })),
];

// ---------------------------------------------------------------------------------------------
// Pārvietojami objekti (src/world/movables.js). Katram tipam: izmēri w × d × h (h = sadursmju augstums,
// ieskaitot margas), satveršanas punkti grips (lokāli: u – gar platumu, v – gar dziļumu; tur stāv spēlētājs),
// stumšanas ātrums m/s un pagriešanas ātrums rad/s. crew > 1 – vajag vairākus cilvēkus (vēlāk, Danny kvests).
export const MOVABLE_TYPES = {
  // walk – staigājama: kāpnes aizmugurē, klājs (deckD garš) priekšā deckH augstumā; dock – pieliekama pie lidmašīnas durvīm
  doorPlatform: { name: 'Pārvietojama durvju platforma', w: 2.2, d: 3.6, h: 4.0, deckH: 2.9, dock: true, walk: { deckD: 1.6 }, pushAxis: 'v', pushSpeed: 0.55, rotateSpeed: 0.3,
    grips: [{ u: -0.55, v: -2.25 }, { u: 0.55, v: -2.25 }] },
  // v19: nekustīga ieejas platforma pie R2/L2 durvīm (durvju platformas modelis, bez satveršanas punktiem – nevar stumt).
  // manualDoor – pieliktās durvis atver / aizver spēlētājs ar E (uz klāja vai salonā pie durvīm).
  // v21: paceļams klājs (liftDeck) – lielāks klājs, josla gar galeriju (strip) ar pakāpienu, kāpnes 3 m garas; klāja
  // augstums mainās ar vadības pulti uz klāja (world/liftDecks.js). Staigāšanas virsmas – walk.zones (lokāli u, v).
  // v22: pārvietojama ar brigādi (crewCall – palīgus izsauc mehāniķis pie mezanīna datora, src/game/platformCrew.js): četri
  // stūri (grips – katrai platformai, sk. entryGrips), stumj kā smago platformu (forward); crewFit – arī palīgiem jāsaiet.
  entryPlatform: { name: 'Ieejas platforma (R2/L2)', w: 3.04, d: 4.6, h: 4.0, deckH: 2.9, dock: true, docked: true, fixed: true, manualDoor: true, walk: { deckD: 1.6 },
    crew: 4, crewCall: true, crewFit: true, pushAxis: 'forward', pushSpeed: 0.35, rotateSpeed: 0.12, grips: [] },
  // Smagā platforma: stumj četri (stūros), virziens – vienmēr uz priekšu (pushAxis 'v'). Danny kvests.
  crewPlatform: { name: 'Smagā apkopes platforma', w: 3.0, d: 4.0, h: 4.1, deckH: 2.9, dock: true, walk: { deckD: 1.8 }, crew: 4, pushAxis: 'forward',
    pushSpeed: 0.35, rotateSpeed: 0.12,
    grips: [{ u: -1.95, v: -1.55 }, { u: 1.95, v: -1.55 }, { u: -1.95, v: 1.55 }, { u: 1.95, v: 1.55 }] },
  // Maza trīsstūrveida dzinēja platforma (durvju platformu stilā): sānos trīsstūra rāmji, kāpnes no zemes līdz mazam
  // klājam priekšā (pret dzinēju), 4 riteņi; stumj aiz kāpnēm (grips), apstājas pie lidmašīnas un sienām.
  enginePlatform: { name: 'Dzinēja platforma (trīsstūra)', w: 1.4, d: 2.4, h: 2.25, deckH: 1.25, dock: true, walk: { deckD: 0.7, railH: 1.0 },
    pushAxis: 'v', pushSpeed: 0.6, rotateSpeed: 0.45, grips: [{ u: -0.35, v: -1.65 }, { u: 0.35, v: -1.65 }] },
  wingPlatform: { name: 'Spārnu apkopes platforma', w: 4.0, d: 2.0, h: 2.6, deckH: 1.6, pushAxis: 'v', pushSpeed: 0.6, rotateSpeed: 0.35,
    grips: [{ u: -1.2, v: -1.45 }, { u: 1.2, v: -1.45 }, { u: -1.2, v: 1.45 }, { u: 1.2, v: 1.45 }] },
  workbench: { name: 'Darbagalds uz riteņiem', w: 2.0, d: 0.8, h: 0.95, pushSpeed: 0.7, rotateSpeed: 0.6,
    grips: [{ u: -1.45, v: 0 }, { u: 1.45, v: 0 }] },
  toolCart: { name: 'Instrumentu ratiņi', w: 1.0, d: 0.6, h: 1.0, pushSpeed: 1.0, rotateSpeed: 0.9,
    grips: [{ u: 0.95, v: 0 }, { u: -0.95, v: 0 }] },
  // v18: atkritumu tvertne – satver aiz augšējā roktura (aizmugurē, −v); W stumj uz priekšu, S velk, A/D griež. Kustībā
  // tvertne sasveras uz aizmugurējiem riteņiem (tilt: leņķis rad, ass – riteņu ass lokāli y / v), atlaižot – atgriežas stāvus.
  // v20: kompakts paletes pacēlājs (rokla): aizmugurē stāvēšanas platforma (v −1,05…−0,7), korpuss ar stūres rokturi
  // (−0,7…−0,1), dakšas uz priekšu (−0,1…1,05). E – satvert un stumt (tāpat kā ratiņus), G – uzkāpt / nokāpt (brauc kā ar
  // skrejriteni), F – pacelt / nolaist dakšas (paņem / noliek savu apzīmēto kasti, src/world/palletLifters.js).
  palletLifter: { name: 'Paletes pacēlājs (rokla)', w: 0.8, d: 2.1, h: 1.35, pushAxis: 'v', pushSpeed: 0.9, rotateSpeed: 0.8,
    grips: [{ u: 0, v: -1.5 }],
    lifter: { chassisV: [-1.05, -0.1], loadV: 0.47, lift: 0.12, alignU: 0.22, alignV: 0.3, alignDeg: 12, rideV: -0.87, rideSpeed: 2.6, rideTurn: 1.3, rideH: 2.0, deck: 0.16 } },
  // v23: vienkārši rokas paletes rati (bez platformas): braucējs stāv uz dakšām pie sūkņa ar seju pret rokturi (−v) un
  // atgrūžas ar kāju kā ar skrejriteni – scoot: paātrinājums ik grūdienā (accel m/s²), ripo (coast – palēnināšanās m/s²),
  // S – bremze (brake); rideSpeed (11 m/s) > skriešana (PLAYER.run 8,25). Kustība – sīkos soļos (step m), lai ātrumā
  // nebrauc cauri sienām; atsitoties – apstājas.
  handJack: { name: 'Rokas paletes rati (rokla)', w: 0.56, d: 1.7, h: 1.2, pushAxis: 'v', pushSpeed: 1.1, rotateSpeed: 1.0,
    grips: [{ u: 0, v: -1.1 }],
    lifter: { chassisV: [-0.85, -0.42], loadV: 0.3, lift: 0.1, alignU: 0.2, alignV: 0.3, alignDeg: 12, rideV: -0.12, rideSpeed: 11, rideTurn: 1.7, rideH: 2.0, deck: 0.09,
      scoot: { accel: 6.5, coast: 1.4, brake: 10, reverse: 1.5, kick: 0.55, step: 0.08 } } },
  wasteBin: { name: 'Atkritumu tvertne uz riteņiem', w: 0.6, d: 0.74, h: 1.07, furniture: true, pushAxis: 'v', pushSpeed: 0.95, rotateSpeed: 1.3,
    tilt: { angle: 0.21, axleY: 0.1, axleV: -0.31 }, grips: [{ u: 0, v: -0.85 }] },
};
// A un C (A321) deguns un priekšējo durvju (L1/R1, u 4,75…5,75) x – pēc pagarināšanas deguns ir 6,94 m tuvāk vārtiem.
const NOSE_AC = +(29.43 - 6.94).toFixed(2);
const DOOR1_X = +(NOSE_AC + 5.25).toFixed(2);
/**
 * v19: ieejas platformas pie A un C aizmugurējām durvīm (R2 – ziemeļu puse, L2 – dienvidu). Klājs (+v) pret fizelāžu,
 * kāpnes prom no tās; klāja augstums = salona grīda (slieksnis, A320.cabin.floorY 2,9 m). Sprauga starp klāju un fizelāžu
 * ENTRY_GAP – plug durvju vērtne izvirzās 0,25 m uz āru un slīd uz priekšu (render/aircraft.js), tāpēc klājs to neaizšķērso.
 * Platforma pabīdīta ENTRY_FWD uz deguna pusi, lai klājs (un galva uz tā) paliek ārpus galerijas (x < 61).
 * A321 R2/L2: u 30…31 + pagarinājums 6,94; fizelāžas ārsiena |v| 1,98 (A320.cabin.wallV) – tests v19 salīdzina ar tipu.
 */
const ENTRY_GAP = 0.34;
const ENTRY_FWD = 0.45;
const ENTRY_DOOR_U = 30.5 + 6.94;
const ENTRY_WALL_V = 1.98;
const ENTRY_SILL = 2.9;
/**
 * v21: Bay 2 (C) pacelta uz pacēlājiem. Mērķis – salona grīda mezanīna līmenī (+1,6 m), bet horizontālais stabilizators
 * (augša y 6,1, kolīzija 6,12) atrodas zem astes doka TD-C 1. līmeņa: platformas apakša 7,45 m, dzeltenā apmale (z 81,6 un
 * 89,2) – 7,30 m. Paceļ tikai līdz redzamai atstarpei 0,15 m līdz apmalei: 6,1 + 1,05 = 7,15 m (kolīzija 7,17 m).
 * Salona grīda tad 3,95 m – līdz mezanīnam (4,5 m) paliek 0,55 m (ieejas platformu josla ar pakāpienu, sk. zemāk).
 */
export const TAIL_DOCK_APRON_Y = 7.3;
export const BAY2_LIFT = 1.05;
export const LIFTED_SILL = +(ENTRY_SILL + BAY2_LIFT).toFixed(2);
/**
 * v21: R2/L2 platformas ar paceļamu klāju. Klājs (+v, pret fizelāžu) 3,04 × 1,6 m; kāpnes (−v) 3,0 m garas, rietumu pusē
 * (1,89 m platas); austrumu pusē – josla (strip) 1,0 m plata gar kāpnēm līdz vietai, kur sākas galerija (ārpus astes doka
 * izgriezuma), austrumu mala x 61,0 = galerijas mala. Joslas austrumu 0,35 m – pakāpiens (+0,275 m), lai no klāja (3,95)
 * uz galeriju (4,5) ir divi vienādi soļi. Klāja augstums: no sliekšņa uz zemes (2,9) līdz paceltās lidmašīnas slieksnim
 * (3,95) abos angāros. Lokāli: e = s·u – koordināta uz austrumiem (R2 rot 0 → s +1, L2 rot 180 → s −1).
 */
const LIFT_DECK = { min: ENTRY_SILL, max: LIFTED_SILL, speed: 0.15, stripW: 1.0, stepW: 0.35, stepH: +((4.5 - LIFTED_SILL) / 2).toFixed(3), stripL: 1.4, railH: 1.1 };
function liftWalk(T, s) {
  const hw = T.w / 2;
  const hd = T.d / 2;
  const v0 = hd - T.walk.deckD; // klāja aizmugure
  const vs = v0 - LIFT_DECK.stripL; // joslas ziemeļu (aizmugures) gals
  const eStair = hw - LIFT_DECK.stripW - 0.05; // kāpņu austrumu mala
  const U = (e0, e1) => (s > 0 ? [e0, e1] : [-e1, -e0]); // austrumu koordināta → lokālais u
  return {
    deckD: T.walk.deckD,
    zones: [
      { id: 'stairs', u: U(-hw, eStair), v: [-hd, v0], ramp: true },
      { id: 'deck', u: U(-hw, hw), v: [v0, hd] },
      { id: 'strip', u: U(hw - LIFT_DECK.stripW, hw - LIFT_DECK.stepW), v: [vs, v0] },
      { id: 'step', u: U(hw - LIFT_DECK.stepW, hw), v: [vs, v0], dh: LIFT_DECK.stepH },
    ],
    // margas: rietumu mala (kāpnes + klājs), starp kāpnēm un joslu, joslas gals, klāja austrumu mala (pie astes izgriezuma)
    rails: [
      { id: 'W', u: U(-hw, -hw + 0.06), v: [-hd, hd], ref: [0, 1] },
      { id: 'mid', u: U(eStair, hw - LIFT_DECK.stripW), v: [-hd, v0], ref: [0, 2] },
      { id: 'stripEnd', u: U(hw - LIFT_DECK.stripW, hw), v: [vs - 0.06, vs], ref: [2, 3] },
      { id: 'E', u: U(hw - 0.06, hw), v: [v0 + 0.05, hd], ref: [1] },
    ],
    railH: LIFT_DECK.railH,
    controller: { u: s * (-hw + 0.25), v: v0 + 0.45 },
  };
}
/**
 * v22: R2/L2 platformas satveršanas punkti (lokāli; e = s·u – uz austrumiem). 0 – spēlētājs (aizmugurē, kāpņu rietumu pusē),
 * 1 – aizmugurē austrumos, 2 / 3 – sānos pie klāja (rietumos / austrumos, zem galerijas malas). Visi uz zāles grīdas.
 */
function entryGrips(T, s) {
  const hw = T.w / 2;
  const hd = T.d / 2;
  return [
    { u: s * -1.0, v: -hd - 0.45 },
    { u: s * 1.0, v: -hd - 0.45 },
    { u: s * -(hw + 0.42), v: hd - 0.8 },
    { u: s * (hw + 0.42), v: hd - 0.8 },
  ];
}
const entryPlatforms = (acId, axisZ, acLift = 0) => {
  const T = MOVABLE_TYPES.entryPlatform;
  const x = +(NOSE_AC + ENTRY_DOOR_U - ENTRY_FWD).toFixed(2);
  const off = ENTRY_WALL_V + ENTRY_GAP + T.d / 2;
  const bay = acId === 'A' ? 'Bay 1' : 'Bay 2';
  const lift = (s) => ({ liftDeck: { min: LIFT_DECK.min, max: LIFT_DECK.max, speed: LIFT_DECK.speed, east: s }, walk: liftWalk(T, s), grips: entryGrips(T, s) });
  // sākumā klājs sliekšņa augstumā (paceltai lidmašīnai – paceltā slieksnī)
  const deck = +(ENTRY_SILL + acLift).toFixed(2);
  return [
    mv(`EP-${acId}-R2`, 'entryPlatform', 0, x, +(axisZ - off).toFixed(2), 0, { zone: acId, aircraft: acId, door: 'R2', deckH: deck, ...lift(1), note: `${bay}: ieejas platforma pie ${acId} R2` }),
    mv(`EP-${acId}-L2`, 'entryPlatform', 0, x, +(axisZ + off).toFixed(2), 180, { zone: acId, aircraft: acId, door: 'L2', deckH: deck, ...lift(-1), note: `${bay}: ieejas platforma pie ${acId} L2` }),
  ];
};
const mv = (id, type, level, x, z, rot = 0, over = {}) => {
  const { name, ...t } = MOVABLE_TYPES[type];
  return { id, type, level, x, z, rot, ...t, ...over };
};
// Galdi un ratiņi, kas iepriekš bija nekustīgs ekipējums, tagad ir pārvietojami (tās pašas vietas).
// v18: arī atkritumu tvertnes (variants – sarkana / zaļa – saglabājas).
/**
 * v23: datorgaldu ekrāni – vairs nav vienkāršu zilu ekrānu. Galdiem bez screen: mechanics rooms (14, 32, 32b) – AMM lapas
 * vai ēdiena pasūtīšana; pārējie (biroji abos stāvos) – pēc kārtas e-pasts, izklājlapa, pasjanss, „trīs rindā” spēle.
 */
export const MECHANICS_ROOMS = new Set(['14', '32', '32b']);
export const OFFICE_SCREENS = ['email', 'sheet', 'solitaire', 'match3'];
function assignScreens(list) {
  let m = 0;
  let o = 0;
  return list.map((e) => {
    if (e.type !== 'desk' || e.screen) return e;
    const screen = MECHANICS_ROOMS.has(e.zone) ? (m++ % 3 === 2 ? 'food' : `amm:${m}`) : OFFICE_SCREENS[o++ % OFFICE_SCREENS.length];
    return { ...e, screen };
  });
}
const MOVABLE_FROM_EQUIPMENT = new Set(['workbench', 'toolCart', 'wasteBin']);
const MOVABLES = [
  // Pārvietojamas durvju platformas pretī A un C priekšējām kreisajām durvīm (L1, 5,25 m no deguna), klājs 2,9 m
  mv('MP-A1', 'doorPlatform', 0, DOOR1_X, 30.2, 180, { zone: 'A', note: 'pretī A L1 durvīm (jāpiestumj)' }),
  mv('MP-C1', 'doorPlatform', 0, DOOR1_X, 90.6, 180, { zone: 'C', note: 'pretī C L1 durvīm (jāpiestumj)' }),
  // Smagā platforma A ziemeļu pusē, pretī R1 durvīm (Danny kvests: stumj līdz atzīmētajai zonai)
  mv('MP-A2', 'crewPlatform', 0, DOOR1_X, 14.5, 0, { zone: 'A', note: 'Danny kvests – pie A R1 durvīm' }),
  // Trīsstūrveida dzinēju platformas: priekša (klājs) pret dzinēju, 0,5 m no motorgondolas
  mv('PL-A1', 'enginePlatform', 0, 41.13, 33.6, 180, { zone: 'A', note: 'A dienvidu dzinējs' }),
  mv('PL-A2', 'enginePlatform', 0, 41.13, 16.4, 0, { zone: 'A', note: 'A ziemeļu dzinējs' }),
  mv('PL-B1', 'enginePlatform', 0, 35.7, 63.8, 180, { zone: 'B', note: 'B dienvidu dzinējs' }),
  mv('PL-B2', 'enginePlatform', 0, 35.7, 46.6, 0, { zone: 'B', note: 'B ziemeļu dzinējs – sūkņa kvesta vieta' }),
  mv('PL-C1', 'enginePlatform', 0, 41.13, 76.8, 0, { zone: 'C', note: 'C ziemeļu dzinējs' }),
  mv('PL-C2', 'enginePlatform', 0, 41.13, 94.0, 180, { zone: 'C', note: 'C dienvidu dzinējs' }),
  // Spārnu apkopes platformas pie A dienvidu un C ziemeļu spārna galiem (aiz spārnu dokiem)
  mv('WP-A', 'wingPlatform', 0, 47.0, 39.8, 0, { zone: 'A' }),
  mv('WP-C', 'wingPlatform', 0, 47.0, 70.6, 0, { zone: 'C' }),
  // v19: nekustīgas ieejas platformas pie R2 un L2 (Bay 1 – A, Bay 2 – C)
  ...entryPlatforms('A', 25),
  ...entryPlatforms('C', 85.4, BAY2_LIFT),
  // v20: paletes pacēlāji – Warehouse (21), Bay 1 (pie dzinēja statīva) un Bay 2; katram sava kaste (CARGO)
  mv('PLT-1', 'palletLifter', 0, 31.0, 115.0, 0, { zone: '21', box: 'BOX-1' }),
  mv('PLT-2', 'palletLifter', 0, 11.5, 17.0, 90, { zone: 'Bay 1', box: 'BOX-2' }),
  mv('PLT-3', 'palletLifter', 0, 8.5, 101.5, 90, { zone: 'Bay 2', box: 'BOX-3' }),
  // v23: rokas paletes rati uz zāles grīdas (dienvidu josla aiz Bay 2) – braucams (G), garš brīvs posms gar z ≈ 104
  mv('RJ-1', 'handJack', 0, 46.0, 103.7, 270, { zone: 'Bay 2' }),
  // v27: sacīkšu rokla (The Rokla Grand Prix) – starta režģa vidējā josla; ārpus sacīkstēm paslēpta (raceOnly, src/game/race.js)
  mv('RJ-RACE', 'handJack', 0, 41.0, 103.5, 90, { zone: 'Bay 2', raceOnly: true }),
  ...EQUIPMENT.filter((e) => MOVABLE_FROM_EQUIPMENT.has(e.type)).map((e) => mv(e.id, e.type, e.level, e.x, e.z, e.rot, { zone: e.zone, w: e.w, d: e.d, h: e.h, ...(e.variant ? { variant: e.variant } : {}) })),
];

// ---------------------------------------------------------------------------------------------
// Nekustīgas staigājamas konstrukcijas (tā pati staigāšanas fizika kā platformām, bet bez satveršanas punktiem).
// Spārnu doki (wing docks): lielas sastatnes zem A un C spārnu vidusdaļas. Klājs 2,0 m – stāvošam mehāniķim galva
// ~3,8 m, spārna apakša šajā vietā ≥ 3,9 m (ar V formu). Kāpnes aiz spārna aizmugurējās malas (austrumos), klājs –
// zem spārna (uz rietumiem), sānos margas; starp dokiem un dzinēju platformām paliek ≥ 3,5 m brīvas ejas.
export const STRUCTURE_TYPES = {
  wingDock: { name: 'Spārnu doks (sastatnes)', w: 5.0, d: 5.6, h: 3.0, deckH: 2.0, walk: { deckD: 3.0, railH: 1.0 } },
  // v17: APU piekļuves platforma zem astes konusa (dzinēju platformu stilā – trīsstūra rāmji, kāpnes, mazs klājs).
  // Klājs 0,85 m: stāvošam (1,8 m) galva ~2,65 m, astes konusa apakša virs klāja ≥ 2,67 m – APU lūkas rokas stiepienā.
  apuPlatform: { name: 'APU piekļuves platforma', w: 1.6, d: 3.0, h: 1.85, deckH: 0.85, walk: { deckD: 1.2, railH: 1.0, frontRail: true } },
};
// APU platformas vieta: klājs zem astes konusa gala (x 65,3…66,9 – APU lūkas), centrēts uz lidmašīnas ass; kāpnes uz
// dienvidiem (rot 180: klājs +v uz ziemeļiem), pieeja no K1 ejas / zāles. Starp platformu un K1 eju (x 67,4) – 0,5 m.
const APU_DECK_X = 66.1;
const apuPlatform = (id, zc, zone, lift = 0) => {
  const t = STRUCTURE_TYPES.apuPlatform;
  const zCenter = zc + (t.d / 2 - t.walk.deckD / 2); // klāja centrs uz ass
  // v21: paceltai lidmašīnai klājs par lift augstāk (APU lūkas joprojām rokas stiepienā)
  return st(id, 'apuPlatform', 0, APU_DECK_X, +zCenter.toFixed(2), 180, { zone, aircraft: zone, note: `${zone} APU piekļuve (zem astes doka)`, ...(lift ? { deckH: +(t.deckH + lift).toFixed(2), h: +(t.h + lift).toFixed(2), lift } : {}) });
};
const st = (id, type, level, x, z, rot = 0, over = {}) => {
  const { name, ...t } = STRUCTURE_TYPES[type];
  return { id, type, level, x, z, rot, ...t, ...over };
};
// rot 270: klājs (+v) uz rietumiem (pret spārna priekšējo malu)
const STRUCTURES = [
  st('WD-A-N', 'wingDock', 0, 48.2, 15.0, 270, { zone: 'A', note: 'A ziemeļu spārns' }),
  st('WD-A-S', 'wingDock', 0, 48.2, 35.0, 270, { zone: 'A', note: 'A dienvidu spārns' }),
  st('WD-C-N', 'wingDock', 0, 48.2, 75.4, 270, { zone: 'C', note: 'C ziemeļu spārns' }),
  st('WD-C-S', 'wingDock', 0, 48.2, 95.4, 270, { zone: 'C', note: 'C dienvidu spārns' }),
  // v17: APU piekļuves platformas zem astes dokiem (Bay 1 – A, Bay 2 – C)
  apuPlatform('APU-A', 25, 'A'),
  apuPlatform('APU-C', 85.4, 'C', BAY2_LIFT),
];

// ---------------------------------------------------------------------------------------------
// Zāle un mezanīns. Galvenie izmēri vienuviet.
const HALL = { x: [0, 71], z: [0, 110], height: 18 };
const GALLERY_X = [61, 71]; // galerija 27 (10 m) gar zāles austrumu sienu, y 4.5
const STAIR_LEN = 7.5; // 25 pakāpieni × 0.30 m
// dir '+z' – apakša ziemeļos; '-z' – apakša dienvidos (G1 un G2 – pēc bay1 mezzanine.png apgrieztas).
const gStair = (id, z0, dir = '+z') => ({ id, name: `Galerijas kāpnes ${id}`, x: [61.1, 63.9], z: [z0, z0 + STAIR_LEN], dir, y0: 0, y1: 4.5 });
const GALLERY_STAIRS = [gStair('G1', 6.1, '-z'), gStair('G2', 40.75, '-z'), gStair('G3', 96.25)];
/** Kāpņu apakšējā gala z (pieejas zona un marķējums). */
const stairBottomZ = (s) => (s.dir === '-z' ? s.z[1] : s.z[0]);

// ---------------------------------------------------------------------------------------------
// TAIL DOCK: izgriezums mezanīnā lidmašīnas astei + U veida platformas 3 līmeņos ar kāpnēm.
// A320 aste ieiet izgriezumā līdz x 67. Izgriezums = fizelāža (±1,98 m) + 2 m katrā pusē; horizontālais
// stabilizators (±6,23 m, y 5,4…6,6) iet virs mezanīna klāja, tāpēc izgriezuma sānu margas ir zemas (0,7 m).
// 2,4 m starp līmeņiem (platforma 0,15 m → 2,25 m brīvs augstums; tēls ar ķiveri ~2,0 m).
// 1. līmenis virs stabilizatora (6,6 m), 3. līmenis pie kila gala (11,76 m).
// v11: pacelti par 0,6 m – brīvs augstums starp mezanīnu (4,5) un 1. līmeņa apakšu 2,95 m (bija 2,35 m).
export const TAIL_DOCK_LEVELS = [7.6, 10.0, 12.4];
const DOCK = { cut: [61, 68], halfCut: 4.0, plat: [61.3, 70.6], half: 3.8, slot: 1.2, slotEnd: 67.8, wallStair: [69.3, 70.6], armStair: [63.9, 67.8], cutRailH: 0.7 };
function tailDock(id, zc, from) {
  const s = from === 'N' ? -1 : 1; // pusē, no kuras nāk kāpnes no mezanīna
  const [L1, L2, L3] = TAIL_DOCK_LEVELS;
  const footprint = { x: DOCK.plat, z: [zc - DOCK.half, zc + DOCK.half] };
  const slot = { id: `${id}-kils`, x: [DOCK.plat[0], DOCK.slotEnd], z: [zc - DOCK.slot, zc + DOCK.slot] };
  const d2 = { x: DOCK.armStair, z: [zc - 3.7, zc - 2.4] }; // ziemeļu plecā
  const d3 = { x: DOCK.armStair, z: [zc + 2.4, zc + 3.7] }; // dienvidu plecā
  const edge = zc + s * DOCK.half;
  // D1 gar sienu, augšgals tieši pie 1. līmeņa malas (bez laukuma)
  const d1Len = Math.round((L1 - 4.5) / 0.18) * 0.3; // 0,3 m solis
  const d1z = s < 0 ? [edge - d1Len, edge] : [edge, edge + d1Len];
  const hole = (r, id2) => ({ id: id2, x: [r.x[0] - 0.1, r.x[1] + 0.1], z: [r.z[0] - 0.1, r.z[1] + 0.1] });
  const slabs = [
    { id: `${id}-L1`, y: L1, ...footprint, walkable: true, steel: true, t: 0.15, dock: id, holes: [slot] },
    { id: `${id}-L2`, y: L2, ...footprint, walkable: true, steel: true, t: 0.15, dock: id, holes: [slot, hole(d2, `${id}-D2`)] },
    { id: `${id}-L3`, y: L3, ...footprint, walkable: true, steel: true, t: 0.15, dock: id, holes: [slot, hole(d3, `${id}-D3`)] },
  ];
  const stairs = [
    { id: `${id}-D1`, name: `Astes doks ${id}: mezanīns → 1. līmenis`, x: DOCK.wallStair, z: d1z, dir: s < 0 ? '+z' : '-z', y0: 4.5, y1: L1 },
    { id: `${id}-D2`, name: `Astes doks ${id}: 1. → 2. līmenis`, ...d2, dir: '-x', y0: L1, y1: L2 },
    { id: `${id}-D3`, name: `Astes doks ${id}: 2. → 3. līmenis`, ...d3, dir: '-x', y0: L2, y1: L3 },
  ];
  const [px0, px1] = DOCK.plat;
  const rails = [];
  const R = (rid, a, b, y, h) => rails.push({ id: `${id}-${rid}`, a, b, y, ...(h ? { h } : {}) });
  for (const [k, y] of TAIL_DOCK_LEVELS.entries()) {
    const n = k + 1;
    R(`L${n}-W1`, [px0, zc - DOCK.half], [px0, zc - DOCK.slot], y);
    R(`L${n}-W2`, [px0, zc + DOCK.slot], [px0, zc + DOCK.half], y);
    R(`L${n}-kN`, [px0, zc - DOCK.slot], [DOCK.slotEnd, zc - DOCK.slot], y);
    R(`L${n}-kS`, [px0, zc + DOCK.slot], [DOCK.slotEnd, zc + DOCK.slot], y);
    R(`L${n}-kE`, [DOCK.slotEnd, zc - DOCK.slot], [DOCK.slotEnd, zc + DOCK.slot], y);
    // ārmalas; 1. līmenī atstāta eja uz laukumu pie kāpnēm D1
    const nEnd = n === 1 && s < 0 ? DOCK.wallStair[0] : px1;
    const sEnd = n === 1 && s > 0 ? DOCK.wallStair[0] : px1;
    R(`L${n}-N`, [px0, zc - DOCK.half], [nEnd, zc - DOCK.half], y);
    R(`L${n}-S`, [px0, zc + DOCK.half], [sEnd, zc + DOCK.half], y);
  }
  for (const [r, lv, tag] of [[d2, L2, 'D2'], [d3, L3, 'D3']]) {
    R(`${tag}-a`, [r.x[0] - 0.1, r.z[0] - 0.1], [r.x[1] + 0.1, r.z[0] - 0.1], lv);
    R(`${tag}-b`, [r.x[0] - 0.1, r.z[1] + 0.1], [r.x[1] + 0.1, r.z[1] + 0.1], lv);
    R(`${tag}-c`, [r.x[1] + 0.1, r.z[0] - 0.1], [r.x[1] + 0.1, r.z[1] + 0.1], lv);
  }
  // izgriezuma malas mezanīna līmenī
  const cz = [zc - DOCK.halfCut, zc + DOCK.halfCut];
  R('cut-N', [DOCK.cut[0], cz[0]], [DOCK.cut[1], cz[0]], 4.5, DOCK.cutRailH);
  R('cut-S', [DOCK.cut[0], cz[1]], [DOCK.cut[1], cz[1]], 4.5, DOCK.cutRailH);
  R('cut-E', [DOCK.cut[1], cz[0]], [DOCK.cut[1], cz[1]], 4.5);
  return { id, zc, cutout: { id: `${id}-izgriezums`, x: DOCK.cut, z: cz }, footprint, slabs, stairs, rails };
}
const TAIL_DOCKS = [tailDock('TD-A', 25, 'N'), tailDock('TD-C', 85.4, 'N')];

/** Galerijas malas marga ar pārtraukumiem astes doku izgriezumos. */
// v21: noņemamas margas posmi pie R2/L2 platformu joslām (ārpus astes doka izgriezuma): klikšķis / E – noņem / uzliek.
// Posms sedz joslu (z ±0,7 ap joslas vidu) + 0,1 m; otrs gals – pie izgriezuma malas.
const ENTRY_OFF = 1.98 + 0.34 + 4.6 / 2; // ENTRY_WALL_V + ENTRY_GAP + entryPlatform.d / 2
const REMOVABLE_RAILS = TAIL_DOCKS.flatMap((d) => {
  const ac = d.id.slice(3); // 'TD-A' → 'A'
  return [
    { id: `RAIL-${ac}-R2`, aircraft: ac, door: 'R2', z: [+(d.zc - ENTRY_OFF - 0.8).toFixed(2), d.cutout.z[0]] },
    { id: `RAIL-${ac}-L2`, aircraft: ac, door: 'L2', z: [d.cutout.z[1], +(d.zc + ENTRY_OFF + 0.8).toFixed(2)] },
  ];
});
function galleryEdgeRails() {
  const cuts = TAIL_DOCKS.map((d) => d.cutout.z).sort((a, b) => a[0] - b[0]);
  const out = [];
  let z = HALL.z[0];
  const push = (z0, z1) => {
    // noņemamie posmi – atsevišķi (removable: spēlē dinamisks šķērslis)
    for (const r of REMOVABLE_RAILS.filter((q) => q.z[0] >= z0 - 1e-6 && q.z[1] <= z1 + 1e-6).sort((a, b) => a.z[0] - b.z[0])) {
      if (r.z[0] > z0 + 1e-6) out.push({ id: `gallery-edge-${out.length + 1}`, a: [61, z0], b: [61, r.z[0]], y: 4.5 });
      out.push({ id: r.id, a: [61, r.z[0]], b: [61, r.z[1]], y: 4.5, removable: true, aircraft: r.aircraft, door: r.door });
      z0 = r.z[1];
    }
    if (z1 > z0 + 1e-6) out.push({ id: `gallery-edge-${out.length + 1}`, a: [61, z0], b: [61, z1], y: 4.5 });
  };
  for (const [a, b] of cuts) {
    push(z, a);
    z = b;
  }
  push(z, HALL.z[1]);
  return out;
}

// ---------------------------------------------------------------------------------------------
// Lidmašīnu tipi. Daļu taisnstūri lokālās asīs: u – no deguna uz asti, v – sāniski (+ kreisā puse), y – augstums.
// Spārns sadalīts 4 posmos gar platumu: bultveida forma un V veida pacēlums (5°) – zem ārējās daļas ir vairāk vietas
// (spārnu doki). y0 = apakšējā virsma posma iekšējā galā, y1 = augšējā virsma ārējā galā.
const WING_TAN = Math.tan((5 * Math.PI) / 180);
const wingLE = (v) => 11.8 + ((v - 1.5) * 8.2) / 16; // priekšējā mala (no rasējuma pusspārna kontūras render/aircraft.js)
const WING_SEGMENTS = [[1.98, 6, 20.8], [6, 10, 21.2], [10, 14, 21.56], [14, 17.9, 21.8]];
const wingParts = (sd, sign) => WING_SEGMENTS.map(([v0, v1, te], i) => ({
  id: `wing${sd}${i + 1}`, u: [+wingLE(v0).toFixed(2), te],
  v: sign > 0 ? [v0, v1] : [-v1, -v0],
  y: [+(3.45 + v0 * WING_TAN - 0.05).toFixed(2), +(3.75 + v1 * WING_TAN + 0.05).toFixed(2)], overhead: true, wing: true,
}));

// v16: pilotu kabīne (A320, u – no deguna, v + – kreisā puse, y – augstums; grīda 2,9 m kā salonā). Sānu sienas seko
// fizelāžas profilam galvas augstumā (y 4,7): jo tuvāk degunam, jo šaurāk. Logi – COCKPIT_WINDOWS (aircraftDetailSpec.js),
// fizelāžā izgrieztas ailas ar caurspīdīgiem stikliem (render/aircraftDetail.js). Instrumentu panelis priekšā, centrālā
// pults starp krēsliem (starp krēsliem neiet – stāv aiz tiem), kapteinis pa kreisi (v +), otrais pilots pa labi.
const COCKPIT_PARTS = [
  ...[['L', 1], ['R', -1]].flatMap(([sd, s]) => [[1.15, 2.0, 0.95], [2.0, 2.8, 1.15], [2.8, 3.9, 1.4]].map(([u0, u1, w], i) =>
    ({ id: `cockpitWall${sd}${i + 1}`, u: [u0, u1], v: s > 0 ? [w, 1.98] : [-1.98, -w], y: [2.9, 5.5], collide: true, cabin: true }))),
  { id: 'cockpitRoof', u: [1.15, 3.9], v: [-1.98, 1.98], y: [4.85, 5.5], collide: true },
  { id: 'instrumentPanel', u: [1.15, 1.55], v: [-0.95, 0.95], y: [2.9, 4.05], collide: true, cabin: true, cockpit: 'panel' },
  { id: 'pedestal', u: [1.55, 2.5], v: [-0.22, 0.22], y: [2.9, 3.6], collide: true, cabin: true, cockpit: 'pedestal' },
  { id: 'seatCaptain', u: [2.1, 2.75], v: [0.3, 0.95], y: [2.9, 4.05], collide: true, cabin: true, cockpit: 'seat' },
  { id: 'seatFirstOfficer', u: [2.1, 2.75], v: [-0.95, -0.3], y: [2.9, 4.05], collide: true, cabin: true, cockpit: 'seat' },
  // starpsiena ar durvju ailu (|v| < 0,45) starp kabīni un salonu
  { id: 'bulkheadL', u: [3.87, 3.93], v: [0.45, 1.98], y: [2.9, 4.8], collide: true, cabin: true },
  { id: 'bulkheadR', u: [3.87, 3.93], v: [-1.98, -0.45], y: [2.9, 4.8], collide: true, cabin: true },
];

// v17: aste – kolīzija pēc redzamās formas (agrāk: fizelāžas apakšdaļa ±1,98 m, y 1,5 līdz pašam astes galam, astes
// kaste y 2,9…5,5 un stabilizators kā viens taisnstūris y 5,4…6,6 – zem astes konusa un tā sānos bija neredzama siena).
// Astes konuss (u 31,8 → gals) – posmi pa 0,3 m; katrā rādiuss posma sākumā (lielākais) pēc fizelāžas profila, ass
// augstumā 3,5 m. Konusa apakša paceļas (u 33,2 – 2,05 m, u 35,8 – 2,6 m, gals – 3,2 m), tāpēc zem tā var iet un no
// APU platformas sasniegt APU lūkas. Posmi ir `overhead` (virs galvas – zem tiem drīkst stāvēt zemi objekti).
const TAIL_PROFILE = [[1.975, 31.0], [1.85, 31.6], [1.45, 33.2], [0.9, 35.8], [0.3, 37.57]];
const tailRadius = (u) => {
  for (let i = 1; i < TAIL_PROFILE.length; i++) {
    const [r0, u0] = TAIL_PROFILE[i - 1];
    const [r1, u1] = TAIL_PROFILE[i];
    if (u <= u1) return r0 + ((r1 - r0) * (u - u0)) / (u1 - u0);
  }
  return TAIL_PROFILE[TAIL_PROFILE.length - 1][0];
};
const TAIL_CONE_PARTS = (() => {
  const out = [];
  const u0 = 31.8;
  const uEnd = 37.57;
  const n = Math.ceil((uEnd - u0) / 0.3 - 1e-9);
  for (let i = 0; i < n; i++) {
    const a = +(u0 + ((uEnd - u0) * i) / n).toFixed(3);
    const b = +(u0 + ((uEnd - u0) * (i + 1)) / n).toFixed(3);
    const r = +(tailRadius(a) + 0.03).toFixed(3);
    out.push({ id: `tailCone${i + 1}`, u: [a, b], v: [-r, r], y: [+(3.5 - r).toFixed(3), +Math.min(5.5, 3.5 + r).toFixed(3)], overhead: true, tailCone: true });
  }
  return out;
})();
// Horizontālais stabilizators (render/aircraft.js: bultveida, y 5,9…6,1) – josla gar platumu, katrā – no priekšējās
// līdz aizmugurējai malai šīs joslas iekšējā galā.
const TAILPLANE_PARTS = (() => {
  const le = (v) => 33.0 + ((Math.max(0.8, v) - 0.8) * 3.3) / 5.425;
  const te = (v) => 37.2 + ((6.225 - Math.min(6.225, Math.max(0.8, v))) * 0.2) / 5.425;
  const bands = [[0, 1.98], [1.98, 3.0], [3.0, 4.0], [4.0, 5.0], [5.0, 6.23]];
  return bands.flatMap(([v0, v1], i) => [1, -1].filter((s) => i > 0 || s > 0).map((s) => ({
    id: `tailplane${i + 1}${i === 0 ? '' : s > 0 ? 'L' : 'R'}`,
    u: [+le(v0).toFixed(3), +te(v0).toFixed(3)],
    v: i === 0 ? [-v1, v1] : s > 0 ? [v0, v1] : [-v1, -v0],
    y: [5.88, 6.12], overhead: true,
  })));
})();
// Vertikālais stabilizators (kils, ±0,175 m; render: punkti u 30 / 36,6 pie y 5,2 un 35,3 / 37,4 pie astes augstuma).
const FIN_PARTS = (() => {
  const yb = 5.2;
  const yt = 11.76;
  const n = 6;
  const le = (y) => 30.0 + ((y - yb) * 5.3) / (yt - yb);
  const te = (y) => 36.6 + ((y - yb) * 0.8) / (yt - yb);
  return Array.from({ length: n }, (_, i) => {
    const a = yb + ((yt - yb) * i) / n;
    const b = yb + ((yt - yb) * (i + 1)) / n;
    return { id: `fin${i + 1}`, u: [+le(a).toFixed(3), +te(b).toFixed(3)], v: [-0.2, 0.2], y: [+a.toFixed(3), +b.toFixed(3)], overhead: true, fin: true };
  });
})();

const A320 = {
  id: 'A320',
  name: 'A320 mēroga šaurā korpusa lidmašīna',
  length: 37.57, span: 35.8, height: 11.76, fuselageDiameter: 3.95, tailplaneSpan: 12.45, wheelbase: 12.64, track: 7.59,
  plugAt: 7.0, plug: 0, // pagarinājuma vieta (u) un garums – A320 bez pagarinājuma
  // Fizelāžas rotācijas virsmas profils [rādiuss, u]; punkti durvju malās, lai virsmā var izgriezt durvju ailas.
  profile: [[0.01, 0], [0.7, 0.35], [1.25, 1.0], [1.65, 2.0], [1.9, 3.2], [1.975, 4.6], [1.975, 4.75], [1.975, 5.75], [1.975, 7.0],
    [1.975, 27.5], [1.975, 30.0], [1.975, 31.0], [1.85, 31.6], [1.45, 33.2], [0.9, 35.8], [0.3, 37.57]],
  parts: [
    // Fizelāža ar izstaigājamu salonu: apakšdaļa līdz salona grīdai (3,2 m), deguns un aste pilni,
    // sānu sienas ar durvju ailām (L1/R1 priekšā, L2/R2 aizmugurē), jumts, sēdekļu rindas ar eju vidū.
    // v17: apakšdaļa līdz astes konusa sākumam (u 31,8); tālāk – TAIL_CONE_PARTS
    { id: 'fuselageLower', u: [0, 31.8], v: [-1.98, 1.98], y: [1.5, 2.9], collide: true },
    // v16: deguns pilns tikai līdz instrumentu panelim; aiz tā – izstaigājama pilotu kabīne (COCKPIT_PARTS)
    { id: 'noseCap', u: [0, 1.15], v: [-1.98, 1.98], y: [2.9, 5.5], collide: true },
    ...COCKPIT_PARTS,
    ...TAIL_CONE_PARTS,
    ...FIN_PARTS,
    { id: 'cabinRoof', u: [3.9, 31.8], v: [-1.98, 1.98], y: [4.8, 5.5], collide: true },
    ...[['R', -1.98, -1.55], ['L', 1.55, 1.98]].flatMap(([sd, v0, v1]) => [[3.9, 4.75], [5.75, 30.0], [31.0, 31.8]].map(([u0, u1], i) =>
      ({ id: `wall${sd}${i + 1}`, u: [u0, u1], v: [v0, v1], y: [2.9, 4.8], collide: true, cabin: true }))),
    { id: 'seatsR', u: [7.0, 29.0], v: [-1.45, -0.55], y: [2.9, 3.95], collide: true, cabin: true },
    { id: 'seatsL', u: [7.0, 29.0], v: [0.55, 1.45], y: [2.9, 3.95], collide: true, cabin: true },
    // v12: kompakta aizmugurējā galley pie aft pressure bulkhead (u 31,8): aiz L2/R2 durvīm (u 30…31), dziļums 0,75 m.
    // Šķērseja starp durvīm (u 30…31) un eja uz salonu (u 29…30) paliek brīva. Render: aircraft.js aftGalley().
    { id: 'galley', u: [31.05, 31.8], v: [-1.5, 1.5], y: [2.9, 4.75], collide: true, cabin: true, galley: true },
    ...wingParts('L', -1),
    ...wingParts('R', 1),
    ...TAILPLANE_PARTS,
    { id: 'engineL', u: [9.4, 14.0], v: [-6.9, -4.6], y: [0.55, 2.85], collide: true },
    { id: 'engineR', u: [9.4, 14.0], v: [4.6, 6.9], y: [0.55, 2.85], collide: true },
    { id: 'noseGear', u: [4.6, 5.6], v: [-0.5, 0.5], y: [0, 2.2], collide: true },
    { id: 'mainGearL', u: [17.2, 18.6], v: [-4.4, -3.2], y: [0, 2.6], collide: true },
    { id: 'mainGearR', u: [17.2, 18.6], v: [3.2, 4.4], y: [0, 2.6], collide: true },
  ],
  // Salona grīda (staigājama) un durvis. side +1 = kreisā (L, pa kreisi skatoties no kabīnes uz priekšu), −1 = labā (R).
  // Durvis atveras, kad pie tām pareizi pielikta durvju platforma (klājs sliekšņa augstumā, taisni, durvis klāja platumā).
  // cockpitDoor – durvis uz pilotu kabīni salona priekšējā starpsienā (u = cabin.u[0]); v16: atvērtas (open), aila 0,9 m.
  // cockpit – v16: pilotu kabīnes staigājamā grīda (u – no paneļa līdz starpsienai), sk. COCKPIT_PARTS.
  cabin: { u: [3.9, 31.8], v: [-1.55, 1.55], floorY: 2.9, wallV: [1.55, 1.98], doorTop: 4.8, cockpitDoor: { w: 0.9, h: 1.85, open: true },
    cockpit: { u: [1.15, 3.9], v: [-1.4, 1.4] } },
  doors: [
    { id: 'L1', u: [4.75, 5.75], side: 1 },
    { id: 'R1', u: [4.75, 5.75], side: -1 },
    { id: 'L2', u: [30.0, 31.0], side: 1 },
    { id: 'R2', u: [30.0, 31.0], side: -1 },
  ],
};

/** Pagarināts tips: visam, kas aiz plugAt, u palielinās par plug (daļas, kas šķērso plugAt, izstiepjas). */
export function stretchAircraftType(base, { id, name, plug }) {
  const U = (u) => (u > base.plugAt + 1e-9 ? +(u + plug).toFixed(3) : u);
  const span = (r) => [U(r[0]), U(r[1])];
  return {
    ...base, id, name, plug,
    length: U(base.length),
    profile: base.profile.map(([r, u]) => [r, U(u)]),
    parts: base.parts.map((p) => ({ ...p, u: span(p.u) })),
    cabin: { ...base.cabin, u: span(base.cabin.u) },
    doors: base.doors.map((d) => ({ ...d, u: span(d.u) })),
  };
}
// A321 mēroga garums 44,51 m: viss pagarinājums priekšā spārnam (aiz L1/R1 durvīm), lai aste paliek astes dokā
// un spārni – tajā pašā vietā (atstarpes līdz B nemainās).
const A321 = stretchAircraftType(A320, { id: 'A321', name: 'A321 mēroga pagarināta šaurā korpusa lidmašīna', plug: 6.94 });

// ---------------------------------------------------------------------------------------------
// v12: Lidmašīnu pacēlāji (aircraft jacks) pie A un C: 4 katrai – deguns, abi spārni, aste. Viens modelis
// (EQUIPMENT_TYPES.aircraftJack, render/props.js aircraftJack) ar pielāgojamu augstumu h: to rēķina līdz konkrētā
// atbalsta punkta apakšai (fizelāžas profils / spārna apakša ar V formu), tāpēc pacēlājs pieskaras lidmašīnai.
// Vietas (lokāli u – no deguna, v – sāniski; A321 koordinātās):
//   NOSE  u 1,8  – deguna apakšā, priekšā priekšējai šasijai un durvju platformām (MP-*1, MP-A2 iet x ≥ 26,2);
//   WING  u 22,6, |v| 5,55 – zem spārna starp dzinēja izplūdi un galveno šasiju (≥ 1 m no abiem), 1,3 m no spārnu dokiem;
//   TAIL  u 40,7 – zem astes konusa, zem galerijas starp ejām K5 (x ≤ 60,5) un K1 (x ≥ 67,4).
const FUSELAGE_AXIS_Y = 3.5; // render/aircraft.js cy
/** Fizelāžas rādiuss vietā u (lineāri pa profila punktiem). */
export function fuselageRadiusAt(type, u) {
  const p = type.profile;
  for (let i = 1; i < p.length; i++) {
    if (u <= p[i][1]) {
      const [r0, u0] = p[i - 1];
      const [r1, u1] = p[i];
      return r0 + ((r1 - r0) * (u - u0)) / Math.max(1e-9, u1 - u0);
    }
  }
  return p[p.length - 1][0];
}
/** Atbalsta punkta augstums: fizelāžas apakša vai spārna apakšējā virsma (V forma 5°). */
export function jackPointHeight(type, point, u, v) {
  const y = point === 'wing' ? 3.45 + Math.abs(v) * WING_TAN : FUSELAGE_AXIS_Y - fuselageRadiusAt(type, u);
  return +(y - 0.02).toFixed(2);
}
const JACK_POINTS = [
  { point: 'nose', u: 1.8, v: 0, w: 1.2 },
  { point: 'wing', side: 'L', u: 22.6, v: 5.55, w: 1.3 },
  { point: 'wing', side: 'R', u: 22.6, v: -5.55, w: 1.3 },
  { point: 'tail', u: 40.7, v: 0, w: 1.3 },
];
/** Pacēlāji vienai lidmašīnai (heading W: x = deguns + u, z = deguns + v). */
function jacksFor(acId, type, nose, lift = 0) {
  return JACK_POINTS.map((j) => {
    const id = `JK-${acId}-${j.point === 'wing' ? `W${j.side}` : j.point === 'nose' ? 'N' : 'T'}`;
    // v21: paceltai lidmašīnai (lift) virzulis izbīdīts par lift augstāk
    const h = +(jackPointHeight(type, j.point, j.u, j.v) + lift).toFixed(2);
    return eq(id, 'aircraftJack', 0, +(nose[0] + j.u).toFixed(2), +(nose[1] + j.v).toFixed(2), 0, {
      w: j.w, d: j.w, h, zone: acId, aircraft: acId, jackPoint: j.point, ...(lift ? { lift } : {}), note: `${acId} ${j.point}${j.side ? ` ${j.side}` : ''} pacēlājs`,
    });
  });
}
const JACKS = [...jacksFor('A', A321, [NOSE_AC, 25]), ...jacksFor('C', A321, [NOSE_AC, 85.4], BAY2_LIFT)];

// ---------------------------------------------------------------------------------------------
// Drošības aprīkojums pie zāles sienām (stabili id – kvesti var norādīt uz konkrētu objektu: safetyTarget(layout, id)).
// wall – siena, pie kuras piestiprināts (N/S/E/W); x/z – sienas virsmas punkts. Priekšā uz grīdas 1 × 1 m zīme:
// sarkana ar baltu liesmu (ugunsdzēšamais aparāts) vai zaļa ar baltu krustu (aptieciņa); zīmei jābūt brīvai.
const fe = (id, level, wall, x, z) => ({ id, kind: 'extinguisher', level, wall, x, z, ...SAFETY.extinguisher });
const fa = (id, level, wall, x, z) => ({ id, kind: 'firstAid', level, wall, x, z, ...SAFETY.firstAid });
const SAFETY = { extinguisher: { w: 0.4, d: 0.28, h: 0.75, mountY: 0.85 }, firstAid: { w: 0.6, d: 0.22, h: 0.6, mountY: 1.2 } };
const SAFETY_ITEMS = [
  // zāles ziemeļu siena (virsma z 0,2)
  fe('FE-01', 0, 'N', 10.0, 0.2),
  fe('FE-02', 0, 'N', 21.8, 0.2),
  fe('FE-03', 0, 'W', 62.3, 1.75), // 33c izbūves austrumu siena (zem galerijas, pie ejas P2)
  // zāles dienvidu siena (virsma z 109,8)
  fe('FE-04', 0, 'S', 17.5, 109.8),
  fa('FA-01', 0, 'S', 20.4, 109.8),
  fe('FE-05', 0, 'S', 36.6, 109.8),
  // zāles austrumu siena zem galerijas (virsma x 70,8)
  fe('FE-06', 0, 'E', 70.8, 11.0),
  fe('FE-07', 0, 'E', 70.8, 30.0),
  fa('FA-02', 0, 'E', 70.8, 41.2),
  fe('FE-08', 0, 'E', 70.8, 56.2),
  fe('FE-09', 0, 'E', 70.8, 84.0),
  fe('FE-10', 0, 'E', 70.8, 106.5),
  // galerija (mezanīns), austrumu siena
  fe('FE-11', 1, 'E', 70.8, 12.0),
  fa('FA-03', 1, 'E', 70.8, 45.0),
  fe('FE-12', 1, 'E', 70.8, 66.0),
  fe('FE-13', 1, 'E', 70.8, 98.0),
  // v20: Avionics room (13) – pie rietumu sienas starp plauktu un durvīm (virsma x 77,75)
  fe('FE-14', 0, 'W', 77.75, 60.85),
];

export const H04 = {
  id: 'H04',
  version: LAYOUT_VERSION,
  name: 'Angārs H04',
  levels: LEVELS,
  scaleNotes: SCALE_NOTES,
  wallThickness: 0.2,
  building: { x: [0, 84.3], z: [-19.9, 123.3] },
  worldBounds: { x: [-40, 125], z: [-60, 160] },

  // Galvenā apkopes zāle (bez kolonnām, izņemot galerijas balstus), pilna augstuma sienas.
  hall: { ...HALL, wallThickness: 0.4 },

  // Zāles konstruktīvās sienas (axis: 'x' – siena gar x pie z = c; 'z' – gar z pie x = c).
  structuralWalls: [
    { id: 'hall-N', axis: 'x', c: 0, s0: 0, s1: 71, y0: 0, y1: 18, t: 0.4 },
    { id: 'hall-E', axis: 'z', c: 71, s0: 0, s1: 110, y0: 0, y1: 18, t: 0.4 },
    { id: 'hall-S', axis: 'x', c: 110, s0: 0, s1: 71, y0: 0, y1: 18, t: 0.4 },
    { id: 'pier-N', axis: 'z', c: 0, s0: 0, s1: 4, y0: 0, y1: 18, t: 0.4 },
    { id: 'pier-S', axis: 'z', c: 0, s0: 106, s1: 110, y0: 0, y1: 18, t: 0.4 },
    { id: 'door-header', axis: 'z', c: 0, s0: 4, s1: 106, y0: 14, y1: 18, t: 0.4 },
  ],

  // Atveres zāles sienās, kas nepieder nevienai telpai (augšējā logu josla – kā foto).
  hallOpenings: [
    { kind: 'gap', axis: 'z', c: 71, s: 62.125, w: 7.9, y0: 0, h: 4.2, note: 'N1 – bijusī telpa, tagad zāles daļa (līdz 2. stāva pārsegumam)' },
    { kind: 'gap', axis: 'x', c: 0, s: 15.8, w: 6, y0: 0, h: 4.2, note: 'P1 – eja uz ziemeļu koridoru' },
    { kind: 'gap', axis: 'x', c: 0, s: 66.4, w: 8.2, y0: 0, h: 4.2, note: 'P2 – eja zem galerijas uz koridoru' },
    ...[10.2, 26.5, 42.8, 59.1, 75.4, 91.7].map((s) => ({ kind: 'window', axis: 'z', c: 71, s, w: 8, y0: 10.5, h: 3 })),
    ...[10.9, 26.1, 41.4, 56.6].map((s) => ({ kind: 'window', axis: 'x', c: 0, s, w: 8, y0: 10.5, h: 3 })),
    ...[10.9, 26.1, 41.4, 56.6].map((s) => ({ kind: 'window', axis: 'x', c: 110, s, w: 8, y0: 10.5, h: 3 })),
  ],

  // Angāra vārti: aila 102 m (z 4…106), 14 m augsta, 8 bīdāmas vērtnes (pieņēmums).
  // v20: vārtu vērtnes paceļas uz augšu (lift) – katra vērtne 4 teleskopiskās sekcijās, kas sakrājas virs ailas (14…17,5 m);
  // sadursme seko apakšējai malai (y0 = height × t), tāpēc ailu var šķērsot, tiklīdz mala ir virs galvas.
  hangarDoor: { x: 0, z: [4, 106], height: 14, leaves: 8, openSeconds: 8, mode: 'lift', sections: 4 },
  site: SITE,
  cranes: CRANES,
  cargo: CARGO,

  rooms: [...ROOMS_L0, ...ROOMS_L1],

  // Zāles paplašinājumi (zāles grīda, bez sienas pret zāli): bijusī N1 telpa zem 2. stāva pārseguma.
  hallExtensions: [{ id: 'N1', x: [71, 77.65], z: [58.05, 66.2] }, { id: '20E', x: [61, 71], z: [110, 123.3] }],

  // Uzraksti uz sienām (teksts – valodu failos world.sign.*). Zāles austrumu siena, virs durvīm, uz zāles pusi.
  signs: [
    { id: 'sign-12', key: 'world.sign.12', axis: 'z', c: 71, s: 48.9, y: 3.05, w: 3.2, h: 0.6, face: -1 },
    { id: 'sign-14', key: 'world.sign.14', axis: 'z', c: 71, s: 70.3, y: 3.05, w: 3.2, h: 0.6, face: -1 },
    { id: 'sign-15', key: 'world.sign.15', axis: 'z', c: 71, s: 77.4, y: 3.05, w: 3.2, h: 0.6, face: -1 },
    // Lieli uzraksti virs astes dokiem (zāles austrumu sienā, virs 3. līmeņa margas)
    { id: 'sign-bay1', key: 'world.sign.bay1', axis: 'z', c: 71, s: 25, y: 14.6, w: 6.0, h: 1.5, face: -1 },
    { id: 'sign-bay2', key: 'world.sign.bay2', axis: 'z', c: 71, s: 85.4, y: 14.6, w: 6.0, h: 1.5, face: -1 },
  ],

  // Pārsegumi. walkable – vai pa tiem var staigāt (2. stāvs, galerija).
  slabs: [
    { id: 'north-L1', y: 4.5, x: [0, 84.3], z: [-19.9, 0], walkable: true, holes: [{ id: 'S3', x: [21.3, 25.4], z: [-19.25, -16.85] }] },
    { id: 'east-L1', y: 4.5, x: [71, 84.3], z: [0, 105.95], walkable: true, holes: [{ id: 'S2b', x: [75.3, 80.6], z: [1.5, 3.9] }] },
    // kāpņu S2 starplaukums (L veida kāpnes kāpņu telpā A)
    // v17: landing – apakša ir šķērslis (zem tā nevar paiet), stūros balsta statņi (world/model.js)
    { id: 'S2-laukums', y: 1.44, x: [80.4, 82.6], z: [1.5, 3.8], walkable: true, steel: true, t: 0.15, landing: true },
    {
      id: 'gallery', y: 4.5, x: GALLERY_X, z: HALL.z, walkable: true, steel: true, mezzanine: true,
      holes: [...GALLERY_STAIRS.map((s) => ({ id: s.id, x: [61, 64], z: s.z })), ...TAIL_DOCKS.map((d) => d.cutout)],
    },
    ...TAIL_DOCKS.flatMap((d) => d.slabs),
    // v23: 33c izbūves (Bay 1 office zālē) pārsegums – tāda pati 0,3 m plātne kā blakus esošais north-L1 (augša 4,5 m), līdz
    // galerijas malai x 61 (tālāk – galerijas klājs). Nav staigājams (galerijas mala ar margu x 61); solid – sadursme no abām
    // pusēm (no apakšas – griesti, no augšas – virsma).
    { id: '33c-roof', y: 4.5, x: [54.1, 61], z: [0, 2.4], solid: true },
  ],
  tailDocks: TAIL_DOCKS.map((d) => ({ id: d.id, zc: d.zc, cutout: d.cutout, footprint: d.footprint, levels: TAIL_DOCK_LEVELS, cutRailH: DOCK.cutRailH })),
  roofs: [
    { id: 'hall-roof', y: HALL.height, x: HALL.x, z: HALL.z, t: 0.5 },
    { id: 'north-roof', y: 9, x: [0, 84.3], z: [-19.9, 0], t: 0.4 },
    { id: 'east-roof', y: 9, x: [71, 84.3], z: [0, 105.95], t: 0.4 },
    { id: 'south-roof', y: 4.5, x: [0, 71], z: [110, 123.3], t: 0.3 },
    // v20: caurlaižu punkta jumts (zils, ar nelielu pārkari)
    { id: 'cp-roof', y: CP.h, x: [CP.x[0] - 0.3, CP.x[1] + 0.3], z: [CP.z[0] - 0.3, CP.z[1] + 0.3], t: 0.25, color: CP.color },
  ],

  // Galerija / mezanīns (rasējumā 27) gar zāles austrumu sienu + balsti.
  gallery: { id: '27', x: GALLERY_X, z: HALL.z, y: 4.5, columns: { x: 61.2, size: 0.4, z: [2.55, 16.5, 33.5, 52.95, 65.2, 76.9, 93.9, 107.45] } },

  // Kāpnes: dir – kāpšanas virziens. Visas savieno y 0 → 4.5 (25 pakāpieni × 0.18 m, 0.3 m solis).
  stairs: [
    ...GALLERY_STAIRS,
    ...TAIL_DOCKS.flatMap((d) => d.stairs),
    // Kāpņu telpa A: L veida – uz ziemeļiem līdz starplaukumam (1,44 m), tad uz rietumiem līdz 2. stāvam
    { id: 'S2a', name: 'Kāpņu telpa A (1. posms)', x: [80.5, 82.5], z: [3.8, 6.2], dir: '-z', y0: 0, y1: 1.44 },
    // v17: zem augšējās daļas (x < 77,2, brīvs ≥ 3,2 m) – galda futbols TF-KA (underUse: atļauts zem kāpnēm); balsta
    // statņi tālāk no galda (supportAt 0,35 → x 78,7), lai eja ap galda austrumu galu brīva
    { id: 'S2b', name: 'Kāpņu telpa A (2. posms)', x: [75.4, 80.5], z: [1.6, 3.8], dir: '-x', y0: 1.44, y1: 4.5, underUse: ['TF-KA'], supportAt: 0.35 },
    // Kāpņu telpa B: pārvietotas uz austrumiem (bijusī 27. telpa), kāpj uz rietumiem
    { id: 'S3', name: 'Kāpņu telpa B', x: [21.4, 28.9], z: [-19.15, -16.95], dir: '-x', y0: 0, y1: 4.5 },
  ],

  // Margas 2. stāva līmenī (a → b, augstums 1.1 m).
  rails: [
    ...galleryEdgeRails(),
    ...GALLERY_STAIRS.flatMap((s) => [
      { id: `${s.id}-e`, a: [64, s.z[0]], b: [64, s.z[1]], y: 4.5 },
      // šķērsmarga kāpņu apakšējā galā (augšējais gals – izeja uz galeriju)
      { id: `${s.id}-s`, a: [61, stairBottomZ(s)], b: [64, stairBottomZ(s)], y: 4.5 },
    ]),
    ...TAIL_DOCKS.flatMap((d) => d.rails),
    { id: 'S2b-n', a: [75.3, 1.5], b: [80.6, 1.5], y: 4.5 },
    { id: 'S2b-s', a: [75.3, 3.9], b: [80.6, 3.9], y: 4.5 },
    { id: 'S2b-e', a: [80.6, 1.5], b: [80.6, 3.9], y: 4.5 },
    { id: 'S2-laukums-n', a: [80.4, 1.5], b: [82.6, 1.5], y: 1.44 },
    { id: 'S2-laukums-e', a: [82.6, 1.5], b: [82.6, 3.8], y: 1.44 },
    { id: 'S3-n', a: [21.3, -19.25], b: [25.4, -19.25], y: 4.5 },
    { id: 'S3-s', a: [21.3, -16.85], b: [25.4, -16.85], y: 4.5 },
    { id: 'S3-e', a: [25.4, -19.25], b: [25.4, -16.85], y: 4.5 },
  ],

  // Lidmašīnas. Daļu taisnstūri lokālās asīs: u – no deguna uz asti, v – sāniski.
  // aircraftType – noklusējuma tips (A320, lidmašīna B); aircraftTypes – visi tipi (A321 – pagarināta A un C).
  aircraftType: A320,
  aircraftTypes: { A320, A321 },
  // Pakāpeniski kā 2. stāva rasējumā: A un C deguns pret vārtiem, aste mezanīna astes dokā (līdz x 67);
  // B pretēji, ar asti pret vārtiem, spārni starp A un C spārniem. Visas trīs pilnībā zālē;
  // spārni ≥ 6 m viens no otra, astes stabilizators ↔ spārns ≥ 6 m.
  // v11: A un C – pagarināta fizelāža (A321, +6,94 m priekšā spārnam), deguns pārcelts uz vārtiem, aste paliek dokā.
  aircraft: [
    { id: 'A', type: 'A321', livery: 'australian', nose: [29.43 - A321.plug, 25], heading: 'W', note: 'ziemeļu vieta (Bay 1), aste astes dokā TD-A', tailDock: 'TD-A' },
    { id: 'B', type: 'A320', livery: 'primer', nose: [47.4, 55.2], heading: 'E', note: 'vidējā vieta, deguns pret galeriju, aste pret vārtiem' },
    // v21: lift – pacelta uz pacēlājiem (visas daļas, salons, durvis un kolīzijas – par lift augstāk; BAY2_LIFT)
    { id: 'C', type: 'A321', livery: 'sus', nose: [29.43 - A321.plug, 85.4], heading: 'W', lift: BAY2_LIFT, note: 'dienvidu vieta (Bay 2), aste astes dokā TD-C, pacelta uz pacēlājiem', tailDock: 'TD-C' },
  ],
  clearances: {
    aircraftToAircraft: 6.0, // vieta vilcējam / ratiem / gājējiem starp lidmašīnām
    aircraftEnvelope: { x: [5, 68], z: [5, 105] }, // zāle mīnus 5 m; austrumos līdz x 68 – tikai astes doka izgriezumā
    galleryEdgeToAircraft: 5.0, // lidmašīnām bez astes doka
    equipmentToAircraft: 1.5, // ratiņi, plaukti, paletes
    dockToAircraft: 0.5, // dzinēju platformas un astes doki stāv pie lidmašīnas
    dockedToAircraft: 0.3, // v19: pieliktas ieejas platformas (docked) – sprauga durvju vērtnei 0,34 m
    equipmentToEquipment: 1.2, // starp jebkuriem diviem objektiem vienā līmenī
    furnitureGap: 0.7, // ja kaut viens no diviem ir mēbele (galds, krēsls, automāts) – tēls (0,6 m) vēl izspraucas
    cartWidth: 2.0, // ar šāda platuma ratiem jāvar aizbraukt līdz katrai platformai
    underWingMaxHeight: 3.0,
    tailToRoof: 1.0,
    tailToDoor: 0.5,
    doorSideMargin: 1.0,
    doorApproachDepth: 1.2,
    stairApproachDepth: 1.5,
  },
  equipment: assignScreens([...EQUIPMENT.filter((e) => !MOVABLE_FROM_EQUIPMENT.has(e.type)), ...JACKS]),
  movables: MOVABLES,
  structures: STRUCTURES,
  safety: SAFETY_ITEMS,
  gates: GATES,
  pickables: PICKABLES,
  // v18: paklāji uz grīdas (tikai attēls): violets paklājs gaitenī K (2. stāvs), 0,25 m no sienām
  // v19: paklājs arī L1 Lounge zonā un gaitenī uz K3 / K2 (updated2); open – malas bez apmales (savienojums ar blakus gabalu)
  carpets: [
    { id: 'CARPET-K', level: 1, x: [6.8, 64.15], z: [-13.05, -10.2], color: 0x5b2a86, border: 0xc9a227, open: ['N', 'S'] },
    { id: 'CARPET-L1C', level: 1, x: [12.75, 18.65], z: [-19.65, -13.05], color: 0x5b2a86, border: 0xc9a227, open: ['S'] },
    { id: 'CARPET-L1', level: 1, x: [6.8, 23.7], z: [-10.2, -5.25], color: 0x5b2a86, border: 0xc9a227, open: ['N', 'S'] },
    { id: 'CARPET-L1B', level: 1, x: [15.5, 23.7], z: [-5.25, -0.25], color: 0x5b2a86, border: 0xc9a227, open: ['N'] },
    { id: 'CARPET-K3', level: 1, x: [61.25, 64.15], z: [-19.65, -13.05], color: 0x5b2a86, border: 0xc9a227, open: ['S'] },
    { id: 'CARPET-K2', level: 1, x: [61.25, 70.75], z: [-10.2, -6.9], color: 0x5b2a86, border: 0xc9a227, open: ['N'] },
    // v21: paklājs turpinās padziļinājumā KS līdz Breakroom (10) durvīm
    { id: 'CARPET-KS', level: 1, x: [30.75, 35.7], z: [-10.2, -5.25], color: 0x5b2a86, border: 0xc9a227, open: ['N'] },
  ],
  // v18: priekšlikumi, ko rāda tikai plānos (spēlē nav): iespējamā security gate vieta pie personāla ieejas (South lobby,
  // ārdurvis S @ x 13,6) – precīzu vietu un izmērus norādīs lietotājs.
  // v19: updated2 plānā lietotājs to izvilka no South lobby (tur ārdurvis noņemtas) – parādīts pie jaunās personāla ieejas (20E
  // austrumu durvis), joprojām tikai plānā; precīzu vietu lietotājs vēl norādīs.
  // v20: drošības kontrole uzbūvēta kā caurlaižu punkts CP (site.checkpoint) – priekšlikumu vairs nav
  proposals: [],

  // Durvju piekļuves noteikumi. Durvis ar { access: '<id>' } ir slēgtas; stāvokļi:
  //   bez apmācības – var tikai pieklauvēt; apmācības laikā (Toolstore ievadkvests) – treneris (trainer) ielaiž;
  //   pēc kartes (card) saņemšanas – atver pats. No iekšpuses (areas) var iziet vienmēr.
  accessRules: {
    toolstore: {
      areas: [{ level: 0, room: '12' }],
      trainer: 'tony',
      card: 'toolstore',
      openSeconds: 6,
    },
  },

  // Grīdas marķējumi (level noklusējumā 0). Krāsas – kā foto: sarkanas lidmašīnu līnijas,
  // dzeltenas zonu kontūras, zaļas gājēju ejas.
  markings: [
    { type: 'line', a: [0.5, 25], b: [60.5, 25], w: 0.15, color: 'red' },
    { type: 'line', a: [0.5, 85.4], b: [60.5, 85.4], w: 0.15, color: 'red' },
    { type: 'line', a: [4, 55.2], b: [52, 55.2], w: 0.15, color: 'red' },
    { type: 'line', a: [NOSE_AC, 22.5], b: [NOSE_AC, 27.5], w: 0.4, color: 'red' },
    { type: 'line', a: [NOSE_AC, 82.9], b: [NOSE_AC, 87.9], w: 0.4, color: 'red' },
    { type: 'line', a: [47.4, 52.7], b: [47.4, 57.7], w: 0.4, color: 'red' },
    { type: 'rect', x: [29, 53.5], z: [0.3, 2.2], w: 0.12, color: 'yellow', labelKey: 'world.marking.toolZone' },
    { type: 'rect', x: [25, 59], z: [108.2, 109.75], w: 0.12, color: 'yellow', labelKey: 'world.marking.benchStore' },
    { type: 'rect', x: [4, 11.5], z: [106, 109.6], w: 0.15, color: 'white', label: '36' },
    { type: 'rect', x: [69.3, 70.8], z: [20, 98], w: 0.1, color: 'yellow' },
    { type: 'rect', x: [38.6, 43.6], z: [14.6, 35.4], w: 0.1, color: 'red' },
    { type: 'rect', x: [33.2, 38.2], z: [44.9, 65.5], w: 0.1, color: 'red' },
    { type: 'rect', x: [38.6, 43.6], z: [75.0, 95.8], w: 0.1, color: 'red' },
    { type: 'fill', x: [67.4, 69.4], z: [0.5, 109.5], color: 'green' },
    { type: 'fill', x: [12, 60], z: [104.5, 108], color: 'green' },
    { type: 'fill', x: [12, 60], z: [2.5, 5.5], color: 'green' },
    // v18: eja K5 apiet nožogoto apkopes zonu (x 55…60, z 60…70) rietumos
    { type: 'fill', x: [57, 60.5], z: [6, 16.6], color: 'green' },
    { type: 'fill', x: [57, 60.5], z: [33.4, 57.2], color: 'green' },
    { type: 'fill', x: [52.4, 60.5], z: [57.2, 59.2], color: 'green' },
    { type: 'fill', x: [52.4, 54.6], z: [59.2, 70.6], color: 'green' },
    { type: 'fill', x: [52.4, 60.5], z: [70.6, 72.6], color: 'green' },
    { type: 'fill', x: [57, 60.5], z: [72.6, 77.0], color: 'green' },
    { type: 'fill', x: [57, 60.5], z: [93.8, 104], color: 'green' },
    // v19: R2/L2 ieejas platformu kāpņu priekša – dzelteni melna josla
    // v21: platformas garākas (kāpnes 3 m), kāpņu pieeja – rietumu daļā (kāpnes x 57,96…59,91)
    ...[[16.6, 18.0], [32.0, 33.4], [77.0, 78.4], [92.4, 93.8]].map((z) => ({ type: 'hatch', x: [57.96, 59.9], z })),
    { type: 'rect', x: [56.3, 58.7], z: [60.3, 69.7], w: 0.1, color: 'yellow' },
    { type: 'hatch', x: [0.2, 3.5], z: [4, 106] },
    // v20: ESD zona (Avionics room 13) – dzelteni melna josla, kur stāv, pārbaudot aproci pie ESD galda
    { type: 'hatch', x: [82.35, 83.35], z: [61.35, 62.95] },
    { type: 'rect', x: [82.35, 83.35], z: [61.35, 62.95], w: 0.06, color: 'yellow' },
    ...GALLERY_STAIRS.map((s) => ({ type: 'hatch', x: [61.1, 63.9], z: s.dir === '-z' ? [s.z[1], s.z[1] + 1.5] : [s.z[0] - 1.5, s.z[0]] })),
    { type: 'label', text: 'A', x: 34, z: 31, size: 4 },
    { type: 'label', text: 'B', x: 42, z: 61, size: 4 },
    { type: 'label', text: 'C', x: 34, z: 91, size: 4 },
    ...GALLERY_STAIRS.map((s) => ({ type: 'label', text: s.id, x: 62.5, z: s.dir === '-z' ? s.z[1] + 2.2 : s.z[0] - 2.2, size: 1.2 })),
  ],

  // Zonas (ejas), kurās ekipējums nedrīkst atrasties.
  keepClear: [
    { id: 'vārtu-josla', level: 0, x: [0, 3.5], z: [4, 106], why: 'angāra vārtu un deguna josla' },
    { id: 'K1-zem-galerijas', level: 0, x: [67.4, 69.4], z: [0.5, 109.5], why: 'gareniskā eja zem galerijas (aiz A un C astēm)' },
    { id: 'K2-dienvidi', level: 0, x: [12, 60], z: [104.5, 108], why: 'dienvidu šķērseja' },
    { id: 'K3-ziemeļi', level: 0, x: [12, 60], z: [2.5, 5.5], why: 'ziemeļu šķērseja' },
    { id: 'K4-galerija', level: 1, x: [64.5, 68], z: [0.5, 109.5], why: 'galerijas eja' },
    // v19: K5 pārtraukta pie A un C astes (tur jau fizelāža 1,5 m augstumā) – tur stāv R2/L2 ieejas platformas
    { id: 'K5-gar-galeriju', level: 0, x: [57, 60.5], z: [6, 16.6], why: 'eja starp ziemeļu šķērseju un A R2 platformu' },
    { id: 'K5-gar-galeriju-2', level: 0, x: [57, 60.5], z: [33.4, 58.6], why: 'eja starp A L2 platformu un B degunu' },
    { id: 'K5-apv-N', level: 0, x: [52.4, 60.5], z: [57.2, 59.2], why: 'K5 apvedceļš ap apkopes zonu (ziemeļi)' },
    { id: 'K5-apv-W', level: 0, x: [52.4, 54.6], z: [58.6, 71.0], why: 'K5 apvedceļš ap apkopes zonu (rietumi)' },
    { id: 'K5-apv-S', level: 0, x: [52.4, 60.5], z: [70.6, 72.6], why: 'K5 apvedceļš ap apkopes zonu (dienvidi)' },
    { id: 'K5-dienvidi', level: 0, x: [57, 60.5], z: [71.0, 77.0], why: 'eja starp B/C un galeriju (līdz C R2 platformai)' },
    { id: 'K5-dienvidi-2', level: 0, x: [57, 60.5], z: [93.8, 104], why: 'eja starp C L2 platformu un dienvidu šķērseju' },
    // v19: ieejas platformu kāpņu priekša (uzkāpšana no zāles grīdas)
    { id: 'EP-A-R2-pieeja', level: 0, x: [57.96, 59.9], z: [16.6, 18.0], why: 'A R2 ieejas platformas kāpņu pieeja', cart: false },
    { id: 'EP-A-L2-pieeja', level: 0, x: [57.96, 59.9], z: [32.0, 33.4], why: 'A L2 ieejas platformas kāpņu pieeja', cart: false },
    { id: 'EP-C-R2-pieeja', level: 0, x: [57.96, 59.9], z: [77.0, 78.4], why: 'C R2 ieejas platformas kāpņu pieeja', cart: false },
    { id: 'EP-C-L2-pieeja', level: 0, x: [57.96, 59.9], z: [92.4, 93.8], why: 'C L2 ieejas platformas kāpņu pieeja', cart: false },
    { id: 'APK-eja', level: 0, x: [56.3, 58.7], z: [60.3, 69.7], why: 'apkopes zonas eja (pieeja abām pusēm)', allow: ['FENCE-APK'], cart: false },
    { id: 'APK-vārtiņi', level: 0, x: [56.8, 58.2], z: [58.7, 60.0], why: 'vārtiņu atvēršanās vieta', cart: false },
    { id: 'K6-starp-A-B', level: 0, x: [35.5, 41.3], z: [36, 44], why: 'eja starp A un B spārniem' },
    { id: 'K7-starp-B-C', level: 0, x: [35.5, 41.3], z: [66.4, 74.4], why: 'eja starp B un C spārniem' },
    // v13
    { id: 'PAINT-EJA', level: 0, x: [66.0, 68.5], z: [-15.25, -13.05], why: 'eja no Paintshop durvīm līdz krāsošanas kamerai', cart: false },
    { id: 'PAINT-KAMERA', level: 0, x: [64.1, 70.6], z: [-19.3, -15.25], why: 'krāsošanas kameras iekšpuse', allow: ['PAINT-BOOTH'], cart: false },
    { id: 'PULLUP-priekša', level: 0, x: [75.1, 76.9], z: [-12.7, -10.85], why: 'brīva vieta pievilkšanās stieņa priekšā', cart: false },
    // v20: gājēju pāreja un caurlaižu punkta ceļš (ieeja S → metāla detektors → izeja N)
    { id: 'CP-pāreja', level: 0, x: [75, 79], z: [123, 137.9], why: 'gājēju pāreja (77;123 → 77;137)' },
    { id: 'CP-eja-S', level: 0, x: [76.15, 77.8], z: [142.4, 145.9], why: 'caurlaižu punkts: no ieejas līdz metāla detektoram', cart: false },
    { id: 'CP-eja-N', level: 0, x: [76.15, 77.8], z: [138.1, 141.6], why: 'caurlaižu punkts: no metāla detektora līdz izejai', cart: false },
    { id: 'P2-eja', level: 0, x: [64.0, 69.3], z: [-7.3, 0], why: 'v22: eja P2 starp detaļu plauktiem (zāle ↔ gaitenis K)' },
    { id: 'CLEAN-vidus', level: 0, x: [36.8, 40.5], z: [-18.4, -14.2], why: 'Cleaning room vidus ap resti', cart: false },
  ],

  spawn: { x: 50, z: 106, level: 0, yawDeg: 0 },

  quest: {
    id: 'pump',
    // Teksti ir valodu failos (locales/*.json): quest.pump.title, quest.pump.<solis>.text / .prompt / .done,
    // quest.pump.complete. Nākamajiem kvestiem – tā pati shēma ar savu kvesta id.
    pump: { x: 77.65, z: 27, level: 1, rot: 0, w: 0.9, d: 0.6, h: 1.0 },
    steps: [
      { id: 'order', action: 'talk', target: { x: 68, z: 52.45, level: 0, r: 2.0 } },
      { id: 'pickup', action: 'pickup', target: { x: 77.65, z: 27, level: 1, r: 1.8 } },
      { id: 'deliver', action: 'deliver', target: { x: 31.4, z: 46.7, level: 0, r: 1.8 } },
      { id: 'connect', action: 'hold', holdTime: 2.0, target: { x: 31.4, z: 46.7, level: 0, r: 1.8 } },
    ],
    // Paredzētie kvesta koridori – ekipējums nedrīkst atrasties tuvāk par width/2.
    route: [
      { id: 'Q1-sākums→dēlis', level: 0, width: 1.2, path: [[50, 106], [68.4, 106], [68.4, 52.45]] },
      { id: 'Q2-dēlis→G2', level: 0, width: 1.2, path: [[68.4, 52.45], [66, 50.5], [62.5, 50]] },
      { id: 'Q3-galerija→34', level: 1, width: 1.2, path: [[62.5, 39.75], [66, 39.75], [66, 34], [69.2, 33], [69.2, 27], [71.5, 27], [76.6, 27]] },
      { id: 'Q4-G2→B dzinējs', level: 0, width: 1.2, path: [[62.5, 50], [57, 49.5], [45, 45], [33, 44.2], [31.4, 44.2], [31.4, 46.7]] },
    ],
  },
};

export default H04;
