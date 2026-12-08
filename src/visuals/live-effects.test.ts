import { D, createInitialState, type GameState } from '@/engine';
import { CRUNCH_DELAY_MS, SUPERNOVA_LEAD_MS, liveEffects } from './live-effects';

const base = createInitialState();
const none = { eras: [], milestones: [] };

function nucleosynthesis(recombined: boolean): GameState {
  return {
    ...base,
    unlocked: { ...base.unlocked, eras: ['quantum', 'nucleosynthesis'] },
    milestones: recombined ? ['lastScattering'] : [],
    generators: { ...base.generators, recombination: D(recombined ? 1 : 0) },
  };
}

describe('liveEffects', () => {
  it('does nothing for a plain tick', () => {
    expect(liveEffects({ prev: base, next: base, events: none, crunch: false }, false)).toEqual({
      steps: [],
      handled: none,
    });
  });

  it('a crunch falls, then bangs', () => {
    const { steps, handled } = liveEffects(
      { prev: base, next: base, events: none, crunch: true },
      false,
    );
    expect(steps[0]).toMatchObject({
      delayMs: 0,
      visuals: [{ type: 'crunch' }],
      sound: { kind: 'crunch' },
    });
    expect(steps[1]).toMatchObject({
      delayMs: CRUNCH_DELAY_MS,
      title: { key: 'fx.bigBang' },
      flash: 'bigBang',
    });
    expect(handled).toEqual(none);
  });

  it('a crunch bangs sooner with reduce motion', () => {
    const { steps } = liveEffects({ prev: base, next: base, events: none, crunch: true }, true);
    expect(steps[1].delayMs).toBeLessThan(CRUNCH_DELAY_MS);
  });

  it('recombination clears the fog and titles the milestone without bursts', () => {
    const { steps, handled } = liveEffects(
      {
        prev: nucleosynthesis(false),
        next: nucleosynthesis(true),
        events: { eras: [], milestones: ['lastScattering'] },
        crunch: false,
      },
      false,
    );
    expect(steps.flatMap((s) => s.visuals)).toContainEqual({ type: 'fog' });
    expect(steps.flatMap((s) => s.visuals).some((v) => v.type === 'bursts')).toBe(false);
    expect(handled.milestones).toEqual(['lastScattering']);
  });

  it('the supernova comes before the planet era', () => {
    const { steps } = liveEffects(
      {
        prev: base,
        next: base,
        events: { eras: ['planet'], milestones: ['stardust'] },
        crunch: false,
      },
      false,
    );
    const nova = steps.find((s) => s.visuals.some((v) => v.type === 'supernova'))!;
    const era = steps.find((s) => s.visuals.some((v) => v.type === 'dissolve'))!;
    expect(nova.delayMs).toBe(0);
    expect(nova.visuals).toContainEqual({ type: 'supernova', holdMs: SUPERNOVA_LEAD_MS });
    expect(era.delayMs).toBe(SUPERNOVA_LEAD_MS);
    expect(era.sound).toEqual({ kind: 'newEra', era: 'planet' });
  });

  it('a generic milestone bursts and flashes', () => {
    const { steps } = liveEffects(
      { prev: base, next: base, events: { eras: [], milestones: ['firstHadron'] }, crunch: false },
      false,
    );
    expect(steps[0]).toMatchObject({
      visuals: [{ type: 'bursts', count: 5, shake: 0.6 }],
      title: { key: 'fx.milestone', id: 'firstHadron' },
      flash: 'normal',
    });
  });
});
