# Fase 2 — Contenido: plan de implementación

> **Para agentes:** SUB-SKILL REQUERIDA: usar superpowers:subagent-driven-development (recomendado) o superpowers:executing-plans para implementar este plan tarea por tarea. Los pasos usan checkboxes (`- [ ]`) para seguimiento. Para todo lo que esté en `src/engine` es obligatorio superpowers:test-driven-development.

**Objetivo:** el juego completo del MVP sin prestige: Era cuántica → Nucleosíntesis y recombinación → Era estelar → Primer planeta rocoso, con hitos, Diario cósmico, avisos, selector de era y ajustes (idioma y velocidad de desarrollo).

**Arquitectura:** el engine suma gating por era, proyectos e hitos como datos en `src/engine/content`. `updateProgress` (desbloqueos + hitos) reemplaza a `updateUnlocks` en `tick`, acciones y estado inicial. El store compara estados con `progressEvents` para encolar avisos. La navegación pasa a ser un Stack con un grupo de tabs y un modal de ajustes.

**Tech stack:** el de la Fase 1 (Expo SDK 58, expo-router, Zustand, break_eternity.js, i18next, Jest con jest-expo) + `expo-symbols` (ya instalado) para el ícono de ajustes.

**Spec:** `docs/superpowers/specs/2026-12-03-fase-2-contenido-design.md` (decisiones de esta fase) y `docs/superpowers/plans/2026-12-03-fases-2-5-hoja-de-ruta.md` (sección "Fase 2").

**Valores de balance:** todos provisorios; los fija el simulador de la Fase 3. Una simulación con números comunes (estrategia codiciosa, 5 toques/s al principio) dio: Era 2 a los 3 min, Estelar a los 8 min, Era 4 a los 12 min y planeta en ~2,2 h. El test de recorrido completo (Task 6) solo exige que se pueda llegar, no los tiempos.

---

## Convenciones para todas las tareas

- Shell: Git Bash en Windows 11. Directorio del repo: `d:/jerof/Documents/Repos y proyectos/cosmogenesis` (tiene espacios: siempre entre comillas). Rama: `fase-2-contenido`.
- Tests junto al archivo: `foo.ts` + `foo.test.ts`.
- `src/engine/**` usa **solo imports relativos** y `break_eternity.js` (lo verifica `purity.test.ts`). Fuera del engine, alias `@/`.
- **JSON de i18n:** editar `src/i18n/es.json` y `en.json` con la herramienta Edit, **nunca con sed** (en la Fase 1 un sed duplicó una clave y ningún test lo detectó). Claves y placeholders idénticos en ambos idiomas. Nunca usar el placeholder `{{count}}`; usar `{{value}}`.
- **Zustand:** los selectores devuelven strings formateados, booleanos, números o referencias ya guardadas en el estado. Si un selector arma un array nuevo, va con `useShallow`. No se llaman hooks dentro de un selector. Ningún componente se suscribe a `s.game` entero (el estado cambia a 10 Hz).
- **Números en pantalla:** `useFormat()`; floor (por defecto) para saldos y tasas, `'ceil'` para costos.
- **Engine:** las acciones, `updateUnlocks` y `updateProgress` devuelven la misma referencia si no cambia nada. Los desbloqueos y los hitos solo se agregan.
- **break_eternity:** `pow` no es exacto (usar `snapDecimal` en costos); `new Decimal('abc')` da 0 sin error.
- **Formato:** antes de commitear, `npx prettier --write <archivos tocados>` (el repo tiene `.prettierrc`).
- **Commits:** uno por tarea, en inglés estilo conventional commits, con `git add` de **rutas explícitas** (nunca `git add -A`), terminado en:
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
- **Verificación global:** `npm test` (todo verde) y `npm run typecheck` (sin errores). El revisor verifica el commit con `git show --stat HEAD` y `git status`.

## Mapa de archivos

```
src/engine/
  afford.ts            (+ .test.ts)    ← Task 1  canAfford / spend con tolerancia
  actions.ts           (+ .test.ts)    ← Tasks 1, 4, 5  usa afford; buyProject
  content/ids.ts                       ← Tasks 2–5  ids nuevos
  content/types.ts                     ← Tasks 2, 4, 5  condiciones, efectos, ProjectDef, MilestoneDef
  content/eras.ts, resources.ts,
  content/generators.ts, upgrades.ts   ← Tasks 2–4  contenido de las eras 2–4
  content/projects.ts                  ← Task 4  rockyPlanet
  content/milestones.ts                ← Task 5  11 hitos
  content/by-era.ts    (+ .test.ts)    ← Task 9  agrupaciones derivadas por era
  content/index.ts, content.test.ts    ← Tasks 2–5, 9
  conditions.ts        (+ .test.ts)    ← Tasks 2, 4  gating por era, condiciones nuevas
  formulas.ts          (+ .test.ts)    ← Task 2  eraMultiplier
  state.ts                             ← Tasks 4, 5  projects, milestones
  progress.ts          (+ .test.ts)    ← Task 5  updateMilestones, updateProgress, progressEvents
  tick.ts, testing.ts                  ← Tasks 4, 5
  invariants.test.ts                   ← Tasks 2, 4, 5
  playthrough.test.ts                  ← Task 6  recorrido completo
  index.ts                             ← Tasks 4, 5, 9
src/store/
  ui-store.ts          (+ .test.ts)    ← Task 7  era elegida, velocidad de desarrollo
  game-store.ts        (+ .test.ts)    ← Task 7  avisos, buyProject
  use-game-loop.ts                     ← Task 7  velocidad de desarrollo
src/i18n/index.ts      (+ index.test.ts) ← Task 8  setLanguage
src/i18n/es.json, en.json, i18n.test.ts  ← Tasks 2–5, 8–11
src/app/_layout.tsx                    ← Tasks 8, 11  Stack raíz + NoticeHost
src/app/(tabs)/_layout.tsx             ← Tasks 8, 10  tabs + botón de ajustes
src/app/(tabs)/index.tsx, upgrades.tsx ← Task 8  (movidos desde src/app/)
src/app/(tabs)/journal.tsx             ← Task 10
src/app/settings.tsx                   ← Task 8  modal
src/components/chip-group.tsx          ← Task 8
src/components/settings-button.tsx     ← Task 8
src/components/era-selector.tsx        ← Task 9
src/components/resource-bar.tsx        ← Task 9  filtra por era
src/components/notice-host.tsx         ← Task 11
src/hooks/use-selected-era.ts          ← Task 9
src/screens/settings/index.tsx         ← Task 8
src/screens/universe/index.tsx, project-row.tsx ← Task 9
src/screens/upgrades/index.tsx         ← Task 9
src/screens/journal/index.tsx, journal-entry.tsx ← Task 10
```

**Orden:** las tareas son secuenciales. Casi todas tocan `content/ids.ts` o los JSON de i18n, así que no se paralelizan (CLAUDE.md: nunca dos agentes sobre los mismos archivos). Los textos del Diario ya están escritos en este plan (Task 5), por eso no hace falta un worktree aparte para traducciones.

---

### Task 1: Compra con tolerancia (pendiente de la revisión de Fase 1)

**Problema:** `formatNumber` muestra 99.99999999 como "100", pero `gte(100)` da false y el botón queda deshabilitado. Se arregla en el engine: se acepta un saldo con tolerancia relativa de 1e-9 y la resta se limita a ≥ 0.

**Archivos:**
- Crear: `src/engine/afford.ts`, `src/engine/afford.test.ts`
- Modificar: `src/engine/actions.ts`, `src/engine/actions.test.ts`

- [ ] **Step 1: Test que falla para `afford.ts`**

`src/engine/afford.test.ts`:

```ts
import { D } from './decimal';
import { AFFORD_TOLERANCE, canAfford, spend } from './afford';

describe('canAfford', () => {
  it('accepts a balance equal to or above the cost', () => {
    expect(canAfford(D(100), 100)).toBe(true);
    expect(canAfford(D(101), 100)).toBe(true);
  });

  it('accepts floating-point noise just below the cost', () => {
    expect(canAfford(D(100 - 1e-12), 100)).toBe(true);
    expect(canAfford(D('1e500').mul(1 - 1e-12), '1e500')).toBe(true);
  });

  it('rejects a balance clearly below the cost', () => {
    expect(canAfford(D(99.99), 100)).toBe(false);
    expect(canAfford(D(100).mul(1 - AFFORD_TOLERANCE * 10), 100)).toBe(false);
  });
});

describe('spend', () => {
  it('subtracts the cost', () => {
    expect(spend(D(150), 100).eq(50)).toBe(true);
  });

  it('never goes below zero', () => {
    expect(spend(D(100 - 1e-12), 100).eq(0)).toBe(true);
  });
});
```

- [ ] **Step 2: Correrlo y verificar que falla**

Run: `npx jest src/engine/afford.test.ts`
Esperado: FAIL, `Cannot find module './afford'`.

- [ ] **Step 3: Implementar `src/engine/afford.ts`**

```ts
import { D, type Decimal, type DecimalSource } from './decimal';

/**
 * Tolerancia relativa al comparar saldo y costo. Restar costos no enteros deja ruido de coma
 * flotante (99.99999999 en lugar de 100) que la UI muestra como "100": ese saldo tiene que alcanzar.
 */
export const AFFORD_TOLERANCE = 1e-9;

export function canAfford(balance: Decimal, cost: DecimalSource): boolean {
  return balance.gte(D(cost).mul(1 - AFFORD_TOLERANCE));
}

/** Resta el costo; si la tolerancia dejó el saldo apenas negativo, queda en 0. */
export function spend(balance: Decimal, cost: DecimalSource): Decimal {
  const rest = balance.sub(cost);
  return rest.lt(0) ? D(0) : rest;
}
```

- [ ] **Step 4: Correr el test y verificar que pasa**

Run: `npx jest src/engine/afford.test.ts`
Esperado: PASS.

- [ ] **Step 5: Tests que fallan en `actions.test.ts`**

Agregar al final de `src/engine/actions.test.ts`:

```ts
describe('buying with floating-point noise', () => {
  it('buys a generator when the balance is the cost minus 1e-12 and leaves zero', () => {
    const s = makeState({ resources: { energy: 10 - 1e-12 } });
    expect(canBuyGenerator(s, 'fluctuation')).toBe(true);
    const r = buyGenerator(s, 'fluctuation');
    expect(r.generators.fluctuation.eq(1)).toBe(true);
    expect(r.resources.energy.eq(0)).toBe(true);
    expect(isStateValid(r)).toBe(true);
  });

  it('buys an upgrade when the balance is the cost minus 1e-12 and leaves zero', () => {
    const s = makeState({ resources: { energy: 100 - 1e-12 }, generators: { fluctuation: 5 } });
    expect(canBuyUpgrade(s, 'strongerFluctuations')).toBe(true);
    const r = buyUpgrade(s, 'strongerFluctuations');
    expect(r.upgrades).toEqual(['strongerFluctuations']);
    expect(r.resources.energy.eq(0)).toBe(true);
  });
});
```

- [ ] **Step 6: Correrlos y verificar que fallan**

Run: `npx jest src/engine/actions.test.ts`
Esperado: FAIL en los dos tests nuevos (`canBuyGenerator` da false).

- [ ] **Step 7: Usar `canAfford`/`spend` en `src/engine/actions.ts`**

Agregar el import:

```ts
import { canAfford, spend } from './afford';
```

Reemplazar `canBuyGenerator`, `buyGenerator`, `canBuyUpgrade` y `buyUpgrade` por:

```ts
export function canBuyGenerator(state: GameState, id: GeneratorId): boolean {
  if (!state.unlocked.generators.includes(id)) return false;
  return canAfford(state.resources[GENERATORS[id].cost.resource], generatorCost(state, id));
}

export function buyGenerator(state: GameState, id: GeneratorId): GameState {
  if (!canBuyGenerator(state, id)) return state;
  const costResource = GENERATORS[id].cost.resource;
  return updateUnlocks({
    ...state,
    resources: withEntry(
      state.resources,
      costResource,
      spend(state.resources[costResource], generatorCost(state, id)),
    ),
    generators: withEntry(state.generators, id, state.generators[id].add(1)),
  });
}

export function canBuyUpgrade(state: GameState, id: UpgradeId): boolean {
  if (!state.unlocked.upgrades.includes(id)) return false;
  if (state.upgrades.includes(id)) return false;
  const { resource, amount } = UPGRADES[id].cost;
  return canAfford(state.resources[resource], amount);
}

export function buyUpgrade(state: GameState, id: UpgradeId): GameState {
  if (!canBuyUpgrade(state, id)) return state;
  const { resource, amount } = UPGRADES[id].cost;
  return updateUnlocks({
    ...state,
    resources: withEntry(state.resources, resource, spend(state.resources[resource], amount)),
    upgrades: [...state.upgrades, id],
  });
}
```

- [ ] **Step 8: Verificación global**

Run: `npm test && npm run typecheck`
Esperado: todo verde.

- [ ] **Step 9: Commit**

```bash
npx prettier --write src/engine/afford.ts src/engine/afford.test.ts src/engine/actions.ts src/engine/actions.test.ts
git add src/engine/afford.ts src/engine/afford.test.ts src/engine/actions.ts src/engine/actions.test.ts
git commit -m "fix(engine): accept balances within float noise of the cost when buying

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Gating por era + contenido de la Era 2 (Nucleosíntesis y recombinación)

El gating y la era 2 van juntos porque el gating no se puede testear sin una era bloqueada.

**Archivos:**
- Modificar: `src/engine/content/{ids,types,eras,resources,generators,upgrades}.ts`, `src/engine/content/content.test.ts`, `src/engine/conditions.ts`, `src/engine/conditions.test.ts`, `src/engine/formulas.ts`, `src/engine/formulas.test.ts`, `src/engine/invariants.test.ts`, `src/i18n/es.json`, `src/i18n/en.json`, `src/i18n/i18n.test.ts`

- [ ] **Step 1: Ids nuevos (sin definiciones todavía)**

`src/engine/content/ids.ts` queda:

```ts
export const ERA_IDS = ['quantum', 'nucleosynthesis'] as const;
export type EraId = (typeof ERA_IDS)[number];

export const RESOURCE_IDS = ['energy', 'quark', 'hadron', 'hydrogen', 'helium', 'atom'] as const;
export type ResourceId = (typeof RESOURCE_IDS)[number];

export const GENERATOR_IDS = [
  'fluctuation',
  'quarkField',
  'confinement',
  'protonCapture',
  'heliumSynthesis',
  'recombination',
] as const;
export type GeneratorId = (typeof GENERATOR_IDS)[number];

export const UPGRADE_IDS = [
  'strongerFluctuations',
  'vacuumResonance',
  'quarkCondensation',
  'gluonBinding',
  'deuteriumBottleneck',
  'neutronFreezeOut',
  'photonDecoupling',
  'cosmicCooling',
] as const;
export type UpgradeId = (typeof UPGRADE_IDS)[number];
```

- [ ] **Step 2: Tipos nuevos en `src/engine/content/types.ts`**

Reemplazar `Condition` y `UpgradeEffect` por:

```ts
export type Condition =
  | { type: 'always' }
  | { type: 'resourceAtLeast'; resource: ResourceId; amount: DecimalSource }
  | { type: 'generatorAtLeast'; generator: GeneratorId; count: DecimalSource }
  /** Lee `state.unlocked.eras` tal como está al evaluar la condición. */
  | { type: 'eraUnlocked'; era: EraId };
