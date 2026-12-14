# El toque en todas las eras (Fase 6, chat 5)

Aprobado por el autor el 2026-12-13. Antes el toque solo producía energía; en las demás eras no sumaba nada y se sentía roto.

## Regla

- Cada era con generadores tiene un **recurso de toque**: el recurso que produce su primer generador (energía, hidrógeno, gas). La era `planet` no tiene generadores y no participa.
- Un toque suma, **a la vez, el recurso de toque de cada era desbloqueada**. No hace falta elegir la era: al pasar a la siguiente se sigue produciendo el recurso de la anterior.
- Cantidad por era: `tapValue(estado) × max(1, TAP_RATE_FRACTION × producción por segundo de ese recurso) × multiplicador de calor`.
  - `TAP_RATE_FRACTION = 0.05`: con 5 toques por segundo, +25 % sobre lo que ya produce solo (hasta ~+50 % con la Forja y el calor al máximo).
  - El mínimo de 1 evita que, al entrar a una era sin generadores todavía, el toque no dé nada.
  - `tapValue` conserva su significado: `TAP_BASE` por los multiplicadores de toque (mejoras, permanentes, arquetipo).
- La ráfaga al rojo vivo paga en cualquier momento (ya no depende de la era elegida).

## Interfaz

- El "+N" flotante muestra la ganancia de la **era más avanzada desbloqueada con recurso de toque** (la era actual). Los contadores de todos los recursos que subieron saltan.
- La zona del cosmos es siempre un botón accesible; su descripción dice la ganancia de la era actual.

## Simulador de balance

- El jugador simulado toca siempre (el toque nunca es despreciable: vale ≥ 25 % de la producción). Se quita `TAP_WORTHWHILE_FRACTION`.
- Los topes de tiempo de la guardia de balance se revisan con el simulador.

## Pruebas

TDD en el engine (`tapGains`, `tap`), tests de `tap-gain`, `burst`, `cosmos-zone` y de política del simulador.
