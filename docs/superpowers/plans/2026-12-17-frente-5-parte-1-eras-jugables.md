# Fase 6b · Frente 5, parte 1 — Eras nuevas jugables: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dejar jugables, de punta a punta, las cuatro eras nuevas (Galáctica, Solar, Planetaria y Tierra viva), con sus mecánicas, su balance y sus partidas guardadas, para que el autor pruebe el ritmo antes de hacer los gráficos.

**Architecture:** El contenido nuevo son datos en `src/engine/content`; las cuatro mecánicas son funciones puras en `src/engine/mechanics.ts`, con una consulta de estado y una acción cada una. La interfaz solo lee esas consultas y llama acciones del store. El simulador usa las mismas funciones, así que las guardas de balance miden el juego real.

**Tech Stack:** TypeScript, Expo / React Native, Zustand, Reanimated 4, Skia, break_eternity.js (`Decimal`), i18next con claves tipadas, Jest + RNTL (asíncrono).

**Spec:** `docs/superpowers/specs/2026-12-16-frente-5-eras-nuevas-design.md` (aprobado). Maquetas en `docs/superpowers/specs/prototipos/2026-12-16-frente-5-*.html`.

**Código completo:** `docs/superpowers/plans/2026-12-17-frente-5-parte-1-parches/`, hasta dos parches por tarea (`NN-nombre.tests.patch` y `NN-nombre.codigo.patch`).

## Qué entra y qué no

Es la parte 1 de 2 (spec, sección 10). **Todavía no entran** las escenas propias, las mejoras visibles en el cosmos, los fenómenos, las transiciones ni los sonidos de las eras nuevas. Mientras tanto usan el planeta actual con otra paleta, la nube estelar y sonidos de eras vecinas. La parte 2 se planifica después de la prueba en el celular.

## Global Constraints

- `src/engine` es TypeScript puro: no importa React, Expo ni APIs nativas.
- Todos los números del juego son `Decimal`; el contenido se define como datos en `src/engine/content`.
- Ningún texto visible hardcodeado: todo en `src/i18n/{es,en}.json`.
- Comentarios en español, nombres de tests en inglés; los números de los tests salen de `@/engine`.
- No cambiar los costos de las tres primeras eras, ni las guardas, sin el OK del autor.
- Los fixtures `save-v1.json` a `save-v3.json` no se tocan.
- Botones de al menos 48 dp, con rol, estado y etiqueta; los contadores no se anuncian cada segundo.
- Todo en `fase-6b`; `main` no se toca. `.claude/settings.json` tiene un cambio ajeno a este plan: no commitearlo.

## Review Focus

Cinco casos que el spec da por supuestos y que más le dolerían a un jugador. Cada uno tiene su prueba en la tarea indicada.

1. **Un guardado v3 con el planeta ya comprado** carga sin perder el logro y sin quedar trabado: puede volver a hacer La Tierra más adelante (tarea 6, `takes the rocky planet back but keeps its achievement`).
2. **Doble toque en "Liberar"** antes de que la tarjeta se redibuje: paga una sola vez (tarea 7, `pays the pressure once on a double tap`).
3. **Big Crunch con las tarjetas a la vista:** desaparecen y la mecánica vuelve a cero (tarea 7, `goes away with the Big Crunch`).
4. **Volver después de horas con el juego cerrado:** la presión y la autocopia conservan su valor y no se llenan solas (tarea 4, `pressure and self-copy wait; the orbit cooldown runs`).
5. **Recursos de sobra sin el Disco:** la Era solar no se abre y la fila dice qué falta y dónde se consigue (tarea 7, `shows a padlock and what it needs, without a button, while the era is locked`).

---

## Cómo se ejecuta: parches, no transcripción

El código se escribió y probó entero en un worktree descartable. Cada tarea aplica dos parches de git: primero los tests (se ven fallar), después el código (se ven pasar). La tarea 1 trae solo código.

Los 13 parches se aplicaron en orden sobre el commit `b7de144`. Después de **cada** tarea se corrieron la suite completa y `npx tsc --noEmit`, sin fallas. Los resultados esperados de abajo son los de esa corrida.

