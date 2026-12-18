import { SEQUENCES, phaseStart, totalMs } from '../../sequence/timeline';
import { CRUNCH_UNIFORM_AT, FX_UNIFORM_AT, UNIFORM_COUNT } from '../scene-shader';
import {
  DAWN_DISSOLVE_SECONDS,
  DAWN_IGNITE_AT,
  dawnBackdrop,
  dawnEntry,
  dawnPhaseAt,
} from './dawn';

const dark = (ms: number) => {
  const u = new Array<number>(UNIFORM_COUNT).fill(0);
  dawnBackdrop(u, FX_UNIFORM_AT, CRUNCH_UNIFORM_AT, ms, 40, 60);
  expect(u.slice(CRUNCH_UNIFORM_AT, CRUNCH_UNIFORM_AT + 4)).toEqual([0, 0, 0, 0]);
  return u[FX_UNIFORM_AT + 3];
};

describe('dawn sequence', () => {
  it('dives, ignites the sun and rises, as long as the galaxy', () => {
    expect(SEQUENCES.dawn.map((p) => p.name)).toEqual(['dive', 'ignite', 'rise']);
    expect(totalMs('dawn', false)).toBe(4400);
    expect(totalMs('dawn', true)).toBe(500);
    expect(DAWN_IGNITE_AT).toBe(phaseStart('dawn', 'ignite'));
    expect(dawnPhaseAt(0)).toBe('dive');
    expect(dawnPhaseAt(DAWN_IGNITE_AT)).toBe('ignite');
    expect(dawnPhaseAt(9000)).toBe('rise');
  });

  it('the camera dives into the galaxy, then rises from inside the solar disk with the sun off', () => {
    expect(dawnEntry(0)).toBe(1);
    expect(dawnEntry(DAWN_IGNITE_AT - 1)).toBeLessThan(0.5);
    // En la escena solar: -1 es el Sol apagado y la cámara adentro del disco.
    expect(dawnEntry(DAWN_IGNITE_AT)).toBe(-1);
    expect(dawnEntry(phaseStart('dawn', 'rise'))).toBe(0);
    const mid = dawnEntry(phaseStart('dawn', 'rise') + 1200);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
    expect(dawnEntry(4400)).toBe(1);
  });

  it('goes dark at the end of the dive and comes back while the sun ignites', () => {
    expect(dark(0)).toBe(0);
    expect(dark(DAWN_IGNITE_AT - 1)).toBeGreaterThan(0.95);
    expect(dark(DAWN_IGNITE_AT + 100)).toBeGreaterThan(0.5);
    expect(dark(phaseStart('dawn', 'rise'))).toBe(0);
    expect(dark(4400)).toBe(0);
  });

  it('swaps the scenes while it is dark', () => {
    expect(DAWN_DISSOLVE_SECONDS * 1000).toBeLessThan(SEQUENCES.dawn[1].ms / 2);
    for (let ms = DAWN_IGNITE_AT; ms <= DAWN_IGNITE_AT + DAWN_DISSOLVE_SECONDS * 1000; ms += 50) {
      expect(dark(ms)).toBe(1);
    }
  });
});
