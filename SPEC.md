# Worksheep – specifikáció v0.1

2026-11-27 · Gáspár András

Az app egyetlen forrása. A chatben készült koncepció (2026-11-27, „Feladatlap-generátor”) átírva a hub stackjére: Firebase (`mrashub`), vanilla JS, Cloud Functions + Gemini, hub-kreditek, hub-arculat. A közös hub-szabályok (fiók, kredit, entitlements, Security Rules, fióktörlés) gazdája a hub specje (`D:\dev\Edtechhub\docs\spec-v1.md`); ha a kettő Worksheep-ügyben eltér, ez a fájl nyer, közös ügyben a hubé.

Nincs „első verzió és később”: a teljes termék készül el, és az kerül publikálásra. A 13. pont fázisai építési sorrendet jelentenek, nem kiadási szinteket.

## 1. Összefoglaló

A Worksheep a Mr. Andrew's Hub feladatlap-appja: a tanár szintet, típust, témát és feladattípusokat választ, és kreditért interaktív, önellenőrző angol feladatlapot kap, amelyet linkkel ad ki a diákoknak. Az app csak generál, meglévő anyagot nem digitalizál. A tartalom nagy része egy közös készletből jön, ezért a legtöbb kérés nem igényel új MI-hívást.

**Név és címek**

- Név: **Worksheep**. A név akkor működik, ha van mellé egy vicces birka kabala (logó, appikon, üres állapotok, gamifikációs visszajelzések) – lásd 11.3.
- Aldomain (javaslat): `worksheep.mrandrewshub.com`.
- Entitlements-kulcs és árlista-előtag: `worksheep`; functions-codebase: `worksheep`; Firestore-előtag: `ws`.
- Repó: `D:\dev\worksheep`, GitHub `mistagee83/worksheep`.
- Hosting: Cloudflare Pages (mint a Potluck: `node scripts/build-web.mjs`, kimenet `dist`), Netlify nincs.

### Rögzített döntések

| Kérdés | Döntés |
| --- | --- |
| Tárolási egység | Feladatblokk (szint + típus + téma + feladattípus), nem teljes feladatlap |
| Verziók száma | Legfeljebb 10 aktív verzió blokk-kulcsonként |
| Készlet használata | Újabb kérésre 5 verziótól, első kérésre 10 verziótól ad a készlet |
| Téma megadása | Kereshető lista, de a tanár sajátot is beírhat |
| Feladattípusok | 7 típus (4.1) |
| Kredit | Feladatlaponként 1 kredit, készletből és frissen generálva egyaránt |
| Megosztás | Link, a diák becenévvel tölti ki, diákfiók és csoportkezelés nélkül |
| Eredmények | A tanár kiadásonként látja a diákok eredményeit |
| Hibaelemzés | Kiadásonként kérhető, 1 kredit, csak Hub pass-szal (14/11) |
| Follow-up feladatlap | Az elemzett hibákra szabott, egyedi tartalom, 1 kredit |
| Gamifikáció | Választható, bármilyen kombinációban: streak jutalommal, szintlépés, trófeagyűjtés (vagy egyik sem) |
| Vault | Választható: Grammar vagy Vocab vault – a téma magyarázatai egy megnyitható aloldalon, minden feladatelem mellett lightbulb a hozzá tartozó részhez (7.2) |
| Kinézet | 6 kinézet: az alap a hub arculata, mellette 5 másik (eldőlt 2026-11-28, F7), a tanár a konfigurátorban választ (11.2) |
| Ügynökmód | Szobához kapcsolható titkosügynök-játék két rejtett csapattal, vádakkal és osztálytermi küldetésekkel (8.6, tervezet, F11) |
| Stack | A hub stackje: vanilla JS, Firebase `mrashub`, Cloud Functions (codebase `worksheep`), Gemini `gemini-3.8-flash`, hub-kreditek |

### Fogalmak

- **Blokk:** egy feladat a feladatlapon (például 8 mondatos gap-fill), megoldókulccsal.
- **Blokk-kulcs:** szint + típus (grammar vagy vocab) + téma + feladattípus. Ehhez tartozik a legfeljebb 10 verzió. Mixed lap grammar blokkjánál a kulcshoz a kontextus-téma (a vocab téma) is hozzátartozik (5.6).
- **Blokkverzió:** egy kulcs egy kész, ellenőrzött, megváltoztathatatlan tartalma.
- **Feladatlap:** a tanár saját példánya, amely blokkverziókra hivatkozik, és hozzáadja a kinézetet és a gamifikációt.
- **Kiadás:** egy megosztott link, amelyre a diákok kitöltései gyűlnek.

## 2. Alapelvek

1. **Egy blokkséma.** Minden blokk (minta, generált, follow-up) ugyanannak a JSON-sémának felel meg feladattípusonként (`engines/blocks/`). A modell kötött sémájú JSON-t ad, a mentés előtt validálunk; a megjelenítő és a pontozó csak a sémából dolgozik.
2. **Kitöltés közben nincs MI.** Mind a 7 feladattípus géppel ellenőrizhető. MI csak a tanárnál fut: blokkgenerálás, témaillesztés, hibaelemzés, follow-up.
3. **MI-kulcs csak szerveren.** Gemini-hívás csak a `worksheep` codebase Cloud Functionjeiből; a kulcs Secret Managerben (`WS_GEMINI_API_KEY`), helyben `functions/.secret.local`.
4. **Kredit a hub mintája szerint.** A function a hívás előtt tranzakcióban levon (`shared/credits.js` másolata), hibánál visszaír, így a sikertelen generálás nettó 0 kredit.
5. **A közös készletet csak function írja.** A tanár és a diák böngészője a `wsBlockKeys`, `wsSamples`, `wsTopics` gyűjteményt legfeljebb olvassa.
6. **Diákfiók és személyes adat nincs.** Becenév, anonim Firebase-belépés (a QotD-játékos mintája).
7. **Mobil-first** a diák oldalon; a tanári felület telefonon is működik, az eredménynézet asztalon kényelmes.

## 3. Tanári folyamat és konfigurátor

A tanár hét lépésben jut el a megosztható linkig; a kredit a 6. lépésnél vonódik le.

**Belépés (2026-11-30):** a hub-fiókkal, a hub közös belépő-modáljával (`public/js/hub/auth-modal.js`, a hub `shared/auth-modal.js`-ének másolata, `npm run sync:hub`): Sign in és Create account fül (Google vagy e-mail; az e-mailes regisztráció is itt megy, a megerősítő levél a `teacher.html?verified=1`-re hoz vissza, ott jár az ajándékkredit). Belépés után a modál a `users/{uid}.consent`-et a `settings/legal` verzióihoz méri, és hiány esetén a hozzájárulást kéri (a hub `acceptConsent` callable-je írja); elutasításnál nincs tanári felület. A hubról egy kattintással (`#sso=`) továbbra is a modál előtt lép be. A diákot (anonim) nem érinti.

1. **Szint:** A1, A2, B1, B2 vagy C1.
2. **Típus:** grammar, vocab vagy mixed (5.6; mixednél két téma: egy grammar és egy vocab).
3. **Téma:** gépelésre szűkülő lista a szinthez és típushoz tartozó témákkal. Saját beírásnál a rendszer először meglévő témát ajánl („Did you mean: Present perfect simple?”) – lásd 5.3. Hub pass-szal a téma helyett saját anyag is feltölthető (képernyőkép, fotó, PDF); ilyenkor a szintet és a fajtát a rendszer javasolja az anyagból, a tanár jóváhagyja (5.5).
4. **Feladattípusok:** a tanár blokkokat tesz a feladatlapra, és sorrendbe rakja őket. Keret: 3–6 blokk feladatlaponként.
5. **Megjelenés:** kinézet (6 közül), a gamifikáció jelölőnégyzetekkel (streak, szintlépés, trófeák; bármelyik együtt), streaknél a cél hossza és a jutalom, valamint a vault be- vagy kikapcsolása (7.2).
6. **Generálás:** `wsCreateWorksheet` callable – kreditlevonás, blokkonként készlet vagy generálás, mentés, majd előnézet. Az előnézetben a tanár egy-egy blokkot lecserélhet („Swap this block”, `wsSwapBlock`); laponként az első 2 csere ingyenes, utána cserénként 1 kredit (3.2, 9.).
7. **Megosztás:** a tanár szobát nyit (órára, 24 óra) vagy házit ad (napokra), és megkapja a kódot, a linket és a QR-kódot (8.1).

Felirat generálás alatt: „Making your worksheet…” – semleges, így a készletből kiszolgált lapnál sem állít valótlant.

**Várakozás (eldőlt 2026-12-02, F10):** a `wsCreateWorksheet` streaming callable: blokkonként `{ ready: i }` jelzést küld, amikor a blokk kész; azt soha, hogy honnan jött (9.). A várakozóképernyőn ugráló birka, eltelt idő és a blokkok listája („Making…” → „Ready”); egy blokk legkorábban 8–25 mp (véletlen) után mutat Ready-t, így a készletből jövő sem tűnik ki (András döntése). Közben a tanár szabadon használja az appot: a többi nézet tetején sáv („Making your worksheet · 2 of 4 blocks ready · 1:12”, See progress), a végén „Your worksheet is ready.” értesítés Open it gombbal; hibánál a konfigurátorhoz visz vissza, a beállítások megmaradnak. Ha a tanár bezárja a lapot, a generálás a szerveren befejeződik, a lap a My worksheetsben megjelenik. Minden UI-szöveg angol, a hub hangján (tanár beszél tanárhoz, mondatkezdő nagybetű, nincs felkiáltójel és emoji).

### 3.1 Saját feladatlapok

A tanár listában látja a feladatlapjait (cím, szint, téma, kiadások száma, utolsó kitöltés), innen nyit előnézetet, hoz létre új kiadást, állít kinézetet vagy gamifikációt (ingyenes), és innen ér el az eredményekhez. A lap címe (alapból a téma neve) átírható, ingyen; a lap törölhető, amíg nincs kiadása (eldőlt 2026-11-28); a blokkverziók a készletben maradnak. Az 5. lépés beállításai (kinézet, játékmód, streak-cél, szöveges vagy linkes jutalom) az F4-től mentődnek a lapra, a diák oldali hatásuk és a képes jutalom az F7 (eldőlt 2026-11-28).

