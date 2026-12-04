# Fase 3 — Prestige: plan de implementación

> **Para agentes:** SUB-SKILL REQUERIDA: usar superpowers:subagent-driven-development (recomendado) o superpowers:executing-plans para implementar este plan tarea por tarea. Los pasos usan checkboxes (`- [ ]`) para seguimiento. Para todo lo que esté en `src/engine` es obligatorio superpowers:test-driven-development.

**Objetivo:** Big Crunch disponible desde la primera estrella, Singularidades, 3 constantes con trade-offs, 7 mejoras permanentes, un simulador de balance que fija los números contra los objetivos del spec, y la tab Constantes.

**Arquitectura:** el prestige vive en `GameState.prestige` y sobrevive al crunch junto con los hitos. Las fórmulas suman constantes activas y permanentes. `src/engine/prestige.ts` tiene el crunch y las acciones de prestige. `src/engine/sim/` (puro) contiene la política codiciosa, el simulador y los objetivos; `scripts/balance.ts` lo corre con `tsx` y escribe `docs/balance/report.{json,html}`. La UI suma una cuarta tab.

**Tech stack:** el de la Fase 2 (Expo SDK 58, expo-router, Zustand, break_eternity.js, i18next, Jest con jest-expo) + `tsx` (devDependency) para el script de balance.

**Spec:** `docs/superpowers/specs/2026-12-04-fase-3-prestige-design.md` (decisiones de esta fase) y `docs/superpowers/plans/2026-12-03-fases-2-5-hoja-de-ruta.md` (sección "Fase 3").

**Valores de balance:** los del contenido son provisorios hasta la Task 11, que los fija con el simulador. Por eso los tests de las Tasks 1–10 leen umbrales y costos del contenido (`eraResources`, `PROJECTS.rockyPlanet.cost.amount`, `CONSTANTS[id].effects`) en lugar de escribir números a mano, salvo donde se indique.

---

## Convenciones para todas las tareas

- Shell: Git Bash en Windows 11. Directorio del repo: `d:/jerof/Documents/Repos y proyectos/cosmogenesis` (tiene espacios: siempre entre comillas). Rama: `fase-3-prestige`.
- Tests junto al archivo: `foo.ts` + `foo.test.ts`.
- `src/engine/**` (incluido `src/engine/sim/`) usa **solo imports relativos** y `break_eternity.js` (lo verifica `purity.test.ts`). Fuera del engine, alias `@/`. `scripts/` importa el engine con rutas relativas (`../src/engine/...`).
- **JSON de i18n:** editar `src/i18n/es.json` y `en.json` con la herramienta Edit, **nunca con sed**. Claves y placeholders idénticos en ambos idiomas. Nunca usar el placeholder `{{count}}`; usar `{{value}}`.
- **Zustand:** los selectores devuelven strings formateados, booleanos, números o referencias ya guardadas en el estado. Si un selector arma un array nuevo, va con `useShallow`. No se llaman hooks dentro de un selector. Ningún componente se suscribe a `s.game` entero (cambia a 10 Hz).
- **Números en pantalla:** `useFormat()`; floor (por defecto) para saldos y tasas, `'ceil'` para costos.
- **Engine:** las acciones, `updateUnlocks` y `updateProgress` devuelven la misma referencia si no cambia nada. Los desbloqueos y los hitos solo se agregan; **la única excepción es `bigCrunch`**, que vuelve `unlocked.*` al estado inicial (los hitos se conservan).
- **break_eternity:** `pow` no es exacto (usar `snapDecimal` antes de comparar o de hacer `floor`); `new Decimal('abc')` da 0 sin error.
- **Excepciones a "todo es Decimal":** niveles de constantes (`number` entero), `prestige.crunches` y `stats.playTimeSeconds` (`number`). Los reportes del simulador usan `number` (son metadatos de desarrollo, no valores del juego).
- **Formato:** antes de commitear, `npx prettier --write <archivos tocados>` — **solo los archivos tocados, nunca carpetas** (reescribe finales de línea).
- **Commits:** uno por tarea, en inglés estilo conventional commits, con `git add` de **rutas explícitas** (nunca `git add -A` ni `git add .`), terminado en:
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
- **Verificación global:** `npm test` (todo verde) y `npm run typecheck` (sin errores). El revisor verifica el commit con `git show --stat HEAD` y `git status`.

## Mapa de archivos

```
src/engine/
  conditions.ts        (+ .test.ts)    ← Tasks 1, 2  eras en secuencia, isMilestoneConditionMet
  progress.ts                          ← Task 2  usa isMilestoneConditionMet
  testing.ts                           ← Tasks 1, 4  eraResources, overrides de prestige
  content/types.ts                     ← Tasks 2, 4  MilestoneCondition, tipos de prestige
  content/ids.ts                       ← Task 4  CONSTANT_IDS, PERMANENT_UPGRADE_IDS
  content/generators.ts                ← Task 3  supernova cuesta oxígeno
  content/constants.ts                 ← Task 4  (nuevo)
  content/permanent-upgrades.ts        ← Task 4  (nuevo)
  content/prestige.ts                  ← Task 4  (nuevo) parámetros de ganancia y niveles
  content/index.ts, content.test.ts    ← Tasks 1, 3, 4
  state.ts                             ← Task 4  prestige, starsProduced, constantLevels
  validate.ts          (+ .test.ts)    ← Task 4
  tick.ts              (+ .test.ts)    ← Task 4  acumula starsProduced
  formulas.ts          (+ .test.ts)    ← Task 5  constantes, permanentes, offlineEfficiency, constantEffects
  prestige.ts          (+ .test.ts)    ← Tasks 6, 7  (nuevo) crunch y acciones de prestige
  invariants.test.ts                   ← Task 7
  playthrough.test.ts                  ← Task 8
  index.ts                             ← Tasks 2, 4–7
  sim/policy.ts        (+ .test.ts)    ← Task 8  (nuevo) política codiciosa
  sim/simulate.ts      (+ .test.ts)    ← Task 9  (nuevo)
  sim/targets.ts       (+ .test.ts)    ← Task 10 (nuevo) perfiles, objetivos, resumen
  sim/balance.test.ts                  ← Task 12 (nuevo) guardia de CI
scripts/balance.ts, balance-report.ts  ← Task 10 (nuevos)
docs/balance/report.json, report.html  ← Tasks 10, 11 (generados)
src/store/game-store.ts (+ .test.ts)   ← Tasks 1, 13
src/components/notice-host.tsx         ← Task 13
src/theme.ts                           ← Task 14  colores good/bad
src/app/(tabs)/_layout.tsx             ← Task 14  cuarta tab + badge
src/app/(tabs)/constants.tsx           ← Task 14 (nuevo)
src/screens/constants/                 ← Task 14 (nuevos) index, crunch-card, crunch-confirm,
                                                  constant-row, permanent-row, level (+ .test.ts)
src/i18n/es.json, en.json, i18n.test.ts ← Tasks 4, 13, 14
package.json, package-lock.json        ← Task 10  tsx + script "balance"
```

**Orden:** secuencial. Las Tasks 8–12 (simulador) y 13–14 (UI) no comparten archivos y podrían ir en worktrees paralelos, pero se hacen en secuencia por decisión del brainstorming (revisión más simple).

---

### Task 1: Eras en secuencia (pendiente de la revisión de Fase 2)

**Problema:** `updateUnlocks` agrega una era si se cumple su condición, aunque la anterior esté bloqueada: un estado con `heavyElement` abre `planet` sin pasar por `stellar`. El simulador de la Task 9 arranca escenarios a mitad de partida, así que esto se cierra antes.

**Archivos:**
- Modificar: `src/engine/conditions.ts`, `src/engine/testing.ts`, `src/engine/conditions.test.ts`, `src/engine/content/content.test.ts`, `src/engine/actions.test.ts`, `src/engine/progress.test.ts`, `src/store/game-store.test.ts`

- [ ] **Step 1: Helper de tests `eraResources`**

Agregar al final de `src/engine/testing.ts` (y sumar `ERAS`, `ERA_IDS`, `type EraId` al import de `./content`):

```ts
/**
 * Recursos mínimos para que estén desbloqueadas todas las eras hasta `era` inclusive, leídos
 * del contenido: los tests no dependen de los umbrales de balance.
 */
export function eraResources(era: EraId): Partial<Record<ResourceId, DecimalSource>> {
  const resources: Partial<Record<ResourceId, DecimalSource>> = {};
  for (const id of ERA_IDS.slice(0, ERA_IDS.indexOf(era) + 1)) {
    const unlock = ERAS[id].unlock;
    if (unlock.type === 'resourceAtLeast') resources[unlock.resource] = unlock.amount;
    else if (unlock.type !== 'always') throw new Error(`eraResources: unsupported unlock for ${id}`);
  }
  return resources;
}
```

El import de `./content` queda: `import { ERAS, ERA_IDS, type EraId, type GeneratorId, type ProjectId, type ResourceId, type UpgradeId } from './content';`

- [ ] **Step 2: Tests que fallan**

En `src/engine/content/content.test.ts`, dentro de `describe('content integrity')`:

```ts
  it('ERA_IDS is listed in era order (updateUnlocks relies on it)', () => {
    const orders = ERA_IDS.map((id) => ERAS[id].order);
    expect(orders).toEqual([...orders].sort((a, b) => a - b));
  });
```

En `src/engine/conditions.test.ts`, agregar `eraResources` al import de `./testing` y, dentro de `describe('era gating')`:

```ts
  it('does not unlock an era whose previous era is locked, even if its condition holds', () => {
    const s = makeState({ resources: { atom: 1e6, heavyElement: 1e6 } });
    expect(s.unlocked.eras).toEqual(['quantum']);
  });

  it('unlocks consecutive eras in the same pass', () => {
    expect(makeState({ resources: eraResources('planet') }).unlocked.eras).toEqual([
      'quantum',
      'nucleosynthesis',
      'stellar',
      'planet',
    ]);
  });
```

- [ ] **Step 3: Verificar que fallan**

Run: `npx jest src/engine/conditions.test.ts src/engine/content/content.test.ts`
Expected: FAIL en "does not unlock an era whose previous era is locked" (hoy da `['quantum', 'stellar', 'planet']`). El de orden de `ERA_IDS` pasa (documenta el supuesto).

- [ ] **Step 4: Implementación**

En `src/engine/conditions.ts`, agregar antes de `updateUnlocks`:

```ts
/**
 * Eras en secuencia: ERA_IDS está en orden (lo verifica content.test.ts) y una era solo se
 * agrega si la anterior ya está desbloqueada, en esta pasada o antes.
 */
function nextEras(state: GameState): readonly EraId[] {
  const current = state.unlocked.eras;
  const added: EraId[] = [];
  ERA_IDS.forEach((id, i) => {
    if (current.includes(id)) return;
    const previousOpen =
      i === 0 || current.includes(ERA_IDS[i - 1]) || added.includes(ERA_IDS[i - 1]);
    if (previousOpen && isConditionMet(state, ERAS[id].unlock)) added.push(id);
  });
  return added.length === 0 ? current : [...current, ...added];
}
```

y en `updateUnlocks` reemplazar la línea de `eras`:

```ts
  const eras = nextEras(state);
```

Actualizar el comentario de `updateUnlocks`: "Las eras se calculan primero y en secuencia (una era exige la anterior): un generador…".

- [ ] **Step 5: Arreglar los tests que salteaban eras**

`npx jest` va a marcar los tests que armaban estados con recursos de una era sin pasar por las anteriores. Reemplazos:

`src/engine/conditions.test.ts`:

```ts
  it('unlocks the planet era and its project with the first heavy element', () => {
    const stellar = eraResources('stellar');
    expect(makeState({ resources: { ...stellar, heavyElement: 0.5 } }).unlocked.projects).toEqual(
      [],
    );
    const s = makeState({ resources: eraResources('planet') });
    expect(s.unlocked.eras).toContain('planet');
    expect(s.unlocked.projects).toEqual(['rockyPlanet']);
    expect(s.unlocked.upgrades).toContain('rProcess');
  });
```

```ts
  it('unlocks supernovae at 10 stars inside the stellar era', () => {
    const stellar = eraResources('stellar');
    const s = makeState({ resources: { ...stellar, gas: 50, star: 10 } });
    expect(s.unlocked.generators).toEqual(
      expect.arrayContaining(['stellarCollapse', 'tripleAlpha', 'supernova']),
    );
    expect(makeState({ resources: { ...stellar, star: 9 } }).unlocked.generators).not.toContain(
      'supernova',
    );
  });
```

```ts
  it('gates stellar upgrades by era and generator count', () => {
    expect(makeState({ generators: { gasCloud: 5 } }).unlocked.upgrades).not.toContain(
      'jeansInstability',
    );
    expect(
      makeState({ resources: eraResources('stellar'), generators: { gasCloud: 5 } }).unlocked
        .upgrades,
    ).toContain('jeansInstability');
  });
```

`src/engine/actions.test.ts`: agregar `PROJECTS` (de `./content`) y `eraResources` (de `./testing`) a los imports, y reemplazar el `describe('buyProject')` completo:

```ts
describe('buyProject', () => {
  const cost = D(PROJECTS.rockyPlanet.cost.amount);
  const withHeavy = (amount: Decimal) =>
    makeState({ resources: { ...eraResources('planet'), heavyElement: amount } });

  it('spends the cost and records the project', () => {
    const s = withHeavy(cost);
    expect(canBuyProject(s, 'rockyPlanet')).toBe(true);
    const r = buyProject(s, 'rockyPlanet');
    expect(r.projects).toEqual(['rockyPlanet']);
    expect(r.resources.heavyElement.eq(0)).toBe(true);
  });

  it('can only be bought once', () => {
    const once = buyProject(withHeavy(cost.mul(3)), 'rockyPlanet');
    expect(canBuyProject(once, 'rockyPlanet')).toBe(false);
    expect(buyProject(once, 'rockyPlanet')).toBe(once);
  });

  it('returns the same state when unaffordable', () => {
    const s = withHeavy(cost.div(2));
    expect(canBuyProject(s, 'rockyPlanet')).toBe(false);
    expect(buyProject(s, 'rockyPlanet')).toBe(s);
  });

  it('returns the same state when the project is not unlocked yet', () => {
    const base = createInitialState();
    const rich = { ...base, resources: { ...base.resources, heavyElement: cost.mul(10) } };
    expect(rich.unlocked.projects).toEqual([]);
    expect(buyProject(rich, 'rockyPlanet')).toBe(rich);
  });

  it('tolerates floating-point noise', () => {
    const s = withHeavy(cost.mul(1 - 1e-12));
    expect(buyProject(s, 'rockyPlanet').projects).toEqual(['rockyPlanet']);
  });
});
```

(`Decimal` como tipo: `import { D, type Decimal } from './decimal';`.)

`src/engine/progress.test.ts` (sumar `PROJECTS` de `./content` y `eraResources` de `./testing`):

```ts
  it('buying the planet reaches the final milestone', () => {
    const s = makeState({
      resources: { ...eraResources('planet'), heavyElement: PROJECTS.rockyPlanet.cost.amount },
    });
    expect(s.milestones).toContain('stardust');
    expect(s.milestones).not.toContain('firstWorld');
    expect(buyProject(s, 'rockyPlanet').milestones).toContain('firstWorld');
  });
```

`src/store/game-store.test.ts` (import `PROJECTS` de `@/engine` y `eraResources` de `@/engine/testing`):

```ts
  it('buyProject delegates to the engine', () => {
    resetGameStore(
      makeState({
        resources: { ...eraResources('planet'), heavyElement: PROJECTS.rockyPlanet.cost.amount },
      }),
    );
    useGameStore.getState().buyProject('rockyPlanet');
    expect(useGameStore.getState().game.projects).toEqual(['rockyPlanet']);
  });
```

Si `npx jest` marca algún otro test que saltea eras, arreglarlo de la misma forma (`eraResources`), sin cambiar lo que verifica.

- [ ] **Step 6: Verificar**

Run: `npm test && npm run typecheck`
Expected: todo verde, typecheck limpio.

- [ ] **Step 7: Commit**

```bash
npx prettier --write src/engine/conditions.ts src/engine/testing.ts src/engine/conditions.test.ts src/engine/content/content.test.ts src/engine/actions.test.ts src/engine/progress.test.ts src/store/game-store.test.ts
git add src/engine/conditions.ts src/engine/testing.ts src/engine/conditions.test.ts src/engine/content/content.test.ts src/engine/actions.test.ts src/engine/progress.test.ts src/store/game-store.test.ts
git commit -m "feat(engine): unlock eras in sequence

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: `eraUnlocked` solo en hitos, por tipos (pendiente de la revisión de Fase 2)

**Archivos:**
- Modificar: `src/engine/content/types.ts`, `src/engine/conditions.ts`, `src/engine/progress.ts`, `src/engine/index.ts`, `src/engine/conditions.test.ts`

- [ ] **Step 1: Tests que fallan**

En `src/engine/conditions.test.ts`: cambiar el import a `import { isConditionMet, isMilestoneConditionMet, updateUnlocks, visibleResources } from './conditions';`, sumar `import type { Condition } from './content';`, borrar el test `it('eraUnlocked', …)` de `describe('isConditionMet')` y agregar:

```ts
describe('isMilestoneConditionMet', () => {
  it('eraUnlocked reads the unlocked eras', () => {
    const condition = { type: 'eraUnlocked', era: 'nucleosynthesis' } as const;
    expect(isMilestoneConditionMet(makeState(), condition)).toBe(false);
    expect(isMilestoneConditionMet(makeState({ resources: { hadron: 100 } }), condition)).toBe(
      true,
    );
  });

  it('delegates the common conditions to isConditionMet', () => {
    const s = makeState({ resources: { energy: 60 } });
    const condition = { type: 'resourceAtLeast', resource: 'energy', amount: 60 } as const;
    expect(isMilestoneConditionMet(s, condition)).toBe(isConditionMet(s, condition));
  });

  it('eraUnlocked is not a Condition: only milestones may use it', () => {
    // @ts-expect-error eraUnlocked solo existe en MilestoneCondition
    const invalid: Condition = { type: 'eraUnlocked', era: 'stellar' };
    expect(invalid.type).toBe('eraUnlocked');
  });
});
```

- [ ] **Step 2: Verificar que fallan**

Run: `npx jest src/engine/conditions.test.ts; npm run typecheck`
Expected: jest falla (`isMilestoneConditionMet` no existe) y typecheck marca la directiva `@ts-expect-error` sin usar.

- [ ] **Step 3: Implementación**

`src/engine/content/types.ts`: reemplazar el tipo `Condition` y `MilestoneDef.condition`:

```ts
export type Condition =
  | { type: 'always' }
  | { type: 'resourceAtLeast'; resource: ResourceId; amount: DecimalSource }
  | { type: 'generatorAtLeast'; generator: GeneratorId; count: DecimalSource }
  | { type: 'projectOwned'; project: ProjectId };

/**
 * Condición de un hito. Suma `eraUnlocked`, que lee `state.unlocked.eras` ya actualizado
 * (los hitos se evalúan después de updateUnlocks). No es parte de `Condition`, así que el
 * compilador impide usarla en el `unlock` de eras, generadores, mejoras o proyectos.
 */
export type MilestoneCondition = Condition | { type: 'eraUnlocked'; era: EraId };
```

y en `MilestoneDef`: `condition: MilestoneCondition;`

`src/engine/conditions.ts`: borrar el `case 'eraUnlocked'` de `isConditionMet`, sumar `type MilestoneCondition` al import de `./content`, y agregar:

```ts
export function isMilestoneConditionMet(state: GameState, condition: MilestoneCondition): boolean {
  return condition.type === 'eraUnlocked'
    ? state.unlocked.eras.includes(condition.era)
    : isConditionMet(state, condition);
}
```

`src/engine/progress.ts`: `import { isMilestoneConditionMet, updateUnlocks } from './conditions';` y en `updateMilestones` usar `isMilestoneConditionMet(state, MILESTONES[id].condition)`.

`src/engine/index.ts`: `export { isConditionMet, isMilestoneConditionMet, updateUnlocks, visibleResources } from './conditions';`

- [ ] **Step 4: Verificar**

Run: `npm test && npm run typecheck`
Expected: verde y limpio.

- [ ] **Step 5: Commit**

```bash
npx prettier --write src/engine/content/types.ts src/engine/conditions.ts src/engine/progress.ts src/engine/index.ts src/engine/conditions.test.ts
git add src/engine/content/types.ts src/engine/conditions.ts src/engine/progress.ts src/engine/index.ts src/engine/conditions.test.ts
git commit -m "refactor(engine): restrict eraUnlocked to milestone conditions by type

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: La supernova cuesta oxígeno (balance, pendiente de la revisión de Fase 2)

