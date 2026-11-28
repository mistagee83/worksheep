# Prompts

Versioned prompt files for the Gemini calls (SPEC 6.2). First line `version: <n>`, then the template
(`{{name}}` placeholders). A content change gets a new version number; every stored block version records
the files it was made with (`promptVersion`, for example `system@1+block@1+kind-grammar@1+mcq@1`).

- `system.md` – the role and the content rules (SPEC 6.3), the same for every block.
- `block.md` – the request: level, kind, topic, type, the rules below, 1-2 samples, sentences not to repeat, and the repair note on the second attempt.
- `kind-grammar.md`, `kind-vocab.md` – what a grammar or a vocab block tests.
- `<type>.md` (`mcq`, `word-form`, `open-gap`, `match`, `text-gap`, `chips`, `error-hunt`) – how the exercise type works.
