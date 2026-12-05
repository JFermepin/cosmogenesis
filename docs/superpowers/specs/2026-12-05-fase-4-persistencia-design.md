# Fase 4 — Persistencia, offline y reporte de errores: diseño

- **Fecha:** 2026-12-05
- **Estado:** aprobado por el usuario en brainstorming
- **Base:** spec general `2026-12-03-cosmogenesis-design.md`, hoja de ruta `../plans/2026-12-03-fases-2-5-hoja-de-ruta.md` (sección "Fase 4", sus "Pendientes de la revisión de Fase 3" y los de Fase 2 asignados a la Fase 4) y el código que dejó la Fase 3. Este documento fija lo que la hoja de ruta dejaba abierto; donde difiere, manda este.

## Decisiones tomadas con el usuario

| Tema | Decisión |
|---|---|
| Eficiencia offline | `OFFLINE_EFFICIENCY_BASE = 0.5`: Λ−3 ≈ 0,26, Λ0 = 0,5, Λ+3 ≈ 0,98. El offline nunca rinde más que jugar |
| Al volver a la app | Modal "Mientras no estabas…" (si la ausencia ≥ 60 s) con tiempo, eficiencia, ganancias, eras e hitos alcanzados; esos logros no generan toasts. Los hitos con evento se muestran después, en el mismo `<Modal>` |
| Avisos al cerrar la app | Se persisten solo los hitos con evento pendientes (`pendingEvents`); los toasts son efímeros |
| `android.package` | `com.jfgames.cosmogenesis` (producción); variante `com.jfgames.cosmogenesis.dev`, nombre "Cosmogenesis (dev)", para el development build |
| Persistencia | Módulo propio `src/persistence` (no el middleware `persist` de Zustand ni SQLite) |

## Engine

### Eficiencia offline
`content/prestige.ts`: `OFFLINE_EFFICIENCY_BASE = 0.5`. `offlineEfficiency(state)` no cambia (base × efectos `offlineEfficiency` de las constantes activas). El comentario de `content/constants.ts` sobre Λ se actualiza: su beneficio ya existe.

### Tiempo de juego de por vida
`PrestigeState.lifetimeSeconds: number` (vive en `prestige` porque `stats` se resetea en el crunch). Lo suma `tick` (igual que `playTimeSeconds`) y `simulateOffline` (los segundos reales acreditados). `bigCrunch` lo conserva. `isStateValid` exige finito y ≥ 0. Excepción a "todo es Decimal", como `playTimeSeconds`.

### `simulateOffline` (`src/engine/offline.ts`)
```ts
export const OFFLINE_CAP_SECONDS = 8 * 3600;

export interface OfflineSummary {
  /** Segundos reales acreditados (tras el tope). */
  seconds: number;
  /** Segundos ausentes antes del tope. */
  absentSeconds: number;
  efficiency: Decimal;
  /** Recursos que subieron (solo los > 0). */
  gains: Partial<Record<ResourceId, Decimal>>;
  eras: EraId[];
  milestones: MilestoneId[];
}

export function simulateOffline(
  state: GameState,
  seconds: number,
): { state: GameState; summary: OfflineSummary };
```
- Segundos no finitos o ≤ 0 → misma referencia de estado y resumen vacío.
- Tope de `OFFLINE_CAP_SECONDS`.
- **Un solo `tick(state, seconds × eficiencia)`.** Es exacto: sin el jugador no se compra nada, así que las tasas de producción (generadores, mejoras, permanentes, constantes) no cambian durante la ausencia. La hoja de ruta proponía ≤ 200 pasos; no agregan precisión.
- Después del tick, `stats.playTimeSeconds` y `prestige.lifetimeSeconds` se corrigen para que avancen los segundos **reales** acreditados, no los efectivos.
- `stats.starsProduced` lo suma el propio `tick` (test que lo cubre).
- Si el tick se descarta (números inválidos), se devuelve el estado original y el resumen vacío; el store lo reporta.
- `eras`/`milestones` salen de `progressEvents(prev, next)`.

### Simulador con sesiones
- `SimOptions.sessions?: { activeSeconds: number; offlineSeconds: number }`: alterna juego activo (la política actual) con ausencias resueltas con `simulateOffline`. Las decisiones de crunch solo se toman en juego activo. El reporte suma `activeSeconds` (tiempo activo total) para comparar perfiles por tiempo jugado.
- `npm run balance` imprime una segunda tabla con el perfil de sesiones "1 h activa + 8 h offline" para cada perfil de constantes, y el chequeo `profilePlanetRatio` se aplica también a esa tabla (medido en tiempo activo). La guardia de `balance.test.ts` no cambia (sin sesiones); hay un test liviano de la opción `sessions`.
- Pendientes menores de Fase 3 que se resuelven al tocar el simulador: exportar `DEFAULT_DT` y usarlo en `scripts/balance.ts` y `balance.test.ts`; `targets.ts` usa `CONSTANT_LEVELS` en vez de `[-3, 3]`; reemplazar los comentarios que citan "Task 11" por una descripción del contenido.