**Mappák (eldőlt 2026-12-02, F10):** a My worksheets szintmappákat mutat (A1–C1), mindegyiken csak a darabszám („B1 · 12 worksheets”); üres szintnek nincs mappája. A lap a szintje szerint kerül a mappába, kézi rendezés nincs; a mixed lap is a saját szintjéhez tartozik. Mappán belül (`#/sheets/<szint>`) a kártyalista, legújabb elöl, keresővel (cím és téma). A főnézet keresője minden szinten keres.

**Rooms (eldőlt 2026-12-02, F10):** külön menüpont (My worksheets · Rooms · New worksheet · Account) a tanár minden nyitott kiadásával: a szobák és a még nyitott házik együtt, lejárat szerint (a leghamarabb záródó elöl). A kártyán: a lap címe, a kiadás címkéje, room vagy homework, a kód, a hátralévő idő és a kitöltések száma; kattintásra a kiadás eredménynézete. A lezárt és lejárt kiadások a lapnál maradnak (8.1). Új adat nem kell: a tanár a saját `wsEditions` dokumentumait olvassa.

### 3.2 Blokkcsere (eldőlt 2026-11-28, 14/1)

- Egy blokk cserélhető, nem az egész lap; a lap többi blokkja marad.
- Az új blokk ugyanazzal a szabállyal jön, mint a lapnál (5.1), újabb kérésként: ha a kulcsnak legalább 5 aktív verziója van, és köztük a tanár által nem látott, azt kapja MI-hívás nélkül; különben új verzió készül. A lecserélt verzió látottnak számít (`wsSeen`), így nem jön vissza.
- Ár: laponként az első 2 csere ingyenes, utána cserénként 1 kredit (`worksheep/regenerate`), akár készletből jön az új blokk, akár frissen (9.). Sikertelen cserénél a kredit visszaíródik, és az ingyenes csere sem fogy.
- Csere addig lehetséges, amíg a lapnak nincs kiadása (8.1), hogy a diákok által már kitöltött lap ne változzon.

## 4. Feladattípusok és a blokkséma

### 4.1 A 7 feladattípus

| Azonosító | Feladattípus | Mit csinál a diák | Ellenőrzés |
| --- | --- | --- | --- |
| `mcq` | Feleletválasztós | Mondatonként 4 opció közül választja az egyetlen helyeset | pontos egyezés |
| `word-form` | Rövid válasz megadott szóval | A megadott szót helyes alakban írja a mondatba | elfogadott válaszok listája |
| `open-gap` | Rövid válasz szó nélkül | Segédigét, névelőt, prepozíciót ír be segítség nélkül | elfogadott válaszok listája |
| `match` | Párosítós | Összetartozó elemeket párosít | pontos egyezés |
| `text-gap` | Összefüggő szöveges gap-fill | 10 hiányt tölt ki egy szövegben, szóbankból; minden hiányba egyetlen szó kerül (az érettségi szóbankos feladata szerint) | pontos egyezés |
| `chips` | Highlight chips | A szövegen belül 2 lehetőség közül kattint a helyesre | pontos egyezés |
| `error-hunt` | Hibakeresés | Kijelöli a hibás szót vagy egymás melletti szavakat (legfeljebb 3), és beírja a javítást | a javított mondat egyezik a kulcs szerintivel |

Első körben mind a 7 típus grammarhoz és vocabhoz is elérhető; a mintablokkok készítésekor (F0) derül ki, melyik párosítás nem ad jó feladatot – azt a konfigurátor elrejti.

Beírós válasz összevetése: a kis- és nagybetű, a szóközök és az egyenes/görbe aposztróf nem számít; minden más igen.

### 4.2 A blokkséma (az F0-ban véglegesítve)

Kód: `engines/blocks/` – feladattípusonként egy modul ugyanazzal a felülettel: `SCHEMA` (a Gemini által elfogadott JSON Schema-részhalmaz, így ugyanaz az objektum megy a modellnek és a validálásnak), `check(block)` (amit séma nem tud: pontosan egy helyes válasz, a helyes válasz az opciók között, elemszám, egyedi azonosítók, a szöveg hiányjelei és a kulcs egyezése), `score(block, answers)` (tiszta függvény, a böngésző és a function is ezt hívja), a kirajzolás (`render`) csak a kliensé, ezért nem az `engines/`-ben, hanem a megjelenítőben él (`public/js/sheet/types/<típus>.js`, 7.). Közös mezők minden blokkon: `type`, `level`, `kind` (grammar|vocab), `topicId`, `instruction`, `items[]`, `example?`. Minden elemen (és a példán) opcionális `points`: 1–2 szám, a témamag azon bejegyzései (grammar-pont vagy vocab-szó, 1-től számozva), amelyeket az elem tesztel, a fő elöl (7.2). A sémában opcionális, mert a mintablokkok nem tartalmazzák; a modellnek kötelező (`modelSchema(type, n)`), és a generálás utáni ellenőrzés (`checkPoints`) a témamag elemszámához méri. A modulok függőség nélküliek, a functionsbe a `scripts/sync-engines.mjs` másolja (Potluck-minta).

A séma típusonként (F0-javaslat, jóváhagyásra). A `type`, `level`, `kind`, `topicId` mezőt a function tölti ki, a modell a többit. Az `example` ugyanolyan alakú, mint egy elem; kitöltve látszik, nem pontozzuk. Elemenként 1 pont.

| Típus | Elemek | Elem mezői | Plusz mező | Válasz (`answers[id]`) |
| --- | --- | --- | --- | --- |
| `mcq` | 5–10 | `prompt` (pontosan egy `___`), `options` (pontosan 4), `answer` (az opciók egyike) | – | a választott opció |
| `word-form` | 5–10 | `prompt` (egy `___`), `base` (a megadott szó, a hiány mellett jelenik meg, a mondatban nincs), `accepted[]` | – | beírt szöveg |
| `open-gap` | 5–10 | `prompt` (egy `___`), `accepted[]` | – | beírt szöveg |
| `match` | 5–8 | `left`, `right` (a jobb oldalt a megjelenítő keveri) | – | annak az elemnek az `id`-ja, amelynek a jobb oldalát választotta |
| `text-gap` | 10 | `answer` (egyetlen szó a szóbankból) | `text` (`{1}` … `{10}` hiányjelekkel), `bank` (egyszavas elemek: minden válasz egyszer + 1–3 fölösleges szó; vegyes szófajok, nyelvtannál például segédige, főige alakja, kötőszó, időhatározó, mint az érettségin) | a választott szó |
| `chips` | 6–10 | `options` (2), `answer` | `text` (`{1}` … `{n}`) | a választott opció |
| `error-hunt` | 5–8 | `sentence` (pontosan egy hiba), `wrong` (a hibás rész: 1–3 egymás melletti egész szó, pontosan egyszer szerepel; például „would have”), `accepted[]` (a javítás, lehet több vagy kevesebb szó: „would have” → „had”, „has gone” → „went”) | – | `{ start, end, text }`: a kijelölt szavak (`tokenize()` sorszámok, `end` nem tartozik bele, legfeljebb 3 szó) és a javítás. Pont, ha a kijelölést a javításra cserélve a mondat egyezik valamelyik kulcs szerinti mondattal (a `would` → `had` a „would have asked”-ben rossz, mert „had have asked” lesz) |

Azonosítók: rövid, kisbetűs, blokkon belül egyediek; a szöveges típusoknál `"1"`, `"2"` … sorrendben, a példa `"0"` (`{0}` a szövegben). A `check()` ezen felül nézi: a helyes válasz pontosan egyszer szerepel az opciók között, nincs ismétlődő opció, mondat, elfogadott válasz, szóbankszó vagy párosítási oldal; a szöveg hiányjelei sorrendben egyeznek az elemekkel; a szövegben nincs `___`. A modellnek átadott `SCHEMA` csak a Gemini által elfogadott kulcsszavakat használja (`type`, `properties`, `required`, `items`, `enum`, `minItems`, `maxItems`, `maxLength`, `minimum`, `maximum`, `description`); ismeretlen mező hiba.

## 5. Tartalomkészlet

A készlet blokkverziókból áll, minden blokk-kulcshoz legfeljebb 10 aktív verzió tartozik.

### 5.1 Mikor ad a készlet, és mikor generál

A rendszer blokkonként dönt, nem feladatlaponként: egy 4 blokkos lapnál 3 blokk jöhet készletből, 1 frissen.

```mermaid
flowchart TB
  K[Blokk-kérés: szint + típus + téma + feladattípus] --> E{Kapott már ebből<br/>a kulcsból a tanár?}
  E -- Nem, első kérés --> A10{Van 10 aktív verzió?}
  E -- Igen, újabb kérés --> A5{Van legalább 5 aktív,<br/>és köztük nem látott?}
  A10 -- Igen --> P[Készletből: egy nem látott verzió<br/>MI-hívás nélkül]
  A10 -- Nem --> G[Új verzió generálása]
  A5 -- Igen --> P
  A5 -- Nem --> G
  G --> C{10 aktív már megvolt?}
  C -- Igen --> R[A legrégebbi vagy legtöbbet jelentett<br/>verzió nyugdíjba megy]
  C -- Nem --> S[Az új verzió aktív lesz]
  R --> S
```

- **Első kérés:** 10-nél kevesebb aktív verziónál mindig új generálás; 10-nél készletből.
- **Újabb kérés:** legalább 5 aktív verziónál, ha van köztük nem látott, készletből; különben generálás.
- **Plafon:** 10 aktív verziónál a generálás előtt a legrégebbi vagy a legtöbbet jelentett verzió nyugdíjba megy.

Egy kulcs feltöltése legfeljebb 10 generálás; utána csak akkor van új MI-hívás, ha egy tanár mind a 10 verziót látta. A nyugdíjazott verzió nem törlődik (a korábbi feladatlapok hivatkoznak rá), csak új kérésre nem kerül elő. Egy elmentett verzió tartalma soha nem változik; javításkor új verzió születik.

A döntés tiszta függvény (`engines/pool.js`, egységtesztelve); a kiválasztás és a `wsSeen` frissítése egy Firestore-tranzakcióban fut, hogy két egyidejű kérés ne lépje túl a 10-es plafont.

### 5.2 Témakatalógus

A témák közös katalógusban élnek (`wsTopics`), típusonként (grammar vagy vocab) egyszer, kanonikus névvel, alternatív nevekkel (például „present perfect”, „befejezett jelen”) és azokkal a szintekkel, amelyeken választható (`levels[]`; vocabnál általában mind az öt, grammarnál szűkebb: a „Third conditional” A1–A2-n nem jelenik meg). A téma szintfüggetlen; hogy egy szinten mivel foglalkozik a lap, azt a szintenkénti témamag dönti el (5.4). A blokk-kulcs továbbra is tartalmazza a szintet (eldőlt 2026-11-28).

