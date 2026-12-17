import { render, screen } from '@testing-library/react-native';
import { makeState } from '@/engine/testing';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { resetGameStore } from '@/store/game-store';
import { resetUiStore, useUiStore } from '@/store/ui-store';
import { MemoryTag } from './memory-tag';

beforeAll(() => setLanguage('es'));
beforeEach(() => resetUiStore());

const text = es.universe.memory.replace('{{value}}', '5');

describe('MemoryTag', () => {
  it('is not there in the first universe', async () => {
    resetGameStore(makeState({ era: 'quantum' }));
    await render(<MemoryTag />);
    expect(screen.toJSON()).toBeNull();
  });

  it('shows in the eras already got past, not in the furthest one', async () => {
    resetGameStore(makeState({ era: 'galactic', prestige: { furthestEra: 4 } }));
    useUiStore.getState().selectEra('stellar');
    const view = await render(<MemoryTag />);
    expect(screen.getByText(text)).toBeTruthy();
    expect(screen.getByLabelText(`${text}. ${es.universe.memoryHint}`)).toBeTruthy();
    await view.unmount();
    useUiStore.getState().selectEra('galactic');
    await render(<MemoryTag />);
    expect(screen.toJSON()).toBeNull();
  });
});
