import { burst, createPool, liveCount, resizePool, spiralBurst, stepParticles } from './particles';

/** Generador fijo para que el test sea determinista. */
const fixed = () => 0.5;

describe('particle pool', () => {
  it('never holds more than its capacity', () => {
    const pool = createPool(300);
    burst(pool, 0, 0, 400, 20, [5, 6, 7], 1, fixed);
    expect(pool.items).toHaveLength(300);
    expect(liveCount(pool)).toBe(300);
  });

  it('moves, slows down and dies', () => {
    const pool = createPool(10);
    burst(pool, 0, 0, 1, 20, [7], 0.5, fixed);
    const particle = pool.items[0];
    const speed = Math.hypot(particle.vx, particle.vy);
    stepParticles(pool, 0.1);
    expect(Math.hypot(particle.x, particle.y)).toBeGreaterThan(0);
    expect(Math.hypot(particle.vx, particle.vy)).toBeLessThan(speed);
    for (let i = 0; i < 5; i++) stepParticles(pool, 0.1);
    expect(liveCount(pool)).toBe(0);
  });

  it('resizes without losing the cursor', () => {
    const pool = createPool(300);
    burst(pool, 0, 0, 250, 20, [7], 1, fixed);
    resizePool(pool, 120);
    expect(pool.items).toHaveLength(120);
    expect(pool.cursor).toBeLessThan(120);
  });

  it('ignores NaN and negative time steps', () => {
    const pool = createPool(2);
    burst(pool, 1, 1, 1, 20, [7], 1, fixed);
    const { x, y } = pool.items[0];
    stepParticles(pool, NaN);
    stepParticles(pool, -1);
    expect(pool.items[0]).toMatchObject({ x, y, life: 1 });
  });
});

describe('spiralBurst', () => {
  it('sends every particle toward the center, ending closer than it started', () => {
    const pool = createPool(40);
    const start = { x: 30, y: -12 };
    let seed = 0;
    const random = () => (seed = (seed + 0.37) % 1);
    spiralBurst(pool, start.x, start.y, 0, 0, 12, [5, 6, 7], 1, random);
    expect(liveCount(pool)).toBe(12);
    const from = Math.hypot(start.x, start.y);
    for (let i = 0; i < 60; i++) stepParticles(pool, 1 / 60);
    for (const p of pool.items.filter((q) => q.life > 0)) {
      expect(Math.hypot(p.x, p.y)).toBeLessThan(from);
    }
  });

  it('is not a straight line: particles also move sideways', () => {
    const pool = createPool(4);
    spiralBurst(pool, 20, 0, 0, 0, 2, [7], 1, () => 0.5);
    const p = pool.items[0];
    expect(Math.abs(p.vy)).toBeGreaterThan(0);
    expect(p.vx).toBeLessThan(0);
  });

  it('reuses the pool objects and never exceeds its capacity', () => {
    const pool = createPool(10);
    const before = [...pool.items];
    spiralBurst(pool, 5, 5, 0, 0, 25, [7], 1, () => 0.3);
    expect(pool.items).toHaveLength(10);
    pool.items.forEach((p, i) => expect(p).toBe(before[i]));
  });

  it('does nothing in an empty pool', () => {
    expect(() => spiralBurst(createPool(0), 1, 1, 0, 0, 5, [7], 1)).not.toThrow();
  });
});
