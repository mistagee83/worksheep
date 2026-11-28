# Generált blokkok – átnézésre

Generálva: `npm run generate:review` (2026-11-28 10:44 UTC), modell: gemini-3.8-flash. Ne szerkeszd kézzel.

20 blokk 4 lapon; sikertelen lap: 0. Kredit a végén: 96 (indult: 100, lapanként 1, sikertelennél visszaírva).

## Tokenek és költség

Ár: gemini-3.8-flash, 1M tokenre 0.75 / 3.75 USD (bemenet / kimenet, a gondolkodás kimenetnek számít), 2027-től 1.5 / 7.5 USD.

| Lap | Blokk | Próbálkozás | Bemenet | Kimenet | Gondolkodás | Költség most | 2027-től |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `mcq` | 1 | 2,109 | 665 | 2,294 | $0.0127 | $0.0254 |
| 1 | `word-form` | 1 | 1,882 | 505 | 1,131 | $0.0075 | $0.0151 |
| 1 | `open-gap` | 1 | 1,734 | 493 | 10,349 | $0.0420 | $0.0839 |
| 1 | `chips` | 1 | 1,773 | 521 | 7,609 | $0.0318 | $0.0636 |
| 1 | `error-hunt` | 1 | 1,664 | 424 | 3,240 | $0.0150 | $0.0300 |
| 2 | `match` | 1 | 1,343 | 295 | 822 | $0.0052 | $0.0104 |
| 2 | `mcq` | 1 | 2,117 | 694 | 2,833 | $0.0148 | $0.0296 |
| 2 | `text-gap` | 1 | 1,915 | 524 | 6,864 | $0.0291 | $0.0583 |
| 2 | `word-form` | 1 | 1,890 | 544 | 1,504 | $0.0091 | $0.0182 |
| 2 | `chips` | 1 | 1,782 | 540 | 5,411 | $0.0237 | $0.0473 |
| 3 | `text-gap` | 1 | 1,905 | 554 | 6,174 | $0.0267 | $0.0533 |
| 3 | `match` | 1 | 1,335 | 269 | 1,132 | $0.0063 | $0.0125 |
| 3 | `mcq` | 1 | 2,109 | 711 | 1,890 | $0.0113 | $0.0227 |
| 3 | `error-hunt` | 1 | 1,664 | 422 | 9,197 | $0.0373 | $0.0746 |
| 3 | `word-form` | 1 | 1,882 | 542 | 4,633 | $0.0208 | $0.0416 |
| 4 | `open-gap` | 1 | 1,741 | 483 | 7,104 | $0.0298 | $0.0595 |
| 4 | `error-hunt` | 1 | 1,671 | 391 | 4,145 | $0.0183 | $0.0365 |
| 4 | `match` | 1 | 1,342 | 271 | 847 | $0.0052 | $0.0104 |
| 4 | `text-gap` | 1 | 1,910 | 557 | 4,538 | $0.0205 | $0.0411 |
| 4 | `chips` | 1 | 1,782 | 545 | 3,165 | $0.0152 | $0.0305 |
| **Összesen** | 20 | 20 | 35,550 | 9,950 | 84,882 | $0.3823 | $0.7646 |
| **Blokkonként átlag** | | | 1,778 | 498 | 4,244 | $0.0191 | $0.0382 |

## 1. Past simple (A2 grammar) – 112 s

### 1.1 Multiple choice (`mcq`)

*Choose the correct option to complete each sentence.*

- Example: Emma ___ an email from her teacher yesterday afternoon.  [receive / received / receives / is receiving] → **received**
- (1) We ___ a great film at the cinema last night.  [seed / saw / see / seen] → **saw**
- (2) Dan was tired, so he ___ go to tennis practice yesterday.  [wasn't / doesn't / didn't / isn't] → **didn't**
- (3) ___ you find your school bag under the desk this morning?  [Did / Were / Have / Do] → **Did**
- (4) Mia ___ a chocolate cake for her brother's birthday on Sunday.  [maked / make / makes / made] → **made**
- (5) I checked my bag, but I didn't ___ my bus ticket.  [found / find / finds / finding] → **find**
- (6) The museum tickets ___ quite cheap when we visited last week.  [did / was / were / are] → **were**
- (7) What time did the train ___ at the station yesterday?  [arrived / arriving / arrives / arrive] → **arrive**
- (8) Oliver ___ for his science test all evening yesterday.  [studied / studyed / studies / is studying] → **studied**

