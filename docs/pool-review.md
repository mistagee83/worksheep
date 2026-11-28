# Készlet – szimulált kérések

Generálva: `npm run pool:review` (2026-11-28 11:17 UTC), emulátor, mock modell. Ne szerkeszd kézzel.

Katalógus az emulátorban: 79 téma (új: 79).

## 1. 12 tanár, ugyanaz a 3 blokkos lap, 3 körben

Kérés: B1 grammar `grammar-present-perfect-simple`, blokkok: mcq, word-form, open-gap. Minden tanár körönként egyszer kéri.

| Kör | Készletből | Új generálás | Készletarány |
| --- | --- | --- | --- |
| 1 | 6 | 30 | 17% |
| 2 | 36 | 0 | 100% |
| 3 | 36 | 0 | 100% |
| **Összesen** | 78 | 30 | **72%** |

Elvárt (SPEC 5.1): az első 10 tanár első kérése generál (10-nél kevesebb aktív verzió), a 11. és 12. tanár első kérése már készletből jön (10 aktív); a 2. és 3. körben minden blokk készletből jön (legalább 5 aktív, és van nem látott).

| Kulcs | Aktív | Nyugdíjas | activeCount |
| --- | --- | --- | --- |
| `b1_grammar_grammar-present-perfect-simple_mcq` | 10 | 0 | 10 |
| `b1_grammar_grammar-present-perfect-simple_word-form` | 10 | 0 | 10 |
| `b1_grammar_grammar-present-perfect-simple_open-gap` | 10 | 0 | 10 |

## 2. Egy tanár 13-szor kéri ugyanazt a lapot

Kérés: A2 vocab `vocab-food-and-drink`, blokkok: match, mcq, chips. Más tanár nem kéri ezt a kulcsot.

| Kérés | Blokkok |
| --- | --- |
| 1 | új, új, új |
| 2 | új, új, új |
| 3 | új, új, új |
| 4 | új, új, új |
| 5 | új, új, új |
| 6 | új, új, új |
| 7 | új, új, új |
| 8 | új, új, új |
| 9 | új, új, új |
| 10 | új, új, új |
| 11 | új, új, új |
| 12 | új, új, új |
| 13 | új, új, új |

A `a2_vocab_vocab-food-and-drink_match` kulcs a végén: 10 aktív, 3 nyugdíjas, 13 összesen; a tanár 13 különböző verziót kapott (`wsSeen`), egyiket sem kétszer: igen.

Elvárt: minden kérés generál, mert a tanár a kulcs minden aktív verzióját már látta (SPEC 5.1: újabb kérésnél csak nem látott verzió jöhet); a 11. kéréstől a legrégebbi verzió nyugdíjba megy, az aktívak száma 10 marad (13 verzió: 10 aktív, 3 nyugdíjas).

## 3. Egyszerre érkező kérések

Kérés: B2 grammar `grammar-passive`, blokkok: mcq, mcq, error-hunt (ugyanaz a típus kétszer). 4 tanár egymás után (8 mcq-verzió), utána 10 tanár egyszerre.

- Egyszerre: 10/10 lap jött létre.
- `b2_grammar_grammar-passive_mcq`: 10 aktív, 7 nyugdíjas, 17 összesen; activeCount 10. Elvárt: legfeljebb 10 aktív, és az activeCount egyezik.
- Egy lapon a két mcq-blokk mindig különböző verzió: igen.

## 4. Témamag

- `grammar-present-perfect-simple`: mag a szinteken: B1 (csak a kért B1-en készült).
- `vocab-food-and-drink`: mag: A2; 12 szó, 4 altéma (mock).
- Új vocab-lap (vocab-transport: text-gap, chips, match), a blokkok altémái: „mock situation two”, „mock situation three”, „mock situation four”; különbözők: igen.

## 5. Saját téma (SPEC 5.3)

- „Befejezett jelen” (B1 grammar): match → `grammar-present-perfect-simple`, MI nélkül: igen.
- „Phrasal verbs with get” (B2 vocab): new → `vocab-phrasal-verbs-with-get` (private); ugyanez újra: match → `vocab-phrasal-verbs-with-get` (ugyanaz: igen).
- A saját témából a tulajdonos lapot kér: sikerül; más tanár: elutasítva (topic-unavailable).
- Iskolába nem való szöveg (mock: „reject”): reject.
- Sebességkorlát: 21 új szöveg egy órán belül → 18 válasz, utána: rate-limit, rate-limit, rate-limit (elvárt: óránként összesen 20 MI-hívás; a fenti új téma és elutasítás 2 hívása beleszámít, a pontos egyezés nem, így 18 válasz, utána „rate-limit”).

## wsStats (a teljes futás)

65 lap, 89 blokk készletből, 106 frissen; készletarány 46%.
