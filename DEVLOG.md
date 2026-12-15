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

## 2026-11-28 – F4: konfigurátor (jóváhagyásra vár)

**Döntések Andrással (SPEC 3.1 és 10. frissítve)**

- Az 5. lépés (Megjelenés) most beállítás: kinézet (egyelőre csak Hub), játékmód (None, Streak, Level up, Trophies), streaknél cél és szöveges vagy linkes jutalom; a lapra mentődik. A diák oldali hatás és a képes jutalom az F7.
- A lap címe átírható (ingyen), és a lap törölhető, amíg nincs kiadása; a blokkverziók a készletben maradnak.

**Elkészült**

- `engines/worksheet.js` (tiszta, tesztelt): `SKINS`, `GAME_MODES`, `checkLook` (csak a választott mód mezői maradnak; streak-cél 3–20, alap 5; jutalom: szöveg ≤ 200 karakter vagy `https://` link ≤ 500), `checkTitle` (1–80), `swapCost` / `freeSwapsLeft` (laponként 2 ingyenes csere).
- `functions/worksheets.js`:
  - `wsSwapBlock` `{ worksheetId, index, swaps }`: csak a tulajdonosnak, csak kiadás nélküli lapon (`has-editions`). Az új blokk az 5.1 szerint újabb kérésként jön (legalább 5 aktív és köztük nem látott → készletből, különben generálás témamaggal, altémával, szövegformával); a lecserélt verzió látott (`wsSeen`). Az első 2 csere ingyenes, utána `worksheep/regenerate` a `withCredits`-szel (hibánál visszaírás). A kliens által látott `swaps` szám a tranzakcióban újra ellenőrizve, eltérésnél `busy` – így két egyidejű kérés nem kap két ingyenes cserét. Sikertelen csere nem növeli a `swaps`-ot. `wsStats`: `swaps`, `blocksServed` / `blocksGenerated`.
  - `wsReport` `{ key, version, note? }`: csak a tanár saját lapján lévő verzióra; tanáronként és verziónként egy jelentés (`wsReports/{key}__{version}__{uid}`, a második csak a megjegyzést frissíti); a 3. különböző tanárnál a verzió `flagged`, az `activeCount` csökken. Óránként 30 jelentés tanáronként.
  - `wsUpdateWorksheet` (cím és/vagy kinézet, ingyen, kiadás után is), `wsDeleteWorksheet` (csak kiadás nélkül).
