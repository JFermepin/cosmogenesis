import { ERA_IDS, GENERATORS_BY_ERA } from '@/engine';
import { useUiStore, resetUiStore } from '@/store/ui-store';
import { useIdentityPreview } from './identity-preview-store';
import { finaleSceneFor, previewSceneFor } from './preview-scene';
import {
  TRANSITION_HOLD_MS,
  TRANSITION_ROUTES,
  startTransitionPreview,
  stopTransitionPreview,
  useTransitionPreview,
} from './transition-preview';

const era = () => useTransitionPreview.getState().scene?.era ?? null;

describe('transition routes', () => {
  it('go from the previous era to the era the purchase unlocks', () => {
    expect(TRANSITION_ROUTES).toEqual({
      cooling: { from: 'quantum', to: 'nucleosynthesis' },
      darkAges: { from: 'nucleosynthesis', to: 'stellar' },
      galaxy: { from: 'stellar', to: 'galactic' },
      dawn: { from: 'galactic', to: 'solar' },
      disk: { from: 'solar', to: 'planet' },
      approach: { from: 'solar', to: 'planet' },
      ocean: { from: 'planet', to: 'livingEarth' },
      finale: { from: 'livingEarth', to: 'livingEarth' },
    });
  });

  it('every route goes to the next era in order, except the ending', () => {
    const { finale, ...transitions } = TRANSITION_ROUTES;
    for (const { from, to } of Object.values(transitions)) {
      expect(ERA_IDS.indexOf(to)).toBe(ERA_IDS.indexOf(from) + 1);
    }
  });
});

describe('previewSceneFor', () => {
  it.each([...ERA_IDS])('builds a full scene for %s', (id) => {
    const scene = previewSceneFor(id);
    expect(scene.era).toBe(id);
    expect(scene.prologue).toBe(false);
    expect(scene.features).toEqual(GENERATORS_BY_ERA[id].map(() => 100));
  });
});

describe('finaleSceneFor', () => {
  it.each([0, 1] as const)('is a calm living Earth ready for the ending, with life %s', (life) => {
    expect(finaleSceneFor(life)).toEqual({
      ...previewSceneFor('livingEarth'),
      life,
      finaleReady: true,
      phenomena: [],
      traces: 0,
      surge: null,
    });
  });
});

describe('startTransitionPreview', () => {
  let order: string[];
  const deps = () => ({
    // Anota qué escena había cuando se pidió la secuencia.
    play: jest.fn(() => {
      order.push(`play:${era()}`);
      useUiStore.getState().setSequence('galaxy');
    }),
    emit: jest.fn(),
  });
  beforeEach(() => {
    jest.useFakeTimers();
    resetUiStore();
    order = [];
    stopTransitionPreview();
  });
  afterEach(() => {
    stopTransitionPreview();
    jest.useRealTimers();
  });

  it('shows the origin first and plays with the destination live, until the end of the sequence', () => {
    const d = deps();
    startTransitionPreview('galaxy', d);
    expect(era()).toBe('stellar');
    expect(d.play).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1000);
    expect(d.play).toHaveBeenCalledTimes(1);
    // El evento de la secuencia sale antes que la escena nueva (como en la compra real).
    expect(order).toEqual(['play:stellar']);
    expect(era()).toBe('galactic');
    jest.advanceTimersByTime(60_000);
    // La secuencia no terminó: la escena destino sigue.
    expect(era()).toBe('galactic');
  });

  it('keeps the destination a few seconds after the sequence ends and then clears', () => {
    const d = deps();
    startTransitionPreview('galaxy', d);
    jest.advanceTimersByTime(1000);
    useUiStore.getState().setSequence(null);
    jest.advanceTimersByTime(TRANSITION_HOLD_MS - 100);
    expect(era()).toBe('galactic');
    jest.advanceTimersByTime(200);
    expect(useTransitionPreview.getState().scene).toBeNull();
    expect(d.emit).toHaveBeenCalledWith({ type: 'dissolve' });
  });

  it('warms up the deep program in a calm stellar frame when the origin is a classic era', () => {
    const d = deps();
    startTransitionPreview('darkAges', d);
    expect(era()).toBe('stellar');
    jest.advanceTimersByTime(1000);
    expect(d.play).toHaveBeenCalledTimes(1);
    expect(order).toEqual(['play:nucleosynthesis']);
    expect(era()).toBe('stellar');
  });

  it('shows the origin and the destination of the era that precedes, not the player one', () => {
    for (const [kind, { from }] of Object.entries(TRANSITION_ROUTES)) {
      stopTransitionPreview();
      startTransitionPreview(kind as keyof typeof TRANSITION_ROUTES, deps());
      jest.advanceTimersByTime(1000);
      expect(order[order.length - 1]).toBe(`play:${from}`);
    }
  });

  it('still releases the scene if a sequence was already running when the preview played', () => {
    useUiStore.getState().setSequence('galaxy');
    const d = deps();
    startTransitionPreview('galaxy', d);
    jest.advanceTimersByTime(1000);
    // `setSequence` ignora el valor repetido: el suscriptor nunca vio el cambio.
    useUiStore.getState().setSequence(null);
    jest.advanceTimersByTime(TRANSITION_HOLD_MS + 100);
    expect(useTransitionPreview.getState().scene).toBeNull();
  });

  const scene = () => useTransitionPreview.getState().scene;

  it('goes from the Earth without life to the living one in the ending', () => {
    const d = deps();
    startTransitionPreview('finale', d);
    expect(scene()).toEqual(finaleSceneFor(0));
    jest.advanceTimersByTime(1000);
    expect(d.play).toHaveBeenCalledTimes(1);
    expect(scene()).toEqual(finaleSceneFor(1));
  });

  it('starts the ending from the life the game already has', () => {
    startTransitionPreview('finale', { ...deps(), originLife: 1 });
    expect(scene()).toEqual(finaleSceneFor(1));
  });

  it('releases the scene as soon as the ending is over or skipped', () => {
    const d = deps();
    startTransitionPreview('finale', d);
    jest.advanceTimersByTime(1000);
    useUiStore.getState().setSequence(null);
    expect(scene()).toBeNull();
    expect(d.emit).toHaveBeenCalledWith({ type: 'dissolve' });
  });

  it('does not warm up when the origin is already a deep era', () => {
    startTransitionPreview('dawn', deps());
    expect(era()).toBe('galactic');
  });

  it('does not touch the identity preview scene, which a sequence start clears', () => {
    startTransitionPreview('galaxy', deps());
    jest.advanceTimersByTime(1000);
    useIdentityPreview.setState({ scene: null });
    expect(era()).toBe('galactic');
  });

  it('a new preview or stop cancels everything pending', () => {
    const d = deps();
    startTransitionPreview('galaxy', d);
    stopTransitionPreview();
    expect(useTransitionPreview.getState().scene).toBeNull();
    jest.advanceTimersByTime(60_000);
    expect(d.play).not.toHaveBeenCalled();
    const e = deps();
    startTransitionPreview('galaxy', d);
    startTransitionPreview('dawn', e);
    jest.advanceTimersByTime(1000);
    expect(d.play).not.toHaveBeenCalled();
    expect(e.play).toHaveBeenCalledTimes(1);
  });
});
