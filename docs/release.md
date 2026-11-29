# Worksheep – F8 élesítés (lépéslista)

Az F8 élesítése kész, András végigtesztelte (2026-11-29). A lépések itt maradnak mintának.

A Potluck `docs/release.md` mintájára. Minden lépés András jóváhagyásával; konzolos lépésnél mentés előtt kérdezés, titkot csak András ír be. Ami már él (F5–F7): a functions (`worksheep` codebase), a hub Firestore-rules Worksheep-blokkja, a hub `storage.rules` Worksheep-blokkja, az árlista 4 sora, Cloudflare Pages `worksheep.mrandrewshub.com`, Auth Authorized domains, `WS_GEMINI_API_KEY`.

## A. Hub repó (`D:\dev\Edtechhub`, `main`)

Kész: `440767d`, pusholva és telepítve (2026-11-29). A hub tesztjei: 125 zöld.

- `shared/sso.js`: `https://worksheep.mrandrewshub.com` az `APP_ORIGINS`, `APP_NAMES`, `APP_PATHS` (`/`, `/teacher.html`, `/teacher`) listában; `tests/sso.test.mjs` bővítve.
- `functions/user-data.js`: fióktörlés és adatexport – `wsWorksheets`, `wsEditions` (alkollekciókkal; a `wsCodes/<kód>` csak ha még erre a kiadásra mutat), `wsSeen`, a saját témák tulajdonos nélkül, `wsReports` névtelenítve, Storage `ws/rewards/<uid>/` (új `STORAGE_PREFIXES`); `tests/user-data.test.mjs` bővítve.
- `hub/js/pricing.js` (appnév, 4 címke, tartalék árak), `hub/pricing.html` (Worksheep-sor), `hub/js/account.js` (appnév a kreditnaplóhoz), `hub/admin/js/users.js` (törlési figyelmeztetés).
- `hub/privacy.html`: Worksheep-diákadat, a hibaelemzés a Geminivel (S1, S2… jelekkel), 12 hónapos megőrzés.
- `firestore.indexes.json`: TTL az `attempts.deleteAt` és a `wsLimits.deleteAt` mezőn (más app nem használja ezeket a gyűjteményneveket).
- `docs/spec-v1.md`: a Worksheep-szakasz F8-sora.

Teendő: commit + push a hub `main`-re; `firebase deploy --only firestore:indexes` (TTL) és `firebase deploy --only functions:hub` (sso + user-data) a hubról; a hub felülete a pushsal élesedik (Cloudflare Pages).

## B. Worksheep functions

`firebase deploy --only functions:worksheep` – új: `wsAdminOverview`, `wsAdminSamples`, `wsAdminTopics`, `wsAdminReports`; változott: `wsAnalyze`, `wsFollowUp` (Hub pass), `wsCreateWorksheet` és `wsSwapBlock` (összevont téma), `wsReport`, `wsSyncTopics`, a minták a `wsSamples`-ból. Előbb ez, utána a C.

## C. Worksheep felület

Push a `main`-re (Cloudflare Pages): landing oldal (`index.html`, `css/landing.css`, `js/pixel.js`, OG-kép, apple-touch ikon, `robots.txt`, `sitemap.xml`, `_headers` noindex az app-oldalakon), `#/admin`, Hub pass az eredménynézetben. A landing a pushsal indexelhetővé válik.

## D. Az app adminja (élesben, András admin-fiókjával)

1. Admin → Samples → „Import the built-in samples” (a 14 minta a `wsSamples`-ba; addig is a beépítettekből generál).
2. Admin → Overview: a számok betöltenek.

## E. Hub admin

Products → új termék: `slug: worksheep`, `type: app`, `title: Worksheep`, tagline „English worksheets that check themselves.”, `appUrl: https://worksheep.mrandrewshub.com/teacher.html`, borító az OG-kép (`/img/brand/og-image.png`), előbb draft, végül live (ettől jelenik meg a hub Apps menüjében és láblécében).

## F. Végigteszt (SPEC 13, F8-kapu)

Mobilon és asztalon, nem-admin tanárral és diákfiókkal: belépés a hubról (SSO, „Open app”), lap készítése, kiadás, kitöltés telefonon (streak, vault, kinézet), eredmények, Hub pass nélkül az elemzés helyén a Hub pass sora, Hub pass-szal elemzés és follow-up; fiókadat-export a hubon (benne a Worksheep-adatok); a landing OG-képe a Facebook Sharing Debuggerben.

## Élesítés után

- Firebase console → Firestore → TTL: az `attempts` és a `wsLimits` „Serving”.
- Meta Pixel: amikor a hubnak lesz azonosítója, `public/js/config.js` `PIXEL_ID`.
