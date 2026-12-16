# Fase 6b · Frente 2 — Mejoras con identidad por era: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sumar 9 mejoras (3 por era en cuántica, nucleosíntesis y estelar) que cambian cómo se juega y dejan una marca permanente en el universo, sin mover las guardas de balance.

**Architecture:** Cinco efectos nuevos como datos (`UpgradeEffect`) que resuelve el engine puro: sinergia, crecimiento del costo, eco, trazas y brote. El guardado sigue en v3, con campos que se completan por defecto. En lo visual, nueve capas nuevas y un bloque de uniformes del shader del cosmos, fundidos con el fondo. Encima van las tarjetas con el valor actual, el indicador del brote y las vistas previas en Ajustes.

**Tech Stack:** TypeScript, Expo / React Native, Zustand, Reanimated 4, Skia (SkSL), break_eternity.js (`Decimal`), i18next con claves tipadas, Jest + RNTL (asíncrono), CanvasKit para compilar y dibujar el SkSL en los tests.

**Documentos:**

- Spec: `docs/superpowers/specs/2026-12-15-frente-2-mejoras-con-identidad-design.md`
- Maquetas aprobadas: `docs/superpowers/specs/prototipos/2026-12-15-frente-2-*.html` (se abren en el navegador)
- **Código completo:** `docs/superpowers/plans/2026-12-15-frente-2-parches/`, dos parches por tarea (`NN-nombre.tests.patch` y `NN-nombre.codigo.patch`)

---

## Cómo se ejecuta: parches, no transcripción

El código se escribió y probó entero en un worktree descartable. En lugar de copiarlo a mano, cada tarea aplica dos parches de git: primero los tests (se ven fallar), después el código (se ven pasar).

Los 20 parches se aplicaron en orden sobre el commit `54dd97a`. Después de **cada** tarea se corrieron la suite completa y `npx tsc --noEmit`, y todo quedó verde. Los resultados esperados de abajo son los de esa corrida.

Reglas:

1. **Aplicar todos los parches antes de tocar nada a mano.** Cada uno supone el estado exacto que deja el anterior.
2. Si `git apply` falla, **parar y reportarlo**. No editar el parche ni forzarlo con `--reject`.
3. **No correr prettier** sobre los archivos de los parches: ya vienen formateados. `prettier --check` los marca igual en Windows, solo por los fines de línea.
4. `git apply --index` deja en el índice solo los archivos del parche: no hace falta `git add`, y nunca `git add -A` ni `git add .`.
5. Los arreglos que pidan las revisiones van **después de la tarea 10**, un commit por arreglo. La excepción es un error que invalide lo que sigue: en ese caso, parar y avisar al autor.

Todos los comandos son para Git Bash, desde la raíz del repo, con `P=docs/superpowers/plans/2026-12-15-frente-2-parches` definido en el mismo comando (las variables no sobreviven entre llamadas).

## Orden, agentes y modelos

Todo en `fase-6b`, en secuencia y **sin worktrees**: aplicar un parche lleva segundos y casi todo el tiempo se va en correr tests, así que paralelizar solo agregaría merges.

```
1 textos → 2 datos y guardado → 3 generadores → 4 fenómenos → 5 shader → 6 escena → 7 capas → 8 tarjetas → 9 caza y brote → 10 vistas previas → 11 cierre
```

- **Implementador:** un solo `sonnet` para las tareas 1–10, reanudado con SendMessage. Un commit por tarea.
- **Cumplimiento:** lo comprueba el controlador, sin agente. Para la tarea recién commiteada, los dos parches tienen que poder revertirse:
  ```bash
  P=docs/superpowers/plans/2026-12-15-frente-2-parches; git apply --check -R $P/NN-nombre.codigo.patch && git apply --check -R $P/NN-nombre.tests.patch && git show --stat HEAD
  ```
- **Calidad:** revisores de solo lectura, que pueden correr mientras el implementador sigue. Pedirles que busquen **errores del plan**: el código se aplica literal, así que un desvío es improbable y un bug de diseño no.

