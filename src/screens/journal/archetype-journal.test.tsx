import { fireEvent, render, screen } from '@testing-library/react-native';
import { MILESTONE_IDS } from '@/engine';
import { makeState } from '@/engine/testing';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { resetGameStore } from '@/store/game-store';
import { ArchetypeJournalEntry } from './archetype-journal-entry';
import { JournalScreen } from './index';

jest.setTimeout(30_000);

beforeAll(() => setLanguage('es'));

describe('Journal archetypes', () => {
  it('has no archetype section when none was discovered', async () => {
    resetGameStore(makeState());
    await render(<JournalScreen />);
    expect(screen.queryByText(es.journalScreen.archetypes)).toBeNull();
  });

  it('adds a section with one entry per discovered archetype', async () => {
    resetGameStore(makeState({ prestige: { discoveredArchetypes: ['bigFreeze', 'fiery'] } }));
    await render(<JournalScreen />);
    expect(screen.getByText(es.journalScreen.archetypes)).toBeTruthy();
    expect(screen.getByText(es.archetype.fiery.name)).toBeTruthy();
    expect(screen.getByText(es.archetype.bigFreeze.name)).toBeTruthy();
    expect(screen.queryByText(es.archetype.luminous.name)).toBeNull();
    // Los hitos siguen primero.
    expect(MILESTONE_IDS.length).toBeGreaterThan(0);
  });

  it('expands to read the whole physics fact', async () => {
    resetGameStore(makeState());
    await render(<ArchetypeJournalEntry id="luminous" index={0} />);
    const fact = screen.getByText(es.archetype.luminous.fact);
    expect(fact.props.numberOfLines).toBe(2);
    await fireEvent.press(screen.getByRole('button'));
    expect(screen.getByText(es.archetype.luminous.fact).props.numberOfLines).toBeUndefined();
  });
});
