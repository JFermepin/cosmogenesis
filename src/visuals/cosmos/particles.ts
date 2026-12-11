/**
 * Partículas de los estallidos en un pool fijo: nunca hay más de `capacity` y no se crean objetos
 * por frame. Unidades: celdas (píxeles gordos) y segundos. Colores: índices de la paleta de la era
 * (0–7) u 8 = blanco.
 */
export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: number;
  /** Punto de 2 × 2 celdas. */
  big: boolean;
}

export interface ParticlePool {
  items: Particle[];
  cursor: number;
}

/** Cada segundo la velocidad queda en el 8 % (como el prototipo). */
const DRAG_PER_SECOND = 0.08;

function deadParticle(): Particle {
  'worklet';
  return { x: 0, y: 0, vx: 0, vy: 0, life: 0, color: 7, big: false };
}

export function createPool(capacity: number): ParticlePool {
  'worklet';
  const items: Particle[] = [];
  for (let i = 0; i < capacity; i++) items.push(deadParticle());
  return { items, cursor: 0 };
}

export function resizePool(pool: ParticlePool, capacity: number): void {
  'worklet';
  while (pool.items.length < capacity) pool.items.push(deadParticle());
  if (pool.items.length > capacity) pool.items.length = capacity;
  pool.cursor = capacity > 0 ? pool.cursor % capacity : 0;
}

/** Round-robin con cursor circular: pisa la partícula siguiente aunque esté viva, haya o no muertas. */
export function burst(
  pool: ParticlePool,
  x: number,
  y: number,
  count: number,
  speed: number,
  colors: readonly number[],
  life: number,
  random: () => number = Math.random,
): void {
  'worklet';
  const size = pool.items.length;
  if (size === 0) return;
  for (let i = 0; i < count; i++) {
    const p = pool.items[pool.cursor];
    pool.cursor = (pool.cursor + 1) % size;
    const angle = random() * Math.PI * 2;
    const v = speed * (0.35 + random() * 0.8);
    p.x = x;
    p.y = y;
    p.vx = Math.cos(angle) * v;
    p.vy = Math.sin(angle) * v;
    p.life = life;
    p.color = colors[Math.floor(random() * colors.length) % colors.length];
    p.big = random() < 0.25;
  }
}

/**
 * Partículas que salen de (x, y) y caen hacia (cx, cy) con una componente de lado: no llegan en
 * línea recta. Con el arrastre del pool recorren el 70 % de la distancia en `life` segundos.
 */
export function spiralBurst(
  pool: ParticlePool,
  x: number,
  y: number,
  cx: number,
  cy: number,
  count: number,
  colors: readonly number[],
  life: number,
  random: () => number = Math.random,
): void {
  'worklet';
  const size = pool.items.length;
  if (size === 0) return;
  const dx = cx - x;
  const dy = cy - y;
  const distance = Math.hypot(dx, dy);
  if (distance < 0.001) return;
  const ux = dx / distance;
  const uy = dy / distance;
  // Desplazamiento total de una partícula con arrastre = velocidad inicial × este factor.
  const reach = (1 - Math.pow(DRAG_PER_SECOND, life)) / -Math.log(DRAG_PER_SECOND);
  for (let i = 0; i < count; i++) {
    const p = pool.items[pool.cursor];
    pool.cursor = (pool.cursor + 1) % size;
    const speed = (distance * (0.55 + random() * 0.3)) / reach;
    const side = (random() < 0.5 ? -1 : 1) * speed * (0.3 + random() * 0.4);
    p.x = x;
    p.y = y;
    p.vx = ux * speed - uy * side;
    p.vy = uy * speed + ux * side;
    p.life = life;
    p.color = colors[Math.floor(random() * colors.length) % colors.length];
    p.big = false;
  }
}

export function stepParticles(pool: ParticlePool, dt: number): void {
  'worklet';
  if (!(dt > 0)) return;
  const drag = Math.pow(DRAG_PER_SECOND, dt);
  for (let i = 0; i < pool.items.length; i++) {
    const p = pool.items[i];
    if (p.life <= 0) continue;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= drag;
    p.vy *= drag;
    p.life -= dt;
  }
}

export function liveCount(pool: ParticlePool): number {
  'worklet';
  let count = 0;
  for (let i = 0; i < pool.items.length; i++) if (pool.items[i].life > 0) count++;
  return count;
}
