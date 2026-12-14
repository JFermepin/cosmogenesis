# Frente 1 — Código expandido de las tareas largas

Complemento de `2026-12-14-frente-1-manual-a-automatico.md`. Cada sección es una tarea del plan principal: ahí están el orden, los archivos y el commit; acá, el código completo. Los números salen de la calibración con el simulador (ver plan principal, "Números").

Convenciones para todo el archivo:

- "Reemplazá X por Y" quiere decir: buscá el texto exacto X en el archivo y cambialo por Y. Si X no aparece tal cual, **pará y reportalo** (el plan puede estar desactualizado); no improvises.
- Comentarios en español, como el resto del código. Prettier: singleQuote, printWidth 100, trailingComma all.
- Correr prettier solo sobre los archivos tocados: `npx prettier --write <archivos>`.

---

## A1 · Toque fijo y escalera de cada era

### A1.1 `src/engine/content/types.ts`

Reemplazá:

```ts
  /** Una mejora permanente comprada (sobrevive al Big Crunch). */
  | { type: 'permanentOwned'; upgrade: PermanentUpgradeId };
```

por:

```ts
  /** Una mejora permanente comprada (sobrevive al Big Crunch). */
  | { type: 'permanentOwned'; upgrade: PermanentUpgradeId }
  /** Una mejora de este universo comprada (la escalera de cada era se abre paso a paso). */
  | { type: 'upgradeOwned'; upgrade: UpgradeId };
```

Reemplazá:

```ts
  | { type: 'tapMultiplier'; factor: DecimalSource };
```

(es la última línea de `UpgradeEffect`) por:

```ts
  /** Escalera, paso 1: multiplica el toque de la era. */
  | { type: 'eraTapMultiplier'; era: EraId; factor: DecimalSource }
  /** Escalera, paso 2: con el calor al máximo, el toque de la era vale hasta ×factor. */
  | { type: 'eraHeatCap'; era: EraId; factor: DecimalSource }
  /** Escalera, paso 3: aparecen los fenómenos de la era. */
  | { type: 'phenomena'; era: EraId }
  /** Escalera, paso 4: la era compra sola sus generadores. */
  | { type: 'autobuy'; era: EraId }
  /** Habilita la ráfaga al rojo vivo. */
  | { type: 'redHotBurst' };
```

Si `UpgradeId` no está importado en `types.ts`, sumalo al import de `./ids`.

### A1.2 `src/engine/content/ids.ts`

En `UPGRADE_IDS`, reemplazá:

```ts
  'strongerFluctuations',
  'vacuumResonance',
  'quarkCondensation',
  'gluonBinding',
  'deuteriumBottleneck',
  'neutronFreezeOut',
  'photonDecoupling',
  'cosmicCooling',
  'jeansInstability',
```

por:

```ts
  'vacuumResonance',
  'glowingVacuum',
  'redHot',
  'strongerFluctuations',
  'quantumFoamBursts',
  'selfSustainingVacuum',
  'quarkCondensation',
  'gluonBinding',
  'deuteriumSpark',
  'primordialFurnace',
  'fusionFlashes',
  'fusionChain',
  'deuteriumBottleneck',
  'neutronFreezeOut',
  'photonDecoupling',
  'cosmicCooling',
  'stellarWind',
  'burningCores',
  'collapsingClouds',
  'stellarGenerations',
  'jeansInstability',
```

### A1.3 `src/engine/content/balance.ts`

Reemplazá:

```ts
import type { DecimalSource } from '../decimal';

/** Lo que da un toque sin mejoras, por era desbloqueada: el mínimo de cada recurso de toque. */
export const TAP_BASE: DecimalSource = 1;
/**
 * Fracción de la producción por segundo del recurso de cada era que suma un toque (si supera
 * `TAP_BASE`): con 5 toques por segundo, +25 % sobre lo que la era produce sola.
 */
export const TAP_RATE_FRACTION = 0.05;
```

por:

```ts
import type { DecimalSource } from '../decimal';
import type { EraId } from './ids';

/**
 * Lo que paga un toque sin mejoras, en el recurso de toque de cada era (`TAP_RESOURCE_BY_ERA`).
 * Valor fijo: domina al entrar a la era y pierde peso a medida que crecen sus generadores.
 * Calibrado con el simulador (frente 1): el toque baja de ~95 % a < 15 % del recurso en cada era.
 */
export const TAP_BASE_BY_ERA: Readonly<Partial<Record<EraId, DecimalSource>>> = {
  quantum: 1,
  nucleosynthesis: 4,
  stellar: 4,
};

/**
 * Fenómenos: cada cuánto aparecen (segundos de juego, ± jitter), cuánto quedan visibles y
 * cuántos segundos de producción de todo el universo paga atrapar uno.
 */
export const PHENOMENON = {
  intervalSeconds: 90,
  jitter: 0.3,
  visibleSeconds: 10,
  rewardSeconds: 45,
} as const;
```

### A1.4 `src/engine/content/index.ts`

Reemplazá:

```ts
  PROLOGUE_TAPS,
  RED_HOT_BURST,
  TAP_BASE,
  TAP_RATE_FRACTION,
```

por:

```ts
  PHENOMENON,
  PROLOGUE_TAPS,
  RED_HOT_BURST,
  TAP_BASE_BY_ERA,
```

### A1.5 `src/engine/content/upgrades.ts`

1. Borrá la entrada vieja completa:

```ts
  vacuumResonance: {
    id: 'vacuumResonance',
    era: 'quantum',
    cost: { resource: 'energy', amount: 1000 },
    effect: { type: 'tapMultiplier', factor: 3 },
    unlock: { type: 'resourceAtLeast', resource: 'energy', amount: 600 },
  },
```

2. Justo después de `export const UPGRADES: Readonly<Record<UpgradeId, Readonly<UpgradeDef>>> = {`, insertá:

```ts
  // Escalera cuántica: toque → calor (y al rojo vivo) → fenómenos → autocompra.
  vacuumResonance: {
    id: 'vacuumResonance',
    era: 'quantum',
    cost: { resource: 'energy', amount: 100 },
    effect: { type: 'eraTapMultiplier', era: 'quantum', factor: 3 },
    unlock: { type: 'always' },
  },
  glowingVacuum: {
    id: 'glowingVacuum',
    era: 'quantum',
    cost: { resource: 'energy', amount: 600 },
    effect: { type: 'eraHeatCap', era: 'quantum', factor: 3 },
    unlock: { type: 'upgradeOwned', upgrade: 'vacuumResonance' },
  },
  redHot: {
    id: 'redHot',
    era: 'quantum',
    cost: { resource: 'energy', amount: 1500 },
    effect: { type: 'redHotBurst' },
    unlock: { type: 'upgradeOwned', upgrade: 'glowingVacuum' },
  },
  quantumFoamBursts: {
    id: 'quantumFoamBursts',
    era: 'quantum',
    cost: { resource: 'quark', amount: 150 },
    effect: { type: 'phenomena', era: 'quantum' },
    unlock: { type: 'generatorAtLeast', generator: 'quarkField', count: 8 },
  },
  selfSustainingVacuum: {
    id: 'selfSustainingVacuum',
    era: 'quantum',
    cost: { resource: 'hadron', amount: 1000 },
    effect: { type: 'autobuy', era: 'quantum' },
    unlock: { type: 'resourceAtLeast', resource: 'hadron', amount: 600 },
  },
```

3. Justo antes de `  deuteriumBottleneck: {`, insertá:

```ts
  // Escalera de la nucleosíntesis. La autocompra se cobra en hidrógeno: en átomos retrasaba
  // ~6 min la compra de la era estelar (que también se paga en átomos).
  deuteriumSpark: {
    id: 'deuteriumSpark',
    era: 'nucleosynthesis',
    cost: { resource: 'hydrogen', amount: 500 },
    effect: { type: 'eraTapMultiplier', era: 'nucleosynthesis', factor: 3 },
    unlock: { type: 'always' },
  },
  primordialFurnace: {
    id: 'primordialFurnace',
    era: 'nucleosynthesis',
    cost: { resource: 'hydrogen', amount: 2000 },
    effect: { type: 'eraHeatCap', era: 'nucleosynthesis', factor: 3 },
    unlock: { type: 'upgradeOwned', upgrade: 'deuteriumSpark' },
  },
  fusionFlashes: {
    id: 'fusionFlashes',
    era: 'nucleosynthesis',
    cost: { resource: 'helium', amount: 5000 },
    effect: { type: 'phenomena', era: 'nucleosynthesis' },
    unlock: { type: 'generatorAtLeast', generator: 'heliumSynthesis', count: 10 },
  },
  fusionChain: {
    id: 'fusionChain',
    era: 'nucleosynthesis',
    cost: { resource: 'hydrogen', amount: 200000 },
    effect: { type: 'autobuy', era: 'nucleosynthesis' },
    unlock: { type: 'generatorAtLeast', generator: 'heliumSynthesis', count: 35 },
  },
```

4. Justo antes de `  jeansInstability: {`, insertá:

```ts
  // Escalera estelar. Los pasos 3 y 4 se abren por cantidad de un generador y no por saldo: el
  // jugador gasta todo lo que tiene, así que un umbral de saldo alto no se alcanza nunca.
  stellarWind: {
    id: 'stellarWind',
    era: 'stellar',
    cost: { resource: 'gas', amount: 400 },
    effect: { type: 'eraTapMultiplier', era: 'stellar', factor: 3 },
    unlock: { type: 'always' },
  },
  burningCores: {
    id: 'burningCores',
    era: 'stellar',
    cost: { resource: 'gas', amount: 2000 },
    effect: { type: 'eraHeatCap', era: 'stellar', factor: 3 },
    unlock: { type: 'upgradeOwned', upgrade: 'stellarWind' },
  },
  collapsingClouds: {
    id: 'collapsingClouds',
    era: 'stellar',
    cost: { resource: 'star', amount: 8000 },
    effect: { type: 'phenomena', era: 'stellar' },
    unlock: { type: 'generatorAtLeast', generator: 'stellarCollapse', count: 28 },
  },
  stellarGenerations: {
    id: 'stellarGenerations',
    era: 'stellar',
    cost: { resource: 'oxygen', amount: 150000 },
    effect: { type: 'autobuy', era: 'stellar' },
    unlock: { type: 'generatorAtLeast', generator: 'oxygenFusion', count: 40 },
  },
```

### A1.6 `src/engine/conditions.ts`

En `isConditionMet`, reemplazá:

```ts
    case 'permanentOwned':
      return state.prestige.permanentUpgrades.includes(condition.upgrade);
```

por:

```ts
    case 'permanentOwned':
      return state.prestige.permanentUpgrades.includes(condition.upgrade);
    case 'upgradeOwned':
      return state.upgrades.includes(condition.upgrade);
```

### A1.7 `src/engine/formulas.ts`

1. En el import de `./content`, reemplazá `  TAP_BASE,\n  TAP_RATE_FRACTION,\n` por `  TAP_BASE_BY_ERA,\n`, y sumá `  type UpgradeEffect,` después de `  type TieredUpgradeId,`.

2. Reemplazá:

```ts
/** Multiplicador del toque por calor: 1 + (techo − 1) · calor, con el calor acotado a [0, 1]. */
export function heatTapMultiplier(state: GameState, heat: number): Decimal {
  const h = Number.isFinite(heat) ? Math.min(1, Math.max(0, heat)) : 0;
  const cap = tierValue(state, 'stellarForge', 1);
  return snapDecimal(cap.sub(1).mul(h).add(1));
}
```

por:

```ts
/** Producto de los `factor` de las mejoras compradas con efecto `type` sobre la era. */
function eraUpgradeFactor(
  state: GameState,
  type: 'eraTapMultiplier' | 'eraHeatCap',
  era: EraId,
): Decimal {
  return state.upgrades.reduce((acc, upgradeId) => {
    const effect: UpgradeEffect = UPGRADES[upgradeId].effect;
    return effect.type === type && effect.era === era ? acc.mul(effect.factor) : acc;
  }, D(1));
}

/** Si alguna mejora comprada tiene un efecto que cumple `match`. */
export function hasUpgradeEffect(
  state: GameState,
  match: (effect: UpgradeEffect) => boolean,
): boolean {
  return state.upgrades.some((id) => match(UPGRADES[id].effect));
}

/** Multiplicador de las mejoras de toque de la era (escalera, paso 1). */
export function eraTapMultiplier(state: GameState, era: EraId): Decimal {
  return eraUpgradeFactor(state, 'eraTapMultiplier', era);
}

/**
 * Techo del calor de la era: factor del paso 2 (1 si no se compró) × valor de la Forja (1 en el
 * nivel 0).
 */
export function heatCap(state: GameState, era: EraId): Decimal {
  return snapDecimal(
    eraUpgradeFactor(state, 'eraHeatCap', era).mul(tierValue(state, 'stellarForge', 1)),
  );
}

/** Multiplicador del toque de la era por calor: 1 + (techo − 1) · calor, con el calor en [0, 1]. */
export function heatTapMultiplier(state: GameState, heat: number, era: EraId): Decimal {
  const h = Number.isFinite(heat) ? Math.min(1, Math.max(0, heat)) : 0;
  return snapDecimal(heatCap(state, era).sub(1).mul(h).add(1));
}
```

3. Reemplazá la función `tapValue` entera:

```ts
export function tapValue(state: GameState): Decimal {
  return state.upgrades
    .reduce((acc, upgradeId) => {
      const effect = UPGRADES[upgradeId].effect;
      return effect.type === 'tapMultiplier' ? acc.mul(effect.factor) : acc;
    }, D(TAP_BASE))
    .mul(permanentFactor(state, 'tapMultiplier'))
    .mul(archetypeFactor(state, 'tapMultiplier'));
}
```

por:

```ts
/** Multiplicadores globales del toque (permanentes y arquetipo), iguales para todas las eras. */
export function tapValue(state: GameState): Decimal {
  return permanentFactor(state, 'tapMultiplier').mul(archetypeFactor(state, 'tapMultiplier'));
}
```

4. Reemplazá el comentario y el cuerpo de `tapGains`:

```ts
/**
 * Lo que paga un toque con `heat`, en orden de eras: el recurso de toque de cada era desbloqueada.
 * Cada uno vale `tapValue × max(1, TAP_RATE_FRACTION × lo que ese recurso produce por segundo) ×
 * calor`: nunca queda en nada y escala con el progreso.
 */
export function tapGains(state: GameState, heat = 0): TapGain[] {
  const factor = tapValue(state).mul(heatTapMultiplier(state, heat));
  return ERA_IDS.flatMap((era) => {
    const resource = TAP_RESOURCE_BY_ERA[era];
    if (resource === undefined || !state.unlocked.eras.includes(era)) return [];
    const share = resourceRatePerSecond(state, resource).mul(TAP_RATE_FRACTION);
    return [{ era, resource, amount: snapDecimal(factor.mul(share.gt(1) ? share : D(1))) }];
  });
}
```

por:

```ts
/**
 * Lo que paga un toque con `heat`, en orden de eras: el recurso de toque de cada era desbloqueada.
 * Cada uno vale `TAP_BASE_BY_ERA × mejoras de toque de la era × tapValue × calor de la era`:
 * un valor fijo, que pierde peso a medida que crecen los generadores.
 */
export function tapGains(state: GameState, heat = 0): TapGain[] {
  const global = tapValue(state);
  return ERA_IDS.flatMap((era) => {
    const resource = TAP_RESOURCE_BY_ERA[era];
    const base = TAP_BASE_BY_ERA[era];
    if (resource === undefined || base === undefined || !state.unlocked.eras.includes(era)) {
      return [];
    }
    const amount = D(base)
      .mul(eraTapMultiplier(state, era))
      .mul(global)
      .mul(heatTapMultiplier(state, heat, era));
    return [{ era, resource, amount: snapDecimal(amount) }];
  });
}
```

5. Si después de esto `resourceRatePerSecond` o `D` quedan sin uso en el archivo, no los borres: se usan en otras funciones (verificá con tsc).

### A1.8 `src/engine/actions.ts`

1. En el import de `./formulas`, sumá `hasUpgradeEffect`.
2. Reemplazá:

```ts
export function canRedHotBurst(state: GameState): boolean {
  if (!state.bigBangDone) return false;
```

por:

```ts
export function canRedHotBurst(state: GameState): boolean {
  if (!state.bigBangDone) return false;
  if (!hasUpgradeEffect(state, (e) => e.type === 'redHotBurst')) return false;
```

### A1.9 `src/engine/index.ts`

En el bloque `export { ... } from './formulas';` sumá, en orden alfabético: `eraTapMultiplier`, `hasUpgradeEffect`, `heatCap`.

### A1.10 `src/screens/effect-text.ts`

Reemplazá el comentario y el `switch`:

```ts
 * - `unlocksProject`: nada (su descripción no tiene número).
 * - el resto: el factor mismo (se muestra como ×factor).
 */
```

por:

```ts
 * - `unlocksProject`, `phenomena`, `autobuy`, `redHotBurst`: nada (su descripción no tiene número).
 * - el resto: el factor mismo (se muestra como ×factor).
 */
```

y:

```ts
    case 'unlocksProject':
      return { value: '' };
```

por:

```ts
    case 'unlocksProject':
    case 'phenomena':
    case 'autobuy':
    case 'redHotBurst':
      return { value: '' };
```

En `src/screens/effect-text.test.ts`, agregá al final:

```ts
describe('effectText for the ladder', () => {
  const plain = (value: Decimal) => value.toString();

  it('shows the factor of the tap and heat steps', () => {
    expect(effectText(UPGRADES.vacuumResonance.effect, plain)).toEqual({ value: '3' });
    expect(effectText(UPGRADES.glowingVacuum.effect, plain)).toEqual({ value: '3' });
  });

  it('has no number for phenomena, autobuy and the red-hot burst', () => {
    for (const id of ['quantumFoamBursts', 'selfSustainingVacuum', 'redHot'] as const) {
      expect(effectText(UPGRADES[id].effect, plain)).toEqual({ value: '' });
    }
  });
});
```

(sumá `type Decimal` y `UPGRADES` al import de `@/engine` del test si no están).

### A1.11 `src/visuals/scene-layers.ts`

Las mejoras de la escalera todavía no tienen capa visual (eso es del frente 2). Reemplazá:

```ts
/** Exhaustivo: si se agrega una mejora sin capa, no compila. */
export const SCENE_LAYERS: Readonly<Record<UpgradeId, SceneLayerDef>> = {
```

por:

```ts
/**
 * Las mejoras con capa propia. Las de la escalera (frente 1) todavía no tienen: las suma el
 * frente 2. `LAYERED_UPGRADE_IDS` lista las que sí.
 */
export const SCENE_LAYERS: Readonly<Partial<Record<UpgradeId, SceneLayerDef>>> = {
```

y reemplazá `sceneLayers` entera:

```ts
/** Las capas de la escena de `era`: mejoras compradas de esa era, en el orden de `UPGRADE_IDS`. */
export function sceneLayers(state: GameState, era: EraId): UpgradeId[] {
  return UPGRADE_IDS.filter((id) => state.upgrades.includes(id) && SCENE_LAYERS[id].era === era);
}
```

por:

```ts
/** Las mejoras que tienen capa, en el orden de `UPGRADE_IDS`. */
export const LAYERED_UPGRADE_IDS: readonly UpgradeId[] = UPGRADE_IDS.filter(
  (id) => SCENE_LAYERS[id] !== undefined,
);

/** Las capas de la escena de `era`: mejoras compradas de esa era, en el orden de `UPGRADE_IDS`. */
export function sceneLayers(state: GameState, era: EraId): UpgradeId[] {
  return LAYERED_UPGRADE_IDS.filter(
    (id) => state.upgrades.includes(id) && SCENE_LAYERS[id]?.era === era,
  );
}
```

Los seis `SCENE_LAYERS[layers[i] as keyof typeof SCENE_LAYERS]` de `src/visuals/cosmos/layers/*.ts` ya chequean `undefined`: no se tocan (si tsc se queja en alguno, agregá `if (def === undefined) continue;` antes de usarlo y reportalo).

### A1.12 Tests de visuales que suponían "toda mejora tiene capa"

**`src/visuals/scene-layers.test.ts`**: reemplazá el import de `@/engine` por `import { ERA_IDS, UPGRADES, bigCrunch, type EraId } from '@/engine';`, sumá `LAYERED_UPGRADE_IDS` al import de `./scene-layers`, y reemplazá **todas** las apariciones de `UPGRADE_IDS` por `LAYERED_UPGRADE_IDS` y de `SCENE_LAYERS[id]` por `SCENE_LAYERS[id]!`. Además reemplazá:

```ts
  it('has a layer for every upgrade, in the era of its upgrade', () => {
    expect(Object.keys(SCENE_LAYERS).sort()).toEqual([...LAYERED_UPGRADE_IDS].sort());
```

(como queda tras el reemplazo) por:

```ts
  it('gives a layer to the upgrades that had one, in the era of its upgrade', () => {
    expect(Object.keys(SCENE_LAYERS).sort()).toEqual([...LAYERED_UPGRADE_IDS].sort());
    expect(LAYERED_UPGRADE_IDS).toHaveLength(15);
```

y el test `lists only the bought upgrades of that era, in a stable order` por:

