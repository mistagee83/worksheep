# Generált blokkok – 1. kör (promptok version 1), összehasonlításnak

Generálva: `npm run generate:review` (2026-11-28 09:46 UTC), modell: gemini-3.8-flash. Ne szerkeszd kézzel.

20 blokk 4 lapon; sikertelen lap: 0. Kredit a végén: 96 (indult: 100, lapanként 1, sikertelennél visszaírva).

## Tokenek és költség

Ár: gemini-3.8-flash, 1M tokenre 0.75 / 3.75 USD (bemenet / kimenet, a gondolkodás kimenetnek számít), 2027-től 1.5 / 7.5 USD.

| Lap | Blokk | Próbálkozás | Bemenet | Kimenet | Gondolkodás | Költség most | 2027-től |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `mcq` | 1 | 1,998 | 682 | 713 | $0.0067 | $0.0135 |
| 1 | `word-form` | 1 | 1,765 | 265 | 1,625 | $0.0084 | $0.0168 |
| 1 | `open-gap` | 1 | 1,579 | 447 | 6,585 | $0.0276 | $0.0551 |
| 1 | `chips` | 1 | 1,625 | 523 | 5,862 | $0.0252 | $0.0503 |
| 1 | `error-hunt` | 1 | 1,555 | 377 | 9,488 | $0.0382 | $0.0763 |
| 2 | `match` | 1 | 1,191 | 301 | 866 | $0.0053 | $0.0105 |
| 2 | `mcq` | 1 | 1,973 | 688 | 1,992 | $0.0115 | $0.0231 |
| 2 | `text-gap` | 1 | 1,721 | 554 | 4,275 | $0.0194 | $0.0388 |
| 2 | `word-form` | 1 | 1,740 | 534 | 1,786 | $0.0100 | $0.0200 |
| 2 | `chips` | 1 | 1,600 | 542 | 5,493 | $0.0238 | $0.0477 |
| 3 | `text-gap` | 1 | 1,746 | 547 | 8,606 | $0.0356 | $0.0713 |
| 3 | `match` | 1 | 1,216 | 275 | 4,341 | $0.0182 | $0.0364 |
| 3 | `mcq` | 1 | 1,998 | 734 | 2,709 | $0.0144 | $0.0288 |
| 3 | `error-hunt` | 1 | 1,555 | 402 | 4,140 | $0.0182 | $0.0364 |
| 3 | `word-form` | 1 | 1,765 | 562 | 4,262 | $0.0194 | $0.0388 |
| 4 | `open-gap` | 1 | 1,553 | 474 | 3,562 | $0.0163 | $0.0326 |
| 4 | `error-hunt` | 1 | 1,529 | 394 | 5,434 | $0.0230 | $0.0460 |
| 4 | `match` | 1 | 1,190 | 311 | 748 | $0.0049 | $0.0097 |
| 4 | `text-gap` | 1 | 1,720 | 547 | 6,293 | $0.0269 | $0.0539 |
| 4 | `chips` | 1 | 1,599 | 518 | 3,301 | $0.0155 | $0.0310 |
| **Összesen** | 20 | 20 | 32,618 | 9,677 | 82,081 | $0.3686 | $0.7371 |
| **Blokkonként átlag** | | | 1,631 | 484 | 4,104 | $0.0184 | $0.0369 |

## 1. Past simple (A2 grammar) – 105 s

### 1.1 Multiple choice (`mcq`)

*Choose the correct option to complete each sentence.*

- Example: Yesterday, Liam ___ his grandparents in the village.  [visited / visits / is visiting / visit] → **visited**
- (1) We ___ some fresh fruit at the market this morning.  [buyed / bought / buy / buying] → **bought**
- (2) Emma ___ to school yesterday because she had a cold.  [didn't went / didn't go / wasn't go / doesn't go] → **didn't go**
- (3) Where ___ you spend your summer holidays last year?  [did / were / do / have] → **did**
- (4) The train was late, so we ___ tired when we arrived.  [are / were / was / did] → **were**
- (5) Marco ___ a lovely postcard to his parents two days ago.  [wrote / writed / writes / written] → **wrote**
- (6) What time did you ___ your dinner last night?  [ate / eat / eaten / eating] → **eat**
- (7) The weather was terrible, so the children ___ happy at the beach.  [didn't / weren't / wasn't / aren't] → **weren't**
- (8) Sarah ___ the bus to the library half an hour ago.  [catched / catches / caught / is catching] → **caught**