| Revisión | Tareas   | Modelo     | Qué mirar                                                                                                                                                  |
| -------- | -------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1       | 1, 2, 4  | **`opus`** | Guardado v3 sin los campos nuevos y con valores corruptos; eco con lugar reservado; brote exacto con cualquier paso de `tick`; saltos de tiempo y offline  |
| R2       | 3        | `sonnet`   | `generatorGrowth` como única fuente del crecimiento en el costo unitario, los lotes y el máximo                                                            |
| R3       | 5, 6, 7  | **`opus`** | SkSL (bucles de cota constante, sin mezclar `int` y `float`, nada se evalúa en 0), vuelta del reloj, movimiento reducido, costo por cuadro, worklets       |
| R4       | 8, 9, 10 | `sonnet`   | Selectores que no redibujan de más, accesibilidad (el brote se anuncia una vez), timers de la vista previa, que no se pueda cazar durante una vista previa |

## Convenciones

- Cada commit termina con:
  ```
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  ```
- Para los arreglos posteriores: comentarios en español y nombres de tests en inglés; los números de los tests salen de `@/engine`; prettier solo en los archivos tocados; nunca editar JSON con `sed`; RNTL es asíncrono (`await render(...)`). El repo no tiene ESLint.
- La suite completa tarda unos 3 minutos: correrla con `timeout` de 600000 ms.
- Reporte del implementador: tests, tipos, hash del commit y dudas. Sin pegar diffs.

## Números

Medidos con el contenido definitivo (`npm run balance`, política "caza 1 de 2"). Son los que aprobó el autor; no hubo que ajustar costos.

| Métrica                                     | Antes    | Con las 9 | Guarda (no cambia) |
| ------------------------------------------- | -------- | --------- | ------------------ |
| Era 2                                       | 10,8 min | 11,3 min  | 8,64–12,96         |
| Primer crunch disponible                    | 1,19 h   | 1,11 h    | 1,1–1,66           |
| Planeta                                     | 4,93 h   | 4,85 h    | 4,66–7             |
| Planeta, cazando todos                      | 4,19 h   | 4,19 h    | informativo        |
| Planeta, cazando todos y frecuencia al tope | 3,40 h   | 3,15 h    | informativo        |

`npm run balance` termina listando tres objetivos sin cumplir. Son conocidos y quedan para el frente 3: planeta a 4,85 h (objetivo 6–10), pulso de `confinement` ×10 (9 compras, máximo 5) y de `heliumSynthesis` ×10 (11 compras, máximo 5).

## Mapa de archivos

Rutas desde `src/`.

| Archivo                                                                                                                                    | Responsabilidad                                                                             | Tarea |
| ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- | ----- |
| `i18n/{es,en}.json`                                                                                                                        | Todos los textos del frente                                                                 | 1     |
| `engine/content/*`                                                                                                                         | Ids, 5 tipos de efecto, 9 mejoras, `PHENOMENON_ECHO`                                        | 2     |
| `engine/{state,validate}.ts`, `persistence/serialize.ts`                                                                                   | `echoes`, `phenomenonTraces`, `surgeEndsAt`, `ActivePhenomenon.echo`                        | 2     |
| `engine/testing.ts`                                                                                                                        | `effectOf`: el efecto de una mejora con su tipo, para los tests                             | 2     |
| `screens/effect-text.ts`                                                                                                                   | Los números de cada descripción                                                             | 2     |
| `engine/formulas.ts`                                                                                                                       | `generatorGrowth`, `synergyMultiplier`, `traceCount`, `traceMultiplier`, `surgeSecondsLeft` | 3     |
| `engine/{phenomena,tick,offline}.ts`                                                                                                       | Eco, trazas, brote y `phenomenonReward`                                                     | 4     |
| `engine/sim/policy.ts`, `store/use-game-loop.ts`                                                                                           | El jugador simulado caza la mitad de los ecos; el acelerador de desarrollo los respeta      | 4     |
| `visuals/cosmos/scene-shader.ts`                                                                                                           | Uniformes `idA`, `idB`, `idC`, `idLights` y el SkSL de las 9                                | 5     |
| `visuals/cosmos/types.ts`, `visuals/scene-input.ts`                                                                                        | `SceneInput.traces`, `SceneInput.surge`, `ScenePhenomenon.reward`                           | 6     |
| `visuals/cosmos/layers/identity.ts` (nuevo)                                                                                                | Oleada de poros, brasas y brote; escribe el bloque de uniformes                             | 7     |
| `visuals/scene-layers.ts`, `visuals/cosmos/renderer.ts`, `layers/{common,index,stellar}.ts`                                                | 9 capas nuevas y su conexión                                                                | 7     |
| `screens/upgrade-now.ts` (nuevo), `screens/upgrades/upgrade-row.tsx`                                                                       | Lo que la mejora comprada da ahora                                                          | 8     |
| `visuals/phenomenon-catch.ts`, `screens/universe/{cosmos-zone,surge-badge}.tsx`                                                            | Dónde brota el eco, "+11 s", indicador del brote                                            | 9     |
| `visuals/identity-preview-store.ts` (nuevo)                                                                                                | La escena de la vista previa; va en la 9 porque la caza la consulta                         | 9     |
| `visuals/{identity-preview,use-identity-preview,use-cosmos-host}.ts`, `store/{ui-store,dev-reset}.ts`, `screens/{settings,main}/index.tsx` | 9 botones en Ajustes > Ver animaciones                                                      | 10    |

