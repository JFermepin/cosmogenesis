import i18n from '@/i18n';
import { useFxStore } from './fx/fx-store';
import { D, ERAS } from '@/engine';
import { eraResources, gateUpgrades, makeState } from '@/engine/testing';
import { resetGameStore, useGameStore } from '@/store/game-store';
import { setLiveHandler } from '@/store/live-handler';
import { createAppLiveDeps } from './app-live-deps';
import { createLiveHandler, playSequence } from './live-dispatch';
import { finaleSpec } from './live-effects';
import { createScheduler } from './live-schedule';
import { createDirector } from './sequence/director';

jest.mock('@/store/report', () => ({ reportError: jest.fn() }));

let pathname = '/';
const emitVisual = jest.fn();
const feedback = {
  newEra: jest.fn(),
  milestone: jest.fn(),
  bigCrunch: jest.fn(),
  fusionHit: jest.fn(),
  ignite: jest.fn(),
  rumble: jest.fn(),
  stopCrunch: jest.fn(),
  threshold: jest.fn(),
};
let scheduler = createScheduler(jest.fn());

beforeEach(() => {
  jest.useFakeTimers();
  pathname = '/';
  emitVisual.mockClear();
  feedback.newEra.mockClear();
  feedback.milestone.mockClear();
  feedback.bigCrunch.mockClear();
  feedback.threshold.mockClear();
  scheduler = createScheduler(jest.fn());
  resetGameStore();
  setLiveHandler(
    createLiveHandler(
      createAppLiveDeps({
        getPathname: () => pathname,
        getT: () => i18n.t,
        reduceMotion: () => false,
        isAppActive: () => true,
        emitVisual,
        feedback,
        schedule: scheduler.schedule,
      }),
    ),
  );
});

afterEach(() => {
  scheduler.clear();
  setLiveHandler(null);
  jest.useRealTimers();
});

/**
 * Comprar la era `galactic` con heavyElement de sobra alcanza a la vez el hito `stardust`: la era
 * espera 1400 ms. (Fase 6: las eras se compran, ya no se abren solas al juntar el recurso; el
 * hito se saca de la lista a mano para que lo alcance esta misma compra.)
 */
function stardustAndGalaxy() {
  const base = makeState({
    era: 'stellar',
    upgrades: gateUpgrades('stellar'),
    resources: { ...eraResources('stellar'), heavyElement: D(ERAS.galactic.cost!.amount).add(2) },
    starsProduced: 10_000,
    generators: { dwarfGalaxy: 1 },
  });
  // `galaxyEra` ya estaba: si no, su título también se metería en la fila.
  const milestones = base.milestones.filter((m) => m !== 'stardust');
  resetGameStore({ ...base, milestones: [...milestones, 'galaxyEra'] });
  useGameStore.getState().buyEra('galactic');
}

const hasEraNotice = () =>
  useGameStore.getState().notices.some((n) => n.kind === 'era' && n.id === 'galactic');

describe('live handler wiring', () => {
  it('animates the deferred era and queues no notice while it stays live', () => {
    stardustAndGalaxy();
    expect(feedback.milestone).toHaveBeenCalledWith('stardust');
    expect(feedback.newEra).not.toHaveBeenCalled();
    jest.advanceTimersByTime(3000);
    expect(feedback.newEra).toHaveBeenCalledWith('galactic');
    expect(hasEraNotice()).toBe(false);
  });

  it('re-queues the era notice when a modal opens before the deferred step', () => {
    stardustAndGalaxy();
    useGameStore.setState((s) => ({ notices: [...s.notices, { kind: 'saveCorrupted' }] }));
    jest.advanceTimersByTime(1400);
    // El título de la era espera al del hito (3000 ms): ahí falla y re-encola su aviso.
    jest.advanceTimersByTime(3000);
    expect(feedback.newEra).not.toHaveBeenCalled();
    expect(hasEraNotice()).toBe(true);
  });

  it('a Big Crunch discards the deferred steps of the old universe', () => {
    stardustAndGalaxy();
    useGameStore.getState().bigCrunch();
    expect(feedback.bigCrunch).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(5000);
    expect(feedback.newEra).not.toHaveBeenCalled();
    expect(hasEraNotice()).toBe(false);
  });

  it('animates nothing outside the Universe tab and notices come out as usual', () => {
    pathname = '/settings';
    stardustAndGalaxy();
    jest.advanceTimersByTime(5000);
    expect(emitVisual).not.toHaveBeenCalled();
    expect(feedback.milestone).not.toHaveBeenCalled();
    expect(feedback.newEra).not.toHaveBeenCalled();
    const { notices } = useGameStore.getState();
    expect(notices).toContainEqual({ kind: 'era', id: 'galactic' });
    expect(notices).toContainEqual({ kind: 'milestone', id: 'stardust' });
  });
});

