# Fase 6, chat 4: logo, tutorial, pendientes del chat 3 y cierre

> **Para agentes:** usar `superpowers:subagent-driven-development`. Los pasos usan casillas `- [ ]`. Convenciones de CLAUDE.md: `src/engine` puro, todo texto por i18n (`es.json` y `en.json`), prettier solo sobre los archivos tocados, `git add` con rutas explícitas, un commit por tarea. Terminar cada tarea con `npm test` y `npm run typecheck` verdes.

**Meta:** pantalla de logo "JFG Labs" en cada arranque en frío, tutorial hasta la primera mejora, arreglo de los pendientes del chat 3 y cierre de la fase.

**Arquitectura:** lógica pura en módulos con tests (`logo-model`, `tutorial/steps`, `tutorial/progress`); UI fina que la conecta. El progreso del tutorial va en los ajustes del dispositivo (`Settings.tutorialStep`), no en `GameState`: sin migración.

**Decisiones cerradas (2026-12-13):** el ícono actual (agujero negro pixel) se queda; solo se revisa la zona segura del adaptive icon. El logo es solo texto (placeholder). Pendientes: ver tabla de la Tarea 3.

**Ramas y trabajo:** todo en `fase-6`, en secuencia (los frentes comparten `main/index.tsx`, `ui-store.ts`, `settings.tsx`). Sin worktrees.

---

## Task 1: Logo "JFG Labs"

**Files:**
- Create: `src/screens/logo/logo-model.ts`, `src/screens/logo/logo-model.test.ts`, `src/screens/logo/studio-logo.tsx`
- Modify: `src/app/_layout.tsx`, `src/i18n/es.json`, `src/i18n/en.json` (`brand.studio` = "JFG Labs" en ambos; `settings.devLogo` = "Logo del estudio" / "Studio logo"), `src/screens/settings/index.tsx` (botón dev), `src/store/ui-store.ts` (`logoPreview`)

### Modelo puro (TDD)

`logo-model.ts`:

```ts
/** Duración total del logo (ms), con encendido, mantenido y apagado. */
export const LOGO_MS = 1500;
/** Con movimiento reducido: texto fijo y fundido corto. */
export const LOGO_REDUCED_MS = 900;

let shownThisProcess = false;
/** Una vez por proceso: el arranque en frío lo ve; volver de segundo plano no remonta el layout. */
export function shouldShowLogo(): boolean {
  return !shownThisProcess;
}
export function markLogoShown(): void {
  shownThisProcess = true;
}
/** Solo tests. */
export function resetLogoGate(): void {
  shownThisProcess = false;
}

export interface LogoLook {
  /** Línea de barrido horizontal: ancho 0..1 y alto 0..1 (1 = alto del texto). */
  lineWidth: number;
  lineHeight: number;
  /** Opacidad del texto 0..1 (con parpadeo de fósforo). */
  text: number;
  /** Opacidad de todo el conjunto 0..1 (fundido de salida). */
  out: number;
}

/** `u` en 0..1 del tiempo del logo. Curvas: aceleración en la línea, frenada al abrir. */
export function logoLook(u: number): LogoLook {
  'worklet';
  const c = Math.min(1, Math.max(0, u));
  const line = Math.min(1, c / 0.2);
  const open = Math.min(1, Math.max(0, (c - 0.2) / 0.25));
  const lineWidth = line * line;
  const lineHeight = 1 - (1 - open) * (1 - open) * (1 - open);
  // Parpadeo corto al abrirse; después fijo.
  const flicker = c < 0.45 ? 0.75 + 0.25 * Math.sin(c * 140) : 1;
  const text = lineHeight * flicker;
  const out = c < 0.8 ? 1 : 1 - (c - 0.8) / 0.2;
  return { lineWidth, lineHeight, text, out };
}
```

Tests (`logo-model.test.ts`): la puerta devuelve `true` y después de `markLogoShown()` `false`, y `resetLogoGate` la reabre; en `u=0` `lineWidth=0`, `text=0`, `out=1`; en `u=0.2` `lineWidth=1`; en `u=0.6` `lineHeight=1` y `text` entre 0,75 y 1; en `u=1` `out=0`; `u` fuera de rango se acota (`-1` y `2`); `lineWidth` y `out` son monótonas (barrido de 21 puntos).

