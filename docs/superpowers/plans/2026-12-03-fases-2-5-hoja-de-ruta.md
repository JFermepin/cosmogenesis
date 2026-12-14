# Fases 2–5 — Hoja de ruta de implementación

> **Para agentes:** este documento **no se ejecuta directamente**. Antes de arrancar cada fase, se expande con `superpowers:writing-plans` a un plan con código completo (mismo formato que `2026-12-03-fase-1-fundaciones.md`), partiendo del código real que dejó la fase anterior. Lo que está acá es vinculante: alcance, archivos, interfaces, tests y criterios de cierre.

**Por qué en dos niveles:** escribir hoy el código exacto de las Fases 2–5 sería adivinar sobre una API que todavía no existe (la Fase 1 puede cambiar firmas) y sobre números de balance que va a fijar el simulador en la Fase 3. Se planifica con detalle lo que es estable y se deja el código para el momento en que se puede escribir sin inventar.

**Base:** API del engine definida en la Fase 1 (`GameState`, `Condition`, `tick`, `formulas.ts`, `updateUnlocks`, contenido en `Record<Id, Def>` con ids `as const`).

---

## Fase 2 — Contenido: 4 eras, Diario cósmico, i18n completo

**Objetivo:** el juego completo del MVP sin prestige: Era Cuántica → Nucleosíntesis y Recombinación → Era Estelar → Primer planeta rocoso, con Diario cósmico y selector de idioma.

### Decisiones de diseño
- **Gating por era:** un generador o mejora solo se desbloquea si su era está desbloqueada **y** su `unlock` se cumple. La era se desbloquea con un hito de la anterior.
- **Costos de un solo recurso** (como en Fase 1). Sin consumo de insumos en la producción: los generadores producen, no transforman. Mantiene el modelo idle simple y balanceable.
- **Planeta rocoso = "proyecto"**: compra única muy cara en elementos pesados que marca el fin del MVP (pantalla de logro). Pensado para ser alcanzable recién tras varios Big Crunches (Fase 3).
- **Hitos (milestones):** condición → se registran una sola vez → desbloquean una entrada del Diario. La Recombinación es un hito especial que dispara el momento visual "el universo se vuelve transparente" (en esta fase, un modal simple; la animación llega en Fase 5).
- **Ajustes:** pantalla modal `src/app/settings.tsx`, abierta desde un ícono en el header (no es tab: el spec fija 4 tabs). El idioma elegido queda en memoria hasta la Fase 4, que lo persiste.

### Contenido inicial (valores a ajustar con el simulador en Fase 3)
| Era | Recursos nuevos | Generadores (cuesta → produce) | Desbloqueo de la era |
|---|---|---|---|
| Nucleosíntesis y Recombinación | hydrogen, helium, atom | `protonCapture` (hadron → hydrogen), `heliumSynthesis` (hydrogen → helium), `recombination` (helium → atom) | hadron ≥ 100 |
| Estelar | gas, star, carbon, oxygen, heavyElement | `gasCloud` (atom → gas), `stellarCollapse` (gas → star), `tripleAlpha` (star → carbon), `oxygenFusion` (carbon → oxygen), `supernova` (star → heavyElement) | atom ≥ 1e3 |
| Primer planeta rocoso | — | proyecto `rockyPlanet` (heavyElement, compra única) | heavyElement ≥ 1 |

Cada era suma 3–5 mejoras (multiplicadores ×2/×3 por generador y alguna global por era).

