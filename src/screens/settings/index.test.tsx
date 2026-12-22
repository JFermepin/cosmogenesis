import { Alert } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { makeState } from '@/engine/testing';
import { resetGameStore } from '@/store/game-store';
import { useSettingsStore } from '@/store/settings-store';
import { resetUiStore, useUiStore } from '@/store/ui-store';
import { IDENTITY_UPGRADE_IDS } from '@/visuals/identity-preview';
import { StyleSheet } from 'react-native';
import { SMALL_BUTTON_HIT_SLOP, SMALL_BUTTON_MIN_HEIGHT, SettingsScreen } from '.';

jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn() } }));
let mockPerfEnabled = false;
jest.mock('@/visuals/perf/enabled', () => ({
  get PERF_ENABLED() {
    return mockPerfEnabled;
  },
}));
jest.mock('@/store/persistence', () => {
  const actual = jest.requireActual('@/store/persistence');
  return {
    ...actual,
    persistQuality: (quality: 'auto' | 'high' | 'medium' | 'low') =>
      jest.requireActual('@/store/settings-store').useSettingsStore.setState({ quality }),
  };
});

jest.setTimeout(30_000);

const originalDev = (globalThis as { __DEV__?: boolean }).__DEV__;
const setDev = (value: boolean) => {
  (globalThis as { __DEV__?: boolean }).__DEV__ = value;
};

beforeAll(() => setLanguage('es'));
beforeEach(() => {
  resetUiStore();
  jest.mocked(router.back).mockClear();
  mockPerfEnabled = false;
  setDev(true);
});
afterEach(() => {
  mockPerfEnabled = false;
  setDev(originalDev ?? true);
});

async function openFold(title: string) {
  await fireEvent.press(screen.getByText(title));
}

