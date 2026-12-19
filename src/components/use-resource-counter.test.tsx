import { act, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { makeState } from '@/engine/testing';
import type { ResourceId } from '@/engine';
import { setLanguage } from '@/i18n';
import { resetGameStore } from '@/store/game-store';
import { resetUiStore, useUiStore } from '@/store/ui-store';
import { clearAnchor, setAnchor } from '@/visuals/layout-registry';
import { useResourceCounter } from './use-resource-counter';

jest.mock('expo-router', () => ({
  useFocusEffect: (effect: () => void | (() => void)) =>
    require('react').useEffect(effect, [effect]),
}));
jest.mock('@/visuals/layout-registry', () => ({ setAnchor: jest.fn(), clearAnchor: jest.fn() }));
jest.mock('@/tutorial/use-tutorial-anchor', () => ({
  useTutorialAnchor: () => ({ onLayout: () => {} }),
}));
// La medida responde al instante con un rectángulo válido.
jest.mock('@/visuals/fx/measure', () => ({
  measureInWindowOnce: (_view: unknown, done: (rect: unknown) => void) =>
    done({ x: 1, y: 2, width: 3, height: 4 }),
}));

jest.setTimeout(30_000);

function Counter({ id, anchor }: { id: ResourceId; anchor: boolean }) {
  const { name } = useResourceCounter(id, { inSheet: true, anchor });
  return <Text>{name}</Text>;
}

beforeAll(() => setLanguage('es'));
beforeEach(() => {
  jest.clearAllMocks();
  resetUiStore();
  // Con la hoja baja los contadores de la hoja no publican ancla.
  useUiStore.getState().setSheet({ ...useUiStore.getState().sheet, height: 'mid' });
  resetGameStore(makeState({ era: 'stellar', resources: { gas: 10, star: 5 } }));
});

describe('useResourceCounter anchor option', () => {
  it('never sets the anchor with anchor:false', async () => {
    await render(<Counter id="star" anchor={false} />);
    expect(setAnchor).not.toHaveBeenCalled();
  });

  it('sets the anchor right away when it turns on, and clears its own when it turns off', async () => {
    await render(<Counter id="star" anchor={false} />);
    await screen.rerender(<Counter id="star" anchor />);
    expect(setAnchor).toHaveBeenCalledWith('resource:star', expect.any(Object), expect.anything());
    (clearAnchor as jest.Mock).mockClear();
    await screen.rerender(<Counter id="star" anchor={false} />);
    expect(clearAnchor).toHaveBeenCalledWith('resource:star', expect.anything());
  });

  it('hands the anchor over from a box row to a strip chip when the panel folds', async () => {
    const Panel = ({ collapsed }: { collapsed: boolean }) => (
      <>
        <Counter id="star" anchor={!collapsed} />
        <Counter id="star" anchor={collapsed} />
      </>
    );
    await render(<Panel collapsed={false} />);
    const first = (setAnchor as jest.Mock).mock.calls.at(-1)?.[2];
    expect(first).toBeDefined();
    (setAnchor as jest.Mock).mockClear();
    await screen.rerender(<Panel collapsed />);
    const second = (setAnchor as jest.Mock).mock.calls.at(-1)?.[2];
    expect(second).toBeDefined();
    expect(second).not.toBe(first);
  });

  it('does not measure right away when the sheet rises from low', async () => {
    useUiStore.getState().setSheet({ ...useUiStore.getState().sheet, height: 'low' });
    await render(<Counter id="star" anchor />);
    (setAnchor as jest.Mock).mockClear();
    await act(async () => {
      useUiStore.getState().setSheet({ ...useUiStore.getState().sheet, height: 'mid' });
    });
    expect(setAnchor).not.toHaveBeenCalled();
  });
});
