import { ERA_IDS, FINAL_PROJECT, isStateValid } from '@/engine';
import { eraHistory, universeList } from './model';
import { sampleGame } from './sample-game';

describe('sampleGame', () => {
  const game = sampleGame();

  it('is a valid game with every era open and the first cell still to buy', () => {
    expect(isStateValid(game)).toBe(true);
    expect(game.bigBangDone).toBe(true);
    expect(game.unlocked.eras).toEqual([...ERA_IDS]);
    expect(game.projects).not.toContain(FINAL_PROJECT);
  });

  it('has eight recorded universes, with and without archetype, from different eras', () => {
    const { closed, unrecorded } = universeList(game);
    expect(closed).toHaveLength(8);
    expect(unrecorded).toBe(0);
    expect(closed.some((u) => u.archetype === null)).toBe(true);
    expect(closed.some((u) => u.archetype !== null)).toBe(true);
    expect(new Set(closed.map((u) => u.era)).size).toBeGreaterThan(3);
  });

  it.each(ERA_IDS)('has something to show in %s', (era) => {
    const history = eraHistory(game, era);
    expect(history.generators.gt(0)).toBe(true);
    expect(history.upgrades.got).toBeGreaterThan(0);
    expect(history.caught).toBeGreaterThan(0);
    expect(history.journal.got).toBeGreaterThan(0);
  });
});