1. **Aplicar todos los parches antes de tocar nada a mano.** Cada uno supone el estado exacto que deja el anterior.
2. Si `git apply` falla, **parar y reportarlo**. No editar el parche ni forzarlo con `--reject`.
3. **No correr prettier** sobre los archivos de los parches: ya vienen formateados. En Windows, `prettier --check` los marca igual por los fines de línea.
4. `git apply --index` deja en el índice solo los archivos del parche: no hace falta `git add`, y nunca `git add -A` ni `git add .`.
5. Los arreglos que pidan las revisiones van **después de la tarea 7**, un commit por arreglo. La excepción es un error que invalide lo que sigue: en ese caso, parar y avisar al autor.

Los comandos son para Git Bash, desde la raíz del repo. La suite completa tarda unos 3 minutos: correrla con `timeout` de 600000 ms.

## Orden, agentes y modelos

En secuencia y **sin worktrees**: aplicar un parche lleva segundos y casi todo el tiempo se va en los tests.

```
1 textos → 2 contenido → 3 reglas → 4 mecánicas → 5 balance → 6 guardado → 7 interfaz → 8 cierre
```

- **Implementador:** un solo `sonnet` para las tareas 1–7, reanudado con SendMessage. Un commit por tarea. Su reporte: tests, tipos, hash y dudas, sin diffs.
- **Cumplimiento:** lo comprueba el controlador, sin agente. Los parches de la tarea recién commiteada tienen que poder revertirse:
  ```bash
  P=docs/superpowers/plans/2026-12-17-frente-5-parte-1-parches; git apply --check -R $P/NN-nombre.codigo.patch && git apply --check -R $P/NN-nombre.tests.patch && git show --stat HEAD
  ```
- **Calidad:** revisores de solo lectura, que pueden correr mientras el implementador sigue. Pedirles **errores del plan**: el código se aplica literal, así que un desvío es improbable y un error de diseño no.

| Revisión | Tareas | Modelo     | Qué mirar                                                                                                                                                           |
| -------- | ------ | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1       | 1, 2   | `sonnet`   | Números contra las tablas de la sección 2 del spec; cadena de recursos sin cortes; textos con sus variables en los dos idiomas                                      |
| R2       | 3, 4   | **`opus`** | `tick` exacto con cualquier paso (techo de la autocopia y brote en el mismo tramo); offline; reseteo en el Big Crunch; la memoria no cambia en medio de un universo |
| R3       | 5      | `sonnet`   | Que las reglas del simulador sean las de la sección 8 del spec; que las guardas no escondan una regresión                                                           |
| R4       | 6      | **`opus`** | Partidas v1 a v3 reales, incompletas o corruptas; nada de progreso perdido ni regalado                                                                              |
| R5       | 7      | `sonnet`   | Selectores que no redibujan en cada tick, accesibilidad, acciones que miran el estado del momento y no el del último dibujo                                         |

## Números

Medidos con el contenido definitivo (`npm run balance`, caza 1 de 2 fenómenos). No hubo que ajustar costos.

| Métrica (perfil base)                    | Prototipo del spec | Medido            | Objetivo | Guarda (CI) |
| ---------------------------------------- | ------------------ | ----------------- | -------- | ----------- |
| Era 2                                    | —                  | 11,3 min          | 10–15    | 9–13,6      |
| Primer Big Crunch disponible             | 1,13 h             | 1,11 h            | 1–2      | 0,89–1,34   |
| Galáctica / Solar / Planetaria / T. viva | 1,7/3,4/4,1/5,1 h  | 1,7/3,4/4,0/4,9 h | —        | —           |
| La Tierra                                | 4,6 h              | 4,41 h            | 3,5–6    | 3,53–5,29   |
| **Primera célula (final)**               | 6,3 h              | **6,12 h**        | 5–8      | 4,9–7,34    |
| Big Crunch                               | 6                  | 7                 | 5–8      | 5–8         |
| Mayor tramo sin nada nuevo               | 28 min             | 26 min            | ≤ 30     | ≤ 30        |
| Cazando todos / ídem, frecuencia al tope | 5,3 / 4,3 h        | 5,21 / 3,97 h     | —        | —           |
| Sesiones de 1 h + 8 h cerrado            | 5,0 h activas      | 5,0 h activas     | —        | —           |

