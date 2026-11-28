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

## 2026-11-27 – F0: repóváz, blokkséma, mintablokkok, kabala

**Elkészült**

- Repóváz a Potluck mintájára: `scripts/serve.mjs` (port 5177), `build-web.mjs`, `sync-engines.mjs`, `sync-hub.mjs`, `deny-deploy.mjs`; `public/` (`js/config.js` a hub Firebase-configjával, `js/firebase.js` Auth + Firestore + Functions + Storage emulátorral, `_headers`, `robots.txt`, helykitöltő `index.html`); `functions/` (`package.json`, üres `index.js`, `prompts/README.md`, `.env.example`); `firestore.rules` és `storage.rules` a hub fájljainak másolata (csak az emulátornak; Worksheep-blokk még nincs bennük); `.claude/launch.json` a dev-szerverhez.
- `npm run sync:hub`: a hub `credits.js`, `entitlements.js` → `engines/hub/`; `sso.js`, `avatar.js` → `public/js/hub/`; `tokens.css`, `base.css` → `public/css/hub/` (a tanári felület a hub design systemjét kapja).
- Blokkséma: `engines/blocks/` – `common.js` (sémaépítők, validátor a Gemini-részhalmazra, `normalize()`, közös ellenőrzések) + 7 típusmodul (`TYPE`, `LIMITS`, `SCHEMA`, `check()`, `score()`) + `index.js` (`BLOCK_TYPES`, `checkBlock`, `scoreBlock`). A `render()` az F1-ben jön (`public/js/sheet/`). A séma leírása: SPEC 4.2 (új táblázat).
- Mintablokkok: 14 blokk 4 lapon (`samples/`): B1 grammar present perfect / past simple (mcq, word-form, chips, text-gap), B2 grammar third/mixed conditionals (open-gap, match, error-hunt), A2 vocab food and cooking (match, mcq, text-gap, chips), B2 vocab work and careers (word-form, open-gap, error-hunt). Minden típus grammarból és vocabból is. Átnézésre: `docs/samples-review.md` (`npm run samples:review`).
- Kabala és logó: `scripts/build-brand.mjs` egy alkatrészkészletből rajzolja a `public/img/brand/` SVG-it: `mark.svg` (fej, logójel), `icon.svg` (fej board-green csempén), `favicon.svg` (egyszerűsített fej 16 px-re), `mascot-default|happy|thinking|trophy.svg`. Színek CSS-változókkal (`--sheep-wool`, `--sheep-face`, `--sheep-ink`, `--sheep-accent`, `--sheep-eye`), hub-színű alapértékkel; a favicon és a csempe fix színű. Bemutató: `/dev/brand.html`.

**Ellenőrzés**

- `npm test`: 22 teszt, mind zöld – mind a 14 minta átmegy a `check()`-en; minden típus mindkét fajtában megvan; hibátlan válaszlap = teljes pont, üres = 0; típusonként a jellemző hibákat elkapja (hiányzó/dupla `___`, a válasz nincs az opciók közt, ismétlődő opció/mondat/azonosító, a szöveg hiányjelei nem egyeznek, szóbankon kívüli válasz, a hibás szó kétszer vagy nem szóként szerepel); `normalize()`: kis-nagybetű, szóköz, görbe aposztróf nem számít, más igen; error-hunt: hely és javítás is kell; a `SCHEMA` csak a megengedett kulcsszavakat használja.
- `npm run build:web` és `sync:engines` lefut, a functions-másolat betölthető; `sync:hub --check` tiszta.
- Böngészőben (`npm run serve`, /dev/brand.html): a kabala minden pózban, a jel 16–128 px-en, a favicon, és az átszínezés két próbakinézettel működik; a böngésző a `/engines/blocks/index.js`-t betölti, a `checkBlock`/`scoreBlock` fut.
- Nem próbáltam: emulátorok (a `functions/`-ben nincs `npm install` – függőségtelepítés kérdés nélkül nem megy; a functions kódja az F2-ben jön), telefonon nem néztem meg.

