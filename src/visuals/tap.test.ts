import { RED_HOT_BURST, UPGRADES, UPGRADE_IDS } from '@/engine';
import { feedback } from '@/audio';
import { makeState } from '@/engine/testing';
import { resetGameStore, useGameStore } from '@/store/game-store';
import { useFxStore } from './fx/fx-store';
import { NO_MECHANICS } from './cosmos/types';
import { useIdentityPreview } from './identity-preview-store';
import { emitVisual } from './visual-bus';
import { tapCosmos } from './tap';

jest.mock('@/audio', () => ({
  feedback: { tap: jest.fn(), redHot: jest.fn(), land: jest.fn() },
}));
jest.mock('./visual-bus', () => ({ emitVisual: jest.fn() }));
jest.mock('./layout-registry', () => ({
  windowToCanvas: (x: number, y: number) => ({ x, y }),
  zoneToCanvas: (p: { x: number; y: number }) => p,
}));
jest.mock('./fx/purchase-fx', () => ({ launchTrail: jest.fn() }));
// Cada toque llega al rojo vivo: así se prueba la rama sin armar los toques de calor.
jest.mock('./heat-meter', () => ({
  createHeatMeter: () => ({ tap: () => ({ heat: 1, redHot: true }) }),
}));

const burstUpgrade = UPGRADE_IDS.find((id) => UPGRADES[id].effect.type === 'redHotBurst')!;

function titles(): number {
  return useFxStore.getState().items.filter((i) => i.kind === 'title').length;
}

beforeEach(() => {
  jest.clearAllMocks();
  useIdentityPreview.setState({ scene: null });
  useFxStore.setState({ items: [], waitingTitles: [], flash: null });
});

describe('tapCosmos during a preview of an upgrade', () => {
  it('does nothing: the preview never touches the game', () => {
    resetGameStore(makeState({ generators: { fluctuation: 5 } }));
    const before = useGameStore.getState().game;
    useIdentityPreview.setState({
      scene: {
        era: 'quantum',
        stage: 'plasma',
        intensity: 0,
        planetFormed: false,
        life: 0,
        finaleReady: false,
        layers: [],
        phenomena: [],
        traces: 0,
        surge: null,
        prologue: false,
        features: [],
        mechanics: NO_MECHANICS,
      },
    });
    tapCosmos(10, 10);
    expect(useGameStore.getState().game).toBe(before);
    expect(emitVisual).not.toHaveBeenCalled();
    expect(feedback.tap).not.toHaveBeenCalled();
  });
});

describe('tapCosmos at red hot', () => {
  it('without the red hot upgrade: no title, flash, sound or visual event', () => {
    resetGameStore(makeState({ generators: { fluctuation: 5 } }));
    tapCosmos(10, 10);
    expect(titles()).toBe(0);
    expect(useFxStore.getState().flash).toBeNull();
    expect(feedback.redHot).not.toHaveBeenCalled();
    expect(emitVisual).not.toHaveBeenCalledWith({ type: 'redHot' });
    // El calor visual de siempre sigue.
    expect(emitVisual).toHaveBeenCalledWith(expect.objectContaining({ type: 'tap', heat: 1 }));
  });

  it('with the upgrade: title, sound and visual event, also during the cooldown', () => {
    const state = makeState({ upgrades: [burstUpgrade], generators: { fluctuation: 5 } });
    resetGameStore({
      ...state,
      stats: { ...state.stats, lastBurstAt: state.stats.playTimeSeconds },
    });
    expect(RED_HOT_BURST.cooldownSeconds).toBeGreaterThan(0);
    tapCosmos(10, 10);
    expect(feedback.redHot).toHaveBeenCalledTimes(1);
    expect(emitVisual).toHaveBeenCalledWith({ type: 'redHot' });
    expect(titles()).toBe(1);
    expect(useFxStore.getState().flash).not.toBeNull();
    expect(useGameStore.getState().game.stats.lastBurstAt).toBe(state.stats.playTimeSeconds);
  });
});
