# Fase 3 — Prestige: diseño

- **Fecha:** 2026-12-04
- **Estado:** aprobado por el usuario en brainstorming
- **Base:** spec general `2026-12-03-cosmogenesis-design.md`, hoja de ruta `../plans/2026-12-03-fases-2-5-hoja-de-ruta.md` (sección "Fase 3" y "Pendientes de la revisión de Fase 2") y el código que dejó la Fase 2. Este documento fija lo que la hoja de ruta dejaba abierto.

## Decisiones tomadas con el usuario

| Tema | Decisión |
|---|---|
| Qué sobrevive al Big Crunch | Todo `prestige` **y los hitos** (el Diario no se pierde, sus toasts y el modal de Recombinación no se repiten). Eras, recursos, generadores, mejoras y proyectos se resetean; los toasts de era reaparecen en cada universo |
| Mejoras permanentes | Lista de compra única (8 mejoras, costo escalonado en Singularidades; la 8.ª, el Disco protoplanetario, habilita el planeta) |
| UI | Una tab "Constantes": tarjeta de Singularidades + botón Big Crunch arriba, constantes, mejoras permanentes; badge en la tab cuando el crunch está disponible |
| Elección de constantes | Stepper −/+ que edita el nivel del **próximo universo** en cualquier momento; se ve el nivel activo y los efectos ↑/↓ del nivel elegido. El modal de confirmación resume ganancia y cambios de constantes |
| Umbral del simulador | Crunchear cuando la tasa de Singularidades por hora del universo cae por debajo del 95 % de su pico, con ganancia ≥ 1 |
| Ritmo objetivo | Era 2 en 10–15 min; primer crunch disponible en 1–2 h; planeta tras 4–6 crunches, ~6–10 h de juego activo |
| Oxígeno | La supernova cuesta oxígeno (cadena lineal estrella → carbono → oxígeno → elementos pesados) |

## Modelo del engine

**El prestige vive dentro de `GameState`** (opción de la hoja de ruta): las fórmulas siguen recibiendo un solo `state`, `bigCrunch` es `state → state`, y la Fase 4 serializa un único objeto.

```ts
interface PrestigeState {
  singularities: Decimal;        // disponibles
  totalSingularities: Decimal;   // ganadas en total (estadística)
  crunches: number;              // number: contador, no valor del juego
  constants: { active: Record<ConstantId, number>; pending: Record<ConstantId, number> };
  unlockedConstants: readonly ConstantId[];
  permanentUpgrades: readonly PermanentUpgradeId[];
}
// GameState suma: prestige: PrestigeState
// stats suma: starsProduced: Decimal (estrellas producidas en este universo)
```

`stats.playTimeSeconds` pasa a ser el tiempo **de este universo** (se resetea en el crunch).

### Big Crunch (`src/engine/prestige.ts`)
- `canBigCrunch(state)`: `stats.starsProduced ≥ 1` y `singularityGain ≥ 1`.
- `singularityGain(state) = floor(k · starsProduced^p · multiplicador de permanentes)`; `k`, `p` en `content/prestige.ts` (arranque `k = 1`, `p = 0.5`; la Task 11 fijó `p = 0.3`).
- `bigCrunch(state)`: si no se puede, misma referencia. Si no: `createInitialState()` + los hitos de antes + `prestige` con singularidades sumadas, `crunches + 1` y `active = pending`; después aplica los efectos de inicio de las permanentes (generadores iniciales) y corre `updateProgress`.
- **Excepción documentada:** el crunch es el único lugar donde `unlocked.*` se achica. El store llama a `followNewestEra()` al hacerlo.

### Constantes (`content/constants.ts`)
- Nivel entero en `[minLevel, maxLevel]` = `[-3, 3]`; efecto = `perLevel ^ nivel`.
- Efectos como datos: `{ type: 'generatorRate' | 'generatorCost'; generators: GeneratorId[]; perLevel: number } | { type: 'offlineEfficiency'; perLevel: number }`.
  - **G (gravity):** `stellarCollapse`, `supernova` rate ×1.25^L; `tripleAlpha`, `oxygenFusion` rate ×0.85^L.
  - **α (fineStructure):** `tripleAlpha`, `oxygenFusion` rate ×1.2^L; `recombination` costo ×1.3^L.
  - **Λ (darkEnergy):** eficiencia offline ×1.25^L; `gasCloud`, `stellarCollapse` rate ×0.88^L.