---

### Task 1: Textos

Todas las claves nuevas en español y en inglés. Van primero porque están tipadas: sin ellas, `tsc` falla en las tareas siguientes. `i18n.test.ts` pasa a exigir `{{value}}` en toda mejora cuyo efecto tenga un número.

**Files:**

- Tests: `src/i18n/i18n.test.ts`
- Código: `src/i18n/en.json`, `src/i18n/es.json`

- [ ] **Step 1: Aplicar los tests**

```bash
P=docs/superpowers/plans/2026-12-15-frente-2-parches; git apply --index $P/01-textos.tests.patch
```

- [ ] **Step 2: Correrlos**

```bash
npx jest src/i18n/i18n.test.ts
```

Esperado: PASA (615). Esta tarea no tiene rojo: el test solo se vuelve más estricto y cubre a las mejoras cuando entran en la tarea 2.

- [ ] **Step 3: Aplicar el código**

```bash
P=docs/superpowers/plans/2026-12-15-frente-2-parches; git apply --index $P/01-textos.codigo.patch
```

- [ ] **Step 4: Verificar**

```bash
npx tsc --noEmit && npx jest
```

Esperado: sin errores de tipos; 153 suites, 2512 tests, todos verdes.

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(i18n): texts for the upgrades with identity" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 2: Datos, estado y guardado

Las 9 mejoras como datos, los 5 efectos, los campos nuevos del estado y su validación, y el guardado. La versión sigue en **3**: un guardado sin los campos se completa con `[]`, `false` y ceros, y un valor corrupto vuelve a su defecto sin dañar el resto. Las mejoras se pueden comprar, pero todavía no hacen nada. Los fixtures de fenómenos de otros tests suman `echo: false`.

**Files:**

- Tests: `src/engine/content/content.test.ts`, `src/engine/phenomena.test.ts`, `src/engine/prestige.test.ts`, `src/engine/sim/policy.test.ts`, `src/engine/testing.ts`, `src/engine/validate.test.ts`, `src/persistence/identity-fields.test.ts` (nuevo), `src/persistence/migrations.test.ts`, `src/persistence/serialize.test.ts`, `src/screens/effect-text.test.ts`, `src/screens/universe/cosmos-zone-phenomenon.test.tsx`, `src/screens/universe/cosmos-zone.test.tsx`, `src/store/game-store.test.ts`, `src/visuals/phenomenon-catch.test.ts`, `src/visuals/scene-input-phenomenon.test.ts`
- Código: `src/engine/content/balance.ts`, `src/engine/content/ids.ts`, `src/engine/content/index.ts`, `src/engine/content/types.ts`, `src/engine/content/upgrades.ts`, `src/engine/index.ts`, `src/engine/phenomena.ts`, `src/engine/state.ts`, `src/engine/validate.ts`, `src/persistence/serialize.ts`, `src/screens/effect-text.ts`

- [ ] **Step 1: Aplicar los tests**

```bash
P=docs/superpowers/plans/2026-12-15-frente-2-parches; git apply --index $P/02-datos-y-guardado.tests.patch
```

- [ ] **Step 2: Verlos fallar**

