/**
 * Sin el entorno de React Native: la síntesis es puro Node y así corre mucho más rápido.
 *
 * @jest-environment node
 */
/// <reference types="node" />
import fs from 'node:fs';
import path from 'node:path';

import { ALL_SOUND_IDS, type SoundId } from '../src/audio/sound-policy';
import { ERA_IDS } from '../src/engine/content/ids';
import {
  MUSIC,
  SAMPLE_RATE,
  encodeWav,
  mix,
  musicLoop,
  renderSound,
  renderSoundAssetsModule,
  renderWav,
} from './sound-synth';

const ROOT = path.join(__dirname, '..');

const rendered = new Map<SoundId, Float64Array>();
/** Cada sonido se sintetiza una sola vez para todos los casos. */
function samplesOf(id: SoundId): Float64Array {
  let samples = rendered.get(id);
  if (!samples) rendered.set(id, (samples = renderSound(id)));
  return samples;
}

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

  // Para el resto lo cubre "committed assets": se generaron en otro proceso, byte a byte.
  it('is deterministic with noise', () => {
    expect(renderWav('crunch').equals(renderWav('crunch'))).toBe(true);
    expect(renderWav('fusion-hit').equals(renderWav('fusion-hit'))).toBe(true);
    expect(renderWav('ignite').equals(renderWav('ignite'))).toBe(true);
  });

  it('the crunch fits its sequence: a sweep until the silence and a dry thud right then', () => {
    const samples = samplesOf('crunch');
    const seconds = samples.length / SAMPLE_RATE;
    // La secuencia dura 3,1 s: el sonido no la pasa por mucho.
    expect(seconds).toBeGreaterThan(3);
    expect(seconds).toBeLessThan(3.4);
    const rms = (from: number, to: number) => {
      let sum = 0;
      for (let i = Math.round(from * SAMPLE_RATE); i < Math.round(to * SAMPLE_RATE); i++) {
        sum += samples[i] * samples[i];
      }
      return Math.sqrt(sum / ((to - from) * SAMPLE_RATE));
    };
    // Crece hacia el final del barrido y el golpe seco (al empezar el silencio) es lo más fuerte.
    expect(rms(2.0, 2.5)).toBeGreaterThan(rms(0.2, 0.7));
    expect(rms(2.7, 2.8)).toBeGreaterThan(rms(2.0, 2.5));
  });

  it('renders every sound audible and without clipping', () => {
    for (const id of ALL_SOUND_IDS) {
      const level = peak(samplesOf(id));
      expect(level).toBeGreaterThan(0.02);
      expect(level).toBeLessThanOrEqual(1);
    }
  });

  it('starts and ends every effect near silence', () => {
    for (const id of ALL_SOUND_IDS.filter((s) => !s.startsWith('music-'))) {
      const samples = samplesOf(id);
      expect(Math.abs(samples[samples.length - 1])).toBeLessThan(0.001);
    }
  });

  it('raises the tap pitch with each step', () => {
    for (const era of ERA_IDS) {
      const low = samplesOf(`tap-${era}-0`);
      const high = samplesOf(`tap-${era}-6`);
      expect(high.length).toBe(low.length);
      expect(zeroCrossings(high)).toBeGreaterThan(zeroCrossings(low) * 1.7);
    }
  });

  it('slows the buy arpeggio down as the universe cools', () => {
    const lengths = ERA_IDS.map((era) => samplesOf(`buy-${era}`).length);
    expect(lengths).toEqual([...lengths].sort((a, b) => a - b));
  });

  it('makes bigger thresholds longer', () => {
    const lengths = [10, 25, 50, 100].map((t) => samplesOf(`threshold-quantum-${t}` as never));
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
      expect(samplesOf(`music-${era}`).length).toBe(length);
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
      const samples = samplesOf(`music-${era}`);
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
      expect(fs.readFileSync(path.join(dir, `${id}.wav`)).equals(encodeWav(samplesOf(id)))).toBe(
        true,
      );
    }
  });

  it('are all registered in the generated asset module', () => {
    const file = path.join(ROOT, 'src', 'audio', 'sound-assets.ts');
    expect(fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n')).toBe(renderSoundAssetsModule());
  });
});
