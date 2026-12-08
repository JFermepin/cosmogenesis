# Fase 5 — Pulido visual y sonido: plan de implementación

> **Para agentes:** usar superpowers:subagent-driven-development. Este plan fija alcance, archivos, interfaces, tests y criterios; **no trae el código completo** (salvo constantes y contratos), porque la tarea 1 puede cambiar cómo se dibuja el cosmos. Después de la tarea 1, ampliar las tareas 5–10 con superpowers:writing-plans si hace falta. Como hay decisiones abiertas, la revisión de cumplimiento va con `sonnet`.

**Specs:** [`identidad`](../specs/2026-12-07-identidad-visual-design.md) y [`Fase 5`](../specs/2026-12-07-fase-5-pulido-design.md). Prototipo: [`vacio-crt-v2.html`](../specs/prototipos/2026-12-07-vacio-crt-v2.html) (muestra la sensación, no la implementación).

## Convenciones
Las del plan de la Fase 4 (sección "Convenciones para todas las tareas"), más:
- Rama `fase-5-pulido`.
- `src/engine` no se toca en toda la fase. El revisor lo comprueba con `git diff main --stat -- src/engine` (vacío).
- Lógica en `.ts` puro con TDD; los `.tsx` de Skia solo dibujan.
- APIs de Skia, expo-audio y Reanimated: consultar la documentación de la versión instalada y las skills `expo:expo-animation` y `expo:expo-examples`; no suponerlas de memoria.

## Estado al 2026-12-08 (fase cerrada)
| Tarea | Estado |
|---|---|
| 1. Rendimiento | Código hecho y revisado. S24 Ultra aprueba (control). `perf-budget.ts` existe con la configuración provisoria. **La medición del Galaxy A55 pasa a la Fase 7 (Rendimiento)** ([procedimiento y tabla](../../perf/2026-12-fase-5.md)) |
| 2, 3, 4, 10, 11 | Hechas, revisadas e integradas en `fase-5-pulido`. El ícono es el agujero negro (opción C) |
| 5 a 9 | Hechas, revisadas y probadas en el celular con Expo Go (2026-12-08). Plan: [`2026-12-08-fase-5-tareas-5-a-9.md`](2026-12-08-fase-5-tareas-5-a-9.md). Ver "Resultado de las tareas 5 a 9" |
| 12. Cierre | Hecha (2026-12-08). Revisión de cierre con Opus sin críticos; arreglos en `2261a86` y `761369d`; 1282 tests en verde. Las mediciones de rendimiento pasan a la Fase 7 |

### Resultado de las tareas 5 a 9 (2026-12-08)
- **Commits:**
  - 5a: `8ee0368`, `88b17b5`.
  - 5b: `8b0844f`, `3d87976`, `e6fefc0`.
  - 6a: `ee7fb6d`, `eb251c5`.
  - 6b: `e042246`, `d70d304`.
  - 7: `88196c6`, `5489ba3`, `2ee12e3`.
  - 8: `72c0751`, `6f0f9c0`, `aa6e10f`.
  - 9: `401bdfe`, `82f92f6`, `b50a63c`.
  - Los commits `fix`/`test` posteriores a cada `feat` salen de las revisiones.
- **Verificación:** 80 suites y 1275 tests en verde, typecheck limpio, `git diff main --stat -- src/engine` vacío.
- **Pruebas en el celular (Expo Go):** todas aprobadas por el autor.
  - 5a: Jersey 10 muestra todos los glifos (á é í ó ú ñ ¿ ¡ α Λ ✦ · × → … y exponentes); ninguno cae en la fuente del sistema.
  - 5b: el cuerpo del Diario queda en **Jersey 10** (`type.body`, color `textMuted`, interlineado 24), como las tarjetas de recursos. Pixelify Sans se descartó y se desinstaló.
  - 6b y 9: recorridos completos sin fallas.
- **Rendimiento:** en Expo Go, con la velocidad ×100, algunas animaciones se traban al comprar muy rápido o en un cambio de era. Expo Go corre en modo desarrollo y no sirve para juzgarlo.
  - **Decisión del autor:** no se optimiza ahora. La revisión de rendimiento tiene su propia fase, la 7 (Rendimiento), después de la 6 (Ajustes y mecánicas), porque los ajustes van a cambiar el juego. Se hace con el APK `perf` del juego completo y el A55. Ver la hoja de ruta del spec, sección 8.
