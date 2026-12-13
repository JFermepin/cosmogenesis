/// <reference types="node" />
import {
  ALL_SOUND_IDS,
  EFFECT_VOLUME,
  MUSIC_VOLUME,
  TAP_SEMITONES_PER_STEP,
  type SoundId,
  type Threshold,
} from '../src/audio/sound-policy';
import type { EraId } from '../src/engine/content/ids';
import { CRUNCH_PULSES, crunchPulseArrivalMs, phaseStart } from '../src/visuals/sequence/timeline';

/**
 * Síntesis chiptune en Node. Las definiciones (`SE`, los efectos y `MUSIC`) salen del
 * prototipo docs/superpowers/specs/prototipos/2026-12-07-vacio-crt-v2.html, y la síntesis
 * imita los nodos de WebAudio que usa (oscilador, rampas de ganancia y filtro pasabajos).
 */

export const SAMPLE_RATE = 22050;

/** Ganancia maestra del prototipo. */
const PROTOTYPE_MASTER = 0.8;
/** Compensan el volumen del reproductor: en el celular queda el mismo nivel que en el prototipo. */
const EFFECT_GAIN = PROTOTYPE_MASTER / EFFECT_VOLUME;
const MUSIC_GAIN = PROTOTYPE_MASTER / MUSIC_VOLUME;
const TAIL_SECONDS = 0.03;
const SEMITONE = 1.0595;

type Wave = 'square' | 'triangle';

interface Energy {
  wave: Wave;
  octave: number;
  len: number;
  vol: number;
  /** Separación entre notas de cada arpegio, en segundos. */
  buyStep: number;
  eraStep: number;
  milestoneStep: number;
  thresholdStep: number;
}

/** Energía sonora por era (`SE` en el prototipo): baja a medida que el universo se enfría. */
const SE: Readonly<Record<EraId, Energy>> = {
  quantum: {
    wave: 'square',
    octave: 2,
    len: 0.07,
    vol: 0.05,
    buyStep: 0.045,
    eraStep: 0.07,
    milestoneStep: 0.06,
    thresholdStep: 0.05,
  },
  nucleosynthesis: {
    wave: 'square',
    octave: 1.5,
    len: 0.1,
    vol: 0.045,
    buyStep: 0.06,
    eraStep: 0.09,
    milestoneStep: 0.08,
    thresholdStep: 0.065,
  },
  stellar: {
    wave: 'triangle',
    octave: 1,
    len: 0.16,
    vol: 0.09,
    buyStep: 0.09,
    eraStep: 0.13,
    milestoneStep: 0.11,
    thresholdStep: 0.09,
  },
  planet: {
    wave: 'triangle',
    octave: 0.75,
    len: 0.24,
    vol: 0.1,
    buyStep: 0.12,
    eraStep: 0.18,
    milestoneStep: 0.15,
    thresholdStep: 0.12,
  },
};

export const MUSIC: Readonly<
  Record<EraId, { bpm: number; div: number; chords: readonly (readonly number[])[] }>
> = {
  quantum: {
    bpm: 150,
    div: 4,
    chords: [
      [57, 60, 64, 69],
      [53, 57, 60, 65],
      [48, 52, 55, 60],
      [55, 59, 62, 67],
    ],
  },
  nucleosynthesis: {
    bpm: 120,
    div: 4,
    chords: [
      [57, 60, 64, 67],
      [50, 53, 57, 60],
      [52, 55, 59, 62],
      [57, 61, 64, 69],
    ],
  },
  stellar: {
    bpm: 92,
    div: 2,
    chords: [
      [50, 57, 62, 64],
      [46, 53, 58, 62],
      [48, 55, 60, 64],
      [45, 52, 57, 60],
    ],
  },
  planet: {
    bpm: 70,
    div: 2,
    chords: [
      [45, 52, 57, 59],
      [41, 48, 53, 57],
      [43, 50, 55, 59],
      [40, 47, 52, 55],
    ],
  },
};

