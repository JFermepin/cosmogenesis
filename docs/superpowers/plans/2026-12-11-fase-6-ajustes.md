# Fase 6 — Ajustes y mecánicas: plan de implementación

> **Para agentes:** REQUIRED SUB-SKILL: usar superpowers:subagent-driven-development (o superpowers:dispatching-parallel-agents donde el chat lo indica). Los pasos usan checkboxes (`- [ ]`).
>
> **Cómo está escrito:** el chat 1, frente A (engine), trae el **código completo**: lo implementa `sonnet` y lo revisa `haiku` (cumplimiento) y `opus` (calidad, porque toca guardado y prestige). El resto fija alcance, archivos, interfaces, tests y criterios, sin el código completo, porque depende de lo que deje el chat anterior (igual que en la Fase 5). **Al empezar los chats 2, 3 y 4, ampliar sus tareas con superpowers:writing-plans** antes de despachar subagentes.

**Goal:** sumar al MVP el prólogo del Big Bang, eras comprables con animación propia, capas visuales por mejora, un layout con el cosmos a pantalla completa, bonos por umbral, arquetipos de universo, calor con recompensa, intro y tutorial, y arreglar el bug de la tipografía.

**Architecture:** las mecánicas viven en `src/engine` como funciones puras y datos en `engine/content`, con TDD. Una sola migración de guardado v1 → v2 cubre todos los campos nuevos. La interfaz pasa de pestañas a una sola pantalla con una hoja inferior; la lógica de la hoja, del tutorial y de las capas se separa en módulos puros con tests.

**Tech Stack:** Expo (Expo Go), TypeScript, Zustand, break_eternity.js, Reanimated, gesture-handler, Skia, i18next, Jest.

**Spec:** [`docs/superpowers/specs/2026-12-11-fase-6-ajustes-design.md`](../specs/2026-12-11-fase-6-ajustes-design.md).

---

## Convenciones (valen para todos los chats)

- **Rama de la fase:** `fase-6`, creada desde `main`. Cada frente paralelo trabaja en su propio worktree con una rama que sale de `fase-6` (`fase-6-engine`, `fase-6-layout`, `fase-6-bug`, …) y se mergea en `fase-6` al cerrar su chat. `fase-6` se mergea en `main` en el cierre (chat 4).
- **Comandos:** `npm test` (Jest), `npm run typecheck` (`tsc --noEmit`), `npx prettier --write <archivos>` antes de commitear, `npm run balance` (simulador), `npm run go` (Expo Go).
- **Commits:** uno por tarea, con `git add` de archivos explícitos (nunca `git add -A`). Mensaje en inglés, terminado con `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **Reporte de cada subagente:** qué hizo, resultado de `npm test` y `npm run typecheck`, hash del commit y dudas. Sin pegar diffs. El controlador verifica con `git show --stat`.
- **JSON de i18n:** editarlos con Edit, no con `sed`. Toda clave nueva va en `es.json` y `en.json`.
- **Guardia de balance:** desde la tarea 1A.1, los tests de objetivos de tiempo del simulador (`src/engine/sim/targets.test.ts`, `src/engine/sim/balance.test.ts`, `src/engine/sim/simulate.test.ts`) pueden fallar porque cambia el juego. **No recalibrar en el chat 1:** pasar a `it.skip` solo los tests que fallen por tiempos u objetivos de balance, con el comentario `// Fase 6: lo recalibra la tarea 2A.1`, y listarlos en el reporte. La tarea 2A.1 los reactiva. Un test que falle por otra razón (tipos, invariantes, NaN) se arregla.

---

## Chat 1 — Cimientos

**Sesión:** Sonnet. Skill `superpowers:dispatching-parallel-agents`: tres frentes en paralelo, cada uno en su worktree (`superpowers:using-git-worktrees`). Dentro de cada frente, `superpowers:subagent-driven-development` (un subagente por tarea, revisión entre tareas).

| Frente | Rama | Tareas | Implementa | Cumplimiento | Calidad |
|---|---|---|---|---|---|
| A — Engine | `fase-6-engine` | 1A.1 → 1A.5, en secuencia | `sonnet` | `haiku` | `opus` |
| B — Layout | `fase-6-layout` | 1B.1 → 1B.3 | `sonnet` | `sonnet` | `sonnet` |
| C — Bug | `fase-6-bug` | 1C.1 | `opus` (`systematic-debugging`) | — | `sonnet` |

**Archivos por frente (no se cruzan):**
- A: `src/engine/**`, `src/persistence/serialize.ts`, `src/persistence/migrations.ts` y sus tests y fixtures, `src/store/game-store.ts` (solo acciones nuevas y el encendido temporal), `src/visuals/celebrations.ts` (solo el reexport de umbrales), tests que usan `eraResources` fuera del engine.
- B: `src/app/**`, `src/components/sheet/**`, `src/components/hud.tsx`, `src/components/chip-group.tsx`, `src/screens/**` (estructura, no lógica de compra), `src/theme`, `src/store/ui-store.ts`. **No toca `src/components/resource-bar.tsx`.**
- C: `src/components/resource-bar.tsx` y su test.

**Merge del chat:** C → `fase-6`, después A, después B. Resolver conflictos (si hay) en los tests que usan `eraResources`. Después del merge: `npm test` y `npm run typecheck` verdes en `fase-6`.

⚠️ **Al cerrar el chat 1, el autor prueba en Expo Go:** la hoja (3 alturas, arrastre, toques, botón atrás, modo contemplar), el HUD y el bug de la tipografía en la era Estelar. **Limitación conocida:** entre el chat 1 y el 2 no hay botón para comprar eras, así que en la app no se pasa de la Era Cuántica (las eras se prueban con tests).

---

### Task 1A.1: Big Bang y eras comprables (con la migración v2)

**Files:**
- Modify: `src/engine/content/types.ts` (`EraDef`)
- Modify: `src/engine/content/eras.ts`
- Modify: `src/engine/content/balance.ts`, `src/engine/content/index.ts`
- Modify: `src/engine/state.ts`, `src/engine/conditions.ts`, `src/engine/actions.ts`, `src/engine/tick.ts`, `src/engine/offline.ts`, `src/engine/validate.ts`, `src/engine/index.ts`, `src/engine/testing.ts`
- Modify: `src/engine/sim/policy.ts`
- Modify: `src/persistence/serialize.ts`, `src/persistence/migrations.ts`
- Modify: `src/store/game-store.ts`
- Test: `src/engine/actions.test.ts`, `src/engine/tick.test.ts`, `src/engine/offline.test.ts`, `src/engine/content/content.test.ts`, `src/persistence/migrations.test.ts`, `src/persistence/serialize.test.ts` y todos los tests que usan `eraResources`

- [ ] **Step 1: Tests nuevos (fallan)**

En `src/engine/actions.test.ts`, agregar (importar `igniteBigBang`, `buyEra`, `canBuyEra`, `nextEra`, `prologueTaps` desde `./actions`, `ERAS`, `PROLOGUE_TAPS` desde `./content`, `createInitialState` desde `./state`, y `makeState`, `eraResources` desde `./testing`):

```ts
describe('Big Bang', () => {
  it('a new universe starts before the Big Bang, with no era open', () => {
    const s = createInitialState();
    expect(s.bigBangDone).toBe(false);
    expect(s.unlocked.eras).toEqual([]);
  });

  it('igniteBigBang opens the first era', () => {
    const s = igniteBigBang(createInitialState());
    expect(s.bigBangDone).toBe(true);
    expect(s.unlocked.eras).toEqual(['quantum']);
  });

  it('igniteBigBang twice returns the same state', () => {
    const s = igniteBigBang(createInitialState());
    expect(igniteBigBang(s)).toBe(s);
  });

  it('a tap before the Big Bang does nothing', () => {
    const s = createInitialState();
    expect(tap(s)).toBe(s);
  });

  it('asks for more taps in the first universe than after a crunch', () => {
    const first = createInitialState();
    const later = makeState({ prestige: { crunches: 1 } });
    expect(prologueTaps(first)).toBe(PROLOGUE_TAPS.first);
    expect(prologueTaps(later)).toBe(PROLOGUE_TAPS.afterCrunch);
  });
});

describe('buyEra', () => {
  it('eras no longer open by reaching their cost', () => {
    const s = makeState({ resources: eraResources('nucleosynthesis') });
    expect(s.unlocked.eras).toEqual(['quantum']);
  });

  it('the next era is the one after the newest open era', () => {
    expect(nextEra(makeState())).toBe('nucleosynthesis');
    expect(nextEra(makeState({ era: 'stellar' }))).toBe('planet');
    expect(nextEra(makeState({ era: 'planet' }))).toBeNull();
    expect(nextEra(createInitialState())).toBeNull();
  });

  it('buys the next era and spends its cost', () => {
    const cost = ERAS.nucleosynthesis.cost!;
    const s = makeState({ resources: { [cost.resource]: D(cost.amount).mul(3) } });
    expect(canBuyEra(s, 'nucleosynthesis')).toBe(true);
    const next = buyEra(s, 'nucleosynthesis');
    expect(next.unlocked.eras).toEqual(['quantum', 'nucleosynthesis']);
    expect(next.resources[cost.resource].eq(D(cost.amount).mul(2))).toBe(true);
  });

  it('cannot buy an era it cannot afford, out of order, twice or the first one', () => {
    const poor = makeState();
    expect(buyEra(poor, 'nucleosynthesis')).toBe(poor);
    const rich = makeState({ resources: eraResources('planet') });
    expect(canBuyEra(rich, 'stellar')).toBe(false);
    expect(canBuyEra(rich, 'quantum')).toBe(false);
    const bought = buyEra(rich, 'nucleosynthesis');
    expect(canBuyEra(bought, 'nucleosynthesis')).toBe(false);
  });

  it('buying an era unlocks its generators', () => {
    const cost = ERAS.nucleosynthesis.cost!;
    const s = buyEra(
      makeState({ resources: { [cost.resource]: cost.amount } }),
      'nucleosynthesis',
    );
    expect(s.unlocked.generators).toContain('protonCapture');
  });
});
```

En `src/engine/tick.test.ts`:

```ts
it('produces nothing before the Big Bang', () => {
  const s = makeState({ bigBangDone: false, generators: { fluctuation: 10 } });
  const { state } = tick(s, 10);
  expect(state).toBe(s);
});
```

En `src/engine/offline.test.ts`, reemplazar el test `'reports eras and milestones reached while away'` por:

```ts
it('does not open eras while away: they are bought', () => {
  const s = makeState({ generators: { confinement: 1e9 } });
  const { state, summary } = simulateOffline(s, 3600);
  expect(summary.eras).toEqual([]);
  expect(state.unlocked.eras).toEqual(['quantum']);
  expect(summary.milestones).toContain('firstHadron');
});

it('credits nothing before the Big Bang', () => {
  const s = makeState({ bigBangDone: false, generators: { fluctuation: 10 } });
  const { state, summary } = simulateOffline(s, 3600);
  expect(state).toBe(s);
  expect(summary.seconds).toBe(0);
});
```

> Si `firstHadron` no se cumple con esos generadores, usar cualquier hito de la Era Cuántica que sí se cumpla (ver `src/engine/content/milestones.ts`); lo que importa es que `summary.eras` quede vacío.

En `src/engine/content/content.test.ts`:

```ts
it('only the first era opens by itself; the rest have a positive cost', () => {
  expect(ERAS[ERA_IDS[0]].cost).toBeNull();
  for (const id of ERA_IDS.slice(1)) {
    const cost = ERAS[id].cost;
    expect(cost).not.toBeNull();
    expect(D(cost!.amount).gt(0)).toBe(true);
  }
});
```

En `src/persistence/migrations.test.ts`, dentro de `describe('save v1 fixture')`:

```ts
it('migrates v1 to v2 with the Big Bang already done', () => {
  const loaded = decodeSave(migrate(JSON.parse(JSON.stringify(fixtureV1))))!;
  expect(loaded.state.bigBangDone).toBe(true);
  expect(loaded.state.unlocked.eras).toContain('nucleosynthesis');
});
```

En `src/persistence/serialize.test.ts`:

```ts
it('round-trips bigBangDone', () => {
  const before = createInitialState();
  const loaded = decodeSave(encodeSave({ state: before, pendingEvents: [] }, META))!;
  expect(loaded.state.bigBangDone).toBe(false);
});

it('repairs a missing bigBangDone as done, and rejects a non-boolean', () => {
  const env = encodeSave({ state: makeState(), pendingEvents: [] }, META) as unknown as {
    state: Record<string, unknown>;
  };
  delete env.state.bigBangDone;
  expect(decodeSave(env)!.state.bigBangDone).toBe(true);
  env.state.bigBangDone = 'yes';
  expect(decodeSave(env)).toBeNull();
});
```