```bash
npx jest src/engine/content/content.test.ts src/engine/phenomena.test.ts src/engine/prestige.test.ts src/engine/sim/policy.test.ts src/engine/validate.test.ts src/persistence/identity-fields.test.ts src/persistence/migrations.test.ts src/persistence/serialize.test.ts src/screens/effect-text.test.ts src/screens/universe/cosmos-zone-phenomenon.test.tsx src/screens/universe/cosmos-zone.test.tsx src/store/game-store.test.ts src/visuals/phenomenon-catch.test.ts src/visuals/scene-input-phenomenon.test.ts
```

Esperado: FALLA: 7 suites, 22 tests (`content`, `phenomena`, `validate`, `identity-fields`, `migrations`, `serialize`, `effect-text`).

- [ ] **Step 3: Aplicar el código**

```bash
P=docs/superpowers/plans/2026-12-15-frente-2-parches; git apply --index $P/02-datos-y-guardado.codigo.patch
```

- [ ] **Step 4: Verificar**

```bash
npx tsc --noEmit && npx jest
```

Esperado: sin errores de tipos; 154 suites, 2553 tests, todos verdes.

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(engine): identity upgrades as data, echo, trace and surge state, saved in v3" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 3: Sinergias, puentes y costo

`generatorMultiplier` aplica sinergias, trazas y brote, así que las tasas de la UI ya los incluyen. `generatorGrowth` es la única fuente del crecimiento del costo para `generatorCost`, `bulkCost` y `maxAffordable`.

**Files:**

- Tests: `src/engine/identity-generators.test.ts` (nuevo)
- Código: `src/engine/formulas.ts`, `src/engine/index.ts`

- [ ] **Step 1: Aplicar los tests**

```bash
P=docs/superpowers/plans/2026-12-15-frente-2-parches; git apply --index $P/03-generadores.tests.patch
```

- [ ] **Step 2: Verlos fallar**

```bash
npx jest src/engine/identity-generators.test.ts
```

Esperado: FALLA: 7 tests de `identity-generators` ("the bridges cross eras" ya pasa: solo mira el contenido).

- [ ] **Step 3: Aplicar el código**

```bash
P=docs/superpowers/plans/2026-12-15-frente-2-parches; git apply --index $P/03-generadores.codigo.patch
```

- [ ] **Step 4: Verificar**

```bash
npx tsc --noEmit && npx jest
```

Esperado: sin errores de tipos; 155 suites, 2561 tests, todos verdes.

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(engine): generator synergies, bridges between eras and cheaper cost growth" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 4: Eco, trazas y brote

Cazar programa un eco con su cuadrante reservado, suma una traza o arranca el brote, según la era **del fenómeno**. `tick` parte el paso donde termina un brote, y el offline lo corta. `simulate.test.ts` baja su horizonte a 4 h porque con G = 2 el planeta ahora llega a ~4,5 h. Es una corrida de prueba: **no es una guarda de balance**.

**Files:**

- Tests: `src/engine/identity-phenomena.test.ts` (nuevo), `src/engine/sim/policy.test.ts`, `src/engine/sim/simulate.test.ts`, `src/store/use-game-loop.test.ts`
- Código: `src/engine/index.ts`, `src/engine/offline.ts`, `src/engine/phenomena.ts`, `src/engine/sim/policy.ts`, `src/engine/tick.ts`, `src/store/use-game-loop.ts`

- [ ] **Step 1: Aplicar los tests**

```bash
P=docs/superpowers/plans/2026-12-15-frente-2-parches; git apply --index $P/04-fenomenos.tests.patch
```

- [ ] **Step 2: Verlos fallar**

```bash
npx jest src/engine/identity-phenomena.test.ts src/engine/sim/policy.test.ts src/engine/sim/simulate.test.ts src/store/use-game-loop.test.ts
```

Esperado: FALLA: 2 suites, 10 tests (`identity-phenomena`, `policy`).

- [ ] **Step 3: Aplicar el código**

```bash
P=docs/superpowers/plans/2026-12-15-frente-2-parches; git apply --index $P/04-fenomenos.codigo.patch
```

- [ ] **Step 4: Verificar**

```bash
npx tsc --noEmit && npx jest
```

Esperado: sin errores de tipos; 156 suites, 2575 tests, todos verdes.

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(engine): phenomenon echo, traces and surge" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 5: Shader