A kezdő katalógust az F3-ban a tulajdonos hagyja jóvá: `topics/catalog.json`, átnézésre `npm run topics:review` → `docs/topics-review.md`. A `wsTopics`-ba admin-callable írja (`wsSyncTopics`): a katalógus témáit `approved` állapotban felveszi vagy frissíti, a témamagokhoz és a saját témákhoz nem nyúl.

### 5.3 Saját téma

1. Egyezés a kanonikus és alternatív nevek között, MI nélkül (kliensoldalon, normalizált szöveggel).
2. Nincs találat → `wsMatchTopic` callable: egy olcsó Gemini-hívás a katalógus egyik témájához illeszti, a tanár megerősíti. Kredit nem vonódik le (sebességkorlát: tanáronként óránként 20).
3. Tényleg új → ugyanaz a hívás kiszűri a nyelvtanuláshoz nem illő vagy iskolába nem való témát, és új témát nyit `private` állapotban.

Az új téma azonnal használható a létrehozójának, a közös listában csak admin-jóváhagyás után jelenik meg.

### 5.4 Témamag

Minden téma szintenként egy egyszer generált, eltárolt témamagot kap (`wsTopics/{id}.seeds.<szint>`), és az összes blokk ebből dolgozik. Az első blokk-generáláskor jön létre, külön kredit nélkül.

- **Vocab:** 12–16 elemű szólista (szókártyák: `word`, `meaning` – egyszerű angol magyarázat –, `example`), így ugyanannak a lapnak a párosítós és a gap-fill blokkja ugyanazokat a szavakat gyakoroltatja; mellette 4–6 altéma (helyzet a témán belül, például Travel B1-en repülőtér, szállás, városnézés). Egy lap vocab-blokkjai különböző altémát kapnak, így két szöveges blokk nem ugyanarról a szűk helyzetről szól (eldőlt 2026-11-28).
- **Grammar:** rövid hatókör-leírás, mit fed a szerkezet az adott szinten (például B1 present perfect: for, since, already, yet, folyamatos alak nélkül), és 3–8 számozott pont: `title`, `rule` (1–2 mondat, **félkövér** kulcsszavakkal), `examples` (1–3 mondat).

A témamag egyben a vault tartalma (7.2), ezért egy elmentett témamag nem változik (a blokkok elemei a számaira hivatkoznak). A v1 témamag (pontok és szavak sima szövegként, a vault előtt) nem megy át a mai ellenőrzésen; ilyen csak emulátoradatban van, és az első igénynél újragenerálódik.

### 5.5 Saját anyagból (eldőlt 2026-11-30, F9)

A tanár egy tankönyvoldal képernyőképéből, fotójából vagy PDF-ből kér feladatlapot. A lap az anyag tartalmát gyakoroltatja, **új mondatokkal**: a tankönyv mondatai, szövegei és feladatai nem kerülnek a lapra (szerzői jog, és a diák ne a könyvből másolja a választ).

- **Ki kérheti:** csak Hub pass-szal (entitlements `worksheep` vagy `all`, a function is ellenőrzi). Hub pass nélkül a feltöltés helyén egy sor a Hub passról, link a hub árlistájára (mint 9.).
- **Feltöltés:** egyszerre legfeljebb 3 kép (PNG, JPEG, WebP) vagy 1 PDF legfeljebb 4 oldallal, összesen legfeljebb 8 MB; a böngésző a képet feltöltés előtt kicsinyíti (hosszabbik oldal 2000 px). Beillesztés vágólapról (Ctrl+V), behúzás vagy fájlválasztás; telefonon fénykép. (Javaslat, egy sorban visszafordítható.)
- **A fájlt nem tároljuk:** a böngésző a callable hívással küldi el, a function a modellnek adja tovább, és eldobja. Storage-ba, Firestore-ba, naplóba nem kerül; Storage-szabály és fióktörlési bejegyzés nem kell hozzá.
- **1. lépés – beolvasás** (`wsReadSource` callable, prompt `source.md`): egy modellhívás az anyaggal. Kimenete:
  - `kind` (grammar vagy vocab), javasolt `level`, `title`;
  - egy témamag ugyanabban az alakban, mint az 5.4: grammarnál hatókör és 3–8 szabálypont, vocabnál 12–16 szókártya és 4–6 altéma;
  - `pageSentences`: az anyag mondatai, csak a függvényen belül, a másolás kiszűrésére (lásd lent); nem kerül mentésre és a böngészőbe sem.
  Ha az anyag nem angol nyelvtanulási tartalom, vagy iskolába nem való, a hívás elutasítja („This material does not look like an English lesson.”). A beolvasás ingyenes, sebességkorláttal (tanáronként óránként 10), mint a témaillesztés (5.3); a modellköltsége kicsi (egy oldal kb. 500–1100 bemeneti token).
- **Jóváhagyás:** a tanár látja, mit olvasott ki a rendszer: szint, fajta, cím, a pontok vagy a szavak. Ezeket javíthatja (szöveg átírása, pont vagy szó törlése, hozzáadása); a javított témamag ugyanazon az ellenőrzésen megy át, mint a generált. Utána a konfigurátor a 4. lépéstől ugyanúgy megy tovább.
- **Piszkozat:** a beolvasott és jóváhagyott témamag `wsSources/{id}` piszkozatként él (owner, kind, level, title, seed, sentenceHashes, deleteAt: 24 óra), hogy a böngésző ne küldhessen tetszőleges témamagot. A `sentenceHashes` az anyag mondatainak normalizált ujjlenyomata, nem a szövegük.
- **2. lépés – generálás** (`wsCreateWorksheet` `sourceId`-vel, 2 kredit, `worksheep/source`): minden blokk frissen készül a piszkozat témamagjából, a megszokott úton (6.2: prompt, 1–2 mintablokk, `check()`, egy javító kör). Plusz ellenőrzés: egy blokk egyik mondata sem egyezhet az anyag egyik mondatával (ujjlenyomat alapján); egyezésnél javító kör. Sikertelen generálásnál a kredit visszaíródik.
- **A lap:** `origin: 'source'`; a témamag a lapra mentődik (`seed`), a blokkok a lapon élnek, mint a follow-upnál (8.5). Nem kerül a közös készletbe, a `wsTopics`-ba és a `wsSeen`-be; a verziószabályok nem vonatkoznak rá. A vault (7.2), a megosztás, az eredmények, a hibaelemzés és a follow-up ugyanúgy működik, a lap témamagjából.
- **Blokkcsere és hibajelentés:** a csere a lap témamagjából generál újat, ára ugyanaz, mint a 3.2 (laponként 2 ingyen, utána cserénként 1 kredit; 14/15); „Report a problem” nincs (nincs a készletben).
- **Modell:** `gemini-3.8-flash`, kép- és dokumentumrész az Interactions API-n (2026-11-30-án kipróbálva: PNG és PDF is működik). Egy beolvasás kb. 30 másodperc; a felirat közben „Reading your material…”.

### 5.6 Mixed lap (eldőlt 2026-12-02, F10)

Nyelvtan és szókincs egy lapon, a nyelvtan a szókincs témájában.

- **Témák:** a tanár egy grammar és egy vocab témát választ ugyanazon a szinten (pl. B1 present perfect + travel). A lap címe alapból „<grammar téma>: <vocab téma>”.
- **Blokkok:** a 4. lépésben blokkonként a tanár dönti el, grammar vagy vocab legyen (3–6 blokk, mint máskor). Legalább egy grammar és egy vocab blokk kell (F10, egy sorban visszafordítható); az új blokk a kevesebbszer szereplő fajtát kapja.
  - A **vocab blokk** a sima vocab kulcs (5.1), a meglévő készletből.
  - A **mixed grammar blokk** a nyelvtani témát gyakoroltatja, de a mondatai a vocab téma témamagjának szavaira és helyzeteire épülnek. Kulcsa: szint + grammar + nyelvtani téma + feladattípus + kontextus-téma; saját készlete van (5.1 szabályai, legfeljebb 10 verzió), a sima grammar blokkokkal nem keveredik. Kulcsalak (F10): `<szint>_grammar_<nyelvtani téma>_<típus>_<vocab téma>` (a témaazonosítóban nincs aláhúzás, így visszabontható); a `wsBlockKeys` dokumentumon `contextTopicId`. Elemei csak a nyelvtani pontokra hivatkoznak (`points`).
- **Prompt:** a `block.md` v6 (és a `follow-up.md` v3) `{{context}}` helye; a mixed grammar blokknál ide kerül a vocab téma neve, szavai és egy helyzete (`contextLines`, a vocab blokkok helyzeteitől eltérő), sima blokknál üres. A nyelvtani témamag a megszokott helyén. A kimenet ugyanúgy `check()`-en megy át.
- **Vault:** bekapcsolva mindkét vault elérhető (Grammar vault és Vocab vault); a lightbulb a blokk fajtája szerinti vaultba mutat (7.2).
- **Ár, csere:** változatlan (9., 3.2).
- **Hibaelemzés és follow-up:** ugyanúgy működik; a follow-up mixed lap, és örökli a két témát. Az elemzés egy számozott listát kap: előbb a nyelvtani pontok, utána a szavak (a minta `points`-a ebben a számozásban, legfeljebb 24). A follow-up blokkjai bármilyen arányban lehetnek grammar vagy vocab (a hibák lehetnek csak egyfajták); az űrlap az eredeti lap blokkjaival és fajtáival töltődik elő; a promptban a mintához tartozó pontok és szavak névvel szerepelnek, nem számmal.
- **Saját anyag (5.5):** egyfajtájú marad, mixed lap belőle nem készül.

## 6. Generálás és minőség

A minőséget a tulajdonos mintablokkjai adják: minden generáláshoz a rendszer kikeresi a feladattípushoz és szinthez legjobban illő 1–2 mintát, és a promptba teszi. Ez a tényleges RAG, a készlet gyorsítótárként működik.

### 6.1 Mintablokkok

- Ugyanabban a sémában vannak, mint a generált blokkok, így a modell a kimenet alakját is belőlük tanulja.
- Induláshoz feladattípusonként legalább 1 minta grammarból és vocabból: 14 mintablokk 4 mintafeladatlapon (`samples/`; egy lap egy fajtájú és legfeljebb 6 blokkos, ezért 14 blokk legalább 4 lap). Átnézésre: `npm run samples:review` → `docs/samples-review.md`.
- Az admin felületen egy jól sikerült generált blokk mintává léptethető elő.

