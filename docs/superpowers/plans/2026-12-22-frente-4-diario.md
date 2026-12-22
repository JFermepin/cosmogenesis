# Frente 4, diario progresivo: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Un diario de 26 entradas espaciadas hasta el final, donde las bloqueadas muestran una pista y cuánto falta.

**Architecture:** Las entradas siguen siendo `MILESTONES`. El engine suma tres tipos de condición y una función pura de avance; la pantalla la lee ya convertida a texto y fracción.

**Tech Stack:** TypeScript puro en `src/engine`, break_eternity.js, React Native, Zustand, Jest.

**Spec:** `docs/superpowers/specs/2026-12-22-frente-4-diario-design.md`

## Global Constraints

- Requiere `2026-12-22-frentes-4-y-6-textos-comunes.md` ya commiteado. **No tocar** `es.json` ni `en.json`.
- `src/engine` no importa nada de React ni Expo. Números de juego en `Decimal`.
- No cambia la versión del guardado ni el balance.
- `npx jest` completo antes de cada commit; `git add` con rutas explícitas; prettier solo sobre los archivos tocados.
- Ojo: hay archivos con CRLF. Usar Edit, no reemplazos con `\n`.

## Review Focus

- Guardado viejo con `firstHadron` ya conseguido y menos de 25 `confinement`: lo conserva (Task 1).
- Después de un Big Crunch el avance de generadores vuelve a 0 sin perder entradas (Task 2).
- Cantidad por encima de la meta, o un número enorme: la barra queda llena, nunca "250/100" (Task 2).
- Arquetipo descubierto e hito en el mismo paso (Task 1).
- Era alcanzada en otro universo y todavía cerrada en este: pista visible, no el texto genérico (Task 3).

---

### Task 1: Condiciones y entradas nuevas (implementador `sonnet`, calidad `opus`)

**Files:**
- Modify: `src/engine/content/types.ts` (`MilestoneCondition`), `src/engine/content/ids.ts` (`MILESTONE_IDS`), `src/engine/content/milestones.ts`, `src/engine/conditions.ts` (`isMilestoneConditionMet`), `src/engine/progress.ts` (`updateProgress`)
- Test: `src/engine/progress.test.ts`, `src/engine/content/content.test.ts`; ajustar `src/engine/offline.test.ts`, `src/store/game-store.test.ts`

**Produces:**

```ts
export type MilestoneCondition =
  | Condition
  | { type: 'eraUnlocked'; era: EraId }
  | { type: 'phenomenaCaught'; era: EraId; count: number }
  | { type: 'crunches'; count: number }
  | { type: 'archetypes'; count: number };
```

- [ ] **Step 1: Tests que fallan.** En `progress.test.ts`:

```ts
it('reads caught phenomena, crunches and archetypes', () => {
  expect(makeState({ prestige: { phenomenaCaught: { galactic: 4 } } }).milestones).not.toContain('quasarLight');
  expect(makeState({ prestige: { phenomenaCaught: { galactic: 5 } } }).milestones).toContain('quasarLight');
  expect(makeState({ prestige: { phenomenaCaught: { solar: 10 } } }).milestones).toContain('cometMessengers');
  expect(makeState({ prestige: { crunches: 1 } }).milestones).toContain('cyclicUniverse');
  expect(makeState({ prestige: { discoveredArchetypes: ['fiery'] } }).milestones).toContain('tailoredUniverse');
});

it('records the archetype and its milestone in the same step', () => {
  const s = makeState();
  const next = updateProgress({ ...s, prestige: { ...s.prestige, activeArchetype: 'fiery' } });
  expect(next.prestige.discoveredArchetypes).toEqual(['fiery']);
  expect(next.milestones).toContain('tailoredUniverse');
});

it('needs the new amounts, and keeps what an old save already had', () => {
  expect(makeState({ generators: { confinement: 24 } }).milestones).not.toContain('firstHadron');
  expect(makeState({ generators: { confinement: 25 } }).milestones).toContain('firstHadron');
  const old = { ...makeState(), milestones: ['firstHadron' as const] };
  expect(updateProgress(old).milestones).toContain('firstHadron');
});
```

En `content.test.ts`: `MILESTONE_IDS` tiene 26 ids sin repetir, y las eras de sus entradas van en orden (`ERAS[MILESTONES[id].era].order` nunca baja).

