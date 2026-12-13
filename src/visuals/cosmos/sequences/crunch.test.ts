// points.ts importa Skia (ESM); acá solo se usan los lotes de puntos.
jest.mock('@shopify/react-native-skia', () => ({ PointMode: { Points: 0 } }));

import {
  CRUNCH_PULSES,
  SEQUENCES,
  crunchPulseArrivalMs,
  phaseStart,
  totalMs,
} from '../../sequence/timeline';
import { createBatches } from '../points';
import {
  CRUNCH_BACKDROP_FLOATS,
  CRUNCH_REBIRTH_SECONDS,
  REDUCED_REBIRTH_SECONDS,
  rebirthDim,
  rebirthDotVisible,
  REBIRTH_RUSH,
  introDotGrow,
  rebirthProgress,
  rebirthPulse,
  rebirthStars,
  CRUNCH_MAX_POINTS,
  CRUNCH_SILENCE_AT,
  CRUNCH_TRAILS,
  CRUNCH_TRAIL_LEN,
  CRUNCH_TWIST,
  crunchBackdrop,
  crunchExitsFromBlack,
  crunchSequenceOver,
  crunchFade,
  crunchFall,
  crunchPhaseAt,
  crunchPhaseScale,
  crunchPulsesStarted,
  crunchShakeAmount,
  crunchShakeX,
  crunchShakeY,
  crunchSpiralX,
  crunchSpiralY,
  drawCrunch,
  type CrunchTarget,
} from './crunch';

const TOTAL = totalMs('crunch', false);
const FALL_AT = phaseStart('crunch', 'fall');

/** Todos los frames (a 60 fps) de la secuencia. */
function frames(): number[] {
  const list: number[] = [];
  for (let ms = 0; ms < TOTAL; ms += 1000 / 60) list.push(ms);
  list.push(TOTAL);
  return list;
}

function target(seedCount = 16): CrunchTarget {
  const seeds: number[] = [];
  for (let i = 0; i < seedCount; i++) seeds.push(10 + ((i * 17) % 70), 20 + ((i * 29) % 160));
  return {
    pointPaint: {} as never,
    batches: createBatches(),
    cell: 4,
    cx: 45,
    cy: 100,
    k: 0,
    seeds,
    seedCount,
  };
}

const used = (r: CrunchTarget) => r.batches.reduce((n, b) => n + b.used, 0);
const snapshot = (r: CrunchTarget) =>
  r.batches.map((b) => b.pool.slice(0, b.used).map((p) => [p.x, p.y]));

describe('crunch timeline', () => {
  it('takes less than 4 s and ends in a 400 ms silence', () => {
    expect(TOTAL).toBeLessThanOrEqual(4000);
    expect(SEQUENCES.crunch[SEQUENCES.crunch.length - 1]).toEqual({ name: 'silence', ms: 400 });
    expect(CRUNCH_SILENCE_AT).toBe(TOTAL - 400);
  });

  it('names the phase of every instant', () => {
    expect(crunchPhaseAt(0)).toBe('pull');
    expect(crunchPhaseAt(FALL_AT)).toBe('fall');
    expect(crunchPhaseAt(CRUNCH_SILENCE_AT)).toBe('silence');
    expect(crunchPhaseAt(TOTAL + 100)).toBe('silence');
  });

  it('knows when the renderer side is over: no sequence, another one, closed, or out of time', () => {
    const seq = { kind: 'crunch', done: false, t: 1, durationMs: TOTAL };
    expect(crunchSequenceOver(seq)).toBe(false);
    expect(crunchSequenceOver(null)).toBe(true);
    expect(crunchSequenceOver({ ...seq, kind: 'cooling' })).toBe(true);
    expect(crunchSequenceOver({ ...seq, done: true })).toBe(true);
    expect(crunchSequenceOver({ ...seq, t: TOTAL / 1000 })).toBe(true);
    expect(crunchSequenceOver({ ...seq, t: TOTAL / 1000 - 0.001 })).toBe(false);
  });

  it('only a real skip dissolves from the old universe; a late natural end still exits from black', () => {
    expect(crunchExitsFromBlack(false)).toBe(true);
    expect(crunchExitsFromBlack(true)).toBe(false);
  });
});