- `wsCreateWorksheet`: átveszi a `look`-ot (`checkLook`; hibás kinézetnél kredit nélkül `bad-request`), és a lapra írja: `skin`, `game`, `swaps: 0`, `editions: 0`, `updatedAt`.
- `firestore.rules` (emulátor-másolat): a tanár a saját `wsWorksheets`-ét olvassa; `wsReports` zárt. A hubba az F8-ban.
- Tanári oldal (`public/teacher.html`, `js/teacher.js`, `js/ui.js`, `css/app.css`; a hub design systemje, board-green fejléc a Worksheep-jellel, „by Mr. Andrew's Hub”):
  - Belépés a Potluck mintájára: Google, e-mail, jelszó-visszaállítás, fiók létrehozása a hubon, `#sso=` kód beváltása (`redeemSsoCode`), emulátorban teszttanár-gomb.
  - Menü: My worksheets, New worksheet, Account (telefonon alsó sáv, asztalon bal oszlop).
  - Konfigurátor egy oldalon, 6 számozott lépés: szint, fajta, téma (gépelésre szűkülő lista a jóváhagyott és a saját témákból; nincs találat → „Use … as my topic” → `wsMatchTopic`: „Did you mean: …?” / „No, it is something else” / új saját téma / elutasítás az indokkal), blokkok (7 típus egy-egy mondatos leírással, sorrend fel-le, törlés, 3–6), kinézet és játékmód, „Make worksheet” a kreditárral és az egyenleggel; generálás alatt „Making your worksheet…” a kabalával (a kliens 330 s-ig vár).
  - Előnézet (`#/w/<id>`): a megjelenítő a lap kinézetével; minden blokk fölött „Swap this block” (az ár a gombon, megerősítéssel) és „Report a problem” (opcionális megjegyzés); cím átírása, kinézet módosítása, törlés.
  - Saját lapok listája: cím, szint, fajta, téma (ha a cím más), blokkszám, kiadások száma / „Not shared yet”, utolsó kitöltés (F5), létrehozás dátuma; üres állapot a kabalával.
  - Fiók: e-mail, kredit, az árak röviden, link a hub fiókoldalára, kilépés.
- `npm run dev:seed` (`scripts/dev-seed.mjs`): futó emulátorba árlista (`worksheep/worksheet`, `worksheep/regenerate`), admin, témakatalógus, 100 kredit a teszttanárnak.
- `public/index.html`: „Sign in as a teacher” gomb a tanári oldalra (a landing az F8).
- `.claude/launch.json`: második dev-szerver-konfiguráció az 5178-as porton (ha az 5177 foglalt).

**Ellenőrzés**

- `npm test`: 62 teszt zöld (6 új: kinézet, játékmód és jutalom, https-link, cím, cserék ára).
- Emulátorban mockkal, szkripttel (ideiglenes mappában, nem a repóban), mind OK: hibás kinézet kredit nélkül elutasítva; streak-kinézet mentve; rules: a tulajdonos olvassa a lapot, más tanár nem, `wsReports` zárt; cím trimmelve, üres cím `bad-title`, más tanár `no-worksheet`; csere: elavult `swaps` → `busy`, 4 csere egymás után 0, 0, 1, 1 kredittel, mindig korábban nem látott verzió, csak a cserélt blokk változik; kredit nélkül a 3. csere `insufficient`, a `swaps` marad 2; 6 aktív verziós kulcsnál a csere készletből jön; jelentés: idegen verzióra `no-worksheet`, ugyanaz a tanár kétszer 1-nek számít, 3 tanárnál `flagged`; törlés: más tanár nem, kiadásos lap nem (és nem is cserélhető), a saját törlődik; anonim fiók `teacher-only`.
- Böngészőben (asztali és 375 px): belépés teszttanárral, üres lista, téma gépelése és a szűkülő lista, saját téma (mock: új saját téma; „reject” szövegre elutasítás az indokkal), 4 blokk felvétele és átrendezése, streak üres jutalommal → hibaüzenet, kitöltve → generálás → előnézet; 2 csere ingyen, utána a gombon „· 1 credit”; jelentés elküldve; cím átírva (a lapfejléc is követi); játékmód Trophies-ra állítva; lista telefonon; törlés → üres lista. Konzolhiba nincs.
- `npm run build:web` lefut. A `functions/.env.local`-t a futásra `WS_MOCK_MODEL=true`-ra állítottam, utána vissza `false`-ra; az emulátort leállítottam.
- **Nem próbáltam:** valódi modellel (a csere generálási ága és a témaillesztés csak mockkal futott; a mock sosem ad „match” választ, így a „Did you mean: …?” doboz böngészőben nem jelent meg), Google-belépést és a hubról érkező SSO-kódot (a `redeemSsoCode` a hub functionje, az emulátorban nincs), valódi telefonon, képernyőolvasóval.

**Saját döntések (egy sorban visszafordíthatók; jóváhagyásra)**

- A konfigurátor egy görgethető oldal 6 számozott kártyával (nem lépésenkénti varázsló); alapállapot: B1, grammar, üres blokklista.
- Streak-cél 3–20, alap 5; a jutalomszöveg legfeljebb 200, a link legfeljebb 500 karakter.
- Csere után az egész előnézet újrarajzolódik, a tanár próbaválaszai elvesznek (a megjelenítő egész lapot rajzol).
- Jelentés: a megjegyzés nem kötelező (legfeljebb 500 karakter); csak saját lapon lévő verzió jelenthető; óránként 30.
- A kliens küldi a látott `swaps` számot, hogy a gombon mutatott ár legyen az érvényes; eltérésnél `busy`.
- A `wsWorksheets` `editions` és `lastAttemptAt` mezője a listához kell; az F5 tartja karban (SPEC 10. frissítve).
- Hub-teendő az F8-ra: az `APP_PATHS`-ba a `https://worksheep.mrandrewshub.com` → `['/', '/teacher.html', '/teacher']`.

**STOP:** András végigmegy a folyamaton tanárként (SPEC 13, F4-kapu): `npm run emulators`, `npm run dev:seed`, `npm run serve`, majd `http://localhost:5177/teacher.html`.

## 2026-11-28 – F4 kiegészítés: kombinálható gamifikáció és vault (jóváhagyásra vár)

**Döntések Andrással (SPEC 7.1, új 7.2, 4.2, 5.4, 10., 13 F7, 14/6 frissítve)**

- A gamifikáció nem vagy-vagy: a streak, a szintlépés és a trófeák jelölőnégyzetek, bármilyen kombinációban (14/6 eldőlt).
- Új választható extra: Grammar vagy Vocab vault, az `interactive-grammar-game` skill mintájára. A tartalma a témamagból jön (szintenként egyszer generált, közös, ingyenes); a lightbulb feladatelemenként nyílik; most készült el a séma, a témamag és a kapcsoló, a diákoldali megjelenítés az F7-ben jön.

**Elkészült**

- `engines/worksheet.js`: `GAME_OPTIONS` (streak, levels, trophies) a `GAME_MODES` helyett, `VAULT` (címke és leírás fajtánként), `checkLook` → `{ skin, game: { streak, levels, trophies, streakGoal?, reward? }, vault }` (a kapcsoló csak logikai lehet; a cél és a jutalom csak bekapcsolt streaknél marad meg), `lookLabels` (összegző sor).
- Konfigurátor és előnézet: az 5. lépés címe „Look, game and help”; a Game alatt 3 jelölőnégyzet, a Help alatt a vault; az előnézet összegzője „Extras: Streak, Trophies, Grammar vault” (vagy „None”). A `wsCreateWorksheet` és a `wsUpdateWorksheet` a `vault`-ot is menti.
- Témamag v2 (`engines/topics.js`, `seed-grammar@2`, `seed-vocab@2`): grammarnál a pont `{ title, rule, examples[1-3] }` (**félkövér** kulcsszavakkal), vocabnál a szó `{ word, meaning, example }`. `checkSeed` ezeket is nézi (üres mező, hiányzó példa, ismétlés kis- és nagybetűtől függetlenül); `seedEntries`, `plain`. Az `ensureSeed` az ellenőrzésen elbukó, tárolt v1 témamagot újragenerálja (csak emulátoradatban van ilyen).
- Blokkséma: minden elem és a példa opcionális `points` mezőt kap (1–2 szám 1-től, `engines/blocks/common.js` `POINTS`); a mintablokkok változatlanok. A `modelSchema(type, n)` a modellnek kötelezővé teszi, `n` maximummal; `checkPoints` / `checkGenerated(block, prev, n)` ellenőrzi; a `seedLines` számozva adja át a pontokat vagy a szavakat, a `block.md` v4 egy sorban elmondja, mire való. A `wsCreateWorksheet` és a `wsSwapBlock` a témamag elemszámát adja át. A mock blokk is kap `points`-ot.

**Ellenőrzés**

- `npm test`: 64 teszt zöld (új: kombinált kapcsolók és összegző címkék, témamag v2 és a v1 elutasítása, számozott promptsorok, kötelező `points` a modellsémában, hibás hivatkozások: tartományon kívüli, üres, ismétlődő, hiányzó a példán).
- Emulátorban mockkal (az F4-szkript bővítve), mind OK: streak + trophies + vault mentve; frissítés levels-re (a streak mezői eltűnnek, a vault kikapcsol); nem logikai kapcsoló `bad-request`; a grammar témamag `seed-grammar@2`, pontjai szabállyal és példával; a 3 grammar blokk minden eleme érvényes pontra mutat (`block@4`); vocab lapnál a témamag szókártyás, és a match, text-gap, open-gap elemei érvényes szóra mutatnak; a korábbi F4-ellenőrzések (csere, jelentés, törlés, rules) változatlanul átmentek.
- Böngészőben (375 px széles panel): a jelölőnégyzetek külön-külön kapcsolnak, a streak bekapcsolására megjelenik a cél és a jutalom; lap készítése streak + trophies + vault beállítással, az összegző sor helyes; „Change” → streak ki, level up be → mentés, az összegző követi. Konzolhiba csak egy előző emulátorfutásból maradt bejelentkezés tokenfrissítéséből.
- A `.env.local` visszaállítva `false`-ra, az emulátor leállítva.
- **Nem próbáltam:** valódi modellel (a témamag v2 és a `points` minősége, vagyis hogy a modell tényleg a tesztelt pontra mutat-e, csak az első valódi futáson derül ki; `npm run generate:review` a következő lépés hozzá).

**Saját döntések (egy sorban visszafordíthatók; jóváhagyásra)**

- Elemenként legfeljebb 2 hivatkozás, a fő elöl (a skill `pts` mintája); vocabnál a prompt egyet kér, az ellenőrzés kettőt is elfogad.
- A vault a „Help” csoportba került a konfigurátorban, a gamifikáción kívül; a címke fajtától függ (Grammar vault / Vocab vault).
- A régi `game.mode` alakot nem olvassuk vissza (csak emulátoradatban van ilyen).

**Eldőlt (András, 2026-11-28):** a diákoldali vault a kiadáson lévő másolatból dolgozik: az F5-ben a kiadás bekapcsolt vaultnál a lap mellé másolja a témamag vault-részét (`wsEditions/{id}.vault`, SPEC 7.2 és 10. frissítve). A `wsTopics` zárt marad a diák előtt.

**STOP:** András megnézi a konfigurátor 5. lépését (jelölőnégyzetek és a vault), és jóváhagyja az F4-et.

## 2026-11-28 – F4 lezárva

- András jóváhagyta az F4-et: konfigurátor, előnézet blokkcserével és jelentéssel, saját lapok listája, cím átírása és törlés, kombinálható gamifikáció és a vault-kapcsoló (témamag v2, `points` az elemeken).
- Továbbvitt pontok: a témamag v2 és a `points` minősége valódi modellel még nem látott (`npm run generate:review` hozza elő); Google-belépés és hub-SSO csak élesben próbálható; a vault másolása a kiadásra az F5-ben, a diákoldali vault és a lightbulb az F7-ben.
- Következő: F5 Megosztás és eredmények – csak András indítására.

## 2026-11-28 – F5: megosztás és eredmények (jóváhagyásra vár)

Indítás előtt: `git fetch` + `git status -sb` – a `main` naprakész, a munkakönyvtár tiszta volt.

**Döntések Andrással (SPEC 8.1, 8.2, 8.3, 10., 14/7 frissítve)**

- 14/7: a spec javaslata – több próbálkozás engedélyezett („Try again” a kész lap alatt, ugyanazzal a becenévvel), a tanár diákonként az első és a legjobb eredményt látja; azonos becenév másik eszközről „(2)”.
- QR-kód: a Hubbaloo mintája (`qrcode-generator@1.4.4` a jsDelivrről, ugyanazzal az SRI-hash-sel, csak a tanári oldalon), és kattintásra nagyban látszik (kivetítéshez).
- A főoldalon kódmező a táblára írt kódhoz.

**Elkészült**

- `engines/editions.js` (tiszta, tesztelt; a böngésző és a functions is ezt használja): 6 karakteres kód félreolvasható karakterek nélkül (`CODE_ALPHABET`, `randomCode`, `normaliseCode`, `isCode`), címke (≤ 60), becenév (≤ 20, jelölőkarakterek nélkül; `uniqueNick` a „(2)”-höz), `cleanAnswers` (csak a blokk elemazonosítói, ésszerű hosszú szöveg, error-huntnál egész számok), `students` (eszközönként első és legjobb kitöltés), `missedItems`, `itemText` / `itemKey`, `resultsCsv` (UTF-8 BOM, képletvédelem), `durationOf` / `fmtDuration`, `deleteAtFrom` (12 hónap), `vaultOf` (a témamag vault-része).
- `functions/editions.js`:
  - `wsCreateEdition` `{ worksheetId, label? }` → `{ editionId, code }`: csak a tulajdonosnak, ingyen. A kiadás a lap blokklistáját és a maximális pontot tárolja; bekapcsolt vaultnál a témamag vault-részének másolatát (ha a témamagnak ezen a szinten nincs érvényes változata, az `ensureSeed` egyszer elkészíti, kredit nélkül). Kód tranzakcióban a `wsCodes`-ban (ütközésnél új kód), `wsWorksheets.editions` +1. Kiadás után a lap blokkjai nem cserélhetők, a lap nem törölhető (az F4-es szabály most már él).
  - `wsUpdateEdition` `{ editionId, label?, status? }`: címke, lezárás és újranyitás (a `wsCodes` állapota is követi).
  - `wsDeleteAttempt` `{ editionId, deviceUid }`: egy sor törlése (az eszköz összes kitöltése), a becenév felszabadul.
  - `wsOpenEdition` `{ code }`: bárki belépve (anonim diák vagy a saját linkjét kipróbáló tanár); a lap címe, szintje, kinézete (a lapról, élőben – a kinézet kiadás után is átállítható), a blokkok a kulccsal, a vault-másolat, az eszköz utolsó kitöltése. Lezárt kiadásnál blokkok nélkül, csak a saját eredménnyel.
  - `wsStartAttempt` `{ editionId, nickname? }`: tranzakcióban; ha az eszköz utolsó kitöltése nincs kész, azt adja vissza (újratöltés); különben új kitöltés (`{uid}_{n}`), az első becenévvel. Lezárt kiadás `closed`, 200 kitöltés után `edition-full`.
  - `wsSaveBlock` `{ editionId, attemptId, index, answers }`: percenként 30 mentés eszközönként (`wsLimits`), nyitott kiadás, csak a saját kitöltésbe; a pontot a tárolt kulcsból a közös `score()` számolja, a böngésző pontját nem kéri. Elmentett blokk nem írható felül (a második mentés a tárolt pontot adja). Elemenként a rossz válaszok azonosítói (`wrong[]`) is mentődnek (eredménynézet, F6). Az utolsó blokknál `finishedAt`; a kiadáson és a lapon `lastAttemptAt`.
- `firestore.rules` (emulátor-másolat): a tulajdonos olvassa a kiadást, a kitöltéseket és az elemzést (F6); a diák semmit (minden a callable-ökön át); `wsCodes`: egy kód lekérhető, lista nem. A hubba az F8-ban.
- Megjelenítő: minden típus kapott `restore(answers)`-t; a `renderSheet` új opciói: `saved` (újratöltés után a már ellenőrzött blokkok kitöltve és lezárva jönnek vissza, callback nélkül) és `onDone`.
- Diákoldal (`public/student.html`, `js/student.js`, `/w/<kód>`; `public/_redirects` a Cloudflare Pagesnek, a dev-szerver ugyanígy): saját nevű Firebase-app anonim belépéssel (a tanári munkamenetet nem zavarja); kódmező, ha nincs vagy rossz a kód; becenév a figyelmeztetéssel („Use a nickname your teacher knows, not your full name.”); a lap a tanár kinézetével; blokkonként mentés sorban, hibánál automatikus újrapróbálás és „Save again” gomb, lezárt kiadásnál üzenet; a kész lap alatt „Your answers are saved.” és „Try again”. Mentetlen válasznál az oldal elhagyása előtt a böngésző rákérdez.
- Tanári oldal: az előnézetben „Share with students” kártya (címke, „Make a link”, az első linknél figyelmeztetés, hogy utána nincs blokkcsere), a kiadások listája QR-kóddal, kóddal, linkkel, „Results”, „Copy link”, „QR code”; a QR kattintásra nagyban (Esc vagy kattintás zárja). Eredménynézet (`#/e/<id>`): címke átírása, lezárás és újranyitás, élő táblázat (becenév, az első kitöltés pontja, a legjobb és a próbálkozások száma, blokkonként, idő, állapot, sor törlése), „Most missed” (az első kitöltésekből, a helyes válasszal), „Download CSV”.
- Főoldal: „Got a code from your teacher?” mező.

**Ellenőrzés**

- `npm test`: 74 teszt zöld (10 új az `engines/editions.js`-re: kódok, címke, becenevek és „(2)”, válaszok tisztítása és hogy a tisztított hibátlan válasz teljes pontot ad, első és legjobb kitöltés, idő, 12 hónap, legtöbbször elrontott elemek, minden típus elemszövege és kulcsa, CSV képletvédelemmel, vault-másolat).
- Emulátorban mockkal, szkripttel (ideiglenes mappában, nem a repóban), 60 ellenőrzés, mind OK: más tanár és diák nem oszthat meg; hosszú címke elutasítva; a kód 6 karakter, a `wsCodes` a kiadásra mutat; vault-másolat grammarnál pontokkal, vocabnál szókártyákkal, kikapcsolt vaultnál nincs; `editions` 1, majd 2; kiadás után csere és törlés `has-editions`; rossz kód, ismeretlen kód, belépés nélküli hívás elutasítva; kisbetűs kód működik; üres becenév elutasítva; a nem kész kitöltés újraindításkor ugyanaz; azonos becenév „anna (2)”; más eszköz kitöltésébe nem lehet menteni; hamis `score` mező nem számít; a második mentés nem írja felül az elsőt; félig jó blokknál a szerver pontja = a böngésző pontja; a lap végén `finished`, helyes összpont, `deleteAt` 12 hónap múlva, a lapon `lastAttemptAt`; „Try again” → 2. próbálkozás ugyanazzal a becenévvel; a 31. mentés egy percen belül `rate-limit`; rules: a tulajdonos olvassa a kiadást és a kitöltést, más tanár és a diák nem, a diák nem írhat pontot, kód lekérhető, kódlista nem; lezárás után mentés és indítás `closed`, a megnyitás blokkok nélkül jön; újranyitás és címkeváltás; sortörlés (2 próbálkozás), a becenév felszabadul, a `finished` visszaáll; 200 kitöltés után `edition-full`; a tanár kipróbálhatja a saját linkjét.
- Első futáskor a rules `get()`-je `$(database)`-t használt, a fájlban a változó `db` – a tulajdonos nem olvasta a kitöltést. Javítva, utána mind a 60 zöld.
- Böngészőben (asztali és 375 px): tanárként lap készítése, link címkével, QR nagyban és Esc-re zárva; diákként a főoldali kódmezőbe kisbetűvel, szóközzel beírt kód → `/w/<kód>`; becenév; két blokk ellenőrzése, majd újratöltés: a két blokk kitöltve és lezárva jön vissza, a harmadik üres; a lap végén a mentés-üzenet és „Try again” → új, üres lap; az eredménynézet élőben mutatja a sort (első 2/21, legjobb 4, 2 próbálkozás, idő) és a legtöbbször elrontott elemeket; lezárás után a diák oldala a lezárt üzenetet és a saját pontját mutatja; újranyitás, sortörlés. Telefonméretben az eredménytáblázat a saját dobozában görög (egy abszolút pozíciós képernyőolvasó-címke miatt az egész oldal szélesebb volt – javítva: `.table-wrap { position: relative }`).
- `npm run build:web` lefut (`dist/_redirects`, `dist/student.html`, `dist/engines/editions.js`); `sync:hub --check` tiszta. A `functions/.env.local` a futásra `WS_MOCK_MODEL=true`, utána vissza `false`; az emulátort leállítottam. A futás előtt a QotD emulátora foglalta a portokat; András engedélyt adott a leállítására, de addigra már leállt.
- **Nem próbáltam:** valódi telefonon és valódi csoporttal (ez a STOP-kapu); a CSV-t csak a tesztekben (a fájl tartalma), letöltve és Excelben megnyitva nem; a „Copy link” vágólapját nem néztem; a Firestore TTL a `deleteAt`-en csak élesben kapcsolható be (F8); valódi modellel a vault-másolathoz szükséges témamagot.

**Saját döntések (egy sorban visszafordíthatók; jóváhagyásra)**

- Egy sor egy eszköz; a táblázat blokkonkénti pontja és ideje az első kitöltésé, a „Best” oszlop a legjobb összpont (a próbálkozások számával).
- A legtöbbször elrontott elemek az első kitöltésekből számolódnak (a gyakorló újrapróbálkozás ne torzítsa), legfeljebb 10; az üres válasz rossznak számít.
- Új próbálkozás csak kész kitöltés után indul; addig az újratöltés a meglévőt folytatja. A 200-as korlátba a próbálkozások is beleszámítanak.
- Lezárt kiadásra a már elkezdett kitöltés sem ment (8.2: „a function ellenőrzi, hogy a kiadás nyitott”); a diák üzenetet kap.
- A becenév legfeljebb 20 karakter; a „(2)” jelölés a 20 karakterbe fér bele.
- A kiadás a lap címét és kinézetét élőben veszi (a kinézet kiadás után is átállítható, SPEC 7); a blokklistát a kiadáskor rögzíti.
- A diák a lezárt kiadásnál a saját utolsó pontját látja.
- A `wsCreateEdition` a vault-másolathoz szükség esetén témamagot generál (ingyen, egyszer; 5.4), ezért a Gemini-kulcsot is megkapja.
- A tanár a saját linkjét is kipróbálhatja (a kitöltése megjelenik az eredmények között, törölhető).

**Hub-teendők az F8-ra (a hubban, innen nem telepíthető):** a rules új blokkjai (`wsEditions` + `attempts` + `analysis`, `wsCodes`); Firestore TTL a `wsEditions/*/attempts` `deleteAt` mezőjén; `user-data.js` (`wsEditions` alkollekciókkal, `also: wsCodes/<code>`).

**STOP:** András próbája egy valódi csoporttal (SPEC 13, F5-kapu). Ehhez vagy élesítés kell (functions-deploy és a hub rules-blokkja, András jóváhagyásával), vagy a dev-gépen futó emulátor a helyi hálózaton (a `firebase.js` a LAN-címeket már az emulátorra köti, a dev-szerver minden címen figyel, de a `firebase.json` az emulátorokat `127.0.0.1`-re köti – ehhez `0.0.0.0` kellene; nem próbáltam). Melyik legyen, András döntése.

## 2026-11-28 – Élesítés tesztelésre (András kérésére, az F8 egy része előrehozva)

András hétvégén csak magával tud próbálni, és telefonon is meg akarja nézni, ezért kérte az élesítést (a hub még nincs hirdetve). Jóváhagyta a hub-oldali lépéseket és a konzolos beállításokat is.

- Worksheep `main`: `4dfe848` (F5), `e0aa308` (`_redirects`: a cél `/student`, mert a Pages a `/student.html`-t `/student`-re irányítja, és a `/w/<kód>` elveszne), `4e6e462` (témaválasztó, lent).
- Hub: a Worksheep rules-blokkja a hub `firestore.rules`-ában (hub `c82fdf5`, pusholva), `firebase deploy --only firestore:rules` a hubról. A hub fájlja a blokkon kívül azonos volt az itteni másolattal.
- Hub admin → Credits: `worksheep/worksheet: 1`, `worksheep/regenerate: 1` („Credit settings saved”).
- `firebase deploy --only functions:worksheep`: mind a 13 callable létrejött (europe-west1); a `WS_GEMINI_API_KEY` secret 1. verziója megvolt, a CLI hozzáférést adott a compute service accountnak.
- Firebase Auth → Authorized domains: `worksheep.mrandrewshub.com`.
- Cloudflare Pages: `worksheep` projekt a `mistagee83/worksheep` `main` ágából, build `node scripts/build-web.mjs`, kimenet `dist`; egyéni domain `worksheep.mrandrewshub.com` (a CNAME-et a Cloudflare vette fel), plusz `worksheep.pages.dev`. Az első push után a projekt egy ideig „disconnected from your Git account” volt, és az `e0aa308` nem épült meg; a GitHub-appnak volt hozzáférése a repóhoz, a következő push (`4e6e462`) már automatikusan épült.
- `wsSyncTopics` élesben az admin-belépéssel: 79 téma `approved`.
- Ellenőrizve `curl`-lel és böngészőben: `https://worksheep.mrandrewshub.com/` 200, `/w/ABC234` 200 (a kód az URL-ben marad), a tanári oldal belépve betölt, a témaválasztó a szint összes témáját mutatja. Lapot élesben nem készítettem (valódi kredit és Gemini-hívás) – ez András próbája.
- Kimaradt (F8): a hub `sso.js` (`APP_ORIGINS`/`APP_NAMES`/`APP_PATHS`) – addig belépés közvetlenül a Worksheep oldalán; `user-data.js`; Firestore TTL a `deleteAt`-en; `hub/js/pricing.js` címkék; hub-termék; landing; admin felület.

**Témaválasztó (András visszajelzése):** a gépelésre szűkülő 12 elemes lista helyett a szint és fajta összes témája kattintható listában látszik, ábécérendben, fölötte szűrőmező („Find a topic”) és a darabszám („34 topics for B1 grammar. Click one, or type to narrow the list.”); gépelésre a lista szűkül, a saját téma lehetősége változatlan.

## 2026-11-28 – Megosztás: szoba és házi (András döntése, SPEC 3. és 8.1, 10.)

**Miért:** a link eddig a kézi lezárásig élt, és újra is nyitható volt. András a hub többi appjának szobás logikáját kérte.

**Döntések (András):** szoba 24 óráig, vagy amíg a tanár be nem zárja; bezárt szoba nem nyílik újra, helyette új szoba új kóddal; házi külön „Homework” gombbal, a tanár adja meg a napok számát.

**Saját döntések (egy sorban visszafordíthatók; jóváhagyásra):** a házi 1–30 napig, alapból 7; a kód 5 karakter (Hubbaloo), csak a nyitott kiadások között egyedi; szoba nyitásakor a QR rögtön nagyban jelenik meg; címke nélkül a név „Room <kód>” / „Homework <kód>”; a bezárt kód dokumentuma megmarad („closed”), amíg egy új kiadás meg nem kapja, így a régi linken a diák a lezárt üzenetet és a saját pontját látja.

**Elkészült**

- `engines/editions.js`: `CODE_LENGTH` 5; `MODES`, `ROOM_HOURS` (24), `HOMEWORK_DAYS` (1–30, 7), `checkShare`, `closesAtFor`, `isOpen` (nyitott = `status: open` és `closesAt` előtt; `closesAt` nélkül zárt).
- `functions/editions.js`: `wsCreateEdition` `{ mode, days }`-t vesz, `openedAt`, `closesAt`, `mode`, `days` a kiadáson; a kódfoglalás átveszi a zárt vagy lejárt kiadás kódját. `wsUpdateEdition` csak bezár (újranyitás `bad-request`), a kód `closed` lesz. `wsOpenEdition`, `wsStartAttempt`, `wsSaveBlock` az `isOpen`-t nézi, így a lejárat ütemezett function nélkül működik.
- Tanári oldal: „Share with students” → „Open a room” és „Homework” (napok mezővel, „Give as homework”); a lista „Open now” és „Closed” részre bomlik, típus- és állapotjelvénnyel, „Open until …” / „Closed …” sorral; zárt kiadásnál nincs QR és kód. Eredménynézet: „Close the room / homework”, újranyitás nincs; zárt kiadásnál a lapra mutató tanács. Percenként újrarajzol, hogy a lejárat látszódjon.
- Diákoldal és főoldal: 5 karakteres kód; a lezárt üzenet új kódot kér a tanártól.

**Ellenőrzés**

- `npm test`: 76 zöld (új: szoba és házi, napkorlát, záróidő, `isOpen` minden időalakkal; 5 karakteres kód).
- Emulátorban mockkal (a korábbi F5-szkript bővítve), mind OK: a szoba 24 órával a nyitás után zár; a házi 3 nap után; 31 nap és ismeretlen mód `bad-request`; újranyitás `bad-request`, címke bezárás után is átírható; lejárt házinál (a `closesAt` visszaállítva) az indítás `closed`, a megnyitás „closed”; a korábbi F5-ellenőrzések is zöldek maradtak.
- Böngészőben: szoba nyitása → a QR nagyban; házi 3 napra; a lista két nyitott tétellel, záróidővel; a szoba bezárása az eredménynézetből → „The room is closed.”, a lapon a „Closed” részbe kerül.
- **Nem próbáltam:** a kód átvételét egy zárt kiadástól (a kód véletlen, emulátorban nem kényszeríthető; a tranzakció logikája rövid, de nem futott); telefonon.

## 2026-11-28 – F5 lezárva

- András élesben kipróbálta a szobát és a házit (tanárként és diákként, telefonon is), működik; az F5-öt lezárta. A valódi csoportos próba helyett a saját élesben tett próbája számít a STOP-kapunak (András döntése).
- Élesben: functions (`worksheep` codebase), a hub rules Worksheep-blokkja, árlista, 79 téma, Cloudflare Pages `worksheep.mrandrewshub.com`. Minden `main`-push élesíti a felületet (CLAUDE.md frissítve).
- Továbbvitt pontok az F8-ra: hub `sso.js`, `user-data.js`, Firestore TTL a `deleteAt`-en, `hub/js/pricing.js` címkék, hub-termék, landing, admin felület. Nyitva: a kód átvétele zárt kiadástól élesben még nem fordult elő (nem próbált ág).
- Következő: F6 Hibaelemzés és follow-up – csak András indítására.

## 2026-11-28 – F6: hibaelemzés és follow-up (jóváhagyásra vár)

Indítás előtt: `git fetch` + `git status -sb` – a `main` naprakész, a munkakönyvtár tiszta volt.

**Döntések Andrással (SPEC 8.4, 8.5, 10., 14/2, 14/3 frissítve)**

- 14/3: elemzés legalább 3 befejezett kitöltéstől; 14/2: új kitöltések után új elemzés újabb 1 kreditért, a régiek megmaradnak.
- Az elemzésbe diákonként az első kitöltés megy (mint a „Most missed”).
- Follow-up: a tanár bejelöli a mintákat (alapból mind) és összeállítja a blokkokat (3–6, az eredeti lap típusaival előtöltve).
- A follow-up lapon nincs blokkcsere és hibajelentés.

**Elkészült**

- `engines/analysis.js` (tiszta, a functions és a tanári oldal is használja): `mistakeData` (első kitöltések; a rossz válaszok tételenként és válaszonként csoportosítva, üres válasz nélkül, legfeljebb 250 csoport; a diákok `S1`, `S2` … jellel), `answerText` (match: a választott jobb oldal; error-hunt: „kijelölt szavak → javítás”), `itemContext` (szöveges típusnál a hiány mondata `[gap]`-pel), `mistakeLines`, `seedList`, `analysisSchema` (1–6 minta: név, a csoportok azonosítói, 1–3 példa, tipp, témamag-pontok), `checkAnalysis` (ismert azonosító, a példa a minta válaszai közül, egy válasz egy mintában, egyedi név, pont a témamagon belül), `buildAnalysis` (a diákszám, a becenevek, a példák és az érintett elemek a tárolt válaszokból), `mockAnalysis`, `withoutDevice`, `checkFollowUp`, `typesOf`, `followUpTitle`, `focusLines`.
- `functions/analysis.js`:
  - `wsAnalyze` `{ editionId }` → `{ analysisId }`: csak a tulajdonosnak; 3-nál kevesebb befejezett első kitöltésnél `too-few`, hibás válasz nélkül `no-mistakes`, mindkettő a kredit levonása előtt. Utána `worksheep/analysis` a `withCredits`-szel; a témamag (ha van, vagy ingyen elkészíthető) számozva megy a promptba; kötött séma, ellenőrzés, egy javító kör; hibánál visszaírás. Tárolás: `wsEditions/{id}/analysis/{auto-id}`, a kiadáson `analyses`, `lastAnalysisAt`; `wsStats.analyses`.
  - `wsFollowUp` `{ editionId, analysisId, patterns, blocks }` → `{ worksheetId }`: `worksheep/follow-up`; az eredeti lap szintje, fajtája, témája, kinézete; blokkonként a `generateBlock` a `follow-up.md` kéréssel (témamag, altéma, szövegforma, minták, `check()` + `points`, egy javító kör); az eredeti lap mondatai és az azonos típusú follow-up blokkok mondatai tiltólistán. Mentés: `origin: 'follow-up'`, a blokkok magukban (`{ block, from, model, promptVersion, usage }`), `source`. A készletbe semmi nem kerül; `wsStats.followUps`.
- `functions/generate.js`: a `generateBlock` a `req.request` / `req.focus` mezővel a follow-up kérést is kiszolgálja; `promptVersionOf(type, kind, request)`.
- `functions/editions.js`: `ownEdition`, `blocksOf` exportálva; a `wsDeleteAttempt` a sor törlésekor a becenevet és az eszközazonosítót a tárolt elemzésekből is kiveszi (a diákszám marad).
- Promptok: `system-analysis.md` v1, `analysis.md` v1, `follow-up.md` v1 (a README frissítve). A diák szövege `<answer>` címkében, a `<` és `>` kiszűrve.
- Tanári oldal: az eredménynézet alján „Mistake analysis”: leírás az árral; 3 befejezett kitöltés alatt letiltott gomb a mostani számmal; „Analyse the mistakes · 1 credit” (megerősítéssel); a minták kártyán (név, diákszám és becenevek, példák: mondat, a rossz válasz áthúzva, hány diák adta, a helyes válasz; tipp); több elemzésnél választó („Latest”, dátumok); új kitöltéseknél „Since this analysis: …” és „Analyse again”. „Make a follow-up worksheet”: a minták jelölőnégyzettel, a blokklista a konfigurátor elemével (`blockPicker`, közös a konfigurátorral), „Make the follow-up”, generálás alatt a kabala. A follow-up lap a listán „Follow-up” jelvényt kap; az előnézetben „Follow-up of <eredeti>. It practises: …”, nincs csere- és jelentésgomb. Fiókoldal: az elemzés és a follow-up ára. Új hibaszövegek (`too-few`, `no-mistakes`, `no-analysis`, `analysis-failed`).
- `npm run dev:seed`: a `worksheep/analysis` és `worksheep/follow-up` árlistasor is.

**Ellenőrzés**

- `npm test`: 85 teszt zöld (9 új az `engines/analysis.js`-re: válaszszöveg minden fajtára, első kitöltés, csoportosítás normalizálva, üres válasz kihagyva, becenév nem kerül a promptba, `</answer>` nem zárhatja le a címkét, 250-es plafon, séma csak a Gemini-kulcsszavakkal, minden ellenőrzési hiba, tárolt alak, sortörlés, follow-up kérés és cím; a prompttesztben az új fájlok és a follow-up helyőrzői).
- Emulátorban mockkal, szkripttel (scratchpadben, nem a repóban), 53 ellenőrzés, mind OK: 0 és 1 befejezett kitöltésnél `too-few` kredit nélkül; más tanár `no-edition`, diák `teacher-only`; az elemzés 1 kredit, 4 diák / 3 befejezett (az egyik diák második, hibátlan próbálkozása nem számít, a félbehagyott diák mentett blokkja igen); a minta diákjai és becenevei a válaszokból; a beinjektált `</answer>` nem kerül a tárolt adatba; rules: a tulajdonos olvassa az elemzést, más tanár és a diák nem; a második elemzés új dokumentum, a régi marad; hibás follow-up kérések (nincs minta, 2 blokk, ismeretlen elemzés, más tanár) kredit nélkül elutasítva; a follow-up 1 kredit, cím, szint, fajta, téma, kinézet az eredetié, 4 blokk a kért sorrendben, mind átmegy a `check()`-en, minden elemen `points`, `follow-up@1` a promptVersionben, az eredeti lap mondatai nem ismétlődnek, a két mcq blokk sem egymásét, a készletbe nem került semmi; a follow-up blokkja nem cserélhető (`no-swap`, kredit nélkül); a follow-up házinak kiadható, a diák a vault-másolattal kapja, a pontot a function a tárolt kulcsból számolja; kiadott follow-up nem törölhető; sortörlés után a becenév kikerül az elemzésből, a diákszám marad; a kreditnapló: worksheet, analysis ×2, follow-up.
- `WS_MOCK_MODEL=broken`-nel (újraindított emulátor): az elemzés kétszer próbálkozik, `generation-failed`, a kredit visszaíródik, elemzés nem tárolódik.
- Böngészőben (asztali és 375 px), a teszttanárral, 4 diákos szobán: elemzés kérése → 3 minta kártyán; follow-up űrlap: egy minta kivéve, error-hunt hozzáadva → az új lap előnézete 4 blokkal, csere- és jelentésgomb nélkül, a „Follow-up of …” sorral; a listán „Follow-up” jelvény; egy újabb diák után „Since this analysis: 1 new student, 1 more finished” és „Analyse again” → a választóban „Latest” és az előző dátuma. Telefonméretben nincs vízszintes görgetés. Az egyetlen konzolhiba egy korábbi emulátorfutás bejelentkezési tokenjének ellenőrzése (400), nem ehhez a változáshoz tartozik.
- Javítva közben: a follow-up után kiírt üzenetet a navigáció rögtön törölte (a konfigurátor „Make worksheet”-je is így működik), ezért kivettem; a lap fejléce mondja meg, hogy follow-up.
- `npm run build:web` lefut (`dist/engines/analysis.js`), `sync:hub --check` tiszta. A `functions/.env.local` a futásokra `true`, majd `broken`, utána vissza `false`; az emulátorokat leállítottam.
- **Nem próbáltam:** valódi modellel – sem az elemzés minőségét (jó mintákat nevez-e meg, használható-e a tipp, betartja-e, hogy egy válasz egy mintában legyen), sem a follow-up blokkokat (tényleg a hibákra épülnek-e). Ez a STOP-kapu: egy valódi kiadás elemzése és follow-upja élesben; ehhez a functions-deploy és az árlista két új sora kell (lent). A 3 kitöltés alatti letiltott gombot böngészőben nem néztem (a szkript a function elutasítását nézte).

**Saját döntések (egy sorban visszafordíthatók; jóváhagyásra)**

- A becenevek nem mennek a modellhez (S1, S2 …), és a modell nem ír diákszámot vagy példát: csoportazonosítókat ad, a többit a function számolja.
- Elemzésenként 1–6 minta, egy rossz válasz legfeljebb egy mintában; a gyenge, egyszeri hibát a modell kihagyhatja. A promptba legfeljebb 250 válaszcsoport kerül (a leggyakoribbak).
- Az elemzés dokumentumazonosítója automatikus (a SPEC `{n}`-je helyett), a sorrendet a `createdAt` adja.
- A sortörlés a becenevet az elemzésből is kiveszi, a diákszámot nem.
- Az elemzés a témamagot is megkapja (ha nincs, ingyen elkészül; ha az nem sikerül, nélküle fut), hogy a minta a vault pontjaira mutathasson (`points`; a follow-up promptja használja).
- A follow-up a kinézetet, a játékot és a vaultot is az eredeti lapról veszi; címe „Follow-up: <cím>”.
- A follow-up blokkjai nem ismétlik az eredeti lap mondatait; két azonos típusú blokk egymás után készül (egymás mondatait sem ismétlik), a különbözők párhuzamosan.

**Élesítéshez (András jóváhagyásával):** hub admin → Credits: `worksheep/analysis: 1`, `worksheep/follow-up: 1` (ár nélkül a function `no-price`-szal elutasít, kredit nem vonódik); utána `firebase deploy --only functions:worksheep` (2 új callable: `wsAnalyze`, `wsFollowUp`), és csak utána a `main`-push (a felület a functionökre épít). A hub rules-blokkja már engedi az `analysis` olvasását (F5). F8-ra: `hub/js/pricing.js` címkék a két új árhoz.

**STOP:** András átnézi egy valódi kiadás elemzését és follow-upját (SPEC 13, F6-kapu).

## 2026-11-28 – F6 élesítve (András jóváhagyásával)

- Hub admin → Credits: `worksheep/analysis: 1`, `worksheep/follow-up: 1` (a `settings/credits` dokumentumban ellenőrizve).
- `firebase deploy --only functions:worksheep`: 15 callable, ebből új a `wsAnalyze` és a `wsFollowUp` (europe-west1).
- `main`: `35edf9e`, a Cloudflare Pages felépítette; élesben a `teacher.js` és az `engines/analysis.js` az új változat, a `wsAnalyze` belépés nélkül `sign-in`-nel elutasít.
- Élesben elemzést és follow-upot nem kértem (valódi kredit és Gemini-hívás): ez András F6-próbája, egy valódi kiadáson.

## 2026-11-28 – F7: gamifikáció, vault és kinézetjelöltek (a kinézetválasztásra vár)

Indítás előtt: `git fetch` + `git status -sb` – a `main` naprakész, a munkakönyvtár tiszta volt. Az F6-hoz nem nyúltam.

**Döntések Andrással (SPEC 7.1, 7.2 frissítve)**

- Szintlépés: 10 XP helyes válaszonként, 5 birkás szint (Lamb, Woolly, Fluffy, Flock leader, Golden fleece) a lap legnagyobb XP-jének 0/15/35/60/85%-ánál.
- Trófeák (8 fajta): First correct answer, Flawless task (blokkonként), Finished sheet, Perfect sheet, 5 in a row, 10 in a row, Comeback, Curious mind (csak bekapcsolt vaultnál).
- Streak: ellenőrzéskor, elemsorrendben lép, rossz vagy üres válasz nullázza, a blokkok között megy tovább; a cél elérésekor felugrik a jutalom, utána a sávból újranyitható; újratöltés után a mentett blokkokból számolódik.
- Vault: a sávban gomb → teljes képernyős aloldal (Back és a telefon vissza-gombja); a lightbulb kis ablakban az elem 1–2 bejegyzését mutatja, alján „Open the … vault”.

**Elkészült**

- `engines/game.js` (tiszta, tesztelt): `play()` – a játékállapot az ellenőrzött blokkokból, ellenőrzési sorrendben (XP, streak, legjobb streak, trófeák); `news()` – mi új (cél, szintlépés, trófeák); `levelSteps`, `levelOf`, `levelInfo`, `trophyList`, `checkOrder` (a mentett blokkok sorrendje `savedAt` szerint). A böngésző saját pontot nem tárol: minden a pontozóból jön.
- Megjelenítő (`public/js/sheet/`): `play.js` – sáv a lapfejléc alatt (streak a céllal és „Your reward” gombbal, szint XP-sávval, „Trophies n / m”, vault-gomb), toastok a kabalával (egy ellenőrzés trófeái egy toastban), jutalomablak (szöveg, `https` link új lapon `noopener noreferrer`-rel, vagy a tanár képe), trófeaszoba; `vault.js` – vault-aloldal (`history.pushState`, így a telefon vissza-gombja zár), lightbulb soronként, a szöveges típusoknál (text-gap, chips) a szöveg alatt számozott lightbulb-sor; `mascot.js` – a kabala inline SVG-ként, hogy a kinézet `--sheep-*` színei érjék; `dom.js` – új Tabler-ikonok, `rich()` (a témamag `**félkövér**`-je `<strong>`-ként, HTML nélkül), `dialog()` (`<dialog>`, Esc vagy kattintás kívül zárja). A `renderSheet` új opciói: `order`, `game`, `vault`, `help`, `onHelp`. Kikapcsolt játéknál és vaultnál a lap ugyanaz, mint eddig.
- Diákoldal: a `wsOpenEdition` most a lap játékbeállítását is adja (`game`, élőben a lapról), a vault-másolatot csak bekapcsolt vaultnál; a kitöltés blokkjai `savedAt`-et kapnak (a játék sorrendjéhez). A „Curious mind” (lightbulb vagy vault megnyitva) kitöltésenként a böngésző `localStorage`-ében (a pontot nem érinti).
- Tanári előnézet: ugyanaz a játék és vault, mint a diáknál; a vault a témamagból (`vaultOf`), ahogy a kiadás másolja.
- Képes jutalom: a konfigurátorban és a „Change”-nél „An image” (kép + opcionális felirat). `public/js/reward-image.js`: a kép a böngészőben WebP lesz (legfeljebb 1200 px, 0.85 → 0.7 → 0.55 minőség, legfeljebb 2 MB; WebP-kódoló nélküli böngészőnél érthető hibaüzenet), feltöltés a `ws/rewards/{uid}/{worksheetId}.webp`-re. Új lapnál a feltöltés a `wsCreateWorksheet` után jön, utána `wsUpdateWorksheet`. `functions/worksheets.js` `withRewardImage`: a function ellenőrzi a fájlt (WebP, ≤ 2 MB), és a tokenes letöltési linket a lapra írja (`reward.image`); a böngésző által küldött linket a `checkLook` eldobja; másik jutalomra váltásnál és lap törlésénél a fájl törlődik. `engines/worksheet.js`: `REWARD_KINDS` + `image`, `rewardPath`, `REWARD_IMAGE_MAX`.
- `storage.rules` (csak az emulátor másolata): Worksheep-blokk – írni csak a lap tulajdonosa (nem anonim, a `wsWorksheets/{id}.owner` egyezik), csak `image/webp`, ≤ 2 MB, `<id>.webp` néven; olvasni csak a tulajdonos (a diák a tokenes linket kapja).
- Kinézetjelöltek: `public/css/skins/notebook.css` (kockás füzet, kék tinta, sárga kiemelés; Kalam + Nunito), `comic.css` (vastag kontúr, raszterpontok, kemény árnyék; Bangers + Comic Neue), `meadow.css` (ég, felhők, domb, pasztell; Fredoka + Nunito), `night.css` (sötét, nagy kontraszt; a hub betűi), `arcade.css` (pixelrács, neon, szögletes; Pixelify Sans + Space Grotesk). Csak `--sk-*` és `--sheep-*` változók és háttér; a `sheet.css` új, alapértékes változói: `--sk-bg-image`, `--sk-bg-size`, `--sk-bg-attach`, `--sk-border-width`, `--sk-active-ink`, `--sk-accent`, `--sk-accent-ink`, `--sk-display-spacing`. A diákoldalon a kinézet háttere az egész oldalra kerül (`body:has(...)`), a tanári előnézetben csak a lap dobozára.
- `/dev/skins.html` + `public/dev/demo-sheets.js`: választó a 6 kinézetre (Hub + 5 jelölt), grammar és vocab mintalap (a `samples/`-ből, `points`-szal és vaulttal), bekapcsolt streak, szint, trófeák és vault.

**Ellenőrzés**

- `npm test`: 92 teszt zöld (új: `tests/game.test.mjs` – szintek és küszöbök, streak blokkok között, minden trófea, `news()` egyszer jelez, ellenőrzési sorrend; `tests/skins.test.mjs` – minden kinézet ugyanazokat a változókat állítja, és mind a 6 átmegy a WCAG AA-n: 17 szöveg/háttér pár 4.5:1, 5 ikon/vonal/fókusz pár 3:1; `worksheet.test.mjs` – képes jutalom, a böngésző linkje eldobva).
- Emulátorban mockkal, szkripttel (scratchpadben, nem a repóban), 26 ellenőrzés, mind OK: új lap képes jutalommal `image: null`, a kliens linkje eldobva; storage: más tanár nem tölthet fel A lapjára (a saját mappájába sem A lapjának azonosítójával), anonim nem, PNG nem, 2 MB fölött nem, nem létező lapra nem, rossz fájlnévvel nem, a tulajdonos igen; más tanár és a diák közvetlenül nem olvassa; `wsUpdateWorksheet` után tokenes link a lapon, a link kiszolgálja a képet; a diák a `wsOpenEdition`-ben megkapja a játékot, a képlinket és a vaultot; a mentett blokkon `savedAt`; vault és streak kikapcsolása után a diák nem kap vaultot és jutalmat, a kép törlődik; a lap törlésekor a kép is.
- Első futáskor az admin SDK `getDownloadURL`-je az emulátorban a storage-szabályba futott (403; élesben az admin nem kapná); helyette a link a fájl letöltési tokenjéből készül (ha nincs, a function ad egyet) – ez az emulátorban és élesben is ugyanígy működik.
- Böngészőben: `/dev/skins.html` telefonméretben (375 px) mind a 6 kinézettel, egy blokk ellenőrzése után: streak, szintlépés, trófeatoast, jutalomablak, lightbulb-ablak → „Open the grammar vault” → a bejegyzés kiemelve; a vissza-gomb (`history.back`) zárja az aloldalt; vocab vault szókártyákkal; text-gap a lightbulb-sorral; nincs vízszintes görgetés, konzolhiba nincs. Tanárként (emulátor): lap streak + szint + trófeák + vault + képes jutalommal (1600×900 PNG → 10 KB WebP a böngészőben, feltöltve, link a lapon); az előnézetben a sáv és 26 lightbulb; szoba nyitása; diákként telefonméretben: 8/8 helyes mcq → a jutalomablak a tanár képével, „Level up: Woolly”, 3 trófea egy toastban; lightbulb, majd újratöltés: a streak (8), a szint, a 4 trófea és a „Your reward” gomb visszajön, toast nélkül. Az egyetlen konzolhiba egy korábbi emulátorfutás tokenfrissítése (400), nem ehhez tartozik.
- `npm run build:web` lefut, `sync:hub --check` tiszta. A `functions/.env.local` a futásra `true`, utána vissza `false`; az emulátort leállítottam.
- **Nem próbáltam:** valódi telefonon és élesben (a képfeltöltés élesben a hub `storage.rules`-ának új blokkja nélkül nem működik, lent); Safari WebP-kódolását (régebbi Safari PNG-t adna, ilyenkor hibaüzenet jön, nem töltünk fel); képernyőolvasóval; a „Comeback”, „10 in a row” és „Perfect sheet” trófeát csak a tesztekben és a mintalapon, diákként egy teljes lapon végig nem.

**Saját döntések (egy sorban visszafordíthatók; jóváhagyásra)**

- A sáv nem tapad a képernyő tetejére (a text-gap szóbankja tapad; a kettő takarná egymást); a menet közbeni visszajelzést a toastok adják.
- Egy ellenőrzés több trófeája egy toastban („3 new trophies: …”), legfeljebb 3 toast egyszerre, 4,2 s-ig.
- A szöveges típusoknál (text-gap, chips) a lightbulbok nem a hiány mellett, hanem a szöveg alatt egy számozott sorban vannak (a szöveg így olvasható marad).
- Lightbulb és vault kitöltés közben is nyitható (segítség, nem pontlevonás), ellenőrzés után is.
- A vault-másolat csak akkor látszik a diáknak, ha a lapon most is be van kapcsolva (a kinézet kiadás után is átállítható, SPEC 7).
- A képes jutalom fájlja a lap törlésekor és másik jutalomra váltáskor törlődik; a follow-up lap az eredeti lap képlinkjét örökli (ha az eredetin később törlődik a kép, a follow-upon is eltűnik).
- A kép legfeljebb 1200 px (a hosszabb oldal); WebP-kódoló nélkül nincs JPEG-tartalék (a spec WebP-t mond).
- A kinézetek betűit a Google Fontsról töltik (`@import` a kinézetfájl elején), mint a hub; új függőség nincs.

**Hub-teendők (András jóváhagyásával, a hub repóban, innen nem telepíthető):** a hub `storage.rules`-ába a Worksheep-blokk (`// ---- Worksheep` … `// ---- end Worksheep`, a mostani emulátormásolat szerint), és `firebase deploy --only storage` a hubról; `firebase deploy --only functions:worksheep` (változott: `wsOpenEdition`, `wsUpdateWorksheet`, `wsDeleteWorksheet`, `wsCreateWorksheet`) – csak utána a `main`-push. A hub `user-data.js`-ébe a `ws/rewards/<uid>/` mappa (SPEC 10.) az F8-ban.

**STOP (SPEC 13, F7-kapu):** András a `/dev/skins.html`-en kiválasztja a 4 alternatív kinézetet az 5 jelöltből (helyben: `npm run serve`, majd `http://localhost:5177/dev/skins.html`). Utána: a választott 4 a `SKINS`-be és a `student.html` / `teacher.html` linkjei közé, a kimaradó fájl törlése, SPEC 11.2 táblázata; ha egy jelölt színén vagy betűjén változtatni kell, azt is akkor.

## 2026-11-28 – F7: mind az 5 kinézet marad; a bemutató lightbulbjai javítva (András visszajelzése)

- **Kinézetek (András döntése):** mind az 5 jelölt megmarad, így 6 kinézet van (hub + notebook, comic, meadow, night, arcade). `SKINS` bővítve, a `student.html` és a `teacher.html` mind a 6 fájlt betölti, a konfigurátorból kikerült a „More looks are on the way.”. SPEC 1., 3., 11.2, 13., 14/11–12 és CLAUDE.md frissítve. Új teszt: minden választható kinézetnek van fájlja, és mindkét oldal linkeli.
- **Félrevezető segítség (András):** a bemutatólap 2. feladatánál (present perfect a megoldás) a lightbulb a past simple szabályát hozta. Az ok a bemutató adata volt, nem a megjelenítő: a `public/dev/demo-sheets.js`-ben az elemek `points`-át körbeforgó sorszámmal töltöttem ki (1, 2, 3 … 5, 1, 2 …), nem tartalom szerint. Most minden elem kézzel, a tényleges szabályhoz van kötve (például „since 2019” → For and since, „Mia has worked … for six years” → For and since + Has or have), a vocab-vault 16 szóra bővült, és ahol egy elemhez nincs bejegyzés (vegetables, plates, course…), ott nincs lightbulb. Böngészőben ellenőrizve négy elemen és a vocab text-gap lightbulb-során.
- **Ami ebből a valódi lapokra tanulság:** élesben a `points`-ot a modell adja a blokk generálásakor (`block.md` v4), és a `checkPoints` csak azt nézi, hogy létező bejegyzésre mutat-e, azt nem, hogy jóra. Valódi modellel ezt még senki nem nézte meg (F4 óta nyitott pont). A rossz segítség rosszabb a semminél, ezért ezt a kiadás előtt meg kell nézni: `npm run generate:review` valódi modellel, a review-ba a hivatkozott bejegyzés címe is kerüljön elemenként. András döntése, hogy fussen-e (valódi Gemini-hívás, kb. 20 blokk).
- `npm test`: 93 zöld.

## 2026-11-28 – F7: a lightbulb-hivatkozások valódi modellel (András kérésére)

- `generate:review` bővítve: a lap fölött a témamag (a vault: pontok vagy szavak), elemenként „— help: [3. For and since]”, vagyis amit a lightbulb megnyit (`scripts/lib/block-md.mjs` `blockLines(b, heading, entries)`; a `samples:review` kimenete nem változott); új `--only 1,3` kapcsoló egy-egy lap újrafuttatásához.
- **1. futás** (`docs/generated-review-f7.md`, a megszokott 4 lap, 20 blokk, `block@4`, valódi `gemini-3.8-flash`): mind a 20 blokk elsőre átment. Kézzel átnézve kb. 150 elem hivatkozását:
  - B1 vocab, B2 grammar (passive), C1 vocab: mind helyes, egyik sem félrevezető.
  - A2 grammar (past simple): minden **első** hivatkozás helyes, de négy **második** félrevezető volt: „Why ___ you absent?” → were, mellé „Questions: did + base form”; „there ___ any water” → wasn't / weren't, mellé „Negative sentences: didn't + base form” (kétszer); „Yes, he ___.” → was, mellé a did-es rövid válasz szabálya. Pont az, amit András a bemutatón látott: a segítség rossz alak felé visz.
- **Javítás:** `block.md` v5 és `follow-up.md` v2 – az első hivatkozás az, ami a helyes választ magyarázza; második csak akkor, ha az is a helyes választ magyarázza (például a mondat időhatározója); soha nem olyan alakról, ami nem a válasz (példákkal: did-es kérdés was/were válasznál, didn't wasn't válasznál); „a bejegyzések a helyes válasz felé vigyenek, soha ne el tőle”.
- **2. futás** csak az A2 grammar lapra (`docs/generated-review-f7-a2.md`, `--only 1`, ugyanazzal a témamaggal): 5 blokk, 40 elem; félrevezető második hivatkozás nincs (a was/were-es kérdések, tagadások és rövid válaszok mind csak az „was and were” pontot kapják, a mellé tett második mindenhol a mondat időhatározója). Egy blokk a javító körben ment át (6 próbálkozás 5 blokkra).
- **Költség:** az 1. futás blokkonként átlag $0.033 (2027-től $0.066), az F2-es $0.019 helyett: a gondolkodás 4,2 ezerről 7,7 ezer tokenre nőtt (a témamag és a kötelező `points` miatt). A 2. futás $0.028 blokkonként. A két futás összesen kb. $0.80 volt.
- Nem változott a megjelenítő: a lightbulb mindkét hivatkozást mutatja. Ha András szerint a második hivatkozás még így is zavaró, egy sorban átállítható, hogy csak az elsőt mutassa.
- Az emulátort leállítottam, a `functions/.env.local` végig `false` maradt (valódi modell). `npm test`: 93 zöld.

## 2026-11-28 – F7 élesítve (András jóváhagyásával), a képes jutalom nélkül

- `firebase deploy --only functions:worksheep`: mind a 15 callable frissítve (europe-west1), utána push a `main`-re (a Cloudflare Pages élesíti a felületet).
- **Még nem él:** a hub `storage.rules`-ának Worksheep-blokkja nincs telepítve, ezért élesben a képes jutalom feltöltése elutasítódik (a tanár hibaüzenetet kap, a lap elkészül). Ehhez a hub repójában kell a blokk és `firebase deploy --only storage` a hubról – András külön döntése.
- **Pótolva (András jóváhagyásával):** a hub `storage.rules`-ába a Worksheep-blokk (hub `34db0eb`, a `main`-en, pusholva; szó szerint az itteni emulátormásolat, amelyen a 26 ellenőrzés futott, a fájl többi része azonos volt), `firebase deploy --only storage` a hubról: „released rules”. Élesben egy belépés nélküli feltöltés a `ws/rewards/`-be 403. Valódi tanárfiókkal élesben képet nem töltöttem fel – ez András próbája.
- András döntése: a képfeltöltés marad (egy sima képlink a diák IP-címét idegen szervernek adná, és sok link nem képfájl).

## 2026-11-28 – F7: elemenkénti ellenőrzés streaknél, a sáv elrendezése (András visszajelzése)

**Miért:** a blokkonkénti ellenőrzésnél a streak azon múlik, hol van a rossz válasz a blokkban, és a diák nem javíthat; András elemenkénti ellenőrzést kért pipa gombbal, a második rossz próba után szem ikonnal a megoldáshoz.

**Döntések Andrással (SPEC 7.1):** csak bekapcsolt streaknél; a tanár pontja, a „Most missed” és a hibaelemzés az első próbát kapja; a rossz próba nullázza a streaket, a javítás nem lépteti, 5 XP-t ér és Comeback trófeát ad, a felfedett válasz semmit; a szöveges típusoknál a pipa a kitöltött hiány mellett.

**Elkészült**

- `engines/game.js`: a `play()` elemenkénti eseményeket is fogad (`{ type: 'try', block, correct, retry }`, `{ type: 'done', block, items }`), a blokkonkénti `{ index, items }` alak változatlan; `XP_PER_FIX = 5`. Új teszt.
- Megjelenítő: mind a 7 típus `item(id)` vezérlőt kapott (`filled`, `value`, `wrong`, `clear`, `close`); a `ctx.onChange` az elem azonosítóját is adja. `index.js` `itemChecks`: bekapcsolt streaknél nincs „Check answers”; elemenként „Check” (a soros típusoknál az elem alatt, a text-gap és a chips hiánya mellett, csak kitöltve); rossz próbánál kereszt, a megoldás nélkül, a gomb a válasz módosításáig tiltva; a 2. rossz próba után „Show the answer” (szem), ami lezárja az elemet a megoldással. Ha minden elem lezárult, a blokk az első próbák válaszaival mentődik (a function ezt pontozza, változatlanul), a blokk alján „x / y points on the first try”. Text-gap: a helyesen kitöltött hiány szava végleg foglalt; felfedéskor a diák rossz szava visszakerül a szóbankba (egy másik hiánynak kellhet), a hiányban a megoldás látszik.
- Diákoldal: a kitöltés játékeseményei `localStorage`-ben (`ws-log:<kiadás>:<kitöltés>`), így újratöltés után ugyanaz az XP és streak; csak a mentett blokkok eseményei számítanak, a félbehagyott blokk elölről indul. A pontot nem érinti.
- A sáv elcsúszása (András képernyőképe, asztali szélesség): a streak és a szint egy sorba, a Trophies és a vault gombja alá került (`flex-basis` 290 / 140 px), a címke nem tördelődik.

**Ellenőrzés**

- `npm test`: 94 zöld. `npm run build:web` lefut. A functions nem változott.
- Böngészőben (`/dev/skins.html`, 375 px): mcq – 4 jó (streak 4), rossz próba (kereszt, kulcs nélkül, „Check” tiltva, módosításra újra él), 2. rossz próba után szem → „Answer: did”; rontás után javítás (+5 XP, streak 0, Comeback); a blokk végén „6 / 8 points on the first try”, a mentett válasz az első próba. Text-gap: pipa csak kitöltött hiány mellett, helyes hiány zárva és a szava foglalt, felfedés után a rossz szó újra választható és egy másik hiányban jó. Chips: rontás és javítás. Word-form: rossz, majd nagybetűvel és szóközzel helyes. Match: helyes. A sáv asztali szélességen két sorban.
- **Nem próbáltam:** error-huntot elemenként böngészőben (a bemutatón nincs ilyen blokk; a vezérlője a blokkonkénti zárás mintája); emulátorban a diák mentését elemenkénti módban (a function változatlan, a küldött válasz alakja ugyanaz); valódi telefonon.

- Javítás (András képernyőképe, tanári előnézet vault nélkül): a „Trophies” gomb kilógott a sávból. A sáv most rács: a streak és a szint egymás mellett, a gombok alatta két oszlopban; páratlan utolsó elem a teljes sort kapja; 560 px alatt a streak és a szint külön sorban. Böngészőben ellenőrizve 375, 560 és 721 px szélesen, vaulttal és nélküle: semmi nem lóg ki.

**Saját döntések (egy sorban visszafordíthatók; jóváhagyásra):** a „Check” gomb a módosításig tiltva marad egy rossz próba után (ne lehessen ugyanazt kétszer beküldeni); a felfedés után is marad a kereszt; a félbehagyott blokk újratöltéskor elölről indul (a próbák nem mentődnek a szerverre).

## 2026-11-28 – F7 lezárva

- András élesben kipróbálta (streak elemenkénti ellenőrzéssel, kinézetek, képes jutalom, lightbulb és vault), rendben találta; az F7 lezárva.
- Élesben: functions (`worksheep` codebase), a felület (`main`), a hub `storage.rules` Worksheep-blokkja.
- Továbbvitt pontok: az error-hunt elemenkénti ellenőrzése csak kódszinten próbált (a bemutatón nincs ilyen blokk); a blokkonkénti generálás költsége a témamag és a `points` óta kb. $0.03 (2027-től $0.06); F8: a hub `user-data.js`-ébe a `ws/rewards/<uid>/` mappa.
- Következő: F8 Publikálás – csak András indítására.

## 2026-11-29 – F8: admin, Hub pass, landing, hub-oldal (az élesítés jóváhagyására vár)

Indítás előtt (2026-11-28 és 29): `git fetch` + `git status -sb` – mindkét repó naprakész.

**Döntések Andrással (SPEC 9, 12, 14/11, 14/14 frissítve)**

- 14/11: a hibaelemzés és a follow-up csak Hub pass-szal kérhető (továbbra is kreditért); minden más mindenkinek.
- Az admin a tanári oldal `#/admin` nézete (Potluck-minta), a menüpont csak adminnak látszik.
- Témaösszevonás: átirányítás (`merged`, `mergedInto`, a nevek a cél alternatív nevei közé); új lap a célt kapja, a meglévő lapok változatlanok.
- Visszaengedett verzió: a számláló 0, a jelentések `dismissed`.
- A landing szövegét Claude írja, András átnézi.
- A hub-oldali módosítások elkészülnek, commit és deploy csak jóváhagyással.

**Elkészült**

- Hub pass: `hubPass()` (`functions/common.js`, a hub `entitlements.js` másolatával), a `wsAnalyze` és a `wsFollowUp` `hub-pass`-szal utasít el, kredit nélkül. Eredménynézet Hub pass nélkül: a gomb helyett egy sor és link a hub árlistájára; a korábbi elemzések olvashatók maradnak. A `dev:seed` teszttanára Hub pass-t kap és admin lesz (megerősített e-mail).
- `engines/admin.js` (tiszta, tesztelt): `checkSample`, `samplesFromJson`, `checkTopicEdit` (név, alternatív nevek ismétlés nélkül, szintek, ütközés más témával), `mergedAliases`, `overviewOf` (30 nap, pool-arány), `groupReports`.
- `functions/admin.js`: `wsAdminOverview` (30 nap `wsStats`, kulcsok aktív verziószámmal, számlálók), `wsAdminSamples` (list, import a beépített 14 mintából egyszer, save a `checkSample` után, toggle, promote egy készletverzióból), `wsAdminTopics` (list, save – `adminEdited`, a katalógus-szinkron nem írja felül –, approve, merge, ban), `wsAdminReports` (list nyitott jelentésekkel és a blokkal, ban, release a 10-es plafonnal). `functions/samples.js`: a generálás a `wsSamples` aktív mintáiból dolgozik (5 perc gyorsítótár), üresen a beépítettekből. `usableTopic` követi az összevonást (blokkcsere a régi témán marad, hogy a blokkok és a vault egy témamagból jöjjenek). `wsReport`: elutasított jelentés után az újabb jelentés újra számít.
- `public/js/admin.js` + bekötés: Overview (számok, 30 napos táblázat, kulcsok → verziók → Preview / „Make it a sample”), Samples (import, JSON beillesztése ellenőrzéssel, szerkesztés, ki-be kapcsolás, Preview a megjelenítővel), Topics (szűrő állapot szerint, szerkesztés, jóváhagyás, összevonás, tiltás, katalógus-szinkron), Reports (Preview, tiltás, visszaengedés).
- Landing (`public/index.html`, `css/landing.css`): hero, diákkód-mező, élő mintafeladat (a megjelenítő streakkel és vaulttal), hogyan működik, 7 feladattípus, játék és kinézetek, árak (Hub pass), kérdések, záró gomb; OG-címkék, `#sso=` továbbítás a tanári oldalra. Meta Pixel a hub mintájára (`js/pixel.js`, `PIXEL_ID = null`, mint a hubnál: nincs sáv, nincs követés). `scripts/build-og.mjs` (`npm run build:og`): a helyi Edge/Chrome fej nélkül rajzolja az `og-image.png`-t (1200×630, `/dev/og.html`) és az `apple-touch-icon.png`-t (180×180) – új függőség nélkül. `_headers`: noindex a `/teacher*`, `/student*`, `/w/*` oldalakon; `robots.txt`, `sitemap.xml`.
- Hub repó (nincs commitolva): `shared/sso.js`, `functions/user-data.js`, `hub/js/pricing.js`, `hub/pricing.html`, `hub/js/account.js`, `hub/admin/js/users.js`, `hub/privacy.html`, `firestore.indexes.json` (TTL), `docs/spec-v1.md`, tesztek. A Worksheep `public/js/hub/sso.js` másolata frissítve (`npm run sync:hub`).
- `docs/release.md`: az élesítés lépéslistája (hub, functions, felület, app-admin, hub-termék, végigteszt, utána).

**Ellenőrzés**

- `npm test`: 100 zöld (6 új: `tests/admin.test.mjs`). A hub tesztjei: 125 zöld (új: Worksheep-törlés a feltételes kódtörléssel, Storage-mappák; SSO-utak).
- Emulátorban mockkal, szkripttel (scratchpadben), tiszta emulátoron 32 ellenőrzés, mind OK: Hub pass nélkül elemzés és follow-up `hub-pass`, kredit nem fogy, Hub pass-szal a kapu átenged; nem-admin `admin-only`; minták: üres, import 14, másodszor 0, hibás minta okokkal elutasítva, szerkesztés, kikapcsolás, generálás a `wsSamples`-ból, készletverzió mintává; áttekintő számai; témák: saját téma, jóváhagyás (`owner` → `createdBy`), ütköző alternatív név elutasítva, katalógustéma szerkesztése és a szinkron megtartja, összevonás (a név a cél alternatív neve), fajták közti összevonás elutasítva, új lap az összevont témán a célt kapja, a név újra beírva a célra illeszt, tiltás; jelentések: 3 tanár → `flagged`, az admin listája a megjegyzésekkel és a blokkal, visszaengedés (aktív, 0, `activeCount` vissza), a jelentés nem nyitott többé, ugyanaz a tanár újra jelentve 1-nek számít, tiltás (`activeCount` le), hiányzó verzió `no-version`.
- Első futáskor a `wsStats` csökkenő azonosító szerinti lekérdezése elbukott („descending key scans” – a Firestore nem tud ilyet); helyette az utolsó 30 nap azonosító szerint, növekvőben.
- Böngészőben: `#/admin` a teszttanárral – Admin menüpont, áttekintő, kulcs → verzió → Preview, minták listája és Preview (egy hibás beillesztés okokkal elutasítva), témák szűrővel, jelentések; vízszintes görgetés nincs. Javítva közben: a Preview tartója ugyanazt az attribútumot kapta, mint a gomb, ezért nem rajzolódott ki. Landing asztalon és 375 px-en: a mintafeladat kirajzolódik elemenkénti ellenőrzéssel, nincs vízszintes görgetés, konzolhiba nincs. Az OG-kép és az ikon képként átnézve.
- `npm run build:web` lefut. A `functions/.env.local` a futásra `true`, utána vissza `false`; az emulátort leállítottam.
- **Nem próbáltam:** a Hub pass nélküli eredménynézetet böngészőben (a function elutasítását a szkript nézte); élesben semmit (nincs deploy); a hub oldalait böngészőben (csak a tesztek); a landing szövegét András még nem látta.

**Saját döntések (egy sorban visszafordíthatók; jóváhagyásra)**

- A minták gyorsítótára 5 perc (egy másik functions-példány ennyi idő után látja az admin változtatását).
- A katalógus-szinkron nem nyúl az adminban szerkesztett, összevont vagy tiltott témához.
- Visszaengedéskor a 10-es plafonnál a készlet szabálya szerint egy másik verzió nyugdíjba megy.
- A hub fióktörlése a `wsCodes` kódot csak akkor törli, ha még a törölt tanár kiadására mutat; a saját témák tulajdonos nélkül maradnak, a jelentések `reporter: 'deleted'`.
- A landing árszövege a Potluckéval azonos („€9 a month with 100 credits”) és „welcome credits”.
- A hub `account.js` „One account for all…” szövegében és az `APP_NAMES`-ben a Potluck és a WordNerd is hiányzik; csak a Worksheep-et vettem fel az `APP_NAMES`-be, a szöveghez nem nyúltam (hub-ügy).

**STOP (SPEC 13, F8-kapu):** András átnézi a landing szövegét (`npm run serve`, `http://localhost:5177/`) és az admin nézetet, jóváhagyja a hub-oldali módosításokat, utána a `docs/release.md` lépései (A–F) az ő jóváhagyásával.

## 2026-11-29 – F8 élesítés (András jóváhagyásával), a D–F lépés hátra

- A (hub): `440767d` a hub `main`-en, pusholva; `firebase deploy --only firestore:indexes` (TTL: `attempts.deleteAt`, `wsLimits.deleteAt`) és `firebase deploy --only functions:hub` (sso, user-data) – mindkettő „Deploy complete”. A hub felülete a pushsal élesedett: a `mrandrewshub.com/js/pricing.js` már a Worksheep-címkékkel jön.
- B: `firebase deploy --only functions:worksheep` – 19 callable, új: `wsAdminOverview`, `wsAdminSamples`, `wsAdminTopics`, `wsAdminReports`.
- C: `30cc6d5` a `main`-en, a Cloudflare Pages felépítette: a landing él („check themselves”), az `og-image.png` 200 `image/png`, a `/teacher` `X-Robots-Tag: noindex`.
- **Hátra (András böngészőjében, admin-fiókkal):** D – az élő adminban „Import the built-in samples”; E – hub admin → Products: a `worksheep` termék (`type: app`, a `docs/release.md` E pontja szerint); F – végigteszt mobilon és asztalon; utána a TTL „Serving” állapota a Firebase consoleban. A Claude in Chrome nem volt elérhető, ezért ezeket nem én csináltam.

## 2026-11-29 – F8: hub-termék anyagai

- A hub-termékhez: borító az OG-kép, öt galériakép (`docs/gallery/`, `npm run build:gallery`: `scripts/build-gallery.mjs` a helyi Edge-dzsel a `/dev/skins.html?clean=1` és az új `/dev/gallery.html` két telefonos nézetéből), leírás és mezők: `docs/product.md`. András feltöltötte őket a hub adminjában (2026-11-29).

## 2026-11-29 – F8 lezárva

- András élesben végigtesztelte (a `docs/release.md` F pontja: belépés a hubról, lap, kiadás, kitöltés telefonon, eredmények, Hub pass nélkül és vele elemzés és follow-up, fiókadat-export, OG-kép), és rendben találta; az F8 lezárva.
- Élesben: hub (`440767d`: sso, user-data, árlista, adatvédelem, TTL), functions (`worksheep`, 19 callable), a felület (`main`), a minták a `wsSamples`-ban, a `worksheep` termék a hubban.
- Továbbvitt pontok: a TTL „Serving” állapota a Firebase consoleban; a `PIXEL_ID`, amikor a hubnak lesz; a hub `account.js` szövegéből és az `APP_NAMES`-ből hiányzó Potluck és WordNerd (hub-ügy).

## 2026-11-29 – F6 lezárva

- Az F8 élesben végzett tesztjében András kipróbálta a hibaelemzést és a follow-upot Hub pass-szal, a valódi modellel, és rendben találta; az F6 lezárva. Ezzel minden fázis (F0–F8) lezárva.
- A TTL a Firebase consoleban: az `attempts.deleteAt` és a `wsLimits.deleteAt` „Serving” (András ellenőrizte, 2026-11-29). Az F8 utáni teendőkből csak a `PIXEL_ID` maradt.

## 2026-11-30 – F9 tervezés: feladatlap saját anyagból (spec)

**András döntései:** a tanár képernyőképet, fotót vagy PDF-et tölt fel egy tankönyvoldalról, és abból kér lapot. Csak új mondatok (a könyv mondatai, szövegei nem kerülnek a lapra); a feltöltött fájlt nem tároljuk; ára 2 kredit (`worksheep/source`); csak Hub pass-szal.

**Saját javaslatok a specben (egy sorban visszafordíthatók):** legfeljebb 3 kép vagy 1 PDF 4 oldallal, 8 MB; a beolvasás (`wsReadSource`) ingyenes, óránként 10-es korláttal, a kredit a generálásnál vonódik; a jóváhagyott témamag 24 órás `wsSources` piszkozatban él (az anyag mondatai csak ujjlenyomatként, a másolásszűréshez); a blokkcsere ára: mint a 3.2, laponként 2 ingyen, utána cserénként 1 kredit (14/15, András döntése 2026-11-30).

**Kipróbálva:** a `gemini-3.8-flash` az Interactions API-n képet (`type: image`) és PDF-et (`type: document`) is elfogad. Egy kitalált „used to” Grammar Bank-oldallal PNG-ként és PDF-ként is helyesen ismerte fel (grammar, B1, a három szabálypont), és új mondatokat írt; bemenet kb. 1100 token (kép) és 540 token (egyoldalas PDF), válaszidő kb. 30 mp. Valódi tankönyvoldallal, fotóval és vocab-anyaggal még nem próbáltam.

SPEC: 3. (3. lépés), új 5.5, 9. (árlista), 10. (`origin: source`, `seed`, `wsSources`), 13. (F9), 14/15.

## 2026-11-30 – F9: feladatlap saját anyagból (megvalósítás, emulátorban kipróbálva)

Indítás: `git fetch` + `git status -sb` – naprakész volt; a commitolatlan F9-specet András kérésére külön commitban élesítettem (`3d3f0c7`, csak doksi).

**Mi készült:**
- `functions/llm.js`: a `generateJson()` `files`-t is fogad (`[{ mime, data }]`); képnél `type: image`, PDF-nél `type: document` elem megy a szöveg elé. A mock marad az emulátor alapja.
- `engines/source.js` (tiszta, böngésző és functions): feltöltési korlátok és `checkFiles()` (1–3 kép PNG/JPEG/WebP vagy 1 PDF ≤ 4 oldal, ≤ 8 MB; PDF-oldalszám a `/Type /Page` objektumokból vagy a lapfa `/Count`-jából), a beolvasás sémája (`readSchema`: egy alak mindkét fajtára, a modell a fajtájának mezőit tölti) és ellenőrzése (`checkReadAnswer`: 5.4-es témamag-szabályok + a témamag példamondatai nem lehetnek az anyag mondatai), a szerkesztett témamag ellenőrzése (`checkSourceSeed`, `checkSourceRequest`), és a másolásszűrés: `sentenceKey` (kisbetű, írásjel, gap, zárójeles súgó, sorszám nélkül; 4 szónál rövidebb mondat nem számít) → SHA-256 első 16 hexa jegye; `copyErrors()` a blokk mondataira.
- `functions/prompts/source.md` v1: fajta, szint, cím, témamag (saját szavakkal, ÚJ példamondatokkal), `pageSentences` (az anyag mondatai, csak a szűréshez); nem angolórai vagy iskolába nem való anyagnál `reject`.
- `functions/source.js`:
  - `wsReadSource` (Hub pass, óránként 10, ingyenes; 180 s, 1 GiB): fájlellenőrzés → modellhívás egy javító körrel → `wsSources/{id}` piszkozat (owner, kind, level, title, seed, sentenceHashes, deleteAt 24 óra, model, promptVersion, usage). A fájl és az anyag mondatai sehová nem mentődnek, a naplóba csak a fájltípus, a darabszám és a hibák kerülnek (idézet nélkül).
  - `createFromSource` (a `wsCreateWorksheet` `sourceId`-vel): Hub pass, a piszkozat a hívóé és él, a szerkesztett témamag és cím ellenőrzése (egy átírt példa sem lehet az anyag mondata), 2 kredit (`worksheep/source`), minden blokk frissen a 6.2 szerint, plusz a másolásszűrés a javító körben (`generateBlock` új `extraCheck` paramétere); a lap `origin: 'source'`, `topicId: null`, `topic` = cím, `seed`, `sourceHashes`, a blokkok a lapon (`from: 'source'`, saját `id`-vel, hogy az előnézet lássa a cserét); a blokkok `topicId`-je `<kind>-own-material`.
  - Csere (`wsSwapBlock`): saját anyagú lapon a lap témamagjából friss blokk, ugyanazzal a zárral és árral (3.2), készlet és `wsSeen` nélkül.
- Kiadás és elemzés: a vault-másolat (`wsCreateEdition`), a hibaelemzés és a follow-up a lap saját `seed`-jéből dolgozik, ha van; a saját anyagú lap follow-upja örökli a `seed`-et és a `sourceHashes`-t (így annak cseréje és további follow-upja is szűr).
- Tanári felület (`teacher.js`, `js/source-files.js`, `css/app.css`, `ui.js`): az új lap tetején „Start from: A topic / My own material”. Saját anyagnál: feltöltés (Ctrl+V, behúzás, fájlválasztás; a kép a böngészőben legfeljebb 2000 px, JPEG 0.9, a kis PNG/JPEG/WebP képernyőkép marad), „Read the material” (ingyenes, „Reading your material…”), utána „Check what we read”: szint, fajta („Read it as vocabulary/grammar instead” – újraolvasás a kért fajtával, ugyanazokkal a fájlokkal), cím, a pontok (cím, szabály, példák soronként) vagy a szavak és a helyzetek, törlés és hozzáadás; utána blokkok, kinézet, generálás 2 kreditért megerősítéssel. Hub pass nélkül a helyén egy sor a Hub passról, link a hub árlistájára. A lapokon „Own material” címke, a lap fejlécében „Made from your own material, with new sentences.”, az előnézetben csere van, „Report a problem” nincs. A fiókoldal szövege említi az árat.
- Emulátor: `firestore.rules` (csak az emulátor másolata) `wsSources` zárva; `npm run dev:seed` árlistájában `worksheep/source: 2`.
- Tesztek: `tests/source.test.mjs` (13 teszt: korlátok, PDF-oldalszám, séma, mock, elutasítás, szerkesztett témamag, ujjlenyomat, másolásszűrés, kérés). `npm test`: 112/112.

**Eltérés a spectől, egy sorban visszafordítható:** a lap a `seed` mellett a `sourceHashes`-t is tárolja (csak ujjlenyomat, nem szöveg), mert a csere és a follow-up a 24 órás piszkozat lejárta után is szűrni akar; SPEC 10. ennek megfelelően pontosítva. A fajta javítása a jóváhagyó lépésben újraolvasással megy (a két fajta témamagja más alakú, kézzel nem fordítható át).

**Hogyan ellenőriztem (emulátor, valódi modellel – a `functions/.env.local`-ban `WS_MOCK_MODEL=false` volt):**
- Kitalált, vászonra rajzolt „used to” kép (3000×1500 PNG → a böngésző 2000 px-es JPEG-re kicsinyítette, 22 KB) a felületen: grammar, B1, „Used to”, 4 pont, új példamondatokkal; 2267 bemeneti token, 41 mp. Cím átírva, 3 blokk (mcq, word-form, error-hunt): mind első próbára átment, 69 mp, 2 kredit. Csere: új mcq-blokk 60 mp alatt, az ingyenes csere fogyott. Vault be → az előnézetben megjelent a lap témamagjából; szoba nyitva → a kiadás vault-másolata a lap 4 pontja.
- Kézzel írt egyoldalas vocab-PDF („Shopping”: szólista, 5 gap-fill mondat, 3 mondatos olvasmány), közvetlen hívással: vocab, A2, „Shopping”, 12 szó a lapról, 5 helyzet, új példák; 4 blokk (text-gap, mcq, open-gap, match) első próbára, másolás nélkül; 9 ujjlenyomat a lapon.
- Magyar nyelvű süteményrecept PDF-ben: elutasítva („…written in Hungarian and does not teach English.”).
- Szerveroldali korlátok: 7,9 MB-os kérés átmegy a callable-ön (a törzs nem túl nagy), 8,5 MB → `too-large`, 5 oldalas PDF → `too-many-pages`.
- Mobil (375 px): a feltöltő lépés vízszintes görgetés nélkül; konzolhiba nincs.

**Nem ellenőriztem:**
- Valódi tankönyvoldallal (képernyőkép, telefonfotó, szkennelt PDF) még nem – ehhez András anyaga kell; ez a STOP-kapu tárgya.
- A másolásszűrés javító körét valódi modellel nem láttam működni (egyik próbában sem másolt a modell); egységteszt fedi.
- Hibaelemzés és follow-up saját anyagú lapon (3 befejezett diákpróba kell hozzá) – a kód a meglévő utat használja a lap `seed`-jével, élőben nem futott.
- A PDF-oldalszám tömörített objektumfolyamú PDF-nél nem mindig olvasható ki; ilyenkor átengedjük (a 8 MB-os korlát marad).
- A Cloud Run kéréskorlátja élesben (32 MB) elvileg elég; élesben nem próbáltam.

**Élesítés előtt kell (a hub repóban, András jóváhagyásával):** `settings/credits.prices` `worksheep/source: 2`, `hub/js/pricing.js` címke, `wsSources` a rules Worksheep-blokkjában (`allow read, write: if false`), TTL a `wsSources.deleteAt`-ra a Firebase consoleban; és kérdés: kell-e a `wsSources` a `functions/user-data.js` fióktörlésébe (24 óra után úgyis törlődik). Utána functions-deploy (`wsReadSource` új), majd `main`-push.

**Valódi tankönyvoldal (2026-11-30, András anyaga):** egy Grammar Bank-oldal („6A used to, be used to, get used to”, magyarázat és két gyakorlat) WebP képernyőképként (194 KB), emulátorban, valódi modellel, 5 blokkal (mcq, word-form, error-hunt, text-gap, open-gap).
- Beolvasás 34 mp (2259 bemeneti token): grammar, **B2** (a tanár átállíthatja), cím „Used to, be used to, get used to”, 4 pont: used to + infinitive (benne a „usually + present simple” a jelenre), would csak cselekvő igével, be used to + -ing, get used to + -ing. A könyv „past simple + gyakoriságot jelző határozószó” megjegyzése nem lett külön pont.
- Generálás 162 mp, mind az 5 blokk első próbára átment, másolásszűrés-hiba nem volt. A word-form-blokk 20 600, a text-gap 14 400 gondolkodási tokent használt; ezért lassabb, mint a készletből vagy témából készült lap (~70 mp). Egy 6 blokkos lapnál két javító körrel ez közel kerülhet a 300 mp-es időkorláthoz (akkor a kredit visszaíródik).
- Tartalom: a mondatok helyesek, a rossz opciók valós hibák (get used to sleep, uses to catch), a javítások egyértelműek. Szó szerinti könyvmondat nincs a lapon, de néhány mondat a könyv helyzeteire emlékeztet: „There used to be a cinema / post office …, but it closed down …”, „Nathan has lived in Spain for years, so he is used to eating dinner late”, „driving on the left”, a vaultban „you will soon get used to …”. A generáló hívás nem látja a könyvet, tehát ez a modell saját emlékezete egy ismert tankönyvről (a cím pontosan a könyv címe); az ujjlenyomat csak a szó szerinti egyezést fogja meg.
- András döntése (2026-11-30): a könyvre emlékeztető, de nem szó szerinti mondatok maradhatnak; a másolásszűrés marad szó szerinti egyezés (ujjlenyomat), a prompt nem változik.
- Hub-oldal (2026-11-30, András jóváhagyásával): hub `30c0445` (push és deploy nélkül) – `wsSources` zárva a rules Worksheep-blokkjában, TTL a `firestore.indexes.json`-ban (`wsSources.deleteAt`), `functions/user-data.js`: a `wsSources` fióktörléskor törlődik (+ teszt), `pricing.js` címke és `FALLBACK` (`worksheep/source: 2`), `pricing.html` Hub pass-cella, `docs/spec-v1.md`. A hub tesztjei zöldek.
- Élesítés (2026-11-30, András jóváhagyásával): András felvette a `worksheep/source: 2` árlistasort (Admin → Credits); hub: `firestore:rules,firestore:indexes` (wsSources zárva, TTL), `functions:hub`, hub `main`-push (Pricing); Worksheep: `functions:worksheep` (21 callable, új `wsReadSource`), utána `main`-push (felület).

## 2026-12-02 – F10a: szintmappák, kereső, Rooms

András kérése: sok lapnál a My worksheets átláthatatlan. Döntések (SPEC 3.1, 5.6, 13.): szintmappák szűrő helyett, külön Rooms menüpont a nyitott kiadásokkal, és mixed lap (nyelvtan a szókincs témájában, saját blokk-kulccsal). Az F10 két részben megy: a) rendezés (ez), b) mixed lap.