- [ ] Escribir tests, verlos fallar, implementar, verlos pasar.

### Pantalla `studio-logo.tsx`

- `StudioLogo({ onDone, durationMs? })`: overlay `StyleSheet.absoluteFill`, fondo `colors.background`, centrado. Un `Animated.View` con la línea (alto 2 dp, `scaleX` = `lineWidth`, color `colors.accent`) y el texto `t('brand.studio')` en `fonts.pixel`, `type.heading` grande, con `opacity` = `text` y `transform: [{ scaleY: lineHeight }]`. Todo el conjunto con `opacity = out`.
- Un `useSharedValue(0)` que anima a 1 con `withTiming(1, { duration, easing: Easing.linear }, finished => finished && runOnJS(onDone)())`. `useAnimatedStyle` llama a `logoLook(progress.get())`. Con `useReducedMotion()`: duración `LOGO_REDUCED_MS` y el texto entra ya a opacidad 1 (se usa `u = 0.6` fijo durante el mantenido; solo se anima `out`).
- `Pressable` a pantalla completa: un toque llama a `onDone()` una sola vez (guardar con un `useRef` `done`). `accessibilityLabel={t('sequence.skip')}`.
- `onDone` llama a `markLogoShown()` en el padre.

### Integración en `_layout.tsx`

- `const [logoDone, setLogoDone] = useState(() => !shouldShowLogo());`
- Después de `<NoticeHost />`, dentro del `GestureHandlerRootView`: `{!logoDone && <StudioLogo onDone={() => { markLogoShown(); setLogoDone(true); }} />}`. Va encima de todo. El juego corre debajo (el loop ya está en `GameRuntime`): 1,5 s no afecta al prólogo porque este no avanza sin toques.
- Sin `markLogoShown` al renderizar: solo al terminar, para que un remonte por el error boundary dentro del logo no lo salte mal.

### Vista previa en desarrollo

- `ui-store.ts`: `logoPreview: boolean` (default `false`), `setLogoPreview(v)`; también en `resetUiStore`.
- `settings/index.tsx`: debajo de los botones de `DEV_PREVIEWS`, en `__DEV__`, un botón `settings.devLogo` que hace `setLogoPreview(true)` y `router.back()`.
- `_layout.tsx` (o un pequeño `LogoPreviewHost` en `main/index.tsx`): cuando `logoPreview` es `true` y la ruta es `/`, montar `<StudioLogo onDone={() => setLogoPreview(false)} />`.
- Seguridad: el preview no toca el flag `shownThisProcess`.

### Adaptive icon

- [ ] Abrir `assets/images/android-icon-foreground.png`: el agujero negro debe quedar dentro del círculo del 66 % central (zona segura). Si se corta, escalar el foreground y regenerarlo (script Node con `sharp` si ya está en `node_modules`, o `jimp`; si no, avisar al usuario en vez de instalar). Si ya entra, no tocar nada.

- [ ] `npm test`, `npm run typecheck`. Commit: `feat(ui): studio logo on cold start`.

**Aviso al usuario ⚠️:** probar en Expo Go: cerrar la app del todo y abrirla (logo ~1,5 s, saltable con un toque); minimizar y volver (no debe reaparecer); Ajustes > "Logo del estudio" (vista previa).

---

## Task 2: Tutorial

**Files:**
- Create: `src/tutorial/steps.ts`, `src/tutorial/progress.ts`, `src/tutorial/steps.test.ts`, `src/tutorial/progress.test.ts`, `src/tutorial/tutorial-store.ts`, `src/tutorial/use-tutorial-anchor.ts`, `src/tutorial/tutorial-overlay.tsx`, `src/tutorial/use-tutorial.ts`
- Modify: `src/persistence/settings.ts` (+ test), `src/store/persistence.ts` (+ test), `src/visuals/layout-registry.ts` (`anchorRect`), `src/screens/main/index.tsx`, `src/screens/universe/cosmos-zone.tsx`, `src/components/sheet/section-bar.tsx`, `src/components/hud.tsx` (ancla de la tasa), `src/screens/universe/generator-row.tsx`, `src/screens/upgrades/upgrade-row.tsx`, `src/store/dev-reset.ts`, `src/i18n/es.json`, `src/i18n/en.json`

### 2a. Pasos como datos (TDD)

`steps.ts`:

```ts
import { GENERATORS, UPGRADES, canBuyUpgrade, canBuyGenerator, D, type GameState } from '@/engine';
import type { SheetState } from '@/components/sheet/sheet-model';

export type TutorialAnchor =
  | 'cosmos'
  | 'section:generate'
  | 'section:upgrades'
  | 'buy:fluctuation'
  | 'hud:rate'
  | 'buy:strongerFluctuations';

/** Lo que mira `isComplete`. Todo es dato ya existente: nada del tutorial entra al engine. */
export interface TutorialContext {
  game: GameState;
  sheet: SheetState;
  /** ms desde que empezó el paso actual. */
  elapsedMs: number;
  /** El jugador tocó algo desde que empezó el paso. */
  interacted: boolean;
}

export interface TutorialStepDef {
  id: string;
  /** Clave i18n: `tutorial.<id>`. */
  textKey: string;
  anchor: TutorialAnchor;
  /** La flecha se muestra solo si devuelve true (paso 5: cuando alcanza para la mejora). */
  showArrow?: (ctx: TutorialContext) => boolean;
  isComplete: (ctx: TutorialContext) => boolean;
}

export const TUTORIAL_STEPS: readonly TutorialStepDef[] = [
  {
    id: 'tap',
    textKey: 'tutorial.tap',
    anchor: 'cosmos',
    isComplete: ({ game }) => game.resources.energy.gte(GENERATORS.fluctuation.cost.base),
  },
  {
    id: 'openGenerate',
    textKey: 'tutorial.openGenerate',
    anchor: 'section:generate',
    isComplete: ({ sheet }) => sheet.height !== 'low',
  },
  {
    id: 'buyFluctuation',
    textKey: 'tutorial.buyFluctuation',
    anchor: 'buy:fluctuation',
    isComplete: ({ game }) => game.generators.fluctuation.gte(1),
  },
  {
    id: 'producing',
    textKey: 'tutorial.producing',
    anchor: 'hud:rate',
    isComplete: ({ elapsedMs, interacted }) => elapsedMs >= 3000 || interacted,
  },
  {
    id: 'openUpgrades',
    textKey: 'tutorial.openUpgrades',
    anchor: 'section:upgrades',
    showArrow: ({ game }) => canBuyUpgrade(game, 'strongerFluctuations'),
    isComplete: ({ sheet }) => sheet.section === 'upgrades' && sheet.height !== 'low',
  },
  {
    id: 'buyUpgrade',
    textKey: 'tutorial.buyUpgrade',
    anchor: 'buy:strongerFluctuations',
    isComplete: ({ game }) => game.upgrades.includes('strongerFluctuations'),
  },
];
```

(Quitar imports sin uso: `UPGRADES`, `canBuyGenerator`, `D`. El costo de la primera Fluctuación sale de `GENERATORS.fluctuation.cost.base`, no hardcodeado; verificar que `cost.base` es number y que `Decimal.gte` acepta number.)

Importante, el paso 4 de `producing`: "Pasan 3 s o hay un toque" —`interacted` lo calcula `progress.ts`/el hook comparando `getLastInteractionAt()` con el inicio del paso.

`progress.ts` (puro):

```ts
import { TUTORIAL_STEPS, type TutorialContext } from './steps';

export const TUTORIAL_DONE = TUTORIAL_STEPS.length;

/** Avanza todos los pasos ya cumplidos, de a uno por llamada de ciclo, hasta uno incumplido. */
export function advance(step: number, ctx: TutorialContext): number {
  let current = step;
  while (current < TUTORIAL_DONE && TUTORIAL_STEPS[current].isComplete(ctx)) current += 1;
  return current;
}
```

Cuidado: al avanzar varios pasos de golpe `elapsedMs` e `interacted` valen para el paso viejo; para el paso `producing` un avance en cascada podría saltarlo por `interacted`. Por eso `advance` avanza **un solo paso** por llamada (cambiar el `while` por un `if`): el hook reinicia `startedAt` e `interacted` en cada avance. Implementar con `if` y exponer `advance` así:

