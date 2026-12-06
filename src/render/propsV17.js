// v17 priekšmeti: galda futbols (KA kāpņu telpā zem kāpnēm S2b) un APU piekļuves platforma (zem astes dokiem).
// Lokālās asis kā props.js: pamats y = 0, centrs (0, 0), platums w gar x, dziļums d gar z, priekša = +z.
import * as THREE from 'three';
import { addBox, addCyl, makeTextPlane } from './common.js';

const WOOD = 0x6b4226;
const WOOD_DARK = 0x4a2d18;
const FIELD = 0x2e8b3a;
const STEEL = 0xc9ced4;
const GRIP = 0x1b1b1b;
const TEAM = [0xc0392b, 0x2f6fb5]; // komanda 0 – ziemeļu spēlētājs (side −1), 1 – dienvidu (side +1)

// Stieņi no −x uz +x: [komanda, figūru skaits] – vārtsargs, aizsardzība, uzbrukums (pretinieks), pussargi, …
export const FOOSBALL_RODS = [[0, 1], [0, 2], [1, 3], [0, 5], [1, 5], [0, 3], [1, 2], [1, 1]];
export const FOOSBALL = { rodY: 0.84, fieldY: 0.72, cabinetD: 0.76 };

/**
 * Galda futbols: korpuss uz 4 kājām, zaļš laukums ar līnijām, vārti galos, 8 stieņi ar figūrām un rokturiem.
 * Stieņi – atsevišķā grupa `${id}-rods` (userData.noBatch), tos kustina ainu tēli (game/ambient.js, kind foosball):
 * rod.userData = { team, side } – roktura puse (−1 ziemeļi / −z, +1 dienvidi / +z).
 */
function tableFootball(g, e) {
  const { w, d } = e;
  const cd = FOOSBALL.cabinetD;
  const top = 0.92;
  const fy = FOOSBALL.fieldY;
  for (const x of [-w / 2 + 0.08, w / 2 - 0.08]) for (const z of [-cd / 2 + 0.08, cd / 2 - 0.08]) {
    addBox(g, WOOD_DARK, 0.09, fy - 0.04, 0.09, x, (fy - 0.04) / 2, z);
    addBox(g, 0x222222, 0.14, 0.03, 0.14, x, 0.015, z);
  }
  addBox(g, WOOD_DARK, w - 0.2, 0.05, 0.05, 0, 0.2, -cd / 2 + 0.08); // kāju šķērssijas
  addBox(g, WOOD_DARK, w - 0.2, 0.05, 0.05, 0, 0.2, cd / 2 - 0.08);
  addBox(g, WOOD, w, 0.06, cd, 0, fy - 0.05, 0); // dibens
  addBox(g, FIELD, w - 0.06, 0.01, cd - 0.06, 0, fy, 0); // laukums
  addBox(g, 0xf2f2f2, 0.01, 0.002, cd - 0.08, 0, fy + 0.006, 0); // viduslīnija
  addCyl(g, 0xf2f2f2, 0.09, 0.002, 0, fy + 0.006, 0, 'y');
  addCyl(g, FIELD, 0.08, 0.004, 0, fy + 0.007, 0, 'y');
  for (const z of [-cd / 2 + 0.015, cd / 2 - 0.015]) addBox(g, WOOD, w, top - fy + 0.05, 0.03, 0, (top + fy - 0.05) / 2, z); // garās malas
  for (const s of [-1, 1]) {
    // gala sienas ar vārtu ailu
    for (const zs of [-1, 1]) addBox(g, WOOD, 0.03, top - fy + 0.05, cd / 2 - 0.13, s * (w / 2 - 0.015), (top + fy - 0.05) / 2, zs * (cd / 4 + 0.065));
    addBox(g, WOOD, 0.03, top - fy - 0.07, 0.26, s * (w / 2 - 0.015), top - (top - fy - 0.07) / 2, 0);
    addBox(g, 0x111111, 0.06, 0.1, 0.24, s * (w / 2 + 0.01), fy + 0.05, 0); // vārtu aila (tumšs)
    addBox(g, TEAM[s < 0 ? 0 : 1], 0.02, 0.06, 0.2, s * (w / 2 + 0.01), top - 0.02, 0); // komandas krāsa virs vārtiem
  }
  // bumba
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 8), new THREE.MeshLambertMaterial({ color: 0xffffff }));
  ball.position.set(0.12, fy + 0.017, 0.06);
  g.add(ball);

  const rods = new THREE.Group();
  rods.name = `${e.id}-rods`;
  rods.userData.noBatch = true;
  const n = FOOSBALL_RODS.length;
  const span = w - 0.2;
  const rodLen = d;
  FOOSBALL_RODS.forEach(([team, men], i) => {
    const side = team === 0 ? -1 : 1;
    const rod = new THREE.Group();
    rod.name = `${e.id}-rod${i + 1}`;
    rod.position.set(-span / 2 + (span * i) / (n - 1), FOOSBALL.rodY, 0);
    addCyl(rod, STEEL, 0.008, rodLen - 0.1, 0, 0, side * 0.05, 'z');
    addCyl(rod, GRIP, 0.018, 0.12, 0, 0, side * (rodLen / 2 - 0.06), 'z'); // rokturis spēlētāja pusē
    addCyl(rod, 0x333333, 0.012, 0.03, 0, 0, -side * (rodLen / 2 - 0.08), 'z'); // gala uzgalis
    const gap = (cd - 0.12) / Math.max(men, 1);
    for (let k = 0; k < men; k++) {
      const z = men === 1 ? 0 : -((cd - 0.12) / 2) + gap * (k + 0.5);
      addBox(rod, TEAM[team], 0.035, 0.1, 0.03, 0, -0.04, z); // ķermenis zem stieņa
      addBox(rod, 0xf0c8a0, 0.03, 0.03, 0.03, 0, 0.025, z); // galva virs stieņa
      addBox(rod, 0x222222, 0.03, 0.025, 0.035, 0, -0.1, z); // kājas
    }
    rod.userData = { team, side, x: rod.position.x };
    rods.add(rod);
  });
  g.add(rods);
  g.userData.foosball = { id: e.id, rods: n };
}

/**
 * APU platforma: dzinēju platformu stils (props.js enginePlatform – trīsstūra rāmji, režģa pakāpieni, klājs priekšā),
 * bet nekustīga – bez riteņiem un stumšanas roktura, ar pēdām; margas ap klāju abos sānos, dzeltena ķēde priekšā,
 * uzraksts „APU ACCESS” uz aizmugurējās margas (redzams, nākot pa kāpnēm).
 */
export function makeApuPlatform(enginePlatformStyle) {
  return function apuPlatform(g, e) {
    enginePlatformStyle(g, e, { fixed: true });
    const deck = e.deckH ?? 0.85;
    const deckD = e.walk?.deckD ?? 1.2;
    const z0 = e.d / 2 - deckD;
    // margas priekšā (augšējā un vidējā), kolīzija – world/model.js frontRail
    for (const y of [deck + 1.0, deck + 0.5]) addBox(g, 0xd5d9dd, e.w - 0.04, 0.045, 0.045, 0, y, e.d / 2 - 0.03);
    const sign = makeTextPlane(['APU ACCESS'], { width: 0.7, aspect: 4, color: '#111111', bg: '#f5c518' });
    sign.position.set(0, deck + 0.75, z0 - 0.03);
    sign.rotation.y = Math.PI;
    g.add(sign);
    g.userData.apuPlatform = { id: e.id, aircraft: e.aircraft, deckH: deck };
  };
}

export const BUILDERS_V17 = { tableFootball };