```ts
it('lists only the bought upgrades of that era, in a stable order', () => {
  for (const era of ERA_IDS) {
    expect(sceneLayers(all, era)).toEqual(
      LAYERED_UPGRADE_IDS.filter((id) => UPGRADES[id].era === era),
    );
  }
  const some = makeState({
    upgrades: ['strongerFluctuations', 'vacuumResonance', 'jeansInstability', 'glowingVacuum'],
  });
  // La escalera (glowingVacuum) no tiene capa: no aparece.
  expect(sceneLayers(some, 'quantum')).toEqual(['vacuumResonance', 'strongerFluctuations']);
  expect(sceneLayers(some, 'stellar')).toEqual(['jeansInstability']);
  expect(sceneLayers(some, 'planet')).toEqual([]);
});
```

`const all = makeState({ upgrades: [...LAYERED_UPGRADE_IDS] });` y `upgrades: [...LAYERED_UPGRADE_IDS]` en el test del Big Crunch quedan bien con el reemplazo.

**`src/visuals/cosmos/layers/layers.test.ts`**: sumá `import { LAYERED_UPGRADE_IDS } from '../../scene-layers';` (o agregalo al import existente de `../../scene-layers`), sacá `UPGRADE_IDS` del import de `@/engine`, reemplazá **todas** las apariciones de `UPGRADE_IDS` por `LAYERED_UPGRADE_IDS` y de `SCENE_LAYERS[id]` / `SCENE_LAYERS[u]` por `SCENE_LAYERS[id]!` / `SCENE_LAYERS[u]!`.

**`src/visuals/scene-input.test.ts`**: reemplazá:

```ts
const state = makeState({ upgrades: [UPGRADE_IDS[1], UPGRADE_IDS[0], UPGRADE_IDS[5]] });
expect(sceneInputFrom(state, flags).layers).toEqual([UPGRADE_IDS[0], UPGRADE_IDS[1]]);
// En otra era, las capas de la era vieja ya no están.
const later = makeState({ era: 'nucleosynthesis', upgrades: [UPGRADE_IDS[0], UPGRADE_IDS[5]] });
expect(sceneInputFrom(later, flags).layers).toEqual([UPGRADE_IDS[5]]);
```

por:

```ts
const state = makeState({
  upgrades: ['strongerFluctuations', 'vacuumResonance', 'deuteriumBottleneck'],
});
expect(sceneInputFrom(state, flags).layers).toEqual(['vacuumResonance', 'strongerFluctuations']);
// En otra era, las capas de la era vieja ya no están.
const later = makeState({
  era: 'nucleosynthesis',
  upgrades: ['strongerFluctuations', 'deuteriumBottleneck'],
});
expect(sceneInputFrom(later, flags).layers).toEqual(['deuteriumBottleneck']);
```

**`src/visuals/fx/purchase.test.ts`**: reemplazá `  const id = UPGRADE_IDS[0];` por `  const id = 'strongerFluctuations' as const;` y sacá `UPGRADE_IDS` del import si queda sin uso.

### A1.13 Tests del engine

**`src/engine/content/content.test.ts`** — reemplazá el test `upgrades have positive cost and multiplier factors > 1` entero por:

```ts
it('upgrades have a positive cost, and multiplier factors > 1', () => {
  for (const id of UPGRADE_IDS) {
    const def = UPGRADES[id];
    expect(D(def.cost.amount).gt(0)).toBe(true);
    if ('factor' in def.effect) expect(D(def.effect.factor).gt(1)).toBe(true);
  }
});

it('each era with generators has a full ladder of its own era: tap, heat, phenomena, autobuy', () => {
  const ladder = ['eraTapMultiplier', 'eraHeatCap', 'phenomena', 'autobuy'];
  for (const era of ['quantum', 'nucleosynthesis', 'stellar'] as const) {
    const steps = UPGRADE_IDS.filter((id) => {
      const effect = UPGRADES[id].effect;
      return ladder.includes(effect.type) && 'era' in effect && effect.era === era;
    });
    expect(steps.map((id) => UPGRADES[id].effect.type).sort()).toEqual([...ladder].sort());
    for (const id of steps) expect(UPGRADES[id].era).toBe(era);
  }
  expect(UPGRADE_IDS.filter((id) => UPGRADES[id].effect.type === 'redHotBurst')).toEqual([
    'redHot',
  ]);
});
```

**`src/engine/conditions.test.ts`** — en `the Big Bang unlocks the quantum era and the always-available generator`, reemplazá `    expect(s.unlocked.upgrades).toEqual([]);` por `    expect(s.unlocked.upgrades).toEqual(['vacuumResonance']);`. Y agregá al final del archivo:

```ts
describe('upgradeOwned', () => {
  it('opens each ladder step once the previous one is bought', () => {
    expect(makeState().unlocked.upgrades).not.toContain('glowingVacuum');
    const first = makeState({ upgrades: ['vacuumResonance'] });
    expect(first.unlocked.upgrades).toContain('glowingVacuum');
    expect(first.unlocked.upgrades).not.toContain('redHot');
    expect(isConditionMet(first, { type: 'upgradeOwned', upgrade: 'vacuumResonance' })).toBe(true);
    expect(isConditionMet(first, { type: 'upgradeOwned', upgrade: 'glowingVacuum' })).toBe(false);
  });
});
```

(importá `isConditionMet` de `./conditions` si el test no lo importa).

**`src/engine/formulas.test.ts`** — reemplazá el `describe('tapValue', ...)` entero por:

```ts
describe('tapValue', () => {
  it('is the global tap factor: 1 without permanents or archetype; the ladder does not count', () => {
    expect(tapValue(makeState()).toNumber()).toBe(1);
    expect(tapValue(makeState({ upgrades: ['vacuumResonance'] })).toNumber()).toBe(1);
  });
});

/** El `factor` de una mejora de la escalera (falla si no tiene). */
const ladderFactor = (id: UpgradeId) => {
  const effect = UPGRADES[id].effect;
  if (!('factor' in effect)) throw new Error(`${id} has no factor`);
  return D(effect.factor);
};

describe('ladder tap formulas', () => {
  it('eraTapMultiplier multiplies only the era of the upgrade', () => {
    const s = makeState({ era: 'nucleosynthesis', upgrades: ['vacuumResonance'] });
    expect(eraTapMultiplier(s, 'quantum').eq(ladderFactor('vacuumResonance'))).toBe(true);
    expect(eraTapMultiplier(s, 'nucleosynthesis').eq(1)).toBe(true);
  });

  it('heatCap is the step-2 factor of the era times the forge value', () => {
    expect(heatCap(makeState(), 'quantum').eq(1)).toBe(true);
    const glowing = makeState({ upgrades: ['vacuumResonance', 'glowingVacuum'] });
    expect(heatCap(glowing, 'quantum').eq(ladderFactor('glowingVacuum'))).toBe(true);
    expect(heatCap(glowing, 'nucleosynthesis').eq(1)).toBe(true);
    const forged = makeState({
      upgrades: ['vacuumResonance', 'glowingVacuum'],
      prestige: { tieredLevels: { stellarForge: 1 } },
    });
    const forge = D(TIERED_UPGRADES.stellarForge.tiers[0].value);
    expect(heatCap(forged, 'quantum').eq(ladderFactor('glowingVacuum').mul(forge))).toBe(true);
    expect(heatCap(forged, 'stellar').eq(forge)).toBe(true);
  });

  it('heatTapMultiplier goes from 1 to the cap of its era', () => {
    const glowing = makeState({ upgrades: ['vacuumResonance', 'glowingVacuum'] });
    expect(heatTapMultiplier(glowing, 0, 'quantum').eq(1)).toBe(true);
    expect(heatTapMultiplier(glowing, 1, 'quantum').eq(heatCap(glowing, 'quantum'))).toBe(true);
    expect(heatTapMultiplier(glowing, 1, 'stellar').eq(1)).toBe(true);
  });
});
```

Sumá al import de `./formulas`: `eraTapMultiplier`, `heatCap`, `heatTapMultiplier`; al de `./content`: `TIERED_UPGRADES`, `UPGRADES`, `type UpgradeId`.

**`src/engine/actions.test.ts`**:

1. En el import de `./content`, sacá `TAP_RATE_FRACTION` y sumá `TAP_BASE_BY_ERA`, `UPGRADES`, `type EraId`, `type UpgradeId`.
2. Reemplazá el `describe('tap in every unlocked era', ...)` entero por:

```ts
describe('tap in every unlocked era', () => {
  const base = (era: EraId) => D(TAP_BASE_BY_ERA[era] ?? 0);
  const factor = (id: UpgradeId) => {
    const effect = UPGRADES[id].effect;
    if (!('factor' in effect)) throw new Error(`${id} has no factor`);
    return D(effect.factor);
  };

  it('pays the fixed base of each unlocked era at once, without choosing an era', () => {
    const s = tap(makeState({ era: 'stellar' }));
    expect(s.resources.energy.eq(base('quantum'))).toBe(true);
    expect(s.resources.hydrogen.eq(base('nucleosynthesis'))).toBe(true);
    expect(s.resources.gas.eq(base('stellar'))).toBe(true);
  });

  it('pays nothing for eras that are still locked', () => {
    const s = tap(makeState({ era: 'nucleosynthesis' }));
    expect(s.resources.hydrogen.eq(base('nucleosynthesis'))).toBe(true);
    expect(s.resources.gas.eq(0)).toBe(true);
  });

  it('does not scale with production: the base stays fixed as generators grow', () => {
    const state = makeState({
      era: 'nucleosynthesis',
      generators: { fluctuation: 100, protonCapture: 400 },
    });
    const gained = tap(state).resources.hydrogen.sub(state.resources.hydrogen);
    expect(gained.eq(base('nucleosynthesis'))).toBe(true);
  });

  it('the ladder multiplies only its era, and heat only up to the cap of that era', () => {
    const state = makeState({ era: 'nucleosynthesis', upgrades: ['vacuumResonance'] });
    const cold = tap(state, 0);
    expect(cold.resources.energy.eq(base('quantum').mul(factor('vacuumResonance')))).toBe(true);
    expect(cold.resources.hydrogen.eq(base('nucleosynthesis'))).toBe(true);
    // Sin el paso 2 ni la Forja, el calor no suma nada.
    expect(tap(state, 1).resources.energy.eq(cold.resources.energy)).toBe(true);
    const glowing = makeState({ upgrades: ['vacuumResonance', 'glowingVacuum'] });
    const hot = tap(glowing, 1);
    const expected = base('quantum').mul(factor('vacuumResonance')).mul(factor('glowingVacuum'));
    expect(hot.resources.energy.eq(expected)).toBe(true);
  });
});
```

3. En `describe('red-hot burst', ...)`: reemplazá `  const producing = () => makeState({ generators: { fluctuation: 5 } });` por `  const producing = () => makeState({ upgrades: ['redHot'], generators: { fluctuation: 5 } });`; en `counts burst stars for the Big Crunch` reemplazá `makeState({ era: 'stellar', generators: { stellarCollapse: 10 } })` por `makeState({ era: 'stellar', upgrades: ['redHot'], generators: { stellarCollapse: 10 } })`; en `a Big Crunch resets the cooldown` reemplazá `makeState({ starsProduced: 1e6, generators: { fluctuation: 5 } })` por `makeState({ starsProduced: 1e6, upgrades: ['redHot'], generators: { fluctuation: 5 } })`. Y sumá dentro del mismo `describe`:

```ts
it('needs the redHot upgrade', () => {
  const s = makeState({ generators: { fluctuation: 5 } });
  expect(canRedHotBurst(s)).toBe(false);
  expect(redHotBurst(s)).toBe(s);
});
```

### A1.14 `src/persistence/migrations.test.ts` (solo tolerar desbloqueos nuevos)

Con la escalera, `updateProgress` abre los pasos 1 (`always`) de las eras del fixture v2. En `describe('save v2 fixture')`, reemplazá el test `re-encodes to the same JSON` entero por:

```ts
it('re-encodes to the same JSON (new unlocks are only added)', () => {
  const loaded = decodeSave(migrate(JSON.parse(JSON.stringify(fixtureV2))))!;
  const reEncoded = JSON.parse(
    JSON.stringify(encodeSave(loaded, { sequence: loaded.sequence, savedAt: loaded.savedAt })),
  );
  const fixture = JSON.parse(JSON.stringify(fixtureV2));
  expect(reEncoded.state.unlocked.upgrades).toEqual(
    expect.arrayContaining(fixture.state.unlocked.upgrades),
  );
  delete reEncoded.state.unlocked.upgrades;
  delete fixture.state.unlocked.upgrades;
  expect(reEncoded).toEqual(fixture);
});
```

(A2 reescribe este archivo entero; esto es solo para que A1 quede verde).

---

## A2 · Estado nuevo, mejora de frecuencia y guardado v3

### A2.1 Contenido de la frecuencia

**`src/engine/content/ids.ts`**: reemplazá `export const TIERED_UPGRADE_IDS = ['stellarForge'] as const;` por `export const TIERED_UPGRADE_IDS = ['stellarForge', 'phenomenonFrequency'] as const;`.

**`src/engine/content/types.ts`**: en `TieredUpgradeDef`, reemplazá:

```ts
/** `heatTapCap`: techo del multiplicador del toque con calor al máximo (nivel 0: ×1). */
effect: 'heatTapCap';
```

por:

```ts
/**
 * `heatTapCap`: multiplica el techo del calor de cada era (nivel 0: ×1).
 * `phenomenonInterval`: multiplica el intervalo entre fenómenos (nivel 0: ×1; baja por nivel).
 */
effect: 'heatTapCap' | 'phenomenonInterval';
```

**`src/engine/content/tiered-upgrades.ts`**: después de la entrada `stellarForge` (antes del `};` final), agregá:

```ts
  // Costos verificados en balance.test: el nivel 1 con las ✦ del primer crunch; el último, no
  // antes del tercero (con 100 ✦ se pagaba al segundo por 1 ✦).
  phenomenonFrequency: {
    id: 'phenomenonFrequency',
    effect: 'phenomenonInterval',
    tiers: [
      { cost: 15, value: 0.8 },
      { cost: 45, value: 0.65 },
      { cost: 120, value: 0.5 },
    ],
  },
```

**`src/engine/content/content.test.ts`** — reemplazá el test `tiered upgrades cost and give strictly more at each tier` entero por:

```ts
it('tiered upgrades cost more and move their value further from 1 at each tier', () => {
  for (const id of TIERED_UPGRADE_IDS) {
    const { tiers, effect } = TIERED_UPGRADES[id];
    // El intervalo de los fenómenos baja con cada nivel; el techo del calor sube.
    const down = effect === 'phenomenonInterval';
    const better = (a: DecimalSource, b: DecimalSource) => (down ? D(a).lt(b) : D(a).gt(b));
    expect(tiers.length).toBeGreaterThan(0);
    tiers.forEach((tier, i) => {
      expect(D(tier.cost).gt(0)).toBe(true);
      expect(better(tier.value, 1)).toBe(true);
      if (i > 0) {
        expect(D(tier.cost).gt(tiers[i - 1].cost)).toBe(true);
        expect(better(tier.value, tiers[i - 1].value)).toBe(true);
      }
    });
  }
});
```

(sumá `type DecimalSource` al import de `../decimal` del test).

### A2.2 `src/engine/state.ts`

1. Sumá `ERA_IDS,` al import de `./content` (orden alfabético, después de `CONSTANT_IDS,`).
2. En `PrestigeState`, después de `  tieredLevels: Readonly<Record<TieredUpgradeId, number>>;` agregá:

```ts
  /** Fenómenos atrapados por era, de por vida (number: contador, como `crunches`). */
  phenomenaCaught: Readonly<Record<EraId, number>>;
  /** Eras con la autocompra apagada por el jugador (preferencia; sobrevive al Big Crunch). */
  autobuyOff: readonly EraId[];
```

y después del cierre de `PrestigeState` (antes de `export interface GameState {`):

```ts
/** Un fenómeno visible: de qué era es y cuándo apareció (tiempo de juego del universo). */
export interface ActivePhenomenon {
  era: EraId;
  appearedAt: number;
}
```

3. En `GameState.stats`, después de `lastBurstAt: number | null;` agregá:

```ts
/** Fenómeno visible ahora; null si no hay. */
phenomenon: ActivePhenomenon | null;
/** Cuándo aparece el próximo (tiempo de juego); null si no hay uno programado. */
nextPhenomenonAt: number | null;
/** Fenómenos que aparecieron en este universo (semilla del jitter). */
phenomenaSeen: number;
```

4. Después de la función `tieredLevels(...)`, agregá:

```ts
/** Contador por era completo: las eras que falten valen 0. */
export function eraCounts(counts: Partial<Record<EraId, number>> = {}): Record<EraId, number> {
  return Object.fromEntries(ERA_IDS.map((id) => [id, counts[id] ?? 0])) as Record<EraId, number>;
}
```

5. En `createInitialPrestige`, después de `    tieredLevels: tieredLevels(),` agregá `    phenomenaCaught: eraCounts(),` y `    autobuyOff: [],`.
6. En `createInitialState`, reemplazá `    stats: { playTimeSeconds: 0, starsProduced: D(0), lastBurstAt: null },` por:

```ts
    stats: {
      playTimeSeconds: 0,
      starsProduced: D(0),
      lastBurstAt: null,
      phenomenon: null,
      nextPhenomenonAt: null,
      phenomenaSeen: 0,
    },
```

Si `EraId` no está importado como tipo en `state.ts`, sumalo.

7. **`src/engine/index.ts`**: en el export de `./state`, sumá `eraCounts` y `type ActivePhenomenon`.

### A2.3 `src/engine/testing.ts`

Los tests escriben `prestige: { tieredLevels: { stellarForge: 2 } }`; con dos mejoras por niveles eso deja de compilar. `makeState` acepta registros parciales y los completa:

1. Sumá `EraId` y `TieredUpgradeId` a los tipos importados de `./content`, y `eraCounts` al import de `./state`.
2. Reemplazá `  prestige?: Partial<PrestigeState>;` por:

```ts
  /** Los registros por id pueden ser parciales: lo que falte vale 0. */
  prestige?: Partial<Omit<PrestigeState, 'tieredLevels' | 'phenomenaCaught'>> & {
    tieredLevels?: Partial<Record<TieredUpgradeId, number>>;
    phenomenaCaught?: Partial<Record<EraId, number>>;
  };
```

3. Reemplazá la firma y el cuerpo de `copyPrestige` y `withArchetype` para que trabajen sobre el prestige ya completo. Reemplazá:

```ts
    tieredLevels: { ...tieredLevels(prestige.tieredLevels) },
  };
}
```

por:

```ts
    tieredLevels: { ...tieredLevels(prestige.tieredLevels) },
    phenomenaCaught: eraCounts(prestige.phenomenaCaught),
    autobuyOff: [...prestige.autobuyOff],
  };
}
```

y en `makeState` reemplazá:

```ts
    prestige: copyPrestige(withArchetype({ ...base.prestige, ...overrides.prestige }, overrides)),
```

por:

```ts
    prestige: copyPrestige(
      withArchetype(
        {
          ...base.prestige,
          ...overrides.prestige,
          tieredLevels: tieredLevels(overrides.prestige?.tieredLevels),
          phenomenaCaught: eraCounts(overrides.prestige?.phenomenaCaught),
        },
        overrides,
      ),
    ),
```

(`tieredLevels(levels?)` ya completa con 0 lo que falta; si su parámetro no acepta `undefined` o un parcial, cambiá su tipo a `levels: Partial<Record<TieredUpgradeId, number>> = {}` en `state.ts`).

### A2.4 `src/engine/validate.ts`

1. Sumá `ERA_IDS,` al import de `./content`.
2. Antes de `isStateValid`, agregá:

```ts
/** Fenómenos y autocompra: contadores enteros ≥ 0, tiempos finitos y eras conocidas. */
function phenomenaValid(state: GameState): boolean {
  const { phenomenon, nextPhenomenonAt, phenomenaSeen, playTimeSeconds } = state.stats;
  const { phenomenaCaught, autobuyOff } = state.prestige;
  return (
    Number.isInteger(phenomenaSeen) &&
    phenomenaSeen >= 0 &&
    (nextPhenomenonAt === null || Number.isFinite(nextPhenomenonAt)) &&
    (phenomenon === null ||
      (ERA_IDS.includes(phenomenon.era) &&
        Number.isFinite(phenomenon.appearedAt) &&
        phenomenon.appearedAt >= 0 &&
        phenomenon.appearedAt <= playTimeSeconds)) &&
    ERA_IDS.every((id) => Number.isInteger(phenomenaCaught[id]) && phenomenaCaught[id] >= 0) &&
    knownUniqueIds(autobuyOff, ERA_IDS)
  );
}
```

3. En `isStateValid`, sumá `phenomenaValid(state) &&` como primera condición del `return (`.

En `src/engine/validate.test.ts` (o el test de invariantes que ya pruebe `isStateValid`), agregá:

```ts
describe('phenomena invariants', () => {
  it('rejects broken counters, times and eras', () => {
    const s = makeState();
    expect(isStateValid(s)).toBe(true);
    expect(isStateValid({ ...s, stats: { ...s.stats, phenomenaSeen: -1 } })).toBe(false);
    expect(isStateValid({ ...s, stats: { ...s.stats, nextPhenomenonAt: NaN } })).toBe(false);
    expect(
      isStateValid({
        ...s,
        stats: {
          ...s.stats,
          phenomenon: { era: 'quantum', appearedAt: s.stats.playTimeSeconds + 1 },
        },
      }),
    ).toBe(false);
    expect(
      isStateValid({
        ...s,
        prestige: {
          ...s.prestige,
          phenomenaCaught: { ...s.prestige.phenomenaCaught, quantum: 1.5 },
        },
      }),
    ).toBe(false);
    expect(
      isStateValid({ ...s, prestige: { ...s.prestige, autobuyOff: ['quantum', 'quantum'] } }),
    ).toBe(false);
  });
});
```

