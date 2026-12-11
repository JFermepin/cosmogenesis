import { render, screen } from '@testing-library/react-native';
import { ARCHETYPES, constantLevels } from '@/engine';
import { makeState } from '@/engine/testing';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { resetGameStore } from '@/store/game-store';
import { ArchetypePreview } from './archetype-preview';

jest.setTimeout(30_000);

beforeAll(() => setLanguage('es'));

const all = ['gravity', 'fineStructure', 'darkEnergy'] as const;
/** Niveles que forman el Universo extremo, derivados de su condición en el contenido. */
const EXTREME = Object.fromEntries(
  all.map((id) => [id, ARCHETYPES.extreme.condition.allUnlockedAbsAtLeast]),
);

/** Constantes desbloqueadas con estos niveles pendientes (el arquetipo sale del engine). */
function withPending(levels: Parameters<typeof constantLevels>[0], extra = {}) {
  return makeState({
    prestige: {
      unlockedConstants: [...all],
      constants: { active: constantLevels(), pending: constantLevels(levels) },
      ...extra,
    },
  });
}

describe('ArchetypePreview', () => {
  it('names the archetype the pending constants form and tags it as new', async () => {
    // El universo actual (todo en 0) es otro arquetipo: el extremo todavía no se descubrió.
    resetGameStore(withPending(EXTREME));
    await render(<ArchetypePreview />);
    const name = es.archetype.extreme.name;
    expect(screen.getByText(es.archetype.preview.replace('{{name}}', name))).toBeTruthy();
    expect(screen.getByText(es.archetype.new)).toBeTruthy();
  });

  it('does not tag an archetype that was already discovered', async () => {
    resetGameStore(withPending(EXTREME, { discoveredArchetypes: ['extreme'] }));
    await render(<ArchetypePreview />);
    expect(screen.queryByText(es.archetype.new)).toBeNull();
  });

  it('says there is no archetype when the constants form none', async () => {
    resetGameStore(makeState());
    await render(<ArchetypePreview />);
    expect(
      screen.getByText(es.archetype.preview.replace('{{name}}', es.archetype.none)),
    ).toBeTruthy();
    expect(screen.getByText(es.archetype.currentNone)).toBeTruthy();
    expect(screen.queryByText(es.archetype.new)).toBeNull();
  });

  it('shows the current universe archetype, fixed until the next crunch', async () => {
    resetGameStore(makeState({ prestige: { activeArchetype: 'luminous' } }));
    await render(<ArchetypePreview />);
    expect(
      screen.getByText(es.archetype.current.replace('{{name}}', es.archetype.luminous.name)),
    ).toBeTruthy();
    expect(screen.getByText(es.archetype.currentHint)).toBeTruthy();
  });
});