**Saját döntések (egy sorban visszafordíthatók; jóváhagyásra)**

- Elemszámok típusonként (SPEC 4.2 táblázat); text-gap szóbank: minden válasz egyszer + 0–2 fölösleges szó, ábécérendben megjelenítve; match: jobb oldalon nincs fölösleges elem.
- error-hunt: minden mondatban pontosan egy hibás szó; a pont a helyhez és a javításhoz együtt jár.
- word-form: a megadott szó (`base`) a hiány mellett jelenik meg, a mondatban nem szerepel.
- Elemazonosítók `"1"` … `"n"`, a példa `"0"`.
- A spec „2–3 mintalap” helyett 4: egy lap egy fajtájú és legfeljebb 6 blokkos, így 14 blokk (7 típus × 2 fajta) legalább 4 lap. SPEC 6.1 javítva.
- PNG ikonok (apple-touch-icon, OG-kép) nincsenek: függőség nélkül nem renderelhető PNG; az F8-ban (landing) kellenek.

**Típus × fajta párosítások:** a mintákból egyik sem bizonyult rossznak, egyiket sem kell elrejteni. Megjegyzés: a vocab open-gap gyakorlatilag prepozíciós/kollokációs feladat, a vocab word-form szóképzés.
- Kabala, 1. kör visszajelzés (András): a zöld fej nem tetszett. Új változat: rózsaszínes bőrszínű arc, fül és láb (`--sheep-face` #F7CFC2), pirospozsgás orca (`--sheep-cheek`), sötét, csillogó szem, barátságos mosoly; a láb végén sötét pata. A gondolkodó póz is mosolyog. A csempe/favicon háttere marad board-green (`HUB.tile`). A rózsaszín a hub palettáján kívül esik – a tulajdonos kérése.
- Kabala, 2. kör (András): ChatGPT-képgenerálás (SPEC 14/13). A tulajdonos képei: `design/Erdőzöld orrú báránykabala.png` (a karakter), `design/Öt pózos báránylap ceruzát tartó középső figurával.png` (5 póz + fej). A `scripts/build-brand.mjs` ezekből újrarajzolva: szemből látott, nagy fejű birka, gyapjúsapka, lógó fül, `:3` mosoly, pirospozsgás orca, rózsaszínes arc és láb, sötét pata; pózok: alap, ugrál (csukott, mosolygó szem), gondolkodik (ceruza a patában, gondolatbuborékok), trófeát emel; a jel és az ikon a fej. Új színváltozó: `--sheep-cheek`. Ellenőrizve a `/dev/brand.html`-en (pózok, 16–128 px, átszínezés).
- Kabala, 3. kör (András): a ceruzás és a trófeás póz nem jó (már a ChatGPT-képen sem volt az), elengedjük. Marad: `mascot-default.svg`, `mascot-happy.svg`, `mark.svg`, `icon.svg`, `favicon.svg`. SPEC 11.3 és 14/13 frissítve; a gamifikációs visszajelzések (trófea, streak) az örülő pózt használják.
- Kabala, 4. kör (András): kisebb gyapjúsapka a fejen (az eredeti képhez mérve: kb. arcszélességű, laposabb, kisebb fodrokkal), a láb rózsaszín része a pata fölött látszik, mint az eredetin.
- Kabala jóváhagyva (András, 2026-11-27).

## 2026-11-27 – F0 javítás: text-gap és mcq (András visszajelzése)

- **text-gap:** a nyelvtani változat így nem volt értelmes – a szóbankban egész igei szerkezetek álltak („has lived”, „moved”), ugyanabból a két igeidőből, így a hiányok összemosódtak. A `D:\dev\matura\tartalom` 91 érettségijének nyelvhelyesség-részét átnézve (47 szóbankos feladat): minden hiányba egyetlen szó kerül, a szóbank vegyes szófajú (kötőszó, determináns, segéd- és módbeli ige, főige alakja, határozószó), és van 3 fölösleges szó. Ehhez igazítva: a szóbank minden eleme egy szó (`check()` elkapja a szóközt), 1–3 fölösleges szó (eddig 0–2). A B1 grammar minta újraírva: for, was, set, become, have, ago, ate, since, yet, already + ever, did, went. Nyelvtanból nem kellett kivenni. SPEC 4.1 és 4.2 frissítve.
- **mcq:** mindig pontosan 4 opció (eddig 3–4). Mindkét mcq-minta minden eleme kapott egy 4. (rossz) opciót. SPEC 4.1 és 4.2 frissítve.
- `npm test`: 24 teszt, mind zöld (új: egyszavas szóbank és legalább 1 fölösleges szó; pontosan 4 opció). `docs/samples-review.md` újragenerálva.
- A matura-szerű nyelvtani text-gap és a 4 opciós mcq jóváhagyva (András, 2026-11-27).

## 2026-11-27 – F0 lezárva

- András jóváhagyta a blokksémát (SPEC 4.2), a 14 mintablokkot (`samples/`) és a kabalát (`public/img/brand/`). Az F0 kész.
- Következő: F1 Megjelenítő (a 7 feladattípus `render()`-je és önellenőrzése a `hub` kinézettel) – csak András indítására.

## 2026-11-28 – F1: megjelenítő

**Elkészült**

- `public/js/sheet/`: `index.js` (`renderSheet(el, sheet, { skin, seed, onBlockChecked })` – fejléc, blokkok, összesítő), `dom.js` (elemépítő, Tabler-ikonok inline, seedelt keverés, szövegdarabolás), `parts.js` (sorszám, jó/rossz jel, kulcs), `types/` – a 7 típus kirajzolása (`word-form` és `open-gap` közös `typed.js`). A pontozás a közös `engines/blocks` `score()`-ja; MI és hálózat nincs.
- `public/css/sheet.css`: az elrendezés, csak `--sk-*` változókkal; `public/css/skins/hub.css`: a `hub` kinézet a hub tokenjeiből (árnyék és színátmenet nélkül). Egy új kinézet csak ezeket a változókat állítja (F7).
- `public/dev/sheet.html`: előnézet a 4 mintalappal, „Start again” gombbal. A dev-szerver a `samples/`-t is kiszolgálja (a `dist/`-be nem kerül).
- SPEC 4.2: a `render` a megjelenítőben él (`public/js/sheet/types/`), nem az `engines/`-ben – a functionsbe nem kell DOM-kód.

**Működés (saját döntések, jóváhagyásra – mind egy-két sorban visszafordítható)**

- Blokkonként „Check answers” gomb. Üres válasznál első koppintásra figyelmeztet („2 answers are still empty.”), a gomb „Check anyway”-re vált; az üres válasz rossznak számít.
- Ellenőrzés után a blokk lezárul (nem javítható), soronként pipa vagy kereszt, rossz válasznál a helyes megoldás („Answer: …”), a blokk alján a pont. Minden blokk után összesítő a vidám birkával.
- mcq: 4 gomb a mondat alatt (telefonon 2×2), a választás a mondat hiányában is megjelenik.
- word-form / open-gap: beviteli mező a hiányban (automatikus javítás és nagybetű kikapcsolva), a word-form megadott szava címkében mellette; Enter a következő hiányra ugrik.
- match: a jobb oldalak betűzött listában, seedelt keverésben (újratöltve ugyanaz a sorrend); bal oldalanként egy sor betűgomb, a máshol már használt betű halványabb. Húzás nincs (telefon).
- text-gap: szóbank ábécérendben fölül (görgetéskor a blokk tetejéhez tapad); hiány kiválasztása, majd szó; a következő üres hiány lesz aktív; kitöltött hiányra koppintva kiürül; egy szó egyszerre egy hiányban.
- chips: a szövegben a két lehetőség pirulaként, koppintással.
- error-hunt: a mondat szavai gombok; a kijelölt szó alatt megnyílik a javítás mezője („do → …”).

**Ellenőrzés**

- `npm test`: 28 teszt zöld (24 eddigi + 4 új a megjelenítő tiszta segédfüggvényeire: szövegdarabolás a mintákon, `___` szétvágás, seedelt keverés).
- Böngészőben (telefonméret 375×812 és asztali 1200 px): a 4 mintalap mind a 14 blokkja kirajzolódik, konzolhiba nincs. Szkripttel mind a 14 blokkot kitöltöttem úgy, hogy minden második elem jó (beírósnál nagybetűvel és fölös szóközzel), a text-gapnél néhány hiány üresen maradt: a megjelenített pont mind a 14 blokkban egyezett a várttal, az összesítő is. Képernyőképen néztem az ellenőrzött állapotot (error-hunt, összesítő), a text-gap aktív hiányát, a chips-et és a match betűsorát.
- `npm run build:web`: a megjelenítő és a CSS a `dist/`-be kerül.
- Nem próbáltam: valódi telefonon (ez a STOP-kapu), képernyőolvasóval, régi böngészőn. Az újratöltés utáni folytatás (SPEC 8.2) az F5-ben jön a mentéssel; most újratöltéskor a lap üresen indul.
- Ismert: match-nél telefonon a betűzött lista a sorok fölött van, hosszabb feladatnál görgetni kell közöttük.

## 2026-11-28 – F1: többszavas hiba az error-huntban (András döntése)

**Miért:** a 4-es mintamondatban („If they would have asked me…”) a hiba két szó; az egyszavas sémával a javítás „had have asked” lett volna. Nyelvtanban gyakori, hogy egy szerkezetet vagy igeidőt kell másikra cserélni (present perfect → past simple: 2 szó helyett 1).

**Elkészült**

- `engines/blocks/error-hunt.js`: `wrong` 1–3 egymás melletti egész szó (`MAX_SPAN = 3`), `errorSpan()` adja a helyét; `fixSentence()` kicseréli a kijelölt részt (a szélső írásjel marad); válasz `{ start, end, text }`. A pont a javított mondat egyezésén múlik, nem a koppintás helyén: ha valaki egy szóval többet jelöl ki és azt is jól írja vissza („they would have → they had”), az is jó.
- Megjelenítő: a diák maga építi a kijelölést (a jelöléssel szomszédos szó hozzáadódik, a jelölés szélén lévő lekerül, máshová koppintva új jelölés indul, legfeljebb 3 szó). A program magától nem bővít, mert azzal elárulná, hogy jó helyen jár. Ellenőrzés után a kulcs szerinti rész zöld, a diák rossz jelölése piros; ha a diák válasza jó, a saját jelölése zöld.
- Minta: 4-es mondat `wrong: "would have"`; az utasítás mindkét error-hunt blokkban: „Each sentence has one mistake. Tap the wrong word or words, then write the correction.” SPEC 4.1 és 4.2 frissítve.

**Ellenőrzés**

- `npm test`: 31 teszt zöld (új: hibás rész keresése, többszavas pontozás – „would → had” rossz, „would have → had” jó, 3 szónál hosszabb kijelölés nem jó –, írásjel megtartása, a kijelölés koppintási szabályai). A régi `{ index, text }` válaszalak már nem ad pontot.
- Böngészőben telefonméretben: a 4-es mondatban „would” + „have” kijelölve → „would have →” címke, „had” jó; a 7-es mondatban „be cancelled → been cancelled” is jó; az elrontott két mondattal 5/7, ahogy várható. Konzolhiba nincs.
- Nem próbáltam valódi telefonon.

## 2026-11-28 – F1 lezárva

András telefonon kipróbálta a mintalapokat (a többszavas hibakereséssel együtt), az F1 lezárva. Következik az F2 (generálás), jóváhagyásra vár.