- Solo cuenta `active`; `pending` se aplica en el crunch.
- Desbloqueo en secuencia G → α → Λ con costo en Singularidades (cada una exige la anterior). Cambiar `pending` es gratis.
- **Λ en esta fase:** el beneficio offline llega en la Fase 4. Se deja `offlineEfficiency(state)` calculada y testeada; hasta entonces Λ+ solo tiene su costo. Por eso Λ es la última y la más cara.

### Mejoras permanentes (`content/permanent-upgrades.ts`)
Compra única en Singularidades; efectos como datos:

| id | Efecto | Costo (✦) |
|---|---|---|
| `quantumFoam` | era `quantum` ×3 | 3 |
| `eternalInflation` | todos los generadores ×2 | 5 |
| `baryonSea` | era `nucleosynthesis` ×3 | 18 |
| `stellarNurseries` | era `stellar` ×3 | 22 |
| `singularityResonance` | Singularidades ganadas ×1.5 | 25 |
| `cosmicInheritance` | cada universo arranca con 10 `fluctuation` | 27 |
| `primordialEchoes` | toque ×5 | 29 |
| `protoplanetaryDisk` | desbloquea el proyecto `rockyPlanet` (sin multiplicador) | 35 |

Costos fijados con el simulador (Task 11; los iniciales eran 1, 3, 3, 10, 30, 60, 100 sin el disco).

**Desbloqueo del planeta:** `rockyPlanet` tiene `unlock: { type: 'permanentOwned', upgrade: 'protoplanetaryDisk' }` (nueva variante de `Condition`) y el disco tiene el efecto `{ type: 'unlocksProject', project }`, que las fórmulas ignoran. Así el planeta no se puede comprar en un solo universo: sin el disco, un universo sin crunchear juntaba los elementos pesados a las ~4,7 h y cada crunch lo atrasaba. Decisión del usuario tras la revisión de la Task 11.

### Fórmulas
`generatorMultiplier` incorpora permanentes y `constantFactor(state, gen, 'generatorRate')`; `generatorCost` incorpora `constantFactor(..., 'generatorCost')`; `tapValue` incorpora el toque permanente. Nuevas: `offlineEfficiency(state)`, `singularityGain(state)`.

### Acciones
`bigCrunch`, `unlockConstant(state, id)`, `setPendingConstant(state, id, level)` (clamp al rango, solo constantes desbloqueadas), `buyPermanentUpgrade(state, id)`. Inválidas → misma referencia.

### Pendientes de la revisión de Fase 2 que se cierran acá
- **Eras en secuencia:** `updateUnlocks` agrega una era solo si la era de `order` anterior ya está desbloqueada (en esta pasada o antes). Se ajustan los tests que armaban estados salteando eras.
- **`eraUnlocked` solo en hitos, por tipos:** `Condition` deja de incluirla; `MilestoneCondition = Condition | { type: 'eraUnlocked'; era }` y `MilestoneDef.condition: MilestoneCondition`. `isMilestoneConditionMet` la evalúa; `isConditionMet` ya no la conoce.
- **Política codiciosa extraída** a `src/engine/sim/policy.ts`; `playthrough.test.ts` la usa.
- **Reset de eras en el crunch** + `followNewestEra` (ver arriba).
- **Balance:** supernova cuesta oxígeno; planeta tras varios crunches.

## Simulador y balance

