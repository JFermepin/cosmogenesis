// points.ts importa Skia (ESM); acá solo se usan los lotes de puntos.
jest.mock('@shopify/react-native-skia', () => ({ PointMode: { Points: 0 } }));

import { DARK_AGES_SWAP_AFTER_MS, phaseStart, totalMs } from '../../sequence/timeline';
import { createBatches } from '../points';
import { DISK_UNIFORM_AT, FX_UNIFORM_AT } from '../scene-shader';
import {
  DARK_AGES_BACKDROP_FLOATS,
  DARK_AGES_EDGES,
  DARK_AGES_MAX_POINTS,
  DARK_AGES_NODES,
  DARK_AGES_POINTS,
  darkAgesActorKeep,
  darkAgesBackdrop,
  darkAgesPhaseAt,
  darkAgesPhaseScale,
  drawDarkAges,
  edgeGrowth,
  edgeX,
  edgeY,
  layoutWeb,
  starAge,
  type DarkAgesTarget,
} from './dark-ages';

const IGNITE = phaseStart('darkAges', 'ignite');
const LIGHT = phaseStart('darkAges', 'light');
const TOTAL = totalMs('darkAges', false);

function laidOut(stars: number[] = []): DarkAgesTarget {
  const r: DarkAgesTarget = {
    pointPaint: {} as never,
    batches: createBatches(),
    cell: 4,
    cx: 45,
    cy: 60,
    k: 0,
    wCells: 90,
    hCells: 200,
    zw: 90,
    zh: 120,
    web: new Array<number>(DARK_AGES_NODES * 2).fill(0),
    webRank: new Array<number>(DARK_AGES_NODES).fill(0),
  };
  layoutWeb(r.web, r.webRank, 0, 0, 90, 120, 45, 60, stars, stars.length / 2);
  return r;
}

const fresh = (r: DarkAgesTarget): DarkAgesTarget => ({ ...r, batches: createBatches() });
const used = (r: DarkAgesTarget) => r.batches.reduce((n, b) => n + b.used, 0);
const snapshot = (r: DarkAgesTarget) =>
  r.batches.map((b) => b.pool.slice(0, b.used).map((p) => [p.x, p.y]));

function times(): number[] {
  const list: number[] = [];
  for (let ms = 0; ms <= TOTAL; ms += 1000 / 60) list.push(ms);
  return list;
}

