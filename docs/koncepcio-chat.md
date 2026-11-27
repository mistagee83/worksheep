# Feladatlap-generátor – koncepció

Nov 27, 2026 · @Andrew

## Összefoglaló

A Feladatlap-generátor (munkanév) a Mr. Andrew's Hub új appja: a tanár szintet, típust, témát és feladattípusokat választ, és kreditért interaktív, önellenőrző angol feladatlapot kap. Az app csak generál, meglévő anyagot nem digitalizál. A tartalom nagy része egy közös készletből jön, ezért a legtöbb kérés nem igényel új MI-hívást.

### Rögzített döntések

| Kérdés | Döntés |
| --- | --- |
| Tárolási egység | Feladatblokk (szint + téma + feladattípus), nem teljes feladatlap |
| Verziók száma | Legfeljebb 10 aktív verzió blokk-kulcsonként |
| Készlet használata | Újabb kérésre 5 verziótól, első kérésre 10 verziótól ad a készlet |
| Téma megadása | Kereshető lista, de a tanár sajátot is beírhat |
| Feladattípusok | 7 típus, a listát lásd a konfigurátornál |
| Kredit | Feladatlaponként 1 kredit, készletből és frissen generálva egyaránt |
| Megosztás | Link, a diák becenévvel tölti ki, fiók és csoportkezelés nélkül |
| Eredmények | A tanár kiadásonként látja a diákok eredményeit |
| Hibaelemzés | Kiadásonként kérhető, 1 kredit |
| Follow-up feladatlap | Az elemzett hibákra szabott, egyedi tartalom, 1 kredit |
| Gamifikáció | Választható: streak jutalommal, szintlépés vagy trófeagyűjtés |
| Kinézet | Választható, a részletek később tisztázandók |

### Fogalmak

- **Blokk:** egy feladat a feladatlapon (például 8 mondatos gap-fill), megoldókulccsal.
- **Blokk-kulcs:** szint + típus (grammar vagy vocab) + téma + feladattípus. Ehhez tartozik a legfeljebb 10 verzió.
- **Feladatlap:** a tanár saját példánya, amely blokkverziókra hivatkozik, és hozzáadja a kinézetet és a gamifikációt.
- **Kiadás:** egy megosztott link (session), amelyre a diákok eredményei gyűlnek.

## Tanári folyamat és konfigurátor

A tanár hét lépésben jut el a megosztható linkig, és a kredit csak az utolsó előtti lépésnél vonódik le.

1. **Szint:** A1, A2, B1, B2 vagy C1.
2. **Típus:** grammar vagy vocab.
3. **Téma:** gépelésre szűkülő lista a szinthez tartozó témákkal. Ha a tanár sajátot ír be, a rendszer először meglévő témát ajánl („Erre gondoltál: Present Perfect Simple?”).
4. **Feladattípusok:** a tanár blokkokat tesz a feladatlapra, és sorrendbe rakja őket. Javasolt keret: 3–6 blokk feladatlaponként.
5. **Megjelenés:** kinézet és gamifikációs mód, streaknél a jutalom megadása.
6. **Generálás:** kreditlevonás, majd előnézet. Az újragenerálás módja és ára még nyitott.
7. **Megosztás:** a tanár kiadást hoz létre, és megkapja a linket.

### Feladattípusok az első verzióban

| Feladattípus | Mit csinál a diák | Grammar | Vocab | Ellenőrzés |
| --- | --- | --- | --- | --- |
| Feleletválasztós | Mondatonként egy helyes opciót választ | igen | igen | pontos egyezés |
| Rövid válasz megadott szóval | A megadott szót helyes alakban írja a mondatba | igen | igen | elfogadott válaszok listája |
| Rövid válasz szó nélkül | Segédigét, névelőt, prepozíciót ír be segítség nélkül | igen | igen | elfogadott válaszok listája |
| Párosítós | Összetartozó elemeket párosít | igen | igen | pontos egyezés |
| Összefüggő szöveges gap-fill | 10 hiányt tölt ki egy szövegben, szóbankból | igen | igen | pontos egyezés |
| Highlight chips | A szövegen belül 2 lehetőség közül kattint a helyesre | igen | igen | pontos egyezés |
| Hibakeresés | Rákattint a hibás szóra, és beírja a helyes változatot | igen | igen | hely + elfogadott válaszok listája |

Minden típus géppel ellenőrizhető, ezért a kitöltés során nincs MI-hívás. A grammar és vocab oszlop javaslat: első körben mind a 7 típus mindkét típushoz elérhető, és a mintablokkok készítésekor derül ki, melyik párosítás nem ad jó feladatot.

