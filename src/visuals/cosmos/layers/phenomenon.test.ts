import { INITIAL_SCENE_INPUT, type SceneInput } from '../types';
import { PHENOMENON_SLOTS, tick, type GameState } from '@/engine';
import { makeState } from '@/engine/testing';
import { sceneInputFrom, scenePhenomena } from '../../scene-input';
import { PHEN_LANES, PHEN_UNIFORM_FLOATS, SCENE_IDS } from '../scene-shader';
import {
  PHENOMENON_BURST_SECONDS,
  createPhenomenonTrack,
  fillPhenomenonUniforms,
  phenLaneAt,
  phenLaneBt,
  syncPhenomenonClock,
  phenomenonLife,
  startPhenomenonBurst,
} from './phenomenon';

const FLAGS = { dimmed: false, reduceMotion: false, shake: true };
const geo = { zx: 10, zy: 20, zw: 100, zh: 200, cell: 4 };
const AT = 3;
const withPhenomenon = (id = 7, seconds = 10, elapsed?: number): SceneInput => ({
  ...INITIAL_SCENE_INPUT,
  phenomena: [{ era: 'quantum', slot: 0, x: 0.5, y: 0.25, id, seconds, elapsed }],
});
const fresh = () => new Array<number>(AT + PHEN_UNIFORM_FLOATS + 3).fill(5);
/** Un seguimiento por cuadrante, como el renderer. */
const tracks = () => Array.from({ length: PHENOMENON_SLOTS }, createPhenomenonTrack);
/** Los cuatro floats de phenA / phenB de un carril: el vivo del cuadrante 0 es el carril 0 y su estallido, el carril `PHENOMENON_SLOTS`. */
const A = (u: number[], lane = 0) => u.slice(phenLaneAt(AT, lane), phenLaneAt(AT, lane) + 4);
const B = (u: number[], lane = 0) => u.slice(phenLaneBt(AT, lane), phenLaneBt(AT, lane) + 4);
const BURST = PHENOMENON_SLOTS;
/** El bloque sin ningún fenómeno: todo en 0 y la escena en -9 en cada carril. */
const emptyBlock = (): number[] => {
  const block = new Array<number>(PHEN_UNIFORM_FLOATS).fill(0);
  for (let lane = 0; lane < PHEN_LANES; lane++) block[4 * PHEN_LANES + 4 * lane] = -9;
  return block;
};

describe('phenomenonLife', () => {
  it('fades in, holds, fades out over the second half and is 0 outside its life', () => {
    expect(phenomenonLife(-1, 10)).toBe(0);
    expect(phenomenonLife(0, 10)).toBe(0);
    expect(phenomenonLife(0.3, 10)).toBeCloseTo(0.5);
    expect(phenomenonLife(3, 10)).toBe(1);
    expect(phenomenonLife(7.5, 10)).toBeCloseTo(0.5);
    expect(phenomenonLife(10, 10)).toBe(0);
    expect(phenomenonLife(1, 0)).toBe(0);
  });
});