### 6.2 Egy blokk generálása

1. A function összerakja a promptot: szabályok (verziózott fájl, `functions/prompts/<id>.md`), témamag, 1–2 minta, a kulcs meglévő verzióinak mondatai azzal, hogy ne ismételje.
2. Gemini-hívás kötött sémájú JSON-válasszal (a feladattípus `SCHEMA`-ja; a QotD/Potluck hívásformája).
3. Automatikus ellenőrzés: séma, `check()`, nincs ismétlődő mondat a korábbi verziókkal.
4. Hibánál egy újrapróbálkozás. Ha az is elbukik, a tanár hibaüzenetet kap, a kredit visszaíródik.
5. A jó blokk aktív verzióként bekerül a készletbe.

Modell: `gemini-3.8-flash`, egyetlen konstans a `functions/llm.js`-ben (hub-szabály: nem cseréljük, ha nem elérhető, a hívás `ModelUnavailableError`-ral bukik, helyettesítő nincs). Az emulátorban alapból mock fut (ingyenes); valódi hívás `WS_MOCK_MODEL=false`-szal. Minden hívás naplósort ír (`ws-model`: lépés, próbálkozás, tokenek) – ebből mérjük az F2-ben a blokkonkénti költséget.

### 6.3 Tartalmi szabályok a promptban

- Minden mondat új, természetes, és a megadott szint szókincsén marad.
- A beírós feladatoknál a modell minden elfogadható választ felsorol (például összevont és teljes alak).
- A feleletválasztósnál a rossz opciók valós diákhibákat tükröznek, és egyik sem védhető helyesként.
- A tartalom angol nyelvű (nemzetközi piac).

### 6.4 Hibás tartalom

A tanári előnézetben minden blokkon „Report a problem” gomb (`wsReport` callable). A jelentés az admin felületre kerül; 3 különböző tanár jelentése után a verzió automatikusan kikerül a forgásból (`flagged`), amíg az admin meg nem nézi.

## 7. Megjelenítési réteg

A kinézet és a gamifikáció nem része a készletnek: egyetlen megjelenítő (`public/js/sheet/`) rajzolja ki a blokkok JSON-ját a tanár beállításaival. Ugyanaz a blokkverzió bármelyik kinézettel és játékmóddal kiadható, újragenerálás nélkül, és a kiadott lap kinézete utólag is átállítható, kredit nélkül.

### 7.1 Gamifikáció

A három lehetőség jelölőnégyzet: bármelyik bekapcsolható a többi mellé, és ha egyik sincs bekapcsolva, a lap sima önellenőrző lap pontszámmal (eldőlt 2026-11-28, 14/6).

| Lehetőség | Mit lát a diák | Mit állít be a tanár |
| --- | --- | --- |
| Streak | Számláló az egymás utáni helyes válaszokról; a cél elérésekor megnyílik a jutalom | a cél hosszát és a jutalmat: szöveg, kép vagy link |
| Szintlépés | XP minden helyes válaszért, szintlépés a küszöböknél | semmit, a küszöbök a lap hosszához igazodnak |
| Trófeagyűjtés | Trófeák teljesítményekért (hibátlan blokk, a teljes lap befejezése…) | semmit, a trófeakészlet közös |

A visszajelzésekben a birka kabala szerepel (szintlépés, trófea, streak), a kinézethez igazodó színben.

Részletek (eldőlt 2026-11-28, F7):

- **Streak:** a lap blokkonként ellenőriz, ezért a számláló az ellenőrzéskor, elemsorrendben lép; rossz vagy üres válasz nullázza, a blokkok között megy tovább (ellenőrzési sorrendben). A cél elérésekor felugrik a jutalom, utána a lap sávjából bármikor újranyitható. Újratöltés után a mentett blokkokból számolódik újra; új próbálkozás nulláról indul.
- **Elemenkénti ellenőrzés bekapcsolt streaknél (eldőlt 2026-11-28, András):** a blokk „Check answers” gombja helyett minden elemnek saját pipa gombja van (a soros típusoknál az elem alatt, a szöveges típusoknál – text-gap, chips – a kitöltött hiány mellett). Rossz válasznál az elem kereszttel jelölődik, a helyes megoldás nem látszik, a diák javíthat; a második rossz próba után szem gomb jelenik meg, amellyel a megoldás felfedhető (az elem ezzel lezárul). Helyes válasz lezárja az elemet. A blokk akkor mentődik, amikor minden eleme lezárult; a tanár pontja, a „Most missed” és a hibaelemzés **az első próbát** kapja. A rossz próba nullázza a streaket; a javított válasz nem lépteti, 5 XP-t ér (az első próbás 10 helyett), és a Comeback trófeát adja; a felfedett válasz semmit nem ér. Streak nélkül marad a blokkonkénti ellenőrzés.
- **Szintlépés:** minden helyes válasz 10 XP; 5 szint: Lamb, Woolly, Fluffy, Flock leader, Golden fleece, a lap legnagyobb XP-jének 0, 15, 35, 60 és 85%-ánál, így a hibátlan lap eléri az utolsót.
- **Trófeák (8):** First correct answer; Flawless task (blokkonként egy); Finished sheet; Perfect sheet; 5 in a row; 10 in a row; Comeback (helyes válasz egy rossz után); Curious mind (a lightbulb vagy a vault megnyitása; csak bekapcsolt vaultnál).

A streak-jutalom a tanár feladatlapjához tartozik. Képes jutalom: kliensoldali WebP-konverzió (a hub admin mintája), legfeljebb 2 MB, Storage `ws/rewards/{uid}/{worksheetId}.webp`; a storage-szabály a hub `storage.rules`-ában (írni csak a lap tulajdonosa tud, WebP-t, legfeljebb 2 MB-ot; olvasni csak ő). Új lapnál a kép a lap létrejötte után töltődik fel; a `wsUpdateWorksheet` ellenőrzi a fájlt, és a tokenes letöltési linket a lapra írja (`reward.image`), a diák ezt kapja a `wsOpenEdition`-ben. Ha a tanár másik jutalomra vált vagy törli a lapot, a fájl törlődik (F7). A link új lapon nyílik (`rel="noopener"`), csak `https://`.

### 7.2 Grammar és Vocab vault (eldőlt 2026-11-28)

A tanár bekapcsolhatja a lapon (ingyenes, mint a többi megjelenési beállítás). Grammar lapnál Grammar vault, vocab lapnál Vocab vault, mixed lapnál mindkettő (5.6); a minta az `interactive-grammar-game` skill (teacher-skills repó).

- **Tartalom:** a lap témájának és szintjének témamagja (5.4) – grammarnál a számozott pontok (cím, szabály, példák), vocabnál a szókártyák (szó, jelentés, példamondat). Témánként és szintenként egyszer generálódik, közös, kredit nélkül; nem blokkonként.
- **Kötés:** minden feladatelem `points` mezője (4.2) megmondja, mely bejegyzés(eke)t teszteli; a lightbulb az elem mellett ezt nyitja meg. A vault-aloldal a teljes témamagot mutatja.
- **Ütemezés:** a séma, a témamag és a konfigurátor-kapcsoló az F4-ben készült el (így minden azóta generált blokk kötött); a diákoldali vault-aloldal és a lightbulb az F7-ben.
- **A diák hozzáférése (eldőlt 2026-11-28):** a kiadás (F5) bekapcsolt vaultnál a lap mellé másolja a témamag vault-részét (`wsEditions/{id}.vault`: grammarnál a pontok, vocabnál a szókártyák; a lap témája és szintje szerint). A diák a kiadással együtt kapja meg, kitöltés közben nincs külön hívás, és a `wsTopics` zárt marad előtte. Mivel a témamag nem változik, a másolat sem évül el; ha a tanár a kiadás után kapcsolja be a vaultot, a következő kiadásba kerül bele.
- **Megjelenés (eldőlt 2026-11-28, F7):** a lap sávjában „Grammar vault” / „Vocab vault” gomb → teljes képernyős aloldal (Back gombbal és a telefon vissza-gombjával vissza, a beírt válaszok megmaradnak). Az elem melletti lightbulb kis ablakban csak a hozzá tartozó 1–2 bejegyzést mutatja, alján „Open the vault”.
## 8. Megosztás és eredmények

A diák a linkre kattint, becenevet ír, kitölti a lapot; a tanár a saját felületén látja az eredményt.

### 8.1 Kiadás

- A kiadás kétféle, a hub többi appjának szobás mintájára (eldőlt 2026-11-28):
  - **Szoba** („Open a room”): órára; 24 óráig nyitva, vagy amíg a tanár be nem zárja.
  - **Házi feladat** („Homework”): a tanár megadja, hány napig elérhető (1–30, alapból 7); addig nyitva, vagy amíg be nem zárja.
- Egy feladatlapból több szoba és házi is nyitható, mindegyik saját kóddal (`worksheep.mrandrewshub.com/w/<kód>`, 5 karakter, `wsCodes`) és szabadon beírható címkével. A kiadás az egyetlen egység, amelyhez eredmények tartoznak; ezek a bezárás után is megmaradnak.
- Új kiadás ingyenes.
- A bezárt vagy lejárt kiadás nem nyílik újra (a diák a „lezárva” üzenetet és a saját pontját látja); újra használni új szobával vagy új házival lehet, új kóddal. A kód csak a nyitott kiadások között egyedi: bezárás vagy lejárat után új kiadás megkaphatja. A lejárathoz nincs ütemezett function: minden diákhívás a `closesAt`-et nézi. A címke bezárás után is átírható.
- Szoba nyitásakor a QR-kód rögtön nagyban jelenik meg (kivetítéshez).
- QR-kód a linkhez: a Hubbaloo mintája (`qrcode-generator@1.4.4` a jsDelivrről, SRI-vel, csak a tanári oldal tölti be); kattintásra nagyban, a kóddal és a linkkel, kivetítéshez (eldőlt 2026-11-28).
- A főoldalon kódmező: a diák a táblára írt kódot is beírhatja, ugyanoda visz (`/w/<kód>`; Cloudflare Pages: `public/_redirects`) (eldőlt 2026-11-28).

### 8.2 Kitöltés

