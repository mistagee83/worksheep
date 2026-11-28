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

## 2026-11-28 – F2: generálás (a valódi modellfutás és a 20 blokk átnézése még hátravan)

**Elkészült**

- `engines/generate.js` (tiszta, tesztelt): kérésellenőrzés (`checkRequest`: szint, fajta, téma 2–80 karakter, 3–6 blokktípus), `blockKeyOf`, `topicIdOf`; a modellnek adott séma (`modelSchema`: a `type`/`level`/`kind`/`topicId` mezőt a function tölti, a modell nem; `toModelSchema`: a Potluck alakja, a korlátok szövegként a leírásba kerülnek, a `check()` utólag kényszeríti); mintaválasztás (`pickSamples`: azonos típus, előbb azonos fajta, utána a közelebbi szint, legfeljebb 2); `sentencesOf` (a kulcs korábbi mondatai, az ismétlésszűréshez); `checkGenerated` (séma + `check()` + nincs ismétlés a korábbi verziókkal); `mockBlock` (a legközelebbi minta „Mock n:” jelöléssel, átmegy a `check()`-en, és a következő mock nem ismétli); `usageOf` / `sumUsage` / `costOf`.
- `functions/`: `llm.js` (a Potluck hívásformája: Interactions API, `gemini-3.8-flash` egy konstansban, `ModelUnavailableError`, mock az emulátorban, `WS_GEMINI_API_KEY`), `credits.js` (a Potluck `credits.js`-e változatlan törzzsel: levonás tranzakcióban, visszaírás idempotensen), `common.js`, `samples.js`, `generate.js` → `wsCreateWorksheet`.
- `wsCreateWorksheet`: tanár (nem anonim) → 1 kredit levonása (`worksheep/worksheet`) → blokkonként generálás (különböző kulcsok párhuzamosan, azonos kulcs egymás után) → ellenőrzés, hibánál egy javító próbálkozás a hibalistával → egyetlen batch-ben mentés: `wsBlockKeys/{key}` (+ `activeCount`), `wsBlockKeys/{key}/versions/{v}` (`block`, `status: active`, `reports`, `createdAt`, `model`, `promptVersion`, valamint `usage`, `attempts`, `createdBy`), `wsWorksheets/{id}` (hivatkozás a verziókra, `skin: hub`, `game: none`, `origin: pool`). Bármely hibánál visszaírás, a lap nem jön létre. Naplósor blokkonként: `ws-model` (típus, próbálkozás, ok, hibák, modell, promptverzió, tokenek).
- Promptok (`functions/prompts/`, mind `version: 1`): `system.md`, `block.md`, `kind-grammar.md`, `kind-vocab.md` és típusonként egy fájl. A SPEC 6.3 szabályai + a minták szerinti elemszámok.
- `npm run generate:review`: az emulátoron át (REST, függőség nélkül) egy friss tanárt hoz létre 100 kredittel, beírja az árlistasort, és 4 lapot kér 5–5 blokkal (minden típus grammarból és vocabból, A2–C1, a mintáktól eltérő témák: Past simple, Travel and holidays, The passive, The environment), majd `docs/generated-review.md`-be írja a 20 blokkot kulccsal, és blokkonként a tokeneket és a költséget (mostani és 2027-es ár).
- `scripts/lib/block-md.mjs`: a blokk Markdown-alakja, közös a `samples:review`-val (a `docs/samples-review.md` tartalma nem változott).
- `sync:engines` a `samples/`-t is átmásolja `functions/samples/`-be (gitignore). `functions/`-ben `npm install` a már deklarált függőségekkel (`package-lock.json` új).

**Ellenőrzés**

- `npm test`: 41 teszt zöld (10 új: kérés, kulcs, modellséma, mintaválasztás mind a 70 típus × fajta × szint kombinációra, mondatkinyerés, utóellenőrzés és ismétlés, `stamp`, mock mind a 14 típus × fajtára, promptfájlok és kitöltés, tokenek és költség).
- Emulátorban mockkal: a `generate:review` 4 lapot, 20 blokkot hozott létre, mind átment a `check()`-en, a kredit 100 → 96. Külön szkripttel: kredit nélkül `insufficient`; rossz kérésnél `bad-request` a hibalistával; két azonos típusú blokk egy lapon és ugyanaz a kérés másodszor is sikerül (az ismétlésszűrés nem akad el); anonim fiók `teacher-only`, belépés nélkül `sign-in`. `WS_MOCK_MODEL=broken`-nel: mindkét próbálkozás elbukik, a hívás `generation-failed`, a naplóban levonás −1 és visszaírás +1, a kredit nem változott.
- `npm run build:web` lefut.
- **Nem próbáltam: valódi modellhívást.** Nincs `functions/.secret.local` (`WS_GEMINI_API_KEY`), így a `gemini-3.8-flash` elérhetőségét, a minőséget és a tényleges tokenköltséget még nem láttam. Ez kell a STOP-kapuhoz (20 blokk átnézése). Nem telepítettem semmit.