```ts
export function advance(step: number, ctx: TutorialContext): number {
  if (step >= TUTORIAL_DONE) return TUTORIAL_DONE;
  return TUTORIAL_STEPS[step].isComplete(ctx) ? step + 1 : step;
}

/** Al cargar: una mejora comprada o algún Big Crunch dan el tutorial por hecho. */
export function shouldAutoComplete(game: GameState): boolean {
  return game.upgrades.length > 0 || game.prestige.crunches > 0;
}

/** El tutorial corre solo con el universo ya detonado y sin secuencia a pantalla completa. */
export function tutorialActive(step: number, bigBangDone: boolean, sequence: unknown): boolean {
  return step < TUTORIAL_DONE && bigBangDone && sequence === null;
}
```

(importar `GameState` de `@/engine`; verificar que `game.prestige.crunches` existe con ese nombre antes de usarlo.)

Tests (uno por paso, con estados armados desde `createInitialState()` y `buyGenerator`/`buyUpgrade` o spreads de recursos con `D`): paso 1 falso con 39 de energía y verdadero con 40; paso 2 falso con hoja `low` y verdadero con `mid`; paso 3 con 0 y 1 fluctuación; paso 4 con `elapsedMs` 2999 sin interacción (falso), 3000 (verdadero), 0 con `interacted` (verdadero); paso 5 falso si la sección es `upgrades` pero la hoja `low`, verdadero con `upgrades`+`mid`, y `showArrow` falso sin energía/5 fluctuaciones y verdadero con ellas; paso 6 con y sin la mejora comprada. `advance` avanza un solo paso aunque los dos siguientes ya estén cumplidos, y devuelve `TUTORIAL_DONE` al terminar. `shouldAutoComplete` con mejora, con crunch y con estado inicial. `tutorialActive` con prólogo, con secuencia y con paso final. Un test de datos: cada `textKey` existe en `es.json` y `en.json`.

- [ ] Escribir tests, verlos fallar, implementar, verlos pasar.

### 2b. Persistencia del progreso

- `Settings` suma `tutorialStep?: number` (entero 0..`TUTORIAL_DONE`; `loadSettings` lo acepta solo si es entero en rango, si no lo omite). `saveSettings` ya serializa todo el objeto.
- Ojo: `startGame` hace `const { language, ...toggles } = loadSettings(storage)` y vuelca `toggles` a `useSettingsStore`. Cambiar a `const { language, tutorialStep, ...toggles }` y cargar `tutorialStep` al `tutorial-store`.
- `persistence.ts`: `persistTutorialStep(step: number)` que llama a `storeSettings({ tutorialStep: step })` (reusar la función existente).
- `settings.test.ts`: round-trip con `tutorialStep: 3`; valor inválido (`-1`, `99`, `'x'`, `1.5`) se descarta. `persistence.test.ts`: `startGame` carga el paso guardado.
- `settings.ts` no debe importar de `@/tutorial` (capa persistence): validar el rango con una constante propia `MAX_TUTORIAL_STEP = 6` exportada desde `settings.ts`, y un test en `steps.test.ts` que verifique `TUTORIAL_STEPS.length === MAX_TUTORIAL_STEP`.

### 2c. Store y hook

`tutorial-store.ts` (Zustand): `{ step: number; startedAt: number; setStep(step, now) }`. `use-tutorial.ts` (llamado desde `MainScreen`):
- Cada 250 ms (intervalo, como el modo contemplar) lee `useGameStore`, `useUiStore` y el store del tutorial; si `shouldAutoComplete(game)` y `step < DONE` salta a `DONE`; si `tutorialActive(...)`, calcula `ctx` con `elapsedMs = now - startedAt` e `interacted = getLastInteractionAt() > startedAt`, y si `advance` da otro paso, `setStep` + `persistTutorialStep`.
- Al terminar el último paso, mostrar el mensaje "¡Listo!" (`tutorial.done`) 2 s y limpiar.
- Mientras `tutorialActive`, `setContemplateBlocked(true)`; al terminar o saltar, `false` (limpiar también en el cleanup del efecto).
- `skip()`: `setStep(DONE)` + `persistTutorialStep(DONE)`.

### 2d. Anclas