A generálás alatti felirat semleges: „Készül a feladatlapod…”. Így a készletből kiszolgált feladatlapnál sem állít az app valótlant.

## Tartalomkészlet

A készlet blokkverziókból áll, és minden blokk-kulcshoz legfeljebb 10 aktív verzió tartozik. Újabb kérésre már 5 verziótól, első kérésre 10 verziótól ad a készlet, addig a rendszer generál.

### Mikor ad a készlet, és mikor generál

A rendszer blokkonként dönt, nem feladatlaponként. Egy 4 blokkos feladatlapnál előfordulhat, hogy 3 blokk készletből jön, 1 pedig frissen készül.

&#91;embedded content: egy blokk-kérés útja · 2 döntés, 3 kimenet\]

A kiemelt ágon nincs MI-hívás, a másik két ág új verziót generál.

- **Első kérés** (a tanár először kér ebből a kulcsból): 10-nél kevesebb aktív verziónál a rendszer mindig újat generál. Ha megvan a 10, készletből ad.
- **Újabb kérés** (a tanár már kapott ebből a kulcsból, és másikat kér): ha legalább 5 aktív verzió van, és van köztük olyan, amit még nem látott, készletből kap. Különben a rendszer újat generál.
- **Plafon:** ha már 10 aktív verzió van, és mégis generálni kell, a legrégebbi vagy a legtöbbet jelentett verzió nyugdíjba megy.

Egy kulcs feltöltése így legfeljebb 10 generálásba kerül. Utána csak akkor van új MI-hívás, ha egy tanár mind a 10 verziót látta.

A nyugdíjazott verzió nem törlődik. A korábban kiadott feladatlapok továbbra is rá hivatkoznak, csak új kérésre nem kerül elő. Egy elmentett blokkverzió tartalma soha nem változik, javításkor új verzió születik.

### Témakezelés

A témák közös katalógusban élnek, szintenként és típusonként. Minden témának van kanonikus neve és alternatív neve (például „present perfect”, „befejezett jelen”).

A saját beírás három lépcsőn megy át:

1. Egyezés keresése a kanonikus és alternatív nevek között, MI nélkül.
2. Ha nincs találat, egy olcsó MI-hívás megpróbálja a katalógus egyik témájához illeszteni, és a tanár megerősíti.
3. Ha tényleg új, a rendszer új témát nyit. Ugyanez a hívás kiszűri a nem nyelvtanuláshoz illő vagy nem iskolába való témákat.

Az új téma azonnal használható a létrehozójának, a közös listában viszont csak admin jóváhagyás után jelenik meg.

### Témamag

Minden téma szintenként kap egy egyszer generált, eltárolt témamagot, és az összes blokk ebből dolgozik.

- **Vocab:** 12–16 elemű szólista. Így ugyanannak a feladatlapnak a párosítós és a gap-fill blokkja ugyanazokat a szavakat gyakoroltatja.
- **Grammar:** rövid hatókör-leírás arról, mit fed a szerkezet az adott szinten (például B1 Present Perfect: for, since, already, yet, de folyamatos alak nélkül).

## Generálás és minőség

A minőséget a te mintablokkjaid adják: a rendszer minden generáláshoz kikeresi a feladattípushoz és szinthez legjobban illő 1–2 mintát, és a promptba teszi. Ez a rész a tényleges RAG, a készlet pedig gyorsítótárként működik.

### Mintablokkok

- A minták ugyanabban a JSON-formátumban vannak, mint a generált blokkok, ezért a modell a kimenet alakját is belőlük tanulja.
- Induláshoz feladattípusonként legalább 1 minta kell grammarból és vocabból. A 7 feladattípusnál ez nagyjából 10 mintablokk, ami 2–3 teljes mintafeladatlapból kijön.
- Az admin felületen egy jól sikerült generált blokk mintává léptethető elő, így a mintakészlet kézi munka nélkül bővül.

### Egy blokk generálása

1. A szerveroldali függvény összerakja a promptot: szabályok, témamag, 1–2 minta, valamint a kulcs meglévő verzióinak mondatai azzal, hogy ezeket ne ismételje.
2. A modell kötött sémájú JSON-t ad vissza.
3. Automatikus ellenőrzés fut: séma, elemszám, pontosan egy helyes válasz, a helyes válasz szerepel az opciók között, nincs ismétlődő mondat a korábbi verziókkal.
4. Hiba esetén egy újrapróbálkozás jön. Ha az is elbukik, a tanár hibaüzenetet kap, és a kredit nem vonódik le.
5. A jó blokk aktív verzióként bekerül a készletbe.