**Saját döntések (egy sorban visszafordíthatók; jóváhagyásra)**

- A modellnek a `SCHEMA` átalakított változata megy (a Potluck `toModelSchema` mintája: a `maxLength`/`minItems`/`maxItems` szövegként a leírásban), nem szó szerint ugyanaz az objektum, ahogy a SPEC 4.2 írja; az ellenőrzés a teljes sémával fut. Ha a valódi futás szerint a korlátok közvetlenül is mehetnek, egy sor visszaállítani.
- Mintaforrás az F8-as admin felületig a `samples/` (a functionsbe másolva), nem a `wsSamples`.
- Téma: szabad szöveg, a `topicId` a névből képzett slug, amíg a katalógus (F3) nincs meg; témamag nincs (F3).
- A generált blokk már most bekerül a `wsBlockKeys/.../versions`-be; a 10-es plafon és a készletből adás az F3.
- Egy lapon ugyanaz a típus többször is szerepelhet.
- Gondolkodási szint: `medium` (a minőség miatt; a költségmérés mutatja meg, megéri-e).
- Az árlistasort (`worksheep/worksheet: 1`) az emulátorba a `generate:review` írja; élesben az F8-ban kerül a `settings/credits`-be.

## 2026-11-28 – F2: valódi modellfutás, 20 blokk átnézésre

- András beírta a kulcsot a `functions/.secret.local`-ba (`GEMINI_API_KEY` néven; a változót `WS_GEMINI_API_KEY`-re neveztem át, az értékhez nem nyúltam), `WS_MOCK_MODEL=false`.
- `npm run generate:review` → `docs/generated-review.md`: a `gemini-3.8-flash` elérhető. 4 lap, 20 blokk, mind **elsőre** átment a sémán, a `check()`-en és az ismétlésszűrésen (javító kör nem kellett). A kredit 100 → 96.
- **Idő:** lapanként 64–105 s (5 blokk párhuzamosan; a leglassabb blokk dönt).
- **Tokenek (blokkonként átlag):** 1631 bemenet, 484 kimenet, 4104 gondolkodás (737–9488 között szór; a `match` és az `mcq` kevés, az `error-hunt`, a `text-gap`, a `chips` és az `open-gap` sok). Költség blokkonként átlag $0.018 most, $0.037 2027-től; egy 5 friss blokkos lap kb. $0.09 / $0.18. Bizonytalan: nem ellenőriztem, hogy az API `total_output_tokens` értéke tartalmazza-e már a gondolkodást; ha igen, a költség a fentinél kicsit kisebb (felső becslés).
- **Saját átolvasás (András átnézése előtt), gyenge pontok:**
  - 2.5 chips (B1 vocab): „{1} [order / book] our flight tickets” – az „order” is védhető, ilyen nem lehetne.
  - 1.3 open-gap (A2 grammar): mind a 8 válasz did / were / was / ago, kevés változatosság.
  - 2.3 text-gap: az utasítás „by writing one word” (a diák koppint), és nem mondja ki a fölösleges szavakat; a mintákban ez benne van.
  - 4.4 és 4.5 (C1 vocab) ugyanarról szól (vizes élőhelyek), sok közös szóval – a spec szerint a közös szólista szándékos (témamag, F3), de a két szöveg is hasonló.
  - word-form: az elfogadott válaszok közt „'s being repaired”, „'ve been sent” – a mondatban előtte álló „it” / „should” miatt sosem egyezik, ártalmatlan.
  - Jók: az mcq-k rossz opciói valós hibák, a B2 passive és a C1 vocab szintje rendben, az error-hunt többszavas hibái (have built → have been built, was occurred → occurred) helyesek.
