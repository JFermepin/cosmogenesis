# Frente 3 — Ritmo y rebalanceo: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Repartir el tiempo del juego según la curva aprobada (4,5 · 8 · 15 · 40 · 55 · 100 · 120 min por era), con el crunch desde la primera galaxia, fenómenos menos frecuentes y más grandes, autocompra offline, un toque que pierde peso dentro de cada era y un afinador automático que encuentra los números.

**Architecture:** Primero cambian las reglas del juego (crunch, fenómenos, offline) y del jugador simulado (toque con calor). Después vienen las métricas nuevas del simulador (`targets.ts`), el reporte y el afinador (`scripts/balance-tune.ts`), que modifica el contenido en memoria e imprime los números. Al final se aplican esos números a `src/engine/content` a mano y se recalibran las guardas.

**Tech Stack:** TypeScript, Jest (jest-expo), break_eternity.js (`Decimal`), tsx para scripts, i18next.

**Spec:** `docs/superpowers/specs/2026-12-19-frente-3-ritmo-design.md` (leerlo entero antes de empezar; la sección "Decisiones del controlador" manda sobre cualquier duda).

## Global Constraints

- `src/engine` es TypeScript puro: no importa nada de React, Expo ni APIs nativas.
- Todos los números del juego son `Decimal`. El contenido vive como datos en `src/engine/content`.
- Ningún texto visible hardcodeado: todo va por `src/i18n/es.json` y `en.json`, con las mismas claves en los dos.
- Comentarios en español, como en el resto del repo. Formato con Prettier (`.prettierrc`): correr `npx prettier --write <archivos tocados>` antes de cada commit.
- Un commit por tarea, con `git add` de rutas explícitas (nunca `git add .` ni `-A`), y el mensaje termina con `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. No hacer push.
- **Guarda de balance en rojo de las Tareas 1 a 7:** `src/engine/sim/balance.test.ts` mide el ritmo y va a fallar desde la Tarea 1 hasta que la Tarea 9 la recalibre. En esas tareas, verificar con `npx jest --testPathIgnorePatterns balance.test` y `npm run typecheck`. Cualquier otro test tiene que quedar en verde.
- Objetivos (copiados del spec): duración de cada era Cuántica 4,5 · Nucleosíntesis 8 · Estelar 15 · Galáctica 40 · Sistema solar 55 · Planeta 100 · Tierra viva 120 min, ±15 %; final 5–8 h; Tierra 3,5–6 h; primer crunch real 0,75–1,25 h; crunches 5–8; novedad ≤ 30 min; toque ≤ 25 % a la mitad de la era y ≤ 10 % al salir; autocompra antes del 70 % de la era; jugador muy atento ≥ 0,75 del final base; perfiles 0,6–1,6×; primera mejora < 60 s; pulsos ≤ 5 compras.
- Valores fijos del spec: `PHENOMENON.intervalSeconds` 120, `rewardSeconds` 60; `PHENOMENON_ECHO.rewardSeconds` 30; tramos offline de 60 s; tope offline 8 h y eficiencia 0,5 sin cambios; el crunch pide `dwarfGalaxy` ≥ 1.

## Review Focus

1. Volver de una ausencia con la autocompra de una era **apagada**: esa era no compra nada offline, pero las demás sí.
2. Un tramo offline que da números inválidos a mitad de la ausencia: se descarta **toda** la ausencia y el estado queda como estaba (`discarded: true`), no a medias.
3. Ausencias más cortas que un tramo (30 s) o que no son múltiplo de 60 (90 s): el último tramo es parcial y se acreditan exactamente los segundos (o el tope).
4. Volver cuando la autocompra gastó recursos: si `gains` queda vacío pero se compraron generadores, la pantalla **no** puede decir "Tu universo todavía no producía nada".
5. Una partida guardada a mitad de universo, con estrellas pero sin galaxia enana: el crunch aparece bloqueado con el texto nuevo, sin romper nada.

---

### Task 1: El crunch se habilita con la primera galaxia

**Files:**

- Modify: `src/engine/content/prestige.ts`, `src/engine/content/index.ts` (exportar), `src/engine/prestige.ts`
- Modify: `src/i18n/es.json`, `src/i18n/en.json` (`crunch.locked`)
- Test: `src/engine/prestige.test.ts`, y los fixtures de tests que usan `canBigCrunch`/`bigCrunch` con solo `starsProduced` (ver Paso 5)

**Interfaces:**

- Produces: `CRUNCH_UNLOCK: { generator: GeneratorId; count: DecimalSource }` = `{ generator: 'dwarfGalaxy', count: 1 }` en `content/prestige.ts`. `canBigCrunch(state)` mantiene su firma.

- [ ] **Step 1: Tests que fallan** en `prestige.test.ts`, dentro de `describe('canBigCrunch')`:

```ts
it('is false with stars but no dwarf galaxy yet', () => {
  expect(canBigCrunch(makeState({ starsProduced: 1e6 }))).toBe(false);
});

