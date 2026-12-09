# Worksheep képpromptok (F11 + alap app)

Referenciakép minden prompthoz: `design/reference/mascot-happy.png` (és ahol semleges arc kell: `mascot-default.png`).
Minden prompt elé másold be a **Közös stílust**. A háttér tiszta fehér legyen (#FFFFFF); az átlátszóvá tételt én csinálom. Kivétel a három 16:9-es jelenet, azoknak teljes háttere van.
Méret: 1024 px (1:1), 1536 × 864 (16:9), 1024 × 768 (4:3). Fájlnév: a sor elején álló név, PNG.

## Közös stílus

```
Use the attached sheep as the exact character reference: same front-facing cute sheep, round peach-pink face (#F5C6B4) with pink blush cheeks, closed happy eyes or simple dot eyes, small dark nose, cream fluffy wool (#FBF6EA) as a cloud-shaped body and a wool tuft on the head, floppy peach ears, short dark legs. Flat vector illustration, thick even dark green outline (#17302A), no gradients, no shading, no texture, no shadows, limited palette: dark green #17302A, cream #FBF6EA, peach #F5C6B4, pink #F08A7B, yellow #F2C14E, mint #9AD4C8. Friendly, clean, simple, readable at small size. No text, no letters, no logos. Centered, plenty of empty margin, plain pure white background (#FFFFFF).
```

Csapatszínek: Red = #D9573F, Blue = #2F6690.

---

## F11 – Ügynökmód

**agent.png** (1:1)
```
The sheep as a secret agent: dark round sunglasses, a short tan trench coat with a raised collar over the wool, standing confidently, one hoof raised to the sunglasses. Playful, not scary.
```

**team-red.png** (1:1)
```
A round badge emblem: the sheep's head (wool tuft, face, ears) wearing dark sunglasses, inside a thick circle filled with red #D9573F, cream inner ring. Bold, simple shapes, must read clearly at 48 pixels.
```

**team-blue.png** (1:1)
```
Exactly the same badge emblem as the red one, but the circle is blue #2F6690. Same pose, same sunglasses, same proportions.
```

**badge.png** (1:1)
```
A single shiny-looking but flat gold star badge (yellow #F2C14E) with a small sheep head silhouette in the middle, a short ribbon below. No sheep body, just the badge object. Very bold and simple, must read clearly at 48 pixels.
```

**unmasked.png** (1:1)
```
The sheep caught off guard: sunglasses slipping down its nose and falling, eyes wide open as simple dots, small surprised round mouth, trench coat, tiny motion lines around the falling sunglasses. Funny, not sad.
```

**lookout.png** (1:1)
```
The sheep in the trench coat holding a pair of binoculars up to its eyes, peeking to the side, slightly crouched as if sneaking. Sunglasses pushed up on the wool.
```

**signal.png** (1:1)
```
The sheep in the trench coat secretly giving a sign: winking with one eye, one hoof raised near the face as a subtle wave, small curved signal lines next to the hoof.
```

**trail-cold.png** (1:1)
```
The sheep in the trench coat shrugging with both hooves up, puzzled simple face, a few faint hoofprints on the ground in front of it that fade out.
```

**hq.png** (16:9, teljes háttér)
```
Wide scene: a cosy secret headquarters for sheep agents, seen from the front. Dark green walls (#23423A), a big round table, a wall map with pins and string, a few sheep agents in trench coats and sunglasses sitting and whispering. Leave the central area calm and less detailed (a QR code and a list of names will be placed on top). Same flat style, thick dark outlines, no text.
```

**win-red.png** (16:9, teljes háttér)
```
Wide celebration scene on a cream background (#FBF6EA): four sheep agents in trench coats wearing red #D9573F scarves, jumping and cheering, sunglasses on, yellow and red confetti. Same flat style, no text.
```

**win-blue.png** (16:9, teljes háttér)
```
The same celebration scene as before but the four sheep agents wear blue #2F6690 scarves, blue and yellow confetti. Same composition and style, no text.
```

---

## Alap app

**empty-sheets.png** (1:1)
```
The sheep holding a large blank sheet of paper in front of it with both hooves, curious friendly face, a pencil tucked behind one ear.
```

**empty-rooms.png** (1:1)
```
The sheep sitting next to a big round wall clock (yellow #F2C14E frame), looking up at it patiently, calm face.
```

**empty-results.png** (1:1)
```
The sheep standing next to a small mailbox (mint #9AD4C8) with the flag down, waiting and looking hopeful.
```

**writing.png** (1:1)
```
The sheep writing eagerly on a sheet of paper with a big yellow pencil held in both hooves, tongue slightly out in concentration, tiny sparkle lines.
```

**analysis.png** (1:1)
```
The sheep holding a large magnifying glass up to one eye, looking closely at a sheet of paper with a few check marks and crosses on it.
```

**closed.png** (1:1)
```
The sheep asleep, curled up on a small cushion, eyes closed, tiny "z z" shapes drawn as simple curves (not letters), peaceful.
```

**how-1-build.png** (4:3)
```
The sheep in a teacher's role at a desk, arranging three colourful exercise cards (yellow, mint, peach) on a large sheet, focused and happy.
```

**how-2-share.png** (4:3)
```
Three small sheep students each holding a smartphone, filling in exercises happily, one gives a thumbs-up hoof. A large simple QR-like square pattern on a board behind them (abstract, not a real code).
```

**how-3-results.png** (4:3)
```
The teacher sheep looking at a large simple bar chart on a board with a magnifying glass, bars in mint, yellow and coral, pleased expression.
```

---

## Trófeák (utoljára; a 8 trófea neve és feltétele: `engines/game.js`)

Minden trófea ugyanaz a keret: kerek érem, sárga #F2C14E szegély, közepén a birka egy apró kellékkel. A promptokat a trófealista alapján külön írom meg, ha odaérünk.
