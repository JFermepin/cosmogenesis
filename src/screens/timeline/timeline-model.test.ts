import { D, ERAS, ERA_IDS, createInitialState, type EraId, type GameState } from '@/engine';
import { gateUpgrades, makeState } from '@/engine/testing';
import { eraDiscovered, nextEraGoal, timelinePages } from './timeline-model';

function withEras(eras: EraId[], patch: Partial<GameState> = {}): GameState {
  const base = createInitialState();
  return { ...base, bigBangDone: true, unlocked: { ...base.unlocked, eras }, ...patch };
}

const upTo = (era: EraId) => ERA_IDS.slice(0, ERA_IDS.indexOf(era) + 1);

describe('eraDiscovered', () => {
  it('is true for unlocked eras and false otherwise', () => {
    const game = withEras(upTo('solar'));
    expect(eraDiscovered(game, 'solar')).toBe(true);
    expect(eraDiscovered(game, 'galactic')).toBe(true);
    expect(eraDiscovered(game, 'livingEarth')).toBe(false);
  });

  it('uses furthestEra', () => {
    const base = withEras(['quantum']);
    const game = { ...base, prestige: { ...base.prestige, furthestEra: ERAS.galactic.order } };
    expect(eraDiscovered(game, 'galactic')).toBe(true);
    expect(eraDiscovered(game, 'solar')).toBe(false);
  });
});

describe('timelinePages', () => {
  it('has bigBang then every era in order', () => {
    const pages = timelinePages(withEras(['quantum']));
    expect(pages).toHaveLength(ERA_IDS.length + 1);
    expect(pages[0].key).toBe('bigBang');
    expect(pages.map((p) => p.key).slice(1)).toEqual([...ERA_IDS]);
  });

  it('marks past, current and future', () => {
    const pages = timelinePages(withEras(upTo('solar')));
    const by = Object.fromEntries(pages.map((p) => [p.key, p]));
    expect(by.bigBang).toMatchObject({ state: 'past', discovered: true });
    expect(by.quantum.state).toBe('past');
    expect(by.solar).toMatchObject({ state: 'current', discovered: true });
    const after = ERA_IDS[ERA_IDS.indexOf('solar') + 1];
    expect(by[after]).toMatchObject({ state: 'future', discovered: false });
  });
});

describe('nextEraGoal', () => {
  it('returns cost resource, current amount and target', () => {
    const game = withEras(upTo('solar'));
    const next = ERA_IDS[ERA_IDS.indexOf('solar') + 1];
    const cost = ERAS[next].cost!;
    const withRes = { ...game, resources: { ...game.resources, [cost.resource]: D(7) } };
    const goal = nextEraGoal(withRes)!;
    expect(goal.era).toBe(next);
    expect(goal.resource).toBe(cost.resource);
    expect(goal.current.toNumber()).toBe(7);
    expect(goal.target.toNumber()).toBe(cost.amount);
  });

  it('reports the blocking permanent', () => {
    const era = ERA_IDS.find((id) => ERAS[id].unlock?.type === 'permanentOwned')!;
    const goal = nextEraGoal(withEras(ERA_IDS.slice(0, ERA_IDS.indexOf(era))))!;
    const unlock = ERAS[era].unlock;
    if (unlock?.type !== 'permanentOwned') throw new Error('expected a permanentOwned unlock');
    expect(goal.era).toBe(era);
    expect(goal.lockedBy).toBe(unlock.upgrade);
  });

  it('has lockedBy null for an era without a blocking permanent', () => {
    const era = ERA_IDS.find((id, i) => i > 0 && ERAS[id].unlock === undefined)!;
    const goal = nextEraGoal(withEras(ERA_IDS.slice(0, ERA_IDS.indexOf(era))))!;
    expect(goal.lockedBy).toBeNull();
  });

  it('lists the mandatory upgrades still missing, and none once they are owned', () => {
    const upgrades = gateUpgrades('stellar').filter((id) => id !== 'starburst');
    expect(nextEraGoal(makeState({ era: 'stellar', upgrades }))!.missing).toEqual(['starburst']);
    expect(
      nextEraGoal(makeState({ era: 'stellar', upgrades: gateUpgrades('stellar') }))!.missing,
    ).toEqual([]);
  });

  it('in the last era is null', () => {
    expect(nextEraGoal(withEras([...ERA_IDS]))).toBeNull();
  });
});
