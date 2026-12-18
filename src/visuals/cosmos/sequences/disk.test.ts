// points.ts importa Skia (ESM); acá solo se usan los lotes de puntos.
jest.mock('@shopify/react-native-skia', () => ({ PointMode: { Points: 0 } }));

import {
  DISK_MERGE_MS,
  DISK_SWAP_AFTER_MS,
  SEQUENCES,
  phaseStart,
  totalMs,
} from '../../sequence/timeline';
import { createBatches } from '../points';
import { hash01 } from './cooling';
import {
  BANG_UNIFORM_FLOATS,
  CRUNCH_UNIFORM_FLOATS,
  FRONT_UNIFORM_FLOATS,
  DISK_UNIFORM_AT,
  DISK_UNIFORM_FLOATS,
  FX_UNIFORM_AT,
  UNIFORM_COUNT,
} from '../scene-shader';
import {
  DISK_BACKDROP_FLOATS,
  DISK_BODIES,
  DISK_FUSIONS,
  DISK_GRAINS,
  DISK_MAX_POINTS,
  bodyAlive,
  bodyX,
  bodyY,
  diskActorKeep,
  diskBackdrop,
  diskEntry,
  diskFusionAt,
  diskFusionX,
  diskFusionY,
  diskPhaseAt,
  diskPhaseScale,
  diskZoom,
  drawDisk,
  type DiskTarget,
} from './disk';

const ZOOM_END = phaseStart('disk', 'debris');
const DEBRIS = phaseStart('disk', 'debris');
const CLUMP = phaseStart('disk', 'clump');
const EMBER = phaseStart('disk', 'ember');
const TOTAL = totalMs('disk', false);
const CX = 45;
const CY = 60;

function target(seeds: number[] = []): DiskTarget {
  return {
    pointPaint: {} as never,
    batches: createBatches(),
    cell: 4,
    cx: CX,
    cy: CY,
    k: 0,
    wCells: 90,
    hCells: 200,
    zw: 90,
    zh: 120,
    seeds: seeds.length > 0 ? seeds : new Array<number>(32).fill(0),
    seedCount: seeds.length / 2,
    seedSky: new Array<number>(16).fill(-1),
  };
}

const fresh = (r: DiskTarget): DiskTarget => ({ ...r, batches: createBatches() });
const used = (r: DiskTarget) => r.batches.reduce((n, b) => n + b.used, 0);
const snapshot = (r: DiskTarget) =>
  r.batches.map((b) => b.pool.slice(0, b.used).map((p) => [p.x, p.y]));
const seeds16 = (): number[] => {
  const list: number[] = [];
  for (let i = 0; i < 16; i++) list.push(10 + i * 4.5, 30 + ((i * 17) % 50));
  return list;
};

function times(): number[] {
  const list: number[] = [];
  for (let ms = 0; ms <= TOTAL; ms += 1000 / 60) list.push(ms);
  return list;
}

describe('disk timing', () => {
  it('has five fusions, the last one exactly when the ember starts', () => {
    expect(DISK_FUSIONS).toBe(5);
    expect(DISK_MERGE_MS).toHaveLength(DISK_FUSIONS - 1);
    expect(diskFusionAt(DISK_FUSIONS - 1)).toBe(EMBER);
    expect(CLUMP + SEQUENCES.disk[2].ms).toBe(EMBER);
  });

  it('fusions are strictly increasing, inside the clump phase and at least 150 ms apart', () => {
    for (let i = 0; i < DISK_FUSIONS; i++) {
      expect(diskFusionAt(i)).toBeGreaterThan(CLUMP);
      expect(diskFusionAt(i)).toBeLessThanOrEqual(EMBER);
      if (i > 0) expect(diskFusionAt(i) - diskFusionAt(i - 1)).toBeGreaterThanOrEqual(150);
    }
  });

  it('finds the phase from the time', () => {
    expect(diskPhaseAt(0)).toBe('zoom');
    expect(diskPhaseAt(DEBRIS)).toBe('debris');
    expect(diskPhaseAt(CLUMP)).toBe('clump');
    expect(diskPhaseAt(EMBER)).toBe('ember');
    expect(diskPhaseAt(TOTAL)).toBe('ember');
  });

  it('the flash peak is just after the ember starts', () => {
    expect(DISK_SWAP_AFTER_MS).toBeGreaterThan(0);
    expect(DISK_SWAP_AFTER_MS).toBeLessThan(SEQUENCES.disk[3].ms / 4);
  });
});