### 1.2 Short answer with a given word (`word-form`)

*Complete each sentence with the past simple of the verb.*

- Example: We ___ at a small café last night.  (meet) → **met**
- (1) Emma ___ a postcard to her cousin yesterday.  (write) → **wrote**
- (2) They ___ soccer in the park on Saturday afternoon.  (play) → **played**
- (3) Jack ___ his house keys on the way to school this morning.  (lose) → **lost**
- (4) We ___ fresh fruit at the market two days ago.  (buy) → **bought**
- (5) The train ___ at the station ten minutes ago.  (arrive) → **arrived**
- (6) Sophie ___ a chocolate cake for her brother last weekend.  (bake) → **baked**
- (7) I ___ a strange noise outside my bedroom last night.  (hear) → **heard**
- (8) Oliver ___ his bicycle after school on Friday.  (clean) → **cleaned**

### 1.3 Short answer, no word given (`open-gap`)

*Write one word in each gap.*

- Example: What time ___ the train arrive yesterday evening? → **did**
- (1) Last Sunday ___ my grandmother's seventieth birthday. → **was**
- (2) Emma wanted to go to the cinema, but she ___ have enough money for a ticket. → **didn't | did not**
- (3) Where ___ you at eight o'clock yesterday evening? → **were**
- (4) I didn't visit the art gallery on Saturday, but my parents ___. → **did**
- (5) David ___ at school on Friday because he had a high fever. → **wasn't | was not**
- (6) We ___ happy with our seats at the theatre because we could not see the stage. → **weren't | were not**
- (7) Lucas ___ born in Canada in 2010, but now he lives in Spain. → **was**
- (8) There ___ no empty seats on the bus, so we had to stand all the way home. → **were**

### 1.4 Highlight chips (`chips`)

*Tap the correct form in each pair.*

> Last Tuesday, students from Greenfield School {1} an amazing discovery in the garden. While planting trees, Toby and his classmates {2} very surprised to find a metal box in the ground. At first, the children {3} what was inside the heavy box. Then the science teacher {4} to help them with some tools. Fortunately, the old lock {5} difficult to open. Inside, the students {6} letters, coins and photographs from 1950. A local reporter even {7} an article about the time capsule for the town newspaper. {8} anyone at the school know about the box before this week? No, it was a complete mystery to everyone.

- (1) {1} [maked / made] → **made**
- (2) {2} [were / was] → **were**
- (3) {3} [didn't knew / didn't know] → **didn't know**
- (4) {4} [came / come] → **came**
- (5) {5} [weren't / wasn't] → **wasn't**
- (6) {6} [saw / seen] → **saw**
- (7) {7} [writed / wrote] → **wrote**
- (8) {8} [Did / Do] → **Did**

### 1.5 Error hunt (`error-hunt`)

*Each sentence has one mistake. Tap the wrong word or words, then write the correction.*

- (1) We went to the beach yesterday and swimmed in the cold sea. → *swimmed* (word 8) → **swam** (We went to the beach yesterday and swam in the cold sea.)
- (2) Elena didn't brought her notebook to class this morning. → *brought* (word 3) → **bring** (Elena didn't bring her notebook to class this morning.)
- (3) Jack doesn't answer my text messages yesterday evening. → *doesn't* (word 2) → **didn't | did not** (Jack didn't answer my text messages yesterday evening.)
- (4) What time did you woke up on Saturday? → *woke* (word 5) → **wake** (What time did you wake up on Saturday?)
- (5) My grandparents was very glad to see us last weekend. → *was* (word 3) → **were** (My grandparents were very glad to see us last weekend.)
- (6) Where were you go on holiday last summer? → *were* (word 2) → **did** (Where did you go on holiday last summer?)
- (7) Two years ago, my family moves to a small village near the sea. → *moves* (word 6) → **moved** (Two years ago, my family moved to a small village near the sea.)

