// Driver make.fun: baca cases.json, jawab tiap case dengan run() dari solve.js,
// tulis answers.json. Node 22, TypeScript erasable, tanpa dependensi luar.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setFlagsFromString } from 'node:v8';

// Matikan incremental marking V8 sebelum solve.js diimpor, supaya seluruh
// kerja diff berjalan di bawah flag ini (seperti baseline house).
setFlagsFromString('--no-incremental-marking');

const { run } = (await import(new URL('./solve.js', import.meta.url).href)) as {
  run: (input: unknown) => unknown;
};

const INPUT_DIR = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const cases = JSON.parse(readFileSync(join(INPUT_DIR, 'cases.json'), 'utf8')) as {
  id: string;
  input: unknown;
}[];

const answers: unknown[] = [];
for (const c of cases) answers.push(run(c.input));

// v2: pastikan direktori output ada — harness boleh memberi direktori baru
// yang belum dibuat (v1 gagal di sini bila OUTPUT_DIR belum ada).
mkdirSync(OUTPUT_DIR, { recursive: true });
writeFileSync(join(OUTPUT_DIR, 'answers.json'), JSON.stringify(answers));
