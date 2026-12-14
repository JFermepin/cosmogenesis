import fixtureV1 from './__fixtures__/save-v1.json';
import fixtureV2 from './__fixtures__/save-v2.json';
import { CURRENT_SAVE_VERSION, migrate } from './migrations';
import { decodeSave, encodeSave } from './serialize';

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
    { saveVersion: -1 },
    { saveVersion: NaN },
    { saveVersion: Infinity },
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

/** Campos que la v2 agrega a un guardado v1; no estaban en el fixture. */
function stripV2Fields(envelope: Record<string, any>): void {
  expect(envelope.saveVersion).toBe(CURRENT_SAVE_VERSION);
  envelope.saveVersion = 1;
  expect(envelope.state.bigBangDone).toBe(true);
  delete envelope.state.bigBangDone;
  expect(envelope.state.prestige.discoveredArchetypes).toEqual([]);
  delete envelope.state.prestige.discoveredArchetypes;
  expect(envelope.state.prestige.activeArchetype).toBeNull();
  delete envelope.state.prestige.activeArchetype;
  expect(envelope.state.prestige.tieredLevels).toEqual({ stellarForge: 0 });
  delete envelope.state.prestige.tieredLevels;
  expect(envelope.state.stats.lastBurstAt).toBeNull();
  delete envelope.state.stats.lastBurstAt;
}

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

  it('migrates v1 to v2 with the Big Bang already done', () => {
    const loaded = decodeSave(migrate(JSON.parse(JSON.stringify(fixtureV1))))!;
    expect(loaded.state.bigBangDone).toBe(true);
    expect(loaded.state.unlocked.eras).toContain('nucleosynthesis');
  });

  it('keeps every field of the fixture', () => {
    const fixture = JSON.parse(JSON.stringify(fixtureV1));
    const loaded = decodeSave(migrate(JSON.parse(JSON.stringify(fixtureV1))))!;
    const reEncoded = JSON.parse(
      JSON.stringify(encodeSave(loaded, { sequence: loaded.sequence, savedAt: loaded.savedAt })),
    );
    // updateProgress puede sumar desbloqueos; es lo único que se tolera, y solo agregando.
    const { upgrades: fixtureUpgrades, ...fixtureUnlocked } = fixture.state.unlocked;
    const { upgrades: loadedUpgrades, ...loadedUnlocked } = reEncoded.state.unlocked;
    expect(loadedUpgrades).toEqual(expect.arrayContaining(fixtureUpgrades));
    expect(loadedUnlocked).toEqual(fixtureUnlocked);
    delete fixture.state.unlocked;
    delete reEncoded.state.unlocked;
    stripV2Fields(reEncoded);
    expect(reEncoded).toEqual(fixture);
  });
});

describe('save v2 fixture', () => {
  it('still loads with the current code', () => {
    const loaded = decodeSave(migrate(JSON.parse(JSON.stringify(fixtureV2))))!;
    expect(loaded).not.toBeNull();
    expect(loaded.state.bigBangDone).toBe(true);
    expect(loaded.state.unlocked.eras).toEqual(['quantum', 'nucleosynthesis', 'stellar']);
    expect(loaded.state.prestige.tieredLevels.stellarForge).toBe(2);
    expect(loaded.state.prestige.discoveredArchetypes).toEqual(['fiery']);
    expect(loaded.state.prestige.activeArchetype).toBe('fiery');
    expect(loaded.state.stats.lastBurstAt).not.toBeNull();
  });

  it('re-encodes to the same JSON (new unlocks are only added)', () => {
    const loaded = decodeSave(migrate(JSON.parse(JSON.stringify(fixtureV2))))!;
    const reEncoded = JSON.parse(
      JSON.stringify(encodeSave(loaded, { sequence: loaded.sequence, savedAt: loaded.savedAt })),
    );
    const fixture = JSON.parse(JSON.stringify(fixtureV2));
    expect(reEncoded.state.unlocked.upgrades).toEqual(
      expect.arrayContaining(fixture.state.unlocked.upgrades),
    );
    delete reEncoded.state.unlocked.upgrades;
    delete fixture.state.unlocked.upgrades;
    expect(reEncoded).toEqual(fixture);
  });
});