> `META` es el `SaveMeta` que ya usen los tests del archivo (`{ sequence: 1, savedAt: 0 }` si no hay uno).

- [ ] **Step 2: Correr y ver que fallan**

Run: `npx jest src/engine src/persistence`
Expected: FAIL (no existen `igniteBigBang`, `buyEra`, `bigBangDone`, `ERAS[...].cost`, la opción `era` de `makeState`).

- [ ] **Step 3: Contenido**

`src/engine/content/types.ts`, reemplazar `EraDef`:

```ts
export interface EraDef {
  id: EraId;
  order: number;
  /**
   * Costo de comprarla (Fase 6: las eras se compran). `null` solo en la primera: la abre el
   * Big Bang.
   */
  cost: { resource: ResourceId; amount: DecimalSource } | null;
}
```

`src/engine/content/eras.ts`:

```ts
import type { EraId } from './ids';
import type { EraDef } from './types';

/** Costos iniciales = los umbrales de desbloqueo del MVP; los recalibra la tarea 2A.1. */
export const ERAS: Readonly<Record<EraId, Readonly<EraDef>>> = {
  quantum: { id: 'quantum', order: 1, cost: null },
  nucleosynthesis: {
    id: 'nucleosynthesis',
    order: 2,
    cost: { resource: 'hadron', amount: 400 },
  },
  stellar: { id: 'stellar', order: 3, cost: { resource: 'atom', amount: 15000 } },
  planet: { id: 'planet', order: 4, cost: { resource: 'heavyElement', amount: 1 } },
};
```

`src/engine/content/balance.ts`, agregar al final:

```ts
/** Toques del prólogo para detonar el Big Bang: el primer universo y los siguientes. */
export const PROLOGUE_TAPS = { first: 15, afterCrunch: 5 } as const;
```

`src/engine/content/index.ts`: cambiar `export { TAP_BASE, TAP_RESOURCE } from './balance';` por `export { PROLOGUE_TAPS, TAP_BASE, TAP_RESOURCE } from './balance';`.

- [ ] **Step 4: Estado, condiciones, tick, offline, validación**

`src/engine/state.ts`: en `GameState`, después de `prestige: PrestigeState;`:

```ts
  /** false hasta detonar el Big Bang (prólogo); el Big Crunch lo vuelve a false. */
  bigBangDone: boolean;
```

y en `createInitialState`, después de `prestige: createInitialPrestige(),`: `bigBangDone: false,`.

`src/engine/conditions.ts`: reemplazar `nextEras` (y su comentario) por:

```ts
/**
 * Fase 6: solo la primera era se abre sola, y recién después del Big Bang. Las demás se
 * compran con `buyEra`, así que acá nunca se agregan.
 */
function nextEras(state: GameState): readonly EraId[] {
  const current = state.unlocked.eras;
  const first = ERA_IDS[0];
  if (!state.bigBangDone || current.includes(first)) return current;
  return [...current, first];
}
```

y quitar `ERAS` del import (queda sin uso).

`src/engine/tick.ts`, primera línea de `tick`:

```ts
  if (!state.bigBangDone) return { state, discarded: false };
```

`src/engine/offline.ts`, en `simulateOffline` reemplazar la línea del `if (absent === 0)` por:

```ts
  if (absent === 0 || !state.bigBangDone) {
    return { state, summary: emptySummary(state, absent), discarded: false };
  }
```

`src/engine/validate.ts`, en `isStateValid`, agregar a la cadena de `&&`:

```ts
    typeof state.bigBangDone === 'boolean' &&
```

- [ ] **Step 5: Acciones**

`src/engine/actions.ts`: agregar `ERAS`, `ERA_IDS`, `PROLOGUE_TAPS` y `type EraId` al import de `./content`. Al comienzo de `tap`:

```ts
  if (!state.bigBangDone) return state;
```

Y agregar al final:

```ts
/** Detona el Big Bang: abre la primera era. Misma referencia si ya estaba hecho. */
export function igniteBigBang(state: GameState): GameState {
  if (state.bigBangDone) return state;
  return updateProgress({ ...state, bigBangDone: true });
}

/** Toques del prólogo que pide este universo. */
export function prologueTaps(state: GameState): number {
  return state.prestige.crunches === 0 ? PROLOGUE_TAPS.first : PROLOGUE_TAPS.afterCrunch;
}

/** La era que se puede comprar ahora (la que sigue a la última abierta), o null. */
export function nextEra(state: GameState): EraId | null {
  if (!state.bigBangDone) return null;
  for (let i = 1; i < ERA_IDS.length; i++) {
    const id = ERA_IDS[i];
    if (!state.unlocked.eras.includes(id)) {
      return state.unlocked.eras.includes(ERA_IDS[i - 1]) ? id : null;
    }
  }
  return null;
}

export function canBuyEra(state: GameState, id: EraId): boolean {
  const cost = ERAS[id].cost;
  if (cost === null || nextEra(state) !== id) return false;
  return canAfford(state.resources[cost.resource], cost.amount);
}

export function buyEra(state: GameState, id: EraId): GameState {
  if (!canBuyEra(state, id)) return state;
  const cost = ERAS[id].cost!;
  return updateProgress({
    ...state,
    resources: withEntry(
      state.resources,
      cost.resource,
      spend(state.resources[cost.resource], cost.amount),
    ),
    unlocked: { ...state.unlocked, eras: [...state.unlocked.eras, id] },
  });
}
```

`src/engine/index.ts`: agregar `buyEra`, `canBuyEra`, `igniteBigBang`, `nextEra`, `prologueTaps` al `export { ... } from './actions'`.

- [ ] **Step 6: Helper de tests**

`src/engine/testing.ts`:
- En `StateOverrides`, agregar:

```ts
  /** Abre las eras hasta esta inclusive (como si se hubieran comprado). */
  era?: EraId;
  /** Default true: los tests arrancan después del Big Bang. */
  bigBangDone?: boolean;
```

- En `makeState`, en el objeto que se pasa a `updateProgress`, agregar:

```ts
    bigBangDone: overrides.bigBangDone ?? true,
    unlocked: {
      ...base.unlocked,
      eras:
        overrides.era === undefined || overrides.bigBangDone === false
          ? []
          : ERA_IDS.slice(0, ERA_IDS.indexOf(overrides.era) + 1),
    },
```

- Reemplazar `eraResources` por:

```ts
/**
 * Lo que cuestan las eras hasta `era` inclusive, leído del contenido: alcanza para comprarlas
 * en orden. No las abre (para eso, la opción `era` de makeState).
 */
export function eraResources(era: EraId): Partial<Record<ResourceId, DecimalSource>> {
  const resources: Partial<Record<ResourceId, DecimalSource>> = {};
  for (const id of ERA_IDS.slice(0, ERA_IDS.indexOf(era) + 1)) {
    const cost = ERAS[id].cost;
    if (cost) resources[cost.resource] = cost.amount;
  }
  return resources;
}
```

- **Actualizar los usos existentes** (`grep -rn "eraResources" src`): donde un test hace `makeState({ resources: eraResources(X), ... })` para tener la era abierta, agregar `era: X` sin quitar los recursos: `makeState({ era: X, resources: eraResources(X), ... })`. Archivos: `actions.test.ts`, `conditions.test.ts`, `offline.test.ts`, `prestige.test.ts`, `progress.test.ts`, `sim/policy.test.ts`, `sim/simulate.test.ts`, `store/game-store.test.ts`, `visuals/app-live-deps.test.ts`, `visuals/cosmos-stage.test.ts`. Un test que esperaba que una era se abriera **sola** al juntar recursos (progreso, avisos, offline) ahora la compra con `buyEra`, o se reescribe para la regla nueva.

- [ ] **Step 7: Simulador**

`src/engine/sim/policy.ts`:
- Importar `ERA_IDS` de `../content` y `buyEra`, `igniteBigBang` de `../actions`.
- En `buyEverything`, primera línea del `for` de pasadas (las eras primero):

```ts
    for (const id of ERA_IDS) s = buyEra(s, id);
```

- En `playStep`, después de `let s = state;`:

```ts
  // El jugador simulado detona el Big Bang en cuanto empieza el universo.
  if (!s.bigBangDone) s = igniteBigBang(s);
```

- [ ] **Step 8: Guardado**

`src/persistence/migrations.ts`:

```ts
export const CURRENT_SAVE_VERSION = 2;
```

y reemplazar `MIGRATIONS`:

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

> `isRecord` está definido más abajo en el mismo archivo como `const`: moverlo arriba de `MIGRATIONS`.

`src/persistence/serialize.ts`:
- En `SerializedState`, agregar `bigBangDone: boolean;`.
- En `encodeSave`, dentro de `state: { ... }`: `bigBangDone: state.bigBangDone,`.
- Agregar, junto a `seconds`:

```ts
/** Booleano opcional: si falta, el default; si no es booleano, el slot está corrupto. */
function bool(value: unknown, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  if (typeof value !== 'boolean') throw new Corrupt();
  return value;
}
```

- En `decodeState`, en el objeto devuelto: `bigBangDone: bool(raw.bigBangDone, true),` (si falta, se repara como hecho: nunca mostrar el prólogo en medio de una partida).

`src/persistence/migrations.test.ts`, test `'keeps every field of the fixture'`: la v2 agrega campos. Antes de las comparaciones, agregar y usar este helper (las tareas 1A.3 a 1A.5 le suman sus campos):

```ts
/** Campos que la v2 agrega a un guardado v1; no estaban en el fixture. */
function stripV2Fields(envelope: Record<string, any>): void {
  expect(envelope.saveVersion).toBe(CURRENT_SAVE_VERSION);
  envelope.saveVersion = 1;
  expect(envelope.state.bigBangDone).toBe(true);
  delete envelope.state.bigBangDone;
}
```

llamado como `stripV2Fields(reEncoded);` antes de `expect(reEncoded).toEqual(fixture)`. Importar `CURRENT_SAVE_VERSION` de `./migrations`. Si un test del archivo verificaba `CURRENT_SAVE_VERSION === 1` o que `MIGRATIONS` estuviera vacío, adaptarlo a la v2.

- [ ] **Step 9: Store (encendido temporal y acción de era)**

`src/store/game-store.ts`:
- Agregar `buyEra: (id: EraId) => void;` a la interfaz del store y su implementación `buyEra: (id) => apply((game) => buyEra(game, id)),` junto a `buyProject`.
- **Encendido temporal**, hasta que el chat 3 haga el prólogo: en cada lugar donde el store pone un `game` nuevo (`game: createInitialState()`, el parámetro default `game: GameState = createInitialState()`, el resultado de `bigCrunch` y la carga de un guardado), envolverlo en `igniteBigBang(...)`, con el comentario `// TEMPORAL (Fase 6, chat 1): lo reemplaza el prólogo (tarea 3.1).` En `bigCrunch`: `const next = igniteBigBang(bigCrunch(prev));` (si el crunch no procede devuelve `prev`, que ya tiene el Big Bang hecho, así que `next === prev` sigue funcionando).

- [ ] **Step 10: Correr todo**

Run: `npm test` y `npm run typecheck`
Expected: verdes, salvo los tests de objetivos de balance que se pasen a `it.skip` según la convención de la guardia de balance.

- [ ] **Step 11: Commit**

```bash
npx prettier --write <archivos tocados>
git add <archivos tocados, uno por uno>
git commit -m "feat(engine): add the Big Bang and buyable eras, with save v2"
```

---

### Task 1A.2: Bonos por umbral

**Files:**
- Modify: `src/engine/content/balance.ts`, `src/engine/content/index.ts`, `src/engine/formulas.ts`, `src/engine/index.ts`, `src/visuals/celebrations.ts`
- Test: `src/engine/formulas.test.ts`, `src/engine/content/content.test.ts`

- [ ] **Step 1: Tests (fallan)**

`src/engine/formulas.test.ts` (importar `thresholdMultiplier`, `nextThreshold`, `GENERATOR_THRESHOLDS`, `THRESHOLD_FACTOR`):