```

```ts
export type UpgradeEffect =
  | { type: 'generatorMultiplier'; generator: GeneratorId; factor: DecimalSource }
  /** Multiplica la producción de todos los generadores de la era. */
  | { type: 'eraMultiplier'; era: EraId; factor: DecimalSource }
  | { type: 'tapMultiplier'; factor: DecimalSource };
```

- [ ] **Step 3: Contenido de la Era 2**

`src/engine/content/eras.ts`:

```ts
import type { EraId } from './ids';
import type { EraDef } from './types';

export const ERAS: Readonly<Record<EraId, Readonly<EraDef>>> = {
  quantum: { id: 'quantum', order: 1, unlock: { type: 'always' } },
  nucleosynthesis: {
    id: 'nucleosynthesis',
    order: 2,
    unlock: { type: 'resourceAtLeast', resource: 'hadron', amount: 100 },
  },
};
```

`src/engine/content/resources.ts`: agregar al objeto, después de `hadron`:

```ts
  hydrogen: { id: 'hydrogen', era: 'nucleosynthesis' },
  helium: { id: 'helium', era: 'nucleosynthesis' },
  atom: { id: 'atom', era: 'nucleosynthesis' },
```

`src/engine/content/generators.ts`: agregar al objeto, después de `confinement`:

```ts
  protonCapture: {
    id: 'protonCapture',
    era: 'nucleosynthesis',
    cost: { resource: 'hadron', base: 20, growth: 1.15 },
    produces: { resource: 'hydrogen', perSecond: 1 },
    unlock: { type: 'always' },
  },
  heliumSynthesis: {
    id: 'heliumSynthesis',
    era: 'nucleosynthesis',
    cost: { resource: 'hydrogen', base: 50, growth: 1.17 },
    produces: { resource: 'helium', perSecond: 0.5 },
    unlock: { type: 'resourceAtLeast', resource: 'hydrogen', amount: 25 },
  },
  recombination: {
    id: 'recombination',
    era: 'nucleosynthesis',
    cost: { resource: 'helium', base: 25, growth: 1.2 },
    produces: { resource: 'atom', perSecond: 0.2 },
    unlock: { type: 'resourceAtLeast', resource: 'helium', amount: 10 },
  },
```

`src/engine/content/upgrades.ts`: agregar al objeto, después de `gluonBinding`:

```ts
  deuteriumBottleneck: {
    id: 'deuteriumBottleneck',
    era: 'nucleosynthesis',
    cost: { resource: 'hydrogen', amount: 200 },
    effect: { type: 'generatorMultiplier', generator: 'protonCapture', factor: 2 },
    unlock: { type: 'generatorAtLeast', generator: 'protonCapture', count: 5 },
  },
  neutronFreezeOut: {
    id: 'neutronFreezeOut',
    era: 'nucleosynthesis',
    cost: { resource: 'helium', amount: 100 },
    effect: { type: 'generatorMultiplier', generator: 'heliumSynthesis', factor: 2 },
    unlock: { type: 'generatorAtLeast', generator: 'heliumSynthesis', count: 5 },
  },
  photonDecoupling: {
    id: 'photonDecoupling',
    era: 'nucleosynthesis',
    cost: { resource: 'atom', amount: 50 },
    effect: { type: 'generatorMultiplier', generator: 'recombination', factor: 2 },
    unlock: { type: 'generatorAtLeast', generator: 'recombination', count: 5 },
  },
  cosmicCooling: {
    id: 'cosmicCooling',
    era: 'nucleosynthesis',
    cost: { resource: 'atom', amount: 250 },
    effect: { type: 'eraMultiplier', era: 'nucleosynthesis', factor: 2 },
    unlock: { type: 'resourceAtLeast', resource: 'atom', amount: 100 },
  },
```

- [ ] **Step 4: Tests que fallan (condiciones, gating, eraMultiplier, integridad)**

En `src/engine/conditions.test.ts`, dentro de `describe('isConditionMet', ...)`, agregar:

```ts
  it('eraUnlocked', () => {
    expect(isConditionMet(makeState(), { type: 'eraUnlocked', era: 'nucleosynthesis' })).toBe(
      false,
    );
    expect(
      isConditionMet(makeState({ resources: { hadron: 100 } }), {
        type: 'eraUnlocked',
        era: 'nucleosynthesis',
      }),
    ).toBe(true);
  });
```

Y al final del archivo:

```ts
describe('era gating', () => {
  it('unlocks the nucleosynthesis era at 100 hadrons', () => {
    expect(makeState({ resources: { hadron: 99 } }).unlocked.eras).toEqual(['quantum']);
    expect(makeState({ resources: { hadron: 100 } }).unlocked.eras).toEqual([
      'quantum',
      'nucleosynthesis',
    ]);
  });

  it('does not unlock a generator of a locked era even if its condition holds', () => {
    const s = makeState({ resources: { hydrogen: 1000 } });
    expect(s.unlocked.eras).not.toContain('nucleosynthesis');
    expect(s.unlocked.generators).not.toContain('protonCapture');
    expect(s.unlocked.generators).not.toContain('heliumSynthesis');
  });

  it('unlocks the era and its generators in the same pass', () => {
    const s = makeState({ resources: { hadron: 100, hydrogen: 1000 } });
    expect(s.unlocked.generators).toEqual(
      expect.arrayContaining(['protonCapture', 'heliumSynthesis']),
    );
  });

  it('gates upgrades too', () => {
    expect(makeState({ generators: { protonCapture: 5 } }).unlocked.upgrades).not.toContain(
      'deuteriumBottleneck',
    );
    expect(
      makeState({ resources: { hadron: 100 }, generators: { protonCapture: 5 } }).unlocked
        .upgrades,
    ).toContain('deuteriumBottleneck');
  });
});
```

En `src/engine/formulas.test.ts`, dentro de `describe('generatorMultiplier', ...)`, agregar:

```ts
  it('applies era multipliers to every generator of that era only', () => {
    const s = makeState({ upgrades: ['cosmicCooling'] });
    expect(generatorMultiplier(s, 'protonCapture').toNumber()).toBe(2);
    expect(generatorMultiplier(s, 'recombination').toNumber()).toBe(2);
    expect(generatorMultiplier(s, 'fluctuation').toNumber()).toBe(1);
  });

  it('stacks generator and era multipliers', () => {
    const s = makeState({ upgrades: ['deuteriumBottleneck', 'cosmicCooling'] });
    expect(generatorMultiplier(s, 'protonCapture').toNumber()).toBe(4);
  });
```

En `src/engine/content/content.test.ts`, dentro del `describe`, agregar:

```ts
  it('every cost is payable: its resource is produced by some generator', () => {
    const produced = new Set(GENERATOR_IDS.map((id) => GENERATORS[id].produces.resource));
    for (const id of GENERATOR_IDS) expect(produced.has(GENERATORS[id].cost.resource)).toBe(true);
    for (const id of UPGRADE_IDS) expect(produced.has(UPGRADES[id].cost.resource)).toBe(true);
  });
```

- [ ] **Step 5: Correrlos y verificar que fallan**

Run: `npx jest src/engine`
Esperado: FAIL en `era gating` (los generadores de la era 2 se desbloquean sin la era), en `eraUnlocked` (el `switch` no lo maneja) y en `applies era multipliers`.

- [ ] **Step 6: Implementar en `src/engine/conditions.ts`**

En `isConditionMet`, agregar el caso:

```ts
    case 'eraUnlocked':
      return state.unlocked.eras.includes(condition.era);
```

Agregar `type EraId` al import de `./content` y reemplazar `updateUnlocks` por:

```ts
/**
 * Agrega los ids cuyas condiciones se cumplen. Misma referencia si no cambia nada.
 * Las eras se calculan primero: un generador o mejora solo se desbloquea si su era ya está
 * desbloqueada (en esta misma pasada o antes) y además se cumple su `unlock`.
 */
export function updateUnlocks(state: GameState): GameState {
  const { unlocked } = state;
  const eras = addMet(unlocked.eras, ERA_IDS, (id) => isConditionMet(state, ERAS[id].unlock));
  const eraOpen = (era: EraId) => eras.includes(era);
  const generators = addMet(
    unlocked.generators,
    GENERATOR_IDS,
    (id) => eraOpen(GENERATORS[id].era) && isConditionMet(state, GENERATORS[id].unlock),
  );
  const upgrades = addMet(
    unlocked.upgrades,
    UPGRADE_IDS,
    (id) => eraOpen(UPGRADES[id].era) && isConditionMet(state, UPGRADES[id].unlock),
  );
  if (
    eras === unlocked.eras &&
    generators === unlocked.generators &&
    upgrades === unlocked.upgrades
  ) {
    return state;
  }
  return { ...state, unlocked: { eras, generators, upgrades } };
}
```

- [ ] **Step 7: Implementar `eraMultiplier` en `src/engine/formulas.ts`**

Reemplazar `generatorMultiplier` por:

```ts
export function generatorMultiplier(state: GameState, id: GeneratorId): Decimal {
  const era = GENERATORS[id].era;
  return state.upgrades.reduce((acc, upgradeId) => {
    const effect = UPGRADES[upgradeId].effect;
    if (effect.type === 'generatorMultiplier' && effect.generator === id) {
      return acc.mul(effect.factor);
    }
    if (effect.type === 'eraMultiplier' && effect.era === era) return acc.mul(effect.factor);
    return acc;
  }, D(1));
}
```

- [ ] **Step 8: Ajustar `src/engine/invariants.test.ts` al contenido que crece**

Con más ids, una partida aleatoria de 3000 pasos ya no alcanza para comprar todo. Las eras nuevas las cubren el test de números grandes y el recorrido completo (Task 6).

Agregar `GENERATORS`, `RESOURCE_IDS`, `UPGRADES` y `type ResourceId` al import de `./index`, sumar `import type { DecimalSource } from './decimal';` y reemplazar el `describe('engine invariants', ...)` por:

```ts
describe('engine invariants', () => {
  it.each([1, 2, 3, 42, 1337])('random play with seed %i keeps the state valid', (seed) => {
    const state = run(createInitialState(), seed, 3000, 5);
    const quantumGenerators = GENERATOR_IDS.filter((id) => GENERATORS[id].era === 'quantum');
    for (const id of quantumGenerators) expect(state.generators[id].gt(0)).toBe(true);
    expect(state.upgrades.some((id) => UPGRADES[id].era === 'quantum')).toBe(true);
  });

  it.each([1, 2, 3])('large numbers with seed %i keep the state valid', (seed) => {
    const start = makeState({
      resources: Object.fromEntries(RESOURCE_IDS.map((id) => [id, '1e300'])) as Partial<
        Record<ResourceId, DecimalSource>
      >,
      generators: Object.fromEntries(GENERATOR_IDS.map((id) => [id, 1000])) as Partial<
        Record<GeneratorId, DecimalSource>
      >,
    });
    run(start, seed, 500, 1e9);
  });
});
```

(Agregar también `type GeneratorId` al import de `./index`.)

- [ ] **Step 9: Correr los tests del engine**

Run: `npx jest src/engine`
Esperado: PASS.

- [ ] **Step 10: Traducciones de la Era 2 y cobertura de eras**

En `src/i18n/i18n.test.ts`, cambiar el import a `import { ERA_IDS, GENERATOR_IDS, RESOURCE_IDS, UPGRADE_IDS } from '../engine';` y `contentKeys` a:

```ts
const contentKeys = [
  ...ERA_IDS.map((id) => `era.${id}.name`),
  ...RESOURCE_IDS.map((id) => `resource.${id}`),
  ...GENERATOR_IDS.flatMap((id) => [`generator.${id}.name`, `generator.${id}.description`]),
  ...UPGRADE_IDS.flatMap((id) => [`upgrade.${id}.name`, `upgrade.${id}.description`]),
];
```

Run: `npx jest src/i18n` → FAIL (faltan las claves nuevas).

Editar con la herramienta Edit `src/i18n/es.json`:
- Agregar, antes de `"resource"`, el bloque:

```json
  "era": {
    "quantum": { "name": "Era cuántica" },
    "nucleosynthesis": { "name": "Nucleosíntesis y recombinación" }
  },
```

- En `"resource"`, después de `"hadron"`:

```json
    "hydrogen": "Hidrógeno",
    "helium": "Helio",
    "atom": "Átomos"
```

- En `"generator"`, después de `"confinement"`:

```json
    "protonCapture": {
      "name": "Captura de protones",
      "description": "Los protones libres son núcleos de hidrógeno: el ingrediente más abundante del cosmos."
    },
    "heliumSynthesis": {
      "name": "Síntesis de helio",
      "description": "Protones y neutrones se fusionan en núcleos de helio-4 en apenas unos minutos."
    },
    "recombination": {
      "name": "Recombinación",
      "description": "El universo se enfría y los núcleos atrapan electrones: nacen los primeros átomos."
    }
```

- En `"upgrade"`, después de `"gluonBinding"`:

```json
    "deuteriumBottleneck": {
      "name": "Cuello de botella del deuterio",
      "description": "La captura de protones produce el doble."
    },
    "neutronFreezeOut": {
      "name": "Congelamiento de neutrones",
      "description": "La síntesis de helio produce el doble."
    },
    "photonDecoupling": {
      "name": "Desacople de fotones",
      "description": "La recombinación produce el doble."
    },
    "cosmicCooling": {
      "name": "Enfriamiento cósmico",
      "description": "Todos los generadores de esta era producen el doble."
    }
```

Y `src/i18n/en.json`, en las mismas posiciones:

```json
  "era": {
    "quantum": { "name": "Quantum Era" },
    "nucleosynthesis": { "name": "Nucleosynthesis and Recombination" }
  },
```

```json
    "hydrogen": "Hydrogen",
    "helium": "Helium",
    "atom": "Atoms"
```

```json
    "protonCapture": {
      "name": "Proton capture",
      "description": "Free protons are hydrogen nuclei: the most abundant ingredient in the cosmos."
    },
    "heliumSynthesis": {
      "name": "Helium synthesis",
      "description": "Protons and neutrons fuse into helium-4 nuclei in just a few minutes."
    },
    "recombination": {
      "name": "Recombination",
      "description": "The universe cools and nuclei capture electrons: the first atoms are born."
    }
```

```json
    "deuteriumBottleneck": {
      "name": "Deuterium bottleneck",
      "description": "Proton capture produces twice as much."
    },
    "neutronFreezeOut": {
      "name": "Neutron freeze-out",
      "description": "Helium synthesis produces twice as much."
    },
    "photonDecoupling": {
      "name": "Photon decoupling",
      "description": "Recombination produces twice as much."
    },
    "cosmicCooling": {
      "name": "Cosmic cooling",
      "description": "All generators of this era produce twice as much."
    }
```

(Cuidar las comas: el último elemento de cada objeto JSON va sin coma.)

- [ ] **Step 11: Verificación global**

Run: `npm test && npm run typecheck`
Esperado: todo verde.

- [ ] **Step 12: Commit**

```bash
npx prettier --write src/engine src/i18n
git add src/engine/content/ids.ts src/engine/content/types.ts src/engine/content/eras.ts src/engine/content/resources.ts src/engine/content/generators.ts src/engine/content/upgrades.ts src/engine/content/content.test.ts src/engine/conditions.ts src/engine/conditions.test.ts src/engine/formulas.ts src/engine/formulas.test.ts src/engine/invariants.test.ts src/i18n/es.json src/i18n/en.json src/i18n/i18n.test.ts
git commit -m "feat(engine): add era gating and the nucleosynthesis era

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