### Tareas
1. **Gating por era y nuevo tipo de condición** — `content/types.ts`: `Condition` suma `{ type: 'eraUnlocked'; era: EraId }`; `conditions.ts`: `updateUnlocks` exige era desbloqueada para generadores/mejoras. Tests: un generador de la era 2 no se desbloquea aunque se cumpla su condición si la era está bloqueada.
2. **Contenido Era 2** — ids, recursos, generadores, mejoras, traducciones ES/EN. Tests de integridad (los de Fase 1 se aplican solos) + test de desbloqueo de la era.
3. **Contenido Era 3** — ídem.
4. **Era 4 y proyectos** — `content/projects.ts` con `ProjectDef { id, era, cost, unlock }`; `state.projects: ProjectId[]`; `buyProject` en `actions.ts`. Tests: compra única, costo, gating.
5. **Hitos** — `content/milestones.ts` con `MilestoneDef { id, condition, journal: boolean, event?: 'recombination' }`; `state.milestones: MilestoneId[]`; `updateMilestones(state)` dentro de `tick` y de las acciones; `TickResult` suma `reachedMilestones: MilestoneId[]` para que la UI muestre avisos. Tests: se registra una sola vez, en orden, también vía acción.
6. **i18n completo** — todo el contenido nuevo; claves `journal.<milestoneId>.title/body` con datos reales de física revisados (fuente citada en un comentario del PR, no en el JSON); el test de cobertura de Fase 1 se extiende a eras, proyectos e hitos.
7. **Selector de idioma** — `src/app/settings.tsx` + `src/screens/settings/`; `src/i18n/index.ts` exporta `setLanguage(lang)`. Test: `setLanguage` cambia `i18n.language`.
8. **Tab Diario** — `src/app/journal.tsx` + `src/screens/journal/`: lista de entradas desbloqueadas, las bloqueadas como "???".
9. **Progreso de era en la UI** — indicador de era actual en la pantalla Universo, generadores agrupados por era, aviso (toast) al alcanzar un hito o desbloquear una era, modal de Recombinación y pantalla de fin de MVP al completar el planeta.
10. **Cierre** — tests + typecheck, prueba en celular (⚠️ usuario: jugar hasta Era 2 con valores acelerados vía un flag de desarrollo `__DEV__`), `superpowers:requesting-code-review`.

**Pendientes de la revisión de Fase 1** (incorporar en las tareas que correspondan):
- **Compra con saldo "igual" al costo:** `formatNumber` floor tolera `EPSILON`, así que un saldo de 99.99999999 (ruido de coma flotante tras restar costos no enteros) se muestra "100" con el botón de costo 100 deshabilitado. Arreglar en el engine, no en el formato: `canBuyGenerator`/`canBuyUpgrade` aceptan con tolerancia relativa ~1e-9 y la resta se limita a ≥ 0. Test con saldo = costo − 1e-12.
- **Pantalla Mejoras vacía:** `upgrades.empty` ("Todavía no hay…") también aparece cuando ya se compraron todas; usar una clave aparte (p. ej. `upgrades.allBought`) cuando no quedan mejoras sin comprar en las eras desbloqueadas (tarea 9).

**Paralelizable** (CLAUDE.md): las traducciones del Diario (tarea 6) pueden ir en un worktree aparte mientras se hace contenido de eras 3–4, porque no comparten archivos si las claves se acuerdan antes.

**Pendientes de la revisión de Fase 2** (incorporar en la fase indicada):
- **Fase 3:**
  - **Eras en secuencia:** `updateUnlocks` no exige la era anterior; un estado armado a mano con `heavyElement` abre `planet` sin pasar por `stellar`. La UI ya toma la era más nueva por orden. Antes de simular escenarios que arranquen a mitad de partida, exigir en el engine la era previa (ajustando los tests que arman estados salteando eras).
  - **Simulador:** extraer la política codiciosa de `playthrough.test.ts` (`buyEverything`, `step`) a un módulo puro reutilizable; registrar el momento de cada hito con `progressEvents` entre pasos.
  - **Tipos de condición:** cerrar por tipos que `eraUnlocked` solo se use en hitos (hoy lo dice un comentario en `content/types.ts`).
  - **Big Crunch:** resetear `unlocked.eras` rompe la regla "solo se agregan" dentro de una partida; documentarlo como excepción del crunch y llamar a `followNewestEra` al hacerlo.
  - **Balance:** el oxígeno solo se gasta en dos mejoras; el planeta llega en ~2,2 h sin prestigio (objetivo: tras varios crunches).
- **Fase 4:**
  - Al cargar, sanitizar y migrar `unlocked.projects`, `projects`, `milestones` (filtrar ids desconocidos; `isStateValid` no revisa arrays) y no restaurar un `selectedEra` bloqueado; correr `updateProgress` sobre el estado cargado.
  - Persistir los avisos con evento pendientes (si la app se cierra con el modal `mvpComplete` en cola, hoy no se ve nunca) o guardar los hitos ya vistos.
  - Tras el catch-up offline, agrupar o acortar los toasts (hoy 3,5 s cada uno, eras antes que hitos) y evitar dos `<Modal>` seguidos en iOS (un solo Modal montado que cambia de contenido).
  - Persistir el idioma y centralizar `i18n.language.startsWith('es')` (ajustes y `use-format`) en un `currentLanguage()` de `@/i18n`.