describe('live titles with the real translations', () => {
  const titles = () => {
    const { items, waitingTitles } = useFxStore.getState();
    return [
      ...items.flatMap((i) => (i.kind === 'title' ? [i.text] : [])),
      ...waitingTitles.flatMap((w) => (w.item.kind === 'title' ? [w.item.text] : [])),
    ];
  };

  it.each(['es', 'en'] as const)('shows no raw keys in %s', async (lng) => {
    await i18n.changeLanguage(lng);
    useFxStore.setState({ items: [], waitingTitles: [] });
    stardustAndGalaxy();
    jest.advanceTimersByTime(3000);
    useGameStore.getState().bigCrunch();
    const shown = titles();
    // Hito y era; el título del Big Bang sale ahora en la detonación.
    expect(shown.length).toBeGreaterThanOrEqual(2);
    for (const text of shown) {
      expect(text).not.toMatch(/fx\.|era\.|journal\./);
    }
    await i18n.changeLanguage('es');
  });
});

describe('title subtitle', () => {
  it('translates the time label of the era named by the cue', () => {
    useFxStore.setState({ items: [], waitingTitles: [] });
    const deps = createAppLiveDeps({
      getPathname: () => '/',
      getT: () => i18n.getFixedT('es'),
      reduceMotion: () => false,
      isAppActive: () => true,
      emitVisual,
      feedback,
      schedule: scheduler.schedule,
    });
    deps.title({ key: 'fx.bigBang', subtitleEra: 'quantum' });
    const [item] = useFxStore.getState().items;
    expect(item.kind === 'title' && item.subtitle).toBe(i18n.getFixedT('es')('era.quantum.time'));
  });
});

describe('rolling time labels', () => {
  it('shows the recombination label between the two eras, in both languages', () => {
    for (const lng of ['es', 'en'] as const) {
      useFxStore.setState({ timeLabels: null });
      const t = i18n.getFixedT(lng);
      const deps = createAppLiveDeps({
        getPathname: () => '/',
        getT: () => t,
        reduceMotion: () => false,
        isAppActive: () => true,
        emitVisual,
        feedback,
        schedule: scheduler.schedule,
      });
      deps.timeLabels?.show(['nucleosynthesis', 'recombination', 'stellar']);
      expect(useFxStore.getState().timeLabels?.labels).toEqual([
        t('era.nucleosynthesis.time'),
        t('transition.recombinationTime'),
        t('era.stellar.time'),
      ]);
      expect(t('transition.recombinationTime')).toBe(
        lng === 'es' ? '380.000 años' : '380,000 years',
      );
    }
  });
});

describe('autobuy celebration wiring', () => {
  it('plays the threshold feedback and adds the title', () => {
    useFxStore.setState({ items: [], waitingTitles: [] });
    const state = makeState({
      upgrades: ['selfSustainingVacuum'],
      resources: { energy: 1e6 },
      generators: { fluctuation: 9 },
    });
    // Con el hito de la primera compra ya alcanzado, su título no tapa la celebración.
    resetGameStore({ ...state, milestones: [...state.milestones, 'firstQuark'] });
    useGameStore.getState().advance(0.1);
    // La autocompra compra de a muchas: una sola celebración, la del umbral más alto.
    expect(feedback.threshold).toHaveBeenCalledTimes(1);
    const { items } = useFxStore.getState();
    expect(items.some((i) => i.kind === 'title' && i.tone === 'threshold')).toBe(true);
  });
});

