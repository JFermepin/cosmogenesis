import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { ScrollView, StyleSheet } from 'react-native';
import { makeState } from '@/engine/testing';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { colors } from '@/theme';
import { resetGameStore } from '@/store/game-store';
import {
  COLLAPSE_DISTANCE,
  collapseProgress,
  sheetScrollY,
  useFoldMetrics,
} from './sheet/sheet-scroll';
import { ResourcePanel } from './resource-panel';

jest.setTimeout(30_000);

jest.mock('expo-router', () => ({ useFocusEffect: () => {} }));
jest.mock('@/visuals/layout-registry', () => ({ setAnchor: jest.fn(), clearAnchor: jest.fn() }));
jest.mock('react-native-worklets', () => ({
  scheduleOnRN: (fn: (...args: unknown[]) => void, ...args: unknown[]) => fn(...args),
}));

beforeAll(() => setLanguage('es'));
beforeEach(() => {
  sheetScrollY.set(0);
  resetGameStore(makeState({ era: 'stellar', resources: { gas: 10, star: 5, carbon: 3 } }));
});

// La forma plegada empieza oculta a la accesibilidad: las consultas por defecto no la ven.
const HIDDEN = { includeHiddenElements: true };
const rate0 = es.resourceBar.rate.replace('{{value}}', '0');

describe('collapseProgress', () => {
  it('is 0 at the top, 1 past the distance and monotonic', () => {
    expect(collapseProgress(0)).toBe(0);
    expect(collapseProgress(-20)).toBe(0);
    expect(collapseProgress(COLLAPSE_DISTANCE)).toBe(1);
    expect(collapseProgress(COLLAPSE_DISTANCE * 3)).toBe(1);
    let last = 0;
    for (let y = 0; y <= COLLAPSE_DISTANCE; y += 3) {
      const p = collapseProgress(y);
      expect(p).toBeGreaterThanOrEqual(last);
      last = p;
    }
  });
});

describe('ResourcePanel', () => {
  it('lists every strip resource with amount and rate in the box', async () => {
    await render(<ResourcePanel era="stellar" />);
    const box = screen.getByTestId('resource-box');
    expect(box).toBeTruthy();
    expect(screen.queryByText(es.resource.gas)).toBeNull();
    expect(screen.getByText(es.resource.star)).toBeTruthy();
    expect(screen.getByText(es.resource.carbon)).toBeTruthy();
    expect(screen.getAllByText(rate0).length).toBe(2);
    expect(box.props.importantForAccessibility).not.toBe('no-hide-descendants');
  });

  it('paints the rate in the box with the amount color and keeps the chips muted', async () => {
    await render(<ResourcePanel era="stellar" />);
    const [boxRate] = within(screen.getByTestId('resource-box')).getAllByText(rate0);
    expect(StyleSheet.flatten(boxRate.props.style).color).toBe(colors.amount);
    const [chipRate] = within(screen.getByTestId('resource-strip', HIDDEN)).getAllByText(
      rate0,
      HIDDEN,
    );
    expect(StyleSheet.flatten(chipRate.props.style).color).not.toBe(colors.amount);
  });

  it('publishes the measured strip height for the lists, and clears it on unmount', async () => {
    const view = await render(<ResourcePanel era="stellar" />);
    await fireEvent(screen.getByTestId('resource-strip', HIDDEN), 'layout', {
      nativeEvent: { layout: { width: 300, height: 40 } },
    });
    expect(useFoldMetrics.getState().stripHeight).toBe(40);
    await view.unmount();
    expect(useFoldMetrics.getState().stripHeight).toBeNull();
  });

  it('hides the box from accessibility once collapsed', async () => {
    await render(<ResourcePanel era="stellar" />);
    expect(screen.getByTestId('resource-strip', HIDDEN).props.importantForAccessibility).toBe(
      'no-hide-descendants',
    );
    sheetScrollY.set(COLLAPSE_DISTANCE);
    await screen.rerender(<ResourcePanel era="stellar" />);
    expect(screen.getByTestId('resource-box', HIDDEN).props.importantForAccessibility).toBe(
      'no-hide-descendants',
    );
    expect(screen.getByTestId('resource-box', HIDDEN).props.pointerEvents).toBe('none');
    expect(screen.getByTestId('resource-strip', HIDDEN).props.importantForAccessibility).not.toBe(
      'no-hide-descendants',
    );
  });

  it('keeps its layout footprint fixed while folding so the list never moves', async () => {
    await render(<ResourcePanel era="stellar" />);
    await fireEvent(screen.getByTestId('resource-box'), 'layout', {
      nativeEvent: { layout: { width: 300, height: 120 } },
    });
    await fireEvent(screen.getByTestId('resource-strip', HIDDEN), 'layout', {
      nativeEvent: { layout: { width: 300, height: 34 } },
    });
    const footprint = () =>
      StyleSheet.flatten(screen.getByTestId('resource-panel', HIDDEN).props.style).height;
    // Alto fijo (el de la tira), no animado: el recuadro flota sobre la lista, que no se mueve.
    expect(footprint()).toBe(34);
    sheetScrollY.set(30);
    await screen.rerender(<ResourcePanel era="stellar" />);
    expect(footprint()).toBe(34);
    sheetScrollY.set(COLLAPSE_DISTANCE);
    await screen.rerender(<ResourcePanel era="stellar" />);
    expect(footprint()).toBe(34);
    // La parte del recuadro que sobra de la tira la reserva la lista como relleno arriba.
    expect(useFoldMetrics.getState().boxOverflow).toBe(120 - 34);
  });

  it('renders nothing when the hero is the only resource', async () => {
    resetGameStore(makeState({ era: 'stellar', resources: { gas: 10 } }));
    await render(<ResourcePanel era="stellar" />);
    expect(screen.toJSON()).toBeNull();
  });

  it('shows the previous era element once the new hero took over the top', async () => {
    resetGameStore(makeState({ era: 'nucleosynthesis', resources: { energy: 50, hydrogen: 5 } }));
    await render(<ResourcePanel era="quantum" />);
    expect(screen.getByText(es.resource.energy)).toBeTruthy();
  });

  it('clamps the strip offset when its content gets narrower', async () => {
    const scrollTo = jest.spyOn(ScrollView.prototype as { scrollTo: () => void }, 'scrollTo');
    try {
      await render(<ResourcePanel era="stellar" />);
      const strip = screen.getByTestId('resource-strip-scroll', HIDDEN);
      await fireEvent(strip, 'layout', { nativeEvent: { layout: { width: 300, height: 40 } } });
      await fireEvent.scroll(strip, { nativeEvent: { contentOffset: { x: 400, y: 0 } } });
      await fireEvent(strip, 'contentSizeChange', 500, 40);
      expect(scrollTo).toHaveBeenCalledWith({ x: 200, animated: false });
      // Dentro del rango: no se vuelve a llamar.
      scrollTo.mockClear();
      await fireEvent(strip, 'contentSizeChange', 700, 40);
      expect(scrollTo).not.toHaveBeenCalled();
    } finally {
      scrollTo.mockRestore();
    }
  });
});