### 1.2 Short answer with a given word (`word-form`)

*Complete each sentence with the past simple form of the verb.*

- Example: We ___ a film at home yesterday evening.  (watch) → **watched**
- (1) Dan ___ a new jacket at the shopping centre on Saturday.  (buy) → **bought**
- (2) The train was late, so we ___ at the hotel around midnight.  (arrive) → **arrived**
- (3) Sara ___ all the heavy bags into the kitchen.  (carry) → **carried**
- (4) I ___ my keys in the car, so I had to walk home.  (leave) → **left**
- (5) The rain suddenly ___ and the sun came out.  (stop) → **stopped**
- (6) Our teacher ___ us a funny story before the lesson ended.  (tell) → **told**
- (7) My brother ___ his room before our guests came.  (tidy) → **tidied**
- (8) We ran to the bus stop and ___ the last bus into town.  (catch) → **caught**

### 1.3 Short answer, no word given (`open-gap`)

*Write one word in each gap.*

- Example: What time ___ your train arrive yesterday evening? → **did**
- (1) How much money ___ you spend on that jacket last weekend? → **did**
- (2) My grandparents ___ both born in a small village near the sea. → **were**
- (3) There ___ a sandwich on the plate ten minutes ago, but now it is gone. → **was**
- (4) The bus arrived in the city centre ten minutes ___. → **ago**
- (5) We wanted to play tennis, but we ___ not have any rackets. → **did**
- (6) Where ___ you and your brother yesterday afternoon at four o'clock? → **were**
- (7) There ___ a big storm over the city last night. → **was**
- (8) How long ___ it take you to clean the kitchen yesterday? → **did**

### 1.4 Highlight chips (`chips`)

*Tap the correct form in each pair.*

> Last weekend, my brother and I {1} to the seaside by train. The weather {2} sunny and warm, so we spent the whole day outside. Fortunately, it {3} at all during our trip. First, we walked along the quiet beach and {4} several dolphins swimming near the coast. At lunchtime, we {5} some fresh fish and chips at a friendly local café. In the afternoon, we {6} tired, so we walked all the way to the old lighthouse on the hill. We took lots of great photos from the top. {7} you do anything interesting on Saturday? On the way back to the station, we {8} some postcards for our grandparents.

- (1) {1} [went / goed] → **went**
- (2) {2} [were / was] → **was**
- (3) {3} [didn't rained / didn't rain] → **didn't rain**
- (4) {4} [saw / seen] → **saw**
- (5) {5} [eat / ate] → **ate**
- (6) {6} [weren't / wasn't] → **weren't**
- (7) {7} [Do / Did] → **Did**
- (8) {8} [bought / buyed] → **bought**

### 1.5 Error hunt (`error-hunt`)

*Each sentence has one mistake. Tap the wrong word or words, then write the correction.*

- (1) What time did the train arrived at the station yesterday? → *arrived* (word 6) → **arrive** (What time did the train arrive at the station yesterday?)
- (2) We didn't saw the beginning of the film because we were late. → *saw* (word 3) → **see** (We didn't see the beginning of the film because we were late.)
- (3) The students was excited about the trip to the science museum. → *was* (word 3) → **were** (The students were excited about the trip to the science museum.)
- (4) My parents buyed a comfortable new sofa last Saturday. → *buyed* (word 3) → **bought** (My parents bought a comfortable new sofa last Saturday.)
- (5) The weather weren't very good during our holiday in Scotland. → *weren't* (word 3) → **wasn't | was not** (The weather wasn't very good during our holiday in Scotland.)
- (6) The cinema tickets costed twenty pounds for both of us. → *costed* (word 4) → **cost** (The cinema tickets cost twenty pounds for both of us.)

## 2. Travel and holidays (B1 vocab) – 64 s

### 2.1 Matching (`match`)

*Match the words with their meanings.*