## Persistencia (`src/persistence`)

TypeScript sin dependencias nativas: depende de
```ts
export interface KeyValueStorage {
  getString(key: string): string | undefined;
  set(key: string, value: string): void;
}
```
MMKV la implementa en la app; los tests usan `createMemoryStorage()`.

### Formato
```ts
interface SaveEnvelope {
  saveVersion: number;          // CURRENT_SAVE_VERSION = 1
  sequence: number;             // crece en cada guardado: decide qué slot es el más nuevo
  savedAt: number;              // Date.now() al guardar (solo para calcular el offline)
  state: SerializedState;       // GameState con todos los Decimal como string
  pendingEvents: MilestoneId[]; // hitos con evento todavía no mostrados
}
```

### `serialize` / `deserialize` (`serialize.ts`)
`deserialize(json: string) → { state: GameState; pendingEvents: MilestoneId[]; savedAt: number } | null`. Es **la única barrera** contra datos malos (`isStateValid` no revisa ids ni Records completos y las acciones no validan su entrada).

Criterio: **se repara lo que se puede reparar sin inventar progreso; se rechaza el slot (→ `null`) solo si el JSON no parsea, falta la estructura básica o hay números corruptos.**

- Cada string numérico se valida **antes** de convertirlo (`new Decimal('abc')` da 0 sin error y `D(NaN).gte(1)` da true): formato numérico de break_eternity o round-trip `D(s).toString()`, y además finito y ≥ 0. Un número inválido rechaza el slot.
- `resources` y `generators` se mergean sobre los de `createInitialState()`: id faltante → `D(0)`; ids desconocidos se descartan.
- Arrays (`upgrades`, `projects`, `milestones`, `unlocked.*`, `prestige.unlockedConstants`, `prestige.permanentUpgrades`, `pendingEvents`): se filtran ids desconocidos y duplicados, conservando el orden.
- `stats` y `prestige` se mergean sobre los iniciales (`createInitialPrestige()`): **un save sin `prestige` no se rechaza**; el jugador no pierde nada que tuviera.
- Niveles de constantes: se completan con `constantLevels()`; un nivel no entero o fuera de rango rechaza el slot.
- Coherencia de prestige (se repara, no se rechaza): `unlockedConstants` se ordena según `CONSTANT_IDS` (G → α → Λ), y las constantes bloqueadas quedan con nivel 0 en `active` y `pending`.
- `pendingEvents` solo conserva hitos alcanzados que tengan `event`.
- Al final: `isStateValid` (si falla, `null`) y `updateProgress` sobre el estado cargado.
- `savedAt` no finito → `null`.

Tests: round-trip exacto (incluidos números gigantes tipo `1e1e20`), JSON roto, estructura faltante, NaN/Infinity/negativos/strings basura, save "viejo" sin un recurso, save sin `prestige`, ids desconocidos en cada array, constante nueva faltante, constantes desordenadas o bloqueadas con nivel ≠ 0.

### Migraciones (`migrations.ts`)
`CURRENT_SAVE_VERSION = 1`; `MIGRATIONS: Record<number, (raw: unknown) => unknown>` (vN → vN+1, hoy vacía); `migrate(raw) → raw | null` (versión desconocida o futura → `null`; `loadGame` detecta antes la futura y la preserva). Corre sobre el JSON parseado, antes de `deserialize`. Test con un fixture v1 fijo (`__fixtures__/save-v1.json`) que debe seguir cargando en versiones futuras.

### Slots (`save-slots.ts`)
- `saveGame(storage, { state, pendingEvents }, now) → 'a' | 'b' | 'future' | 'invalid'`: escribe en el slot de menor `sequence` **de un slot que realmente carga** (vacío / rechazado cuentan como el más viejo) de `save_a` / `save_b`. La `sequence` nueva es el máximo **crudo** (entero seguro y menor que `MAX_SAFE_INTEGER`) de ambos slots + 1 (monótona aunque un slot esté rechazado). Se ordena por `sequence` y no por `savedAt` para que atrasar el reloj no haga ganar un guardado viejo.
  - **Un slot de versión futura no se pisa, salvo que ya esté copiado en `save_future`**: primero se asegura la copia y se confirma leyéndola (copia con `sequence` cruda ≥ la del slot); recién entonces el slot es pisable y la rotación vuelve a usar los dos slots. Sin copia confirmada no se toca.
  - **Causas de "no se escribió"**: `'future'` = ambos slots futuros sin copia confirmada (esperado; el store NO lo reporta); `'invalid'` = el estado no pasa `decodeSave` (bug, p. ej. un Decimal NaN: no se pisa un guardado bueno; el store lo reporta, una vez por sesión). Si `storage.set` lanza, el error se propaga y el store lo captura.
