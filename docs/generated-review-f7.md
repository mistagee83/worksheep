# Generált blokkok – átnézésre

Generálva: `npm run generate:review` (2026-11-28 17:57 UTC), modell: gemini-3.8-flash. Ne szerkeszd kézzel.

20 blokk 4 lapon; sikertelen lap: 0. Kredit a végén: 96 (indult: 100, lapanként 1, sikertelennél visszaírva).

## Tokenek és költség

Ár: gemini-3.8-flash, 1M tokenre 0.75 / 3.75 USD (bemenet / kimenet, a gondolkodás kimenetnek számít), 2027-től 1.5 / 7.5 USD.

| Lap | Blokk | Próbálkozás | Bemenet | Kimenet | Gondolkodás | Költség most | 2027-től |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `mcq` | 1 | 2,497 | 800 | 1,091 | $0.0090 | $0.0179 |
| 1 | `word-form` | 1 | 2,270 | 653 | 2,338 | $0.0129 | $0.0258 |
| 1 | `open-gap` | 1 | 2,122 | 606 | 9,102 | $0.0380 | $0.0760 |
| 1 | `chips` | 1 | 2,158 | 603 | 5,605 | $0.0249 | $0.0498 |
| 1 | `error-hunt` | 1 | 2,052 | 533 | 4,191 | $0.0193 | $0.0385 |
| 2 | `match` | 1 | 1,526 | 385 | 6,023 | $0.0252 | $0.0503 |
| 2 | `mcq` | 1 | 2,299 | 822 | 5,015 | $0.0236 | $0.0472 |
| 2 | `text-gap` | 1 | 2,094 | 625 | 9,169 | $0.0383 | $0.0766 |
| 2 | `word-form` | 1 | 2,076 | 694 | 8,149 | $0.0347 | $0.0694 |
| 2 | `chips` | 1 | 1,967 | 652 | 6,873 | $0.0297 | $0.0594 |
| 3 | `text-gap` | 1 | 2,301 | 644 | 13,574 | $0.0550 | $0.1101 |
| 3 | `match` | 1 | 1,731 | 322 | 12,555 | $0.0496 | $0.0992 |
| 3 | `mcq` | 1 | 2,505 | 850 | 1,307 | $0.0100 | $0.0199 |
| 3 | `error-hunt` | 1 | 2,060 | 514 | 12,204 | $0.0492 | $0.0985 |
| 3 | `word-form` | 1 | 2,278 | 666 | 6,871 | $0.0300 | $0.0599 |
| 4 | `open-gap` | 1 | 1,925 | 647 | 13,670 | $0.0551 | $0.1103 |
| 4 | `error-hunt` | 1 | 1,855 | 600 | 14,133 | $0.0566 | $0.1133 |
| 4 | `match` | 1 | 1,526 | 374 | 5,550 | $0.0234 | $0.0467 |
| 4 | `text-gap` | 1 | 2,096 | 634 | 13,685 | $0.0553 | $0.1105 |
| 4 | `chips` | 1 | 1,968 | 639 | 3,199 | $0.0159 | $0.0317 |
| **Összesen** | 20 | 20 | 41,306 | 12,263 | 154,304 | $0.6556 | $1.3112 |
| **Blokkonként átlag** | | | 2,065 | 613 | 7,715 | $0.0328 | $0.0656 |

## 1. grammar-past-simple (A2 grammar) – 105 s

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

- Example: Mark ___ a new jacket at the shopping centre yesterday.  [bought / buyed / buys / has bought] → **bought**  — help: [3. Common irregular verbs] [6. Past time expressions]
- (1) We ___ at home yesterday evening because we had band practice.  [weren't / wasn't / didn't / aren't] → **weren't**  — help: [1. The verb to be: was and were] [6. Past time expressions]
- (2) Sarah ___ hard for her history test two days ago.  [studyed / studied / studies / has studied] → **studied**  — help: [2. Regular verbs: -ed endings] [6. Past time expressions]
- (3) I ___ to the party on Friday because I had a cold.  [didn't went / wasn't go / didn't go / haven't gone] → **didn't go**  — help: [4. Negative sentences: didn't + base form]
- (4) ___ you see the fireworks display in the park last weekend?  [Were / Did / Have / Do] → **Did**  — help: [5. Questions: did + base form] [6. Past time expressions]
- (5) Dad ___ a delicious chocolate cake for my birthday party.  [maked / was make / makes / made] → **made**  — help: [3. Common irregular verbs]
- (6) My family moved to this town three years ___.  [ago / before / last / past] → **ago**  — help: [6. Past time expressions]
- (7) The weather ___ sunny and warm during our trip to the coast.  [were / was / did / is] → **was**  — help: [1. The verb to be: was and were]
- (8) Where did you ___ that lovely blue scarf?  [bought / buys / buy / buying] → **buy**  — help: [5. Questions: did + base form]

