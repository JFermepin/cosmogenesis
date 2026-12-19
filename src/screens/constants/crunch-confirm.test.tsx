import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { eraResources, makeState } from '@/engine/testing';
import { D } from '@/engine';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { resetGameStore, useGameStore } from '@/store/game-store';
import { CrunchConfirm } from './crunch-confirm';

jest.mock('expo-router', () => ({ router: { navigate: jest.fn() } }));

jest.setTimeout(30_000);

beforeAll(() => setLanguage('es'));

describe('CrunchConfirm', () => {
  it('explains the cosmic memory and collapses', async () => {
    resetGameStore(
      makeState({
        era: 'galactic',
        resources: eraResources('galactic'),
        starsProduced: D(1e10),
        generators: { dwarfGalaxy: 1 },
      }),
    );
    const onClose = jest.fn();
    await render(<CrunchConfirm onClose={onClose} />);
    expect(screen.getByText(es.crunch.confirmMemory.replace('{{value}}', '5'))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: es.crunch.confirm }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(router.navigate).toHaveBeenCalledWith('/');
    expect(useGameStore.getState().game.prestige.furthestEra).toBe(4);
  });
});
