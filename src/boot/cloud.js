// v28: mākoņa saglabājumi – Firebase Authentication (Google) + Cloud Firestore (dokuments saves/<uid>).
// Konfigurācija: firebase-config.json projekta saknē (nav Git – sk. .gitignore, paraugs firebase-config.example.json,
// iestatīšana docs/ONLINE-SAVES.md). Firebase tīmekļa konfigurācija (apiKey, projectId …) nav noslēpums – tā tikai identificē
// projektu; Google OAuth klienta noslēpums glabājas Firebase konsolē, ne pārlūkā. Piekļuvi ierobežo firestore.rules
// (katrs lietotājs var lasīt / rakstīt tikai savu saves/<uid>).
// Ja konfigurācijas nav vai SDK neielādējas – { available: false, reason } un spēle strādā tikai viesa režīmā.

const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
const REQUIRED = ['apiKey', 'authDomain', 'projectId', 'appId'];

export async function loadCloud(configUrl = new URL('firebase-config.json', document.baseURI)) {
  let cfg;
  try {
    const r = await fetch(configUrl, { cache: 'no-store' });
    if (!r.ok) return { available: false, reason: 'missing-config' };
    cfg = await r.json();
  } catch {
    return { available: false, reason: 'missing-config' };
  }
  const missing = REQUIRED.filter((k) => !cfg?.[k] || String(cfg[k]).includes('YOUR_'));
  if (missing.length) return { available: false, reason: 'incomplete-config', missing };
  let app; let A; let F;
  try {
    const [appMod, authMod, fsMod] = await Promise.all([
      import(`${SDK}firebase-app.js`), import(`${SDK}firebase-auth.js`), import(`${SDK}firebase-firestore.js`),
    ]);
    app = appMod.initializeApp(cfg);
    A = authMod;
    F = fsMod;
  } catch (e) {
    return { available: false, reason: 'sdk-failed', error: String(e?.message || e) };
  }
  const auth = A.getAuth(app);
  const db = F.getFirestore(app);
  let user = null;
  const ready = auth.authStateReady().then(() => { user = auth.currentUser; });
  A.onAuthStateChanged(auth, (u) => { user = u; });
  const toUser = (u) => (u ? { uid: u.uid, name: u.displayName || u.email || '', email: u.email || '' } : null);

  return {
    available: true,
    projectId: cfg.projectId,
    /** Atjaunotā sesija (ja lietotājs jau pierakstījies šajā pārlūkā). */
    async currentUser() { await ready; return toUser(user); },
    user: () => toUser(user),
    /** Jāizsauc tieši no klikšķa (uznirstošais logs). */
    async signIn() {
      const res = await A.signInWithPopup(auth, new A.GoogleAuthProvider());
      user = res.user;
      return toUser(user);
    },
    async signOut() { await A.signOut(auth); user = null; },
    async fetchSave(uid) {
      const snap = await F.getDoc(F.doc(db, 'saves', uid));
      if (!snap.exists()) return null;
      try { return JSON.parse(snap.data().save); } catch { return null; }
    },
    async uploadSave(uid, raw) {
      if (!user || user.uid !== uid) return false; // izrakstījies / cits konts – neko nesūta
      let savedAt = null;
      try { savedAt = JSON.parse(raw).savedAt || null; } catch { return false; }
      await F.setDoc(F.doc(db, 'saves', uid), { save: raw, savedAt, format: 2, updatedAt: F.serverTimestamp() });
      return true;
    },
    async deleteSave(uid) {
      if (!user || user.uid !== uid) return false;
      await F.deleteDoc(F.doc(db, 'saves', uid));
      return true;
    },
  };
}