- A becenév mellett rövid figyelmeztetés: ne teljes nevet adjon meg.
- Belépés: anonim Firebase Auth (a böngésző megőrzi, így újratöltés után ott folytatja, ahol abbahagyta); ez az eszközazonosító. Anonim fióknak nem jön létre `users/{uid}` dokumentum.
- Az eredmény blokkonként mentődik a `wsSaveBlock` callable-lel: a function ellenőrzi, hogy a kiadás nyitott, és a tárolt megoldókulcsból újraszámolja a pontot, így a tanárnál látott eredmény nem hamisítható. Azonnali visszajelzés a böngészőben (`score()`).
- Sebességkorlát: kiadásonként legfeljebb 200 kitöltés, egy eszközről percenként legfeljebb 30 mentés.
- Callable-ök: `wsOpenEdition` (kód → a lap a kulccsal, a kiadás állapota, az eszköz utolsó kitöltése), `wsStartAttempt` (becenév, új vagy folytatott kitöltés), `wsSaveBlock` (egy blokk; egy mentett blokk nem írható felül).
- Többszöri kitöltés (14/7, eldőlt 2026-11-28): a kész lap alatt „Try again” új kitöltést indít ugyanazzal a becenévvel; amíg egy kitöltés nincs kész, újratöltéskor az folytatódik. Azonos becenév egy másik eszközről „(2)”, „(3)” … jelölést kap.

### 8.3 Tanári eredménynézet

Kiadásonként táblázat: becenév, összpontszám, blokkonkénti pontszám, kitöltési idő, állapot (folyamatban vagy kész). Alatta a legtöbbször elrontott feladatok listája. CSV-export; egy-egy sor törölhető (például sértő becenév miatt).

Egy sor egy eszköz (diák): a táblázat az első kitöltést mutatja, mellette a legjobb összpontszámot és a próbálkozások számát (14/7). A legtöbbször elrontott feladatok az első kitöltésekből számolódnak. A sor törlése az eszköz összes kitöltését törli, és felszabadítja a becenevet (`wsDeleteAttempt`). A CSV-ben a képletnek látszó szöveg (`=`, `+`, `-`, `@`) elé aposztróf kerül (eldőlt 2026-11-28).

### 8.4 Hibaelemzés

A tanár egy kiadás eredménynézetében 1 kreditért elemzést kér (`wsAnalyze`), az összes kitöltésre. A Gemini a hibás válaszokat a beírt rossz megoldásokkal kapja meg, és kötött sémában adja vissza:

- a tipikus hibamintákat (például „have és has keverése egyes szám harmadik személyben”),
- mintánként az érintett diákok számát és beceneveit,
- 2–3 példát a tényleges rossz válaszokból,
- mintánként egy rövid tanítási javaslatot.

Az elemzés a kiadás mellé tárolódik, újbóli megnyitása ingyenes. Mindig MI-hívás, készlet nincs. A diákok beírt szövege a promptban anyag, nem utasítás (hub biztonsági audit A-4 mintája).

Részletek (eldőlt 2026-11-28, F6):

- Diákonként az első kitöltés számít, mint a „Most missed”-nél; a félbehagyott kitöltés mentett blokkjai is. Legalább 3 befejezett első kitöltés kell (14/3); kevesebbnél és hibás válasz nélkül a function kredit levonása előtt elutasít. Az üres válasz nem kerül az elemzésbe.
- Új kitöltések után új elemzés kérhető, újabb 1 kreditért; a korábbiak megmaradnak, és ingyen megnyithatók (14/2).
- A becenevek nem mennek a modellhez: a diákok „S1”, „S2” … jelet kapnak, az azonos rossz válaszok csoportja azonosítót („w1” …). A modell csak mintát nevez meg, csoportokat választ és tippet ír; az érintett diákokat, a beceneveket és a példákat a function a tárolt válaszokból számolja, így ezek mindig valósak. A diák szövegéből a `<` és `>` kimarad.
- Ha a tanár töröl egy sort (8.3), a becenév a tárolt elemzésekből is kikerül; a diákszám marad.
- Kód: `engines/analysis.js` (tiszta, tesztelt), `functions/analysis.js`, promptok: `system-analysis.md`, `analysis.md`.

### 8.5 Follow-up feladatlap

A kész elemzésből további 1 kreditért follow-up lap kérhető (`wsFollowUp`), amely a feltárt hibamintákat gyakoroltatja; ugyanaz a 7 típus, megjelenítő és megosztás. Egyedi tartalom: a tanár saját lapja, nem kerül a közös készletbe, a verziószabályok nem vonatkoznak rá; a mintablokkok és az automatikus ellenőrzés itt is működnek.

Részletek (eldőlt 2026-11-28, F6):

- A tanár az elemzés alatt bejelöli, mely mintákat gyakoroltassa (alapból mind), és összeállítja a blokkokat, mint a konfigurátorban (3–6, sorrend); a lista az eredeti lap blokktípusaival előtöltve.
- Szint, fajta, téma és kinézet (kinézet, játék, vault) az eredeti lapé; cím „Follow-up: <az eredeti címe>”. A blokkok a témamagból dolgoznak (vault-hivatkozással), és nem ismétlik az eredeti lap mondatait.
- A follow-up lapon nincs blokkcsere és „Report a problem” (nincs a készletben); kinézet, cím, megosztás és eredmények ugyanúgy működnek.
- Prompt: `follow-up.md` (a `block.md` kérése a gyakoroltatandó hibákkal).

### 8.6 Ügynökmód (Agents) (2026-12-09, F11)

Osztálytermi titkosügynök-játék egy szoba (8.1) köré. A diákok a lapot töltik ki, közben két titkos csapatban gyűjtik a pontot, és az osztályteremben adott jelekből próbálják kitalálni, ki kivel van. A feladatlap, a blokkok és a pontozás ugyanazok; a játék egy réteg a szobán. Kitöltés közben nincs MI (2. alapelv): a küldetések és a kódszavak beépített listából jönnek. Ingyenes, mint a többi kiadási beállítás.

**Indítás**

- A tanár szobanyitáskor bekapcsolja az „Agents” módot, és beállítja: a blokk sikerküszöbét (alapból 70%), a játék végét (időre, percben; vagy amíg mindenki be nem fejezi a lapot), a küldetések közti szünetet (alapból 2 perc) és a bekapcsolt küldetéseket.
- A diák a szokásos módon lép be; a becenév mezőnél ügynökmódban: „Use a name your classmates know you by.”
- Várakozó képernyő (kivetítve a QR-kóddal és a belépett nevekkel); a tanár a „Start” gombbal indít. Legalább 6 belépett diák kell.
- **Csapatbeosztás:** indításkor véletlenszerűen, két egyenlő csapat (Red, Blue; páratlan létszámnál az egyik eggyel nagyobb). Indítás után belépő diák a kisebb csapatba kerül. Minden diák csak a saját csapatát látja.

**Feladatok**

- Egy blokk két pont a csapatnak, ha a blokk eredménye eléri a küszöböt (a feladat súlya a legnagyobb; András döntése az első éles próba után, 2026-12-10).
- Ügynökmódban a 7.1 gamifikációja (streak, szintlépés, trófeák) nincs, a lap blokkonként ellenőriz; egy beadott blokk nem ismételhető, a diák továbblép (ahogy a 8.2-ben: mentett blokk nem írható felül).
- Minden 2. sikeres blokk után a diák egy vádjelvényt kap. A jelvények gyűlnek.

**Vád**

- Egy jelvényért a diák megvádolhat egy még le nem leplezett társat azzal, hogy a másik csapatba tartozik (a vád mindig erről szól).
- **Helyes vád:** a vádló csapata +1 pont; a célpont lelepleződik: mindenkinél véglegesen bekerül a saját csapatába a csapattáblán, a kivetítőn név nélküli hír („An agent has been unmasked.”). A vádló neve nem derül ki.
- **Téves vád:** a vádló csapata −1 pont; csak a vádló tudja meg, hogy a célpont csapattárs (zárolva bekerül a csapattáblájára).
- A jelvény mindkét esetben elfogy. Ugyanazt a célpontot egy vádló egyszer vádolhatja. Vádolni a játék végéig lehet (eldőlt 2026-12-09). Mindenki végig dolgozik és szerez pontot.

**Küldetések**

- Egy küldetésben két diák vesz részt. **Jeladós küldetés:** a jeladó értesítést kap („Sneeze once.”), és nem tudja, ki figyeli. A megfigyelő értesítést kap („A teammate will sneeze.” vagy „Someone from the other team will sneeze.”), és a jel után a névlistából kiválasztja a jeladót.
- A rendszer nem ellenőrzi a jelet: a küldetés akkor sikeres, ha a megfigyelő a jeladót nevezi meg (találgatással ennek esélye kb. 1 a létszámhoz).
- **Pontozás:** ha a megfigyelő csapattárs, a csapat +2; ha ellenfél, az ő csapata +1, és megtudja, ki a jeladó. Rossz név vagy kimaradt jel: 0. A jeladónál ezért valódi döntés, hogy teljesíti-e.
- A megfigyelő helyes választása zárolva bekerül a csapattáblájára, a megfelelő csapatba.
- A jeladó utólag név nélkül megtudja az eredményt: „A teammate spotted you. +2” vagy „The other team spotted you.” Ha nem sikerült, nem kap üzenetet.
- **Lookout** (eldőlt 2026-12-09): két diák egyszerre kapja: „Someone is secretly watching you. Spot them first.” Egyik sem tudja, hogy a másik csapattárs vagy ellenfél. Mindkettőnek egy tippje van a névlistából. Aki előbb nevezi meg helyesen a másikat, nyer: a csapata +1, és a másik zárolva bekerül a csapattáblájára (csak az övére; más nem tud meg semmit, a kivetítőn sincs hír). A másik ekkor ezt kapja: „Too late. You were spotted.” (ki és melyik csapat, nem derül ki). Rossz tipp: a tipp elveszett, a másik még nyerhet. Ha egyikük sem talál a megnevezési időn belül, mindketten: „The trail went cold.”
- **Idők:** a jelre kb. 30 másodperc, a megnevezésre a jel ideje után kb. 1 perc; mindkettő beállítható. A nevek csak a jel ideje után választhatók (Lookoutnál is), hogy senki ne kattintson vaktában (2026-12-10).
- **Indulás:** blokkbeadáskor (`wsSaveBlock`); egyszerre legfeljebb egy küldetés fut, a következő a tanár által beállított szünet (alapból 2 perc) után indulhat. A jeladó és a megfigyelő a le nem leplezett, az utolsó percekben aktív diákok közül kerül ki; azt, hogy barát vagy ellenfél, a rendszer véletlenszerűen dönti el.
- **Küldetéslista** (a tanár egyenként kapcsolja, a 15. alapból ki van kapcsolva): 1. Lookout (lásd fent); jelek: 2. kérdezd meg a tanártól, mit jelent egy szó a feladatodban; 3. kérd meg a tanárt, hogy nézze meg az egyik válaszodat; 4. kérd meg a tanárt, hogy magyarázzon el egy nyelvtani szabályt (csak grammar és mixed lapon); 5. tüsszents; 6. köhögj kétszer; 7. dobj ki valamit a szemetesbe; 8. ejtsd le a tolladat, és vedd fel; 9. nyújtózz nagyot; 10. ásíts; 11. igyál a kulacsodból; 12. kérj kölcsön valamit valakitől; 13. nézz ki az ablakon; 14. igazítsd meg a hajad vagy a ruhád; 15. egyél valamit úgy, hogy a tanár lássa.
- A tanárhoz intézett kérdéseknél a megfigyelő értesítése megmondja a kérdés fajtáját („… will ask the teacher about a word.”, „… to check an answer.”, „… about a rule.”). A nyelvet a küldetés nem írja elő: a diák úgy kérdez, ahogy az órán szokás.
- A mozdulatoknak és a kérdéseknek természetesnek kell tűnniük, hogy ne legyen biztos, játékból történtek-e.