describe('fillPhenomenonUniforms', () => {
  it('writes only its block and tags it -9 with no phenomenon', () => {
    const u = fresh();
    fillPhenomenonUniforms(u, AT, tracks(), geo, INITIAL_SCENE_INPUT, 1, false, 1);
    expect(u.slice(0, AT)).toEqual([5, 5, 5]);
    expect(u.slice(AT + PHEN_UNIFORM_FLOATS)).toEqual([5, 5, 5]);
    expect(u.slice(AT, AT + PHEN_UNIFORM_FLOATS)).toEqual(emptyBlock());
  });

  it('places the phenomenon in cells inside the zone and fades it in from when it was seen', () => {
    const track = tracks();
    const u = fresh();
    fillPhenomenonUniforms(u, AT, track, geo, withPhenomenon(), 100, false, 1);
    // A 0,3 s de 0,6 s de fade-in: la mitad de la vida.
    fillPhenomenonUniforms(u, AT, track, geo, withPhenomenon(), 100.3, false, 1);
    expect(A(u)[0]).toBe(10 + 0.5 * 100);
    expect(A(u)[1]).toBe(20 + 0.25 * 200);
    expect(A(u)[2]).toBeCloseTo(0.5);
    expect(B(u)[0]).toBe(SCENE_IDS.quantum);
    expect(B(u)[1]).toBe(0);
    expect(B(u)[2]).toBeGreaterThan(0);
    expect(B(u)[3]).toBeCloseTo(0.3);
    fillPhenomenonUniforms(u, AT, track, geo, withPhenomenon(), 103, false, 1);
    expect(A(u)[2]).toBe(1);
    expect(B(u)[3]).toBeCloseTo(3);
  });

  it('a new id starts a new life', () => {
    const track = tracks();
    const u = fresh();
    fillPhenomenonUniforms(u, AT, track, geo, withPhenomenon(1), 100, false, 1);
    fillPhenomenonUniforms(u, AT, track, geo, withPhenomenon(2), 150, false, 1);
    // Dentro del fade-in del nuevo: si no se reiniciara, tendría 50 s de edad y vida 0.
    fillPhenomenonUniforms(u, AT, track, geo, withPhenomenon(2), 150.3, false, 1);
    expect(B(u)[3]).toBeCloseTo(0.3);
    expect(A(u)[2]).toBeCloseTo(0.5);
  });

  it('draws a first phenomenon whatever its id, including -1 and 0 (the preview ids)', () => {
    for (const id of [-1, 0, -2, 5]) {
      const u = fresh();
      fillPhenomenonUniforms(u, AT, tracks(), geo, withPhenomenon(id, 10, 1), 100, false, 1);
      expect(A(u)[2]).toBeGreaterThan(0);
      expect(B(u)[3]).toBeCloseTo(1);
    }
  });

  it('draws a preview of another era over the scene, but never a real one', () => {
    const base = { ...INITIAL_SCENE_INPUT, era: 'quantum' as const };
    const of = (preview: boolean): SceneInput => ({
      ...base,
      phenomena: [
        { era: 'stellar', slot: 0, x: 0.5, y: 0.25, id: 3, seconds: 10, elapsed: 1, preview },
      ],
    });
    const u = fresh();
    fillPhenomenonUniforms(u, AT, tracks(), geo, of(true), 100, false, 1);
    expect(A(u)[2]).toBeGreaterThan(0);
    expect(B(u)[0]).toBe(SCENE_IDS.quantum);
    expect(B(u)[1]).toBe(2);
    fillPhenomenonUniforms(u, AT, tracks(), geo, of(false), 100, false, 1);
    expect(u.slice(AT, AT + PHEN_UNIFORM_FLOATS)).toEqual(emptyBlock());
  });

  it('starts a phenomenon with what it already showed in game time', () => {
    const u = fresh();
    fillPhenomenonUniforms(u, AT, tracks(), geo, withPhenomenon(9, 10, 4), 500, false, 1);
    expect(B(u)[3]).toBeCloseTo(4);
    expect(A(u)[2]).toBe(1);
  });

  it('re-syncs the life when a refreshed scene carries a different elapsed', () => {
    const track = tracks();
    const u = fresh();
    fillPhenomenonUniforms(u, AT, track, geo, withPhenomenon(4, 10, 0), 100, false, 1);
    // El canvas estuvo pausado: el reloj llegó a 120 y la escena trae lo que el juego ya mostró.
    fillPhenomenonUniforms(u, AT, track, geo, withPhenomenon(4, 10, 8), 120, false, 1);
    expect(B(u)[3]).toBeCloseTo(8);
    // A los 8 s de 10, en su segunda mitad: ni brillo pleno ni cero.
    expect(A(u)[2]).toBeCloseTo(0.4);
    fillPhenomenonUniforms(u, AT, track, geo, withPhenomenon(4, 10, 8), 121, false, 1);
    expect(B(u)[3]).toBeCloseTo(9);
  });

  it('keeps its own clock while elapsed does not change, even if the scene is old', () => {
    const track = tracks();
    const u = fresh();
    fillPhenomenonUniforms(u, AT, track, geo, withPhenomenon(4, 10, 2), 100, false, 1);
    fillPhenomenonUniforms(u, AT, track, geo, withPhenomenon(4, 10, 2), 105, false, 1);
    // Nació 2 s antes de verse (98): a los 105 lleva 7.
    expect(B(u)[3]).toBeCloseTo(7);
  });

  it('ignores a refreshed elapsed that differs by less than half a second', () => {
    const track = tracks();
    const u = fresh();
    fillPhenomenonUniforms(u, AT, track, geo, withPhenomenon(4, 10, 2), 100, false, 1);
    // 3 s más tarde el juego dice 5,3: el reloj propio da 5 y la diferencia es de 0,3 s.
    fillPhenomenonUniforms(u, AT, track, geo, withPhenomenon(4, 10, 5.3), 103, false, 1);
    expect(B(u)[3]).toBeCloseTo(5);
  });

  it('expires on its own after its seconds', () => {
    const track = tracks();
    const u = fresh();
    fillPhenomenonUniforms(u, AT, track, geo, withPhenomenon(), 100, false, 1);
    fillPhenomenonUniforms(u, AT, track, geo, withPhenomenon(), 110, false, 1);
    expect(u.slice(AT, AT + PHEN_UNIFORM_FLOATS)).toEqual(emptyBlock());
  });

  it('scales the burst with keep', () => {
    const track = tracks();
    startPhenomenonBurst(track[0], 50, 30, 40, 1);
    const u = fresh();
    fillPhenomenonUniforms(u, AT, track, geo, INITIAL_SCENE_INPUT, 50, false, 0.5);
    expect(A(u, BURST)[3]).toBeCloseTo(0.5);
  });

  it('with reduced motion the live phenomenon stays still and the burst never shows', () => {
    const track = tracks();
    startPhenomenonBurst(track[0], 100, 30, 40, 1);
    const u = fresh();
    fillPhenomenonUniforms(u, AT, track, geo, withPhenomenon(), 100, true, 1);
    fillPhenomenonUniforms(u, AT, track, geo, withPhenomenon(), 103, true, 1);
    expect(A(u)[2]).toBeGreaterThan(0);
    expect(A(u, BURST)[3]).toBe(0);
    expect(B(u)[3]).toBe(0);
  });

  it('a burst has its own lane: the phenomenon of the same quadrant is still drawn at its spot', () => {
    const track = tracks();
    const u = fresh();
    fillPhenomenonUniforms(u, AT, track, geo, withPhenomenon(), 100, false, 1);
    startPhenomenonBurst(track[0], 103, 30, 40, 0);
    fillPhenomenonUniforms(u, AT, track, geo, withPhenomenon(), 103.2, false, 1);
    // El estallido, donde se cazó el anterior...
    expect([A(u, BURST)[0], A(u, BURST)[1], A(u, BURST)[2]]).toEqual([30, 40, 0]);
    expect(A(u, BURST)[3]).toBeGreaterThan(0);
    // ...y el fenómeno vivo, en su lugar y con su vida.
    expect([A(u)[0], A(u)[1]]).toEqual([10 + 0.5 * 100, 20 + 0.25 * 200]);
    expect(A(u)[2]).toBeGreaterThan(0);
    expect(A(u)[3]).toBe(0);
  });

  it('bursts where it was caught, then fades; never with reduced motion', () => {
    const track = tracks();
    startPhenomenonBurst(track[0], 50, 30, 40, 2);
    const u = fresh();
    fillPhenomenonUniforms(u, AT, track, geo, INITIAL_SCENE_INPUT, 50, false, 1);
    expect([A(u, BURST)[0], A(u, BURST)[1], A(u, BURST)[3], B(u, BURST)[1]]).toEqual([
      30, 40, 1, 2,
    ]);
    // Un poco después del final: 50 + 0,9 − 50 da 0,8999… en coma flotante.
    const after = 50 + PHENOMENON_BURST_SECONDS + 0.01;
    fillPhenomenonUniforms(u, AT, track, geo, INITIAL_SCENE_INPUT, after, false, 1);
    expect(A(u, BURST)[3]).toBe(0);
    fillPhenomenonUniforms(u, AT, track, geo, INITIAL_SCENE_INPUT, 50.1, true, 1);
    expect(A(u, BURST)[3]).toBe(0);
  });

  it('is off in the prologue and with keep 0 (transitions)', () => {
    const u = fresh();
    fillPhenomenonUniforms(
      u,
      AT,
      tracks(),
      geo,
      { ...withPhenomenon(), prologue: true },
      3,
      false,
      1,
    );
    expect(A(u)[2]).toBe(0);
    fillPhenomenonUniforms(u, AT, tracks(), geo, withPhenomenon(), 3, false, 0);
    expect(A(u)[2]).toBe(0);
  });

  it('draws nothing when the phenomenon belongs to a later era than the scene', () => {
    const track = tracks();
    const u = fresh();
    // Fenómeno estelar con la escena todavía cuántica: ni brillo ni estallido nuevo.
    const base = withPhenomenon();
    const mismatched = {
      ...base,
      phenomena: [{ ...base.phenomena[0], era: 'stellar' as const }],
    };
    fillPhenomenonUniforms(u, AT, track, geo, mismatched, 100, false, 1);
    fillPhenomenonUniforms(u, AT, track, geo, mismatched, 103, false, 1);
    expect(u.slice(AT, AT + PHEN_UNIFORM_FLOATS)).toEqual(emptyBlock());
    // Con la era de la escena igual a la del fenómeno, vuelve a dibujarse.
    const same = base;
    fillPhenomenonUniforms(u, AT, track, geo, same, 104, false, 1);
    fillPhenomenonUniforms(u, AT, track, geo, same, 106, false, 1);
    expect(A(u)[2]).toBeGreaterThan(0);
  });
});