- (1) souvenir ↔ an object you buy to remember a place you visited
- (2) boarding pass ↔ an official document that allows you to get onto a plane
- (3) destination ↔ the final place that someone is travelling to
- (4) luggage ↔ the bags and suitcases you take on a trip
- (5) sightseeing ↔ the activity of visiting famous or interesting places
- (6) campsite ↔ an outdoor area where people can stay in tents
- (7) departure ↔ the act of leaving a place at the start of a journey

### 2.2 Multiple choice (`mcq`)

*Choose the correct word to complete each sentence.*

- Example: I bought a small model of the tower as a ___ to remember my holiday.  [souvenir / journey / ticket / customs] → **souvenir**
- (1) Please show your ___ pass and passport to the airline staff.  [driving / boarding / landing / parking] → **boarding**
- (2) Our flight was ___ by two hours because of severe thunderstorms.  [missed / arrived / delayed / cancelled] → **delayed**
- (3) We spent the afternoon ___ and took photos of the old palace.  [sightseeing / camping / surfing / climbing] → **sightseeing**
- (4) Passengers are only allowed to take one piece of hand ___ onto the plane.  [transport / traffic / journey / luggage] → **luggage**
- (5) After a long drive across the mountains, we finally reached our ___.  [destination / direction / departure / distance] → **destination**
- (6) I bought a practical ___ to help us find the best museums and restaurants in town.  [passport / guidebook / notebook / dictionary] → **guidebook**
- (7) We drove our car onto the ___ to cross the sea to the island.  [coach / tram / ferry / helicopter] → **ferry**
- (8) You should check the train ___ to see when the next service to London leaves.  [platform / suitcase / receipt / timetable] → **timetable**

### 2.3 Text with a word bank (`text-gap`)

*Complete the text by writing one word from the box in each gap.*

> Last July, my brother and I went on our first holiday abroad. Several weeks earlier, we {1} our plane tickets online to get a cheaper price. On the morning of our departure, we packed all our clothes into one large {2} so that we did not have to carry several bags. When we arrived at the airport, an officer examined each {3} before allowing us to enter the departures area. We were worried our {4} might be cancelled because of heavy rain, but luckily the screen said it was on time. Before getting on the plane, the airline staff checked our {5} pass at the gate. After landing safely at our final {6}, we took a bus to the town centre. The next day, we joined a walking tour led by a friendly {7} who explained the history of the castle. We spent the afternoon doing some {8} and taking pictures of ancient monuments. Before leaving, I bought a colourful {9} at a gift shop for my parents. We spent the last two days relaxing on the {10} under the warm sun.

Box: beach, boarding, booked, delayed, destination, flight, foreign, guide, passport, sightseeing, souvenir, suitcase

- (1) {1} → **booked**
- (2) {2} → **suitcase**
- (3) {3} → **passport**
- (4) {4} → **flight**
- (5) {5} → **boarding**
- (6) {6} → **destination**
- (7) {7} → **guide**
- (8) {8} → **sightseeing**
- (9) {9} → **souvenir**
- (10) {10} → **beach**

### 2.4 Short answer with a given word (`word-form`)

*Complete each sentence with the correct form of the word given.*

- Example: The old town attracts thousands of ___ every summer.  (TOUR) → **tourists**
- (1) Please check the screen for the exact ___ time of our train.  (DEPART) → **departure**
- (2) I called the hotel to confirm our room ___.  (RESERVE) → **reservation**
- (3) The bus seats were very ___, so my back hurt all day.  (COMFORT) → **uncomfortable**
- (4) Our ___ to Madrid was delayed by two hours.  (FLY) → **flight**
- (5) Heavy snow caused the ___ of all flights this morning.  (CANCEL) → **cancellation | cancelation**
- (6) The ancient castle is the most popular tourist ___ in the region.  (ATTRACT) → **attraction**
- (7) We received a warm welcome on our ___ at the hotel.  (ARRIVE) → **arrival**
- (8) The local market was very ___, with people everywhere.  (CROWD) → **crowded**

### 2.5 Highlight chips (`chips`)

*Tap the correct word in each pair.*