(Si prettier cambió otros archivos además de estos, no agregarlos: revisar con `git status` y restaurarlos con `git checkout -- <archivo>`.)

---

### Task 3: Contenido de la Era estelar

**Archivos:**
- Modificar: `src/engine/content/{ids,eras,resources,generators,upgrades}.ts`, `src/engine/conditions.test.ts`, `src/engine/formulas.test.ts`, `src/i18n/es.json`, `src/i18n/en.json`

- [ ] **Step 1: Tests que fallan**

Al final de `describe('era gating', ...)` en `src/engine/conditions.test.ts`:

```ts
  it('unlocks the stellar era at 1000 atoms, with gas clouds available', () => {
    const before = makeState({ resources: { hadron: 100, atom: 999 } });
    expect(before.unlocked.eras).not.toContain('stellar');
    const s = makeState({ resources: { hadron: 100, atom: 1000 } });
    expect(s.unlocked.eras).toEqual(['quantum', 'nucleosynthesis', 'stellar']);
    expect(s.unlocked.generators).toContain('gasCloud');
    expect(s.unlocked.generators).not.toContain('supernova');
  });

  it('unlocks supernovae at 10 stars inside the stellar era', () => {
    const s = makeState({ resources: { atom: 1000, star: 10 } });
    expect(s.unlocked.generators).toEqual(
      expect.arrayContaining(['stellarCollapse', 'tripleAlpha', 'supernova']),
    );
  });
```

Al final de `describe('generatorMultiplier', ...)` en `src/engine/formulas.test.ts`:

```ts
  it('metallicity doubles every stellar generator', () => {
    const s = makeState({ upgrades: ['metallicity', 'hoyleResonance'] });
    expect(generatorMultiplier(s, 'gasCloud').toNumber()).toBe(2);
    expect(generatorMultiplier(s, 'tripleAlpha').toNumber()).toBe(6);
    expect(generatorMultiplier(s, 'recombination').toNumber()).toBe(1);
  });
```

Run: `npx jest src/engine` → FAIL (de tipos y de ejecución: los ids no existen).

- [ ] **Step 2: Ids**

En `src/engine/content/ids.ts`:

```ts
export const ERA_IDS = ['quantum', 'nucleosynthesis', 'stellar'] as const;
```

```ts
export const RESOURCE_IDS = [
  'energy',
  'quark',
  'hadron',
  'hydrogen',
  'helium',
  'atom',
  'gas',
  'star',
  'carbon',
  'oxygen',
  'heavyElement',
] as const;
```

Agregar al final de `GENERATOR_IDS`: `'gasCloud', 'stellarCollapse', 'tripleAlpha', 'oxygenFusion', 'supernova'`.
Agregar al final de `UPGRADE_IDS`: `'jeansInstability', 'protostellarAccretion', 'hoyleResonance', 'heliumShellBurning', 'metallicity'`.

- [ ] **Step 3: Contenido**

`src/engine/content/eras.ts`, agregar:

```ts
  stellar: {
    id: 'stellar',
    order: 3,
    unlock: { type: 'resourceAtLeast', resource: 'atom', amount: 1000 },
  },
```

`src/engine/content/resources.ts`, agregar:

```ts
  gas: { id: 'gas', era: 'stellar' },
  star: { id: 'star', era: 'stellar' },
  carbon: { id: 'carbon', era: 'stellar' },
  oxygen: { id: 'oxygen', era: 'stellar' },
  heavyElement: { id: 'heavyElement', era: 'stellar' },
```

`src/engine/content/generators.ts`, agregar:

```ts
  gasCloud: {
    id: 'gasCloud',
    era: 'stellar',
    cost: { resource: 'atom', base: 100, growth: 1.15 },
    produces: { resource: 'gas', perSecond: 1 },
    unlock: { type: 'always' },
  },
  stellarCollapse: {
    id: 'stellarCollapse',
    era: 'stellar',
    cost: { resource: 'gas', base: 100, growth: 1.18 },
    produces: { resource: 'star', perSecond: 0.1 },
    unlock: { type: 'resourceAtLeast', resource: 'gas', amount: 50 },
  },
  tripleAlpha: {
    id: 'tripleAlpha',
    era: 'stellar',
    cost: { resource: 'star', base: 5, growth: 1.2 },
    produces: { resource: 'carbon', perSecond: 0.5 },
    unlock: { type: 'resourceAtLeast', resource: 'star', amount: 2 },
  },
  oxygenFusion: {
    id: 'oxygenFusion',
    era: 'stellar',
    cost: { resource: 'carbon', base: 25, growth: 1.2 },
    produces: { resource: 'oxygen', perSecond: 0.3 },
    unlock: { type: 'resourceAtLeast', resource: 'carbon', amount: 10 },
  },
  supernova: {
    id: 'supernova',
    era: 'stellar',
    cost: { resource: 'star', base: 20, growth: 1.25 },
    produces: { resource: 'heavyElement', perSecond: 0.05 },
    unlock: { type: 'resourceAtLeast', resource: 'star', amount: 10 },
  },
```

`src/engine/content/upgrades.ts`, agregar:

```ts
  jeansInstability: {
    id: 'jeansInstability',
    era: 'stellar',
    cost: { resource: 'gas', amount: 500 },
    effect: { type: 'generatorMultiplier', generator: 'gasCloud', factor: 2 },
    unlock: { type: 'generatorAtLeast', generator: 'gasCloud', count: 5 },
  },
  protostellarAccretion: {
    id: 'protostellarAccretion',
    era: 'stellar',
    cost: { resource: 'star', amount: 25 },
    effect: { type: 'generatorMultiplier', generator: 'stellarCollapse', factor: 2 },
    unlock: { type: 'generatorAtLeast', generator: 'stellarCollapse', count: 5 },
  },
  hoyleResonance: {
    id: 'hoyleResonance',
    era: 'stellar',
    cost: { resource: 'carbon', amount: 200 },
    effect: { type: 'generatorMultiplier', generator: 'tripleAlpha', factor: 3 },
    unlock: { type: 'generatorAtLeast', generator: 'tripleAlpha', count: 5 },
  },
  heliumShellBurning: {
    id: 'heliumShellBurning',
    era: 'stellar',
    cost: { resource: 'oxygen', amount: 100 },
    effect: { type: 'generatorMultiplier', generator: 'oxygenFusion', factor: 2 },
    unlock: { type: 'generatorAtLeast', generator: 'oxygenFusion', count: 5 },
  },
  metallicity: {
    id: 'metallicity',
    era: 'stellar',
    cost: { resource: 'oxygen', amount: 300 },
    effect: { type: 'eraMultiplier', era: 'stellar', factor: 2 },
    unlock: { type: 'resourceAtLeast', resource: 'oxygen', amount: 150 },
  },
```

- [ ] **Step 4: Correr los tests del engine**

Run: `npx jest src/engine`
Esperado: PASS.

- [ ] **Step 5: Traducciones**

Run: `npx jest src/i18n` → FAIL (faltan claves).

`src/i18n/es.json` (con Edit):
- En `"era"`: `"stellar": { "name": "Era estelar" }`
- En `"resource"`: `"gas": "Gas"`, `"star": "Estrellas"`, `"carbon": "Carbono"`, `"oxygen": "Oxígeno"`, `"heavyElement": "Elementos pesados"`
- En `"generator"`:

```json
    "gasCloud": {
      "name": "Nube de gas",
      "description": "La gravedad junta los átomos en nubes frías de hidrógeno y helio."
    },
    "stellarCollapse": {
      "name": "Formación estelar",
      "description": "Una nube colapsa bajo su propio peso hasta encender la fusión nuclear en su núcleo."
    },
    "tripleAlpha": {
      "name": "Proceso triple alfa",
      "description": "Tres núcleos de helio se fusionan en uno de carbono en el corazón de las estrellas."
    },
    "oxygenFusion": {
      "name": "Captura alfa",
      "description": "Un núcleo de carbono captura uno de helio y se convierte en oxígeno."
    },
    "supernova": {
      "name": "Supernova",
      "description": "Una estrella masiva explota y siembra el espacio de elementos pesados."
    }
```

- En `"upgrade"`:

```json
    "jeansInstability": {
      "name": "Inestabilidad de Jeans",
      "description": "Las nubes de gas producen el doble."
    },
    "protostellarAccretion": {
      "name": "Acreción protoestelar",
      "description": "La formación estelar produce el doble."
    },
    "hoyleResonance": {
      "name": "Resonancia de Hoyle",
      "description": "El proceso triple alfa produce el triple."
    },
    "heliumShellBurning": {
      "name": "Combustión de helio en capa",
      "description": "La captura alfa produce el doble."
    },
    "metallicity": {
      "name": "Metalicidad",
      "description": "Todos los generadores de esta era producen el doble."
    }
```

`src/i18n/en.json`:
- `"stellar": { "name": "Stellar Era" }`
- `"gas": "Gas"`, `"star": "Stars"`, `"carbon": "Carbon"`, `"oxygen": "Oxygen"`, `"heavyElement": "Heavy elements"`

```json
    "gasCloud": {
      "name": "Gas cloud",
      "description": "Gravity gathers atoms into cold clouds of hydrogen and helium."
    },
    "stellarCollapse": {
      "name": "Star formation",
      "description": "A cloud collapses under its own weight until nuclear fusion ignites in its core."
    },
    "tripleAlpha": {
      "name": "Triple-alpha process",
      "description": "Three helium nuclei fuse into a carbon nucleus in the hearts of stars."
    },
    "oxygenFusion": {
      "name": "Alpha capture",
      "description": "A carbon nucleus captures a helium nucleus and becomes oxygen."
    },
    "supernova": {
      "name": "Supernova",
      "description": "A massive star explodes and seeds space with heavy elements."
    }
```

```json
    "jeansInstability": {
      "name": "Jeans instability",
      "description": "Gas clouds produce twice as much."
    },
    "protostellarAccretion": {
      "name": "Protostellar accretion",
      "description": "Star formation produces twice as much."
    },
    "hoyleResonance": {
      "name": "Hoyle resonance",
      "description": "The triple-alpha process produces three times as much."
    },
    "heliumShellBurning": {
      "name": "Helium shell burning",
      "description": "Alpha capture produces twice as much."
    },
    "metallicity": {
      "name": "Metallicity",
      "description": "All generators of this era produce twice as much."
    }
```

- [ ] **Step 6: Verificación global**

Run: `npm test && npm run typecheck`
Esperado: todo verde.

- [ ] **Step 7: Commit**

```bash
npx prettier --write src/engine src/i18n
git add src/engine/content/ids.ts src/engine/content/eras.ts src/engine/content/resources.ts src/engine/content/generators.ts src/engine/content/upgrades.ts src/engine/conditions.test.ts src/engine/formulas.test.ts src/i18n/es.json src/i18n/en.json
git commit -m "feat(engine): add the stellar era content

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Era 4 y proyectos (Planeta rocoso)

**Archivos:**
- Crear: `src/engine/content/projects.ts`
- Modificar: `src/engine/content/{ids,types,eras,upgrades,index}.ts`, `src/engine/content/content.test.ts`, `src/engine/state.ts`, `src/engine/conditions.ts`, `src/engine/conditions.test.ts`, `src/engine/actions.ts`, `src/engine/actions.test.ts`, `src/engine/testing.ts`, `src/engine/invariants.test.ts`, `src/engine/index.ts`, `src/i18n/es.json`, `src/i18n/en.json`, `src/i18n/i18n.test.ts`

- [ ] **Step 1: Ids, tipos y contenido**

`src/engine/content/ids.ts`:

```ts
export const ERA_IDS = ['quantum', 'nucleosynthesis', 'stellar', 'planet'] as const;
```

Agregar al final de `UPGRADE_IDS`: `'rProcess', 'kilonova'`. Y al final del archivo:

```ts
export const PROJECT_IDS = ['rockyPlanet'] as const;
export type ProjectId = (typeof PROJECT_IDS)[number];
```

`src/engine/content/types.ts`: agregar `ProjectId` al import de `./ids`, sumar a `Condition`:

```ts
  | { type: 'projectOwned'; project: ProjectId }
```

y al final:

```ts
/** Compra única de costo fijo (sin crecimiento). */
export interface ProjectDef {
  id: ProjectId;
  era: EraId;
  cost: { resource: ResourceId; amount: DecimalSource };
  unlock: Condition;
}
```

`src/engine/content/eras.ts`, agregar:

```ts
  planet: {
    id: 'planet',
    order: 4,
    unlock: { type: 'resourceAtLeast', resource: 'heavyElement', amount: 1 },
  },
```

`src/engine/content/upgrades.ts`, agregar:

```ts
  rProcess: {
    id: 'rProcess',
    era: 'planet',
    cost: { resource: 'heavyElement', amount: 10 },
    effect: { type: 'generatorMultiplier', generator: 'supernova', factor: 2 },
    unlock: { type: 'always' },
  },
  kilonova: {
    id: 'kilonova',
    era: 'planet',
    cost: { resource: 'heavyElement', amount: 100 },
    effect: { type: 'generatorMultiplier', generator: 'supernova', factor: 3 },
    unlock: { type: 'resourceAtLeast', resource: 'heavyElement', amount: 50 },
  },
```

Crear `src/engine/content/projects.ts`:

```ts
import type { ProjectId } from './ids';
import type { ProjectDef } from './types';

export const PROJECTS: Readonly<Record<ProjectId, Readonly<ProjectDef>>> = {
  /** Fin del MVP. Pensado para alcanzarse tras varios Big Crunches (se ajusta en Fase 3). */
  rockyPlanet: {
    id: 'rockyPlanet',
    era: 'planet',
    cost: { resource: 'heavyElement', amount: 1e5 },
    unlock: { type: 'always' },
  },
};
```

`src/engine/content/index.ts`, agregar: `export { PROJECTS } from './projects';`

- [ ] **Step 2: Estado y helper de tests**

`src/engine/state.ts`: agregar `type ProjectId` al import de `./content` y en `GameState`, después de `upgrades`:

```ts
  /** Proyectos completados (de una sola compra). */
  projects: readonly ProjectId[];
```

En `unlocked`, agregar `projects: readonly ProjectId[];`. En `createInitialState`, agregar `projects: []` y `projects: []` dentro de `unlocked`.

`src/engine/testing.ts`: agregar `ProjectId` al import de tipos, `projects?: ProjectId[];` a `StateOverrides` y `projects: [...(overrides.projects ?? [])],` al objeto que se pasa a `updateUnlocks`.

- [ ] **Step 3: Tests que fallan**

`src/engine/conditions.test.ts`: dentro de `describe('isConditionMet', ...)`:

```ts
  it('projectOwned', () => {
    expect(isConditionMet(makeState(), { type: 'projectOwned', project: 'rockyPlanet' })).toBe(
      false,
    );
    expect(
      isConditionMet(makeState({ projects: ['rockyPlanet'] }), {
        type: 'projectOwned',
        project: 'rockyPlanet',
      }),
    ).toBe(true);
  });
```

y dentro de `describe('era gating', ...)`:

```ts
  it('unlocks the planet era and its project with the first heavy element', () => {
    expect(makeState({ resources: { heavyElement: 0.5 } }).unlocked.projects).toEqual([]);
    const s = makeState({ resources: { heavyElement: 1 } });
    expect(s.unlocked.eras).toContain('planet');
    expect(s.unlocked.projects).toEqual(['rockyPlanet']);
    expect(s.unlocked.upgrades).toContain('rProcess');
  });