- `layout-registry.ts`: `export function anchorRect(key: string): Rect | null` (rect de ventana, tal cual lo guardó `setAnchor`). Test en `layout-registry.test.ts`.
- `use-tutorial-anchor.ts`: `useTutorialAnchor(anchor: TutorialAnchor)` devuelve `{ ref, onLayout }`: al montar o al cambiar el layout hace `ref.current?.measureInWindow(...)` y `setAnchor('tutorial:' + anchor, rect, owner)`; en el cleanup `clearAnchor`. Como la hoja se mueve, remedir cuando cambie `useUiStore(s => s.sheet)` (con un `requestAnimationFrame` o `setTimeout` de 350 ms tras el cambio, que es lo que dura la animación de la hoja; leer `bottom-sheet.tsx` para el valor exacto).
- Aplicar a: `CosmosZone` (`cosmos`), cada botón de sección en `section-bar.tsx` (`section:generate`, `section:upgrades`), la fila de la tasa de producción del HUD (`hud:rate`; si el HUD no tiene una tasa visible, anclar al contador de energía), el `View` del botón de compra en `generator-row.tsx` solo para `id === 'fluctuation'` y en `upgrade-row.tsx` solo para `strongerFluctuations`. Esos `View` ya tienen `ref` y `collapsable={false}` en `generator-row.tsx`: reusar el mismo ref con una función que combine refs, o medir desde el mismo `buttonRef`.

### 2e. Overlay

`tutorial-overlay.tsx`: se monta en `MainScreen` entre la hoja y el `FxLayer`, solo con `tutorialActive`. `pointerEvents="box-none"`: el resto del juego sigue usable.
- Burbuja: `View` con fondo `colors.surfaceSolid`, borde `colors.accent`, texto `type.body` con `t(step.textKey)`, ancho máx 260 dp. Se ubica sobre el ancla (o debajo si no hay lugar arriba), acotada a los márgenes de la pantalla.
- Flecha pixel: un triángulo hecho con `PixelIcon` si existe un glifo de flecha; si no, `Text` con "▼" en `fonts.pixel`. Late con `withRepeat(withSequence(withTiming(1.15), withTiming(1)))`; con `useReducedMotion()` queda quieta. Se muestra solo si `showArrow?.(ctx) ?? true` y existe el ancla.
- Botón "Saltar" (`tutorial.skip`), siempre visible, esquina inferior de la burbuja, llama a `skip()`. `accessibilityLabel` en todo.
- Si el ancla no existe todavía (hoja cerrada): burbuja arriba del cosmos, sin flecha.
- Aparece con fundido de 250 ms (no de golpe); cada cambio de paso hace fundido cruzado.
- i18n `tutorial.tap|openGenerate|buyFluctuation|producing|openUpgrades|buyUpgrade|done|skip` en ES (textos del spec §10) y EN.

### 2f. Dev

- `dev-reset.ts`: `resetProgress` también reinicia el tutorial (`step: 0`, y `persistTutorialStep(0)`).
- `settings/index.tsx` en `__DEV__`: botón "Reiniciar tutorial" (`settings.devTutorial`) que lo reinicia sin tocar la partida; es el "Ver animación" de esta pieza.

- [ ] `npm test`, `npm run typecheck`. Revisión de calidad con `sonnet`. Commit: `feat(ui): first-run tutorial up to the first upgrade`.

**Aviso al usuario ⚠️:** probar en Expo Go con "Reiniciar progreso" (prólogo → Big Bang → tutorial), seguir los 6 pasos, probar "Saltar" y que al reabrir la app no reaparece; con una partida vieja no debe aparecer.

---

## Task 3: Pendientes del chat 3

Orden de trabajo, un commit por ítem (`fix(visuals): ...` o `fix(audio): ...`). Cada uno empieza localizando el código con `Grep` y, si es un bug, con `superpowers:systematic-debugging`. Revisión `opus` de todo el bloque al final.

