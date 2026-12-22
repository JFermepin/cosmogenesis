import { D, createInitialState, type GameState, type ProgressEvents } from '@/engine';
import { TITLE_MS } from './fx/title-timing';
import {
  SUPERNOVA_LEAD_MS,
  crunchSpec,
  darkAgesSpec,
  diskSpec,
  dawnSpec,
  eraTransition,
  finaleSpec,
  galaxySpec,
  oceanSpec,
  approachSpec,
  liveEffects,
} from './live-effects';
import { CRUNCH_PULSES, DISK_MERGE_MS, phaseStart, totalMs } from './sequence/timeline';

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

  it('a crunch is a sequence plus the sound: the title and flash come with the detonation', () => {
    for (const reduce of [false, true]) {
      const { steps, handled } = liveEffects(
        { prev: base, next: base, events: none, crunch: true },
        reduce,
      );
      expect(steps).toHaveLength(1);
      expect(steps[0]).toMatchObject({
        delayMs: 0,
        sequence: { kind: 'crunch' },
        visuals: [{ type: 'crunch' }],
        sound: reduce ? null : { kind: 'crunch' },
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

  it('the supernova comes before an era without a sequence', () => {
    const { steps } = liveEffects(
      {
        prev: base,
        next: base,
        events: { eras: ['quantum'], milestones: ['stardust'] },
        crunch: false,
      },
      false,
    );
    const nova = steps.find((s) => s.visuals.some((v) => v.type === 'supernova'))!;
    const era = steps.find((s) => s.visuals.some((v) => v.type === 'dissolve'))!;
    expect(nova.delayMs).toBe(0);
    expect(nova.visuals).toContainEqual({ type: 'supernova', holdMs: SUPERNOVA_LEAD_MS });
    expect(era.delayMs).toBe(SUPERNOVA_LEAD_MS);
    expect(era.sound).toEqual({ kind: 'newEra', era: 'quantum' });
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
        events: { eras: ['quantum'], milestones: ['firstThreeMinutes'] },
        crunch: false,
      },
      false,
    );
    const titles = steps.filter((s) => s.title).map((s) => ({ t: s.title, at: s.delayMs }));
    // La era es la noticia principal: sale primero, junto a la disolución y al sonido.
    expect(titles).toEqual([
      { t: { key: 'fx.newEra', era: 'quantum' }, at: 0 },
      { t: { key: 'fx.milestone', id: 'firstThreeMinutes' }, at: TITLE_MS.era },
    ]);
  });

  it('staggers three titles one after the other', () => {
    const { steps } = liveEffects(
      {
        prev: base,
        next: base,
        events: { eras: ['quantum'], milestones: ['darkAges', 'firstLight'] },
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
        events: { eras: ['quantum'], milestones: ['firstThreeMinutes'] },
        crunch: false,
      },
      false,
    );
    const era = steps.find((s) => s.sound?.kind === 'newEra')!;
    expect(era.delayMs).toBe(0);
    expect(era.visuals).toContainEqual({ type: 'dissolve' });
  });

  it('maps each era to its transition sequence', () => {
    expect(eraTransition('quantum', base)).toBeNull();
    expect(eraTransition('nucleosynthesis', base)).toBe('cooling');
    expect(eraTransition('stellar', base)).toBe('darkAges');
    expect(eraTransition('planet', base)).toBe('disk');
    expect(eraTransition('galactic', base)).toBe('galaxy');
    expect(eraTransition('solar', base)).toBe('dawn');
    expect(eraTransition('livingEarth', base)).toBe('ocean');
  });

  describe('the approach to the future Earth', () => {
    const withZone: GameState = { ...base, upgrades: [...base.upgrades, 'habitableZone'] };

    it('opens the planetary era with the approach only if the habitable zone is owned', () => {
      expect(eraTransition('planet', withZone)).toBe('approach');
      expect(eraTransition('planet', base)).toBe('disk');
      // La Tierra viva sigue con sus mares, tenga lo que tenga.
      expect(eraTransition('livingEarth', withZone)).toBe('ocean');
      expect(eraTransition('livingEarth', base)).toBe('ocean');
    });

    it('opening the planetary era with the habitable zone starts one approach sequence', () => {
      const { steps } = liveEffects(
        { prev: base, next: withZone, events: { eras: ['planet'], milestones: [] }, crunch: false },
        false,
      );
      expect(steps).toHaveLength(1);
      expect(steps[0].sequence?.kind).toBe('approach');
      expect(steps[0].sequence?.labels).toEqual(['solar', 'planet']);
    });

    it('without the habitable zone the planetary era still opens with the disk', () => {
      const { steps } = liveEffects(
        { prev: base, next: base, events: { eras: ['planet'], milestones: [] }, crunch: false },
        false,
      );
      expect(steps[0].sequence?.kind).toBe('disk');
    });

    it('titles the planetary era when the ember settles; reduced motion is a short dissolve', () => {
      const spec = approachSpec('planet', false);
      expect(spec.cues).toHaveLength(1);
      expect(spec.cues[0].atMs).toBe(phaseStart('approach', 'ember'));
      expect(spec.cues[0].title).toEqual({
        key: 'fx.newEra',
        era: 'planet',
        subtitleEra: 'planet',
      });
      expect(spec.cues[0].sound).toEqual({ kind: 'newEra', era: 'planet' });
      const reduced = approachSpec('planet', true);
      expect(reduced.labels).toEqual(['planet']);
      expect(reduced.cues).toHaveLength(1);
      expect(reduced.cues[0].atMs).toBe(totalMs('approach', true));
    });
  });

  describe('the first seas into the living Earth', () => {
    it('starts one ocean sequence with the labels rolling from the planet era', () => {
      const { steps } = liveEffects(
        {
          prev: base,
          next: base,
          events: { eras: ['livingEarth'], milestones: [] },
          crunch: false,
        },
        false,
      );
      expect(steps).toHaveLength(1);
      expect(steps[0].sequence?.kind).toBe('ocean');
      expect(steps[0].sequence?.labels).toEqual(['planet', 'livingEarth']);
    });

    it('titles the era when the seas rise', () => {
      const cues = oceanSpec('livingEarth', false).cues;
      expect(cues).toHaveLength(1);
      expect(cues[0].atMs).toBe(phaseStart('ocean', 'seas'));
      expect(cues[0].title).toEqual({
        key: 'fx.newEra',
        era: 'livingEarth',
        subtitleEra: 'livingEarth',
      });
      expect(oceanSpec('livingEarth', true).cues[0].atMs).toBe(500);
    });
  });

  describe('the dawn into the solar era', () => {
    it('starts one dawn sequence with the labels rolling from the galactic era', () => {
      const { steps } = liveEffects(
        { prev: base, next: base, events: { eras: ['solar'], milestones: [] }, crunch: false },
        false,
      );
      expect(steps).toHaveLength(1);
      expect(steps[0].sequence?.kind).toBe('dawn');
      expect(steps[0].sequence?.labels).toEqual(['galactic', 'solar']);
    });

    it('titles the era while the sun ignites', () => {
      const cues = dawnSpec('solar', false).cues;
      expect(cues).toHaveLength(1);
      expect(cues[0].atMs).toBeGreaterThan(phaseStart('dawn', 'ignite'));
      expect(cues[0].atMs).toBeLessThan(phaseStart('dawn', 'rise'));
      expect(cues[0].title).toEqual({ key: 'fx.newEra', era: 'solar', subtitleEra: 'solar' });
      expect(dawnSpec('solar', true).cues[0].atMs).toBe(500);
    });
  });

  describe('the great galaxy into the galactic era', () => {
    const buy = (reduce: boolean) =>
      liveEffects(
        {
          prev: base,
          next: base,
          events: { eras: ['galactic'], milestones: [] },
          crunch: false,
        },
        reduce,
      );

    it('starts one galaxy sequence with the labels rolling from the stellar era', () => {
      const { steps, handled } = buy(false);
      expect(steps).toHaveLength(1);
      const [s] = steps;
      expect(s.title).toBeNull();
      expect(s.sound).toBeNull();
      expect(s.visuals).toEqual([]);
      expect(s.sequence?.kind).toBe('galaxy');
      expect(s.sequence?.era).toBe('galactic');
      expect(s.sequence?.labels).toEqual(['stellar', 'galactic']);
      expect(handled.eras).toEqual(['galactic']);
    });

    it('titles the era when the point of light unfolds into the galaxy', () => {
      const cues = galaxySpec('galactic', false).cues;
      expect(cues).toHaveLength(1);
      expect(cues[0].atMs).toBe(phaseStart('galaxy', 'unfold'));
      expect(cues[0].title).toEqual({ key: 'fx.newEra', era: 'galactic', subtitleEra: 'galactic' });
      expect(cues[0].sound).toEqual({ kind: 'newEra', era: 'galactic' });
      expect(cues[0].rollLabel).toBe(true);
    });

    it('with reduce motion it is a 500 ms fade titled at the end', () => {
      const spec = buy(true).steps[0].sequence!;
      expect(spec.cues).toHaveLength(1);
      expect(spec.cues[0].atMs).toBe(500);
      expect(spec.labels).toEqual(['galactic']);
    });
  });

  describe('cooling into nucleosynthesis', () => {
    const buy = (reduce: boolean, milestones: ('stardust' | 'firstThreeMinutes')[] = []) =>
      liveEffects(
        {
          prev: base,
          next: base,
          events: { eras: ['nucleosynthesis'], milestones },
          crunch: false,
        },
        reduce,
      );

    it('starts one sequence step with the title as a cue, not as a delayed step', () => {
      const { steps, handled } = buy(false);
      expect(steps).toHaveLength(1);
      const [s] = steps;
      expect(s.delayMs).toBe(0);
      expect(s.title).toBeNull();
      expect(s.sound).toBeNull();
      expect(s.visuals).toEqual([]);
      expect(s.sequence).toEqual({
        kind: 'cooling',
        era: 'nucleosynthesis',
        labels: ['quantum', 'nucleosynthesis'],
        cues: [
          { atMs: 2295, sound: { kind: 'fusionHit', level: 1 }, skippable: true },
          { atMs: 3140, sound: { kind: 'fusionHit', level: 2 }, skippable: true },
          {
            atMs: 3620,
            title: { key: 'fx.newEra', era: 'nucleosynthesis', subtitleEra: 'nucleosynthesis' },
            sound: { kind: 'newEra', era: 'nucleosynthesis' },
            rollLabel: true,
          },
        ],
      });
      expect(handled.eras).toEqual(['nucleosynthesis']);
    });

    it('with reduce motion there is a single cue at the end of the 500 ms fade, no hits', () => {
      const cues = buy(true).steps[0].sequence!.cues;
      expect(cues).toHaveLength(1);
      expect(cues[0].atMs).toBe(500);
    });

    it('a milestone title does not wait for the sequence', () => {
      const { steps } = buy(false, ['firstThreeMinutes']);
      const milestone = steps.find((s) => s.title?.key === 'fx.milestone')!;
      expect(milestone.delayMs).toBe(0);
      expect(steps.filter((s) => s.sequence)).toHaveLength(1);
    });

    it('delays a milestone title that would overlap the era title cue', () => {
      const cueAt = totalMs('cooling', false) - 900 + 120;
      const { steps } = buy(false, ['firstThreeMinutes']);
      const titles = steps.filter((s) => s.title);
      expect(titles).toHaveLength(1);
      // Sale a los 0 ms y termina antes de la cue: no se mueve.
      expect(titles[0].delayMs).toBe(0);
      expect(TITLE_MS.milestone).toBeLessThanOrEqual(cueAt);
      const two = liveEffects(
        {
          prev: base,
          next: base,
          events: { eras: ['nucleosynthesis'], milestones: ['firstThreeMinutes', 'firstHadron'] },
          crunch: false,
        },
        false,
      ).steps.filter((s) => s.title);
      // El segundo caería en [3000, 6000), encima de la cue: espera a que termine el título de era.
      expect(two.map((s) => s.delayMs).sort((a, b) => a - b)).toEqual([0, cueAt + TITLE_MS.era]);
    });

    it('the sequence waits for the supernova when stardust comes with the era', () => {
      const { steps } = buy(false, ['stardust']);
      expect(steps.find((s) => s.sequence)!.delayMs).toBe(SUPERNOVA_LEAD_MS);
    });
  });
  describe('dark ages into the stellar era', () => {
    const buy = (reduce: boolean, milestones: ('stardust' | 'firstThreeMinutes')[] = []) =>
      liveEffects(
        {
          prev: base,
          next: base,
          events: { eras: ['stellar'], milestones },
          crunch: false,
        },
        reduce,
      );

    it('starts one darkAges sequence with the labels rolling through the recombination', () => {
      const { steps, handled } = buy(false);
      expect(steps).toHaveLength(1);
      const [s] = steps;
      expect(s.delayMs).toBe(0);
      expect(s.title).toBeNull();
      expect(s.sound).toBeNull();
      expect(s.sequence?.kind).toBe('darkAges');
      expect(s.sequence?.era).toBe('stellar');
      expect(s.sequence?.labels).toEqual(['nucleosynthesis', 'recombination', 'stellar']);
      expect(handled.eras).toEqual(['stellar']);
    });

    it('rolls the label when the web starts, and the era title comes with the first light', () => {
      const cues = darkAgesSpec('stellar', false).cues;
      expect(cues.filter((c) => c.rollLabel).map((c) => c.atMs)).toEqual([
        phaseStart('darkAges', 'web'),
        phaseStart('darkAges', 'light'),
      ]);
      const last = cues[cues.length - 1];
      expect(last.atMs).toBe(totalMs('darkAges', false) - 800);
      expect(last.title).toEqual({ key: 'fx.newEra', era: 'stellar', subtitleEra: 'stellar' });
      expect(last.sound).toEqual({ kind: 'newEra', era: 'stellar' });
      expect(cues.filter((c) => c.title)).toHaveLength(1);
    });

    it('ignites the first six stars with sound, 150 ms apart, all skippable', () => {
      const ignites = darkAgesSpec('stellar', false).cues.filter((c) => c.sound?.kind === 'ignite');
      expect(ignites).toHaveLength(6);
      const start = phaseStart('darkAges', 'ignite');
      expect(ignites.map((c) => c.atMs)).toEqual([0, 1, 2, 3, 4, 5].map((k) => start + 150 * k));
      expect(ignites.every((c) => c.skippable === true)).toBe(true);
      // Nunca dos sonidos a menos de 60 ms.
      const times = darkAgesSpec('stellar', false)
        .cues.filter((c) => c.sound)
        .map((c) => c.atMs);
      for (let i = 1; i < times.length; i++)
        expect(times[i] - times[i - 1]).toBeGreaterThanOrEqual(60);
    });

    it('with reduce motion there is a single title cue at the end of the 500 ms fade', () => {
      const cues = buy(true).steps[0].sequence!.cues;
      expect(cues).toHaveLength(1);
      expect(cues[0].atMs).toBe(500);
      expect(cues[0].title?.key).toBe('fx.newEra');
      expect(buy(true).steps[0].sequence!.labels).toEqual(['stellar']);
    });

    it('the sequence waits for the supernova when stardust comes with the era', () => {
      const { steps } = buy(false, ['stardust']);
      expect(steps.find((s) => s.sequence)!.delayMs).toBe(SUPERNOVA_LEAD_MS);
    });
  });
  describe('protoplanetary disk into the planet era', () => {
    const buy = (reduce: boolean, milestones: ('stardust' | 'firstThreeMinutes')[] = []) =>
      liveEffects(
        {
          prev: base,
          next: base,
          events: { eras: ['planet'], milestones },
          crunch: false,
        },
        reduce,
      );

    it('starts one disk sequence with the labels rolling from the solar era', () => {
      const { steps, handled } = buy(false);
      expect(steps).toHaveLength(1);
      const [s] = steps;
      expect(s.delayMs).toBe(0);
      expect(s.title).toBeNull();
      expect(s.sound).toBeNull();
      expect(s.visuals).toEqual([]);
      expect(s.sequence?.kind).toBe('disk');
      expect(s.sequence?.era).toBe('planet');
      expect(s.sequence?.labels).toEqual(['solar', 'planet']);
      expect(handled.eras).toEqual(['planet']);
    });

    it('titles the era when the ember starts, with its time label, and rolls the label', () => {
      const cues = diskSpec('planet', false).cues;
      const last = cues[cues.length - 1];
      expect(last.atMs).toBe(phaseStart('disk', 'ember'));
      expect(last.title).toEqual({ key: 'fx.newEra', era: 'planet', subtitleEra: 'planet' });
      expect(last.sound).toEqual({ kind: 'newEra', era: 'planet' });
      expect(last.rollLabel).toBe(true);
      expect(cues.filter((c) => c.title)).toHaveLength(1);
      expect(cues.filter((c) => c.rollLabel)).toHaveLength(1);
    });

    it('the four first fusions sound (medium, medium, medium, heavy) and are skippable', () => {
      const hits = diskSpec('planet', false).cues.filter((c) => c.sound?.kind === 'fusionHit');
      expect(hits).toHaveLength(DISK_MERGE_MS.length);
      expect(hits.map((c) => c.atMs)).toEqual(
        DISK_MERGE_MS.map((ms) => phaseStart('disk', 'clump') + ms),
      );
      expect(hits.map((c) => (c.sound as { level: number }).level)).toEqual([1, 1, 1, 2]);
      expect(hits.every((c) => c.skippable === true)).toBe(true);
    });

    it('never schedules two sounds less than 60 ms apart', () => {
      const times = diskSpec('planet', false)
        .cues.filter((c) => c.sound)
        .map((c) => c.atMs)
        .sort((a, b) => a - b);
      for (let i = 1; i < times.length; i++)
        expect(times[i] - times[i - 1]).toBeGreaterThanOrEqual(60);
    });

    it('with reduce motion there is a single title cue at the end of the 500 ms fade, no fusions', () => {
      const spec = buy(true).steps[0].sequence!;
      expect(spec.cues).toHaveLength(1);
      expect(spec.cues[0].atMs).toBe(500);
      expect(spec.cues[0].title?.key).toBe('fx.newEra');
      expect(spec.labels).toEqual(['planet']);
    });

    it('the sequence waits for the supernova when stardust comes with the era', () => {
      const { steps, handled } = buy(false, ['stardust']);
      expect(steps.find((s) => s.sequence)!.delayMs).toBe(SUPERNOVA_LEAD_MS);
      const nova = steps.find((s) => s.visuals.some((v) => v.type === 'supernova'))!;
      expect(nova.delayMs).toBe(0);
      expect(nova.visuals).toContainEqual({ type: 'supernova', holdMs: SUPERNOVA_LEAD_MS });
      // El hito sigue aparte: su título, su sonido y su modal no cambian.
      expect(nova.title).toEqual({ key: 'fx.milestone', id: 'stardust' });
      expect(handled.milestones).toEqual(['stardust']);
    });

    it('a milestone title that would overlap the era title cue waits for it', () => {
      const cueAt = phaseStart('disk', 'ember');
      const two = liveEffects(
        {
          prev: base,
          next: base,
          events: { eras: ['planet'], milestones: ['firstThreeMinutes', 'firstHadron'] },
          crunch: false,
        },
        false,
      ).steps.filter((s) => s.title);
      // El segundo caería en [3000, 6000), encima del título de la cue: espera a que termine.
      expect(TITLE_MS.milestone).toBeLessThan(cueAt);
      expect(TITLE_MS.milestone * 2).toBeGreaterThan(cueAt);
      expect(two.map((s) => s.delayMs).sort((a, b) => a - b)).toEqual([0, cueAt + TITLE_MS.era]);
    });
  });
});

describe('crunchSpec', () => {
  it('has no title, no label and no era: the prologue that follows is the screen', () => {
    for (const reduce of [false, true]) {
      const spec = crunchSpec(reduce);
      expect(spec.kind).toBe('crunch');
      expect(spec.era).toBeUndefined();
      expect(spec.labels).toEqual([]);
      for (const cue of spec.cues) expect(cue.title).toBeUndefined();
    }
  });

  it('rumbles with every wave that reaches the center, ever stronger, all skippable', () => {
    const { cues } = crunchSpec(false);
    expect(cues).toHaveLength(CRUNCH_PULSES);
    const levels = cues.map((cue) => (cue.sound?.kind === 'rumble' ? cue.sound.level : 0));
    expect(levels.every((level) => level >= 1)).toBe(true);
    expect([...levels].sort()).toEqual(levels);
    expect(levels[0]).toBe(1);
    expect(levels[levels.length - 1]).toBe(3);
    for (const cue of cues) expect(cue.skippable).toBe(true);
    // El golpe final es justo al empezar el silencio; nada vibra dentro de él.
    expect(cues[cues.length - 1].atMs).toBeCloseTo(phaseStart('crunch', 'silence'), 5);
    for (let i = 1; i < cues.length; i++) expect(cues[i].atMs).toBeGreaterThan(cues[i - 1].atMs);
  });

  it('cuts the sweep when the sequence closes (skip included), but only with the full version', () => {
    expect(crunchSpec(false).endSound).toEqual({ kind: 'stopCrunch' });
  });

  it('is a plain fade with reduced motion: no rumble', () => {
    expect(crunchSpec(true).cues).toEqual([]);
    expect(totalMs('crunch', true)).toBe(500);
  });
});

describe('the ending on the first cell', () => {
  const bought: GameState = { ...base, projects: ['firstCell'] };
  const change = (milestones: ProgressEvents['milestones'], prev = base, next = bought) => ({
    prev,
    next,
    events: { eras: [], milestones },
    crunch: false,
  });

  it('the first life milestone plays the finale, alone, and keeps its modal', () => {
    for (const reduce of [false, true]) {
      const { steps, handled } = liveEffects(change(['firstLife']), reduce);
      expect(steps).toHaveLength(1);
      expect(steps[0]).toMatchObject({
        delayMs: 0,
        sequence: finaleSpec(reduce),
        visuals: [],
        title: null,
        sound: null,
      });
      expect(handled.milestones).not.toContain('firstLife');
    }
  });

  it('buying the cell again in another universe is just a short celebration', () => {
    const { steps } = liveEffects(change([]), false);
    expect(steps).toHaveLength(1);
    expect(steps[0].sequence).toBeUndefined();
    expect(steps[0].visuals).toContainEqual(expect.objectContaining({ type: 'bursts' }));
    expect(steps[0].title).toEqual({ key: 'fx.milestone', id: 'firstLife' });
    expect(steps[0].sound).toEqual({ kind: 'milestone', id: 'firstLife' });
  });

  it('does nothing when the cell was already bought', () => {
    expect(liveEffects(change([], bought, bought), false).steps).toEqual([]);
  });

  it('has its sounds, titles and clock at their times, all skippable', () => {
    const spec = finaleSpec(false);
    expect(spec).toMatchObject({ kind: 'finale', labels: [] });
    expect(spec.era).toBeUndefined();
    expect(spec.cues).toEqual([
      { atMs: 5750, sound: { kind: 'ignite' }, skippable: true },
      { atMs: 7500, sound: { kind: 'ignite' }, skippable: true },
      { atMs: 9900, clock: 'start', skippable: true },
      {
        atMs: 15400,
        title: { key: 'fx.today' },
        sound: { kind: 'newEra', era: 'livingEarth' },
        skippable: true,
      },
      {
        atMs: 26000,
        title: { key: 'fx.youAreHere' },
        sound: { kind: 'milestone', id: 'firstLife' },
        skippable: true,
      },
      { atMs: 29200, clock: 'stop', skippable: true },
    ]);
  });

  it('is a single title with its sound with reduced motion, without clock', () => {
    expect(finaleSpec(true).cues).toEqual([
      {
        atMs: 0,
        title: { key: 'fx.today' },
        sound: { kind: 'newEra', era: 'livingEarth' },
        skippable: true,
      },
    ]);
  });

  it.each([false, true])(
    'keeps the title of another milestone away from its own (reduced: %s)',
    (reduce) => {
      const { steps } = liveEffects(change(['firstHadron', 'firstLife']), reduce);
      const other = steps.find((s) => s.title !== null)!;
      expect(other.title).toEqual({ key: 'fx.milestone', id: 'firstHadron' });
      for (const cue of finaleSpec(reduce).cues.filter((c) => c.title)) {
        const apart =
          other.delayMs + TITLE_MS.milestone <= cue.atMs ||
          other.delayMs >= cue.atMs + TITLE_MS.era;
        expect(apart).toBe(true);
      }
    },
  );
});