## 2. Travel and holidays (B1 vocab) – 70 s

### 2.1 Matching (`match`)

*Match the words with their meanings.*

- (1) destination ↔ the place where someone is travelling to
- (2) souvenir ↔ something you buy to remember a place you visited
- (3) luggage ↔ the bags and suitcases you carry on a journey
- (4) campsite ↔ an outdoor area where people can stay in tents
- (5) sightseeing ↔ the activity of visiting famous places as a tourist
- (6) boarding pass ↔ a document that allows you to get on a plane
- (7) departure ↔ the time when a plane or train leaves

### 2.2 Multiple choice (`mcq`)

*Choose the correct word.*

- Example: You must show your valid ___ at border control before entering the country.  [licence / passport / ticket / receipt] → **passport**
- (1) I bought a small model of the Colosseum as a ___ to remember our trip to Rome.  [memory / souvenir / thought / service] → **souvenir**
- (2) We spent the whole morning ___ in the old town and visited three historic museums.  [camping / sunbathing / sightseeing / hiking] → **sightseeing**
- (3) Our ___ was delayed by two hours because of heavy snow at the airport.  [voyage / cruise / drive / flight] → **flight**
- (4) We stayed at a seaside ___ that had three swimming pools and private beach access.  [resort / harbour / station / factory] → **resort**
- (5) After twelve hours on the road, we finally reached our ___ late at night.  [direction / destination / departure / distance] → **destination**
- (6) The express train to Oxford will depart from ___ 3.  [pavement / runway / platform / highway] → **platform**
- (7) We collected a holiday ___ from the travel agency to choose a hotel in Spain.  [brochure / postcard / envelope / notebook] → **brochure**
- (8) Remember to ___ your suitcase tonight so we can leave early in the morning.  [wrap / fold / load / pack] → **pack**

### 2.3 Text with a word bank (`text-gap`)

*Complete the text with the words in the box. Use each word once. There are two extra words.*

> Last July, my brother and I went on a backpacking trip around the south of Spain. Before leaving, we had to {1} our bags very carefully because we could only take one rucksack each. We decided to {2} our train tickets online to get a discount. When we arrived at our first {3}, the receptionist at the hostel gave us a free {4} of the city with all the bus routes. We spent the first morning doing some {5} and visiting an ancient castle. In the afternoon, we went on a guided {6} of the old town, where the guide explained the local history. The next day, we rented bikes to ride along the {7}. Before heading home, we bought a few wooden {8} from a street market for our parents. Our {9} back took five hours, but the whole holiday was an unforgettable {10}.

Box: pack, book, destination, map, sightseeing, tour, coast, souvenirs, journey, experience, abroad, crowded

- (1) {1} → **pack**
- (2) {2} → **book**
- (3) {3} → **destination**
- (4) {4} → **map**
- (5) {5} → **sightseeing**
- (6) {6} → **tour**
- (7) {7} → **coast**
- (8) {8} → **souvenirs**
- (9) {9} → **journey**
- (10) {10} → **experience**

### 2.4 Short answer with a given word (`word-form`)

*Complete each sentence with the correct form of the word given.*

- Example: Passengers should check the screen for the exact ___ time.  (DEPART) → **departure**
- (1) We were very tired after an eleven-hour ___ across the ocean.  (FLY) → **flight**
- (2) The seats on the overnight bus were surprisingly ___.  (COMFORT) → **comfortable**
- (3) Every summer, thousands of ___ come to visit the historic palace.  (TOUR) → **tourists**
- (4) The hotel staff greeted us with cool drinks upon our ___.  (ARRIVE) → **arrival**
- (5) The market was so ___ that it was difficult to walk between the stalls.  (CROWD) → **crowded**
- (6) The castle is the most famous tourist ___ in this part of the country.  (ATTRACT) → **attraction**
- (7) The airline apologised for the sudden ___ of our evening flight.  (CANCEL) → **cancellation | cancelation**
- (8) I called the restaurant at the resort to confirm our table ___.  (RESERVE) → **reservation**

### 2.5 Highlight chips (`chips`)

*Tap the correct word in each pair.*