describe('disk camera and background pacing', () => {
  it('the zoom comes in, holds and goes back out with the ember', () => {
    expect(diskZoom(0)).toBe(0);
    expect(diskZoom(ZOOM_END)).toBe(1);
    expect(diskZoom((DEBRIS + CLUMP) / 2)).toBe(1);
    expect(diskZoom(EMBER)).toBe(1);
    expect(diskZoom(TOTAL)).toBe(0);
    for (let ms = 1; ms <= ZOOM_END; ms += 20) {
      expect(diskZoom(ms)).toBeGreaterThanOrEqual(diskZoom(ms - 1));
    }
  });

  it('the background rushes in the zoom, slows for the fusions and comes back', () => {
    expect(diskPhaseScale(0)).toBe(1);
    expect(diskPhaseScale(ZOOM_END)).toBeGreaterThan(2);
    expect(diskPhaseScale(CLUMP)).toBeLessThan(1);
    expect(diskPhaseScale(TOTAL)).toBeCloseTo(1);
  });

  it('the old actors are consumed by the debris and the new ones return after the flash peak', () => {
    expect(diskActorKeep(0)).toBe(1);
    expect(diskActorKeep(DEBRIS - 1)).toBe(1);
    expect(diskActorKeep(DEBRIS + 500)).toBeLessThan(1);
    expect(diskActorKeep(CLUMP)).toBe(0);
    expect(diskActorKeep(EMBER + DISK_SWAP_AFTER_MS)).toBe(0);
    expect(diskActorKeep(TOTAL)).toBe(1);
  });
});

describe('disk bodies (the clumps)', () => {
  it('has eleven bodies: six clumps and five merged ones', () => {
    expect(DISK_BODIES).toBe(11);
  });

  it('there are six clumps that fuse down to a single body, one fusion at a time', () => {
    const alive = (ms: number) => {
      let n = 0;
      for (let b = 0; b < DISK_BODIES; b++) if (bodyAlive(b, ms)) n++;
      return n;
    };
    expect(alive(CLUMP - 1)).toBe(0);
    expect(alive(CLUMP + 150)).toBe(6);
    const expected = [5, 4, 3, 2, 1];
    for (let i = 0; i < DISK_FUSIONS; i++) {
      expect(alive(diskFusionAt(i) - 1)).toBe(i === 0 ? 6 : expected[i - 1]);
      expect(alive(diskFusionAt(i) + 1)).toBe(expected[i]);
    }
    expect(alive(TOTAL)).toBe(1);
    expect(bodyAlive(10, TOTAL)).toBe(true);
  });

  it('the bodies of a pair meet exactly at the fusion point', () => {
    // Pares: (0,1) -> 6, (2,3) -> 7, (4,5) -> 8, (6,7) -> 9, (9,8) -> 10.
    const pairs: [number, number, number][] = [
      [0, 1, 0],
      [2, 3, 1],
      [4, 5, 2],
      [6, 7, 3],
      [9, 8, 4],
    ];
    for (const [a, b, i] of pairs) {
      const ms = diskFusionAt(i);
      const fx = diskFusionX(i, CX);
      const fy = diskFusionY(i, CY);
      expect(bodyX(a, ms, CX)).toBeCloseTo(fx, 6);
      expect(bodyY(a, ms, CY)).toBeCloseTo(fy, 6);
      expect(bodyX(b, ms, CX)).toBeCloseTo(fx, 6);
      expect(bodyY(b, ms, CY)).toBeCloseTo(fy, 6);
    }
  });

  it('every fusion happens on the disk plane (a flat ellipse around the star)', () => {
    for (let i = 0; i < DISK_FUSIONS; i++) {
      const dx = diskFusionX(i, CX) - CX;
      const dy = diskFusionY(i, CY) - CY;
      expect(Math.abs(dx)).toBeLessThanOrEqual(25);
      expect(Math.abs(dy)).toBeLessThanOrEqual(7);
    }
  });
});

