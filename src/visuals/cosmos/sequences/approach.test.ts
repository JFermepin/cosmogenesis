import { LAYER_TIME_PERIOD } from '../scene-uniforms';
import { EARTH_EMBRYO, embryoPosition } from '../../embryo-orbit';
import { SEQUENCES, phaseStart, totalMs } from '../../sequence/timeline';
import {
  APPROACH_DISSOLVE_SECONDS,
  APPROACH_SWAP_AT,
  APPROACH_ZOOM,
  approachActorKeep,
  approachBackdrop,
  approachCamera,
  approachEntry,
  approachPhaseAt,
} from './approach';

const FOLLOW_MS = SEQUENCES.approach[0].ms;
const DIVE_END = phaseStart('approach', 'ember');
const TOTAL = totalMs('approach', false);

function camera(ms: number, time: number): number[] {
  const out = [0, 0, 0, 0];
  approachCamera(out, 0, ms, time);
  return out;
}

describe('approach', () => {
  it('follows the future Earth, dives into it and then lets the ember settle', () => {
    expect(approachPhaseAt(0)).toBe('follow');
    expect(approachPhaseAt(phaseStart('approach', 'dive'))).toBe('dive');
    expect(approachPhaseAt(DIVE_END)).toBe('ember');
    expect(approachPhaseAt(TOTAL + 100)).toBe('ember');
  });

  it('the camera aims at the very same point the embryos layer draws, without a jump at the start', () => {
    for (const time of [0, 3.7, LAYER_TIME_PERIOD / 3]) {
      const earth = embryoPosition(EARTH_EMBRYO, time);
      const start = camera(0, time);
      // Al empezar, la cámara es la de siempre: nada que seguir todavía.
      expect(start[0]).toBe(1);
      expect(Math.abs(start[1]) + Math.abs(start[2])).toBe(0);
      const centered = camera(FOLLOW_MS, time);
      expect(centered[1]).toBeCloseTo(earth.x, 9);
      expect(centered[2]).toBeCloseTo(earth.z, 9);
      // Y la sigue mientras gira, hasta el final.
      const later = embryoPosition(EARTH_EMBRYO, time + 1);
      const end = camera(TOTAL, time + 1);
      expect(end[1]).toBeCloseTo(later.x, 9);
      expect(end[2]).toBeCloseTo(later.z, 9);
    }
  });

  it('the zoom is 1 when follow starts and 14 when dive ends, growing without going back', () => {
    expect(APPROACH_ZOOM).toBe(14);
    expect(camera(0, 0)[0]).toBe(1);
    expect(camera(FOLLOW_MS, 0)[0]).toBe(1);
    expect(camera(DIVE_END, 0)[0]).toBeCloseTo(14, 9);
    let last = 1;
    for (let ms = 0; ms <= TOTAL; ms += 40) {
      const z = camera(ms, 0)[0];
      expect(z).toBeGreaterThanOrEqual(last - 1e-9);
      last = z;
    }
  });

  it('the embryos fade in with the camera instead of popping in', () => {
    expect(camera(0, 0)[3]).toBe(0);
    expect(camera(FOLLOW_MS, 0)[3]).toBe(1);
    const mid = camera(FOLLOW_MS / 4, 0)[3];
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
  });

  it('the old actors are gone before the zoom and come back with the planetary era', () => {
    expect(approachActorKeep(0)).toBe(1);
    expect(approachActorKeep(FOLLOW_MS)).toBe(0);
    expect(approachActorKeep(APPROACH_SWAP_AT - 1)).toBe(0);
    expect(approachActorKeep(TOTAL)).toBe(1);
  });

  it('the planetary globe is born the size of the embryo and settles at its own, never shrinking', () => {
    const born = approachEntry(APPROACH_SWAP_AT);
    expect(born).toBeGreaterThan(0.2);
    expect(born).toBeLessThan(0.6);
    expect(approachEntry(TOTAL)).toBe(1);
    let last = 0;
    for (let ms = 0; ms <= TOTAL; ms += 40) {
      const e = approachEntry(ms);
      expect(e).toBeGreaterThanOrEqual(last);
      last = e;
    }
  });

  it('swaps the scenes at the peak of the flash, right after the ember starts', () => {
    expect(APPROACH_SWAP_AT).toBeGreaterThan(DIVE_END);
    expect(APPROACH_SWAP_AT).toBeLessThan(DIVE_END + 200);
    expect(APPROACH_DISSOLVE_SECONDS * 1000).toBeLessThanOrEqual(TOTAL - APPROACH_SWAP_AT);
  });

  it('the flash is part of the background: it peaks at the swap, and nothing is left at the end', () => {
    const at = (ms: number) => {
      const out = new Array<number>(8).fill(9);
      approachBackdrop(out, 0, ms, 10, 20);
      return out;
    };
    expect(at(0).every((v, i) => (i === 5 ? v === 10 : i === 6 ? v === 20 : v === 0))).toBe(true);
    const peak = at(APPROACH_SWAP_AT);
    expect(peak[7]).toBeGreaterThan(0.5);
    expect(peak[0]).toBeGreaterThan(0);
    expect(at(TOTAL)[7]).toBeLessThan(0.05);
    expect(at(TOTAL)[0]).toBeLessThan(0.02);
  });
});