**Mi készült (csak front end, functions és rules nem változott):**
- `teacher.js`: a My worksheets szintmappákat mutat (A1–C1, „X worksheets”, üres szint nélkül); `#/sheets/<szint>` a mappa a kártyalistával, legújabb elöl. Kereső (cím, téma, és már a mixed lap `contextTopic`-ja is): a főnézetben minden szinten keres, a mappában csak abban; gépelés közben szűr, új lista üres keresővel indul. A lap „Back to <szint> worksheets” linkje a mappájába visz.
- Rooms (`#/rooms`, menüpont a My worksheets után): a tanár `wsEditions`-ei `owner` + `status == 'open'` szerint, élő figyelővel; a lejártakat a `closesAt` alapján a lap szűri ki. Lejárat szerint rendezve; kártya: lap címe, room/homework, címke, szint, kód, „Closes in …”, kitöltések; kattintásra az eredménynézet. Nyitott kiadás eredménynézeténél a menüben a Rooms aktív. Percenként frissül (hátralévő idő).
- `app.css`: mappacsempék, Rooms-sor; a `type="search"` mező is megkapja a közös inputstílust (a konfigurátor témakeresője eddig stílus nélkül jelent meg).

**Hogyan ellenőriztem:** `npm test` 112/112. Emulátorban (`dev:seed` + kézzel írt próbaadat: 8 lap A2/B1/B2/C1 szinten, 5 kiadás: 3 nyitott, 1 lejárt, 1 bezárt): a mappák darabszáma helyes, a B1 mappa 4 lapot mutat, a „co” keresés 3 lapot talál három szintről, és a fókusz gépelés közben megmarad. A Rooms a 3 nyitott kiadást mutatja jó sorrendben (40 perc, 3 h 20 min, 5 nap), a lejárt és a bezárt nem látszik; kattintásra az eredménynézet nyílik. Telefonméretben (375 px) nincs vízszintes görgetés, az alsó menüben elfér az 5 pont. Konzolhiba nincs.