(si no existe `src/engine/validate.test.ts`, crealo con `import { isStateValid } from './validate';` y `import { makeState } from './testing';`).

### A2.5 `src/engine/prestige.ts` — verificar el Big Crunch

`bigCrunch` arma el universo nuevo desde `createInitialState()` y conserva `prestige`. Con eso `stats.phenomenon`, `nextPhenomenonAt` y `phenomenaSeen` vuelven a su valor inicial, y `phenomenaCaught` y `autobuyOff` sobreviven. No hace falta cambiar código: **leé `bigCrunch` y confirmalo**. Si arma `stats` a mano (sin `fresh.stats`), sumá los tres campos nuevos con sus valores iniciales. Agregá en `src/engine/prestige.test.ts`:

```ts
describe('Big Crunch and the frente 1 state', () => {
  it('keeps phenomenaCaught and autobuyOff, and resets the phenomenon cycle', () => {
    const s = makeState({
      starsProduced: 1e6,
      prestige: { phenomenaCaught: { quantum: 3 }, autobuyOff: ['stellar'] },
    });
    const busy = {
      ...s,
      stats: {
        ...s.stats,
        playTimeSeconds: 100,
        phenomenon: { era: 'quantum' as const, appearedAt: 95 },
        nextPhenomenonAt: null,
        phenomenaSeen: 4,
      },
    };
    const next = bigCrunch(busy);
    expect(next.prestige.phenomenaCaught.quantum).toBe(3);
    expect(next.prestige.autobuyOff).toEqual(['stellar']);
    expect(next.stats.phenomenon).toBeNull();
    expect(next.stats.nextPhenomenonAt).toBeNull();
    expect(next.stats.phenomenaSeen).toBe(0);
  });
});
```

### A2.6 `src/persistence/serialize.ts`

1. Sumá al import de `@/engine`: `eraCounts`, `type ActivePhenomenon`, `type EraId`.
2. En `SerializedState`, reemplazá `  stats: { playTimeSeconds: number; starsProduced: string; lastBurstAt: number | null };` por:

```ts
  stats: {
    playTimeSeconds: number;
    starsProduced: string;
    lastBurstAt: number | null;
    phenomenon: { era: string; appearedAt: number } | null;
    nextPhenomenonAt: number | null;
    phenomenaSeen: number;
  };
```

y en su `prestige`, después de `    tieredLevels: Record<string, number>;`, agregá `    phenomenaCaught: Record<string, number>;` y `    autobuyOff: string[];`.

3. En `encodeSave`, reemplazá:

```ts
        lastBurstAt: state.stats.lastBurstAt,
      },
```

por:

```ts
        lastBurstAt: state.stats.lastBurstAt,
        phenomenon: state.stats.phenomenon && { ...state.stats.phenomenon },
        nextPhenomenonAt: state.stats.nextPhenomenonAt,
        phenomenaSeen: state.stats.phenomenaSeen,
      },
```

y `        tieredLevels: { ...prestige.tieredLevels },` por:

```ts
        tieredLevels: { ...prestige.tieredLevels },
        phenomenaCaught: { ...prestige.phenomenaCaught },
        autobuyOff: [...prestige.autobuyOff],
```

4. Después de la función `tiered(...)`, agregá:

```ts
/** Contadores por era: si falta, 0; si no es un entero ≥ 0, el slot está corrupto (es progreso). */
function eraCounters(raw: unknown): Record<EraId, number> {
  const source = isRecord(raw) ? raw : {};
  return eraCounts(
    Object.fromEntries(
      ERA_IDS.map((id) => {
        const n = source[id];
        if (n === undefined) return [id, 0];
        if (typeof n !== 'number' || !Number.isInteger(n) || n < 0) throw new Corrupt();
        return [id, n];
      }),
    ),
  );
}

/**
 * El fenómeno visible: no es progreso, así que uno sin sentido (era desconocida, tiempo inválido o
 * "en el futuro") se descarta en vez de invalidar el slot.
 */
function phenomenonOrNull(raw: unknown, playTimeSeconds: number): ActivePhenomenon | null {
  if (!isRecord(raw)) return null;
  const era = ERA_IDS.find((id) => id === raw.era);
  const at = raw.appearedAt;
  if (era === undefined || typeof at !== 'number' || !Number.isFinite(at)) return null;
  if (at < 0 || at > playTimeSeconds) return null;
  return { era, appearedAt: at };
}

/** Un tiempo opcional: si no es un número finito ≥ 0, null (se reprograma solo). */
function timeOrNull(raw: unknown): number | null {
  return typeof raw === 'number' && Number.isFinite(raw) && raw >= 0 ? raw : null;
}

/** Un contador que no es progreso: si no es un entero ≥ 0, 0. */
function countOrZero(raw: unknown): number {
  return typeof raw === 'number' && Number.isInteger(raw) && raw >= 0 ? raw : 0;
}
```

5. En `decodePrestige`, después de `    tieredLevels: tiered(raw.tieredLevels),` agregá:

```ts
    phenomenaCaught: eraCounters(raw.phenomenaCaught),
    autobuyOff: idList(raw.autobuyOff, ERA_IDS),
```

6. En `decodeState`, reemplazá:

```ts
      lastBurstAt,
    },
    prestige: decodePrestige(raw.prestige),
```

por:

```ts
      lastBurstAt,
      phenomenon: phenomenonOrNull(stats.phenomenon, playTimeSeconds),
      nextPhenomenonAt: timeOrNull(stats.nextPhenomenonAt),
      phenomenaSeen: countOrZero(stats.phenomenaSeen),
    },
    prestige: decodePrestige(raw.prestige),
```

### A2.7 `src/persistence/migrations.ts`

Reemplazá `export const CURRENT_SAVE_VERSION = 2;` por `export const CURRENT_SAVE_VERSION = 3;`. Reemplazá el comentario y el objeto `MIGRATIONS`:

```ts
/**
 * v1 → v2 (Fase 6): el Big Bang no existía, así que toda partida v1 ya lo pasó. Los demás
 * campos nuevos de la v2 los completa `decodeSave` con su default.
 */
export const MIGRATIONS: Readonly<Record<number, SaveMigration>> = {
  1: (envelope) => ({
    ...envelope,
    state: isRecord(envelope.state) ? { ...envelope.state, bigBangDone: true } : envelope.state,
  }),
};
```

por:

```ts
/** `list` con `id` al final, si no estaba (un valor que no es array cuenta como vacío). */
const withId = (list: unknown, id: string): unknown[] => {
  const ids = Array.isArray(list) ? list : [];
  return ids.includes(id) ? ids : [...ids, id];
};

/**
 * v1 → v2 (Fase 6): el Big Bang no existía, así que toda partida v1 ya lo pasó.
 * v2 → v3 (Fase 6b, frente 1): la ráfaga al rojo vivo pasa a pedir la mejora `redHot`; una partida
 * que ya pasó el Big Bang la recibe comprada, para no perder la ráfaga que ya tenía.
 * Los demás campos nuevos de cada versión los completa `decodeSave` con su default.
 */
export const MIGRATIONS: Readonly<Record<number, SaveMigration>> = {
  1: (envelope) => ({
    ...envelope,
    state: isRecord(envelope.state) ? { ...envelope.state, bigBangDone: true } : envelope.state,
  }),
  2: (envelope) => {
    const state = envelope.state;
    if (!isRecord(state) || state.bigBangDone !== true) return envelope;
    const unlocked = isRecord(state.unlocked) ? state.unlocked : {};
    return {
      ...envelope,
      state: {
        ...state,
        upgrades: withId(state.upgrades, 'redHot'),
        unlocked: { ...unlocked, upgrades: withId(unlocked.upgrades, 'redHot') },
      },
    };
  },
};
```

### A2.8 Fixture v3: `src/persistence/__fixtures__/save-v3.json`

Creá el archivo con este contenido exacto (es el v2 con los campos nuevos; no se toca nunca más):

```json
{
  "saveVersion": 3,
  "sequence": 11,
  "savedAt": 1765700000000,
  "state": {
    "bigBangDone": true,
    "resources": {
      "energy": "7200",
      "quark": "0",
      "hadron": "0",
      "hydrogen": "0",
      "helium": "0",
      "atom": "0",
      "gas": "720",
      "star": "0",
      "carbon": "0",
      "oxygen": "0",
      "heavyElement": "0"
    },
    "generators": {
      "fluctuation": "30",
      "quarkField": "0",
      "confinement": "0",
      "protonCapture": "0",
      "heliumSynthesis": "0",
      "recombination": "0",
      "gasCloud": "12",
      "stellarCollapse": "0",
      "tripleAlpha": "0",
      "oxygenFusion": "0",
      "supernova": "0"
    },
    "upgrades": ["strongerFluctuations", "redHot"],
    "projects": [],
    "milestones": ["quantumVacuum", "firstThreeMinutes", "darkAges"],
    "unlocked": {
      "eras": ["quantum", "nucleosynthesis", "stellar"],
      "generators": ["fluctuation", "protonCapture", "gasCloud", "quarkField", "stellarCollapse"],
      "upgrades": [
        "strongerFluctuations",
        "jeansInstability",
        "vacuumResonance",
        "redHot",
        "deuteriumSpark",
        "stellarWind"
      ],
      "projects": []
    },
    "stats": {
      "playTimeSeconds": 3600,
      "starsProduced": "50",
      "lastBurstAt": 3500,
      "phenomenon": { "era": "stellar", "appearedAt": 3590 },
      "nextPhenomenonAt": null,
      "phenomenaSeen": 7
    },
    "prestige": {
      "singularities": "4",
      "totalSingularities": "20",
      "crunches": 3,
      "lifetimeSeconds": 3600,
      "constants": {
        "active": { "gravity": 2, "fineStructure": 2, "darkEnergy": 0 },
        "pending": { "gravity": 2, "fineStructure": 2, "darkEnergy": 0 }
      },
      "unlockedConstants": ["gravity", "fineStructure"],
      "permanentUpgrades": [],
      "discoveredArchetypes": ["fiery"],
      "activeArchetype": "fiery",
      "tieredLevels": { "stellarForge": 2, "phenomenonFrequency": 1 },
      "phenomenaCaught": { "quantum": 12, "nucleosynthesis": 5, "stellar": 2, "planet": 0 },
      "autobuyOff": ["quantum"]
    }
  },
  "pendingEvents": []
}
```

Antes de escribirlo, abrí `save-v2.json` y confirmá que `resources`, `generators`, `milestones` y `constants` coinciden con lo de arriba (salvo los campos nuevos); si no coinciden, copiá los del v2.

### A2.9 `src/persistence/migrations.test.ts`

Reemplazá todo desde `/** Campos que la v2 agrega a un guardado v1; no estaban en el fixture. */` hasta el final del archivo por:

```ts
/** Campos que la v2 agrega a un guardado v1; no estaban en el fixture. */
function stripV2Fields(envelope: Record<string, any>): void {
  expect(envelope.state.bigBangDone).toBe(true);
  delete envelope.state.bigBangDone;
  expect(envelope.state.prestige.discoveredArchetypes).toEqual([]);
  delete envelope.state.prestige.discoveredArchetypes;
  expect(envelope.state.prestige.activeArchetype).toBeNull();
  delete envelope.state.prestige.activeArchetype;
  expect(envelope.state.prestige.tieredLevels).toEqual({ stellarForge: 0 });
  delete envelope.state.prestige.tieredLevels;
  expect(envelope.state.stats.lastBurstAt).toBeNull();
  delete envelope.state.stats.lastBurstAt;
}

/** Campos que la v3 agrega a un guardado v1 o v2 (con el Big Bang hecho); no estaban en el fixture. */
function stripV3Fields(envelope: Record<string, any>): void {
  expect(envelope.state.upgrades).toContain('redHot');
  envelope.state.upgrades = envelope.state.upgrades.filter((id: string) => id !== 'redHot');
  expect(envelope.state.stats.phenomenon).toBeNull();
  delete envelope.state.stats.phenomenon;
  expect(envelope.state.stats.nextPhenomenonAt).toBeNull();
  delete envelope.state.stats.nextPhenomenonAt;
  expect(envelope.state.stats.phenomenaSeen).toBe(0);
  delete envelope.state.stats.phenomenaSeen;
  expect(envelope.state.prestige.phenomenaCaught).toEqual({
    quantum: 0,
    nucleosynthesis: 0,
    stellar: 0,
    planet: 0,
  });
  delete envelope.state.prestige.phenomenaCaught;
  expect(envelope.state.prestige.autobuyOff).toEqual([]);
  delete envelope.state.prestige.autobuyOff;
  expect(envelope.state.prestige.tieredLevels.phenomenonFrequency).toBe(0);
  delete envelope.state.prestige.tieredLevels.phenomenonFrequency;
}

/** Carga un fixture con el código actual y lo vuelve a codificar (JSON plano). */
function roundTrip(fixture: unknown): { loaded: LoadedSave; reEncoded: Record<string, any> } {
  const loaded = decodeSave(migrate(JSON.parse(JSON.stringify(fixture))))!;
  expect(loaded).not.toBeNull();
  const reEncoded = JSON.parse(
    JSON.stringify(encodeSave(loaded, { sequence: loaded.sequence, savedAt: loaded.savedAt })),
  );
  return { loaded, reEncoded };
}

/**
 * `updateProgress` puede sumar desbloqueos al cargar (p. ej. los pasos 1 de la escalera): es lo
 * único que se tolera, y solo agregando. Saca `unlocked` de los dos después de verificarlo.
 */
function dropUnlocked(reEncoded: Record<string, any>, fixture: Record<string, any>): void {
  const { upgrades: fixtureUpgrades, ...fixtureUnlocked } = fixture.state.unlocked;
  const { upgrades: loadedUpgrades, ...loadedUnlocked } = reEncoded.state.unlocked;
  expect(loadedUpgrades).toEqual(expect.arrayContaining(fixtureUpgrades));
  expect(loadedUnlocked).toEqual(fixtureUnlocked);
  delete fixture.state.unlocked;
  delete reEncoded.state.unlocked;
}

describe('save v1 fixture', () => {
  it('still loads with the current code', () => {
    const { loaded } = roundTrip(fixtureV1);
    expect(loaded.sequence).toBe(7);
    expect(loaded.state.resources.energy.eq(1234.5)).toBe(true);
    expect(loaded.state.generators.fluctuation.eq(25)).toBe(true);
    expect(loaded.state.prestige.crunches).toBe(2);
    expect(loaded.state.prestige.singularities.eq(3)).toBe(true);
    expect(loaded.state.prestige.constants.pending.fineStructure).toBe(-1);
    expect(loaded.state.prestige.permanentUpgrades).toEqual(['quantumFoam', 'eternalInflation']);
    expect(loaded.state.unlocked.eras).toContain('nucleosynthesis');
  });

  it('migrates v1 to v3 with the Big Bang done and the red-hot burst kept', () => {
    const { loaded } = roundTrip(fixtureV1);
    expect(loaded.state.bigBangDone).toBe(true);
    expect(loaded.state.upgrades).toContain('redHot');
  });

  it('keeps every field of the fixture', () => {
    const fixture = JSON.parse(JSON.stringify(fixtureV1));
    const { reEncoded } = roundTrip(fixtureV1);
    dropUnlocked(reEncoded, fixture);
    expect(reEncoded.saveVersion).toBe(CURRENT_SAVE_VERSION);
    reEncoded.saveVersion = 1;
    stripV3Fields(reEncoded);
    stripV2Fields(reEncoded);
    expect(reEncoded).toEqual(fixture);
  });
});

describe('save v2 fixture', () => {
  it('still loads with the current code', () => {
    const { loaded } = roundTrip(fixtureV2);
    expect(loaded.state.bigBangDone).toBe(true);
    expect(loaded.state.unlocked.eras).toEqual(['quantum', 'nucleosynthesis', 'stellar']);
    expect(loaded.state.prestige.tieredLevels.stellarForge).toBe(2);
    expect(loaded.state.prestige.discoveredArchetypes).toEqual(['fiery']);
    expect(loaded.state.prestige.activeArchetype).toBe('fiery');
    expect(loaded.state.stats.lastBurstAt).not.toBeNull();
  });

  it('migrates v2 to v3 keeping the red-hot burst', () => {
    const { loaded } = roundTrip(fixtureV2);
    expect(loaded.state.upgrades).toEqual(['strongerFluctuations', 'redHot']);
    expect(loaded.state.unlocked.upgrades).toContain('redHot');
  });

  it('keeps every field of the fixture', () => {
    const fixture = JSON.parse(JSON.stringify(fixtureV2));
    const { reEncoded } = roundTrip(fixtureV2);
    dropUnlocked(reEncoded, fixture);
    expect(reEncoded.saveVersion).toBe(CURRENT_SAVE_VERSION);
    reEncoded.saveVersion = 2;
    stripV3Fields(reEncoded);
    expect(reEncoded).toEqual(fixture);
  });
});

describe('v2 to v3 migration', () => {
  it('does not give redHot to a save still in the prologue', () => {
    const raw = JSON.parse(JSON.stringify(fixtureV2));
    raw.state.bigBangDone = false;
    const migrated = migrate(raw) as Record<string, any>;
    expect(migrated.state.upgrades).not.toContain('redHot');
  });

  it('does not duplicate redHot', () => {
    const raw = JSON.parse(JSON.stringify(fixtureV2));
    raw.state.upgrades = ['redHot'];
    const migrated = migrate(raw) as Record<string, any>;
    expect(migrated.state.upgrades).toEqual(['redHot']);
  });
});

describe('save v3 fixture', () => {
  it('loads the phenomena, the counters and the autobuy preference', () => {
    const { loaded } = roundTrip(fixtureV3);
    expect(loaded.state.stats.phenomenon).toEqual({ era: 'stellar', appearedAt: 3590 });
    expect(loaded.state.stats.nextPhenomenonAt).toBeNull();
    expect(loaded.state.stats.phenomenaSeen).toBe(7);
    expect(loaded.state.prestige.phenomenaCaught).toEqual({
      quantum: 12,
      nucleosynthesis: 5,
      stellar: 2,
      planet: 0,
    });
    expect(loaded.state.prestige.autobuyOff).toEqual(['quantum']);
    expect(loaded.state.prestige.tieredLevels).toEqual({ stellarForge: 2, phenomenonFrequency: 1 });
  });

  it('re-encodes to the same JSON', () => {
    const fixture = JSON.parse(JSON.stringify(fixtureV3));
    const { reEncoded } = roundTrip(fixtureV3);
    dropUnlocked(reEncoded, fixture);
    expect(reEncoded).toEqual(fixture);
  });
});
```

Y arriba de todo, sumá `import fixtureV3 from './__fixtures__/save-v3.json';` y cambiá `import { decodeSave, encodeSave } from './serialize';` por `import { decodeSave, encodeSave, type LoadedSave } from './serialize';`.

### A2.10 `src/persistence/serialize.test.ts`

Agregá al final:

```ts
describe('frente 1 fields', () => {
  const roundTrip = (state: GameState) =>
    decodeSave(
      JSON.parse(
        JSON.stringify(encodeSave({ state, pendingEvents: [] }, { sequence: 1, savedAt: 1 })),
      ),
    );

  it('round-trips the phenomenon, the counters and the autobuy preference', () => {
    const s = makeState({
      prestige: { phenomenaCaught: { nucleosynthesis: 4 }, autobuyOff: ['quantum'] },
    });
    const busy: GameState = {
      ...s,
      stats: {
        ...s.stats,
        playTimeSeconds: 50,
        phenomenon: { era: 'quantum', appearedAt: 45 },
        nextPhenomenonAt: null,
        phenomenaSeen: 3,
      },
    };
    const loaded = roundTrip(busy)!;
    expect(loaded.state.stats.phenomenon).toEqual({ era: 'quantum', appearedAt: 45 });
    expect(loaded.state.stats.phenomenaSeen).toBe(3);
    expect(loaded.state.prestige.phenomenaCaught.nucleosynthesis).toBe(4);
    expect(loaded.state.prestige.autobuyOff).toEqual(['quantum']);
  });

  it('repairs a phenomenon that makes no sense instead of dropping the save', () => {
    const env = JSON.parse(
      JSON.stringify(
        encodeSave({ state: makeState(), pendingEvents: [] }, { sequence: 1, savedAt: 1 }),
      ),
    );
    env.state.stats.phenomenon = { era: 'nope', appearedAt: 1 };
    env.state.stats.nextPhenomenonAt = 'soon';
    env.state.stats.phenomenaSeen = -2;
    const loaded = decodeSave(env)!;
    expect(loaded).not.toBeNull();
    expect(loaded.state.stats.phenomenon).toBeNull();
    expect(loaded.state.stats.nextPhenomenonAt).toBeNull();
    expect(loaded.state.stats.phenomenaSeen).toBe(0);
  });

  it('drops the slot when a lifetime counter is corrupt', () => {
    const env = JSON.parse(
      JSON.stringify(
        encodeSave({ state: makeState(), pendingEvents: [] }, { sequence: 1, savedAt: 1 }),
      ),
    );
    env.state.prestige.phenomenaCaught.quantum = 'many';
    expect(decodeSave(env)).toBeNull();
  });
});
```