export interface Voice {
  /** Muestra en la que empieza. */
  start: number;
  samples: Float64Array;
}

/** Suma las voces. Con `wrap`, lo que se pasa del final vuelve al principio (loops). */
export function mix(
  voices: readonly Voice[],
  length: number,
  { wrap = false }: { wrap?: boolean } = {},
): Float64Array {
  const out = new Float64Array(length);
  for (const { start, samples } of voices) {
    for (let i = 0; i < samples.length; i++) {
      const at = start + i;
      if (wrap) out[at % length] += samples[i];
      else if (at < length) out[at] += samples[i];
    }
  }
  return out;
}

/** Corrección polyBLEP: suaviza el salto de la onda cuadrada para que no haga aliasing. */
function polyBlep(phase: number, dt: number): number {
  if (phase < dt) {
    const x = phase / dt;
    return x + x - x * x - 1;
  }
  if (phase > 1 - dt) {
    const x = (phase - 1) / dt;
    return x * x + x + x + 1;
  }
  return 0;
}

const at = (seconds: number) => Math.round(seconds * SAMPLE_RATE);

/** `tone` del prototipo: barrido exponencial de f0 a f1, ataque lineal y caída exponencial. */
function tone(
  wave: Wave,
  f0: number,
  f1: number,
  dur: number,
  vol: number,
  delay = 0,
  attack = 0.005,
): Voice {
  const samples = new Float64Array(at(dur));
  const end = Math.max(20, f1);
  let phase = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / SAMPLE_RATE;
    const dt = (f0 * Math.pow(end / f0, t / dur)) / SAMPLE_RATE;
    let value: number;
    if (wave === 'square') {
      value = (phase < 0.5 ? 1 : -1) + polyBlep(phase, dt) - polyBlep((phase + 0.5) % 1, dt);
    } else {
      value = 1 - 4 * Math.abs(((phase + 0.25) % 1) - 0.5);
    }
    const gain =
      t < attack ? (vol * t) / attack : vol * Math.pow(0.0001 / vol, (t - attack) / (dur - attack));
    samples[i] = value * gain;
    phase = (phase + dt) % 1;
  }
  return { start: at(delay), samples };
}

type Random = () => number;

/** mulberry32 con semilla derivada del id: el ruido sale igual en cada corrida. */
function seededRandom(seed: string): Random {
  let state = 2166136261;
  for (let i = 0; i < seed.length; i++) state = Math.imul(state ^ seed.charCodeAt(i), 16777619);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** `noise` del prototipo: ruido blanco por un pasabajos cuyo corte va de f0 a f1. */
function noise(
  random: Random,
  dur: number,
  vol: number,
  delay = 0,
  f0 = 4000,
  f1 = 200,
  swell = false,
): Voice {
  const samples = new Float64Array(at(dur));
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / SAMPLE_RATE;
    const cutoff = Math.min(0.45 * SAMPLE_RATE, f0 * Math.pow(f1 / f0, t / dur));
    const w0 = (2 * Math.PI * cutoff) / SAMPLE_RATE;
    const cos = Math.cos(w0);
    // Biquad pasabajos de WebAudio con su Q por defecto (1, en decibeles).
    const alpha = Math.sin(w0) / (2 * Math.pow(10, 1 / 20));
    const b1 = 1 - cos;
    const b0 = b1 / 2;
    const x0 = random() * 2 - 1;
    const y0 = (b0 * x0 + b1 * x1 + b0 * x2 + 2 * cos * y1 - (1 - alpha) * y2) / (1 + alpha);
    x2 = x1;
    x1 = x0;
    y2 = y1;
    y1 = y0;

    let gain: number;
    if (!swell) gain = vol * Math.pow(0.0001 / vol, t / dur);
    else if (t < dur * 0.95) gain = 0.0001 * Math.pow(vol / 0.0001, t / (dur * 0.95));
    else gain = vol * Math.max(0, (dur - t) / (dur * 0.05));
    samples[i] = y0 * gain;
  }
  return { start: at(delay), samples };
}