**Nem ellenőriztem:** élesben a `owner + status` lekérdezést (két egyenlőségi feltétel, összetett index nem kell; a hub rules a tulajdonosnak engedi a listázást, az emulátor-másolatban működött); valódi, sok lapos fiókkal.

## 2026-12-02 – F10a: várakozás generálás közben

András kérése: a „Making your worksheet…” nem nyugtat meg, és sokáig tart. Döntés (SPEC 3): blokkonkénti előrehaladás streaming callable-lel, a blokk forrása nélkül; a készletből jövő blokk is generáltnak tűnjön; ugráló birka.

**Mi készült:**
- `functions/generate.js`: `progress(req, res)` – streaming hívónál `res.sendChunk({ ready: i })`; a `wsCreateWorksheet` a készletből kiszolgált blokkokat a döntés után, a generáltakat elkészültükkor jelzi. Saját anyagnál ugyanez (`source.js`: `sourceBlocks` `onReady`, `createFromSource` `tell`). Új gyűjtemény és rules-változás nem kellett.
- `functions/llm.js`: `WS_MOCK_DELAY_MS` (csak emulátor) – a mock válasz véletlen ideig tart (max/3 … max), hogy a várakozás kipróbálható legyen.
- `public/js/firebase.js`: `callStream(fn, data, onChunk, options)` (`httpsCallable(...).stream()`); a hibakezelés közös a `call`-lal.
- `teacher.js`: a generálás nem `act()`-ban fut, így nem zárja le a felületet (`S.making`); várakozóképernyő (birka, idő, blokklista pörgő jellel, Ready pipával; Ready legkorábban 8–25 mp után); sáv a többi nézet tetején; kész értesítés Open it gombbal (a lap megnyitásakor eltűnik); hiba máshol → sáv, a konfigurátorban hibaüzenet. Az óra render nélkül ketyeg.
- `app.css`: birkaugrás (összenyomódással, árnyékkal), blokklista, sávok; `prefers-reduced-motion` mellett nincs mozgás.
- Apróság: „You can add 2 mores.” → „You can add 2 more.”