(sumá `type GameState` al import de `@/engine` del test si no está).

---

## A3 · Fenómenos en el engine

### A3.1 `src/engine/production.ts` (nuevo)

`addProduction` sale de `tick.ts` para que `phenomena.ts` lo use sin ciclo de imports (`tick` → `phenomena` → `tick`).

```ts
import { GENERATORS, GENERATOR_IDS, PRESTIGE_RESOURCE } from './content';
import { productionPerSecond } from './formulas';
import type { GameState } from './state';

/** Suma `seconds` de producción de todos los generadores. No toca el tiempo de juego. */
export function addProduction(state: GameState, seconds: number): GameState {
  const resources = { ...state.resources };
  let starsProduced = state.stats.starsProduced;
  for (const id of GENERATOR_IDS) {
    const target = GENERATORS[id].produces.resource;
    const produced = productionPerSecond(state, id).mul(seconds);
    resources[target] = resources[target].add(produced);
    if (target === PRESTIGE_RESOURCE) starsProduced = starsProduced.add(produced);
  }
  return { ...state, resources, stats: { ...state.stats, starsProduced } };
}
```

### A3.2 `src/engine/phenomena.ts` (nuevo)

```ts
import { ERA_IDS, GENERATORS_BY_ERA, PHENOMENON, type EraId } from './content';
import { hasUpgradeEffect, tierValue } from './formulas';
import { addProduction } from './production';
import { updateProgress } from './progress';
import type { GameState } from './state';
import { isStateValid } from './validate';

/**
 * La era donde se juega: la más avanzada desbloqueada que tenga generadores (la era planeta,
 * sin generadores, no cuenta). null antes del Big Bang.
 */
export function frontierEra(state: GameState): EraId | null {
  for (let i = ERA_IDS.length - 1; i >= 0; i--) {
    const era = ERA_IDS[i];
    if (state.unlocked.eras.includes(era) && GENERATORS_BY_ERA[era].length > 0) return era;
  }
  return null;
}

/** La era cuyos fenómenos aparecen ahora: la de frente, si se compró su mejora de fenómenos. */
export function phenomenaEra(state: GameState): EraId | null {
  const era = frontierEra(state);
  if (era === null) return null;
  return hasUpgradeEffect(state, (e) => e.type === 'phenomena' && e.era === era) ? era : null;
}

/** Intervalo medio entre fenómenos: el base por la mejora de frecuencia (×1 en el nivel 0). */
export function phenomenonInterval(state: GameState): number {
  return tierValue(state, 'phenomenonFrequency', 1).mul(PHENOMENON.intervalSeconds).toNumber();
}

/** Pseudoaleatorio determinista en [0, 1) a partir de dos enteros (hash de 32 bits). */
export function phenomenonRandom(crunches: number, seen: number): number {
  let h = Math.imul(crunches ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(seen + 1, 0xc2b2ae35);
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Espera hasta el próximo fenómeno: intervalo × (1 ± jitter), determinista. */
export function phenomenonDelay(state: GameState): number {
  const u = phenomenonRandom(state.prestige.crunches, state.stats.phenomenaSeen);
  return phenomenonInterval(state) * (1 + PHENOMENON.jitter * (2 * u - 1));
}

function withPhenomenon(
  state: GameState,
  phenomenon: GameState['stats']['phenomenon'],
  nextPhenomenonAt: number | null,
  phenomenaSeen = state.stats.phenomenaSeen,
): GameState {
  return { ...state, stats: { ...state.stats, phenomenon, nextPhenomenonAt, phenomenaSeen } };
}

/**
 * Sin fenómeno visible y el próximo programado desde ahora (o ninguno si la era de frente no
 * tiene los suyos). Lo usan los saltos de tiempo: un tick largo o el progreso offline.
 */
export function restartPhenomena(state: GameState): GameState {
  const now = state.stats.playTimeSeconds;
  const next = phenomenaEra(state) === null ? null : now + phenomenonDelay(state);
  const { phenomenon, nextPhenomenonAt } = state.stats;
  if (phenomenon === null && nextPhenomenonAt === next) return state;
  return withPhenomenon(state, null, next);
}

/**
 * Avanza el ciclo de fenómenos después de un tick de `dt` segundos (con `playTimeSeconds` ya
 * actualizado): aparecer, irse, programar el próximo. Misma referencia si no cambia nada.
 */
export function advancePhenomena(state: GameState, dt: number): GameState {
  const era = phenomenaEra(state);
  const { phenomenon, nextPhenomenonAt, phenomenaSeen } = state.stats;
  if (era === null) {
    return phenomenon === null && nextPhenomenonAt === null
      ? state
      : withPhenomenon(state, null, null);
  }
  // Sin fenómenos offline ni en segundo plano: un salto largo los reprograma desde el final.
  if (dt > PHENOMENON.visibleSeconds) return restartPhenomena(state);
  const now = state.stats.playTimeSeconds;
  if (phenomenon !== null) {
    const goneAt = phenomenon.appearedAt + PHENOMENON.visibleSeconds;
    if (phenomenon.era === era && now < goneAt) return state;
    return withPhenomenon(state, null, Math.max(now, goneAt) + phenomenonDelay(state));
  }
  if (nextPhenomenonAt === null) return withPhenomenon(state, null, now + phenomenonDelay(state));
  if (now < nextPhenomenonAt) return state;
  return withPhenomenon(state, { era, appearedAt: now }, null, phenomenaSeen + 1);
}

/**
 * Atrapa el fenómeno visible: paga `PHENOMENON.rewardSeconds` de la producción de todo el
 * universo, lo cuenta en `prestige.phenomenaCaught` y programa el próximo. Misma referencia si
 * no hay fenómeno visible.
 */
export function catchPhenomenon(state: GameState): GameState {
  const { phenomenon } = state.stats;
  if (phenomenon === null) return state;
  const produced = addProduction(state, PHENOMENON.rewardSeconds);
  const caught = state.prestige.phenomenaCaught;
  const next = updateProgress({
    ...produced,
    stats: {
      ...produced.stats,
      phenomenon: null,
      nextPhenomenonAt: state.stats.playTimeSeconds + phenomenonDelay(state),
    },
    prestige: {
      ...produced.prestige,
      phenomenaCaught: { ...caught, [phenomenon.era]: caught[phenomenon.era] + 1 },
    },
  });
  return isStateValid(next) ? next : state;
}
```

### A3.3 `src/engine/tick.ts`

Reemplazá el archivo entero por:

```ts
import { advancePhenomena } from './phenomena';
import { addProduction } from './production';
import { updateProgress } from './progress';
import type { GameState } from './state';
import { isStateValid } from './validate';

export { addProduction } from './production';

export interface TickResult {
  state: GameState;
  /** true si el tick produjo números inválidos y se descartó. */
  discarded: boolean;
}

export function tick(state: GameState, dtSeconds: number): TickResult {
  if (!state.bigBangDone) return { state, discarded: false };
  if (!Number.isFinite(dtSeconds) || dtSeconds <= 0) {
    return { state, discarded: false };
  }
  const produced = addProduction(state, dtSeconds);
  const next = advancePhenomena(
    updateProgress({
      ...produced,
      stats: { ...produced.stats, playTimeSeconds: state.stats.playTimeSeconds + dtSeconds },
      prestige: {
        ...state.prestige,
        lifetimeSeconds: state.prestige.lifetimeSeconds + dtSeconds,
      },
    }),
    dtSeconds,
  );
  if (!isStateValid(next)) {
    return { state, discarded: true };
  }
  return { state: next, discarded: false };
}
```

**Antes de reemplazar**, compará con el `tick.ts` actual: si tiene algo más que `addProduction`, `TickResult` y `tick` (otra función, otro export), conservalo y reportalo.

### A3.4 `src/engine/actions.ts`

Reemplazá `import { addProduction } from './tick';` por `import { addProduction } from './production';`.

### A3.5 `src/engine/offline.ts`

1. Sumá `import { restartPhenomena } from './phenomena';` (después del import de `./formulas`).
2. Reemplazá:

```ts
const next: GameState = {
  ...result.state,
  stats: { ...result.state.stats, playTimeSeconds: state.stats.playTimeSeconds + credited },
  prestige: {
    ...result.state.prestige,
    lifetimeSeconds: state.prestige.lifetimeSeconds + credited,
  },
};
```

por:

```ts
// Sin fenómenos offline: el visible se fue y el próximo se programa desde el regreso.
const next: GameState = restartPhenomena({
  ...result.state,
  stats: { ...result.state.stats, playTimeSeconds: state.stats.playTimeSeconds + credited },
  prestige: {
    ...result.state.prestige,
    lifetimeSeconds: state.prestige.lifetimeSeconds + credited,
  },
});
```

### A3.6 `src/engine/index.ts`

Agregá después del export de `./tick`:

```ts
export {
  advancePhenomena,
  catchPhenomenon,
  frontierEra,
  phenomenaEra,
  phenomenonDelay,
  phenomenonInterval,
  restartPhenomena,
} from './phenomena';
```

### A3.7 `src/engine/phenomena.test.ts` (nuevo)

```ts
import { PHENOMENON, TIERED_UPGRADES } from './content';
import { D } from './decimal';
import { resourceRatePerSecond } from './formulas';
import { simulateOffline } from './offline';
import {
  advancePhenomena,
  catchPhenomenon,
  frontierEra,
  phenomenaEra,
  phenomenonDelay,
  phenomenonInterval,
  phenomenonRandom,
  restartPhenomena,
} from './phenomena';
import { bigCrunch, buyTier } from './prestige';
import type { GameState } from './state';
import { makeState, type StateOverrides } from './testing';
import { tick } from './tick';

/** Cuántica con la mejora de fenómenos y generadores que producen. */
const withFoam = (overrides: StateOverrides = {}) =>
  makeState({ upgrades: ['quantumFoamBursts'], generators: { fluctuation: 10 }, ...overrides });

/** Avanza de a 1 s hasta que aparezca un fenómeno (falla a los 200 s). */
function untilPhenomenon(state: GameState): GameState {
  let s = state;
  for (let i = 0; i < 200; i++) {
    s = tick(s, 1).state;
    if (s.stats.phenomenon !== null) return s;
  }
  throw new Error('no phenomenon in 200 s');
}

const shownFrom = (state: GameState) => untilPhenomenon(tick(state, 1).state);

describe('frontierEra and phenomenaEra', () => {
  it('is the most advanced unlocked era with generators; the planet era does not count', () => {
    expect(frontierEra(makeState({ bigBangDone: false }))).toBeNull();
    expect(frontierEra(makeState())).toBe('quantum');
    expect(frontierEra(makeState({ era: 'planet' }))).toBe('stellar');
  });

  it('needs the phenomena upgrade of the frontier era', () => {
    expect(phenomenaEra(makeState())).toBeNull();
    expect(phenomenaEra(withFoam())).toBe('quantum');
    // Al entrar a la nucleosíntesis se cortan hasta comprar los de esa era.
    expect(phenomenaEra(withFoam({ era: 'nucleosynthesis' }))).toBeNull();
    expect(phenomenaEra(makeState({ era: 'nucleosynthesis', upgrades: ['fusionFlashes'] }))).toBe(
      'nucleosynthesis',
    );
  });
});

describe('phenomenon timing', () => {
  it('phenomenonRandom is deterministic and in [0, 1)', () => {
    for (let seen = 0; seen < 50; seen++) {
      const u = phenomenonRandom(2, seen);
      expect(u).toBe(phenomenonRandom(2, seen));
      expect(u).toBeGreaterThanOrEqual(0);
      expect(u).toBeLessThan(1);
    }
    expect(phenomenonRandom(0, 0)).not.toBe(phenomenonRandom(0, 1));
  });

  it('waits the interval ± jitter', () => {
    const s = withFoam();
    for (let seen = 0; seen < 30; seen++) {
      const d = phenomenonDelay({ ...s, stats: { ...s.stats, phenomenaSeen: seen } });
      expect(d).toBeGreaterThanOrEqual(PHENOMENON.intervalSeconds * (1 - PHENOMENON.jitter));
      expect(d).toBeLessThanOrEqual(PHENOMENON.intervalSeconds * (1 + PHENOMENON.jitter));
    }
  });

  it('the frequency upgrade multiplies the interval by its tier value', () => {
    const { tiers } = TIERED_UPGRADES.phenomenonFrequency;
    const rich = withFoam({ prestige: { singularities: D(1e6), totalSingularities: D(1e6) } });
    expect(phenomenonInterval(rich)).toBe(PHENOMENON.intervalSeconds);
    const one = buyTier(rich, 'phenomenonFrequency');
    expect(one.prestige.tieredLevels.phenomenonFrequency).toBe(1);
    expect(phenomenonInterval(one)).toBeCloseTo(
      PHENOMENON.intervalSeconds * Number(tiers[0].value),
    );
  });
});

describe('phenomenon cycle in tick', () => {
  it('never appears without the phenomena upgrade of the current era', () => {
    let s = makeState({ generators: { fluctuation: 10 } });
    for (let i = 0; i < 300; i++) s = tick(s, 1).state;
    expect(s.stats.phenomenon).toBeNull();
    expect(s.stats.nextPhenomenonAt).toBeNull();
  });

  it('schedules, appears within the jittered interval and counts what it showed', () => {
    const scheduled = tick(withFoam(), 1).state;
    expect(scheduled.stats.nextPhenomenonAt).not.toBeNull();
    const shown = untilPhenomenon(scheduled);
    expect(shown.stats.phenomenon).toEqual({
      era: 'quantum',
      appearedAt: shown.stats.playTimeSeconds,
    });
    expect(shown.stats.phenomenaSeen).toBe(1);
    expect(shown.stats.nextPhenomenonAt).toBeNull();
    expect(shown.stats.playTimeSeconds).toBeLessThanOrEqual(
      2 + PHENOMENON.intervalSeconds * (1 + PHENOMENON.jitter),
    );
  });

  it('leaves after visibleSeconds and schedules the next one after that', () => {
    let s = shownFrom(withFoam());
    const appearedAt = s.stats.phenomenon!.appearedAt;
    for (let i = 0; i < PHENOMENON.visibleSeconds - 1; i++) s = tick(s, 1).state;
    expect(s.stats.phenomenon).not.toBeNull();
    s = tick(s, 1).state;
    expect(s.stats.phenomenon).toBeNull();
    expect(s.stats.nextPhenomenonAt!).toBeGreaterThan(appearedAt + PHENOMENON.visibleSeconds);
  });

  it('is the same sequence every time (deterministic)', () => {
    const run = () => {
      let s = tick(withFoam(), 1).state;
      const times: number[] = [];
      for (let i = 0; i < 600; i++) {
        s = tick(s, 1).state;
        const p = s.stats.phenomenon;
        if (p !== null && p.appearedAt === s.stats.playTimeSeconds) times.push(p.appearedAt);
      }
      return times;
    };
    const first = run();
    expect(first.length).toBeGreaterThan(2);
    expect(run()).toEqual(first);
  });

  it('a long tick (offline, background) drops the visible one and schedules from the end', () => {
    const shown = shownFrom(withFoam());
    const after = tick(shown, PHENOMENON.visibleSeconds + 5).state;
    expect(after.stats.phenomenon).toBeNull();
    expect(after.stats.nextPhenomenonAt!).toBeGreaterThan(after.stats.playTimeSeconds);
  });

  it('entering a newer era without its upgrade stops them', () => {
    const shown = shownFrom(withFoam());
    const moved: GameState = {
      ...shown,
      unlocked: { ...shown.unlocked, eras: [...shown.unlocked.eras, 'nucleosynthesis'] },
    };
    const next = advancePhenomena(moved, 1);
    expect(next.stats.phenomenon).toBeNull();
    expect(next.stats.nextPhenomenonAt).toBeNull();
  });

  it('returns the same state when nothing changes', () => {
    const s = makeState();
    expect(advancePhenomena(s, 1)).toBe(s);
    expect(restartPhenomena(s)).toBe(s);
  });
});

describe('offline', () => {
  it('never shows a phenomenon and schedules the next one from the return', () => {
    const shown = shownFrom(withFoam());
    const { state } = simulateOffline(shown, 3600);
    expect(state.stats.phenomenon).toBeNull();
    expect(state.stats.nextPhenomenonAt!).toBeGreaterThan(state.stats.playTimeSeconds);
  });
});

describe('catchPhenomenon', () => {
  it('pays rewardSeconds of the whole production, counts it and schedules the next', () => {
    const shown = shownFrom(withFoam());
    const rate = resourceRatePerSecond(shown, 'energy');
    const caught = catchPhenomenon(shown);
    const gained = caught.resources.energy.sub(shown.resources.energy);
    expect(gained.toNumber()).toBeCloseTo(rate.mul(PHENOMENON.rewardSeconds).toNumber(), 6);
    expect(caught.stats.phenomenon).toBeNull();
    expect(caught.stats.nextPhenomenonAt!).toBeGreaterThan(caught.stats.playTimeSeconds);
    expect(caught.prestige.phenomenaCaught.quantum).toBe(1);
  });

  it('returns the same reference without a visible phenomenon', () => {
    const s = withFoam();
    expect(catchPhenomenon(s)).toBe(s);
  });

  it('the count survives a Big Crunch; the cycle does not', () => {
    const caught = catchPhenomenon(shownFrom(withFoam({ starsProduced: 1e6 })));
    const next = bigCrunch(untilPhenomenon(caught));
    expect(next.prestige.phenomenaCaught.quantum).toBe(1);
    expect(next.stats.phenomenon).toBeNull();
    expect(next.stats.phenomenaSeen).toBe(0);
  });
});
```

Si `StateOverrides` no se exporta de `./testing`, exportalo (`export interface StateOverrides`). Si `buyTier` exige algo más que Singularidades (por ejemplo, una condición de desbloqueo), ajustá el estado del test para cumplirla y reportalo.

---

## A4 · Compra en lote (×1 / ×10 / ×máx) en el engine

### A4.1 `src/engine/formulas.ts`

1. Agregá arriba de todo: `import { AFFORD_TOLERANCE, canAfford } from './afford';`. (Si `afford.ts` importa de `formulas.ts`, hay ciclo: en ese caso pará y reportalo.)
2. Después de `generatorCost`, agregá:

```ts
/**
 * Lo que cuestan las próximas `count` unidades de un generador (suma geométrica):
 * costo actual × (growth^count − 1) / (growth − 1).
 */
export function bulkCost(state: GameState, id: GeneratorId, count: number): Decimal {
  if (!(count >= 1)) return D(0);
  const growth = D(GENERATORS[id].cost.growth);
  return snapDecimal(generatorCost(state, id).mul(growth.pow(count).sub(1)).div(growth.sub(1)));
}

/** Cuántas unidades del generador alcanza a pagar el saldo actual (0 si ninguna). */
export function maxAffordable(state: GameState, id: GeneratorId): number {
  const { resource, growth } = GENERATORS[id].cost;
  const balance = state.resources[resource];
  const unit = generatorCost(state, id);
  if (balance.lt(unit.mul(1 - AFFORD_TOLERANCE))) return 0;
  const g = D(growth);
  // n = floor(log_g(saldo · (g − 1) / costo + 1)); se corrige ±1 por redondeo.
  let n = Math.max(1, Math.floor(balance.mul(g.sub(1)).div(unit).add(1).log(g).toNumber()));
  while (n > 1 && !canAfford(balance, bulkCost(state, id, n))) n--;
  while (canAfford(balance, bulkCost(state, id, n + 1))) n++;
  return n;
}
```

3. **`src/engine/index.ts`**: sumá `bulkCost` y `maxAffordable` al export de `./formulas`.

### A4.2 `src/engine/actions.ts`

1. En el import de `./formulas`, reemplazá `generatorCost` por `bulkCost` y sumá `maxAffordable` (si `generatorCost` se usa en otra función de `actions.ts`, dejalo).
2. Reemplazá:

```ts
export function canBuyGenerator(state: GameState, id: GeneratorId): boolean {
  if (!state.unlocked.generators.includes(id)) return false;
  return canAfford(state.resources[GENERATORS[id].cost.resource], generatorCost(state, id));
}

export function buyGenerator(state: GameState, id: GeneratorId): GameState {
  if (!canBuyGenerator(state, id)) return state;
  const costResource = GENERATORS[id].cost.resource;
  return updateProgress({
    ...state,
    resources: withEntry(
      state.resources,
      costResource,
      spend(state.resources[costResource], generatorCost(state, id)),
    ),
    generators: withEntry(state.generators, id, state.generators[id].add(1)),
  });
}
```

por:

```ts
export function canBuyGenerator(state: GameState, id: GeneratorId): boolean {
  return canBuyGeneratorMany(state, id, 1);
}

/** Si se pueden comprar ya `count` unidades juntas (×10 solo si alcanza para las 10). */
export function canBuyGeneratorMany(state: GameState, id: GeneratorId, count: number): boolean {
  if (!state.unlocked.generators.includes(id) || !Number.isInteger(count) || count < 1) {
    return false;
  }
  return canAfford(state.resources[GENERATORS[id].cost.resource], bulkCost(state, id, count));
}

export function buyGenerator(state: GameState, id: GeneratorId): GameState {
  return buyGeneratorMany(state, id, 1);
}

/**
 * Compra `count` unidades juntas, o todas las que alcancen con `'max'`. Misma referencia si no
 * alcanza (un ×10 no compra 9).
 */
export function buyGeneratorMany(
  state: GameState,
  id: GeneratorId,
  count: number | 'max',
): GameState {
  if (!state.unlocked.generators.includes(id)) return state;
  const n = count === 'max' ? maxAffordable(state, id) : count;
  if (!canBuyGeneratorMany(state, id, n)) return state;
  const costResource = GENERATORS[id].cost.resource;
  return updateProgress({
    ...state,
    resources: withEntry(
      state.resources,
      costResource,
      spend(state.resources[costResource], bulkCost(state, id, n)),
    ),
    generators: withEntry(state.generators, id, state.generators[id].add(n)),
  });
}
```