const arpeggio = (
  wave: Wave,
  freqs: readonly number[],
  dur: number,
  vol: number,
  step: number,
  delay = 0,
) => freqs.map((f, i) => tone(wave, f, f, dur, vol, delay + i * step));

function tap(era: EraId, step: number): Voice[] {
  const s = SE[era];
  const f = 440 * s.octave * Math.pow(SEMITONE, step * TAP_SEMITONES_PER_STEP);
  const glide = era === 'quantum' || era === 'nucleosynthesis' ? 1 : 1.02;
  return [tone(s.wave, f, f * glide, s.len, s.vol)];
}

function buy(era: EraId, random: Random): Voice[] {
  const s = SE[era];
  const freqs = [0, 4, 7, 12, 16, 19].map((n) => 330 * s.octave * Math.pow(SEMITONE, n));
  return [
    ...arpeggio(s.wave, freqs, s.len, s.vol * 0.9, s.buyStep),
    tone('triangle', 110, 80, 0.25, 0.15, 6 * s.buyStep),
    noise(random, 0.1, 0.1, 6 * s.buyStep, 3000, 500),
  ];
}

function land(era: EraId): Voice[] {
  const s = SE[era];
  const f = (1046 * s.octave) / 2;
  return [tone(s.wave, f, f, 0.08, s.vol * 0.8)];
}

function newEra(era: EraId): Voice[] {
  const s = SE[era];
  const freqs = [523, 659, 784, 1046, 784, 1046, 1318].map((f) => (f * s.octave) / 2);
  return [
    ...arpeggio(s.wave, freqs, s.len * 1.6, s.vol, s.eraStep),
    tone('triangle', 131, 131, 1, 0.14),
  ];
}

function milestone(era: EraId, random: Random, supernova: boolean): Voice[] {
  const s = SE[era];
  const freqs = [659, 784, 988, 1318, 988, 1318, 1568, 2093].map((f) => (f * s.octave) / 2);
  return [
    ...arpeggio(s.wave, freqs, s.len * 1.5, s.vol, s.milestoneStep),
    tone('triangle', 165, 165, 1.2, 0.14),
    ...(supernova
      ? [noise(random, 1.6, 0.3, 0, 7000, 150), tone('triangle', 90, 40, 1.4, 0.3)]
      : [noise(random, 0.6, 0.12, 0.3, 6000, 600)]),
  ];
}

/** No está en el prototipo: una escalera pentatónica que crece con el umbral. */
function threshold(era: EraId, value: Threshold, random: Random): Voice[] {
  const s = SE[era];
  const notes = { 10: 4, 25: 6, 50: 8, 100: 10 }[value];
  const freqs = [0, 2, 4, 7, 9, 12, 14, 16, 19, 24]
    .slice(0, notes)
    .map((n) => (523 * s.octave * Math.pow(SEMITONE, n)) / 2);
  const finale = notes * s.thresholdStep;
  const voices = [
    ...arpeggio(s.wave, freqs, s.len * 1.3, s.vol, s.thresholdStep),
    tone('triangle', 131, 131, finale + 0.2, 0.14),
  ];
  if (value >= 50) voices.push(noise(random, 0.5, 0.1, finale, 8000, 1500));
  if (value === 100) {
    const top = freqs[freqs.length - 1];
    voices.push(
      ...[top / 2, (top / 2) * 1.26, (top / 2) * 1.5, top].map((f) =>
        tone(s.wave, f, f, s.len * 4, s.vol * 0.7, finale),
      ),
    );
  }
  return voices;
}

const nope = () => [tone('square', 150, 110, 0.12, 0.05)];

const hot = (random: Random) => [
  ...arpeggio('square', [523, 659, 784, 1046, 1318], 0.09, 0.04, 0.05),
  noise(random, 0.5, 0.12, 0, 8000, 1500),
];

