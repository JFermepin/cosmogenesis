import { GENERATORS, MECHANIC_CLOCK_LIMITS, type UpgradeId } from './content';
import { D } from './decimal';
import { generatorMultiplier, productionPerSecond } from './formulas';
import {
  mergeGenerators,
  mergeStatus,
  moveOrbit,
  orbitStatus,
  pressureStatus,
  releasePressure,
  selfCopyStatus,
} from './mechanics';
import { simulateOffline } from './offline';
import { catchPhenomenon } from './phenomena';
import { bigCrunch } from './prestige';
import { createInitialState, type GameState } from './state';
import { effectOf, makeState, type StateOverrides } from './testing';
import { tick } from './tick';

const withStats = (state: GameState, stats: Partial<GameState['stats']>): GameState => ({
  ...state,
  stats: { ...state.stats, ...stats },
});
const living = (upgrades: UpgradeId[], extra: StateOverrides = {}) =>
  makeState({ era: 'livingEarth', upgrades, ...extra });

describe('merge', () => {
  const effect = effectOf('galacticCannibalism', 'merge');
  const withDwarfs = (dwarfGalaxy: number, merges = 0) =>
    withStats(living(['galacticCannibalism'], { generators: { dwarfGalaxy } }), { merges });

  it('does not exist without its upgrade', () => {
    const s = living([], { generators: { dwarfGalaxy: 100 } });
    expect(mergeStatus(s)).toBeNull();
    expect(mergeGenerators(s)).toBe(s);
  });

  it('asks for 20 units the first time and 10 more each time', () => {
    expect(mergeStatus(withDwarfs(19))).toMatchObject({ ready: false, owned: D(19), needed: 20 });
    expect(mergeGenerators(withDwarfs(19)).stats.merges).toBe(0);
    expect(mergeStatus(withDwarfs(20))!.ready).toBe(true);
    expect(mergeStatus(withDwarfs(29, 1))).toMatchObject({ ready: false, needed: 30 });
    expect(mergeStatus(withDwarfs(30, 1))!.ready).toBe(true);
    const poor = withDwarfs(29, 1);
    expect(mergeGenerators(poor)).toBe(poor);
  });

  it('sacrifices half of the units, rounded down', () => {
    const even = mergeGenerators(withDwarfs(20));
    expect(even.generators.dwarfGalaxy.eq(10)).toBe(true);
    const odd = withDwarfs(27);
    expect(mergeStatus(odd)!.sacrificed.eq(13)).toBe(true);
    expect(mergeGenerators(odd).generators.dwarfGalaxy.eq(14)).toBe(true);
  });

  it('adds its bonus to the whole era, and only to it: three merges are ×2.5', () => {
    const ids = ['darkHalo', 'dwarfGalaxy', 'galaxyMerger', 'neutronMerger'] as const;
    const three = withDwarfs(1, 3);
    for (const id of ids) expect(generatorMultiplier(three, id).toNumber()).toBeCloseTo(2.5);
    expect(generatorMultiplier(three, 'solarNebula').eq(1)).toBe(true);
    expect(mergeStatus(three)).toMatchObject({ multiplier: 2.5, nextMultiplier: 3 });
    expect(effect.bonus).toBe(0.5);
  });
});

describe('orbit', () => {
  const { boost, penalty, cooldownSeconds } = effectOf('jupiterMigration', 'orbit');
  const jupiter = (stats: Partial<GameState['stats']> = {}) =>
    withStats(living(['jupiterMigration']), { playTimeSeconds: 1000, ...stats });

  it('does not exist without its upgrade', () => {
    const s = living([]);
    expect(orbitStatus(s)).toBeNull();
    expect(moveOrbit(s, 'outer')).toBe(s);
  });

  it('starts inside: accretion up, ice line down; moving it swaps them', () => {
    const inner = jupiter();
    expect(generatorMultiplier(inner, 'accretion').eq(boost)).toBe(true);
    expect(generatorMultiplier(inner, 'iceLine').eq(penalty)).toBe(true);
    const outer = moveOrbit(inner, 'outer');
    expect(generatorMultiplier(outer, 'accretion').eq(penalty)).toBe(true);
    expect(generatorMultiplier(outer, 'iceLine').eq(boost)).toBe(true);
    expect(generatorMultiplier(outer, 'planetEmbryo').eq(1)).toBe(true);
  });

  it('can move right away the first time, then waits its cooldown', () => {
    expect(orbitStatus(jupiter())).toEqual({ side: 'inner', secondsLeft: 0 });
    const moved = moveOrbit(jupiter(), 'outer');
    expect(orbitStatus(moved)).toEqual({ side: 'outer', secondsLeft: cooldownSeconds });
    const early = withStats(moved, { playTimeSeconds: 1000 + cooldownSeconds - 1 });
    expect(orbitStatus(early)!.secondsLeft).toBe(1);
    expect(moveOrbit(early, 'inner')).toBe(early);
    const ready = withStats(moved, { playTimeSeconds: 1000 + cooldownSeconds });
    expect(moveOrbit(ready, 'inner').stats.orbit).toBe('inner');
  });

  it('moving it to where it already is does nothing', () => {
    const s = jupiter();
    expect(moveOrbit(s, 'inner')).toBe(s);
  });
});

