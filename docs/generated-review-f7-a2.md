# Generált blokkok – átnézésre

Generálva: `npm run generate:review` (2026-11-28 18:00 UTC), modell: gemini-3.8-flash. Ne szerkeszd kézzel.

5 blokk 1 lapon; sikertelen lap: 0. Kredit a végén: 99 (indult: 100, lapanként 1, sikertelennél visszaírva).

## Tokenek és költség

Ár: gemini-3.8-flash, 1M tokenre 0.75 / 3.75 USD (bemenet / kimenet, a gondolkodás kimenetnek számít), 2027-től 1.5 / 7.5 USD.

| Lap | Blokk | Próbálkozás | Bemenet | Kimenet | Gondolkodás | Költség most | 2027-től |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `mcq` | 1 | 2,693 | 754 | 1,516 | $0.0105 | $0.0211 |
| 1 | `word-form` | 2 | 4,975 | 1,252 | 3,616 | $0.0220 | $0.0440 |
| 1 | `open-gap` | 1 | 2,328 | 591 | 12,077 | $0.0493 | $0.0985 |
| 1 | `chips` | 1 | 2,380 | 626 | 8,865 | $0.0374 | $0.0748 |
| 1 | `error-hunt` | 1 | 2,240 | 521 | 4,890 | $0.0220 | $0.0439 |
| **Összesen** | 5 | 6 | 14,616 | 3,744 | 30,964 | $0.1411 | $0.2822 |
| **Blokkonként átlag** | | | 2,923 | 749 | 6,193 | $0.0282 | $0.0564 |

## 1. grammar-past-simple (A2 grammar) – 120 s

**Vault (témamag, A2):**

Hatókör: At A2, past simple covers completed actions and past states with regular and common irregular verbs, including the verb 'to be', negatives, and questions. It includes standard past time markers like yesterday, ago, and last. Complex narrative contrasts with past continuous or past perfect are left for B1.

1. **The verb to be: was and were** – Use **was** with I, he, she, and it. Use **were** with you, we, and they. In negatives, add **not** (**wasn't** / **weren't**). *She **was** at home yesterday. / We **weren't** ready for the test.*
2. **Regular verbs: -ed endings** – To make the past simple of regular verbs, add **-ed** to the base form. If the verb ends in a consonant and **-y**, change **y** to **i** and add **-ed**. *They **walked** to the park after lunch. / He **studied** for two hours last night (not: studyed).*
3. **Common irregular verbs** – Many common verbs do not take -ed in the past. You must learn their **special past forms**. *I **bought** a new jacket on Saturday (not: buyed). / She **went** to the supermarket this morning.*
4. **Negative sentences: didn't + base form** – Make negatives with **did not** or **didn't** and the **base form** of the verb for all persons. Do not change the main verb. *We **didn't watch** the match yesterday (not: didn't watched). / Sam **didn't come** to class on Friday.*
5. **Questions: did + base form** – Start questions with **Did** + person + **base form**. In short answers, use **did** or **didn't**. ***Did you see** the museum? - Yes, I **did** (not: Did you saw). / Where **did they stay** in London?*
6. **Past time expressions** – Use the past simple with finished time phrases like **yesterday**, **last week**, and words with **ago**. *The train arrived ten minutes **ago**. / I visited my grandparents **last Sunday**.*

### 1.1 Multiple choice (`mcq`)

*Choose the correct option to complete each sentence.*

