import fixtureV5 from './__fixtures__/save-v5.json';
import { UNIVERSE_HISTORY_LIMIT } from '@/engine';
import { migrate } from './migrations';
import { decodeSave } from './serialize';

const good = (number: number) => ({
  number,
  archetype: null,
  era: 'quantum',
  seconds: 10,
  singularities: '2',
});

/** El fixture v5 con el historial (y los crunches) que se pidan. */
function load(history: unknown, crunches = 6) {
  const raw: Record<string, any> = JSON.parse(JSON.stringify(fixtureV5));
  raw.state.prestige.crunches = crunches;
  raw.state.prestige.history = history;
  return decodeSave(migrate(raw));
}

describe('universe history in a save', () => {
  it.each([undefined, null, 3, 'x', {}])('loads %p as an empty history', (history) => {
    expect(load(history)!.state.prestige.history).toEqual([]);
  });

  it('keeps only the entries it understands, without touching the rest of the game', () => {
    const loaded = load([
      good(1),
      null,
      7,
      [],
      { ...good(2), era: 'nope' },
      { ...good(2), archetype: 'nope' },
      { ...good(2), singularities: 'abc' },
      { ...good(2), seconds: -1 },
      { ...good(2), number: 1.5 },
      { ...good(2), number: 0 },
      good(2),
      { ...good(2), seconds: 99 },
      good(7),
      good(3),
    ])!;
    const { history, ...prestige } = loaded.state.prestige;
    expect(history.map((u) => [u.number, u.seconds])).toEqual([
      [1, 10],
      [2, 10],
      [3, 10],
    ]);
    const clean = load([])!;
    const { history: _, ...cleanPrestige } = clean.state.prestige;
    expect(prestige).toEqual(cleanPrestige);
    expect({ ...loaded.state, prestige: null }).toEqual({ ...clean.state, prestige: null });
  });

  it('puts the entries back in order', () => {
    const { history } = load([good(3), good(1), good(2)])!.state.prestige;
    expect(history.map((u) => u.number)).toEqual([1, 2, 3]);
  });

  it('keeps the newest entries up to the limit', () => {
    const many = Array.from({ length: 250 }, (_, i) => good(i + 1));
    const { history } = load(many, 250)!.state.prestige;
    expect(history).toHaveLength(UNIVERSE_HISTORY_LIMIT);
    expect(history[0].number).toBe(250 - UNIVERSE_HISTORY_LIMIT + 1);
    expect(history[history.length - 1].number).toBe(250);
  });
});
