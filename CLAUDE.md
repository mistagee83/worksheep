# Worksheep – CLAUDE.md

Interaktív, önellenőrző angol feladatlapok generálása kreditért, linkes kiadással és tanári eredménynézettel.
A Mr. Andrew's EdTech Hub egyik appja. Minden döntés: `SPEC.md` – ez a fájl csak a munkaszabályokat rögzíti.
Ha a spec és ez a fájl ellentmond, a spec nyer, és ezt a fájlt kell javítani.

## Először olvasd

- `SPEC.md` az egyetlen forrás. Ha a kód és a spec eltér, állj meg és kérdezz.
- `DEVLOG.md` minden fázist, döntést és eltérést rögzít; tartsd naprakészen.
- **Minden session első lépése:** `git fetch` + `git status -sb`; ha le vagy maradva, `git pull` (helyi változásnál kérdezz). Több gépről folyik a munka.

## Munkamód

- András-szal magyarul beszélj. Kód és kódkomment angolul; a spec, a DEVLOG és a commit-üzenet lehet magyar. Minden UI-szöveg angol.
- Fázisok: F0–F8 (SPEC 13.). Építési sorrend, nem kiadási szintek – soha ne javasolj „MVP / később” bontást. Fázis végén: DEVLOG-bejegyzés, mi készült és hogyan ellenőrizted, utána STOP, várj jóváhagyásra. A következő fázist ne kezdd el magadtól.
- Ha egy döntés nincs a specben, kérdezz – ne találd ki. Kivétel: ami egy sorban visszafordítható. A nyitott kérdések (SPEC 14.) András döntései.
- Őszinte beszámoló: mit teszteltél, mit nem, mi bukott el.

## Ágak és deploy

- Minden a `main`-re megy (a hub szabálya). A Cloudflare Pages 2026-11-28 óta be van kötve (`worksheep` projekt, `worksheep.mrandrewshub.com`): minden `main`-push élesíti a felületet. A felület és a functions együtt menjen ki (functions-deploy előbb), különben eltérnek.
- Deploy csak András jóváhagyásával: `firebase deploy --only functions:worksheep`. Firestore- és Storage-rules ebből a repóból nem telepíthető (predeploy-tiltás).

## Megszeghetetlen szabályok

1. **Egy blokkséma.** Minden blokk az `engines/blocks/` feladattípus-moduljainak sémája szerint készül; minden modellkimenet `check()`-en megy át mentés előtt. A modell nem dönt szerkezetről, és nem ad szabad szöveget mező helyett.
2. **Kitöltés közben nincs MI.** MI csak a tanárnál: blokkgenerálás, témaillesztés, hibaelemzés, follow-up.
3. **MI-kulcs csak a functionsben.** Előbb kreditlevonás tranzakcióban, hibánál visszaírás (a hub `shared/credits.js` másolata).
4. **A közös készletet (`wsBlockKeys`, `wsSamples`, `wsTopics`) csak function írja.** Egy elmentett blokkverzió soha nem változik.
5. **Diákfiók nincs:** becenév + anonim Auth; a pontot a function a tárolt kulcsból újraszámolja.

## Stack

- Front end: vanilla JS (ES modulok), HTML, CSS; nincs framework, nincs bundler. `public/` a site, `scripts/build-web.mjs` másolja a `public/` + `engines/` tartalmát a `dist/`-be.
- Firebase-projekt: `mrashub` (közös a hubbal és a többi appal; újat soha ne hozz létre).
  - Auth: tanár Google-lel vagy e-maillel (hub-fiók, SSO a hubról); diák anonim.
  - Firestore: csak `ws`-előtagú gyűjtemények. A `users/{uid}` és a `creditLedger` a hubé: csak olvasás, kivéve a kreditlevonást/visszaírást a hub mintája szerint.
  - Cloud Functions: codebase `worksheep`, Node 22, 2nd gen, europe-west1. Gemini-kulcs: Secret Manager `WS_GEMINI_API_KEY`; helyben `functions/.secret.local` (gitignore).
- Firebase-config: `public/js/config.js`, az értékek a hub `D:\dev\Edtechhub\shared\firebase-config.js`-éből; mezőt ne találj ki és ne hagyj ki. Firebase JS SDK 12.6.0 a gstaticról.
- Modell: `gemini-3.8-flash` (András döntése minden hub-projektre). Pontosan ezt a nevet használd; ha nem elérhető, állj meg és szólj, helyettesítőt ne válassz. Kötött sémájú JSON-kimenet, a promptok verziózott fájlok (`functions/prompts/`). OpenAI-t nem használunk.
- Új függőséget ne telepíts kérdés nélkül. A front end és az `engines/` függőségmentes; tesztek `node:test`-tel.

