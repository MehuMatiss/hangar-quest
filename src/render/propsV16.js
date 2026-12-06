// v16 priekšmeti: atkritumu tvertnes (sarkana „Hazardous waste”, zaļa „General waste”) un darbagalda riteņi.
// Uzraksti uz tvertnēm ir vienmēr angliski (kā uz īstām tvertnēm angārā) – tie NAV valodu failos un netiek tulkoti.
// Lokālās asis kā props.js: pamats y = 0, centrs (0, 0), platums w gar x, dziļums d gar z, priekša = +z.
import * as THREE from 'three';
import { addBox, addCyl, mat, makeTextPlane } from './common.js';

const RUBBER = 0x1b1b1b;
const STEEL = 0x9aa3ab;

/** Taisnstūra nošķelta piramīda (apakšā bw × bd, augšā tw × td, augstums h, pamats y). */
function frustumBox(parent, color, bw, bd, tw, td, h, x, y, z) {
  const geo = new THREE.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2, 1, 4, 1);
  geo.rotateY(Math.PI / 4);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const top = pos.getY(i) > 0;
    pos.setX(i, pos.getX(i) * (top ? tw : bw));
    pos.setZ(i, pos.getZ(i) * (top ? td : bd));
    pos.setY(i, top ? h : 0);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat(color));
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

// ------------------------------------------------------------------------------------------ atkritumu tvertnes
export const WASTE_BINS = {
  hazardous: { text: 'Hazardous waste', body: 0xc0392b, lid: 0x962d22, bg: '#8e1f14', hazard: true },
  general: { text: 'General waste', body: 0x27ae60, lid: 0x1e8449, bg: '#145a32', hazard: false },
};
const labelCache = new Map();
/** Uzraksta plāksne (viena tekstūra katram veidam – visas vienāda veida tvertnes to koplieto). */
function binLabel(kind, width) {
  const key = `${kind}|${width}`;
  if (!labelCache.has(key)) {
    const k = WASTE_BINS[kind];
    labelCache.set(key, makeTextPlane([k.text], { width, aspect: 3.6, color: '#ffffff', bg: k.bg }));
  }
  const src = labelCache.get(key);
  const m = new THREE.Mesh(src.geometry, src.material);
  m.name = `waste-label-${kind}`;
  m.userData.text = WASTE_BINS[kind].text;
  return m;
}

/**
 * Riteņu konteiners (240 l stilā): sašaurināts korpuss, apmale, vāks ar pārkari priekšā, rokturis un divi riteņi
 * aizmugurē, uzraksts priekšā un uz vāka. e.variant: 'hazardous' (sarkans) | 'general' (zaļš).
 */
function wasteBin(g, e) {
  const kind = WASTE_BINS[e.variant] ? e.variant : 'general';
  const k = WASTE_BINS[kind];
  const { w, d, h } = e;
  const H = h - 0.09; // korpusa augstums (virs riteņu klīrensa)
  frustumBox(g, k.body, w - 0.1, d - 0.12, w - 0.02, d - 0.04, H - 0.05, 0, 0.04, 0);
  addBox(g, k.body, w, 0.05, d - 0.02, 0, H, 0); // apmale
  addBox(g, k.lid, w + 0.02, 0.045, d + 0.02, 0, H + 0.05, 0.02); // vāks (pārkare priekšā)
  addBox(g, k.lid, w * 0.5, 0.03, 0.04, 0, H + 0.035, d / 2 + 0.02); // vāka mala, aiz kuras paceļ
  // rokturis un riteņi aizmugurē (−z)
  addCyl(g, k.lid, 0.022, w - 0.08, 0, H - 0.04, -d / 2 - 0.03, 'x');
  for (const s of [-1, 1]) addBox(g, k.lid, 0.04, 0.12, 0.05, s * (w / 2 - 0.08), H - 0.06, -d / 2 + 0.0);
  addCyl(g, STEEL, 0.015, w - 0.02, 0, 0.1, -d / 2 + 0.06, 'x'); // ass
  for (const s of [-1, 1]) {
    addCyl(g, RUBBER, 0.1, 0.05, s * (w / 2 - 0.03), 0.1, -d / 2 + 0.06, 'x');
    addCyl(g, 0x7f8c8d, 0.045, 0.055, s * (w / 2 - 0.03), 0.1, -d / 2 + 0.06, 'x');
  }
  for (const s of [-1, 1]) addBox(g, k.lid, 0.08, 0.06, 0.08, s * (w / 2 - 0.12), 0.03, d / 2 - 0.12); // priekšējās kājas
  // uzraksts priekšā (uz slīpās virsmas) un uz vāka
  const tilt = Math.atan2(0.04, H - 0.05);
  const front = binLabel(kind, w * 0.86);
  front.position.set(0, H * 0.62, (d - 0.12 + ((d - 0.04) - (d - 0.12)) * 0.62) / 2 + 0.012);
  front.rotation.x = -tilt;
  g.add(front);
  const top = binLabel(kind, w * 0.8);
  top.rotation.x = -Math.PI / 2;
  top.position.set(0, H + 0.075, 0.06);
  g.add(top);
  if (k.hazard) {
    // bīstamības zīme: dzeltens trijstūris ar melnu „!” virs uzraksta
    const tri = new THREE.Mesh(new THREE.CircleGeometry(0.075, 3), mat(0xf5c518));
    tri.rotation.set(-tilt, 0, Math.PI / 2);
    tri.position.set(0, H * 0.84, front.position.z + 0.002);
    g.add(tri);
    addBox(g, 0x111111, 0.014, 0.05, 0.004, 0, H * 0.84 + 0.008, front.position.z + 0.006).rotation.x = -tilt;
    addBox(g, 0x111111, 0.014, 0.012, 0.004, 0, H * 0.84 - 0.03, front.position.z + 0.006).rotation.x = -tilt;
  }
  g.userData.wasteBin = { id: e.id, kind, text: k.text };
}

// ------------------------------------------------------------------------------------------ darbagalda riteņi
/**
 * Grozāms ritenītis (caster) darbagalda kājas apakšā: plāksne, dakša ar asi, gumijas ritenis ar metāla rumbu; brake –
 * sarkans bremzes pedālis. Riteņa apakša pie y = 0, kājai jābeidzas plates augstumā (CASTER_H).
 */
export const CASTER_H = 0.16;
export function caster(g, x, z, brake = false) {
  addBox(g, STEEL, 0.09, 0.012, 0.09, x, CASTER_H - 0.006, z); // stiprinājuma plāksne
  addCyl(g, STEEL, 0.018, 0.03, x, CASTER_H - 0.027, z, 'y'); // grozāmā ass
  for (const s of [-1, 1]) addBox(g, STEEL, 0.008, 0.095, 0.07, x + s * 0.03, 0.09, z - 0.01); // dakša
  addCyl(g, RUBBER, 0.062, 0.036, x, 0.062, z - 0.015, 'x').name = 'caster-wheel'; // ritenis
  addCyl(g, 0xc9ced4, 0.03, 0.04, x, 0.062, z - 0.015, 'x'); // rumba
  if (brake) addBox(g, 0xc0392b, 0.05, 0.014, 0.05, x, 0.12, z + 0.055); // bremze
}

export const BUILDERS_V16 = { wasteBin };