```

Y en `describe('createInitialState', ...)`, dentro del primer test, agregar: `expect(s.projects).toEqual([]);`

`src/engine/actions.test.ts`: agregar `buyProject, canBuyProject` al import de `./actions` y al final:

```ts
describe('buyProject', () => {
  it('spends the cost and records the project', () => {
    const s = makeState({ resources: { heavyElement: 1e5 } });
    expect(canBuyProject(s, 'rockyPlanet')).toBe(true);
    const r = buyProject(s, 'rockyPlanet');
    expect(r.projects).toEqual(['rockyPlanet']);
    expect(r.resources.heavyElement.eq(0)).toBe(true);
  });

  it('can only be bought once', () => {
    const once = buyProject(makeState({ resources: { heavyElement: 3e5 } }), 'rockyPlanet');
    expect(canBuyProject(once, 'rockyPlanet')).toBe(false);
    expect(buyProject(once, 'rockyPlanet')).toBe(once);
  });

  it('returns the same state when unaffordable', () => {
    const s = makeState({ resources: { heavyElement: 5e4 } });
    expect(canBuyProject(s, 'rockyPlanet')).toBe(false);
    expect(buyProject(s, 'rockyPlanet')).toBe(s);
  });

  it('returns the same state when the project is not unlocked yet', () => {
    const base = createInitialState();
    const rich = { ...base, resources: { ...base.resources, heavyElement: D(1e6) } };
    expect(rich.unlocked.projects).toEqual([]);
    expect(buyProject(rich, 'rockyPlanet')).toBe(rich);
  });

  it('tolerates floating-point noise', () => {
    const s = makeState({ resources: { heavyElement: 1e5 * (1 - 1e-12) } });
    expect(buyProject(s, 'rockyPlanet').projects).toEqual(['rockyPlanet']);
  });
});
```

`src/engine/content/content.test.ts`: agregar `PROJECTS, PROJECT_IDS` al import y en el `describe`:

```ts
  it('projects are keyed by id, cost something and are payable', () => {
    const produced = new Set(GENERATOR_IDS.map((id) => GENERATORS[id].produces.resource));
    for (const id of PROJECT_IDS) {
      expect(PROJECTS[id].id).toBe(id);
      expect(D(PROJECTS[id].cost.amount).gt(0)).toBe(true);
      expect(produced.has(PROJECTS[id].cost.resource)).toBe(true);
    }
  });
```

Run: `npx jest src/engine` → FAIL.

- [ ] **Step 4: Implementar en `src/engine/conditions.ts`**

Agregar `PROJECTS`, `PROJECT_IDS` al import de `./content`. En `isConditionMet`:

```ts
    case 'projectOwned':
      return state.projects.includes(condition.project);
```

En `updateUnlocks`, después de `upgrades`:

```ts
  const projects = addMet(
    unlocked.projects,
    PROJECT_IDS,
    (id) => eraOpen(PROJECTS[id].era) && isConditionMet(state, PROJECTS[id].unlock),
  );
```

Agregar `projects === unlocked.projects &&` a la condición de "sin cambios" y devolver `{ ...state, unlocked: { eras, generators, upgrades, projects } }`.

- [ ] **Step 5: Implementar en `src/engine/actions.ts`**

Agregar `PROJECTS` y `type ProjectId` al import de `./content` y al final:

```ts
export function canBuyProject(state: GameState, id: ProjectId): boolean {
  if (!state.unlocked.projects.includes(id)) return false;
  if (state.projects.includes(id)) return false;
  const { resource, amount } = PROJECTS[id].cost;
  return canAfford(state.resources[resource], amount);
}

export function buyProject(state: GameState, id: ProjectId): GameState {
  if (!canBuyProject(state, id)) return state;
  const { resource, amount } = PROJECTS[id].cost;
  return updateUnlocks({
    ...state,
    resources: withEntry(state.resources, resource, spend(state.resources[resource], amount)),
    projects: [...state.projects, id],
  });
}
```

`src/engine/index.ts`: cambiar la línea de acciones por:

```ts
export {
  buyGenerator,
  buyProject,
  buyUpgrade,
  canBuyGenerator,
  canBuyProject,
  canBuyUpgrade,
  tap,
} from './actions';
```

- [ ] **Step 6: Invariantes con proyectos**

En `src/engine/invariants.test.ts`: agregar `PROJECT_IDS` y `buyProject` al import de `./index`. En `randomStep`, reemplazar el bloque de `roll < 0.7` por:

```ts
  if (roll < 0.65) {
    const id = UPGRADE_IDS[Math.floor(random() * UPGRADE_IDS.length)];
    return { state: buyUpgrade(state, id), discarded: false };
  }
  if (roll < 0.7) {
    const id = PROJECT_IDS[Math.floor(random() * PROJECT_IDS.length)];
    return { state: buyProject(state, id), discarded: false };
  }
```

En `check`, cambiar el array de claves a `['eras', 'generators', 'upgrades', 'projects'] as const` y agregar al final:

```ts
  if (new Set(next.projects).size !== next.projects.length) {
    throw new Error(`duplicate projects at ${where}`);
  }
  if (!next.projects.every((p) => next.unlocked.projects.includes(p))) {
    throw new Error(`owned project not unlocked at ${where}`);
  }
```

- [ ] **Step 7: Correr los tests del engine**

Run: `npx jest src/engine`
Esperado: PASS.

- [ ] **Step 8: Traducciones y cobertura de proyectos**

`src/i18n/i18n.test.ts`: agregar `PROJECT_IDS` al import y a `contentKeys`:

```ts
  ...PROJECT_IDS.flatMap((id) => [`project.${id}.name`, `project.${id}.description`]),
```

`src/i18n/es.json`:
- En `"era"`: `"planet": { "name": "Primer planeta rocoso" }`
- En `"upgrade"`:

```json
    "rProcess": {
      "name": "Proceso r",
      "description": "Las supernovas producen el doble."
    },
    "kilonova": {
      "name": "Kilonova",
      "description": "Los choques de estrellas de neutrones suman elementos pesados: las supernovas rinden el triple."
    }
```

- Bloque nuevo, después de `"upgrade"`:

```json
  "project": {
    "rockyPlanet": {
      "name": "Planeta rocoso",
      "description": "Reuní elementos pesados en un disco de polvo y formá el primer mundo rocoso."
    }
  },
```

`src/i18n/en.json`:
- `"planet": { "name": "First Rocky Planet" }`

```json
    "rProcess": {
      "name": "r-process",
      "description": "Supernovae produce twice as much."
    },
    "kilonova": {
      "name": "Kilonova",
      "description": "Neutron-star mergers add heavy elements: supernovae yield three times as much."
    }
```

```json
  "project": {
    "rockyPlanet": {
      "name": "Rocky planet",
      "description": "Gather heavy elements into a dust disk and form the first rocky world."
    }
  },
```

- [ ] **Step 9: Verificación global**

Run: `npm test && npm run typecheck`
Esperado: todo verde.

- [ ] **Step 10: Commit**

```bash
npx prettier --write src/engine src/i18n
git add src/engine/content/ids.ts src/engine/content/types.ts src/engine/content/eras.ts src/engine/content/upgrades.ts src/engine/content/projects.ts src/engine/content/index.ts src/engine/content/content.test.ts src/engine/state.ts src/engine/conditions.ts src/engine/conditions.test.ts src/engine/actions.ts src/engine/actions.test.ts src/engine/testing.ts src/engine/invariants.test.ts src/engine/index.ts src/i18n/es.json src/i18n/en.json src/i18n/i18n.test.ts
git commit -m "feat(engine): add the planet era and one-time projects

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Hitos y textos del Diario cósmico

**Archivos:**
- Crear: `src/engine/content/milestones.ts`, `src/engine/progress.ts`, `src/engine/progress.test.ts`
- Modificar: `src/engine/content/{ids,types,index}.ts`, `src/engine/content/content.test.ts`, `src/engine/state.ts`, `src/engine/tick.ts`, `src/engine/actions.ts`, `src/engine/testing.ts`, `src/engine/invariants.test.ts`, `src/engine/index.ts`, `src/i18n/es.json`, `src/i18n/en.json`, `src/i18n/i18n.test.ts`

- [ ] **Step 1: Ids, tipos y contenido de hitos**

`src/engine/content/ids.ts`, al final:

```ts
export const MILESTONE_IDS = [
  'quantumVacuum',
  'firstQuark',
  'firstHadron',
  'firstThreeMinutes',
  'firstHelium',
  'lastScattering',
  'darkAges',
  'firstLight',
  'hoyleState',
  'stardust',
  'firstWorld',
] as const;
export type MilestoneId = (typeof MILESTONE_IDS)[number];
```

`src/engine/content/types.ts`: agregar `MilestoneId` al import y al final:

```ts
/** Momentos especiales que la UI muestra con un modal en lugar de un aviso simple. */
export type MilestoneEvent = 'recombination' | 'mvpComplete';

/** Se registra una sola vez, al cumplirse la condición, y desbloquea su entrada del Diario. */
export interface MilestoneDef {
  id: MilestoneId;
  era: EraId;
  condition: Condition;
  event?: MilestoneEvent;
}
```

Crear `src/engine/content/milestones.ts`:

```ts
import type { MilestoneId } from './ids';
import type { MilestoneDef } from './types';

export const MILESTONES: Readonly<Record<MilestoneId, Readonly<MilestoneDef>>> = {
  quantumVacuum: {
    id: 'quantumVacuum',
    era: 'quantum',
    condition: { type: 'generatorAtLeast', generator: 'fluctuation', count: 1 },
  },
  firstQuark: {
    id: 'firstQuark',
    era: 'quantum',
    condition: { type: 'resourceAtLeast', resource: 'quark', amount: 1 },
  },
  firstHadron: {
    id: 'firstHadron',
    era: 'quantum',
    condition: { type: 'resourceAtLeast', resource: 'hadron', amount: 1 },
  },
  firstThreeMinutes: {
    id: 'firstThreeMinutes',
    era: 'nucleosynthesis',
    condition: { type: 'eraUnlocked', era: 'nucleosynthesis' },
  },
  firstHelium: {
    id: 'firstHelium',
    era: 'nucleosynthesis',
    condition: { type: 'resourceAtLeast', resource: 'helium', amount: 1 },
  },
  lastScattering: {
    id: 'lastScattering',
    era: 'nucleosynthesis',
    condition: { type: 'resourceAtLeast', resource: 'atom', amount: 1 },
    event: 'recombination',
  },
  darkAges: {
    id: 'darkAges',
    era: 'stellar',
    condition: { type: 'eraUnlocked', era: 'stellar' },
  },
  firstLight: {
    id: 'firstLight',
    era: 'stellar',
    condition: { type: 'resourceAtLeast', resource: 'star', amount: 1 },
  },
  hoyleState: {
    id: 'hoyleState',
    era: 'stellar',
    condition: { type: 'resourceAtLeast', resource: 'carbon', amount: 1 },
  },
  stardust: {
    id: 'stardust',
    era: 'stellar',
    condition: { type: 'resourceAtLeast', resource: 'heavyElement', amount: 1 },
  },
  firstWorld: {
    id: 'firstWorld',
    era: 'planet',
    condition: { type: 'projectOwned', project: 'rockyPlanet' },
    event: 'mvpComplete',
  },
};
```

`src/engine/content/index.ts`, agregar: `export { MILESTONES } from './milestones';`

`src/engine/state.ts`: agregar `type MilestoneId` al import y en `GameState`, después de `projects`:

```ts
  /** Hitos alcanzados, en orden de alcance; nunca se quitan. */
  milestones: readonly MilestoneId[];
```

En `createInitialState`, agregar `milestones: [],`.

- [ ] **Step 2: Tests que fallan**

Crear `src/engine/progress.test.ts`:

```ts
import { D } from './decimal';
import { buyGenerator, buyProject } from './actions';
import { progressEvents, updateProgress } from './progress';
import { createInitialState } from './state';
import { makeState } from './testing';
import { tick } from './tick';

describe('milestones', () => {
  it('starts with none', () => {
    expect(createInitialState().milestones).toEqual([]);
  });

  it('records a milestone when its condition holds', () => {
    expect(makeState({ generators: { fluctuation: 1 } }).milestones).toEqual(['quantumVacuum']);
  });

  it('records several milestones of one pass in content order', () => {
    expect(makeState({ resources: { hadron: 100, quark: 1 } }).milestones).toEqual([
      'firstQuark',
      'firstHadron',
      'firstThreeMinutes',
    ]);
  });

  it('records each milestone only once', () => {
    const s = makeState({ generators: { fluctuation: 1 } });
    expect(updateProgress(s)).toBe(s);
    const more = buyGenerator(
      { ...s, resources: { ...s.resources, energy: D(1000) } },
      'fluctuation',
    );
    expect(more.milestones).toEqual(['quantumVacuum']);
  });

  it('keeps milestones when the condition stops holding', () => {
    const s = makeState({ resources: { quark: 1 } });
    const poorer = { ...s, resources: { ...s.resources, quark: D(0) } };
    expect(updateProgress(poorer).milestones).toEqual(['firstQuark']);
  });

  it('era milestones see the era unlocked in the same pass', () => {
    const base = createInitialState();
    const s = updateProgress({ ...base, resources: { ...base.resources, hadron: D(100) } });
    expect(s.unlocked.eras).toContain('nucleosynthesis');
    expect(s.milestones).toContain('firstThreeMinutes');
  });

  it('is reached through actions', () => {
    const s = buyGenerator(makeState({ resources: { energy: 10 } }), 'fluctuation');
    expect(s.milestones).toEqual(['quantumVacuum']);
  });

  it('is reached through ticks', () => {
    const { state } = tick(makeState({ generators: { quarkField: 2 } }), 1);
    expect(state.milestones).toContain('firstQuark');
  });

  it('buying the planet reaches the final milestone', () => {
    const s = makeState({ resources: { heavyElement: 1e5 } });
    expect(s.milestones).toContain('stardust');
    expect(s.milestones).not.toContain('firstWorld');
    expect(buyProject(s, 'rockyPlanet').milestones).toContain('firstWorld');
  });
});

describe('progressEvents', () => {
  it('is empty between equal states', () => {
    const s = createInitialState();
    expect(progressEvents(s, s)).toEqual({ eras: [], milestones: [] });
  });

  it('lists the eras and milestones added between two states', () => {
    const prev = createInitialState();
    const next = updateProgress({ ...prev, resources: { ...prev.resources, hadron: D(100) } });
    expect(progressEvents(prev, next)).toEqual({
      eras: ['nucleosynthesis'],
      milestones: ['firstHadron', 'firstThreeMinutes'],
    });
  });
});
```

En `src/engine/content/content.test.ts`: agregar `MILESTONES, MILESTONE_IDS` al import y:

```ts
  it('milestones are keyed by id, with exactly one recombination and one mvpComplete event', () => {
    for (const id of MILESTONE_IDS) expect(MILESTONES[id].id).toBe(id);
    const events = MILESTONE_IDS.map((id) => MILESTONES[id].event).filter(Boolean);
    expect(events.sort()).toEqual(['mvpComplete', 'recombination']);
  });
```

Run: `npx jest src/engine` → FAIL (`Cannot find module './progress'`).

- [ ] **Step 3: Implementar `src/engine/progress.ts`**