**Hogyan ellenőriztem:** `npm test` 112/112. Emulátorban mock modellel (`WS_MOCK_DELAY_MS=40000`): 4 blokkos lapnál a várakozóképernyő mutatja az időt és a blokkokat, a birka ugrál; Rooms-ra átlépve a sáv számol (0:37-kor 1, 0:47-kor 3 kész a 4-ből), a végén „Your worksheet is ready. Linking words”, Open it → a lap, az értesítés eltűnik. A várakozóképernyőn maradva a lap magától megnyílik. A streaming hívás 200, a lap rendben mentődik. A `functions/.env.local` a próba után visszaállítva (`WS_MOCK_MODEL=false`).

**Nem ellenőriztem:** valódi modellel és élesben (Cloud Run streaming); hibás generálást (broken mock) a sávval; telefonon a várakozóképernyőt; zöld Ready-sort képernyőképen (a számlálót a sávban láttam nőni, ugyanabból az adatból).

**Élesítés:** functions-deploy kell (`wsCreateWorksheet` streaming), utána `main`-push.

## 2026-12-06 – Javítás: ismétlődő elfogadott válasz miatt elbukó generálás

**Hiba:** élesben (2026-12-06 18:59 UTC, A1 grammar, `grammar-possessives`) a `wsCreateWorksheet` elbukott: az `error-hunt` blokk első próbája a `wrong` mező miatt, a javító második próba `items[3].accepted[1]: duplicate answer "whose"` miatt nem ment át a `check()`-en. A kredit visszaíródott (nincs `refund failed` a naplóban). Ugyanez a „duplicate answer” 12-03-án (`word-form`) és 12-05-én (`open-gap`) is előfordult, ott a második próba átment. A modell kis- és nagybetűs változatot is felsorol, ami a `normalize()` után ugyanaz.