describe('fillPhenomenonUniforms in the planet scene', () => {
  const planet = (era: 'quantum' | 'nucleosynthesis' | 'stellar'): SceneInput => ({
    ...INITIAL_SCENE_INPUT,
    era: 'planet',
    phenomena: [{ era, slot: 0, x: 0.5, y: 0.25, id: 5, seconds: 10, elapsed: 2 }],
  });

  it('draws the stellar phenomenon over the planet scene, with the cloud look', () => {
    const u = fresh();
    fillPhenomenonUniforms(u, AT, tracks(), geo, planet('stellar'), 100, false, 1);
    expect(A(u)[2]).toBeGreaterThan(0);
    expect(B(u)[0]).toBe(SCENE_IDS.planet);
    expect(B(u)[1]).toBe(2);
  });

  it('keeps drawing a phenomenon of an earlier era, with its own look', () => {
    const u = fresh();
    fillPhenomenonUniforms(u, AT, tracks(), geo, planet('nucleosynthesis'), 100, false, 1);
    expect(A(u)[2]).toBeGreaterThan(0);
    expect(B(u)[1]).toBe(1);
  });

  it('bursts in the planet scene too', () => {
    const track = tracks();
    const u = fresh();
    startPhenomenonBurst(track[0], 100, 12, 34, 2);
    fillPhenomenonUniforms(
      u,
      AT,
      track,
      geo,
      { ...INITIAL_SCENE_INPUT, era: 'planet' },
      100.2,
      false,
      1,
    );
    expect(A(u, BURST)[3]).toBeGreaterThan(0);
    expect(B(u, BURST)[0]).toBe(SCENE_IDS.planet);
    expect(B(u, BURST)[1]).toBe(2);
  });
});