describe('disk drawing', () => {
  it('no frame asks for more points than the cap', () => {
    const base = target(seeds16());
    let peak = 0;
    for (const ms of times()) {
      const r = fresh(base);
      drawDisk(r, ms);
      peak = Math.max(peak, used(r));
      expect(used(r)).toBeLessThanOrEqual(DISK_MAX_POINTS);
    }
    expect(peak).toBeGreaterThan(100);
  });

  it('draws the same frame twice (no randomness)', () => {
    const base = target(seeds16());
    for (const ms of times()) {
      const a = fresh(base);
      const b = fresh(base);
      drawDisk(a, ms);
      drawDisk(b, ms);
      expect(snapshot(a)).toEqual(snapshot(b));
    }
  });

  it('the debris is born from the real seeds when the debris phase starts', () => {
    const list = seeds16();
    const base = target(list);
    const before = fresh(base);
    drawDisk(before, DEBRIS - 1);
    const after = fresh(base);
    drawDisk(after, DEBRIS + 1);
    expect(used(after) - used(before)).toBeGreaterThanOrEqual(DISK_GRAINS / 2);
    const cell = 4;
    const pts = after.batches.slice(0, 9).flatMap((b) => b.pool.slice(0, b.used));
    // La semilla 5, acercada por el zoom (los restos nacen de donde el zoom dejó al actor).
    const sx = CX + (list[10] - CX) * 2;
    const sy = CY + (list[11] - CY) * 2;
    expect(
      pts.some(
        (p) =>
          Math.abs(p.x / cell - 0.5 - Math.round(sx)) < 1.01 &&
          Math.abs(p.y / cell - 0.5 - Math.round(sy)) < 1.01,
      ),
    ).toBe(true);
  });

  it('draws the clumps as big points that get bigger as they merge', () => {
    const base = target(seeds16());
    const big = (ms: number) => {
      const r = fresh(base);
      drawDisk(r, ms);
      return r.batches.slice(9).reduce((n, b) => n + b.used, 0);
    };
    expect(big(CLUMP - 1)).toBe(0);
    expect(big(CLUMP + 150)).toBeGreaterThanOrEqual(6);
  });

  it('draws white flash crosses at each fusion', () => {
    const base = target(seeds16());
    for (let i = 0; i < DISK_FUSIONS; i++) {
      const quiet = fresh(base);
      drawDisk(quiet, diskFusionAt(i) - 40);
      const hit = fresh(base);
      drawDisk(hit, diskFusionAt(i) + 10);
      expect(hit.batches[8].used).toBeGreaterThan(quiet.batches[8].used);
    }
  });
});