```ts
import { MILESTONES, MILESTONE_IDS, type EraId, type MilestoneId } from './content';
import { isConditionMet, updateUnlocks } from './conditions';
import type { GameState } from './state';

/** Registra los hitos cuya condición se cumple, en orden de contenido. Misma referencia si no hay nuevos. */
export function updateMilestones(state: GameState): GameState {
  const added = MILESTONE_IDS.filter(
    (id) => !state.milestones.includes(id) && isConditionMet(state, MILESTONES[id].condition),
  );
  return added.length === 0 ? state : { ...state, milestones: [...state.milestones, ...added] };
}

/**
 * Desbloqueos y después hitos (así un hito de tipo `eraUnlocked` ve la era recién abierta).
 * Es lo que corren `createInitialState`, `tick` y todas las acciones.
 */
export function updateProgress(state: GameState): GameState {
  return updateMilestones(updateUnlocks(state));
}

export interface ProgressEvents {
  eras: EraId[];
  milestones: MilestoneId[];
}

/**
 * Eras e hitos de `next` que no estaban en `prev`, en el orden de `next` (diferencia de conjuntos,
 * correcta también entre estados que no descienden uno del otro: carga de guardado, Big Crunch).
 */
export function progressEvents(prev: GameState, next: GameState): ProgressEvents {
  return {
    eras: next.unlocked.eras.filter((id) => !prev.unlocked.eras.includes(id)),
    milestones: next.milestones.filter((id) => !prev.milestones.includes(id)),
  };
}
```

- [ ] **Step 4: Usar `updateProgress` en todo el engine**

Reemplazar `updateUnlocks` por `updateProgress` en estos archivos (las llamadas y el import, que pasa a ser `import { updateProgress } from './progress';`):
- `src/engine/state.ts` (`createInitialState` devuelve `updateProgress({...})`)
- `src/engine/tick.ts`
- `src/engine/actions.ts` (`tap`, `buyGenerator`, `buyUpgrade`, `buyProject`)
- `src/engine/testing.ts` (`makeState`)

`conditions.ts` sigue exportando `updateUnlocks` (lo usa `progress.ts`).

`src/engine/index.ts`, agregar:

```ts
export { progressEvents, updateMilestones, updateProgress, type ProgressEvents } from './progress';
```

- [ ] **Step 5: Invariantes de hitos**

En `check` de `src/engine/invariants.test.ts`, agregar:

```ts
  if (!isPrefix<string>(prev.milestones, next.milestones)) {
    throw new Error(`milestones not a prefix at ${where}`);
  }
  if (new Set(next.milestones).size !== next.milestones.length) {
    throw new Error(`duplicate milestones at ${where}`);
  }
```

- [ ] **Step 6: Correr los tests del engine**

Run: `npx jest src/engine`
Esperado: PASS (los tests viejos de `updateUnlocks` siguen pasando: `updateUnlocks` no cambió).

- [ ] **Step 7: Textos del Diario y cobertura**

`src/i18n/i18n.test.ts`: agregar `MILESTONE_IDS` al import y a `contentKeys`:

```ts
  ...MILESTONE_IDS.flatMap((id) => [`journal.${id}.title`, `journal.${id}.body`]),
```

Run: `npx jest src/i18n` → FAIL.

Agregar a `src/i18n/es.json` (con Edit), después de `"project"`:

```json
  "journal": {
    "quantumVacuum": {
      "title": "El vacío cuántico",
      "body": "Por el principio de incertidumbre de Heisenberg, el vacío nunca está del todo quieto: su energía fluctúa sin cesar. Según la teoría de la inflación, fluctuaciones así, estiradas a escala cósmica, fueron las semillas de todas las galaxias."
    },
    "firstQuark": {
      "title": "Sopa de quarks",
      "body": "Durante sus primeras millonésimas de segundo, el universo fue un plasma de quarks y gluones a más de dos billones de grados. Los colisionadores RHIC y LHC lograron recrearlo por instantes chocando núcleos pesados."
    },
    "firstHadron": {
      "title": "Confinamiento",
      "body": "Unas pocas millonésimas de segundo después del Big Bang, el universo se enfrió lo bastante para que la fuerza fuerte encerrara a los quarks de a tres. Así nacieron protones y neutrones; nunca se observó un quark aislado."
    },
    "firstThreeMinutes": {
      "title": "Los primeros tres minutos",
      "body": "Entre unos segundos y unos veinte minutos después del Big Bang, protones y neutrones se fusionaron en los primeros núcleos atómicos. Esta nucleosíntesis primordial dejó un universo de cerca de 75 % de hidrógeno y 25 % de helio, en masa."
    },
    "firstHelium": {
      "title": "Helio primordial",
      "body": "Casi todos los neutrones que sobrevivían terminaron dentro de núcleos de helio-4. Esa proporción, cerca de un cuarto de la masa, coincide con la que se mide hoy en las galaxias más pobres en metales y es una de las pruebas más sólidas del Big Bang."
    },
    "lastScattering": {
      "title": "El universo se vuelve transparente",
      "body": "Unos 380.000 años después del Big Bang, el universo se enfrió a unos 3.000 kelvin y los electrones se unieron a los núcleos. La luz por fin pudo viajar libre: hoy la vemos como el fondo cósmico de microondas."
    },
    "darkAges": {
      "title": "La edad oscura",
      "body": "Tras la recombinación no había estrellas: solo gas neutro y frío, sin ninguna fuente de luz, durante unos cien millones de años. Mientras tanto, la gravedad fue juntando la materia en los grumos de materia oscura."
    },
    "firstLight": {
      "title": "Primera luz",
      "body": "Las primeras estrellas se encendieron entre 100 y 200 millones de años después del Big Bang. Hechas solo de hidrógeno y helio, se cree que eran enormes y muy calientes, y que vivieron apenas unos millones de años."
    },
    "hoyleState": {
      "title": "La resonancia de Hoyle",
      "body": "Para formar carbono, tres núcleos de helio tienen que unirse casi a la vez, algo muy improbable. En 1953 Fred Hoyle predijo un estado excitado del carbono-12 que lo hace posible, y los experimentos pronto lo confirmaron."
    },
    "stardust": {
      "title": "Polvo de estrellas",
      "body": "Las estrellas más masivas fusionan elementos hasta llegar al hierro. Al morir, estallan como supernovas y esparcen esos elementos por el espacio. El calcio de tus huesos y el hierro de tu sangre vienen de estrellas que murieron antes de que naciera el Sol."
    },
    "firstWorld": {
      "title": "Un mundo rocoso",
      "body": "La Tierra se formó hace unos 4.540 millones de años, a partir del disco de gas y polvo que rodeaba al joven Sol. Granos de polvo chocaron y se pegaron hasta formar planetesimales y, después, planetas."
    }
  },
```

Y a `src/i18n/en.json`:

```json
  "journal": {
    "quantumVacuum": {
      "title": "The quantum vacuum",
      "body": "Because of Heisenberg's uncertainty principle, the vacuum is never perfectly still: its energy keeps fluctuating. According to the theory of inflation, fluctuations like these, stretched to cosmic scales, became the seeds of every galaxy."
    },
    "firstQuark": {
      "title": "Quark soup",
      "body": "For its first few millionths of a second, the universe was a plasma of quarks and gluons hotter than two trillion degrees. The RHIC and LHC colliders have recreated it for brief instants by smashing heavy nuclei together."
    },
    "firstHadron": {
      "title": "Confinement",
      "body": "A few millionths of a second after the Big Bang, the universe cooled enough for the strong force to lock quarks together in threes. Protons and neutrons were born, and no isolated quark has ever been observed."
    },
    "firstThreeMinutes": {
      "title": "The first three minutes",
      "body": "Between a few seconds and about twenty minutes after the Big Bang, protons and neutrons fused into the first atomic nuclei. This primordial nucleosynthesis left a universe of roughly 75% hydrogen and 25% helium by mass."
    },
    "firstHelium": {
      "title": "Primordial helium",
      "body": "Almost every neutron still around ended up inside a helium-4 nucleus. That share, about a quarter of the mass, matches what we measure today in the most metal-poor galaxies, and it is one of the strongest pieces of evidence for the Big Bang."
    },
    "lastScattering": {
      "title": "The universe becomes transparent",
      "body": "About 380,000 years after the Big Bang, the universe cooled to around 3,000 kelvin and electrons joined the nuclei. Light could finally travel freely: today we see it as the cosmic microwave background."
    },
    "darkAges": {
      "title": "The dark ages",
      "body": "After recombination there were no stars: only cold, neutral gas with no source of light, for about a hundred million years. Meanwhile, gravity slowly gathered matter into clumps of dark matter."
    },
    "firstLight": {
      "title": "First light",
      "body": "The first stars ignited between 100 and 200 million years after the Big Bang. Made only of hydrogen and helium, they are thought to have been huge and extremely hot, living just a few million years."
    },
    "hoyleState": {
      "title": "The Hoyle resonance",
      "body": "To make carbon, three helium nuclei must come together almost at once, which is very unlikely. In 1953 Fred Hoyle predicted an excited state of carbon-12 that makes it possible, and experiments soon confirmed it."
    },
    "stardust": {
      "title": "Stardust",
      "body": "The most massive stars fuse elements all the way up to iron. When they die, they explode as supernovae and scatter those elements across space. The calcium in your bones and the iron in your blood come from stars that died before the Sun was born."
    },
    "firstWorld": {
      "title": "A rocky world",
      "body": "Earth formed about 4.54 billion years ago from the disk of gas and dust around the young Sun. Dust grains collided and stuck together into planetesimals, and then into planets."
    }
  },
```

- [ ] **Step 8: Verificación global**

Run: `npm test && npm run typecheck`
Esperado: todo verde.

- [ ] **Step 9: Commit (las fuentes del Diario van en el mensaje, no en el JSON)**

```bash
npx prettier --write src/engine src/i18n
git add src/engine/content/ids.ts src/engine/content/types.ts src/engine/content/milestones.ts src/engine/content/index.ts src/engine/content/content.test.ts src/engine/progress.ts src/engine/progress.test.ts src/engine/state.ts src/engine/tick.ts src/engine/actions.ts src/engine/testing.ts src/engine/invariants.test.ts src/engine/index.ts src/i18n/es.json src/i18n/en.json src/i18n/i18n.test.ts
git commit -m "feat(engine): add milestones and cosmic journal entries

Journal sources:
- Weinberg, The First Three Minutes (1977): nucleosynthesis timeline.
- Planck Collaboration 2018 VI: recombination at ~380,000 yr, ~3,000 K.
- Particle Data Group, Big-Bang Cosmology review: quark-hadron transition
  (~1e-6 s), primordial He-4 mass fraction ~0.25 from metal-poor galaxies.
- BNL RHIC (2005) and CERN ALICE: quark-gluon plasma in heavy-ion collisions.
- Bromm & Larson, ARA&A 42 (2004): Population III stars, 100-200 Myr.
- Hoyle, ApJS 1 (1954) and Dunbar et al., Phys. Rev. 92 (1953): Hoyle state.
- Dalrymple (2001): age of the Earth, 4.54 Gyr.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Recorrido completo (de cero al planeta)

Guardia de contenido: si un cambio deja una era inalcanzable (un costo en un recurso que nadie produce, un desbloqueo imposible), este test falla. No mide tiempos (eso es la Fase 3).

**Archivos:**
- Crear: `src/engine/playthrough.test.ts`

- [ ] **Step 1: Escribir el test**

```ts
import {
  ERA_IDS,
  GENERATOR_IDS,
  MILESTONE_IDS,
  PROJECT_IDS,
  UPGRADE_IDS,
} from './content';
import { buyGenerator, buyProject, buyUpgrade, tap } from './actions';
import { productionPerSecond } from './formulas';
import { createInitialState, type GameState } from './state';
import { tick } from './tick';

/** Segundos simulados por paso. */
const DT = 5;
/** Tope de pasos: 6000 × 5 s ≈ 8,3 h de juego. Con el contenido provisorio alcanza en ~2,2 h. */
const MAX_STEPS = 6000;
/** Primero los generadores de más arriba en la cadena, para que no los ahoguen los de abajo. */
const BUY_ORDER = [...GENERATOR_IDS].reverse();

/** Compra todo lo que alcance, repitiendo hasta que no se pueda comprar nada más. */
function buyEverything(state: GameState): GameState {
  let s = state;
  for (;;) {
    const before = s;
    for (const id of UPGRADE_IDS) s = buyUpgrade(s, id);
    for (const id of PROJECT_IDS) s = buyProject(s, id);
    for (const id of BUY_ORDER) s = buyGenerator(s, id);
    if (s === before) return s;
  }
}

/** Jugador codicioso: toca 5 veces por segundo mientras la energía automática sea baja. */
function step(state: GameState): GameState {
  let s = state;
  if (productionPerSecond(s, 'fluctuation').lt(10)) {
    for (let i = 0; i < 5 * DT; i++) s = tap(s);
  }
  s = buyEverything(s);
  const result = tick(s, DT);
  if (result.discarded) throw new Error('tick discarded');
  return result.state;
}

describe('full playthrough', () => {
  it('a greedy player goes from nothing to the rocky planet', () => {
    let s = createInitialState();
    let steps = 0;
    while (!s.projects.includes('rockyPlanet') && steps < MAX_STEPS) {
      s = step(s);
      steps += 1;
    }
    expect(s.projects).toEqual(['rockyPlanet']);
    expect(s.unlocked.eras).toEqual([...ERA_IDS]);
    expect([...s.milestones].sort()).toEqual([...MILESTONE_IDS].sort());
    expect(s.upgrades.length).toBe(UPGRADE_IDS.length);
  }, 60_000);
});
```

- [ ] **Step 2: Correrlo**

Run: `npx jest src/engine/playthrough.test.ts`
Esperado: PASS en menos de ~15 s. Este test se escribe sobre código que ya existe, así que debería pasar de entrada. Si no llega al planeta, **no** subir `MAX_STEPS` a ciegas: imprimir en qué era quedó (`s.unlocked.eras`, `s.resources`) y reportarlo al controlador, porque significa que el contenido tiene un bloqueo.

- [ ] **Step 3: Verificación global y commit**

```bash
npm test && npm run typecheck
npx prettier --write src/engine/playthrough.test.ts
git add src/engine/playthrough.test.ts
git commit -m "test(engine): add greedy full playthrough to the rocky planet

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Store — avisos, proyectos, era elegida y velocidad de desarrollo

**Archivos:**
- Crear: `src/store/ui-store.ts`, `src/store/ui-store.test.ts`
- Modificar: `src/store/game-store.ts`, `src/store/game-store.test.ts`, `src/store/use-game-loop.ts`

- [ ] **Step 1: Test que falla para el ui-store**

`src/store/ui-store.test.ts`:

```ts
import { resetUiStore, useUiStore } from './ui-store';

beforeEach(() => resetUiStore());

describe('ui store', () => {
  it('follows the newest era by default', () => {
    expect(useUiStore.getState().selectedEra).toBeNull();
  });

  it('selects an era and goes back to following the newest', () => {
    useUiStore.getState().selectEra('quantum');
    expect(useUiStore.getState().selectedEra).toBe('quantum');
    useUiStore.getState().followNewestEra();
    expect(useUiStore.getState().selectedEra).toBeNull();
  });

  it('dev speed starts at 1 and can change', () => {
    expect(useUiStore.getState().devSpeed).toBe(1);
    useUiStore.getState().setDevSpeed(100);
    expect(useUiStore.getState().devSpeed).toBe(100);
  });
});
```

Run: `npx jest src/store/ui-store.test.ts` → FAIL (no existe el módulo).

- [ ] **Step 2: Implementar `src/store/ui-store.ts`**