Az MI-kulcs csak szerveroldalon él (Netlify Function vagy Firebase Cloud Function), a böngésző soha nem látja. A modell neve konfigurációs érték, hogy modellváltáskor ne kelljen kódot írni.

### Tartalmi szabályok a promptban

- Minden mondat új, természetes, és a megadott szint szókincsén marad.
- A beírós feladatoknál a modell minden elfogadható választ felsorol (például összevont és teljes alak).
- A feleletválasztós feladatoknál a rossz opciók valós diákhibákat tükröznek, és egyik sem védhető helyes válaszként.
- A készlet tartalma angol nyelvű, mert a hub nemzetközi piacra készül.

### Hibás tartalom

A tanári előnézetben minden blokkon van „Hibát jelentek” gomb. A jelentett verzió az admin felületre kerül, 3 jelentés után pedig automatikusan kikerül a forgásból, amíg meg nem nézed.

## Megjelenítési réteg

A kinézet és a gamifikáció nem része a készletnek: egyetlen megjelenítő oldal rajzolja ki a blokkok JSON-ját a tanár által választott beállításokkal. Ugyanaz a blokkverzió ezért bármelyik kinézettel és játékmóddal kiadható, újragenerálás nélkül.

### Kinézet

A kinézetek témacsomagok (színek, betűtípusok, háttér, ikonok), amelyek közül a tanár a konfigurátorban választ. A konkrét stílusokat később tisztázzuk, látható variációk alapján. A tanár a már kiadott feladatlap kinézetét utólag is átállíthatja, kredit nélkül.

### Gamifikációs módok

| Mód | Mit lát a diák | Mit állít be a tanár |
| --- | --- | --- |
| Nincs | Sima önellenőrző feladatlap pontszámmal | semmit |
| Streak | Számláló az egymás utáni helyes válaszokról, a cél elérésekor megnyílik a jutalom | a cél hosszát és a jutalmat: szöveg, kép vagy link |
| Szintlépés | XP minden helyes válaszért, szintlépés a küszöböknél | semmit, a küszöbök a feladatlap hosszához igazodnak |
| Trófeagyűjtés | Trófeák teljesítményekért, például hibátlan blokk vagy a teljes lap befejezése | semmit, a trófeakészlet közös |

A streak-jutalom a tanár feladatlapjához tartozik, nem a közös tartalomhoz. A képes jutalom feltöltése méretkorlátot kap (javaslat: 2 MB), a link pedig új lapon nyílik.

## Megosztás és eredmények

A diák a linkre kattint, becenevet ír be, kitölti a feladatlapot, a tanár pedig a saját felületén látja az eredményt. Diákfiók és személyes adat nincs.

### Kiadás

- Egy feladatlapból több kiadás is készíthető, mindegyik saját linkkel és szabadon beírható címkével. Csoportkezelés nincs: a kiadás az egyetlen egység, amelyhez eredmények tartoznak.
- Új kiadás nem kerül kreditbe, mert a tartalom már megvan.
- A tanár bármikor lezárhatja a kiadást, utána a link nem fogad új kitöltést.

### Kitöltés

- A becenév mező mellett rövid figyelmeztetés áll: ne teljes nevet adjon meg.
- Az eredmény blokkonként mentődik, ezért a félbehagyott kitöltés is látszik a tanárnál.
- Az eszköz megjegyzi a kitöltést, így a diák az oldal újratöltése után ott folytatja, ahol abbahagyta.

### Tanári eredménynézet

Kiadásonként egy táblázat: becenév, összpontszám, blokkonkénti pontszám, kitöltési idő, állapot (folyamatban vagy kész). A táblázat alatt a legtöbbször elrontott feladatok listája áll, mert ebből látszik, mit kell órán újra elővenni. Az eredmények CSV-be exportálhatók, és a tanár törölhet egy-egy sort (például sértő becenév miatt).

### Hibaelemzés

A tanár egy kiadás eredménynézetében 1 kreditért hibaelemzést kér, amely az adott kiadás összes kitöltésére vonatkozik. Az MI megkapja a hibás válaszokat a beírt rossz megoldásokkal együtt, és ezt adja vissza:

- a tipikus hibamintákat (például „have és has keverése egyes szám harmadik személyben”),
- mintánként az érintett diákok számát és beceneveit,
- 2–3 példát a tényleges rossz válaszokból,
- egy rövid tanítási javaslatot mintánként.

Az elemzés eltárolódik a kiadás mellett, az újbóli megnyitása ingyenes. Ez mindig MI-hívás, készlet itt nincs.

### Follow-up feladatlap

A kész elemzésből a tanár további 1 kreditért follow-up feladatlapot kér, amely a feltárt hibamintákat gyakoroltatja. Ugyanazt a 7 feladattípust, megjelenítőt és megosztást használja, mint a többi feladatlap.

A follow-up egyedi tartalom: a tanár saját feladatlapja lesz, nem kerül be a közös készletbe, és a verziószabályok nem vonatkoznak rá. A mintablokkok és az automatikus ellenőrzés itt is működnek.

## Kreditek

Egy feladatlap 1 kredit, akár készletből jön, akár frissen készül, és a tanár nem látja a különbséget. A kreditrendszer a hubon már megvan, ez az app csak levonást kér tőle.

| Művelet | Ár |
| --- | --- |
| Feladatlap generálása | 1 kredit |
| Hibaelemzés egy kiadásra | 1 kredit |
| Follow-up feladatlap az elemzésből | 1 kredit |
| Újragenerálás | még nyitott, költségszámítás után dől el |
| Új kiadás (link) meglévő feladatlapból | ingyenes |
| Kinézet vagy gamifikáció módosítása | ingyenes |
| Eredmények megtekintése, export | ingyenes |
| Sikertelen generálás vagy elemzés | nincs levonás |

A feladatlaponkénti fix ár mellett a blokkok száma határozza meg, mennyibe kerül neked egy friss feladatlap: 6 blokknál legfeljebb 6 MI-hívás jut 1 kreditre. Az újragenerálás árazásához ezért az F2 után mért blokkonkénti tokenköltség kell.

A levonás és a feladatlap mentése egyetlen szerveroldali művelet. Így nem fordulhat elő, hogy a kredit elfogy, de a feladatlap nem jön létre.

## Adatmodell

Az adatok a hub közös Firebase-projektjének Firestore adatbázisában élnek, a közös bejelentkezéssel. A közös készletet csak szerveroldali függvény írhatja, a tanár és a diák böngészője nem.

| Gyűjtemény | Mit tárol | Fő mezők |
| --- | --- | --- |
| `topics` | Témakatalógus | szint, típus, kanonikus név, alternatív nevek, témamag, állapot (jóváhagyott, privát, tiltott) |
| `samples` | Mintablokkok | típus, feladattípus, szint, tartalom, aktív-e |
| `blockKeys` | Blokk-kulcsok | szint, típus, téma, feladattípus, aktív verziók száma |
| `blockKeys/…/versions` | Blokkverziók | utasítás, feladatelemek, megoldókulcs, állapot (aktív, nyugdíjas, tiltott), jelentések száma, létrehozás ideje |
| `users/…/seen` | Mit látott már a tanár | blokk-kulcsonként a kapott verziók azonosítói |
| `worksheets` | A tanár feladatlapjai | tulajdonos, szint, téma, blokkok listája (kulcs + verzió), kinézet, gamifikációs mód, streak-cél, jutalom |
| `editions` | Kiadások | feladatlap, tulajdonos, címke, rövid kód, állapot (nyitott, lezárt) |
| `editions/…/attempts` | Kitöltések | becenév, eszközazonosító, blokkonkénti pontszám, válaszok, kezdés és befejezés ideje |
| `reports` | Hibajelentések | blokkverzió, jelentő, megjegyzés, állapot |

A hibaelemzés két kiegészítést kíván. Az `editions/…/analysis` tárolja az elemzést: hibaminták, érintett becenevek, példák, a feldolgozott kitöltések száma és a dátum. A `worksheets` kap egy eredet mezőt (készlet vagy follow-up), a follow-up feladatlap pedig a saját blokkjait magában tárolja, mert azok nem részei a közös készletnek.

A kreditegyenleg és a kreditmozgások a hub közös nyilvántartásában maradnak, ez az app csak levonást kér tőle.

A készletből épülő feladatlap nem másolja le a blokkok tartalmát, csak hivatkozik a verziókra. Ez azért biztonságos, mert egy verzió tartalma soha nem változik.

## Admin felület

Az admin felületen négy dolgot tudsz kezelni Claude Code nélkül, és csak te férsz hozzá.