describe('disk continuity with the solar and planet scenes', () => {
  it('draws nothing of its own while the camera comes in: the solar scene keeps its sky and its sun', () => {
    for (const ms of [1, ZOOM_END / 2, ZOOM_END - 1]) {
      const r = fresh(target(seeds16()));
      drawDisk(r, ms);
      expect(used(r)).toBe(0);
    }
  });

  it('the last fusion happens in the middle, where the sun was and the planet will be', () => {
    expect(diskFusionX(DISK_FUSIONS - 1, CX)).toBeCloseTo(CX, 6);
    expect(diskFusionY(DISK_FUSIONS - 1, CY)).toBeCloseTo(CY, 6);
  });

  it('the ember is born white in the middle, stays red-hot while it grows and melts into the globe', () => {
    const ember = (u: number) => {
      const r = fresh(target(seeds16()));
      drawDisk(r, EMBER + SEQUENCES.disk[3].ms * u);
      return r;
    };
    const born = ember(0.05);
    expect(born.batches[8].used).toBeGreaterThan(0);
    const white = born.batches[8].pool.slice(0, born.batches[8].used);
    expect(
      white.some((p) => Math.round(p.x / 4 - 0.5) === CX && Math.round(p.y / 4 - 0.5) === CY),
    ).toBe(true);
    const hot = ember(0.3);
    expect(hot.batches[4].used).toBeGreaterThan(0);
    expect(hot.batches[5].used).toBeGreaterThan(0);
    expect(hot.batches[3].used).toBe(0);
    expect(used(ember(0.9))).toBe(0);
  });

  it('the globe of the planet scene is born as small as the ember at the flash peak and grows', () => {
    expect(diskEntry(EMBER)).toBe(0);
    expect(diskEntry(EMBER + DISK_SWAP_AFTER_MS)).toBe(0);
    let last = 0;
    for (let ms = EMBER + DISK_SWAP_AFTER_MS; ms <= TOTAL; ms += 50) {
      const e = diskEntry(ms);
      expect(e).toBeGreaterThanOrEqual(last);
      last = e;
    }
    expect(diskEntry(TOTAL)).toBe(1);
  });

  it('seeds that come from a sky star start where the camera pushed that star', () => {
    const base = target([CX + 6, CY + 2]);
    base.seedSky = [0];
    const r = fresh(base);
    drawDisk(r, DEBRIS + 1);
    const scale = 1 + 2.6 * (0.3 + 0.7 * hash01(0, 50));
    const sx = Math.round(CX + 6 * scale);
    const pts = r.batches.slice(0, 9).flatMap((b) => b.pool.slice(0, b.used));
    expect(pts.filter((p) => Math.round(p.x / 4 - 0.5) === sx).length).toBeGreaterThan(1);
  });
});