- Az emulátort a futás után leállítottam. Prompt nem változott (mind `version: 1`).
- **STOP:** András átnézi a 20 blokkot (SPEC 13, F2-kapu). Utána: promptjavítás (a fenti pontok), és döntés a gondolkodási szintről (a `low` gyorsabb és olcsóbb, de a minőségét nem mértem) és az újragenerálás áráról (14/1).

## 2026-11-28 – F2: promptjavítás (2. kör, András kérésére)

**Változott**

- Promptok `version: 2` (a `kind-grammar.md` maradt 1): `system.md` – a rossz opciókat még egyszer ellenőrizze; az elfogadott válasz önállóan töltse ki a hiányt (nincs „'ve”, „'s” a hiányon kívüli szóhoz); az utasítás a típusnál megadott szövegű. `kind-vocab.md` – rossz opció soha nem közeli szinonima vagy szintén illő kollokáció (book / order tickets). `open-gap.md` – legalább 5 különböző válaszszó, egyik sem kétszernél többször. `text-gap.md` – a diák koppint, nem ír; az utasítás kimondja a fölösleges szavak valódi számát. Minden típusfájl megadja az utasítás szövegét.
- `engines/generate.js` `textFormLine()`: a lap szöveges blokkjai (text-gap, chips) különböző szövegformát kapnak (történet, e-mail, blogbejegyzés, cikk, leírás, beszámoló), kérésenként véletlen kezdőponttal; `block.md` `{{textForm}}`. Új teszt; `npm test` 42 zöld.
- Az 1. kör eredménye összehasonlításnak: `docs/generated-review-v1.md`; a 2. kör: `docs/generated-review.md`.

**A 2. kör (ugyanaz a 4 lap, valódi modell)**

