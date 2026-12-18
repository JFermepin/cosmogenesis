import { SEQUENCES, phaseStart, totalMs } from '../../sequence/timeline';
import { CRUNCH_UNIFORM_AT, FX_UNIFORM_AT, UNIFORM_COUNT } from '../scene-shader';
import {
  GALAXY_DISSOLVE_SECONDS,
  GALAXY_ENTRY_FROM,
  GALAXY_UNFOLD_AT,
  galaxyBackdrop,
  galaxyEntry,
  galaxyFall,
  galaxyKeep,
  galaxyPhaseAt,
} from './galaxy';

const backdrop = (ms: number) => {
  const u = new Array<number>(UNIFORM_COUNT).fill(0);
  galaxyBackdrop(u, FX_UNIFORM_AT, CRUNCH_UNIFORM_AT, ms, 40, 60);
  return {
    dark: u[FX_UNIFORM_AT + 3],
    center: [u[FX_UNIFORM_AT + 5], u[FX_UNIFORM_AT + 6]],
    twist: u[CRUNCH_UNIFORM_AT],
    pinch: u[CRUNCH_UNIFORM_AT + 1],
    red: u[CRUNCH_UNIFORM_AT + 2],
    core: u[CRUNCH_UNIFORM_AT + 3],
  };
};

describe('galaxy sequence', () => {
  it('has the pull, point and unfold phases, as long as darkAges and disk', () => {
    expect(SEQUENCES.galaxy.map((p) => p.name)).toEqual(['pull', 'point', 'unfold']);
    expect(SEQUENCES.galaxy.map((p) => p.ms)).toEqual([1400, 600, 2400]);
    expect(totalMs('galaxy', false)).toBe(4400);
    expect(totalMs('galaxy', true)).toBe(500);
    expect(GALAXY_UNFOLD_AT).toBe(phaseStart('galaxy', 'unfold'));
  });

  it('names the phase at each moment', () => {
    expect(galaxyPhaseAt(0)).toBe('pull');
    expect(galaxyPhaseAt(1500)).toBe('point');
    expect(galaxyPhaseAt(2000)).toBe('unfold');
    expect(galaxyPhaseAt(9000)).toBe('unfold');
  });

  it('pulls the stars to the centre with no twist, and lets go when the galaxy unfolds', () => {
    expect(galaxyFall(0)).toBe(0);
    expect(galaxyFall(700)).toBeGreaterThan(0);
    expect(galaxyFall(700)).toBeLessThan(galaxyFall(1400));
    expect(galaxyFall(1400)).toBeGreaterThan(0.9);
    expect(galaxyFall(1900)).toBeLessThanOrEqual(1);
    expect(galaxyFall(GALAXY_UNFOLD_AT)).toBe(0);
  });

  it('keeps the old actors through the pull, hides them in the point and brings the layers back', () => {
    expect(galaxyKeep(0)).toBe(1);
    expect(galaxyKeep(1300)).toBe(1);
    expect(galaxyKeep(1700)).toBeGreaterThan(0);
    expect(galaxyKeep(1700)).toBeLessThan(1);
    expect(galaxyKeep(1999)).toBeLessThan(0.05);
    expect(galaxyKeep(GALAXY_UNFOLD_AT + 1200)).toBeGreaterThan(0);
    expect(galaxyKeep(4400)).toBe(1);
  });

  it('shrinks the old sky into a white point: no twist, no red', () => {
    const start = backdrop(0);
    expect(start.pinch).toBe(0);
    expect(start.core).toBe(0);
    expect(start.dark).toBe(0);
    for (const ms of [300, 900, 1400, 1700]) {
      const b = backdrop(ms);
      expect(b.twist).toBe(0);
      expect(b.red).toBe(0);
      expect(b.center).toEqual([40, 60]);
    }
    expect(backdrop(1400).pinch).toBeGreaterThan(backdrop(700).pinch);
    expect(backdrop(1400).core).toBeGreaterThan(backdrop(700).core);
    expect(backdrop(1999).dark).toBeGreaterThan(0.95);
    expect(backdrop(1999).core).toBeGreaterThan(0.95);
  });

  it('in the unfold the light fades over the new galaxy, unwarped and undimmed', () => {
    const early = backdrop(GALAXY_UNFOLD_AT + 100);
    expect(early.pinch).toBe(0);
    expect(early.dark).toBe(0);
    expect(early.core).toBeGreaterThan(0.8);
    expect(backdrop(GALAXY_UNFOLD_AT + 1200).core).toBeLessThan(early.core);
    expect(backdrop(4400).core).toBe(0);
  });

  it('moves the camera back from a small core to the usual distance', () => {
    expect(GALAXY_ENTRY_FROM).toBeGreaterThan(0.3);
    expect(GALAXY_ENTRY_FROM).toBeLessThan(1);
    expect(galaxyEntry(0)).toBe(GALAXY_ENTRY_FROM);
    expect(galaxyEntry(GALAXY_UNFOLD_AT)).toBe(GALAXY_ENTRY_FROM);
    const mid = galaxyEntry(GALAXY_UNFOLD_AT + 1200);
    expect(mid).toBeGreaterThan(GALAXY_ENTRY_FROM);
    expect(mid).toBeLessThan(1);
    expect(galaxyEntry(4400)).toBe(1);
    expect(galaxyEntry(9000)).toBe(1);
  });

  it('the cross-program dissolve is shorter than the unfold', () => {
    expect(GALAXY_DISSOLVE_SECONDS * 1000).toBeLessThan(SEQUENCES.galaxy[2].ms);
    expect(GALAXY_DISSOLVE_SECONDS).toBeGreaterThan(0.5);
  });
});