describe('disk backdrop (shader uniforms)', () => {
  const out = () => new Array<number>(UNIFORM_COUNT + 4).fill(-1);
  const at = (ms: number) => {
    const o = out();
    diskBackdrop(o, FX_UNIFORM_AT, DISK_UNIFORM_AT, ms, CX, CY, 90);
    return {
      fx: o.slice(FX_UNIFORM_AT, FX_UNIFORM_AT + 8),
      disk: o.slice(DISK_UNIFORM_AT, DISK_UNIFORM_AT + DISK_UNIFORM_FLOATS),
      all: o,
    };
  };
  // fx = [pulso, radio, onda, oscurecimiento, calor, x, y, sol]; disk = [zoom, anillo, tamaño, brasa].

  it('covers the disk uniforms and nothing else', () => {
    expect(DISK_BACKDROP_FLOATS).toBe(8 + DISK_UNIFORM_FLOATS);
    // Después del disco solo quedan los bloques de la detonación (`bangA`) y del crunch (`crunchA`).
    expect(
      DISK_UNIFORM_AT +
        DISK_UNIFORM_FLOATS +
        BANG_UNIFORM_FLOATS +
        CRUNCH_UNIFORM_FLOATS +
        FRONT_UNIFORM_FLOATS,
    ).toBe(UNIFORM_COUNT);
    const o = at(EMBER).all;
    expect(o.slice(0, FX_UNIFORM_AT)).toEqual(new Array(FX_UNIFORM_AT).fill(-1));
    // Entre fxB y la telaraña y los uniformes de la telaraña no se toca nada.
    expect(o.slice(FX_UNIFORM_AT + 8, DISK_UNIFORM_AT)).toEqual(
      new Array(DISK_UNIFORM_AT - FX_UNIFORM_AT - 8).fill(-1),
    );
    expect(o.slice(DISK_UNIFORM_AT + DISK_UNIFORM_FLOATS)).toEqual(
      new Array(BANG_UNIFORM_FLOATS + CRUNCH_UNIFORM_FLOATS + FRONT_UNIFORM_FLOATS + 4).fill(-1),
    );
  });

  it('starts as the plain scene, with the unused shader terms in zero', () => {
    const start = at(0);
    expect(start.fx).toEqual([0, 0, 0, 0, 0, CX, CY, 0]);
    expect(start.disk[0]).toBe(0);
    expect(start.disk[1]).toBe(0);
    expect(start.disk[3]).toBe(0);
    for (const ms of times()) {
      const { fx } = at(ms);
      // El calor y el sol de `cooling` no se usan acá: cambiarían el tramado.
      expect(fx[4]).toBe(0);
      expect(fx[7]).toBe(0);
    }
  });

  it('the zoom and the dust ring come with the camera and the debris', () => {
    expect(at(ZOOM_END).disk[0]).toBeCloseTo(1);
    expect(at(DEBRIS - 1).disk[1]).toBe(0);
    expect(at(DEBRIS + 800).disk[1]).toBeGreaterThan(0.2);
    // El anillo es una elipse que mide lo que el disco de polvo, en unidades de ancho.
    expect(at(DEBRIS + 800).disk[2]).toBeGreaterThan(0.1);
    expect(at(DEBRIS + 800).disk[2]).toBeLessThan(0.5);
    expect(at(TOTAL).disk[1]).toBeCloseTo(0, 5);
  });

  it('the background darkens before the fusions so each one flashes', () => {
    expect(at(0).fx[3]).toBe(0);
    expect(at(ZOOM_END).fx[3]).toBeGreaterThan(0.3);
    expect(at(CLUMP).fx[3]).toBeGreaterThan(0.3);
  });

  it('each fusion pulses the background and sends a wave from the impact point', () => {
    for (let i = 0; i < DISK_FUSIONS - 1; i++) {
      const before = at(diskFusionAt(i) - 5).fx;
      const hit = at(diskFusionAt(i) + 5).fx;
      expect(hit[0]).toBeGreaterThan(before[0]);
      expect(hit[2]).toBeGreaterThan(0);
      expect([hit[5], hit[6]]).toEqual([diskFusionX(i, CX), diskFusionY(i, CY)]);
    }
  });

  it('the pulse decays before the next fusion arrives', () => {
    for (let i = 0; i < DISK_FUSIONS - 2; i++) {
      const peak = at(diskFusionAt(i) + 1).fx[0];
      const gap = diskFusionAt(i + 1) - diskFusionAt(i);
      expect(at(diskFusionAt(i) + gap - 1).fx[0]).toBeLessThan(peak * 0.5);
    }
  });

  it('the last flash peaks exactly when the palette swaps, then the ember cools', () => {
    const peak = at(EMBER + DISK_SWAP_AFTER_MS);
    expect(peak.fx[0]).toBeGreaterThan(1);
    expect(at(EMBER).fx[0]).toBeLessThan(peak.fx[0]);
    expect(at(EMBER + DISK_SWAP_AFTER_MS - 10).fx[0]).toBeLessThan(peak.fx[0]);
    expect(at(EMBER + 400).fx[0]).toBeLessThan(peak.fx[0]);
    expect(peak.fx[3]).toBe(0);
    expect(at(EMBER + 10).fx[3]).toBeGreaterThan(0.3);
    expect([peak.fx[5], peak.fx[6]]).toEqual([
      diskFusionX(DISK_FUSIONS - 1, CX),
      diskFusionY(DISK_FUSIONS - 1, CY),
    ]);
    // La brasa: roja viva al pico y cada vez más fría.
    expect(peak.disk[3]).toBeGreaterThan(0.9);
    expect(at(EMBER + 600).disk[3]).toBeLessThan(peak.disk[3]);
    // Se apaga del todo antes del final: no hay salto al soltar la secuencia.
    expect(at(EMBER + 900).disk[3]).toBeGreaterThan(0);
    expect(at(TOTAL).disk[3]).toBe(0);
  });
});