**Mi készült:** `engines/generate.js` `dedupeAccepted()`; a `stamp()` az elemek és a példa `accepted` listájából kihagyja a normalizálás után ismétlődő válaszokat (az első marad, a sorrend nem változik), a `check()` előtt. A diák válaszát ugyanígy normalizáljuk, így a pontozás nem változik; a modell szerkezeti döntést nem hoz. A `checkUnique` szabálya marad (a mintákra és minden más útra).

**Hogyan ellenőriztem:** `npm test` 113/113; új teszt: `open-gap`, `word-form`, `error-hunt` mintával az ismétlődő válasz `stamp()` nélkül elbukik, vele átmegy, az első válasz marad. Emulátorban és élesben nem próbáltam.

**Élesítés:** functions-deploy kell; minden blokkgenerálás ezen megy át: `wsCreateWorksheet`, `wsSwapBlock`, `wsFollowUp`, és a saját anyagos generálás és csere.

## 2026-12-08 – Javítás: megőrzés a 12 hónap után is (audit X-3)

**Hiba (hub `docs/security-audit-2026-11-29.md`, X-3):** a kitöltéseket a TTL 12 hónap után törli, de a kiadás `nicks` térképe és az elemzések (becenév, eszközazonosító, a diákok hibás válaszai a példákban) örökre maradtak. A sortörlés (`wsDeleteAttempt`) a becenevet kivette, de az elemzés példájában a diák saját válasza maradt.