El bloque de uniformes de identidad, entre el de los fenómenos y el de las transiciones, y el SkSL de las 9. Con el bloque en 0 la escena queda igual que antes, así que todavía no se ve nada nuevo. Los tintes se apagan alrededor de los fenómenos, en el silencio del Big Crunch y en el apagón de las transiciones.

**Files:**

- Tests: `src/visuals/cosmos/scene-shader.test.ts`
- Código: `src/visuals/cosmos/scene-shader.ts`

- [ ] **Step 1: Aplicar los tests**

```bash
P=docs/superpowers/plans/2026-12-15-frente-2-parches; git apply --index $P/05-shader.tests.patch
```

- [ ] **Step 2: Verlos fallar**

```bash
npx jest src/visuals/cosmos/scene-shader.test.ts
```

Esperado: FALLA: 1 test (el orden de los bloques de uniformes).

- [ ] **Step 3: Aplicar el código**

```bash
P=docs/superpowers/plans/2026-12-15-frente-2-parches; git apply --index $P/05-shader.codigo.patch
```

- [ ] **Step 4: Verificar**

```bash
npx tsc --noEmit && npx jest
```

Esperado: sin errores de tipos; 156 suites, 2575 tests, todos verdes.

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(visuals): shader block for the upgrades with identity" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 6: Datos de la escena

La escena lleva las trazas y el brote de la era que se ve, y cada fenómeno, lo que paga.

**Files:**

- Tests: `src/visuals/cosmos/layers/layers.test.ts`, `src/visuals/scene-input.test.ts`
- Código: `src/visuals/cosmos/types.ts`, `src/visuals/scene-input.ts`

- [ ] **Step 1: Aplicar los tests**

```bash
P=docs/superpowers/plans/2026-12-15-frente-2-parches; git apply --index $P/06-escena.tests.patch
```

- [ ] **Step 2: Verlos fallar**

```bash
npx jest src/visuals/cosmos/layers/layers.test.ts src/visuals/scene-input.test.ts
```

Esperado: FALLA: 4 tests de `scene-input`.

- [ ] **Step 3: Aplicar el código**

```bash
P=docs/superpowers/plans/2026-12-15-frente-2-parches; git apply --index $P/06-escena.codigo.patch
```

- [ ] **Step 4: Verificar**

```bash
npx tsc --noEmit && npx jest
```

Esperado: sin errores de tipos; 156 suites, 2578 tests, todos verdes.

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(visuals): the scene carries traces, surge and phenomenon reward" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 7: Capas y renderer

Las 9 capas en `SCENE_LAYERS`, `layers/identity.ts` (oleada de poros, brasas que viajan, estrellas que encienden el gas, fuerza del brote) y su conexión con el renderer. `scene-shader-identity.test.ts` compila el SkSL real con CanvasKit y comprueba que cada mejora cambia su escena, que ninguna tiñe a un fenómeno y que la vuelta del reloj no salta.

**Files:**

- Tests: `src/visuals/cosmos/layers/identity.test.ts` (nuevo), `src/visuals/cosmos/layers/layers.test.ts`, `src/visuals/cosmos/renderer-phenomena.test.ts`, `src/visuals/cosmos/scene-shader-identity.test.ts` (nuevo), `src/visuals/scene-layers.test.ts`
- Código: `src/visuals/cosmos/layers/common.ts`, `src/visuals/cosmos/layers/identity.ts` (nuevo), `src/visuals/cosmos/layers/index.ts`, `src/visuals/cosmos/layers/stellar.ts`, `src/visuals/cosmos/renderer.ts`, `src/visuals/scene-layers.ts`, `src/visuals/visual-events.ts`

- [ ] **Step 1: Aplicar los tests**

```bash
P=docs/superpowers/plans/2026-12-15-frente-2-parches; git apply --index $P/07-capas.tests.patch
```

- [ ] **Step 2: Verlos fallar**

```bash
npx jest src/visuals/cosmos/layers/identity.test.ts src/visuals/cosmos/layers/layers.test.ts src/visuals/cosmos/renderer-phenomena.test.ts src/visuals/cosmos/scene-shader-identity.test.ts src/visuals/scene-layers.test.ts
```

Esperado: FALLA: `scene-layers`, `layers`, `identity`, `scene-shader-identity` y `renderer-phenomena`. Muchos tests de `layers` fallan juntos porque falta `createIdentityTrack`.

- [ ] **Step 3: Aplicar el código**