- **Minták:** mintablokk feltöltése, szerkesztése, kikapcsolása, valamint egy generált blokk előléptetése mintává.
- **Témák:** a katalógus szerkesztése, a tanárok által beírt új témák jóváhagyása, összevonása meglévővel vagy tiltása.
- **Hibajelentések:** a jelentett blokkverzió megtekintése, tiltása vagy visszaengedése a forgásba.
- **Készletáttekintő:** kulcsonként az aktív verziók száma, a készletből és a generálásból teljesített kérések aránya, és a generálások száma naponta.

A készletből teljesített kérések aránya az app legfontosabb mutatója: ez mutatja meg, mennyi tokent spórol ténylegesen a rendszer.

## Fejlesztési fázisok

Kilenc fázis, mindegyik végén STOP-kapu a te jóváhagyásoddal. A sorrend a legnagyobb kockázatot veszi előre: előbb derül ki, hogy a megjelenítő és a generálás minősége rendben van-e, és csak utána épül rá a készlet és a többi funkció.

| Fázis | Mi készül el | STOP-kapu |
| --- | --- | --- |
| F0 Előkészítés | Végleges spec, a blokk JSON-sémája a 7 feladattípusra, a mintablokkjaid a sémában | Jóváhagyod a sémát és a mintákat |
| F1 Megjelenítő | A 7 feladattípus kirajzolása és önellenőrzése kézzel írt JSON-ból, egy alap kinézettel | Kipróbálod a mintáidat telefonon |
| F2 Generálás | Szerveroldali függvény, prompt, automatikus ellenőrzés, tokenköltség mérése, még készlet nélkül | Átnézel 20 generált blokkot, és megfelel a minőség |
| F3 Készlet | Témakatalógus, témamag, az 5-ös és 10-es küszöb, látott verziók nyilvántartása | Szimulált kérésekkel ellenőrzöd a készletarányt |
| F4 Konfigurátor | A hétlépéses tanári folyamat, előnézet, saját feladatlapok listája | Végigmész a folyamaton tanárként |
| F5 Megosztás és eredmények | Kiadás, kitöltés becenévvel, eredménynézet, CSV-export | Próba egy valódi csoporttal |
| F6 Hibaelemzés és follow-up | Kiadásonkénti hibaelemzés, follow-up feladatlap az elemzésből | Egy valódi kiadás elemzését és follow-upját átnézed |
| F7 Gamifikáció és kinézetek | Streak jutalommal, szintlépés, trófeák, témacsomagok | Kiválasztod a kinézeteket látható variációkból |
| F8 Bekötés és élesítés | Bekötés a hub kreditrendszerébe, admin felület, hibajelentés, aldomain | Jóváhagyod az élesítést |

Az F2 végére derül ki, hogy a minták elég jó minőséget adnak-e. Ha nem, itt még olcsó változtatni a mintákon és a prompton.

## Nyitott kérdések

Tíz pontról kell még dönteni, mindegyikhez javaslat tartozik. Az első kettő költséget érint, a többi ráér az adott fázis előtt.

| # | Kérdés | Javaslat |
| --- | --- | --- |
| 1 | Hogyan működjön és mennyibe kerüljön az újragenerálás? | Az F2-ben mért blokkonkénti tokenköltség alapján dől el |
| 2 | Frissíthető-e a hibaelemzés, ha új kitöltések érkeztek? | Igen, új elemzésként, újabb 1 kreditért |
| 3 | Hány kitöltéstől kérhető hibaelemzés? | Legalább 3 befejezett kitöltéstől |
| 4 | Milyen nyelvűek az utasítások, és kell-e magyar jelentés a vocabnál? | Csak angol az első verzióban, a magyar jelentés későbbi opció |
| 5 | Mely szintek legyenek? | A1–C1, C2 nélkül |
| 6 | Kombinálhatók-e a gamifikációs módok? | Az első verzióban feladatlaponként egy mód |
| 7 | Lehet-e többször kitölteni ugyanazt a kiadást, és mi történik azonos becenévnél? | Több próbálkozás engedélyezett, a tanár az első és a legjobb eredményt látja. Azonos becenévnél a második „(2)” jelölést kap |
| 8 | Meddig maradnak meg az eredmények? | 12 hónapig, utána törlődnek |
| 9 | Hol történik a válaszok ellenőrzése? | A böngészőben: gyors és olcsó, de a megoldókulcs kiolvasható. Dolgozatra a szerveroldali ellenőrzés kellene |
| 10 | Mi az app neve és aldomainje? | Nincs javaslat, a névadás külön kör |
