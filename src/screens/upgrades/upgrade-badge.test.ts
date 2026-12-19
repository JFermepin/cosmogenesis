import { D, UPGRADES, UPGRADE_IDS, createInitialState, type GameState } from '@/engine';
import { anyUpgradeAffordable } from './upgrade-badge';

const id = UPGRADE_IDS.find((u) => UPGRADES[u].era === 'quantum')!;
const { resource, amount } = UPGRADES[id].cost;

function state(patch: { unlocked?: boolean; funds?: boolean; owned?: boolean }): GameState {
  const base = createInitialState();
  return {
    ...base,
    unlocked: {
      ...base.unlocked,
      eras: ['quantum', 'solar'],
      upgrades: patch.unlocked ? [id] : [],
    },
    upgrades: patch.owned ? [id] : [],
    resources: { ...base.resources, [resource]: D(patch.funds ? amount : 0) },
  };
}

describe('anyUpgradeAffordable', () => {
  it('is false with nothing unlocked or nothing affordable', () => {
    expect(anyUpgradeAffordable(state({ funds: true }))).toBe(false);
    expect(anyUpgradeAffordable(state({ unlocked: true }))).toBe(false);
  });

  it('counts every era', () => {
    // La era elegida (solar) no es la de la mejora (quantum).
    expect(anyUpgradeAffordable(state({ unlocked: true, funds: true }))).toBe(true);
  });

  it('ignores owned upgrades', () => {
    expect(anyUpgradeAffordable(state({ unlocked: true, funds: true, owned: true }))).toBe(false);
  });
});