- 20/20 blokk elsőre átment; lapanként 70–112 s; blokkonként átlag 1778 bemenet, 498 kimenet, 4244 gondolkodás token, $0.019 most, $0.038 2027-től (a hosszabb prompt miatt alig drágább).
- Javult: a text-gap utasítások mind „Complete the text with the words in the box. Use each word once. There are two extra words.”, és a szám mindhárom blokkban egyezik a szóbankkal; a chips rossz opciói egyértelműen rosszak (book / order típusú pár nincs); a contracted alakok a hiányon kívüli szóval eltűntek; a B1 vocab két szövege már különböző helyzet és forma.
- Maradt:
  - C1 vocab: a 4.4 (cikk) és a 4.5 (leírás) formája más, de mindkettő a tőzeglápokról szól – a téma szűkítése a vocab-szólistával (témamag, F3) vagy a lap többi blokkjának ismeretével oldható meg, a szövegforma ehhez kevés.
  - A2 open-gap: a válaszok változatosabbak (was, didn't, were, did, wasn't, weren't), de a past simple A2-n szinte csak be/do segédigéből áll – ez a téma természete. A „didn't | did not” egy szóként kért hiánynál két szót is elfogad.
  - 2.5 chips {8} „as a souvenir / memory of the trip” – a „memory” határeset.
- Az emulátort leállítottam. STOP: András átnézi a 2. kört.

## 2026-11-28 – F2 lezárva

- András a 2. kör 20 blokkját (`docs/generated-review.md`, promptok v2) megfelelőnek találta, az F2 kész.
- Továbbvitt pontok: a lap szöveges blokkjainak témaátfedése (C1 vocab) a témamaggal az F3-ban; az újragenerálás ára (SPEC 14/1) a mért költségből (blokkonként kb. $0.019, 2027-től $0.038; 5 friss blokkos lap kb. $0.10 / $0.19) – András döntése; a gondolkodási szint (`medium`) marad, amíg más döntés nincs.
- Következő: F3 Készlet – csak András indítására.

## 2026-11-28 – F3: készlet (jóváhagyásra vár)

Indítás előtt: az F2 commitolva és pusholva (`2b589e4`, András kérésére).

**Döntések Andrással (SPEC frissítve)**

- A téma szintfüggetlen, fajtánként egyszer él a katalógusban, `levels[]` mondja meg, hol választható; a szinten belüli tartalmat a szintenkénti témamag adja. A blokk-kulcs továbbra is tartalmazza a szintet (SPEC 5.2, 10. `wsTopics`: `level` helyett `levels[]`).
- A vocab-témamag a szólista mellett 4–6 altémát is ad, és egy lap vocab-blokkjai különböző altémát kapnak (SPEC 5.4). Ez a C1 vocab ismétlődő témájára (F2 nyitott pontja) a válasz.
- Nincs előre generált tartalom: előre csak a témalista van meg; a blokkverziók és a témamagok a tanárok valódi kéréseire készülnek.

**Elkészült**

- `topics/catalog.json`: kezdő katalógus, 46 grammar- és 33 vocab-téma, szintekkel, angol és magyar alternatív nevekkel. Átnézésre: `npm run topics:review` → `docs/topics-review.md` (szintenként 18–34 grammar-, 21–28 vocab-téma).
- `engines/topics.js` (tiszta, tesztelt): `topicKey` (kis- és nagybetű, ékezet, írásjel, névelő nem számít), `topicIdFor` (`<fajta>-<slug>`), `findTopic` (saját téma 1. lépcsője, MI nélkül), `suggestTopics` (gépelésre szűkülő lista az F4-hez), `checkCatalog` (azonosító, szintek sorrendje, egy név vagy alternatív név nem jelölhet két témát), a témaillesztő hívás sémája és ellenőrzése, a témamag sémája (`SEED_SCHEMAS`), `checkSeed`, `subtopicFor`, `seedLines`, `mockSeed`.
- `engines/pool.js` (tiszta, tesztelt): `decide` (első kérés 10 aktívtól, újabb kérés 5 aktívtól, ha van nem látott; véletlen nem látott verzió), `decideAll` (ugyanaz a típus kétszer egy lapon), `retirees` (a 10-es plafonnál a legtöbbet jelentett, különben a legrégebbi megy nyugdíjba).
- `functions/topics.js`: `wsSyncTopics` (admin: a katalógusfájl `approved` témaként a `wsTopics`-ba, a témamagokhoz nem nyúl), `wsMatchTopic` (pontos egyezés MI nélkül; különben egy `low` gondolkodású hívás: `match` – a tanár megerősíti –, `new` – `private` téma a tulajdonosnak –, vagy `reject`; óránként 20 hívás tanáronként, `wsLimits`; `exclude[]` a már elutasított javaslatokra), `ensureSeed` (a témamag az első generáláskor készül, tranzakcióval: két egyidejű kérésnél az első marad).
- `wsCreateWorksheet` most a katalógus `topicId`-ját kéri (szabad szöveg helyett), és ellenőrzi, hogy a téma használható-e (approved vagy a saját private, a szint a `levels`-ben). Blokkonként dönt a készlet és a generálás között; a mentés egy tranzakcióban újraolvassa a készletet: új verziók, nyugdíjazás a plafonnál, pontos `activeCount`, `wsSeen`, `wsStats/{nap}` (lap, készletből, friss), feladatlap. A lap blokkjai között `from: pool | new` (a tanárnak a válaszban nem jelenik meg, SPEC 9).
- Promptok: `seed-vocab.md`, `seed-grammar.md`, `match-topic.md` (mind `version: 1`), `block.md` `version: 3` (`{{seed}}`: szólista + altéma, vagy nyelvtani hatókör).
- `firestore.rules` (csak az emulátor másolata): Worksheep-blokk – a tanár olvassa az `approved` és a saját témáit és a készletet, minden más csak function. A hubba az F8-ban kerül.
- `npm run pool:review` → `docs/pool-review.md` (emulátor, csak mock; a futás elején törli az emulátor Firestore-adatait). `scripts/lib/emu.mjs`: közös emulátoros segéd, a `generate:review` is ezt használja.

**Ellenőrzés**

- `npm test`: 56 teszt zöld (14 új: témakulcs, katalógus és -ellenőrzés, 1. lépcső, gépelésre szűkülés, illesztő válasz, témamag, altémák; készletdöntés, két azonos típus egy lapon, plafon és nyugdíjazás, szimuláció egy kulcson 30 tanárral).
- Emulátorban mockkal (`docs/pool-review.md`):
  - 12 tanár × ugyanaz a 3 blokkos lap × 3 kör: 1. kör 30 friss + 6 készletből (a 11. és 12. tanár már készletből kap), 2–3. kör 100% készletből; összesen 72%. Kulcsonként 10 aktív.
  - Egy tanár 13-szor: mindig generál (minden aktívat látott), a 11. kéréstől nyugdíjazás, a végén 10 aktív + 3 nyugdíjas, egyetlen verziót sem kapott kétszer.
  - 10 egyidejű kérés egy 8 aktívos kulcsra (lapon kétszer ugyanaz a típus): 10/10 lap, 10 aktív, `activeCount` 10; egy lapon a két blokk mindig más verzió.
  - Témamag csak a kért szinten készül; egy új vocab-lap 3 blokkja 3 különböző altémát kap.
  - Saját téma: „Befejezett jelen” → Present perfect simple MI nélkül; új téma `private`, a tulajdonos lapot kérhet belőle, más tanár `topic-unavailable`; elutasítás; a 21. MI-hívás óránként `rate-limit`.
- Külön próbával: ismeretlen téma és nem kínált szint `topic-unavailable`, a régi szabad szöveges kérés `bad-request`, egyiknél sem vonódik le kredit; `wsSyncTopics` nem adminnak `admin-only`. A `generate:review` mockkal ideiglenes fájlba lefutott (20 blokk); a jóváhagyott `docs/generated-review.md` nem változott.
- `npm run build:web` lefut. A `functions/.env.local`-t a futásra `WS_MOCK_MODEL=true`-ra állítottam, utána visszaállítottam `false`-ra.
- **Nem próbáltam:** valódi modellel a témamagot, a témaillesztést és az altémás blokkokat (költség; a minőségük még nem látott). A `WS_MOCK_MODEL=broken` visszaírási próbát nem ismételtem (a `withCredits` nem változott). Nem telepítettem semmit.

**Saját döntések (egy sorban visszafordíthatók; jóváhagyásra)**

- Nyugdíjazás: ha van jelentett aktív verzió, a legtöbbet jelentett megy, különben a legrégebbi.
- Készletből a nem látott aktív verziók közül véletlenszerűen választ.
- Ha a tervezett készletverzió a mentésig kikerül a forgásból, a tranzakció másik nem látottat ad; ha nincs, a lap elbukik, és a kredit visszaíródik.
- A témamag és a témaillesztés `low` gondolkodással fut; a blokk marad `medium`.
- A grammar-témamag hatókör-leírás + 3–8 pont, altéma nélkül (a szöveges blokkokat a szövegforma különbözteti meg).
- Új saját téma szintjeit a modell javasolja; a kért szint mindig benne van. Ugyanaz a név újra ugyanazt a saját témát adja; katalógusbeli név egyezésnek számít; tiltott névre elutasítás.
- `wsStats/{nap}` számlálókat már most a `wsCreateWorksheet` írja (az admin-áttekintő F8; a készletarány az F3-kapu mutatója).

**Nyitva**

- Az újragenerálás ára (SPEC 14/1) András döntése, a konfigurátorhoz (F4) kell.
- A katalógus jóváhagyása (`docs/topics-review.md`): témák, szintek, alternatív nevek.
- STOP: András átnézi a `docs/topics-review.md`-t és a `docs/pool-review.md`-t (SPEC 13, F3-kapu).

## 2026-11-28 – F3 lezárva

- András átnézte a `docs/topics-review.md`-t (kezdő katalógus, 79 téma) és a `docs/pool-review.md`-t (szimulált kérések), és rendben találta; az F3 kész.
- Továbbvitt pontok: az újragenerálás ára (SPEC 14/1) az F4 előtt András döntése; a témamag, a témaillesztés és az altémás blokkok minősége valódi modellel még nem látott.
- Következő: F4 Konfigurátor – csak András indítására.

## 2026-11-28 – Döntés: blokkcsere (SPEC 14/1)

- András az A változatot választotta: egy blokk cserélhető az előnézetben, az új blokk az 5.1 szabálya szerint jön (készletből, ha van nem látott, különben generálás; a lecserélt verzió látott), laponként 2 csere ingyenes, utána cserénként 1 kredit (`worksheep/regenerate`). SPEC 3. (6. lépés), új 3.2, 9., 10. (`wsWorksheets.swaps`), 14/1 frissítve.
- Saját kiegészítés (egy sorban visszafordítható, jóváhagyásra): csere csak addig, amíg a lapnak nincs kiadása; sikertelen cserénél az ingyenes csere sem fogy; a callable neve `wsSwapBlock`. A megvalósítás az F4 része.
