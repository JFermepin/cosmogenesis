/** Campos del frente 2 en el guardado: ida y vuelta, partidas viejas y datos corruptos. */
import { PHENOMENON_ECHO, UPGRADES, isStateValid, type GameState } from '@/engine';
import { makeState } from '@/engine/testing';
import { decodeSave, encodeSave } from './serialize';

const NOW = 50;
const base = makeState();
const busy: GameState = {
  ...base,
  stats: {
    ...base.stats,
    playTimeSeconds: NOW,
    phenomenaSeen: 2,
    phenomena: [{ era: 'quantum', appearedAt: 45, n: 2, slot: 0, echo: true }],
    echoes: [{ era: 'quantum', at: NOW + 1, slot: 3 }],
    phenomenonTraces: { ...base.stats.phenomenonTraces, nucleosynthesis: 12 },
    surgeEndsAt: { ...base.stats.surgeEndsAt, stellar: NOW + 14 },
  },
};

/** El guardado de `busy` con `stats` retocado, pasado por JSON como en el storage real. */
function load(edit: (stats: Record<string, any>) => void = () => {}) {
  const env = JSON.parse(
    JSON.stringify(encodeSave({ state: busy, pendingEvents: [] }, { sequence: 1, savedAt: 1 })),
  );
  edit(env.state.stats);
  const loaded = decodeSave(env);
  expect(loaded).not.toBeNull();
  expect(isStateValid(loaded!.state)).toBe(true);
  return loaded!.state.stats;
}

it('round-trips echoes, traces and surges', () => {
  const stats = load();
  expect(stats.phenomena).toEqual(busy.stats.phenomena);
  expect(stats.echoes).toEqual(busy.stats.echoes);
  expect(stats.phenomenonTraces).toEqual(busy.stats.phenomenonTraces);
  expect(stats.surgeEndsAt).toEqual(busy.stats.surgeEndsAt);
});

it('a v3 save without the fields loads with the defaults', () => {
  const stats = load((raw) => {
    delete raw.echoes;
    delete raw.phenomenonTraces;
    delete raw.surgeEndsAt;
    delete raw.phenomena[0].echo;
  });
  expect(stats.phenomena).toEqual([{ ...busy.stats.phenomena[0], echo: false }]);
  expect(stats.echoes).toEqual([]);
  expect(stats.phenomenonTraces).toEqual(base.stats.phenomenonTraces);
  expect(stats.surgeEndsAt).toEqual(base.stats.surgeEndsAt);
});

it.each([null, 7, 'x', {}, [null, 3]])('%p instead of the echoes loads none', (bad) => {
  expect(load((raw) => (raw.echoes = bad)).echoes).toEqual([]);
});

it('drops each echo that makes no sense and keeps the good one', () => {
  const good = { era: 'quantum', at: NOW, slot: 1 };
  const { echoes } = load((raw) => {
    raw.echoes = [
      { ...good, era: 'nope' },
      { ...good, at: NOW + PHENOMENON_ECHO.delaySeconds + 1 },
      { ...good, at: -1 },
      { ...good, at: 'soon' },
      { ...good, slot: 0 }, // el del visible
      { ...good, slot: 9 },
      good,
      good,
    ];
  });
  expect(echoes).toEqual([good]);
});

it('repairs invalid traces and surges without touching the rest', () => {
  const lithium = UPGRADES.primordialLithium.effect;
  const starburst = UPGRADES.starburst.effect;
  if (lithium.type !== 'phenomenonTrace' || starburst.type !== 'phenomenonSurge') throw new Error();
  for (const bad of [-1, 2.5, 'x', null]) {
    expect(load((raw) => (raw.phenomenonTraces.nucleosynthesis = bad)).phenomenonTraces).toEqual(
      base.stats.phenomenonTraces,
    );
  }
  expect(
    load((raw) => (raw.phenomenonTraces.nucleosynthesis = 999)).phenomenonTraces.nucleosynthesis,
  ).toBe(lithium.maxCatches);
  for (const bad of [-1, 'x', null, NOW + starburst.seconds + 1]) {
    expect(load((raw) => (raw.surgeEndsAt.stellar = bad)).surgeEndsAt.stellar).toBe(0);
  }
});