### 1.2 Short answer with a given word (`word-form`)

*Complete each sentence with the past simple of the verb.*

- Example: We ___ at home all day yesterday.  (stay) → **stayed**  — help: [2. Regular verbs: -ed endings] [6. Past time expressions]
- (1) The weather ___ very cold during our trip to the mountains last week.  (be) → **was**  — help: [1. The verb to be: was and were] [6. Past time expressions]
- (2) Dad ___ the heavy bags from the car into the kitchen.  (carry) → **carried**  — help: [2. Regular verbs: -ed endings]
- (3) Sophie ___ a lovely postcard to her best friend two days ago.  (write) → **wrote**  — help: [3. Common irregular verbs] [6. Past time expressions]
- (4) Lisa ___ to the party because she felt tired.  (not go) → **didn't go | did not go**  — help: [4. Negative sentences: didn't + base form]
- (5) My parents ___ very proud of my sister when she won the race.  (be) → **were**  — help: [1. The verb to be: was and were]
- (6) What time ___ your train arrive last night?  (do) → **did**  — help: [5. Questions: did + base form] [6. Past time expressions]
- (7) Oliver ___ his keys in the garden an hour ago.  (find) → **found**  — help: [3. Common irregular verbs] [6. Past time expressions]
- (8) Emma ___ the front door carefully because the baby was asleep.  (close) → **closed**  — help: [2. Regular verbs: -ed endings]

### 1.3 Short answer, no word given (`open-gap`)

*Write one word in each gap.*

- Example: What time ___ your train arrive yesterday evening? → **did**  — help: [5. Questions: did + base form] [6. Past time expressions]
- (1) My grandmother ___ born in a small village near Valencia. → **was**  — help: [1. The verb to be: was and were]
- (2) Why ___ you absent from school yesterday morning? → **were**  — help: [1. The verb to be: was and were] [5. Questions: did + base form]
- (3) We moved to our new apartment three months ___. → **ago**  — help: [6. Past time expressions]
- (4) I was very thirsty, but there ___ any water left in the bottle. → **wasn't | was not**  — help: [1. The verb to be: was and were] [4. Negative sentences: didn't + base form]
- (5) We couldn't make pancakes because there ___ any eggs in the fridge. → **weren't | were not**  — help: [1. The verb to be: was and were] [4. Negative sentences: didn't + base form]
- (6) Where ___ you buy those beautiful shoes last weekend? → **did**  — help: [5. Questions: did + base form] [6. Past time expressions]
- (7) 'Did you send the email to your teacher?' 'No, I ___.' → **didn't | did not**  — help: [4. Negative sentences: didn't + base form] [5. Questions: did + base form]
- (8) 'Was your brother at home yesterday evening?' 'Yes, he ___.' → **was**  — help: [1. The verb to be: was and were] [5. Questions: did + base form]

### 1.4 Highlight chips (`chips`)

*Tap the correct form in each pair.*

> Welcome to my blog! Last weekend, my brother and I {1} camping in the forest. The weather {2} sunny and warm when we arrived on Saturday morning. We {3} our heavy bags to the campsite and put up the tent. We {4} our torches, so we used our phones in the dark. We {5} cold at night because our sleeping bags were very warm. In the morning, we {6} a fire and cooked breakfast outside. Did you {7} in a tent when you were younger? We returned home two days {8}, and we are already planning our next trip.

- (1) {1} [went / goed] → **went**  — help: [3. Common irregular verbs]
- (2) {2} [was / were] → **was**  — help: [1. The verb to be: was and were]
- (3) {3} [carried / carryed] → **carried**  — help: [2. Regular verbs: -ed endings]
- (4) {4} [didn't bring / didn't brought] → **didn't bring**  — help: [4. Negative sentences: didn't + base form]
- (5) {5} [weren't / wasn't] → **weren't**  — help: [1. The verb to be: was and were]
- (6) {6} [made / maked] → **made**  — help: [3. Common irregular verbs]
- (7) {7} [sleep / slept] → **sleep**  — help: [5. Questions: did + base form]
- (8) {8} [ago / before] → **ago**  — help: [6. Past time expressions]

### 1.5 Error hunt (`error-hunt`)

*Each sentence has one mistake. Tap the wrong word or words, then write the correction.*