describe('crunch fall', () => {
  it('starts at rest, only goes forward, accelerates and reaches the point', () => {
    expect(crunchFall(0)).toBe(0);
    let last = 0;
    let lastStep = 0;
    for (let ms = 0; ms <= CRUNCH_SILENCE_AT; ms += 50) {
      const k = crunchFall(ms);
      expect(k).toBeGreaterThanOrEqual(last);
      expect(k - last).toBeGreaterThanOrEqual(lastStep - 1e-9);
      lastStep = k - last;
      last = k;
    }
    expect(crunchFall(CRUNCH_SILENCE_AT)).toBeCloseTo(1, 5);
    expect(crunchFall(TOTAL)).toBe(1);
  });

  it('the plasma speeds up with the fall', () => {
    expect(crunchPhaseScale(0)).toBe(1);
    expect(crunchPhaseScale(CRUNCH_SILENCE_AT)).toBeGreaterThan(5);
  });

  it('pulses accelerate: each one comes sooner than the last', () => {
    expect(crunchPulsesStarted(0)).toBe(0);
    expect(crunchPulsesStarted(CRUNCH_SILENCE_AT)).toBe(CRUNCH_PULSES);
    const at: number[] = [];
    for (let ms = 0; ms <= CRUNCH_SILENCE_AT; ms += 5) {
      while (at.length < crunchPulsesStarted(ms)) at.push(ms);
    }
    expect(at).toHaveLength(CRUNCH_PULSES);
    for (let i = 2; i < at.length; i++)
      expect(at[i] - at[i - 1]).toBeLessThanOrEqual(at[i - 1] - at[i - 2] + 5);
  });

  it('the pulse arrival times match the pulses the shader starts', () => {
    for (let p = 1; p <= CRUNCH_PULSES; p++) {
      const at = crunchPulseArrivalMs(p);
      expect(crunchPulsesStarted(at + 1)).toBeGreaterThanOrEqual(p);
      expect(crunchPulsesStarted(Math.max(0, at - 2))).toBeLessThan(p);
    }
    expect(crunchPulseArrivalMs(CRUNCH_PULSES)).toBeCloseTo(CRUNCH_SILENCE_AT, 5);
  });

  it('spirals: the same point turns more as it falls and ends at the center', () => {
    expect(crunchSpiralX(80, 10, 45, 100, 0) + 0).toBeCloseTo(80);
    expect(crunchSpiralY(80, 10, 45, 100, 0)).toBeCloseTo(10);
    expect(crunchSpiralX(80, 10, 45, 100, 1)).toBeCloseTo(45);
    expect(crunchSpiralY(80, 10, 45, 100, 1)).toBeCloseTo(100);
    // A medio camino no está en la recta al centro: gira CRUNCH_TWIST / 2.
    const k = 0.5;
    const straightX = 80 + (45 - 80) * k;
    const straightY = 10 + (100 - 10) * k;
    expect(
      Math.hypot(
        crunchSpiralX(80, 10, 45, 100, k) - straightX,
        crunchSpiralY(80, 10, 45, 100, k) - straightY,
      ),
    ).toBeGreaterThan(5);
    expect(CRUNCH_TWIST).toBeGreaterThan(Math.PI);
  });
});

describe('crunch camera shake', () => {
  it('trembles more and more, then stops for the blackout and the silence', () => {
    expect(crunchShakeAmount(0)).toBeGreaterThan(0);
    expect(crunchShakeAmount(CRUNCH_SILENCE_AT - 1000)).toBeGreaterThan(crunchShakeAmount(0));
    expect(crunchShakeAmount(CRUNCH_SILENCE_AT - 1)).toBeLessThan(0.05);
    for (const ms of [CRUNCH_SILENCE_AT, CRUNCH_SILENCE_AT + 100, TOTAL]) {
      expect(crunchShakeAmount(ms)).toBe(0);
      expect(crunchShakeX(ms)).toBe(0);
      expect(crunchShakeY(ms)).toBe(0);
    }
  });

  it('moves in whole cells, within the amplitude, and repeats the same frame', () => {
    for (const ms of frames()) {
      const amount = crunchShakeAmount(ms);
      for (const v of [crunchShakeX(ms), crunchShakeY(ms)]) {
        expect(Number.isInteger(v)).toBe(true);
        expect(Math.abs(v)).toBeLessThanOrEqual(Math.ceil(amount));
      }
      expect(crunchShakeX(ms)).toBe(crunchShakeX(ms));
    }
  });
});