```ts
import { create } from 'zustand';
import type { EraId } from '@/engine';

/** Multiplicadores de tiempo del modo desarrollo (solo se ofrecen con __DEV__). */
export const DEV_SPEEDS = [1, 10, 100] as const;
export type DevSpeed = (typeof DEV_SPEEDS)[number];

/** Estado de interfaz que no es parte de la partida (no se guarda en la Fase 4). */
interface UiStore {
  /** Era que muestran Universo y Mejoras; null = la más nueva desbloqueada. */
  selectedEra: EraId | null;
  devSpeed: DevSpeed;
  selectEra: (era: EraId) => void;
  followNewestEra: () => void;
  setDevSpeed: (speed: DevSpeed) => void;
}

export const useUiStore = create<UiStore>()((set) => ({
  selectedEra: null,
  devSpeed: 1,
  selectEra: (era) => set({ selectedEra: era }),
  followNewestEra: () => set({ selectedEra: null }),
  setDevSpeed: (devSpeed) => set({ devSpeed }),
}));

/** Vuelve al estado inicial (tests). */
export function resetUiStore(): void {
  useUiStore.setState({ selectedEra: null, devSpeed: 1 });
}
```

Run: `npx jest src/store/ui-store.test.ts` → PASS.

- [ ] **Step 3: Tests que fallan para el game store**

En `src/store/game-store.test.ts`: agregar `import { resetUiStore, useUiStore } from './ui-store';`, sumar `resetUiStore();` al `beforeEach` y al final:

```ts
describe('notices', () => {
  it('a milestone reached by an action queues one notice', () => {
    resetGameStore(makeState({ resources: { energy: 10 } }));
    useGameStore.getState().buyGenerator('fluctuation');
    expect(useGameStore.getState().notices).toEqual([{ kind: 'milestone', id: 'quantumVacuum' }]);
  });

  it('a tick queues new eras first, then milestones in order, without repeating', () => {
    resetGameStore(makeState({ generators: { confinement: 1000 } }));
    useGameStore.getState().advance(1);
    const expected = [
      { kind: 'era', id: 'nucleosynthesis' },
      { kind: 'milestone', id: 'firstHadron' },
      { kind: 'milestone', id: 'firstThreeMinutes' },
    ];
    expect(useGameStore.getState().notices).toEqual(expected);
    useGameStore.getState().advance(1);
    expect(useGameStore.getState().notices).toEqual(expected);
  });

  it('a new era makes the UI follow the newest era again', () => {
    useUiStore.getState().selectEra('quantum');
    resetGameStore(makeState({ generators: { confinement: 1000 } }));
    useGameStore.getState().advance(1);
    expect(useUiStore.getState().selectedEra).toBeNull();
  });

  it('dismissNotice removes the first notice', () => {
    resetGameStore(makeState({ generators: { confinement: 1000 } }));
    useGameStore.getState().advance(1);
    useGameStore.getState().dismissNotice();
    expect(useGameStore.getState().notices[0]).toEqual({ kind: 'milestone', id: 'firstHadron' });
  });

  it('dismissNotice with no notices does not notify subscribers', () => {
    const listener = jest.fn();
    const unsubscribe = useGameStore.subscribe(listener);
    useGameStore.getState().dismissNotice();
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });

  it('resetGameStore clears the notices', () => {
    resetGameStore(makeState({ resources: { energy: 10 } }));
    useGameStore.getState().buyGenerator('fluctuation');
    resetGameStore();
    expect(useGameStore.getState().notices).toEqual([]);
  });

  it('buyProject delegates to the engine', () => {
    resetGameStore(makeState({ resources: { heavyElement: 1e5 } }));
    useGameStore.getState().buyProject('rockyPlanet');
    expect(useGameStore.getState().game.projects).toEqual(['rockyPlanet']);
  });
});
```

Run: `npx jest src/store` → FAIL.

- [ ] **Step 4: Implementar en `src/store/game-store.ts`**

Archivo completo:

```ts
import { create } from 'zustand';
import {
  buyGenerator,
  buyProject,
  buyUpgrade,
  createInitialState,
  progressEvents,
  tap,
  tick,
  type EraId,
  type GameState,
  type GeneratorId,
  type MilestoneId,
  type ProjectId,
  type UpgradeId,
} from '@/engine';
import { reportError } from './report';
import { useUiStore } from './ui-store';

/** Algo nuevo para mostrarle al jugador: una era desbloqueada o un hito alcanzado. */
export type Notice = { kind: 'era'; id: EraId } | { kind: 'milestone'; id: MilestoneId };

interface GameStore {
  game: GameState;
  /** Avisos pendientes, en orden; la UI muestra el primero y lo descarta con dismissNotice. */
  notices: readonly Notice[];
  tap: () => void;
  buyGenerator: (id: GeneratorId) => void;
  buyUpgrade: (id: UpgradeId) => void;
  buyProject: (id: ProjectId) => void;
  advance: (dtSeconds: number) => void;
  dismissNotice: () => void;
}

/**
 * Si el tick anterior fue descartado. Vive a nivel de módulo (no en el estado del store)
 * porque no se renderiza y así resetGameStore puede limpiarlo. Evita reportar el mismo
 * error 10 veces por segundo: solo se reporta la transición válido → descartado.
 */
let lastTickDiscarded = false;

function noticesBetween(prev: GameState, next: GameState): Notice[] {
  const events = progressEvents(prev, next);
  return [
    ...events.eras.map((id): Notice => ({ kind: 'era', id })),
    ...events.milestones.map((id): Notice => ({ kind: 'milestone', id })),
  ];
}

export const useGameStore = create<GameStore>()((set, get) => {
  /** Guarda el nuevo estado (si cambió) y encola los avisos de lo que se alcanzó. */
  const commit = (prev: GameState, next: GameState) => {
    if (next === prev) return;
    const added = noticesBetween(prev, next);
    if (added.length === 0) {
      set({ game: next });
      return;
    }
    if (added.some((n) => n.kind === 'era')) useUiStore.getState().followNewestEra();
    set({ game: next, notices: [...get().notices, ...added] });
  };

  /** Aplica una transición del engine; si devuelve la misma referencia, no notifica. */
  const apply = (fn: (game: GameState) => GameState) => {
    const prev = get().game;
    commit(prev, fn(prev));
  };

  return {
    game: createInitialState(),
    notices: [],
    tap: () => apply(tap),
    buyGenerator: (id) => apply((game) => buyGenerator(game, id)),
    buyUpgrade: (id) => apply((game) => buyUpgrade(game, id)),
    buyProject: (id) => apply((game) => buyProject(game, id)),
    advance: (dtSeconds) => {
      const prev = get().game;
      const result = tick(prev, dtSeconds);
      // dt = 0 es un tick vacío: no cuenta para la racha de descartes.
      if (dtSeconds > 0) {
        if (result.discarded && !lastTickDiscarded) {
          reportError('Discarded invalid tick', { dtSeconds });
        }
        lastTickDiscarded = result.discarded;
      }
      commit(prev, result.state);
    },
    dismissNotice: () => {
      const { notices } = get();
      if (notices.length === 0) return;
      set({ notices: notices.slice(1) });
    },
  };
});

/** Reemplaza la partida actual (tests; en Fase 4, carga de guardado). */
export function resetGameStore(game: GameState = createInitialState()): void {
  lastTickDiscarded = false;
  useGameStore.setState({ game, notices: [] });
}
```

- [ ] **Step 5: Velocidad de desarrollo en `src/store/use-game-loop.ts`**

Agregar `import { useUiStore } from './ui-store';` y reemplazar la llamada a `advance` por:

```ts
      // Solo en desarrollo: acelera el tiempo de juego para probar las eras rápido.
      const speed = __DEV__ ? useUiStore.getState().devSpeed : 1;
      useGameStore.getState().advance(dt * speed);
```

- [ ] **Step 6: Verificación global y commit**

```bash
npm test && npm run typecheck
npx prettier --write src/store
git add src/store/ui-store.ts src/store/ui-store.test.ts src/store/game-store.ts src/store/game-store.test.ts src/store/use-game-loop.ts
git commit -m "feat(store): queue era and milestone notices, add UI store with dev speed

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Navegación con modal de ajustes, selector de idioma y velocidad de desarrollo

Contexto mobile: en expo-router cada archivo de `src/app` es una ruta. Un modal tiene que vivir en un **Stack** (las tabs no presentan modales), así que la raíz pasa a ser un Stack que contiene el grupo `(tabs)` (los paréntesis agrupan sin cambiar la URL: `/` sigue siendo Universo) y la ruta `settings` con `presentation: 'modal'`. En Android el modal aparece como una pantalla que sube desde abajo; el botón atrás del sistema lo cierra.

**Archivos:**
- Crear: `src/app/(tabs)/_layout.tsx`, `src/app/settings.tsx`, `src/components/chip-group.tsx`, `src/components/settings-button.tsx`, `src/screens/settings/index.tsx`, `src/i18n/index.test.ts`
- Mover: `src/app/index.tsx` → `src/app/(tabs)/index.tsx`, `src/app/upgrades.tsx` → `src/app/(tabs)/upgrades.tsx`
- Modificar: `src/app/_layout.tsx`, `src/i18n/index.ts`, `src/i18n/es.json`, `src/i18n/en.json`

- [ ] **Step 1: Test que falla para `setLanguage`**

`src/i18n/index.test.ts`:

```ts
jest.mock('expo-localization', () => ({ getLocales: () => [{ languageCode: 'en' }] }));

import i18n, { detectLanguage, setLanguage } from './index';

describe('i18n setup', () => {
  it('detects English for a non-Spanish device', () => {
    expect(detectLanguage()).toBe('en');
  });

  it('setLanguage changes the active language', async () => {
    await setLanguage('es');
    expect(i18n.language).toBe('es');
    await setLanguage('en');
    expect(i18n.language).toBe('en');
  });
});
```

Run: `npx jest src/i18n/index.test.ts` → FAIL (`setLanguage` no existe).

- [ ] **Step 2: Implementar `setLanguage` en `src/i18n/index.ts`**

Agregar antes de `export default i18n;`:

```ts
/** Cambia el idioma de toda la app. En memoria hasta la Fase 4, que lo persiste. */
export function setLanguage(language: Language): Promise<unknown> {
  return i18n.changeLanguage(language);
}
```

Run: `npx jest src/i18n` → PASS.

- [ ] **Step 3: Textos de ajustes**

`src/i18n/es.json`: en `"tabs"` no cambia nada todavía. Agregar al final del objeto raíz (con coma en el bloque anterior):

```json
  "settings": {
    "title": "Ajustes",
    "open": "Abrir ajustes",
    "language": "Idioma",
    "languages": {
      "es": "Español",
      "en": "English"
    },
    "devSpeed": "Velocidad (solo desarrollo)",
    "devSpeedValue": "×{{value}}",
    "devSpeedHint": "Multiplica el tiempo de juego para probar más rápido."
  }
```

`src/i18n/en.json`:

```json
  "settings": {
    "title": "Settings",
    "open": "Open settings",
    "language": "Language",
    "languages": {
      "es": "Español",
      "en": "English"
    },
    "devSpeed": "Speed (development only)",
    "devSpeedValue": "×{{value}}",
    "devSpeedHint": "Multiplies game time to test faster."
  }
```

(Los nombres de idioma van en su propio idioma en ambos archivos, a propósito.)

- [ ] **Step 4: Componente `src/components/chip-group.tsx`**

Fila horizontal de opciones excluyentes. Se usa en Ajustes y, en la Task 9, en el selector de era.

```tsx
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { colors, radius, spacing } from '@/theme';

export interface ChipOption<K extends string> {
  key: K;
  label: string;
}

interface ChipGroupProps<K extends string> {
  options: readonly ChipOption<K>[];
  selected: K;
  onSelect: (key: K) => void;
}

export function ChipGroup<K extends string>({ options, selected, onSelect }: ChipGroupProps<K>) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scroll}
      contentContainerStyle={styles.row}
    >
      {options.map((option) => {
        const active = option.key === selected;
        return (
          <Pressable
            key={option.key}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(option.key)}
            style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && styles.pressed]}
          >
            <Text style={[styles.label, active && styles.labelActive]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0 },
  row: { gap: spacing.sm },
  chip: {
    backgroundColor: colors.surface,
    borderColor: colors.surfaceAlt,
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  pressed: { opacity: 0.8 },
  label: { color: colors.textMuted, fontWeight: '600' },
  labelActive: { color: colors.background },
});
```

- [ ] **Step 5: Pantalla `src/screens/settings/index.tsx`**

```tsx
import { ScrollView, StyleSheet, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ChipGroup } from '@/components/chip-group';
import { SUPPORTED_LANGUAGES, setLanguage, type Language } from '@/i18n';
import { DEV_SPEEDS, useUiStore, type DevSpeed } from '@/store/ui-store';
import { colors, spacing } from '@/theme';

export function SettingsScreen() {
  const { t, i18n } = useTranslation();
  const current: Language = i18n.language.startsWith('es') ? 'es' : 'en';

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.section}>{t('settings.language')}</Text>
      <ChipGroup
        options={SUPPORTED_LANGUAGES.map((lang) => ({
          key: lang,
          label: t(`settings.languages.${lang}`),
        }))}
        selected={current}
        onSelect={(lang) => void setLanguage(lang)}
      />
      {__DEV__ && <DevSpeedSetting />}
    </ScrollView>
  );
}

function DevSpeedSetting() {
  const { t } = useTranslation();
  const devSpeed = useUiStore((s) => s.devSpeed);
  const setDevSpeed = useUiStore((s) => s.setDevSpeed);
  return (
    <>
      <Text style={styles.section}>{t('settings.devSpeed')}</Text>
      <ChipGroup
        options={DEV_SPEEDS.map((speed) => ({
          key: String(speed),
          label: t('settings.devSpeedValue', { value: speed }),
        }))}
        selected={String(devSpeed)}
        onSelect={(key) => setDevSpeed(Number(key) as DevSpeed)}
      />
      <Text style={styles.hint}>{t('settings.devSpeedHint')}</Text>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg },
  section: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  hint: { color: colors.textMuted, fontSize: 13, marginTop: spacing.sm },
});
```

- [ ] **Step 6: Botón `src/components/settings-button.tsx`**

`expo-symbols` dibuja SF Symbols en iOS y Material Symbols en Android (en Android es una fuente que trae el paquete, así que funciona en Expo Go).

```tsx
import { Pressable, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { colors, spacing } from '@/theme';

export function SettingsButton() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('settings.open')}
      hitSlop={spacing.sm}
      onPress={() => router.push('/settings')}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <SymbolView
        name={{ ios: 'gearshape', android: 'settings', web: 'settings' }}
        tintColor={colors.text}
        size={22}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { paddingHorizontal: spacing.md },
  pressed: { opacity: 0.6 },
});
```

- [ ] **Step 7: Reestructurar las rutas**

```bash
cd "d:/jerof/Documents/Repos y proyectos/cosmogenesis"
mkdir -p "src/app/(tabs)"
git mv src/app/index.tsx "src/app/(tabs)/index.tsx"
git mv src/app/upgrades.tsx "src/app/(tabs)/upgrades.tsx"
```

Crear `src/app/(tabs)/_layout.tsx` (las tabs que antes estaban en la raíz, más el botón de ajustes en el header):

```tsx
import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { SettingsButton } from '@/components/settings-button';
import { colors } from '@/theme';

