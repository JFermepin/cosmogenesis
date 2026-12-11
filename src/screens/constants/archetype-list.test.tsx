import { render, screen } from '@testing-library/react-native';
import { ARCHETYPE_IDS, ARCHETYPES, D } from '@/engine';
import { makeState } from '@/engine/testing';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { resetGameStore } from '@/store/game-store';
import { formatNumber } from '@/utils/format-number';
import { ArchetypeList } from './archetype-list';

jest.setTimeout(30_000);

beforeAll(() => setLanguage('es'));

describe('ArchetypeList', () => {
  it('hides every undiscovered archetype behind a single accessible node and counts them', async () => {
    resetGameStore(makeState());
    await render(<ArchetypeList />);
    expect(screen.getAllByLabelText(es.archetype.lockedA11y)).toHaveLength(ARCHETYPE_IDS.length);
    expect(
      screen.getByText(es.archetype.remaining.replace('{{value}}', String(ARCHETYPE_IDS.length))),
    ).toBeTruthy();
    expect(screen.queryByText(es.archetype.fineTuned.name)).toBeNull();
  });

  it('shows the discovered ones with their bonus and updates the counter', async () => {
    resetGameStore(makeState({ prestige: { discoveredArchetypes: ['luminous'] } }));
    await render(<ArchetypeList />);
    const factor = formatNumber(D(ARCHETYPES.luminous.effect.factor), ',');
    expect(screen.getByText(es.archetype.luminous.name)).toBeTruthy();
    expect(screen.getByText(es.archetype.luminous.bonus.replace('{{value}}', factor))).toBeTruthy();
    expect(screen.getAllByLabelText(es.archetype.lockedA11y)).toHaveLength(
      ARCHETYPE_IDS.length - 1,
    );
    expect(
      screen.getByText(
        es.archetype.remaining.replace('{{value}}', String(ARCHETYPE_IDS.length - 1)),
      ),
    ).toBeTruthy();
  });

  it('has no counter once all are discovered', async () => {
    resetGameStore(makeState({ prestige: { discoveredArchetypes: [...ARCHETYPE_IDS] } }));
    await render(<ArchetypeList />);
    expect(screen.queryByLabelText(es.archetype.lockedA11y)).toBeNull();
    expect(screen.queryByText(/por descubrir/)).toBeNull();
  });
});