describe('pressure', () => {
  const { fullSeconds, rewardSeconds } = effectOf('plateTectonics', 'pressure');
  const at = (fraction: number) =>
    withStats(living(['plateTectonics'], { generators: { bombardment: 1 } }), {
      pressureSeconds: fullSeconds * fraction,
    });

  it('does not exist without its upgrade, and does not fill', () => {
    const s = living([]);
    expect(pressureStatus(s)).toBeNull();
    expect(releasePressure(s)).toBe(s);
    expect(tick(s, 100).state.stats.pressureSeconds).toBe(0);
  });

  it('fills on its own and stops when full', () => {
    expect(tick(at(0), fullSeconds / 2).state.stats.pressureSeconds).toBe(fullSeconds / 2);
    expect(tick(at(0), fullSeconds * 3).state.stats.pressureSeconds).toBe(fullSeconds);
  });

  it('can be released from a quarter on', () => {
    const low = at(0.249);
    expect(pressureStatus(low)!.ready).toBe(false);
    expect(releasePressure(low)).toBe(low);
    expect(pressureStatus(at(0.25))!.ready).toBe(true);
    expect(releasePressure(at(0.25)).stats.pressureSeconds).toBe(0);
  });

  it('pays with the square of the pressure: full 60 s, half 15 s', () => {
    expect(pressureStatus(at(1))!.rewardSeconds).toBe(rewardSeconds);
    expect(pressureStatus(at(0.5))!.rewardSeconds).toBe(rewardSeconds / 4);
    const half = at(0.5);
    const gained = releasePressure(half).resources.magma.sub(half.resources.magma);
    expect(gained.eq(productionPerSecond(half, 'bombardment').mul(rewardSeconds / 4))).toBe(true);
  });

  it('does not move the game clock', () => {
    const s = withStats(at(1), { playTimeSeconds: 500 });
    expect(releasePressure(s).stats.playTimeSeconds).toBe(500);
  });
});