describe('the titles and the clock of the ending', () => {
  const appDeps = () =>
    createAppLiveDeps({
      getPathname: () => '/',
      getT: () => i18n.t,
      reduceMotion: () => false,
      isAppActive: () => true,
      emitVisual,
      feedback,
      schedule: scheduler.schedule,
    });

  it.each(['fx.today', 'fx.youAreHere'] as const)('translates %s as an era title', (key) => {
    useFxStore.setState({ items: [], waitingTitles: [] });
    appDeps().title({ key });
    expect(useFxStore.getState().items).toEqual([
      expect.objectContaining({ kind: 'title', text: i18n.t(key), tone: 'era' }),
    ]);
  });

  it('turns the cosmic clock on and off', () => {
    const { timeLabels } = appDeps();
    timeLabels!.clock!(true);
    expect(useFxStore.getState().cosmicClock).toBe(true);
    timeLabels!.clock!(false);
    expect(useFxStore.getState().cosmicClock).toBe(false);
  });
});

describe('closing the ending', () => {
  function play(reduce = false) {
    const director = createDirector({
      schedule: scheduler.schedule,
      clear: scheduler.clear,
      emit: emitVisual,
      setSequence: jest.fn(),
      lowerSheet: jest.fn(),
      reduceMotion: () => reduce,
      onFinish: () => useFxStore.getState().hideTimeLabels(),
      now: () => mono,
    });
    const deps = createAppLiveDeps({
      getPathname: () => '/',
      getT: () => i18n.t,
      reduceMotion: () => reduce,
      isAppActive: () => true,
      emitVisual,
      feedback,
      schedule: scheduler.schedule,
    });
    playSequence(director, finaleSpec(reduce), deps);
    return director;
  }
  let mono = 0;
  const advance = (ms: number) => {
    mono += ms;
    jest.advanceTimersByTime(ms);
  };
  const titles = () => useFxStore.getState().items.filter((i) => i.kind === 'title');
  const other = { kind: 'title' as const, text: 'otro', tone: 'milestone' as const, size: 38 };

  beforeEach(() => {
    mono = 0;
    useFxStore.setState({ items: [], waitingTitles: [] });
  });

  it('takes its title off the screen when skipped, and only its own', () => {
    const director = play();
    useFxStore.getState().add(other);
    advance(16000);
    expect(titles().map((i) => i.text)).toContain(i18n.t('fx.today'));
    director.skip();
    expect(titles().map((i) => i.text)).toEqual(['otro']);
  });

  it('also drops its title still waiting for a turn', () => {
    const director = play();
    useFxStore.getState().add(other);
    useFxStore.getState().add(other);
    advance(16000);
    expect(useFxStore.getState().waitingTitles).toHaveLength(1);
    director.skip();
    expect(useFxStore.getState().waitingTitles).toEqual([]);
  });

  it('keeps "Hoy" with reduced motion: it outlasts the fade', () => {
    play(true);
    advance(500);
    expect(titles().map((i) => i.text)).toEqual([i18n.t('fx.today')]);
  });

  it('leaves no clock or labels behind when the late closing cue is dropped', () => {
    const director = play();
    advance(9900);
    expect(useFxStore.getState().cosmicClock).toBe(true);
    // La app vuelve de segundo plano mucho después: los timers atrasados corren en tanda.
    mono = 100_000;
    jest.advanceTimersByTime(40_000);
    expect(director.active()).toBeNull();
    expect(useFxStore.getState().cosmicClock).toBe(false);
    expect(useFxStore.getState().timeLabels).toBeNull();
    expect(titles()).toEqual([]);
  });
});