**Mi készült:**
- `functions/cleanup.js`: `wsCleanup`, ütemezett, naponta 03:30 (Europe/Budapest, europe-west1, Potluck `plCleanup` mintája). `lastAttemptAt <= sweepBefore(now)` lekérdezés, lapozva (100); kiadásonként a `retentionPlan()` dönt. Ha egy eszköznek nem maradt kitöltése: `nicks.<uid>` törlés, az elemzésekből `withoutDevices()`; ha a kiadásnak egy sem: elemzések törlése, `nicks: {}`, `finished: 0`, `lastAttemptAt` törlés (többet nem olvassa), `purgedAt`. A lejárt, de a TTL-től még meg nem kapott kitöltést is törli.
- `engines/editions.js`: `sweepBefore`, `expiresAt`, `mayHaveExpired`, `retentionPlan` (tiszta logika).
- `engines/analysis.js`: a példák `devices[]`-t kapnak (`buildAnalysis`); a `withoutDevice` kiveszi a csak az adott eszköz adta példát is (régi, `devices` nélküli példánál: ha egy diák adta, és a minta tartalmazta az eszközt); új `withoutDevices`.
- `functions/editions.js`: a `wsDeleteAttempt` tranzakcióban fut (egy közben induló kitöltés nem maradhat becenév nélkül).
- SPEC 10. (adatmodell, Megőrzés) frissítve.

**Hogyan ellenőriztem:** `npm test` 117/117 (4 új teszt). Firestore-emulátorban egy ideiglenes szkripttel: részleges kiadás (az egyik diák lejárt) → az ő beceneve, kitöltése, példája kikerült, a másiké maradt; teljesen lejárt kiadás → elemzés törölve, `nicks` üres, `lastAttemptAt` nincs; fiatal kiadást nem olvasott; második futás ugyanazon a napon nem írt semmit.

**Nem ellenőriztem:** élesben; a functions-emulátorban az ütemezőt (csak a függvényt hívtam).

**Élesítés:** `firebase deploy --only functions:worksheep` (új `wsCleanup`, módosított `wsDeleteAttempt`, `wsAnalyze` a példák eszközeivel), András jóváhagyásával. Hub-oldalon index nem kell (egymezős tartomány a `wsEditions.lastAttemptAt`-on).

## 2026-12-09 – Ügynökmód: SPEC-tervezet (F11)

**Mi készült:** András ötlete alapján, a chatben egyeztetve, SPEC 8.6 „Ügynökmód (Agents)”: két titkos csapat egy szobában, blokkonként 1 pont küszöb felett (alapból 70%), blokkonkénti ellenőrzés; vádjelvény minden 2. sikeres blokk után (gyűlik), vád: helyes +1 és nyilvános leleplezés név nélküli vádlóval, téves −1 és csak a vádló tudja meg; küldetések (14 osztálytermi jel, egy- és kétirányú; barát megfigyelő +2, ellenfél +1 és megtudja, ki a jeladó; a helyes név zárolva a csapattáblára); privát csapattábla, a végén helyes besorolásonként +1 (a leleplezettek nélkül); vége időre vagy teljesítéskor, a tanár bármikor zárhat; véletlen csapatbeosztás (a tanári kiegyensúlyozást András elvetette: a kivetített QR miatt nem kivitelezhető); legalább 6 diák. Kiegészítve: 1. Rögzített döntések, 10. adatmodell (két új hely, tervezet), 13. F11, 14/16–20 nyitott kérdések javaslattal.

**Elvetve a megbeszélésen:** zárolás vagy kiesés téves vádnál (motivációt öl), kisebb blokkok játékmódban, a szókincsre épülő küldetések (túl átlátszók), 3 perces küldetésablak (túl hosszú), tanári csillagos csapatbeosztás.

**Kód nem készült.** Az F10 b) (mixed lap) még nyitott; az F11 csak András jóváhagyása után indul.

**Kiegészítés (2026-12-09, később):** András döntött a 14/16–20-ról: élő frissítés `onSnapshot`-tal és hub rules-bővítéssel (az F11-ben); ügynökmódban nincs streak, szintlépés és trófea; vádolni a végéig lehet; küldetések közti szünet tanári beállítás, alapból 2 perc; kopogás és összenézés helyett a Lookout küldetés (két vadász, egy tipp, aki előbb talál, nyer; az információ csak a nyertesé); a kódszavas kérdés helyett három kérdés a feladatról (szó jelentése, válasz ellenőrzése, nyelvtani szabály), mert egy angol kódszó a magyarul is folyó órán furcsa lenne. A 8.6-ban nincs nyitott döntés.

## 2026-12-09 – F10b: mixed lap (jóváhagyásra vár)

**Mi készült (SPEC 5.6):**
- `engines/generate.js`: `SHEET_KINDS` (grammar, vocab, mixed); a `checkRequest` elfogadja a mixed kérést (`topicId` nyelvtani, `contextTopicId` vocab téma, `blocks: [{type, kind}]`, legalább egy grammar és egy vocab blokk); `slotsOf()` blokkonként a téma, a kontextus és a kulcs; `blockKeyOf()` / `keyParts()` az ötrészes kulccsal (`b1_grammar_grammar-present-perfect-simple_mcq_vocab-travel-and-holidays`). A mixed vocab blokk kulcsa a sima vocab kulcs, közös készlettel.
- `engines/topics.js` `contextLines()`: a vocab téma szavai és egy helyzet a grammar blokk promptjába, azzal, hogy a szó soha nem a vizsgált elem, és a `points` csak a nyelvtani pontokra hivatkozik.
- Promptok: `block.md` v6, `follow-up.md` v3 (`{{context}}` hely; sima blokknál üres, ezért a régi blokkok változatlanok, csak az új verziók kapják az új számot).
- `functions/generate.js`: a `wsCreateWorksheet` blokkhelyenként (slot) dolgozik, kulcsonkénti láncokkal; közös `blockRequest()` és `seedCache()` (a csere és a follow-up is ezt használja); a lap `title` „Nyelvtani téma: Vocab téma” (szóhatáron vágva), `contextTopicId`, `contextTopic`; `wsBlockKeys.contextTopicId`; statisztika `mixedSheets`.
- `functions/worksheets.js` (`wsSwapBlock`): a mixed grammar blokk cseréje ugyanabból a kontextusos készletből, ugyanazzal a kontextussal.
- Vault: `engines/editions.js` `vaultOf('mixed', {grammar, vocab})`; `functions/editions.js` a kiadáskor mindkét témamagot másolja; a diákoldalon két vault-gomb és két aloldal (Grammar vault, Vocab vault), a villanykörte a blokk fajtája szerint nyit; 400 px alatt minden sávrész saját sorban (egy vaulttal is túlcsordult eddig).
- Hibaelemzés és follow-up: `engines/analysis.js` egy számozott lista (előbb a nyelvtani pontok, utána a szavak, `points` legfeljebb 24), `seedCount`, `seedNames`; `functions/analysis.js` mindkét témamagot adja; a follow-up mixed lap, örökli a két témát és a két vaultot, blokkjai bármilyen arányban grammar vagy vocab; a promptban a minták pontjai névvel.
- Konfigurátor (`teacher.js`, `app.css`): Mixed választó a fajtánál, két témaválasztó (Grammar topic, Vocabulary topic, saját téma illesztéssel mindkettőben), blokkonként Grammar/Vocabulary kapcsoló, az új blokk a ritkább fajtát kapja; fajtaváltáskor a téma és a blokkok átkerülnek; az előnézetben a blokkok fajtacímkét kapnak; follow-up űrlap a fajtákkal előtöltve. Saját anyagnál nincs mixed.
- SPEC 5.6 (megvalósítási döntések) és 10. (`wsBlockKeys.contextTopicId`), `functions/prompts/README.md`.

**Saját döntések (egy sorban visszafordíthatók):** mixed lapon legalább egy grammar és egy vocab blokk; a follow-up bármilyen arányú lehet (a hibák lehetnek egyfajták); az elemzés számozása nyelvtan előbb, szavak utána; 400 px alatt a vault-gombok saját sorban.

**Hogyan ellenőriztem:** `npm test` 126/126 (új: `tests/mixed.test.mjs`, 9 teszt: kérés és elutasítások, kulcs oda-vissza, slotok, prompt kontextus és verziók, cím, vault, elemzés számozása, follow-up). Emulátorban valódi modellel (`gemini-3.8-flash`): B1 mixed lap „Present perfect simple: Travel and holidays” (mcq grammar, match vocab, error-hunt grammar, text-gap vocab), mindkét témamag elkészült, mind a 4 blokk elsőre átment; a grammar mondatok utazási helyzetekben vannak. Előnézet: két vault-gomb, fajtacímkék, a grammar villanykörte a nyelvtani pontot, a vocab a szót nyitja. Csere a mixed grammar blokkon (ingyenes) rendben, a kulcs `activeCount` 2. Szoba kiadva (3Y45X), diákoldal: „B1 · Grammar and vocabulary · 31 points”, két vault-aloldal, telefonméreten (375 px) nincs túlcsordulás, Curious mind trófea. 3 szkriptelt kitöltés (18, 15, 18/31), elemzés elsőre átment (4 minta: 2 vocab, 2 grammar); follow-up mixed lap 4 blokkal (`follow-up@3`, `block@6`), mindkét témát és vaultot örökli. Saját téma a vocab választóban („airport check-in” → „Did you mean: Travel and holidays?”); mixed → vocab váltás után sima vocab lap generálva (regresszió rendben). Konzolhiba nem volt. Kredit: lap 1, elemzés 1, follow-up 1, vocab lap 1.