describe('self-copy', () => {
  const { max, fullSeconds, catchSeconds } = effectOf('selfCopy', 'selfCopy');
  const rna = (copySeconds = 0) =>
    withStats(living(['selfCopy'], { generators: { rnaWorld: 1 } }), { copySeconds });

  it('does not exist without its upgrade, and does not grow', () => {
    const s = living([], { generators: { rnaWorld: 1 } });
    expect(selfCopyStatus(s)).toBeNull();
    expect(tick(s, 100).state.stats.copySeconds).toBe(0);
  });

  it('grows in a straight line from ×1 to its ceiling', () => {
    expect(generatorMultiplier(rna(0), 'rnaWorld').eq(1)).toBe(true);
    expect(generatorMultiplier(rna(fullSeconds / 2), 'rnaWorld').eq((1 + max) / 2)).toBe(true);
    expect(generatorMultiplier(rna(fullSeconds), 'rnaWorld').eq(max)).toBe(true);
    expect(generatorMultiplier(rna(fullSeconds), 'protocell').eq(1)).toBe(true);
    expect(selfCopyStatus(rna(fullSeconds / 2))).toEqual({
      multiplier: (1 + max) / 2,
      secondsLeft: fullSeconds / 2,
    });
  });

  it('a long step gives the same as many short ones, also across the ceiling', () => {
    const start = rna(fullSeconds - 100);
    const long = tick(start, 300).state;
    let short = start;
    for (let i = 0; i < 300; i++) short = tick(short, 1).state;
    expect(long.resources.rna.toNumber()).toBeCloseTo(short.resources.rna.toNumber(), 6);
    expect(long.stats.copySeconds).toBe(fullSeconds);
    // 100 s creciendo hasta el techo y 200 s en el techo, a mano.
    const from = 1 + (max - 1) * ((fullSeconds - 100) / fullSeconds);
    const perSecond = D(GENERATORS.rnaWorld.produces.perSecond).toNumber();
    const expected = perSecond * (100 * ((from + max) / 2) + 200 * max);
    expect(long.resources.rna.toNumber()).toBeCloseTo(expected, 6);
  });

  it('a long step is also exact when a surge ends inside it', () => {
    const start = withStats(
      living(['selfCopy', 'primordialSoup'], { generators: { rnaWorld: 1 } }),
      {
        copySeconds: fullSeconds - 50,
        surgeEndsAt: { ...rna().stats.surgeEndsAt, livingEarth: 20 },
      },
    );
    let short = start;
    for (let i = 0; i < 200; i++) short = tick(short, 0.5).state;
    const long = tick(start, 100).state;
    expect(long.resources.rna.toNumber()).toBeCloseTo(short.resources.rna.toNumber(), 6);
  });

  it('each storm caught brings it forward, up to the ceiling; other phenomena do not', () => {
    const visible = (era: 'livingEarth' | 'planet', copySeconds: number) =>
      withStats(rna(copySeconds), {
        phenomenaSeen: 1,
        phenomena: [{ era, appearedAt: 0, n: 1, slot: 0, echo: false }],
      });
    expect(catchPhenomenon(visible('livingEarth', 0), 1).stats.copySeconds).toBe(catchSeconds);
    expect(catchPhenomenon(visible('planet', 0), 1).stats.copySeconds).toBe(0);
    const almost = visible('livingEarth', fullSeconds - 1);
    expect(catchPhenomenon(almost, 1).stats.copySeconds).toBe(fullSeconds);
  });
});

describe('mechanics with the game closed', () => {
  const all = withStats(
    living(['plateTectonics', 'selfCopy', 'jupiterMigration'], { generators: { rnaWorld: 1 } }),
    {
      playTimeSeconds: 100,
      pressureSeconds: 30,
      copySeconds: 300,
      orbit: 'outer',
      orbitMovedAt: 90,
    },
  );

  it('pressure and self-copy wait; the orbit cooldown runs', () => {
    const { state } = simulateOffline(all, 3600);
    expect(state.stats.pressureSeconds).toBe(30);
    expect(state.stats.copySeconds).toBe(300);
    expect(orbitStatus(state)).toEqual({ side: 'outer', secondsLeft: 0 });
  });

  it('the multiplier reached so far applies to what is produced offline', () => {
    const { state, summary } = simulateOffline(all, 3600);
    const seconds = summary.efficiency.mul(3600);
    const expected = productionPerSecond(all, 'rnaWorld').mul(seconds);
    expect(state.resources.rna.toNumber()).toBeCloseTo(expected.toNumber(), 6);
  });
});

describe('a Big Crunch', () => {
  it('resets every mechanic', () => {
    const s = withStats(
      living(['plateTectonics'], { starsProduced: 1e6, generators: { dwarfGalaxy: 1 } }),
      {
        playTimeSeconds: 100,
        merges: 3,
        orbit: 'outer',
        orbitMovedAt: 50,
        pressureSeconds: 100,
        copySeconds: 100,
      },
    );
    const next = bigCrunch(s);
    expect(next).not.toBe(s);
    const { merges, orbit, orbitMovedAt, pressureSeconds, copySeconds } =
      createInitialState().stats;
    expect(next.stats).toMatchObject({
      merges,
      orbit,
      orbitMovedAt,
      pressureSeconds,
      copySeconds,
    });
    expect(merges).toBe(0);
  });
});

it('the clocks of the mechanics take their limit from the content', () => {
  expect(MECHANIC_CLOCK_LIMITS).toEqual({
    pressureSeconds: effectOf('plateTectonics', 'pressure').fullSeconds,
    copySeconds: effectOf('selfCopy', 'selfCopy').fullSeconds,
  });
});