```ts
describe('generator thresholds', () => {
  it('doubles production at each threshold reached', () => {
    const at = (n: number) => thresholdMultiplier(makeState({ generators: { fluctuation: n } }), 'fluctuation');
    expect(at(9).eq(1)).toBe(true);
    expect(at(10).eq(2)).toBe(true);
    expect(at(25).eq(4)).toBe(true);
    expect(at(99).eq(8)).toBe(true);
    expect(at(100).eq(16)).toBe(true);
    expect(at(5000).eq(16)).toBe(true);
  });

  it('is part of the production rate', () => {
    const s = makeState({ generators: { fluctuation: 10 } });
    // 10 unidades × 1/s × ×2 del primer umbral (sin mejoras ni permanentes).
    expect(productionPerSecond(s, 'fluctuation').eq(20)).toBe(true);
  });

  it('reports the next threshold, or null after the last one', () => {
    const next = (n: number) => nextThreshold(makeState({ generators: { fluctuation: n } }), 'fluctuation');
    expect(next(0)).toBe(10);
    expect(next(10)).toBe(25);
    expect(next(99)).toBe(100);
    expect(next(100)).toBeNull();
  });
});
```

`src/engine/content/content.test.ts`:

```ts
it('generator thresholds are increasing positive integers and the factor is > 1', () => {
  GENERATOR_THRESHOLDS.forEach((t, i) => {
    expect(Number.isInteger(t) && t > 0).toBe(true);
    if (i > 0) expect(t).toBeGreaterThan(GENERATOR_THRESHOLDS[i - 1]);
  });
  expect(D(THRESHOLD_FACTOR).gt(1)).toBe(true);
});
```

- [ ] **Step 2: Correr y ver que fallan**

Run: `npx jest src/engine/formulas.test.ts src/engine/content`
Expected: FAIL (no existen las funciones ni las constantes).

- [ ] **Step 3: Implementación**

`src/engine/content/balance.ts`:

```ts
/** Cantidades de un generador que multiplican su producción por THRESHOLD_FACTOR (Fase 6). */
export const GENERATOR_THRESHOLDS = [10, 25, 50, 100] as const;
export type GeneratorThreshold = (typeof GENERATOR_THRESHOLDS)[number];
export const THRESHOLD_FACTOR: DecimalSource = 2;
```

`src/engine/content/index.ts`: exportar `GENERATOR_THRESHOLDS`, `THRESHOLD_FACTOR` y `type GeneratorThreshold` desde `./balance`.

`src/engine/formulas.ts` (importar `GENERATOR_THRESHOLDS`, `THRESHOLD_FACTOR`, `type GeneratorThreshold`):

```ts
/** THRESHOLD_FACTOR elevado a la cantidad de umbrales alcanzados por el generador. */
export function thresholdMultiplier(state: GameState, id: GeneratorId): Decimal {
  const owned = state.generators[id];
  const reached = GENERATOR_THRESHOLDS.filter((t) => owned.gte(t)).length;
  return reached === 0 ? D(1) : snapDecimal(D(THRESHOLD_FACTOR).pow(reached));
}

/** El próximo umbral del generador, o null si ya pasó el último. */
export function nextThreshold(state: GameState, id: GeneratorId): GeneratorThreshold | null {
  const owned = state.generators[id];
  return GENERATOR_THRESHOLDS.find((t) => owned.lt(t)) ?? null;
}
```

En `generatorMultiplier`, sumar el factor al final de la cadena:

```ts
  return fromUpgrades
    .mul(permanentGeneratorMultiplier(state, id))
    .mul(constantFactor(state, id, 'generatorRate'))
    .mul(thresholdMultiplier(state, id));
```

`src/engine/index.ts`: exportar `nextThreshold`, `thresholdMultiplier` desde `./formulas`.

`src/visuals/celebrations.ts`: reemplazar las dos primeras líneas de constantes por un reexport, para que lo visual y el engine usen los mismos umbrales:

```ts
import { GENERATOR_THRESHOLDS, type GeneratorThreshold } from '@/engine';

export const THRESHOLDS = GENERATOR_THRESHOLDS;
export type Threshold = GeneratorThreshold;
```

- [ ] **Step 4: Ajustar tests existentes**

Los tests que esperan una producción exacta con 10 o más unidades de un generador cambian de valor (×2, ×4, …). Actualizar el número esperado y dejar un comentario con el umbral que lo explica. No cambiar la lógica de esos tests.

- [ ] **Step 5: Correr todo**

Run: `npm test` y `npm run typecheck`
Expected: verdes (con la convención de la guardia de balance).

- [ ] **Step 6: Commit**

```bash
git add <archivos>
git commit -m "feat(engine): double generator output at 10, 25, 50 and 100 units"
```

---

### Task 1A.3: Arquetipos de universo

**Decisión de este plan (corrige el spec):** el "Universo afinado" da **el Planeta rocoso a mitad de costo**, no "×2 a la era Planeta": esa era no tiene generadores, así que un multiplicador no haría nada. Actualizar la tabla de la sección 7 del spec en el mismo commit.

**Files:**
- Modify: `src/engine/content/ids.ts`, `src/engine/content/types.ts`, `src/engine/content/index.ts`, `src/engine/content/prestige.ts`
- Create: `src/engine/content/archetypes.ts`
- Create: `src/engine/archetypes.ts`
- Modify: `src/engine/state.ts`, `src/engine/progress.ts`, `src/engine/formulas.ts`, `src/engine/actions.ts`, `src/engine/validate.ts`, `src/engine/index.ts`, `src/engine/testing.ts`
- Modify: `src/persistence/serialize.ts`, `src/persistence/migrations.test.ts`
- Modify: `docs/superpowers/specs/2026-12-11-fase-6-ajustes-design.md` (sección 7)
- Test: `src/engine/archetypes.test.ts` (nuevo), `src/engine/content/content.test.ts`, `src/engine/formulas.test.ts`, `src/persistence/serialize.test.ts`

- [ ] **Step 1: Tests (fallan)**

`src/engine/archetypes.test.ts`:

```ts
import {
  activeArchetype,
  archetypeFor,
  archetypeGeneratorFactor,
  pendingArchetype,
} from './archetypes';
import { CONSTANT_IDS, type ConstantId } from './content';
import { offlineEfficiency, productionPerSecond, projectCost, tapValue } from './formulas';
import { bigCrunch } from './prestige';
import { constantLevels } from './state';
import { makeState } from './testing';
import { D } from './decimal';

const ALL: ConstantId[] = [...CONSTANT_IDS];
const lv = (g = 0, a = 0, l = 0) =>
  constantLevels({ gravity: g, fineStructure: a, darkEnergy: l });

describe('archetypeFor', () => {
  it('fine-tuned: all three unlocked and within ±1', () => {
    expect(archetypeFor(lv(1, -1, 0), ALL)).toBe('fineTuned');
    expect(archetypeFor(lv(0, 0, 0), ['gravity', 'fineStructure'])).toBeNull();
    expect(archetypeFor(lv(2, 0, 0), ALL)).toBeNull();
  });

  it('extreme: every unlocked constant at ±3 (needs at least one)', () => {
    expect(archetypeFor(lv(3), ['gravity'])).toBe('extreme');
    expect(archetypeFor(lv(-3), ['gravity'])).toBe('extreme');
    expect(archetypeFor(lv(3, 2), ['gravity', 'fineStructure'])).toBe('fiery');
    expect(archetypeFor(lv(), [])).toBeNull();
  });

  it('extreme wins over the great collapse and the fiery universe (priority)', () => {
    expect(archetypeFor(lv(3, 3, -3), ALL)).toBe('extreme');
    expect(archetypeFor(lv(3, 0, -2), ALL)).toBe('greatCollapse');
  });

  it('the other archetypes', () => {
    expect(archetypeFor(lv(2, 2, 0), ALL)).toBe('fiery');
    expect(archetypeFor(lv(-1, 0, 2), ALL)).toBe('bigFreeze');
    expect(archetypeFor(lv(0, 2, 1), ALL)).toBe('luminous');
  });

  it('a condition on a locked constant is never met', () => {
    expect(archetypeFor(lv(2, 2, 0), ['gravity'])).toBeNull();
  });
});

describe('active and pending archetype', () => {
  it('active reads the active levels; pending reads the pending ones', () => {
    const s = makeState({
      prestige: {
        unlockedConstants: ALL,
        constants: { active: lv(2, 2, 0), pending: lv(0, 2, 1) },
      },
    });
    expect(activeArchetype(s)).toBe('fiery');
    expect(pendingArchetype(s)).toBe('luminous');
  });
});

describe('discovery', () => {
  it('records the active archetype as discovered, once', () => {
    const s = makeState({
      prestige: { unlockedConstants: ALL, constants: { active: lv(2, 2, 0), pending: lv(2, 2, 0) } },
    });
    expect(s.prestige.discoveredArchetypes).toEqual(['fiery']);
  });

  it('a Big Crunch into a new archetype discovers it and keeps the old ones', () => {
    const s = makeState({
      starsProduced: 1e6,
      prestige: {
        unlockedConstants: ALL,
        constants: { active: lv(2, 2, 0), pending: lv(0, 2, 1) },
        discoveredArchetypes: ['fiery'],
      },
    });
    const next = bigCrunch(s);
    expect(next.prestige.discoveredArchetypes).toEqual(['fiery', 'luminous']);
  });
});

describe('archetype effects', () => {
  const withActive = (active: ReturnType<typeof lv>, extra = {}) =>
    makeState({
      ...extra,
      prestige: { unlockedConstants: ALL, constants: { active, pending: active } },
    });

  it('fine-tuned halves the rocky planet cost', () => {
    const base = withActive(lv(2, 0, 0));
    const tuned = withActive(lv(0, 0, 0));
    expect(projectCost(tuned, 'rockyPlanet').eq(projectCost(base, 'rockyPlanet').div(2))).toBe(true);
  });

  it('fiery doubles supernovas only', () => {
    const fiery = withActive(lv(2, 2, 0));
    expect(archetypeGeneratorFactor(fiery, 'supernova').eq(2)).toBe(true);
    expect(archetypeGeneratorFactor(fiery, 'gasCloud').eq(1)).toBe(true);
  });

  it('extreme multiplies every generator', () => {
    const extreme = withActive(lv(3, -3, 3));
    expect(archetypeGeneratorFactor(extreme, 'fluctuation').eq(1.5)).toBe(true);
    const s = withActive(lv(3, -3, 3), { generators: { fluctuation: 1 } });
    const plain = withActive(lv(0, 0, 2), { generators: { fluctuation: 1 } });
    expect(productionPerSecond(s, 'fluctuation').eq(productionPerSecond(plain, 'fluctuation').mul(1.5))).toBe(true);
  });

  it('luminous triples the tap', () => {
    const plain = withActive(lv(0, 2, 0));
    const luminous = withActive(lv(0, 2, 1));
    expect(tapValue(luminous).eq(tapValue(plain).mul(3))).toBe(true);
  });

  it('offline efficiency never goes above 1', () => {
    const frozen = withActive(lv(-3, 0, 3));
    expect(offlineEfficiency(frozen).lte(1)).toBe(true);
    expect(offlineEfficiency(frozen).eq(1)).toBe(true);
  });
});
```

> En `extreme multiplies every generator`, `fluctuation` no tiene efectos de constantes, así que G, α y Λ no cambian su tasa: la única diferencia con `plain` (Λ+2 sola, sin arquetipo) es el ×1,5.

`src/engine/content/content.test.ts`:

```ts
it('every archetype has at least one condition and a known effect', () => {
  for (const id of ARCHETYPE_IDS) {
    const { condition, effect } = ARCHETYPES[id];
    expect(ARCHETYPES[id].id).toBe(id);
    const hasLevels = condition.levels !== undefined && Object.keys(condition.levels).length > 0;
    expect(hasLevels || condition.allUnlockedAbsAtLeast !== undefined).toBe(true);
    if (effect.type === 'projectCost') expect(PROJECT_IDS).toContain(effect.project);
    if (effect.type === 'generatorMultiplier') {
      for (const g of effect.generators) expect(GENERATOR_IDS).toContain(g);
    }
  }
});
```

`src/persistence/serialize.test.ts`:

```ts
it('round-trips discovered archetypes and drops unknown ids', () => {
  const s = makeState({ prestige: { discoveredArchetypes: ['fiery', 'luminous'] } });
  const env = encodeSave({ state: s, pendingEvents: [] }, META) as any;
  expect(decodeSave(env)!.state.prestige.discoveredArchetypes).toEqual(['fiery', 'luminous']);
  env.state.prestige.discoveredArchetypes = ['fiery', 'nope'];
  expect(decodeSave(env)!.state.prestige.discoveredArchetypes).toEqual(['fiery']);
});
```

- [ ] **Step 2: Correr y ver que fallan**

Run: `npx jest src/engine src/persistence`
Expected: FAIL.

- [ ] **Step 3: Contenido**

`src/engine/content/ids.ts`, al final:

```ts
/** Arquetipos de universo. El orden es la prioridad: si una combinación cumple dos, gana el primero. */
export const ARCHETYPE_IDS = [
  'fineTuned',
  'extreme',
  'greatCollapse',
  'fiery',
  'bigFreeze',
  'luminous',
] as const;
export type ArchetypeId = (typeof ARCHETYPE_IDS)[number];
```

`src/engine/content/types.ts` (agregar `ArchetypeId` al import de `./ids`):

```ts
export interface LevelRange {
  min?: number;
  max?: number;
}

/** Condición de un arquetipo sobre los niveles de las constantes. */
export interface ArchetypeCondition {
  /** Cada constante listada tiene que estar desbloqueada y con su nivel dentro del rango. */
  levels?: Partial<Record<ConstantId, LevelRange>>;
  /** Todas las constantes desbloqueadas (al menos una) con |nivel| ≥ este valor. */
  allUnlockedAbsAtLeast?: number;
}

export type ArchetypeEffect =
  | { type: 'globalMultiplier'; factor: DecimalSource }
  | { type: 'generatorMultiplier'; generators: readonly GeneratorId[]; factor: DecimalSource }
  | { type: 'tapMultiplier'; factor: DecimalSource }
  /** Multiplica la eficiencia offline; el total se acota a OFFLINE_EFFICIENCY_CAP. */
  | { type: 'offlineEfficiency'; factor: DecimalSource }
  | { type: 'projectCost'; project: ProjectId; factor: DecimalSource };

export interface ArchetypeDef {
  id: ArchetypeId;
  condition: ArchetypeCondition;
  effect: ArchetypeEffect;
}
```

`src/engine/content/archetypes.ts`:

```ts
import type { ArchetypeId } from './ids';
import type { ArchetypeDef } from './types';

const NEAR_ZERO = { min: -1, max: 1 };

/** Factores iniciales; los recalibra la tarea 2A.1. Prioridad: orden de ARCHETYPE_IDS. */
export const ARCHETYPES: Readonly<Record<ArchetypeId, Readonly<ArchetypeDef>>> = {
  /** Principio antrópico: las tres constantes cerca de sus valores reales. */
  fineTuned: {
    id: 'fineTuned',
    condition: { levels: { gravity: NEAR_ZERO, fineStructure: NEAR_ZERO, darkEnergy: NEAR_ZERO } },
    effect: { type: 'projectCost', project: 'rockyPlanet', factor: 0.5 },
  },
  extreme: {
    id: 'extreme',
    condition: { allUnlockedAbsAtLeast: 3 },
    effect: { type: 'globalMultiplier', factor: 1.5 },
  },
  greatCollapse: {
    id: 'greatCollapse',
    condition: { levels: { gravity: { min: 3 }, darkEnergy: { max: -2 } } },
    effect: { type: 'generatorMultiplier', generators: ['stellarCollapse'], factor: 2 },
  },
  fiery: {
    id: 'fiery',
    condition: { levels: { gravity: { min: 2 }, fineStructure: { min: 2 } } },
    effect: { type: 'generatorMultiplier', generators: ['supernova'], factor: 2 },
  },
  bigFreeze: {
    id: 'bigFreeze',
    condition: { levels: { darkEnergy: { min: 2 }, gravity: { max: -1 } } },
    effect: { type: 'offlineEfficiency', factor: 1.25 },
  },
  luminous: {
    id: 'luminous',
    condition: { levels: { fineStructure: { min: 2 }, darkEnergy: { min: 1 } } },
    effect: { type: 'tapMultiplier', factor: 3 },
  },
};
```

`src/engine/content/prestige.ts`, al final:

```ts
/** La eficiencia offline nunca supera esto: ausentarse no rinde más que jugar. */
export const OFFLINE_EFFICIENCY_CAP: DecimalSource = 1;
```

`src/engine/content/index.ts`: `export { ARCHETYPES } from './archetypes';` y sumar `OFFLINE_EFFICIENCY_CAP` al export de `./prestige`.

- [ ] **Step 4: Lógica pura**

`src/engine/archetypes.ts`:

```ts
import {
  ARCHETYPES,
  ARCHETYPE_IDS,
  type ArchetypeCondition,
  type ArchetypeId,
  type ConstantId,
  type GeneratorId,
  type LevelRange,
} from './content';
import { D, type Decimal } from './decimal';
import type { GameState } from './state';

type Levels = Readonly<Record<ConstantId, number>>;

function matches(c: ArchetypeCondition, levels: Levels, unlocked: readonly ConstantId[]): boolean {
  if (c.levels) {
    for (const [id, range] of Object.entries(c.levels) as [ConstantId, LevelRange][]) {
      if (!unlocked.includes(id)) return false;
      const level = levels[id];
      if (range.min !== undefined && level < range.min) return false;
      if (range.max !== undefined && level > range.max) return false;
    }
  }
  if (c.allUnlockedAbsAtLeast !== undefined) {
    const min = c.allUnlockedAbsAtLeast;
    if (unlocked.length === 0) return false;
    if (!unlocked.every((id) => Math.abs(levels[id]) >= min)) return false;
  }
  return true;
}

/** El arquetipo que forman estos niveles (el de mayor prioridad), o null. */
export function archetypeFor(levels: Levels, unlocked: readonly ConstantId[]): ArchetypeId | null {
  return ARCHETYPE_IDS.find((id) => matches(ARCHETYPES[id].condition, levels, unlocked)) ?? null;
}

/** El arquetipo del universo actual (constantes activas). */
export function activeArchetype(state: GameState): ArchetypeId | null {
  return archetypeFor(state.prestige.constants.active, state.prestige.unlockedConstants);
}

/** El que formarían las constantes elegidas para el próximo universo (vista previa de la UI). */
export function pendingArchetype(state: GameState): ArchetypeId | null {
  return archetypeFor(state.prestige.constants.pending, state.prestige.unlockedConstants);
}

/** Factor del arquetipo activo para un efecto que no depende del generador; 1 si no aplica. */
export function archetypeFactor(
  state: GameState,
  type: 'globalMultiplier' | 'tapMultiplier' | 'offlineEfficiency',
): Decimal {
  const id = activeArchetype(state);
  if (id === null) return D(1);
  const effect = ARCHETYPES[id].effect;
  return effect.type === type ? D(effect.factor) : D(1);
}

/** Factor del arquetipo activo sobre la producción de un generador (global o específico). */
export function archetypeGeneratorFactor(state: GameState, generator: GeneratorId): Decimal {
  const id = activeArchetype(state);
  if (id === null) return D(1);
  const effect = ARCHETYPES[id].effect;
  if (effect.type === 'globalMultiplier') return D(effect.factor);
  if (effect.type === 'generatorMultiplier' && effect.generators.includes(generator)) {
    return D(effect.factor);
  }
  return D(1);
}

/** Registra el arquetipo activo como descubierto. Misma referencia si no hay nada nuevo. */
export function updateDiscoveries(state: GameState): GameState {
  const id = activeArchetype(state);
  const { discoveredArchetypes } = state.prestige;
  if (id === null || discoveredArchetypes.includes(id)) return state;
  return {
    ...state,
    prestige: { ...state.prestige, discoveredArchetypes: [...discoveredArchetypes, id] },
  };
}
```

- [ ] **Step 5: Estado, progreso, fórmulas, acciones, validación**

`src/engine/state.ts`: en `PrestigeState`, agregar

```ts
  /** Arquetipos que el jugador ya formó alguna vez (sobreviven al Big Crunch). */
  discoveredArchetypes: readonly ArchetypeId[];
```

(importar `type ArchetypeId`), y en `createInitialPrestige`: `discoveredArchetypes: [],`.

`src/engine/progress.ts`: importar `updateDiscoveries` de `./archetypes` y cambiar `updateProgress`:

```ts
export function updateProgress(state: GameState): GameState {
  return updateDiscoveries(updateMilestones(updateUnlocks(state)));
}
```

(y su comentario: "Desbloqueos, hitos y arquetipos descubiertos").

`src/engine/formulas.ts` (importar `archetypeFactor`, `archetypeGeneratorFactor`, `activeArchetype` de `./archetypes`; `ARCHETYPES`, `OFFLINE_EFFICIENCY_CAP`, `PROJECTS`, `type ProjectId` de `./content`):
- `generatorMultiplier`: sumar `.mul(archetypeGeneratorFactor(state, id))` a la cadena.
- `tapValue`: sumar `.mul(archetypeFactor(state, 'tapMultiplier'))` al final.
- `offlineEfficiency`: antes del `return acc;`:

```ts
  acc = acc.mul(archetypeFactor(state, 'offlineEfficiency'));
  return acc.gt(OFFLINE_EFFICIENCY_CAP) ? D(OFFLINE_EFFICIENCY_CAP) : acc;
```

- Nueva:

```ts
/** Costo de un proyecto, con el efecto del arquetipo activo. */
export function projectCost(state: GameState, id: ProjectId): Decimal {
  const base = D(PROJECTS[id].cost.amount);
  const archetype = activeArchetype(state);
  if (archetype === null) return base;
  const effect = ARCHETYPES[archetype].effect;
  return effect.type === 'projectCost' && effect.project === id
    ? snapDecimal(base.mul(effect.factor))
    : base;
}
```

`src/engine/actions.ts`: en `canBuyProject` y `buyProject`, usar `projectCost(state, id)` en lugar de `amount` (el `resource` sigue saliendo de `PROJECTS[id].cost`).

`src/engine/validate.ts`: agregar `knownUniqueIds(prestige.discoveredArchetypes, ARCHETYPE_IDS) &&` (importar `ARCHETYPE_IDS`).

`src/engine/testing.ts`, en `copyPrestige`: `discoveredArchetypes: [...prestige.discoveredArchetypes],`.

`src/engine/index.ts`: exportar `activeArchetype`, `archetypeFor`, `pendingArchetype` desde `./archetypes`, y `projectCost` desde `./formulas`.

- [ ] **Step 6: Guardado**

`src/persistence/serialize.ts`:
- `SerializedState.prestige`: `discoveredArchetypes: string[];`
- `encodeSave`: `discoveredArchetypes: [...prestige.discoveredArchetypes],`
- `decodePrestige`: `discoveredArchetypes: idList(raw.discoveredArchetypes, ARCHETYPE_IDS),` (importar `ARCHETYPE_IDS` de `@/engine`).

`src/persistence/migrations.test.ts`, en `stripV2Fields`:

```ts
  expect(envelope.state.prestige.discoveredArchetypes).toEqual([]);
  delete envelope.state.prestige.discoveredArchetypes;
```

> Si el fixture v1 tiene constantes activas que ya forman un arquetipo, `updateProgress` lo descubre al cargar: en ese caso esperar ese id en lugar de `[]`.

- [ ] **Step 7: Spec**

En `docs/superpowers/specs/2026-12-11-fase-6-ajustes-design.md`, sección 7, fila "Universo afinado": cambiar el bono a "Planeta rocoso a mitad de costo", y agregar debajo de la tabla: "El afinado no multiplica la era Planeta porque esa era no tiene generadores."

- [ ] **Step 8: Correr todo y commit**

Run: `npm test` y `npm run typecheck` → verdes.

```bash
git add <archivos>
git commit -m "feat(engine): add universe archetypes formed by the constants"
```

---

### Task 1A.4: Forja estelar y multiplicador de calor

**Files:**
- Modify: `src/engine/content/ids.ts`, `src/engine/content/types.ts`, `src/engine/content/index.ts`
- Create: `src/engine/content/tiered-upgrades.ts`
- Modify: `src/engine/state.ts`, `src/engine/prestige.ts`, `src/engine/formulas.ts`, `src/engine/actions.ts`, `src/engine/validate.ts`, `src/engine/index.ts`, `src/engine/testing.ts`
- Modify: `src/persistence/serialize.ts`, `src/persistence/migrations.test.ts`
- Modify: `src/store/game-store.ts`
- Test: `src/engine/prestige.test.ts`, `src/engine/actions.test.ts`, `src/engine/content/content.test.ts`, `src/persistence/serialize.test.ts`

- [ ] **Step 1: Tests (fallan)**

`src/engine/prestige.test.ts`:

```ts
describe('tiered upgrades (stellar forge)', () => {
  it('starts at level 0', () => {
    expect(makeState().prestige.tieredLevels.stellarForge).toBe(0);
  });

  it('buys the next tier with singularities', () => {
    const cost = TIERED_UPGRADES.stellarForge.tiers[0].cost;
    const s = makeState({ prestige: { singularities: D(cost), totalSingularities: D(cost) } });
    const next = buyTier(s, 'stellarForge');
    expect(next.prestige.tieredLevels.stellarForge).toBe(1);
    expect(next.prestige.singularities.eq(0)).toBe(true);
  });

  it('cannot buy without enough singularities or past the last tier', () => {
    const poor = makeState();
    expect(buyTier(poor, 'stellarForge')).toBe(poor);
    const max = TIERED_UPGRADES.stellarForge.tiers.length;
    const full = makeState({
      prestige: { singularities: D(1e9), totalSingularities: D(1e9), tieredLevels: { stellarForge: max } },
    });
    expect(canBuyTier(full, 'stellarForge')).toBe(false);
  });

  it('survives a Big Crunch', () => {
    const s = makeState({ starsProduced: 1e6, prestige: { tieredLevels: { stellarForge: 2 } } });
    expect(bigCrunch(s).prestige.tieredLevels.stellarForge).toBe(2);
  });
});
```

`src/engine/actions.test.ts`:

```ts
describe('tap with heat', () => {
  it('without the forge, heat does not change the tap', () => {
    const s = makeState();
    expect(tap(s, 1).resources.energy.eq(tap(s, 0).resources.energy)).toBe(true);
  });

  it('with the forge, the tap grows linearly with heat up to the cap', () => {
    const s = makeState({ prestige: { tieredLevels: { stellarForge: 2 } } });
    const cap = D(TIERED_UPGRADES.stellarForge.tiers[1].value);
    const base = tapValue(s);
    expect(tap(s, 0).resources.energy.eq(base)).toBe(true);
    expect(tap(s, 1).resources.energy.eq(base.mul(cap))).toBe(true);
    const half = cap.sub(1).mul(0.5).add(1);
    expect(tap(s, 0.5).resources.energy.eq(base.mul(half))).toBe(true);
  });

  it('clamps heat to [0, 1] and treats NaN as 0', () => {
    const s = makeState({ prestige: { tieredLevels: { stellarForge: 1 } } });
    expect(tap(s, 7).resources.energy.eq(tap(s, 1).resources.energy)).toBe(true);
    expect(tap(s, -2).resources.energy.eq(tap(s, 0).resources.energy)).toBe(true);
    expect(tap(s, NaN).resources.energy.eq(tap(s, 0).resources.energy)).toBe(true);
  });
});
```

`src/engine/content/content.test.ts`:

```ts
it('tiered upgrades cost and give strictly more at each tier', () => {
  for (const id of TIERED_UPGRADE_IDS) {
    const { tiers } = TIERED_UPGRADES[id];
    expect(tiers.length).toBeGreaterThan(0);
    tiers.forEach((tier, i) => {
      expect(D(tier.cost).gt(0)).toBe(true);
      if (i > 0) {
        expect(D(tier.cost).gt(tiers[i - 1].cost)).toBe(true);
        expect(D(tier.value).gt(tiers[i - 1].value)).toBe(true);
      }
    });
  }
});
```

`src/persistence/serialize.test.ts`:

```ts
it('round-trips tiered levels and rejects out-of-range ones', () => {
  const s = makeState({ prestige: { tieredLevels: { stellarForge: 3 } } });
  const env = encodeSave({ state: s, pendingEvents: [] }, META) as any;
  expect(decodeSave(env)!.state.prestige.tieredLevels.stellarForge).toBe(3);
  env.state.prestige.tieredLevels.stellarForge = 99;
  expect(decodeSave(env)).toBeNull();
  delete env.state.prestige.tieredLevels;
  expect(decodeSave(env)!.state.prestige.tieredLevels.stellarForge).toBe(0);
});
```

- [ ] **Step 2: Correr y ver que fallan**

Run: `npx jest src/engine src/persistence` → FAIL.

- [ ] **Step 3: Contenido**

`src/engine/content/ids.ts`:

```ts
/** Mejoras permanentes por niveles (Fase 6). */
export const TIERED_UPGRADE_IDS = ['stellarForge'] as const;
export type TieredUpgradeId = (typeof TIERED_UPGRADE_IDS)[number];
```

`src/engine/content/types.ts`:

```ts
/**
 * Mejora permanente por niveles, en Singularidades; sobrevive al Big Crunch. `tiers[n]` es el
 * nivel n + 1: lo que cuesta subir a él y el valor que da.
 */
export interface TieredUpgradeDef {
  id: TieredUpgradeId;
  /** `heatTapCap`: techo del multiplicador del toque con calor al máximo (nivel 0: ×1). */
  effect: 'heatTapCap';
  tiers: readonly { cost: DecimalSource; value: DecimalSource }[];
}
```

`src/engine/content/tiered-upgrades.ts`:

```ts
import type { TieredUpgradeId } from './ids';
import type { TieredUpgradeDef } from './types';

/** Valores iniciales; los recalibra la tarea 2A.1. */
export const TIERED_UPGRADES: Readonly<Record<TieredUpgradeId, Readonly<TieredUpgradeDef>>> = {
  stellarForge: {
    id: 'stellarForge',
    effect: 'heatTapCap',
    tiers: [
      { cost: 2, value: 2 },
      { cost: 6, value: 5 },
      { cost: 15, value: 10 },
      { cost: 40, value: 25 },
    ],
  },
};
```

`src/engine/content/index.ts`: `export { TIERED_UPGRADES } from './tiered-upgrades';`

- [ ] **Step 4: Estado, prestige, fórmulas, acciones, validación**

`src/engine/state.ts`:
- En `PrestigeState`: `tieredLevels: Readonly<Record<TieredUpgradeId, number>>;` con comentario "Nivel de cada mejora por niveles (0 = sin comprar)".
- Helper, junto a `constantLevels`:

```ts
/** Niveles de las mejoras por niveles completos: los que falten valen 0. */
export function tieredLevels(
  levels: Partial<Record<TieredUpgradeId, number>> = {},
): Record<TieredUpgradeId, number> {
  return Object.fromEntries(TIERED_UPGRADE_IDS.map((id) => [id, levels[id] ?? 0])) as Record<
    TieredUpgradeId,
    number
  >;
}
```

- En `createInitialPrestige`: `tieredLevels: tieredLevels(),`.

`src/engine/testing.ts`, en `copyPrestige`: `tieredLevels: { ...tieredLevels(prestige.tieredLevels) },` (importar `tieredLevels` de `./state`; así un override parcial como `{ stellarForge: 2 }` queda completo).

`src/engine/prestige.ts` (importar `TIERED_UPGRADES`, `type TieredUpgradeId`):

```ts
export function canBuyTier(state: GameState, id: TieredUpgradeId): boolean {
  const tier = TIERED_UPGRADES[id].tiers[state.prestige.tieredLevels[id]];
  return tier !== undefined && canAfford(state.prestige.singularities, tier.cost);
}

export function buyTier(state: GameState, id: TieredUpgradeId): GameState {
  if (!canBuyTier(state, id)) return state;
  const level = state.prestige.tieredLevels[id];
  const tier = TIERED_UPGRADES[id].tiers[level];
  return updateProgress(
    withPrestige(state, {
      singularities: spend(state.prestige.singularities, tier.cost),
      tieredLevels: { ...state.prestige.tieredLevels, [id]: level + 1 },
    }),
  );
}
```

`src/engine/formulas.ts` (importar `TIERED_UPGRADES`, `type TieredUpgradeId`):

```ts
/** Valor del nivel actual de una mejora por niveles; `base` en el nivel 0. */
export function tierValue(state: GameState, id: TieredUpgradeId, base: DecimalSource): Decimal {
  const level = state.prestige.tieredLevels[id];
  return level === 0 ? D(base) : D(TIERED_UPGRADES[id].tiers[level - 1].value);
}

/** Multiplicador del toque por calor: 1 + (techo − 1) · calor, con el calor acotado a [0, 1]. */
export function heatTapMultiplier(state: GameState, heat: number): Decimal {
  const h = Number.isFinite(heat) ? Math.min(1, Math.max(0, heat)) : 0;
  const cap = tierValue(state, 'stellarForge', 1);
  return snapDecimal(cap.sub(1).mul(h).add(1));
}
```

(importar `type DecimalSource` de `./decimal`).

`src/engine/actions.ts`: cambiar `tap`:

```ts
/** `heat`: calor del momento (0..1), lo calcula la UI. Default 0: sin calor. */
export function tap(state: GameState, heat = 0): GameState {
  if (!state.bigBangDone) return state;
  const value = tapValue(state).mul(heatTapMultiplier(state, heat));
  return updateProgress({
    ...state,
    resources: withEntry(state.resources, TAP_RESOURCE, state.resources[TAP_RESOURCE].add(value)),
  });
}
```

`src/engine/validate.ts`:

```ts
/** Cada nivel es un entero entre 0 y la cantidad de niveles de la mejora. */
function tieredLevelsValid(levels: Readonly<Record<TieredUpgradeId, number>>): boolean {
  return TIERED_UPGRADE_IDS.every((id) => {
    const l = levels[id];
    return Number.isInteger(l) && l >= 0 && l <= TIERED_UPGRADES[id].tiers.length;
  });
}
```

y `tieredLevelsValid(prestige.tieredLevels) &&` en `isStateValid`.

`src/engine/index.ts`: exportar `tieredLevels` (state), `buyTier`, `canBuyTier` (prestige), `heatTapMultiplier`, `tierValue` (formulas).

- [ ] **Step 5: Guardado**

`src/persistence/serialize.ts`:
- `SerializedState.prestige`: `tieredLevels: Record<string, number>;`
- `encodeSave`: `tieredLevels: { ...prestige.tieredLevels },`
- Decodificador:

```ts
function tiered(raw: unknown): Record<TieredUpgradeId, number> {
  const source = isRecord(raw) ? raw : {};
  return Object.fromEntries(
    TIERED_UPGRADE_IDS.map((id) => {
      const l = source[id];
      if (l === undefined) return [id, 0];
      if (!Number.isInteger(l) || (l as number) < 0 || (l as number) > TIERED_UPGRADES[id].tiers.length) {
        throw new Corrupt();
      }
      return [id, l];
    }),
  ) as Record<TieredUpgradeId, number>;
}
```

- `decodePrestige`: `tieredLevels: tiered(raw.tieredLevels),`

`src/persistence/migrations.test.ts`, en `stripV2Fields`:

```ts
  expect(envelope.state.prestige.tieredLevels).toEqual({ stellarForge: 0 });
  delete envelope.state.prestige.tieredLevels;
```

- [ ] **Step 6: Store**

`src/store/game-store.ts`: `tap: (heat?: number) => void;` con implementación `tap: (heat) => apply((game) => tap(game, heat ?? 0)),`, y `buyTier: (id: TieredUpgradeId) => void;` con `buyTier: (id) => apply((game) => buyTier(game, id)),`. El calor real lo pasa la UI en la tarea 2B.1; hasta entonces `tap()` sin argumento sigue igual.

- [ ] **Step 7: Correr todo y commit**

Run: `npm test` y `npm run typecheck` → verdes.

```bash
git add <archivos>
git commit -m "feat(engine): add the stellar forge and the heat tap multiplier"
```

---

### Task 1A.5: Ráfaga al rojo vivo y fixture v2

**Files:**
- Modify: `src/engine/content/balance.ts`, `src/engine/content/index.ts`
- Modify: `src/engine/state.ts`, `src/engine/tick.ts`, `src/engine/actions.ts`, `src/engine/validate.ts`, `src/engine/index.ts`
- Modify: `src/persistence/serialize.ts`, `src/persistence/migrations.test.ts`
- Create: `src/persistence/__fixtures__/save-v2.json`
- Modify: `src/store/game-store.ts`
- Test: `src/engine/actions.test.ts`, `src/engine/validate.test.ts`, `src/persistence/serialize.test.ts`, `src/persistence/migrations.test.ts`

- [ ] **Step 1: Tests (fallan)**

`src/engine/actions.test.ts`:

