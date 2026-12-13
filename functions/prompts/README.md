# Prompts

Versioned prompt files for the Gemini calls (SPEC 6.2). First line `version: <n>`, then the template
(`{{name}}` placeholders). A content change gets a new version number; every stored block version records
the files it was made with (`promptVersion`, for example `system@1+block@1+kind-grammar@1+mcq@1`).

- `system.md` – the role and the content rules (SPEC 6.3), the same for every block.
- `block.md` – the request: level, kind, topic, type, the topic seed (word list and situation, or grammar scope), the context (`{{context}}`, from v6: on a mixed sheet's grammar block the words and a situation of the vocabulary topic, SPEC 5.6; empty otherwise), the rules below, 1-2 samples, sentences not to repeat, and the repair note on the second attempt.
- `levels.md` – what each CEFR level allows (sentence length, grammar, words, situations, running-text length), one `## <level>` section each; `levelRules(level)` fills `{{levelRules}}` in `block.md`, `follow-up.md` and the seed prompts.
- `kind-grammar.md`, `kind-vocab.md` – what a grammar or a vocab block tests.
- `<type>.md` (`mcq`, `word-form`, `open-gap`, `match`, `text-gap`, `chips`, `error-hunt`) – how the exercise type works.
- `seed-vocab.md`, `seed-grammar.md` – the topic seed, made once per topic and level (SPEC 5.4).
- `match-topic.md` – the teacher's own topic: match a catalogue topic, open a new one or refuse (SPEC 5.3).
- `system-analysis.md`, `analysis.md` – the mistake analysis of an edition (SPEC 8.4): the students' wrong answers as data, the patterns back as group ids.
- `follow-up.md` – a follow-up block (SPEC 8.5): the `block.md` request with the mistakes to practise; it uses `system.md`, the kind and type rules and the samples like every block.
- `source.md` – the teacher's own material (SPEC 5.5): kind, level, title, a topic seed and the material's sentences (only for the copy check), read from the uploaded images or PDF. It uses `system.md`.