3. **`src/engine/index.ts`**: sumá `buyGeneratorMany` y `canBuyGeneratorMany` al export de `./actions`.

### A4.3 Tests en `src/engine/actions.test.ts`

Agregá al final (sumá `bulkCost`, `generatorCost`, `maxAffordable` al import de `./formulas`, `buyGeneratorMany` y `canBuyGeneratorMany` al de `./actions`, y `import { canAfford } from './afford';`):

```ts
describe('bulkCost and maxAffordable', () => {
  it('bulkCost(1) is the unit cost and bulkCost(n) the sum of buying one by one', () => {
    const s = makeState({ generators: { fluctuation: 3 } });
    expect(bulkCost(s, 'fluctuation', 1).eq(generatorCost(s, 'fluctuation'))).toBe(true);
    let sum = D(0);
    let t = s;
    for (let i = 0; i < 10; i++) {
      sum = sum.add(generatorCost(t, 'fluctuation'));
      t = { ...t, generators: { ...t.generators, fluctuation: t.generators.fluctuation.add(1) } };
    }
    expect(bulkCost(s, 'fluctuation', 10).toNumber()).toBeCloseTo(sum.toNumber(), 6);
  });

  it('bulkCost of less than one unit is 0', () => {
    expect(bulkCost(makeState(), 'fluctuation', 0).eq(0)).toBe(true);
  });

  it('maxAffordable is the most units the balance pays', () => {
    const s = makeState({ resources: { energy: 1000 } });
    const n = maxAffordable(s, 'fluctuation');
    expect(n).toBeGreaterThan(1);
    expect(canAfford(s.resources.energy, bulkCost(s, 'fluctuation', n))).toBe(true);
    expect(canAfford(s.resources.energy, bulkCost(s, 'fluctuation', n + 1))).toBe(false);
    expect(maxAffordable(makeState({ resources: { energy: 39 } }), 'fluctuation')).toBe(0);
  });
});

describe('buyGeneratorMany', () => {
  it('buys ×10 only if the ten are affordable', () => {
    const cost10 = bulkCost(makeState(), 'fluctuation', 10);
    const poor = makeState({ resources: { energy: cost10.mul(0.99) } });
    expect(buyGeneratorMany(poor, 'fluctuation', 10)).toBe(poor);
    const rich = makeState({ resources: { energy: cost10 } });
    const next = buyGeneratorMany(rich, 'fluctuation', 10);
    expect(next.generators.fluctuation.toNumber()).toBe(10);
    expect(next.resources.energy.toNumber()).toBeCloseTo(0, 6);
  });

  it("'max' buys everything the balance pays, and nothing when it pays none", () => {
    const s = makeState({ resources: { energy: 1000 } });
    const n = maxAffordable(s, 'fluctuation');
    expect(buyGeneratorMany(s, 'fluctuation', 'max').generators.fluctuation.toNumber()).toBe(n);
    const broke = makeState();
    expect(buyGeneratorMany(broke, 'fluctuation', 'max')).toBe(broke);
  });

  it('rejects counts that are not whole and positive, and locked generators', () => {
    const s = makeState({ resources: { energy: 1e6 } });
    expect(buyGeneratorMany(s, 'fluctuation', 0)).toBe(s);
    expect(buyGeneratorMany(s, 'fluctuation', 1.5)).toBe(s);
    expect(canBuyGeneratorMany(s, 'fluctuation', -1)).toBe(false);
    expect(s.unlocked.generators).not.toContain('quarkField');
    expect(buyGeneratorMany(s, 'quarkField', 'max')).toBe(s);
  });
});
```

Si `quarkField` resulta desbloqueado en ese estado (el test lo verifica con `not.toContain`), cambiá el generador bloqueado por uno de la nucleosíntesis (`protonCapture`) y reportalo.

---

## A5 · Autocompra en el engine

### A5.1 `src/engine/autobuy.ts` (nuevo)

```ts
import { ERA_IDS, GENERATORS, GENERATOR_IDS, type EraId } from './content';
import { buyGeneratorMany } from './actions';
import { hasUpgradeEffect } from './formulas';
import type { GameState } from './state';

/** Primero los generadores de más arriba en la cadena, para que no los ahoguen los de abajo. */
export const AUTOBUY_ORDER = [...GENERATOR_IDS].reverse();
/** Tope de pasadas: tiene que fallar, no colgarse, si el contenido se rompe. */
const MAX_AUTOBUY_PASSES = 100;

/** Si la era tiene comprada su mejora de autocompra (esté prendida o no). */
export function hasAutobuy(state: GameState, era: EraId): boolean {
  return hasUpgradeEffect(state, (e) => e.type === 'autobuy' && e.era === era);
}

/** Eras cuya autocompra está comprada y prendida, en orden de eras. */
export function autobuyEras(state: GameState): EraId[] {
  return ERA_IDS.filter(
    (era) => hasAutobuy(state, era) && !state.prestige.autobuyOff.includes(era),
  );
}

/**
 * Compra sola los generadores de las eras con autocompra: misma regla que el jugador simulado
 * (primero los de más arriba en la cadena, todo lo que alcance). Misma referencia si no compra.
 * No corre offline: la llaman el bucle de juego de la app y el simulador antes de cada tick.
 */
export function autobuyStep(state: GameState): GameState {
  const eras = autobuyEras(state);
  if (eras.length === 0) return state;
  const ids = AUTOBUY_ORDER.filter((id) => eras.includes(GENERATORS[id].era));
  let s = state;
  for (let pass = 0; pass < MAX_AUTOBUY_PASSES; pass++) {
    const before = s;
    for (const id of ids) s = buyGeneratorMany(s, id, 'max');
    if (s === before) return s;
  }
  throw new Error('autobuyStep did not settle');
}

/** Prende o apaga la autocompra de una era. Misma referencia si ya estaba así. */
export function setAutobuy(state: GameState, era: EraId, on: boolean): GameState {
  const off = state.prestige.autobuyOff;
  if (on !== off.includes(era)) return state;
  const autobuyOff = on ? off.filter((id) => id !== era) : [...off, era];
  return { ...state, prestige: { ...state.prestige, autobuyOff } };
}
```

**`src/engine/index.ts`**: agregá `export { AUTOBUY_ORDER, autobuyEras, autobuyStep, hasAutobuy, setAutobuy } from './autobuy';`.

### A5.2 `src/engine/autobuy.test.ts` (nuevo)

```ts
import { canBuyGenerator } from './actions';
import { autobuyEras, autobuyStep, hasAutobuy, setAutobuy } from './autobuy';
import { GENERATORS_BY_ERA } from './content';
import { bigCrunch } from './prestige';
import { makeState } from './testing';

const vacuum = () =>
  makeState({
    upgrades: ['selfSustainingVacuum'],
    resources: { energy: 1e6 },
    generators: { fluctuation: 10 },
  });

describe('autobuyStep', () => {
  it('does nothing without the autobuy upgrade of the era', () => {
    const s = makeState({ resources: { energy: 1e6 }, generators: { fluctuation: 10 } });
    expect(autobuyStep(s)).toBe(s);
  });

  it('buys every generator of the era it can afford', () => {
    const s = vacuum();
    const next = autobuyStep(s);
    expect(next.generators.fluctuation.gt(10)).toBe(true);
    for (const id of GENERATORS_BY_ERA.quantum) expect(canBuyGenerator(next, id)).toBe(false);
    // Ya no queda nada por comprar: otra pasada no cambia nada.
    expect(autobuyStep(next)).toBe(next);
  });

  it('only buys generators of the eras that have it', () => {
    const s = makeState({
      era: 'nucleosynthesis',
      upgrades: ['selfSustainingVacuum'],
      resources: { energy: 1e6, hydrogen: 1e6, helium: 1e6 },
      generators: { fluctuation: 10 },
    });
    const next = autobuyStep(s);
    for (const id of GENERATORS_BY_ERA.nucleosynthesis) {
      expect(next.generators[id].eq(s.generators[id])).toBe(true);
    }
  });
});

describe('setAutobuy', () => {
  it('turns an era off and on; off stops the purchases', () => {
    const off = setAutobuy(vacuum(), 'quantum', false);
    expect(off.prestige.autobuyOff).toEqual(['quantum']);
    expect(hasAutobuy(off, 'quantum')).toBe(true);
    expect(autobuyEras(off)).toEqual([]);
    expect(autobuyStep(off)).toBe(off);
    expect(setAutobuy(off, 'quantum', false)).toBe(off);
    expect(setAutobuy(off, 'quantum', true).prestige.autobuyOff).toEqual([]);
  });

  it('the preference survives a Big Crunch', () => {
    const s = setAutobuy(makeState({ starsProduced: 1e6 }), 'stellar', false);
    expect(bigCrunch(s).prestige.autobuyOff).toEqual(['stellar']);
  });
});
```

---

## A6 · Simulador: jugador nuevo, arco y guardas

### A6.1 `src/engine/sim/policy.ts`

1. Agregá a los imports:

```ts
import { AUTOBUY_ORDER, autobuyStep } from '../autobuy';
import { resourceRatePerSecond, tapGains } from '../formulas';
import { catchPhenomenon, frontierEra } from '../phenomena';
```

(si `resourceRatePerSecond` o `tapGains` ya se importan de `../formulas`, sumalos a ese import).

2. Reemplazá:

```ts
/** Primero los generadores de más arriba en la cadena, para que no los ahoguen los de abajo. */
export const BUY_ORDER = [...GENERATOR_IDS].reverse();
/** Toques por segundo del jugador simulado. */
export const TAPS_PER_SECOND = 5;
```

por:

```ts
/** Primero los generadores de más arriba en la cadena, para que no los ahoguen los de abajo. */
export const BUY_ORDER = AUTOBUY_ORDER;
/** Toques por segundo del jugador simulado. */
export const TAPS_PER_SECOND = 5;
/**
 * Toca mientras los toques de un segundo en la era de frente valgan al menos esta fracción de lo
 * que esa era produce por segundo de su recurso de toque.
 */
export const TAP_WORTH_FRACTION = 0.1;

/**
 * Si al jugador simulado le conviene tocar: `TAPS_PER_SECOND` toques en la era de frente valen
 * al menos `TAP_WORTH_FRACTION` de lo que produce su recurso de toque por segundo.
 */
export function tapIsWorthIt(state: GameState): boolean {
  const era = frontierEra(state);
  const gain = tapGains(state).find((g) => g.era === era);
  if (gain === undefined) return false;
  const rate = resourceRatePerSecond(state, gain.resource);
  return gain.amount.mul(TAPS_PER_SECOND).gte(rate.mul(TAP_WORTH_FRACTION));
}

/** Caza uno de cada dos fenómenos, deterministamente: los de orden impar en el universo. */
export function catchesPhenomenon(state: GameState): boolean {
  return state.stats.phenomenon !== null && state.stats.phenomenaSeen % 2 === 1;
}
```

Si `GENERATOR_IDS` queda sin uso en el import de `../content`, sacalo.

3. En `playStep`, reemplazá:

```ts
for (let i = 0; i < taps; i++) s = tap(s);
s = buyEverything(s);
const result = tick(s, dtSeconds);
if (result.discarded) throw new Error('tick discarded');
return result.state;
```

por:

```ts
if (tapIsWorthIt(s)) for (let i = 0; i < taps; i++) s = tap(s);
// La autocompra la compra `buyEverything` en cuanto alcanza y la deja prendida.
s = autobuyStep(buyEverything(s));
const result = tick(s, dtSeconds);
if (result.discarded) throw new Error('tick discarded');
return catchesPhenomenon(result.state) ? catchPhenomenon(result.state) : result.state;
```

4. **`src/engine/sim/policy.test.ts`**: reemplazá el test `keeps tapping with high automatic production: the tap adds on top of it` por:

```ts
it('stops tapping once the tap is worth little next to the production', () => {
  const s = makeState({ generators: { fluctuation: 1e6 } });
  expect(tapIsWorthIt(s)).toBe(false);
  expect(tapIsWorthIt(makeState())).toBe(true);
});

it('catches every other phenomenon, deterministically', () => {
  const s = makeState();
  const shown = (seen: number) => ({
    ...s,
    stats: {
      ...s.stats,
      phenomenon: { era: 'quantum' as const, appearedAt: 0 },
      phenomenaSeen: seen,
    },
  });
  expect(catchesPhenomenon(shown(1))).toBe(true);
  expect(catchesPhenomenon(shown(2))).toBe(false);
  expect(catchesPhenomenon(s)).toBe(false);
});
```

(sumá `catchesPhenomenon` y `tapIsWorthIt` al import de `./policy`; si `resourceRatePerSecond` queda sin uso en el test, sacalo).

### A6.2 `src/engine/sim/arc.ts` (nuevo)

```ts
import {
  ERA_IDS,
  GENERATOR_IDS,
  TAP_RESOURCE_BY_ERA,
  UPGRADES,
  UPGRADE_IDS,
  type EraId,
  type UpgradeId,
} from '../content';
import { igniteBigBang } from '../actions';
import { resourceRatePerSecond, tapGains } from '../formulas';
import { frontierEra } from '../phenomena';
import { createInitialState, type GameState } from '../state';
import { TAPS_PER_SECOND, playStep, tapIsWorthIt } from './policy';

/**
 * Arco del primer universo (frente 1): cuándo se compra cada paso de la escalera, cuánto pesa el
 * toque en el recurso de toque de la era de frente y el ritmo de compras. Puro y determinista.
 */

/** Ventana (segundos) de la fracción de toque. */
export const TAP_SHARE_WINDOW_SECONDS = 60;
/** Eras con escalera en el frente 1. */
export const LADDER_ERAS = ['quantum', 'nucleosynthesis', 'stellar'] as const;

export type PurchaseKind = 'generator' | 'upgrade' | 'era';

export interface ArcPurchase {
  t: number;
  kind: PurchaseKind;
  /** Unidades (generadores) o 1 (mejora, era). */
  count: number;
}

export interface TapShareSample {
  /** Fin de la ventana. */
  t: number;
  era: EraId;
  /** Toque / (toque + producción) del recurso de toque de la era, en la ventana. */
  share: number;
}

export interface ArcReport {
  /** Cuándo se abrió cada era (la cuántica, en 0). */
  eraEnteredAt: Partial<Record<EraId, number>>;
  /** Cuándo se compró cada mejora. */
  upgradeAt: Partial<Record<UpgradeId, number>>;
  tapShare: TapShareSample[];
  purchases: ArcPurchase[];
  seconds: number;
}

/** Juega el primer universo con `playStep` durante `maxSeconds` (o hasta el primer crunch). */
export function simulateArc(maxSeconds: number, dt = 1): ArcReport {
  let s: GameState = igniteBigBang(createInitialState());
  let t = 0;
  const eraEnteredAt: Partial<Record<EraId, number>> = { [ERA_IDS[0]]: 0 };
  const upgradeAt: Partial<Record<UpgradeId, number>> = {};
  const tapShare: TapShareSample[] = [];
  const purchases: ArcPurchase[] = [];
  let windowTap = 0;
  let windowProduced = 0;
  let windowEra = frontierEra(s);
  let windowEnd = TAP_SHARE_WINDOW_SECONDS;

  while (t < maxSeconds && s.prestige.crunches === 0) {
    const prev = s;
    const era = frontierEra(prev);
    const resource = era === null ? undefined : TAP_RESOURCE_BY_ERA[era];
    const tapped =
      resource !== undefined && tapIsWorthIt(prev)
        ? (tapGains(prev)
            .find((g) => g.era === era)
            ?.amount.toNumber() ?? 0) *
          TAPS_PER_SECOND *
          dt
        : 0;
    s = playStep(prev, dt);
    t += dt;

    // Al cambiar de era de frente, la ventana empieza de nuevo.
    if (era !== windowEra) {
      windowTap = 0;
      windowProduced = 0;
      windowEra = era;
      windowEnd = t - dt + TAP_SHARE_WINDOW_SECONDS;
    }
    windowTap += tapped;
    if (resource !== undefined) {
      windowProduced += resourceRatePerSecond(s, resource).toNumber() * dt;
    }
    if (t >= windowEnd && windowEra !== null) {
      const total = windowTap + windowProduced;
      tapShare.push({ t, era: windowEra, share: total > 0 ? windowTap / total : 0 });
      windowTap = 0;
      windowProduced = 0;
      windowEnd = t + TAP_SHARE_WINDOW_SECONDS;
    }

    for (const id of s.unlocked.eras) {
      if (!prev.unlocked.eras.includes(id)) {
        eraEnteredAt[id] ??= t;
        purchases.push({ t, kind: 'era', count: 1 });
      }
    }
    for (const id of s.upgrades) {
      if (!prev.upgrades.includes(id)) {
        upgradeAt[id] ??= t;
        purchases.push({ t, kind: 'upgrade', count: 1 });
      }
    }
    for (const id of GENERATOR_IDS) {
      const count = s.generators[id].sub(prev.generators[id]).toNumber();
      if (count > 0) purchases.push({ t, kind: 'generator', count });
    }
  }
  return { eraEnteredAt, upgradeAt, tapShare, purchases, seconds: t };
}

/** Pasos de la escalera de una era, en orden: toque, calor, fenómenos, autocompra. */
export function ladderOf(era: EraId): UpgradeId[] {
  const order = ['eraTapMultiplier', 'eraHeatCap', 'phenomena', 'autobuy'] as const;
  return order.flatMap((type) =>
    UPGRADE_IDS.filter((id) => {
      const effect = UPGRADES[id].effect;
      return effect.type === type && 'era' in effect && effect.era === era;
    }),
  );
}

/** Mejoras o eras compradas en cada ventana de `windowSeconds` desde 0 hasta `untilSeconds`. */
export function decisionsPerWindow(
  report: ArcReport,
  windowSeconds: number,
  untilSeconds: number,
): number[] {
  const windows = Math.ceil(untilSeconds / windowSeconds);
  return Array.from(
    { length: windows },
    (_, w) =>
      report.purchases.filter(
        (p) => p.kind !== 'generator' && p.t > w * windowSeconds && p.t <= (w + 1) * windowSeconds,
      ).length,
  );
}

/** Fracción de toque mínima por era (las muestras de esa era). */
export function minTapShare(report: ArcReport, era: EraId): number | null {
  const shares = report.tapShare.filter((s) => s.era === era).map((s) => s.share);
  return shares.length === 0 ? null : Math.min(...shares);
}
```

### A6.3 `src/engine/sim/balance.test.ts`

1. Agregá a los imports: `import { LADDER_ERAS, decisionsPerWindow, ladderOf, minTapShare, simulateArc, type ArcReport } from './arc';`.
2. Reemplazá el objeto `GUARD` por (±20 % de la línea base del documento de rumbo en era 2, primer crunch y planeta):

```ts
const GUARD = {
  /** Línea base 10,8 min ± 20 %. */
  era2Minutes: [8.64, 12.96],
  /** Línea base 1,38 h ± 20 %. */
  firstCrunchHours: [1.1, 1.66],
  crunches: [3, 8],
  /** Línea base 5,83 h ± 20 % (el objetivo fino de 6–10 h es del frente 3). */
  planetHours: [4.66, 7],
  /** Acota el último universo: la inflación de un costo tardío no se esconde en el total. */
  lastUniverseHours: [0, 2],
} as const;
```

3. Dentro de `describe('balance guard (base profile)', ...)`, después del `describe('stellar forge costs ...')`, agregá:

```ts
describe('phenomenon frequency costs (not modelled by the simulator)', () => {
  const { tiers } = TIERED_UPGRADES.phenomenonFrequency;
  const earned = (crunches: number) =>
    report.universes
      .slice(0, crunches)
      .map((u) => u.gain ?? 0)
      .reduce((a, b) => a + b, 0);

  it('can buy the first level with the singularities of the first crunch', () => {
    expect(tiers[0].cost).toBeLessThanOrEqual(earned(1));
  });

  it('cannot buy the last level before the third crunch, but can by then', () => {
    const last = tiers[tiers.length - 1].cost;
    expect(last).toBeGreaterThan(earned(2));
    expect(last).toBeLessThanOrEqual(earned(3));
  });
});
```

4. Al final del archivo, agregá:

```ts
describe('first universe arc (frente 1)', () => {
  let arc: ArcReport;

  beforeAll(() => {
    arc = simulateArc(3 * 3600);
  }, 120_000);

  it('buys the first upgrade within 60 s', () => {
    expect(Math.min(...(Object.values(arc.upgradeAt) as number[]))).toBeLessThanOrEqual(60);
  });

  it('buys at least one upgrade or era in each 3-min window of the first 15 min', () => {
    const windows = decisionsPerWindow(arc, 180, 900);
    expect(windows.map((n) => n > 0)).toEqual([true, true, true, true, true]);
  });

  it.each(LADDER_ERAS)('the tap share drops below 15 %% in the %s era', (era) => {
    const min = minTapShare(arc, era);
    expect(min).not.toBeNull();
    expect(min!).toBeLessThan(0.15);
  });

  it.each(LADDER_ERAS)('completes the %s ladder in the first universe', (era) => {
    const missing = ladderOf(era).filter((id) => arc.upgradeAt[id] === undefined);
    expect(missing).toEqual([]);
  });
});
```