- **Desvíos de los planes que siguen vigentes:**
  - `PixelButton.secondary`: es una acción siempre válida con estilo apagado y no se anuncia deshabilitada.
  - Mock global mínimo de Reanimated en `jest.setup.ts`. El mock oficial no funciona en este entorno; se amplía con lo justo.
  - Toque: se calcula con la zona registrada más `locationX/Y`. Las mediciones pasan por `measureInWindowOnce` (`src/visuals/fx/measure.ts`), que responde una vez o da `null`.
  - Las anclas de `layout-registry` tienen dueño.
  - Avisos: el modal de fin del MVP (`firstWorld`) se encola aunque se anime. Los títulos en vivo van escalonados, con la era primero. Si un título diferido no puede verse, su aviso se re-encola. No se anima nada bajo un modal.
- **Deuda anotada (no bloquea):**
  - `useReducedMotion` de Reanimated se lee al arrancar: cambiar "Quitar animaciones" con la app abierta no se refleja.
  - Con reducir movimiento, el toque no tiene feedback visual y la barra de recursos mantiene el escalado.
  - Atenuado del fondo en otras pestañas: estrellas, núcleo y planeta quedan a brillo pleno.
  - Botones sin saldo con `accessibilityState.disabled`, por decisión del plan. Verificar con TalkBack que se puedan activar.
  - `loop.set(null)` va dentro del `try` del dispose del canvas: moverlo a `finally`.
  - Hay dos casos de títulos que se pueden perder o superponer:
    - un título en espera se descarta a los 3 s justos;
    - títulos de ticks distintos no se escalonan.
  - `setEra` del audio se llama dos veces en un cambio de era en vivo (`preload` doble).

- **Decisión del autor (2026-12-08): las tareas 5 a 9 no esperan la medición del A55.** Usan una configuración **provisoria** en `src/visuals/perf-budget.ts`: TextureView, píxel de 4 dp, fondo a 60 fps y 300 partículas. Es la que aprobó el S24 Ultra (gama alta; los números no se anotaron). Todo lo visual lee de ese archivo y de ningún otro lado. El A55 se mide después; si no aprueba, se cambia solo `perf-budget.ts`, siguiendo el orden de la tarea 1, y se vuelve a medir. La tarea 12 no cierra la fase sin esa medición.
- **Pruebas manuales de la tarea 10: hechas (2026-12-08, Expo Go).** El autor las aprobó: modal offline, música y sonido, y las pruebas 5 (hora atrasada) y 7 (el modal de Recombinación vuelve tras cerrar la app) de la Fase 4. Desde la tarea 9, la prueba 7 se hace en otra pestaña, porque en Universo la recombinación se anima sin modal. La háptica también.
- **Build de desarrollo: abandonado (2026-12-08).** Con Skia, el plan gratuito de EAS se quedó sin memoria una y otra vez, y el autor decidió dejar de intentarlo. **En el celular se prueba con Expo Go:** `npm run go` (`expo start --go`, commit `f24b5c8`). Expo Go no trae MMKV: ahí el guardado usa `src/persistence/file-storage.ts`, y nuestros builds siguen con MMKV.
  - **Regla para todo lo que se agregue:** tiene que funcionar en Expo Go. Solo JS puro o librerías que Expo Go ya trae, en la versión que fija `npx expo install`. Skia, Reanimated, Worklets, Gesture Handler, expo-audio, expo-haptics, expo-font y expo-splash-screen están incluidas; `@expo-google-fonts/*` es JS. Nada de librerías nativas nuevas, config plugins que cambien el nativo ni `eas build --profile development`. Antes de agregar una dependencia, confirmar que Expo Go la incluye; si no, frenar y decidirlo con el autor.
  - **Rendimiento:** Expo Go corre en modo desarrollo y no sirve para medir fps ni temperatura. Las mediciones (A55 y tarea 12) se hacen con el APK del perfil `perf`, que sí compila en EAS (build `74b3317a`; para medir el juego completo hay que generar uno nuevo).
  - El último paso de la tarea 11 (otro build de desarrollo) queda sin efecto. El ícono y el splash propios no se ven en Expo Go; se ven en el APK `perf` o de `preview`.
- **El autor quiere conversar mecánicas nuevas.** La identidad las dejó fuera de esta fase; si las reabre, va en un chat de diseño aparte.