describe('crunch backdrop', () => {
  const out = () => new Array<number>(40).fill(-1);
  const FX = 2;
  const CR = 20;

  it('writes exactly the fx block (8 floats) and the crunch block (4)', () => {
    const o = out();
    crunchBackdrop(o, FX, CR, 1000, 45, 100);
    expect(CRUNCH_BACKDROP_FLOATS).toBe(12);
    expect(o.slice(0, FX).every((v) => v === -1)).toBe(true);
    expect(o.slice(FX + 8, CR).every((v) => v === -1)).toBe(true);
    expect(o.slice(CR + 4).every((v) => v === -1)).toBe(true);
    expect(o.slice(FX, FX + 8).every((v) => (Number.isFinite(v) && v !== -1) || v === 0)).toBe(
      true,
    );
  });

  it('starts as the normal scene: nothing twisted, red, dark or lit', () => {
    const o = out();
    crunchBackdrop(o, FX, CR, 0, 45, 100);
    expect(o.slice(CR, CR + 4)).toEqual([0, 0, 0, 0]);
    expect(o[FX + 3]).toBe(0);
    expect(o[FX + 2]).toBe(0);
  });

  it('twists, reddens and concentrates the light as it falls', () => {
    const a = out();
    const b = out();
    crunchBackdrop(a, FX, CR, FALL_AT, 45, 100);
    crunchBackdrop(b, FX, CR, CRUNCH_SILENCE_AT - 10, 45, 100);
    for (let i = 0; i < 4; i++) expect(b[CR + i]).toBeGreaterThan(a[CR + i]);
  });

  it('sends the pulses inward: the radius shrinks within each pulse and the ring is on at the center point', () => {
    const radii: number[] = [];
    for (let ms = 1200; ms < 1300; ms += 10) {
      const o = out();
      crunchBackdrop(o, FX, CR, ms, 45, 100);
      radii.push(o[FX + 1]);
      expect(o[FX + 5]).toBe(45);
      expect(o[FX + 6]).toBe(100);
    }
    let shrinking = 0;
    for (let i = 1; i < radii.length; i++) if (radii[i] < radii[i - 1]) shrinking++;
    expect(shrinking).toBeGreaterThanOrEqual(radii.length - 3);
  });

  it('is total black in the silence, and nothing else', () => {
    for (const ms of [CRUNCH_SILENCE_AT, CRUNCH_SILENCE_AT + 200, TOTAL, TOTAL + 50]) {
      const o = out();
      crunchBackdrop(o, FX, CR, ms, 45, 100);
      expect(o[FX + 3]).toBe(1);
      expect(o[FX]).toBe(0);
      expect(o[FX + 2]).toBe(0);
      expect(o.slice(CR, CR + 4)).toEqual([0, 0, 0, 0]);
    }
  });

  it('the light stays on until the silence: the blackout comes in the last moments', () => {
    const early = out();
    crunchBackdrop(early, FX, CR, CRUNCH_SILENCE_AT - 400, 45, 100);
    const late = out();
    crunchBackdrop(late, FX, CR, CRUNCH_SILENCE_AT - 5, 45, 100);
    expect(early[FX + 3]).toBeLessThan(0.6);
    expect(late[FX + 3]).toBeGreaterThan(early[FX + 3]);
    expect(late[CR + 3]).toBeGreaterThan(0.9);
  });

  it('keeps every value finite and bounded for every frame', () => {
    for (const ms of frames()) {
      const o = out();
      crunchBackdrop(o, FX, CR, ms, 45, 100);
      for (const v of [...o.slice(FX, FX + 8), ...o.slice(CR, CR + 4)]) {
        expect(Number.isFinite(v)).toBe(true);
      }
      expect(o[FX + 3]).toBeGreaterThanOrEqual(0);
      expect(o[FX + 3]).toBeLessThanOrEqual(1);
    }
  });

  it('reduced motion is only a fade to black', () => {
    const start = out();
    crunchFade(start, FX, CR, 0, 45, 100);
    expect(start[FX + 3]).toBe(0);
    const end = out();
    crunchFade(end, FX, CR, 1, 45, 100);
    expect(end[FX + 3]).toBe(1);
    expect(end.slice(CR, CR + 4)).toEqual([0, 0, 0, 0]);
    expect(end[FX + 2]).toBe(0);
  });
});

describe('crunch drawing', () => {
  it('no frame asks for more points than the cap', () => {
    for (const ms of frames()) {
      const r = target(16);
      r.k = crunchFall(ms);
      drawCrunch(r, ms);
      expect(used(r)).toBeLessThanOrEqual(CRUNCH_MAX_POINTS);
    }
    expect(CRUNCH_TRAILS * CRUNCH_TRAIL_LEN).toBeLessThan(CRUNCH_MAX_POINTS);
  });

  it('draws the same frame twice (no randomness)', () => {
    for (const ms of frames()) {
      const a = target();
      const b = target();
      a.k = b.k = crunchFall(ms);
      drawCrunch(a, ms);
      drawCrunch(b, ms);
      expect(snapshot(a)).toEqual(snapshot(b));
    }
  });

  it('draws nothing in the silence and nothing at the start', () => {
    const s = target();
    s.k = 1;
    drawCrunch(s, CRUNCH_SILENCE_AT + 1);
    expect(used(s)).toBe(0);
    const start = target();
    drawCrunch(start, 0);
    expect(used(start)).toBe(0);
  });

  it('draws nothing without seeds, except the core near the end', () => {
    const r = target(0);
    r.k = crunchFall(1000);
    drawCrunch(r, 1000);
    expect(used(r)).toBe(0);
  });

  it('leaves trails behind the real points and a light cross at the center before the silence', () => {
    const mid = target();
    mid.k = crunchFall(2000);
    drawCrunch(mid, 2000);
    expect(used(mid)).toBeGreaterThan(0);
    const end = target();
    end.k = 1;
    drawCrunch(end, CRUNCH_SILENCE_AT - 1);
    const centered = end.batches
      .flatMap((b) => b.pool.slice(0, b.used))
      .filter((p) => Math.hypot(p.x / 4 - 45, p.y / 4 - 100) < 3);
    expect(centered.length).toBeGreaterThanOrEqual(5);
  });
});