Valores esperados (calibración): primera mejora a los 56 s; ventanas 3·2·3·2·1; fracción mínima 0 % / 0 % / ~11 %; escaleras completas a los 8,5 min / 59 min / 2,7 h.

### A6.4 `scripts/balance.ts` (reporte del arco)

1. Agregá a los imports: `import { LADDER_ERAS, decisionsPerWindow, ladderOf, minTapShare, simulateArc } from '../src/engine/sim/arc';`.
2. Antes de `const failures = [`, agregá:

```ts
/** Arco del frente 1: escalera, fracción de toque y compras del arranque (perfil base, dt = 1). */
const arc = simulateArc(3 * 3600);
console.log('Arc: ladder step times (min since entering the era), first universe');
console.table(
  LADDER_ERAS.map((era) => {
    const entered = arc.eraEnteredAt[era];
    const row: Record<string, string> = { era };
    ladderOf(era).forEach((id, i) => {
      const at = arc.upgradeAt[id];
      row[`step ${i + 1}`] =
        at === undefined || entered === undefined ? '—' : fixed((at - entered) / 60, 1);
    });
    row['min tap share'] = fixed(minTapShare(arc, era), 2);
    return row;
  }),
);
const startWindows = decisionsPerWindow(arc, 180, 900);
const generatorBuys = arc.purchases
  .filter((p) => p.kind === 'generator' && p.t <= 900)
  .reduce((n, p) => n + p.count, 0);
console.log(
  `Arc: first upgrade at ${fixed(Math.min(...(Object.values(arc.upgradeAt) as number[])), 0)} s; ` +
    `upgrades or eras per 3-min window (first 15 min): ${startWindows.join(' · ')}; ` +
    `generator units per minute: ${fixed(generatorBuys / 15, 1)}.`,
);
```

3. En el `fs.writeFileSync(... 'report.json' ...)`, reemplazá `JSON.stringify({ failures, results, sessionResults }, null, 2)` por `JSON.stringify({ failures, results, sessionResults, arc: { eraEnteredAt: arc.eraEnteredAt, upgradeAt: arc.upgradeAt, tapShare: arc.tapShare, startWindows } }, null, 2)`.

4. Corré `npm run balance` y guardá la salida en el reporte del commit. Esperado: "Targets missed" solo con `base: planet at 5.6x h (target 6–10)` (ya fallaba en la línea base; es del frente 3). Commiteá `docs/balance/report.{json,html}` regenerados.

---

## B2 · Shader: el fenómeno fundido con el fondo

### B2.1 `src/visuals/cosmos/scene-shader.ts`

1. Después de `export const LAYER_UNIFORM_FLOATS = 16;` agregá:

```ts
/** Floats del bloque del fenómeno (`phenA`, `phenB`): va entre las capas y las transiciones. */
export const PHEN_UNIFORM_FLOATS = 8;
```

2. En `UNIFORM_COUNT`, reemplazá `  LAYER_UNIFORM_FLOATS +\n  8 +` por `  LAYER_UNIFORM_FLOATS +\n  PHEN_UNIFORM_FLOATS +\n  8 +`.

3. En `UNIFORM_ORDER`, reemplazá `  'pulseB',\n  'fxA',` por `  'pulseB',\n  'phenA',\n  'phenB',\n  'fxA',`.

4. Reemplazá:

```ts
/** Índice del primer float de `fxA` en el arreglo de uniformes. */
export const FX_UNIFORM_AT = LAYER_UNIFORM_AT + LAYER_UNIFORM_FLOATS;
```

por:

```ts
/** Índice del primer float de `phenA`: lo escribe el renderer en cada frame (todo en 0, nada). */
export const PHEN_UNIFORM_AT = LAYER_UNIFORM_AT + LAYER_UNIFORM_FLOATS;
/** Índice del primer float de `fxA` en el arreglo de uniformes. */
export const FX_UNIFORM_AT = PHEN_UNIFORM_AT + PHEN_UNIFORM_FLOATS;
```

5. En el comentario largo de `COSMOS_SKSL`, después del párrafo de `layerA`/`layerB`/`pulseA`/`pulseB` (el que termina en "Los números de cada capa están en `cosmos/layers`."), agregá este párrafo:

```
 *
 * `phenA` y `phenB` son el fenómeno del frente 1 (todo en 0, nada): phenA = (x, y en celdas, vida
 * 0..1, estallido 0..1) y phenB = (escena a la que pertenece, tipo, radio en celdas, segundos desde
 * que apareció o desde el estallido). Tipo 0: burbuja de espuma cuántica; 1: destello de fusión;
 * 2: nube que colapsa. Ilumina el propio fondo de su escena, como las capas.
```

y en la lista de uniforms del mismo comentario, reemplazá `fxA, fxB, webEdges, webLit, webA, diskA, bangA, bangB, crunchA.` por `phenA, phenB, fxA, fxB, webEdges, webLit, webA, diskA, bangA, bangB, crunchA.` (la primera vez que aparece, en la línea que empieza con "fromFog, dissolve, glow").

6. En el SkSL, reemplazá:

```
uniform float4 pulseB;
uniform float4 fxA;
```

por:

```
uniform float4 pulseB;
uniform float4 phenA;
uniform float4 phenB;
uniform float4 fxA;
```

7. En el SkSL, inmediatamente antes de `// Grietas del vacío del prólogo:` (queda dentro del tramo de funciones de capas que verifica el test de enteros y bucles), agregá:

```
// Fenómeno (frente 1): una zona del propio fondo que respira y brilla, y estalla al cazarlo. phenB.y
// elige el tipo: 0 burbuja de espuma, 1 destello de fusión, 2 nube que colapsa. Sin bucles ni enteros.
float phenLight(float2 p) {
  float2 d = p - phenA.xy;
  float r = max(phenB.z, 1.0);
  float dist = length(d);
  float t = phenB.w;
  float breath = 0.85 + 0.15 * sin(t * 4.0);
  float g = 0.0;
  if (phenB.y < 0.5) {
    // Burbuja: un anillo que late y un velo adentro.
    float x = (dist - r * breath) / 1.4;
    g = 0.9 * exp(-x * x) + 0.25 * max(0.0, 1.0 - dist / (r * breath));
  } else if (phenB.y < 1.5) {
    // Fusión: dos chispas que giran alrededor del centro y un halo que late.
    float a = t * 3.0;
    float2 o = float2(cos(a), sin(a)) * r * (0.35 + 0.25 * sin(t * 2.0));
    float2 s1 = d - o;
    float2 s2 = d + o;
    g = 0.9 * (exp(-dot(s1, s1) / 3.0) + exp(-dot(s2, s2) / 3.0))
      + 0.35 * breath * exp(-dist * dist / (r * r * 0.5));
  } else {
    // Nube: una mancha que gira en espiral hacia su centro, con el núcleo cada vez más brillante.
    float ang = atan(d.y, d.x + 0.0001);
    float swirl = 0.6 + 0.4 * sin(ang * 2.0 + dist * 0.5 - t * 2.5);
    g = 0.55 * swirl * exp(-dist * dist / (r * r))
      + 0.5 * breath * exp(-dist * dist / (r * r * 0.12));
  }
  float glowV = phenA.z * g;
  // Estallido: un anillo que se expande y un destello que se apaga.
  float burst = 0.0;
  if (phenA.w > 0.0) {
    float k = 1.0 - phenA.w;
    float x = (dist - r * (1.0 + 3.0 * k)) / (1.5 + 2.0 * k);
    burst = phenA.w * (0.9 * exp(-x * x) + 0.8 * phenA.w * exp(-dist * dist / (r * r)));
  }
  return glowV + burst;
}

```

8. En `sceneValue`, reemplazá:

```
  if (abs(id - layerB.x) < 0.5) v += layerLight(id, cell + 0.5) * (1.0 - crunch);
```

por:

```
  if (abs(id - layerB.x) < 0.5) v += layerLight(id, cell + 0.5) * (1.0 - crunch);
  // Fenómeno: ilumina el propio fondo de su escena, también antes de las transiciones.
  if ((phenA.z > 0.0 || phenA.w > 0.0) && abs(id - phenB.x) < 0.5) {
    v += phenLight(cell + 0.5) * (1.0 - crunch);
  }
```

### B2.2 `src/visuals/cosmos/scene-shader.test.ts`

1. Sumá `PHEN_UNIFORM_AT` y `PHEN_UNIFORM_FLOATS` al import de `./scene-shader`.
2. Reemplazá el test `put the layer block right before the transition blocks, which are cleared every frame` por:

```ts
it('put the layer block and then the phenomenon block right before the transition blocks', () => {
  const list = declared();
  const at = list.findIndex((u) => u.name === 'layerA');
  expect(list.slice(0, at).reduce((n, u) => n + u.floats, 0)).toBe(LAYER_UNIFORM_AT);
  expect(list.slice(at, at + 4).map((u) => u.name)).toEqual([
    'layerA',
    'layerB',
    'pulseA',
    'pulseB',
  ]);
  expect(list.slice(at, at + 4).reduce((n, u) => n + u.floats, 0)).toBe(LAYER_UNIFORM_FLOATS);
  expect(LAYER_UNIFORM_AT + LAYER_UNIFORM_FLOATS).toBe(PHEN_UNIFORM_AT);
  expect(list.slice(at + 4, at + 6).map((u) => u.name)).toEqual(['phenA', 'phenB']);
  expect(list.slice(at + 4, at + 6).reduce((n, u) => n + u.floats, 0)).toBe(PHEN_UNIFORM_FLOATS);
  expect(PHEN_UNIFORM_AT + PHEN_UNIFORM_FLOATS).toBe(FX_UNIFORM_AT);
  expect(list[at + 6].name).toBe('fxA');
});
```

3. Agregá al final:

```ts
describe('cosmos shader phenomenon', () => {
  const phen = COSMOS_SKSL.slice(
    COSMOS_SKSL.indexOf('float phenLight'),
    COSMOS_SKSL.indexOf('// Grietas del vacío'),
  );

  it('draws the phenomenon with no loops and float-only arithmetic', () => {
    expect(phen.length).toBeGreaterThan(0);
    expect(phen).not.toMatch(/\bfor\b|\bint\b/);
    expect(phen).not.toMatch(/[^.\w]\d+\s*[*/+-]|[*/+-]\s*\d+[^.\d]/);
  });

  it('keeps the scene identical when phenA has no life and no burst', () => {
    expect(COSMOS_SKSL).toMatch(
      /if \(\(phenA\.z > 0\.0 \|\| phenA\.w > 0\.0\) && abs\(id - phenB\.x\) < 0\.5\)/,
    );
  });
});
```

Si la regex de literales enteros marca un falso positivo (por ejemplo dentro de un comentario), ajustá **el SkSL** para que todos los literales tengan punto decimal; no aflojes la regex sin reportarlo.

---

## B3 · Renderer: vida y estallido del fenómeno

### B3.1 `src/visuals/cosmos/layers/phenomenon.ts` (nuevo)

```ts
/**
 * El fenómeno en el fondo (frente 1): el renderer recuerda cuándo vio aparecer cada uno y cuándo
 * estalló, y escribe `phenA`/`phenB` (ver `COSMOS_SKSL`). Todo son worklets y deterministas.
 */
import { PHENOMENON_KIND, PHENOMENON_RADIUS_DP } from '../../phenomenon-spot';
import { PHEN_UNIFORM_FLOATS, SCENE_IDS } from '../scene-shader';
import type { SceneInput } from '../types';

/** Segundos en que el fenómeno aparece completo. */
export const PHENOMENON_FADE_IN_SECONDS = 0.6;
/** Segundos que dura el estallido al cazarlo. */
export const PHENOMENON_BURST_SECONDS = 0.9;

/** Lo que el renderer recuerda del fenómeno (posiciones en celdas, tiempos en `clock.time`). */
export interface PhenomenonTrack {
  /** `id` del último fenómeno visto (-1: ninguno). */
  id: number;
  bornAt: number;
  burstAt: number;
  burstX: number;
  burstY: number;
  burstKind: number;
}

export function createPhenomenonTrack(): PhenomenonTrack {
  'worklet';
  return { id: -1, bornAt: 0, burstAt: -1e9, burstX: 0, burstY: 0, burstKind: 0 };
}

/**
 * Brillo 0..1 de un fenómeno de `seconds` de vida a los `age` segundos: aparece en
 * `PHENOMENON_FADE_IN_SECONDS` y se apaga a lo largo de su segunda mitad (avisa que se va).
 */
export function phenomenonLife(age: number, seconds: number): number {
  'worklet';
  if (!(seconds > 0) || age < 0 || age >= seconds) return 0;
  const fadeIn = Math.min(1, age / PHENOMENON_FADE_IN_SECONDS);
  const half = seconds / 2;
  const fadeOut = age <= half ? 1 : 1 - (age - half) / half;
  return fadeIn * fadeOut;
}

/** Arranca el estallido en (x, y) celdas. */
export function startPhenomenonBurst(
  track: PhenomenonTrack,
  time: number,
  x: number,
  y: number,
  kind: number,
): void {
  'worklet';
  track.burstAt = time;
  track.burstX = x;
  track.burstY = y;
  track.burstKind = kind;
}

/** Geometría de la zona del cosmos en celdas, y el tamaño de la celda en dp. */
export interface PhenomenonGeometry {
  zx: number;
  zy: number;
  zw: number;
  zh: number;
  cell: number;
}

/**
 * Escribe `phenA`/`phenB` en `u` desde `at` (`PHEN_UNIFORM_FLOATS` floats). `keep` apaga el
 * fenómeno en las transiciones (como las capas). Con movimiento reducido no respira ni estalla.
 */
export function fillPhenomenonUniforms(
  u: number[],
  at: number,
  track: PhenomenonTrack,
  geo: PhenomenonGeometry,
  scene: SceneInput,
  time: number,
  rm: boolean,
  keep: number,
): void {
  'worklet';
  for (let i = 0; i < PHEN_UNIFORM_FLOATS; i++) u[at + i] = 0;
  // Una escena que no coincide con ninguna: el fenómeno no toca nada.
  u[at + 4] = -9;
  if (scene.prologue || keep <= 0 || geo.cell <= 0) return;
  const radius = PHENOMENON_RADIUS_DP / geo.cell;
  // `phenomenon` es opcional en `SceneInput` (ver B1): sin el campo, no hay fenómeno.
  const p = scene.phenomenon ?? null;
  if (p !== null) {
    if (track.id !== p.id) {
      track.id = p.id;
      track.bornAt = time;
    }
    const age = time - track.bornAt;
    const life = phenomenonLife(age, p.seconds) * keep;
    if (life > 0) {
      u[at] = geo.zx + p.x * geo.zw;
      u[at + 1] = geo.zy + p.y * geo.zh;
      u[at + 2] = life;
      u[at + 4] = SCENE_IDS[scene.era];
      u[at + 5] = PHENOMENON_KIND[p.era];
      u[at + 6] = radius;
      u[at + 7] = rm ? 0 : age;
    }
  }
  const burstAge = time - track.burstAt;
  if (!rm && burstAge >= 0 && burstAge < PHENOMENON_BURST_SECONDS) {
    u[at] = track.burstX;
    u[at + 1] = track.burstY;
    u[at + 2] = 0;
    u[at + 3] = (1 - burstAge / PHENOMENON_BURST_SECONDS) * keep;
    u[at + 4] = SCENE_IDS[scene.era];
    u[at + 5] = track.burstKind;
    u[at + 6] = radius;
    u[at + 7] = burstAge;
  }
}
```

### B3.2 `src/visuals/cosmos/layers/phenomenon.test.ts` (nuevo)

```ts
import { INITIAL_SCENE_INPUT, type SceneInput } from '../types';
import { PHEN_UNIFORM_FLOATS, SCENE_IDS } from '../scene-shader';
import {
  PHENOMENON_BURST_SECONDS,
  createPhenomenonTrack,
  fillPhenomenonUniforms,
  phenomenonLife,
  startPhenomenonBurst,
} from './phenomenon';

const geo = { zx: 10, zy: 20, zw: 100, zh: 200, cell: 4 };
const AT = 3;
const withPhenomenon = (id = 7, seconds = 10): SceneInput => ({
  ...INITIAL_SCENE_INPUT,
  phenomenon: { era: 'quantum', x: 0.5, y: 0.25, id, seconds },
});
const fresh = () => new Array<number>(AT + PHEN_UNIFORM_FLOATS + 3).fill(5);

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
    fillPhenomenonUniforms(u, AT, createPhenomenonTrack(), geo, INITIAL_SCENE_INPUT, 1, false, 1);
    expect(u.slice(0, AT)).toEqual([5, 5, 5]);
    expect(u.slice(AT + PHEN_UNIFORM_FLOATS)).toEqual([5, 5, 5]);
    expect(u.slice(AT, AT + PHEN_UNIFORM_FLOATS)).toEqual([0, 0, 0, 0, -9, 0, 0, 0]);
  });

  it('places the phenomenon in cells inside the zone and grows its life from when it was seen', () => {
    const track = createPhenomenonTrack();
    const u = fresh();
    fillPhenomenonUniforms(u, AT, track, geo, withPhenomenon(), 100, false, 1);
    fillPhenomenonUniforms(u, AT, track, geo, withPhenomenon(), 103, false, 1);
    expect(u[AT]).toBe(10 + 0.5 * 100);
    expect(u[AT + 1]).toBe(20 + 0.25 * 200);
    expect(u[AT + 2]).toBe(1);
    expect(u[AT + 4]).toBe(SCENE_IDS.quantum);
    expect(u[AT + 5]).toBe(0);
    expect(u[AT + 6]).toBeGreaterThan(0);
    expect(u[AT + 7]).toBe(3);
  });

  it('a new id starts a new life', () => {
    const track = createPhenomenonTrack();
    const u = fresh();
    fillPhenomenonUniforms(u, AT, track, geo, withPhenomenon(1), 100, false, 1);
    fillPhenomenonUniforms(u, AT, track, geo, withPhenomenon(2), 150, false, 1);
    expect(u[AT + 7]).toBe(0);
  });

  it('bursts where it was caught, then fades; never with reduced motion', () => {
    const track = createPhenomenonTrack();
    startPhenomenonBurst(track, 50, 30, 40, 2);
    const u = fresh();
    fillPhenomenonUniforms(u, AT, track, geo, INITIAL_SCENE_INPUT, 50, false, 1);
    expect([u[AT], u[AT + 1], u[AT + 3], u[AT + 5]]).toEqual([30, 40, 1, 2]);
    // Un poco después del final: 50 + 0,9 − 50 da 0,8999… en coma flotante.
    const after = 50 + PHENOMENON_BURST_SECONDS + 0.01;
    fillPhenomenonUniforms(u, AT, track, geo, INITIAL_SCENE_INPUT, after, false, 1);
    expect(u[AT + 3]).toBe(0);
    fillPhenomenonUniforms(u, AT, track, geo, INITIAL_SCENE_INPUT, 50.1, true, 1);
    expect(u[AT + 3]).toBe(0);
  });

  it('is off in the prologue and with keep 0 (transitions)', () => {
    const u = fresh();
    fillPhenomenonUniforms(
      u,
      AT,
      createPhenomenonTrack(),
      geo,
      { ...withPhenomenon(), prologue: true },
      3,
      false,
      1,
    );
    expect(u[AT + 2]).toBe(0);
    fillPhenomenonUniforms(u, AT, createPhenomenonTrack(), geo, withPhenomenon(), 3, false, 0);
    expect(u[AT + 2]).toBe(0);
  });
});
```

### B3.3 `src/visuals/visual-events.ts`

Sumá `import type { EraId } from '@/engine';` (o agregalo al import existente de `@/engine`) y, al final de la unión `VisualEvent`, reemplazá:

```ts
  | { type: 'layerBorn'; upgrade: UpgradeId; x: number; y: number };
```

por:

```ts
  | { type: 'layerBorn'; upgrade: UpgradeId; x: number; y: number }
  /** Se cazó un fenómeno en (x, y) dp del canvas: estalla integrado al fondo. */
  | { type: 'phenomenonCaught'; era: EraId; x: number; y: number };
```

En `src/visuals/visual-events.test.ts`, sumá `{ type: 'phenomenonCaught', era: 'quantum', x: 3, y: 4 },` a la lista `events`.

### B3.4 `src/visuals/cosmos/renderer.ts`

1. Imports: sumá `PHEN_UNIFORM_AT` al import de `./scene-shader`; agregá

```ts
import {
  createPhenomenonTrack,
  fillPhenomenonUniforms,
  startPhenomenonBurst,
  type PhenomenonTrack,
} from './layers/phenomenon';
import { PHENOMENON_KIND, isPhenomenonEra } from '../phenomenon-spot';
```

2. En la interfaz `CosmosRenderer`, después de `  starHue: number;` (último campo), agregá:

```ts
/** El fenómeno (frente 1): cuándo apareció el que se ve y su estallido. */
phen: PhenomenonTrack;
```