- **Fase 5:**
  - Nombre accesible del selector de era (radiogroup) y llevar el chip elegido a la vista; espacio vertical en teléfonos chicos (chips + barra de recursos en dos filas).
  - Indicador visual de que las entradas del Diario se expanden; tokens de tema para el acento de la tarjeta del proyecto; alto del header para el toast medido en vez de 44/56 fijos.
  - Tests de componentes (instalar React Native Testing Library): NoticeHost (cola, pausa en Ajustes, timers) y el fallback de era elegida.

---

## Fase 3 — Prestige: Big Crunch, constantes, simulador de balance

**Objetivo:** Big Crunch disponible desde la primera estrella, Singularidades, 3 constantes con trade-offs, mejoras permanentes, y un simulador que fije los números contra los objetivos del spec.

### Decisiones de diseño
- **Estado de prestige** separado de la partida: `GameState.prestige = { singularities, totalSingularities, crunches, constants: { active, pending }, unlockedConstants, permanentUpgrades }`. `bigCrunch` reconstruye la partida con `createInitialState()` y conserva `prestige`.
- **Ganancia:** `singularityGain = floor(k · starsThisUniverse ^ p)` con `k`, `p` en `content/prestige.ts` (arranque: `k = 1`, `p = 0.5`). Requiere `stats.starsProduced` (Decimal) acumulado en el tick.
- **Constantes:** nivel entero entre `minLevel` y `maxLevel` (arranque −3…+3). Se eligen en `pending` en cualquier momento y pasan a `active` al hacer Big Crunch ("aplican a todo el universo siguiente"). Desbloqueo progresivo con costo en Singularidades (G primero, luego α, luego Λ).
- **Efectos como datos:** `ConstantEffect = { type: 'generatorRate' | 'generatorCost'; generators: GeneratorId[]; perLevel: number } | { type: 'offlineEfficiency'; perLevel: number }`; efecto = `perLevel ^ nivel`.
  - **G:** `stellarCollapse` y `supernova` rate ×1.25^L; `tripleAlpha` y `oxygenFusion` rate ×0.85^L.
  - **α:** `tripleAlpha` y `oxygenFusion` rate ×1.2^L; `recombination` costo ×1.3^L.
  - **Λ:** eficiencia offline ×1.25^L; `gasCloud` y `stellarCollapse` rate ×0.88^L.
- **Mejoras permanentes:** compra única en Singularidades, multiplicadores globales o por era que sobreviven al Big Crunch.
- **Excepción a "todo es Decimal":** los niveles de constantes son enteros chicos (`number`), igual que `playTimeSeconds`.

### Tareas
1. **Estado y contenido de prestige** — `content/constants.ts`, `content/permanent-upgrades.ts`, `content/prestige.ts`; `state.ts` suma `prestige` y `stats.starsProduced`. Tests de integridad.
2. **Fórmulas con constantes y permanentes** — `formulas.ts`: `generatorMultiplier` y `generatorCost` incorporan `constantFactor(state, gen, kind)` y permanentes. Tests por constante (nivel −3, 0, +3) y de que `pending` no afecta hasta el crunch.
3. **Big Crunch** — `src/engine/prestige.ts`: `canBigCrunch`, `singularityGain`, `bigCrunch`. Tests: no disponible antes de la primera estrella; resetea la partida; conserva prestige; suma singularidades; `pending → active`; invariantes.
4. **Acciones de prestige** — `unlockConstant`, `setPendingConstant` (clamp a rango, solo desbloqueadas), `buyPermanentUpgrade`. Tests de inválidos → misma referencia.
5. **Simulador** — `src/engine/sim/simulate.ts` (puro): estrategia codiciosa (tocar N veces/s los primeros minutos, comprar lo más barato que aumente producción, crunchear cuando la ganancia ≥ umbral) y reporte `{ eraReachedAt, firstCrunchAvailableAt, crunches[], planetAt }`. `scripts/balance.ts` corrido con `npx tsx` (como ESM: en Node CommonJS `require('break_eternity.js')` devuelve `{}`; si hace falta, `tsconfig.sim.json` propio con `"types": ["node"]` y `@types/node` explícito) imprime tabla y escribe `docs/balance/report.json`. Tests del simulador con contenido real y semilla fija.
6. **Ajuste de balance** — iterar valores de `content/` hasta: Era 2 en 10–15 min, primer Big Crunch disponible en 1–2 h activas, planeta tras varios crunches. Gráfico de progreso (skill `dataviz`) en `docs/balance/report.html`. Commit con los números finales.
7. **Guardia de balance** — `src/engine/sim/balance.test.ts` con cotas amplias (Era 2 entre 5 y 25 min) para que un cambio de contenido que rompa el ritmo falle en CI.
8. **UI** — tab Constantes (`src/app/constants.tsx` + `src/screens/constants/`): constantes con stepper −/+ mostrando efectos positivos y negativos del nivel elegido, mejoras permanentes, botón Big Crunch con modal de confirmación que muestra la ganancia. Consultar `expo:expo-ui` antes de elegir controles.
9. **i18n** de todo lo anterior + cierre (tests, typecheck, prueba en celular, code review).

