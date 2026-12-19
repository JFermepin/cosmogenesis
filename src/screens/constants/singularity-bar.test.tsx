import { StyleSheet } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { D, canBigCrunch, singularityGain } from '@/engine';
import { eraResources, makeState } from '@/engine/testing';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { sheetScrollY } from '@/components/sheet/sheet-scroll';
import { colors } from '@/theme';
import { resetGameStore, useGameStore } from '@/store/game-store';
import { formatNumber } from '@/utils/format-number';
import {
  SingularityBar,
  barProgress,
  crunchCardEnd,
  scrollConstantsToTop,
  setConstantsScrollToTop,
} from './singularity-bar';

/** Alto medido de la tarjeta del Big Crunch en estos tests. */
const CARD_END = 200;
/** Desplazamiento con la tarjeta ya fuera de la vista y el renglón entero. */
const PAST_CARD = CARD_END + 100;

jest.setTimeout(30_000);

jest.mock('react-native-worklets', () => ({
  scheduleOnRN: (fn: (...args: unknown[]) => void, ...args: unknown[]) => fn(...args),
}));

// El renglón arranca oculto a la accesibilidad (la lista está arriba).
const HIDDEN = { includeHiddenElements: true };

beforeAll(() => setLanguage('es'));
beforeEach(() => {
  sheetScrollY.set(0);
  crunchCardEnd.set(CARD_END);
  setConstantsScrollToTop(null);
});

const rich = () =>
  makeState({
    era: 'galactic',
    resources: eraResources('galactic'),
    starsProduced: D(1e10),
    generators: { dwarfGalaxy: 1 },
    prestige: { singularities: D(42), totalSingularities: D(42) },
  });

describe('barProgress', () => {
  it('stays 0 while the card is in view and grows linearly after it', () => {
    expect(barProgress(0, CARD_END, false)).toBe(0);
    expect(barProgress(CARD_END, CARD_END, false)).toBe(0);
    expect(barProgress(CARD_END + 26, CARD_END, false)).toBeCloseTo(0.5, 5);
    expect(barProgress(CARD_END + 52, CARD_END, false)).toBe(1);
    expect(barProgress(CARD_END + 500, CARD_END, false)).toBe(1);
  });

  it('is never shown while the card is unmeasured', () => {
    expect(barProgress(10_000, Number.POSITIVE_INFINITY, false)).toBe(0);
  });

  it('jumps at the half with reduced motion', () => {
    expect(barProgress(CARD_END + 25, CARD_END, true)).toBe(0);
    expect(barProgress(CARD_END + 27, CARD_END, true)).toBe(1);
  });
});

describe('SingularityBar', () => {
  it('shows the balance', async () => {
    resetGameStore(rich());
    await render(<SingularityBar onGoToCrunch={jest.fn()} />);
    const balance = screen.getByText(es.constants.barBalance.replace('{{value}}', '42'), HIDDEN);
    expect(StyleSheet.flatten(balance.props.style).color).toBe(colors.number);
    expect(balance.props.accessibilityLabel).toBe(
      es.constants.barBalanceA11y.replace('{{value}}', '42'),
    );
  });

  it('shows the crunch shortcut only when a crunch is available', async () => {
    resetGameStore(rich());
    expect(canBigCrunch(useGameStore.getState().game)).toBe(true);
    const gain = formatNumber(singularityGain(useGameStore.getState().game), ',');
    await render(<SingularityBar onGoToCrunch={jest.fn()} />);
    expect(
      screen.getByText(es.constants.barCrunch.replace('{{value}}', gain), HIDDEN),
    ).toBeTruthy();
  });

  it('hides the crunch shortcut when no crunch is available', async () => {
    resetGameStore(makeState({ era: 'quantum', resources: eraResources('quantum') }));
    expect(canBigCrunch(useGameStore.getState().game)).toBe(false);
    await render(<SingularityBar onGoToCrunch={jest.fn()} />);
    expect(screen.queryByText(/Big Crunch:/, HIDDEN)).toBeNull();
  });

  it('pressing the shortcut calls onGoToCrunch', async () => {
    resetGameStore(rich());
    const onGoToCrunch = jest.fn();
    sheetScrollY.set(PAST_CARD);
    await render(<SingularityBar onGoToCrunch={onGoToCrunch} />);
    await fireEvent.press(screen.getByRole('button'));
    expect(onGoToCrunch).toHaveBeenCalledTimes(1);
  });

  it('is hidden from accessibility until the crunch card is out of view', async () => {
    resetGameStore(rich());
    const { rerender } = await render(<SingularityBar onGoToCrunch={jest.fn()} />);
    const bar = () => screen.getByTestId('singularity-bar', HIDDEN);
    expect(bar().props.importantForAccessibility).toBe('no-hide-descendants');
    expect(bar().props.pointerEvents).toBe('none');
    // Con la tarjeta todavía a la vista (aunque ya se haya desplazado) sigue oculto.
    sheetScrollY.set(CARD_END - 1);
    await rerender(<SingularityBar onGoToCrunch={jest.fn()} />);
    expect(bar().props.pointerEvents).toBe('none');
    sheetScrollY.set(PAST_CARD);
    await rerender(<SingularityBar onGoToCrunch={jest.fn()} />);
    expect(bar().props.importantForAccessibility).toBe('auto');
    expect(bar().props.pointerEvents).toBe('auto');
    expect(screen.getByRole('button')).toBeTruthy();
  });

  it('shows correctly when mounted already scrolled past the threshold', async () => {
    resetGameStore(rich());
    sheetScrollY.set(PAST_CARD);
    await render(<SingularityBar onGoToCrunch={jest.fn()} />);
    const bar = screen.getByTestId('singularity-bar');
    expect(bar.props.importantForAccessibility).toBe('auto');
    expect(bar.props.pointerEvents).toBe('auto');
  });

  it('unregistering clears the registration', () => {
    const f = jest.fn();
    const unregister = setConstantsScrollToTop(f);
    unregister();
    scrollConstantsToTop();
    expect(f).not.toHaveBeenCalled();
  });

  it('an old unregister does not wipe a newer registration', () => {
    const oldFn = jest.fn();
    const newFn = jest.fn();
    const unregisterOld = setConstantsScrollToTop(oldFn);
    setConstantsScrollToTop(newFn);
    unregisterOld();
    scrollConstantsToTop();
    expect(newFn).toHaveBeenCalledTimes(1);
    expect(oldFn).not.toHaveBeenCalled();
  });

  it('pressing the shortcut scrolls the list to the top', () => {
    const scrollTo = jest.fn();
    setConstantsScrollToTop(scrollTo);
    scrollConstantsToTop();
    expect(scrollTo).toHaveBeenCalledTimes(1);
  });

  it('does nothing when no list is registered', () => {
    expect(() => scrollConstantsToTop()).not.toThrow();
  });
});
