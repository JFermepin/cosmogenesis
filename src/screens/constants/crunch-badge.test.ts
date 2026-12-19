import {
  CONSTANT_IDS,
  D,
  PERMANENT_UPGRADES,
  PERMANENT_UPGRADE_IDS,
  createInitialState,
} from '@/engine';
import { makeState } from '@/engine/testing';
import { crunchUnlocksPurchase } from './crunch-badge';

const cheapestPermanent = Math.min(
  ...PERMANENT_UPGRADE_IDS.map((id) => D(PERMANENT_UPGRADES[id].cost).toNumber()),
);

describe('crunchUnlocksPurchase', () => {
  it('is off when no crunch is available', () => {
    expect(crunchUnlocksPurchase(createInitialState())).toBe(false);
  });

  it('is on when the gain pays for the first constant', () => {
    // 1 estrella producida da 1 Singularidad; la primera constante cuesta 1.
    expect(
      crunchUnlocksPurchase(makeState({ starsProduced: 1, generators: { dwarfGalaxy: 1 } })),
    ).toBe(true);
  });

  it('is off when savings plus gain reach nothing', () => {
    const state = makeState({
      starsProduced: 1,
      generators: { dwarfGalaxy: 1 },
      prestige: { singularities: D(0), unlockedConstants: [CONSTANT_IDS[0]] },
    });
    expect(crunchUnlocksPurchase(state)).toBe(false);
  });

  it('counts the savings', () => {
    const state = makeState({
      starsProduced: 1,
      generators: { dwarfGalaxy: 1 },
      prestige: {
        singularities: D(cheapestPermanent - 1),
        unlockedConstants: [CONSTANT_IDS[0]],
      },
    });
    expect(crunchUnlocksPurchase(state)).toBe(true);
  });

  it('falls back to crunch availability when everything is bought', () => {
    const state = makeState({
      starsProduced: 1,
      generators: { dwarfGalaxy: 1 },
      prestige: {
        unlockedConstants: [...CONSTANT_IDS],
        permanentUpgrades: [...PERMANENT_UPGRADE_IDS],
      },
    });
    expect(crunchUnlocksPurchase(state)).toBe(true);
  });
});
