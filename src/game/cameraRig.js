// Trešās personas orbītas kamera. Pamats – oriģinālā prototipa AircraftMechanic/src/cameraRig.ts
// (yaw/pitch ar peli, ritenis maina attālumu, seko tēlam). Iepriekšējā versija kameru tikai
// ierobežoja ar zāles taisnstūri; šeit stars no tēla galvas līdz kamerai tiek pārbaudīts pret
// sienām, pārsegumiem, ekipējumu un lidmašīnām, un kamera pietuvojas, lai neietu tiem cauri.
import * as THREE from 'three';

export const CAMERA = {
  yaw: 0, // 0 = kamera tēlam dienvidos (+z), skatās uz −z
  pitch: 0.32,
  distance: 5.5,
  minDistance: 2,
  maxDistance: 12,
  minPitch: -0.35,
  maxPitch: 1.25,
  mouseSensitivity: 0.0028,
  focusHeight: 1.55, // virs pēdām (tupus – zemāk)
  shoulder: 0.35, // neliela nobīde pa labi, lai tēls neaizsedz skata centru
  followSharpness: 14,
  pad: 0.25, // cik tālu kamera turas no virsmām
  returnSpeed: 4, // m/s – cik ātri kamera attālinās pēc šķēršļa
  fov: 65,
};

export class CameraRig {
  constructor(canvas, collider) {
    this.canvas = canvas;
    this.collider = collider;
    this.camera = new THREE.PerspectiveCamera(CAMERA.fov, innerWidth / innerHeight, 0.05, 900);
    this.yaw = CAMERA.yaw;
    this.pitch = CAMERA.pitch;
    this.distance = CAMERA.distance; // vēlamais attālums (ritenis)
    this.actual = CAMERA.distance; // faktiskais attālums pēc sadursmēm
    this.blocked = false;
    this.hitKind = null;
    this.firstPerson = false;
    this.focus = new THREE.Vector3();
    this.initialized = false;

    addEventListener('mousemove', (e) => {
      const locked = document.pointerLockElement === canvas;
      const dragging = (e.buttons & 3) !== 0 && e.target === canvas;
      if (!locked && !dragging) return;
      this.rotate(e.movementX, e.movementY);
    });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.distance = THREE.MathUtils.clamp(this.distance * (1 + Math.sign(e.deltaY) * 0.1), CAMERA.minDistance, CAMERA.maxDistance);
    }, { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  lock() {
    this.canvas.requestPointerLock?.()?.catch?.(() => {});
  }

  get isLocked() {
    return document.pointerLockElement === this.canvas;
  }

  rotate(dx, dy) {
    this.yaw -= dx * CAMERA.mouseSensitivity;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy * CAMERA.mouseSensitivity, CAMERA.minPitch, CAMERA.maxPitch);
  }

  /** Horizontālais "uz priekšu" vektors (no kameras prom). */
  forward() {
    return { x: -Math.sin(this.yaw), z: -Math.cos(this.yaw) };
  }

  /**
   * @param x, z    tēla pozīcija
   * @param feet    pēdu augstums
   * @param height  tēla augstums (stāvus / tupus) – fokuss ir galvas augstumā
   */
  update(dt, x, feet, z, height) {
    const goal = new THREE.Vector3(x, feet + CAMERA.focusHeight * (height / 1.8), z);
    if (!this.initialized) {
      this.focus.copy(goal);
      this.initialized = true;
    } else {
      this.focus.lerp(goal, 1 - Math.exp(-CAMERA.followSharpness * dt));
      // vertikāli seko ātrāk (lēciens, kāpnes), horizontāli – mazliet gludāk
      this.focus.y += (goal.y - this.focus.y) * Math.min(1, dt * 20);
    }
    // atpalikušais fokuss nedrīkst būt šķērslī (piem., zem stabilizatora uz mezanīna) – tad no tēla galvas
    if (this.collider.pointInside(this.focus, 0.05)) this.focus.copy(goal);

    if (this.firstPerson) {
      this.camera.position.set(x, feet + height * 0.92, z);
      this.camera.rotation.set(-this.pitch, this.yaw, 0, 'YXZ');
      this.actual = 0;
      this.blocked = false;
      return;
    }

    // plecs: nobīde pa labi no skata virziena
    const rx = Math.cos(this.yaw);
    const rz = -Math.sin(this.yaw);
    const origin = { x: this.focus.x + rx * CAMERA.shoulder, y: this.focus.y, z: this.focus.z + rz * CAMERA.shoulder };
    // ja pleca punkts pats ir šķērslī (tēls pie sienas), sākam no tēla ass
    const o0 = { x: this.focus.x, y: this.focus.y, z: this.focus.z };
    // (tā pati atkāpe kā kamerai + rezerve – citādi galvenais stars sāktos šķēršļa atkāpē un to ignorētu)
    const sh = this.collider.clip(o0, origin, CAMERA.pad + 0.03);
    const st = sh.t < 1 ? Math.max(0, sh.t - 0.05) : 1;
    origin.x = o0.x + (origin.x - o0.x) * st;
    origin.z = o0.z + (origin.z - o0.z) * st;

    const cp = Math.cos(this.pitch);
    const want = {
      x: origin.x + Math.sin(this.yaw) * cp * this.distance,
      y: origin.y + Math.sin(this.pitch) * this.distance,
      z: origin.z + Math.cos(this.yaw) * cp * this.distance,
    };
    const { t, hit } = this.collider.clip(origin, want, CAMERA.pad);
    const allowed = Math.max(0.3, this.distance * t - 0.05);
    this.blocked = t < 1;
    this.hitKind = hit?.kind ?? null;
    // pietuvojas uzreiz (nekad neiziet cauri), attālinās gludi
    if (allowed < this.actual) this.actual = allowed;
    else this.actual = Math.min(allowed, this.actual + CAMERA.returnSpeed * dt);

    const d = this.actual;
    this.camera.position.set(
      origin.x + Math.sin(this.yaw) * cp * d,
      origin.y + Math.sin(this.pitch) * d,
      origin.z + Math.cos(this.yaw) * cp * d,
    );
    this.camera.lookAt(origin.x, origin.y, origin.z);
    // drošībai: ja kamera tomēr ir šķērslī, novieto to pie tēla galvas (tēls tur vienmēr stāv brīvā vietā)
    if (this.collider.pointInside(this.camera.position, 0.02)) {
      const f = this.forward();
      this.camera.position.set(goal.x - f.x * 0.1, goal.y, goal.z - f.z * 0.1);
      this.camera.lookAt(goal.x + f.x, goal.y - Math.sin(this.pitch), goal.z + f.z);
      this.actual = 0.1;
      this.blocked = true;
    }
  }

  resize() {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
  }
}
