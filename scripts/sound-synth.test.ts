/// <reference types="node" />
import fs from 'node:fs';
import path from 'node:path';

import { ALL_SOUND_IDS } from '../src/audio/sound-policy';
import { ERA_IDS } from '../src/engine/content/ids';
import {
  MUSIC,
  SAMPLE_RATE,
  mix,
  musicLoop,
  renderSound,
  renderSoundAssetsModule,
  renderWav,
} from './sound-synth';

const ROOT = path.join(__dirname, '..');

function zeroCrossings(samples: Float64Array): number {
  let count = 0;
  for (let i = 1; i < samples.length; i++) {
    if (samples[i - 1] <= 0 && samples[i] > 0) count++;
  }
  return count;
}

const peak = (samples: Float64Array) => samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

describe('sound synthesis', () => {
  it('writes mono 16-bit PCM WAV files', () => {
    const wav = renderWav('nope');
    expect(wav.toString('ascii', 0, 4)).toBe('RIFF');
    expect(wav.toString('ascii', 8, 12)).toBe('WAVE');
    expect(wav.readUInt16LE(20)).toBe(1); // PCM
    expect(wav.readUInt16LE(22)).toBe(1); // mono
    expect(wav.readUInt32LE(24)).toBe(SAMPLE_RATE);
    expect(wav.readUInt16LE(34)).toBe(16);
    expect(wav.readUInt32LE(40)).toBe(wav.length - 44);
  });

  it('is deterministic, noise included', () => {
    // Los que usan ruido, más un tono y un loop; "committed assets" cubre el resto.
    const ids = ['buy-quantum', 'hot', 'supernova', 'crunch', 'nope', 'music-quantum'] as const;
    for (const id of ids) {
      expect(renderWav(id).equals(renderWav(id))).toBe(true);
    }
  });

  it('renders every sound audible and without clipping', () => {
    for (const id of ALL_SOUND_IDS) {
      const level = peak(renderSound(id));
      expect(level).toBeGreaterThan(0.02);
      expect(level).toBeLessThanOrEqual(1);
    }
  });

  it('starts and ends every effect near silence', () => {
    for (const id of ALL_SOUND_IDS.filter((s) => !s.startsWith('music-'))) {
      const samples = renderSound(id);
      expect(Math.abs(samples[samples.length - 1])).toBeLessThan(0.001);
    }
  });

  it('raises the tap pitch with each step', () => {
    for (const era of ERA_IDS) {
      const low = renderSound(`tap-${era}-0`);
      const high = renderSound(`tap-${era}-6`);
      expect(high.length).toBe(low.length);
      expect(zeroCrossings(high)).toBeGreaterThan(zeroCrossings(low) * 1.7);
    }
  });

  it('slows the buy arpeggio down as the universe cools', () => {
    const lengths = ERA_IDS.map((era) => renderSound(`buy-${era}`).length);
    expect(lengths).toEqual([...lengths].sort((a, b) => a - b));
  });

  it('makes bigger thresholds longer', () => {
    const lengths = [10, 25, 50, 100].map((t) => renderSound(`threshold-quantum-${t}` as never));
    for (let i = 1; i < lengths.length; i++) {
      expect(lengths[i].length).toBeGreaterThan(lengths[i - 1].length);
    }
  });
});

describe('music loops', () => {
  it('uses the tempo of each era', () => {
    expect(ERA_IDS.map((era) => MUSIC[era].bpm)).toEqual([150, 120, 92, 70]);
  });

  it('lasts a whole number of bars', () => {
    for (const era of ERA_IDS) {
      const { bpm, div, chords } = MUSIC[era];
      const { length, stepSamples } = musicLoop(era);
      expect(stepSamples).toBe(Math.round((SAMPLE_RATE * 60) / bpm / div));
      expect(length).toBe(stepSamples * div * 4 * chords.length);
      expect(renderSound(`music-${era}`).length).toBe(length);
    }
  });

  it('wraps the tails to the start: it sounds like the loop already repeating', () => {
    for (const era of ERA_IDS) {
      const { voices, length } = musicLoop(era);
      const twice = [...voices, ...voices.map((v) => ({ ...v, start: v.start + length }))];
      const steady = mix(twice, length * 2).subarray(length);
      const loop = mix(voices, length, { wrap: true });
      let worst = 0;
      for (let i = 0; i < length; i++) worst = Math.max(worst, Math.abs(loop[i] - steady[i]));
      expect(worst).toBeLessThan(1e-9);
    }
  });

  it('has no click at the boundary', () => {
    for (const era of ERA_IDS) {
      const samples = renderSound(`music-${era}`);
      let largest = 0;
      for (let i = 1; i < samples.length; i++) {
        largest = Math.max(largest, Math.abs(samples[i] - samples[i - 1]));
      }
      const jump = Math.abs(samples[0] - samples[samples.length - 1]);
      expect(jump).toBeLessThan(largest * 0.5);
    }
  });
});

describe('committed assets', () => {
  it('match what the script renders (run `npm run sounds` after changing the synth)', () => {
    const dir = path.join(ROOT, 'assets', 'sounds');
    expect(fs.readdirSync(dir).sort()).toEqual(ALL_SOUND_IDS.map((id) => `${id}.wav`).sort());
    for (const id of ALL_SOUND_IDS) {
      expect(fs.readFileSync(path.join(dir, `${id}.wav`)).equals(renderWav(id))).toBe(true);
    }
  });

  it('are all registered in the generated asset module', () => {
    const file = path.join(ROOT, 'src', 'audio', 'sound-assets.ts');
    expect(fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n')).toBe(renderSoundAssetsModule());
  });
});
