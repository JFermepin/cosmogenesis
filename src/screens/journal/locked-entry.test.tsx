import { Profiler } from 'react';
import { StyleSheet } from 'react-native';
import { act, render, screen } from '@testing-library/react-native';
import { D, ERAS, MILESTONES, MILESTONE_IDS } from '@/engine';
import { makeState } from '@/engine/testing';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { resetGameStore, useGameStore } from '@/store/game-store';
import { HINTLESS, LockedEntry } from './locked-entry';

jest.setTimeout(30_000);

beforeAll(() => setLanguage('es'));

const cometHint = es.journal.cometMessengers.hint.replace('{{target}}', '10');
const sixComets = { phenomenaCaught: { solar: 6 } };

const fillWidth = () =>
  StyleSheet.flatten(screen.getByTestId('journal-progress').props.style).width;

describe('LockedEntry', () => {
  it('has no hint exactly for the milestones reached by opening their era', () => {
    expect([...HINTLESS]).toEqual(
      MILESTONE_IDS.filter((id) => MILESTONES[id].condition.type === 'eraUnlocked'),
    );
  });

  it('shows the era, the hint and the progress in an open era', async () => {
    resetGameStore(makeState({ era: 'solar', prestige: sixComets }));
    await render(<LockedEntry id="cometMessengers" index={0} />);
    expect(screen.getByText(es.era.solar.name)).toBeTruthy();
    expect(screen.getByText(es.journalScreen.locked)).toBeTruthy();
    expect(screen.getByText(cometHint)).toBeTruthy();
    expect(screen.getByText('6/10')).toBeTruthy();
    expect(fillWidth()).toBe('60%');
  });

  it('has no bar when the target is one', async () => {
    resetGameStore(makeState({ era: 'galactic' }));
    await render(<LockedEntry id="cyclicUniverse" index={0} />);
    expect(screen.getByText(es.journal.cyclicUniverse.hint)).toBeTruthy();
    expect(screen.queryByTestId('journal-progress')).toBeNull();
  });

  it('tells nothing about an era never seen', async () => {
    resetGameStore(makeState());
    await render(<LockedEntry id="cometMessengers" index={0} />);
    expect(screen.getByText(es.journalScreen.farHint)).toBeTruthy();
    expect(screen.queryByText(es.era.solar.name)).toBeNull();
    expect(screen.queryByText(cometHint)).toBeNull();
    expect(screen.queryByTestId('journal-progress')).toBeNull();
  });

  it('shows the hint of an era reached in an earlier universe', async () => {
    resetGameStore(makeState({ era: 'quantum', prestige: { furthestEra: ERAS.solar.order } }));
    await render(<LockedEntry id="cometMessengers" index={0} />);
    expect(screen.getByText(cometHint)).toBeTruthy();
  });

  it('is a single node for the screen reader, with the hint and the count', async () => {
    resetGameStore(makeState({ era: 'solar', prestige: sixComets }));
    await render(<LockedEntry id="cometMessengers" index={0} />);
    const node = screen.getByLabelText(es.journalScreen.lockedA11y);
    expect(node.props.accessible).toBe(true);
    expect(node.props.accessibilityHint).toBe(`${cometHint} 6 de 10`);
  });

  it('does not render again when its text does not change', async () => {
    resetGameStore(makeState({ era: 'solar', prestige: sixComets }));
    const onRender = jest.fn();
    await render(
      <Profiler id="entry" onRender={onRender}>
        <LockedEntry id="cometMessengers" index={0} />
      </Profiler>,
    );
    const renders = onRender.mock.calls.length;
    await act(async () => {
      useGameStore.setState(({ game }) => ({
        game: { ...game, resources: { ...game.resources, energy: D(1234) } },
      }));
    });
    expect(onRender.mock.calls.length).toBe(renders);
  });
});
