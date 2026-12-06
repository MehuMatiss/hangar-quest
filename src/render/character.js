// Stilizēts cilvēka tēls (spēlētājs un NPC). Pārnests no oriģinālā prototipa (AircraftMechanic/src/characters.ts,
// Humanoid) un papildināts ar tupēšanas un lēciena pozām. Lokāli skatās uz +z.
//
// v14: izskatu nosaka `look` konfigurācija (src/config/characters.js – LOOK_OPTIONS un gatavie komplekti):
//   krāsas   – skin, shirt (krekls / T krekls / blūze / kombinezons), jacket (jaka / žakete / jaciņa), pants, hair,
//              beardColor, underwear, stripes (atstarojošās joslas), hat (ķiveres krāsa vai null), vest (vestes krāsa vai null)
//   top      – 'longsleeve' | 'tshirt' | 'jacket' | 'suit' | 'blouse' | 'cardigan' | 'coverall' | 'bare'
//   bottom   – 'trousers' | 'cargo' (darba bikses ar sānu kabatām) | 'underwear' | 'skirt' (v23, tights – zeķubikšu krāsa)  (coverall – bikses ir kombinezona daļa)
//   hair     – 'short' | 'buzz' | 'side' | 'curly' | 'bob' | 'long' | 'ponytail' | 'bun' | 'bald'
//   brows    – true (noklusējums) / false;  beard – 'none' | 'stubble' | 'moustache' | 'goatee' | 'full'
//   female   – šaurāki pleci un viduklis;  feet – 'boots' | 'shoes' | 'bare';  saunaHat – filca pirts cepure
//   collar / tie – krekla V izgriezums un kaklasaite (Checkrunner uzvalks);  print – T krekla apdrukas krāsa;  scale
import * as THREE from 'three';

const shade = (hex, k) => {
  const c = new THREE.Color(hex);
  return c.multiplyScalar(k).getHex();
};
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();

/**
 * v20: smagā roka T krekla apdruka (izdomāta grupa „THUNDER RIVET”: zibens, galvaskauss, uguns) – canvas tekstūra uz
 * krūtīm. Bez dokumenta (testi Node vidē) – vienkāršs sarkans laukums.
 */
