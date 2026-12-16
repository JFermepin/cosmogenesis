import {
  D,
  UPGRADES,
  synergyMultiplier,
  traceMultiplier,
  type Decimal,
  type GameState,
} from '@/engine';
import { makeState } from '@/engine/testing';
import i18n, { setLanguage } from '@/i18n';
import { formatNumber } from '@/utils/format-number';
import { activeSurge, upgradeNow } from './upgrade-now';

const format = (value: Decimal) => formatNumber(value, ',');
const now = (state: GameState, id: Parameters<typeof upgradeNow>[1]) =>
  upgradeNow(state, id, i18n.t, format);

/** Un brote estelar al que le quedan `left` segundos. */
function surging(left: number): GameState {
  const base = makeState({ era: 'stellar', upgrades: ['starburst'] });
  const playTimeSeconds = 100;
  const surgeEndsAt = { ...base.stats.surgeEndsAt, stellar: playTimeSeconds + left };
  return { ...base, stats: { ...base.stats, playTimeSeconds, surgeEndsAt } };
}

beforeAll(() => setLanguage('es'));

describe('upgradeNow', () => {
  it('shows what a synergy multiplies right now', () => {
    const effect = UPGRADES.materialization.effect;
    if (effect.type !== 'generatorSynergy') throw new Error('content changed');
    const state = makeState({
      upgrades: ['materialization'],
      generators: { [effect.source]: 54 },
    });
    expect(now(state, 'materialization')).toBe(
      `ahora ×${format(synergyMultiplier(state, effect))}`,
    );
  });

  it('shows the traces, their cap and the percentage they add', () => {
    const effect = UPGRADES.primordialLithium.effect;
    if (effect.type !== 'phenomenonTrace') throw new Error('content changed');
    const base = makeState({ era: 'nucleosynthesis', upgrades: ['primordialLithium'] });
    const phenomenonTraces = { ...base.stats.phenomenonTraces, [effect.era]: 12 };
    const state = { ...base, stats: { ...base.stats, phenomenonTraces } };
    const percent = format(traceMultiplier(state, effect).sub(1).mul(100));
    expect(now(state, 'primordialLithium')).toBe(`12/${effect.maxCatches} · +${percent} %`);
  });

  it('shows the surge only while it runs, with whole seconds left', () => {
    const effect = UPGRADES.starburst.effect;
    if (effect.type !== 'phenomenonSurge') throw new Error('content changed');
    expect(now(surging(13.2), 'starburst')).toBe(`×${effect.factor} · 14 s`);
    expect(now(surging(0), 'starburst')).toBe('');
  });

  it('says nothing for an effect that never changes', () => {
    expect(now(makeState(), 'cosmicInflation')).toBe('');
    expect(now(makeState(), 'foamCascade')).toBe('');
    expect(now(makeState(), 'strongerFluctuations')).toBe('');
  });
});

describe('activeSurge', () => {
  it('is the running one, or nothing', () => {
    const effect = UPGRADES.starburst.effect;
    if (effect.type !== 'phenomenonSurge') throw new Error('content changed');
    expect(activeSurge(surging(13.2))).toEqual({
      id: 'starburst',
      factor: effect.factor,
      seconds: 14,
    });
    expect(activeSurge(surging(0))).toBeNull();
    expect(activeSurge({ ...surging(5), upgrades: [] })).toBeNull();
    expect(D(effect.factor).gt(1)).toBe(true);
  });
});