> Last summer, my sister and I travelled to Italy for a short holiday. We decided to {1} our flight tickets three weeks in advance to get a good price. At the airport, we went straight to the check-in {2} to drop off our large suitcases. The airline agent checked our passports and handed us each a boarding {3}. However, a loud announcement soon told the waiting {4} that our plane was delayed. Once we were in the air, a friendly flight {5} offered us cold drinks and snacks. After arriving in Rome, we left our bags at the hotel and went {6} in the historic centre. From the top of the famous hill, we had an amazing {7} of the ancient ruins. On the final afternoon, I bought a small painted bowl as a {8} to remember our holiday.

- (1) {1} [order / book] → **book**
- (2) {2} [desk / office] → **desk**
- (3) {3} [ticket / pass] → **pass**
- (4) {4} [passengers / guests] → **passengers**
- (5) {5} [waiter / attendant] → **attendant**
- (6) {6} [sightseeing / viewing] → **sightseeing**
- (7) {7} [look / view] → **view**
- (8) {8} [souvenir / memory] → **souvenir**

## 3. The passive (B2 grammar) – 92 s

### 3.1 Text with a word bank (`text-gap`)

*Complete the text with the words in the box. Use each word once. There are two extra words.*

> The town’s medieval castle has {1} visited by thousands of tourists since its reopening last spring. Originally constructed in 1340, the fortress {2} heavily damaged during a major siege three centuries later. Most of the surrounding walls {3} completely destroyed at that time, leaving only the central tower intact. For decades, the ruins were neglected, but last year a massive conservation project was launched {4} the Heritage Council. While the ancient stonework was {5} repaired by masons last winter, workers unexpectedly discovered a sealed chamber. It is now {6} that this room served as a secret treasury during times of conflict. According to local officials, visitors will soon {7} allowed to enter the underground chamber. Today, the site {8} regarded as the region’s most significant historical attraction. School groups that arrive this week are {9} a free guided tour of the newly opened rooms. In addition, the castle is said {10} have the finest collection of medieval weapons in the country.

Box: been, was, were, by, being, believed, be, is, given, to, having, done

- (1) {1} → **been**
- (2) {2} → **was**
- (3) {3} → **were**
- (4) {4} → **by**
- (5) {5} → **being**
- (6) {6} → **believed**
- (7) {7} → **be**
- (8) {8} → **is**
- (9) {9} → **given**
- (10) {10} → **to**

### 3.2 Matching (`match`)

*Match the beginnings with the endings.*

- (1) The stolen jewellery is believed ↔ to have been hidden in an abandoned warehouse.
- (2) The young tennis player insisted on ↔ being coached by her former trainer.
- (3) All visitors to the chemical plant must ↔ be provided with safety helmets and goggles.
- (4) The local newspaper reported ↔ that the historic theatre would be demolished.
- (5) If the instructions had been clearer, the machine ↔ would not have been damaged so badly.
- (6) During the storm last night, several large trees ↔ were blown down across the main road.

### 3.3 Multiple choice (`mcq`)

*Choose the correct option to complete each sentence.*

- Example: Safety helmets must ___ at all times on the construction site.  [be worn / wear / being worn / have worn] → **be worn**
- (1) Be careful walking through the hall; the wooden floor ___ right now.  [is polishing / is being polished / has polished / is been polished] → **is being polished**
- (2) The parcel ___ to the wrong address, which is why it never arrived.  [must have sent / must be sending / must have been sent / must have been sending] → **must have been sent**
- (3) The actor insisted on ___ by his full name in all promotional material.  [addressing / to be addressed / been addressed / being addressed] → **being addressed**
- (4) When we arrived at the garage, our car ___ by two mechanics.  [was inspecting / had inspected / was being inspected / was been inspected] → **was being inspected**
- (5) The company director ___ to be considering a merger with an international firm.  [is rumoured / is rumour / has rumoured / rumours] → **is rumoured**
- (6) Sarah hopes ___ to the university hockey team this semester.  [to choose / to be chosen / being chosen / chosen] → **to be chosen**
- (7) By the time the firefighters arrived, the blaze ___ by the neighbours.  [had already extinguished / were already extinguishing / have already been extinguished / had already been extinguished] → **had already been extinguished**
- (8) All candidates ___ of the interview results by email next Monday.  [will notify / are notifying / will be notified / have notified] → **will be notified**