**Paralelizable:** simulador (tareas 5–7) ∥ UI de constantes (tarea 8), en worktrees separados, después de las tareas 1–4.

---

## Fase 4 — Persistencia, offline y reporte de errores

**Objetivo:** el progreso sobrevive a cerrar la app, se calcula el progreso offline (tope 8 h) y los errores llegan a Sentry.

Contexto mobile: MMKV y Sentry incluyen código nativo, y **Expo Go no puede cargar módulos nativos que no trae de fábrica**. Desde esta fase se usa un **development build**: una versión propia de "Expo Go" con nuestras librerías nativas, compilada en la nube con EAS Build e instalada en el celular como APK. El flujo de desarrollo sigue igual (`npx expo start`, recarga en caliente); solo hay que recompilar cuando se agrega una librería nativa.

### Decisiones de diseño
- **Persistencia testeable sin nativo:** `src/persistence` depende de una interfaz `KeyValueStorage { getString(key): string | undefined; set(key, value): void }`. MMKV la implementa en producción; los tests usan una implementación en memoria.
- **Formato:** `SaveEnvelope = { saveVersion: number; savedAt: number; state: SerializedState }`, todos los Decimal como string.
- **Slots rotativos** `save_a` / `save_b`: se escribe en el slot más viejo; al cargar se usan los que parsean y validan, el más nuevo gana; si fallan ambos, partida nueva + aviso.
- **Offline:** `simulateOffline(state, seconds)` en el engine: ignora negativos, tope 8 h, multiplica por la eficiencia offline (base 1.0 × efecto de Λ), simula en ≤ 200 pasos y devuelve `{ state, summary: { seconds, gains: Partial<Record<ResourceId, Decimal>> } }`.

### Tareas
1. **Serialización** — `src/persistence/serialize.ts`: `serialize(state)`, `deserialize(json) → GameState | null` con validación estructural y de números (reusa `isStateValid`). **Ojo:** `new Decimal('abc')` devuelve 0 sin error, así que cada string se valida antes (formato numérico o round-trip `D(s).toString()`), no solo con `isValidDecimal`. Tests: round-trip exacto, números gigantes, JSON roto, campos faltantes, NaN, strings basura. **Contenido nuevo vs. guardado viejo:** el engine asume `Record` completos (un id faltante tira TypeError en el hot path), así que al cargar se mergea sobre `createInitialState()` (ids faltantes → `D(0)`) y se filtran ids desconocidos de `upgrades`/`unlocked`; test con un save "viejo" al que le falta un recurso. `isStateValid` solo valida números (no ids ni Records completos) y las acciones no validan su entrada (`tap` sobre NaN da NaN), así que `deserialize` es la única barrera: la validación estructural vive ahí.
2. **Migraciones** — `src/persistence/migrations.ts`: `CURRENT_SAVE_VERSION`, lista de migraciones vN → vN+1, `migrate(envelope)`. Tests con un save v1 de ejemplo fijo (fixture).
3. **Slots** — `src/persistence/save-slots.ts`: `saveGame(storage, state, now)`, `loadGame(storage) → { state, source: 'a' | 'b' | 'new', corrupted: boolean }`. Tests con storage en memoria: alternancia, slot corrupto, ambos corruptos.
4. **Offline** — `src/engine/offline.ts` con TDD: segundos negativos → sin cambios; tope 8 h; resultado ≈ ticks repetidos; eficiencia de Λ; resumen correcto.
5. **⚠️ ACCIÓN DEL USUARIO — development build.** Seguir la skill `expo:expo-dev-client`. Decidir con el usuario el `android.package` definitivo (no se puede cambiar después de publicar). Usuario: crear cuenta en expo.dev, `npm i -g eas-cli`, `eas login`; luego `eas init`, `eas build --profile development --platform android`, instalar el APK en el celular.
6. **Adaptador MMKV + arranque** — `npx expo install react-native-mmkv`; `src/persistence/mmkv-storage.ts`; `src/store/bootstrap.ts`: cargar → migrar → offline → poner en el store; modal "Mientras no estabas…"; aviso de guardado corrupto. Idioma elegido persistido.
7. **Autoguardado** — cada 15 s y al pasar a background (`AppState`); al volver a foreground, aplicar offline por el tiempo ausente (medido con el reloj de pared persistido, `Date.now`) y **reiniciar la marca `last` del game loop** (que usa `performance.now`) para no acreditar dos veces el primer segundo.
8. **⚠️ ACCIÓN DEL USUARIO — Sentry.** Usuario crea cuenta y proyecto (plan gratuito) y pasa el DSN. `npx expo install @sentry/react-native`, config plugin, `reportError` → Sentry, error boundary en el layout. Rebuild del development build.
9. **Cierre** — tests, typecheck, prueba manual (⚠️ usuario: cerrar la app, esperar, reabrir; poner la hora del teléfono hacia atrás; verificar que nada crashea), code review.