Constantes y arquetipos: de 5,00 h (`gravity+3`) a 6,88 h (`bigFreeze`), entre ×0,82 y ×1,12 del base (permitido 0,6–1,6).

`npm run balance` termina listando **tres avisos de pulso** (después de un umbral, el ritmo tarda más de 5 compras en normalizarse): `confinement` ×10 (9), `heliumSynthesis` ×10 (11) y `dwarfGalaxy` ×25 (14). Los dos primeros ya estaban en el frente 2; el tercero es nuevo. Quedan para el frente 3.

---

### Task 1: Textos

Todas las claves nuevas, en español y en inglés. Van primero porque están tipadas: sin ellas falla `tsc` en las tareas siguientes.

**Files:**

- Código: `src/i18n/en.json`, `src/i18n/es.json`

**Interfaces:**

- Consume: nada.
- Produce: claves `era`, `resource`, `generator`, `upgrade`, `permanent` y `project` del contenido nuevo; `mechanic.*`, `universe.memory`, `universe.memoryHint`, `nextEra.locked`, `nextEra.lockedA11y`, `crunch.confirmMemory`.

- [ ] **Step 1: Aplicar el código**

```bash
P=docs/superpowers/plans/2026-12-17-frente-5-parte-1-parches; git apply --index $P/01-textos.codigo.patch
```

- [ ] **Step 2: Verificar**

```bash
npx tsc --noEmit && npx jest
```

Esperado: sin errores de tipos. Suites: 162 passed, 162 total; tests: 2879 passed, 2879 total.

- [ ] **Step 3: Commit**