### 3.4 Error hunt (`error-hunt`)

*Each sentence has one mistake. Tap the wrong word or words, then write the correction.*

- (1) The community centre is currently been redecorated, so classes have moved next door. → *been* (word 6) → **being** (The community centre is currently being redecorated, so classes have moved next door.)
- (2) The ancient bridge is believed to have built by Roman soldiers in the first century. → *have built* (word 7–8) → **have been built** (The ancient bridge is believed to have been built by Roman soldiers in the first century.)
- (3) A serious power cut was occurred during the storm, leaving the entire village in darkness. → *was occurred* (word 5–6) → **occurred | happened** (A serious power cut occurred during the storm, leaving the entire village in darkness.)
- (4) Many employees complained about not been consulted before the new rules were introduced. → *been* (word 6) → **being | having been** (Many employees complained about not being consulted before the new rules were introduced.)
- (5) The urgent message should have delivered to the director as soon as it arrived. → *have delivered* (word 5–6) → **have been delivered** (The urgent message should have been delivered to the director as soon as it arrived.)
- (6) All passengers were made wait outside the terminal while the security check took place. → *wait* (word 5) → **to wait** (All passengers were made to wait outside the terminal while the security check took place.)

### 3.5 Short answer with a given word (`word-form`)

*Complete each sentence with the correct passive form of the verb.*

- Example: The town library ___ by hundreds of students every weekday.  (visit) → **is visited**
- (1) The first modern Olympic Games ___ in Athens in 1896.  (hold) → **were held**
- (2) Look at the old bridge; it ___ by engineers right now.  (repair) → **is being repaired | 's being repaired**
- (3) While the band was playing, free drinks ___ to all the guests.  (serve) → **were being served**
- (4) Three modern hospitals ___ in the province since the beginning of the decade.  (build) → **have been built**
- (5) The detective realized that the front door ___ before the alarm went off.  (unlock) → **had been unlocked**
- (6) She managed to leave the crowded room without ___ by any of the reporters.  (notice) → **being noticed**
- (7) This portable heater is designed ___ in small bedrooms and offices.  (use) → **to be used**
- (8) The urgent report should ___ yesterday, but the office network went down.  (send) → **have been sent | 've been sent**

## 4. The environment (C1 vocab) – 65 s

### 4.1 Short answer, no word given (`open-gap`)

*Write the missing word in each gap.*

- Example: The local council decided to crack ___ on illegal dumping in protected nature reserves. → **down**
- (1) Scientists fear that the island's unique bird population could be wiped ___ by invasive predators. → **out**
- (2) Unprecedented summer heatwaves have taken a heavy toll ___ agricultural productivity. → **on | upon**
- (3) Arctic wildlife is exceptionally vulnerable ___ the rapid loss of sea ice. → **to**
- (4) Much of the soil degradation in the valley stems ___ decades of intensive farming. → **from**
- (5) Untreated wastewater discharge has resulted ___ widespread contamination of the river. → **in**
- (6) Environmental policymakers are still grappling ___ the complex issue of electronic waste. → **with**
- (7) Several species of coral are now ___ threat of extinction from ocean acidification. → **under**
- (8) Transport and logistics account ___ nearly a quarter of the country's greenhouse gas emissions. → **for**

### 4.2 Error hunt (`error-hunt`)

*Each sentence has one mistake. Tap the wrong word or words, then write the correction.*

