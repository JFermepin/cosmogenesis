import fixtureV1 from './__fixtures__/save-v1.json';
import fixtureV2 from './__fixtures__/save-v2.json';
import fixtureV3 from './__fixtures__/save-v3.json';
import { CURRENT_SAVE_VERSION, migrate } from './migrations';
import { isLegacyProgress, shouldAutoComplete } from '@/tutorial/progress';
import { decodeSave, encodeSave, type LoadedSave } from './serialize';
import { ERA_IDS } from '@/engine';

/** Un contador por era, todos en cero. */
const NO_ERA = Object.fromEntries(ERA_IDS.map((id) => [id, 0]));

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

/**
 * Campos de los frentes 2 y 5: un guardado anterior no los trae y se completan con
 * su valor por defecto.
 */
function stripIdentityFields(envelope: Record<string, any>): void {
  const { stats } = envelope.state;
  expect(stats.echoes).toEqual([]);
  delete stats.echoes;
  for (const key of ['phenomenonTraces', 'surgeEndsAt']) {
    expect(stats[key]).toEqual(NO_ERA);
    delete stats[key];
  }
  const { merges, orbit, orbitMovedAt, pressureSeconds, copySeconds } = stats;
  expect({ merges, orbit, orbitMovedAt, pressureSeconds, copySeconds }).toEqual({
    merges: 0,
    orbit: 'inner',
    orbitMovedAt: null,
    pressureSeconds: 0,
    copySeconds: 0,
  });
  for (const key of ['merges', 'orbit', 'orbitMovedAt', 'pressureSeconds', 'copySeconds']) {
    delete stats[key];
  }
  expect(envelope.state.prestige.furthestEra).toBe(0);
  delete envelope.state.prestige.furthestEra;
  for (const p of stats.phenomena ?? []) {
    expect(p.echo).toBe(false);
    delete p.echo;
  }
}

/** Campos que la v3 agrega a un guardado v1 o v2 (con el Big Bang hecho); no estaban en el fixture. */
function stripV3Fields(envelope: Record<string, any>): void {
  stripIdentityFields(envelope);
  expect(envelope.state.upgrades).toContain('redHot');
  envelope.state.upgrades = envelope.state.upgrades.filter((id: string) => id !== 'redHot');
  expect(envelope.state.stats.phenomena).toEqual([]);
  delete envelope.state.stats.phenomena;
  expect(envelope.state.stats.nextPhenomenonAt).toBeNull();
  delete envelope.state.stats.nextPhenomenonAt;
  expect(envelope.state.stats.phenomenaSeen).toBe(0);
  delete envelope.state.stats.phenomenaSeen;
  expect(envelope.state.prestige.phenomenaCaught).toEqual(NO_ERA);
  delete envelope.state.prestige.phenomenaCaught;
  expect(envelope.state.prestige.autobuyOff).toEqual([]);
  delete envelope.state.prestige.autobuyOff;
  expect(envelope.state.prestige.tieredLevels.phenomenonFrequency).toBe(0);
  delete envelope.state.prestige.tieredLevels.phenomenonFrequency;
}

/**
 * El contenido creció después del fixture: los ids nuevos se completan en cero. Los saca de los
 * registros por id después de comprobarlo, para comparar el resto campo por campo.
 */
function dropNewIds(reEncoded: Record<string, any>, fixture: Record<string, any>): void {
  const records = (e: Record<string, any>) => [
    e.state.resources,
    e.state.generators,
    e.state.prestige.phenomenaCaught,
  ];
  records(fixture).forEach((old, i) => {
    const now = records(reEncoded)[i];
    if (old === undefined) return;
    for (const id of Object.keys(now).filter((key) => !(key in old))) {
      expect({ id, value: Number(now[id]) }).toEqual({ id, value: 0 });
      delete now[id];
    }
  });
}

/** Carga un fixture con el código actual y lo vuelve a codificar (JSON plano). */
function roundTrip(fixture: unknown): { loaded: LoadedSave; reEncoded: Record<string, any> } {
  const loaded = decodeSave(migrate(JSON.parse(JSON.stringify(fixture))))!;
  expect(loaded).not.toBeNull();
  const reEncoded = JSON.parse(
    JSON.stringify(encodeSave(loaded, { sequence: loaded.sequence, savedAt: loaded.savedAt })),
  );
  return { loaded, reEncoded };
}

/**
 * `updateProgress` puede sumar desbloqueos al cargar (p. ej. los pasos 1 de la escalera): es lo
 * único que se tolera, y solo agregando. Saca `unlocked` de los dos después de verificarlo.
 */
function dropUnlocked(reEncoded: Record<string, any>, fixture: Record<string, any>): void {
  const { upgrades: fixtureUpgrades, ...fixtureUnlocked } = fixture.state.unlocked;
  const { upgrades: loadedUpgrades, ...loadedUnlocked } = reEncoded.state.unlocked;
  expect(loadedUpgrades).toEqual(expect.arrayContaining(fixtureUpgrades));
  expect(loadedUnlocked).toEqual(fixtureUnlocked);
  delete fixture.state.unlocked;
  delete reEncoded.state.unlocked;
}