**Csapattábla**

- A diák privát táblája: minden társat Red, Blue vagy „?” csoportba húzhat, bármikor. A küldetésből és a téves vádból biztosan tudott nevek zárolva, a leleplezett ügynökök mindenkinél zárolva szerepelnek.
- A játék végén minden helyes besorolás +1, minden téves −1 a csapatnak, a „?” 0, így a vaktában tippelés nem éri meg (2026-12-10); a vádban leleplezett ügynökök nem számítanak (róluk mindenki ugyanazt tudja), a küldetésből tudottak igen.

**Vége és pontszám**

- A játék véget ér a beállított idő leteltével, vagy amikor minden diák befejezte a lapot; a tanár bármikor lezárhatja.
- Csapatpont = 2 × sikeres blokkok + küldetések + vádak + a csapattábla eredménye. Eltérő létszámnál a kisebb csapat pontja a létszámaránnyal szorzódik (egészre kerekítve).
- A végén mindenki látja a két csapat teljes névsorát és a pontok bontását.

**Kivetítő (tanári nézet)**

A két csapat pontja, a hátralévő idő, név nélküli hírek („An agent has been unmasked.”, „A signal was received.”), Start és End gomb. Nevet és csapattagságot nem mutat. A szoba eredménynézete (8.3) a szokásos, a végén egy csapatoszloppal.

**Megvalósítás (F11, 2026-12-09; egy sorban visszafordítható döntések)**

- Logika: `engines/agents.js` (tiszta), `functions/agents.js` (`wsAgentControl`: Start, End, tick; `wsAgentAct`: seen, accuse, name, board); a blokkpont és a küldetésindítás a `wsSaveBlock` tranzakciójában, a csatlakozás a `wsStartAttempt`-ben, a szoba bezárása lezárja a játékot (`wsUpdateEdition`), a sortörlés kiveszi a diákot a játékból (`wsDeleteAttempt`). Ütemező nincs: a lejárt küldetés és az idő vége a következő hívásnál zárul (a diákoldal 30 másodpercenként jelentkezik, a kivetítő 5 másodpercenként).
- Beállítások és alapértékek: küszöb 50–100% (70), vége 5–120 perc (30) vagy „When everyone has finished”, szünet 1–10 perc (2), jel 15–120 mp (30), megnevezés 30–180 mp (60). Az első küldetés a Start után egy szünetnyivel indulhat. Aktív diák: az utolsó 3 percben jelentkezett.
- Ügynökmódban egy kitöltés van (nincs „Try again”), a pont csak az első kitöltésből jön. A Start előtt a lap rejtve van (várakozás).
- A rossz megnevezés a jeles küldetést lezárja (egy név). A leleplezett diák kikerül a futó küldetésből; ő is vádolhat. A diák nem vádolhatja azt, akit biztosan csapattársnak tud (zárolt).
- Élő pontszám a kivetítőn nyers; a létszámarányos szorzás csak a végén. A téves vádból zárolt név a csapattáblán pontot ér (nem „vádban leleplezett”).
- A lap kinézete ügynökmódban is a tanár választása; a 7.1 gamifikáció kikapcsol, a vault marad.
- Képek: `public/img/art/` (a tulajdonos képei, `npm run build:art`): ügynök, csapatcímerek, vádjelvény, leleplezés, távcső, jeladó, főhadiszállás (a várakozó kivetítő háttere), ünneplés.
- **A diák képernyője (2026-12-10, az első éles próba után):** a csapat soha nem látszik magától, mert a szomszéd leolvashatja: a felső sáv semleges, a csapat csak a „Hold to see your team” gomb nyomva tartásáig jelenik meg; a sáv nem ragad. Az üzenetekben nincs név (a név a csapattáblára kerül zárolva). A küldetés a képernyő alján egy csík, érkezéskor egyszer kinyílik, a diák összecsukhatja; a megfigyelőnél a nevek a jel ideje után nyílnak, akkor a csík jelez.
- **How to play** (András szövege): „You are on a secret team.” / „Get double points by completing exercises.” / „Now and then you get a mission: give or spot a signal. Complete it to score more points for your team, but be careful, you might get exposed.” / „Try to identify your teammates and opponents for more points.” A kivetített váróban képekkel („Read these four lines to the class before you start.”), és a diák telefonján, amíg vár.

## 9. Kreditek

Egy feladatlap 1 kredit, akár készletből jön, akár frissen készül; a tanár nem látja a különbséget. A hub kreditrendszere adja (`settings/credits.prices`), az app csak levon.

| Művelet | Árlistakulcs | Ár |
| --- | --- | --- |
| Feladatlap generálása | `worksheep/worksheet` | 1 kredit |
| Hibaelemzés egy kiadásra | `worksheep/analysis` | 1 kredit |
| Follow-up feladatlap | `worksheep/follow-up` | 1 kredit |
| Blokkcsere az előnézetben (3.2) | `worksheep/regenerate` | laponként 2 ingyen, utána cserénként 1 kredit |
| Feladatlap saját anyagból (5.5, csak Hub pass-szal) | `worksheep/source` | 2 kredit |
| Saját anyag beolvasása (5.5) | – | ingyenes (sebességkorláttal) |
| Témaillesztés (saját téma) | – | ingyenes |
| Új kiadás, kinézet vagy gamifikáció módosítása, eredmények, export | – | ingyenes |
| Sikertelen generálás vagy elemzés | – | visszaírva, nettó 0 |

A fix ár mellett a blokkok száma határozza meg egy friss lap költségét: 6 blokknál legfeljebb 6 generálás (+ esetleg 1 témamag) jut 1 kreditre. Mért költség (F2): blokkonként kb. $0.019, 2027-től $0.038; egy kredit €0.09–0.12. Egy friss 6 blokkos lap 2 ingyenes cserével 2027-ben kb. $0.30, egy kredit áránál több; ezt a készletből kiszolgált lapok hozzák vissza (a készletarányt a `wsStats` méri, 12.).

A levonás és a feladatlap mentése egy functionben fut: előbb levonás tranzakcióban, utána generálás, végül mentés; ha bármelyik lépés elbukik, a kredit visszaíródik. Nem fordulhat elő, hogy a kredit elfogy, de a lap nem jön létre.

Hub pass szerepe (eldőlt 2026-11-28, 14/11): a hibaelemzés (8.4) és az arra épülő follow-up lap (8.5) csak Hub pass-szal kérhető (entitlements `worksheep` vagy `all`, a hub `shared/entitlements.js` szerint; a function is ellenőrzi), és Hub pass-szal is kreditbe kerül (1-1). Minden más mindenkinek elérhető. Hub pass nélkül az eredménynézetben a „Mistake analysis” helyén egy sor a Hub passról, link a hub árlistájára.

## 10. Adatmodell

Firestore a közös `mrashub` projektben, `ws`-előtaggal (a Hubbaloo/Potluck mintájára). A rules-blokk a hub `firestore.rules`-ában él (`// ---- Worksheep` … `// ---- end Worksheep`); az itteni másolat csak az emulátornak kell, innen rules nem telepíthető (`deny-deploy` predeploy).