```ts
describe('red-hot burst', () => {
  const producing = () => makeState({ generators: { fluctuation: 5 } });

  it('gives RED_HOT_BURST.seconds of current production at once', () => {
    const s = producing();
    const rate = resourceRatePerSecond(s, 'energy');
    const next = redHotBurst(s);
    expect(next.resources.energy.eq(s.resources.energy.add(rate.mul(RED_HOT_BURST.seconds)))).toBe(true);
    expect(next.stats.lastBurstAt).toBe(s.stats.playTimeSeconds);
  });

  it('waits for the cooldown before paying again', () => {
    const first = redHotBurst(producing());
    expect(canRedHotBurst(first)).toBe(false);
    expect(redHotBurst(first)).toBe(first);
    const later = tick(first, RED_HOT_BURST.cooldownSeconds).state;
    expect(canRedHotBurst(later)).toBe(true);
  });

  it('counts burst stars for the Big Crunch', () => {
    const s = makeState({ era: 'stellar', generators: { stellarCollapse: 10 } });
    const next = redHotBurst(s);
    expect(next.stats.starsProduced.gt(s.stats.starsProduced)).toBe(true);
  });

  it('does nothing before the Big Bang', () => {
    const s = makeState({ bigBangDone: false });
    expect(redHotBurst(s)).toBe(s);
  });

  it('a Big Crunch resets the cooldown', () => {
    const s = redHotBurst(makeState({ starsProduced: 1e6, generators: { fluctuation: 5 } }));
    expect(bigCrunch(s).stats.lastBurstAt).toBeNull();
  });
});
```

`src/engine/validate.test.ts`:

```ts
it('rejects a last burst in the future or negative', () => {
  const s = makeState();
  expect(isStateValid({ ...s, stats: { ...s.stats, lastBurstAt: -1 } })).toBe(false);
  expect(
    isStateValid({ ...s, stats: { ...s.stats, lastBurstAt: s.stats.playTimeSeconds + 1 } }),
  ).toBe(false);
  expect(isStateValid({ ...s, stats: { ...s.stats, lastBurstAt: null } })).toBe(true);
});
```

`src/persistence/serialize.test.ts`:

```ts
it('round-trips the last burst; repairs one in the future as null', () => {
  const s = redHotBurst(makeState({ generators: { fluctuation: 5 } }));
  const env = encodeSave({ state: s, pendingEvents: [] }, META) as any;
  expect(decodeSave(env)!.state.stats.lastBurstAt).toBe(s.stats.lastBurstAt);
  env.state.stats.lastBurstAt = 1e12;
  expect(decodeSave(env)!.state.stats.lastBurstAt).toBeNull();
  env.state.stats.lastBurstAt = 'x';
  expect(decodeSave(env)).toBeNull();
});
```

- [ ] **Step 2: Correr y ver que fallan** → FAIL.

- [ ] **Step 3: Implementación**

`src/engine/content/balance.ts`:

```ts
/** "¡Al rojo vivo!": segundos de producción que paga y espera de tiempo de juego entre premios. */
export const RED_HOT_BURST = { seconds: 30, cooldownSeconds: 60 } as const;
```

(exportarlo en `content/index.ts`).

`src/engine/state.ts`: en `stats`:

```ts
    /** playTimeSeconds de la última ráfaga al rojo vivo; null si no hubo en este universo. */
    lastBurstAt: number | null;
```

y en `createInitialState`: `stats: { playTimeSeconds: 0, starsProduced: D(0), lastBurstAt: null },`.

`src/engine/tick.ts`: extraer la producción a una función exportada y usarla en `tick`:

```ts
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

export function tick(state: GameState, dtSeconds: number): TickResult {
  if (!state.bigBangDone) return { state, discarded: false };
  if (!Number.isFinite(dtSeconds) || dtSeconds <= 0) {
    return { state, discarded: false };
  }
  const produced = addProduction(state, dtSeconds);
  const next = updateProgress({
    ...produced,
    stats: { ...produced.stats, playTimeSeconds: state.stats.playTimeSeconds + dtSeconds },
    prestige: {
      ...state.prestige,
      lifetimeSeconds: state.prestige.lifetimeSeconds + dtSeconds,
    },
  });
  if (!isStateValid(next)) {
    return { state, discarded: true };
  }
  return { state: next, discarded: false };
}
```

`src/engine/actions.ts` (importar `RED_HOT_BURST` de `./content`, `addProduction` de `./tick`, `isStateValid` de `./validate`):

```ts
export function canRedHotBurst(state: GameState): boolean {
  if (!state.bigBangDone) return false;
  const last = state.stats.lastBurstAt;
  return last === null || state.stats.playTimeSeconds - last >= RED_HOT_BURST.cooldownSeconds;
}

/** Paga RED_HOT_BURST.seconds de la producción actual, si pasó el enfriamiento. */
export function redHotBurst(state: GameState): GameState {
  if (!canRedHotBurst(state)) return state;
  const produced = addProduction(state, RED_HOT_BURST.seconds);
  const next = updateProgress({
    ...produced,
    stats: { ...produced.stats, lastBurstAt: state.stats.playTimeSeconds },
  });
  return isStateValid(next) ? next : state;
}
```

> Si importar `./tick` desde `./actions` arma un ciclo de imports, mover `addProduction` a un archivo nuevo `src/engine/production.ts` y que lo importen los dos.

`src/engine/validate.ts`, en `isStateValid`:

```ts
    (state.stats.lastBurstAt === null ||
      (Number.isFinite(state.stats.lastBurstAt) &&
        state.stats.lastBurstAt >= 0 &&
        state.stats.lastBurstAt <= state.stats.playTimeSeconds)) &&
```

`src/engine/index.ts`: exportar `canRedHotBurst`, `redHotBurst` (actions) y `addProduction` (tick).

`src/persistence/serialize.ts`:
- `SerializedState.stats`: `lastBurstAt: number | null;`
- `encodeSave`: `lastBurstAt: state.stats.lastBurstAt,`
- En `decodeState`, al armar `stats` (calcular primero `playTimeSeconds`):

```ts
  const playTimeSeconds = seconds(stats.playTimeSeconds);
  const burst = stats.lastBurstAt;
  if (burst !== undefined && burst !== null && (typeof burst !== 'number' || !Number.isFinite(burst) || burst < 0)) {
    throw new Corrupt();
  }
  // Una ráfaga "en el futuro" (reloj de juego que retrocedió) se repara como sin ráfaga.
  const lastBurstAt = typeof burst === 'number' && burst <= playTimeSeconds ? burst : null;
```

y usar `stats: { playTimeSeconds, starsProduced: ..., lastBurstAt }`.

`src/persistence/migrations.test.ts`, en `stripV2Fields`:

```ts
  expect(envelope.state.stats.lastBurstAt).toBeNull();
  delete envelope.state.stats.lastBurstAt;
```

`src/store/game-store.ts`: `redHotBurst: () => void;` con `redHotBurst: () => apply(redHotBurst),`.

- [ ] **Step 4: Fixture v2**

Crear `src/persistence/__fixtures__/save-v2.json` con un guardado v2 escrito por `encodeSave` y **no generado en cada corrida**: armarlo una vez con un script temporal (no se commitea) que haga `encodeSave` de un `makeState({ era: 'stellar', generators: { fluctuation: 30, gasCloud: 12 }, upgrades: ['strongerFluctuations'], starsProduced: 50, prestige: { crunches: 3, singularities: D(4), totalSingularities: D(20), unlockedConstants: ['gravity', 'fineStructure'], constants: { active: lv(2, 2, 0), pending: lv(2, 2, 0) }, tieredLevels: { stellarForge: 2 } } })` pasado por `redHotBurst` (con `sequence: 9`, `savedAt: 1765400000000`), e imprimir el JSON con 2 espacios. Agregar en `migrations.test.ts`:

```ts
import fixtureV2 from './__fixtures__/save-v2.json';

describe('save v2 fixture', () => {
  it('still loads with the current code', () => {
    const loaded = decodeSave(migrate(JSON.parse(JSON.stringify(fixtureV2))))!;
    expect(loaded).not.toBeNull();
    expect(loaded.state.bigBangDone).toBe(true);
    expect(loaded.state.unlocked.eras).toEqual(['quantum', 'nucleosynthesis', 'stellar']);
    expect(loaded.state.prestige.tieredLevels.stellarForge).toBe(2);
    expect(loaded.state.prestige.discoveredArchetypes).toEqual(['fiery']);
    expect(loaded.state.stats.lastBurstAt).not.toBeNull();
  });

  it('re-encodes to the same JSON', () => {
    const loaded = decodeSave(migrate(JSON.parse(JSON.stringify(fixtureV2))))!;
    const reEncoded = JSON.parse(
      JSON.stringify(encodeSave(loaded, { sequence: loaded.sequence, savedAt: loaded.savedAt })),
    );
    expect(reEncoded).toEqual(fixtureV2);
  });
});
```

- [ ] **Step 5: Correr todo y commit**

Run: `npm test` y `npm run typecheck` → verdes.

```bash
git add <archivos>
git commit -m "feat(engine): pay a red-hot burst with a cooldown; add the v2 save fixture"
```

---

### Task 1B.1: Modelo puro de la hoja y del modo contemplar

**Files:**
- Create: `src/components/sheet/sheet-model.ts`, `src/components/sheet/sheet-model.test.ts`
- Create: `src/components/sheet/contemplate.ts`, `src/components/sheet/contemplate.test.ts`

- [ ] **Step 1: Tests (fallan)**

`src/components/sheet/sheet-model.test.ts`:

```ts
import { INITIAL_SHEET, back, selectSection, snapHeight, toggleHandle, lower } from './sheet-model';

describe('sheet model', () => {
  it('starts low on Generate', () => {
    expect(INITIAL_SHEET).toEqual({ height: 'low', section: 'generate' });
  });

  it('opening Generate or Upgrades goes at least to mid; Constants and Journal to high', () => {
    expect(selectSection(INITIAL_SHEET, 'upgrades')).toEqual({ section: 'upgrades', height: 'mid' });
    expect(selectSection(INITIAL_SHEET, 'journal')).toEqual({ section: 'journal', height: 'high' });
    expect(selectSection({ section: 'journal', height: 'high' }, 'generate')).toEqual({
      section: 'generate',
      height: 'high',
    });
  });

  it('the handle toggles between low and mid', () => {
    expect(toggleHandle(INITIAL_SHEET).height).toBe('mid');
    expect(toggleHandle({ ...INITIAL_SHEET, height: 'mid' }).height).toBe('low');
    expect(toggleHandle({ ...INITIAL_SHEET, height: 'high' }).height).toBe('low');
  });

  it('back goes down one step, and returns null when already low', () => {
    expect(back({ ...INITIAL_SHEET, height: 'high' })!.height).toBe('mid');
    expect(back({ ...INITIAL_SHEET, height: 'mid' })!.height).toBe('low');
    expect(back(INITIAL_SHEET)).toBeNull();
  });

  it('lower always goes to low and keeps the section', () => {
    expect(lower({ section: 'journal', height: 'high' })).toEqual({ section: 'journal', height: 'low' });
  });

  it('snaps to the nearest height, pushed by the release velocity', () => {
    const offsets = { high: 100, mid: 400, low: 700 };
    expect(snapHeight(offsets, 380, 0)).toBe('mid');
    expect(snapHeight(offsets, 520, 0)).toBe('mid');
    expect(snapHeight(offsets, 520, 1500)).toBe('low');
    expect(snapHeight(offsets, 300, -1500)).toBe('high');
  });
});
```

`src/components/sheet/contemplate.test.ts`:

```ts
import { CONTEMPLATE_AFTER_MS, shouldContemplate } from './contemplate';

describe('contemplate', () => {
  it('lowers the sheet after a while without touches', () => {
    expect(shouldContemplate(CONTEMPLATE_AFTER_MS, 0, false, 'mid')).toBe(true);
    expect(shouldContemplate(CONTEMPLATE_AFTER_MS - 1, 0, false, 'mid')).toBe(false);
  });

  it('does nothing when blocked or already low', () => {
    expect(shouldContemplate(1e9, 0, true, 'mid')).toBe(false);
    expect(shouldContemplate(1e9, 0, false, 'low')).toBe(false);
  });
});
```

- [ ] **Step 2: Correr y ver que fallan** → `npx jest src/components/sheet` FAIL.

- [ ] **Step 3: Implementación**

`src/components/sheet/sheet-model.ts`:

```ts
/** Estado de la hoja inferior (Fase 6, layout D). Funciones puras: las conecta bottom-sheet.tsx. */
export type SheetHeight = 'low' | 'mid' | 'high';
export type SheetSection = 'generate' | 'upgrades' | 'constants' | 'journal';

export interface SheetState {
  height: SheetHeight;
  section: SheetSection;
}

export const SHEET_SECTIONS: readonly SheetSection[] = ['generate', 'upgrades', 'constants', 'journal'];
export const INITIAL_SHEET: SheetState = { height: 'low', section: 'generate' };

const ORDER: readonly SheetHeight[] = ['low', 'mid', 'high'];

/** Altura mínima con la que se abre cada sección. */
export const SECTION_MIN_HEIGHT: Readonly<Record<SheetSection, SheetHeight>> = {
  generate: 'mid',
  upgrades: 'mid',
  constants: 'high',
  journal: 'high',
};

export function selectSection(state: SheetState, section: SheetSection): SheetState {
  const min = SECTION_MIN_HEIGHT[section];
  const height = ORDER.indexOf(state.height) >= ORDER.indexOf(min) ? state.height : min;
  return { section, height };
}

/** Tocar el asa: de baja a media; desde media o alta, a baja. */
export function toggleHandle(state: SheetState): SheetState {
  return { ...state, height: state.height === 'low' ? 'mid' : 'low' };
}

/** Botón atrás de Android: baja un escalón. null si ya está baja (el atrás sigue al sistema). */
export function back(state: SheetState): SheetState | null {
  if (state.height === 'low') return null;
  return { ...state, height: state.height === 'high' ? 'mid' : 'low' };
}

/** Modo contemplar, compras de era, prólogo: la hoja baja sin cambiar de sección. */
export function lower(state: SheetState): SheetState {
  return state.height === 'low' ? state : { ...state, height: 'low' };
}

/** Segundos que se proyecta la velocidad al soltar el arrastre. */
const VELOCITY_PROJECTION_S = 0.2;

/**
 * Altura donde encaja la hoja al soltarla. `offsets` son las posiciones `translateY` de cada
 * altura (menor = más arriba); `position` y `velocity` (px/s) son las del gesto al soltar.
 */
export function snapHeight(
  offsets: Readonly<Record<SheetHeight, number>>,
  position: number,
  velocity: number,
): SheetHeight {
  'worklet';
  const projected = position + velocity * VELOCITY_PROJECTION_S;
  let best: SheetHeight = 'low';
  let bestDistance = Infinity;
  for (const height of ['low', 'mid', 'high'] as const) {
    const distance = Math.abs(offsets[height] - projected);
    if (distance < bestDistance) {
      best = height;
      bestDistance = distance;
    }
  }
  return best;
}
```

`src/components/sheet/contemplate.ts`:

```ts
import type { SheetHeight } from './sheet-model';

/** Tiempo sin tocar nada tras el que la hoja baja sola (modo contemplar). */
export const CONTEMPLATE_AFTER_MS = 20_000;

export function shouldContemplate(
  nowMs: number,
  lastInteractionMs: number,
  blocked: boolean,
  height: SheetHeight,
): boolean {
  return !blocked && height !== 'low' && nowMs - lastInteractionMs >= CONTEMPLATE_AFTER_MS;
}
```

- [ ] **Step 4: Correr y ver que pasan; commit**

```bash
git add src/components/sheet/sheet-model.ts src/components/sheet/sheet-model.test.ts src/components/sheet/contemplate.ts src/components/sheet/contemplate.test.ts
git commit -m "feat(ui): add the pure model of the bottom sheet and contemplate mode"
```

---

### Task 1B.2: Pantalla única: cosmos a pantalla completa, HUD y hoja

Antes de codificar, leer la skill `expo:expo-animation` (gestos y Reanimated) y releer la sección 2 del spec. Las decisiones de detalle que queden abiertas las toma el implementador y las anota en su reporte.

**Files:**
- Delete: `src/app/(tabs)/` (los 5 archivos)
- Create: `src/app/index.tsx` (ruta `/`)
- Create: `src/screens/main/index.tsx` (lo que hoy hace `src/app/(tabs)/_layout.tsx`: canvas, live handler, FxLayer, CRT, sacudida)
- Create: `src/components/hud.tsx`, `src/components/sheet/bottom-sheet.tsx`, `src/components/sheet/section-bar.tsx`
- Modify: `src/screens/universe/index.tsx`, `src/screens/universe/cosmos-zone.tsx` (el toque pasa a ser de pantalla completa), `src/screens/upgrades/index.tsx`, `src/screens/constants/index.tsx`, `src/screens/journal/index.tsx`
- Modify: `src/components/chip-group.tsx` (área táctil de 48 dp), `src/theme` (token `colors.sheet`)
- Modify: `src/store/ui-store.ts` (estado de la hoja y `contemplateBlocked`)
- Modify: `src/app/_layout.tsx` si registra la ruta `(tabs)`
- Test: tests de render que existan para las pantallas movidas; nuevos tests de render de `section-bar.tsx` (secciones visibles en la altura baja, punto de crunch en Constantes)

**Requisitos (todos salen de la sección 2 del spec):**
1. **Ruta única:** `/` muestra la pantalla principal; `settings` y `perf` siguen igual. Se borra la navegación por pestañas.
2. **Capas, de atrás hacia adelante:** `CosmosCanvas` a pantalla completa → zona de toque del cosmos a pantalla completa (la `Pressable` de `cosmos-zone.tsx`, sin el `EraSelector` encima) → `Hud` arriba (los `ResourceBar` de la era elegida y el `SettingsButton`; **no editar `resource-bar.tsx`**, solo ubicarlo) → `BottomSheet` → `FxLayer` → `CrtOverlay`.
3. **Hoja:** `translateY` con `useSharedValue` y `withSpring`; nunca animar `height`. Alturas: baja = alto medido de la cabecera (asa + `SectionBar`), media = 50 % de la ventana, alta = ventana − inset superior − alto del HUD. El arrastre es un `Gesture.Pan()` solo sobre la cabecera, y al soltar usa `snapHeight`. El contenido es un `ScrollView` por sección.
4. **Secciones:** `SectionBar` con 4 botones (ícono pixel de `TAB_ICONS` y texto i18n con las claves que ya usaban las pestañas), 48 dp de alto, siempre visibles. Tocar una llama a `selectSection`. Tocar el asa llama a `toggleHandle`. En la altura baja no se ve ninguna card: el contenido queda fuera de pantalla.
5. **Contenido de cada sección:** Generar = lista de `UniverseScreen` sin `CosmosZone` ni `ResourceBar`. Mejoras = `UpgradesScreen` sin `EraSelector` ni `ResourceBar`. Constantes y Diario = sus pantallas actuales. Los chips de era (`EraSelector`) van en la cabecera, debajo de las secciones, solo en Generar y Mejoras.
6. **Atrás de Android:** `BackHandler` con `back()`; si devuelve `null`, no consumir el evento.
7. **Háptica:** al encajar en una altura distinta, un toque suave con el `feedback` existente (`src/audio`), respetando los ajustes de háptica.
8. **Translucidez:** `colors.sheet` = el color de superficie con alfa 0,88. Las cards conservan su fondo sólido. Sin blur.
9. **Modo contemplar:** registrar la última interacción con `onTouchStart` en la raíz (captura todos los toques). Un intervalo de 1 s llama a `shouldContemplate`; si da `true`, `lower()`. `contemplateBlocked` en `ui-store` (default `false`; lo usan después el tutorial, el prólogo y las transiciones).
10. **Badge de crunch:** el punto que hoy lleva la pestaña Constantes (`crunchUnlocksPurchase`) va sobre la sección Constantes.
11. **Live handler:** lo que hoy depende de la ruta (`getPathname`, `useCosmosHost(pathname !== '/')`, el atenuado del canvas en otras pestañas) se adapta: el canvas nunca se atenúa (la hoja translúcida ya lo cubre), y donde una regla preguntaba "¿se está viendo el Universo?", ahora significa "estoy en `/`". Anotar en el reporte cada regla que se haya reinterpretado.
12. **Anclas:** `resource:*` y la zona del cosmos se siguen registrando en el `layout-registry` desde su nueva posición (los proyectiles de compra tienen que seguir llegando a los contadores).

**Verificación:** `npm test` y `npm run typecheck` verdes. El autor prueba en Expo Go al cerrar el chat.

- [ ] Implementar según los requisitos.
- [ ] Tests de render de `section-bar.tsx` (las 4 secciones con su texto, el punto en Constantes cuando `crunchUnlocksPurchase` es true).
- [ ] `npm test`, `npm run typecheck`, prettier.
- [ ] Commit: `feat(ui): replace the tabs with a full-screen cosmos and a bottom sheet`.

---

### Task 1B.3: Pulido del layout

**Files:** los de 1B.2 que haga falta tocar.

- [ ] Revisar con la skill `mobile-design` (checklist "Before Every Screen") la pantalla nueva: áreas táctiles ≥ 48 dp con 8 dp de separación, contraste del texto sobre la hoja translúcida, accesibilidad (cada sección con `accessibilityRole="tab"` y su estado seleccionado; el asa con `accessibilityRole="button"` y una acción para subir y bajar, porque arrastrar no es accesible).
- [ ] Movimiento reducido (`useReducedMotion`): la hoja cambia de altura con `withTiming` corto en lugar de resorte.
- [ ] Corregir lo que salga, con tests donde aplique.
- [ ] Commit: `fix(ui): polish touch targets and accessibility of the sheet`.

---

### Task 1C.1: Bug de la tipografía que empuja las cards

**Subagente:** `opus` con `superpowers:systematic-debugging`. Sin arreglos antes de confirmar la causa.

**Files:** `src/components/resource-bar.tsx`; test nuevo `src/components/resource-bar.test.tsx`.

**Síntoma (del autor):** en la era Estelar, mientras los números crecen, en un momento la tipografía también crece y las cards de abajo se mueven.

**Hipótesis a verificar:**
1. La línea de la tasa (`+X/s`) no tiene `numberOfLines`: con 3 o 4 recursos en una fila angosta, al alargarse el texto pasa a dos líneas y la barra crece.
2. `adjustsFontSizeToFit` en el número: en Android puede cambiar el alto de línea al cambiar de escala.
3. El formato del número cambia de largo de golpe (p. ej. de `999.9` a notación científica) en un umbral de `useFormat`.

**Procedimiento:**
- [ ] Leer `resource-bar.tsx`, `src/hooks/use-format.ts` y el tema tipográfico (`type.number`, `type.muted`). Escribir qué cadenas produce el formato para valores típicos de la era Estelar (1e3…1e7, tasas de 0,1 a 1e5) y su largo.
- [ ] Confirmar la causa con evidencia (cálculo de anchos, o pedirle al autor una captura antes y después del salto en Expo Go). Si hace falta el celular, avisarle al autor qué tiene que mirar.
- [ ] Arreglo mínimo según la causa. Criterio: **el alto de la barra no depende del largo de los números**. Por ejemplo: `numberOfLines={1}` en las tres líneas y un alto fijo de la línea de la tasa, o un ancho mínimo estable.
- [ ] Test de regresión en `resource-bar.test.tsx`: renderizar un `ResourceItem` con valores cortos y largos y verificar las props que garantizan el alto estable (las tres `Text` con `numberOfLines={1}` y el estilo de alto fijo que se elija).
- [ ] `npm test`, `npm run typecheck`, prettier.
- [ ] Commit: `fix(ui): keep the resource bar height stable as numbers grow`.

⚠️ El autor confirma el arreglo en el celular al cerrar el chat 1.

---

## Chat 2 — Balance y UI de las mecánicas

**Sesión:** Sonnet. Antes de despachar: ampliar las tareas 2A.1 y 2B.1–2B.3 con superpowers:writing-plans, leyendo lo que dejó el chat 1. Dos frentes en paralelo (`dispatching-parallel-agents`), cada uno en su worktree desde `fase-6`.

| Frente | Rama | Tareas | Implementa | Cumplimiento | Calidad |
|---|---|---|---|---|---|
| A — Balance | `fase-6-balance` | 2A.1 | `sonnet` | `sonnet` | `sonnet` |
| B — UI de mecánicas | `fase-6-mechanics-ui` | 2B.1 → 2B.3 | `sonnet` | `sonnet` | `sonnet` |

**Archivos:** A toca solo números de `src/engine/content/**`, `src/engine/sim/**`, `scripts/balance*.ts` y los tests de balance. B toca `src/screens/**`, `src/components/**`, `src/visuals/fx/**`, `src/store/**` e i18n. Si B necesita un valor de contenido, lo lee del engine; nunca lo copia.

⚠️ Al cerrar el chat 2, el autor juega en Expo Go un universo completo hasta el primer Big Crunch.

### Task 2A.1: Recalibración con las mecánicas nuevas

**Files:** `src/engine/content/{generators,upgrades,eras,archetypes,tiered-upgrades,balance}.ts` (solo números), `src/engine/sim/{policy,simulate,targets}.ts`, `scripts/balance.ts`, `scripts/balance-report.ts`, tests de `src/engine/sim/`.