```bash
P=docs/superpowers/plans/2026-12-15-frente-2-parches; git apply --index $P/07-capas.codigo.patch
```

- [ ] **Step 4: Verificar**

```bash
npx tsc --noEmit && npx jest
```

Esperado: sin errores de tipos; 158 suites, 2630 tests, todos verdes.

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(visuals): permanent layers of the nine identity upgrades" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 8: Tarjetas con el valor actual

La tarjeta comprada dice lo que la mejora da ahora ("ahora ×1,54", "12/25 · +12 %", "×2 · 14 s"), también en su etiqueta accesible.

**Files:**

- Tests: `src/screens/upgrade-now.test.ts` (nuevo), `src/screens/upgrades/index.test.tsx`
- Código: `src/screens/upgrade-now.ts` (nuevo), `src/screens/upgrades/upgrade-row.tsx`

- [ ] **Step 1: Aplicar los tests**

```bash
P=docs/superpowers/plans/2026-12-15-frente-2-parches; git apply --index $P/08-tarjetas.tests.patch
```

- [ ] **Step 2: Verlos fallar**

```bash
npx jest src/screens/upgrade-now.test.ts src/screens/upgrades/index.test.tsx
```

Esperado: FALLA: 2 suites (`upgrade-now` no encuentra su módulo; 1 test de `upgrades`).

- [ ] **Step 3: Aplicar el código**

```bash
P=docs/superpowers/plans/2026-12-15-frente-2-parches; git apply --index $P/08-tarjetas.codigo.patch
```

- [ ] **Step 4: Verificar**

```bash
npx tsc --noEmit && npx jest
```

Esperado: sin errores de tipos; 159 suites, 2636 tests, todos verdes.

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(ui): bought upgrades show what they give now" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 9: Caza e indicador del brote

El evento de caza dice dónde va a brotar el eco, el texto flotante usa lo que pagó ese fenómeno y el brote se ve arriba en la zona del cosmos. El lector de pantalla lo anuncia una sola vez.

**Files:**

- Tests: `src/screens/universe/cosmos-zone.test.tsx`, `src/screens/universe/surge-badge.test.tsx` (nuevo), `src/visuals/phenomenon-catch.test.ts`
- Código: `src/screens/universe/cosmos-zone.tsx`, `src/screens/universe/surge-badge.tsx` (nuevo), `src/visuals/identity-preview-store.ts` (nuevo), `src/visuals/phenomenon-catch.ts`

- [ ] **Step 1: Aplicar los tests**

```bash
P=docs/superpowers/plans/2026-12-15-frente-2-parches; git apply --index $P/09-caza-y-brote.tests.patch
```

- [ ] **Step 2: Verlos fallar**

```bash
npx jest src/screens/universe/cosmos-zone.test.tsx src/screens/universe/surge-badge.test.tsx src/visuals/phenomenon-catch.test.ts
```

Esperado: FALLA: 3 suites (`cosmos-zone` y `surge-badge` no encuentran módulos; 2 tests de `phenomenon-catch`).

- [ ] **Step 3: Aplicar el código**

```bash
P=docs/superpowers/plans/2026-12-15-frente-2-parches; git apply --index $P/09-caza-y-brote.codigo.patch
```

- [ ] **Step 4: Verificar**

```bash
npx tsc --noEmit && npx jest
```

Esperado: sin errores de tipos; 160 suites, 2645 tests, todos verdes.

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(ui): echo reward and spot on catch, surge badge over the cosmos" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 10: Vistas previas en Ajustes

Un botón por mejora en Ajustes > Ver animaciones. Muestra la escena de su era con la capa naciendo y, si reacciona a los fenómenos, simula una caza. No toca la partida.

**Files:**

- Tests: `src/screens/settings/index.test.tsx`, `src/visuals/identity-preview.test.ts` (nuevo), `src/visuals/use-cosmos-host.test.tsx`, `src/visuals/use-identity-preview.test.tsx` (nuevo)
- Código: `src/screens/main/index.tsx`, `src/screens/settings/index.tsx`, `src/store/dev-reset.ts`, `src/store/ui-store.ts`, `src/visuals/identity-preview.ts` (nuevo), `src/visuals/use-cosmos-host.ts`, `src/visuals/use-identity-preview.ts` (nuevo)