- Example: Emma ___ her grandparents in Scotland last summer.  [visited / visits / visiting / visit] → **visited**  — help: [2. Regular verbs: -ed endings] [6. Past time expressions]
- (1) Mark and Leo ___ late for the science lesson yesterday morning.  [was / were / are / been] → **were**  — help: [1. The verb to be: was and were] [6. Past time expressions]
- (2) I ___ the email because our internet stopped working.  [didn't send / didn't sent / not sent / wasn't send] → **didn't send**  — help: [4. Negative sentences: didn't + base form]
- (3) Sam ___ a new helmet for his bicycle on Monday.  [buyed / bought / buys / buying] → **bought**  — help: [3. Common irregular verbs]
- (4) What time ___ the train arrive this morning?  [was / did / does / is] → **did**  — help: [5. Questions: did + base form]
- (5) My sister ___ her bedroom before the guests arrived.  [tidyed / tidied / tidies / tidying] → **tidied**  — help: [2. Regular verbs: -ed endings]
- (6) The football match finished two hours ___.  [before / last / ago / past] → **ago**  — help: [6. Past time expressions]
- (7) The sports centre ___ open on Sunday, so we played in the park.  [weren't / wasn't / didn't / isn't] → **wasn't**  — help: [1. The verb to be: was and were]
- (8) 'Did you enjoy the film?' 'Yes, I ___.'  [enjoyed / was / have / did] → **did**  — help: [5. Questions: did + base form]

### 1.2 Short answer with a given word (`word-form`)

*Complete each sentence with the past simple of the verb.*

- Example: We ___ to school together this morning.  (walk) → **walked**  — help: [2. Regular verbs: -ed endings]
- (1) Harry ___ his bedroom before dinner yesterday.  (tidy) → **tidied**  — help: [2. Regular verbs: -ed endings] [6. Past time expressions]
- (2) The museum tickets ___ quite expensive, but the exhibition was great.  (be) → **were**  — help: [1. The verb to be: was and were]
- (3) Lucas ___ a letter of thanks to his teacher last Friday.  (write) → **wrote**  — help: [3. Common irregular verbs] [6. Past time expressions]
- (4) We ___ the film because it was too long and boring.  (not enjoy) → **didn't enjoy | did not enjoy**  — help: [4. Negative sentences: didn't + base form]
- (5) Why ___ you leave the concert so early yesterday?  (do) → **did**  — help: [5. Questions: did + base form] [6. Past time expressions]
- (6) My aunt ___ me a warm sweater for my birthday.  (give) → **gave**  — help: [3. Common irregular verbs]
- (7) Maria ___ at the sports centre on Saturday morning.  (not be) → **wasn't | was not**  — help: [1. The verb to be: was and were] [6. Past time expressions]
- (8) The students ___ a bright picture on the classroom wall three days ago.  (paint) → **painted**  — help: [2. Regular verbs: -ed endings] [6. Past time expressions]

### 1.3 Short answer, no word given (`open-gap`)

*Write one word in each gap.*

- Example: What time ___ the train arrive this morning? → **did**  — help: [5. Questions: did + base form]
- (1) Where ___ you and Oliver at five o'clock yesterday? → **were**  — help: [1. The verb to be: was and were] [6. Past time expressions]
- (2) I ___ like vegetables when I was a child, but now I eat them every day. → **didn't | did not**  — help: [4. Negative sentences: didn't + base form]
- (3) My grandparents got married fifty years ___. → **ago**  — help: [6. Past time expressions]
- (4) Who ___ the winner of the singing competition last night? → **was**  — help: [1. The verb to be: was and were] [6. Past time expressions]
- (5) We wanted to play tennis, but the outdoor courts ___ open. → **weren't | were not**  — help: [1. The verb to be: was and were]
- (6) Lucas didn't enjoy the party, but his sister ___. → **did**  — help: [5. Questions: did + base form]
- (7) Tom ___ at school on Monday because he had a doctor's appointment. → **wasn't | was not**  — help: [1. The verb to be: was and were]
- (8) There ___ a lot of noise outside our window last night. → **was**  — help: [1. The verb to be: was and were] [6. Past time expressions]

### 1.4 Highlight chips (`chips`)

*Tap the correct form in each pair.*

> Last Tuesday, our class {1} the city transport museum. All the students {2} very excited about the trip. In the main hall, my friend Lucas {3} to turn a heavy iron wheel. He {4} enough strength to move it alone, so an engineer came to help. The friendly engineer smiled and {5} us how the old machine worked. Then she asked, '{6} that this train traveled across the whole country?' None of us knew the answer. The ride {7} very comfortable in the past, but people loved it anyway. Before we left, I {8} a model train in the museum shop. It was an amazing day out.

- (1) {1} [visited / visit] → **visited**  — help: [2. Regular verbs: -ed endings] [6. Past time expressions]
- (2) {2} [were / was] → **were**  — help: [1. The verb to be: was and were]
- (3) {3} [tried / tryed] → **tried**  — help: [2. Regular verbs: -ed endings]
- (4) {4} [didn't have / didn't had] → **didn't have**  — help: [4. Negative sentences: didn't + base form]
- (5) {5} [told / telled] → **told**  — help: [3. Common irregular verbs]
- (6) {6} [Did you know / Did you knew] → **Did you know**  — help: [5. Questions: did + base form]
- (7) {7} [wasn't / weren't] → **wasn't**  — help: [1. The verb to be: was and were]
- (8) {8} [bought / buyed] → **bought**  — help: [3. Common irregular verbs]

### 1.5 Error hunt (`error-hunt`)

*Each sentence has one mistake. Tap the wrong word or words, then write the correction.*

- (1) The weather weren't very good during our holiday in the mountains. → *weren't* (word 3) → **wasn't | was not** (The weather wasn't very good during our holiday in the mountains.)  — help: [1. The verb to be: was and were]
- (2) Elena wait for the bus for half an hour yesterday morning. → *wait* (word 2) → **waited** (Elena waited for the bus for half an hour yesterday morning.)  — help: [2. Regular verbs: -ed endings] [6. Past time expressions]
- (3) The children sleeped in a tent in the garden last night. → *sleeped* (word 3) → **slept** (The children slept in a tent in the garden last night.)  — help: [3. Common irregular verbs]
- (4) We didn't found any fresh bread at the bakery this morning. → *found* (word 3) → **find** (We didn't find any fresh bread at the bakery this morning.)  — help: [4. Negative sentences: didn't + base form]
- (5) Did you lost your house keys at the park yesterday? → *lost* (word 3) → **lose** (Did you lose your house keys at the park yesterday?)  — help: [5. Questions: did + base form]
- (6) David buy a new bicycle two weeks ago. → *buy* (word 2) → **bought** (David bought a new bicycle two weeks ago.)  — help: [3. Common irregular verbs] [6. Past time expressions]
- (7) Where was you at eight o'clock yesterday evening? → *was* (word 2) → **were** (Where were you at eight o'clock yesterday evening?)  — help: [1. The verb to be: was and were]