**Nem ellenőriztem:** élesben; a mock modellel; a mixed follow-up lap kiadását (ugyanaz a vault-másolás, mint a sima mixed lapnál); valódi diák kitöltését a böngészőben (szkripttel töltöttem, a felületet csak a vaultig próbáltam); mixed lapot két saját (privát) témával a generálásig; az admin készletnézetét ötrészes kulccsal (csak kulcsszöveget listáz).

**Tartalmi megjegyzés átnézésre:** az error-hunt elemek között volt kétértelmű („We have ever been… before”); a promptot nem módosítottam miatta.

**Élesítés:** `firebase deploy --only functions:worksheep` (`wsCreateWorksheet`, `wsSwapBlock`, `wsCreateEdition`, `wsAnalyze`, `wsFollowUp` és a promptok), utána `main`-push. Hub-oldalon nem kell semmi (új gyűjtemény és rules nincs). Az F10a STOP-kapuja a DEVLOG szerint még nincs jóváhagyva.

## 2026-12-09 – F10 lezárva

A functions-deploy (mind a 21 Worksheep function) és a `main`-push (`5573c2e`) után András élesben végigpróbálta az F10a-t (szintmappák, kereső, Rooms, várakozás generálás közben) és az F10b-t (mixed lap); jóváhagyta, az F10 lezárva. A következő fázis (F11 Ügynökmód) csak András indítására kezdődik.

## 2026-12-09 – F11: Ügynökmód (jóváhagyásra vár)

**Mi készült (SPEC 8.6):**
- `engines/agents.js` (tiszta logika): beállítások és alapértékek, a 15 küldetés szövege, véletlen csapatbeosztás és késői csatlakozás a kisebb csapatba, blokkküszöb és vádjelvény, küldetésválasztás (aktív, le nem leplezett diákok, barát vagy ellenfél véletlenül), jeles küldetés és Lookout kimenete, lejárat, vád, csapattábla, táblapontok, létszámarányos végeredmény.
- `functions/agents.js`: `Game` (egy tranzakción belül olvas, a végén ír), `wsAgentControl` (Start legalább 6 diákkal, End, tick), `wsAgentAct` (seen, accuse, name, board). Bekötve: `wsCreateEdition` (Agents csak szobánál, a beállításokkal), `wsStartAttempt` (csatlakozás; ügynökmódban egy kitöltés), `wsSaveBlock` (blokkpont, jelvény, küldetésindítás, „mindenki kész”), `wsUpdateEdition` (a szoba bezárása lezárja a játékot), `wsDeleteAttempt` (a diák kikerül a játékból), `wsOpenEdition` (`agents`, gamifikáció ki), `wsCleanup` (a játék dokumentumai az első takarításkor törlődnek).
- Tanári felület: „Play Agents mode in this room” a szobanyitásnál, beállításokkal és küldetéslistával; játékképernyő (`#/g/<kiadás>`, oldalmenü nélkül, kivetítésre): váró a QR-kóddal és a nevekkel a főhadiszállás-kép előtt, Start; játék közben a két csapat pontja, hátralévő idő, név nélküli hírek, End; a végén győztes, pontbontás, létszámszorzó, névsorok. Az eredménynézetben „Game screen” gomb és a végén csapatoszlop; „Agents room” címke.
- Diákoldal (`js/agents-ui.js`): váró (a lap rejtve), csapat-felfedés („Got it”), ragadós ügynöksáv (csapat, jelvények, Accuse, Team board, idő), küldetéskártya visszaszámlálóval és névválasztóval, vádpanel megerősítéssel, csapattábla (Red / ? / Blue, zárolt és leleplezett nevek), üzenetek felugró sávban, végeredmény. A diák a saját `agents` dokumentumát és a közös `game/state`-et figyeli (`onSnapshot`).
- Emulátor-rules (`firestore.rules`): `game/state` a tulajdonosnak és a játékban lévő diáknak; `game/secret` senkinek; `agents/{uid}` csak a sajátja.
- Képek: András 20 képe (nano banana) `design/art/<név>.jpeg`; `npm run build:art` (`scripts/build-art.mjs`, helyi Edge, új függőség nélkül) átlátszó hátterű, kivágott WebP-t készít `public/img/art/`-ba; `ui.js` `art()` és `crest()`. Az alap appban is: üres állapotok (lapok, Rooms, eredmények), ceruzás birka a generálásnál, nagyítós birka az elemzésnél és a beolvasásnál, alvó birka a lezárt kódnál, három kép a landing „How it works” részében.
- SPEC 8.6 (megvalósítási döntések), 10. (adatmodell: `game/secret`, mezők, megőrzés).

**Saját döntések (egy sorban visszafordíthatók):** alapértékek (30 perc, 70%, 2 perc szünet, 30 mp jel, 60 mp megnevezés); az első küldetés a Start után egy szünetnyivel; aktív = az utolsó 3 percben jelentkezett; ügynökmódban nincs „Try again”; a rossz név a jeles küldetést lezárja; a leleplezett diák kiesik a futó küldetésből, de vádolhat; csapattársként zárolt diák nem vádolható; élő pont nyersen, a szorzás csak a végén; a téves vádból zárolt név is pontot ér a táblán.

**Hogyan ellenőriztem:** `npm test` 137/137 (új: `tests/agents.test.mjs`, 11 teszt). Emulátorban, a B1 mixed lappal: Agents szoba (10 perc, 1 perc szünet, 15/30 mp), 7 szkriptelt diák a valódi callable-ökön át + 1 böngészős diák telefonméretben. Váró (6 név, Start csak 6-tól), Start → 4–3-as csapatok, csapat-felfedés; jó és rossz blokk pontja, jelvény minden 2. jó blokk után; helyes vád (+1, leleplezés, hír a kivetítőn), téves vád (−1, csak a vádló tudja, zárolt név), jelvény nélkül elutasítva; jeles küldetés baráttal (+2, a jeladó üzenetet kap) és a böngészős diák megfigyelőként ellenféllel (+1, zárolt név); Lookout lejárt („The trail went cold.” mindkettőnek); késő diák a kisebb csapatba; csapattábla (zárolt és leleplezett gomb tiltva); End → táblapontok, 9–9 nyers, a kisebb csapat ×4/3 = 12, kézzel számolt eredménnyel egyezik; a diák és a kivetítő is a végeredményt mutatja, az eredménynézetben csapatoszlop. Rules REST-tel: a játékos olvassa a `game/state`-et és a saját `agents` dokumentumát; a `game/secret`-et, a másik diák dokumentumát és a kiadást nem; kívülálló a `game/state`-et sem. Konzolhiba nincs (egy szándékos 400-as elutasításon kívül).

**Nem ellenőriztem:** élesben és valódi osztállyal (STOP-kapu); a Lookout helyes találatát élőben (a tesztek fedik); „When everyone has finished” véget élőben (teszt fedi); szobabezárás és sortörlés futó játéknál; a `wsCleanup` ügynökmódos ágát; a hub rules-t (a hub repóban még nincs bent).

**Észrevétel, nem ügynökmód:** telefonon a mcq-gombokban a hosszú válasz szó közben törik („checke d in”) – a lap meglévő stílusa.

**Élesítés előtt:** a hub `firestore.rules` Worksheep-blokkjába a `game/{doc}` és `agents/{uid}` szabály (a hub repóban, András jóváhagyásával; a fióktörlés rekurzív, az új alkollekciókat magától viszi); utána `firebase deploy --only functions:worksheep` (új `wsAgentControl`, `wsAgentAct`; módosult `wsCreateEdition`, `wsUpdateEdition`, `wsDeleteAttempt`, `wsOpenEdition`, `wsStartAttempt`, `wsSaveBlock`, `wsCleanup`), majd `main`-push.

## 2026-12-10 – F11 javítások az első éles próba után

**Amit András a próbán látott:** a diákok egymás telefonjáról leolvasták a csapatot; a küldetésnél gondolkodás nélkül rányomtak egy névre, és a kártya fél percig kitakarta a lapot; a pontok nagy része (kb. 20) a csapattábla tippelgetéséből jött, a feladatokból alig 6; a diákok nem értették, mit kell csinálni.

**Mi változott (SPEC 8.6, András döntései):**
- Csapat: a felső sáv semleges (ügynök-kép, „Hold to see your team”), a csapat csak a gomb nyomva tartásáig látszik; a sáv nem ragad. A kezdő kártya nem mutatja a csapatot. Az üzenetekben nincs név („Right. +1 for your team. The name is on your team board now.”).
- Küldetés: alsó csík, érkezéskor egyszer kinyílik, összecsukható („Hide” / „Show”). A nevek a jel ideje után nyílnak (Lookoutnál is); előtte a szerver `too-early`-vel elutasít. Amikor megnyílnak, a csík háromszor felvillan. Egymondatos szövegek („Sneeze once.”, „A teammate will sneeze.”, „Someone from the other team will sneeze.”).
- Pontozás: jó blokk 2 pont (`BLOCK_POINTS`); csapattábla: jó +1, rossz −1, „?” 0.
- How to play (András szövege) a kivetített váróban képekkel és a diák várójában; a szobanyitás leírása „two points”.

**Hogyan ellenőriztem:** `npm test` 137/137 (az `agents` tesztek az új szabályokkal: `too-early`, szövegek, tábla ±1). Emulátorban (valódi modellel készült B1 lap, 5 szkriptelt diák + 1 böngészős telefonméretben): diák- és kivetített váró a How to play-jel; a sáv semleges, nyomva tartásra „Blue team”, elengedésre eltűnik, görgetéskor nem marad fent; jó blokk +2; jeladó csík („Mission: give a signal”, „Hide”); a megfigyelő túl korai neve elutasítva, a jel ideje után +1 és név nélküli üzenet; böngészős megfigyelő: összecsukott csík 15 mp után „Mission: choose the name now”-ra váltott és felvillant, név kiválasztva, +1. Vége: 4–2, Bence egy jó és egy rossz táblatippje 0 – a kézzel számolttal egyezik. Konzolhiba nincs. A megfigyelő-küldetést a böngészős diáknak kézzel adtam ki az emulátor adatbázisában (a sorsolás véletlen).

**Nem ellenőriztem:** valódi érintőképernyőn a nyomva tartást (egéreseménnyel és pointer-eseménnyel próbáltam); élesben; Lookoutot a böngészőben.

## 2026-12-13 – Szintleírás a promptokban (A1 nem tartotta a szintet)

**Amit András látott:** élesben egy A1-es „Prepositions of time and place” chips-szöveg B1-es volt: felnőtt téma (vadfotós, szerkesztő), „talented”, „coastal”, „urgently”, és B1-es párok (for / during, by / until, in time / on time, into / onto).

**Okok:** (1) a szintről a modell egyetlen mondatot kapott (`system.md`: „Stay within … the given CEFR level”); (2) a minták A2–B2-esek, és a `block.md` azt kérte: „Match their quality, their length” – A1 grammar chipsnél a B1 present perfect mintát kapja, és a nehézségét is átvette; (3) a futó szöveg hossza szinttől független volt (100–160 / 120–180 szó); (4) a témamag-prompt csak annyit mondott: „Nothing above the level”.

**Mi változott:**
- Új `functions/prompts/levels.md` v1: szintenként (A1–C1) mondathossz, megengedett nyelvtan, szókincs, szituációk, a futó szöveg hossza; A1-en és A2-n részletesen (A1: 5–10 szavas mondatok, gyerek/család hétköznapjai, in/on/at és az alap helyhatározók; for/during stb. kizárva). `llm.js` `levelRules(level)`.
- `block.md` v7, `follow-up.md` v4: `{{levelRules}}`, és a minták csak formát és minőséget adnak, nehézséget és hosszt nem („They may be written for another level…”).
- `text-gap.md` v3, `chips.md` v3: a szöveg hossza a szintszabályból jön.
- `seed-grammar.md` v3, `seed-vocab.md` v3: `{{levelRules}}`; grammarnál a későbbi szint pontjai kimaradnak, és a `scope` (a diák vaultjában látszik) nem idézi a szabályokat; vocabnál A1–A2-n az alapszavak a jók.
- `promptVersion`: blokknál `…+levels@1+…`, témamagnál `seed-<kind>@3+levels@1`.
- `npm run generate:review -- --plan a1`: 2 A1-es lap × 5 blokk.

**Hogyan ellenőriztem:** `npm test` 138/138 (új teszt: minden szintnek van szabálya és szöveghossza, a négy kérés-prompt átveszi, a típusfájlokban nincs szószám). Emulátorban valódi modellel (`gemini-3.8-flash`): A1 prepositions (chips, text-gap, mcq, open-gap, error-hunt) és A1 daily routines (text-gap, chips, mcq, match, word-form) – mind átment a checken; a mondatok rövidek, gyerek-hétköznapiak (Leo szobája, hétvége a családdal, napirend), a prepozíciós blokkok csak in/on/at, under, behind, next to, between, in front of. Az új A1 prepositions témamag 7–8 pontja is csak ezeket fedi. A `scope` első változata felsorolta a kizárt párokat („Advanced contrasts like during/for…”); a szabály után már diáknak szól.

**Nem ellenőriztem:** A2–C1-en az új szabályokkal nem generáltam (B1-től a szabály lényegében a régi szöveghossz és szókincs); élesben.

**Nyitott (András döntése):** az élesben már eltárolt A1-es témamagok (`wsTopics/{id}.seeds.A1`) és A1-es blokkverziók a régi promptból valók, és a készletből továbbra is kiszolgálódnak. A témamag cseréje a meglévő blokkok vault-hivatkozásait (`points`) is érinti.

## Challenge Sheet-bekötés (2026-12-15, a Challenge Sheet SPEC 7.3 szerint)

- `engines/hub/cs-report.js`: a hub `shared/cs-report.js` másolata (`sync-hub` listájában).
- `wsStartAttempt { csToken }`: ha a token nyitott, a Worksheephez és ehhez a kiadáshoz szól, a kitöltésre
  kerül (`attempts/{…}.csToken`); folytatott kitöltésnél is. `wsSaveBlock { csToken }`: ha a kitöltésen még
  nincs token, a mentéskor is felkerül; a kész kitöltés (`finishedAt`) után `reportResult(score: total, max)`,
  `best: true` (a legjobb kitöltés számít). Hibás token: semmi, a diák ugyanúgy dolgozik.
- Diákoldal: `?cs=` a tokent, `?nick=` előtölti a becenév mezőt (átírható).

**Hogyan ellenőriztem:** `npm test` 138/138; a teljes lánc a Challenge Sheet emulátoros smoke-tesztjében
(token → 18/25 → 14 XP, rosszabb kitöltés figyelmen kívül, kézi pont nem íródik felül, bezárt szoba után
elvész). A Worksheep saját emulátorában a hookot nem futtattam végig.

**Élesítés:** a felület a `main`-pushsal kimegy; a functions-deploy (`functions:worksheep`) András
jóváhagyásával. Addig a régi functions a `csToken` mezőt figyelmen kívül hagyja, a felület működik.