> Last summer, my family went on holiday to Rome. We arrived at the airport early because our {1} was at nine in the morning. On the plane, the captain welcomed all the {2} and explained the route. We fastened our seatbelts and watched the plane {3} smoothly into the clouds. After landing in Italy, we found that our tour bus was {4} by forty minutes due to traffic. When we arrived at the hotel, the clerk at {5} gave us our room keys and a map. The next morning, we read a {6} to learn about the famous monuments in the area. We spent the afternoon {7} in the old town, visiting several museums and art galleries. On our last evening, I bought a painted bowl as a {8} of the trip.

- (1) {1} [flight / fly] → **flight**
- (2) {2} [passengers / guests] → **passengers**
- (3) {3} [take off / take away] → **take off**
- (4) {4} [delayed / cancelled] → **delayed**
- (5) {5} [reception / receipt] → **reception**
- (6) {6} [guidebook / dictionary] → **guidebook**
- (7) {7} [sightseeing / sunbathing] → **sightseeing**
- (8) {8} [souvenir / memory] → **souvenir**

## 3. The passive (B2 grammar) – 104 s

### 3.1 Text with a word bank (`text-gap`)

*Complete the text with the words in the box. Use each word once. There are two extra words.*

> Oakridge Manor has stood on the Yorkshire coast for over four centuries. Today, the property {1} owned by a national charity and welcomes public visitors. The original fortress {2} destroyed in 1644 during the English Civil War, leaving only the stone tower intact. Years later, several hidden passages {3} discovered beneath the courtyard, exciting historians across the country. Since the charity took control in 1980, millions of pounds have {4} spent on structural repairs. At the moment, the delicate tapestries in the long gallery are {5} restored by specialist conservators. Because of this fragile artwork, flash photography is strictly {6} in all interior rooms. Due to safety regulations, all guests must {7} accompanied by an official guide at all times. Every tour is led {8} an experienced historian who explains the manor's unique architecture. Thanks to these preservation efforts, many precious items are permanently {9} in the great hall, and the site is now {10} to be one of Britain's greatest historic landmarks.

Box: be, been, being, by, considered, displayed, forbidden, having, is, since, was, were

- (1) {1} → **is**
- (2) {2} → **was**
- (3) {3} → **were**
- (4) {4} → **been**
- (5) {5} → **being**
- (6) {6} → **forbidden**
- (7) {7} → **be**
- (8) {8} → **by**
- (9) {9} → **displayed**
- (10) {10} → **considered**

### 3.2 Matching (`match`)

*Match the beginnings with the endings.*

- (1) The historic bridge is reported ↔ to have been designed by a local apprentice.
- (2) When we arrived at the garage, our car ↔ was still being inspected by the mechanic.
- (3) All final project proposals must ↔ be submitted through the student portal by Friday.
- (4) Several ancient gold coins have ↔ been uncovered during the recent excavations.
- (5) The young actor was hoping to avoid ↔ being photographed by the journalists outside.
- (6) Without prior written permission, visitors ↔ are not allowed to enter the laboratory.

### 3.3 Multiple choice (`mcq`)

*Choose the correct option to complete each sentence.*

- Example: The old wooden bridge ___ during a storm two centuries ago.  [was destroyed / has destroyed / was destroying / destroyed] → **was destroyed**
- (1) The city art gallery is closed this month because it ___.  [is being renovated / is renovating / has renovated / was renovated] → **is being renovated**
- (2) Due to heavy snow, several morning trains ___.  [have been cancelled / have cancelled / are cancelling / had cancelled] → **have been cancelled**
- (3) The updated application forms can ___ from our official website.  [be downloaded / download / being downloaded / have downloaded] → **be downloaded**
- (4) Passengers ___ about the platform change before the train arrived.  [should have been informed / should inform / should have informed / should be informing] → **should have been informed**
- (5) The ancient gold coins are thought to ___ by Roman soldiers.  [have been buried / have buried / be burying / being buried] → **have been buried**
- (6) Most people strongly dislike ___ while they are speaking in public.  [being interrupted / to interrupt / interrupting / been interrupted] → **being interrupted**
- (7) When the detective arrived, the main witness ___ by two officers.  [was being questioned / was questioning / had questioned / is being questioned] → **was being questioned**
- (8) You need to submit your form early if you want ___ for the scholarship.  [to be considered / to consider / being considered / be considered] → **to be considered**

