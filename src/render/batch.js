// v16: statisko objektu apvienošana (static batching) – mazāk zīmēšanas izsaukumu.
// Mērījumā (scripts/perf-v16.mjs) ainā bija ~7700 meši un ~2000–5000 zīmēšanas izsaukumu kadrā; lielākā daļa – sīkas
// rekvizītu un lidmašīnu detaļas ar kopīgiem (kešotiem) materiāliem. Šeit visus nekustīgos mešus ar vienu un to pašu
// materiālu vienā telpiskā šūnā (cell × cell m) apvieno vienā ģeometrijā. Šūnas saglabā redzamības nogriešanu (frustum).
// Neapvieno: caurspīdīgos (šķirošana), objektus ar userData.noBatch (kustīgas daļas – durvis, vārti, pārvietojamie
// objekti, kvesta priekšmeti) un visu zem tiem, kā arī neredzamos.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function canBatch(o) {
  const m = o.material;
  if (!m || Array.isArray(m) || m.transparent || m.alphaMap || m.envMap) return false;
  if (o.isInstancedMesh || o.isSkinnedMesh || o.morphTargetInfluences || o.renderOrder) return false;
  const g = o.geometry;
  if (!g?.attributes?.position || g.morphAttributes?.position) return false;
  return true;
}

/** Atstāj tikai materiālam vajadzīgos atribūtus (bez kartes uv nav vajadzīgs). */
function attrNames(o) {
  const names = ['position'];
  if (o.geometry.attributes.normal) names.push('normal');
  if (o.material.map && o.geometry.attributes.uv) names.push('uv');
  if (o.material.vertexColors && o.geometry.attributes.color) names.push('color');
  return names;
}

/** Apgriež trijstūru virzienu (spoguļota objekta ģeometrijai pēc transformācijas). */
function flipWinding(geo) {
  if (geo.index) {
    const a = geo.index.array;
    for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; }
    geo.index.needsUpdate = true;
    return;
  }
  for (const attr of Object.values(geo.attributes)) {
    const s = attr.itemSize;
    const a = attr.array;
    for (let v = 0; v < attr.count; v += 3) {
      for (let k = 0; k < s; k++) {
        const i1 = (v + 1) * s + k;
        const i2 = (v + 2) * s + k;
        const t = a[i1]; a[i1] = a[i2]; a[i2] = t;
      }
    }
  }
}

/**
 * Apvieno statiskos mešus zem `root` (rezultāts – root bērni). Atgriež { before, after } mešu skaitu.
 * Pēc tam statiskajiem mezgliem matrixAutoUpdate = false (katrā kadrā vairs nepārrēķina to matricas).
 * movingRoot – sakne pati kustas (pārvietojams objekts): tās matrica paliek automātiska, apvieno saknes lokālajās asīs.
 */
export function batchStatic(root, { cell = 16, name = 'batch', movingRoot = false } = {}) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map();
  const statics = [];
  let before = 0;
  const center = new THREE.Vector3();
  const visit = (o) => {
    if (o !== root && (o.userData.noBatch || !o.visible)) return;
    statics.push(o);
    if (o.isMesh) {
      before++;
      if (canBatch(o)) {
        const rel = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
        const names = attrNames(o);
        const g = o.geometry;
        if (!g.boundingSphere) g.computeBoundingSphere();
        center.copy(g.boundingSphere.center).applyMatrix4(rel);
        const flip = rel.determinant() < 0;
        const key = `${o.material.uuid}|${names.join(',')}|${g.index ? 'i' : 'n'}|${Math.floor(center.x / cell)},${Math.floor(center.z / cell)}`;
        if (!buckets.has(key)) buckets.set(key, []);
        buckets.get(key).push({ o, rel, names, flip });
      }
    }
    for (const c of o.children) visit(c);
  };
  visit(root);

  let merged = 0;
  let removed = 0;
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const geos = list.map(({ o, rel, names, flip }) => {
      const src = o.geometry;
      const g = new THREE.BufferGeometry();
      for (const n of names) g.setAttribute(n, src.attributes[n].clone());
      if (src.index) g.setIndex(src.index.clone());
      g.applyMatrix4(rel);
      if (flip) flipWinding(g);
      return g;
    });
    const geo = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!geo) continue;
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
    const mesh = new THREE.Mesh(geo, list[0].o.material);
    mesh.name = `${name}-${merged++}`;
    mesh.matrixAutoUpdate = false;
    mesh.userData.batched = list.length;
    const names = list.map(({ o }) => o.name).filter(Boolean);
    if (names.length) mesh.userData.names = names; // pārbaudēm (piem., darbagalda riteņi)
    root.add(mesh);
    for (const { o } of list) { o.parent.remove(o); removed++; }
  }
  // nekustīgie mezgli: matricas aprēķinātas vienreiz
  for (const o of statics) {
    if (!o.parent && o !== root) continue;
    if (o === root && movingRoot) continue;
    o.updateMatrix();
    o.matrixAutoUpdate = false;
  }
  root.updateMatrixWorld(true);
  return { before, after: before - removed + merged, merged };
}
