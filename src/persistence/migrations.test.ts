import fixtureV1 from './__fixtures__/save-v1.json';
import { CURRENT_SAVE_VERSION, migrate } from './migrations';
import { decodeSave } from './serialize';

describe('migrate', () => {
  it('passes a current save through unchanged', () => {
    const raw = { saveVersion: CURRENT_SAVE_VERSION, x: 1 };
    expect(migrate(raw)).toBe(raw);
  });

  it.each([
    null,
    'x',
    [],
    {},
    { saveVersion: 0 },
    { saveVersion: 1.5 },
    { saveVersion: '1' },
    { saveVersion: CURRENT_SAVE_VERSION + 1 },
  ])('rejects %p', (raw) => {
    expect(migrate(raw)).toBeNull();
  });

  it('applies migrations in sequence up to the current version', () => {
    const migrations = {
      1: (e: Record<string, unknown>) => ({ ...e, a: true }),
      2: (e: Record<string, unknown>) => ({ ...e, b: e.a === true }),
    };
    expect(migrate({ saveVersion: 1 }, migrations, 3)).toEqual({
      saveVersion: 3,
      a: true,
      b: true,
    });
  });

  it('rejects a save when a migration is missing or throws', () => {
    expect(migrate({ saveVersion: 1 }, {}, 2)).toBeNull();
    const boom = {
      1: () => {
        throw new Error('boom');
      },
    };
    expect(migrate({ saveVersion: 1 }, boom, 2)).toBeNull();
  });
});

describe('save v1 fixture', () => {
  it('still loads with the current code', () => {
    const migrated = migrate(JSON.parse(JSON.stringify(fixtureV1)));
    const loaded = decodeSave(migrated)!;
    expect(loaded).not.toBeNull();
    expect(loaded.sequence).toBe(7);
    expect(loaded.state.resources.energy.eq(1234.5)).toBe(true);
    expect(loaded.state.generators.fluctuation.eq(25)).toBe(true);
    expect(loaded.state.prestige.crunches).toBe(2);
    expect(loaded.state.prestige.singularities.eq(3)).toBe(true);
    expect(loaded.state.prestige.constants.pending.fineStructure).toBe(-1);
    expect(loaded.state.prestige.permanentUpgrades).toEqual(['quantumFoam', 'eternalInflation']);
    expect(loaded.state.unlocked.eras).toContain('nucleosynthesis');
  });
});