3. En `createCosmosRenderer`, después de `    starHue: 0,` (último campo del objeto devuelto), agregá `    phen: createPhenomenonTrack(),`.

4. En `applyEvent`, antes del `case 'layerBorn': {`, agregá:

```ts
    case 'phenomenonCaught': {
      if (rm) return;
      const x = event.x / r.cell;
      const y = event.y / r.cell;
      const kind = isPhenomenonEra(event.era) ? PHENOMENON_KIND[event.era] : 0;
      startPhenomenonBurst(r.phen, r.clock.time, x, y, kind);
      burst(r.pool, x, y, 30, 22, BURST_COLORS, 0.8);
      r.clock.punch = Math.max(r.clock.punch, 0.5);
      kick(r, input, 0.25);
      return;
    }
```

5. En `renderBackground`, reemplazá:

```ts
fillLayerUniforms(u, LAYER_UNIFORM_AT, r, scene, scene.reduceMotion, layerKeep);
```

por:

```ts
fillLayerUniforms(u, LAYER_UNIFORM_AT, r, scene, scene.reduceMotion, layerKeep);
fillPhenomenonUniforms(
  u,
  PHEN_UNIFORM_AT,
  r.phen,
  r,
  scene,
  r.clock.time,
  scene.reduceMotion,
  layerKeep,
);
```

(`r` cumple `PhenomenonGeometry`: tiene `zx`, `zy`, `zw`, `zh` y `cell`).

`isPhenomenonEra` y `PHENOMENON_KIND` se usan dentro de un worklet: en `phenomenon-spot.ts` (B1) `isPhenomenonEra` lleva `'worklet'` y `PHENOMENON_KIND` es un objeto plano constante.

Verificación: `npx tsc --noEmit`, `npx jest src/visuals --no-cache`. **El shader solo se puede verificar en el celular**: en el reporte, avisá "si el cosmos queda en blanco, decime" y pedile al autor la prueba de B4.

---

## B4 · Vista previa del fenómeno en Ajustes

### B4.1 `src/store/ui-store.ts`

1. Sumá `import type { PhenomenonEra } from '@/visuals/phenomenon-spot';`.
2. En `UiStore`, después de `  devPreview: SequenceKind | null;`, agregá:

```ts
/** Vista previa de un fenómeno pedida desde Ajustes (solo desarrollo); la pantalla principal la consume. */
phenomenonPreview: PhenomenonEra | null;
```

y después de `  takeDevPreview: () => SequenceKind | null;`:

```ts
  requestPhenomenonPreview: (era: PhenomenonEra) => void;
  /** Devuelve el fenómeno pedido y lo borra: se consume una sola vez. */
  takePhenomenonPreview: () => PhenomenonEra | null;
```

3. En el estado inicial del `create`, después de `  devPreview: null,` agregá `  phenomenonPreview: null,`; después de la implementación de `takeDevPreview` agregá:

```ts
  requestPhenomenonPreview: (phenomenonPreview) => set({ phenomenonPreview }),
  takePhenomenonPreview: () => {
    const { phenomenonPreview } = get();
    if (phenomenonPreview !== null) set({ phenomenonPreview: null });
    return phenomenonPreview;
  },
```

4. En `resetUiStore`, después de `    devPreview: null,` agregá `    phenomenonPreview: null,`. En `src/store/dev-reset.ts`, en el `useUiStore.setState({...})`, después de `    devPreview: null,` agregá `    phenomenonPreview: null,`.

### B4.2 `src/visuals/phenomenon-preview.ts` (nuevo)

```ts
import { create } from 'zustand';
import type { ScenePhenomenon } from './cosmos/types';
import { PHENOMENON_PREVIEW_SECONDS, phenomenonSpot, type PhenomenonEra } from './phenomenon-spot';
import type { Point, VisualEvent } from './visual-events';

/**
 * Vista previa de un fenómeno (solo desarrollo): se muestra sobre la escena actual sin tocar la
 * partida y, a los `PREVIEW_CATCH_MS`, estalla como si lo hubieran cazado.
 */
export const usePreviewPhenomenon = create<{ phenomenon: ScenePhenomenon | null }>(() => ({
  phenomenon: null,
}));

/** Cuándo estalla la vista previa (antes de que se apague sola). */
export const PREVIEW_CATCH_MS = 3000;

export interface PreviewDeps {
  emit: (event: VisualEvent) => void;
  schedule: (run: () => void, ms: number) => void;
  /** 0..1 de la zona del cosmos → dp del canvas. */
  zoneToCanvas: (p: Point) => Point;
}

/** Muestra el fenómeno de `era` y lo hace estallar a los `PREVIEW_CATCH_MS`. */
export function playPhenomenonPreview(era: PhenomenonEra, deps: PreviewDeps): void {
  // Un id nuevo en cada vista previa: el renderer la toma como un fenómeno recién aparecido.
  const id = (Date.now() & 0x7fffffff) >>> 0;
  const spot = phenomenonSpot(id);
  usePreviewPhenomenon.setState({
    phenomenon: { era, x: spot.x, y: spot.y, id, seconds: PHENOMENON_PREVIEW_SECONDS },
  });
  deps.schedule(() => {
    if (usePreviewPhenomenon.getState().phenomenon?.id !== id) return;
    const at = deps.zoneToCanvas(spot);
    usePreviewPhenomenon.setState({ phenomenon: null });
    deps.emit({ type: 'phenomenonCaught', era, x: at.x, y: at.y });
  }, PREVIEW_CATCH_MS);
}
```

`src/visuals/phenomenon-preview.test.ts` (nuevo):

```ts
import {
  PREVIEW_CATCH_MS,
  playPhenomenonPreview,
  usePreviewPhenomenon,
} from './phenomenon-preview';

describe('playPhenomenonPreview', () => {
  it('shows the phenomenon and bursts it later, without touching the game', () => {
    const runs: (() => void)[] = [];
    const deps = {
      emit: jest.fn(),
      schedule: jest.fn((run: () => void, ms: number) => {
        expect(ms).toBe(PREVIEW_CATCH_MS);
        runs.push(run);
      }),
      zoneToCanvas: jest.fn((p: { x: number; y: number }) => ({ x: p.x * 100, y: p.y * 100 })),
    };
    playPhenomenonPreview('stellar', deps);
    const shown = usePreviewPhenomenon.getState().phenomenon;
    expect(shown?.era).toBe('stellar');
    runs[0]();
    expect(usePreviewPhenomenon.getState().phenomenon).toBeNull();
    expect(deps.emit).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'phenomenonCaught', era: 'stellar' }),
    );
  });
});
```

### B4.3 `src/visuals/use-cosmos-host.ts`

Reemplazá el `useEffect` entero por:

```ts
useEffect(() => {
  const flags = { dimmed, reduceMotion, shake };
  let last: SceneInput | null = null;
  let lastKey = '';
  const sync = (game: GameState) => {
    const next = withPreviewPhenomenon(
      sceneInputFrom(game, flags),
      usePreviewPhenomenon.getState().phenomenon,
    );
    if (last === null || !sameSceneInput(last, next)) {
      last = next;
      sceneInput.set(next);
    }
    const key = actorsKey(game, next.era);
    if (key !== lastKey) {
      lastKey = key;
      sceneActors.set(sceneActorsFor(game, next.era));
    }
  };
  sync(useGameStore.getState().game);
  const offGame = useGameStore.subscribe((state, previous) => {
    if (state.game !== previous.game) sync(state.game);
  });
  // La vista previa de un fenómeno (Ajustes) cambia la escena sin tocar la partida.
  const offPreview = usePreviewPhenomenon.subscribe(() => sync(useGameStore.getState().game));
  return () => {
    offGame();
    offPreview();
  };
}, [dimmed, reduceMotion, shake]);
```

y sumá los imports: `withPreviewPhenomenon` de `./scene-input` y `usePreviewPhenomenon` de `./phenomenon-preview`.

### B4.4 `src/screens/settings/index.tsx`

1. Sumá `import { PHENOMENON_ERAS } from '@/visuals/phenomenon-spot';`.
2. En `DevTools`, después de `  const requestDevPreview = useUiStore((s) => s.requestDevPreview);` agregá `  const requestPhenomenonPreview = useUiStore((s) => s.requestPhenomenonPreview);`.
3. Inmediatamente después del cierre del `{DEV_PREVIEWS.map(...)}` (antes de `<Text style={[type.muted, styles.hint]}>{t('settings.devPreviewsHint')}</Text>`), agregá:

```tsx
{
  PHENOMENON_ERAS.map((era) => (
    <Pressable
      key={`phenomenon:${era}`}
      accessibilityRole="button"
      onPress={() => {
        requestPhenomenonPreview(era);
        router.back();
      }}
      style={styles.testButton}
    >
      <Text style={[type.body, styles.testButtonText]}>
        {t(`settings.devPreview.phenomenon.${era}`)}
      </Text>
    </Pressable>
  ));
}
```

### B4.5 `src/screens/main/index.tsx`

1. Sumá los imports: `import { playPhenomenonPreview } from '@/visuals/phenomenon-preview';`, `import { zoneToCanvas } from '@/visuals/layout-registry';` y `import { emitVisual } from '@/visuals/visual-bus';` (si alguno ya está importado, no lo dupliques).
2. Inmediatamente después del `useEffect` de `devPreview` (el que termina con `}, [devPreview, pathname]);`), agregá:

```tsx
// Solo desarrollo: Ajustes pide la vista previa de un fenómeno; aparece sobre la escena actual
// y estalla a los pocos segundos, sin tocar la partida.
const phenomenonPreview = useUiStore((s) => s.phenomenonPreview);
useEffect(() => {
  if (!__DEV__ || phenomenonPreview === null || pathname !== '/') return;
  const era = useUiStore.getState().takePhenomenonPreview();
  if (era === null) return;
  markPreview();
  const timers: ReturnType<typeof setTimeout>[] = [];
  playPhenomenonPreview(era, {
    emit: emitVisual,
    schedule: (run, ms) => timers.push(setTimeout(run, ms)),
    zoneToCanvas,
  });
  return () => timers.forEach(clearTimeout);
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [phenomenonPreview, pathname]);
```

Si `markPreview` no existe con ese nombre en el archivo, usá lo mismo que llama el efecto de `devPreview` para marcar la vista previa, o sacá la línea y reportalo.

Avisale al autor (celular): Ajustes → Ver animaciones → los tres botones de fenómeno; cada uno tiene que verse como una zona del fondo que respira (no un objeto encima) y estallar a los 3 s. Si el cosmos queda en blanco, es el SkSL.

---

## D1 · Store: acciones nuevas, autocompra en el bucle y umbrales automáticos

### D1.1 `src/store/live-handler.ts`

En `LiveChange`, después de `  crunch: boolean;` agregá:

```ts
  /** true si la autocompra compró generadores en este cambio (sus umbrales se celebran). */
  autobuy?: boolean;
```

### D1.2 `src/store/game-store.ts`

1. Sumá al import de `@/engine`: `autobuyStep`, `buyGeneratorMany`, `catchPhenomenon`, `setAutobuy`.
2. En `interface GameStore`, después de `  buyGenerator: (id: GeneratorId) => void;` agregá:

```ts
  /** Compra `count` unidades juntas, o todas las que alcancen con `'max'`. */
  buyGeneratorMany: (id: GeneratorId, count: number | 'max') => void;
  /** Atrapa el fenómeno visible (si hay). */
  catchPhenomenon: () => void;
  /** Prende o apaga la autocompra de una era. */
  setAutobuy: (era: EraId, on: boolean) => void;
```

3. Reemplazá la firma de `commit` y su llamada al live handler:

```ts
  const commit = (prev: GameState, next: GameState) => {
```

por:

```ts
  const commit = (prev: GameState, next: GameState, autobuy = false) => {
```

y

```ts
const handled = callLiveHandler({ prev, next, events, crunch: false });
```

por:

```ts
const handled = callLiveHandler({ prev, next, events, crunch: false, autobuy });
```

4. Después de `    buyGenerator: (id) => apply((game) => buyGenerator(game, id)),` agregá:

```ts
    buyGeneratorMany: (id, count) => apply((game) => buyGeneratorMany(game, id, count)),
    catchPhenomenon: () => apply(catchPhenomenon),
    setAutobuy: (era, on) => apply((game) => setAutobuy(game, era, on)),
```

5. En `advance`, reemplazá:

```ts
const prev = get().game;
const result = tick(prev, dtSeconds);
```

por:

```ts
const prev = get().game;
// La autocompra corre antes de cada tick del bucle de juego (nunca offline).
const bought = autobuyStep(prev);
const result = tick(bought, dtSeconds);
```

y `      commit(prev, result.state);` (el de `advance`) por `      commit(prev, result.state, bought !== prev);`.

### D1.3 Tests en `src/store/game-store.test.ts`

Agregá al final (sumá `GENERATORS_BY_ERA` y `canBuyGenerator` al import de `@/engine` si no están):

```ts
describe('frente 1 actions', () => {
  it('advance runs the autobuy before the tick and tells the live handler', () => {
    const changes: LiveChange[] = [];
    setLiveHandler((change) => {
      changes.push(change);
      return { eras: [], milestones: [] };
    });
    resetGameStore(
      makeState({
        upgrades: ['selfSustainingVacuum'],
        resources: { energy: 1e6 },
        generators: { fluctuation: 10 },
      }),
    );
    useGameStore.getState().advance(0.1);
    const game = useGameStore.getState().game;
    expect(game.generators.fluctuation.gt(10)).toBe(true);
    for (const id of GENERATORS_BY_ERA.quantum) expect(canBuyGenerator(game, id)).toBe(false);
    expect(changes.at(-1)?.autobuy).toBe(true);
    setLiveHandler(null);
  });

  it('advance does not flag autobuy when nothing was bought', () => {
    const changes: LiveChange[] = [];
    setLiveHandler((change) => {
      changes.push(change);
      return { eras: [], milestones: [] };
    });
    resetGameStore(makeState({ generators: { fluctuation: 2 } }));
    useGameStore.getState().advance(1);
    expect(changes.at(-1)?.autobuy).toBe(false);
    setLiveHandler(null);
  });

  it('buyGeneratorMany, setAutobuy and catchPhenomenon go through the engine', () => {
    resetGameStore(makeState({ resources: { energy: 1e6 } }));
    useGameStore.getState().buyGeneratorMany('fluctuation', 10);
    expect(useGameStore.getState().game.generators.fluctuation.toNumber()).toBe(10);
    useGameStore.getState().setAutobuy('quantum', false);
    expect(useGameStore.getState().game.prestige.autobuyOff).toEqual(['quantum']);
    const before = useGameStore.getState().game;
    useGameStore.getState().catchPhenomenon();
    // Sin fenómeno visible no cambia nada (misma referencia).
    expect(useGameStore.getState().game).toBe(before);
  });
});
```

### D1.4 `src/visuals/fx/celebrate-threshold.ts` (nuevo)

Sacá la celebración de umbral de `purchase-fx.ts` para que la usen la compra manual y la autocompra:

```ts
import i18n from '@/i18n';
import type { GeneratorId } from '@/engine';
import type { Threshold } from '../celebrations';
import { useFxStore } from './fx-store';

/** El título de un umbral (×10, ×25…): crece con el umbral. */
export function celebrateThreshold(generator: GeneratorId, threshold: Threshold): void {
  useFxStore.getState().add({
    kind: 'title',
    tone: 'threshold',
    text: i18n.t('fx.threshold', {
      value: threshold,
      name: i18n.t(`generator.${generator}.name`),
    }),
    // 10 → 31 dp, 100 → 44 dp: la celebración crece con el umbral.
    size: Math.round(30 + threshold * 0.14),
  });
}
```

En `src/visuals/fx/purchase-fx.ts`, reemplazá todo el valor de `celebrate:` (la lambda que arma el título, desde `  celebrate: (generator, threshold) =>` hasta su `}),` de cierre) por `  celebrate: celebrateThreshold,` y sumá `import { celebrateThreshold } from './celebrate-threshold';`. Si `i18n` queda sin otro uso en ese archivo, no lo borres sin verificar (lo usa `spend`).

### D1.5 `src/visuals/live-dispatch.ts`

1. Sumá los imports: `import { GENERATOR_IDS, type GeneratorId } from '@/engine';` (unificá con el import de tipos de `@/engine` que ya existe) y `import { crossedThreshold, type Threshold } from './celebrations';`.
2. En `LiveDeps`, después de `  sound: (cue: SoundCue) => void;` agregá:

```ts
  /** Título y sonido del umbral de un generador que cruzó la autocompra (sin proyectil). */
  celebrate?: (generator: GeneratorId, threshold: Threshold) => void;
```

3. En el handler que devuelve `createLiveHandler`, inmediatamente después de `    if (!isLive(change.crunch)) return NONE;` agregá:

```ts
// La autocompra no lanza proyectiles, pero sus umbrales (×10, ×25…) sí se celebran.
if (change.autobuy && deps.celebrate) {
  for (const id of GENERATOR_IDS) {
    const threshold = crossedThreshold(change.prev.generators[id], change.next.generators[id]);
    if (threshold !== null) deps.celebrate(id, threshold);
  }
}
```

4. En `src/visuals/live-dispatch.test.ts`, agregá al final:

```ts
describe('autobuy thresholds', () => {
  it('celebrates the thresholds crossed by the autobuy, and only those', () => {
    const d = { ...deps(), celebrate: jest.fn() };
    const next = {
      ...base,
      generators: { ...base.generators, fluctuation: base.generators.fluctuation.add(12) },
    };
    const change = { prev: base, next, events: { eras: [], milestones: [] }, crunch: false };
    createLiveHandler(d)(change);
    expect(d.celebrate).not.toHaveBeenCalled();
    createLiveHandler(d)({ ...change, autobuy: true });
    expect(d.celebrate).toHaveBeenCalledWith('fluctuation', 10);
  });
});
```

### D1.6 `src/visuals/app-live-deps.ts`

1. En `AppLiveEnv.feedback`, sumá `| 'threshold'` a la lista del `Pick`.
2. Sumá `import { celebrateThreshold } from './fx/celebrate-threshold';`.
3. Después de la propiedad `sound: (cue) => { ... },` del objeto devuelto, agregá:

```ts
    celebrate: (generator, threshold) => {
      env.feedback.threshold(threshold);
      celebrateThreshold(generator, threshold);
    },
```

4. En `src/visuals/app-live-deps.test.ts`, sumá `threshold: jest.fn(),` al objeto `feedback` del test.

---

## D2 · Selector ×1 / ×10 / ×máx

### D2.1 `src/store/ui-store.ts`

1. Agregá después de los imports:

```ts
/** Cuántas unidades compra cada botón de generador. */
export type BuyAmount = 1 | 10 | 'max';
export const BUY_AMOUNTS: readonly BuyAmount[] = [1, 10, 'max'];
```

2. En `UiStore`, agregá `  buyAmount: BuyAmount;` y `  setBuyAmount: (amount: BuyAmount) => void;`. En el estado inicial `  buyAmount: 1,` y la acción:

```ts
  setBuyAmount: (buyAmount) => {
    if (get().buyAmount !== buyAmount) set({ buyAmount });
  },
```

3. En `resetUiStore`, sumá `    buyAmount: 1,`.

### D2.2 `src/visuals/purchase-plan.ts`

Reemplazá desde `export function planPurchase(` hasta el final del archivo por:

```ts
/** Unidades nuevas que se esconden hasta el impacto, como mucho (una compra ×máx puede ser enorme). */
export const MAX_HIDDEN_UNITS = 25;

export function planPurchase(
  generator: GeneratorId,
  before: Decimal,
  after: Decimal,
  sceneEra: EraId,
): PurchasePlan | null {
  if (!after.gt(before)) return null;
  const threshold = crossedThreshold(before, after);
  const first = Math.floor(before.toNumber());
  if (GENERATORS[generator].era !== sceneEra) {
    const spot = placeActor(`${generator}:elsewhere:${first}`);
    return { hide: [], target: { x: spot.x, y: spot.y }, threshold };
  }
  // Compra en lote: se esconden todas las unidades nuevas (hasta el tope) y aparecen juntas.
  const count = Math.min(MAX_HIDDEN_UNITS, Math.max(1, Math.floor(after.toNumber()) - first));
  const units = Array.from({ length: count }, (_, i) => unitActorId(generator, first + i));
  const spot = placeActor(units[0]);
  return {
    hide: threshold === null ? units : [...units, specialActorId(generator, threshold)],
    target: { x: spot.x, y: spot.y },
    threshold,
  };
}
```

En `src/visuals/purchase-plan.test.ts`, agregá:

```ts
describe('planPurchase in bulk', () => {
  it('hides every new unit, up to the cap, and celebrates the crossed threshold', () => {
    const plan = planPurchase('fluctuation', D(5), D(15), 'quantum')!;
    expect(plan.threshold).toBe(10);
    expect(plan.hide.filter((id) => id.startsWith('fluctuation:'))).toHaveLength(
      Math.min(10, MAX_HIDDEN_UNITS) + 1,
    );
    const big = planPurchase('fluctuation', D(0), D(500), 'quantum')!;
    expect(big.hide.length).toBeLessThanOrEqual(MAX_HIDDEN_UNITS + 1);
  });
});
```

(sumá `MAX_HIDDEN_UNITS` al import de `./purchase-plan` y `D` al de `@/engine`; si `specialActorId` no empieza con `fluctuation:`, cambiá el `toHaveLength` a `Math.min(10, MAX_HIDDEN_UNITS)` y reportalo).