describe('save v1 fixture', () => {
  it('still loads with the current code', () => {
    const { loaded } = roundTrip(fixtureV1);
    expect(loaded.sequence).toBe(7);
    expect(loaded.state.resources.energy.eq(1234.5)).toBe(true);
    expect(loaded.state.generators.fluctuation.eq(25)).toBe(true);
    expect(loaded.state.prestige.crunches).toBe(2);
    expect(loaded.state.prestige.singularities.eq(3)).toBe(true);
    expect(loaded.state.prestige.constants.pending.fineStructure).toBe(-1);
    expect(loaded.state.prestige.permanentUpgrades).toEqual(['quantumFoam', 'eternalInflation']);
    expect(loaded.state.unlocked.eras).toContain('nucleosynthesis');
  });

  it('migrates v1 to v3 with the Big Bang done and the red-hot burst kept', () => {
    const { loaded } = roundTrip(fixtureV1);
    expect(loaded.state.bigBangDone).toBe(true);
    expect(loaded.state.upgrades).toContain('redHot');
  });

  it('keeps every field of the fixture', () => {
    const fixture = JSON.parse(JSON.stringify(fixtureV1));
    const { reEncoded } = roundTrip(fixtureV1);
    dropUnlocked(reEncoded, fixture);
    dropNewIds(reEncoded, fixture);
    expect(reEncoded.saveVersion).toBe(CURRENT_SAVE_VERSION);
    reEncoded.saveVersion = 1;
    stripV3Fields(reEncoded);
    stripV2Fields(reEncoded);
    expect(reEncoded).toEqual(fixture);
  });
});

describe('save v2 fixture', () => {
  it('still loads with the current code', () => {
    const { loaded } = roundTrip(fixtureV2);
    expect(loaded.state.bigBangDone).toBe(true);
    expect(loaded.state.unlocked.eras).toEqual(['quantum', 'nucleosynthesis', 'stellar']);
    expect(loaded.state.prestige.tieredLevels.stellarForge).toBe(2);
    expect(loaded.state.prestige.discoveredArchetypes).toEqual(['fiery']);
    expect(loaded.state.prestige.activeArchetype).toBe('fiery');
    expect(loaded.state.stats.lastBurstAt).not.toBeNull();
  });

  it('migrates v2 to v3 keeping the red-hot burst', () => {
    const { loaded } = roundTrip(fixtureV2);
    expect(loaded.state.upgrades).toEqual(['strongerFluctuations', 'redHot']);
    expect(loaded.state.unlocked.upgrades).toContain('redHot');
  });

  it('keeps every field of the fixture', () => {
    const fixture = JSON.parse(JSON.stringify(fixtureV2));
    const { reEncoded } = roundTrip(fixtureV2);
    dropUnlocked(reEncoded, fixture);
    dropNewIds(reEncoded, fixture);
    expect(reEncoded.saveVersion).toBe(CURRENT_SAVE_VERSION);
    reEncoded.saveVersion = 2;
    stripV3Fields(reEncoded);
    expect(reEncoded).toEqual(fixture);
  });
});

describe('v2 to v3 migration', () => {
  it('gives redHot when bigBangDone is missing, as decodeSave takes it for done', () => {
    const raw = JSON.parse(JSON.stringify(fixtureV2));
    delete raw.state.bigBangDone;
    const migrated = migrate(raw) as Record<string, any>;
    expect(migrated.state.upgrades).toContain('redHot');
    expect(migrated.state.unlocked.upgrades).toContain('redHot');
  });

  it('does not give redHot to a save still in the prologue', () => {
    const raw = JSON.parse(JSON.stringify(fixtureV2));
    raw.state.bigBangDone = false;
    const migrated = migrate(raw) as Record<string, any>;
    expect(migrated.state.upgrades).not.toContain('redHot');
  });

  it('does not duplicate redHot', () => {
    const raw = JSON.parse(JSON.stringify(fixtureV2));
    raw.state.upgrades = ['redHot'];
    const migrated = migrate(raw) as Record<string, any>;
    expect(migrated.state.upgrades).toEqual(['redHot']);
  });
});

describe('save v3 fixture', () => {
  it('loads the phenomena, the counters and the autobuy preference', () => {
    const { loaded } = roundTrip(fixtureV3);
    expect(loaded.state.stats.phenomena).toEqual([
      { era: 'stellar', appearedAt: 3590, n: 6, slot: 2, echo: false },
      { era: 'stellar', appearedAt: 3595, n: 7, slot: 0, echo: false },
    ]);
    expect(loaded.state.stats.nextPhenomenonAt).toBe(3640);
    expect(loaded.state.stats.phenomenaSeen).toBe(7);
    expect(loaded.state.prestige.phenomenaCaught).toEqual({
      quantum: 12,
      nucleosynthesis: 5,
      stellar: 2,
      galactic: 0,
      solar: 0,
      planet: 0,
      livingEarth: 0,
    });
    expect(loaded.state.prestige.autobuyOff).toEqual(['quantum']);
    expect(loaded.state.prestige.tieredLevels).toEqual({ stellarForge: 2, phenomenonFrequency: 1 });
  });

  it('re-encodes to the same JSON', () => {
    const fixture = JSON.parse(JSON.stringify(fixtureV3));
    const { reEncoded } = roundTrip(fixtureV3);
    dropUnlocked(reEncoded, fixture);
    dropNewIds(reEncoded, fixture);
    stripIdentityFields(reEncoded);
    expect(reEncoded).toEqual(fixture);
  });
});

describe('v2 save in the middle of the tutorial', () => {
  /** Big Bang hecho, nada comprado: la migración le da `redHot` gratis. */
  function midTutorial() {
    const raw = JSON.parse(JSON.stringify(fixtureV2));
    raw.state.upgrades = [];
    raw.state.unlocked.upgrades = [];
    raw.state.generators = Object.fromEntries(
      Object.keys(raw.state.generators).map((k) => [k, '0']),
    );
    raw.state.prestige.crunches = 0;
    return decodeSave(migrate(raw))!;
  }

  it('gets redHot on migration but the tutorial keeps going', () => {
    const { state } = midTutorial();
    expect(state.upgrades).toEqual(['redHot']);
    expect(shouldAutoComplete(state)).toBe(false);
    expect(isLegacyProgress(0, state)).toBe(false);
  });
});
