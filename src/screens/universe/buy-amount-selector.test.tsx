import { act, fireEvent, render, screen } from '@testing-library/react-native';
import i18n from '@/i18n';
import { resetGameStore } from '@/store/game-store';
import { makeState } from '@/engine/testing';
import { resetUiStore, useUiStore } from '@/store/ui-store';
import { TUTORIAL_DONE } from '@/tutorial/progress';
import { resetTutorialStore } from '@/tutorial/tutorial-store';
import { BuyAmountSelector } from './buy-amount-selector';

beforeEach(() => {
  resetUiStore();
  resetGameStore(makeState());
  resetTutorialStore(TUTORIAL_DONE);
});

describe('BuyAmountSelector', () => {
  it('starts at x1 and switches the amount for every generator', async () => {
    await render(<BuyAmountSelector />);
    expect(useUiStore.getState().buyAmount).toBe(1);
    await fireEvent.press(screen.getByLabelText(i18n.t('universe.buyAmount.tenA11y')));
    expect(useUiStore.getState().buyAmount).toBe(10);
    await fireEvent.press(screen.getByLabelText(i18n.t('universe.buyAmount.maxA11y')));
    expect(useUiStore.getState().buyAmount).toBe('max');
  });

  it('exposes a radio group with the selected option marked', async () => {
    await render(<BuyAmountSelector />);
    // El grupo no es accesible por sí mismo (sus opciones sí): se lo busca por la etiqueta.
    expect(screen.getByLabelText(i18n.t('universe.buyAmount.label'))).toBeTruthy();
    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(3);
    expect(screen.getByLabelText(i18n.t('universe.buyAmount.oneA11y'))).toBeSelected();
    await fireEvent.press(screen.getByLabelText(i18n.t('universe.buyAmount.maxA11y')));
    expect(screen.getByLabelText(i18n.t('universe.buyAmount.maxA11y'))).toBeSelected();
    expect(screen.getByLabelText(i18n.t('universe.buyAmount.oneA11y'))).not.toBeSelected();
  });

  it('is hidden during the tutorial and comes back with the previous choice', async () => {
    useUiStore.getState().setBuyAmount('max');
    resetTutorialStore(1);
    await render(<BuyAmountSelector />);
    expect(screen.queryByLabelText(i18n.t('universe.buyAmount.maxA11y'))).toBeNull();
    await act(() => resetTutorialStore(TUTORIAL_DONE));
    expect(screen.getByLabelText(i18n.t('universe.buyAmount.maxA11y'))).toBeSelected();
  });
});