- `loadGame(storage) → { state, pendingEvents, savedAt, sequence, source: 'a' | 'b' | 'new', corrupted: boolean, futureSave: boolean, corruptSlots: ('a' | 'b')[], errors: unknown[] }`. **Nunca tira** (cualquier error de storage, parseo o validación cuenta como slot corrupto). Usa los que parsean, migran y validan; gana el de mayor `sequence`.
  - `errors` lista solo las excepciones inesperadas al leer (storage, engine), no los rechazos normales; el store las pasa a `reportError`.
  - `corruptSlots` lista los slots con contenido rechazado (sin contar los de versión futura); el store los reporta a Sentry.
  - **Versión futura** (`saveVersion` entero > `CURRENT_SAVE_VERSION`): no es corrupto. Se copia el crudo del slot futuro de mayor `sequence` a `save_future` (`FUTURE_KEY`) si la clave está vacía o si el candidato tiene mayor `sequence` que la copia guardada (la copia es siempre el guardado futuro más nuevo visto). `futureSave: true` si hay algún slot futuro. Si no carga ningún slot y solo hay futuros/vacíos: partida nueva con `corrupted: false`.
  - **Slots rechazados** (`save_corrupt`, `CORRUPT_KEY`): se guarda un JSON `{"a"?: crudo, "b"?: crudo}` **solo si la clave está vacía**. Contiene todos los slots rechazados si no cargó ninguno, o los rechazados con `sequence` cruda mayor que la del slot que cargó (progreso más nuevo que se perdería).
  - Si ninguno carga y alguno tenía contenido rechazado: partida nueva, `corrupted: true`.
  - Sin contenido en ningún slot: partida nueva, `corrupted: false` (primera vez).
- **Regla de proceso:** todo cambio de `CURRENT_SAVE_VERSION` sale con un `runtimeVersion` nuevo (build nativo), nunca como actualización OTA: así una app vieja no puede recibir ni escribir sobre un formato que no entiende.

### Ajustes (`settings.ts`)
Clave aparte `settings`: `{ language?: Language }`, independiente de la partida (un guardado corrupto no borra el idioma). `loadSettings(storage)` tolera JSON roto → `{}`. `@/i18n` exporta `currentLanguage(): Language`, que reemplaza los `i18n.language.startsWith('es')` de Ajustes y `use-format`. La era elegida en Universo no se persiste.

## App

### Arranque (`src/store/bootstrap.ts`)
Función pura y testeada: `bootstrap(storage, now) → { game, notices }`: `loadGame` → `simulateOffline(now − savedAt)` (0 si `now < savedAt`: reloj atrasado) → avisos. MMKV es síncrono: el arranque corre antes del primer render, sin pantalla de carga ni parpadeo del estado inicial. El idioma guardado se aplica en el mismo momento.

### Avisos
`Notice` suma:
```ts
| { kind: 'offline'; summary: OfflineSummary }
| { kind: 'saveCorrupted' }
```
- `saveCorrupted` solo se emite con `loaded.corrupted`; una partida de versión futura (`futureSave`) arranca de cero **sin** ese aviso (decisión de UX pendiente: un aviso propio se agrega aparte). `save_future` es **solo recuperación manual**: nada la restaura sola, y el guardado v1 hecho después del rollback gana por `sequence`. Si ambos slots son futuros y la copia no se pudo confirmar, la partida nueva no se guarda (`saveGame` → `'future'`) hasta que el jugador actualice la app.
- **Riesgo a confirmar en la Task 11:** si `save_a`, `save_b`, `save_corrupt` y `save_future` viven en la misma instancia de MMKV, un fallo de CRC del archivo puede descartarlo todo a la vez (el comportamiento por defecto de MMKV es descartar los datos ante un CRC inválido o longitud de archivo incorrecta; la recuperación es opcional por instancia y no está garantizada). Ver la Task 11 del plan.
- Orden al arrancar: `saveCorrupted` → `offline` (si `seconds ≥ OFFLINE_NOTICE_MIN_SECONDS = 60`) → `pendingEvents` restaurados → eventos de hitos alcanzados offline.
- Las eras e hitos alcanzados en el tramo offline no generan toasts (van en el resumen); si la ausencia fue < 60 s, se encolan como toasts normales.
- `NoticeHost`: **un solo `<Modal>` montado** que cambia de contenido según el aviso modal actual (`saveCorrupted`, `offline`, evento de hito). Evita dos `<Modal>` seguidos en iOS. Los toasts siguen igual.
- `pendingEvents` = hitos con evento en la cola al guardar.
- El modal offline muestra: tiempo ausente (y "tope de 8 h" si se superó), eficiencia en %, ganancias por recurso (floor, vía `useFormat`), eras e hitos alcanzados.

