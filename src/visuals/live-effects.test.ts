import { D, createInitialState, type GameState } from '@/engine';
import { TITLE_MS } from './fx/title-timing';
import { SUPERNOVA_LEAD_MS, liveEffects } from './live-effects';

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

  it('a crunch only falls: the title and flash come with the detonation', () => {
    for (const reduce of [false, true]) {
      const { steps, handled } = liveEffects(
        { prev: base, next: base, events: none, crunch: true },
        reduce,
      );
      expect(steps).toHaveLength(1);
      expect(steps[0]).toMatchObject({
        delayMs: 0,
        visuals: [{ type: 'crunch' }],
        sound: { kind: 'crunch' },
        title: null,
        flash: null,
      });
      expect(handled).toEqual(none);
    }
  });

  it('igniting the Big Bang announces nothing: the detonation does', () => {
    const next = {
      ...base,
      bigBangDone: true,
      unlocked: { ...base.unlocked, eras: ['quantum' as const] },
    };
    const { steps, handled } = liveEffects(
      { prev: base, next, events: { eras: ['quantum'], milestones: [] }, crunch: false },
      false,
    );
    expect(steps).toEqual([]);
    expect(handled.eras).toEqual(['quantum']);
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

  it('animates firstWorld but leaves it unhandled so the end-of-MVP modal is queued', () => {
    const { steps, handled } = liveEffects(
      { prev: base, next: base, events: { eras: [], milestones: ['firstWorld'] }, crunch: false },
      false,
    );
    expect(steps[0].title).toEqual({ key: 'fx.milestone', id: 'firstWorld' });
    expect(handled.milestones).toEqual([]);
  });

  it('keeps handling the other milestones next to firstWorld', () => {
    const { handled } = liveEffects(
      {
        prev: base,
        next: base,
        events: { eras: [], milestones: ['firstWorld', 'stardust'] },
        crunch: false,
      },
      false,
    );
    expect(handled.milestones).toEqual(['stardust']);
  });

  it('shows an era title and then its milestone title, not both at once', () => {
    const { steps } = liveEffects(
      {
        prev: base,
        next: base,
        events: { eras: ['nucleosynthesis'], milestones: ['firstThreeMinutes'] },
        crunch: false,
      },
      false,
    );
    const titles = steps.filter((s) => s.title).map((s) => ({ t: s.title, at: s.delayMs }));
    // La era es la noticia principal: sale primero, junto a la disolución y al sonido.
    expect(titles).toEqual([
      { t: { key: 'fx.newEra', era: 'nucleosynthesis' }, at: 0 },
      { t: { key: 'fx.milestone', id: 'firstThreeMinutes' }, at: TITLE_MS.era },
    ]);
  });

  it('staggers three titles one after the other', () => {
    const { steps } = liveEffects(
      {
        prev: base,
        next: base,
        events: { eras: ['stellar'], milestones: ['darkAges', 'firstLight'] },
        crunch: false,
      },
      false,
    );
    const at = steps.filter((s) => s.title).map((s) => s.delayMs);
    expect(at).toEqual([0, TITLE_MS.era, TITLE_MS.era + TITLE_MS.milestone]);
  });

  it('a staggered title keeps the sound and the visuals of its step on time', () => {
    const { steps } = liveEffects(
      {
        prev: base,
        next: base,
        events: { eras: ['nucleosynthesis'], milestones: ['firstThreeMinutes'] },
        crunch: false,
      },
      false,
    );
    const era = steps.find((s) => s.sound?.kind === 'newEra')!;
    expect(era.delayMs).toBe(0);
    expect(era.visuals).toContainEqual({ type: 'dissolve' });
  });
});
