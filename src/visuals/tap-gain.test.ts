import { D, TAP_BASE_BY_ERA, TIERED_UPGRADES, buyTier, tap, tapValue } from '@/engine';
import { makeState } from '@/engine/testing';
import { currentTapGain } from './tap-gain';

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

describe('currentTapGain', () => {
  const levels = [0, 1, TIERED_UPGRADES.stellarForge.tiers.length];

  it.each(levels.flatMap((level) => HEATS.map((heat) => [level, heat] as const)))(
    'matches what the engine pays in the current era (forge level %i, heat %f)',
    (level, heat) => {
      const state = forgedState(level);
      expect(state.prestige.tieredLevels.stellarForge).toBe(level);
      const gain = currentTapGain(state, heat);
      expect(gain?.resource).toBe('energy');
      const paid = tap(state, heat).resources.energy.sub(state.resources.energy);
      expect(gain?.amount.eq(paid)).toBe(true);
    },
  );

  it('shows the most advanced unlocked era, and the engine pays that resource too', () => {
    const state = makeState({ era: 'stellar', generators: { fluctuation: 100 } });
    const gain = currentTapGain(state, 0);
    expect(gain?.resource).toBe('gas');
    expect(tap(state).resources.gas.eq(state.resources.gas.add(gain?.amount ?? 0))).toBe(true);
  });

  it('has no gain before the Big Bang', () => {
    expect(currentTapGain(makeState({ bigBangDone: false }), 0)).toBeNull();
  });

  it('with heat 0 it is the base tap value', () => {
    const state = forgedState(1);
    expect(
      currentTapGain(state, 0)?.amount.eq(tapValue(state).mul(TAP_BASE_BY_ERA.quantum ?? 0)),
    ).toBe(true);
  });
});