## Kapcsolat a hubbal

- Közös szabályok egyetlen forrása a hub repó: `D:\dev\Edtechhub` (`CLAUDE.md`, `docs/spec-v1.md`: „Firestore adatmodell”, „Kreditek”, „Közös Auth és app-integráció”, „Security Rules”, „Worksheep – feladatlap-app”).
- Testvérappok működő mintának (csak olvasd, innen soha ne módosítsd): Potluck `D:\dev\Potluck` (legközelebbi: repóváz, `llm.js`, `sync-hub`, `deny-deploy`, landing), Hubbaloo `D:\dev\Hubbaloo` (belépőoldal, kódos diákok), QotD `D:\dev\QotD` (anonim játékos, Gemini-hívás).
- Firestore-rules: a Worksheep-blokk a hub `firestore.rules`-ában `// ---- Worksheep` és `// ---- end Worksheep` között; az itteni másolat csak az emulátornak. A hub módosítása = commit a hub repóban és deploy onnan; előtte kérdezd Andrást.
- Élesítés előtt a hub `shared/sso.js`-ébe kell a `https://worksheep.mrandrewshub.com` (`APP_ORIGINS`, `APP_NAMES`, `APP_PATHS`), és a `functions/user-data.js`-be a Worksheep gyűjteményei (SPEC 10.).

## Arculat

- Tanári felület: a hub design systemje (hub `CLAUDE.md` „Design system”), a hub `shared/tokens.css` / `base.css` másolatával (`npm run sync:hub`, a másolatot ne szerkeszd). A hub logójele helyett a Worksheep kabala.
- Feladatlap-kinézetek: `hub` (alap) + 5 alternatíva (notebook, comic, meadow, night, arcade), `public/css/skins/<id>.css`, csak CSS-változók, háttér és ikonszín (SPEC 11.2); az elrendezés minden kinézetben azonos.
- A hub hangja minden UI-szövegben: tanár beszél tanárhoz, rövid konkrét mondatok, mondatkezdő nagybetű, a gomb igével kezd, nincs felkiáltójel, nincs emoji.

## Parancsok (az F0-ban készülnek)

- Dev-szerver: `npm run serve` (tanári oldal: `/teacher.html`; diákoldal: `/w/<kód>`, a főoldalon kódmező)
- Emulátor feltöltése kézi próbához (futó emulátorral): `npm run dev:seed` – árlista, témakatalógus, 100 kredit a teszttanárnak (a belépőoldal „Emulator: sign in as the test teacher” gombja)
- Emulátorok: `npm run emulators` (auth, firestore, functions, storage; Firebase CLI kell). Modell az emulátorban: alapból mock; valódi hívás `WS_MOCK_MODEL=false` a `functions/.env.local`-ban.
- Tesztek: `npm test`
- 20 generált blokk átnézésre (futó emulátorral): `npm run generate:review` → `docs/generated-review.md`
- Hub-modulok másolása: `npm run sync:hub` (`--check` csak jelez)
- Engines a functionsbe: `npm run sync:engines` (functions-deploy előtt automatikus)
- Statikus build: `npm run build:web` → `dist/`
- Mintablokkok átnézésre: `npm run samples:review` → `docs/samples-review.md`
- Témakatalógus átnézésre: `npm run topics:review` → `docs/topics-review.md` (forrás: `topics/catalog.json`)
- Készlet szimulált kérésekkel (futó emulátor, csak mock modellel): `npm run pool:review` → `docs/pool-review.md`
- OG-kép és apple-touch ikon (futó dev-szerverrel, helyi Edge/Chrome): `npm run build:og`
- Illusztrációk (helyi Edge/Chrome): `npm run build:art` – `design/art/<név>.jpeg|png` → átlátszó WebP a `public/img/art/`-ba; új kép neve a `public/js/ui.js` `ART` listájába
- Kabala és logó újrarajzolása: `node scripts/build-brand.mjs` → `public/img/brand/` (bemutató: `/dev/brand.html`)

## Hol tartunk