## Notas de ejecución (tareas 2 y 3, hechas)
Decisiones y pendientes que las tareas siguientes tienen que respetar:
- **`intensity`:** unidades de la era actual / 100; vale 1 en la era planeta. Vuelve a empezar en cada era.
- **Tareas 6 y 9, hitos tras un Big Crunch:** los hitos se conservan y no se vuelven a emitir. La recombinación y la formación del planeta se disparan por el cambio de `stage` o `planetFormed` de `cosmosStage`, no por el evento del hito.
- **Tarea 6:** usar `actor.id` como key (la posición en el array cambia). `cosmosStage`, `actorsFor` y `specialsFor` devuelven objetos nuevos: suscribirse con campos primitivos y memoizar. `allowFlash` no es worklet: llamarlo desde JS.
- **Tarea 7, cablear el audio** (`import { feedback } from '@/audio'`; hoy nadie lo importa): `setSettings`, `setEra` y `startMusic` al arrancar; `pause`/`resume` con AppState; `setEra('quantum')` tras el Big Crunch.
- **Tarea 10, escuchar en el celular:** volumen (los WAV compensan 0,6/0,25 para sonar como el prototipo; se ajusta en `scripts/sound-synth.ts` y `npm run sounds`), corte del loop y tirón al cambiar de era (crear reproductores bloquea el hilo JS).

---

### Task 1: Prueba de rendimiento en Android de gama media ⚠️

**Bloquea todo lo visual.** Nada de las tareas 5–10 empieza sin su resultado.

**Archivos:** `src/visuals/perf/perf-scene.tsx`, `src/app/perf.tsx`, `docs/perf/2026-12-fase-5.md`, `package.json`, `eas.json`.

- [ ] Instalar de una vez las dependencias nativas de la fase: `npx expo install @shopify/react-native-skia expo-audio expo-haptics`.
- [ ] Pantalla de prueba, visible en Ajustes solo con `EXPO_PUBLIC_PERF=1`:
  - Shader SkSL de la escena de plasma (la más cara) con tramado Bayer 4×4 y la paleta cuántica.
  - **Render real a 1/4 de resolución** (píxel de 4 dp): superficie chica escalada sin suavizar. Redondear coordenadas en un shader a pantalla completa da el aspecto pero no ahorra GPU, y entonces el paso a 1/6 no serviría.
  - Capa CRT estática encima.
  - 300 partículas vivas, repuestas continuamente.
  - Encima, tres tarjetas bamboleando, para medir la interfaz real.
  - Controles: píxel 4/6 dp, fondo 60/30 fps, partículas 300/200/120.
- [ ] Perfil `perf` en `eas.json` (como `preview`, APK interno, con `EXPO_PUBLIC_PERF=1`). Medir en un dev build no sirve: el modo desarrollo distorsiona los fps.
- [ ] ⚠️ **Usuario:** `eas build --profile perf --platform android`, instalar, y decir qué modelo de celular es. Si es de gama alta, conseguir además uno de gama media.
- [ ] ⚠️ **Usuario:** con el brillo al 50 %, sin cargar y sin otras apps, dejar la prueba 10 minutos tocando de a ratos. Con depuración USB: `adb shell dumpsys gfxinfo <paquete> reset` al empezar, `adb shell dumpsys gfxinfo <paquete>` al final, y `adb shell dumpsys battery` antes y después.
- [ ] Anotar en `docs/perf/2026-12-fase-5.md`: modelo, configuración, frames lentos, percentiles y temperatura.

**Criterio:**
- 60 fps sostenidos: percentil 95 de frame ≤ 16,7 ms y menos del 5 % de frames lentos.
- Temperatura de batería ≤ 40 °C a los 10 minutos y sin que el celular moleste en la mano.

**Si no se cumple, en este orden, volviendo a medir después de cada paso:**
1. Fondo a 1/6 de resolución.
2. Fondo animado a 30 fps.
3. Tope de partículas: 200, luego 120.

Si con los tres pasos no alcanza, frenar y decidir con el usuario. La configuración que pase queda como constantes en `src/visuals/perf-budget.ts`.

- [ ] ⚠️ **Usuario:** `eas build --profile development --platform android` e instalar. El dev build viejo no trae Skia, audio ni háptica; sin este, las tareas siguientes no arrancan en el celular.
- [ ] Commit: `chore(perf): add the Skia performance spike and record results`.

---

### Task 2: Lógica visual pura (TDD)
**Archivos:** `src/visuals/{cosmos-stage,palettes,actors,heat,celebrations,flash-limiter}.ts` y sus tests.