| Gyűjtemény | Mit tárol | Fő mezők | Ki írja / olvassa |
| --- | --- | --- | --- |
| `wsTopics/{id}` | Témakatalógus | kind, name, aliases[], levels[], seeds{<szint>} (a vault tartalma is, 5.4, 7.2), status (approved, private, banned), owner | function ír; belépett tanár olvassa az `approved`-ot és a saját `private`-ját |
| `wsSamples/{id}` | Mintablokkok | type, kind, level, block, active | function (admin-callable) ír; kliens nem olvassa |
| `wsBlockKeys/{key}` | Blokk-kulcsok | level, kind, topicId, type, contextTopicId (csak mixed grammar blokk, 5.6), activeCount | function ír; tanár olvassa |
| `wsBlockKeys/{key}/versions/{v}` | Blokkverziók | block, status (active, retired, flagged, banned), reports, createdAt, model, promptVersion | function ír; tanár és a kiadás diákja olvassa |
| `wsSeen/{uid}` | Mit kapott már a tanár | keys{<key>: [verzióazonosítók]} | function ír; nem olvassa kliens |
| `wsWorksheets/{id}` | A tanár feladatlapjai | owner, title, level, kind (grammar, vocab, mixed), topicId, topic, contextTopicId és contextTopic (mixednél a vocab téma, 5.6), blocks[] (key + version + from, vagy follow-upnál és saját anyagnál maga a blokk), skin, game{streak, levels, trophies (mind logikai), streakGoal, reward{kind: text|link|image, text, url (linknél), image (képnél: a function által tárolt letöltési link)} – a cél és a jutalom csak bekapcsolt streaknél}, vault (logikai, 7.2), origin (pool, follow-up, source), source (follow-upnál: worksheetId, editionId, analysisId, patterns[] – a gyakoroltatott minták neve), seed (saját anyagnál és annak follow-upjánál: a jóváhagyott témamag, 5.5), sourceHashes (ugyanott: az anyag mondatainak ujjlenyomata a piszkozatból, hogy a csere és a follow-up is szűrje a másolást a 24 órás piszkozat után; szöveg nem; 2026-11-30), swaps (elvégzett blokkcserék száma, 3.2), swapLock (a futó csere zárja: id + at – laponként egyszerre egy csere fut, a generálás előtt foglalva; 6 perc után magától felold; 2026-11-29), editions (kiadások száma, F5 tartja karban), lastAttemptAt (F5), createdAt, updatedAt | function hozza létre; a tulajdonos olvassa; címet, kinézetet, játékot `wsUpdateWorksheet`, törlést `wsDeleteWorksheet` |
| `wsEditions/{id}` | Kiadások (szoba vagy házi) | worksheetId, owner, label, code, mode (room, homework), days (házinál), openedAt, closesAt, closedAt, status (open, closed; nyitott csak `closesAt` előtt), blocks[] (a lap blokklistája a kiadáskor), max, vault (a témamag vault-részének másolata, ha a lapon be van kapcsolva, 7.2), agents (igaz, ha ügynökmódos szoba, 8.6), analyses, lastAnalysisAt (F6), attempts (indított kitöltések, a 200-as korláthoz), finished, nicks{<deviceUid>: becenév}, lastAttemptAt (a teljes törlés után nincs), purgedAt (a 12 hónapos takarítás után), createdAt | function ír (`wsCreateEdition`, `wsUpdateEdition`, `wsDeleteAttempt`, `wsCleanup`); tulajdonos olvassa; diák a `wsOpenEdition`-ön át |
| `wsEditions/{id}/attempts/{deviceUid}_{n}` | Kitöltések | nickname, deviceUid, try (n), blocks{<i>: score, max, answers, wrong[], savedAt}, total, max, startedAt, finishedAt, deleteAt | function ír; tulajdonos olvassa |
| `wsEditions/{id}/analysis/{a}` | Hibaelemzés (kiadásonként több is) | patterns[] (name, tip, points[], students, nicknames[], devices[], examples[]{block, item, text, answer, key, students, devices[]}, items[]{block, item}), tries, finished, groups, createdAt, createdBy, model, promptVersion, usage, creditLedgerId | function ír (`wsAnalyze`; sortörlésnél `wsDeleteAttempt`, lejáratnál `wsCleanup` kiveszi a becenevet, az eszközazonosítót és a csak az adott diák adta példát; ha a kiadásnak nem maradt kitöltése, `wsCleanup` törli); tulajdonos olvassa |
| `wsSources/{id}` | Saját anyag piszkozata (5.5) | owner, kind, level, title, seed, sentenceHashes, deleteAt (24 óra, TTL) | csak function (`wsReadSource` írja, `wsCreateWorksheet` olvassa); kliens nem olvassa |
| `wsEditions/{id}/agents/{deviceUid}` | Ügynökmód: egy diák állapota (8.6) | nickname, team (a váróban null), badges, good (sikeres blokkok), accused[], board{<uid>: red/blue}, locked{<uid>: red/blue}, mission (a diák nézete a futó küldetésről: role, text, until, pick), notes[] (az utolsó 8 üzenet), joinedAt, lastSeenAt | function ír; a diák a sajátját olvassa (14/16) |
| `wsEditions/{id}/game/state` | Ügynökmód: a játék közös állapota (8.6) | status (lobby, running, ended), settings{threshold, minutes, pause, signalSecs, nameSecs, missions[]}, kind (a lap fajtája), players{<uid>: becenév}, startedAt, endsAt, endedAt (ms), scores{red, blue}, revealed{<uid>: red/blue}, feed[]{type, at}, final (a végén: teams, breakdown, raw, factor, winner) | function ír; a tulajdonos és a játékban lévő diák (van `agents/{uid}`-ja) olvassa (14/16) |
| `wsEditions/{id}/game/secret` | Ügynökmód: amit csak function lát (8.6) | teams{<uid>: red/blue}, mission (a futó küldetés: id, kind, a, b, friend, startedAt, signalBy, nameBy, guesses), lastMissionAt, breakdown{red, blue: blocks, missions, accusations, board}, done{<uid>: true} | csak function |
| `wsCodes/{code}` | Rövid kód → kiadás (a legutóbbi, amelyik megkapta) | editionId, status, closesAt | function ír; bárki olvashat egy kódot |
| `wsReports/{key}__{version}__{uid}` | Hibajelentések (tanáronként és verziónként egy) | blockKey, version, reporter, note, status | function ír (`wsReport`); admin olvassa (F8) |
| `wsLimits/{id}` | Sebességkorlátok | count, deleteAt | csak function, TTL |

A készletből épülő feladatlap nem másolja a blokkok tartalmát, csak hivatkozik a verziókra (a verzió tartalma soha nem változik). A diák a lapot a `wsOpenEdition` callable-től kapja: a function a hivatkozott verziókat összeszedi, és a kiadás nyitottságát is ellenőrzi.

**Megőrzés:** a kitöltések 12 hónapig maradnak (Firestore TTL a `deleteAt` mezőn), lásd 14/8. A napi `wsCleanup` (ütemezett, 03:30 Europe/Budapest, europe-west1; biztonsági audit 2026-11-29, X-3) befejezi: ha egy eszköznek nem maradt kitöltése, a becenév kikerül a `nicks`-ből és az elemzésekből (az eszközazonosítóval és a csak általa adott hibás válasszal együtt); ha a kiadásnak egy sem maradt, az elemzései törlődnek, a `nicks` kiürül, a `lastAttemptAt` törlődik, `purgedAt` kerül rá. A még le nem futott TTL helyett a lejárt kitöltést is törli. Lekérdezés: `lastAttemptAt` szerint, lapozva; egy kiadást csak a nyitása + 12 hónap és az utolsó kitöltése + 12 hónap között olvas. A 12 hónap után a diákról nem marad semmi; a tanár lapja, a kiadás és a darabszámok maradnak. Ügynökmódos szobánál a játék dokumentumai (`game/*`, `agents/*`: becenevek, csapatok, táblák) a kiadás első takarításakor törlődnek (F11).

**Kapcsolat a hub fióktörlésével:** a hub `functions/user-data.js` `OWNED` listájába: `wsWorksheets` (owner), `wsEditions` (owner, alkollekciókkal, `also`: `wsCodes/<code>`); `BY_UID`: `wsSeen`; a Storage `ws/rewards/<uid>/` mappa; a `wsReports` jelentője névtelenítve marad, a `private` témák tulajdonosa törlődik. Ugyanez adja az adatexportot.

## 11. Arculat

### 11.1 Tanári felület

A tanári felület (belépés, konfigurátor, saját lapok, eredmények, admin) **a hub arculatát** kapja: a hub `shared/tokens.css` és `base.css` másolata (`npm run sync:hub`), Fredoka / Caveat Brush / Shantell Sans, cream háttér, board-green fejléc, sárga fő gomb, pirula gombok, árnyék és színátmenet nélkül, Tabler Icons outline. A hub logójele helyén a Worksheep kabala-logó áll; a fejlécben „Worksheep” felirat, mellette kis „by Mr. Andrew's Hub” utalás. A fejléc jobb felső sarkában a hub közös fiókmenüje (`public/js/hub/account-menu.js`, a hub `shared/account-menu.js`-ének másolata, `npm run sync:hub`): az avatár, rajta a „Your account” / „Settings” (hub) és az egyetlen „Sign out”, amely a landingre (`/`) visz vissza.

### 11.2 Kinézetek a feladatlapon (6)

A kinézet a diák által látott lapot és a tanári előnézetet szabja. Technika: témacsomag = CSS-változókészlet egy `[data-skin="<id>"]` szelektoron (`public/css/skins/<id>.css`) + háttér + ikon- és kabalaszín; az elrendezés, a betűméret-skála és a vezérlők minden kinézetben azonosak, így a megjelenítő kinézetfüggetlen. Mindegyik kinézetnek telefonon, WCAG AA kontraszttal kell működnie.

| Azonosító | Kinézet | Állapot |
| --- | --- | --- |
| `hub` | Hub – a hub arculata (alapértelmezett) | rögzítve |
| `notebook` | Notebook – kockás füzetlap, kék tinta, sárga kiemelés | választva (F7) |
| `comic` | Comic – vastag kontúr, raszterpontok, kemény árnyék | választva (F7) |
| `meadow` | Meadow – ég, felhők, domb, pasztell (fiatalabbaknak) | választva (F7) |
| `night` | Night – sötét, nagy kontrasztú (esti házihoz) | választva (F7) |
| `arcade` | Arcade – pixeles, neon, retró (kamaszoknak) | választva (F7) |

Jelöltek a választáshoz (az F7-ben látható változatokból dönt a tulajdonos): *Notebook* (kockás füzetlap, kék tinta, ceruzás kiemelés), *Comic* (vastag kontúr, raszterpontok, buborékok – a gamifikációhoz illik), *Meadow* (birkás rét, felhők, lágy pasztell – A1–A2-re, fiatalabbaknak), *Night* (sötét, nagy kontrasztú – esti házihoz), *Arcade* (pixeles, retró – kamaszoknak). A hub-szabályok (nincs árnyék, nincs színátmenet) csak a `hub` kinézetre kötelezők.

F7: mind az 5 jelölt elkészült (`public/css/skins/<id>.css`: `notebook`, `comic`, `meadow`, `night`, `arcade`), megnézhetők a `/dev/skins.html`-en egy mintalapon, bekapcsolt játékkal és vaulttal; a kontrasztot a `tests/skins.test.mjs` méri (AA). A tulajdonos mind az 5 jelöltet megtartotta (eldőlt 2026-11-28), így 6 kinézet van.

### 11.3 Kabala és logó

Vicces birka kabala, amely a logó, az appikon, a favicon és a gamifikációs visszajelzések alapja. Az F0 része, a megjelenítő (F1) előtt kell. Követelmények: egyszerű, 16 px-en is felismerhető jel (fej), teljes alakos változat két pózzal (alap, örül – ugrál); SVG, kevés szín, a kinézetekhez átszínezhető (CSS-változós kitöltés). Eldőlt (2026-11-27): a tulajdonos ChatGPT-képéből (`design/`) SVG-be átrajzolva (`scripts/build-brand.mjs` → `public/img/brand/`); szemből látott birka, rózsaszínes arc és láb, krémszínű gyapjú, sötétzöld kontúr. A ceruzás és a trófeás póz elmaradt (nem lett jó); a trófea és a streak visszajelzése az örülő pózzal megy.

## 12. Admin felület

Az app saját adminja a tanári oldalon belüli nézet (`/teacher.html#/admin`, az „Admin” menüpont csak adminnak látszik; eldőlt 2026-11-28, a Potluck mintája), a Potluck-döntés mintájára (a hub adminja csak fizetést, kreditet és regisztrációt kezel). Hozzáférés: a hub `settings/admins.emails` listája, minden írás admin-callable-lel.