### Pendientes de la revisión de Fase 3
- **Saves viejos y prestige (importante, va en la tarea 1):** `isStateValid` exige todas las claves de `CONSTANT_IDS` en `constants.active/pending` y rechaza ids desconocidos en `permanentUpgrades`/`unlockedConstants`; `PERMANENT_UPGRADES[id]` con un id desconocido tira TypeError en cada tick. Si se agrega una constante o se renombra/quita una permanente, un save viejo caería en "partida nueva" y **el jugador perdería su prestige**. `deserialize`, antes de `isStateValid`, debe completar los niveles con `constantLevels()`, filtrar ids desconocidos de `permanentUpgrades`/`unlockedConstants`, y mergear `stats.starsProduced` y `prestige` sobre `createInitialPrestige()`. Test con un save sin `prestige`.
- **Coherencia de prestige en la validación estructural:** `unlockedConstants` respeta el orden G → α → Λ, y las constantes bloqueadas tienen nivel 0 en `active` y `pending`.
- **Λ y el offline:** con `OFFLINE_EFFICIENCY_BASE = 1`, Λ+3 da eficiencia ≈ 1,95 (offline rinde casi el doble que jugar, lo que incentiva cerrar la app). Decidir antes de la tarea 4: bajar la base (p. ej. 0,5 → Λ+3 ≈ 0,98) o acotar el factor a ≤ 1, y volver a correr `npm run balance` con un perfil que simule offline (los ratios de Λ van a cambiar).
- **Tiempo total de juego:** `stats.playTimeSeconds` es solo del universo actual; agregar un acumulado de por vida (p. ej. `stats.lifetimeSeconds`) antes de fijar `saveVersion = 1`, para no necesitar una migración después.
- **Offline y estrellas:** `simulateOffline` debe sumar a `stats.starsProduced` (si reusa `tick`, ya lo hace; test que lo cubra).
- **Cola de avisos:** si se persiste, el aviso `crunch` lleva un `Decimal` y hay que serializarlo.
- **Menores (cuando se vuelva a tocar balance):** exportar un `DEFAULT_DT` en vez de repetir `dt = 5` en `scripts/balance.ts` y `balance.test.ts`; `targets.ts` debe usar `CONSTANT_LEVELS` en vez de `[-3, 3]`; reemplazar los comentarios que citan "Task 11" por una descripción del contenido y re-medir el desvío por `dt`; las descripciones i18n de las permanentes repiten factores del contenido (interpolar `{{value}}` o testear la relación); medir también el "primer crunch real" del perfil base en el reporte (hoy el primer universo dura ~4 h); en la Fase 5, evaluar que el badge de Constantes se encienda solo cuando la ganancia alcanza para la próxima compra.

