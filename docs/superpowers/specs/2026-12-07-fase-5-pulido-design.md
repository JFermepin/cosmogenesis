# Fase 5 — Pulido visual y sonido: diseño

**Estado:** 2026-12-07. La identidad y las decisiones de este documento están aprobadas por el autor. Quedan dos confirmaciones visuales: la fuente del cuerpo del Diario (comparando en el celular) y los PNG del ícono y el splash.

**Documentos que mandan, en este orden:**
1. [`2026-12-07-identidad-visual-design.md`](2026-12-07-identidad-visual-design.md): estética, paletas, escenas, golosina, sonido, accesibilidad y rendimiento. No se repite acá.
2. Este documento: arquitectura, decisiones que la identidad no cubre y alcance.
3. La hoja de ruta.

## Qué pasa con el brainstorm anterior

| Decisión anterior | Resultado |
|---|---|
| `src/visuals/cosmos-stage.ts` puro, testeado, intensidad cuantizada a 0,05 | **Se mantiene**; suma `era` y `planetFormed` |
| `sound-policy.ts` + interfaz `audio-player.ts` + facade `feedback` | **Se mantiene** |
| Pausar el canvas fuera de foco y en background | **Se mantiene** |
| `expo-haptics`; volúmenes fijos (efectos 0,6, fondo 0,25); `mixWithOthers` | **Se mantiene** |
| Ícono "Singularidad" | **Cambia:** agujero negro con disco de acreción, en pixel art |
| Ventana del cosmos dentro de Universo | **Cambia:** canvas de pantalla completa; los ~196 px de arriba responden al toque |
| Un canvas, ≤ 150 puntos + 64 partículas de toque | **Cambia:** render a 1/4 de resolución, ~300 partículas, tope según la prueba de rendimiento |
| Recombinación como overlay a pantalla completa | **Cambia:** disolución tramada dentro del canvas (~3 s) con título |
| `useEraPalette()`: acento según la era más nueva | **Cambia:** la paleta por era vive en el canvas; la interfaz usa colores fijos (tarjetas, magenta, amarillo, turquesa) |
| Ajustes `sfx`, `ambient`, `haptics` | **Cambia:** `sfx`, `music` (apagada por defecto), `haptics`, `shake` |
| Drone de ambiente, encendido por defecto | **Se descarta:** lo reemplaza la música en loop opcional |
| Audio CC0 con `CREDITS.md` | **Cambia:** chiptune generado por un script propio |
| Un solo rebuild de EAS | **Cambia:** tres builds (prueba de rendimiento; desarrollo con las librerías nuevas; desarrollo con ícono y splash) |
| Estética "Cuerpo negro": paleta de temperatura, Jost, brillo difuso, ruido SkSL suave, sonidos senoidales | **Se descarta** |

Siguen en la fase, sin cambios: los pendientes de UI de las fases 1–4 y los tests de componentes con React Native Testing Library.

## Arquitectura

```
src/visuals/            puro y testeado salvo los .tsx
  cosmos-stage.ts       estado → { era, stage, intensity, planetFormed }
  palettes.ts           8 colores por era, velocidad del fondo
  actors.ts             cantidad de unidades → actores con posición determinista
  heat.ts               racha de calor
  celebrations.ts       compra → umbral cruzado (10/25/50/100)
  flash-limiter.ts      tope de opacidad y de destellos por segundo
  visual-events.ts      cola de eventos visuales (toque, compra, era, hito, crunch)
  cosmos-canvas.tsx     Skia: escena, partículas, actores
  crt-overlay.tsx       líneas de barrido y viñeta, estático
  fx-layer.tsx          proyectiles, "+N", "-costo", títulos, destello
src/audio/              sound-policy.ts, audio-player.ts, expo-audio-player.ts, feedback.ts
scripts/generate-sounds.ts, scripts/generate-icons.ts
```

- `src/engine` no se toca. Ningún efecto cambia números del juego.
- El canvas consume la etapa y los eventos visuales; no se suscribe a `s.game`.
- La animación corre en el hilo de UI (Reanimated y Skia).
- **Un solo canvas** en el layout de tabs, detrás de las cuatro pestañas.

## Decisiones que la identidad no cubre

**Etapas.** Una por situación, derivada de eras e hitos:

| Condición (la más avanzada gana) | `stage` |
|---|---|
| Era planeta desbloqueada | `planet` (`planetFormed` con el hito `firstWorld`) |
| Hito `firstLight` | `stellar` |
| Era estelar desbloqueada | `nebula` |
| Hito `lastScattering` | `transparent` |
| Resto | `plasma` |

La paleta sale de `era`, la era más nueva desbloqueada.

**Hitos con animación propia:** `firstHadron` (explosiones), `lastScattering` (disolución de la niebla), `stardust` (supernova) y `firstWorld` (el planeta). Los demás usan título y partículas. `stardust` y la era planeta se cumplen a la vez (primer elemento pesado): primero la supernova, después la disolución a la escena nueva.

**La escena sigue a la era más nueva, no al selector.** Mirar los generadores de una era anterior no cambia el fondo. Una compra en una era anterior hace proyectil, impacto y celebración, pero no agrega actor.

**El toque.** El engine solo produce energía al tocar, y el botón existe solo con la Era cuántica elegida.
- Con la Era cuántica elegida, la zona del cosmos es el botón de toque: llama a `tap`, muestra "+N" y reemplaza a `TapButton`.
- Con otra era elegida, tocar el cosmos es solo visual (partículas, onda, calor, sonido), sin "+N", porque no se gana nada.

**Actores.** Se derivan de las unidades compradas de la era actual, no de los eventos: así se ven igual después de cargar la partida. Tope de 70.

**"Más ímpetu y compras que hagan más cosas"** (capa visual):

| Efecto | Regla |
|---|---|
| Pausa de impacto | 40 ms de congelado del reloj visual al aterrizar el proyectil. El game loop no se detiene |
| Rebotes | Resortes con más sobrepaso en tarjeta, cantidad y títulos |
| Partículas al contador | Del impacto vuelan hacia el recurso que produce el generador; el contador salta al llegar |
| Gasto visible | "-costo" que sale del contador del recurso gastado |
| Celebración 10/25/50/100 | Solo al cruzar el umbral comprando (nunca al cargar). Título, onda mayor, actor especial que queda y sonido propio. Escala con el umbral |

Con "reducir movimiento": sin pausa de impacto, proyectiles ni partículas al contador; quedan el título en fundido, el "-costo" quieto y el sonido.

**Otras pestañas.** El mismo canvas, con la escena de la era atenuada al 35 %, a la mitad de velocidad y sin partículas ni actores. Con una capa oscura detrás del texto del Diario.

**Fuente del Diario.** Títulos en Jersey 10 y cuerpo en la sans del sistema (Roboto en Android). Se compara en el celular contra una fuente pixel legible (Pixelify Sans) antes de fijarlo.

**Ícono y splash.** Agujero negro con su disco de acreción en pixel art sobre `#0a0824`, elegido por el autor entre ocho opciones ([hoja](prototipos/2026-12-07-icono-opciones.png), opción C); reemplaza a los anillos "Singularidad", que se descartaron por genéricos. Se genera con `npm run icons` desde una grilla chica, escalada sin suavizar. Splash: el mismo motivo centrado.

**Ajustes.** `sfx` (true), `music` (false), `haptics` (true), `shake` (true). Un campo faltante toma su valor por defecto.

## Fuera de alcance
Mecánicas nuevas, cambios de balance y cualquier cosa del engine (ver "Mecánicas" en la identidad). La racha de calor no da recompensa.