### D2.3 `src/visuals/fx/purchase.ts`

1. En el import de `@/engine`, reemplazá `canBuyGenerator,` por `canBuyGeneratorMany,`, `generatorCost,` por `bulkCost,` y sumá `maxAffordable,`.
2. Reemplazá el principio de `buyGenerator` hasta `store().buyGenerator(id);` inclusive:

```ts
    /** `from`: centro del botón en dp del canvas; `formatCost`: formatea el costo, que se calcula al comprar. Devuelve si compró. */
    buyGenerator(id: GeneratorId, from: Point, formatCost?: (cost: Decimal) => string): boolean {
      const { game } = store();
      if (!canBuyGenerator(game, id)) {
        deps.feedback.buyFailed();
        return false;
      }
      const before = game.generators[id];
      // El costo se lee antes de gastar: la fila puede tener un valor viejo.
      const costText = formatCost?.(generatorCost(game, id));
      const plan = planPurchase(id, before, before.add(1), newestEra(game))!;
      const animate = !deps.reduceMotion();
      if (animate && plan.hide.length > 0) deps.emit({ type: 'launch', hide: plan.hide });
      store().buyGenerator(id);
```

por:

```ts
    /**
     * `from`: centro del botón en dp del canvas; `formatCost`: formatea el costo, que se calcula al
     * comprar; `count`: unidades (1, 10) o `'max'`. Devuelve si compró.
     */
    buyGenerator(
      id: GeneratorId,
      from: Point,
      formatCost?: (cost: Decimal) => string,
      count: number | 'max' = 1,
    ): boolean {
      const { game } = store();
      const n = count === 'max' ? maxAffordable(game, id) : count;
      if (n < 1 || !canBuyGeneratorMany(game, id, n)) {
        deps.feedback.buyFailed();
        return false;
      }
      const before = game.generators[id];
      // El costo se lee antes de gastar: la fila puede tener un valor viejo.
      const costText = formatCost?.(bulkCost(game, id, n));
      const plan = planPurchase(id, before, before.add(n), newestEra(game))!;
      const animate = !deps.reduceMotion();
      if (animate && plan.hide.length > 0) deps.emit({ type: 'launch', hide: plan.hide });
      store().buyGeneratorMany(id, n);
```

3. En `src/visuals/fx/purchase.test.ts`, agregá:

```ts
describe('buyGenerator in bulk', () => {
  it('buys ten at once with one projectile and charges the total', () => {
    resetGameStore(withEnergy(makeState()));
    const d = deps();
    const format = jest.fn((cost: Decimal) => cost.toFixed(0));
    expect(createPurchaseFx(d).buyGenerator('fluctuation', { x: 0, y: 0 }, format, 10)).toBe(true);
    expect(useGameStore.getState().game.generators.fluctuation.toNumber()).toBe(10);
    expect(d.launch).toHaveBeenCalledTimes(1);
    expect(d.spend).toHaveBeenCalledTimes(1);
  });

  it("fails when 'max' affords nothing", () => {
    resetGameStore(makeState());
    const d = deps();
    expect(createPurchaseFx(d).buyGenerator('fluctuation', { x: 0, y: 0 }, undefined, 'max')).toBe(
      false,
    );
    expect(d.feedback.buyFailed).toHaveBeenCalledTimes(1);
  });
});
```

(sumá `type Decimal` al import de `@/engine` del test).

### D2.4 `src/screens/universe/buy-amount-selector.tsx` (nuevo)

```tsx
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { BUY_AMOUNTS, useUiStore, type BuyAmount } from '@/store/ui-store';
import { colors, radius, spacing, type } from '@/theme';

const LABEL = { 1: 'one', 10: 'ten', max: 'max' } as const;

/** Selector ×1 / ×10 / ×máx: afecta a todos los botones de generador. */
export function BuyAmountSelector() {
  const { t } = useTranslation();
  const amount = useUiStore((s) => s.buyAmount);
  const setAmount = useUiStore((s) => s.setBuyAmount);
  return (
    <View
      style={styles.row}
      accessibilityRole="radiogroup"
      accessibilityLabel={t('universe.buyAmount.label')}
    >
      {BUY_AMOUNTS.map((option: BuyAmount) => {
        const selected = option === amount;
        return (
          <Pressable
            key={String(option)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={t(`universe.buyAmount.${LABEL[option]}A11y`)}
            onPress={() => setAmount(option)}
            style={[styles.option, selected && styles.selected]}
            hitSlop={spacing.sm}
          >
            <Text style={[type.body, selected && styles.selectedText]}>
              {t(`universe.buyAmount.${LABEL[option]}`)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  option: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
  },
  selected: { backgroundColor: colors.accent, borderColor: colors.accentShadow },
  selectedText: { color: colors.text },
});
```

### D2.5 `src/screens/universe/generator-row.tsx`

1. En el import de `@/engine`, reemplazá `canBuyGenerator,` por `bulkCost,\n  canBuyGeneratorMany,`, sacá `generatorCost,` y sumá `maxAffordable,`, `type GameState,`.
2. Sumá `import { useUiStore, type BuyAmount } from '@/store/ui-store';`.
3. Arriba de `export function GeneratorRow`, agregá:

```ts
/** Unidades que compra el botón ahora: con ×máx, las que alcancen (al menos 1, para mostrar el costo). */
function unitsFor(game: GameState, id: GeneratorId, amount: BuyAmount): number {
  return amount === 'max' ? Math.max(1, maxAffordable(game, id)) : amount;
}
```

4. Reemplazá:

```ts
const cost = useGameStore((s) => format(generatorCost(s.game, id), 'ceil'));
const affordable = useGameStore((s) => canBuyGenerator(s.game, id));
```

por:

```ts
const amount = useUiStore((s) => s.buyAmount);
// Selectores de valores simples: un objeto nuevo en cada lectura rompería el store.
const units = useGameStore((s) => unitsFor(s.game, id, amount));
const cost = useGameStore((s) =>
  format(bulkCost(s.game, id, unitsFor(s.game, id, amount)), 'ceil'),
);
const affordable = useGameStore((s) =>
  canBuyGeneratorMany(s.game, id, unitsFor(s.game, id, amount)),
);
```

5. En `onBuy`, reemplazá `      const bought = purchaseFx.buyGenerator(id, from, (spent) => format(spent, 'ceil'));` por `      const bought = purchaseFx.buyGenerator(id, from, (spent) => format(spent, 'ceil'), amount);`.

6. Reemplazá:

```tsx
          label={t('generators.buy', { cost, resource })}
          accessibilityLabel={t('generators.buyA11y', { name, cost, resource })}
```

por:

```tsx
          label={
            units === 1
              ? t('generators.buy', { cost, resource })
              : t('generators.buyMany', { amount: units, cost, resource })
          }
          accessibilityLabel={
            units === 1
              ? t('generators.buyA11y', { name, cost, resource })
              : t('generators.buyManyA11y', { amount: units, name, cost, resource })
          }
```

### D2.6 `src/screens/universe/index.tsx`

Sumá `import { BuyAmountSelector } from './buy-amount-selector';` y, como primer hijo del `<ScrollView contentContainerStyle={styles.content}>`, `<BuyAmountSelector />`.

### D2.7 `src/screens/universe/buy-amount-selector.test.tsx` (nuevo)

```tsx
import { fireEvent, render, screen } from '@testing-library/react-native';
import i18n from '@/i18n';
import { resetUiStore, useUiStore } from '@/store/ui-store';
import { BuyAmountSelector } from './buy-amount-selector';

beforeEach(() => resetUiStore());

describe('BuyAmountSelector', () => {
  it('starts at ×1 and switches the amount for every generator', async () => {
    await render(<BuyAmountSelector />);
    expect(useUiStore.getState().buyAmount).toBe(1);
    await fireEvent.press(screen.getByLabelText(i18n.t('universe.buyAmount.tenA11y')));
    expect(useUiStore.getState().buyAmount).toBe(10);
    await fireEvent.press(screen.getByLabelText(i18n.t('universe.buyAmount.maxA11y')));
    expect(useUiStore.getState().buyAmount).toBe('max');
  });
});
```

Si los tests de RNTL del proyecto no usan `await` con `render`/`fireEvent` (miralo en `src/screens/universe/next-era-row.test.tsx`), copiá su forma.

---

## D5 · Fenómenos en la pantalla: verlos, cazarlos y el botón accesible

### D5.1 `src/visuals/scene-input.ts`

1. Sumá los imports: `PHENOMENON` (de `@/engine`, en el import existente) y `import { isPhenomenonEra, phenomenonSeed, phenomenonSpot } from './phenomenon-spot';` y `type ScenePhenomenon` al import de `./cosmos/types`.
2. Antes de `export function sceneInputFrom`, agregá:

```ts
/** El fenómeno visible como lo dibuja la escena: su era, su lugar en la zona y su id. */
export function scenePhenomenon(state: GameState): ScenePhenomenon | null {
  const p = state.stats.phenomenon;
  if (p === null || !isPhenomenonEra(p.era)) return null;
  const id = phenomenonSeed(state.prestige.crunches, p.appearedAt);
  const spot = phenomenonSpot(id);
  return { era: p.era, x: spot.x, y: spot.y, id, seconds: PHENOMENON.visibleSeconds };
}
```

3. En `sceneInputFrom`, reemplazá `    layers: sceneLayers(state, stage.era),` por:

```ts
    layers: sceneLayers(state, stage.era),
    phenomenon: scenePhenomenon(state),
```

En `src/visuals/cosmos/types.ts`, el campo pasa de opcional a obligatorio: reemplazá `  phenomenon?: ScenePhenomenon | null;` por `  phenomenon: ScenePhenomenon | null;` y en `INITIAL_SCENE_INPUT` agregá `  phenomenon: null,` después de `  layers: [],`. En `src/visuals/scene-input.test.ts`, en el primer test (el `toEqual` del prólogo), agregá `      phenomenon: null,` después de `      layers: [],`; en `src/visuals/cosmos/layers/layers.test.ts`, en el `SceneInput` que arma la función de ayuda, agregá `    phenomenon: null,` después de `    layers,`. Corré `npx tsc --noEmit`: si algún otro literal de `SceneInput` falla, sumale `phenomenon: null`.

4. En `src/visuals/scene-input-phenomenon.test.ts` (lo creó B1; no uses `scene-input.test.ts`), agregá:

```ts
describe('scenePhenomenon', () => {
  it('places the visible phenomenon deterministically and has none otherwise', () => {
    const flags = { dimmed: false, reduceMotion: false, shake: true };
    const s = makeState();
    expect(sceneInputFrom(s, flags).phenomenon).toBeNull();
    const busy = {
      ...s,
      stats: {
        ...s.stats,
        playTimeSeconds: 40,
        phenomenon: { era: 'quantum' as const, appearedAt: 33 },
      },
    };
    const a = sceneInputFrom(busy, flags).phenomenon!;
    expect(a.era).toBe('quantum');
    expect(a.x).toBeGreaterThan(0);
    expect(a.x).toBeLessThan(1);
    expect(sceneInputFrom(busy, flags).phenomenon).toEqual(a);
    expect(sameSceneInput(sceneInputFrom(busy, flags), sceneInputFrom(s, flags))).toBe(false);
  });
});
```

### D5.2 `src/visuals/phenomenon-catch.ts` (nuevo)

```ts
import { PHENOMENON, type GameState, type ResourceId } from '@/engine';
import { useGameStore } from '@/store/game-store';
import { gainedResources } from './burst';
import { isOnPhenomenon, phenomenonSeed, phenomenonSpot } from './phenomenon-spot';
import type { Point, VisualEvent } from './visual-events';

export interface CatchDeps {
  emit: (event: VisualEvent) => void;
  /** 0..1 de la zona del cosmos → dp del canvas. */
  zoneToCanvas: (p: Point) => Point;
  /** "+45 s" flotante en `at`. */
  float: (at: Point, seconds: number) => void;
  /** Partículas de `from` al contador de `resource`, que salta al llegar. */
  trail: (from: Point, resource: ResourceId) => void;
  sound: () => void;
}

/** Centro del fenómeno visible en dp del canvas, o null si no hay. */
export function phenomenonCenter(game: GameState, zoneToCanvas: (p: Point) => Point): Point | null {
  const p = game.stats.phenomenon;
  if (p === null) return null;
  return zoneToCanvas(phenomenonSpot(phenomenonSeed(game.prestige.crunches, p.appearedAt)));
}

/**
 * Caza el fenómeno visible si `at` (dp del canvas) cae cerca; `at` null (lector de pantalla) lo
 * caza sin mirar dónde. Devuelve si lo cazó: entonces el toque no cuenta como toque normal.
 */
export function createPhenomenonCatch(deps: CatchDeps) {
  return (at: Point | null): boolean => {
    const store = useGameStore.getState();
    const before = store.game;
    const p = before.stats.phenomenon;
    const center = phenomenonCenter(before, deps.zoneToCanvas);
    if (p === null || center === null) return false;
    if (at !== null && !isOnPhenomenon(at, center)) return false;
    store.catchPhenomenon();
    const after = useGameStore.getState().game;
    if (after === before) return false;
    deps.emit({ type: 'phenomenonCaught', era: p.era, x: center.x, y: center.y });
    deps.sound();
    deps.float(center, PHENOMENON.rewardSeconds);
    for (const resource of gainedResources(before, after)) deps.trail(center, resource);
    return true;
  };
}
```

`src/visuals/phenomenon-catch.test.ts` (nuevo):

```ts
import { tick, type GameState } from '@/engine';
import { makeState } from '@/engine/testing';
import { resetGameStore, useGameStore } from '@/store/game-store';
import { createPhenomenonCatch, phenomenonCenter } from './phenomenon-catch';
import { PHENOMENON_HIT_DP } from './phenomenon-spot';

const zone = (p: { x: number; y: number }) => ({ x: p.x * 400, y: p.y * 800 });

/** Cuántica con fenómenos y uno ya visible. */
function withPhenomenon(): GameState {
  let s = makeState({ upgrades: ['quantumFoamBursts'], generators: { fluctuation: 10 } });
  for (let i = 0; i < 200 && s.stats.phenomenon === null; i++) s = tick(s, 1).state;
  if (s.stats.phenomenon === null) throw new Error('no phenomenon');
  return s;
}

function deps() {
  return {
    emit: jest.fn(),
    zoneToCanvas: jest.fn(zone),
    float: jest.fn(),
    trail: jest.fn(),
    sound: jest.fn(),
  };
}

describe('createPhenomenonCatch', () => {
  it('catches a tap near the phenomenon: burst, "+N s" and counters', () => {
    resetGameStore(withPhenomenon());
    const d = deps();
    const center = phenomenonCenter(useGameStore.getState().game, zone)!;
    const near = { x: center.x + PHENOMENON_HIT_DP * 0.7, y: center.y };
    expect(createPhenomenonCatch(d)(near)).toBe(true);
    expect(useGameStore.getState().game.stats.phenomenon).toBeNull();
    expect(useGameStore.getState().game.prestige.phenomenaCaught.quantum).toBe(1);
    expect(d.emit).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'phenomenonCaught', era: 'quantum' }),
    );
    expect(d.float).toHaveBeenCalledTimes(1);
    expect(d.trail).toHaveBeenCalled();
  });

  it('a tap far away is a normal tap', () => {
    resetGameStore(withPhenomenon());
    const d = deps();
    const center = phenomenonCenter(useGameStore.getState().game, zone)!;
    expect(createPhenomenonCatch(d)({ x: center.x + PHENOMENON_HIT_DP * 2, y: center.y })).toBe(
      false,
    );
    expect(useGameStore.getState().game.stats.phenomenon).not.toBeNull();
  });

  it('the screen reader catches it without coordinates; nothing to catch is false', () => {
    resetGameStore(withPhenomenon());
    expect(createPhenomenonCatch(deps())(null)).toBe(true);
    expect(createPhenomenonCatch(deps())(null)).toBe(false);
  });
});
```

### D5.3 `src/visuals/tap.ts`

1. Sumá los imports: `PHENOMENON` no hace falta; sumá `import { zoneToCanvas } from './layout-registry';` (si ya importa `windowToCanvas` de ahí, agregalo a ese import) y `import { createPhenomenonCatch } from './phenomenon-catch';`.
2. Después de `const BUMP_EVERY_MS = 70;`, agregá:

```ts
/** Cazar fenómenos: estallido en el fondo, "+N s" y estelas a los contadores que subieron. */
export const catchPhenomenonAt = createPhenomenonCatch({
  emit: emitVisual,
  zoneToCanvas,
  float: (at, seconds) =>
    useFxStore.getState().add({
      kind: 'float',
      at,
      text: i18n.t('fx.phenomenon', { seconds }),
      size: 30,
      tone: 'gain',
    }),
  trail: (from, resource) => launchTrail(from, resource),
  sound: () => feedback.land(),
});
```

3. En `tapCosmos`, reemplazá:

```ts
const now = performance.now();
const at = windowToCanvas(windowX, windowY);
```

por:

```ts
const now = performance.now();
const at = windowToCanvas(windowX, windowY);
// Un toque sobre el fenómeno lo caza y no cuenta como toque (no suma calor ni paga el toque).
if (catchPhenomenonAt(at)) return;
```

### D5.4 `src/screens/universe/cosmos-zone.tsx`

1. Sumá los imports: `import { cosmosZoneWindow } from '@/visuals/layout-registry';`, `import { PHENOMENON } from '@/engine';` (unificá con el import de `D`), `import { phenomenonSeed, phenomenonSpot, PHENOMENON_HIT_DP } from '@/visuals/phenomenon-spot';` y `import { catchPhenomenonAt } from '@/visuals/tap';` (unificá con el import de `tapCosmos`).
2. Dentro de `CosmosZone`, después de `  const origin = useRef({ x: 0, y: 0 });` agregá:

```ts
// Selectores de valores simples: el fenómeno visible como era + id (cambia al aparecer o irse).
const phenomenonEra = useGameStore((s) => s.game.stats.phenomenon?.era ?? null);
const phenomenonId = useGameStore((s) => {
  const p = s.game.stats.phenomenon;
  return p === null ? null : phenomenonSeed(s.game.prestige.crunches, p.appearedAt);
});
```

3. Antes del `return (`, agregá:

```tsx
// El botón accesible del fenómeno: sobre él (para el dedo es lo mismo que tocarlo en el cosmos).
const zone = cosmosZoneWindow();
const spot = phenomenonId === null ? null : phenomenonSpot(phenomenonId);
const catchButton =
  phenomenonEra === null || spot === null || zone === null || phenomenonEra === 'planet' ? null : (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('universe.catchPhenomenon')}
      accessibilityHint={t('universe.catchPhenomenonHint', {
        name: t(`phenomenon.${phenomenonEra}`),
        seconds: PHENOMENON.rewardSeconds,
      })}
      onPress={() => {
        markInteraction();
        catchPhenomenonAt(null);
      }}
      style={[
        styles.catch,
        {
          left: zone.x - origin.current.x + spot.x * zone.width - PHENOMENON_HIT_DP,
          top: zone.y - origin.current.y + spot.y * zone.height - PHENOMENON_HIT_DP,
        },
      ]}
    />
  );
```

4. Dentro del `<View ref={ref} ...>`, después del `<Pressable ... />` existente, agregá `{catchButton}`.
5. Al final del archivo, agregá:

```ts
const styles = StyleSheet.create({
  catch: {
    position: 'absolute',
    width: PHENOMENON_HIT_DP * 2,
    height: PHENOMENON_HIT_DP * 2,
    borderRadius: PHENOMENON_HIT_DP,
  },
});
```

Si `cosmosZoneWindow()` devuelve un `Rect` con otros nombres de campo, adaptá `x`/`y`/`width`/`height` y reportalo. La clave `phenomenon.${era}` solo existe para las tres eras con fenómenos: el `phenomenonEra === 'planet'` de arriba lo garantiza para TypeScript; si tsc igual se queja de la clave, usá un `switch` sobre las tres eras.

### D5.5 `src/screens/universe/cosmos-zone.test.tsx`

Agregá (copiá la forma de `render` de los tests existentes del archivo):

```tsx
describe('phenomenon button', () => {
  it('appears only while a phenomenon is visible and catches it', async () => {
    let s = makeState({ upgrades: ['quantumFoamBursts'], generators: { fluctuation: 10 } });
    resetGameStore(s);
    setCosmosZone({ x: 0, y: 0, width: 400, height: 800 });
    await render(<CosmosZone />);
    expect(screen.queryByLabelText(i18n.t('universe.catchPhenomenon'))).toBeNull();
    for (let i = 0; i < 200 && s.stats.phenomenon === null; i++) s = tick(s, 1).state;
    await act(async () => resetGameStore(s));
    await fireEvent.press(screen.getByLabelText(i18n.t('universe.catchPhenomenon')));
    expect(useGameStore.getState().game.prestige.phenomenaCaught.quantum).toBe(1);
  });
});
```

(imports: `tick` de `@/engine`, `makeState` de `@/engine/testing`, `resetGameStore`/`useGameStore` de `@/store/game-store`, `setCosmosZone` de `@/visuals/layout-registry`, `act`/`fireEvent`/`render`/`screen` de `@testing-library/react-native`, `i18n` de `@/i18n`; si el archivo mockea `@/visuals/tap`, el botón llama al mock: en ese caso verificá que se llamó `catchPhenomenonAt` con `null` en vez de mirar el store).
