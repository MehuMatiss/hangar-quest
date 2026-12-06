// GitHub Pages būvējums. Izstrādē spēle joprojām darbojas bez būves (npm start → http-server),
// tāpēc Three.js paliek ārējs: to ielādē index.html importmap no unpkg (three@0.160.0), un būvējums to neiekļauj.
//
// base: GitHub Pages projekta lapa atrodas zem /<repozitorija-nosaukums>/. Darbplūsma padod VITE_BASE no
// repozitorija nosaukuma, lokāli noklusējums ir /hangar-quest/.
//
// Faili, ko spēle ielādē izpildes laikā ar fetch (locales/**, firebase-config.json), nav importi, tāpēc Vite tos
// pats nekopē – to dara copyRuntimeFiles. Spēle šos ceļus rēķina pret document.baseURI, tāpēc būvējumā
// tiek ielikts <base href>, lai tie strādātu arī tad, ja adrese atvērta bez beigu slīpsvītras.
import { defineConfig } from 'vite';
import { cpSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const base = normalizeBase(process.env.VITE_BASE || '/hangar-quest/');

function normalizeBase(b) {
  let s = b.trim();
  if (!s.startsWith('/')) s = `/${s}`;
  if (!s.endsWith('/')) s += '/';
  return s;
}

function copyRuntimeFiles() {
  let outDir;
  return {
    name: 'h04-copy-runtime-files',
    apply: 'build',
    configResolved(cfg) { outDir = resolve(cfg.root, cfg.build.outDir); },
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => html.replace('<head>', `<head>\n  <base href="${base}" />`),
    },
    closeBundle() {
      cpSync(resolve('locales'), resolve(outDir, 'locales'), {
        recursive: true,
        filter: (src) => !src.endsWith('.md'),
      });
      // Firebase tīmekļa konfigurācija (publiski identifikatori, ne noslēpums). Bez tās Google poga ir atslēgta.
      if (existsSync('firebase-config.json')) cpSync('firebase-config.json', resolve(outDir, 'firebase-config.json'));
    },
  };
}

export default defineConfig({
  base,
  publicDir: false,
  plugins: [copyRuntimeFiles()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2022', // top-level await (boot.js, main.js)
    rollupOptions: {
      external: ['three', /^three\/addons\//],
    },
  },
});
