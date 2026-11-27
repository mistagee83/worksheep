# Worksheep – DEVLOG

## 2026-11-27 – F0 indul: spec a stackre

- A chatben írt koncepció (`docs/koncepcio-chat.md`, „Feladatlap-generátor”) átírva `SPEC.md`-vé a hub stackjére. Eltérések a koncepciótól:
  - Netlify Function helyett Firebase Cloud Functions, codebase `worksheep`; Gemini-kulcs Secret Managerben.
  - A modellnév nem szabad konfiguráció: `gemini-3.8-flash` egyetlen konstansban (hub-szabály, helyettesítő nincs).
  - Gyűjtemények `ws`-előtaggal; a „mit látott a tanár” `wsSeen/{uid}`, mert a `users/{uid}`-t csak a hub functionje írja.
  - Kredit: előbb levonás, hibánál visszaírás (hub-minta) – a tanárnak nettó 0 a sikertelen generálás.
  - Diák: anonim Auth (eszközazonosító), mentés callable-lel, a pont a functionben újraszámolva.
  - Kreditlevonás már az F2-től (emulátorban), az árlistasorok a `settings/credits`-be az F8-ban.
  - F8 kiegészítve a hub-oldali teendőkkel (rules, `sso.js`, `user-data.js`, Privacy) és a landing oldallal (Potluck-minta).
  - Arculat: tanári felület a hub design systemjével; a lapon 5 kinézet (`hub` + 4 alternatíva, F7); kabala és logó az F0-ban.
- Repóváz-fájlok: `CLAUDE.md`, `SPEC.md`, `.gitignore`, `.firebaserc`, `firebase.json`, `package.json`, `scripts/deny-deploy.mjs`.
