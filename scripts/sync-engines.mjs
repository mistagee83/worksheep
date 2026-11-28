// Copies engines/ (block modules, generation logic, Hub copies) into functions/engines/, so the Cloud
// Functions use exactly the code the browser uses, and samples/ into functions/samples/ (the RAG source
// until the admin page moves them to wsSamples, SPEC 6.1), and topics/ into functions/topics/ (the starting
// catalogue, SPEC 5.2). Runs before every functions deploy
// (firebase.json predeploy) and before the emulators. The copies are gitignored: never edit them.
import { cpSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
for (const dir of ['engines', 'samples', 'topics']) {
  const target = join(root, 'functions', dir);
  rmSync(target, { recursive: true, force: true });
  cpSync(join(root, dir), target, { recursive: true });
}
console.log('functions/engines/, functions/samples/ and functions/topics/ refreshed');
