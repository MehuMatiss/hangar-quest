// Treilera ierakstam (scripts/trailer/record.mjs): virtuālais pulkstenis + kinokameras āķis.
// Ievada ar page.addInitScript – spēles kods netiek mainīts.
(() => {
  const realNow = performance.now.bind(performance);
  const realRaf = window.requestAnimationFrame.bind(window);
  let manual = false;
  let vt = 0;
  let queue = [];
  performance.now = () => (manual ? vt : realNow());
  window.requestAnimationFrame = (cb) => {
    if (manual) { queue.push(cb); return queue.length; }
    return realRaf((t) => cb(manual ? vt : t));
  };
  window.__tl = {
    start() { vt = realNow(); manual = true; },
    /** Viens kadrs: virtuālais laiks +ms, izpilda gaidošos rAF (spēles tick). */
    step(ms) { vt += ms; const q = queue; queue = []; for (const cb of q) cb(vt); return q.length; },
    now: () => vt,
  };
  /** Kinokamera: { pos:[x,y,z], look:[x,y,z], fov, roll } vai null (spēles kamera). */
  window.__cineCam = null;
  window.__hookRender = () => {
    const h = window.hangar;
    const r = h.renderer;
    const cam = h.cam.camera;
    const orig = r.render.bind(r);
    r.render = (s, c) => {
      const k = window.__cineCam;
      if (c === cam && h.world?.marker) h.world.marker.visible = false; // kvesta marķieris treilerī netiek rādīts
      if (!k || c !== cam) return orig(s, c);
      if (k.shake) {
        // spēles kamera + trīce (piezemēšanās)
        const p = c.position.clone(), q = c.quaternion.clone();
        c.position.x += k.shake[0]; c.position.y += k.shake[1]; c.position.z += k.shake[2];
        c.rotateZ(k.shake[3] || 0);
        orig(s, c);
        c.position.copy(p); c.quaternion.copy(q);
        return;
      }
      const p = c.position.clone(), q = c.quaternion.clone(), fov = c.fov, up = c.up.clone();
      c.position.set(k.pos[0], k.pos[1], k.pos[2]);
      c.up.set(0, 1, 0);
      c.lookAt(k.look[0], k.look[1], k.look[2]);
      if (k.roll) c.rotateZ(k.roll);
      c.fov = k.fov ?? fov;
      c.updateProjectionMatrix();
      orig(s, c);
      c.position.copy(p); c.quaternion.copy(q); c.up.copy(up); c.fov = fov; c.updateProjectionMatrix();
    };
  };
})();
