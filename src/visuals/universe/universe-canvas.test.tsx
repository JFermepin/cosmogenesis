// El canvas de "Mi universo": el bucle, la pausa con la app en segundo plano, los reportes y la liberación.
// El renderer se reemplaza (tiene sus propias pruebas): acá se mira cuándo se lo llama y con qué.
import { AppState } from 'react-native';
import { render, type RenderResult } from '@testing-library/react-native';

const mockFrame = {
  callback: null as null | ((info: { timestamp: number }) => void),
  active: false,
};
const mockCanvas: { onSize: { value: unknown; set(v: unknown): void } | null } = { onSize: null };
const mockPictures: unknown[] = [];

jest.mock('react-native-reanimated', () => {
  const { useRef } = require('react');
  const shared = (initial: unknown) => {
    const s = {
      value: initial,
      get: () => s.value,
      set: (next: unknown) => {
        s.value = next;
      },
    };
    return s;
  };
  return {
    __esModule: true,
    makeMutable: shared,
    useSharedValue: (initial: unknown) => {
      const ref = useRef(null);
      if (ref.current === null) ref.current = shared(initial);
      return ref.current;
    },
    useFrameCallback: (callback: (info: { timestamp: number }) => void) => {
      mockFrame.callback = callback;
      const ref = useRef({
        setActive: (on: boolean) => {
          mockFrame.active = on;
        },
      });
      return ref.current;
    },
  };
});
jest.mock('react-native-worklets', () => ({
  scheduleOnUI: (fn: () => void) => fn(),
  scheduleOnRN: (fn: (...args: unknown[]) => void, ...args: unknown[]) => fn(...args),
}));
jest.mock('@shopify/react-native-skia', () => {
  const { View } = require('react-native');
  return {
    __esModule: true,
    Canvas: (props: { onSize: never; children: unknown }) => {
      mockCanvas.onSize = props.onSize;
      return <View>{props.children as never}</View>;
    },
    Picture: (props: { picture: unknown }) => {
      mockPictures.push(props.picture);
      return null;
    },
    Skia: {
      PictureRecorder: () => ({
        beginRecording: () => ({ drawColor: () => {} }),
        finishRecordingAsPicture: () => 'empty',
      }),
      Color: (hex: string) => hex,
    },
  };
});
jest.mock('./scene-renderer', () => ({
  createSceneRenderer: jest.fn(() => ({ id: 'renderer' })),
  renderScene: jest.fn(() => 'picture'),
  commitScene: jest.fn(),
  takeSceneFailure: jest.fn(() => null),
  disposeSceneRenderer: jest.fn(),
}));
jest.mock('@/store/report', () => ({ reportError: jest.fn() }));

import { makeMutable } from 'react-native-reanimated';
import { reportError } from '@/store/report';
import { renderConfig, sceneInput, visualQueue } from '../visual-bus';
import {
  commitScene,
  createSceneRenderer,
  disposeSceneRenderer,
  renderScene,
  takeSceneFailure,
} from './scene-renderer';
import { UniverseCanvas } from './universe-canvas';

const AREA = { x: 0, y: 80, width: 360, height: 300 };
let changeAppState: (state: string) => void;
const removeListener = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  mockFrame.callback = null;
  mockFrame.active = false;
  mockPictures.length = 0;
  Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true });
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((_type: string, fn: never) => {
    changeAppState = fn;
    return { remove: removeListener };
  }) as never);
});

async function open(still = false) {
  const pos = makeMutable(2);
  const area = makeMutable(AREA);
  const view: RenderResult = await render(
    <UniverseCanvas
      scenes={['bigBang', 'quantum', 'stellar']}
      pos={pos}
      area={area}
      still={still}
      active
    />,
  );
  mockCanvas.onSize!.set({ width: 360, height: 640 });
  let timestamp = 0;
  const tick = (n = 1) => {
    for (let i = 0; i < n; i++) {
      timestamp += 1000 / 60;
      mockFrame.callback!({ timestamp });
    }
  };
  return { view, pos, area, tick };
}