/**
 * El Big Crunch, a la medida de su secuencia (3,1 s): un barrido que cae de agudo a grave y un ruido que
 * se cierra y crece mientras todo se contrae; un latido grave por cada onda que llega al centro, cada
 * vez más fuerte y más seguido (`crunchPulseArrivalMs`); y, justo al empezar el silencio negro, un golpe
 * seco y grave. Después, nada.
 */
const crunch = (random: Random) => {
  const silence = phaseStart('crunch', 'silence') / 1000;
  const voices = [
    tone('triangle', 1800, 55, silence, 0.05, 0, 0.3),
    tone('square', 900, 50, silence, 0.015, 0.1, 0.4),
    noise(random, silence, 0.22, 0, 5000, 250, true),
  ];
  // Cada latido llega con su onda (el último pulso es el golpe, que va aparte).
  for (let p = 1; p < CRUNCH_PULSES; p++) {
    const at = crunchPulseArrivalMs(p) / 1000;
    voices.push(tone('triangle', 130, 60, 0.12, 0.04 + 0.2 * (p / CRUNCH_PULSES), at - 0.08));
  }
  voices.push(
    noise(random, 0.22, 0.5, silence, 2000, 90),
    tone('triangle', 85, 28, 0.4, 0.5, silence, 0.002),
  );
  return voices;
};

/** Toque del prólogo: un pulso suave y grave, como un latido pequeño. */
const prologueTap = () => [
  tone('triangle', 330, 440, 0.1, 0.12),
  tone('square', 880, 880, 0.04, 0.02, 0.01),
];

/**
 * El golpe del Big Bang (suena justo cuando empieza el destello, tras el silencio): un golpe grave que
 * cae, un barrido ascendente con ruido que crece, una chispa aguda y la cola de la onda. Dura unos 2 s.
 */
const bigBang = (random: Random) => [
  // El golpe: ruido grave seco y un bajo que cae (con un segundo bajo más lento, que le da peso).
  noise(random, 0.5, 0.36, 0, 2400, 120),
  tone('triangle', 90, 28, 1.1, 0.4),
  tone('square', 55, 30, 0.7, 0.12, 0.01),
  // El barrido ascendente: la onda que se abre.
  tone('triangle', 110, 1760, 1.3, 0.14, 0.04),
  noise(random, 1.1, 0.16, 0.05, 400, 7000, true),
  // La chispa y su eco.
  tone('square', 2200, 700, 0.18, 0.06),
  tone('square', 3300, 1500, 0.1, 0.03, 0.12),
  tone('triangle', 1318, 1318, 0.9, 0.06, 0.5),
];

/** Choque de la fusión: un golpe grave seco y una chispa corta y aguda. */
const fusionHit = (random: Random) => [
  tone('triangle', 110, 45, 0.22, 0.24),
  noise(random, 0.12, 0.14, 0, 6000, 800),
  tone('square', 1800, 900, 0.07, 0.04, 0.02),
];

/** Una estrella que se enciende: un tintineo agudo que sube, con un chasquido breve de gas. */
const ignite = (random: Random) => [
  tone('triangle', 880, 1760, 0.16, 0.14),
  tone('square', 2637, 3136, 0.05, 0.04, 0.02),
  noise(random, 0.05, 0.05, 0, 9000, 2000),
];

const midi = (note: number) => 440 * Math.pow(2, (note - 69) / 12);

/** Un compás por acorde: arpegio en cada paso y bajo cada dos tiempos. */
export function musicLoop(era: EraId): { voices: Voice[]; length: number; stepSamples: number } {
  const { bpm, div, chords } = MUSIC[era];
  const s = SE[era];
  const calm = era === 'stellar' || era === 'planet';
  // Pasos de un número entero de muestras: así el loop mide compases exactos.
  const stepSamples = Math.round((SAMPLE_RATE * 60) / bpm / div);
  const stepSeconds = stepSamples / SAMPLE_RATE;
  const steps = div * 4 * chords.length;
  const voices: Voice[] = [];
  for (let step = 0; step < steps; step++) {
    const chord = chords[Math.floor(step / (div * 4))];
    const f = midi(chord[step % 4] + 12);
    const start = step * stepSamples;
    const note = tone(s.wave, f, f, stepSeconds * (calm ? 1.6 : 0.8), s.vol * 0.45);
    voices.push({ ...note, start });
    if (step % (div * 2) === 0) {
      const low = midi(chord[0] - 12);
      voices.push({ ...tone('triangle', low, low, stepSeconds * div * 1.6, 0.08), start });
    }
  }
  return { voices, length: steps * stepSamples, stepSamples };
}

