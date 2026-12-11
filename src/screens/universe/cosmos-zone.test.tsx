import { fireEvent, render, screen } from '@testing-library/react-native';
import { makeState } from '@/engine/testing';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { resetGameStore } from '@/store/game-store';
import { getLastInteractionAt, resetUiStore } from '@/store/ui-store';
import { CosmosZone } from './cosmos-zone';

jest.mock('@/visuals/tap', () => ({ tapCosmos: jest.fn() }));

jest.setTimeout(30_000);

beforeAll(() => setLanguage('es'));

describe('CosmosZone', () => {
  it('counts a screen reader activation as an interaction', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(1_000);
    resetUiStore();
    resetGameStore(makeState());
    await render(<CosmosZone era="quantum" />);
    now.mockReturnValue(8_000);
    await fireEvent(screen.getByLabelText(es.universe.tap), 'accessibilityAction', {
      nativeEvent: { actionName: 'activate' },
    });
    expect(getLastInteractionAt()).toBe(8_000);
    now.mockRestore();
  });
});