| # | Pendiente | Decisión | Pista |
|---|---|---|---|
| 3.1 | Capas viejas desaparecen de golpe en el pico del destello al cambiar de era | **Arreglar**: las capas de la era vieja se atenúan durante el destello (alpha como función del progreso de la secuencia) en vez de cortarse en el pico | `src/visuals/cosmos/layers`, `renderer.ts`, secuencias en `cosmos/sequences` |
| 3.2 | `stopEffects` corta todos los efectos | **Arreglar**: parar solo el sonido del crunch (`stopEffect('crunch')` o equivalente) | `src/audio/expo-audio-player.ts:138`, `feedback.ts:141,159`, `app-live-deps.ts` |
| 3.3 | `fusion-hit`, `big-bang`, `prologue-tap` sin precarga | **Arreglar**: sumarlos a `frequentSounds` | `src/audio/sound-policy.ts:144` (+ test de `frequentSounds`) |
| 3.4 | Tocar el prólogo durante el fundido del vacío tras el Big Crunch: el atenuado sigue | **Arreglar**: el primer toque corta el atenuado y deja el prólogo a plena luz | `src/screens/prologue/use-crunch-fall.ts` |
| 3.5 | Salto del núcleo cuántico en el primer Big Bang (la zona se mide tarde) | **Arreglar**: no dibujar el núcleo hasta que la zona del cosmos esté medida, o interpolar a la posición final | `main/index.tsx` (efecto `setCosmosZone`), `cosmos/layout.ts`, `renderer.ts` |
| 3.6 | Temblor al comprar una mejora (`kick(r, input, 0.2)`, `renderer.ts:866`) | **Arreglar**: sin kick al lanzar la capa de una compra | `renderer.ts:866` |
| 3.7 | Anillo viejo de cooling junto al frente de onda | **Descartar salvo que el usuario lo vea recargado** al probar | — |
| 3.8 | Costo del shader en Android medio (cuántica, horno de fusión) | **Medir** con la pantalla `perf`; aliviar solo si baja de 30 fps | `src/app/perf.tsx`, `perf-budget.ts` ⚠️ requiere celular |
| 3.9 | Tests del renderer | **Descartar**: depende de Skia; las funciones puras ya están cubiertas | — |

Reglas: TDD donde haya función pura (3.2, 3.3, 3.4, 3.5 si se extrae el cálculo). Si el shader cambia, bucles de cota constante, sin mezclar int/float y tests de `UNIFORM_ORDER`/`COUNT`; avisar "si el cosmos queda en blanco, decime". Todo debe seguir cumpliendo "nada desaparece de golpe" y fundirse con el fondo (memoria `animations-blend-with-background`). Si 3.1 agrega algo visible, sumar su vista previa (ya existe el botón de cada transición de era: alcanza).

**Aviso al usuario ⚠️:** probar en el celular el cambio de era (capas que se atenúan, sin temblor al comprar mejoras), el primer Big Bang (núcleo sin salto), el Big Crunch y el prólogo; y, si hace falta, la medición de fps.

---

## Task 4: Cierre de la fase

Sesión en **Opus** para la revisión.

- [ ] Revisión de i18n: mismas claves en `es.json` y `en.json`, sin duplicados, ningún texto visible hardcodeado (`Grep` de literales en `src/screens`, `src/components`, `src/tutorial`).
- [ ] `npm test`, `npm run typecheck`, `npx jest --no-cache`, `npx expo-doctor`. Arreglar lo que salga.
- [ ] Prueba completa en Expo Go con el autor ⚠️: partida nueva (logo → prólogo → tutorial → eras → crunch → prólogo corto) y una partida v1 migrada.
- [ ] `superpowers:requesting-code-review` con subagente `opus` sobre `main..fase-6`. Arreglar lo importante.
- [ ] Anotar en los pendientes de la Fase 8 (publicación): al configurar EAS Update, `runtimeVersion` debe reflejar `CURRENT_SAVE_VERSION` (hoy 2).
- [ ] Actualizar `docs/superpowers/plans/2026-12-03-fases-2-5-hoja-de-ruta.md` con "Estado al cerrar la Fase 6" y los pendientes de la Fase 7.
- [ ] Build: no hace falta para cerrar si `expo-doctor` pasa (el usuario prueba en Expo Go). Si se agregó una dependencia nativa, avisar que requiere build de desarrollo.
- [ ] `superpowers:finishing-a-development-branch`: merge de `fase-6` en `main`.

## Subagentes y modelos

- Task 1 y 2: implementador `sonnet`; cumplimiento `haiku` solo para el código completo del modelo (1) y `sonnet` para la UI; calidad del tutorial `sonnet`.
- Task 3: yo en la sesión principal; revisión de calidad `opus` (ciclo de vida de audio y renderer).
- Task 4: code review de fase `opus`.
- Prompts de implementador: incluir las lecciones de `subagent-lessons-cosmogenesis` (git add explícito, prettier solo en archivos tocados, `es.json`/`en.json` con `git checkout` si prettier solo cambia fines de línea, verificar con `git status`/`git log`, reportar desvíos del plan).
