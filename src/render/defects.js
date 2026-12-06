// Defektu attēlojums: iespiedums / skrāpējums uz fizelāžas un remonta uzlika (uzlīme pa apvalku).
import * as THREE from 'three';
import { defectPose } from '../game/defects.js';

const cache = new Map();
function decalTexture(kind) {
  if (cache.has(kind)) return cache.get(kind);
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 160);
  if (kind === 'patch') {
    g.fillStyle = '#9aa3ad';
    g.fillRect(28, 18, 200, 124);
    g.strokeStyle = '#5c646d';
    g.lineWidth = 4;
    g.strokeRect(28, 18, 200, 124);
    g.fillStyle = '#3e454d';
    for (let x = 40; x <= 216; x += 22) for (const y of [30, 130]) { g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fill(); }
    for (let y = 52; y <= 108; y += 28) for (const x of [40, 216]) { g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fill(); }
    g.fillStyle = '#c0392b';
    g.font = 'bold 18px sans-serif';
    g.fillText('REPAIR', 92, 86);
  } else {
    // iespiedums: ēnots ovāls + skrāpējumi
    const grd = g.createRadialGradient(128, 80, 5, 128, 80, 70);
    grd.addColorStop(0, 'rgba(60,64,70,0.75)');
    grd.addColorStop(0.6, 'rgba(110,116,124,0.45)');
    grd.addColorStop(1, 'rgba(160,166,172,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.ellipse(128, 80, 78, 44, 0, 0, 7);
    g.fill();
    g.strokeStyle = 'rgba(40,40,40,0.9)';
    g.lineWidth = 2.5;
    const n = kind === 'scratchDent' ? 9 : 4;
    for (let i = 0; i < n; i++) {
      g.beginPath();
      const y = 50 + i * (60 / n);
      g.moveTo(20 + i * 6, y);
      g.lineTo(236 - i * 4, y + 10 + (i % 3) * 4);
      g.stroke();
    }
    g.fillStyle = 'rgba(200,120,40,0.7)'; // krāsa nobružāta līdz gruntij
    g.fillRect(100, 70, 60, 6);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  cache.set(kind, t);
  return t;
}

/** Defektu slānis: sync(list) atjauno uzlīmes. */
export function createDefectLayer(scene, layout) {
  const group = new THREE.Group();
  group.name = 'defects';
  scene.add(group);
  const meshes = new Map();
  function make(d) {
    const kind = d.repaired ? 'patch' : d.kind;
    const big = d.kind === 'scratchDent' ? 1.25 : 0.8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(big, big * 0.62), new THREE.MeshStandardMaterial({ map: decalTexture(kind), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, roughness: 0.6 }));
    const p = defectPose(layout, d);
    m.position.set(p.x + p.nx * 0.03, p.y + p.ny * 0.03, p.z + p.nz * 0.03);
    m.lookAt(p.x + p.nx * 2, p.y + p.ny * 2, p.z + p.nz * 2);
    m.userData.kind = kind;
    return m;
  }
  return {
    group,
    sync(list) {
      const seen = new Set();
      for (const d of list.items) {
        seen.add(d.id);
        const want = d.repaired ? 'patch' : d.kind;
        const cur = meshes.get(d.id);
        if (cur && cur.userData.kind === want) continue;
        if (cur) group.remove(cur);
        const m = make(d);
        group.add(m);
        meshes.set(d.id, m);
      }
      for (const [id, m] of meshes) if (!seen.has(id)) { group.remove(m); meshes.delete(id); }
    },
  };
}
