/// <reference types="node" />
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

import { ALL_SOUND_IDS } from '../src/audio/sound-policy';
import { renderSoundAssetsModule, renderWav } from './sound-synth';

/** Escribe assets/sounds/*.wav y src/audio/sound-assets.ts. Uso: npm run sounds */
const OUT_DIR = fileURLToPath(new URL('../assets/sounds/', import.meta.url));
const MODULE_PATH = fileURLToPath(new URL('../src/audio/sound-assets.ts', import.meta.url));

fs.rmSync(OUT_DIR, { recursive: true, force: true });
fs.mkdirSync(OUT_DIR, { recursive: true });

let total = 0;
for (const id of ALL_SOUND_IDS) {
  const wav = renderWav(id);
  fs.writeFileSync(`${OUT_DIR}${id}.wav`, wav);
  total += wav.length;
}
fs.writeFileSync(MODULE_PATH, renderSoundAssetsModule());

console.log(`${ALL_SOUND_IDS.length} sounds, ${(total / 1024 / 1024).toFixed(2)} MB`);
