# Online saves (Google sign-in) – setup

The game works without any of this: **Play as guest** saves progress in the browser (`localStorage` key `h04.save.v1`, the same key as before v28).
**Sign in with Google** stays greyed out ("Unavailable: Google sign-in is not set up…") until the steps below are done.

There was no backend in the project before v28. The code uses **Firebase Authentication (Google provider)** plus **Cloud Firestore**.
No server code or build step is needed. The browser loads the Firebase SDK from `https://www.gstatic.com/firebasejs/10.12.2/`.

## What is stored

| Where | What |
|---|---|
| Firestore `saves/{uid}` | `{ save: "<JSON string of the game save>", savedAt, format: 2, updatedAt }`, one document per Google account |
| Browser `h04.save.v1@{uid}` | local copy of that account's save (the game reads/writes this; uploads at most every 15 s and when the tab is hidden/closed) |
| Browser `h04.save.v1` | guest save (unchanged when you sign in) |
| Browser `h04.profile` | which profile was used last (`guest` or `{ mode: "google", uid, name }`) |

The save includes completed quests/objectives, the active quest step, access cards and training, race medals (`races.best`), completed miniquests, inventory, outfit, defects, object positions and player position.

## Access rules

`firestore.rules` lets each signed-in user read, write and delete only `saves/{their own uid}`. Writes must have the expected shape and stay under 900 KB (a real save is about 3 KB). All other documents are denied.

## Secrets

* `firebase-config.json` holds only the public web-app identifiers (apiKey, authDomain, projectId, appId). These are not secrets: they name the project, and access is enforced by the rules above. The file is still listed in `.gitignore` because each installation uses its own project.
* The Google OAuth **client secret** lives only in the Firebase console (Authentication → Sign-in method → Google). It is never placed in the browser bundle or in Git.
* Never commit service-account keys (`*-service-account*.json` is ignored).

## Steps (about 10 minutes)

1. Create a project at <https://console.firebase.google.com/> (Analytics not needed).
2. **Build → Authentication → Get started → Sign-in method → Google → Enable**, choose a support e-mail, then save.
3. **Authentication → Settings → Authorized domains**: `localhost` is there by default. Add your real domain if you host the game elsewhere. Note that `127.0.0.1` is a *different* domain, so either open the game at `http://localhost:5173/` or add `127.0.0.1`.
4. **Build → Firestore Database → Create database** (production mode, any region).
5. Publish the rules: either paste `firestore.rules` into **Firestore → Rules → Publish**, or with the Firebase CLI run
   `npx firebase-tools login` and then `npx firebase-tools deploy --only firestore:rules --project <PROJECT_ID>`.
6. **Project settings → General → Your apps → Add app → Web (</>)**. Register it without Hosting and copy the `firebaseConfig` values.
7. Copy `firebase-config.example.json` to `firebase-config.json` in the project root (next to `index.html`) and fill in `apiKey`, `authDomain`, `projectId` and `appId`.
8. Reload `http://localhost:5173/`. The menu button becomes **Sign in with Google**, and the browser console logs `[H04] mākonis: Firebase <projectId>`.

## Testing with a test account

1. In browser profile A: play as guest, make some progress (for example finish Pete's first task), then reload.
2. Click **Sign in with Google** and use a test Google account. The account has no save yet, so the game offers **Carry over my progress** or **Start fresh**.
3. Play a little more. Within 15 s, or when you switch tabs, the save appears in Firestore under `saves/<uid>`.
4. In browser profile B (or another device): open the game and sign in with the same account. If B already has guest progress, you choose between the account save and the guest save, and nothing is replaced before you choose. Otherwise the account save loads directly.
5. **Sign out** (under the Google button in the menu) returns the browser to its guest save.

Automated check of the menu logic without Google: `node scripts/playtest-v28.mjs E`. It uses a local stand-in with the same API as `src/boot/cloud.js`, so it does not test Firebase itself.

## Files

* `src/boot/cloud.js`: Firebase loader, sign-in, fetch, upload and delete
* `src/boot/profile.js`: profiles, per-profile save keys, the carry-over/choose decision (unit-tested in `tests/v28.test.js`)
* `src/boot/runtime.js`: loader progress, profile storage for the game, debounced uploads
* `src/boot/startMenu.js`: the start menu and the sign-in flow
* `firestore.rules`, `firebase.json`, `firebase-config.example.json`