function effectVoices(id: SoundId): Voice[] {
  const random = seededRandom(id);
  // Ids con guion propio: no entran en el esquema `tipo-era-extra`.
  if (id === 'prologue-tap') return prologueTap();
  if (id === 'big-bang') return bigBang(random);
  if (id === 'fusion-hit') return fusionHit(random);
  if (id === 'ignite') return ignite(random);
  const [kind, era, extra] = id.split('-') as [string, EraId, string?];
  switch (kind) {
    case 'tap':
      return tap(era, Number(extra));
    case 'buy':
      return buy(era, random);
    case 'land':
      return land(era);
    case 'era':
      return newEra(era);
    case 'milestone':
      return milestone(era, random, false);
    case 'supernova':
      return milestone('stellar', random, true);
    case 'threshold':
      return threshold(era, Number(extra) as Threshold, random);
    case 'nope':
      return nope();
    case 'hot':
      return hot(random);
    case 'crunch':
      return crunch(random);
    default:
      throw new Error(`Sonido desconocido: ${id}`);
  }
}

/** Limitador suave: no toca nada por debajo de 0,8 y nunca llega a recortar. */
function limit(value: number): number {
  const abs = Math.abs(value);
  if (abs <= 0.8) return value;
  return Math.sign(value) * (0.8 + 0.2 * Math.tanh((abs - 0.8) / 0.2));
}

export function renderSound(id: SoundId): Float64Array {
  if (id.startsWith('music-')) {
    const { voices, length } = musicLoop(id.slice('music-'.length) as EraId);
    return mix(voices, length, { wrap: true }).map((v) => limit(v * MUSIC_GAIN));
  }
  const voices = effectVoices(id);
  const end = Math.max(...voices.map((v) => v.start + v.samples.length));
  return mix(voices, end + at(TAIL_SECONDS)).map((v) => limit(v * EFFECT_GAIN));
}

export const renderWav = (id: SoundId): Buffer => encodeWav(renderSound(id));

/** WAV PCM de 16 bits, mono. */
export function encodeWav(samples: Float64Array): Buffer {
  const data = samples.length * 2;
  const wav = Buffer.alloc(44 + data);
  wav.write('RIFF', 0, 'ascii');
  wav.writeUInt32LE(36 + data, 4);
  wav.write('WAVE', 8, 'ascii');
  wav.write('fmt ', 12, 'ascii');
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20); // PCM
  wav.writeUInt16LE(1, 22); // mono
  wav.writeUInt32LE(SAMPLE_RATE, 24);
  wav.writeUInt32LE(SAMPLE_RATE * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36, 'ascii');
  wav.writeUInt32LE(data, 40);
  for (let i = 0; i < samples.length; i++) {
    wav.writeInt16LE(Math.round(samples[i] * 32767), 44 + i * 2);
  }
  return wav;
}

/** Metro solo empaqueta assets con `require` literales: de ahí este módulo generado. */
export function renderSoundAssetsModule(): string {
  const entries = ALL_SOUND_IDS.map((id) => `  '${id}': require('../../assets/sounds/${id}.wav'),`);
  return [
    '// Generado por `npm run sounds`. No editar a mano.',
    "import type { SoundId } from '@/audio/sound-policy';",
    '',
    '// prettier-ignore',
    'export const SOUND_ASSETS: Readonly<Record<SoundId, number>> = {',
    ...entries,
    '};',
    '',
  ].join('\n');
}