- [x] F0 Előkészítés – spec a stackre, repóváz, blokkséma (`engines/blocks/`), 14 mintablokk (`samples/`), kabala és logó (lezárva 2026-11-27)
- [x] F1 Megjelenítő – `public/js/sheet/`, `css/sheet.css`, `css/skins/hub.css`, előnézet `/dev/sheet.html`, telefonon kipróbálva (lezárva 2026-11-28)
- [x] F2 Generálás – `functions/` (`wsCreateWorksheet`, `llm.js`, kredit), `engines/generate.js`, promptok v2, `npm run generate:review` (lezárva 2026-11-28)
- [x] F3 Készlet – `engines/topics.js`, `engines/pool.js`, `topics/catalog.json` (79 téma), `functions/topics.js` (`wsMatchTopic`, `wsSyncTopics`), témamag, készlet a `wsCreateWorksheet`-ben, `npm run pool:review` (lezárva 2026-11-28)
- [x] F4 Konfigurátor – `public/teacher.html`, `js/teacher.js`, `js/ui.js`, `css/app.css`, `engines/worksheet.js`, `functions/worksheets.js` (`wsSwapBlock`, `wsReport`, `wsUpdateWorksheet`, `wsDeleteWorksheet`), `npm run dev:seed`; kombinálható gamifikáció, vault-kapcsoló, témamag v2 és `points` az elemeken (SPEC 7.2) (lezárva 2026-11-28)
- [x] F5 Megosztás és eredmények – szoba (24 óra) és házi (1–30 nap), újranyitás nélkül, 5 karakteres kód; `engines/editions.js`, `functions/editions.js` (`wsCreateEdition`, `wsUpdateEdition`, `wsDeleteAttempt`, `wsOpenEdition`, `wsStartAttempt`, `wsSaveBlock`), `public/student.html`, `js/student.js`, `_redirects`, megosztás és eredménynézet a `teacher.js`-ben, folytatás újratöltés után (`renderSheet` `saved`), 14/7: első és legjobb próbálkozás; élesben tesztelésre (functions, hub rules, árlista, Cloudflare Pages `worksheep.mrandrewshub.com`; a `main`-push mostantól élesít) (lezárva 2026-11-28)
- [x] F6 Hibaelemzés és follow-up – `engines/analysis.js`, `functions/analysis.js` (`wsAnalyze`, `wsFollowUp`), promptok `system-analysis`, `analysis`, `follow-up` v1, elemzés és follow-up az eredménynézetben; élesben, valódi modellel végigtesztelve az F8-ban (lezárva 2026-11-29)
- [x] F7 Gamifikáció és kinézetek – `engines/game.js` (streak, 5 birkás szint, 8 trófea; streaknél elemenkénti ellenőrzés javítással és szemmel, a tanár az első próbát látja), `public/js/sheet/play.js`, `vault.js` (vault-aloldal, lightbulb), `mascot.js`, `js/reward-image.js` (képes jutalom, `withRewardImage`, storage-szabály a hubban), 5 alternatív kinézet `public/css/skins/` (notebook, comic, meadow, night, arcade), bemutató `/dev/skins.html`, promptok `block.md` v5 / `follow-up.md` v2 (lezárva 2026-11-28)
- [x] F8 Publikálás – admin (`#/admin`, `functions/admin.js`, `engines/admin.js`, minták a `wsSamples`-ból), Hub pass a hibaelemzéshez, landing (`index.html`, `css/landing.css`, `js/pixel.js`, OG-kép: `npm run build:og`), hub-oldali módosítások a hub repóban (`440767d`); élesítési lépések: `docs/release.md`; élesítve, végigtesztelve (lezárva 2026-11-29)
- [ ] F9 Saját anyagból – `engines/source.js`, `functions/source.js` (`wsReadSource`, `wsCreateWorksheet` `sourceId`-vel, csere, vault, elemzés és follow-up a lap `seed`-jéből), kép/PDF a `llm.js`-ben, prompt `source.md` v1, `js/source-files.js`, feltöltés és jóváhagyó lépés a konfigurátorban; emulátorban valódi modellel kipróbálva (2026-11-30); STOP-kapu: András tankönyvoldalai, hub-oldali sorok, deploy
- [x] F10 Rendezés és mixed lap – a) szintmappák, kereső, Rooms menüpont (SPEC 3.1), várakozás generálás közben; b) mixed lap (SPEC 5.6): két téma, blokkonként grammar/vocab, kontextusos grammar kulcs, `block.md` v6 / `follow-up.md` v3, két vault, elemzés és follow-up; élesítve, András élesben kipróbálta (lezárva 2026-12-09)
- [ ] F11 Ügynökmód – SPEC 8.6: `engines/agents.js`, `functions/agents.js` (`wsAgentControl`, `wsAgentAct`), `js/agents-ui.js`, játékképernyő `#/g/<kiadás>`, képek `public/img/art/` (`npm run build:art`); emulátorban végigpróbálva (2026-12-09); STOP-kapu: hub rules, deploy, próba egy valódi osztállyal