**Archivos:**
- Modificar: `src/engine/content/generators.ts`, `src/engine/content/content.test.ts`, `src/engine/conditions.test.ts`

- [ ] **Step 1: Test que falla**

En `src/engine/content/content.test.ts`, dentro de `describe('content integrity')`:

```ts
  it('every resource is spent by some generator or project (no dead-end resources)', () => {
    const spent = new Set([
      ...GENERATOR_IDS.map((id) => GENERATORS[id].cost.resource),
      ...PROJECT_IDS.map((id) => PROJECTS[id].cost.resource),
    ]);
    expect(RESOURCE_IDS.filter((id) => !spent.has(id))).toEqual([]);
  });
```

- [ ] **Step 2: Verificar que falla**

Run: `npx jest src/engine/content/content.test.ts`
Expected: FAIL con `['oxygen']`.

- [ ] **Step 3: Implementación**

`src/engine/content/generators.ts`, `supernova`:

```ts
  supernova: {
    id: 'supernova',
    era: 'stellar',
    cost: { resource: 'oxygen', base: 20, growth: 1.25 },
    produces: { resource: 'heavyElement', perSecond: 0.05 },
    unlock: { type: 'resourceAtLeast', resource: 'oxygen', amount: 10 },
  },
```

`src/engine/conditions.test.ts`, reemplazar el test de supernovas:

```ts
  it('unlocks supernovae at 10 oxygen inside the stellar era', () => {
    const stellar = eraResources('stellar');
    const s = makeState({ resources: { ...stellar, gas: 50, star: 2, oxygen: 10 } });
    expect(s.unlocked.generators).toEqual(
      expect.arrayContaining(['stellarCollapse', 'tripleAlpha', 'supernova']),
    );
    expect(makeState({ resources: { ...stellar, oxygen: 9 } }).unlocked.generators).not.toContain(
      'supernova',
    );
  });
```

- [ ] **Step 4: Verificar**

Run: `npm test && npm run typecheck`
Expected: verde. `playthrough.test.ts` sigue llegando al planeta (la cadena es la misma, más larga en un eslabón). Si se pasa de `MAX_STEPS`, reportarlo con el mensaje de `describeStuck` (no subir el tope sin avisar).

- [ ] **Step 5: Commit**

```bash
npx prettier --write src/engine/content/generators.ts src/engine/content/content.test.ts src/engine/conditions.test.ts
git add src/engine/content/generators.ts src/engine/content/content.test.ts src/engine/conditions.test.ts
git commit -m "feat(content): supernovae cost oxygen, making the stellar chain linear

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Estado y contenido de prestige

**Archivos:**
- Crear: `src/engine/content/constants.ts`, `src/engine/content/permanent-upgrades.ts`, `src/engine/content/prestige.ts`
- Modificar: `src/engine/content/ids.ts`, `src/engine/content/types.ts`, `src/engine/content/index.ts`, `src/engine/content/content.test.ts`, `src/engine/state.ts`, `src/engine/validate.ts`, `src/engine/validate.test.ts`, `src/engine/tick.ts`, `src/engine/tick.test.ts`, `src/engine/testing.ts`, `src/engine/conditions.test.ts`, `src/engine/index.ts`, `src/i18n/i18n.test.ts`, `src/i18n/es.json`, `src/i18n/en.json`

- [ ] **Step 1: Ids y tipos**

Agregar al final de `src/engine/content/ids.ts`:

```ts
/** Constantes fundamentales, en orden de desbloqueo (cada una exige la anterior). */
export const CONSTANT_IDS = ['gravity', 'fineStructure', 'darkEnergy'] as const;
export type ConstantId = (typeof CONSTANT_IDS)[number];

export const PERMANENT_UPGRADE_IDS = [
  'quantumFoam',
  'cosmicInheritance',
  'primordialEchoes',
  'baryonSea',
  'stellarNurseries',
  'eternalInflation',
  'singularityResonance',
] as const;
export type PermanentUpgradeId = (typeof PERMANENT_UPGRADE_IDS)[number];
```

Agregar al final de `src/engine/content/types.ts` (sumar `ConstantId` y `PermanentUpgradeId` al import de `./ids`):

```ts
/** Efecto de una constante; vale `perLevel ^ nivel` (nivel 0 = sin efecto). */
export type ConstantEffect =
  | {
      type: 'generatorRate' | 'generatorCost';
      generators: readonly GeneratorId[];
      perLevel: number;
    }
  | { type: 'offlineEfficiency'; perLevel: number };

export interface ConstantDef {
  id: ConstantId;
  /** Singularidades para desbloquearla. */
  unlockCost: DecimalSource;
  effects: readonly ConstantEffect[];
}

export type PermanentEffect =
  | { type: 'eraMultiplier'; era: EraId; factor: DecimalSource }
  | { type: 'globalMultiplier'; factor: DecimalSource }
  | { type: 'tapMultiplier'; factor: DecimalSource }
  | { type: 'singularityMultiplier'; factor: DecimalSource }
  /** Cada universo nuevo (después de un Big Crunch) arranca con estos generadores. */
  | { type: 'startingGenerators'; generator: GeneratorId; count: DecimalSource };

/** Compra única en Singularidades; sobrevive al Big Crunch. */
export interface PermanentUpgradeDef {
  id: PermanentUpgradeId;
  cost: DecimalSource;
  effect: PermanentEffect;
}
```

- [ ] **Step 2: Contenido**

`src/engine/content/constants.ts`:

```ts
import type { ConstantId } from './ids';
import type { ConstantDef } from './types';

/** Trade-offs del spec (sección 3.3). Nivel positivo: el primer efecto ayuda y el segundo cuesta. */
export const CONSTANTS: Readonly<Record<ConstantId, Readonly<ConstantDef>>> = {
  gravity: {
    id: 'gravity',
    unlockCost: 1,
    effects: [
      { type: 'generatorRate', generators: ['stellarCollapse', 'supernova'], perLevel: 1.25 },
      { type: 'generatorRate', generators: ['tripleAlpha', 'oxygenFusion'], perLevel: 0.85 },
    ],
  },
  fineStructure: {
    id: 'fineStructure',
    unlockCost: 5,
    effects: [
      { type: 'generatorRate', generators: ['tripleAlpha', 'oxygenFusion'], perLevel: 1.2 },
      { type: 'generatorCost', generators: ['recombination'], perLevel: 1.3 },
    ],
  },
  /** El beneficio (offline) recién se usa en la Fase 4; hasta entonces solo pesa su costo. */
  darkEnergy: {
    id: 'darkEnergy',
    unlockCost: 15,
    effects: [
      { type: 'offlineEfficiency', perLevel: 1.25 },
      { type: 'generatorRate', generators: ['gasCloud', 'stellarCollapse'], perLevel: 0.88 },
    ],
  },
};
```

`src/engine/content/permanent-upgrades.ts`:

```ts
import type { PermanentUpgradeId } from './ids';
import type { PermanentUpgradeDef } from './types';

export const PERMANENT_UPGRADES: Readonly<
  Record<PermanentUpgradeId, Readonly<PermanentUpgradeDef>>
> = {
  quantumFoam: {
    id: 'quantumFoam',
    cost: 1,
    effect: { type: 'eraMultiplier', era: 'quantum', factor: 3 },
  },
  cosmicInheritance: {
    id: 'cosmicInheritance',
    cost: 3,
    effect: { type: 'startingGenerators', generator: 'fluctuation', count: 10 },
  },
  primordialEchoes: {
    id: 'primordialEchoes',
    cost: 3,
    effect: { type: 'tapMultiplier', factor: 5 },
  },
  baryonSea: {
    id: 'baryonSea',
    cost: 10,
    effect: { type: 'eraMultiplier', era: 'nucleosynthesis', factor: 3 },
  },
  stellarNurseries: {
    id: 'stellarNurseries',
    cost: 30,
    effect: { type: 'eraMultiplier', era: 'stellar', factor: 3 },
  },
  eternalInflation: {
    id: 'eternalInflation',
    cost: 60,
    effect: { type: 'globalMultiplier', factor: 2 },
  },
  singularityResonance: {
    id: 'singularityResonance',
    cost: 100,
    effect: { type: 'singularityMultiplier', factor: 1.5 },
  },
};
```

`src/engine/content/prestige.ts`:

```ts
import type { DecimalSource } from '../decimal';
import type { ResourceId } from './ids';

/** Ganancia del Big Crunch: floor(k · producido^p · multiplicadores permanentes). */
export const SINGULARITY_GAIN: { readonly k: DecimalSource; readonly p: DecimalSource } = {
  k: 1,
  p: 0.5,
};

/** Recurso cuya producción en el universo actual da Singularidades (stats.starsProduced). */
export const PRESTIGE_RESOURCE: ResourceId = 'star';

/** Rango de nivel de cada constante (enteros). */
export const CONSTANT_LEVELS = { min: -3, max: 3 } as const;

/** Eficiencia offline sin constantes (la usa la Fase 4). */
export const OFFLINE_EFFICIENCY_BASE: DecimalSource = 1;
```

`src/engine/content/index.ts`, agregar:

```ts
export { CONSTANTS } from './constants';
export { PERMANENT_UPGRADES } from './permanent-upgrades';
export {
  CONSTANT_LEVELS,
  OFFLINE_EFFICIENCY_BASE,
  PRESTIGE_RESOURCE,
  SINGULARITY_GAIN,
} from './prestige';
```

- [ ] **Step 3: Tests de integridad que fallan**

En `src/engine/content/content.test.ts`, sumar al import de `./index`: `CONSTANTS, CONSTANT_IDS, CONSTANT_LEVELS, PERMANENT_UPGRADES, PERMANENT_UPGRADE_IDS, SINGULARITY_GAIN`, y agregar:

```ts
describe('prestige content', () => {
  /** Un efecto ayuda si sube una tasa o baja un costo. */
  const helps = (type: string, factor: number) =>
    type === 'generatorCost' ? factor < 1 : factor > 1;

  it('constants are keyed by id and cost strictly more in unlock order', () => {
    let previous = D(0);
    for (const id of CONSTANT_IDS) {
      expect(CONSTANTS[id].id).toBe(id);
      const cost = D(CONSTANTS[id].unlockCost);
      expect(cost.gt(previous)).toBe(true);
      previous = cost;
    }
  });

  it('every constant is a trade-off: at level +1 it helps something and hurts something', () => {
    for (const id of CONSTANT_IDS) {
      const effects = CONSTANTS[id].effects;
      expect(effects.some((e) => helps(e.type, e.perLevel))).toBe(true);
      expect(effects.some((e) => !helps(e.type, e.perLevel))).toBe(true);
      for (const e of effects) {
        expect(e.perLevel).toBeGreaterThan(0);
        expect(e.perLevel).not.toBe(1);
        if (e.type !== 'offlineEfficiency') expect(e.generators.length).toBeGreaterThan(0);
      }
    }
  });

  it('permanent upgrades are keyed by id, cost something and only help', () => {
    for (const id of PERMANENT_UPGRADE_IDS) {
      const def = PERMANENT_UPGRADES[id];
      expect(def.id).toBe(id);
      expect(D(def.cost).gt(0)).toBe(true);
      const effect = def.effect;
      if (effect.type === 'startingGenerators') expect(D(effect.count).gt(0)).toBe(true);
      else expect(D(effect.factor).gt(1)).toBe(true);
    }
  });

  it('constant levels are a symmetric-ish integer range around 0', () => {
    expect(Number.isInteger(CONSTANT_LEVELS.min)).toBe(true);
    expect(Number.isInteger(CONSTANT_LEVELS.max)).toBe(true);
    expect(CONSTANT_LEVELS.min).toBeLessThan(0);
    expect(CONSTANT_LEVELS.max).toBeGreaterThan(0);
  });

  it('the singularity gain grows with production but sublinearly', () => {
    expect(D(SINGULARITY_GAIN.k).gt(0)).toBe(true);
    expect(D(SINGULARITY_GAIN.p).gt(0)).toBe(true);
    expect(D(SINGULARITY_GAIN.p).lte(1)).toBe(true);
  });
});
```

Run: `npx jest src/engine/content/content.test.ts`
Expected: PASS (el contenido ya existe; estos tests fijan sus reglas). Si alguno falla, el contenido del Step 2 está mal copiado.

- [ ] **Step 4: Tests de estado que fallan**

En `src/engine/conditions.test.ts`, dentro de `describe('createInitialState')`:

```ts
  it('starts with an empty prestige and no stars produced', () => {
    const s = createInitialState();
    expect(s.stats.starsProduced.eq(0)).toBe(true);
    expect(s.prestige.singularities.eq(0)).toBe(true);
    expect(s.prestige.totalSingularities.eq(0)).toBe(true);
    expect(s.prestige.crunches).toBe(0);
    expect(s.prestige.constants.active).toEqual({ gravity: 0, fineStructure: 0, darkEnergy: 0 });
    expect(s.prestige.constants.pending).toEqual({ gravity: 0, fineStructure: 0, darkEnergy: 0 });
    expect(s.prestige.unlockedConstants).toEqual([]);
    expect(s.prestige.permanentUpgrades).toEqual([]);
  });
```

En `src/engine/tick.test.ts`:

```ts
  it('accumulates the stars produced in this universe', () => {
    const { state } = tick(makeState({ generators: { stellarCollapse: 10 } }), 2);
    expect(state.stats.starsProduced.toNumber()).toBeCloseTo(state.resources.star.toNumber());
    expect(state.stats.starsProduced.gt(0)).toBe(true);
  });

  it('keeps counting stars that were spent', () => {
    const s = makeState({ generators: { stellarCollapse: 10 }, starsProduced: 5 });
    const { state } = tick(s, 2);
    expect(state.stats.starsProduced.toNumber()).toBeCloseTo(5 + state.resources.star.toNumber());
  });
```

En `src/engine/validate.test.ts`:

```ts
  it('rejects invalid prestige numbers', () => {
    const base = createInitialState();
    const withPrestige = (patch: Partial<typeof base.prestige>) => ({
      ...base,
      prestige: { ...base.prestige, ...patch },
    });
    expect(isStateValid(withPrestige({ singularities: D(-1) }))).toBe(false);
    expect(isStateValid(withPrestige({ totalSingularities: D(NaN) }))).toBe(false);
    expect(isStateValid(withPrestige({ crunches: 1.5 }))).toBe(false);
    expect(isStateValid(withPrestige({ crunches: -1 }))).toBe(false);
  });

  it('rejects constant levels that are not integers in range', () => {
    const base = createInitialState();
    const withActive = (gravity: number) => ({
      ...base,
      prestige: {
        ...base.prestige,
        constants: { ...base.prestige.constants, active: { ...base.prestige.constants.active, gravity } },
      },
    });
    expect(isStateValid(withActive(3))).toBe(true);
    expect(isStateValid(withActive(4))).toBe(false);
    expect(isStateValid(withActive(0.5))).toBe(false);
    expect(isStateValid(withActive(NaN))).toBe(false);
  });

  it('rejects an invalid starsProduced', () => {
    const base = createInitialState();
    expect(isStateValid({ ...base, stats: { ...base.stats, starsProduced: D(-1) } })).toBe(false);
  });
```

Run: `npx jest src/engine/conditions.test.ts src/engine/tick.test.ts src/engine/validate.test.ts`
Expected: FAIL (no existen `prestige` ni `starsProduced`; typecheck también falla).

- [ ] **Step 5: Implementación del estado**

`src/engine/state.ts` completo:

```ts
import { D, type Decimal } from './decimal';
import {
  CONSTANT_IDS,
  GENERATOR_IDS,
  RESOURCE_IDS,
  type ConstantId,
  type EraId,
  type GeneratorId,
  type MilestoneId,
  type PermanentUpgradeId,
  type ProjectId,
  type ResourceId,
  type UpgradeId,
} from './content';
import { updateProgress } from './progress';

/** Lo que sobrevive al Big Crunch (además de los hitos). */
export interface PrestigeState {
  /** Singularidades disponibles para gastar. */
  singularities: Decimal;
  /** Singularidades ganadas en total (estadística; nunca baja). */
  totalSingularities: Decimal;
  /** Cantidad de Big Crunches (number: contador, no valor del juego). */
  crunches: number;
  /**
   * Niveles enteros de las constantes. `active` rige el universo actual; `pending` es lo que
   * eligió el jugador y pasa a `active` en el próximo Big Crunch.
   */
  constants: {
    active: Readonly<Record<ConstantId, number>>;
    pending: Readonly<Record<ConstantId, number>>;
  };
  unlockedConstants: readonly ConstantId[];
  permanentUpgrades: readonly PermanentUpgradeId[];
}

export interface GameState {
  resources: Record<ResourceId, Decimal>;
  /** Cantidad comprada de cada generador. */
  generators: Record<GeneratorId, Decimal>;
  /** Mejoras compradas (de una sola compra). */
  upgrades: readonly UpgradeId[];
  /** Proyectos completados (de una sola compra). */
  projects: readonly ProjectId[];
  /** Hitos alcanzados, en orden de alcance; nunca se quitan (sobreviven al Big Crunch). */
  milestones: readonly MilestoneId[];
  /**
   * Ids ya revelados al jugador; nunca se quitan dentro de un universo (el Big Crunch los
   * vuelve al estado inicial). Orden de descubrimiento, no de contenido: la UI debe iterar
   * los *_IDS y filtrar con includes.
   */
  unlocked: {
    eras: readonly EraId[];
    generators: readonly GeneratorId[];
    upgrades: readonly UpgradeId[];
    projects: readonly ProjectId[];
  };
  /** Estadísticas del universo actual (se resetean en el Big Crunch). */
  stats: {
    /** number a propósito: metadato, no valor del juego. */
    playTimeSeconds: number;
    /** Producción acumulada de PRESTIGE_RESOURCE en este universo (aunque se haya gastado). */
    starsProduced: Decimal;
  };
  prestige: PrestigeState;
}

function zeroRecord<K extends string>(ids: readonly K[]): Record<K, Decimal> {
  return Object.fromEntries(ids.map((id) => [id, D(0)])) as Record<K, Decimal>;
}

/** Niveles de constantes completos: los que falten valen 0. */
export function constantLevels(
  levels: Partial<Record<ConstantId, number>> = {},
): Record<ConstantId, number> {
  return Object.fromEntries(CONSTANT_IDS.map((id) => [id, levels[id] ?? 0])) as Record<
    ConstantId,
    number
  >;
}

export function createInitialPrestige(): PrestigeState {
  return {
    singularities: D(0),
    totalSingularities: D(0),
    crunches: 0,
    constants: { active: constantLevels(), pending: constantLevels() },
    unlockedConstants: [],
    permanentUpgrades: [],
  };
}

export function createInitialState(): GameState {
  return updateProgress({
    resources: zeroRecord(RESOURCE_IDS),
    generators: zeroRecord(GENERATOR_IDS),
    upgrades: [],
    projects: [],
    milestones: [],
    unlocked: { eras: [], generators: [], upgrades: [], projects: [] },
    stats: { playTimeSeconds: 0, starsProduced: D(0) },
    prestige: createInitialPrestige(),
  });
}
```

`src/engine/validate.ts` completo:

```ts
import { CONSTANT_LEVELS } from './content';
import { isValidDecimal, type Decimal } from './decimal';
import type { GameState } from './state';

function allValidAndNonNegative(values: Decimal[]): boolean {
  return values.every((v) => isValidDecimal(v) && v.gte(0));
}