describe('fillPhenomenonUniforms with a phenomenon carried over to a later scene', () => {
  const onNucleosynthesis: SceneInput = {
    ...INITIAL_SCENE_INPUT,
    era: 'nucleosynthesis',
    phenomena: [{ era: 'quantum', slot: 0, x: 0.5, y: 0.25, id: 6, seconds: 10, elapsed: 2 }],
  };

  it('draws the quantum look over the nucleosynthesis scene', () => {
    const u = fresh();
    fillPhenomenonUniforms(u, AT, tracks(), geo, onNucleosynthesis, 100, false, 1);
    expect(A(u)[2]).toBeGreaterThan(0);
    expect(B(u)[0]).toBe(SCENE_IDS.nucleosynthesis);
    expect(B(u)[1]).toBe(0);
  });

  it('bursts with the type of the caught phenomenon over another era scene', () => {
    const track = tracks();
    const u = fresh();
    startPhenomenonBurst(track[0], 100, 12, 34, 0);
    fillPhenomenonUniforms(
      u,
      AT,
      track,
      geo,
      { ...INITIAL_SCENE_INPUT, era: 'stellar' },
      100.2,
      false,
      1,
    );
    expect(A(u, BURST)[3]).toBeGreaterThan(0);
    expect(B(u, BURST)[0]).toBe(SCENE_IDS.stellar);
    expect(B(u, BURST)[1]).toBe(0);
  });
});

