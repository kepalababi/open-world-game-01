// Emberfall Vale — The Lantern Road: entry program for the make.fun open world bounty.
// The playable game lives in game/ as plain static files (index.html plus ES modules,
// no library, no network). This program copies game/ and screenshots/ into the output
// directory and writes dossier.json there with the vendored make.fun library, which is
// the summary the judge reads.
//
// Local run:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// In the grader, MAKEFUN_OUTPUT_DIR is unset and the output is /output, a mount the
// program may write into but must never remove — so a rerun clears only the entries
// inside it, making copied trees writable first (cpSync preserves read-only modes).

import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function makeWritable(path: string): void {
  try {
    const st = statSync(path);
    chmodSync(path, st.isDirectory() ? 0o755 : 0o644);
    if (st.isDirectory()) {
      for (const name of readdirSync(path)) makeWritable(join(path, name));
    }
  } catch {
    // A vanished entry needs no chmod; the rmSync below reports real failures.
  }
}

function clearInside(dir: string): void {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    makeWritable(path);
    rmSync(path, { recursive: true, force: true });
  }
}

mkdirSync(out, { recursive: true });
clearInside(out);
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('dossier.json written to', out);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error('Check game/ file count and size, and that screenshots/ holds 3-4 PNG/JPEG files of at most 256 KiB each.');
  process.exitCode = 1;
}
