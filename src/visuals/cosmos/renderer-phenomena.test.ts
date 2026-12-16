// Las conexiones del renderer con los fenómenos: a qué cuadrante va un estallido y qué fenómenos
// siguen los relojes (los del `input` vivo, no los de una escena congelada). Skia se reemplaza por
// un doble que acepta todo: lo que se mira son los uniformes que el renderer le entrega al shader.
jest.mock('@shopify/react-native-skia', () => {
  const make = (): unknown =>
    new Proxy(function () {}, {
      get: (_t, key) => {
        if (key === '__esModule') return true;
        if (key === Symbol.toPrimitive) return () => 0;
        return make();
      },
      apply: () => make(),
      construct: () => ({}),
    });
  return make();
});

import { PHENOMENON_SLOTS } from '@/engine';
import { IDENTITY_UNIFORM_AT, IDENTITY_UNIFORM_FLOATS, PHEN_UNIFORM_AT } from './scene-shader';
import { phenLaneAt, phenLaneBt } from './layers/phenomenon';
import { INITIAL_SCENE_INPUT, type SceneInput, type ScenePhenomenon } from './types';
import { createCosmosRenderer, renderCosmos } from './renderer';
import { pushEvent, type EventQueue } from '../visual-events';

const CONFIG = { surface: 0, pixelDp: 4, bgFps: 60, particles: 8 } as never;
const LAYOUT = {
  width: 360,
  height: 640,
  density: 1,
  zoneX: 0,
  zoneY: 0,
  zoneWidth: 360,
  zoneHeight: 640,
};

const phenomenon = (slot: number, id: number, elapsed = 2): ScenePhenomenon => ({
  era: 'quantum',
  slot,
  x: 0.25 + 0.5 * (slot % 2),
  y: 0.3 + 0.4 * Math.floor(slot / 2),
  id,
  seconds: 10,
  elapsed,
});
const sceneWith = (...phenomena: ScenePhenomenon[]): SceneInput => ({
  ...INITIAL_SCENE_INPUT,
  phenomena,
});

/** Un renderer con el shader espiado: cada `makeShader` guarda una copia de los uniformes. */
function harness() {
  const r = createCosmosRenderer(8, 0);
  const frames: number[][] = [];
  (r as { effect: unknown }).effect = {
    makeShader: (u: number[]) => {
      frames.push([...u]);
      return { dispose: () => {} };
    },
    dispose: () => {},
  };
  let queue: EventQueue = { nextId: 1, items: [] };
  let now = 1000;
  const frame = (input: SceneInput) => {
    now += 100;
    renderCosmos(r, now, CONFIG, LAYOUT, input, [], queue, 16);
    return frames[frames.length - 1];
  };
  const push = (event: Parameters<typeof pushEvent>[1]) => {
    queue = pushEvent(queue, event);
  };
  return { r, frame, push, now: () => now };
}

const lane = (u: number[], lane: number) => {
  const a = phenLaneAt(PHEN_UNIFORM_AT, lane);
  const b = phenLaneBt(PHEN_UNIFORM_AT, lane);
  return { a: u.slice(a, a + 4), b: u.slice(b, b + 4) };
};

describe('renderer phenomena wiring', () => {
  it('draws each phenomenon in the lane of its own quadrant', () => {
    const { frame } = harness();
    const u = frame(sceneWith(phenomenon(1, 11), phenomenon(3, 13)));
    expect(lane(u, 0).a[2]).toBe(0);
    expect(lane(u, 1).a[2]).toBeGreaterThan(0);
    expect(lane(u, 2).a[2]).toBe(0);
    expect(lane(u, 3).a[2]).toBeGreaterThan(0);
  });

  it('a burst goes to the quadrant of the event, not to the first one', () => {
    const { frame, push } = harness();
    frame(sceneWith());
    push({ type: 'phenomenonCaught', era: 'quantum', x: 100, y: 200, slot: 2 });
    const u = frame(sceneWith());
    for (let slot = 0; slot < PHENOMENON_SLOTS; slot++) {
      const burst = lane(u, PHENOMENON_SLOTS + slot).a[3];
      if (slot === 2) expect(burst).toBeGreaterThan(0);
      else expect(burst).toBe(0);
    }
  });

  it('ignores a burst for a quadrant that does not exist without breaking the frame', () => {
    const { frame, push } = harness();
    frame(sceneWith());
    push({ type: 'phenomenonCaught', era: 'quantum', x: 100, y: 200, slot: 9 });
    const u = frame(sceneWith());
    for (let l = PHENOMENON_SLOTS; l < 2 * PHENOMENON_SLOTS; l++) expect(lane(u, l).a[3]).toBe(0);
  });

  it('follows the clocks of the live input, not of a frozen scene', () => {
    const { r, frame } = harness();
    const old = sceneWith(phenomenon(1, 4));
    frame(old);
    // La escena queda congelada con el viejo; el juego ya tiene otro en el mismo cuadrante.
    r.frozen = { input: old, actors: [], until: Infinity };
    const live = sceneWith(phenomenon(1, 5, 0.3));
    frame(live);
    expect(r.phens[1].id).toBe(5);
    expect(r.livePhens).toBe(live.phenomena);
    expect(r.livePhens[0].id).toBe(5);
  });
});

describe('renderer wiring of the upgrades with identity', () => {
  const block = (u: number[]) =>
    u.slice(IDENTITY_UNIFORM_AT, IDENTITY_UNIFORM_AT + IDENTITY_UNIFORM_FLOATS);
  const with_ = (over: Partial<SceneInput>): SceneInput => ({ ...INITIAL_SCENE_INPUT, ...over });

  it('a catch that leaves an echo opens the pores from the bubble to it, in cells', () => {
    const { frame, push } = harness();
    const scene = with_({ layers: ['foamCascade'] });
    expect(block(frame(scene))[4]).toBe(0);
    const echo = { x: 280, y: 440 };
    push({ type: 'phenomenonCaught', era: 'quantum', x: 100, y: 200, slot: 0, echo });
    const b = block(frame(scene));
    expect(b[4]).toBeGreaterThan(0);
    expect(b.slice(8, 12)).toEqual([25, 50, 70, 110]);
  });

  it('a catch without echo does not', () => {
    const { frame, push } = harness();
    const scene = with_({ layers: ['foamCascade'] });
    frame(scene);
    push({ type: 'phenomenonCaught', era: 'quantum', x: 100, y: 200, slot: 0 });
    expect(block(frame(scene))[4]).toBe(0);
  });

  it('the ember of a caught fusion flash is born where it was caught', () => {
    const { frame, push } = harness();
    const scene = (traces: number) =>
      with_({ era: 'nucleosynthesis', layers: ['primordialLithium'], traces });
    frame(scene(2));
    push({ type: 'phenomenonCaught', era: 'nucleosynthesis', x: 200, y: 320, slot: 0 });
    frame(scene(3));
    expect(block(frame(scene(3))).slice(12 + 6, 12 + 8)).toEqual([50, 80]);
  });

  it('the surge reaches the shader on its own clock', () => {
    const { frame } = harness();
    const scene = with_({
      era: 'stellar',
      stage: 'stellar',
      layers: ['starburst'],
      surge: { endsAt: 50, left: 20, total: 20 },
    });
    frame(scene);
    for (let i = 0; i < 8; i++) frame(scene);
    expect(block(frame(scene))[6]).toBeGreaterThan(0.8);
    expect(block(frame({ ...scene, surge: null }))[6]).toBe(0);
  });
});