describe('fillPhenomenonUniforms with a frozen scene (era cinematic)', () => {
  const sceneAt = (elapsed: number) => withPhenomenon(4, 10, elapsed);
  const liveAt = (elapsed: number) => sceneAt(elapsed).phenomena;

  it('follows the live input, not the frozen scene, when the clock was out of step', () => {
    const track = tracks();
    const u = fresh();
    // Se compra la era a los 2 s de vida del fenómeno: la escena queda congelada con elapsed 2.
    fillPhenomenonUniforms(u, AT, track, geo, sceneAt(2), 100, false, 1, liveAt(2));
    // La cinemática frena el reloj del renderer: pasan 0,8 s mientras el juego llega a 6,4 s.
    fillPhenomenonUniforms(u, AT, track, geo, sceneAt(2), 100.8, false, 1, liveAt(6.4));
    expect(B(u)[3]).toBeCloseTo(6.4);
    // Al soltar la escena congelada no hay salto: la edad sigue su curso.
    fillPhenomenonUniforms(u, AT, track, geo, sceneAt(6.4), 100.9, false, 1, liveAt(6.4));
    expect(B(u)[3]).toBeCloseTo(6.5);
  });

  it('syncs even when keep is 0 or nothing is drawn', () => {
    const track = tracks();
    const u = fresh();
    fillPhenomenonUniforms(u, AT, track, geo, sceneAt(2), 100, false, 1, liveAt(2));
    fillPhenomenonUniforms(u, AT, track, geo, sceneAt(2), 100.8, false, 0, liveAt(6.4));
    expect(u.slice(AT, AT + PHEN_UNIFORM_FLOATS)).toEqual(emptyBlock());
    fillPhenomenonUniforms(u, AT, track, geo, sceneAt(2), 100.9, false, 1, liveAt(6.4));
    expect(B(u)[3]).toBeCloseTo(6.5);
  });

  it('never goes back for an elapsed that is already seen or older', () => {
    const track = tracks();
    const u = fresh();
    fillPhenomenonUniforms(u, AT, track, geo, sceneAt(6.4), 100, false, 1, liveAt(6.4));
    fillPhenomenonUniforms(u, AT, track, geo, sceneAt(2), 100.1, false, 1, liveAt(2));
    expect(B(u)[3]).toBeCloseTo(6.5);
  });
});