describe('crunch rebirth (the void emerges from the black)', () => {
  it('lasts longer than a blink with full motion and is short with reduced motion', () => {
    expect(CRUNCH_REBIRTH_SECONDS).toBeGreaterThan(1);
    expect(CRUNCH_REBIRTH_SECONDS).toBeLessThanOrEqual(2);
    expect(REDUCED_REBIRTH_SECONDS).toBeLessThan(0.5);
  });

  it('a tap rushes the rebirth: the same curve, REBIRTH_RUSH times faster, never a cut', () => {
    expect(REBIRTH_RUSH).toBeGreaterThan(1);
    // Con el tiempo acelerado el progreso sigue siendo continuo y termina antes.
    const dt = 1 / 60;
    let previous = 0;
    let frames = 0;
    for (let elapsed = 0; rebirthProgress(elapsed, false) < 1; elapsed += dt * REBIRTH_RUSH) {
      const p = rebirthProgress(elapsed, false);
      expect(p - previous).toBeLessThan(0.1);
      previous = p;
      frames += 1;
    }
    expect(frames * dt).toBeLessThan(CRUNCH_REBIRTH_SECONDS / 2);
  });

  it('progress goes 0..1 with the elapsed time and never leaves the range', () => {
    expect(rebirthProgress(-1, false)).toBe(0);
    expect(rebirthProgress(0, false)).toBe(0);
    expect(rebirthProgress(CRUNCH_REBIRTH_SECONDS / 2, false)).toBeCloseTo(0.5);
    expect(rebirthProgress(CRUNCH_REBIRTH_SECONDS, false)).toBe(1);
    expect(rebirthProgress(99, false)).toBe(1);
    expect(rebirthProgress(REDUCED_REBIRTH_SECONDS, true)).toBe(1);
  });

  it('the void starts fully dark, brightens slowly and ends untouched', () => {
    expect(rebirthDim(0)).toBe(1);
    expect(rebirthDim(1)).toBe(0);
    let last = 1;
    for (let u = 0; u <= 1; u += 0.05) {
      expect(rebirthDim(u)).toBeLessThanOrEqual(last + 1e-9);
      last = rebirthDim(u);
    }
    // Sube lento al principio: a un cuarto del tiempo sigue más cerca del negro que de la luz.
    expect(rebirthDim(0.25)).toBeGreaterThan(0.5);
  });

  it('has one faint heartbeat in the middle and none at the ends or when it is done', () => {
    expect(rebirthPulse(0)).toBe(0);
    expect(rebirthPulse(1)).toBe(0);
    let max = 0;
    for (let u = 0; u <= 1; u += 0.01) max = Math.max(max, rebirthPulse(u));
    expect(max).toBeGreaterThan(0.03);
    expect(max).toBeLessThanOrEqual(0.08);
  });

  it('the dot and the stars come in after the first light', () => {
    expect(rebirthStars(0)).toBe(0);
    expect(rebirthStars(1)).toBe(1);
    expect(rebirthDotVisible(0.1)).toBe(false);
    expect(rebirthDotVisible(0.6)).toBe(true);
    expect(rebirthDotVisible(1)).toBe(true);
  });
});

describe('intro: reaparición larga del vacío', () => {
  it('rebirthProgress usa la duración pedida (y la corta con movimiento reducido)', () => {
    expect(rebirthProgress(2.5, false, 5)).toBeCloseTo(0.5, 10);
    expect(rebirthProgress(5, false, 5)).toBe(1);
    expect(rebirthProgress(0.3, true, 5)).toBe(1);
    expect(rebirthProgress(-2, false, 5)).toBe(0);
  });

  it('el punto de luz nace de una celda: 0 hasta que vuelve y 1 al final, sin bajar', () => {
    expect(introDotGrow(0)).toBe(0);
    expect(introDotGrow(0.4)).toBe(0);
    expect(introDotGrow(1)).toBe(1);
    let prev = 0;
    for (let i = 0; i <= 20; i++) {
      const g = introDotGrow(i / 20);
      expect(g).toBeGreaterThanOrEqual(prev);
      prev = g;
    }
  });
});