**Contratos:**
- `cosmosStage(state): { era: EraId; stage: 'plasma' | 'transparent' | 'nebula' | 'stellar' | 'planet'; intensity: number; planetFormed: boolean }`. Tabla de etapas en el spec; intensidad 0..1 en pasos de 0,05.
- `PALETTES: Record<EraId, 8 colores>` y velocidad 1,25 / 0,7 / 0,35 / 0,22.
- `actorsFor(era, owned, specials)`: determinista, tope 70.
- `heatOnTap(heat, msSinceLastTap)`: +0,09 si pasaron < 500 ms, si no +0,04, tope 1. `heatDecay(heat, msSinceLastTap, dt)`: −0,35/s tras 600 ms sin tocar, si no −0,05/s. "¡Al rojo vivo!" al llegar a 1; se rearma bajo 0,5.
- `crossedThreshold(prevOwned, nextOwned): 10 | 25 | 50 | 100 | null`.
- `allowFlash(history, now, kind)`: opacidad máx. 0,6 (Big Bang 0,9 y > 0,5 s), nunca más de 3 por segundo.

**Tests:** cada era e hito da su etapa; intensidad monótona; mismos datos → mismos actores; bordes de cada umbral; el cuarto destello en un segundo se rechaza.

### Task 3: Sonido generado, política y reproductor (TDD)
**Archivos:** `scripts/generate-sounds.ts`, `assets/sounds/*`, `src/audio/{sound-policy,audio-player,expo-audio-player,feedback}.ts` y tests.
- El script sintetiza en Node (cuadrada, triangular, ruido con filtro) las definiciones `SE`, `SND` y `MUS` del prototipo y escribe WAV. Salida determinista (ruido con semilla).
- Sonidos por era: toque (el tono sube con el calor), compra, impacto, compra fallida, al rojo vivo, nueva era, hito (supernova con grave), Big Crunch, celebración de umbral y un loop de música.
- `sound-policy`: qué suena según evento, era y ajustes; límite de repetición para el toque.
- `feedback.tap() / buy() / …`: sonido + háptica según ajustes. Los tests usan un reproductor falso.
- Efectos 0,6, música 0,25, `mixWithOthers`; la música se pausa en background.
- Probar que el loop no tenga corte audible (⚠️ usuario, en la tarea 10).

**Paralelizable con la tarea 2** (worktrees separados).

### Task 4: Ajustes nuevos
**Archivos:** `src/persistence/settings.ts` (+ test), `src/screens/settings/index.tsx`, `es.json`, `en.json`.
- `Settings` suma `sfx`, `music`, `haptics`, `shake`; faltante o de otro tipo → defecto (`true, false, true, true`). Guardar el idioma no debe borrar los otros campos.
- Botón de prueba de Sentry solo en `__DEV__`.

> **Tareas 5 a 9:** lo que sigue es el resumen original. Para ejecutarlas manda el plan ampliado, [`2026-12-08-fase-5-tareas-5-a-9.md`](2026-12-08-fase-5-tareas-5-a-9.md).

### Task 5: Tema, tipografía e interfaz
**Archivos:** `src/theme.ts`, componentes y pantallas existentes, `src/app/(tabs)/_layout.tsx`, i18n.
- Tokens de la sección "Interfaz" de la identidad; tarjetas con borde, sombra dura y bamboleo; botón magenta con brillo que barre.
- Jersey 10 (`@expo-google-fonts/jersey-10`). Verificar en el celular á é í ó ú ñ ¿ ¡ y los símbolos que usa el juego (α, Λ, ✦, exponentes); definir reemplazo para los que falten.
- Íconos de tabs en pixel art; badge de Constantes solo cuando la ganancia alcanza para la próxima compra.
- Pendientes: selector de era como radiogroup accesible que lleva el chip a la vista; teléfonos chicos; indicador de expansión en el Diario; tokens de la tarjeta del proyecto; claves i18n tipadas (`src/i18n/i18next.d.ts`).
- Diario: comparar las dos fuentes de cuerpo en el celular (⚠️ usuario elige).

### Task 6: Canvas del cosmos
**Archivos:** `src/visuals/{cosmos-canvas,crt-overlay}.tsx`, `src/visuals/visual-events.ts` (+ test), `(tabs)/_layout.tsx`, `src/screens/universe/index.tsx`, `tap-button.tsx`.
- Un canvas en el layout de tabs, con la configuración de `perf-budget.ts`. Tabs con fondo transparente.
- Las cuatro escenas, actores, partículas y objeto central.
- Zona de toque de ~196 px con `Gesture.Tap()`: según el spec, llama a `tap` solo con la Era cuántica elegida. Conserva nombre y rol accesibles de botón.
- Atenuado fuera de Universo; pausado en background; con reducir movimiento, ~15 % de velocidad y sin partículas.
- El canvas no se suscribe a `s.game`.