### Estado al cerrar la Fase 4 (2026-12-06)
Resueltos: todos los pendientes de la revisión de Fase 3 que iban en la tarea 1 (serialización con merge/filtrado de ids, `lifetimeSeconds`, `OFFLINE_EFFICIENCY_BASE = 0,5`, avisos serializables). Implementado: slots rotativos con `save_corrupt`/`save_future`, migraciones, offline (tope 8 h), autosave + background, Sentry con error boundary, builds de desarrollo en EAS (`com.jfgames.cosmogenesis.dev`). Probado en celular: guardado, offline, idioma y envío a Sentry.

### Pendientes para la Fase 6
- Cargar `EXPO_PUBLIC_SENTRY_DSN` y `SENTRY_AUTH_TOKEN` (ya cargados en EAS para production/preview/development; rotar el token, que se pegó en un chat) y confirmar que los source maps suben en un build de producción.
- Mostrar `lifetimeSeconds` cuando haya pantalla de estadísticas.
- Si se sube `CURRENT_SAVE_VERSION`, subir también `runtimeVersion` (si no, un OTA con migración llega a binarios viejos que lo tratan como `save_future`).

### Pendientes menores (Fase 4)
- Fast Refresh en desarrollo reejecuta `startGame` al editar `_layout.tsx` o `persistence.ts` (idea: flag global).
- `'inactive'` en iOS acredita como offline el tiempo del centro de control (revisar al preparar iOS).
- `save_future` con la misma `sequence` pero distinto contenido no se actualiza.
- Instancia MMKV 'emergency' si `recover-on-error` descarta datos (opcional).
- Cosméticos del modal offline: "8 h 0 min", fade al cerrar el último aviso, scroll al fusionar avisos.
- Tests directos de `mergeOfflineSummaries` y de render de `NoticeHost`.
- `useGameLoop`/`usePersistence` corren fuera del `ErrorBoundary` (Sentry igual los captura; la pantalla quedaría en blanco).
- Botón de prueba de Sentry solo en `__DEV__`.
- Guardado bloqueado por slots ilegibles (`unreadableSlots`): hoy el jugador ve un universo vacío sin aviso (mostrar un aviso i18n); tests faltantes (ilegible + rechazado → bloqueado; ilegible + legible → guarda; unitario de `unreadableSlots`); con un slot ilegible y otro legible más viejo, el primer guardado puede pisar hasta un intervalo de autosave (aceptado, comentar en el código).
- `save_corrupt` se escribe una sola vez en la vida de la app (rotar o guardar con timestamp); un slot `future` con `sequence` inválida no se puede pisar nunca.
- Fijar las versiones de `react-native-mmkv` y `react-native-nitro-modules` (un `npm install` sin rebuild del dev build desfasa JS y nativo); `eas.json` perfil `development` sin `EXPO_PUBLIC_APP_ENV`.
- Pruebas manuales 5 (hora atrasada) y 7 (modal de Recombinación tras cerrar) no confirmadas en el celular.

---

## Fase 5 — Pulido visual y sonido

**Objetivo:** que se vea y se sienta como un juego terminado, con la identidad **"Vacío CRT"** (pixel art, CRT, fondo animado por era, golosina alta y chiptune generado).

**Documentos (mandan sobre esta hoja de ruta):**
- Identidad: `docs/superpowers/specs/2026-12-07-identidad-visual-design.md`
- Diseño de la fase: `docs/superpowers/specs/2026-12-07-fase-5-pulido-design.md`
- Plan: `docs/superpowers/plans/2026-12-07-fase-5-pulido.md`

### Tareas
1. Prueba de rendimiento en Android de gama media (bloquea lo visual; ⚠️ build `perf` en EAS).
2. Lógica visual pura (etapas, paletas, actores, calor, celebraciones, destellos).
3. Sonido generado, política y reproductor.
4. Ajustes: efectos, música, háptica, sacudidas.
5. Tema, Jersey 10 e interfaz.
6. Canvas Skia del cosmos.
7. Golosina de toque y compra.
8. Más ímpetu: pausa de impacto, partículas al contador, celebraciones 10/25/50/100.
9. Transiciones de era, hitos y Big Crunch.
10. Pendientes de la Fase 4 y tests de componentes.
11. Ícono y splash en pixel art (⚠️ rebuild).
12. Cierre.

**Fuera de la fase:** mecánicas nuevas y cualquier cambio en el engine.

**Paralelizable:** lógica visual (tarea 2) ∥ sonido (tarea 3), en worktrees separados.