- [ ] **Step 2: Correrlos.** `npx jest src/engine/progress.test.ts src/engine/content` → FAIL.

- [ ] **Step 3: Implementar.** `MILESTONE_IDS` queda en el orden de la tabla "Entradas" del spec. Condiciones que cambian o se suman:

| Id | Era | Condición |
| --- | --- | --- |
| `firstHadron` | quantum | `generatorAtLeast` `confinement` 25 |
| `vacuumEnergy` | quantum | `generatorAtLeast` `fluctuation` 100 |
| `firstHelium` | nucleosynthesis | `generatorAtLeast` `heliumSynthesis` 50 |
| `mostlyHydrogen` | nucleosynthesis | `generatorAtLeast` `protonCapture` 100 |
| `hoyleState` | stellar | `generatorAtLeast` `tripleAlpha` 25 |
| `cyclicUniverse` | galactic | `crunches` 1 |
| `quasarLight` | galactic | `phenomenaCaught` `galactic` 5 |
| `tailoredUniverse` | galactic | `archetypes` 1 |
| `cometMessengers` | solar | `phenomenaCaught` `solar` 10 |
| `movingPlates` | planet | `upgradeOwned` `livingCrust` |
| `deepOasis` | livingEarth | `generatorAtLeast` `hydrothermalVent` 50 |

`updateProgress` pasa a `updateMilestones(updateDiscoveries(updateUnlocks(state)))`; actualizar su comentario.

- [ ] **Step 4: Ajustar los tests que dependían de "1 hadrón".** Salen del contenido, no de números copiados:
  - `progress.test.ts` "records several milestones": sacar `firstHadron` del resultado esperado.
  - `offline.test.ts:101` y `game-store.test.ts:222-240`: el estado inicial con miles de `confinement` ya trae `firstHadron` puesto; usar en su lugar un hito que se cruce **durante** el paso: `firstQuark` si `quarkField` produce, o quitar `firstHadron` de `milestones` a mano como hace `onTheEdge`.
  - `game-store.test.ts` `onTheEdge`: agregar `generators: { confinement: 25 }` para que `firstHadron` se alcance en esa compra.

- [ ] **Step 5: Verificar.** `npx jest src/engine src/store` y `npx tsc --noEmit`; después `npx jest` completo. Todo en verde.

- [ ] **Step 6: Commit.** `feat(engine): spread the journal milestones across the whole game`.

### Task 2: Avance de una entrada (implementador `sonnet`, revisión `sonnet`)

**Files:**
- Create: `src/engine/milestone-progress.ts`, `src/engine/milestone-progress.test.ts`
- Modify: `src/engine/index.ts` (exportar), `src/engine/sim/balance.test.ts`

**Produces:**

```ts
export interface MilestoneProgress { current: Decimal; target: Decimal }
/** null si la condición es de sí o no (era, proyecto, mejora, `always`). `current` entero, entre 0 y `target`. */
export function milestoneProgress(state: GameState, id: MilestoneId): MilestoneProgress | null;
```

- [ ] **Step 1: Tests que fallan.**

```ts
const at = (s: GameState, id: MilestoneId) => {
  const p = milestoneProgress(s, id);
  return p && [p.current.toNumber(), p.target.toNumber()];
};
it('counts generators, phenomena, crunches and archetypes', () => {
  expect(at(makeState({ generators: { fluctuation: 60 } }), 'vacuumEnergy')).toEqual([60, 100]);
  expect(at(makeState({ prestige: { phenomenaCaught: { solar: 6 } } }), 'cometMessengers')).toEqual([6, 10]);
  expect(at(makeState(), 'cyclicUniverse')).toEqual([0, 1]);
  expect(at(makeState(), 'tailoredUniverse')).toEqual([0, 1]);
});
it('never goes over the target', () => {
  expect(at(makeState({ generators: { fluctuation: '1e400' } }), 'vacuumEnergy')).toEqual([100, 100]);
});
it('is an integer below the target', () => {
  expect(at(makeState({ resources: { quark: 0.9 } }), 'firstQuark')).toEqual([0, 1]);
});
it('is null for yes or no conditions', () => {
  for (const id of ['darkAges', 'firstWorld', 'movingPlates'] as const) expect(milestoneProgress(makeState(), id)).toBeNull();
});
it('starts over after a Big Crunch without losing the entry', () => {
  const s = makeState({ era: 'galactic', generators: { fluctuation: 100, dwarfGalaxy: 50 }, starsProduced: 1e10 });
  const next = bigCrunch(s);
  expect(next).not.toBe(s);
  expect(next.milestones).toContain('vacuumEnergy');
  expect(at(next, 'vacuumEnergy')![0]).toBeLessThan(100);
});
```