### 3.4 Error hunt (`error-hunt`)

*Each sentence has one mistake. Tap the wrong word or words, then write the correction.*

- (1) The historic building is reported being in urgent need of restoration. → *being* (word 6) → **to be** (The historic building is reported to be in urgent need of restoration.)
- (2) The athletes were made train for three hours in the pouring rain. → *train* (word 5) → **to train** (The athletes were made to train for three hours in the pouring rain.)
- (3) The missing documents are believed to having been destroyed in the fire. → *having* (word 7) → **have** (The missing documents are believed to have been destroyed in the fire.)
- (4) The details of the contract were explained us by the company lawyer. → *us* (word 8) → **to us** (The details of the contract were explained to us by the company lawyer.)
- (5) David had his bicycle steal from outside the library yesterday evening. → *steal* (word 5) → **stolen** (David had his bicycle stolen from outside the library yesterday evening.)
- (6) You were suppose to wait for the guide before entering the cave. → *suppose* (word 3) → **supposed** (You were supposed to wait for the guide before entering the cave.)
- (7) The injured footballer was operated yesterday morning by a specialist surgeon. → *operated* (word 5) → **operated on** (The injured footballer was operated on yesterday morning by a specialist surgeon.)

### 3.5 Short answer with a given word (`word-form`)

*Complete each sentence with the correct passive form of the verb.*

- Example: The novel ___ into more than thirty languages in 2012.  (translate) → **was translated**
- (1) Millions of text messages ___ across the network every single day.  (send) → **are sent**
- (2) Please take the stairs today because the lift ___.  (service) → **is being serviced**
- (3) The first modern Olympic Games ___ in Athens in 1896.  (hold) → **were held**
- (4) When we arrived at the theatre, the stage ___ by the crew.  (prepare) → **was being prepared**
- (5) Three new primary schools ___ in the district so far this year.  (build) → **have been built**
- (6) The police discovered that the documents ___ before the office was locked.  (destroy) → **had been destroyed**
- (7) He managed to enter the museum without ___ by the security guard.  (see) → **being seen**
- (8) The wooden box is too heavy ___ by a single person.  (carry) → **to be carried**

## 4. The environment (C1 vocab) – 75 s

### 4.1 Short answer, no word given (`open-gap`)

*Write the missing preposition in each gap.*

- Example: Excessive pesticide use is highly detrimental ___ beneficial soil microorganisms. → **to**
- (1) The chemical manufacturing company was fined for failing to dispose ___ hazardous industrial waste safely. → **of**
- (2) A significant proportion of microplastic pollution in the ocean stems ___ synthetic clothing fibres. → **from**
- (3) Uncontrolled overgrazing in semi-arid regions frequently results ___ severe soil erosion. → **in**
- (4) Large-scale commercial logging is fundamentally incompatible ___ long-term forest conservation. → **with**
- (5) The introduced mammal species preys ___ ground-nesting birds that possess no natural defences. → **on | upon**
- (6) Atmospheric scientists attribute the rapid retreat of alpine glaciers ___ greenhouse gas emissions. → **to**
- (7) Severe algal blooms can cover the lake surface, depriving underwater plants ___ vital sunlight. → **of**
- (8) Low-lying coastal settlements are increasingly ___ risk from severe storm surges and coastal erosion. → **at**

### 4.2 Error hunt (`error-hunt`)

*Each sentence has one mistake. Tap the wrong word or words, then write the correction.*

