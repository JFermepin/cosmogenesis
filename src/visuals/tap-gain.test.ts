import { D, TAP_RESOURCE, TIERED_UPGRADES, buyTier, tap, tapValue } from '@/engine';
import { makeState } from '@/engine/testing';
import { tapGain } from './tap-gain';

const HEATS = [0, 0.5, 1];

/** Estado con la Forja en `level`, armado con la compra real (sin números a mano). */
function forgedState(level: number) {
  // Singularidades de sobra para comprar todos los niveles, derivadas del contenido.
  const singularities = TIERED_UPGRADES.stellarForge.tiers.reduce(
    (sum, tier) => sum.add(tier.cost),
    D(0),
  );
  let state = makeState({ prestige: { singularities } });
  for (let i = 0; i < level; i++) state = buyTier(state, 'stellarForge');
  return state;
}

describe('tapGain', () => {
  const levels = [0, 1, TIERED_UPGRADES.stellarForge.tiers.length];

  it.each(levels.flatMap((level) => HEATS.map((heat) => [level, heat] as const)))(
    'matches the energy the engine pays (forge level %i, heat %f)',
    (level, heat) => {
      const state = forgedState(level);
      expect(state.prestige.tieredLevels.stellarForge).toBe(level);
      const paid = tap(state, heat).resources[TAP_RESOURCE].sub(state.resources[TAP_RESOURCE]);
      expect(tapGain(state, heat).eq(paid)).toBe(true);
    },
  );

  it('with heat 0 it is the base tap value', () => {
    const state = forgedState(1);
    expect(tapGain(state, 0).eq(tapValue(state))).toBe(true);
  });
});