### Estado al cerrar la Fase 5 (2026-12-08)
- **Tareas:** todas hechas, revisadas y probadas en el celular con Expo Go: tema, cosmos, golosina, eras, sonido, háptica, ícono y splash. El detalle está en el plan de la fase, en la sección "Estado".
- **Revisión de cierre:** hecha con Opus sobre `main..fase-5-pulido`, sin issues críticos. Los arreglos están en los commits `2261a86` y siguientes.
- **Rendimiento:** pasa a la nueva **Fase 7 (Rendimiento)**, por decisión del autor. Ahí se hace la medición del Galaxy A55 con el APK `perf` del juego completo.
- **Build de desarrollo:** abandonado. Se prueba con Expo Go (`npm run go`). Nada nuevo puede requerir nativo fuera de Expo Go sin decidirlo con el autor.

### Pendientes para las Fases 6 y 7
- **Rendimiento (Fase 7):**
  - Animaciones trabadas en Expo Go a ×100 con compras rápidas y cambios de era, sin medir todavía.
  - `setEra` del audio crea reproductores de golpe en el Big Crunch y en cada era (posible tirón). Además se llama dos veces en un cambio de era en vivo.
  - El código de `perf` va en el bundle de producción.
  - El perfil `development` de `eas.json` quedó sin uso.
- **Probar en un APK** (`preview` o `perf`), porque en Expo Go no se ve:
  - el guardado con MMKV y el modal offline (en Expo Go se usa `file-storage`);
  - el ícono adaptativo, el splash y el fondo `#0a0824`;
  - que los timers pausados en segundo plano no hagan sonar fanfarrias fuera de contexto al volver.
- **Tests:** el mock global de Reanimated resuelve `withTiming` al instante. Para probar los estados intermedios (proyectil en vuelo, cupos), agregar un `flushAnimations()`.
- **Guardado en Expo Go:** `file-storage.ts` no escribe de forma atómica. Es solo para desarrollo.
- **Avisos:** un hito con evento ya manejado que espera su título se pierde si Android mata la app en esos segundos (el Diario lo conserva). También queda la deuda menor de títulos y accesibilidad anotada en el plan de la Fase 5.

---

### Estado al cerrar la Fase 6 (2026-12-13)
- **Hecho (4 chats):** engine (prólogo, eras comprables, bonos por umbral, arquetipos, calor con recompensa, guardado v2), layout de pantalla única con hoja inferior, visuales del cosmos (prólogo, Big Bang, tres transiciones de era, Big Crunch, capas por mejora), logo "JFG Labs" y tutorial de 6 pasos hasta la primera mejora. Plan del chat 4: `2026-12-13-fase-6-chat4-expandido.md`.
- **Revisión de cierre:** Opus sobre `main..fase-6`, sin hallazgos importantes. Arreglados: tutorial solo en el primer universo y modo contemplar sin contar con otra ruta encima.
- **Ícono:** se queda el agujero negro pixel; el adaptive icon entra en la zona segura.
- **Agregado tras probar en el celular (2026-12-13, chat 4):** intro con logotipo (vaso de laboratorio y marco), revelado del vacío de 12 s en el arranque en frío y después de cada Big Crunch (el "Tocá" 0,35 s después), logo teñido con velo sobre la escena viva al retomar, avisos (resumen offline) después del logo, primera vez de cada animación larga no salteable (`seenAnimations` en los ajustes del dispositivo), arreglos del menú, del tutorial y del título/sonido del enfriamiento. Plan: `2026-12-13-fase-6-intro-revelado.md`.
- **Chat 5 (ajustes finales, 2026-12-14):** menú abajo del todo muestra solo el asa y los íconos (y el selector de era aparece mientras se arrastra); el Diario con el mismo fondo que el resto; **el toque paga el recurso base de todas las eras desbloqueadas** (`max(1, 5 % de su tasa)` por toque, sin elegir era; en pantalla se ve el de la era actual; spec `2026-12-13-toque-en-todas-las-eras-design.md`); **HUD rediseñado**: título de la era actual, tiempo cósmico real y recurso héroe arriba, el resto de los recursos con su tasa en una tira dentro de la hoja (spec `2026-12-14-hud-recursos-heroe-design.md`); **tiempo cósmico real** desde el Big Bang que sube con las compras y salta al inicio exacto de cada era (spec `2026-12-14-tiempo-cosmico-design.md`).
- **Probado y descartado:** reescalar los generadores ×3 (más baratos y débiles) para comprar más seguido; al autor no le gustó y se revirtió (b656b9c y su revert 5345078). El ritmo lento del arranque queda para la Fase 6b.
- **Decisiones de cierre:** la medición de fps en el celular pasa a la Fase 7 (necesita el APK `perf`, ya prevista allí). Los 8 paquetes con parche de SDK (`@expo/ui`, `expo`, `expo-dev-client`, `expo-file-system`, `expo-router`, `expo-status-bar`, `react-native` 0.88.2, `react-native-screens`) se actualizan antes de la Fase 8: son parches nativos que obligan a un dev client nuevo y no conviene mezclarlos con el rebalanceo de la 6b.
- **Cierre:** 129 suites / 2046 tests en verde sin caché, typecheck limpio; merge de `fase-6` a `main`.