- (1) Commuters are encouraged to cycle or take public transport to lower their carbon fingerprint. → *fingerprint* (word 14) → **footprint** (Commuters are encouraged to cycle or take public transport to lower their carbon footprint.)
- (2) Clearing forests on steep slopes often leads to devastating earth erosion during heavy rainfall. → *earth* (word 10) → **soil** (Clearing forests on steep slopes often leads to devastating soil erosion during heavy rainfall.)
- (3) The treaty prohibits international trade in products derived from in-danger species. → *in-danger* (word 10) → **endangered** (The treaty prohibits international trade in products derived from endangered species.)
- (4) The supermarket chain announced that it would phase out unique-use plastic bags by next autumn. → *unique-use* (word 10) → **single-use** (The supermarket chain announced that it would phase out single-use plastic bags by next autumn.)
- (5) The corporation was accused of green laundering after overstating its environmental credentials. → *green laundering* (word 6–7) → **greenwashing** (The corporation was accused of greenwashing after overstating its environmental credentials.)
- (6) The new building regulations require all residential properties to meet strict energy efficacy standards. → *efficacy* (word 13) → **efficiency** (The new building regulations require all residential properties to meet strict energy efficiency standards.)

### 4.3 Matching (`match`)

*Match the words with their meanings.*

- (1) biodiversity ↔ the variety of plant and animal life within a particular ecosystem
- (2) rewilding ↔ the process of restoring damaged habitats to their natural, unmanaged state
- (3) desertification ↔ the gradual transformation of fertile land into dry, barren territory
- (4) carbon sink ↔ a natural reservoir that absorbs more greenhouse gas than it emits
- (5) eutrophication ↔ an excessive accumulation of nutrients in water causing dense algal growth
- (6) greenwashing ↔ the deceptive practice of portraying an organization as environmentally responsible

### 4.4 Text with a word bank (`text-gap`)

*Complete the text with the words in the box. Use each word once. There are two extra words.*

> Peatlands cover just three percent of the Earth's land surface, yet they store more carbon than all forests combined. Unfortunately, decades of intensive agriculture have {1} damaged these fragile regions. When peat bogs are drained, they stop acting as a natural {2} and begin releasing massive amounts of carbon dioxide instead. To counter this crisis, conservationists are working to rehabilitate {3} moorlands across the country. By blocking artificial drainage channels, teams allow native vegetation to {4} once again, creating sheltered {5} for endangered wading birds. Healthy peat also filters rainwater, which significantly reduces the risk of chemical {6} polluting nearby rivers. Scientists emphasise that preserving these landscapes is essential to {7} the worst effects of global heating. Without such urgent action, the loss of ancient peat layers could soon become {8}. Communities that depend on surrounding land must adopt {9} farming practices that respect natural hydrological cycles. Ultimately, safeguarding these ecosystems protects irreplaceable {10} while helping to stabilise the planetary climate.

Box: severely, sink, degraded, thrive, habitats, runoff, mitigate, irreversible, sustainable, biodiversity, footprint, emit

- (1) {1} → **severely**
- (2) {2} → **sink**
- (3) {3} → **degraded**
- (4) {4} → **thrive**
- (5) {5} → **habitats**
- (6) {6} → **runoff**
- (7) {7} → **mitigate**
- (8) {8} → **irreversible**
- (9) {9} → **sustainable**
- (10) {10} → **biodiversity**

### 4.5 Highlight chips (`chips`)

*Tap the correct word in each pair.*

> The Glenfinnan Marsh is a nature reserve dedicated to ambitious habitat {1}. In the twentieth century, commercial forestry caused severe habitat {2}, isolating animal populations and drying out the peat. Recent efforts have reversed this decline by blocking artificial canals, transforming the moor into an active carbon {3} that traps tons of greenhouse gases annually. As water levels recovered, several {4} species of dragonflies, unique to this boggy upland, reappeared. Local rangers now carefully remove {5} shrubs that threaten to displace these delicate native communities. In addition, surrounding estates have agreed to eliminate agricultural {6}, keeping the marsh waters clean. Scientists praise the reserve for providing vital ecosystem {7}, including natural flood barriers for nearby villages. Guided tours are conducted strictly on timber boardwalks to protect the reserve's rich {8} from trampling.

- (1) {1} [restoration / renovation] → **restoration**
- (2) {2} [fragmentation / segmentation] → **fragmentation**
- (3) {3} [sink / drain] → **sink**
- (4) {4} [endemic / epidemic] → **endemic**
- (5) {5} [invasive / intrusive] → **invasive**
- (6) {6} [runoff / fallout] → **runoff**
- (7) {7} [services / facilities] → **services**
- (8) {8} [biodiversity / multiplicity] → **biodiversity**