- (1) My parents was very tired after the long journey. → *was* (word 3) → **were** (My parents were very tired after the long journey.)  — help: [1. The verb to be: was and were]
- (2) Yesterday morning, Liam walk to school with his brother. → *walk* (word 4) → **walked** (Yesterday morning, Liam walked to school with his brother.)  — help: [2. Regular verbs: -ed endings] [6. Past time expressions]
- (3) Emma catched the ball and threw it back to me. → *catched* (word 2) → **caught** (Emma caught the ball and threw it back to me.)  — help: [3. Common irregular verbs]
- (4) We didn't went to the cinema yesterday because the tickets were expensive. → *went* (word 3) → **go** (We didn't go to the cinema yesterday because the tickets were expensive.)  — help: [4. Negative sentences: didn't + base form] [6. Past time expressions]
- (5) Did you heard that strange noise outside a few minutes ago? → *heard* (word 3) → **hear** (Did you hear that strange noise outside a few minutes ago?)  — help: [5. Questions: did + base form] [6. Past time expressions]
- (6) I write an email to my teacher two hours ago. → *write* (word 2) → **wrote** (I wrote an email to my teacher two hours ago.)  — help: [3. Common irregular verbs] [6. Past time expressions]
- (7) Oliver didn't was at home yesterday because he visited his aunt. → *didn't was* (word 2–3) → **wasn't | was not** (Oliver wasn't at home yesterday because he visited his aunt.)  — help: [1. The verb to be: was and were] [4. Negative sentences: didn't + base form]

## 2. vocab-travel-and-holidays (B1 vocab) – 94 s

**Vault (témamag, B1):**

1. **destination** – the place that someone is going to or traveling toward *Paris is one of the most popular destinations for summer visitors.*
2. **book a room** – to arrange to have a place to stay in a hotel before you arrive *We should book a room early because hotels fill up fast in July.*
3. **delayed** – late or happening after the planned time *Our flight was delayed for two hours because of heavy snow.*
4. **luggage** – the bags and suitcases that you take when you travel *You can leave your luggage at the reception desk until your room is ready.*
5. **sightseeing** – the activity of visiting interesting places in a town or city as a tourist *We spent the morning sightseeing and took photos of all the monuments.*
6. **souvenir** – something you buy to help you remember a place you visited *She bought a small model of the castle as a souvenir for her brother.*
7. **boarding pass** – a card or paper document you must show to get on an airplane *Have your passport and boarding pass ready before you join the line.*
8. **set off** – to start a journey *They set off at six in the morning to avoid the heavy traffic.*
9. **guided tour** – a visit to a place with an expert who explains the history and facts *We joined a guided tour to learn more about the ancient museum.*
10. **check in** – to show your ticket and leave bags at an airport, or announce arrival at a hotel *Guests can check in after two o'clock in the afternoon.*
11. **single ticket** – a travel document that allows you to travel to a place but not return *A single ticket to Oxford is ten pounds, but a return costs fifteen.*
12. **accommodation** – a place to live or stay, such as a hotel, apartment, or campsite *Finding cheap accommodation in the city centre was not easy.*
13. **crowded** – full of a lot of people *The beach was very crowded on Saturday, so we walked to a quiet park.*
14. **miss** – to arrive too late to catch a train, bus, or airplane *Hurry up or we will miss our train and wait another hour.*

### 2.1 Matching (`match`)

*Match the beginnings with the endings.*

- (1) Keep your boarding pass in your hand, ↔ because you must show it at the gate.  — help: [7. boarding pass]
- (2) Wait at the baggage carousel for your luggage ↔ to arrive from the aircraft.  — help: [4. luggage]
- (3) The morning departure was delayed by storm clouds, ↔ so everyone waited in the terminal until noon.  — help: [3. delayed]
- (4) Passengers are required to check in ↔ at least two hours before their flight.  — help: [10. check in]
- (5) Look at the departure screen to see your destination, ↔ such as Rome, Athens, or Berlin.  — help: [1. destination]
- (6) The airport waiting area was so crowded ↔ that we could not find any free chairs.  — help: [13. crowded]
- (7) We ran as fast as possible so we would not miss ↔ our connecting flight to London.  — help: [14. miss]

### 2.2 Multiple choice (`mcq`)

*Choose the correct option to complete each sentence.*

- Example: It is high season, so we should ___ at the seaside resort several weeks in advance.  [book a room / order a room / make a room / buy a room] → **book a room**  — help: [2. book a room]
- (1) We are searching for cheap ___ in Rome, such as a youth hostel or a small flat.  [accommodation / transport / equipment / entertainment] → **accommodation**  — help: [12. accommodation]
- (2) The website says hotel guests can only ___ between 3 p.m. and 8 p.m.  [take off / check in / sign out / move away] → **check in**  — help: [10. check in]
- (3) If our room is not ready when we arrive, can the hotel keep our ___ behind reception?  [laundry / parcels / luggage / furniture] → **luggage**  — help: [4. luggage]
- (4) Before we choose a hotel, we first have to agree on our holiday ___.  [distance / direction / journey / destination] → **destination**  — help: [1. destination]
- (5) We must email the apartment owner if our flight is ___ and we arrive after midnight.  [delayed / rushed / patient / damaged] → **delayed**  — help: [3. delayed]
- (6) We decided not to book that downtown hostel because previous guests said it was noisy and ___.  [spacious / crowded / peaceful / polite] → **crowded**  — help: [13. crowded]
- (7) We picked an apartment near the old town because we wanted to do lots of ___ on foot.  [views / scenery / nature / sightseeing] → **sightseeing**  — help: [5. sightseeing]
- (8) When booking the mountain cabin, the host warned us to ___ early in the morning to beat the traffic.  [set off / take off / get off / turn off] → **set off**  — help: [8. set off]

### 2.3 Text with a word bank (`text-gap`)

*Complete the text with the words in the box. Use each word once. There are two extra words.*

> Last autumn, I decided to take a scenic rail trip across Scotland. Before leaving, I arranged our {1} online so that we would have a place to sleep upon arrival. Early on Friday morning, my friend and I arrived at the station and {2} off on our adventure. We had to hurry through the main hall because we did not want to {3} our train. The platform was extremely {4}, full of excited tourists and daily commuters. Fortunately, a railway guard helped us lift our heavy {5} onto the overhead racks. I had bought a cheap {6} ticket since I was returning by car later that week. Although our departure was briefly {7} by signal problems, the ride was spectacular. After several hours, we reached our final {8} in the mountain valley. We immediately went {9} along the historic streets and took photos of the castle. Before returning to the station, I bought a small {10} for my sister.

Box: accommodation, crowded, delayed, destination, during, luggage, miss, set, sightseeing, single, souvenir, traffic

- (1) {1} → **accommodation**  — help: [12. accommodation]
- (2) {2} → **set**  — help: [8. set off]
- (3) {3} → **miss**  — help: [14. miss]
- (4) {4} → **crowded**  — help: [13. crowded]
- (5) {5} → **luggage**  — help: [4. luggage]
- (6) {6} → **single**  — help: [11. single ticket]
- (7) {7} → **delayed**  — help: [3. delayed]
- (8) {8} → **destination**  — help: [1. destination]
- (9) {9} → **sightseeing**  — help: [5. sightseeing]
- (10) {10} → **souvenir**  — help: [6. souvenir]

### 2.4 Short answer with a given word (`word-form`)

*Complete each sentence with the correct form of the word given.*

- Example: The main market square was very ___ because it was a warm Saturday afternoon.  (CROWD) → **crowded**  — help: [13. crowded]
- (1) We put on our comfortable shoes and went ___ around the historic centre.  (SIGHTSEE) → **sightseeing**  — help: [5. sightseeing]
- (2) A local expert gave us a fascinating ___ tour of the historic town hall.  (GUIDE) → **guided**  — help: [9. guided tour]
- (3) Our open-top bus tour was ___ by half an hour because of heavy morning traffic.  (DELAY) → **delayed**  — help: [3. delayed]
- (4) Finding affordable ___ close to the city centre allowed us to walk to every museum.  (ACCOMMODATE) → **accommodation | accommodations**  — help: [12. accommodation]
- (5) We stopped at a street market near the tower to buy some colourful ___ for our family.  (SOUVENIR) → **souvenirs**  — help: [6. souvenir]
- (6) We stayed too long inside the art gallery and ___ the last sightseeing boat of the day.  (MISS) → **missed**  — help: [14. miss]
- (7) After we ___ at our city hostel, we immediately went out to explore the square.  (CHECK IN) → **checked in**  — help: [10. check in]
- (8) We were just ___ on our walking tour when the rain started.  (SET OFF) → **setting off**  — help: [8. set off]

### 2.5 Highlight chips (`chips`)

*Tap the correct word in each pair.*

> Arthur is an unlucky traveller who often has terrible journeys. Early yesterday morning, he had to {1} before sunrise to catch a flight to Berlin. When he arrived at the airport, the departure hall was completely {2} because several earlier flights had been disrupted. He rushed to the terminal desk to {3} and drop off his heavy suitcase. However, he could not find his printed {4} to get through the security gate. After printing a new one, he learned that his flight was {5} by three hours because of thick fog. He waited anxiously near the gate so that he would not {6} the final call. When the plane finally took off, bad weather prevented the pilot from reaching their planned {7}, so they were forced to land in Munich. With no trains running until morning, Arthur had to look for emergency {8} near the station so he could sleep.

- (1) {1} [set off / set up] → **set off**  — help: [8. set off]
- (2) {2} [crowded / empty] → **crowded**  — help: [13. crowded]
- (3) {3} [check in / check out] → **check in**  — help: [10. check in]
- (4) {4} [boarding pass / receipt] → **boarding pass**  — help: [7. boarding pass]
- (5) {5} [delayed / on time] → **delayed**  — help: [3. delayed]
- (6) {6} [miss / lose] → **miss**  — help: [14. miss]
- (7) {7} [destination / departure] → **destination**  — help: [1. destination]
- (8) {8} [accommodation / entertainment] → **accommodation**  — help: [12. accommodation]

## 3. grammar-passive (B2 grammar) – 140 s

**Vault (témamag, B2):**

Hatókör: At B2, the passive covers advanced forms including modal passives, passive gerunds, and passive infinitives, as well as impersonal reporting structures and causative have/get. Simple aspect tenses are assumed from earlier levels. Complex causative constructions with make/let and archaic passive forms are left for C1.

1. **Modal passives** – Use **modal + be + past participle** for present or future situations, and **modal + have been + past participle** for past situations. *All applications **must be submitted** before Friday afternoon. / The package **should have been delivered** yesterday morning.*
2. **Passive infinitives and gerunds** – Use **to be + past participle** after verbs taking an infinitive, and **being + past participle** after prepositions or verbs followed by a gerund. *She hopes **to be chosen** for the school debate team. / He dislikes **being told** how to organize his desk.*
3. **Reporting verbs: It is said that...** – Use **it + passive reporting verb + that** to express general beliefs, rumors, or opinions neutrally without naming specific people. ***It is believed that** the ancient manuscript dates back to the twelfth century. / **It was reported that** several flights were canceled due to fog.*
4. **Reporting verbs: Subject + passive verb + infinitive** – Transfer the subject to the start: use **subject + passive verb + to-infinitive** (or **to have + past participle** for an earlier event). *The director **is considered to be** an expert in marine biology. / The artifact **is thought to have been** stolen over fifty years ago.*
5. **Verbs with two objects in the passive** – When a verb has two objects, either can become the subject, but making the **indirect object (the person)** the subject is more common and natural. *We **were offered** a full refund by the manager. / A prize **was given to** the youngest participant in the race.*
6. **Causative have and get** – Use **have or get + object + past participle** when you arrange for someone else to perform a service for you. *We need to **have the roof repaired** before winter starts. / She **got her laptop fixed** at the local computer shop.*

### 3.1 Text with a word bank (`text-gap`)

*Complete the text with the words in the box. Use each word once. There are two extra words.*

> Hi Julian,
> Our plans for the summer music festival are finally moving forward! In fact, {1} was announced on the radio that our youth choir won first prize yesterday. Our conductor is {2} to be one of the most talented musicians in the county, so we are not surprised.
> 
> After the performance, every singer was {3} a commemorative medal by the organizers. Some younger members had felt nervous about {4} judged by a professional panel, but they stayed confident. The heavy trophy cannot {5} moved from the main stage until the festival officially ends on Sunday. However, the celebration flowers should have {6} delivered to the hall before the concert started, but the florist forgot our order!
> 
> Earlier today, the committee {7} the grand piano tuned by an expert technician. We still need to get our concert jackets {8} before the gala next weekend. All the performers hope to be {9} to the awards ceremony in London too. The winning song was reported {10} have been written more than a century ago.
> 
> See you soon,
> Marcus

Box: be, been, being, cleaned, considered, did, given, had, invited, it, there, to

- (1) {1} → **it**  — help: [3. Reporting verbs: It is said that...]
- (2) {2} → **considered**  — help: [4. Reporting verbs: Subject + passive verb + infinitive]
- (3) {3} → **given**  — help: [5. Verbs with two objects in the passive]
- (4) {4} → **being**  — help: [2. Passive infinitives and gerunds]
- (5) {5} → **be**  — help: [1. Modal passives]
- (6) {6} → **been**  — help: [1. Modal passives]
- (7) {7} → **had**  — help: [6. Causative have and get]
- (8) {8} → **cleaned**  — help: [6. Causative have and get]
- (9) {9} → **invited**  — help: [2. Passive infinitives and gerunds]
- (10) {10} → **to**  — help: [4. Reporting verbs: Subject + passive verb + infinitive]

### 3.2 Matching (`match`)

*Match the beginnings with the endings.*

- (1) The urgent parcel must ↔ have been delivered to the wrong address.  — help: [1. Modal passives]
- (2) The exhausted runner could not help ↔ being overwhelmed by emotion at the finish line.  — help: [2. Passive infinitives and gerunds]
- (3) It is widely believed that ↔ the ancient stone circle was built for astronomical observations.  — help: [3. Reporting verbs: It is said that...]
- (4) The stolen artwork is thought ↔ to have been taken out of the country decades ago.  — help: [4. Reporting verbs: Subject + passive verb + infinitive]
- (5) The airline passenger was offered ↔ a seat in business class because the plane was full.  — help: [5. Verbs with two objects in the passive]
- (6) We got our new flat ↔ painted by professional decorators before moving in.  — help: [6. Causative have and get]

### 3.3 Multiple choice (`mcq`)

*Choose the correct option to complete each sentence.*

- Example: The old library ___ down next spring to make room for a new community park.  [will be knocked / will knock / is knocking / will have knocked] → **will be knocked**  — help: [1. Modal passives]
- (1) The package ___ to the wrong address yesterday because nobody was at the front desk.  [must be delivered / must have been delivered / must deliver / must have delivered] → **must have been delivered**  — help: [1. Modal passives]
- (2) He left the meeting early to avoid ___ by the journalists waiting outside.  [being questioned / questioning / to be questioned / to question] → **being questioned**  — help: [2. Passive infinitives and gerunds]
- (3) ___ that the ancient castle was built over a thousand years ago.  [It is believed / There is believed / He is believed / That is believed] → **It is believed**  — help: [3. Reporting verbs: It is said that...]
- (4) The athlete is understood ___ a new world record during yesterday's race.  [to set / to have set / setting / having set] → **to have set**  — help: [4. Reporting verbs: Subject + passive verb + infinitive]
- (5) We usually ___ by a professional cleaner once every two months.  [have cleaned our carpets / get our carpets cleaned / have our carpets clean / get cleaned our carpets] → **get our carpets cleaned**  — help: [6. Causative have and get]
- (6) After several rounds of interviews, Sarah ___ the head teacher position.  [offered / was offered / was offering / has offered] → **was offered**  — help: [5. Verbs with two objects in the passive]
- (7) All the employees hope ___ about the upcoming changes before next week.  [to be informed / being informed / to inform / informing] → **to be informed**  — help: [2. Passive infinitives and gerunds]
- (8) The missing painting is thought ___ in a private gallery abroad.  [to be hidden / being hidden / to hide / hiding] → **to be hidden**  — help: [4. Reporting verbs: Subject + passive verb + infinitive]

### 3.4 Error hunt (`error-hunt`)

*Each sentence has one mistake. Tap the wrong word or words, then write the correction.*

- (1) The electricity bill should had been paid three days ago. → *had* (word 5) → **have** (The electricity bill should have been paid three days ago.)  — help: [1. Modal passives]
- (2) The famous author refused being interviewed by the local journalists after the talk. → *being* (word 5) → **to be** (The famous author refused to be interviewed by the local journalists after the talk.)  — help: [2. Passive infinitives and gerunds]
- (3) It is widely believe that drinking green tea has several health benefits. → *believe* (word 4) → **believed** (It is widely believed that drinking green tea has several health benefits.)  — help: [3. Reporting verbs: It is said that...]
- (4) The stolen painting is believed to having been taken out of the country. → *having* (word 7) → **have** (The stolen painting is believed to have been taken out of the country.)  — help: [4. Reporting verbs: Subject + passive verb + infinitive]
- (5) The first prize was presented of the winner by the committee president. → *of* (word 6) → **to** (The first prize was presented to the winner by the committee president.)  — help: [5. Verbs with two objects in the passive]
- (6) We need to have our roof repair before the winter storms arrive. → *repair* (word 7) → **repaired** (We need to have our roof repaired before the winter storms arrive.)  — help: [6. Causative have and get]
- (7) He walked into the building without be noticed by the security guard. → *be* (word 7) → **being | having been** (He walked into the building without being noticed by the security guard.)  — help: [2. Passive infinitives and gerunds]

### 3.5 Short answer with a given word (`word-form`)

*Complete each sentence with the correct form of the verb given.*

- Example: Nobody enjoys ___ while giving an important presentation to the class.  (interrupt) → **being interrupted**  — help: [2. Passive infinitives and gerunds]
- (1) The package should ___ yesterday, but nobody was at home to receive it.  (deliver) → **have been delivered**  — help: [1. Modal passives]
- (2) You really ought to have your eyes ___ before you start driving again.  (test) → **tested**  — help: [6. Causative have and get]
- (3) It is widely ___ that drinking plenty of water improves your concentration.  (believe) → **believed**  — help: [3. Reporting verbs: It is said that...]
- (4) The suspect is understood ___ the country several hours before the police arrived.  (leave) → **to have left**  — help: [4. Reporting verbs: Subject + passive verb + infinitive]
- (5) The young musician hopes ___ to the national youth orchestra this summer.  (admit) → **to be admitted**  — help: [2. Passive infinitives and gerunds]
- (6) Protective helmets must ___ at all times while visiting the construction site.  (wear) → **be worn**  — help: [1. Modal passives]
- (7) The company announced that every worker will ___ a bonus at the end of the year.  (offer) → **be offered | get offered**  — help: [5. Verbs with two objects in the passive] [1. Modal passives]
- (8) The athlete is considered ___ the best swimmer in the country today.  (be) → **to be**  — help: [4. Reporting verbs: Subject + passive verb + infinitive]

## 4. vocab-environment (C1 vocab) – 152 s

**Vault (témamag, C1):**

1. **biodiversity** – the variety of different plants and animals living in an area *The construction of the highway poses a serious threat to local biodiversity.*
2. **carbon footprint** – the total amount of greenhouse gases produced by a person or organization *Switching to rail freight helped the company cut its carbon footprint by a third.*
3. **depletion** – a large reduction in the amount or supply of something valuable *Overfishing has led to the severe depletion of cod stocks in the North Sea.*
4. **ecosystem** – all the living organisms in an area interacting with their physical environment *Pollution can disrupt a fragile marine ecosystem for decades.*
5. **emissions** – gases, smoke, or other substances sent out into the air *Tougher industrial regulations are needed to curb harmful toxic emissions.*
6. **fossil fuels** – energy sources like coal, oil, and natural gas formed from ancient organisms *Countries are investing heavily in renewables to reduce reliance on fossil fuels.*
7. **habitat loss** – the destruction or damage of the natural home of a plant or animal *Deforestation remains the leading cause of habitat loss for wild primates.*
8. **irreversible** – impossible to change back to an original state or condition *Scientists warn that polar ice melting could trigger irreversible changes.*
9. **mitigate** – to make something bad less severe, harmful, or painful *Urban planners planted thousands of trees to mitigate the effects of summer heat.*
10. **permafrost** – a layer of soil beneath the surface of the ground that remains frozen constantly *The thawing of Arctic permafrost releases large amounts of methane gas.*
11. **renewable** – energy from a source that is not depleted when used, like wind or solar power *The island now generates almost all its electricity from renewable sources.*
12. **runoff** – water or liquids that drain away from surface land into rivers and lakes *Agricultural runoff containing synthetic fertilizer caused massive algae blooms.*
13. **sustainable** – able to be maintained over time without exhausting natural resources *Timber firms must adopt sustainable forestry practices to keep their licenses.*
14. **tipping point** – the critical stage where a series of small changes becomes very hard to stop *Ecologists fear the coral reef has reached a critical tipping point.*

### 4.1 Short answer, no word given (`open-gap`)

*Write one word in each gap.*

- Example: Solar panels and wind turbines harness ___ energy sources that naturally replenish themselves over time. → **renewable**  — help: [11. renewable]
- (1) The national grid is systematically closing down generating stations that burn ___ fuels to switch to cleaner alternatives. → **fossil**  — help: [6. fossil fuels]
- (2) By supplying its factories exclusively with geothermal power, the manufacturer significantly reduced its corporate carbon ___. → **footprint**  — help: [2. carbon footprint]
- (3) Climatologists warn that replacing coal with clean energy must happen before global warming pushes the planet past a critical ___ point. → **tipping**  — help: [14. tipping point]
- (4) Before approving the floating solar array, authorities conducted an ecological survey to prevent ___ loss for nesting wetland birds. → **habitat**  — help: [7. habitat loss]
- (5) Unlike traditional coal-fired power stations, modern nuclear and hydroelectric plants generate electricity without direct greenhouse gas ___. → **emissions | emission**  — help: [5. emissions]
- (6) Investing in offshore wind farms is vital for achieving ___ development that satisfies current power needs without harming future generations. → **sustainable**  — help: [13. sustainable]
- (7) Ecologists monitored the new hydro reservoir to assess its impact on local ___, specifically the variety and abundance of native species. → **biodiversity**  — help: [1. biodiversity]
- (8) To support heavy wind turbines in the far north, engineers must anchor the towers into the solid, perpetually frozen ground called ___. → **permafrost**  — help: [10. permafrost]

### 4.2 Error hunt (`error-hunt`)

*Each sentence has one mistake. Tap the wrong word or words, then write the correction.*

- (1) To protect the sensitive nature reserve, researchers try to minimise their carbon print by using electric field vehicles. → *print* (word 13) → **footprint** (To protect the sensitive nature reserve, researchers try to minimise their carbon footprint by using electric field vehicles.)  — help: [2. carbon footprint]
- (2) Conservationists fear that the fragile arctic habitat is approaching an ecological tipping moment from which wildlife cannot recover. → *moment* (word 13) → **point** (Conservationists fear that the fragile arctic habitat is approaching an ecological tipping point from which wildlife cannot recover.)  — help: [14. tipping point]
- (3) Expanding cattle ranches near the national park boundary are now the primary driver of habitat lost for native jaguars. → *lost* (word 16) → **loss** (Expanding cattle ranches near the national park boundary are now the primary driver of habitat loss for native jaguars.)  — help: [7. habitat loss]
- (4) The wildlife sanctuary has prohibited all patrol boats that run on fossil energies to keep the marine breeding bays clean. → *energies* (word 13) → **fuels** (The wildlife sanctuary has prohibited all patrol boats that run on fossil fuels to keep the marine breeding bays clean.)  — help: [6. fossil fuels]
- (5) The remote wildlife monitoring station relies entirely on recyclable energy generated by solar panels and wind turbines. → *recyclable* (word 9) → **renewable | clean | green** (The remote wildlife monitoring station relies entirely on renewable energy generated by solar panels and wind turbines.)  — help: [11. renewable]
- (6) Ecologists warn that the draining of the peat bog will cause reversible damage, leaving the endangered wetland frogs with no chance of recovery. → *reversible* (word 12) → **irreversible | irreparable | permanent** (Ecologists warn that the draining of the peat bog will cause irreversible damage, leaving the endangered wetland frogs with no chance of recovery.)  — help: [8. irreversible]
- (7) Unregulated commercial fishing around the marine reserve has caused a severe depleting of prey species, threatening resident seal colonies. → *depleting* (word 12) → **depletion | reduction** (Unregulated commercial fishing around the marine reserve has caused a severe depletion of prey species, threatening resident seal colonies.)  — help: [3. depletion]

### 4.3 Matching (`match`)

*Match the words with their meanings.*

- (1) carbon footprint ↔ the total amount of greenhouse gases produced by an industrial operation  — help: [2. carbon footprint]
- (2) emissions ↔ polluting gases and substances that factories discharge into the atmosphere  — help: [5. emissions]
- (3) fossil fuels ↔ non-renewable energy sources such as coal and oil consumed by heavy industry  — help: [6. fossil fuels]
- (4) irreversible ↔ impossible to repair or return to an earlier state once damage has occurred  — help: [8. irreversible]
- (5) mitigate ↔ to reduce the severity or harmful impact of environmental pollution  — help: [9. mitigate]
- (6) runoff ↔ liquid waste containing industrial chemicals that drains into soil or waterways  — help: [12. runoff]
- (7) sustainable ↔ using production methods that do not deplete resources or harm the environment  — help: [13. sustainable]

### 4.4 Text with a word bank (`text-gap`)

*Complete the text with the words in the box. Use each word once. There are two extra words.*

> When agronomist David Miller took charge of the estate, decades of intensive cultivation had brought the land to a crisis. Over-tilling had caused the rapid {1} of organic carbon stored within the soil. During seasonal rainstorms, chemical {2} from neighbouring fields washed into waterways, contaminating local drinking supplies. David recognized the need to treat the ground not as lifeless dirt, but as an intricate biological {3} that required protection. To enhance subterranean {4}, he sowed diverse cover crops, encouraging beneficial worms and microbes to flourish. He also adopted strictly {5} agricultural methods, banning heavy ploughs to avoid causing {6} damage to fragile subsoil structures. The farm had been approaching a critical {7} point beyond which natural regeneration would fail. In order to {8} moisture loss during summer droughts, workers applied thick protective layers of organic straw. Finally, David ceased burning fossil {9} in tractors, drastically reducing greenhouse gas {10} while restoring ecological vitality.

Box: altitude, biodiversity, depletion, ecosystem, emissions, fuels, irreversible, mitigate, runoff, steadily, sustainable, tipping

- (1) {1} → **depletion**  — help: [3. depletion]
- (2) {2} → **runoff**  — help: [12. runoff]
- (3) {3} → **ecosystem**  — help: [4. ecosystem]
- (4) {4} → **biodiversity**  — help: [1. biodiversity]
- (5) {5} → **sustainable**  — help: [13. sustainable]
- (6) {6} → **irreversible**  — help: [8. irreversible]
- (7) {7} → **tipping**  — help: [14. tipping point]
- (8) {8} → **mitigate**  — help: [9. mitigate]
- (9) {9} → **fuels**  — help: [6. fossil fuels]
- (10) {10} → **emissions**  — help: [5. emissions]

### 4.5 Highlight chips (`chips`)

*Tap the correct word in each pair.*

> What an intense week out on the icebreaker! On Tuesday, our team took core samples from the thawing {1} along the Arctic coastline. The softening ground is releasing massive amounts of greenhouse gas {2} trapped for millennia. Our lead climatologist fears we could cross a critical {3} sooner than expected, triggering {4} shifts in the polar climate that cannot be undone. On Thursday, we analysed deep-sea water to see how the fragile marine {5} is holding up under these pressures. We detected substantial chemical {6} carried into the ocean from distant rivers, alongside a rapid {7} of oxygen levels in the warming waters. Tomorrow we're presenting practical strategies to help {8} these severe environmental impacts before we head back to port.

- (1) {1} [permafrost / bedrock] → **permafrost**  — help: [10. permafrost]
- (2) {2} [emissions / omissions] → **emissions**  — help: [5. emissions]
- (3) {3} [tipping point / boiling point] → **tipping point**  — help: [14. tipping point]
- (4) {4} [irreversible / irreplaceable] → **irreversible**  — help: [8. irreversible]
- (5) {5} [ecosystem / atmosphere] → **ecosystem**  — help: [4. ecosystem]
- (6) {6} [runoff / fallout] → **runoff**  — help: [12. runoff]
- (7) {7} [depletion / deletion] → **depletion**  — help: [3. depletion]
- (8) {8} [mitigate / militate] → **mitigate**  — help: [9. mitigate]