let rockTex = null;
function rockPrint(T, W, front) {
  if (!rockTex && typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#111111';
    g.fillRect(0, 0, 256, 256);
    // liesmas apakšā
    const grd = g.createLinearGradient(0, 256, 0, 150);
    grd.addColorStop(0, '#ff3b00');
    grd.addColorStop(1, 'rgba(255,200,0,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(0, 256);
    for (let x = 0; x <= 256; x += 32) g.lineTo(x, 170 + ((x / 32) % 2 ? 0 : 30));
    g.lineTo(256, 256);
    g.fill();
    // galvaskauss
    g.fillStyle = '#e8e2d0';
    g.beginPath();
    g.arc(128, 128, 46, Math.PI, 0);
    g.lineTo(166, 160);
    g.lineTo(90, 160);
    g.closePath();
    g.fill();
    g.fillRect(104, 158, 48, 22);
    g.fillStyle = '#111111';
    g.beginPath(); g.arc(110, 128, 12, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(146, 128, 12, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 4; i++) g.fillRect(108 + i * 11, 162, 3, 16);
    // zibens
    g.fillStyle = '#ffd400';
    g.beginPath();
    g.moveTo(196, 70); g.lineTo(170, 120); g.lineTo(188, 120); g.lineTo(166, 176); g.lineTo(214, 108); g.lineTo(194, 108); g.lineTo(214, 70);
    g.closePath();
    g.fill();
    g.font = 'bold 34px Impact, Arial Black, sans-serif';
    g.textAlign = 'center';
    g.fillStyle = '#d62a2a';
    g.strokeStyle = '#ffffff';
    g.lineWidth = 2;
    g.strokeText('THUNDER', 128, 40);
    g.fillText('THUNDER', 128, 40);
    g.strokeText('RIVET', 128, 236);
    g.fillText('RIVET', 128, 236);
    rockTex = new THREE.CanvasTexture(c);
    rockTex.colorSpace = THREE.SRGBColorSpace;
  }
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(W * 0.78, W * 0.78),
    rockTex ? new THREE.MeshStandardMaterial({ map: rockTex, roughness: 0.8 }) : new THREE.MeshStandardMaterial({ color: 0xd62a2a }),
  );
  m.name = 'rock-print';
  m.position.set(0, 0.42, front + 0.004);
  T.add(m);
  return m;
}

/** Noklusējumi vecajām konfigurācijām (tikai krāsas): garās piedurknes, bikses, īsi brūni mati, uzacis. */
export const LOOK_DEFAULTS = {
  skin: 0xe0b48f, shirt: 0x2f6fb5, pants: 0x2b3440, hair: 0x4a3222, top: 'longsleeve', bottom: 'trousers',
  hair_style: 'short', brows: true, beard: 'none', feet: 'boots', female: false, underwear: 0x2c3e50,
};

export class Humanoid {
  constructor(c = { shirt: 0x2f6fb5, pants: 0x2b3440, skin: 0xe0b48f, hat: 0xf5c518 }) {
    this.root = new THREE.Group();
    this.root.name = 'player';
    this.body = new THREE.Group();
    this.leftArm = new THREE.Group();
    this.rightArm = new THREE.Group();
    this.leftLeg = new THREE.Group();
    this.rightLeg = new THREE.Group();
    this.torso = new THREE.Group();
    this.head = new THREE.Group(); // galva (pagriežas / māj ar galvu)
    /** Punkts krūšu priekšā, kur tēls tur priekšmetu. */
    this.handAnchor = new THREE.Group();
    /** Labās rokas plauksta (priekšmeti rokā: dakša, pirts slotiņa). */
    this.rightHand = new THREE.Group();
    this.leftHand = new THREE.Group();
    this.phase = 0;
    this.armPose = 0;
    this.crouchPose = 0;
    this.airPose = 0;

    this.root.add(this.body);
    this.torso.position.y = 0.86;
    this.body.add(this.torso);
    this.head.position.y = 0.87;
    this.torso.add(this.head);
    for (const [leg, x] of [[this.leftLeg, -0.12], [this.rightLeg, 0.12]]) {
      leg.position.set(x, 0.86, 0);
      this.body.add(leg);
    }
    for (const [arm, hand] of [[this.leftArm, this.leftHand], [this.rightArm, this.rightHand]]) {
      hand.position.y = -0.64;
      arm.add(hand);
      this.torso.add(arm);
    }
    this.handAnchor.position.set(0, 0.24, 0.45);
    this.torso.add(this.handAnchor);
    this.look = {};
    this.dress(c);
  }

  /** Izveido visas redzamās daļas pēc `look` (iepriekšējās noņem). Skelets (grupas un pozas) paliek. */
  dress(c) {
    for (const m of this.parts || []) {
      m.parent?.remove(m);
      m.geometry?.dispose();
    }
    this.parts = [];
    const L = { ...LOOK_DEFAULTS, ...c };
    if (c.hair === undefined || typeof c.hair === 'number') L.hair_style = c.hairStyle ?? LOOK_DEFAULTS.hair_style;
    if (typeof c.hair === 'string') L.hair_style = c.hair;
    const hairCol = typeof c.hair === 'number' ? c.hair : c.hairColor ?? LOOK_DEFAULTS.hair;
    const coverall = L.top === 'coverall';
    const bottom = coverall ? 'coverall' : L.bottom;
    const female = !!L.female;
    const W = female ? 0.46 : 0.52; // pleci
    const D = 0.3;
    const sx = female ? 0.31 : 0.34; // plecu locītava

    const mats = new Map();
    const mat = (color, rough = 0.75) => {
      const k = `${color}|${rough}`;
      if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color, roughness: rough }));
      return mats.get(k);
    };
    const box = (parent, color, w, h, d, x = 0, y = 0, z = 0, rough) => {
      const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, rough));
      o.position.set(x, y, z);
      parent.add(o);
      this.parts.push(o);
      return o;
    };
    const sph = (parent, color, r, x, y, z, opts = {}) => {
      const g = new THREE.SphereGeometry(r, opts.ws ?? 18, opts.hs ?? 12, opts.phi0 ?? 0, opts.phiL ?? Math.PI * 2, opts.th0 ?? 0, opts.thL ?? Math.PI);
      const m = opts.side ? new THREE.MeshStandardMaterial({ color, roughness: 0.85, side: THREE.DoubleSide }) : mat(color);
      const o = new THREE.Mesh(g, m);
      o.position.set(x, y, z);
      if (opts.scale) o.scale.set(...opts.scale);
      parent.add(o);
      this.parts.push(o);
      return o;
    };
    const cyl = (parent, color, r0, r1, h, x, y, z) => {
      const o = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 14), mat(color));
      o.position.set(x, y, z);
      parent.add(o);
      this.parts.push(o);
      return o;
    };

    const skin = L.skin;
    const topCol = L.top === 'bare' ? skin : L.shirt;
    const jacketCol = L.jacket ?? shade(L.shirt, 0.7);
    const pantsCol = coverall ? L.shirt : bottom === 'underwear' ? skin : L.pants;
    // v23: svārki (bottom 'skirt') – svārku daļa pie katras augšstilba (seko kājai arī sēžot), zemāk – zeķubikses (tights)
    const skirt = bottom === 'skirt';
    const legCol = skirt ? (L.tights ?? 0x3a302c) : pantsCol;
    const sleeveCol = coverall ? L.shirt : ['jacket', 'suit', 'cardigan'].includes(L.top) ? jacketCol : topCol;

    // ---------------------------------------------------------------- kājas
    for (const [leg, side] of [[this.leftLeg, -1], [this.rightLeg, 1]]) {
      box(leg, legCol, skirt ? 0.15 : 0.19, 0.78, skirt ? 0.17 : 0.22, 0, -0.39, 0);
      if (skirt) box(leg, pantsCol, 0.25, 0.46, 0.26, -side * 0.012, -0.2, 0.005); // svārki līdz ceļiem
      if (bottom === 'underwear') box(leg, L.underwear, 0.205, 0.2, 0.235, 0, -0.1, 0); // apakšbikses
      if (bottom === 'cargo' || coverall) {
        // sānu kabata ar vāciņu un ceļgala uzlika
        const pc = shade(pantsCol, 0.82);
        box(leg, pc, 0.035, 0.2, 0.15, side * 0.11, -0.34, 0);
        box(leg, shade(pantsCol, 0.68), 0.045, 0.035, 0.16, side * 0.112, -0.235, 0);
        box(leg, pc, 0.17, 0.12, 0.012, 0, -0.47, 0.115);
      }
      if (coverall && L.stripes != null) box(leg, L.stripes, 0.2, 0.04, 0.23, 0, -0.6, 0, 0.3); // atstarojošā josla
      if (L.feet === 'bare') box(leg, skin, 0.15, 0.07, 0.25, 0, -0.81, 0.04);
      else if (L.feet === 'shoes') box(leg, 0x1e1e1e, 0.17, 0.08, 0.27, 0, -0.81, 0.04, 0.4);
      else box(leg, 0x222222, 0.2, 0.1, 0.3, 0, -0.81, 0.04);
    }

    // ---------------------------------------------------------------- rumpis
    const T = this.torso;
    if (female) {
      box(T, topCol, W, 0.36, D, 0, 0.49, 0);
      box(T, topCol, W * 0.86, 0.32, D * 0.94, 0, 0.17, 0);
    } else box(T, topCol, W, 0.66, D, 0, 0.34, 0);
    // gurni / josta
    const beltCol = bottom === 'underwear' ? L.underwear : coverall ? shade(L.shirt, 0.6) : bottom === 'cargo' ? 0x1b1b1b : pantsCol;
    box(T, beltCol, W * (female ? 0.9 : 1) + 0.01, 0.1, D + 0.01, 0, 0.04, 0);
    if (bottom === 'cargo' || coverall) box(T, 0xb0b6bb, 0.07, 0.05, 0.012, 0, 0.05, D / 2 + 0.01, 0.3); // sprādze
    cyl(T, skin, 0.07, 0.075, 0.12, 0, 0.7, 0); // kakls
    const front = D / 2;

    if (L.top === 'tshirt') {
      box(T, shade(topCol, 0.75), 0.2, 0.03, 0.02, 0, 0.655, front - 0.005); // apkakle
      // v20: printArt 'rock' – liela smagā roka grupas apdruka priekšā (izdomāta grupa, canvas tekstūra)
      if (L.printArt === 'rock') this.parts.push(rockPrint(T, W, front));
      else if (L.print != null) box(T, L.print, 0.16, 0.1, 0.006, -0.11, 0.5, front + 0.003);
    } else if (L.top === 'longsleeve') {
      box(T, shade(topCol, 0.8), 0.18, 0.04, 0.02, 0, 0.65, front - 0.005);
    } else if (L.top === 'jacket' || L.top === 'suit' || L.top === 'cardigan') {
      // jaka: apvalks pāri kreklam; priekšā atvērums (krekls / balts krekls ar kaklasaiti), rāvējslēdzējs / pogas, kabatas
      const JW = W + 0.04;
      const jd = D + 0.04;
      const shell = female ? [[JW, 0.36, jd, 0.49], [W * 0.86 + 0.04, 0.32, D * 0.94 + 0.04, 0.17]] : [[JW, 0.64, jd, 0.35]];
      // dalīts priekšā: divas puses ar spraugu vidū
      const gap = L.top === 'jacket' ? 0.07 : 0.12;
      for (const [w, h, d, y] of shell) {
        const half = (w - gap) / 2;
        box(T, jacketCol, w, h, d * 0.5, 0, y, -d * 0.25); // mugura
        for (const s of [-1, 1]) box(T, jacketCol, half, h, d * 0.5 + 0.002, s * (gap / 2 + half / 2), y, d * 0.25);
      }
      const inner = L.collar ?? topCol;
      box(T, inner, gap + 0.02, female ? 0.5 : 0.56, 0.01, 0, 0.38, jd / 2 - 0.012);
      if (L.top === 'jacket') {
        box(T, 0x9aa0a6, 0.012, 0.36, 0.006, 0.03, 0.26, jd / 2 + 0.002, 0.3); // rāvējslēdzējs
        box(T, shade(jacketCol, 0.8), W * 0.75, 0.07, 0.07, 0, 0.67, -0.08); // apkakle
        for (const s of [-1, 1]) {
          box(T, shade(jacketCol, 0.82), 0.14, 0.11, 0.008, s * 0.15, 0.2, jd / 2 + 0.003); // kabata
          box(T, shade(jacketCol, 0.65), 0.15, 0.03, 0.012, s * 0.15, 0.27, jd / 2 + 0.005); // vāciņš
        }
        box(T, shade(jacketCol, 0.75), JW + 0.01, 0.05, jd + 0.01, 0, 0.05, 0); // apakšmala
      } else {
        // žakete / jaciņa: atloki un pogas
        for (const s of [-1, 1]) {
          const lap = box(T, shade(jacketCol, 0.85), 0.05, 0.2, 0.01, s * (gap / 2 + 0.025), 0.56, jd / 2 + 0.004);
          lap.rotation.z = s * 0.25;
        }
        for (const y of [0.18, 0.3]) sph(T, shade(jacketCol, 0.55), 0.014, gap / 2 + 0.02, y, jd / 2 + 0.008, { ws: 6, hs: 4 });
        box(T, shade(jacketCol, 0.82), 0.12, 0.02, 0.008, -0.15, 0.48, jd / 2 + 0.004); // krūšu kabatiņa
      }
      if (L.tie != null) {
        box(T, L.tie, 0.06, 0.05, 0.02, 0, 0.64, jd / 2 - 0.002, 0.6);
        box(T, L.tie, 0.055, 0.28, 0.014, 0, 0.47, jd / 2 - 0.004, 0.6);
      }
    } else if (L.top === 'blouse') {
      for (const s of [-1, 1]) {
        const c2 = box(T, mix(topCol, 0xffffff, 0.35), 0.1, 0.05, 0.02, s * 0.06, 0.645, front + 0.004); // apkaklīte
        c2.rotation.z = -s * 0.35;
      }
      for (const y of [0.32, 0.43, 0.54]) sph(T, mix(topCol, 0xffffff, 0.5), 0.012, 0, y, front + 0.006, { ws: 6, hs: 4 });
    } else if (coverall) {
      box(T, 0x9aa0a6, 0.014, 0.56, 0.006, 0, 0.37, front + 0.003, 0.3); // rāvējslēdzējs
      box(T, shade(L.shirt, 0.8), 0.13, 0.13, 0.008, 0.13, 0.47, front + 0.004); // krūšu kabata
      box(T, shade(L.shirt, 0.6), 0.14, 0.03, 0.012, 0.13, 0.545, front + 0.006);
      box(T, shade(L.shirt, 0.8), W * 0.7, 0.07, 0.07, 0, 0.67, -0.08); // apkakle
      if (L.stripes != null) box(T, L.stripes, W + 0.01, 0.04, D + 0.01, 0, 0.28, 0, 0.3);
    }

    // atstarojošā veste ar divām joslām
    this.vestMesh = box(T, L.vest ?? 0xd9ff3d, W + 0.06, 0.4, D + 0.06, 0, 0.36, 0);
    this.vestMesh.visible = L.vest != null;
    for (const y of [0.27, 0.43]) {
      const s = box(T, 0xd5d8dc, W + 0.07, 0.035, D + 0.07, 0, y, 0, 0.25);
      s.visible = L.vest != null;
    }

    // ---------------------------------------------------------------- galva un seja
    const H = this.head;
    const hr = female ? 0.18 : 0.19;
    sph(H, skin, hr, 0, 0, 0, { ws: 20, hs: 14 });
    for (const s of [-1, 1]) sph(H, shade(skin, 0.92), 0.04, s * hr * 0.97, -0.01, 0, { ws: 8, hs: 6, scale: [0.6, 1, 1] }); // ausis
    box(H, shade(skin, 0.94), 0.04, 0.06, 0.04, 0, -0.015, hr - 0.005); // deguns
    const eye = new THREE.MeshBasicMaterial({ color: 0x111111 });
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), eye);
      e.position.set(s * 0.07, 0.02, hr - 0.015);
      H.add(e);
      this.parts.push(e);
    }
    box(H, female ? 0x9c3d3d : shade(skin, 0.6), 0.07, 0.012, 0.01, 0, -0.07, hr - 0.012); // mute
    const browCol = shade(hairCol, 0.8);
    if (L.brows !== false) {
      for (const s of [-1, 1]) {
        const b = box(H, browCol, 0.075, female ? 0.014 : 0.02, 0.02, s * 0.07, 0.065, hr - 0.022);
        b.rotation.z = s * (female ? -0.12 : -0.06);
      }
    }
    // bārda
    const bc = L.beardColor ?? hairCol;
    const front3 = { phi0: Math.PI / 2 - 1.25, phiL: 2.5, side: true };
    if (L.beard === 'full') {
      sph(H, bc, hr + 0.012, 0, 0, 0, { ...front3, th0: 1.75, thL: 0.95 });
      box(H, bc, 0.15, 0.07, 0.09, 0, -0.17, 0.1);
      box(H, bc, 0.11, 0.028, 0.03, 0, -0.052, hr - 0.002);
    } else if (L.beard === 'stubble') {
      sph(H, mix(skin, bc, 0.45), hr + 0.004, 0, 0, 0, { ...front3, th0: 1.8, thL: 0.85 });
    } else if (L.beard === 'goatee') {
      box(H, bc, 0.07, 0.08, 0.05, 0, -0.15, hr - 0.04);
      box(H, bc, 0.11, 0.025, 0.03, 0, -0.052, hr - 0.002);
    } else if (L.beard === 'moustache') {
      box(H, bc, 0.12, 0.03, 0.03, 0, -0.052, hr - 0.002);
    }
    // v20: auskari (earrings – krāsa): riņķīši ausu ļipiņās
    if (L.earrings != null) {
      for (const s of [-1, 1]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.005, 6, 14), new THREE.MeshStandardMaterial({ color: L.earrings, roughness: 0.25, metalness: 0.8 }));
        ring.position.set(s * (hr * 0.99), -0.06, 0.005);
        ring.rotation.y = Math.PI / 2;
        H.add(ring);
        this.parts.push(ring);
      }
    }
    // v20: brilles (glasses – true vai rāmja krāsa)
    if (L.glasses) {
      const gc = L.glasses === true ? 0x1b1b1b : L.glasses;
      for (const s of [-1, 1]) {
        const lens = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.006, 6, 16), mat(gc, 0.4));
        lens.position.set(s * 0.07, 0.02, hr + 0.005);
        H.add(lens);
        this.parts.push(lens);
      }
      box(H, gc, 0.05, 0.008, 0.008, 0, 0.025, hr + 0.006);
      for (const s of [-1, 1]) box(H, gc, 0.008, 0.008, 0.16, s * 0.105, 0.025, hr - 0.07);
    }

    // mati (ar ķiveri / pirts cepuri – tikai zem tās redzamā daļa)
    const covered = L.hat != null || L.saunaHat;
    const hs = L.hair_style;
    const R = hr + 0.012;
    const cap = (th) => sph(H, hairCol, R, 0, 0, 0, { th0: covered ? 0.8 : 0, thL: covered ? Math.max(0.05, th - 0.8) : th, side: true });
    const backSides = (thEnd, face = 0.95) => sph(H, hairCol, R + 0.002, 0, 0, 0, { phi0: Math.PI / 2 + face, phiL: Math.PI * 2 - face * 2, th0: covered ? 0.8 : 0, thL: thEnd - (covered ? 0.8 : 0), side: true });
    if (hs !== 'bald') {
      if (hs === 'buzz') cap(1.2);
      else cap(1.15);
      if (hs === 'short' || hs === 'side' || hs === 'curly') backSides(1.85);
      if (hs === 'buzz') backSides(1.7);
      if (hs === 'side' && !covered) {
        const f = box(H, hairCol, 0.2, 0.05, 0.1, -0.05, hr - 0.01, 0.1);
        f.rotation.z = 0.25;
      }
      if (hs === 'curly' && !covered) for (const [x, z] of [[-0.08, 0.04], [0.08, 0.04], [0, -0.06], [-0.1, -0.08], [0.1, -0.08], [0, 0.1]]) sph(H, hairCol, 0.06, x, hr - 0.02, z, { ws: 8, hs: 6 });
      if (hs === 'bob' || hs === 'long') backSides(2.35, 0.75);
      if (hs === 'long') box(H, hairCol, 0.32, 0.34, 0.08, 0, -0.28, -0.13);
      if (hs === 'ponytail' || hs === 'bun') backSides(2.0, 0.85);
      if (hs === 'ponytail') {
        sph(H, shade(hairCol, 0.7), 0.035, 0, -0.01, -hr - 0.02, { ws: 8, hs: 6 });
        const tail = cyl(H, hairCol, 0.05, 0.025, 0.32, 0, -0.18, -hr - 0.05);
        tail.rotation.x = 0.2;
      }
      if (hs === 'bun') sph(H, hairCol, 0.085, 0, covered ? -0.04 : 0.1, covered ? -hr - 0.04 : -hr + 0.03, { ws: 12, hs: 8 });
    }

    // ķivere / cepure (hat: krāsa vai null = bez) – naģene rāda skata virzienu
    this.hatMeshes = [];
    const hatCol = L.hat ?? 0xf5c518;
    this.hatMeshes.push(cyl(H, hatCol, 0.2, 0.2, 0.1, 0, 0.13, 0));
    this.hatMeshes.push(box(H, hatCol, 0.34, 0.03, 0.18, 0, 0.09, 0.16));
    for (const h of this.hatMeshes) h.visible = L.hat != null;
    if (L.saunaHat) {
      cyl(H, 0xe9dcc0, 0.11, 0.215, 0.2, 0, 0.17, 0); // filca pirts cepure
      cyl(H, 0xddcfae, 0.24, 0.24, 0.035, 0, 0.08, 0);
    }

    // ---------------------------------------------------------------- rokas
    for (const [arm, x] of [[this.leftArm, -sx], [this.rightArm, sx]]) {
      arm.position.set(x, 0.62, 0);
      if (L.top === 'tshirt' || L.top === 'bare') {
        if (L.top === 'tshirt') box(arm, topCol, 0.155, 0.22, 0.175, 0, -0.1, 0);
        box(arm, skin, female ? 0.11 : 0.13, 0.42, female ? 0.13 : 0.15, 0, L.top === 'bare' ? -0.3 : -0.4, 0);
        if (L.top === 'bare') box(arm, skin, female ? 0.12 : 0.14, 0.2, female ? 0.14 : 0.16, 0, -0.1, 0);
      } else {
        box(arm, sleeveCol, female ? 0.12 : 0.14, 0.6, female ? 0.14 : 0.16, 0, -0.3, 0);
        const cuff = L.top === 'jacket' || coverall ? shade(sleeveCol, 0.7) : L.top === 'suit' ? (L.collar ?? 0xffffff) : shade(sleeveCol, 0.9);
        box(arm, cuff, female ? 0.125 : 0.145, 0.05, female ? 0.145 : 0.165, 0, -0.57, 0);
        if (coverall && L.stripes != null) box(arm, L.stripes, 0.15, 0.035, 0.17, 0, -0.42, 0, 0.3);
      }
      sph(arm, skin, 0.08, 0, -0.64, 0, { ws: 10, hs: 8 });
      // v20: tetovējumi (tattoos – tintes krāsa) uz atsegtajām rokām: apakšdelma „piedurkne” un raksti
      if (L.tattoos != null && (L.top === 'tshirt' || L.top === 'bare')) {
        const aw = female ? 0.11 : 0.13;
        const ad = female ? 0.13 : 0.15;
        box(arm, L.tattoos, aw + 0.006, 0.12, ad + 0.006, 0, -0.3, 0, 0.9);
        box(arm, L.tattoos, aw + 0.006, 0.035, ad + 0.006, 0, -0.43, 0, 0.9);
        box(arm, mix(L.tattoos, 0xb03030, 0.6), 0.05, 0.06, 0.006, 0, -0.37, ad / 2 + 0.004, 0.9); // roze
        box(arm, mix(L.tattoos, 0x2a7a8a, 0.5), 0.006, 0.08, 0.05, (x < 0 ? -1 : 1) * (aw / 2 + 0.004), -0.5, 0, 0.9);
      }
    }
    if (L.tattoos != null) {
      // kakla tetovējums (zvaigzne / raksts sānos)
      box(T, L.tattoos, 0.012, 0.06, 0.05, 0.072, 0.72, 0.0, 0.9);
    }
    this.root.scale.setScalar(L.scale ?? (female ? 0.95 : 1));
    this.look = { ...c };
    if (this.opacity != null && this.opacity < 1) {
      const a = this.opacity;
      this.opacity = null;
      this.setOpacity(a);
    }
  }

  /** Apģērba maiņa (piem., pārģērbjoties darba formā). Daļas tiek izveidotas no jauna. */
  setLook(c) {
    this.dress({ ...(this.look || {}), ...c });
  }

  /** Caurspīdīgums (1 = necaurspīdīgs). Lieto, kad kamera pie šķēršļa pietuvojas tēlam. */
  setOpacity(a) {
    if (a === this.opacity) return;
    this.opacity = a;
    this.root.traverse((o) => {
      if (!o.material) return;
      const tr = a < 1;
      if (o.material.transparent !== tr) {
        o.material.transparent = tr;
        o.material.depthWrite = !tr;
        o.material.needsUpdate = true;
      }
      o.material.opacity = a;
    });
  }

  /**
   * Sēdus poza: gurni seatH augstumā (krēsls ~0,48 m, pirts lāva 0,45 / 0,9 m). Rokas – uz priekšu (pie galda).
   * Pozu var turpināt mainīt (rokas, galva) – kājas un ķermeņa augstums paliek.
   */
  sit(seatH = 0.48) {
    this.leftLeg.rotation.x = -1.35;
    this.rightLeg.rotation.x = -1.3;
    this.body.position.y = seatH - 0.84;
    this.leftArm.rotation.set(-1.0, 0, 0);
    this.rightArm.rotation.set(-0.9, 0, 0);
    this.torso.rotation.set(0.05, 0, 0);
  }

  /**
   * @param speed     horizontālais ātrums m/s
   * @param carrying  vai rokās ir priekšmets
   * @param crouching vai tup
   * @param airborne  vai ir gaisā (lēciens / kritiens)
   */
  animate(dt, speed, carrying, crouching, airborne, time) {
    const k = Math.min(1, dt * 12);
    this.crouchPose += ((crouching ? 1 : 0) - this.crouchPose) * k;
    this.airPose += ((airborne ? 1 : 0) - this.airPose) * Math.min(1, dt * 14);
    this.armPose += ((carrying ? 1 : 0) - this.armPose) * Math.min(1, dt * 10);
    const c = this.crouchPose;
    const a = this.airPose;

    const swing = Math.min(speed / 3.2, 1.3) * (1 - a);
    this.phase += dt * (4 + speed * 1.6) * (speed > 0.05 && !airborne ? 1 : 0);
    const s = Math.sin(this.phase);

    // kājas: soļi; tupus – ceļi uz priekšu; gaisā – savilktas
    // (gurni tupus ir 0,26 m augstumā, tāpēc kājām jābūt ≥ 1,27 rad no vertikāles, lai pēdas nav zem grīdas)
    this.leftLeg.rotation.x = s * 0.65 * swing * (1 - 0.6 * c) - 1.35 * c - 0.5 * a;
    this.rightLeg.rotation.x = -s * 0.65 * swing * (1 - 0.6 * c) + 1.3 * c + 0.25 * a;

    const free = -s * 0.55 * swing;
    const hold = -1.15;
    const up = -2.4 * a * (1 - this.armPose); // gaisā rokas uz augšu (ja nenes)
    this.leftArm.rotation.x = THREE.MathUtils.lerp(free + up * 0.6, hold, this.armPose) - 0.4 * c * (1 - this.armPose);
    this.rightArm.rotation.x = THREE.MathUtils.lerp(-free + up * 0.6, hold, this.armPose) - 0.4 * c * (1 - this.armPose);
    this.leftArm.rotation.z = -0.08 + this.armPose * 0.18 - 0.3 * a * (1 - this.armPose);
    this.rightArm.rotation.z = 0.08 - this.armPose * 0.18 + 0.3 * a * (1 - this.armPose);

    const bob = Math.abs(Math.cos(this.phase)) * 0.05 * swing;
    const breathe = Math.sin(time * 2) * 0.008;
    // tupus ķermenis nolaižas par 0,6 m (≈1,25 m augsts; kolīzijas augstums tupus – 1,2 m)
    this.body.position.y = bob + breathe - 0.6 * c;
    this.torso.rotation.x = Math.min(speed, 7.5) * 0.018 + 0.35 * c;
  }
}
