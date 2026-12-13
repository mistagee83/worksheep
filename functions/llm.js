// The model layer: one JSON-schema-bound Gemini call (Interactions API, the QotD/Potluck call shape),
// prompts from versioned files, and the mock switch for the emulator (SPEC 6.2).
// Model: gemini-3.8-flash, set by András for every Hub project. If it is unavailable, the call fails with
// ModelUnavailableError and nothing is substituted.
import { readFileSync } from 'node:fs';
import { parsePrompt, toModelSchema } from './engines/generate.js';

export const MODEL = 'gemini-3.8-flash';
const API_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';

/**
 * Mock: in the emulator by default (no cost), WS_MOCK_MODEL=true|false overrides. WS_MOCK_MODEL=broken
 * (emulator only) makes every mock answer fail its checks, to try the repair round and the refund.
 */
export const isBrokenMock = () => process.env.FUNCTIONS_EMULATOR === 'true' && process.env.WS_MOCK_MODEL === 'broken';
export function isMock() {
  const flag = process.env.WS_MOCK_MODEL;
  if (flag === 'true' || isBrokenMock()) return true;
  if (flag === 'false') return false;
  return process.env.FUNCTIONS_EMULATOR === 'true';
}

export class ModelUnavailableError extends Error {}
export class ModelError extends Error {}

// ---- prompts: functions/prompts/<id>.md; first line "version: <n>", then the template -----------------------
const cache = new Map();
export function prompt(id) {
  if (!cache.has(id)) cache.set(id, parsePrompt(readFileSync(new URL(`./prompts/${id}.md`, import.meta.url), 'utf8')));
  return cache.get(id);
}

/** The rules of one CEFR level from prompts/levels.md ("## A1" sections): what the level allows, for every
    block and seed request. */
export function levelRules(level) {
  const part = prompt('levels').template.split(/^## /m).find((s) => s.startsWith(`${level}\n`));
  if (!part) throw new Error(`no level rules for ${level}`);
  return part.slice(level.length + 1).trim();
}

// ---- the call -------------------------------------------------------------------------------------------------
/** The file types the model takes next to the text (SPEC 5.5): images and PDF documents. */
const FILE_PART = { 'image/png': 'image', 'image/jpeg': 'image', 'image/webp': 'image', 'application/pdf': 'document' };

/**
 * One call: system + user text, answer bound to `schema` (our schema, converted for the API).
 * `files`: [{ mime, data (base64) }] sent with the text (a teacher's own material, SPEC 5.5); never stored.
 * Returns { data, usage }. Throws ModelUnavailableError for a missing model, ModelError otherwise.
 */
export async function generateJson({ system, text, schema, thinking = 'low', mock, files = [] }) {
  if (isMock()) {
    // Emulator only: WS_MOCK_DELAY_MS=<max> makes each mock answer take a random time up to <max>, to see the
    // waiting screen as with the real model.
    const max = process.env.FUNCTIONS_EMULATOR === 'true' ? Number(process.env.WS_MOCK_DELAY_MS) || 0 : 0;
    if (max) await new Promise((r) => setTimeout(r, max / 3 + Math.random() * (max * 2 / 3)));
    return { data: await mock(), usage: { mock: true } };
  }
  const key = process.env.WS_GEMINI_API_KEY;
  if (!key) throw new ModelError('WS_GEMINI_API_KEY is missing');
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: MODEL,
      system_instruction: system,
      input: [
        ...files.map((f) => {
          if (!FILE_PART[f.mime]) throw new ModelError(`file type ${f.mime} is not taken`);
          return { type: FILE_PART[f.mime], data: f.data, mime_type: f.mime };
        }),
        { type: 'text', text },
      ],
      generation_config: { thinking_level: thinking },
      response_format: { type: 'text', mime_type: 'application/json', schema: toModelSchema(schema) },
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = JSON.stringify(json).slice(0, 400);
    if (res.status === 404 || /model.*(not found|not supported|unknown)/i.test(msg)) throw new ModelUnavailableError(`${MODEL}: ${msg}`);
    throw new ModelError(`Gemini HTTP ${res.status}: ${msg}`);
  }
  const out = (json.steps || []).filter((s) => s.type === 'model_output').flatMap((s) => s.content || [])
    .filter((c) => c.type === 'text').map((c) => c.text).join('');
  try {
    return { data: JSON.parse(out), usage: json.usage ?? null };
  } catch {
    throw new ModelError('the answer is not JSON');
  }
}
