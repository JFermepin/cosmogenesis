import { createInitialState, type GameState } from '@/engine';
import { constantsUnlocked } from './sheet-locks';

const base = createInitialState();
const withEras = (eras: GameState['unlocked']['eras']): GameState => ({
  ...base,
  unlocked: { ...base.unlocked, eras },
});

describe('constantsUnlocked', () => {
  it('before and after the stellar era', () => {
    expect(constantsUnlocked(withEras(['quantum']))).toBe(false);
    expect(constantsUnlocked(withEras(['quantum', 'stellar']))).toBe(true);
  });

  it('after a crunch', () => {
    const game = { ...withEras(['quantum']), prestige: { ...base.prestige, crunches: 1 } };
    expect(constantsUnlocked(game)).toBe(true);
  });
});
