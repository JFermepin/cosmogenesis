import {
  bigCrunch,
  D,
  ERA_IDS,
  FINAL_PROJECT,
  GENERATORS_BY_ERA,
  MILESTONE_IDS,
  MILESTONES,
  PROJECTS,
  UPGRADES_BY_ERA,
  type EraId,
  type GameState,
  type UniverseRecord,
} from '@/engine';
import { gateUpgrades, makeState } from '@/engine/testing';
import { eraHistory, universeList } from './model';

const LAST = ERA_IDS[ERA_IDS.length - 1];
const journalOf = (era: EraId) => MILESTONE_IDS.filter((id) => MILESTONES[id].era === era);

const record = (number: number): UniverseRecord => ({
  number,
  archetype: null,
  era: 'quantum',
  seconds: number * 10,
  singularities: D(number),
});

describe('eraHistory', () => {
  it('adds up only the generators of that era', () => {
    const [first, second] = GENERATORS_BY_ERA.quantum;
    const other = GENERATORS_BY_ERA.stellar[0];
    const game = makeState({ era: 'stellar', generators: { [first]: 3, [second]: 4, [other]: 9 } });
    expect(eraHistory(game, 'quantum').generators.eq(7)).toBe(true);
    expect(eraHistory(game, 'stellar').generators.eq(9)).toBe(true);
  });

  it('counts only the upgrades and journal entries of that era', () => {
    const mine = UPGRADES_BY_ERA.quantum[0];
    const other = UPGRADES_BY_ERA.stellar[0];
    const base = makeState({ era: 'stellar', upgrades: [mine, other] });
    const game: GameState = {
      ...base,
      milestones: [journalOf('quantum')[0], journalOf('stellar')[0]],
    };
    const quantum = eraHistory(game, 'quantum');
    expect(quantum.upgrades).toEqual({ got: 1, total: UPGRADES_BY_ERA.quantum.length });
    expect(quantum.journal).toEqual({ got: 1, total: journalOf('quantum').length });
  });

  it('has a goal only in the current era', () => {
    const game = makeState({ era: 'nucleosynthesis' });
    expect(eraHistory(game, 'quantum').goal).toBeNull();
    expect(eraHistory(game, 'stellar').goal).toBeNull();
    expect(eraHistory(game, 'nucleosynthesis').goal).not.toBeNull();
  });

  it('asks for the missing gate upgrades before the cost', () => {
    const goal = eraHistory(makeState({ era: 'quantum' }), 'quantum').goal;
    expect(goal).toEqual({ kind: 'missing', upgrades: gateUpgrades('quantum') });
  });

  it('shows the cost of the next era with the gate upgrades bought', () => {
    const game = makeState({ era: 'quantum', upgrades: gateUpgrades('quantum') });
    expect(eraHistory(game, 'quantum').goal).toMatchObject({ kind: 'cost', to: 'era' });
  });

  it('puts the missing permanent upgrade before the missing gate upgrades', () => {
    // La Solar pide la permanente; desde la Galáctica, sin mejoras compradas.
    const goal = eraHistory(makeState({ era: 'galactic' }), 'galactic').goal;
    expect(goal).toEqual({ kind: 'locked', upgrade: 'protoplanetaryDisk' });
  });

  it('aims at the final project in the last era, and at nothing once bought', () => {
    const { cost } = PROJECTS[FINAL_PROJECT];
    const open = makeState({ era: LAST, resources: { [cost.resource]: 5 } });
    const goal = eraHistory(open, LAST).goal;
    expect(goal).toMatchObject({ kind: 'cost', to: 'final', resource: cost.resource });
    if (goal?.kind !== 'cost') throw new Error('expected a cost');
    expect(goal.current.eq(5)).toBe(true);
    expect(goal.target.eq(cost.amount)).toBe(true);
    const done = makeState({ era: LAST, projects: [FINAL_PROJECT] });
    expect(eraHistory(done, LAST).goal).toBeNull();
  });

  it('keeps the catches and the journal of an era not yet reopened after a crunch', () => {
    const before = makeState({
      era: 'stellar',
      starsProduced: 10_000,
      generators: { dwarfGalaxy: 1 },
      prestige: { phenomenaCaught: { stellar: 3 } },
    });
    const after = bigCrunch(before);
    const stellar = eraHistory(after, 'stellar');
    expect(eraHistory(before, 'stellar').opened).toBe(true);
    expect(stellar.opened).toBe(false);
    expect(stellar.goal).toBeNull();
    expect(stellar.caught).toBe(3);
    expect(stellar.journal).toEqual(eraHistory(before, 'stellar').journal);
    expect(stellar.journal.got).toBeGreaterThan(0);
  });
});

describe('universeList', () => {
  it('describes the universe in progress', () => {
    const base = makeState({
      era: 'stellar',
      prestige: { crunches: 2, activeArchetype: 'fiery' },
    });
    const game = { ...base, stats: { ...base.stats, playTimeSeconds: 77 } };
    expect(universeList(game).current).toEqual({
      number: 3,
      archetype: 'fiery',
      era: 'stellar',
      seconds: 77,
    });
  });

  it('lists the closed universes from newest to oldest and counts the unrecorded', () => {
    const history = [record(7), record(8)];
    const game = makeState({ prestige: { crunches: 8, history } });
    const list = universeList(game);
    expect(list.closed.map((u) => u.number)).toEqual([8, 7]);
    expect(list.unrecorded).toBe(6);
    expect(game.prestige.history.map((u) => u.number)).toEqual([7, 8]);
  });

  it('never counts a negative number of unrecorded universes', () => {
    const game = makeState({ prestige: { crunches: 0, history: [record(1)] } });
    expect(universeList(game).unrecorded).toBe(0);
  });
});