it('is true once the gain reaches 1 and there is a dwarf galaxy', () => {
  expect(canBigCrunch(makeState({ starsProduced: 1e6, generators: { dwarfGalaxy: 1 } }))).toBe(
    true,
  );
});
```

Reemplazar el test existente `'is true once the gain reaches 1'` por el segundo. Si `makeState` exige que el generador esté desbloqueado o la era abierta, pasar `era: 'galactic'`.

- [ ] **Step 2:** Correr `npx jest src/engine/prestige.test.ts`. Tiene que fallar el primero.
- [ ] **Step 3:** En `canBigCrunch`, exigir además `state.generators[CRUNCH_UNLOCK.generator].gte(CRUNCH_UNLOCK.count)`. Actualizar el comentario ("Disponible desde la primera galaxia enana…").
- [ ] **Step 4:** Texto `crunch.locked`: es "Necesitás tu primera galaxia para colapsar el universo." / en "You need your first galaxy to collapse the universe." Revisar con grep `primera estrella|first star` en `src/i18n` y en `src/screens` que no quede otro texto que hable del crunch con la estrella.
- [ ] **Step 5:** Correr `npx jest --testPathIgnorePatterns balance.test`. Los tests que esperaban un crunch posible solo con `starsProduced` (candidatos: `prestige.test.ts`, `archetypes.test.ts`, `cosmic-memory.test.ts`, `src/store/game-store.test.ts`, `src/screens/constants/*.test.ts(x)`, `src/persistence/*.test.ts`) pasan a sumar `generators: { dwarfGalaxy: 1 }` (o lo equivalente en su fixture). Cambiar el fixture, nunca la aserción, salvo que el test hable justamente de la condición. Sumar un test en `src/screens/constants/crunch-confirm.test.tsx` o en el test de la pantalla que muestra `crunch.locked`: con estrellas y sin galaxia enana se ve el texto bloqueado (Review Focus 5).
- [ ] **Step 6:** `npx jest --testPathIgnorePatterns balance.test` en verde y `npm run typecheck` limpio.
- [ ] **Step 7:** Commit `feat(engine): big crunch unlocks with the first dwarf galaxy`.

### Task 2: Fenómenos menos frecuentes y más grandes

**Files:**

- Modify: `src/engine/content/balance.ts` (`PHENOMENON`, `PHENOMENON_ECHO`)
- Test: `src/engine/phenomena.test.ts`, `src/engine/identity-phenomena.test.ts` y los que fallen

**Interfaces:**

- Produces: `PHENOMENON.intervalSeconds = 120`, `PHENOMENON.rewardSeconds = 60`, `PHENOMENON_ECHO.rewardSeconds = 30`. Lo demás sin cambios.

- [ ] **Step 1: Test que falla** en `phenomena.test.ts`:

```ts
it('pays a minute of production every two minutes on average (front 3)', () => {
  expect(PHENOMENON.intervalSeconds).toBe(120);
  expect(PHENOMENON.rewardSeconds).toBe(60);
  expect(PHENOMENON_ECHO.rewardSeconds).toBe(30);
});
```

- [ ] **Step 2:** Correrlo y verlo fallar.
- [ ] **Step 3:** Cambiar los valores y actualizar los comentarios de `balance.ts`.
- [ ] **Step 4:** `npx jest --testPathIgnorePatterns balance.test`. Los tests que fijaban números derivados de 45/22/11 se pasan a expresiones con las constantes cuando se pueda, o se actualizan los números. Buscar en `src/i18n` textos que citen "22 s", "45 s" o "11 s" del premio o la espera y actualizarlos.
- [ ] **Step 5:** Typecheck limpio. Commit `feat(engine): fewer, bigger phenomena (120 s, 60 s reward)`.

### Task 3: La autocompra corre offline, por tramos

**Files:**

- Modify: `src/engine/offline.ts`, `src/engine/autobuy.ts` (comentario "No corre offline")
- Modify: `src/components/notice-host.tsx` (`OfflineBody`), `src/i18n/es.json`, `src/i18n/en.json`
- Test: `src/engine/offline.test.ts`, `src/components/notice-host.test.tsx`

**Interfaces:**

- Consumes: `autobuyStep(state)` de `autobuy.ts`; `tick(state, dt, frozen)`.
- Produces: `OFFLINE_CHUNK_SECONDS = 60` exportado desde `offline.ts`. `OfflineSummary.generatorsBought: Partial<Record<GeneratorId, Decimal>>` (solo los > 0). El resto de `OfflineSummary` y `simulateOffline(state, seconds)` sin cambios de firma.

- [ ] **Step 1: Tests que fallan** en `offline.test.ts` (estado con la autocompra cuántica comprada y recursos para producir; usar los helpers de `testing.ts`):
  - `'autobuys generators of eras with autobuy on, chunk by chunk'`: con la autocompra cuántica, 8 h offline compran generadores cuánticos (`state.generators.fluctuation` sube) y `summary.generatorsBought.fluctuation` es igual a la diferencia.
  - `'does not autobuy eras whose autobuy is off'`: mismo estado con `setAutobuy(s, 'quantum', false)`; ningún generador cambia y `generatorsBought` es `{}` (Review Focus 1).
  - `'never buys upgrades, eras or projects offline'`: `upgrades`, `unlocked.eras` y `projects` quedan iguales.
  - `'without autobuy, chunks match a single tick'`: sin autocompra, cada recurso coincide con `tick(state, eficiencia × segundos, true)` con error relativo < 1e-6.
  - `'credits partial and capped chunks exactly'`, con `it.each([30, 90, 9 * 3600])`: `summary.seconds` es `min(segundos, OFFLINE_CAP_SECONDS)` y `playTimeSeconds` sube exactamente eso (Review Focus 3).
  - `'discards the whole absence if a chunk goes invalid'`: forzar un estado que dé un número inválido en el tick (ver cómo lo hace el test existente de descarte). Esperar `discarded: true` y que `state` sea la misma referencia (Review Focus 2).
  - `'resolves 8 h with autobuy fast enough'`: con un estado avanzado (era galáctica, autocompras compradas), `simulateOffline(s, 8 * 3600)` tarda menos que `OFFLINE_PERF_BUDGET_MS`. Ese umbral se fija midiendo: 3× lo medido en la PC, y como mínimo 250 ms. Dejar comentado lo medido.
- [ ] **Step 2:** Correr `npx jest src/engine/offline.test.ts` y verlos fallar.
- [ ] **Step 3:** En `simulateOffline`: partir `credited` en tramos de `OFFLINE_CHUNK_SECONDS` (el último, el resto). En cada tramo: `tick(s, eficiencia × tramo, true)` y, si no se descartó, `autobuyStep`. Si algún tick se descarta, devolver el estado original con `discarded: true`. Todo lo que hoy se hace una vez queda igual: el brote termina antes del primer tramo; al final se restauran fenómenos, `phenomenaSeen` y `nextPhenomenonAt`, y se suman `playTimeSeconds` y `lifetimeSeconds` una vez con `credited`. `generatorsBought` es la diferencia de `generators` entre el estado inicial y el final. Actualizar el comentario de la función (ya no es "un solo tick") y el de `autobuyStep`.
- [ ] **Step 4:** Tests en verde. Correr también `npx jest src/engine/sim/simulate.test.ts`: las sesiones usan `simulateOffline`.
- [ ] **Step 5: UI.** Claves nuevas: es `"offline.autobuy": "Generadores comprados por la autocompra: {{value}}"` / en `"Generators bought by autobuy: {{value}}"`. En `OfflineBody`, si el total de `generatorsBought` es > 0, mostrar esa línea debajo de la lista de ganancias con el total formateado (`useFormat`). El texto `offline.nothing` solo se muestra si no hay ganancias **y** no se compró nada (Review Focus 4). Tests en `notice-host.test.tsx`: se ve la línea con compras; con `gains` vacío y compras no aparece `offline.nothing`.
- [ ] **Step 6:** `npx jest --testPathIgnorePatterns balance.test` en verde y typecheck limpio. Commit `feat(engine): autobuy runs offline in one-minute chunks`.

### Task 4: El jugador simulado toca con calor; el simulador registra lo que miden las métricas nuevas

**Files:**

- Modify: `src/engine/sim/policy.ts`, `src/engine/sim/arc.ts`, `src/engine/sim/simulate.ts`
- Test: `src/engine/sim/policy.test.ts`, `src/engine/sim/simulate.test.ts`, `src/engine/sim/arc.test.ts`

**Interfaces:**

- Produces, en `policy.ts`:
  - `SIM_TAP_HEAT = 1`. `playStep` toca con `tap(s, SIM_TAP_HEAT)` y `tapIsWorthIt` usa `tapGains(state, SIM_TAP_HEAT)`.
  - `tapShareNow(state: GameState): { era: EraId; share: number } | null`: con `TAPS_PER_SECOND` toques a calor `SIM_TAP_HEAT` en la era de frente, devuelve toque / (toque + producción por segundo de su recurso de toque). Devuelve `null` si la era no tiene recurso de toque.
- Produces, en `simulate.ts`:
  - `SimOptions.trackTapShare?: boolean` → `SimReport.tapShare?: { t: number; universe: number; era: EraId; share: number }[]`, una muestra por paso de juego activo.
  - `SimOptions.stopAtEra?: EraId`: corta la simulación en el paso en que esa era se abre por primera vez (lo usa el afinador).
  - `SimReport.upgradeFirstAt: Partial<Record<UpgradeId, number>>`: la primera compra de cada mejora, siempre registrada.
- `arc.ts`: el toque contado en `simulateArc` usa el mismo calor (`tapGains(prev, SIM_TAP_HEAT)`).

- [ ] **Step 1: Tests que fallan:**
  - policy: `'taps with full heat'`: con la mejora de calor de la cuántica comprada, un `playStep` que toca suma `TAPS_PER_SECOND × dt × tapGains(s, 1)` del recurso de toque, no `tapGains(s, 0)`.
  - policy: `'tapShareNow is 1 with no production and falls as generators grow'`.
  - simulate: `'records tap share samples only when asked'`, `'stops when stopAtEra opens'` (con `stopAtEra: 'nucleosynthesis'`, `universes[0].eraReachedAt.nucleosynthesis === totalSeconds`) y `'records the first purchase time of each upgrade'`.
- [ ] **Step 2:** Verlos fallar. **Step 3:** Implementar. **Step 4:** `npx jest src/engine/sim --testPathIgnorePatterns balance.test` en verde. Los tests de `arc.test.ts`/`arc-guard.test.ts` que fijaban fracciones de toque o tiempos de la escalera pueden moverse por el calor: si una guarda del arco falla, anotar el valor nuevo en el reporte de la tarea y actualizar el número solo si la guarda mide ritmo (lo recalibra la Tarea 9). No tocar la lógica para que pase.
- [ ] **Step 5:** Typecheck limpio. Commit `feat(sim): simulated player taps with heat; track tap share and upgrade times`.

### Task 5: Métricas y objetivos nuevos

**Files:**

- Modify: `src/engine/sim/targets.ts`, `scripts/balance.ts`
- Test: `src/engine/sim/targets.test.ts`

**Interfaces:**

- Consumes: `SimReport.tapShare`, `SimReport.upgradeFirstAt`, `erasFirstReachedAt`, `ladderOf(era)` (`arc.ts`; el último elemento es la autocompra).
- Produces, en `targets.ts`:
  - `ERA_MINUTES_TARGET: Readonly<Record<EraId, number>>` = `{ quantum: 4.5, nucleosynthesis: 8, stellar: 15, galactic: 40, solar: 55, planet: 100, livingEarth: 120 }` y `ERA_TOLERANCE = 0.15`.
  - `eraWindows(report): Partial<Record<EraId, { from: number; to: number }>>`: de la primera apertura de la era a la primera de la siguiente. Para `livingEarth`, hasta `finalAt`. Solo eras con las dos puntas.
  - `eraMinutes(report): Partial<Record<EraId, number>>`.
  - `tapShareProfile(report): Partial<Record<EraId, { mid: number | null; end: number | null }>>`: promedio de las muestras de `tapShare` con `era` igual a la era y dentro de su ventana. `mid` toma el progreso en [0,45; 0,55] y `end` en [0,9; 1].
  - `autobuyFraction(report, era): number | null`: (primera compra de la autocompra de la era − inicio de la ventana) / duración de la ventana.
  - `prestigeAccelerates(report): string[]`: para cada universo i ≥ 1, si tardó en llegar a la era más lejana del universo i−1 más de lo que tardó el universo i−1 en llegar a esa misma era, una línea que lo describe. Vacío = cumple.
  - `SimSummary` suma `firstRealCrunchHours: number | null` (= `universes[0].endedAt / 3600`).
  - `BALANCE_TARGETS` pasa a: `firstRealCrunchHours: [0.75, 1.25]`, `crunches: [5, 8]`, `earthHours: [3.5, 6]`, `finalHours: [5, 8]`, `noveltyGapMinutes: [0, 30]`, `tapShareMid: [0, 0.25]`, `tapShareEnd: [0, 0.1]`, `autobuyEraFraction: [0, 0.7]`, `attentiveFinalRatio: [0.75, 1]`, `profileFinalRatio: [0.6, 1.6]`. Salen `era2Minutes` y `firstCrunchHours` como objetivos; `summarize` los sigue calculando como dato informativo.
  - `checkTargets` suma los chequeos de duración por era (`ERA_MINUTES_TARGET` ± `ERA_TOLERANCE`), peso del toque, autocompra y `prestigeAccelerates` sobre el perfil base. `checkAttentive(base: SimReport, attentive: SimReport): string[]` compara los finales.
- `scripts/balance.ts`:
  - corre el perfil base con `trackTapShare: true`;
  - el perfil "caza todo + frecuencia máxima" pasa por `checkAttentive`;
  - imprime tablas nuevas: duración por era contra el objetivo, peso del toque (mitad y salida) por era, fracción de la autocompra por era, primer crunch real y días reales del perfil de sesiones (`totalSeconds / 86400`, solo informativo).

- [ ] **Step 1: Tests que fallan** en `targets.test.ts`, con `SimReport` armados a mano (seguir el estilo de los tests existentes):
  - `eraMinutes` con dos universos y la galáctica partida entre ellos.
  - `tapShareProfile` toma solo las muestras de la era dentro de su ventana.
  - `autobuyFraction` devuelve `null` si la autocompra nunca se compró.
  - `prestigeAccelerates` marca un universo más lento.
  - `checkTargets` falla con una era fuera de ±15 % y nombra la era en el mensaje.
- [ ] **Step 2:** Verlos fallar. **Step 3:** Implementar. **Step 4:** `npx jest src/engine/sim/targets.test.ts` en verde.
- [ ] **Step 5:** Correr `npm run balance` (~6 min, en segundo plano) y confirmar que imprime las tablas nuevas. Los objetivos van a fallar: es esperado antes de afinar. Revertir `docs/balance/report.*` si cambiaron (se regeneran en la Tarea 9).
- [ ] **Step 6:** Typecheck limpio. Commit `feat(sim): per-era duration, tap weight and pacing targets`.

### Task 6: Gráficos del reporte

**Files:**

- Modify: `scripts/balance-report.ts` (y `scripts/balance.ts` si hay que pasarle datos)

**Interfaces:**

- Consumes: `eraMinutes`, `ERA_MINUTES_TARGET`, `ERA_TOLERANCE`, `tapShareProfile` y el resto de las funciones de la Tarea 5, `longestNoveltyGap`, y los resultados de caza y de sesiones.

- [ ] **Step 1:** Invocar la skill `dataviz` y seguirla para colores, marcas y ejes. El reporte es SVG hecho a mano con las funciones que ya tiene `balance-report.ts` (`ticks`, `esc`): no sumar librerías.
- [ ] **Step 2:** Sumar cinco gráficos:
  1. Duración de cada era contra el objetivo: barras, con la banda de ±15 % y el valor rotulado.
  2. Peso del toque dentro de cada era, en su primera visita: una línea por era, con x = fracción de la era (0–1) e y = 0–100 %, y líneas de referencia en 25 % y 10 %.
  3. Duración de cada universo, coloreado por la era donde terminó.
  4. Línea de tiempo de novedades, con el mayor hueco marcado.
  5. Caza (1 de 2, todo, todo + frecuencia máxima) y días reales con sesiones.

  Rótulos en español, como el resto del reporte.

- [ ] **Step 3:** Si `balance-report.ts` tiene tests o funciones puras exportadas, testear las nuevas (por ejemplo, la escala de la banda). Si no, verificarlo abriendo `docs/balance/report.html` en el navegador después de `npm run balance` y describir en el reporte de la tarea lo que se ve.
- [ ] **Step 4:** Typecheck limpio. Revertir `docs/balance/report.*` (se regeneran en la Tarea 9). Commit `feat(sim): balance report charts for pacing`.

### Task 7: Afinador automático (`npm run balance:tune`)

**Files:**

- Create: `scripts/balance-tune.ts` (CLI), `scripts/tune-knobs.ts` (perillas y bisección, sin efectos al importarlo)
- Test: `scripts/tune-knobs.test.ts`
- Modify: `package.json` (`"balance:tune": "tsx scripts/balance-tune.ts"`)

**Interfaces:**

- Consumes: `simulate` con `stopAtEra`/`trackTapShare`, `eraMinutes`, `tapShareProfile`, `ERA_MINUTES_TARGET` y `milestoneAt.firstWorld` (la Tierra).
- Produces, en `tune-knobs.ts`:
  - `interface Knob { name: string; get(): number; set(value: number): void }`. Escribe directo en los objetos de contenido importados de `src/engine/content`, que no están congelados.
  - `tapKnob(era): Knob` sobre `TAP_BASE_BY_ERA[era]`.
  - `scaleKnob(era): Knob`: el valor es un factor (1 = como está hoy). Multiplica los valores **originales** (capturados al crear la perilla, no acumulativo) del `cost.amount` de todas las `UPGRADES` con `era === era`, salvo `vacuumResonance`, y del `ERAS[siguiente].cost.amount`. Para `livingEarth`, `PROJECTS.firstCell.cost.amount` en lugar de la era siguiente.
  - `diskKnob(): Knob` sobre `PERMANENT_UPGRADES.protoplanetaryDisk.cost` (entero: `set` redondea) y `rockyPlanetKnob(): Knob` sobre `PROJECTS.rockyPlanet.cost.amount`.
  - `bisect(knob, lo, hi, measure: () => number, goal: number, { tolerance, maxSteps, log }): { value: number; measured: number; converged: boolean }`: bisección en escala logarítmica si `log`. Supone que `measure` crece con el valor de la perilla; si decrece, el llamador invierte el signo.
  - `roundSig(value: number, digits = 2): number`.
- `balance-tune.ts`, en orden de eras, con el perfil base y caza 1 de 2:
  1. **Toque:** el mayor `tapKnob(era)` en [actual/100, actual×10] tal que `mid ≤ 0,25` y `end ≤ 0,1`. En la cuántica, además, la primera mejora tiene que comprarse antes de 60 s (`upgradeFirstAt`).
  2. **Duración:** `scaleKnob(era)` en [0,01, 100] hasta `eraMinutes[era]` = objetivo ±5 %. La corrida se corta con `stopAtEra` en la era siguiente, salvo en Tierra viva, que corre hasta el final.
     - Galáctica: primero `protoplanetaryDisk` en [1, 1000] y, si no converge, `scaleKnob('galactic')`.
     - Planeta: además `rockyPlanet`, para que la Tierra caiga al 85–95 % de la ventana y nunca antes de 3,5 h. Si al 95 % queda antes de 3,5 h, llevarla al 100 %.
  3. Repetir 1–2 en la misma era hasta que los dos cumplan, como mucho 3 vueltas.

  Al terminar, imprime una tabla perilla → valor original → valor nuevo con `roundSig` → valor literal para cada costo tocado, más las duraciones medidas. También la escribe en `docs/balance/tune.json`. Si algo no converge, lo dice y sigue. No escribe archivos de contenido.

- [ ] **Step 1: Tests que fallan** en `tune-knobs.test.ts`:
  - `bisect` encuentra la raíz de una función monótona sintética y avisa cuando no converge.
  - `scaleKnob('nucleosynthesis').set(2)` duplica los costos de las mejoras de nucleosíntesis y el de la era estelar; `set(1)` los devuelve exactos (no acumula).
  - `scaleKnob('quantum')` no toca `vacuumResonance`.
  - `roundSig(12345) === 12000`.
  - Restaurar las perillas en `afterEach`: los objetos de contenido son compartidos entre tests.
- [ ] **Step 2:** Verlos fallar. **Step 3:** Implementar. **Step 4:** Tests en verde y typecheck limpio.
- [ ] **Step 5:** Prueba de humo: `npx tsx scripts/balance-tune.ts --only quantum` (flag para afinar una sola era) termina e imprime la tabla. Commit `feat(sim): automatic pacing tuner`.

### Task 8: Afinar y aplicar los números

**Files:**

- Modify: `src/engine/content/balance.ts`, `eras.ts`, `upgrades.ts`, `projects.ts`, `permanent-upgrades.ts`, `tiered-upgrades.ts` y, para pulsos, `generators.ts` (solo costos)
- Test: los que fijen costos concretos

Esta tarea tiene decisiones abiertas: puede necesitar a Opus como implementador o revisor (lo decide el controlador).

- [ ] **Step 1:** Correr `npm run balance:tune` en segundo plano (calculo de 20 a 60 min). Guardar `docs/balance/tune.json`.
- [ ] **Step 2:** Pasar los valores a mano a los archivos de contenido, redondeados como los imprimió el afinador. Actualizar los comentarios de calibración (por ejemplo, el de `TAP_BASE_BY_ERA`).
- [ ] **Step 3:** Correr `npm run balance`. Para cada objetivo que falle y el afinador no persiga, aplicar los arreglos que permite el spec ("Decisiones del controlador"), en este orden:
  - **Novedad > 30 min:** repartir los costos de las mejoras de la era donde está el hueco.
  - **Autocompra > 70 %:** bajar el costo de esa mejora.
  - **Prestige que no acelera:** costos de las mejoras de la era donde se frena.
  - **Pulsos > 5 compras:** costo base del generador siguiente o del umbral.
  - **Jugador muy atento < 0,75:** subir los `value` de `phenomenonFrequency` (0,8 · 0,65 · 0,5), por ejemplo a 0,85 · 0,75 · 0,65.
  - **Guardas de costos de la Forja o de la frecuencia** (el primer nivel se compra con el primer crunch y el último recién al tercero): sus costos.

  Volver a correr `npm run balance` después de cada arreglo. Si un arreglo mueve una duración fuera de ±15 %, volver a correr el afinador solo en esa era (`--only <era>`).

- [ ] **Step 4:** **Si con eso no alcanza**, parar y reportarle al controlador el objetivo, lo medido y lo intentado. No relajar ningún objetivo y no agregar contenido.
- [ ] **Step 5:** `npm run balance` sin "Targets missed". Si el último universo supera las 2 h, se acepta: la Tarea 9 recalibra esa guarda. Correr `npx jest --testPathIgnorePatterns balance.test` en verde. Los tests que fijaban costos se actualizan al valor nuevo.
- [ ] **Step 6:** Typecheck limpio. Commit `balance: retune pacing to the front 3 curve` con la tabla final de `npm run balance` en el cuerpo del mensaje.

### Task 9: Guardas recalibradas y cierre

**Files:**

- Modify: `src/engine/sim/balance.test.ts`, `src/engine/sim/arc-guard.test.ts` (si mide ritmo), `docs/balance/report.{json,html}` (regenerado), `docs/superpowers/specs/2026-12-14-fase-6b-rumbo.md`

**Interfaces:**

- Consumes: todo lo de la Tarea 5. Valores medidos en la Tarea 8.

- [ ] **Step 1:** En `balance.test.ts`, reemplazar `GUARD` por la línea base nueva:
  - cada era con su duración medida ±20 %;
  - `firstRealCrunchHours`, `earthHours`, `finalHours` y `lastUniverseHours`, medidos ±20 %;
  - `crunches` [5, 8] y `noveltyGapMinutes` [0, 30].

  Sumar tests:
  - el peso del toque cumple 25 % a la mitad y 10 % al salir en todas las eras;
  - la autocompra cumple el 70 %;
  - `prestigeAccelerates` vacío;
  - el jugador muy atento, una corrida extra con `catchesEveryPhenomenon` y la frecuencia al máximo, queda ≥ 0,75 del base.

  Comentar cada línea base con su valor y la fecha (como hoy). Mantener los bloques de la Forja y la frecuencia.

- [ ] **Step 2:** Correr `npx jest src/engine/sim/balance.test.ts` en verde y anotar cuánto tarda.
- [ ] **Step 3:** Correr `npm run balance` para regenerar `docs/balance/report.{json,html}` y verificar los gráficos de la Tarea 6 con los números finales.
- [ ] **Step 4:** En el rumbo, bajo "Frentes 3 y 5", sumar una línea: "Frente 3 (19/12/2026): curva por era 4,5 · 8 · 15 · 40 · 55 · 100 · 120 min; crunch con la primera galaxia; fenómenos cada 120 s por 60 s; autocompra offline. Ver spec del frente 3." Agregar los valores medidos finales.
- [ ] **Step 5:** Correr `npx jest` completo en verde, `npm run typecheck` limpio y `npx prettier --check` sobre los archivos tocados. Commit `test(sim): recalibrate balance guards to the front 3 baseline`.
- [ ] **Step 6:** Code review de cierre del frente (`superpowers:requesting-code-review`, Opus).