function levelsValid(levels: Readonly<Record<string, number>>): boolean {
  return Object.values(levels).every(
    (l) => Number.isInteger(l) && l >= CONSTANT_LEVELS.min && l <= CONSTANT_LEVELS.max,
  );
}

/** Invariantes: ningún número del juego es NaN, infinito o negativo; niveles enteros en rango. */
export function isStateValid(state: GameState): boolean {
  const { prestige } = state;
  return (
    allValidAndNonNegative(Object.values(state.resources)) &&
    allValidAndNonNegative(Object.values(state.generators)) &&
    allValidAndNonNegative([
      state.stats.starsProduced,
      prestige.singularities,
      prestige.totalSingularities,
    ]) &&
    Number.isFinite(state.stats.playTimeSeconds) &&
    state.stats.playTimeSeconds >= 0 &&
    Number.isInteger(prestige.crunches) &&
    prestige.crunches >= 0 &&
    levelsValid(prestige.constants.active) &&
    levelsValid(prestige.constants.pending)
  );
}
```

`src/engine/tick.ts`: reemplazar el loop y el `updateProgress` (sumar `PRESTIGE_RESOURCE` al import de `./content`):

```ts
  const resources = { ...state.resources };
  let starsProduced = state.stats.starsProduced;
  for (const id of GENERATOR_IDS) {
    const target = GENERATORS[id].produces.resource;
    const produced = productionPerSecond(state, id).mul(dtSeconds);
    resources[target] = resources[target].add(produced);
    if (target === PRESTIGE_RESOURCE) starsProduced = starsProduced.add(produced);
  }

  const next = updateProgress({
    ...state,
    resources,
    stats: {
      playTimeSeconds: state.stats.playTimeSeconds + dtSeconds,
      starsProduced,
    },
  });
```

`src/engine/testing.ts`: ampliar `StateOverrides` y `makeState`:

```ts
export interface StateOverrides {
  resources?: Partial<Record<ResourceId, DecimalSource>>;
  generators?: Partial<Record<GeneratorId, DecimalSource>>;
  upgrades?: UpgradeId[];
  projects?: ProjectId[];
  starsProduced?: DecimalSource;
  prestige?: Partial<PrestigeState>;
}
```

y en el `return updateProgress({...})` de `makeState`, agregar:

```ts
    stats: {
      ...base.stats,
      starsProduced: D(overrides.starsProduced ?? base.stats.starsProduced),
    },
    prestige: { ...base.prestige, ...overrides.prestige },
```

(con `import { createInitialState, type GameState, type PrestigeState } from './state';`).

`src/engine/index.ts`: reemplazar la línea de `state`:

```ts
export {
  constantLevels,
  createInitialPrestige,
  createInitialState,
  type GameState,
  type PrestigeState,
} from './state';
```

- [ ] **Step 6: i18n de los nombres del contenido nuevo**

`src/i18n/i18n.test.ts`: sumar `CONSTANT_IDS` y `PERMANENT_UPGRADE_IDS` al import de `../engine` y al array `contentKeys`:

```ts
  ...CONSTANT_IDS.flatMap((id) => [`constant.${id}.name`, `constant.${id}.description`]),
  ...PERMANENT_UPGRADE_IDS.flatMap((id) => [
    `permanent.${id}.name`,
    `permanent.${id}.description`,
  ]),