- Reactivar los tests marcados `// Fase 6: lo recalibra la tarea 2A.1`.
- El simulador ya compra eras y detona el Big Bang (1A.1). Sumar: perfiles con arquetipos (uno por arquetipo, con los niveles de su condición), y la compra de la Forja en `spendPrestige` **solo** si se modela el calor; si no se modela, dejarla fuera y decirlo en el reporte. La ráfaga queda fuera de la estrategia base (es opcional).
- **Métrica de "pulso"** en el reporte: por generador y umbral, la tasa de compras (compras/min) en la ventana antes y después de cruzar el umbral, y cuántas compras tarda en volver a ±10 % de la línea base.
- Recalibrar crecimientos y costos (generadores, mejoras, eras) hasta cumplir: Era 2 en ~10–15 min, primer Big Crunch disponible en ~1–2 h de juego activo, planeta tras varios Big Crunches; el pulso vuelve a la base en pocas compras (criterio de la sección 6 del spec).
- Gráficos del reporte con la skill `dataviz`.
- Pendientes menores de la Fase 3: `DEFAULT_DT` exportado y usado en `scripts/balance.ts` y `balance.test.ts`; `targets.ts` usa `CONSTANT_LEVELS` en vez de `[-3, 3]`; comentarios que citan "Task 11" reemplazados por una descripción; el reporte mide el primer crunch real del perfil base.
- Criterio: `npm run balance` cumple los objetivos; `npm test` y `npm run typecheck` verdes.
- Commit: `balance: recalibrate for buyable eras, thresholds and archetypes`.

### Task 2B.1: Era siguiente, umbrales y calor en la sección Generar

**Files:** `src/screens/universe/next-era-row.tsx` (nuevo), `src/screens/universe/generator-row.tsx`, `src/screens/universe/index.tsx`, `src/screens/universe/project-row.tsx`, `src/screens/universe/cosmos-zone.tsx`, `src/visuals/fx/**` (calor), `src/i18n/{es,en}.json`, tests.

- **Card "Era siguiente"** al final de la lista de la era más nueva: `nextEra`, `canBuyEra`, costo de `ERAS[id].cost` (formateado), nombre de la era y su rótulo de tiempo (claves nuevas `era.<id>.time`: Cuántica "una millonésima de segundo", Nucleosíntesis "3 minutos", Estelar "100 millones de años", Planeta "9.000 millones de años"; en inglés "a millionth of a second", "3 minutes", "100 million years", "9 billion years"). Al comprar: `store.buyEra`. Estilo distinto de las cards de generadores (borde magenta, ícono propio).
- **Umbral en la card del generador:** "Próximo bono: {{at}} → ×{{factor}}" con una barra de progreso `owned / at` (`nextThreshold`, `THRESHOLD_FACTOR`); sin texto al pasar el último umbral.
- **Proyecto:** `project-row.tsx` muestra `projectCost(state, id)` en lugar de `def.cost.amount`.
- **Calor real en el toque:** el valor del calor vive en el hilo de UI (`src/visuals/heat.ts`); al tocar, pasar a `store.tap(heat)` el calor en JS (`heatAfter` ya calcula el valor desde el hilo JS). El "+N" del toque muestra el valor con el multiplicador.
- **Ráfaga:** cuando `updateRedHot` dispara (`fired`), llamar a `store.redHotBurst()` si `canRedHotBurst`; si paga, partículas desde el cosmos hacia cada contador que subió (reusar las estelas de compra) y un aviso corto "¡Ráfaga! +30 s de producción" (i18n). Si está en enfriamiento, sale la celebración visual de siempre, sin premio.
- Tests de render de `next-era-row` y del texto de umbral; test de que la ráfaga no se pide durante el enfriamiento.
- Commit: `feat(ui): next era card, threshold progress, heat taps and red-hot bursts`.

### Task 2B.2: Arquetipos y Forja en Constantes y Diario

**Files:** `src/screens/constants/archetype-preview.tsx` (nuevo), `src/screens/constants/forge-row.tsx` (nuevo), `src/screens/constants/index.tsx`, `src/screens/journal/**`, `src/i18n/{es,en}.json`, tests.

- **Vista previa:** en Constantes, debajo de los niveles pendientes, "Esta combinación forma: {{name}}" con `pendingArchetype`; si es `null`, "Ningún arquetipo". Si el pendiente todavía no está descubierto, se muestra igual su nombre (descubrirlo es jugarlo), con un ícono de "nuevo".
- **Lista de arquetipos:** los descubiertos con nombre y bono; los demás como "???" y un contador "{{count}} por descubrir".
- **Diario:** una entrada por arquetipo descubierto (claves `archetype.<id>.name`, `.bonus`, `.fact` con un dato de física real por arquetipo, en ES y EN).
- **Forja estelar:** fila con el nivel actual, el techo actual (`tierValue(state, 'stellarForge', 1)`), el próximo techo y su costo, y botón de compra (`canBuyTier`, `store.buyTier`). Nombre i18n "Forja estelar" / "Stellar Forge".
- Tests de render (preview con y sin arquetipo, "???" y contador, Forja al máximo sin botón).
- Commit: `feat(ui): archetype preview, journal entries and the stellar forge`.

### Task 2B.3: Revisión de i18n de las mecánicas

- [ ] Toda clave nueva existe en `es.json` y `en.json` (el test de i18n existente lo verifica; si no cubre claves nuevas, ampliarlo).
- [ ] Las descripciones que repiten factores del contenido usan interpolación (`{{value}}`), no números escritos a mano (pendiente de la Fase 3).
- [ ] Commit: `chore(i18n): cover the phase 6 mechanics`.

**Merge del chat 2:** A → `fase-6`, después B. `npm test` y `npm run typecheck` verdes.

---

## Chat 3 — Visuales del cosmos

**Sesión:** Sonnet. Skill `frontend-design` para la dirección visual (dentro de la identidad "Vacío CRT"). En secuencia (todas tocan `src/visuals/cosmos/**`). Antes de despachar: ampliar las tareas con superpowers:writing-plans leyendo `src/visuals/cosmos/renderer.ts`, `scene-shader.ts`, `particles.ts`, `live-dispatch.ts` y `celebrations.ts`.

Subagentes: implementación `sonnet`, revisiones `sonnet`.

**Común a todas las animaciones:** se pueden saltear con un toque; con movimiento reducido, fundido de ~0,5 s más el título; mientras corren, `contemplateBlocked = true`, la hoja baja (`lower`) y el HUD se desvanece; al terminar vuelven. La lógica de tiempos (fases, duración, salteo) va en módulos puros con tests; el dibujo en Skia.

⚠️ **El autor prueba cada animación en Expo Go** antes de pasar a la siguiente.

### Task 3.1: Prólogo y Big Bang

- Pantalla de prólogo cuando `!game.bigBangDone`: negro, partículas que titilan, texto "Tocá" (i18n `prologue.tap`), punto central que crece con cada toque (`taps / prologueTaps(state)`), espiral de partículas por toque, háptica suave. Sin HUD ni hoja; solo el botón de Ajustes.
- Al completar: pausa breve, colapso, destello, onda expansiva, háptica fuerte, `store.igniteBigBang()` (acción nueva del store), apertura a la escena `plasma`; entran el HUD y la hoja en la altura baja.
- Tras un Big Crunch: la animación actual del crunch termina en la singularidad y se muestra el prólogo con `PROLOGUE_TAPS.afterCrunch`.
- **Quitar el encendido temporal** del store (comentarios `TEMPORAL (Fase 6, chat 1)`).
- Sonidos nuevos con `scripts/generate-sounds.ts`: `prologueTap` y `bigBang`; registrarlos en `sound-assets.ts` y en la política de sonido.
- TalkBack: el punto es un botón con acción estándar.
- Commit: `feat(visuals): interactive prologue and Big Bang`.

### Task 3.2: Transición Cuántica → Nucleosíntesis ("el universo se enfría")

- Disparo: evento de era `nucleosynthesis` en el live handler (la compra con `buyEra`). Reemplaza la disolución genérica de ~0,9 s para esta era.
- Secuencia: el plasma frena; tríos de quarks de colores se juntan con un chispazo en protones y neutrones; los pares chocan y se funden en núcleos de helio con destellos en cadena; la paleta pasa del blanco al naranja. Rótulo de tiempo rodando de "una millonésima de segundo" a "3 minutos" (claves `era.<id>.time` de 2B.1). Título de era, fanfarria y háptica al final. 3,5–5 s.
- Commit: `feat(visuals): cooling transition into nucleosynthesis`.

### Task 3.3: Transición Nucleosíntesis → Estelar ("edad oscura y primera luz")

- El gas se apaga y queda casi negro; la gravedad lo arma en filamentos (telaraña cósmica en trama de píxeles); en los nudos se encienden las primeras estrellas una por una, cada una con su sonido. Rótulo de "380.000 años" a "100 millones de años" (clave nueva `transition.recombinationTime` para el valor intermedio).
- Commit: `feat(visuals): dark ages and first light transition into the stellar era`.

### Task 3.4: Transición Estelar → Planeta ("el disco")

- La cámara se acerca a una estrella joven; los restos de la supernova giran y forman un disco; el polvo se agrupa en grumos que chocan y se fusionan en una brasa roja que se enfría en un planeta rocoso. Rótulo hasta "9.000 millones de años". El hito `stardust` (supernova) se mantiene aparte: ocurre antes, al producir el primer elemento pesado.
- Commit: `feat(visuals): protoplanetary disk transition into the planet era`.

### Task 3.5: Capas visuales por mejora

- `src/visuals/scene-layers.ts`: `Record<UpgradeId, SceneLayerDef>` exhaustivo con la tabla de la sección 5 del spec; `sceneLayers(state, era)` derivada de `state.upgrades` (pura, con tests: exhaustividad, solo capas de la era de la escena, misma salida tras un round-trip de guardado).
- Cada capa con su tope de elementos; animación corta de aparición desde el punto de compra (evento de compra de mejora en el live handler).
- Commit: `feat(visuals): scene layers for every upgrade`.

**Merge del chat 3** en `fase-6`. `npm test` y `npm run typecheck` verdes.

---

## Chat 4 — Intro, tutorial y cierre

**Sesión:** Sonnet para 4.1 y 4.2; **Opus** (`/model opus`) para 4.3. Antes de despachar: ampliar 4.1 y 4.2 con superpowers:writing-plans.

Subagentes: implementación `sonnet`, calidad del tutorial `sonnet`; code review de cierre `opus`.

### Task 4.1: Logo "JFG Labs"

- Pantalla de logo en cada arranque en frío (no al volver de segundo plano), después del splash nativo y antes del juego o del prólogo: "JFG Labs" en Jersey 10 con encendido CRT, ~1,5 s, se saltea con un toque. Clave i18n `brand.studio` (mismo texto en ES y EN). Placeholder: el logo definitivo es una tarea futura.
- La lógica de "arranque en frío" (una vez por proceso) va en un módulo puro con test.
- Commit: `feat(ui): studio logo on cold start`.

### Task 4.2: Tutorial

- `src/tutorial/steps.ts`: los 6 pasos de la sección 10 del spec como datos (`id`, clave i18n, ancla del `layout-registry`, `isComplete(game, ui)` pura). `src/tutorial/progress.ts`: paso actual y avance (puro, con tests por paso).
- Progreso en los ajustes del dispositivo (`src/persistence/settings.ts`): `tutorialStep` o `tutorialDone`. Al cargar una partida con alguna mejora comprada o con `prestige.crunches > 0`, se marca como completado.
- UI: burbuja de texto y flecha pixel que late sobre el ancla; botón "Saltar"; sin latido con movimiento reducido; `contemplateBlocked = true` mientras corre; el paso 5 enciende la sección Mejoras cuando alcanza para la mejora.
- Commit: `feat(ui): first-run tutorial up to the first upgrade`.

### Task 4.3: Cierre de la fase

- [ ] Revisión de i18n completa (claves en ambos idiomas, ningún texto visible hardcodeado).
- [ ] Prueba completa en Expo Go con el autor ⚠️: partida nueva (logo → prólogo → tutorial → eras → crunch → prólogo corto), y una partida v1 migrada.
- [ ] Code review de la fase con `superpowers:requesting-code-review`, subagente `opus`, sobre `main..fase-6`. Arreglar lo importante.
- [ ] Anotar en los pendientes de la Fase 8 (publicación): al configurar EAS Update, `runtimeVersion` tiene que reflejar `CURRENT_SAVE_VERSION` (hoy 2).
- [ ] Actualizar `docs/superpowers/plans/2026-12-03-fases-2-5-hoja-de-ruta.md` con "Estado al cerrar la Fase 6" y los pendientes para la Fase 7.
- [ ] `superpowers:finishing-a-development-branch`: merge de `fase-6` en `main`.
