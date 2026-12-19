import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { makeState } from '@/engine/testing';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { resetGameStore } from '@/store/game-store';
import { resetUiStore, useUiStore } from '@/store/ui-store';
import { TutorialOverlay } from './tutorial-overlay';
import { resetTutorialStore, useTutorialStore } from './tutorial-store';

jest.mock('react-native-worklets', () => ({
  scheduleOnRN: (fn: (...args: unknown[]) => void, ...args: unknown[]) => fn(...args),
}));

jest.mock('@/visuals/visual-bus', () => ({ cosmosLayout: { set: jest.fn() } }));

jest.setTimeout(30_000);
beforeAll(() => setLanguage('es'));
beforeEach(() => {
  resetGameStore(makeState());
  resetUiStore();
  resetTutorialStore(0);
});

describe('TutorialOverlay', () => {
  it('shows the text of the current step and a skip button that calls onSkip', async () => {
    const onSkip = jest.fn();
    await render(<TutorialOverlay width={400} height={800} onSkip={onSkip} />);
    expect(screen.getByText(es.tutorial.tap)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText(es.tutorial.skipA11y));
    expect(onSkip).toHaveBeenCalledTimes(1);
  });

  it('shows nothing before the Big Bang, during a sequence or once finished', async () => {
    resetGameStore(makeState({ bigBangDone: false }));
    const { rerender } = await render(
      <TutorialOverlay width={400} height={800} onSkip={jest.fn()} />,
    );
    expect(screen.queryByTestId('tutorial-text')).toBeNull();
    await act(async () => resetGameStore(makeState()));
    await rerender(<TutorialOverlay width={400} height={800} onSkip={jest.fn()} />);
    expect(screen.getByTestId('tutorial-text')).toBeTruthy();
    await act(async () => useUiStore.getState().setSequence('cooling'));
    expect(screen.queryByTestId('tutorial-text')).toBeNull();
    await act(async () => useUiStore.getState().setSequence(null));
    await act(async () => resetTutorialStore(6));
    expect(screen.queryByTestId('tutorial-text')).toBeNull();
  });

  it('shows the done message while celebrating, then goes away', async () => {
    resetTutorialStore(6);
    await render(<TutorialOverlay width={400} height={800} onSkip={jest.fn()} />);
    expect(screen.queryByTestId('tutorial-text')).toBeNull();
    await act(async () => useTutorialStore.getState().setCelebrating(true));
    expect(screen.getByText(es.tutorial.done)).toBeTruthy();
    await act(async () => useTutorialStore.getState().setCelebrating(false));
    expect(screen.queryByTestId('tutorial-text')).toBeNull();
  });

  it('stays mounted but is hidden from touches and screen readers while hidden', async () => {
    const view = await render(<TutorialOverlay width={400} height={800} onSkip={jest.fn()} />);
    const root = () => screen.getByTestId('tutorial-root', { includeHiddenElements: true });
    expect(root().props.pointerEvents).toBe('box-none');
    expect(root().props.accessibilityElementsHidden).toBe(false);
    await view.rerender(<TutorialOverlay width={400} height={800} onSkip={jest.fn()} hidden />);
    expect(root().props.pointerEvents).toBe('none');
    expect(root().props.importantForAccessibility).toBe('no-hide-descendants');
    expect(root().props.accessibilityElementsHidden).toBe(true);
    expect(screen.getByTestId('tutorial-text', { includeHiddenElements: true })).toBeTruthy();
  });
});