```bash
git commit -m "feat(i18n): texts of the four new eras" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 2: Contenido de las cuatro eras

Generadores, recursos, mejoras, permanentes, hitos y proyectos como datos, y lo mínimo para que la app los muestre: las cuatro eras usan la escena actual del planeta con su propia paleta, los fenómenos nuevos se dibujan como la nube estelar y los sonidos se toman prestados de una era vecina. Las mecánicas se pueden comprar, pero todavía no hacen nada.

El simulador todavía no conoce las eras nuevas: esta tarea deja **25 pruebas en pausa** (`describe.skip`) en `balance.test.ts` y `simulate.test.ts`. La tarea 5 las reactiva todas.

**Files:**

- Tests: `scripts/sound-synth.test.ts`, `src/engine/actions.test.ts`, `src/engine/archetypes.test.ts`, `src/engine/conditions.test.ts`, `src/engine/content/by-era.test.ts`, `src/engine/content/content.test.ts`, `src/engine/identity-phenomena.test.ts`, `src/engine/invariants.test.ts`, `src/engine/phenomena.test.ts`, `src/engine/prestige.test.ts`, `src/engine/progress.test.ts`, `src/engine/sim/balance.test.ts`, `src/engine/sim/policy.test.ts`, `src/engine/sim/simulate.test.ts`, `src/i18n/i18n.test.ts`, `src/persistence/migrations.test.ts`, `src/screens/effect-text.test.ts`, `src/screens/universe/next-era-row.test.tsx`, `src/store/game-store.test.ts`, `src/visuals/actors.test.ts`, `src/visuals/app-live-deps.test.ts`, `src/visuals/cosmos-stage.test.ts`, `src/visuals/cosmos/layers/layers.test.ts`, `src/visuals/fx/purchase.test.ts`, `src/visuals/live-dispatch.test.ts`, `src/visuals/live-effects.test.ts`, `src/visuals/palettes.test.ts`, `src/visuals/phenomenon-spot.test.ts`
- Código: `scripts/balance-report.ts`, `scripts/sound-synth.ts`, `src/audio/sound-policy.ts`, `src/engine/content/archetypes.ts`, `src/engine/content/balance.ts`, `src/engine/content/cosmic-time.ts`, `src/engine/content/eras.ts`, `src/engine/content/generators.ts`, `src/engine/content/ids.ts`, `src/engine/content/milestones.ts`, `src/engine/content/permanent-upgrades.ts`, `src/engine/content/projects.ts`, `src/engine/content/resources.ts`, `src/engine/content/types.ts`, `src/engine/content/upgrades.ts`, `src/i18n/en.json`, `src/i18n/es.json`, `src/screens/effect-text.ts`, `src/screens/universe/cosmos-zone.tsx`, `src/screens/universe/index.tsx`, `src/visuals/actors.ts`, `src/visuals/cosmos-stage.ts`, `src/visuals/cosmos/layers/galactic.ts` (nuevo), `src/visuals/cosmos/layers/index.ts`, `src/visuals/cosmos/layers/planet.ts` (se borra), `src/visuals/cosmos/layers/uniforms.ts`, `src/visuals/cosmos/renderer.ts`, `src/visuals/cosmos/scene-shader.ts`, `src/visuals/cosmos/types.ts`, `src/visuals/identity-preview.ts`, `src/visuals/live-effects.ts`, `src/visuals/palettes.ts`, `src/visuals/phenomenon-preview.ts`, `src/visuals/phenomenon-spot.ts`, `src/visuals/scene-input.ts`, `src/visuals/scene-layers.ts`

**Interfaces:**

- Consume: las claves de la tarea 1.
- Produce: `ERA_IDS` con 7 eras; `EraDef.unlock` y `EraDef.singularityFactor`; efectos `merge`, `orbit`, `pressure`, `selfCopy` y `unlocksEra`; hitos con evento `recombination`, `earthFormed` y `gameComplete`.

- [ ] **Step 1: Aplicar los tests**

```bash
P=docs/superpowers/plans/2026-12-17-frente-5-parte-1-parches; git apply --index $P/02-contenido.tests.patch
```

- [ ] **Step 2: Verlos fallar**

```bash
npx jest scripts/sound-synth.test.ts src/engine/actions.test.ts src/engine/archetypes.test.ts src/engine/conditions.test.ts src/engine/content/by-era.test.ts src/engine/content/content.test.ts src/engine/identity-phenomena.test.ts src/engine/invariants.test.ts src/engine/phenomena.test.ts src/engine/prestige.test.ts src/engine/progress.test.ts src/engine/sim/balance.test.ts src/engine/sim/policy.test.ts src/engine/sim/simulate.test.ts src/i18n/i18n.test.ts src/persistence/migrations.test.ts src/screens/effect-text.test.ts src/screens/universe/next-era-row.test.tsx src/store/game-store.test.ts src/visuals/actors.test.ts src/visuals/app-live-deps.test.ts src/visuals/cosmos-stage.test.ts src/visuals/cosmos/layers/layers.test.ts src/visuals/fx/purchase.test.ts src/visuals/live-dispatch.test.ts src/visuals/live-effects.test.ts src/visuals/palettes.test.ts src/visuals/phenomenon-spot.test.ts
```

Esperado: FALLA. Suites: 23 failed, 5 passed, 28 total; tests: 50 failed, 25 skipped, 1421 passed, 1496 total. Fallan `sound-synth`, `actions`, `archetypes`, `conditions`, `by-era`, `content`, `invariants`, `phenomena`, `progress`, `policy`, `migrations`, `effect-text`, `next-era-row`, `game-store`, `actors`, `app-live-deps`, `cosmos-stage`, `layers`, `purchase`, `live-dispatch`, `live-effects`, `palettes`, `phenomenon-spot`.

- [ ] **Step 3: Aplicar el código**

```bash
P=docs/superpowers/plans/2026-12-17-frente-5-parte-1-parches; git apply --index $P/02-contenido.codigo.patch
```

- [ ] **Step 4: Verificar**

```bash
npx tsc --noEmit && npx jest
```

Esperado: sin errores de tipos. Suites: 162 passed, 162 total; tests: 25 skipped, 3068 passed, 3093 total.

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(content): four new eras with their generators, upgrades and milestones" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 3: Llave, Singularidades y memoria cósmica

La Era solar no se abre sin el Disco protoplanetario, cada era nueva multiplica por 1,5 la ganancia del Big Crunch y las eras ya superadas producen ×5 en los universos siguientes.

**Files:**

- Tests: `src/engine/actions.test.ts`, `src/engine/cosmic-memory.test.ts` (nuevo), `src/engine/prestige.test.ts`, `src/engine/validate.test.ts`, `src/persistence/migrations.test.ts`, `src/persistence/serialize.test.ts`
- Código: `src/engine/actions.ts`, `src/engine/content/balance.ts`, `src/engine/content/index.ts`, `src/engine/formulas.ts`, `src/engine/index.ts`, `src/engine/prestige.ts`, `src/engine/state.ts`, `src/engine/validate.ts`, `src/persistence/serialize.ts`

**Interfaces:**

- Consume: `EraDef.unlock`, `EraDef.singularityFactor`.
- Produce: `isEraLocked(state, id): boolean`, `cosmicMemory(state, era): number`, `COSMIC_MEMORY_FACTOR = 5`, `prestige.furthestEra: number` (orden de la era, 0 si no hay).

- [ ] **Step 1: Aplicar los tests**

```bash
P=docs/superpowers/plans/2026-12-17-frente-5-parte-1-parches; git apply --index $P/03-reglas.tests.patch
```

- [ ] **Step 2: Verlos fallar**

```bash
npx jest src/engine/actions.test.ts src/engine/cosmic-memory.test.ts src/engine/prestige.test.ts src/engine/validate.test.ts src/persistence/migrations.test.ts src/persistence/serialize.test.ts
```

Esperado: FALLA. Suites: 6 failed, 6 total; tests: 14 failed, 205 passed, 219 total. Fallan `actions`, `cosmic-memory`, `prestige`, `validate`, `migrations`, `serialize`.

- [ ] **Step 3: Aplicar el código**

```bash
P=docs/superpowers/plans/2026-12-17-frente-5-parte-1-parches; git apply --index $P/03-reglas.codigo.patch
```

- [ ] **Step 4: Verificar**

```bash
npx tsc --noEmit && npx jest
```

Esperado: sin errores de tipos. Suites: 163 passed, 163 total; tests: 25 skipped, 3080 passed, 3105 total.

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(engine): era locks, singularities per era and cosmic memory" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 4: Mecánicas

Fusionar, órbita, presión y autocopia en el engine puro. `tick` sigue siendo exacto (parte el paso donde la autocopia llega al techo) y offline la presión y la autocopia quedan en pausa.

**Files:**

- Tests: `src/engine/invariants.test.ts`, `src/engine/mechanics.test.ts` (nuevo), `src/engine/validate.test.ts`, `src/persistence/migrations.test.ts`, `src/persistence/serialize.test.ts`
- Código: `src/engine/content/index.ts`, `src/engine/content/mechanics.ts` (nuevo), `src/engine/formulas.ts`, `src/engine/index.ts`, `src/engine/mechanics.ts` (nuevo), `src/engine/offline.ts`, `src/engine/phenomena.ts`, `src/engine/state.ts`, `src/engine/tick.ts`, `src/engine/validate.ts`, `src/persistence/serialize.ts`

**Interfaces:**

- Consume: los efectos de la tarea 2.
- Produce: `mergeStatus`, `orbitStatus`, `pressureStatus` y `selfCopyStatus` (`null` sin la mejora); `mergeGenerators(state)`, `moveOrbit(state, to: OrbitSide)` y `releasePressure(state)`, que devuelven la misma referencia si no se puede; `stats.{merges, orbit, orbitMovedAt, pressureSeconds, copySeconds}`.

- [ ] **Step 1: Aplicar los tests**

```bash
P=docs/superpowers/plans/2026-12-17-frente-5-parte-1-parches; git apply --index $P/04-mecanicas.tests.patch
```

- [ ] **Step 2: Verlos fallar**

```bash
npx jest src/engine/invariants.test.ts src/engine/mechanics.test.ts src/engine/validate.test.ts src/persistence/migrations.test.ts src/persistence/serialize.test.ts
```

Esperado: FALLA. Suites: 5 failed, 5 total; tests: 18 failed, 104 passed, 122 total. Fallan `invariants`, `mechanics`, `validate`, `migrations`, `serialize`.

- [ ] **Step 3: Aplicar el código**

```bash
P=docs/superpowers/plans/2026-12-17-frente-5-parte-1-parches; git apply --index $P/04-mecanicas.codigo.patch
```

- [ ] **Step 4: Verificar**

```bash
npx tsc --noEmit && npx jest
```

Esperado: sin errores de tipos. Suites: 164 passed, 164 total; tests: 25 skipped, 3110 passed, 3135 total.

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(engine): merge, orbit, pressure and self-copy mechanics" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 5: Balance

El simulador juega las siete eras: usa las mecánicas, compra el Disco primero y solo reinicia si gana algo. Objetivos y guardas nuevos, y la regla de que **nunca pasen más de 30 minutos sin algo nuevo**, como prueba automática. Reactiva todo lo que estaba en pausa. La guarda del primer universo pasa a `arc-guard.test.ts`, para que las dos simulaciones largas corran en paralelo.

**Files:**

- Tests: `src/engine/sim/arc-guard.test.ts` (nuevo), `src/engine/sim/balance.test.ts`, `src/engine/sim/policy.test.ts`, `src/engine/sim/simulate.test.ts`, `src/engine/sim/targets.test.ts`
- Código: `scripts/balance-report.ts`, `scripts/balance.ts`, `src/engine/content/tiered-upgrades.ts`, `src/engine/sim/policy.ts`, `src/engine/sim/simulate.ts`, `src/engine/sim/targets.ts`

**Interfaces:**

- Consume: `isEraLocked` (tarea 3) y las acciones de la tarea 4.
- Produce: `SimReport.finalAt` (antes `planetAt`) y `SimReport.noveltyAt`; `longestNoveltyGap(report)`, `erasFirstReachedAt(report)`, `secondsToGoal(state)`, `paysEraKey(state)`.

- [ ] **Step 1: Aplicar los tests**

```bash
P=docs/superpowers/plans/2026-12-17-frente-5-parte-1-parches; git apply --index $P/05-balance.tests.patch
```

- [ ] **Step 2: Verlos fallar**

```bash
npx jest src/engine/sim/arc-guard.test.ts src/engine/sim/balance.test.ts src/engine/sim/policy.test.ts src/engine/sim/simulate.test.ts src/engine/sim/targets.test.ts
```

Esperado: FALLA. Suites: 4 failed, 1 passed, 5 total; tests: 40 failed, 82 passed, 122 total. Fallan `balance`, `policy`, `simulate`, `targets`.

- [ ] **Step 3: Aplicar el código**

```bash
P=docs/superpowers/plans/2026-12-17-frente-5-parte-1-parches; git apply --index $P/05-balance.codigo.patch
```

- [ ] **Step 4: Verificar**

```bash
npx tsc --noEmit && npx jest
```

Esperado: sin errores de tipos. Suites: 165 passed, 165 total; tests: 3154 passed, 3154 total.

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(balance): simulator, targets and report for the seven eras" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 6: Guardado v4

Migración 3 → 4: la vieja era `planet` pasa a ser `galactic`, `rockyPlanet` sale de los proyectos (el logro queda) y quien ya hizo un Big Crunch recibe la memoria hasta la Estelar. Los fixtures v1 a v3 no se tocan.

**Files:**

- Tests: `src/persistence/__fixtures__/save-v4.json` (nuevo), `src/persistence/migrations.test.ts`
- Código: `src/persistence/migrations.ts`

**Interfaces:**

- Consume: `prestige.furthestEra` (tarea 3) y los campos de la tarea 4.
- Produce: `CURRENT_SAVE_VERSION = 4` y el fixture `save-v4.json`.

- [ ] **Step 1: Aplicar los tests**

```bash
P=docs/superpowers/plans/2026-12-17-frente-5-parte-1-parches; git apply --index $P/06-guardado-v4.tests.patch
```

- [ ] **Step 2: Verlos fallar**

```bash
npx jest src/persistence/migrations.test.ts
```

Esperado: FALLA. Suites: 1 failed, 1 total; tests: 9 failed, 25 passed, 34 total. Fallan `migrations`.

- [ ] **Step 3: Aplicar el código**

```bash
P=docs/superpowers/plans/2026-12-17-frente-5-parte-1-parches; git apply --index $P/06-guardado-v4.codigo.patch
```

- [ ] **Step 4: Verificar**

```bash
npx tsc --noEmit && npx jest
```

Esperado: sin errores de tipos. Suites: 165 passed, 165 total; tests: 3162 passed, 3162 total.

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(persistence): save format v4 for the new eras" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 7: Interfaz

Una tarjeta turquesa por mecánica arriba de los generadores, la era más nueva primero; la fila de la Era solar con candado mientras falta el Disco; "Memoria cósmica ×5" arriba de la lista de cada era con el bono; y la explicación en la confirmación del Big Crunch. El resultado de cada acción se anuncia una sola vez.

**Files:**

- Tests: `src/audio/feedback.test.ts`, `src/screens/constants/crunch-confirm.test.tsx` (nuevo), `src/screens/universe/mechanic-cards.test.tsx` (nuevo), `src/screens/universe/memory-tag.test.tsx` (nuevo), `src/screens/universe/next-era-row.test.tsx`, `src/store/game-store.test.ts`
- Código: `src/audio/feedback.ts`, `src/screens/constants/crunch-confirm.tsx`, `src/screens/universe/index.tsx`, `src/screens/universe/mechanic-cards.tsx` (nuevo), `src/screens/universe/memory-tag.tsx` (nuevo), `src/screens/universe/next-era-row.tsx`, `src/store/game-store.ts`

**Interfaces:**

- Consume: todo lo anterior.
- Produce: acciones del store `mergeGenerators()`, `moveOrbit(to)` y `releasePressure()`; `feedback.mechanic()`; `MechanicCards` y `MemoryTag`.

- [ ] **Step 1: Aplicar los tests**

```bash
P=docs/superpowers/plans/2026-12-17-frente-5-parte-1-parches; git apply --index $P/07-interfaz.tests.patch
```

- [ ] **Step 2: Verlos fallar**

```bash
npx jest src/audio/feedback.test.ts src/screens/constants/crunch-confirm.test.tsx src/screens/universe/mechanic-cards.test.tsx src/screens/universe/memory-tag.test.tsx src/screens/universe/next-era-row.test.tsx src/store/game-store.test.ts
```

Esperado: FALLA. Suites: 6 failed, 6 total; tests: 5 failed, 79 passed, 84 total. Fallan `feedback`, `crunch-confirm`, `mechanic-cards`, `memory-tag`, `next-era-row`, `game-store`.

- [ ] **Step 3: Aplicar el código**

```bash
P=docs/superpowers/plans/2026-12-17-frente-5-parte-1-parches; git apply --index $P/07-interfaz.codigo.patch
```

- [ ] **Step 4: Verificar**

```bash
npx tsc --noEmit && npx jest
```

Esperado: sin errores de tipos. Suites: 168 passed, 168 total; tests: 3183 passed, 3183 total.

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(ui): mechanic cards, locked era row and cosmic memory" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 8: Cierre de la parte 1

- [ ] **Step 1: El resultado es el del prototipo** (antes de cualquier arreglo)

```bash
git rev-parse HEAD:src HEAD:scripts
```

Esperado: `4dbebc40dbb0d2bd4528efa255fe20467356f501` y `9adbb4d613c1d9d98b78500b6e71536e2fdb6efa`. Si da otra cosa, algún parche no quedó como debía o hubo otro cambio: revisarlo antes de seguir.

- [ ] **Step 2: Arreglos de R1–R5**, un commit por arreglo y con rutas explícitas. Los que cambien números se consultan antes con el autor.

- [ ] **Step 3: Verificación completa**

```bash
npx jest --no-cache
npx tsc --noEmit
npm run balance
```

Esperado: todo verde y los números de la sección "Números". `npm run balance` tarda unos 5 minutos y regenera `docs/balance/report.{json,html}`. Commitearlos: `git add docs/balance/report.json docs/balance/report.html`, mensaje `docs: balance report with the seven eras`.

- [ ] **Step 4: Revisión de cierre** con `superpowers:requesting-code-review`, revisor **`opus`**, sobre toda la parte 1. Pedirle también opinión de diseño: ¿se entiende cada tarjeta sin explicación?, ¿queda claro por qué la Era solar está cerrada?

- [ ] **Step 5: ⚠️ Prueba en el celular, la hace el autor.** Avisarle cuando esté lista. Antes de que abra la app, que sepa dos cosas: los gráficos de las eras nuevas son provisorios, y su partida actual va a pasar de la era Planeta a la Galáctica, con el planeta devuelto y el logro conservado. Qué mirar:
  - Su partida actual abre sin perder nada más.
  - Una partida desde cero (Ajustes > reiniciar, con el acelerador de desarrollo). Solo así aparece el aviso nuevo "¡La Tierra!": en una partida que ya tenía ese logro no vuelve a salir.
  - **Ritmo:** ¿hay siempre algo para hacer?, ¿en qué momento aburre? El acelerador sirve para recorrer, no para juzgar el ritmo: conviene jugar al menos un tramo largo a velocidad normal.
  - Cada tarjeta: fusionar, mover a Júpiter, liberar la presión a distintos niveles, ver crecer la autocopia.
  - La fila con candado de la Era solar, y que se abra después de comprar el Disco.
  - "Memoria cósmica ×5" después de un Big Crunch.
  - La fila de eras del selector con 7 eras, y los textos largos en las tarjetas.

- [ ] **Step 6: Pasar a la parte 2.** Con lo que diga el autor sobre el ritmo, darle el prompt "Frente 5, parte 2: plan de los gráficos (Opus)" de `docs/superpowers/plans/2026-12-14-fase-6b-prompts-frentes.md`, sumándole los ajustes que haya pedido.

**El frente 5 no termina acá.** Los dos recordatorios del autor (mecánicas propias para Nucleosíntesis y Estelar; repaso gráfico más denso y más 3D) van al cerrar la parte 2. Están en "Pulido final" del documento de prompts.

---

## Decisiones tomadas al planificar

- **Título con la memoria cósmica:** la etiqueta va arriba de la lista de la pestaña Universo, para la era que se mira. El nombre de era que flota sobre el cosmos no la lleva: ahí no entra sin cortar el texto.
- **Explicación de la memoria:** en la confirmación del Big Crunch, que se lee antes de decidir, y no en un aviso posterior.
- **Tarjetas en cualquier era:** se ven aunque se esté mirando otra, porque afectan al universo entero.
- **Balance antes que guardado e interfaz:** para que las pruebas en pausa lo estén el menor tiempo posible.
- **Aviso de La Tierra pendiente en un guardado v3:** se conserva y se muestra al cargar.

## Cobertura del spec

| Spec                                                 | Tareas                                                       |
| ---------------------------------------------------- | ------------------------------------------------------------ |
| 1. Estructura, llave única, proyectos, era bloqueada | 2, 3, 7                                                      |
| 2. Generadores, mejoras, permanentes, hitos          | 2                                                            |
| 2. Prestige (memoria, Singularidades, Forja)         | 3, 5 (costos de Forja y frecuencia), 7 (etiqueta y diálogo)  |
| 3. Mecánicas y engine                                | 4                                                            |
| 3. Controles y accesibilidad                         | 7                                                            |
| 4. Fenómenos                                         | 2 (se cazan, con dibujo provisorio); lugar y dibujo, parte 2 |
| 5. Visual, transiciones y sonido                     | parte 2 (sonidos de las acciones: 7)                         |
| 6. Textos, hitos y avisos                            | 1, 2                                                         |
| 7. Partidas guardadas                                | 3 y 4 (campos nuevos), 6 (migración y fixture)               |
| 8. Balance                                           | 5, 8 (informe)                                               |
| 9. Pruebas                                           | todas; las visuales, parte 2                                 |