- [ ] **Step 1: Aplicar los tests**

```bash
P=docs/superpowers/plans/2026-12-15-frente-2-parches; git apply --index $P/10-vistas-previas.tests.patch
```

- [ ] **Step 2: Verlos fallar**

```bash
npx jest src/screens/settings/index.test.tsx src/visuals/identity-preview.test.ts src/visuals/use-cosmos-host.test.tsx src/visuals/use-identity-preview.test.tsx
```

Esperado: FALLA: 4 suites (3 no encuentran módulos; 1 test de `use-cosmos-host`).

- [ ] **Step 3: Aplicar el código**

```bash
P=docs/superpowers/plans/2026-12-15-frente-2-parches; git apply --index $P/10-vistas-previas.codigo.patch
```

- [ ] **Step 4: Verificar**

```bash
npx tsc --noEmit && npx jest
```

Esperado: sin errores de tipos; 162 suites, 2666 tests, todos verdes.

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(visuals): dev previews of the identity upgrades" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 11: Cierre del frente

- [ ] **Step 1: El resultado es el del prototipo** (antes de cualquier arreglo)

```bash
git rev-parse HEAD:src
```

Esperado: `e2d4d88d7c3c665b56814f76aae2774a047033c4`. Si da otra cosa, algún parche no quedó como debía o hubo otro cambio en `src`: revisarlo antes de seguir.

- [ ] **Step 2: Arreglos de R1–R4**, un commit por arreglo y con rutas explícitas. Los que cambien números o visuales aprobados se consultan antes con el autor.

- [ ] **Step 3: Verificación completa**

```bash
npx jest --no-cache
npx tsc --noEmit
npm run balance
npx expo-doctor
```

Esperado: todo verde y los números de la sección "Números". `npm run balance` regenera `docs/balance/report.{json,html}`. Si los números coinciden, commitearlos: `git add docs/balance/report.json docs/balance/report.html`, mensaje `docs: balance report with the identity upgrades`.

- [ ] **Step 4: Revisión de cierre** con `superpowers:requesting-code-review`, revisor **`opus`**, sobre todo el frente. Pedirle también opinión de diseño: ¿se entienden las mejoras?, ¿conviven las reacciones con tres fenómenos a la vez?

- [ ] **Step 5: ⚠️ Prueba en el celular, la hace el autor.** Avisarle: "si el cosmos queda en blanco, decime". Qué mirar:
  - Los 9 botones "Mejora: …" de Ajustes > Ver animaciones, comparados con las maquetas.
  - Espuma en cascada en la partida real: la oleada de poros llega hasta donde brota el eco, que paga "+11 s".
  - Brote estelar: el indicador, la cuenta de 20 s y que cazar otra nube la reinicie.
  - Nucleosíntesis con y sin niebla (antes y después de la recombinación).
  - **Fluidez** en cada era con todas sus mejoras compradas, sobre todo la estelar durante un brote.
  - Una partida guardada antes de este frente abre sin perder nada.

- [ ] **Step 6:** Con la aprobación del autor, actualizar `docs/superpowers/plans/2026-12-14-fase-6b-prompts-frentes.md` si cambió algo que el frente 5 tenga que saber, y darle el prompt del chat 4.

---

## Cobertura del spec

| Spec                                 | Tareas                                              |
| ------------------------------------ | --------------------------------------------------- |
| 1. Las 9 mejoras, costos y orden     | 2                                                   |
| 2. Sinergias y crecimiento del costo | 3                                                   |
| 2. Eco, trazas y brote               | 2 (estado), 4 (reglas)                              |
| 2. Guardado                          | 2                                                   |
| 3. Balance                           | 4 (política y guardas), 11 (reporte)                |
| 4. Visual permanente e integración   | 5, 6, 7                                             |
| 4. Reacciones a los fenómenos        | 7 (oleada, brasa, cúmulos), 9 (lugar del eco)       |
| 4. Ajustes > Ver animaciones         | 10                                                  |
| 5. Textos                            | 1, 2 (`effect-text`)                                |
| 5. Tarjeta, brote, texto flotante    | 8, 9                                                |
| 5. Accesibilidad                     | 8 (etiqueta), 9 (botón del eco y anuncio del brote) |
| 6. Pruebas                           | todas; fluidez y prueba en el celular en la 11      |