describe('fillPhenomenonUniforms with several quadrants', () => {
  const at = (slot: number, id: number, elapsed = 1) => ({
    era: 'quantum' as const,
    slot,
    x: 0.1 + 0.2 * slot,
    y: 0.5,
    id,
    seconds: 10,
    elapsed,
  });
  const scene = (...list: ReturnType<typeof at>[]): SceneInput => ({
    ...INITIAL_SCENE_INPUT,
    phenomena: list,
  });

  it('writes each phenomenon in the lane of its quadrant, with its own clock', () => {
    const track = tracks();
    const u = fresh();
    fillPhenomenonUniforms(u, AT, track, geo, scene(at(2, 11, 4), at(3, 12, 1)), 100, false, 1);
    expect(A(u, 0)[2]).toBe(0);
    expect(A(u, 1)[2]).toBe(0);
    expect(A(u, 2)[0]).toBe(10 + 0.5 * 100);
    expect(B(u, 2)[3]).toBeCloseTo(4);
    expect(B(u, 3)[3]).toBeCloseTo(1);
    // Cada uno avanza por su reloj; un tercero que aparece después arranca de cero.
    fillPhenomenonUniforms(
      u,
      AT,
      track,
      geo,
      scene(at(2, 11, 4), at(3, 12, 1), at(0, 13, 0)),
      102,
      false,
      1,
    );
    expect(B(u, 2)[3]).toBeCloseTo(6);
    expect(B(u, 3)[3]).toBeCloseTo(3);
    expect(B(u, 0)[3]).toBeCloseTo(0);
    expect(B(u, 1)[0]).toBe(-9);
  });

  it('a phenomenon leaving does not move the clocks of the others', () => {
    const track = tracks();
    const u = fresh();
    fillPhenomenonUniforms(u, AT, track, geo, scene(at(0, 1, 2), at(1, 2, 2)), 100, false, 1);
    fillPhenomenonUniforms(u, AT, track, geo, scene(at(1, 2, 2)), 101, false, 1);
    expect(A(u, 0)[2]).toBe(0);
    expect(B(u, 1)[3]).toBeCloseTo(3);
  });

  it('a burst goes to the quadrant of the caught one, even when nothing is left there', () => {
    const track = tracks();
    const u = fresh();
    startPhenomenonBurst(track[3], 100, 30, 40, 1);
    fillPhenomenonUniforms(u, AT, track, geo, scene(at(0, 1)), 100.2, false, 1);
    expect(A(u, PHENOMENON_SLOTS + 3)[3]).toBeGreaterThan(0);
    expect(B(u, PHENOMENON_SLOTS + 3)[1]).toBe(1);
    expect(A(u, PHENOMENON_SLOTS + 0)[3]).toBe(0);
    expect(A(u, 0)[2]).toBeGreaterThan(0);
  });

  it('a new phenomenon in a quadrant that is bursting shows next to the burst', () => {
    const track = tracks();
    const u = fresh();
    fillPhenomenonUniforms(u, AT, track, geo, scene(at(1, 5, 3)), 100, false, 1);
    startPhenomenonBurst(track[1], 100.5, 30, 40, 0);
    // El cazado se va; en el mismo cuadrante aparece otro mientras dura el estallido.
    fillPhenomenonUniforms(u, AT, track, geo, scene(at(1, 6, 0.4)), 100.9, false, 1);
    expect(A(u, PHENOMENON_SLOTS + 1)[3]).toBeGreaterThan(0);
    expect(A(u, 1)[2]).toBeGreaterThan(0);
    expect(B(u, 1)[3]).toBeCloseTo(0.4, 1);
  });

  it('syncs the live clocks of every quadrant even when the scene shows others', () => {
    const track = tracks();
    const u = fresh();
    fillPhenomenonUniforms(u, AT, track, geo, scene(at(0, 1, 2)), 100, false, 1, [at(0, 1, 2)]);
    fillPhenomenonUniforms(u, AT, track, geo, scene(at(0, 1, 2)), 100.8, false, 1, [at(0, 1, 6.4)]);
    expect(B(u, 0)[3]).toBeCloseTo(6.4);
  });
});

describe('fillPhenomenonUniforms when a frozen scene still draws the one that left the quadrant', () => {
  const sceneOf = (id: number, elapsed: number) => withPhenomenon(id, 10, elapsed);

  it('the old one keeps its own clock and fades out; the new one has its real age on unfreeze', () => {
    const track = tracks();
    const u = fresh();
    const old = sceneOf(1, 0);
    fillPhenomenonUniforms(u, AT, track, geo, old, 100, false, 1, old.phenomena);
    fillPhenomenonUniforms(u, AT, track, geo, old, 108, false, 1, sceneOf(1, 8).phenomena);
    // Aparece otro en el mismo cuadrante mientras la escena sigue congelada con el viejo.
    fillPhenomenonUniforms(u, AT, track, geo, old, 108.5, false, 1, sceneOf(2, 0.2).phenomena);
    // El viejo no vuelve a empezar: lleva 8,5 s, ya en su fundido de salida.
    expect(B(u)[3]).toBeCloseTo(8.5);
    expect(A(u)[2]).toBeCloseTo(0.3);
    // Se apaga solo y no reaparece a pleno brillo en los frames siguientes.
    for (const t of [109, 110, 110.5, 111, 112]) {
      fillPhenomenonUniforms(
        u,
        AT,
        track,
        geo,
        old,
        t,
        false,
        1,
        sceneOf(2, 0.2 + t - 108.5).phenomena,
      );
      expect(A(u)[2]).toBe(t >= 110 ? 0 : A(u)[2]);
      if (t < 110) expect(A(u)[2]).toBeLessThan(0.3);
    }
    // Al descongelar, la escena muestra el nuevo con su edad real.
    fillPhenomenonUniforms(
      u,
      AT,
      track,
      geo,
      sceneOf(2, 3.5),
      112,
      false,
      1,
      sceneOf(2, 3.5).phenomena,
    );
    expect(B(u)[3]).toBeCloseTo(3.7);
    expect(A(u)[2]).toBe(1);
  });

  it('a different one drawn that never was live starts from what its scene says it showed', () => {
    const track = tracks();
    const u = fresh();
    fillPhenomenonUniforms(
      u,
      AT,
      track,
      geo,
      sceneOf(5, 4),
      100,
      false,
      1,
      sceneOf(6, 1).phenomena,
    );
    expect(B(u)[3]).toBeCloseTo(4);
    fillPhenomenonUniforms(
      u,
      AT,
      track,
      geo,
      sceneOf(5, 4),
      101,
      false,
      1,
      sceneOf(6, 2).phenomena,
    );
    expect(B(u)[3]).toBeCloseTo(5);
  });
});