describe('dark ages web layout', () => {
  it('is deterministic and keeps every node inside the zone', () => {
    const a = laidOut();
    const b = laidOut();
    expect(a.web).toEqual(b.web);
    expect(a.webRank).toEqual(b.webRank);
    for (let n = 0; n < DARK_AGES_NODES; n++) {
      expect(a.web[n * 2]).toBeGreaterThan(0);
      expect(a.web[n * 2]).toBeLessThan(90);
      expect(a.web[n * 2 + 1]).toBeGreaterThan(0);
      expect(a.web[n * 2 + 1]).toBeLessThan(120);
    }
  });

  it('ranks the nodes by distance to the center: a permutation, nearest first', () => {
    const r = laidOut();
    expect([...r.webRank].sort((x, y) => x - y)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    const dist = (n: number) => Math.hypot(r.web[n * 2] - 45, r.web[n * 2 + 1] - 60);
    const byRank = [...Array(9).keys()].sort((x, y) => r.webRank[x] - r.webRank[y]);
    for (let i = 1; i < 9; i++) expect(dist(byRank[i])).toBeGreaterThanOrEqual(dist(byRank[i - 1]));
  });

  it('snaps nodes to real stars that are close to their slot, once each', () => {
    const plain = laidOut();
    // Una estrella a 2 celdas del primer nudo y otra lejísimo de todo.
    const star = [plain.web[0] + 2, plain.web[1] - 1, 1, 1];
    const snapped = laidOut(star);
    expect([snapped.web[0], snapped.web[1]]).toEqual([star[0], star[1]]);
    expect(snapped.web.slice(2)).toEqual(plain.web.slice(2));
  });

  it('has 12 edges that join neighbours of the 3x3 grid', () => {
    expect(DARK_AGES_EDGES).toBe(12);
    const r = laidOut();
    // Arista 0: nudo 0 a nudo 1 (horizontal). Arista 6: nudo 0 a nudo 3 (vertical).
    expect([edgeX(r.web, 0, 0), edgeY(r.web, 0, 0)]).toEqual([r.web[0], r.web[1]]);
    expect([edgeX(r.web, 0, 1), edgeY(r.web, 0, 1)]).toEqual([r.web[2], r.web[3]]);
    expect([edgeX(r.web, 6, 1), edgeY(r.web, 6, 1)]).toEqual([r.web[6], r.web[7]]);
    expect([edgeX(r.web, 11, 1), edgeY(r.web, 11, 1)]).toEqual([r.web[16], r.web[17]]);
  });

  it('bows each edge in the middle', () => {
    const r = laidOut();
    const mx = (r.web[0] + r.web[2]) / 2;
    const my = (r.web[1] + r.web[3]) / 2;
    expect(Math.hypot(edgeX(r.web, 0, 0.5) - mx, edgeY(r.web, 0, 0.5) - my)).toBeGreaterThan(0.5);
  });

  it('edges grow staggered and always finish', () => {
    expect(edgeGrowth(0, 0)).toBe(0);
    for (let i = 0; i < DARK_AGES_EDGES; i++) expect(edgeGrowth(i, 1)).toBe(1);
    expect(edgeGrowth(0, 0.5)).not.toBe(edgeGrowth(1, 0.5));
  });
});

describe('dark ages drawing', () => {
  it('draws nothing while the gas fades out', () => {
    const r = laidOut();
    drawDarkAges(r, 500);
    expect(used(r)).toBe(0);
  });

  it('no frame asks for more points than the cap, and the filaments stay under their own', () => {
    const base = laidOut();
    for (const ms of times()) {
      const r = fresh(base);
      drawDarkAges(r, ms);
      expect(used(r)).toBeLessThanOrEqual(DARK_AGES_MAX_POINTS);
    }
    const web = fresh(base);
    drawDarkAges(web, IGNITE - 1);
    expect(used(web)).toBeLessThanOrEqual(DARK_AGES_POINTS);
    expect(used(web)).toBeGreaterThan(100);
  });

  it('draws the same frame twice (no randomness)', () => {
    const base = laidOut();
    for (const ms of times()) {
      const a = fresh(base);
      const b = fresh(base);
      drawDarkAges(a, ms);
      drawDarkAges(b, ms);
      expect(snapshot(a)).toEqual(snapshot(b));
    }
  });

  it('the web grows: more points as the web phase goes on', () => {
    const base = laidOut();
    const at = (ms: number) => {
      const r = fresh(base);
      drawDarkAges(r, ms);
      return used(r);
    };
    expect(at(IGNITE - 1)).toBeGreaterThan(at(1000 + 700));
  });

  it('stars ignite one by one, nearest the center first, and stay', () => {
    const base = laidOut();
    const second = [...Array(9).keys()].find((n) => base.webRank[n] === 1)!;
    expect(starAge(IGNITE, 0)).toBe(0);
    expect(starAge(IGNITE + 1, 0)).toBeGreaterThan(0);
    expect(starAge(IGNITE + 1, 1)).toBe(0);
    expect(starAge(IGNITE + 151, 1)).toBeGreaterThan(0);
    expect(starAge(IGNITE + 150 * 8 + 1, 8)).toBeGreaterThan(0);
    const big = (ms: number) => {
      const r = fresh(base);
      drawDarkAges(r, ms);
      return r.batches.slice(9).reduce((n, b) => n + b.used, 0);
    };
    expect(big(IGNITE - 10)).toBe(0);
    expect(big(IGNITE + 10)).toBe(1);
    expect(big(IGNITE + 160)).toBe(2);
    expect(big(LIGHT - 1)).toBe(DARK_AGES_NODES);
    expect(second).toBeGreaterThanOrEqual(0);
  });

  it('the star points thin out after the flash peak, giving way to the real stars', () => {
    const base = laidOut();
    const big = (ms: number) => {
      const r = fresh(base);
      drawDarkAges(r, ms);
      return r.batches.slice(9).reduce((n, b) => n + b.used, 0);
    };
    expect(big(LIGHT + DARK_AGES_SWAP_AFTER_MS - 1)).toBe(DARK_AGES_NODES);
    expect(big(TOTAL - 1)).toBeLessThan(DARK_AGES_NODES);
  });
});

describe('dark ages phases and background pacing', () => {
  it('finds the phase from the time', () => {
    expect(darkAgesPhaseAt(0)).toBe('fade');
    expect(darkAgesPhaseAt(phaseStart('darkAges', 'web'))).toBe('web');
    expect(darkAgesPhaseAt(IGNITE)).toBe('ignite');
    expect(darkAgesPhaseAt(LIGHT)).toBe('light');
    expect(darkAgesPhaseAt(TOTAL)).toBe('light');
  });

  it('the background slows down in the dark and comes back with the light', () => {
    expect(darkAgesPhaseScale(0)).toBe(1);
    expect(darkAgesPhaseScale(1500)).toBeLessThan(0.3);
    expect(darkAgesPhaseScale(TOTAL)).toBeCloseTo(1);
  });

  it('the actors go out with the gas and return after the flash peak', () => {
    expect(darkAgesActorKeep(0)).toBe(1);
    expect(darkAgesActorKeep(1000)).toBe(0);
    expect(darkAgesActorKeep(IGNITE)).toBe(0);
    expect(darkAgesActorKeep(LIGHT + DARK_AGES_SWAP_AFTER_MS)).toBe(0);
    expect(darkAgesActorKeep(TOTAL)).toBe(1);
  });
});

describe('dark ages backdrop (shader uniforms)', () => {
  const out = () => new Array<number>(DARK_AGES_BACKDROP_FLOATS + 4).fill(-1);
  const at = (ms: number) => {
    const o = out();
    const r = laidOut();
    darkAgesBackdrop(o, 2, ms, r.web, r.webRank, 45, 60);
    return o.slice(2, 2 + DARK_AGES_BACKDROP_FLOATS);
  };
  // fxA = [pulso, radio, onda, oscurecimiento]; fxB = [calor, x, y, sol]; 8..55 aristas; 56..82 luces; 83..84 telaraña.
  const WEB_AT = 8 + DARK_AGES_EDGES * 4 + DARK_AGES_NODES * 3;

  it('covers exactly the uniforms after the scene ones, up to the disk block', () => {
    expect(FX_UNIFORM_AT + DARK_AGES_BACKDROP_FLOATS).toBe(DISK_UNIFORM_AT);
    expect(WEB_AT + 2).toBe(DARK_AGES_BACKDROP_FLOATS);
  });

  it('writes only at the requested offset', () => {
    const o = out();
    const r = laidOut();
    darkAgesBackdrop(o, 2, 500, r.web, r.webRank, 45, 60);
    expect(o.slice(0, 2)).toEqual([-1, -1]);
    expect(o.slice(2 + DARK_AGES_BACKDROP_FLOATS)).toEqual([-1, -1]);
  });

  it('starts as the plain scene, then the background itself goes down to almost black', () => {
    const start = at(0);
    expect(start[3]).toBe(0);
    expect(start[0]).toBe(0);
    expect(start[WEB_AT + 1]).toBe(0);
    expect(at(500)[3]).toBeGreaterThan(0);
    expect(at(500)[3]).toBeLessThan(at(999)[3] + 1e-9);
    expect(at(1100)[3]).toBeCloseTo(0.95);
    expect(at(IGNITE + 500)[3]).toBeCloseTo(0.95);
  });

  it('the web grows and lights the background along its edges', () => {
    const early = at(1000 + 100);
    const late = at(IGNITE - 1);
    expect(early[WEB_AT]).toBeGreaterThan(0);
    expect(late[WEB_AT]).toBeGreaterThan(early[WEB_AT]);
    expect(late[WEB_AT]).toBeCloseTo(1);
    expect(late[WEB_AT + 1]).toBeGreaterThan(0.5);
    // Las aristas salen de los nudos reales.
    const r = laidOut();
    expect(late.slice(8, 12)).toEqual([r.web[0], r.web[1], r.web[2], r.web[3]]);
  });

  it('each star that ignites sends a light pulse from its node into the background', () => {
    const lit = (ms: number) => {
      const o = at(ms);
      const ages: number[] = [];
      for (let n = 0; n < DARK_AGES_NODES; n++) ages.push(o[8 + DARK_AGES_EDGES * 4 + n * 3 + 2]);
      return ages;
    };
    expect(lit(IGNITE - 1).every((a) => a === 0)).toBe(true);
    expect(lit(IGNITE + 20).filter((a) => a > 0)).toHaveLength(1);
    expect(lit(IGNITE + 170).filter((a) => a > 0)).toHaveLength(2);
    expect(lit(LIGHT).filter((a) => a > 0)).toHaveLength(DARK_AGES_NODES);
    // El pulso sale del nudo.
    const o = at(IGNITE + 20);
    const r = laidOut();
    const first = [...Array(9).keys()].find((n) => r.webRank[n] === 0)!;
    const base = 8 + DARK_AGES_EDGES * 4 + first * 3;
    expect([o[base], o[base + 1]]).toEqual([r.web[first * 2], r.web[first * 2 + 1]]);
  });

  it('the light floods the background exactly when the palette swaps, then dies down', () => {
    const peak = at(LIGHT + DARK_AGES_SWAP_AFTER_MS);
    expect(peak[0]).toBeGreaterThan(1);
    expect(at(LIGHT)[0]).toBe(0);
    expect(at(LIGHT + 100)[0]).toBeLessThan(peak[0]);
    expect(at(LIGHT + DARK_AGES_SWAP_AFTER_MS - 20)[0]).toBeLessThan(peak[0]);
    expect(at(LIGHT + 600)[0]).toBeLessThan(peak[0]);
    expect(peak[3]).toBe(0);
    expect(at(LIGHT + 10)[3]).toBeGreaterThan(0.5);
    // La telaraña se apaga al terminar.
    expect(at(TOTAL)[WEB_AT + 1]).toBe(0);
  });
});