describe('Settings layout', () => {
  it('player settings come first', async () => {
    await render(<SettingsScreen />);
    const labels = [
      es.settings.language,
      es.settings.feedback,
      es.settings.quality,
      es.settings.tools,
    ];
    expect(es.settings.feedback).toBe('Sonido y vibración');
    const tree = JSON.stringify(screen.toJSON());
    const positions = labels.map((label) => tree.indexOf(JSON.stringify(label)));
    expect(positions.every((p) => p >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    for (const key of ['sfx', 'music', 'haptics', 'shake'] as const)
      expect(screen.getByText(es.settings.toggles[key])).toBeTruthy();
  });

  it('tools are hidden in a store build', async () => {
    setDev(false);
    mockPerfEnabled = false;
    await render(<SettingsScreen />);
    expect(screen.queryByText(es.settings.tools)).toBeNull();
    expect(screen.queryByText(es.settings.sectionMeasure)).toBeNull();
    expect(screen.queryByText(es.settings.devPreviews)).toBeNull();
    expect(screen.queryByText(es.settings.sectionGame)).toBeNull();
    expect(screen.queryByText(es.settings.sectionDiagnostics)).toBeNull();
  });

  it('perf build shows only Measurement', async () => {
    setDev(false);
    mockPerfEnabled = true;
    await render(<SettingsScreen />);
    expect(screen.getByText(es.settings.tools)).toBeTruthy();
    expect(screen.getByText(es.settings.sectionMeasure)).toBeTruthy();
    expect(screen.queryByText(es.settings.devPreviews)).toBeNull();
    expect(screen.queryByText(es.settings.sectionGame)).toBeNull();
    expect(screen.queryByText(es.settings.sectionDiagnostics)).toBeNull();
  });

  it('dev build shows previews, game and diagnostics folded', async () => {
    setDev(true);
    mockPerfEnabled = false;
    await render(<SettingsScreen />);
    expect(screen.getByText(es.settings.tools)).toBeTruthy();
    expect(screen.queryByText(es.settings.sectionMeasure)).toBeNull();
    for (const title of [
      es.settings.devPreviews,
      es.settings.sectionGame,
      es.settings.sectionDiagnostics,
    ]) {
      expect(screen.getByText(title)).toBeTruthy();
      expect(screen.getByRole('button', { name: title, expanded: false })).toBeTruthy();
    }
    expect(screen.queryByText(es.settings.devPreview.galaxy)).toBeNull();
    expect(screen.queryByText(es.settings.devTutorial)).toBeNull();
  });

  it('opening a fold shows its buttons', async () => {
    await render(<SettingsScreen />);
    await openFold(es.settings.devPreviews);
    expect(
      screen.getByRole('button', { name: es.settings.devPreviews, expanded: true }),
    ).toBeTruthy();
    for (const group of [
      es.settings.groupTransitions,
      es.settings.groupPhenomena,
      es.settings.groupUpgrades,
      es.settings.groupIntro,
    ])
      expect(screen.getByText(group)).toBeTruthy();
    expect(screen.getByText(es.settings.devPreview.galaxy)).toBeTruthy();
    await openFold(es.settings.sectionGame);
    expect(screen.getByText(es.settings.devTutorial)).toBeTruthy();
    expect(screen.getByText(es.settings.devReset)).toBeTruthy();
    await openFold(es.settings.devPreviews);
    expect(screen.queryByText(es.settings.devPreview.galaxy)).toBeNull();
  });

  it('reset progress still asks for confirmation', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    try {
      await render(<SettingsScreen />);
      await openFold(es.settings.sectionGame);
      await fireEvent.press(screen.getByText(es.settings.devReset));
      expect(alert).toHaveBeenCalledTimes(1);
      expect(alert.mock.calls[0][0]).toBe(es.settings.devReset);
      expect(alert.mock.calls[0][1]).toBe(es.settings.devResetConfirm);
      expect(router.back).not.toHaveBeenCalled();
    } finally {
      alert.mockRestore();
    }
  });
});

describe('Settings, Mi universo with a sample game', () => {
  const open = async (fold: string) => {
    await render(<SettingsScreen />);
    await openFold(fold);
    await fireEvent.press(screen.getByText(es.myUniverse.devOpen));
    expect(router.push).toHaveBeenLastCalledWith('/my-universe?sample=1');
  };

  it('is among the tools in development', async () => {
    await open(es.settings.devPreviews);
  });

  it('is in Measurement in the perf build', async () => {
    setDev(false);
    mockPerfEnabled = true;
    await open(es.settings.sectionMeasure);
  });

  it('appears once when both are on', async () => {
    mockPerfEnabled = true;
    await render(<SettingsScreen />);
    await openFold(es.settings.sectionMeasure);
    await openFold(es.settings.devPreviews);
    expect(screen.getAllByText(es.myUniverse.devOpen)).toHaveLength(1);
  });

  it('is not in a store build', async () => {
    setDev(false);
    await render(<SettingsScreen />);
    expect(screen.queryByText(es.myUniverse.devOpen)).toBeNull();
  });
});

describe('Settings small buttons', () => {
  it('keep a touch area of at least 48 dp without overlapping the next row', async () => {
    await render(<SettingsScreen />);
    await openFold(es.settings.devPreviews);
    const button = screen.getByRole('button', { name: es.settings.devPreview.galaxy });
    const style = StyleSheet.flatten(button.props.style);
    const slop = button.props.hitSlop ?? SMALL_BUTTON_HIT_SLOP;
    expect(style.minHeight).toBe(SMALL_BUTTON_MIN_HEIGHT);
    expect(style.minHeight + slop.top + slop.bottom).toBeGreaterThanOrEqual(48);
    expect(SMALL_BUTTON_HIT_SLOP.top + SMALL_BUTTON_HIT_SLOP.bottom).toBeLessThanOrEqual(16);
  });
});

describe('Settings dev previews of phenomena', () => {
  it('"several at once" asks for the several preview and goes back', async () => {
    await render(<SettingsScreen />);
    await openFold(es.settings.devPreviews);
    await fireEvent.press(screen.getByText(es.settings.devPreview.phenomenonSeveral));
    expect(useUiStore.getState().phenomenonPreview).toBe('several');
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('each kind asks for its own preview', async () => {
    await render(<SettingsScreen />);
    await openFold(es.settings.devPreviews);
    await fireEvent.press(screen.getByText(es.settings.devPreview.phenomenon.stellar));
    expect(useUiStore.getState().phenomenonPreview).toBe('stellar');
    expect(router.back).toHaveBeenCalledTimes(1);
  });
});

describe('Settings dev previews of the upgrades with identity', () => {
  it('has a button for each one, which asks for it and goes back', async () => {
    await render(<SettingsScreen />);
    await openFold(es.settings.devPreviews);
    for (const id of IDENTITY_UPGRADE_IDS) {
      const label = es.settings.devPreview.upgrade.replace('{{name}}', es.upgrade[id].name);
      await fireEvent.press(screen.getByText(label));
      expect(useUiStore.getState().identityPreview).toBe(id);
    }
    expect(router.back).toHaveBeenCalledTimes(IDENTITY_UPGRADE_IDS.length);
  });

  it('the gravitational lens has its own button', async () => {
    await render(<SettingsScreen />);
    await openFold(es.settings.devPreviews);
    await fireEvent.press(screen.getByText(es.settings.devPreview.lens));
    expect(useUiStore.getState().identityPreview).toBe('lens');
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('the galaxy transition has its own button', async () => {
    await render(<SettingsScreen />);
    await openFold(es.settings.devPreviews);
    await fireEvent.press(screen.getByText(es.settings.devPreview.galaxy));
    expect(useUiStore.getState().devPreview).toBe('galaxy');
  });
});

describe('Settings replay of the ending', () => {
  const finished = (bigBangDone = true) => ({
    ...makeState(),
    bigBangDone,
    milestones: ['firstLife' as const],
  });
  beforeEach(() => setDev(false));
  afterEach(() => resetGameStore());

  it('offers it in a store build once the game is finished', async () => {
    resetGameStore(finished());
    await render(<SettingsScreen />);
    expect(screen.getByText(es.settings.story)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: es.settings.watchFinale }));
    expect(useUiStore.getState().devPreview).toBe('finale');
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['without the first life', makeState()],
    ['in the prologue of a new universe', finished(false)],
  ])('does not offer it %s', async (_name, game) => {
    resetGameStore(game);
    await render(<SettingsScreen />);
    expect(screen.queryByText(es.settings.story)).toBeNull();
    expect(screen.queryByText(es.settings.watchFinale)).toBeNull();
  });

  it('sits after the graphics quality and before the tools', async () => {
    setDev(true);
    resetGameStore(finished());
    await render(<SettingsScreen />);
    const tree = JSON.stringify(screen.toJSON());
    const positions = [es.settings.quality, es.settings.story, es.settings.tools].map((label) =>
      tree.indexOf(JSON.stringify(label)),
    );
    expect(positions.every((p) => p >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });
});

describe('Settings graphics quality', () => {
  it('shows automatic and the three levels, with automatic chosen by default', async () => {
    await render(<SettingsScreen />);
    expect(screen.getByText(es.settings.quality)).toBeTruthy();
    for (const key of ['auto', 'high', 'medium', 'low'] as const)
      expect(screen.getByText(es.settings.qualityOptions[key])).toBeTruthy();
    expect(screen.getByText(es.settings.qualityHint)).toBeTruthy();
    expect(useSettingsStore.getState().quality).toBe('auto');
  });

  it('choosing a level stores it', async () => {
    await render(<SettingsScreen />);
    await fireEvent.press(screen.getByText(es.settings.qualityOptions.low));
    expect(useSettingsStore.getState().quality).toBe('low');
  });
});