describe('fillPhenomenonUniforms after a progress reset (ids repeat with the renderer alive)', () => {
  const quantum = () =>
    makeState({ upgrades: ['quantumFoamBursts'], generators: { fluctuation: 10 } });

  /** Corre el universo `seconds` s, dibujando cada segundo como el renderer (reloj continuo). */
  function run(
    start: GameState,
    seconds: number,
    clock: { time: number },
    trk: ReturnType<typeof tracks>,
    onFrame: (game: GameState, u: number[]) => void,
    until: (game: GameState) => boolean = () => false,
  ): GameState {
    let game = start;
    for (let i = 0; i < seconds && !until(game); i++) {
      game = tick(game, 1).state;
      clock.time += 1;
      const input = { ...sceneInputFrom(game, FLAGS), phenomena: scenePhenomena(game) };
      const u = fresh();
      fillPhenomenonUniforms(u, AT, trk, geo, input, clock.time, false, 1);
      onFrame(game, u);
    }
    return game;
  }

  it.each([1, 2, 3, 5, 12])(
    'draws every phenomenon of the new universe after %i were seen before the reset',
    (seen) => {
      const clock = { time: 100 };
      const trk = tracks();
      let old = run(
        quantum(),
        2000,
        clock,
        trk,
        () => {},
        (g) => g.stats.phenomenaSeen >= seen,
      );
      expect(old.stats.phenomenaSeen).toBe(seen);
      const lastIds = trk.map((t) => t.id);
      // "Reiniciar progreso": el mismo universo de cero, con el renderer vivo.
      old = quantum();
      let checked = 0;
      run(old, 400, clock, trk, (game, u) => {
        for (const p of scenePhenomena(game)) {
          // Con más de 1 s de vida el fade-in ya terminó: tiene que verse.
          if ((p.elapsed ?? 0) >= 1 && (p.elapsed ?? 0) < 4) {
            checked++;
            expect(A(u, p.slot)[2]).toBeGreaterThan(0);
          }
        }
      });
      expect(checked).toBeGreaterThan(0);
    },
  );

  it('at least one of the seen counts really repeats an id in the same quadrant', () => {
    let repeated = 0;
    for (const seen of [1, 2, 3, 5, 12]) {
      const clock = { time: 100 };
      const trk = tracks();
      run(
        quantum(),
        2000,
        clock,
        trk,
        () => {},
        (g) => g.stats.phenomenaSeen >= seen,
      );
      const lastIds = trk.map((t) => t.id);
      run(quantum(), 400, clock, trk, (game) => {
        for (const p of scenePhenomena(game)) if (lastIds[p.slot] === p.id) repeated++;
      });
    }
    expect(repeated).toBeGreaterThan(0);
  });
});

describe('syncPhenomenonClock with an empty quadrant in between', () => {
  it('the same id after an empty live input is a new life, from its real elapsed', () => {
    const track = createPhenomenonTrack();
    const p = (elapsed: number) => ({ ...withPhenomenon(7, 10, elapsed).phenomena[0] });
    syncPhenomenonClock(track, p(0), 100);
    syncPhenomenonClock(track, null, 108);
    syncPhenomenonClock(track, p(0), 200);
    expect(track.bornAt).toBe(200);
    // Uno que sigue vivo y vuelve a verse toma su elapsed real, no arranca de cero.
    syncPhenomenonClock(track, null, 201);
    syncPhenomenonClock(track, p(4), 205);
    expect(track.bornAt).toBe(201);
  });
});