- `src/engine/sim/policy.ts` (puro): `buyEverything`, `playStep` (toques mientras la energía automática es baja, compras, tick) y `spendPrestige` (desbloquea constantes y compra permanentes, la más barata primero; fija `pending` según el perfil).
- `src/engine/sim/simulate.ts` (puro, determinista): `simulate({ profile, dt, maxHours }) → SimReport` con `eraReachedAt` por universo, `firstCrunchAvailableAt`, `crunches: { at, duration, gain }[]`, `planetAt`, `totalHours` y la serie de Singularidades en el tiempo. Hitos y eras se registran con `progressEvents` entre pasos. Regla de crunch: tasa de ✦/h < 95 % de su pico en el universo y ganancia ≥ 1. Termina al comprar el planeta o al llegar a `maxHours`.
- `scripts/balance.ts` (`npx tsx`, ESM; `tsx` como devDependency): 7 perfiles (todo en 0; cada constante en −3 y +3), tabla por consola, `docs/balance/report.json`.
- `docs/balance/report.html`: gráficos con la skill `dataviz` (✦ acumuladas vs. tiempo por perfil; llegada a cada era por universo).
- **Objetivos de ajuste:** los de la tabla de decisiones, y además ningún perfil se traba y el planeta llega entre 0,6× y 1,6× del tiempo del perfil base.
- **Punto a revisar a futuro:** con el ajuste de la Task 11, las constantes mueven poco el planeta (G+3 queda a +1 % del base, G−3 a +9 %, α ±3 a +10 %) y ningún perfil llega antes que el base; las diferencias mayores (Λ−3 +21 %, Λ+3 +36 %) salen sobre todo de lo que cuesta desbloquear las constantes (Λ exige G y α), no de sus trade-offs.
- **Deuda de balance (a revisar):** la herencia cósmica y los ecos primordiales valen poco tarde; un orden de compra que las saltea llega al planeta ~0,91× más rápido y con menos crunches (medido en la revisión de la Task 11), así que la meta "4–6 crunches" depende de la política del simulador (la más barata primero). Además, el primer universo dura ~4 h (≈53 % de la sesión hasta el planeta en el perfil base).
- **Regla del simulador con el planeta a la vista:** si `rockyPlanet` ya está desbloqueado, el jugador simulado no evalúa la regla del pico y sigue en ese universo hasta comprarlo.
- **Guardia de CI** (`src/engine/sim/balance.test.ts`, solo perfil base): Era 2 entre 5 y 25 min; primer crunch disponible entre 0,5 y 3 h; planeta entre 3 y 8 crunches y entre 4 y 14 h; el último universo (desde el último crunch hasta comprar el planeta) dura entre 0 y 2 h, para que un planeta encarecido no se esconda en un universo final larguísimo.

## Store y UI

- `game-store`: acciones `bigCrunch`, `unlockConstant`, `setPendingConstant`, `buyPermanentUpgrade`. El crunch encola `{ kind: 'crunch'; gain }` (toast "Nuevo universo: +N ✦") y llama a `followNewestEra()`. Los avisos pendientes se conservan, salvo los de eras que el crunch volvió a bloquear (se descartan). El toast tiene un texto aparte para TalkBack (`notices.crunchA11y`) que dice "Singularidades" en lugar del glifo ✦.
- Tab **Constantes** (`src/app/(tabs)/constants.tsx` + `src/screens/constants/`), cuarta tab entre Mejoras y Diario:
  - Tarjeta de crunch: ✦ disponibles, botón "Big Crunch +N ✦" (bloqueado con texto "Necesitás tu primera estrella"), modal de confirmación con ganancia y cambios de constantes (activo → próximo).
  - Fila por constante: nombre, nivel activo, stepper −/+ del nivel próximo, efectos ↑ (verde) / ↓ (rojo) con su factor para el nivel elegido; si está bloqueada, candado + botón de desbloqueo con costo.
  - Mejoras permanentes en el estilo de `UpgradeRow`.
  - Badge en la tab mientras `canBigCrunch`.
  - Controles: consultar `expo:expo-ui`; si no hay stepper universal, Pressables como el resto de la app.
- Convenciones de la Fase 2: selectores con strings formateados / booleanos / referencias estables, `useShallow` para arrays, nadie se suscribe a `s.game` entero, floor para saldos y ceil para costos.

## i18n
Claves nuevas en es y en (mismas claves y placeholders, `{{value}}` en vez de `{{count}}`): `tabs.constants`, `constant.<id>.name/description`, `permanent.<id>.name/description`, `constants.*` (textos de la pantalla y efectos), `crunch.*` (tarjeta y modal), `notices.crunch`. Cada tarea agrega sus claves para que el test de cobertura quede verde entre commits.

## Testing
- TDD en todo el engine: eras en secuencia, tipos de condición, contenido de prestige (integridad), fórmulas por constante (−3, 0, +3; `pending` no afecta), permanentes, `bigCrunch` (no disponible antes de la primera estrella; resetea; conserva prestige e hitos; `pending → active`; generadores iniciales; invariantes), acciones inválidas → misma referencia.
- Invariantes aleatorias: se extienden para que una secuencia con crunches no produzca NaN ni negativos.
- Simulador: tests con contenido real (determinista) + guardia de balance.
- Store: el crunch encola un aviso y sigue la era más nueva.