### Task 7: Golosina de toque y compra
**Archivos:** `src/visuals/fx-layer.tsx`, `tap` y `buy` en la UI (`generator-row.tsx`, `upgrade-row.tsx`, `project-row.tsx`), `resource-bar.tsx`.
- Tabla "Golosina" de la identidad: onda, latido, "+N", contador que salta, sacudida; aplastado de tarjeta, destello del botón, salto de "x19", proyectil, actor nuevo; temblor en compra fallida.
- Racha de calor (solo visual) y "¡Al rojo vivo!".
- Tope de proyectiles y de textos simultáneos para que comprar muy rápido no acumule vistas.

### Task 8: "Más ímpetu": compras que hacen más cosas
**Archivos:** `fx-layer.tsx`, `cosmos-canvas.tsx`, `generator-row.tsx`, `resource-bar.tsx`, i18n.
- Pausa de impacto de 40 ms (solo el reloj visual).
- Resortes con más sobrepaso.
- Partículas del impacto al contador del recurso producido.
- "-costo" saliendo del contador del recurso gastado.
- Celebraciones a 10/25/50/100: título, onda mayor, actor especial permanente y sonido; escalan con el umbral.
- **Sin tocar el engine.** Con reducir movimiento: lo que indica el spec.
- Test: cargar una partida con 100 unidades no celebra; comprar la décima sí, una sola vez.

### Task 9: Eras, hitos y Big Crunch
**Archivos:** `cosmos-canvas.tsx`, `fx-layer.tsx`, `notice-host.tsx`, `src/store/notices.ts` (+ tests), `src/screens/constants/crunch-confirm.tsx`.
- Cambio de era: disolución tramada (~0,9 s), título que rebota y sacudida.
- Animaciones propias de `firstHadron`, `lastScattering` (~3 s, reemplaza el modal), `stardust` y `firstWorld`. `stardust` antes de la disolución a planeta.
- Big Crunch: caída al centro (~1,4 s) y "¡Big Bang!".
- Eventos ocurridos offline o fuera de Universo: sin animación atrasada; se ve el estado final y el aviso de siempre.
- Pendientes: alto del header medido para el toast.

### Task 10: Pendientes de la Fase 4 y tests de componentes
**Archivos:** `src/app/_layout.tsx`, `notice-host.tsx`, `src/store/persistence.ts`, tests, i18n, `package.json`, `eas.json`.
- Aviso i18n cuando el guardado queda bloqueado (`unreadableSlots`), con los tres tests que faltan.
- `<GameRuntime/>` con `useGameLoop` y `usePersistence` dentro del `ErrorBoundary`.
- Modal offline: "8 h", fade al cerrar el último, scroll al fusionar. Tests de `mergeOfflineSummaries`.
- React Native Testing Library: `NoticeHost` (cola, pausa en Ajustes, timers) y fallback de era elegida.
- Fijar versiones exactas de `react-native-mmkv` y `react-native-nitro-modules`; `EXPO_PUBLIC_APP_ENV` en el perfil `development`.
- ⚠️ **Usuario:** prueba en celular de sonido (loop sin corte, convive con su música), háptica y las pruebas manuales 5 y 7 de la Fase 4.

### Task 11: Ícono y splash en pixel art ⚠️
**Archivos:** `scripts/generate-icons.ts`, `assets/images/*`, `app.json`.
- ⚠️ **Usuario aprueba los PNG** antes del build.
- Ícono adaptativo (foreground, background, monochrome), splash, `backgroundColor` oscuro (`expo-system-ui`). Reemplaza los colores claros de la plantilla.
- ⚠️ **Usuario:** `eas build --profile development --platform android` e instalar (último build de desarrollo de la fase).

### Task 12: Cierre
- ~~Repetir las mediciones de la tarea 1 con el juego completo~~: pasan a la Fase 7 (Rendimiento), decisión del autor del 2026-12-08.
- ~~Pruebas manuales pendientes de la tarea 10~~: hechas el 2026-12-08. La háptica también se confirmó.
- Recorrido con "reducir movimiento" y con "Sacudidas" apagado.
- `npm test`, `npm run typecheck`, `git diff main --stat -- src/engine` vacío.
- superpowers:requesting-code-review (`opus`), actualizar la hoja de ruta.