describe('UniverseCanvas', () => {
  it('draws with what it is given and the quality of the main canvas', async () => {
    const { tick } = await open(true);
    expect(mockFrame.active).toBe(true);
    tick();
    expect(createSceneRenderer).toHaveBeenCalledTimes(1);
    expect(renderScene).toHaveBeenLastCalledWith(
      { id: 'renderer' },
      expect.any(Number),
      expect.objectContaining({
        scenes: ['bigBang', 'quantum', 'stellar'],
        pos: 2,
        area: AREA,
        width: 360,
        height: 640,
        config: renderConfig.get(),
        still: true,
      }),
    );
    expect(commitScene).toHaveBeenCalledWith({ id: 'renderer' }, 'picture');
  });

  it('waits for its size', async () => {
    await open();
    mockCanvas.onSize!.set({ width: 0, height: 0 });
    mockFrame.callback!({ timestamp: 16 });
    expect(renderScene).not.toHaveBeenCalled();
  });

  it('does not commit a frame that was not due', async () => {
    jest.mocked(renderScene).mockReturnValueOnce(null);
    const { tick } = await open();
    tick();
    expect(commitScene).not.toHaveBeenCalled();
  });

  it('stops in the background and starts again', async () => {
    await open();
    Object.defineProperty(AppState, 'currentState', { value: 'background', configurable: true });
    changeAppState('background');
    expect(mockFrame.active).toBe(false);
    Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true });
    changeAppState('active');
    expect(mockFrame.active).toBe(true);
  });

  it('stops while another screen covers it', async () => {
    const { view, pos, area } = await open();
    const canvas = (active: boolean) => (
      <UniverseCanvas
        scenes={['bigBang', 'quantum', 'stellar']}
        pos={pos}
        area={area}
        still={false}
        active={active}
      />
    );
    await view.rerender(canvas(false));
    expect(mockFrame.active).toBe(false);
    // Volver del segundo plano no lo despierta si sigue tapado.
    changeAppState('active');
    expect(mockFrame.active).toBe(false);
    await view.rerender(canvas(true));
    expect(mockFrame.active).toBe(true);
  });

  it('reports a scene that did not compile and keeps drawing', async () => {
    jest.mocked(takeSceneFailure).mockReturnValueOnce('stellar');
    const { tick } = await open();
    tick(3);
    expect(reportError).toHaveBeenCalledTimes(1);
    expect(reportError).toHaveBeenCalledWith('universe scene shader failed to compile', {
      scene: 'stellar',
    });
    expect(renderScene).toHaveBeenCalledTimes(3);
  });

  it('stops drawing and reports once if the renderer fails', async () => {
    jest.mocked(renderScene).mockImplementationOnce(() => {
      throw new Error('boom');
    });
    const { tick } = await open();
    tick(3);
    expect(reportError).toHaveBeenCalledTimes(1);
    expect(reportError).toHaveBeenCalledWith('universe canvas failed', { error: 'Error: boom' });
    expect(renderScene).toHaveBeenCalledTimes(1);
  });

  it('leaves the plain background if the renderer fails mid-session', async () => {
    const { tick } = await open();
    tick();
    const shown = mockPictures[0] as { value: unknown };
    expect(shown.value).toBe('picture');
    jest.mocked(renderScene).mockImplementationOnce(() => {
      throw new Error('boom');
    });
    tick();
    expect(shown.value).toBe('empty');
  });

  it('frees the renderer when it closes and draws no more', async () => {
    const { view, tick } = await open();
    tick();
    await view.unmount();
    expect(disposeSceneRenderer).toHaveBeenCalledWith({ id: 'renderer' });
    expect(removeListener).toHaveBeenCalled();
    tick();
    expect(renderScene).toHaveBeenCalledTimes(1);
  });

  it('does not touch the input or the queue of the main canvas', async () => {
    const input = sceneInput.get();
    const queue = visualQueue.get();
    const setInput = jest.spyOn(sceneInput, 'set');
    const setQueue = jest.spyOn(visualQueue, 'set');
    const { tick } = await open();
    tick(5);
    expect(sceneInput.get()).toBe(input);
    expect(visualQueue.get()).toBe(queue);
    expect(setInput).not.toHaveBeenCalled();
    expect(setQueue).not.toHaveBeenCalled();
  });
});