En `balance.test.ts`, sobre el reporte que ya calcula `beforeAll` (no simular de nuevo):

```ts
it('every journal entry but the archetype one is reached before the end', () => {
  for (const id of MILESTONE_IDS.filter((m) => m !== 'tailoredUniverse'))
    expect({ id, reached: (report.milestoneAt[id] ?? Infinity) <= report.finalAt! }).toEqual({ id, reached: true });
});
```

- [ ] **Step 2: Correr** `npx jest src/engine/milestone-progress.test.ts` → FAIL.
- [ ] **Step 3: Implementar** con un `switch` sobre `MILESTONES[id].condition` y exportar desde `index.ts`.
- [ ] **Step 4: Verificar.** Los dos archivos de test en verde (el de balance es lento: correrlo aparte y en paralelo con el resto). `npm run balance` da los mismos números en este worktree y en la carpeta principal (`fase-6b-6`): correr los dos en paralelo y comparar.
- [ ] **Step 5: Commit.** `feat(engine): report how close each journal entry is`.

### Task 3: Pantalla (implementador `sonnet`, revisión `sonnet`)

**Files:**
- Create: `src/screens/journal/locked-entry.tsx`, `src/screens/journal/locked-entry.test.tsx`
- Modify: `src/screens/journal/journal-entry.tsx` (delega el caso bloqueado)

**Consumes:** `milestoneProgress`; textos `journal.<id>.hint`, `journalScreen.farHint|progressCount|progressA11y`; `eraDiscovered(game, era)` de `src/screens/timeline/timeline-model.ts` (no duplicarla).

**Produces:**

```ts
/** Los hitos que se consiguen al abrir su era: antes de abrirla solo se ve el texto genérico. */
export const HINTLESS = ['firstThreeMinutes', 'darkAges', 'galaxyEra', 'solarEra', 'moltenWorld'] as const;
export function LockedEntry(props: { id: MilestoneId; index: number }): JSX.Element;
```

- [ ] **Step 1: Tests que fallan** (RNTL es asíncrono: `await render(...)`):
  - `HINTLESS` es exactamente la lista de hitos con condición `eraUnlocked`.
  - Era abierta con cantidad: con 6 cometas y era `solar`, `cometMessengers` muestra el nombre de la era, "???", la pista con 10 y "6/10"; la barra (`testID="journal-progress"`) mide `width: '60%'`.
  - Meta de 1: `cyclicUniverse` con era `galactic` muestra la pista y no tiene barra.
  - Era no vista: `cometMessengers` en un estado inicial muestra `farHint` y no contiene el nombre de la era ni la pista.
  - Era alcanzada antes (`prestige: { furthestEra: ERAS.solar.order }`, era abierta `quantum`): muestra la pista.
  - Un solo nodo accesible: `accessibilityLabel` = `lockedA11y`, y `accessibilityHint` = pista + " " + "6 de 10".
  - No se vuelve a renderizar si el texto no cambia: con 6 cometas, cambiar `resources.energy` en el store no aumenta el contador de un `Profiler`.
- [ ] **Step 2: Correr** → FAIL.
- [ ] **Step 3: Implementar.** La suscripción devuelve un string (`"6|10"` con `useFormat`) y la fracción se calcula de ahí con los `Decimal` ya acotados; nunca se selecciona `game` entero. Barra: alto 6, borde `colors.border`, relleno `colors.accent`, sin animación. Mantener la opacidad 0,6 de la tarjeta bloqueada.
- [ ] **Step 4: Verificar.** `npx jest src/screens/journal`, `npx tsc --noEmit`, `npx jest` completo.
- [ ] **Step 5: Commit.** `feat(journal): show a hint and the progress of locked entries`.

### Prueba en el celular (autor)

- [ ] Pista y barra en una entrada de una era abierta; el número sube al comprar o cazar.
- [ ] Texto genérico en las eras no vistas.
- [ ] Las entradas que ya tenías siguen desbloqueadas.