### Ciclo de vida (`AppState`)
- Autoguardado cada 15 s y al pasar a `background`/`inactive`.
- Al volver a `active`: `simulateOffline(Date.now() − momento en que se fue)`, avisos como en el arranque, y **reinicio de `last` del game loop** (que usa `performance.now`) para no acreditar dos veces el primer segundo.
- `devSpeed` no multiplica el offline.
- Un guardado que falla (excepción de storage) se reporta y no crashea.

### Development build
Con la skill `expo:expo-dev-client`:
- `app.json` → `app.config.ts` con variante por `APP_VARIANT`: `development` → `com.jfgames.cosmogenesis.dev` / "Cosmogenesis (dev)"; si no → `com.jfgames.cosmogenesis` / "Cosmogenesis". Mismo esquema para `ios.bundleIdentifier`.
- `expo-dev-client`; `eas.json` con perfiles `development` (developmentClient, distribución interna, APK, `APP_VARIANT=development`), `preview` (APK interno) y `production` (AAB).
- Desde acá Expo Go no carga la app; se usa el development build. `npx expo start` sigue igual.

### MMKV
`react-native-mmkv` (versión y API según la skill y la documentación de esa versión) en `src/persistence/mmkv-storage.ts`, que implementa `KeyValueStorage`. Es el único archivo de `src/persistence` con dependencia nativa.

### Sentry
- `@sentry/react-native` con su config plugin (según la skill / docs de la versión). DSN en `EXPO_PUBLIC_SENTRY_DSN` (no es secreto). Activo si hay DSN, con `environment` `development` o `production` según `__DEV__` (así el botón de prueba funciona en el development build); `sendDefaultPii: false`.
- `reportError(message, context)` → `Sentry.captureMessage` con el contexto como extra (y `console.warn` en desarrollo). Reportes nuevos: slot corrupto al cargar, guardado fallido, tick offline descartado.
- Error boundary de Sentry en el layout con fallback traducido y botón "Reintentar".
- Sección de desarrollo de Ajustes: botón "Enviar error de prueba".
- Subida de source maps con `SENTRY_AUTH_TOKEN` como secreto de EAS (opcional pero recomendado).
- Las librerías nativas (`expo-dev-client`, MMKV, Sentry) se instalan juntas antes del primer build: un solo development build alcanza para toda la fase (el DSN viaja en el JS, que en desarrollo sirve Metro desde `.env.local`).

## Acciones del usuario (⚠️)
1. Cuenta en expo.dev, `npm i -g eas-cli`, `eas login`; `eas init` y `eas build --profile development --platform android`; instalar el APK.
2. Cuenta y proyecto en Sentry (React Native, plan gratuito), pasar el DSN; opcional: auth token como secreto de EAS.
3. Pruebas manuales: cerrar la app, esperar, reabrir (modal offline); pasarla a background y volver; poner la hora del teléfono hacia atrás; matar la app desde el sistema y reabrir; cambiar idioma, cerrar y reabrir; error de prueba visible en Sentry.

## Testing
- **Engine (TDD):** `simulateOffline` (negativos/NaN/0, tope, equivalencia con ticks repetidos, eficiencia por nivel de Λ, `starsProduced`, tiempos reales vs efectivos, resumen, tick descartado), `lifetimeSeconds` en tick y crunch, simulador con sesiones.
- **Persistencia (TDD):** serialización, migraciones, slots, ajustes, con storage en memoria.
- **Store:** `bootstrap` (orden de avisos, umbral de 60 s, reloj atrasado, corrupto), foreground con offline.
- **Manual en el celular:** ciclo de vida real, MMKV, Sentry.

## Fuera de alcance
Guardado en la nube, exportar/importar partida, estadísticas de por vida en la UI (el dato queda guardado), interpolar `{{value}}` en las descripciones de las permanentes y medir el "primer crunch real" (quedan para cuando se vuelva a ajustar balance), pendientes de Fase 5.