### Pendientes para la Fase 7 (Rendimiento) y siguientes
- **Medir en Android medio:** costo del shader en cuántica y en el horno de fusión; el fondo del prólogo se redibuja en cada frame desde el primer toque (opción: volver a `bgFps` sin onda activa).
- **Visual sin reproducir:** "las capas viejas desaparecen de golpe en el pico del destello" no se encontró en el código (el `keep` de actores y capas ya baja a ~0 antes del pico). Si se ve en el celular, anotar transición y elemento.
- **Anillo viejo de `cooling`** junto al frente de onda: bajarlo solo si se ve recargado.
- **Eras oscuras → Estelar y Disco:** su título y sonido salen al empezar la fase del destello; el pico llega 250 ms / 80 ms después (en `cooling` ya se corrigió). Ajustar si se ve desfasado.
- **Director de secuencias** (`director.ts`): si un cue no salteable arranca otra secuencia, el cierre cancela la nueva. Latente hoy; arreglar llamando a `clear()` antes de correr los cues.
- **Rótulo de tiempo** (`time-label.tsx`): un `key` por `showTimeLabels` evita el índice viejo cuando una secuencia reemplaza a otra (cosmético).
- **Balance:** la ráfaga al rojo vivo suma a `starsProduced` y el simulador no la modela.
- **Sin tests del renderer** (depende de Skia): solo se testean las funciones puras.
- **Dependencias:** `npx expo-doctor` marca 8 paquetes con parches de SDK (p. ej. `react-native` 0.88.2); correr `npx expo install --check` antes de publicar.
- **Fase 8 (publicación):** al configurar EAS Update, `runtimeVersion` debe reflejar `CURRENT_SAVE_VERSION` (hoy 2).
- Si el SkSL no compila, el cosmos queda en blanco y no hay respaldo (de la Fase 5): considerar un fallback.

---

## Fases siguientes (hoja de ruta del spec, sección 8, actualizada el 2026-12-08)
- **Fase 6, Ajustes y mecánicas.** Va **antes** de publicar, por decisión del autor. Mejoras y cambios del autor sobre el juego ya construido, diseñados en un chat aparte con Opus (brainstorming → plan). Reabre engine y balance.
  - Candidatas anotadas antes: sinergias ligadas a las 3 constantes, bonificaciones por umbral de generadores y una racha de calor que sí recompense. Sin referencias directas a Balatro.
  - **Diseñada el 2026-12-11:** spec en `docs/superpowers/specs/2026-12-11-fase-6-ajustes-design.md` y plan en `docs/superpowers/plans/2026-12-11-fase-6-ajustes.md`, a ejecutar en 4 chats.
  - En paralelo, el autor adelanta los trámites de Google Play: cuenta, 12 testers y nombre final.
- **Fase 6b, Progresión y contenido (nueva, decidida el 2026-12-14).** Después de la 6 y antes de la 7, por decisión del autor: el juego se siente lento al inicio y es "tocar y tocar" hasta poder comprar. Brainstorming → spec → plan sobre el MVP actual: más contenido y ajustes de mecánicas para que sea más disfrutable y adictivo. Prompt de arranque: `2026-12-14-fase-6b-prompt.md`. Reabre engine y balance (hay que volver a calibrar el simulador).
- **Fase 7, Rendimiento.** Juego completo en el celular, con el APK `perf`.
- **Fase 8, Publicación Android.** Checklist en `2026-12-03-fase-6-publicacion-checklist.md`.
- **Fase 9, Post-MVP.**