- (1) The airline encourages passengers to make a voluntary donation to offset their carbon print. → *print* (word 14) → **footprint** (The airline encourages passengers to make a voluntary donation to offset their carbon footprint.)
- (2) Widespread deforestation along the mountain slopes has accelerated ground erosion during heavy rains. → *ground* (word 9) → **soil** (Widespread deforestation along the mountain slopes has accelerated soil erosion during heavy rains.)
- (3) Conservationists launched a confined breeding programme to save the endangered lynx from dying out. → *confined* (word 4) → **captive** (Conservationists launched a captive breeding programme to save the endangered lynx from dying out.)
- (4) Strict global agreements successfully phased out the substances responsible for the exhaustion of the ozone layer. → *exhaustion* (word 12) → **depletion** (Strict global agreements successfully phased out the substances responsible for the depletion of the ozone layer.)
- (5) Dangerous chemicals absorbed by plankton eventually accumulate in predators higher up the feeding chain. → *feeding* (word 13) → **food** (Dangerous chemicals absorbed by plankton eventually accumulate in predators higher up the food chain.)
- (6) The city council voted to prohibit unique-use plastics such as cups and cutlery in public venues. → *unique-use* (word 7) → **single-use** (The city council voted to prohibit single-use plastics such as cups and cutlery in public venues.)

### 4.3 Matching (`match`)

*Match the environmental terms with their definitions.*

- (1) biodiversity ↔ the variety of plant and animal life in a particular habitat
- (2) carbon sink ↔ a natural reservoir that absorbs more greenhouse gas than it emits
- (3) tipping point ↔ a critical threshold beyond which ecological changes become irreversible
- (4) runoff ↔ water and agricultural chemicals that drain into local rivers and lakes
- (5) depletion ↔ the significant reduction in the available quantity of a natural resource
- (6) reforestation ↔ the process of planting trees on land where an old woodland once stood
- (7) bycatch ↔ unwanted marine creatures caught unintentionally during commercial fishing

### 4.4 Text with a word bank (`text-gap`)

*Complete the text with the words in the box. Write one word in each gap and use each word once. There are two extra words.*

> Many ecologists argue that addressing climate change requires far more than simply curbing greenhouse gas {1}. Large-scale habitat restoration, particularly the preservation of peatlands and coastal wetlands, plays a crucial role because these ecosystems actively {2} atmospheric carbon. When left undisturbed, they serve as vital natural sinks, thereby {3} the pace of global warming. Unfortunately, widespread land {4} and deforestation continue to compromise their ability to function effectively. Intensive agricultural practices, such as excessive fertiliser application, lead to toxic {5} that devastates aquatic ecosystems. Furthermore, the relentless destruction of {6} habitats threatens thousands of endangered species with imminent {7}. Addressing these multifaceted challenges demands {8} international cooperation rather than fragmented national efforts. Governments must introduce policies that actively {9} sustainable farming and penalise environmental neglect. Without a profound transformation in how societies manage natural capital, the transition towards ecological {10} will remain out of reach.

Box: emissions, sequester, mitigating, degradation, runoff, pristine, extinction, concerted, incentivise, resilience, steadily, fossil

- (1) {1} → **emissions**
- (2) {2} → **sequester**
- (3) {3} → **mitigating**
- (4) {4} → **degradation**
- (5) {5} → **runoff**
- (6) {6} → **pristine**
- (7) {7} → **extinction**
- (8) {8} → **concerted**
- (9) {9} → **incentivise**
- (10) {10} → **resilience**

### 4.5 Highlight chips (`chips`)

*Tap the correct word in each pair.*

> Recent environmental assessments highlight the alarming {1} of coastal wetlands. When these fragile habitats are destroyed, their natural capacity to {2} carbon drops sharply. Furthermore, agricultural {3}, laden with synthetic chemicals, continuously contaminates estuaries and suffocates aquatic life. To counter the impact, major corporations are pressured to {4} their carbon footprints rather than rely on misleading publicity. Ecologists warn that the ongoing decline of marine {5} could permanently disrupt aquatic food chains. Because fossil fuels are {6} resources, countries are accelerating the transition toward clean power. However, technological solutions alone cannot succeed unless remaining {7} ecosystems receive strict legal protection. Without urgent {8} efforts, many vulnerable species face complete extinction.

- (1) {1} [degradation / devaluation] → **degradation**
- (2) {2} [sequester / detain] → **sequester**
- (3) {3} [runoff / overflow] → **runoff**
- (4) {4} [offset / cancel] → **offset**
- (5) {5} [biodiversity / variance] → **biodiversity**
- (6) {6} [finite / terminal] → **finite**
- (7) {7} [pristine / obsolete] → **pristine**
- (8) {8} [conservation / containment] → **conservation**