export default function TabsLayout() {
  const { t } = useTranslation();
  return (
    <Tabs
      screenOptions={{
        freezeOnBlur: true,
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
        headerRight: () => <SettingsButton />,
        sceneStyle: { backgroundColor: colors.background },
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.surfaceAlt },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('tabs.universe') }} />
      <Tabs.Screen name="upgrades" options={{ title: t('tabs.upgrades') }} />
    </Tabs>
  );
}
```

Crear `src/app/settings.tsx`:

```tsx
import { SettingsScreen } from '@/screens/settings';

export default function SettingsRoute() {
  return <SettingsScreen />;
}
```

Reemplazar `src/app/_layout.tsx` por:

```tsx
import '@/i18n';
import { Stack } from 'expo-router/stack';
import { DarkTheme, ThemeProvider } from 'expo-router/react-navigation';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from 'react-i18next';
import { useGameLoop } from '@/store/use-game-loop';
import { colors } from '@/theme';

const navigationTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.background,
    card: colors.surface,
    text: colors.text,
    border: colors.surfaceAlt,
    primary: colors.accent,
  },
};

export default function RootLayout() {
  useGameLoop();
  const { t } = useTranslation();

  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="settings" options={{ presentation: 'modal', title: t('settings.title') }} />
      </Stack>
    </ThemeProvider>
  );
}
```

(Si `name={{ ios, android, web }}` o `'settings'` no tipan en `SymbolView`, mirar `node_modules/expo-symbols/build/SymbolModule.types.d.ts` y `build/android/index.d.ts` y usar el nombre válido de Material Symbols para un engranaje; no castear a `any`.)

- [ ] **Step 8: Verificación**

Run: `npm test && npm run typecheck && npx expo-doctor`
Esperado: todo verde. Después, `npx expo start --web` (o en el celular, si el usuario está disponible) para comprobar que las tabs siguen andando, que el engranaje abre el modal y que al cambiar de idioma se traducen las tabs y los textos. Si no hay forma de probar visualmente, decirlo en el reporte.

- [ ] **Step 9: Commit**

```bash
npx prettier --write "src/app" src/components src/screens/settings src/i18n
git add "src/app/_layout.tsx" "src/app/(tabs)/_layout.tsx" "src/app/(tabs)/index.tsx" "src/app/(tabs)/upgrades.tsx" src/app/settings.tsx src/components/chip-group.tsx src/components/settings-button.tsx src/screens/settings/index.tsx src/i18n/index.ts src/i18n/index.test.ts src/i18n/es.json src/i18n/en.json
git status
git commit -m "feat(ui): add settings modal with language and dev speed selectors

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

(`git status` antes del commit tiene que mostrar los `src/app/index.tsx` y `upgrades.tsx` viejos como renombrados, no como borrados sueltos.)

---

### Task 9: Pantallas por era: selector, barra de recursos, proyecto y "todas compradas"

**Archivos:**
- Crear: `src/engine/content/by-era.ts`, `src/engine/content/by-era.test.ts`, `src/hooks/use-selected-era.ts`, `src/components/era-selector.tsx`, `src/screens/universe/project-row.tsx`
- Modificar: `src/engine/content/index.ts`, `src/components/resource-bar.tsx`, `src/screens/universe/index.tsx`, `src/screens/upgrades/index.tsx`, `src/i18n/es.json`, `src/i18n/en.json`

- [ ] **Step 1: Test que falla para las agrupaciones por era**

`src/engine/content/by-era.test.ts`:

```ts
import { ERA_RESOURCES, GENERATORS_BY_ERA, PROJECTS_BY_ERA, UPGRADES_BY_ERA } from './by-era';
import { GENERATOR_IDS, UPGRADE_IDS } from './ids';

describe('content grouped by era', () => {
  it('groups generators by era in content order', () => {
    expect(GENERATORS_BY_ERA.quantum).toEqual(['fluctuation', 'quarkField', 'confinement']);
    expect(GENERATORS_BY_ERA.planet).toEqual([]);
    const all = Object.values(GENERATORS_BY_ERA).flat();
    expect(all.sort()).toEqual([...GENERATOR_IDS].sort());
  });

  it('groups upgrades and projects by era', () => {
    expect(UPGRADES_BY_ERA.planet).toEqual(['rProcess', 'kilonova']);
    expect(Object.values(UPGRADES_BY_ERA).flat().length).toBe(UPGRADE_IDS.length);
    expect(PROJECTS_BY_ERA.planet).toEqual(['rockyPlanet']);
    expect(PROJECTS_BY_ERA.quantum).toEqual([]);
  });

  it('lists the resources each era spends or produces, in content order', () => {
    expect(ERA_RESOURCES.quantum).toEqual(['energy', 'quark', 'hadron']);
    expect(ERA_RESOURCES.nucleosynthesis).toEqual(['hadron', 'hydrogen', 'helium', 'atom']);
    expect(ERA_RESOURCES.stellar).toEqual([
      'atom',
      'gas',
      'star',
      'carbon',
      'oxygen',
      'heavyElement',
    ]);
    expect(ERA_RESOURCES.planet).toEqual(['heavyElement']);
  });

  it('returns the same array on every access (safe for selectors)', () => {
    expect(GENERATORS_BY_ERA.stellar).toBe(GENERATORS_BY_ERA.stellar);
  });
});
```

Run: `npx jest src/engine/content/by-era.test.ts` → FAIL.

- [ ] **Step 2: Implementar `src/engine/content/by-era.ts`**

```ts
import { GENERATORS } from './generators';
import {
  ERA_IDS,
  GENERATOR_IDS,
  PROJECT_IDS,
  RESOURCE_IDS,
  UPGRADE_IDS,
  type EraId,
  type GeneratorId,
  type ProjectId,
  type ResourceId,
  type UpgradeId,
} from './ids';
import { PROJECTS } from './projects';
import { UPGRADES } from './upgrades';

/** Datos derivados del contenido, calculados una sola vez (referencias estables para la UI). */
function byEra<T extends string>(
  ids: readonly T[],
  eraOf: (id: T) => EraId,
): Readonly<Record<EraId, readonly T[]>> {
  return Object.fromEntries(
    ERA_IDS.map((era) => [era, ids.filter((id) => eraOf(id) === era)]),
  ) as Record<EraId, readonly T[]>;
}

export const GENERATORS_BY_ERA = byEra<GeneratorId>(GENERATOR_IDS, (id) => GENERATORS[id].era);
export const UPGRADES_BY_ERA = byEra<UpgradeId>(UPGRADE_IDS, (id) => UPGRADES[id].era);
export const PROJECTS_BY_ERA = byEra<ProjectId>(PROJECT_IDS, (id) => PROJECTS[id].era);

/** Recursos que gastan o producen los generadores y proyectos de cada era, en orden de contenido. */
export const ERA_RESOURCES: Readonly<Record<EraId, readonly ResourceId[]>> = Object.fromEntries(
  ERA_IDS.map((era) => {
    const used = new Set<ResourceId>([
      ...GENERATORS_BY_ERA[era].flatMap((id) => [
        GENERATORS[id].cost.resource,
        GENERATORS[id].produces.resource,
      ]),
      ...PROJECTS_BY_ERA[era].map((id) => PROJECTS[id].cost.resource),
    ]);
    return [era, RESOURCE_IDS.filter((id) => used.has(id))];
  }),
) as Record<EraId, readonly ResourceId[]>;
```

`src/engine/content/index.ts`, agregar:

```ts
export { ERA_RESOURCES, GENERATORS_BY_ERA, PROJECTS_BY_ERA, UPGRADES_BY_ERA } from './by-era';
```

Run: `npx jest src/engine` → PASS.

- [ ] **Step 3: Textos**

`src/i18n/es.json`:
- En `"upgrades"`: cambiar `"empty"` a `"Todavía no hay mejoras disponibles en esta era."` y agregar `"allBought": "Ya compraste todas las mejoras de esta era."`
- Bloque nuevo después de `"upgrades"`:

```json
  "projects": {
    "buy": "Completar · {{cost}} {{resource}}",
    "buyA11y": "Completar {{name}} por {{cost}} {{resource}}",
    "completed": "Completado"
  },
```

`src/i18n/en.json`:
- `"empty": "No upgrades available in this era yet."`, `"allBought": "You've bought every upgrade in this era."`

```json
  "projects": {
    "buy": "Complete · {{cost}} {{resource}}",
    "buyA11y": "Complete {{name}} for {{cost}} {{resource}}",
    "completed": "Completed"
  },
```

- [ ] **Step 4: Hook `src/hooks/use-selected-era.ts`**

```ts
import type { EraId } from '@/engine';
import { useGameStore } from '@/store/game-store';
import { useUiStore } from '@/store/ui-store';

/** Era que muestran Universo y Mejoras: la elegida, o la más nueva desbloqueada. */
export function useSelectedEra(): EraId {
  const selected = useUiStore((s) => s.selectedEra);
  // unlocked.eras nunca está vacío (la Era cuántica se desbloquea siempre).
  const newest = useGameStore((s) => s.game.unlocked.eras[s.game.unlocked.eras.length - 1]);
  return selected ?? newest;
}
```

- [ ] **Step 5: `src/components/era-selector.tsx`**

```tsx
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useShallow } from 'zustand/react/shallow';
import { ERA_IDS } from '@/engine';
import { useSelectedEra } from '@/hooks/use-selected-era';
import { useGameStore } from '@/store/game-store';
import { useUiStore } from '@/store/ui-store';
import { spacing } from '@/theme';
import { ChipGroup } from './chip-group';

/** Chips de las eras desbloqueadas. Se oculta mientras haya una sola. */
export function EraSelector() {
  const { t } = useTranslation();
  const eras = useGameStore(
    useShallow((s) => ERA_IDS.filter((id) => s.game.unlocked.eras.includes(id))),
  );
  const selected = useSelectedEra();
  const selectEra = useUiStore((s) => s.selectEra);
  if (eras.length < 2) return null;
  return (
    <View style={styles.container}>
      <ChipGroup
        options={eras.map((id) => ({ key: id, label: t(`era.${id}.name`) }))}
        selected={selected}
        onSelect={selectEra}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: spacing.md, paddingTop: spacing.md },
});
```

- [ ] **Step 6: Barra de recursos por era (`src/components/resource-bar.tsx`)**

Cambiar el import de `@/engine` a `import { ERA_RESOURCES, resourceRatePerSecond, visibleResources, type EraId, type ResourceId } from '@/engine';` y reemplazar `ResourceBar` por:

```tsx
/** Recursos visibles de la era, en orden de contenido (la Era estelar usa dos filas). */
export function ResourceBar({ era }: { era: EraId }) {
  const ids = useGameStore(
    useShallow((s) => visibleResources(s.game).filter((id) => ERA_RESOURCES[era].includes(id))),
  );
  return (
    <View style={styles.bar}>
      {ids.map((id) => (
        <ResourceItem key={id} id={id} />
      ))}
    </View>
  );
}
```

En `styles`, `bar` agrega `flexWrap: 'wrap'`, e `item` cambia `flex: 1` por `flexGrow: 1, flexBasis: '30%'`.

- [ ] **Step 7: `src/screens/universe/project-row.tsx`**

```tsx
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { D, PROJECTS, canBuyProject, type ProjectId } from '@/engine';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { colors, radius, spacing } from '@/theme';

export function ProjectRow({ id }: { id: ProjectId }) {
  const { t } = useTranslation();
  const format = useFormat();
  const def = PROJECTS[id];
  const owned = useGameStore((s) => s.game.projects.includes(id));
  const affordable = useGameStore((s) => canBuyProject(s.game, id));
  const buy = useGameStore((s) => s.buyProject);
  const name = t(`project.${id}.name`);
  const cost = format(D(def.cost.amount), 'ceil');
  const resource = t(`resource.${def.cost.resource}`);

  return (
    <View style={styles.row}>
      <Text style={styles.name}>{name}</Text>
      <Text style={styles.description}>{t(`project.${id}.description`)}</Text>
      {owned ? (
        <Text style={styles.completed}>{t('projects.completed')}</Text>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('projects.buyA11y', { name, cost, resource })}
          accessibilityState={{ disabled: !affordable }}
          disabled={!affordable}
          onPress={() => buy(id)}
          style={({ pressed }) => [
            styles.buy,
            !affordable && styles.buyDisabled,
            pressed && styles.pressed,
          ]}
        >
          <Text style={[styles.buyText, !affordable && styles.buyTextDisabled]}>
            {t('projects.buy', { cost, resource })}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    backgroundColor: colors.surface,
    borderColor: colors.energy,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  name: { color: colors.text, fontSize: 18, fontWeight: '700' },
  description: { color: colors.textMuted, fontSize: 13, marginTop: spacing.xs },
  completed: { color: colors.energy, fontWeight: '700', marginTop: spacing.md, textAlign: 'center' },
  buy: {
    backgroundColor: colors.energy,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    marginTop: spacing.md,
  },
  buyDisabled: { backgroundColor: colors.accentDisabled },
  pressed: { opacity: 0.8 },
  buyText: { color: colors.background, fontWeight: '700', fontVariant: ['tabular-nums'] },
  buyTextDisabled: { color: colors.textMuted },
});
```

- [ ] **Step 8: Pantalla Universo (`src/screens/universe/index.tsx`)**

```tsx
import { ScrollView, StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { GENERATORS_BY_ERA, PROJECTS_BY_ERA, RESOURCES, TAP_RESOURCE } from '@/engine';
import { EraSelector } from '@/components/era-selector';
import { ResourceBar } from '@/components/resource-bar';
import { useSelectedEra } from '@/hooks/use-selected-era';
import { useGameStore } from '@/store/game-store';
import { spacing } from '@/theme';
import { GeneratorRow } from './generator-row';
import { ProjectRow } from './project-row';
import { TapButton } from './tap-button';

/** El toque produce un recurso de una era concreta; el botón solo aparece en esa era. */
const TAP_ERA = RESOURCES[TAP_RESOURCE].era;

export function UniverseScreen() {
  const era = useSelectedEra();
  const generators = useGameStore(
    useShallow((s) =>
      GENERATORS_BY_ERA[era].filter((id) => s.game.unlocked.generators.includes(id)),
    ),
  );
  const projects = useGameStore(
    useShallow((s) => PROJECTS_BY_ERA[era].filter((id) => s.game.unlocked.projects.includes(id))),
  );

  return (
    <View style={styles.container}>
      <EraSelector />
      <ResourceBar era={era} />
      <ScrollView contentContainerStyle={styles.content}>
        {era === TAP_ERA && <TapButton />}
        {generators.map((id) => (
          <GeneratorRow key={id} id={id} />
        ))}
        {projects.map((id) => (
          <ProjectRow key={id} id={id} />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: spacing.md },
});
```

- [ ] **Step 9: Pantalla Mejoras (`src/screens/upgrades/index.tsx`)**

