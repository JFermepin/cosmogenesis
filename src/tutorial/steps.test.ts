import { GENERATOR_SCALE, buyGenerator, buyUpgrade, generatorCost, type GameState } from '@/engine';
import { makeState } from '@/engine/testing';
import en from '@/i18n/en.json';
import es from '@/i18n/es.json';
import { INITIAL_SHEET, type SheetState } from '@/components/sheet/sheet-model';
import { MAX_TUTORIAL_STEP } from '@/persistence/settings';
import { TUTORIAL_STEPS, type TutorialContext } from './steps';

function ctx(overrides: Partial<TutorialContext> = {}): TutorialContext {
  return {
    game: makeState(),
    sheet: INITIAL_SHEET,
    elapsedMs: 0,
    interacted: false,
    ...overrides,
  };
}

const step = (id: string) => {
  const found = TUTORIAL_STEPS.find((s) => s.id === id);
  if (!found) throw new Error(`no step ${id}`);
  return found;
};

const sheet = (height: SheetState['height'], section: SheetState['section']): SheetState => ({
  height,
  section,
});

/** Generadores que pide la primera mejora para desbloquearse (5 × escala). */
const UNLOCK_COUNT = 5 * GENERATOR_SCALE;

function withFluctuations(count: number, energy: number): GameState {
  let game = makeState({ resources: { energy: 1e9 } });
  for (let i = 0; i < count; i++) game = buyGenerator(game, 'fluctuation');
  return {
    ...game,
    resources: { ...game.resources, energy: makeState({ resources: { energy } }).resources.energy },
  };
}

describe('TUTORIAL_STEPS', () => {
  it('matches the step count settings validates against', () => {
    expect(TUTORIAL_STEPS).toHaveLength(MAX_TUTORIAL_STEP);
  });

  it('has a text key in both languages for every step, plus done and skip', () => {
    const lookup = (dict: unknown, key: string) =>
      key
        .split('.')
        .reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], dict);
    for (const { textKey } of TUTORIAL_STEPS) {
      expect(typeof lookup(es, textKey)).toBe('string');
      expect(typeof lookup(en, textKey)).toBe('string');
    }
    for (const key of ['tutorial.done', 'tutorial.skip']) {
      expect(typeof lookup(es, key)).toBe('string');
      expect(typeof lookup(en, key)).toBe('string');
    }
  });

  it('tap: completes at the cost of the first fluctuation', () => {
    const cost = generatorCost(makeState(), 'fluctuation').toNumber();
    const withEnergy = (energy: number) => ctx({ game: makeState({ resources: { energy } }) });
    expect(step('tap').isComplete(withEnergy(cost - 1))).toBe(false);
    expect(step('tap').isComplete(withEnergy(cost))).toBe(true);
  });

  it('openGenerate: needs the generate section with the sheet open', () => {
    expect(step('openGenerate').isComplete(ctx({ sheet: sheet('low', 'generate') }))).toBe(false);
    expect(step('openGenerate').isComplete(ctx({ sheet: sheet('mid', 'upgrades') }))).toBe(false);
    expect(step('openGenerate').isComplete(ctx({ sheet: sheet('mid', 'generate') }))).toBe(true);
  });

  it('buyFluctuation: completes with one fluctuation', () => {
    expect(step('buyFluctuation').isComplete(ctx())).toBe(false);
    expect(step('buyFluctuation').isComplete(ctx({ game: withFluctuations(1, 0) }))).toBe(true);
  });

  it('producing: after 4 s or on any touch', () => {
    expect(step('producing').isComplete(ctx({ elapsedMs: 3999 }))).toBe(false);
    expect(step('producing').isComplete(ctx({ elapsedMs: 4000 }))).toBe(true);
    expect(step('producing').isComplete(ctx({ elapsedMs: 0, interacted: true }))).toBe(true);
  });

  it('openUpgrades: needs the upgrades section with the sheet open', () => {
    const open = step('openUpgrades');
    expect(open.isComplete(ctx({ sheet: sheet('low', 'upgrades') }))).toBe(false);
    expect(open.isComplete(ctx({ sheet: sheet('mid', 'generate') }))).toBe(false);
    expect(open.isComplete(ctx({ sheet: sheet('mid', 'upgrades') }))).toBe(true);
  });

  it('openUpgrades: the arrow shows only when the upgrade is affordable', () => {
    const arrow = step('openUpgrades').showArrow;
    expect(arrow).toBeDefined();
    expect(arrow?.(ctx())).toBe(false);
    expect(arrow?.(ctx({ game: withFluctuations(UNLOCK_COUNT, 0) }))).toBe(false);
    expect(arrow?.(ctx({ game: withFluctuations(UNLOCK_COUNT - 1, 1000) }))).toBe(false);
    expect(arrow?.(ctx({ game: withFluctuations(UNLOCK_COUNT, 1000) }))).toBe(true);
  });

  it('openUpgrades: the text carries the unlock count and the cost from the content', () => {
    expect(step('openUpgrades').textParams).toEqual({ owned: UNLOCK_COUNT, cost: 400 });
    expect(es.tutorial.openUpgrades).toContain('{{owned}}');
    expect(es.tutorial.openUpgrades).toContain('{{cost}}');
    expect(en.tutorial.openUpgrades).toContain('{{cost}}');
  });

  it('buyUpgrade: completes once the upgrade is bought', () => {
    const before = withFluctuations(UNLOCK_COUNT, 1000);
    expect(step('buyUpgrade').isComplete(ctx({ game: before }))).toBe(false);
    const after = buyUpgrade(before, 'strongerFluctuations');
    expect(after.upgrades).toContain('strongerFluctuations');
    expect(step('buyUpgrade').isComplete(ctx({ game: after }))).toBe(true);
  });
});
