import { createInitialState } from './state';
import { canBigCrunch } from './prestige';
import { describeStuck, playStep } from './sim/policy';

/** Segundos simulados por paso. */
const DT = 5;
/** Tope de pasos: 6000 × 5 s ≈ 8,3 h de juego para el primer universo. */
const MAX_STEPS = 6000;

describe('full playthrough', () => {
  it('a greedy player reaches the first Big Crunch in one universe', () => {
    let s = createInitialState();
    let steps = 0;
    while (!canBigCrunch(s) && steps < MAX_STEPS) {
      s = playStep(s, DT);
      steps += 1;
    }
    if (!canBigCrunch(s)) throw new Error(describeStuck(s, steps));
    expect(s.unlocked.eras).toContain('stellar');
    expect(s.milestones).toContain('firstLight');
  }, 60_000);
});