```tsx
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useShallow } from 'zustand/react/shallow';
import { UPGRADES_BY_ERA } from '@/engine';
import { EraSelector } from '@/components/era-selector';
import { ResourceBar } from '@/components/resource-bar';
import { useSelectedEra } from '@/hooks/use-selected-era';
import { useGameStore } from '@/store/game-store';
import { colors, spacing } from '@/theme';
import { UpgradeRow } from './upgrade-row';

export function UpgradesScreen() {
  const { t } = useTranslation();
  const era = useSelectedEra();
  const ids = useGameStore(
    useShallow((s) =>
      UPGRADES_BY_ERA[era].filter(
        (id) => s.game.unlocked.upgrades.includes(id) && !s.game.upgrades.includes(id),
      ),
    ),
  );
  const allBought = useGameStore(
    (s) =>
      UPGRADES_BY_ERA[era].length > 0 &&
      UPGRADES_BY_ERA[era].every((id) => s.game.upgrades.includes(id)),
  );

  return (
    <View style={styles.container}>
      <EraSelector />
      <ResourceBar era={era} />
      <ScrollView contentContainerStyle={styles.content}>
        {ids.length === 0 ? (
          <Text style={styles.empty}>{t(allBought ? 'upgrades.allBought' : 'upgrades.empty')}</Text>
        ) : (
          ids.map((id) => <UpgradeRow key={id} id={id} />)
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: spacing.md },
  empty: { color: colors.textMuted, textAlign: 'center', marginTop: spacing.xl },
});
```

(Ojo: en Mejoras, la barra muestra los recursos de la era, y las mejoras de la era 4 cuestan elementos pesados, que están en `ERA_RESOURCES.planet`. Los costos de mejoras de las demás eras también caen en su barra.)

- [ ] **Step 10: Verificación**

Run: `npm test && npm run typecheck`
Esperado: todo verde. Probar en web o en el celular con velocidad ×100: las eras aparecen como chips, al desbloquear una nueva la vista salta a ella, el botón de toque solo está en la Era cuántica, en la Era 4 aparece la tarjeta del Planeta, y al comprar todas las mejoras de una era aparece "Ya compraste todas las mejoras de esta era."

- [ ] **Step 11: Commit**

```bash
npx prettier --write src/engine/content src/hooks src/components src/screens src/i18n
git add src/engine/content/by-era.ts src/engine/content/by-era.test.ts src/engine/content/index.ts src/hooks/use-selected-era.ts src/components/era-selector.tsx src/components/resource-bar.tsx src/screens/universe/index.tsx src/screens/universe/project-row.tsx src/screens/upgrades/index.tsx src/i18n/es.json src/i18n/en.json
git commit -m "feat(ui): show generators, upgrades and resources by era with an era selector

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 10: Tab Diario

**Archivos:**
- Crear: `src/app/(tabs)/journal.tsx`, `src/screens/journal/index.tsx`, `src/screens/journal/journal-entry.tsx`
- Modificar: `src/app/(tabs)/_layout.tsx`, `src/i18n/es.json`, `src/i18n/en.json`

- [ ] **Step 1: Textos**

`src/i18n/es.json`: en `"tabs"` agregar `"journal": "Diario"`. Bloque nuevo (las claves de UI van en `journalScreen` para no mezclarse con las entradas `journal.<id>`):

```json
  "journalScreen": {
    "progress": "{{value}} de {{total}} entradas",
    "locked": "???",
    "lockedHint": "Seguí avanzando para descubrir esta entrada.",
    "expandHint": "Tocá para leer la entrada completa."
  },
```

`src/i18n/en.json`: `"journal": "Journal"` en `"tabs"`, y:

```json
  "journalScreen": {
    "progress": "{{value}} of {{total}} entries",
    "locked": "???",
    "lockedHint": "Keep going to discover this entry.",
    "expandHint": "Tap to read the full entry."
  },
```

- [ ] **Step 2: `src/screens/journal/journal-entry.tsx`**

```tsx
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { MILESTONES, type MilestoneId } from '@/engine';
import { useGameStore } from '@/store/game-store';
import { colors, radius, spacing } from '@/theme';

export function JournalEntry({ id }: { id: MilestoneId }) {
  const { t } = useTranslation();
  const reached = useGameStore((s) => s.game.milestones.includes(id));
  const [expanded, setExpanded] = useState(false);

  if (!reached) {
    return (
      <View style={[styles.card, styles.locked]}>
        <Text style={styles.lockedTitle}>{t('journalScreen.locked')}</Text>
        <Text style={styles.hint}>{t('journalScreen.lockedHint')}</Text>
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      accessibilityHint={t('journalScreen.expandHint')}
      onPress={() => setExpanded((value) => !value)}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <Text style={styles.era}>{t(`era.${MILESTONES[id].era}.name`)}</Text>
      <Text style={styles.title}>{t(`journal.${id}.title`)}</Text>
      <Text style={styles.body} numberOfLines={expanded ? undefined : 2}>
        {t(`journal.${id}.body`)}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  pressed: { opacity: 0.8 },
  locked: { opacity: 0.6 },
  lockedTitle: { color: colors.textMuted, fontSize: 16, fontWeight: '700' },
  hint: { color: colors.textMuted, fontSize: 13, marginTop: spacing.xs },
  era: { color: colors.accent, fontSize: 12, fontWeight: '600' },
  title: { color: colors.text, fontSize: 16, fontWeight: '700', marginTop: spacing.xs },
  body: { color: colors.textMuted, fontSize: 14, lineHeight: 20, marginTop: spacing.sm },
});
```

- [ ] **Step 3: `src/screens/journal/index.tsx`**

```tsx
import { ScrollView, StyleSheet, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { MILESTONE_IDS } from '@/engine';
import { useGameStore } from '@/store/game-store';
import { colors, spacing } from '@/theme';
import { JournalEntry } from './journal-entry';

export function JournalScreen() {
  const { t } = useTranslation();
  const reached = useGameStore((s) => s.game.milestones.length);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.progress}>
        {t('journalScreen.progress', { value: reached, total: MILESTONE_IDS.length })}
      </Text>
      {MILESTONE_IDS.map((id) => (
        <JournalEntry key={id} id={id} />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md },
  progress: { color: colors.textMuted, textAlign: 'center', marginBottom: spacing.md },
});
```

- [ ] **Step 4: Ruta y tab**

`src/app/(tabs)/journal.tsx`:

```tsx
import { JournalScreen } from '@/screens/journal';

export default function JournalRoute() {
  return <JournalScreen />;
}
```

En `src/app/(tabs)/_layout.tsx`, después de la tab `upgrades`:

```tsx
      <Tabs.Screen name="journal" options={{ title: t('tabs.journal') }} />
```

- [ ] **Step 5: Verificación y commit**

Run: `npm test && npm run typecheck` → verde. Probar en web o en el celular: la tab Diario lista 11 entradas, las alcanzadas muestran era, título y dos líneas, se expanden al tocarlas, y las demás se ven como "???".

```bash
npx prettier --write "src/app/(tabs)" src/screens/journal src/i18n
git add "src/app/(tabs)/journal.tsx" "src/app/(tabs)/_layout.tsx" src/screens/journal/index.tsx src/screens/journal/journal-entry.tsx src/i18n/es.json src/i18n/en.json
git commit -m "feat(ui): add cosmic journal tab

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 11: Avisos — toasts, modal de Recombinación y pantalla de fin del MVP

**Archivos:**
- Crear: `src/components/notice-host.tsx`
- Modificar: `src/app/_layout.tsx`, `src/i18n/es.json`, `src/i18n/en.json`

- [ ] **Step 1: Textos**

`src/i18n/es.json`:

```json
  "notices": {
    "era": "Nueva era: {{value}}",
    "milestone": "Diario cósmico: {{value}}",
    "recombination": {
      "title": "El universo se vuelve transparente",
      "body": "Los electrones se unieron a los núcleos y la luz viaja libre por primera vez. Encontrás la historia completa en el Diario cósmico.",
      "action": "Continuar"
    },
    "mvpComplete": {
      "title": "¡Primer planeta rocoso!",
      "body": "Llevaste el universo desde el vacío cuántico hasta un mundo donde algún día podría surgir la vida. El universo sigue en marcha.",
      "action": "Seguir jugando"
    }
  },
```

`src/i18n/en.json`:

```json
  "notices": {
    "era": "New era: {{value}}",
    "milestone": "Cosmic journal: {{value}}",
    "recombination": {
      "title": "The universe becomes transparent",
      "body": "Electrons joined the nuclei and light travels freely for the first time. You'll find the full story in the cosmic journal.",
      "action": "Continue"
    },
    "mvpComplete": {
      "title": "First rocky planet!",
      "body": "You took the universe from the quantum vacuum to a world where life might one day arise. The universe keeps going.",
      "action": "Keep playing"
    }
  },
```

- [ ] **Step 2: `src/components/notice-host.tsx`**

Muestra el primer aviso de la cola: los hitos con `event` abren un modal que hay que cerrar; el resto es un toast que se va solo. En la Fase 5 el modal de Recombinación se reemplaza por una animación.

```tsx
import { useEffect } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { MILESTONES, type MilestoneEvent } from '@/engine';
import { useGameStore } from '@/store/game-store';
import { colors, radius, spacing } from '@/theme';

const TOAST_MS = 3500;
/** Alto aproximado del header de las tabs, para que el toast no lo tape. */
const HEADER_OFFSET = 56;

export function NoticeHost() {
  const { t } = useTranslation();
  // Referencia guardada en la cola: no cambia hasta que se descarta, así que no re-renderiza a 10 Hz.
  const notice = useGameStore((s) => s.notices[0]);
  if (!notice) return null;

  if (notice.kind === 'era') {
    return (
      <Toast key={`era:${notice.id}`} text={t('notices.era', { value: t(`era.${notice.id}.name`) })} />
    );
  }
  const event = MILESTONES[notice.id].event;
  if (event) return <EventModal key={notice.id} event={event} />;
  return (
    <Toast
      key={`milestone:${notice.id}`}
      text={t('notices.milestone', { value: t(`journal.${notice.id}.title`) })}
    />
  );
}

function Toast({ text }: { text: string }) {
  const dismiss = useGameStore((s) => s.dismissNotice);
  const insets = useSafeAreaInsets();
  useEffect(() => {
    const timer = setTimeout(dismiss, TOAST_MS);
    return () => clearTimeout(timer);
  }, [dismiss]);

  return (
    <View pointerEvents="box-none" style={[styles.toastWrap, { top: insets.top + HEADER_OFFSET }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLiveRegion="polite"
        onPress={dismiss}
        style={styles.toast}
      >
        <Text style={styles.toastText}>{text}</Text>
      </Pressable>
    </View>
  );
}

function EventModal({ event }: { event: MilestoneEvent }) {
  const { t } = useTranslation();
  const dismiss = useGameStore((s) => s.dismissNotice);
  return (
    <Modal transparent visible animationType="fade" statusBarTranslucent onRequestClose={dismiss}>
      <View style={styles.backdrop}>
        <View style={styles.dialog} accessibilityViewIsModal>
          <Text style={styles.title}>{t(`notices.${event}.title`)}</Text>
          <Text style={styles.body}>{t(`notices.${event}.body`)}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={dismiss}
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}
          >
            <Text style={styles.actionText}>{t(`notices.${event}.action`)}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  toastWrap: { position: 'absolute', left: spacing.md, right: spacing.md, alignItems: 'center' },
  toast: {
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.accent,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  toastText: { color: colors.text, fontWeight: '600', textAlign: 'center' },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  dialog: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.xl },
  title: { color: colors.text, fontSize: 20, fontWeight: '700', textAlign: 'center' },
  body: {
    color: colors.textMuted,
    fontSize: 15,
    lineHeight: 22,
    marginTop: spacing.md,
    textAlign: 'center',
  },
  action: {
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    marginTop: spacing.xl,
  },
  pressed: { opacity: 0.8 },
  actionText: { color: colors.background, fontWeight: '700' },
});
```

- [ ] **Step 3: Montarlo en `src/app/_layout.tsx`**

Agregar `import { View } from 'react-native';` y `import { NoticeHost } from '@/components/notice-host';`. Envolver el `<Stack>` y sumar el host encima:

```tsx
    <ThemeProvider value={navigationTheme}>
      <StatusBar style="light" />
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <Stack ...>{/* sin cambios */}</Stack>
        <NoticeHost />
      </View>
    </ThemeProvider>
```

(Usar un `StyleSheet.create` con `root: { flex: 1, backgroundColor: colors.background }` en lugar del estilo inline.)

- [ ] **Step 4: Verificación y commit**

Run: `npm test && npm run typecheck` → verde. Probar con velocidad ×100: al comprar la primera Fluctuación aparece el toast "Diario cósmico: El vacío cuántico" y se va solo; al desbloquear la Era 2 aparece "Nueva era: …"; con el primer átomo se abre el modal de Recombinación y el juego sigue corriendo detrás; con el planeta aparece "¡Primer planeta rocoso!" con "Seguir jugando".

```bash
npx prettier --write src/components/notice-host.tsx src/app/_layout.tsx src/i18n
git add src/components/notice-host.tsx src/app/_layout.tsx src/i18n/es.json src/i18n/en.json
git commit -m "feat(ui): show toasts for eras and milestones, modals for recombination and the planet

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 12: Prueba en el celular y cierre de fase

**Archivos:** ninguno, salvo fixes que surjan (cada fix: `superpowers:systematic-debugging` primero, commit propio).

- [ ] **Step 1: Verificación automática completa** (`superpowers:verification-before-completion`)

```bash
npm test && npm run typecheck && npx expo-doctor
```

Esperado: todo verde. Pegar la salida en el reporte.

- [ ] **Step 2: ⚠️ ACCIÓN DEL USUARIO — abrir el proyecto en Expo Go**

Pedirle al usuario: `npx expo start` en el repo (rama `fase-2-contenido`), escanear el QR con Expo Go en la misma red Wi-Fi (o `npx expo start --tunnel` si no conecta).

- [ ] **Step 3: ⚠️ ACCIÓN DEL USUARIO — checklist de prueba manual**

- [ ] En el header hay un engranaje; abre Ajustes como modal y el botón atrás lo cierra.
- [ ] Cambiar el idioma traduce al instante tabs, botones, Diario y el separador decimal (`1,5K` ↔ `1.5K`).
- [ ] En Ajustes aparece "Velocidad (solo desarrollo)"; con ×100 el juego avanza mucho más rápido.
- [ ] La primera Fluctuación muestra el toast del Diario y se va sola a los ~3 s.
- [ ] Con 100 hadrones aparece la Era 2: toast "Nueva era", chips de era arriba y la vista salta a la era nueva.
- [ ] El botón de toque solo aparece en la Era cuántica; la barra de recursos cambia según la era elegida.
- [ ] Con el primer átomo se abre el modal "El universo se vuelve transparente".
- [ ] La Era estelar muestra la barra de recursos en dos filas sin cortar números.
- [ ] En la Era 4 aparece la tarjeta del Planeta rocoso; al completarla, la pantalla de logro con "Seguir jugando", y el juego sigue.
- [ ] En Mejoras, una era con todas las mejoras compradas dice "Ya compraste todas las mejoras de esta era."
- [ ] Un saldo que se muestra igual al costo habilita el botón de compra.
- [ ] El Diario muestra 11 entradas; las alcanzadas se expanden al tocarlas.
- [ ] La app se siente fluida con ×100 (sin trabas al tocar ni al cambiar de tab).

- [ ] **Step 4: Revisión de código de la fase**

`superpowers:requesting-code-review` sobre todo el rango de la Fase 2 (desde el commit del spec `6ce0988`, o `git merge-base main HEAD`). Aplicar el feedback con `superpowers:receiving-code-review`. Lo que no se aplique y corresponda a fases futuras va a la hoja de ruta como "Pendientes de la revisión de Fase 2".

- [ ] **Step 5: Cierre**

`superpowers:finishing-a-development-branch` para mergear a `main`. Reportar al usuario: qué quedó hecho, salida de tests/typecheck/expo-doctor, resultado de la prueba manual, feedback de la revisión y qué se aplicó, y el prompt para abrir el chat de la Fase 3.