- **Minták:** feltöltés (JSON, validálva), szerkesztés, kikapcsolás, generált blokk előléptetése mintává.
- **Témák:** katalógus szerkesztése, a beírt új témák jóváhagyása, összevonása meglévővel vagy tiltása. Összevonás (eldőlt 2026-11-28): a saját téma `merged` lesz (`mergedInto`), a neve a cél téma alternatív nevei közé kerül; a tanár későbbi kérései a cél témát kapják; a már kész lapok és blokkok változatlanok.
- **Hibajelentések:** a jelentett verzió megtekintése, tiltása vagy visszaengedése. Visszaengedéskor (eldőlt 2026-11-28) a verzió újra aktív, a számláló 0, a régi jelentések `dismissed` állapotba kerülnek; újabb 3 különböző tanár újra kivonja.
- **Készletáttekintő:** kulcsonként az aktív verziók száma, a készletből és a generálásból teljesített kérések aránya, napi generálásszám (`wsStats/{nap}` számlálók, function írja).

A készletből teljesített kérések aránya az app legfontosabb mutatója: ez mutatja, mennyi tokent spórol ténylegesen a rendszer.

## 13. Fejlesztési fázisok

Tizenkét fázis, mindegyik végén STOP-kapu a tulajdonos jóváhagyásával. A sorrend a legnagyobb kockázatot veszi előre: előbb a megjelenítő és a generálás minősége, utána a készlet és a többi funkció.

| Fázis | Mi készül el | STOP-kapu |
| --- | --- | --- |
| F0 Előkészítés | Repóváz (Potluck-minta: `public/`, `engines/`, `functions/`, `scripts/serve.mjs`, `sync-hub.mjs`, `sync-engines.mjs`, `build-web.mjs`, `deny-deploy.mjs`, `tests/`), `npm run sync:hub` a hub tokenjeivel és `sso.js`-ével; **kabala és logó**; a blokk JSON-sémája a 7 feladattípusra; a tulajdonos mintablokkjai a sémában | Jóváhagyod a sémát, a mintákat és a kabalát |
| F1 Megjelenítő | A 7 feladattípus kirajzolása és önellenőrzése (`render`, `score`) kézzel írt JSON-ból, a `hub` kinézettel; `node:test` tesztek a pontozóra | Kipróbálod a mintáidat telefonon |
| F2 Generálás | `worksheep` functions-codebase, `llm.js`, promptok, automatikus ellenőrzés, mock és valódi hívás az emulátorban, kreditlevonás/visszaírás a hub mintájával, tokenköltség mérése, még készlet nélkül | Átnézel 20 generált blokkot, és megfelel a minőség |
| F3 Készlet | Témakatalógus (kezdő lista), saját téma 3 lépcsője, témamag, az 5-ös és 10-es küszöb, `wsSeen`, nyugdíjazás | Szimulált kérésekkel ellenőrzöd a készletarányt |
| F4 Konfigurátor | Tanári belépőoldal (hub-minta, SSO), a hétlépéses folyamat, előnézet, hibajelentés gomb, saját feladatlapok listája | Végigmész a folyamaton tanárként |
| F5 Megosztás és eredmények | Kiadás és rövid kód, kitöltés becenévvel (anonim Auth, `wsSaveBlock`), eredménynézet, CSV-export, TTL | Próba egy valódi csoporttal |
| F6 Hibaelemzés és follow-up | `wsAnalyze`, `wsFollowUp` | Egy valódi kiadás elemzését és follow-upját átnézed |
| F7 Gamifikáció és kinézetek | Streak jutalommal (képfeltöltés), szintlépés, trófeák (kombinálhatók), a vault-aloldal és a lightbulb (7.2), az alternatív kinézetek (végül 5) | Kiválasztod a kinézeteket látható variációkból |
| F8 Publikálás | Admin felület; a hubban: rules-blokk, storage-szabály, TTL, `sso.js` `APP_ORIGINS`/`APP_NAMES`/`APP_PATHS`, `user-data.js`, `settings/credits` árlistasorok + `hub/js/pricing.js` címkék, hub-termék (`type: app`), Privacy-kiegészítés (diákbecenevek, Gemini, 12 hónap); aldomain (Cloudflare Pages + Auth Authorized domains); landing oldal (Pixel, OG-tagek); végigteszt mobilon és asztalon, nem-admin és diákfiókkal | Jóváhagyod az élesítést |
| F9 Saját anyagból | `wsReadSource` (kép- és PDF-bemenet a `llm.js`-ben, `source.md` prompt, másolásszűrés), `wsSources` piszkozat, `wsCreateWorksheet` `sourceId`-vel, `origin: source` lapok (csere, vault, elemzés, follow-up), feltöltés és jóváhagyó lépés a konfigurátorban, Hub pass-kapu; a hubban: `worksheep/source` árlistasor + `pricing.js` címke, `wsSources` a rules-blokkban (zárt) és TTL | Saját tankönyvoldalaidból (grammar és vocab, kép és PDF) készült lapokat átnézel |
| F10 Rendezés és mixed lap | a) Szintmappák és kereső a My worksheetsben, Rooms menüpont a nyitott kiadásokkal (3.1), csak front end. b) Mixed lap (5.6): konfigurátor két témával, blokkonként grammar vagy vocab, mixed grammar blokk saját kulccsal és a `block.md` új verziójával, mindkét vault, elemzés és follow-up | a) Átnézed a mappákat és a Rooms-ot a saját lapjaiddal; b) mixed lapokat átnézel |
| F11 Ügynökmód | 8.6: játékbeállítás szobanyitáskor, várakozó képernyő és Start, csapatbeosztás, blokkküszöb és vádjelvény, vád, küldetések (kiválasztás a `wsSaveBlock`-ban, megnevezés, időkorlát), csapattábla, vége és pontszám, kivetítőnézet, élő frissítés a diákoknál; a hubban: rules az új gyűjteményekre (14/16) | Próba egy valódi osztállyal |

Az F2 végére derül ki, hogy a minták elég jó minőséget adnak-e; ha nem, itt még olcsó változtatni a mintákon és a prompton.

A hub-oldali változtatások (rules, `sso.js`, `user-data.js`, árlista) a hub repójában, külön commitban és a hubról telepítve készülnek; az emulátoros fejlesztéshez addig az itteni másolatok elegendők.

## 14. Nyitott kérdések

Mindegyikhez javaslat tartozik; az első kettő költséget érint, a többi ráér az adott fázis előtt.

| # | Kérdés | Javaslat |
| --- | --- | --- |
| 1 | Hogyan működjön és mennyibe kerüljön az újragenerálás? | Eldőlt (2026-11-28): blokkcsere, készlet vagy generálás az 5.1 szerint, laponként 2 ingyen, utána cserénként 1 kredit (3.2) |
| 2 | Frissíthető-e a hibaelemzés, ha új kitöltések érkeztek? | Eldőlt (2026-11-28): igen, új elemzésként, újabb 1 kreditért; a korábbiak megmaradnak (8.4) |
| 3 | Hány kitöltéstől kérhető hibaelemzés? | Eldőlt (2026-11-28): legalább 3 befejezett (első) kitöltéstől (8.4) |
| 4 | Milyen nyelvűek az utasítások, kell-e magyar jelentés a vocabnál? | Csak angol; a magyar jelentés a nemzetközi piacon nem kell |
| 5 | Mely szintek legyenek? | A1–C1, C2 nélkül |
| 6 | Kombinálhatók-e a gamifikációs módok? | Eldőlt (2026-11-28): igen, jelölőnégyzetekkel, bármilyen kombinációban (7.1) |
| 7 | Többször kitölthető-e ugyanaz a kiadás, és mi van azonos becenévnél? | Eldőlt (2026-11-28): több próbálkozás engedélyezett, a tanár az első és a legjobb eredményt látja; azonos becenévnél a második „(2)” jelölést kap (8.2, 8.3) |
| 8 | Meddig maradnak meg az eredmények? | 12 hónapig, utána TTL törli |
| 9 | Hol történik a válaszok ellenőrzése? | Azonnali visszajelzés a böngészőben, a tanárnál látott pont a functionben újraszámolva (8.2). A megoldókulcs a böngészőben kiolvasható marad; dolgozatmódhoz (kulcs csak a szerveren, visszajelzés a végén) külön döntés kell |
| 10 | Név és aldomain | Eldőlt: Worksheep; aldomain javaslat `worksheep.mrandrewshub.com` |
| 11 | Mit ad a Hub pass a Worksheepben (nem-AI fizetős funkció)? | Eldőlt (2026-11-28): a hibaelemzés (és a follow-up) csak Hub pass-szal, továbbra is kreditért (9.) |
| 12 | Melyik 4 alternatív kinézet legyen? | Eldőlt (2026-11-28): mind az 5 jelölt (11.2) |
| 13 | Kabala: SVG-ben itt, vagy ChatGPT-képgenerálással? | Eldőlt: ChatGPT-kép, SVG-be átrajzolva (11.3) |
| 14 | Landing oldal szövege | Az F8-ban, a Potluck landing szerkezetével; a szöveget Claude írja, a tulajdonos átnézi (eldőlt 2026-11-28) |
| 15 | Mennyibe kerül a blokkcsere egy saját anyagból készült lapon? | Eldőlt (2026-11-30): ugyanaz, mint a 3.2 (laponként 2 ingyen, utána cserénként 1 kredit, `worksheep/regenerate`); itt minden csere friss generálás |
| 16 | Hogyan kapja meg a diák élőben a küldetést és a változásokat (ügynökmód)? | Eldőlt (2026-12-09): Firestore-figyelés (`onSnapshot`) a saját `agents/{deviceUid}` dokumentumra és a `game/state`-re; a hub rules-blokkja ehhez kiegészül (a diák csak a sajátját és a közös állapotot olvashatja, a csapatbeosztást nem), a hub repóban, az F11-ben |
| 17 | Kombinálható-e az ügynökmód a 7.1 gamifikációjával? | Eldőlt (2026-12-09): nem; ügynökmódban nincs streak, szintlépés és trófea (8.6) |
| 18 | Legyen-e vádtilalom az időre játszott játék utolsó 2 percében? | Eldőlt (2026-12-09): nem, a játék végéig lehet vádolni |
| 19 | Mi legyen a küldetések sűrűsége (szünet két küldetés között)? | Eldőlt (2026-12-09): a tanár állítja, alapból 2 perc |