```

Con la herramienta **Edit**, en `src/i18n/es.json` reemplazar `  "universe": {\n    "tap"` por los bloques nuevos seguidos de lo mismo:

```json
  "constant": {
    "gravity": {
      "name": "Gravedad (G)",
      "description": "Más fuerte: las nubes colapsan antes en estrellas, pero estas viven menos y fusionan menos."
    },
    "fineStructure": {
      "name": "Estructura fina (α)",
      "description": "Más alta: la fusión es más eficiente, pero los átomos son menos estables y la recombinación cuesta más."
    },
    "darkEnergy": {
      "name": "Energía oscura (Λ)",
      "description": "Más alta: el universo se expande más rápido y rinde más mientras no estás, pero las estructuras tardan más en formarse."
    }
  },
  "permanent": {
    "quantumFoam": {
      "name": "Espuma cuántica",
      "description": "El vacío recuerda el universo anterior: la Era cuántica produce el triple."
    },
    "cosmicInheritance": {
      "name": "Herencia cósmica",
      "description": "Cada universo nuevo arranca con 10 fluctuaciones cuánticas."
    },
    "primordialEchoes": {
      "name": "Ecos primordiales",
      "description": "Cada toque genera cinco veces más energía."
    },
    "baryonSea": {
      "name": "Mar de bariones",
      "description": "La nucleosíntesis y la recombinación producen el triple."
    },
    "stellarNurseries": {
      "name": "Cunas estelares",
      "description": "La Era estelar produce el triple."
    },
    "eternalInflation": {
      "name": "Inflación eterna",
      "description": "Todos los generadores producen el doble."
    },
    "singularityResonance": {
      "name": "Resonancia de la singularidad",
      "description": "Cada Big Crunch da un 50 % más de Singularidades."
    }
  },
  "universe": {
    "tap"
```

Y en `src/i18n/en.json`, el mismo reemplazo con:

```json
  "constant": {
    "gravity": {
      "name": "Gravity (G)",
      "description": "Stronger: clouds collapse into stars sooner, but stars live shorter lives and fuse less."
    },
    "fineStructure": {
      "name": "Fine structure (α)",
      "description": "Higher: fusion is more efficient, but atoms are less stable and recombination costs more."
    },
    "darkEnergy": {
      "name": "Dark energy (Λ)",
      "description": "Higher: the universe expands faster and yields more while you are away, but structures take longer to form."
    }
  },
  "permanent": {
    "quantumFoam": {
      "name": "Quantum foam",
      "description": "The vacuum remembers the previous universe: the quantum era produces three times as much."
    },
    "cosmicInheritance": {
      "name": "Cosmic inheritance",
      "description": "Every new universe starts with 10 quantum fluctuations."
    },
    "primordialEchoes": {
      "name": "Primordial echoes",
      "description": "Each tap generates five times as much energy."
    },
    "baryonSea": {
      "name": "Baryon sea",
      "description": "Nucleosynthesis and recombination produce three times as much."
    },
    "stellarNurseries": {
      "name": "Stellar nurseries",
      "description": "The stellar era produces three times as much."
    },
    "eternalInflation": {
      "name": "Eternal inflation",
      "description": "Every generator produces twice as much."
    },
    "singularityResonance": {
      "name": "Singularity resonance",
      "description": "Each Big Crunch yields 50% more Singularities."
    }
  },
  "universe": {
    "tap"
```

(Las descripciones repiten los factores del contenido: si la Task 11 cambia un factor, actualiza el texto en ambos idiomas.)

- [ ] **Step 7: Verificar**

Run: `npm test && npm run typecheck`
Expected: verde y limpio.

- [ ] **Step 8: Commit**

```bash
npx prettier --write src/engine/content/ids.ts src/engine/content/types.ts src/engine/content/constants.ts src/engine/content/permanent-upgrades.ts src/engine/content/prestige.ts src/engine/content/index.ts src/engine/content/content.test.ts src/engine/state.ts src/engine/validate.ts src/engine/validate.test.ts src/engine/tick.ts src/engine/tick.test.ts src/engine/testing.ts src/engine/conditions.test.ts src/engine/index.ts src/i18n/i18n.test.ts
git add src/engine/content/ids.ts src/engine/content/types.ts src/engine/content/constants.ts src/engine/content/permanent-upgrades.ts src/engine/content/prestige.ts src/engine/content/index.ts src/engine/content/content.test.ts src/engine/state.ts src/engine/validate.ts src/engine/validate.test.ts src/engine/tick.ts src/engine/tick.test.ts src/engine/testing.ts src/engine/conditions.test.ts src/engine/index.ts src/i18n/i18n.test.ts src/i18n/es.json src/i18n/en.json
git commit -m "feat(engine): add prestige state, constants and permanent upgrades content

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

(Prettier no se corre sobre los JSON: se editaron a mano con el formato existente.)

---

### Task 5: Fórmulas con constantes y mejoras permanentes

**Archivos:**
- Modificar: `src/engine/formulas.ts`, `src/engine/formulas.test.ts`, `src/engine/index.ts`

- [ ] **Step 1: Tests que fallan**

Agregar al final de `src/engine/formulas.test.ts` (ampliar imports: de `./formulas` también `constantEffects, constantFactor, levelFactor, offlineEfficiency`; de `./content` `CONSTANTS, CONSTANT_IDS, PERMANENT_UPGRADES, GENERATOR_IDS, GENERATORS, type ConstantId, type PermanentUpgradeId`; de `./state` `constantLevels`):

```ts
const withActive = (levels: Partial<Record<ConstantId, number>>) =>
  makeState({
    prestige: { constants: { active: constantLevels(levels), pending: constantLevels() } },
  });

describe('levelFactor', () => {
  it('is perLevel^level, exactly 1 at level 0 and without pow noise', () => {
    expect(levelFactor(1.25, 0).eq(1)).toBe(true);
    expect(levelFactor(1.25, 3).toNumber()).toBe(1.953125);
    expect(levelFactor(2, -3).toNumber()).toBe(0.125);
  });
});

describe('constants', () => {
  const cases = CONSTANT_IDS.flatMap((id) => [-3, 0, 3].map((level) => [id, level] as const));

  it.each(cases)('%s at level %i applies perLevel^level to each effect', (id, level) => {
    const s = withActive({ [id]: level });
    const base = makeState();
    for (const e of CONSTANTS[id].effects) {
      const expected = e.perLevel ** level;
      if (e.type === 'offlineEfficiency') {
        expect(offlineEfficiency(s).toNumber()).toBeCloseTo(expected, 10);
        continue;
      }
      for (const g of e.generators) {
        const value =
          e.type === 'generatorRate'
            ? generatorMultiplier(s, g)
            : generatorCost(s, g).div(generatorCost(base, g));
        expect(value.toNumber()).toBeCloseTo(expected, 10);
      }
    }
  });

  it('only touches the generators its effects name', () => {
    const s = withActive({ gravity: 3 });
    const touched = new Set(
      CONSTANTS.gravity.effects.flatMap((e) => (e.type === 'offlineEfficiency' ? [] : e.generators)),
    );
    for (const g of GENERATOR_IDS.filter((id) => !touched.has(id))) {
      expect(constantFactor(s, g, 'generatorRate').eq(1)).toBe(true);
    }
  });

  it('gravity +3 speeds up star formation and slows down fusion', () => {
    const s = withActive({ gravity: 3 });
    expect(generatorMultiplier(s, 'stellarCollapse').gt(1)).toBe(true);
    expect(generatorMultiplier(s, 'tripleAlpha').lt(1)).toBe(true);
  });

  it('fine structure +3 makes recombination more expensive', () => {
    const s = withActive({ fineStructure: 3 });
    expect(generatorCost(s, 'recombination').gt(generatorCost(makeState(), 'recombination'))).toBe(
      true,
    );
  });

  it('pending levels do not affect the current universe', () => {
    const s = makeState({
      prestige: {
        constants: { active: constantLevels(), pending: constantLevels({ gravity: 3 }) },
      },
    });
    expect(generatorMultiplier(s, 'stellarCollapse').eq(1)).toBe(true);
  });

  it('offline efficiency is the base without dark energy', () => {
    expect(offlineEfficiency(makeState()).eq(1)).toBe(true);
  });
});

describe('constantEffects', () => {
  it('lists every effect with its factor and whether it helps', () => {
    const effects = constantEffects('fineStructure', 2);
    expect(effects).toHaveLength(CONSTANTS.fineStructure.effects.length);
    const rate = effects.find((e) => e.type === 'generatorRate')!;
    const cost = effects.find((e) => e.type === 'generatorCost')!;
    expect(rate.beneficial).toBe(true);
    expect(cost.beneficial).toBe(false);
    expect(rate.neutral).toBe(false);
  });

  it('flips at negative levels and is neutral at 0', () => {
    expect(constantEffects('fineStructure', -2).find((e) => e.type === 'generatorCost')!.beneficial).toBe(true);
    expect(constantEffects('gravity', 0).every((e) => e.neutral && !e.beneficial)).toBe(true);
  });
});

describe('permanent upgrades', () => {
  const factorOf = (id: PermanentUpgradeId): number => {
    const effect = PERMANENT_UPGRADES[id].effect;
    if (!('factor' in effect)) throw new Error(`${id} has no factor`);
    return D(effect.factor).toNumber();
  };
  const owning = (...ids: PermanentUpgradeId[]) =>
    makeState({ prestige: { permanentUpgrades: ids } });

  it('an era multiplier affects only the generators of that era', () => {
    const s = owning('quantumFoam');
    for (const id of GENERATOR_IDS) {
      const expected = GENERATORS[id].era === 'quantum' ? factorOf('quantumFoam') : 1;
      expect(generatorMultiplier(s, id).toNumber()).toBeCloseTo(expected);
    }
  });

  it('the global multiplier affects every generator', () => {
    const s = owning('eternalInflation');
    for (const id of GENERATOR_IDS) {
      expect(generatorMultiplier(s, id).toNumber()).toBeCloseTo(factorOf('eternalInflation'));
    }
  });

  it('stacks with upgrades and constants', () => {
    const s = makeState({
      upgrades: ['strongerFluctuations'],
      prestige: { permanentUpgrades: ['quantumFoam', 'eternalInflation'] },
    });
    expect(generatorMultiplier(s, 'fluctuation').toNumber()).toBeCloseTo(
      2 * factorOf('quantumFoam') * factorOf('eternalInflation'),
    );
  });

  it('multiplies the tap', () => {
    expect(tapValue(owning('primordialEchoes')).toNumber()).toBeCloseTo(
      factorOf('primordialEchoes'),
    );
  });
});
```

Run: `npx jest src/engine/formulas.test.ts`
Expected: FAIL (funciones nuevas inexistentes).

- [ ] **Step 2: Implementación**

`src/engine/formulas.ts` completo:

```ts
import { D, snapDecimal, type Decimal } from './decimal';
import {
  CONSTANTS,
  CONSTANT_IDS,
  GENERATORS,
  GENERATOR_IDS,
  OFFLINE_EFFICIENCY_BASE,
  PERMANENT_UPGRADES,
  TAP_BASE,
  UPGRADES,
  type ConstantEffect,
  type ConstantId,
  type GeneratorId,
  type ResourceId,
} from './content';
import type { GameState } from './state';

/** perLevel^level, sin ruido de pow; 1 exacto en el nivel 0. */
export function levelFactor(perLevel: number, level: number): Decimal {
  return level === 0 ? D(1) : snapDecimal(D(perLevel).pow(level));
}

/** Producto de los efectos `kind` de las constantes ACTIVAS sobre un generador. */
export function constantFactor(
  state: GameState,
  generator: GeneratorId,
  kind: 'generatorRate' | 'generatorCost',
): Decimal {
  let acc = D(1);
  for (const id of CONSTANT_IDS) {
    const level = state.prestige.constants.active[id];
    if (level === 0) continue;
    for (const effect of CONSTANTS[id].effects) {
      if (effect.type === kind && effect.generators.includes(generator)) {
        acc = acc.mul(levelFactor(effect.perLevel, level));
      }
    }
  }
  return acc;
}

/** Multiplicador de las mejoras permanentes sobre un generador (por era y global). */
export function permanentGeneratorMultiplier(state: GameState, id: GeneratorId): Decimal {
  const era = GENERATORS[id].era;
  return state.prestige.permanentUpgrades.reduce((acc, upgradeId) => {
    const effect = PERMANENT_UPGRADES[upgradeId].effect;
    if (effect.type === 'globalMultiplier') return acc.mul(effect.factor);
    if (effect.type === 'eraMultiplier' && effect.era === era) return acc.mul(effect.factor);
    return acc;
  }, D(1));
}

/** Producto de los factores permanentes de un tipo que no depende del generador. */
export function permanentFactor(
  state: GameState,
  type: 'tapMultiplier' | 'singularityMultiplier',
): Decimal {
  return state.prestige.permanentUpgrades.reduce((acc, upgradeId) => {
    const effect = PERMANENT_UPGRADES[upgradeId].effect;
    return effect.type === type ? acc.mul(effect.factor) : acc;
  }, D(1));
}

export function generatorCost(state: GameState, id: GeneratorId): Decimal {
  const { base, growth } = GENERATORS[id].cost;
  return snapDecimal(
    D(base)
      .mul(D(growth).pow(state.generators[id]))
      .mul(constantFactor(state, id, 'generatorCost')),
  );
}

export function generatorMultiplier(state: GameState, id: GeneratorId): Decimal {
  const era = GENERATORS[id].era;
  const fromUpgrades = state.upgrades.reduce((acc, upgradeId) => {
    const effect = UPGRADES[upgradeId].effect;
    if (effect.type === 'generatorMultiplier' && effect.generator === id) {
      return acc.mul(effect.factor);
    }
    if (effect.type === 'eraMultiplier' && effect.era === era) return acc.mul(effect.factor);
    return acc;
  }, D(1));
  return fromUpgrades
    .mul(permanentGeneratorMultiplier(state, id))
    .mul(constantFactor(state, id, 'generatorRate'));
}

export function productionPerSecond(state: GameState, id: GeneratorId): Decimal {
  return state.generators[id]
    .mul(GENERATORS[id].produces.perSecond)
    .mul(generatorMultiplier(state, id));
}

export function resourceRatePerSecond(state: GameState, resource: ResourceId): Decimal {
  return GENERATOR_IDS.filter((id) => GENERATORS[id].produces.resource === resource).reduce(
    (acc, id) => acc.add(productionPerSecond(state, id)),
    D(0),
  );
}

export function tapValue(state: GameState): Decimal {
  return state.upgrades
    .reduce((acc, upgradeId) => {
      const effect = UPGRADES[upgradeId].effect;
      return effect.type === 'tapMultiplier' ? acc.mul(effect.factor) : acc;
    }, D(TAP_BASE))
    .mul(permanentFactor(state, 'tapMultiplier'));
}

/** Eficiencia del progreso offline (Fase 4): base × efectos `offlineEfficiency` activos. */
export function offlineEfficiency(state: GameState): Decimal {
  let acc = D(OFFLINE_EFFICIENCY_BASE);
  for (const id of CONSTANT_IDS) {
    const level = state.prestige.constants.active[id];
    for (const effect of CONSTANTS[id].effects) {
      if (effect.type === 'offlineEfficiency') acc = acc.mul(levelFactor(effect.perLevel, level));
    }
  }
  return acc;
}

/** Un efecto de constante evaluado en un nivel, para mostrarlo en la UI. */
export interface ConstantEffectView {
  type: ConstantEffect['type'];
  generators: readonly GeneratorId[];
  factor: Decimal;
  /** true si ayuda al jugador (sube una tasa o la eficiencia, o baja un costo). */
  beneficial: boolean;
  /** true si el factor es 1 (nivel 0). */
  neutral: boolean;
}

export function constantEffects(id: ConstantId, level: number): ConstantEffectView[] {
  return CONSTANTS[id].effects.map((effect) => {
    const factor = levelFactor(effect.perLevel, level);
    return {
      type: effect.type,
      generators: effect.type === 'offlineEfficiency' ? [] : effect.generators,
      factor,
      beneficial: effect.type === 'generatorCost' ? factor.lt(1) : factor.gt(1),
      neutral: factor.eq(1),
    };
  });
}
```

`src/engine/index.ts`: reemplazar el export de `./formulas`:

```ts
export {
  constantEffects,
  constantFactor,
  generatorCost,
  generatorMultiplier,
  levelFactor,
  offlineEfficiency,
  permanentFactor,
  permanentGeneratorMultiplier,
  productionPerSecond,
  resourceRatePerSecond,
  tapValue,
  type ConstantEffectView,
} from './formulas';
```

- [ ] **Step 3: Verificar**

Run: `npm test && npm run typecheck`
Expected: verde y limpio (los tests viejos de fórmulas siguen pasando: sin prestige todos los factores son 1).

- [ ] **Step 4: Commit**

```bash
npx prettier --write src/engine/formulas.ts src/engine/formulas.test.ts src/engine/index.ts
git add src/engine/formulas.ts src/engine/formulas.test.ts src/engine/index.ts
git commit -m "feat(engine): apply active constants and permanent upgrades in formulas

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Big Crunch

**Archivos:**
- Crear: `src/engine/prestige.ts`, `src/engine/prestige.test.ts`
- Modificar: `src/engine/index.ts`

- [ ] **Step 1: Tests que fallan**

`src/engine/prestige.test.ts`:

```ts
import { D } from './decimal';
import { PERMANENT_UPGRADES, SINGULARITY_GAIN } from './content';
import { bigCrunch, canBigCrunch, singularityGain } from './prestige';
import { constantLevels, createInitialState } from './state';
import { eraResources, makeState } from './testing';
import { isStateValid } from './validate';

/** floor(k · n^p) con el mismo redondeo a 15 cifras que snapDecimal. */
function expectedGain(stars: number, multiplier = 1): number {
  const k = D(SINGULARITY_GAIN.k).toNumber();
  const p = D(SINGULARITY_GAIN.p).toNumber();
  return Math.floor(Number((k * stars ** p * multiplier).toPrecision(15)));
}

/** Un universo avanzado: era estelar, recursos, mejoras, hitos y estrellas producidas. */
function advanced(stars = 10_000) {
  return makeState({
    resources: { ...eraResources('stellar'), energy: 500 },
    generators: { fluctuation: 20, quarkField: 3 },
    upgrades: ['strongerFluctuations'],
    starsProduced: stars,
  });
}

describe('singularityGain', () => {
  it('is 0 without stars', () => {
    expect(singularityGain(createInitialState()).eq(0)).toBe(true);
  });

  it.each([1, 2, 100, 12_345, 1e12])('is floor(k * stars^p) for %p stars', (stars) => {
    expect(singularityGain(makeState({ starsProduced: stars })).toNumber()).toBe(
      expectedGain(stars),
    );
  });

  it('is multiplied by singularity resonance', () => {
    const effect = PERMANENT_UPGRADES.singularityResonance.effect;
    if (effect.type !== 'singularityMultiplier') throw new Error('unexpected effect');
    const s = makeState({
      starsProduced: 1e6,
      prestige: { permanentUpgrades: ['singularityResonance'] },
    });
    expect(singularityGain(s).toNumber()).toBe(expectedGain(1e6, D(effect.factor).toNumber()));
  });
});

describe('canBigCrunch', () => {
  it('is false before the first star', () => {
    expect(canBigCrunch(createInitialState())).toBe(false);
    expect(canBigCrunch(makeState({ starsProduced: 0.5 }))).toBe(false);
  });

  it('is true once the gain reaches 1', () => {
    expect(canBigCrunch(makeState({ starsProduced: 1e6 }))).toBe(true);
  });
});

describe('bigCrunch', () => {
  it('returns the same state when it is not available', () => {
    const s = createInitialState();
    expect(bigCrunch(s)).toBe(s);
  });

  it('resets the universe', () => {
    const next = bigCrunch(advanced());
    const fresh = createInitialState();
    expect(next.resources).toEqual(fresh.resources);
    expect(next.generators).toEqual(fresh.generators);
    expect(next.upgrades).toEqual([]);
    expect(next.projects).toEqual([]);
    expect(next.unlocked).toEqual(fresh.unlocked);
    expect(next.stats.playTimeSeconds).toBe(0);
    expect(next.stats.starsProduced.eq(0)).toBe(true);
  });

  it('keeps the milestones (the journal survives)', () => {
    const before = advanced();
    expect(before.milestones.length).toBeGreaterThan(0);
    expect(bigCrunch(before).milestones).toEqual(before.milestones);
  });

  it('adds the gain to the singularities and counts the crunch', () => {
    const before = makeState({
      starsProduced: 10_000,
      prestige: { singularities: D(4), totalSingularities: D(9), crunches: 2 },
    });
    const gain = singularityGain(before);
    const next = bigCrunch(before);
    expect(next.prestige.singularities.eq(gain.add(4))).toBe(true);
    expect(next.prestige.totalSingularities.eq(gain.add(9))).toBe(true);
    expect(next.prestige.crunches).toBe(3);
  });

  it('turns the pending constants into the active ones', () => {
    const before = makeState({
      starsProduced: 10_000,
      prestige: {
        unlockedConstants: ['gravity'],
        constants: { active: constantLevels(), pending: constantLevels({ gravity: 2 }) },
      },
    });
    const next = bigCrunch(before);
    expect(next.prestige.constants.active).toEqual(constantLevels({ gravity: 2 }));
    expect(next.prestige.constants.pending).toEqual(constantLevels({ gravity: 2 }));
    expect(next.prestige.unlockedConstants).toEqual(['gravity']);
  });

  it('keeps the permanent upgrades and applies the starting generators', () => {
    const effect = PERMANENT_UPGRADES.cosmicInheritance.effect;
    if (effect.type !== 'startingGenerators') throw new Error('unexpected effect');
    const before = makeState({
      starsProduced: 10_000,
      prestige: { permanentUpgrades: ['cosmicInheritance'] },
    });
    const next = bigCrunch(before);
    expect(next.prestige.permanentUpgrades).toEqual(['cosmicInheritance']);
    expect(next.generators[effect.generator].eq(effect.count)).toBe(true);
  });

  it('leaves a valid state and does not mutate the input', () => {
    const before = advanced();
    const snapshot = JSON.stringify(before);
    expect(isStateValid(bigCrunch(before))).toBe(true);
    expect(JSON.stringify(before)).toBe(snapshot);
  });
});
```

Run: `npx jest src/engine/prestige.test.ts`
Expected: FAIL (`./prestige` no existe).

- [ ] **Step 2: Implementación**

`src/engine/prestige.ts`:

```ts
import { PERMANENT_UPGRADES, SINGULARITY_GAIN } from './content';
import { snapDecimal, type Decimal } from './decimal';
import { permanentFactor } from './formulas';
import { updateProgress } from './progress';
import { createInitialState, type GameState, type PrestigeState } from './state';

/** k · producido^p · multiplicadores, sin redondear (el simulador mide tasas con esto). */
export function singularityGainExact(state: GameState): Decimal {
  const { k, p } = SINGULARITY_GAIN;
  return state.stats.starsProduced
    .pow(p)
    .mul(k)
    .mul(permanentFactor(state, 'singularityMultiplier'));
}

/** Singularidades que daría un Big Crunch ahora (entero). */
export function singularityGain(state: GameState): Decimal {
  return snapDecimal(singularityGainExact(state)).floor();
}

/** Disponible desde la primera estrella, si la ganancia llega a 1. */
export function canBigCrunch(state: GameState): boolean {
  return state.stats.starsProduced.gte(1) && singularityGain(state).gte(1);
}

/**
 * Colapsa el universo: partida nueva que conserva `prestige` (con la ganancia sumada y las
 * constantes pendientes activas) y los hitos. Es la única transición que achica `unlocked`.
 */
export function bigCrunch(state: GameState): GameState {
  if (!canBigCrunch(state)) return state;
  const gain = singularityGain(state);
  const { prestige } = state;
  const nextPrestige: PrestigeState = {
    ...prestige,
    singularities: prestige.singularities.add(gain),
    totalSingularities: prestige.totalSingularities.add(gain),
    crunches: prestige.crunches + 1,
    constants: { active: prestige.constants.pending, pending: prestige.constants.pending },
  };
  const fresh = createInitialState();
  const generators = { ...fresh.generators };
  for (const id of nextPrestige.permanentUpgrades) {
    const effect = PERMANENT_UPGRADES[id].effect;
    if (effect.type === 'startingGenerators') {
      generators[effect.generator] = generators[effect.generator].add(effect.count);
    }
  }
  return updateProgress({
    ...fresh,
    generators,
    milestones: state.milestones,
    prestige: nextPrestige,
  });
}
```

`src/engine/index.ts`, agregar:

```ts
export { bigCrunch, canBigCrunch, singularityGain, singularityGainExact } from './prestige';
```

- [ ] **Step 3: Verificar**

Run: `npm test && npm run typecheck`
Expected: verde y limpio.

- [ ] **Step 4: Commit**

```bash
npx prettier --write src/engine/prestige.ts src/engine/prestige.test.ts src/engine/index.ts
git add src/engine/prestige.ts src/engine/prestige.test.ts src/engine/index.ts
git commit -m "feat(engine): add the Big Crunch and singularity gain

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Acciones de prestige e invariantes con crunches

**Archivos:**
- Modificar: `src/engine/prestige.ts`, `src/engine/prestige.test.ts`, `src/engine/index.ts`, `src/engine/invariants.test.ts`

- [ ] **Step 1: Tests que fallan**

Agregar a `src/engine/prestige.test.ts` (ampliar imports: de `./prestige` `buyPermanentUpgrade, canBuyPermanentUpgrade, canUnlockConstant, setPendingConstant, unlockConstant`; de `./content` `CONSTANTS, CONSTANT_LEVELS`; de `./formulas` `generatorMultiplier`):

```ts
const rich = (singularities: number, extra: Partial<PrestigeState> = {}) =>
  makeState({ prestige: { singularities: D(singularities), ...extra } });

describe('unlockConstant', () => {
  it('spends the unlock cost and records the constant', () => {
    const cost = D(CONSTANTS.gravity.unlockCost);
    const s = rich(cost.toNumber());
    expect(canUnlockConstant(s, 'gravity')).toBe(true);
    const next = unlockConstant(s, 'gravity');
    expect(next.prestige.unlockedConstants).toEqual(['gravity']);
    expect(next.prestige.singularities.eq(0)).toBe(true);
  });

  it('requires the previous constant', () => {
    const s = rich(1e6);
    expect(canUnlockConstant(s, 'fineStructure')).toBe(false);
    expect(unlockConstant(s, 'fineStructure')).toBe(s);
    const withGravity = unlockConstant(s, 'gravity');
    expect(unlockConstant(withGravity, 'fineStructure').prestige.unlockedConstants).toEqual([
      'gravity',
      'fineStructure',
    ]);
  });

  it('returns the same state when unaffordable or already unlocked', () => {
    const poor = rich(D(CONSTANTS.gravity.unlockCost).toNumber() / 2);
    expect(unlockConstant(poor, 'gravity')).toBe(poor);
    const once = unlockConstant(rich(1e6), 'gravity');
    expect(unlockConstant(once, 'gravity')).toBe(once);
  });
});

describe('setPendingConstant', () => {
  const unlocked = rich(0, { unlockedConstants: ['gravity'] });

  it('sets the pending level without touching the active one', () => {
    const next = setPendingConstant(unlocked, 'gravity', 2);
    expect(next.prestige.constants.pending.gravity).toBe(2);
    expect(next.prestige.constants.active.gravity).toBe(0);
  });

  it('clamps to the level range and rounds to an integer', () => {
    expect(setPendingConstant(unlocked, 'gravity', 99).prestige.constants.pending.gravity).toBe(
      CONSTANT_LEVELS.max,
    );
    expect(setPendingConstant(unlocked, 'gravity', -99).prestige.constants.pending.gravity).toBe(
      CONSTANT_LEVELS.min,
    );
    expect(setPendingConstant(unlocked, 'gravity', 1.6).prestige.constants.pending.gravity).toBe(2);
  });

  it('returns the same state for locked constants, NaN or no change', () => {
    expect(setPendingConstant(unlocked, 'fineStructure', 1)).toBe(unlocked);
    expect(setPendingConstant(unlocked, 'gravity', NaN)).toBe(unlocked);
    expect(setPendingConstant(unlocked, 'gravity', 0)).toBe(unlocked);
  });
});

describe('buyPermanentUpgrade', () => {
  it('spends the cost, records the upgrade and applies it right away', () => {
    const cost = D(PERMANENT_UPGRADES.eternalInflation.cost);
    const s = rich(cost.toNumber());
    expect(canBuyPermanentUpgrade(s, 'eternalInflation')).toBe(true);
    const next = buyPermanentUpgrade(s, 'eternalInflation');
    expect(next.prestige.permanentUpgrades).toEqual(['eternalInflation']);
    expect(next.prestige.singularities.eq(0)).toBe(true);
    expect(generatorMultiplier(next, 'fluctuation').gt(1)).toBe(true);
  });

  it('can only be bought once and needs enough singularities', () => {
    const once = buyPermanentUpgrade(rich(1e6), 'quantumFoam');
    expect(buyPermanentUpgrade(once, 'quantumFoam')).toBe(once);
    const poor = rich(0);
    expect(buyPermanentUpgrade(poor, 'quantumFoam')).toBe(poor);
  });

  it('keeps the total singularities (it is a statistic)', () => {
    const s = rich(1e6, { totalSingularities: D(1e6) });
    expect(buyPermanentUpgrade(s, 'quantumFoam').prestige.totalSingularities.eq(1e6)).toBe(true);
  });
});
```

(Sumar `type PrestigeState` al import de `./state`.)

Run: `npx jest src/engine/prestige.test.ts`
Expected: FAIL (acciones inexistentes).

- [ ] **Step 2: Implementación**

Agregar a `src/engine/prestige.ts` (ampliar imports: `CONSTANTS, CONSTANT_IDS, CONSTANT_LEVELS, type ConstantId, type PermanentUpgradeId` de `./content` y `canAfford, spend` de `./afford`):

```ts
function withPrestige(state: GameState, patch: Partial<PrestigeState>): GameState {
  return { ...state, prestige: { ...state.prestige, ...patch } };
}

export function canUnlockConstant(state: GameState, id: ConstantId): boolean {
  const { unlockedConstants, singularities } = state.prestige;
  if (unlockedConstants.includes(id)) return false;
  const index = CONSTANT_IDS.indexOf(id);
  if (index > 0 && !unlockedConstants.includes(CONSTANT_IDS[index - 1])) return false;
  return canAfford(singularities, CONSTANTS[id].unlockCost);
}

export function unlockConstant(state: GameState, id: ConstantId): GameState {
  if (!canUnlockConstant(state, id)) return state;
  const { singularities, unlockedConstants } = state.prestige;
  return withPrestige(state, {
    singularities: spend(singularities, CONSTANTS[id].unlockCost),
    unlockedConstants: [...unlockedConstants, id],
  });
}

/** Elige el nivel del próximo universo (entero, dentro del rango); solo constantes desbloqueadas. */
export function setPendingConstant(state: GameState, id: ConstantId, level: number): GameState {
  if (!state.prestige.unlockedConstants.includes(id) || !Number.isFinite(level)) return state;
  const clamped = Math.min(CONSTANT_LEVELS.max, Math.max(CONSTANT_LEVELS.min, Math.round(level)));
  const { constants } = state.prestige;
  if (constants.pending[id] === clamped) return state;
  return withPrestige(state, {
    constants: { ...constants, pending: { ...constants.pending, [id]: clamped } },
  });
}

export function canBuyPermanentUpgrade(state: GameState, id: PermanentUpgradeId): boolean {
  const { permanentUpgrades, singularities } = state.prestige;
  if (permanentUpgrades.includes(id)) return false;
  return canAfford(singularities, PERMANENT_UPGRADES[id].cost);
}

export function buyPermanentUpgrade(state: GameState, id: PermanentUpgradeId): GameState {
  if (!canBuyPermanentUpgrade(state, id)) return state;
  const { singularities, permanentUpgrades } = state.prestige;
  return withPrestige(state, {
    singularities: spend(singularities, PERMANENT_UPGRADES[id].cost),
    permanentUpgrades: [...permanentUpgrades, id],
  });
}
```

`src/engine/index.ts`: reemplazar el export de `./prestige`:

```ts
export {
  bigCrunch,
  buyPermanentUpgrade,
  canBigCrunch,
  canBuyPermanentUpgrade,
  canUnlockConstant,
  setPendingConstant,
  singularityGain,
  singularityGainExact,
  unlockConstant,
} from './prestige';
```

- [ ] **Step 3: Invariantes con crunches**

En `src/engine/invariants.test.ts`:

1. Sumar al import de `./index`: `CONSTANT_IDS, PERMANENT_UPGRADE_IDS, bigCrunch, buyPermanentUpgrade, setPendingConstant, unlockConstant, D`.
2. En `randomStep`, después del bloque de proyectos (`roll < 0.7`) y antes del `return tick(...)`:

```ts
  if (roll < 0.72) return { state: bigCrunch(state), discarded: false };
  if (roll < 0.74) {
    const id = CONSTANT_IDS[Math.floor(random() * CONSTANT_IDS.length)];
    return { state: unlockConstant(state, id), discarded: false };
  }
  if (roll < 0.76) {
    const id = CONSTANT_IDS[Math.floor(random() * CONSTANT_IDS.length)];
    // -4..4: incluye niveles fuera de rango para ejercitar el clamp.
    return { state: setPendingConstant(state, id, Math.floor(random() * 9) - 4), discarded: false };
  }
  if (roll < 0.78) {
    const id = PERMANENT_UPGRADE_IDS[Math.floor(random() * PERMANENT_UPGRADE_IDS.length)];
    return { state: buyPermanentUpgrade(state, id), discarded: false };
  }
```

3. En `check`, reemplazar el loop de prefijos de `unlocked` por:

```ts
  // El Big Crunch es la única excepción documentada a "los desbloqueos solo se agregan".
  const crunched = next.prestige.crunches > prev.prestige.crunches;
  if (!crunched) {
    for (const key of ['eras', 'generators', 'upgrades', 'projects'] as const) {
      if (!isPrefix<string>(prev.unlocked[key], next.unlocked[key])) {
        throw new Error(`unlocked.${key} not a prefix at ${where}`);
      }
    }
  }
  if (next.prestige.totalSingularities.lt(next.prestige.singularities)) {
    throw new Error(`more singularities than ever earned at ${where}`);
  }
  for (const key of ['unlockedConstants', 'permanentUpgrades'] as const) {
    if (!isPrefix<string>(prev.prestige[key], next.prestige[key])) {
      throw new Error(`prestige.${key} not a prefix at ${where}`);
    }
  }
```

4. En el test de números grandes, que el estado inicial tenga Singularidades para ejercitar las compras de prestige:

```ts
    const start = makeState({
      resources: …(igual que antes),
      generators: …(igual que antes),
      prestige: { singularities: D('1e300'), totalSingularities: D('1e300') },
    });
```

- [ ] **Step 4: Verificar**

Run: `npm test && npm run typecheck`
Expected: verde y limpio.

- [ ] **Step 5: Commit**

```bash
npx prettier --write src/engine/prestige.ts src/engine/prestige.test.ts src/engine/index.ts src/engine/invariants.test.ts
git add src/engine/prestige.ts src/engine/prestige.test.ts src/engine/index.ts src/engine/invariants.test.ts
git commit -m "feat(engine): add prestige actions and cover crunches in the invariants

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Política codiciosa como módulo puro (pendiente de la revisión de Fase 2)

**Archivos:**
- Crear: `src/engine/sim/policy.ts`, `src/engine/sim/policy.test.ts`
- Modificar: `src/engine/playthrough.test.ts`

- [ ] **Step 1: Tests que fallan**

`src/engine/sim/policy.test.ts`:

```ts
import { D } from '../decimal';
import { CONSTANTS, GENERATOR_IDS, PERMANENT_UPGRADES, PERMANENT_UPGRADE_IDS } from '../content';
import { canBuyGenerator } from '../actions';
import { constantLevels } from '../state';
import { makeState } from '../testing';
import { buyEverything, playStep, spendPrestige } from './policy';

describe('buyEverything', () => {
  it('buys until nothing else is affordable', () => {
    const s = buyEverything(makeState({ resources: { energy: 1000 } }));
    expect(s.generators.fluctuation.gt(0)).toBe(true);
    expect(GENERATOR_IDS.some((id) => canBuyGenerator(s, id))).toBe(false);
  });

  it('returns the same state when nothing is affordable', () => {
    const s = makeState();
    expect(buyEverything(s)).toBe(s);
  });
});

describe('playStep', () => {
  it('taps while automatic energy is low, then advances time', () => {
    const s = playStep(makeState(), 5);
    expect(s.stats.playTimeSeconds).toBe(5);
    expect(s.resources.energy.gt(0) || s.generators.fluctuation.gt(0)).toBe(true);
  });
});

describe('spendPrestige', () => {
  const cheapest = PERMANENT_UPGRADE_IDS.reduce((a, b) =>
    D(PERMANENT_UPGRADES[b].cost).lt(PERMANENT_UPGRADES[a].cost) ? b : a,
  );

  it('buys the cheapest permanent upgrade first', () => {
    const s = makeState({
      prestige: { singularities: D(PERMANENT_UPGRADES[cheapest].cost) },
    });
    expect(spendPrestige(s, {}).prestige.permanentUpgrades).toEqual([cheapest]);
  });

  it('buys everything it can with plenty of singularities', () => {
    const s = makeState({ prestige: { singularities: D(1e12) } });
    expect([...spendPrestige(s, {}).prestige.permanentUpgrades].sort()).toEqual(
      [...PERMANENT_UPGRADE_IDS].sort(),
    );
  });

  it('unlocks only the constants the profile needs, in order, and sets them as pending', () => {
    const s = makeState({ prestige: { singularities: D(1e12) } });
    const next = spendPrestige(s, { fineStructure: 2 });
    expect(next.prestige.unlockedConstants).toEqual(['gravity', 'fineStructure']);
    expect(next.prestige.constants.pending).toEqual(constantLevels({ fineStructure: 2 }));
    expect(next.prestige.constants.active).toEqual(constantLevels());
  });

  it('does not unlock constants for the base profile', () => {
    const s = makeState({ prestige: { singularities: D(CONSTANTS.darkEnergy.unlockCost).mul(100) } });
    expect(spendPrestige(s, {}).prestige.unlockedConstants).toEqual([]);
  });
});
```

Run: `npx jest src/engine/sim/policy.test.ts`
Expected: FAIL (`./policy` no existe).

- [ ] **Step 2: Implementación**

`src/engine/sim/policy.ts`:

```ts
import {
  CONSTANTS,
  CONSTANT_IDS,
  GENERATOR_IDS,
  PERMANENT_UPGRADES,
  PERMANENT_UPGRADE_IDS,
  PROJECT_IDS,
  UPGRADE_IDS,
  type ConstantId,
} from '../content';
import { buyGenerator, buyProject, buyUpgrade, tap } from '../actions';
import { D, type Decimal } from '../decimal';
import { productionPerSecond } from '../formulas';
import {
  buyPermanentUpgrade,
  canBuyPermanentUpgrade,
  canUnlockConstant,
  setPendingConstant,
  unlockConstant,
} from '../prestige';
import type { GameState } from '../state';
import { tick } from '../tick';

/**
 * Jugador simulado codicioso (lo usan playthrough.test.ts, el simulador y la guardia de balance).
 * Funciones puras: estado → estado.
 */

/** Primero los generadores de más arriba en la cadena, para que no los ahoguen los de abajo. */
export const BUY_ORDER = [...GENERATOR_IDS].reverse();
/** Toques por segundo mientras la energía automática es baja. */
export const TAPS_PER_SECOND = 5;
/** Deja de tocar cuando las fluctuaciones dan al menos esto por segundo. */
export const TAP_UNTIL_ENERGY_RATE = 10;
/** Tope de pasadas de compra por paso: tiene que fallar, no colgarse, si el contenido se rompe. */
const MAX_BUY_PASSES = 10_000;

/** Niveles de constantes que el jugador simulado elige (las que faltan van en 0). */
export type ConstantProfile = Readonly<Partial<Record<ConstantId, number>>>;

/** Compra todo lo que alcance, repitiendo hasta que no se pueda comprar nada más. */
export function buyEverything(state: GameState): GameState {
  let s = state;
  for (let pass = 0; pass < MAX_BUY_PASSES; pass++) {
    const before = s;
    for (const id of UPGRADE_IDS) s = buyUpgrade(s, id);
    for (const id of PROJECT_IDS) s = buyProject(s, id);
    for (const id of BUY_ORDER) s = buyGenerator(s, id);
    if (s === before) return s;
  }
  throw new Error('buyEverything did not settle');
}

/** Un paso de `dtSeconds`: toques (si hace falta), compras y tick. */
export function playStep(state: GameState, dtSeconds: number): GameState {
  let s = state;
  if (productionPerSecond(s, 'fluctuation').lt(TAP_UNTIL_ENERGY_RATE)) {
    for (let i = 0; i < TAPS_PER_SECOND * dtSeconds; i++) s = tap(s);
  }
  s = buyEverything(s);
  const result = tick(s, dtSeconds);
  if (result.discarded) throw new Error('tick discarded');
  return result.state;
}

/** Constantes a desbloquear: hasta la última con nivel distinto de 0 (se desbloquean en orden). */
function constantsNeeded(profile: ConstantProfile): readonly ConstantId[] {
  const last = CONSTANT_IDS.reduce((acc, id, i) => ((profile[id] ?? 0) !== 0 ? i : acc), -1);
  return CONSTANT_IDS.slice(0, last + 1);
}

interface Purchase {
  cost: Decimal;
  buy: (s: GameState) => GameState;
}

/**
 * Gasta Singularidades: compra siempre lo más barato entre las permanentes y los desbloqueos
 * de constantes que el perfil necesita; después fija los niveles pendientes del perfil.
 */
export function spendPrestige(state: GameState, profile: ConstantProfile): GameState {
  let s = state;
  for (;;) {
    const options: Purchase[] = [
      ...PERMANENT_UPGRADE_IDS.filter((id) => canBuyPermanentUpgrade(s, id)).map((id) => ({
        cost: D(PERMANENT_UPGRADES[id].cost),
        buy: (x: GameState) => buyPermanentUpgrade(x, id),
      })),
      ...constantsNeeded(profile)
        .filter((id) => canUnlockConstant(s, id))
        .map((id) => ({
          cost: D(CONSTANTS[id].unlockCost),
          buy: (x: GameState) => unlockConstant(x, id),
        })),
    ];
    if (options.length === 0) break;
    const cheapest = options.reduce((a, b) => (b.cost.lt(a.cost) ? b : a));
    s = cheapest.buy(s);
  }
  for (const id of CONSTANT_IDS) s = setPendingConstant(s, id, profile[id] ?? 0);
  return s;
}

/** Dónde quedó trabado un recorrido, para que el fallo se entienda sin agregar logs. */
export function describeStuck(s: GameState, steps: number): string {
  const resources = Object.entries(s.resources)
    .filter(([, v]) => v.gt(0))
    .map(([id, v]) => `${id}=${v.toExponential(2)}`);
  return `stuck after ${steps} steps; eras=${s.unlocked.eras.join(',')}; resources: ${resources.join(' ')}`;
}
```

- [ ] **Step 3: `playthrough.test.ts` usa la política**

Con prestige, el planeta deja de ser alcanzable en un solo universo (lo fija la Task 11); ese recorrido completo lo cubre la guardia de balance (Task 12). Este test pasa a verificar que un universo llega al primer Big Crunch. `src/engine/playthrough.test.ts` completo:

```ts
import { createInitialState } from './state';
import { canBigCrunch } from './prestige';
import { describeStuck, playStep } from './sim/policy';

/** Segundos simulados por paso. */
const DT = 5;
/** Tope de pasos: 6000 × 5 s ≈ 8,3 h de juego para el primer universo. */
const MAX_STEPS = 6000;

describe('full playthrough', () => {
  it('a greedy player reaches the first Big Crunch in one universe', () => {
    let s = createInitialState();
    let steps = 0;
    while (!canBigCrunch(s) && steps < MAX_STEPS) {
      s = playStep(s, DT);
      steps += 1;
    }
    if (!canBigCrunch(s)) throw new Error(describeStuck(s, steps));
    expect(s.unlocked.eras).toContain('stellar');
    expect(s.milestones).toContain('firstLight');
  }, 60_000);
});
```

- [ ] **Step 4: Verificar**

Run: `npm test && npm run typecheck`
Expected: verde y limpio. `purity.test.ts` incluye los archivos de `sim/` y pasa (solo imports relativos).

- [ ] **Step 5: Commit**

```bash
npx prettier --write src/engine/sim/policy.ts src/engine/sim/policy.test.ts src/engine/playthrough.test.ts
git add src/engine/sim/policy.ts src/engine/sim/policy.test.ts src/engine/playthrough.test.ts
git commit -m "refactor(engine): extract the greedy player policy into a pure sim module

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9: Simulador

**Archivos:**
- Crear: `src/engine/sim/simulate.ts`, `src/engine/sim/simulate.test.ts`

- [ ] **Step 1: Tests que fallan**

`src/engine/sim/simulate.test.ts`:

```ts
import { constantLevels } from '../state';
import { CRUNCH_RATE_DROP, crunchCheck, simulate } from './simulate';

describe('crunchCheck', () => {
  it('raises the peak while the rate grows', () => {
    expect(crunchCheck(0, 1)).toEqual({ crunch: false, peak: 1 });
    expect(crunchCheck(1, 2)).toEqual({ crunch: false, peak: 2 });
  });

  it('waits while the rate stays near the peak', () => {
    expect(crunchCheck(2, 2 * CRUNCH_RATE_DROP + 1e-9)).toEqual({ crunch: false, peak: 2 });
  });

  it('crunches when the rate drops below the threshold', () => {
    expect(crunchCheck(2, 2 * CRUNCH_RATE_DROP - 1e-9)).toEqual({ crunch: true, peak: 2 });
  });
});

describe('simulate', () => {
  // Una hora con el contenido real: rápido y suficiente para las primeras eras.
  const report = simulate({ maxHours: 1 });

  it('starts the first universe in the quantum era at t = 0', () => {
    expect(report.universes[0].startedAt).toBe(0);
    expect(report.universes[0].eraReachedAt.quantum).toBe(0);
  });

  it('reaches the second era within the first hour', () => {
    expect(report.universes[0].eraReachedAt.nucleosynthesis).toBeGreaterThan(0);
  });

  it('records milestones in the order they happen', () => {
    const { quantumVacuum, firstQuark } = report.milestoneAt;
    expect(quantumVacuum).toBeDefined();
    expect(firstQuark).toBeDefined();
    expect(quantumVacuum!).toBeLessThanOrEqual(firstQuark!);
  });

  it('samples in time order and total singularities never decrease', () => {
    for (let i = 1; i < report.samples.length; i++) {
      expect(report.samples[i].t).toBeGreaterThan(report.samples[i - 1].t);
      expect(report.samples[i].totalSingularities).toBeGreaterThanOrEqual(
        report.samples[i - 1].totalSingularities,
      );
    }
  });

  it('chains universes: each one starts where the previous one ended', () => {
    for (let i = 1; i < report.universes.length; i++) {
      expect(report.universes[i].startedAt).toBe(report.universes[i - 1].endedAt);
    }
    expect(report.crunches).toBe(report.universes.length - 1);
  });

  it('stops at maxHours', () => {
    expect(report.totalSeconds).toBeLessThanOrEqual(3600);
  });

  it('is deterministic and reports the full profile', () => {
    const a = simulate({ maxHours: 0.25, profile: { gravity: 2 } });
    const b = simulate({ maxHours: 0.25, profile: { gravity: 2 } });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(a.profile).toEqual(constantLevels({ gravity: 2 }));
  });
});
```

Run: `npx jest src/engine/sim/simulate.test.ts`
Expected: FAIL (`./simulate` no existe).

- [ ] **Step 2: Implementación**

`src/engine/sim/simulate.ts`:

```ts
import type { ConstantId, EraId, MilestoneId, ProjectId } from '../content';
import { bigCrunch, canBigCrunch, singularityGain, singularityGainExact } from '../prestige';
import { progressEvents } from '../progress';
import { constantLevels, createInitialState, type GameState } from '../state';
import { playStep, spendPrestige, type ConstantProfile } from './policy';

/** El proyecto que termina el MVP (y la simulación). */
const FINAL_PROJECT: ProjectId = 'rockyPlanet';
/** Crunchea cuando la tasa de Singularidades/s cae por debajo de esta fracción de su pico. */
export const CRUNCH_RATE_DROP = 0.95;

export interface SimOptions {
  profile?: ConstantProfile;
  /** Segundos por paso (default 5). */
  dt?: number;
  /** Tope de tiempo simulado (default 24 h). */
  maxHours?: number;
  /** Cada cuántos segundos se guarda una muestra (default 60). */
  sampleEverySeconds?: number;
}

/** Tiempos en segundos desde el inicio de la simulación. */
export interface UniverseReport {
  startedAt: number;
  eraReachedAt: Partial<Record<EraId, number>>;
  /** Primer momento en que se podía crunchear en este universo. */
  crunchAvailableAt: number | null;
  /** Cuándo se crunecheó (null si es el último universo). */
  endedAt: number | null;
  /** Singularidades que dio al cerrarse. */
  gain: number | null;
}

export interface SimSample {
  t: number;
  universe: number;
  totalSingularities: number;
}

export interface SimReport {
  profile: Record<ConstantId, number>;
  universes: UniverseReport[];
  /** Primera vez que se alcanzó cada hito. */
  milestoneAt: Partial<Record<MilestoneId, number>>;
  firstCrunchAvailableAt: number | null;
  planetAt: number | null;
  crunches: number;
  totalSeconds: number;
  samples: SimSample[];
}

/** Regla del pico: actualiza el pico o decide crunchear cuando la tasa cae. */
export function crunchCheck(peak: number, rate: number): { crunch: boolean; peak: number } {
  if (rate > peak) return { crunch: false, peak: rate };
  return { crunch: rate < peak * CRUNCH_RATE_DROP, peak };
}

function newUniverse(t: number, state: GameState): UniverseReport {
  return {
    startedAt: t,
    eraReachedAt: Object.fromEntries(state.unlocked.eras.map((era) => [era, t])),
    crunchAvailableAt: null,
    endedAt: null,
    gain: null,
  };
}

/** Juega con la política codiciosa hasta el planeta o hasta `maxHours`. Puro y determinista. */
export function simulate(options: SimOptions = {}): SimReport {
  const profile = options.profile ?? {};
  const dt = options.dt ?? 5;
  const maxSeconds = (options.maxHours ?? 24) * 3600;
  const sampleEvery = options.sampleEverySeconds ?? 60;

  let s = createInitialState();
  let t = 0;
  let peak = 0;
  let nextSample = 0;
  let current = newUniverse(0, s);
  const universes = [current];
  const milestoneAt: Partial<Record<MilestoneId, number>> = {};
  const samples: SimSample[] = [];
  let firstCrunchAvailableAt: number | null = null;
  let planetAt: number | null = null;

  while (t < maxSeconds) {
    const prev = s;
    s = playStep(s, dt);
    t += dt;
    const events = progressEvents(prev, s);
    for (const era of events.eras) current.eraReachedAt[era] ??= t;
    for (const id of events.milestones) milestoneAt[id] ??= t;
    if (t >= nextSample) {
      samples.push({
        t,
        universe: universes.length - 1,
        totalSingularities: s.prestige.totalSingularities.toNumber(),
      });
      nextSample += sampleEvery;
    }
    if (s.projects.includes(FINAL_PROJECT)) {
      planetAt = t;
      break;
    }
    if (!canBigCrunch(s)) continue;
    current.crunchAvailableAt ??= t;
    firstCrunchAvailableAt ??= t;
    const rate = singularityGainExact(s).toNumber() / s.stats.playTimeSeconds;
    const decision = crunchCheck(peak, rate);
    peak = decision.peak;
    if (!decision.crunch) continue;
    // Antes del crunch: gastar y elegir constantes (pending se activa en el crunch).
    const ready = spendPrestige(s, profile);
    current.endedAt = t;
    current.gain = singularityGain(ready).toNumber();
    s = spendPrestige(bigCrunch(ready), profile);
    current = newUniverse(t, s);
    universes.push(current);
    peak = 0;
  }

  return {
    profile: constantLevels(profile),
    universes,
    milestoneAt,
    firstCrunchAvailableAt,
    planetAt,
    crunches: universes.length - 1,
    totalSeconds: t,
    samples,
  };
}
```

- [ ] **Step 3: Verificar**

Run: `npm test && npm run typecheck`
Expected: verde y limpio. (`simulate.test.ts` debería tardar pocos segundos.)

- [ ] **Step 4: Commit**

```bash
npx prettier --write src/engine/sim/simulate.ts src/engine/sim/simulate.test.ts
git add src/engine/sim/simulate.ts src/engine/sim/simulate.test.ts
git commit -m "feat(sim): add a deterministic balance simulator with the rate-peak crunch rule

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 10: Objetivos, script de balance y reporte

**Archivos:**
- Crear: `src/engine/sim/targets.ts`, `src/engine/sim/targets.test.ts`, `scripts/balance.ts`, `scripts/balance-report.ts`
- Modificar: `package.json`, `package-lock.json`
- Generados: `docs/balance/report.json`, `docs/balance/report.html`

- [ ] **Step 1: Tests que fallan para `targets.ts`**

`src/engine/sim/targets.test.ts`:

```ts
import { constantLevels } from '../state';
import type { SimReport } from './simulate';
import { BALANCE_PROFILES, checkTargets, summarize } from './targets';

function fakeReport(patch: Partial<SimReport> = {}): SimReport {
  return {
    profile: constantLevels(),
    universes: [
      {
        startedAt: 0,
        eraReachedAt: { quantum: 0, nucleosynthesis: 12 * 60 },
        crunchAvailableAt: 1.5 * 3600,
        endedAt: 2 * 3600,
        gain: 10,
      },
    ],
    milestoneAt: {},
    firstCrunchAvailableAt: 1.5 * 3600,
    planetAt: 8 * 3600,
    crunches: 5,
    totalSeconds: 8 * 3600,
    samples: [],
    ...patch,
  };
}

describe('BALANCE_PROFILES', () => {
  it('has the base profile and every constant at both extremes', () => {
    expect(BALANCE_PROFILES.map((p) => p.name)).toEqual([
      'base',
      'gravity-3',
      'gravity+3',
      'fineStructure-3',
      'fineStructure+3',
      'darkEnergy-3',
      'darkEnergy+3',
    ]);
  });
});

describe('summarize', () => {
  it('converts the report into minutes and hours', () => {
    expect(summarize(fakeReport())).toEqual({
      era2Minutes: 12,
      firstCrunchHours: 1.5,
      crunches: 5,
      planetHours: 8,
    });
  });

  it('uses null for what was not reached', () => {
    const s = summarize(fakeReport({ planetAt: null, firstCrunchAvailableAt: null }));
    expect(s.planetHours).toBeNull();
    expect(s.firstCrunchHours).toBeNull();
  });
});

describe('checkTargets', () => {
  it('passes a report inside every target', () => {
    expect(checkTargets([{ name: 'base', report: fakeReport() }])).toEqual([]);
  });

  it('lists every target the base profile misses', () => {
    const failures = checkTargets([
      { name: 'base', report: fakeReport({ crunches: 1, planetAt: 20 * 3600 }) },
    ]);
    expect(failures).toHaveLength(2);
  });

  it('flags profiles that never reach the planet or drift too far from the base', () => {
    const failures = checkTargets([
      { name: 'base', report: fakeReport() },
      { name: 'gravity+3', report: fakeReport({ planetAt: null }) },
      { name: 'gravity-3', report: fakeReport({ planetAt: 20 * 3600 }) },
    ]);
    expect(failures).toHaveLength(2);
  });
});
```

Run: `npx jest src/engine/sim/targets.test.ts`
Expected: FAIL (`./targets` no existe).

- [ ] **Step 2: Implementación de `targets.ts`**

`src/engine/sim/targets.ts`:

```ts
import { CONSTANT_IDS, ERA_IDS } from '../content';
import type { ConstantProfile } from './policy';
import type { SimReport } from './simulate';

export interface BalanceProfile {
  name: string;
  profile: ConstantProfile;
}

export interface BalanceResult {
  name: string;
  report: SimReport;
}

/** Perfil base (todo en 0) y cada constante en sus extremos. */
export const BALANCE_PROFILES: readonly BalanceProfile[] = [
  { name: 'base', profile: {} },
  ...CONSTANT_IDS.flatMap((id) =>
    [-3, 3].map((level) => ({
      name: `${id}${level > 0 ? '+' : ''}${level}`,
      profile: { [id]: level },
    })),
  ),
];

/** Objetivos del spec de la Fase 3 (los verifica `npm run balance`). */
export const BALANCE_TARGETS = {
  era2Minutes: [10, 15],
  firstCrunchHours: [1, 2],
  crunches: [4, 6],
  planetHours: [6, 10],
  /** Tiempo al planeta de cada perfil / tiempo del perfil base. */
  profilePlanetRatio: [0.6, 1.6],
} as const satisfies Record<string, readonly [number, number]>;

export interface SimSummary {
  era2Minutes: number | null;
  firstCrunchHours: number | null;
  crunches: number;
  planetHours: number | null;
}

export function summarize(report: SimReport): SimSummary {
  const era2 = report.universes[0]?.eraReachedAt[ERA_IDS[1]];
  return {
    era2Minutes: era2 === undefined ? null : era2 / 60,
    firstCrunchHours:
      report.firstCrunchAvailableAt === null ? null : report.firstCrunchAvailableAt / 3600,
    crunches: report.crunches,
    planetHours: report.planetAt === null ? null : report.planetAt / 3600,
  };
}

export function inRange(value: number | null, [lo, hi]: readonly [number, number]): boolean {
  return value !== null && value >= lo && value <= hi;
}

const show = (value: number | null) => (value === null ? 'never' : value.toFixed(2));

/** Lista legible de los objetivos que no se cumplen (vacía si todo está bien). */
export function checkTargets(results: readonly BalanceResult[]): string[] {
  const base = results.find((r) => r.name === 'base');
  if (!base) return ['missing base profile'];
  const b = summarize(base.report);
  const t = BALANCE_TARGETS;
  const failures: string[] = [];
  if (!inRange(b.era2Minutes, t.era2Minutes)) {
    failures.push(`base: era 2 at ${show(b.era2Minutes)} min (target ${t.era2Minutes.join('–')})`);
  }
  if (!inRange(b.firstCrunchHours, t.firstCrunchHours)) {
    failures.push(
      `base: first crunch at ${show(b.firstCrunchHours)} h (target ${t.firstCrunchHours.join('–')})`,
    );
  }
  if (!inRange(b.crunches, t.crunches)) {
    failures.push(`base: ${b.crunches} crunches (target ${t.crunches.join('–')})`);
  }
  if (!inRange(b.planetHours, t.planetHours)) {
    failures.push(`base: planet at ${show(b.planetHours)} h (target ${t.planetHours.join('–')})`);
  }
  for (const r of results) {
    if (r === base) continue;
    const s = summarize(r.report);
    if (s.planetHours === null) {
      failures.push(`${r.name}: planet never reached`);
    } else if (b.planetHours !== null) {
      const ratio = s.planetHours / b.planetHours;
      if (!inRange(ratio, t.profilePlanetRatio)) {
        failures.push(
          `${r.name}: planet at ${ratio.toFixed(2)}× base (target ${t.profilePlanetRatio.join('–')})`,
        );
      }
    }
  }
  return failures;
}
```

Run: `npx jest src/engine/sim/targets.test.ts`
Expected: PASS.

- [ ] **Step 3: Instalar `tsx` y el script npm**

```bash
npm install --save-dev tsx
```

En `package.json`, dentro de `"scripts"`, agregar `"balance": "tsx scripts/balance.ts"`.

(Se probó en esta fase: `tsx` carga el engine sin configuración extra, tanto en ESM como en CJS; no hace falta `tsconfig.sim.json`.)

- [ ] **Step 4: Generador del reporte HTML**

Los gráficos siguen la skill `dataviz` (el controlador la tiene cargada; el implementador copia este código tal cual). Decisiones: (1) Singularidades acumuladas del perfil base: línea única de 2 px con crosshair, sin leyenda (una sola serie), puntos en cada crunch; (2) horas al planeta por perfil: barras horizontales de un solo color, ordenadas, valor en la punta y líneas de referencia del objetivo; (3) eras por universo del perfil base: barras segmentadas altas (28 px) con leyenda. Paleta categórica de referencia, slots 1–4 validados con `validate_palette.js` en claro y oscuro (pasa; en claro hay WARN de contraste en naranja/aqua/amarillo, mitigado con la tabla y los tooltips). Tablas como vista accesible.

`scripts/balance-report.ts`:

```ts
import { ERA_IDS, type EraId } from '../src/engine/content';
import type { SimReport } from '../src/engine/sim/simulate';
import { BALANCE_TARGETS, summarize, type BalanceResult } from '../src/engine/sim/targets';

const WIDTH = 720;
const ERA_NAMES: Record<EraId, string> = {
  quantum: 'Cuántica',
  nucleosynthesis: 'Nucleosíntesis',
  stellar: 'Estelar',
  planet: 'Planeta',
};

function esc(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

const fixed = (value: number | null, digits = 1) => (value === null ? '—' : value.toFixed(digits));
const compact = (v: number) =>
  v >= 1e6 ? `${+(v / 1e6).toFixed(1)}M` : v >= 1e4 ? `${+(v / 1e3).toFixed(1)}K` : `${+v.toFixed(2)}`;

/** Marcas "lindas" de 0 a un máximo que lo cubre. */
function ticks(max: number): number[] {
  const safe = max > 0 ? max : 1;
  const raw = safe / 5;
  const p = 10 ** Math.floor(Math.log10(raw));
  const n = raw / p;
  const step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
  const out: number[] = [];
  for (let v = 0; v < safe + step; v += step) {
    out.push(+v.toFixed(10));
    if (v >= safe) break;
  }
  return out;
}

/** Barra horizontal: extremo de datos redondeado (4 px), cuadrada en la línea base. */
function barPath(x0: number, y0: number, w: number, h: number, r = 4): string {
  const rr = Math.min(r, w / 2, h / 2);
  return (
    `M${x0},${y0}H${x0 + w - rr}Q${x0 + w},${y0} ${x0 + w},${y0 + rr}` +
    `V${y0 + h - rr}Q${x0 + w},${y0 + h} ${x0 + w - rr},${y0 + h}H${x0}Z`
  );
}

function singularitiesChart(base: SimReport): string {
  const L = 56, R = 24, T = 16, B = 40, H = 280;
  const iw = WIDTH - L - R;
  const ih = H - T - B;
  const xs = ticks(base.totalSeconds / 3600);
  const ys = ticks(Math.max(1, ...base.samples.map((s) => s.totalSingularities)));
  const xMax = xs[xs.length - 1];
  const yMax = ys[ys.length - 1];
  const x = (h: number) => L + (h / xMax) * iw;
  const y = (v: number) => T + ih - (v / yMax) * ih;
  const d = base.samples
    .map((s, i) => `${i ? 'L' : 'M'}${x(s.t / 3600).toFixed(1)},${y(s.totalSingularities).toFixed(1)}`)
    .join('');
  let cumulative = 0;
  const dots = base.universes
    .filter((u) => u.endedAt !== null)
    .map((u, i) => {
      cumulative += u.gain ?? 0;
      const label = `Crunch ${i + 1} · ${fixed(u.endedAt! / 3600, 2)} h`;
      return `<circle class="dot" cx="${x(u.endedAt! / 3600)}" cy="${y(cumulative)}" r="4" tabindex="0" data-value="+${u.gain} ✦" data-label="${esc(label)}"/>`;
    })
    .join('');
  const series = JSON.stringify(base.samples.map((s) => [+(s.t / 3600).toFixed(4), s.totalSingularities]));
  const frame = JSON.stringify([L, iw, xMax, T, ih, yMax]);
  return `<svg viewBox="0 0 ${WIDTH} ${H}" role="img" aria-label="Singularidades acumuladas del perfil base" data-series="${esc(series)}" data-frame="${esc(frame)}">
    ${ys.map((v) => `<line class="grid" x1="${L}" x2="${L + iw}" y1="${y(v)}" y2="${y(v)}"/><text class="tick" x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${compact(v)}</text>`).join('')}
    ${xs.map((h) => `<text class="tick" x="${x(h)}" y="${T + ih + 18}" text-anchor="middle">${h}</text>`).join('')}
    <line class="axis" x1="${L}" x2="${L + iw}" y1="${T + ih}" y2="${T + ih}"/>
    <text class="axis-title" x="${L + iw / 2}" y="${H - 4}" text-anchor="middle">horas de juego</text>
    <path class="line" d="${d}"/>
    <line class="crosshair" x1="0" x2="0" y1="${T}" y2="${T + ih}"/>
    <circle class="hover-dot" r="4" cx="0" cy="0"/>
    <rect class="hit" x="${L}" y="${T}" width="${iw}" height="${ih}"/>
    ${dots}
  </svg>`;
}

function planetChart(results: readonly BalanceResult[]): string {
  const rows = results
    .map((r) => ({ name: r.name, hours: summarize(r.report).planetHours }))
    .sort((a, b) => (a.hours ?? Infinity) - (b.hours ?? Infinity));
  const L = 128, R = 64, T = 24, B = 36, ROW = 32, BAR = 20;
  const iw = WIDTH - L - R;
  const H = T + rows.length * ROW + B;
  const [lo, hi] = BALANCE_TARGETS.planetHours;
  const xs = ticks(Math.max(hi, ...rows.map((r) => r.hours ?? 0)));
  const xMax = xs[xs.length - 1];
  const x = (h: number) => L + (h / xMax) * iw;
  const bars = rows
    .map((r, i) => {
      const yRow = T + i * ROW + (ROW - BAR) / 2;
      const label = `<text class="row-label" x="${L - 8}" y="${yRow + BAR / 2 + 4}" text-anchor="end">${esc(r.name)}</text>`;
      if (r.hours === null) {
        return `${label}<text class="tick" x="${L + 4}" y="${yRow + BAR / 2 + 4}">no llegó</text>`;
      }
      const w = Math.max(1, x(r.hours) - L);
      return `${label}<path class="bar" d="${barPath(L, yRow, w, BAR)}" tabindex="0" data-value="${fixed(r.hours, 2)} h" data-label="${esc(r.name)}"/><text class="value" x="${L + w + 6}" y="${yRow + BAR / 2 + 4}">${fixed(r.hours)} h</text>`;
    })
    .join('');
  return `<svg viewBox="0 0 ${WIDTH} ${H}" role="img" aria-label="Horas hasta el planeta por perfil de constantes">
    ${[lo, hi].map((h) => `<line class="reference" x1="${x(h)}" x2="${x(h)}" y1="${T - 8}" y2="${H - B}"/>`).join('')}
    <text class="tick" x="${(x(lo) + x(hi)) / 2}" y="${T - 12}" text-anchor="middle">objetivo ${lo}–${hi} h</text>
    ${bars}
    <line class="axis" x1="${L}" x2="${L}" y1="${T}" y2="${H - B}"/>
    ${xs.map((h) => `<text class="tick" x="${x(h)}" y="${H - B + 18}" text-anchor="middle">${h}</text>`).join('')}
    <text class="axis-title" x="${L + iw / 2}" y="${H - 4}" text-anchor="middle">horas hasta el planeta</text>
  </svg>`;
}

function erasChart(base: SimReport): string {
  const L = 48, R = 16, T = 8, ROW = 40, BAR = 28, B = 36;
  const iw = WIDTH - L - R;
  const spans = base.universes.map((u) => {
    const end = u.endedAt ?? base.totalSeconds;
    const reached = ERA_IDS.filter((era) => u.eraReachedAt[era] !== undefined);
    return {
      duration: end - u.startedAt,
      parts: reached.map((era, j) => {
        const next = reached[j + 1];
        const from = u.eraReachedAt[era]! - u.startedAt;
        const to = (next !== undefined ? u.eraReachedAt[next]! : end) - u.startedAt;
        return { era, from, to };
      }),
    };
  });
  const xs = ticks(Math.max(...spans.map((s) => s.duration)) / 3600);
  const xMax = xs[xs.length - 1];
  const x = (seconds: number) => L + (seconds / 3600 / xMax) * iw;
  const H = T + spans.length * ROW + B;
  const rows = spans
    .map((span, i) => {
      const yRow = T + i * ROW + (ROW - BAR) / 2;
      const segments = span.parts
        .map(({ era, from, to }) => {
          const slot = ERA_IDS.indexOf(era) + 1;
          const x0 = x(from);
          const w = Math.max(1, x(to) - x0 - 2);
          const minutes = (to - from) / 60;
          const inside =
            w >= 44
              ? `<text class="inside" style="fill: var(--on-series-${slot})" x="${x0 + 6}" y="${yRow + BAR / 2 + 4}">${fixed(minutes, 0)} min</text>`
              : '';
          return `<rect class="seg" x="${x0}" y="${yRow}" width="${w}" height="${BAR}" rx="4" style="fill: var(--series-${slot})" tabindex="0" data-value="${fixed(minutes, 0)} min" data-label="${esc(`U${i + 1} · ${ERA_NAMES[era]}`)}"/>${inside}`;
        })
        .join('');
      return `<text class="row-label" x="${L - 8}" y="${yRow + BAR / 2 + 4}" text-anchor="end">U${i + 1}</text>${segments}`;
    })
    .join('');
  return `<svg viewBox="0 0 ${WIDTH} ${H}" role="img" aria-label="Tiempo en cada era por universo, perfil base">
    ${rows}
    ${xs.map((h) => `<text class="tick" x="${x(h * 3600)}" y="${H - B + 18}" text-anchor="middle">${h}</text>`).join('')}
    <text class="axis-title" x="${L + iw / 2}" y="${H - 4}" text-anchor="middle">horas dentro del universo</text>
  </svg>`;
}

function eraLegend(): string {
  return `<div class="legend">${ERA_IDS.map(
    (era, i) => `<span><svg width="12" height="12"><rect width="12" height="12" rx="2" style="fill: var(--series-${i + 1})"/></svg>${ERA_NAMES[era]}</span>`,
  ).join('')}</div>`;
}

function profilesTable(results: readonly BalanceResult[]): string {
  const rows = results
    .map((r) => {
      const s = summarize(r.report);
      return `<tr><th scope="row">${esc(r.name)}</th><td>${fixed(s.era2Minutes)}</td><td>${fixed(s.firstCrunchHours, 2)}</td><td>${s.crunches}</td><td>${fixed(s.planetHours, 2)}</td></tr>`;
    })
    .join('');
  return `<table><thead><tr><th scope="col">Perfil</th><th scope="col">Era 2 (min)</th><th scope="col">1er crunch (h)</th><th scope="col">Crunches</th><th scope="col">Planeta (h)</th></tr></thead><tbody>${rows}</tbody></table>`;
}

function universesTable(base: SimReport): string {
  const rows = base.universes
    .map((u, i) => {
      const end = u.endedAt ?? base.totalSeconds;
      const eras = ERA_IDS.map((era) => {
        const at = u.eraReachedAt[era];
        return `<td>${at === undefined ? '—' : fixed((at - u.startedAt) / 60, 0)}</td>`;
      }).join('');
      return `<tr><th scope="row">U${i + 1}</th><td>${fixed(u.startedAt / 3600, 2)}</td><td>${fixed((end - u.startedAt) / 60, 0)}</td>${eras}<td>${u.gain ?? '—'}</td></tr>`;
    })
    .join('');
  const eraHeads = ERA_IDS.map((era) => `<th scope="col">${ERA_NAMES[era]} (min)</th>`).join('');
  return `<table><thead><tr><th scope="col">Universo</th><th scope="col">Inicio (h)</th><th scope="col">Duración (min)</th>${eraHeads}<th scope="col">✦ ganadas</th></tr></thead><tbody>${rows}</tbody></table>`;
}

const STYLE = `
.viz-root { color-scheme: light; --surface-1: #ffffff; --page: #f9f9f9; --text-primary: #191919;
  --text-secondary: #666666; --grid: #e7e7e7; --axis: #c2c2c2;
  --series-1: #257de0; --series-2: #f47230; --series-3: #00b894; --series-4: #f2a600;
  --on-series-1: #ffffff; --on-series-2: #ffffff; --on-series-3: #ffffff; --on-series-4: #0b0b0b; }
@media (prefers-color-scheme: dark) { :root:where(:not([data-theme="light"])) .viz-root { color-scheme: dark;
  --surface-1: #191919; --page: #0b0b0b; --text-primary: #efefef; --text-secondary: #9c9c9c;
  --grid: #303030; --axis: #474747; --series-1: #338ced; --series-2: #e76624; --series-3: #00a888;
  --series-4: #d28e05; --on-series-4: #ffffff; } }
:root[data-theme="dark"] .viz-root { color-scheme: dark; --surface-1: #191919; --page: #0b0b0b;
  --text-primary: #efefef; --text-secondary: #9c9c9c; --grid: #303030; --axis: #474747;
  --series-1: #338ced; --series-2: #e76624; --series-3: #00a888; --series-4: #d28e05; --on-series-4: #ffffff; }
body { margin: 0; background: var(--page); }
.viz-root { font-family: system-ui, -apple-system, "Segoe UI", sans-serif; color: var(--text-primary);
  background: var(--page); padding: 24px; max-width: 768px; margin: 0 auto; }
section { background: var(--surface-1); border-radius: 12px; padding: 16px 20px; margin-bottom: 20px; }
h1 { font-size: 22px; } h2 { font-size: 16px; margin: 0 0 4px; }
p.sub { color: var(--text-secondary); margin: 0 0 12px; font-size: 13px; }
svg { width: 100%; height: auto; display: block; overflow: visible; }
.grid { stroke: var(--grid); stroke-width: 1; } .axis, .reference { stroke: var(--axis); stroke-width: 1; }
.tick, .axis-title, .row-label { fill: var(--text-secondary); font-size: 12px; font-variant-numeric: tabular-nums; }
.value { fill: var(--text-primary); font-size: 12px; } .inside { font-size: 12px; font-weight: 600; pointer-events: none; }
.line { fill: none; stroke: var(--series-1); stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
.dot, .hover-dot { fill: var(--series-1); stroke: var(--surface-1); stroke-width: 2; }
.hover-dot, .crosshair { visibility: hidden; pointer-events: none; } .crosshair { stroke: var(--axis); stroke-width: 1; }
.hit { fill: transparent; } .bar { fill: var(--series-1); }
.bar:hover, .bar:focus, .seg:hover, .seg:focus, .dot:hover, .dot:focus { opacity: 0.8; outline: none; }
.legend { display: flex; gap: 16px; font-size: 12px; color: var(--text-secondary); margin-bottom: 8px; }
.legend span { display: inline-flex; gap: 6px; align-items: center; }
table { border-collapse: collapse; width: 100%; font-size: 13px; font-variant-numeric: tabular-nums; }
th, td { text-align: right; padding: 4px 8px; border-bottom: 1px solid var(--grid); }
th:first-child { text-align: left; } thead th { color: var(--text-secondary); font-weight: 600; }
#tip { position: absolute; background: var(--surface-1); color: var(--text-primary); border: 1px solid var(--grid);
  border-radius: 8px; padding: 6px 10px; font-size: 12px; pointer-events: none; display: flex; flex-direction: column; }
#tip strong { font-size: 14px; } #tip span { color: var(--text-secondary); }
.failures { color: var(--text-primary); } .failures li { margin: 2px 0; }`;

const SCRIPT = `
const tip = document.getElementById('tip');
function showAt(x, y, value, label) {
  const v = document.createElement('strong'); v.textContent = value;
  const l = document.createElement('span'); l.textContent = label;
  tip.replaceChildren(v, l); tip.hidden = false;
  tip.style.left = (x + 12 + window.scrollX) + 'px'; tip.style.top = (y + 12 + window.scrollY) + 'px';
}
function hide() { tip.hidden = true; }
document.querySelectorAll('[data-value]').forEach((el) => {
  el.addEventListener('pointermove', (e) => showAt(e.clientX, e.clientY, el.dataset.value, el.dataset.label));
  el.addEventListener('pointerleave', hide);
  el.addEventListener('focus', () => { const r = el.getBoundingClientRect(); showAt(r.right, r.top, el.dataset.value, el.dataset.label); });
  el.addEventListener('blur', hide);
});
document.querySelectorAll('svg[data-series]').forEach((svg) => {
  const pts = JSON.parse(svg.dataset.series);
  const [L, iw, xMax, T, ih, yMax] = JSON.parse(svg.dataset.frame);
  const hair = svg.querySelector('.crosshair'); const dot = svg.querySelector('.hover-dot');
  const hit = svg.querySelector('.hit');
  hit.addEventListener('pointermove', (e) => {
    const box = svg.getBoundingClientRect();
    const sx = (e.clientX - box.left) * (svg.viewBox.baseVal.width / box.width);
    const h = ((sx - L) / iw) * xMax;
    let best = pts[0];
    for (const p of pts) if (Math.abs(p[0] - h) < Math.abs(best[0] - h)) best = p;
    const px = L + (best[0] / xMax) * iw; const py = T + ih - (best[1] / yMax) * ih;
    hair.setAttribute('x1', px); hair.setAttribute('x2', px); hair.style.visibility = 'visible';
    dot.setAttribute('cx', px); dot.setAttribute('cy', py); dot.style.visibility = 'visible';
    showAt(e.clientX, e.clientY, best[1].toLocaleString('es') + ' ✦', best[0].toFixed(2) + ' h');
  });
  hit.addEventListener('pointerleave', () => { hair.style.visibility = 'hidden'; dot.style.visibility = 'hidden'; hide(); });
});`;

export function renderReportHtml(
  results: readonly BalanceResult[],
  failures: readonly string[],
  generatedAt: string,
): string {
  const base = results.find((r) => r.name === 'base');
  if (!base) throw new Error('missing base profile');
  const status =
    failures.length === 0
      ? '<p>Todos los objetivos se cumplen.</p>'
      : `<ul class="failures">${failures.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>`;
  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Cosmogenesis — reporte de balance</title><style>${STYLE}</style></head>
<body><main class="viz-root">
<h1>Reporte de balance</h1>
<p class="sub">Jugador simulado (estrategia codiciosa, crunch al pico de Singularidades por hora). Generado ${esc(generatedAt)}.</p>
<section><h2>Objetivos</h2>${status}</section>
<section><h2>Singularidades acumuladas · perfil base</h2><p class="sub">Cada punto es un Big Crunch.</p>${singularitiesChart(base.report)}</section>
<section><h2>Horas hasta el planeta por perfil de constantes</h2><p class="sub">Cada perfil lleva una constante a −3 o +3; el resto queda en 0.</p>${planetChart(results)}</section>
<section><h2>Tiempo en cada era por universo · perfil base</h2>${eraLegend()}${erasChart(base.report)}</section>
<section><h2>Tabla por perfil</h2>${profilesTable(results)}</section>
<section><h2>Tabla por universo · perfil base</h2>${universesTable(base.report)}</section>
<div id="tip" hidden></div>
</main><script>${SCRIPT}</script></body></html>
`;
}
```

- [ ] **Step 5: Script de balance**

`scripts/balance.ts`:

```ts
/// <reference types="node" />
import fs from 'node:fs';
import path from 'node:path';
import { simulate } from '../src/engine/sim/simulate';
import {
  BALANCE_PROFILES,
  checkTargets,
  summarize,
  type BalanceResult,
} from '../src/engine/sim/targets';
import { renderReportHtml } from './balance-report';

/** Corre todos los perfiles, imprime una tabla y escribe docs/balance/report.{json,html}. */
const MAX_HOURS = 30;
const OUT_DIR = path.resolve('docs/balance');

const results: BalanceResult[] = BALANCE_PROFILES.map(({ name, profile }) => ({
  name,
  report: simulate({ profile, maxHours: MAX_HOURS }),
}));

const fixed = (v: number | null, digits: number) => (v === null ? '—' : v.toFixed(digits));
console.table(
  results.map(({ name, report }) => {
    const s = summarize(report);
    return {
      profile: name,
      'era 2 (min)': fixed(s.era2Minutes, 1),
      '1st crunch (h)': fixed(s.firstCrunchHours, 2),
      crunches: s.crunches,
      'planet (h)': fixed(s.planetHours, 2),
    };
  }),
);

const failures = checkTargets(results);
if (failures.length === 0) console.log('All balance targets met.');
else console.log(`Targets missed:\n- ${failures.join('\n- ')}`);

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(
  path.join(OUT_DIR, 'report.json'),
  `${JSON.stringify({ failures, results }, null, 2)}\n`,
);
fs.writeFileSync(
  path.join(OUT_DIR, 'report.html'),
  renderReportHtml(results, failures, new Date().toISOString().slice(0, 10)),
);
console.log(`Wrote ${path.relative(process.cwd(), OUT_DIR)}/report.{json,html}`);
```

- [ ] **Step 6: Correrlo**

Run: `npm run balance`
Expected: tabla de 7 perfiles por consola, la lista de objetivos (con el contenido provisorio es esperable que falten varios: la Task 11 los ajusta) y `docs/balance/report.json` + `report.html` escritos. Si algún perfil tira una excepción, reportarlo (no es un problema de balance sino un bug).

- [ ] **Step 7: Verificar**

Run: `npm test && npm run typecheck`
Expected: verde y limpio (`scripts/` entra en el typecheck).

- [ ] **Step 8: Commit**

```bash
npx prettier --write src/engine/sim/targets.ts src/engine/sim/targets.test.ts scripts/balance.ts scripts/balance-report.ts package.json
git add src/engine/sim/targets.ts src/engine/sim/targets.test.ts scripts/balance.ts scripts/balance-report.ts package.json package-lock.json docs/balance/report.json docs/balance/report.html
git commit -m "feat(sim): add balance targets, the balance script and the HTML report

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 11: Ajuste de balance

**Objetivo:** que `npm run balance` termine con "All balance targets met.": Era 2 en 10–15 min, primer crunch disponible en 1–2 h, planeta en 4–6 crunches y 6–10 h, ningún perfil trabado y cada perfil entre 0,6× y 1,6× del base.

Esta tarea es iterativa: no se puede escribir el resultado de antemano. Las reglas sí son fijas.

**Archivos:** solo contenido y lo que dependa de sus números:
- `src/engine/content/{generators,upgrades,eras,projects,constants,permanent-upgrades,prestige,balance}.ts`
- Tests que fijan números a mano y cambien con el ajuste (por ejemplo `conditions.test.ts` con `hadron: 100`/`atom: 1000`, `formulas.test.ts` con costos, `actions.test.ts`, `game-store.test.ts`): se actualizan al número nuevo **sin cambiar qué verifican**.
- `src/i18n/es.json`, `en.json` si cambia un factor que la descripción menciona ("el doble", "el triple", "10 fluctuaciones", "50 %").
- `docs/balance/report.json`, `report.html` (regenerados).

**Perillas, en este orden de preferencia:**
1. `rockyPlanet.cost` y las mejoras de la era `planet`: fijan cuántos crunches hacen falta.
2. Umbrales de las eras (`eras.ts`) y costos base de los generadores: el ritmo del primer universo (Era 2, primera estrella).
3. `SINGULARITY_GAIN` (`k`, `p`) y los costos de las permanentes: cuánto acelera cada crunch.
4. `perLevel` de las constantes, solo si un perfil queda fuera de 0,6×–1,6×. **Λ+3 va a quedar más lento que el base** (su beneficio offline no existe hasta la Fase 4): está bien mientras quede dentro del rango.
5. Factores de las permanentes, solo si lo anterior no alcanza.

**Reglas:**
- No tocar el engine ni el simulador para "hacer pasar" un objetivo: si la regla del pico se comporta mal (por ejemplo, crunchea con ganancia 1 una y otra vez), es un bug y se reporta.
- Mantener los costos de un solo recurso, `growth > 1` y la cadena lineal de la Task 3.

- [ ] **Step 1: Línea de base**

Run: `npm run balance`. Anotar la tabla inicial (va al mensaje del commit).

- [ ] **Step 2: Iterar**

Cambiar una perilla por vez y volver a correr `npm run balance`. Repetir hasta "All balance targets met.".

- [ ] **Step 3: Mirar el reporte**

Abrir `docs/balance/report.html` en el navegador (claro y oscuro). Verificar que las etiquetas no se pisan, que las barras no se salen y que los tooltips funcionan. Si algo se ve mal, corregir `scripts/balance-report.ts` (no los datos).

- [ ] **Step 4: Verificar**

Run: `npm test && npm run typecheck`
Expected: verde y limpio. `playthrough.test.ts` (primer crunch en un universo) tiene que seguir pasando.

- [ ] **Step 5: Commit**

Incluir en el mensaje la tabla final del perfil base y los cambios principales de contenido. `git add` con cada archivo tocado de la lista de arriba, por ruta explícita.

```bash
git commit -m "balance: tune content to the phase 3 targets

<tabla final y cambios principales>

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 12: Guardia de balance

**Archivos:**
- Crear: `src/engine/sim/balance.test.ts`

- [ ] **Step 1: Test**

`src/engine/sim/balance.test.ts`:

```ts
import { simulate } from './simulate';
import { inRange, summarize } from './targets';

/**
 * Cotas amplias alrededor de los objetivos: un cambio de contenido que rompa el ritmo del
 * juego falla en CI. Los objetivos finos los verifica `npm run balance`.
 */
const GUARD = {
  era2Minutes: [5, 25],
  firstCrunchHours: [0.5, 3],
  crunches: [3, 8],
  planetHours: [4, 14],
} as const;

describe('balance guard (base profile)', () => {
  let summary: SimSummary;

  beforeAll(() => {
    summary = summarize(simulate({ maxHours: 16 }));
  }, 120_000);

  it.each(Object.keys(GUARD) as (keyof typeof GUARD)[])('%s within the guard range', (key) => {
    const value = summary[key];
    expect({ key, value, ok: inRange(value, GUARD[key]) }).toEqual({ key, value, ok: true });
  });
});
```

(Sumar `type SimSummary` al import de `./targets`.)

- [ ] **Step 2: Verificar**

Run: `npx jest src/engine/sim/balance.test.ts`
Expected: PASS (con el contenido ajustado en la Task 11). Anotar cuánto tarda; si supera ~30 s, avisar en el reporte.

Run: `npm test && npm run typecheck`
Expected: verde y limpio.

- [ ] **Step 3: Commit**

```bash
npx prettier --write src/engine/sim/balance.test.ts
git add src/engine/sim/balance.test.ts
git commit -m "test(sim): guard the game pacing with wide balance bounds

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 13: Store de prestige y aviso de crunch

**Archivos:**
- Modificar: `src/store/game-store.ts`, `src/store/game-store.test.ts`, `src/components/notice-host.tsx`, `src/i18n/es.json`, `src/i18n/en.json`

- [ ] **Step 1: Tests que fallan**

Agregar a `src/store/game-store.test.ts` (sumar `singularityGain, constantLevels` al import de `@/engine`):

```ts
describe('prestige', () => {
  it('bigCrunch resets the universe, queues a crunch notice and follows the newest era', () => {
    resetGameStore(makeState({ resources: eraResources('stellar'), starsProduced: 10_000 }));
    useUiStore.getState().selectEra('stellar');
    const gain = singularityGain(useGameStore.getState().game);
    useGameStore.getState().bigCrunch();
    const { game, notices } = useGameStore.getState();
    expect(game.prestige.crunches).toBe(1);
    expect(game.unlocked.eras).toEqual(['quantum']);
    expect(notices).toEqual([{ kind: 'crunch', gain, crunch: 1 }]);
    expect(useUiStore.getState().selectedEra).toBeNull();
  });

  it('bigCrunch without stars does not notify subscribers', () => {
    const listener = jest.fn();
    const unsubscribe = useGameStore.subscribe(listener);
    useGameStore.getState().bigCrunch();
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });

  it('prestige actions delegate to the engine', () => {
    resetGameStore(makeState({ prestige: { singularities: D(1e6) } }));
    const store = useGameStore.getState();
    store.unlockConstant('gravity');
    useGameStore.getState().setPendingConstant('gravity', 2);
    useGameStore.getState().buyPermanentUpgrade('quantumFoam');
    const { prestige } = useGameStore.getState().game;
    expect(prestige.unlockedConstants).toEqual(['gravity']);
    expect(prestige.constants.pending).toEqual(constantLevels({ gravity: 2 }));
    expect(prestige.permanentUpgrades).toEqual(['quantumFoam']);
  });
});
```

Run: `npx jest src/store/game-store.test.ts`
Expected: FAIL (acciones inexistentes).

- [ ] **Step 2: Implementación del store**

`src/store/game-store.ts`:

1. Sumar al import de `@/engine`: `bigCrunch, buyPermanentUpgrade, setPendingConstant, singularityGain, unlockConstant, type ConstantId, type Decimal, type PermanentUpgradeId`.
2. Tipo `Notice`:

```ts
/** Algo nuevo para mostrarle al jugador: una era, un hito o un Big Crunch. */
export type Notice =
  | { kind: 'era'; id: EraId }
  | { kind: 'milestone'; id: MilestoneId }
  /** `crunch` = número de Big Crunch (identifica el aviso). */
  | { kind: 'crunch'; gain: Decimal; crunch: number };
```

3. En `interface GameStore`, agregar:

```ts
  bigCrunch: () => void;
  unlockConstant: (id: ConstantId) => void;
  setPendingConstant: (id: ConstantId, level: number) => void;
  buyPermanentUpgrade: (id: PermanentUpgradeId) => void;
```

4. En el objeto del store, agregar:

```ts
    bigCrunch: () => {
      const prev = get().game;
      const next = bigCrunch(prev);
      if (next === prev) return;
      const notice: Notice = {
        kind: 'crunch',
        gain: singularityGain(prev),
        crunch: next.prestige.crunches,
      };
      set({ game: next, notices: [...get().notices, notice, ...noticesBetween(prev, next)] });
      // El crunch achica las eras desbloqueadas: la era elegida puede quedar bloqueada.
      useUiStore.getState().followNewestEra();
    },
    unlockConstant: (id) => apply((game) => unlockConstant(game, id)),
    setPendingConstant: (id, level) => apply((game) => setPendingConstant(game, id, level)),
    buyPermanentUpgrade: (id) => apply((game) => buyPermanentUpgrade(game, id)),
```

- [ ] **Step 3: Aviso en pantalla**

`src/components/notice-host.tsx`:

1. `import { useFormat } from '@/hooks/use-format';` y dentro de `NoticeHost`, `const format = useFormat();` (junto a `useTranslation`, antes de cualquier `return`).
2. Después del bloque `if (notice.kind === 'era') {…}`:

```tsx
  if (notice.kind === 'crunch') {
    return (
      <Toast
        key={`crunch:${notice.crunch}`}
        notice={notice}
        text={t('notices.crunch', { value: format(notice.gain) })}
      />
    );
  }
```

Con la herramienta **Edit**, en `src/i18n/es.json` reemplazar `"milestone": "Diario: {{value}}",` por:

```json
"milestone": "Diario: {{value}}",
    "crunch": "Nuevo universo: +{{value}} ✦",
```

y en `src/i18n/en.json` reemplazar la línea `"milestone": …` equivalente (leerla primero) agregando debajo `"crunch": "New universe: +{{value}} ✦",` con la misma indentación.

- [ ] **Step 4: Verificar**

Run: `npm test && npm run typecheck`
Expected: verde y limpio.

- [ ] **Step 5: Commit**

```bash
npx prettier --write src/store/game-store.ts src/store/game-store.test.ts src/components/notice-host.tsx
git add src/store/game-store.ts src/store/game-store.test.ts src/components/notice-host.tsx src/i18n/es.json src/i18n/en.json
git commit -m "feat(store): add prestige actions and a toast for each Big Crunch

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 14: Tab Constantes

**Controles:** se revisó `@expo/ui` (skill `expo:expo-ui`): su `Stepper` existe solo en SwiftUI (`@expo/ui/swift-ui`), no hay versión universal ni Compose. Se usa un stepper propio con `Pressable`, igual que el resto de la app, expuesto a lectores de pantalla como un único control `adjustable` (acciones `increment`/`decrement`). El badge de la tab usa `tabBarBadge` de las Tabs de expo-router.

**Archivos:**
- Crear: `src/app/(tabs)/constants.tsx`, `src/screens/constants/index.tsx`, `src/screens/constants/crunch-card.tsx`, `src/screens/constants/crunch-confirm.tsx`, `src/screens/constants/constant-row.tsx`, `src/screens/constants/permanent-row.tsx`, `src/screens/constants/level.ts`, `src/screens/constants/level.test.ts`
- Modificar: `src/app/(tabs)/_layout.tsx`, `src/theme.ts`, `src/i18n/es.json`, `src/i18n/en.json`

- [ ] **Step 1: Test de `signedLevel` (falla)**

`src/screens/constants/level.test.ts`:

```ts
import { signedLevel } from './level';

describe('signedLevel', () => {
  it('shows the sign of the level with a typographic minus', () => {
    expect(signedLevel(2)).toBe('+2');
    expect(signedLevel(0)).toBe('0');
    expect(signedLevel(-3)).toBe('−3');
  });
});
```

Run: `npx jest src/screens/constants/level.test.ts` → FAIL.

`src/screens/constants/level.ts`:

```ts
/** Nivel de constante con signo ("+2", "0", "−3"); el menos es el tipográfico (U+2212). */
export function signedLevel(level: number): string {
  if (level > 0) return `+${level}`;
  if (level < 0) return `\u2212${Math.abs(level)}`;
  return '0';
}
```

Run: `npx jest src/screens/constants/level.test.ts` → PASS.

- [ ] **Step 2: Textos**

Con la herramienta **Edit**:

En `src/i18n/es.json`, en `"tabs"`, reemplazar `"journal": "Diario"\n  },` (la primera aparición, dentro de `tabs`; leer el archivo para tomar el contexto exacto) por:

```json
"journal": "Diario",
    "constants": "Constantes",
    "constantsReadyA11y": "Constantes, Big Crunch disponible"
  },
```

y agregar dos bloques top-level antes de `"settings": {`:

```json
  "constants": {
    "singularities": "{{value}} Singularidades",
    "sectionConstants": "Constantes fundamentales",
    "sectionPermanents": "Mejoras permanentes",
    "nextUniverseHint": "Los cambios en las constantes se aplican en el próximo universo.",
    "activeLevel": "Activa: {{value}}",
    "nextLevel": "Próximo universo",
    "levelA11y": "{{name}}, nivel para el próximo universo",
    "decrease": "Bajar {{name}}",
    "increase": "Subir {{name}}",
    "neutral": "En 0 no cambia nada. Subila o bajala para ver sus efectos.",
    "benefitA11y": "A favor: {{value}}",
    "drawbackA11y": "En contra: {{value}}",
    "effect": {
      "generatorRate": "{{targets}}: producción ×{{value}}",
      "generatorCost": "{{targets}}: costo ×{{value}}",
      "offlineEfficiency": "Progreso sin conexión ×{{value}}"
    },
    "unlock": "Desbloquear · {{value}} ✦",
    "unlockA11y": "Desbloquear {{name}} por {{value}} Singularidades",
    "requiresPrevious": "Desbloqueá primero {{value}}.",
    "permanentBuy": "Comprar · {{value}} ✦",
    "permanentBuyA11y": "Comprar {{name}} por {{value}} Singularidades",
    "permanentOwned": "Comprada"
  },
  "crunch": {
    "explain": "Colapsá el universo: perdés recursos, generadores y mejoras, y ganás Singularidades según las estrellas que se formaron.",
    "button": "Big Crunch · +{{value}} ✦",
    "buttonA11y": "Colapsar el universo y ganar {{value}} Singularidades",
    "locked": "Necesitás tu primera estrella para colapsar el universo.",
    "confirmTitle": "¿Colapsar el universo?",
    "confirmGain": "Vas a ganar {{value}} Singularidades.",
    "confirmKeeps": "Conservás las Singularidades, las constantes, las mejoras permanentes y el Diario.",
    "confirmChange": "{{name}}: {{from}} → {{to}}",
    "confirmNoChanges": "Las constantes quedan como están.",
    "cancel": "Cancelar",
    "confirm": "Colapsar"
  },
```

En `src/i18n/en.json`, lo mismo con:

```json
"journal": "Journal",
    "constants": "Constants",
    "constantsReadyA11y": "Constants, Big Crunch available"
  },
```

(usar el valor real de `tabs.journal` en inglés que haya en el archivo) y:

```json
  "constants": {
    "singularities": "{{value}} Singularities",
    "sectionConstants": "Fundamental constants",
    "sectionPermanents": "Permanent upgrades",
    "nextUniverseHint": "Changes to the constants apply in the next universe.",
    "activeLevel": "Active: {{value}}",
    "nextLevel": "Next universe",
    "levelA11y": "{{name}}, level for the next universe",
    "decrease": "Lower {{name}}",
    "increase": "Raise {{name}}",
    "neutral": "At 0 nothing changes. Raise or lower it to see its effects.",
    "benefitA11y": "Upside: {{value}}",
    "drawbackA11y": "Downside: {{value}}",
    "effect": {
      "generatorRate": "{{targets}}: production ×{{value}}",
      "generatorCost": "{{targets}}: cost ×{{value}}",
      "offlineEfficiency": "Offline progress ×{{value}}"
    },
    "unlock": "Unlock · {{value}} ✦",
    "unlockA11y": "Unlock {{name}} for {{value}} Singularities",
    "requiresPrevious": "Unlock {{value}} first.",
    "permanentBuy": "Buy · {{value}} ✦",
    "permanentBuyA11y": "Buy {{name}} for {{value}} Singularities",
    "permanentOwned": "Owned"
  },
  "crunch": {
    "explain": "Collapse the universe: you lose resources, generators and upgrades, and earn Singularities based on the stars that formed.",
    "button": "Big Crunch · +{{value}} ✦",
    "buttonA11y": "Collapse the universe and earn {{value}} Singularities",
    "locked": "You need your first star to collapse the universe.",
    "confirmTitle": "Collapse the universe?",
    "confirmGain": "You will earn {{value}} Singularities.",
    "confirmKeeps": "You keep your Singularities, constants, permanent upgrades and the Journal.",
    "confirmChange": "{{name}}: {{from}} → {{to}}",
    "confirmNoChanges": "The constants stay as they are.",
    "cancel": "Cancel",
    "confirm": "Collapse"
  },
```

Run: `npx jest src/i18n` → PASS (mismas claves y placeholders en ambos idiomas).

- [ ] **Step 3: Colores**

`src/theme.ts`, agregar a `colors`:

```ts
  /** Efecto a favor / en contra de una constante (siempre junto a una flecha ↑/↓). */
  good: '#53c556',
  bad: '#eb6263',
```

- [ ] **Step 4: Componentes**

`src/screens/constants/crunch-card.tsx`:

```tsx
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { canBigCrunch, singularityGain } from '@/engine';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { colors, radius, spacing } from '@/theme';
import { CrunchConfirm } from './crunch-confirm';

export function CrunchCard() {
  const { t } = useTranslation();
  const format = useFormat();
  const singularities = useGameStore((s) => format(s.game.prestige.singularities));
  const gain = useGameStore((s) => format(singularityGain(s.game)));
  const available = useGameStore((s) => canBigCrunch(s.game));
  const [confirming, setConfirming] = useState(false);

  return (
    <View style={styles.card}>
      <Text style={styles.balance} accessibilityRole="header">
        {t('constants.singularities', { value: singularities })}
      </Text>
      <Text style={styles.explain}>{t('crunch.explain')}</Text>
      {available ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('crunch.buttonA11y', { value: gain })}
          onPress={() => setConfirming(true)}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        >
          <Text style={styles.buttonText}>{t('crunch.button', { value: gain })}</Text>
        </Pressable>
      ) : (
        <Text style={styles.locked}>{t('crunch.locked')}</Text>
      )}
      {confirming && <CrunchConfirm gain={gain} onClose={() => setConfirming(false)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.accent,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.xl,
  },
  balance: { color: colors.text, fontSize: 22, fontWeight: '700', textAlign: 'center' },
  explain: { color: colors.textMuted, fontSize: 13, marginTop: spacing.sm, textAlign: 'center' },
  button: {
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    marginTop: spacing.lg,
  },
  pressed: { opacity: 0.8 },
  buttonText: { color: colors.background, fontWeight: '700', fontVariant: ['tabular-nums'] },
  locked: { color: colors.textMuted, marginTop: spacing.lg, textAlign: 'center' },
});
```

`src/screens/constants/crunch-confirm.tsx`:

```tsx
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { CONSTANT_IDS } from '@/engine';
import { useGameStore } from '@/store/game-store';
import { colors, radius, spacing } from '@/theme';
import { signedLevel } from './level';

/** Confirmación del Big Crunch: ganancia, qué se conserva y cómo cambian las constantes. */
export function CrunchConfirm({ gain, onClose }: { gain: string; onClose: () => void }) {
  const { t } = useTranslation();
  // Referencia guardada en el estado: solo cambia cuando cambian las constantes.
  const constants = useGameStore((s) => s.game.prestige.constants);
  const bigCrunch = useGameStore((s) => s.bigCrunch);
  const changes = CONSTANT_IDS.filter((id) => constants.active[id] !== constants.pending[id]);
  const confirm = () => {
    onClose();
    bigCrunch();
  };

  return (
    <Modal transparent visible animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.dialog} accessibilityViewIsModal>
          <Text style={styles.title} accessibilityRole="header">
            {t('crunch.confirmTitle')}
          </Text>
          <Text style={styles.body}>{t('crunch.confirmGain', { value: gain })}</Text>
          <Text style={styles.body}>{t('crunch.confirmKeeps')}</Text>
          {changes.length === 0 ? (
            <Text style={styles.body}>{t('crunch.confirmNoChanges')}</Text>
          ) : (
            changes.map((id) => (
              <Text key={id} style={styles.change}>
                {t('crunch.confirmChange', {
                  name: t(`constant.${id}.name`),
                  from: signedLevel(constants.active[id]),
                  to: signedLevel(constants.pending[id]),
                })}
              </Text>
            ))
          )}
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              onPress={onClose}
              style={({ pressed }) => [styles.action, styles.cancel, pressed && styles.pressed]}
            >
              <Text style={styles.cancelText}>{t('crunch.cancel')}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={confirm}
              style={({ pressed }) => [styles.action, styles.confirm, pressed && styles.pressed]}
            >
              <Text style={styles.confirmText}>{t('crunch.confirm')}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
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
  change: {
    color: colors.text,
    fontSize: 15,
    marginTop: spacing.sm,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  actions: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.xl },
  action: {
    flex: 1,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  cancel: { backgroundColor: colors.surfaceAlt },
  confirm: { backgroundColor: colors.accent },
  pressed: { opacity: 0.8 },
  cancelText: { color: colors.text, fontWeight: '700' },
  confirmText: { color: colors.background, fontWeight: '700' },
});
```

`src/screens/constants/constant-row.tsx`:

```tsx
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  CONSTANTS,
  CONSTANT_IDS,
  CONSTANT_LEVELS,
  D,
  canUnlockConstant,
  constantEffects,
  type ConstantEffectView,
  type ConstantId,
} from '@/engine';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { colors, radius, spacing } from '@/theme';
import { signedLevel } from './level';

export function ConstantRow({ id }: { id: ConstantId }) {
  const { t } = useTranslation();
  const format = useFormat();
  const index = CONSTANT_IDS.indexOf(id);
  const previous: ConstantId | undefined = index > 0 ? CONSTANT_IDS[index - 1] : undefined;
  const unlocked = useGameStore((s) => s.game.prestige.unlockedConstants.includes(id));
  const previousLocked = useGameStore(
    (s) => previous !== undefined && !s.game.prestige.unlockedConstants.includes(previous),
  );
  const active = useGameStore((s) => s.game.prestige.constants.active[id]);
  const pending = useGameStore((s) => s.game.prestige.constants.pending[id]);
  const canUnlock = useGameStore((s) => canUnlockConstant(s.game, id));
  const unlock = useGameStore((s) => s.unlockConstant);
  const setPending = useGameStore((s) => s.setPendingConstant);
  const name = t(`constant.${id}.name`);

  if (!unlocked) {
    const cost = format(D(CONSTANTS[id].unlockCost), 'ceil');
    return (
      <View style={styles.row}>
        <Text style={styles.name}>{name}</Text>
        <Text style={styles.description}>{t(`constant.${id}.description`)}</Text>
        {previousLocked && previous !== undefined ? (
          <Text style={styles.hint}>
            {t('constants.requiresPrevious', { value: t(`constant.${previous}.name`) })}
          </Text>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('constants.unlockA11y', { name, value: cost })}
            accessibilityState={{ disabled: !canUnlock }}
            disabled={!canUnlock}
            onPress={() => unlock(id)}
            style={({ pressed }) => [
              styles.unlock,
              !canUnlock && styles.unlockDisabled,
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.unlockText, !canUnlock && styles.unlockTextDisabled]}>
              {t('constants.unlock', { value: cost })}
            </Text>
          </Pressable>
        )}
      </View>
    );
  }

  const effects = constantEffects(id, pending);
  const effectText = (e: ConstantEffectView) =>
    t(`constants.effect.${e.type}`, {
      targets: e.generators.map((g) => t(`generator.${g}.name`)).join(', '),
      value: format(e.factor),
    });
  const step = (delta: number) => setPending(id, pending + delta);

  return (
    <View style={styles.row}>
      <View style={styles.header}>
        <Text style={styles.name}>{name}</Text>
        <Text style={styles.active}>
          {t('constants.activeLevel', { value: signedLevel(active) })}
        </Text>
      </View>
      <Text style={styles.description}>{t(`constant.${id}.description`)}</Text>
      <Text style={styles.nextLabel}>{t('constants.nextLevel')}</Text>
      <View
        style={styles.stepper}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={t('constants.levelA11y', { name })}
        accessibilityValue={{ text: signedLevel(pending) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
      >
        <StepButton
          glyph={'\u2212'}
          label={t('constants.decrease', { name })}
          disabled={pending <= CONSTANT_LEVELS.min}
          onPress={() => step(-1)}
        />
        <Text style={styles.level}>{signedLevel(pending)}</Text>
        <StepButton
          glyph="+"
          label={t('constants.increase', { name })}
          disabled={pending >= CONSTANT_LEVELS.max}
          onPress={() => step(1)}
        />
      </View>
      {effects.every((e) => e.neutral) ? (
        <Text style={styles.hint}>{t('constants.neutral')}</Text>
      ) : (
        effects.map((e) => {
          const text = effectText(e);
          return (
            <Text
              key={`${e.type}:${e.generators.join(',')}`}
              style={[styles.effect, e.beneficial ? styles.good : styles.bad]}
              accessibilityLabel={t(e.beneficial ? 'constants.benefitA11y' : 'constants.drawbackA11y', {
                value: text,
              })}
            >
              {e.beneficial ? '\u2191 ' : '\u2193 '}
              {text}
            </Text>
          );
        })
      )}
    </View>
  );
}

/** Botón − / + (glifos, no texto traducible); el nombre accesible lo da `label`. */
function StepButton({
  glyph,
  label,
  disabled,
  onPress,
}: {
  glyph: string;
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.stepButton, disabled && styles.stepDisabled, pressed && styles.pressed]}
    >
      <Text style={[styles.stepGlyph, disabled && styles.stepGlyphDisabled]}>{glyph}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  name: { color: colors.text, fontSize: 16, fontWeight: '700' },
  active: { color: colors.textMuted, fontVariant: ['tabular-nums'] },
  description: { color: colors.textMuted, fontSize: 13, marginTop: spacing.xs },
  nextLabel: { color: colors.textMuted, fontSize: 12, marginTop: spacing.md, textAlign: 'center' },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    marginTop: spacing.xs,
  },
  stepButton: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDisabled: { opacity: 0.4 },
  stepGlyph: { color: colors.text, fontSize: 22, fontWeight: '700' },
  stepGlyphDisabled: { color: colors.textMuted },
  level: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '700',
    minWidth: 40,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  effect: { fontSize: 13, marginTop: spacing.sm, fontVariant: ['tabular-nums'] },
  good: { color: colors.good },
  bad: { color: colors.bad },
  hint: { color: colors.textMuted, fontSize: 13, marginTop: spacing.md, textAlign: 'center' },
  unlock: {
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    marginTop: spacing.md,
  },
  unlockDisabled: { backgroundColor: colors.accentDisabled },
  unlockText: { color: colors.background, fontWeight: '700', fontVariant: ['tabular-nums'] },
  unlockTextDisabled: { color: colors.textMuted },
  pressed: { opacity: 0.8 },
});
```

`src/screens/constants/permanent-row.tsx`:

```tsx
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { D, PERMANENT_UPGRADES, canBuyPermanentUpgrade, type PermanentUpgradeId } from '@/engine';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { colors, radius, spacing } from '@/theme';

export function PermanentRow({ id }: { id: PermanentUpgradeId }) {
  const { t } = useTranslation();
  const format = useFormat();
  const owned = useGameStore((s) => s.game.prestige.permanentUpgrades.includes(id));
  const affordable = useGameStore((s) => canBuyPermanentUpgrade(s.game, id));
  const buy = useGameStore((s) => s.buyPermanentUpgrade);
  const name = t(`permanent.${id}.name`);
  const cost = format(D(PERMANENT_UPGRADES[id].cost), 'ceil');

  return (
    <View style={styles.row}>
      <Text style={styles.name}>{name}</Text>
      <Text style={styles.description}>{t(`permanent.${id}.description`)}</Text>
      {owned ? (
        <Text style={styles.owned}>{t('constants.permanentOwned')}</Text>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('constants.permanentBuyA11y', { name, value: cost })}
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
            {t('constants.permanentBuy', { value: cost })}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  name: { color: colors.text, fontSize: 16, fontWeight: '700' },
  description: { color: colors.textMuted, fontSize: 13, marginTop: spacing.xs },
  owned: { color: colors.accent, fontWeight: '700', marginTop: spacing.md, textAlign: 'center' },
  buy: {
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    marginTop: spacing.md,
  },
  buyDisabled: { backgroundColor: colors.accentDisabled },
  pressed: { opacity: 0.8 },
  buyText: { color: colors.background, fontWeight: '700', fontVariant: ['tabular-nums'] },
  buyTextDisabled: { color: colors.textMuted },
});
```

`src/screens/constants/index.tsx`:

```tsx
import { ScrollView, StyleSheet, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { CONSTANT_IDS, PERMANENT_UPGRADE_IDS } from '@/engine';
import { colors, spacing } from '@/theme';
import { ConstantRow } from './constant-row';
import { CrunchCard } from './crunch-card';
import { PermanentRow } from './permanent-row';

export function ConstantsScreen() {
  const { t } = useTranslation();
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <CrunchCard />
      <Text style={styles.section} accessibilityRole="header">
        {t('constants.sectionConstants')}
      </Text>
      <Text style={styles.hint}>{t('constants.nextUniverseHint')}</Text>
      {CONSTANT_IDS.map((id) => (
        <ConstantRow key={id} id={id} />
      ))}
      <Text style={styles.section} accessibilityRole="header">
        {t('constants.sectionPermanents')}
      </Text>
      {PERMANENT_UPGRADE_IDS.map((id) => (
        <PermanentRow key={id} id={id} />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md },
  section: { color: colors.text, fontSize: 18, fontWeight: '700', marginBottom: spacing.xs },
  hint: { color: colors.textMuted, fontSize: 13, marginBottom: spacing.md },
});
```

`src/app/(tabs)/constants.tsx`:

```tsx
import { ConstantsScreen } from '@/screens/constants';

export default function ConstantsRoute() {
  return <ConstantsScreen />;
}
```

- [ ] **Step 5: Tab con badge**

`src/app/(tabs)/_layout.tsx`: sumar `import { canBigCrunch } from '@/engine';` y `import { useGameStore } from '@/store/game-store';`; dentro del componente, `const crunchReady = useGameStore((s) => canBigCrunch(s.game));`; y entre las tabs `upgrades` y `journal`:

```tsx
      <Tabs.Screen
        name="constants"
        options={{
          title: t('tabs.constants'),
          // Glifo, no texto: el significado lo da tabBarAccessibilityLabel.
          tabBarBadge: crunchReady ? '\u2726' : undefined,
          tabBarAccessibilityLabel: crunchReady ? t('tabs.constantsReadyA11y') : t('tabs.constants'),
        }}
      />
```

- [ ] **Step 6: Verificar**

Run: `npm test && npm run typecheck`
Expected: verde y limpio.

Run: `npx expo start` y abrir en web o en el celular solo para ver que la tab carga sin errores en consola (la prueba completa es la Task 15). Con el modo desarrollo ×100 de Ajustes se llega a la primera estrella en pocos minutos.

- [ ] **Step 7: Commit**

```bash
npx prettier --write "src/app/(tabs)/_layout.tsx" "src/app/(tabs)/constants.tsx" src/theme.ts src/screens/constants/index.tsx src/screens/constants/crunch-card.tsx src/screens/constants/crunch-confirm.tsx src/screens/constants/constant-row.tsx src/screens/constants/permanent-row.tsx src/screens/constants/level.ts src/screens/constants/level.test.ts
git add "src/app/(tabs)/_layout.tsx" "src/app/(tabs)/constants.tsx" src/theme.ts src/screens/constants/index.tsx src/screens/constants/crunch-card.tsx src/screens/constants/crunch-confirm.tsx src/screens/constants/constant-row.tsx src/screens/constants/permanent-row.tsx src/screens/constants/level.ts src/screens/constants/level.test.ts src/i18n/es.json src/i18n/en.json
git commit -m "feat(ui): add the Constants tab with the Big Crunch, constants and permanent upgrades

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 15: Cierre de la fase (controlador, no subagente)

- [ ] **Step 1:** `superpowers:verification-before-completion`: `npm test`, `npm run typecheck`, `npx expo-doctor` y `npm run balance` (con "All balance targets met."). Pegar las salidas.
- [ ] **Step 2: ⚠️ Prueba en el celular (usuario, Expo Go).** `npx expo start`, escanear el QR. Guion:
  1. Ajustes → velocidad ×100 (modo desarrollo).
  2. Jugar hasta la primera estrella: el ícono de la tab Constantes muestra el badge ✦.
  3. Tab Constantes: la tarjeta muestra la ganancia; tocar Big Crunch → el modal muestra ganancia y "Las constantes quedan como están" → Colapsar.
  4. Verificar: el universo vuelve a la Era cuántica, aparece el toast "Nuevo universo: +N ✦", el Diario conserva sus entradas y no se repite el modal de Recombinación al volver a tener átomos.
  5. Desbloquear Gravedad, subirla a +2, ver los efectos ↑ (verde) / ↓ (rojo); comprar una mejora permanente.
  6. Segundo crunch: el modal muestra "Gravedad (G): 0 → +2"; tras colapsar, la fila dice "Activa: +2".
  7. Cambiar el idioma a inglés y revisar la tab.
  8. Con TalkBack (opcional): el stepper se anuncia como control ajustable y se sube/baja deslizando arriba/abajo.
- [ ] **Step 3:** `superpowers:requesting-code-review` sobre toda la fase (`git diff main...fase-3-prestige`). Aplicar lo que corresponda con `superpowers:receiving-code-review`; anotar lo que quede para después en la hoja de ruta ("Pendientes de la revisión de Fase 3").
- [ ] **Step 4:** `superpowers:finishing-a-development-branch` → merge a `main`.
- [ ] **Step 5:** Prompt de traspaso para el chat de la Fase 4 (persistencia, offline, Sentry), incluyendo lo que la Fase 3 deja para ella: `prestige` y `stats.starsProduced` en la serialización, `offlineEfficiency` lista para `simulateOffline`, constantes con niveles enteros a validar al cargar, y los pendientes de la revisión.
