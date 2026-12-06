// v28: lapas ieejas punkts. 1) ielādes ekrāns ar īstu progresu: Three.js lejupielāde (baiti, ja serveris dod garumu),
// tad spēles moduļi un main.js būves posmi (runtime.step); 2) main.js beigās – sākuma izvēlne (startMenu.js) virs
// kustīga angāra fona; 3) spēle.
import { runtime } from './runtime.js';
import { startMenu } from './startMenu.js';

const THREE_URL = 'https://unpkg.com/three@0.160.0/build/three.module.js';
const THREE_SIZE = 1_250_000; // r160 three.module.js ≈ 1,2 MB (ja serveris garumu nedod vai sūta saspiestu)

window.addEventListener('error', (e) => { if (!document.getElementById('loader')?.classList.contains('done')) runtime.fail(e.error || e.message); });
window.addEventListener('unhandledrejection', (e) => { if (!document.getElementById('loader')?.classList.contains('done')) runtime.fail(e.reason); });
document.addEventListener('visibilitychange', () => { if (document.hidden) runtime.flushUpload(); });
window.addEventListener('pagehide', () => runtime.flushUpload());

/** Three.js lejupielāde ar progresu; modulis pēc tam nāk no pārlūka keša (tas pats URL). */
async function prefetchThree(from, to) {
  try {
    const res = await fetch(THREE_URL);
    if (!res.ok || !res.body) return;
    const len = +res.headers.get('content-length') || 0;
    const reader = res.body.getReader();
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      got += value.length;
      const total = Math.max(len, THREE_SIZE, got);
      runtime.setProgress(from + (to - from) * (got / total), 'engine');
    }
  } catch { /* bezsaistē / bloķēts – modulis tik un tā mēģinās ielādēties */ }
  runtime.setProgress(to, 'code');
}

runtime.menu = (ctx) => startMenu(ctx);
runtime.startCloud(); // fonā – Google pierakstīšanās poga gaida rezultātu
runtime.setProgress(0.02, 'engine');
await prefetchThree(0.02, 0.38);
try {
  await import('../game/main.js');
} catch (e) {
  console.error(e);
  runtime.fail(e);
}
