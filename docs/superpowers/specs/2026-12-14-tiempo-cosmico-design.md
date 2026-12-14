# Tiempo cósmico en el HUD (Fase 6, chat 5)

Aprobado por el autor el 2026-12-14. Antes: el reloj bajo el título mostraba el tiempo jugado (`stats.playTimeSeconds`). Ahora muestra el tiempo real transcurrido desde el Big Bang ("380 mil años desde el Big Bang").

## Modelo

- Cada era tiene un tramo de tiempo cósmico: inicio de la era → inicio de la siguiente (la última llega a 13.800 M de años).

  | Era | Inicio |
  |---|---|
  | Cuántica | 10⁻³² s |
  | Nucleosíntesis | 1 s |
  | Estelar | 380.000 años (recombinación) |
  | Planetaria | 9.200 M de años (sistema solar) |
  | (hoy) | 13.800 M de años |

- Solo cuenta la **era actual** (la más avanzada desbloqueada). Dentro de ella el tiempo sube con las compras, en escala logarítmica: `t = inicio · (fin/inicio)^f`, con `f = 1 − e^(−n/K)`, `K = 12`.
- `n` = suma de `ln(1 + comprados)` de cada generador de la era + mejoras de la era compradas + proyectos de la era completados.
- `f < 1` siempre: nunca pasa el inicio de la siguiente era. Al comprarla, el reloj salta a su inicio exacto.
- Solo depende del estado (no se guarda nada nuevo, sin migración). Nunca baja al gastar recursos (generadores, mejoras y proyectos no se venden). El Big Crunch lo reinicia porque reinicia las compras.
- Antes del Big Bang (sin eras desbloqueadas) vale 0.
- Solo se mueve al comprar; sin compras queda quieto (decisión del autor).

## Formato

`formatCosmicTime(seconds)` (puro, en `src/utils`) elige unidad: `10⁻¹² s`, segundos, min, h, días, años, "mil años", "millones de años", "mil millones de años" (1 decimal). Los textos van por i18n (`hud.cosmic.*`); `hud.sinceBigBang` recibe el tiempo ya formateado.

## Archivos

`src/engine/content/cosmic-time.ts` (datos), `src/engine/cosmic-time.ts` (`cosmicTimeSeconds`), `src/utils/format-cosmic-time.ts`, `src/components/hud.tsx` (`UniverseClock`).
