# Fase 6b — Rumbo: progresión y contenido

Documento de referencia para todos los chats de la Fase 6b. Cada frente tiene después su propio spec y plan.

## Línea base (14/12/2026, `npm run balance` + medición del arranque con dt = 1 s, 5 toques/s)

- Era 2 a 10,8 min · primer crunch disponible a 1,38 h · 4 crunches · planeta a 5,83 h (objetivo 6–10 h). Con sesiones de 1 h activa + 8 h offline: 4,3 h activas, ~36 h reales.
- Arranque: primera compra 8 s, primera mejora 139 s, Era 2 a 640 s. Unas 8 compras/min, pero de 126 compras en 15 min solo 5 son mejoras y 1 es era; del minuto 8 al 15 no aparece ninguna mejora.
- El toque aporta ~43 % del recurso base de cada era (energía, hidrógeno, gas) a los 15 min, 1 h y 4 h: nunca pierde peso. 0 % en los recursos intermedios.
- Contenido: 11 generadores, 15 mejoras (12 son ×N de un generador), 1 mejora por niveles, 1 proyecto, 4 eras, 12 entradas del diario (todas "primer X"), 6 arquetipos.

## Lo que sintió el autor

- Hay que tocar muchísimo en cualquier era para comprar las mejoras; no se siente que la automatización reemplace el trabajo manual.
- Tras cada compra hay que esperar un rato a la siguiente: tedioso, sobre todo al principio.
- Falta contenido: pocas eras, mucho tiempo en cada una, termina rápido.
- El diario se desbloquea casi entero enseguida.
- Las mejoras son todas iguales (×2) y no se ven en el universo.
- Falta un final animado.
- Está bien que cada era cueste más que la anterior; no que el comienzo ya sea tedioso.

## Principios del género (investigación)

1. **De manual a automático.** El arco del género es empezar con trabajo manual y que la automatización lo reemplace; el primer automatismo es un hito que cambia cómo se juega (Clicker Heroes reemplaza el clic con héroes enseguida). Nuestro toque escala con la producción a propósito y por eso nunca libera al jugador: es lo primero a cambiar.
2. **Arranque rápido.** Referencia (opinión de un dev, no estándar): primera mejora antes de 60 s, primer automatismo antes de 3 min.
3. **Mejoras que cambian cómo jugás.** "Una mejora que sube un número 10 % no es significativa; una que cambia cómo jugás sí." Siempre tiene que haber algo con qué interactuar además de esperar.
4. **Capas que se desbloquean de a poco.** Los buenos incrementales abren mecánicas nuevas a medida que dominás la anterior, no todas juntas, y dejan ver que te acercás al próximo desbloqueo.
5. **Recompensar el juego activo** sin que sea obligatorio: el que juega activo avanza más rápido que el idle.
6. **El tema da sentido a los números.** Cada mejora y cada era tiene que contar algo del universo, y verse.
7. **Duración.** Cell to Singularity (comparable directo) tardaba ~2 semanas en completarse; las sesiones idle en móvil son de 6–8 min, ~5 por día. Nuestras ~36 h reales son cortas para el género.
8. **Costos exponenciales** (modelo Pecorella/Kongregate): que cada salto cueste igual o más que el anterior es normal; la base matemática actual se mantiene.
9. **Decidir el final temprano.**

Fuentes: Wikipedia "Incremental game"; Subpixel, "10 rules for incremental games"; Pecorella, "The Math of Idle Games" I–III y "Quest for Progress" (Kongregate, GDC 2016); Bugnet, "How to design an idle or incremental game"; dev.to "I built 7 idle games in 30 days"; Game Developer, "Lessons of my first incremental game"; r/incremental_games "What makes an idle game fun"; notas de parche de Cell to Singularity (SteamDB, Pocket Gamer); benchmarks de GameAnalytics para idle.

## Frentes (un spec y un chat cada uno, en este orden)

| #   | Frente                                                                                                                                                                                                                                             | Resuelve                      | Depende de |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- | ---------- |
| 1   | **De manual a automático**: toque fuerte al principio, automatismos por era que lo vuelven innecesario, el toque pasa a ser otra cosa                                                                                                              | "Tocar muchísimo en cada era" | —          |
| 2   | **Mejoras con identidad por era**: 2–4 extra por era que cambian cómo se juega, cada una con su cambio visible en el universo                                                                                                                      | "Todas son ×2", "no se ve"    | 1          |
| 3   | **Ritmo y rebalanceo**: arranque con primera mejora < 1 min, eras cada vez más largas, guardas del simulador                                                                                                                                       | Comienzo tedioso              | 1, 2       |
| 4   | **Diario progresivo**: 2–3 entradas rápidas y después espaciadas, ligadas a hitos más profundos                                                                                                                                                    | Diario que se agota enseguida | 2, 5       |
| 5   | **Eras nuevas y más duración** (p. ej. galaxias, sistema solar)                                                                                                                                                                                    | Pocas eras, termina rápido    | 1, 2       |
| 6   | **Final animado**: el planeta rocoso se vuelve la Tierra, paso del tiempo                                                                                                                                                                          | Falta un cierre               | 5          |
| 8   | **Contenido de la Tierra viva y reafinado** (cerrado el 21/12/2026): tres mejoras nuevas (Zona habitable, Campo magnético, Mareas), mejoras con efecto visual obligatorias para pasar de era, transición de acercamiento; hueco máximo 36 → 24 min | Hueco sin novedad (frente 3)  | 3          |

## Decisiones de rumbo (aprobadas por el autor el 14/12/2026)

### Frente 1 — De manual a automático

- **Escalera de 4 pasos en cada era** (se repite en cada era y en cada universo):
  1. **Toque**: mejora barata (< 1 min de entrar a la era), ×N al toque de esa era.
  2. **Calor**: el calor multiplica el toque de esa era hasta ×K; la Forja (prestige) se suma encima.
  3. **Fenómenos**: empiezan a aparecer los fenómenos de esa era.
  4. **Autocompra**: compra sola los generadores de esa era; se puede apagar.
- El toque paga un **valor fijo en la escala de cada era** (deja de escalar con la producción): domina al entrar a la era y pierde peso solo.
- **Fenómenos**: destello fundido con el shader cuyo brillo se apaga a medida que está por irse. Cada era tiene el suyo (espuma cuántica, destello de fusión, supernova…). Tocarlo da **producción adelantada** (unos 30–60 s de lo que produce el universo). No hay fenómenos offline.
- **Ráfaga al rojo vivo**: deja de ser gratis; se desbloquea con una mejora única en la era cuántica ("Al rojo vivo").
- **Prestige**: la Forja se queda; se suma una mejora por niveles con Singularidades para la **frecuencia de fenómenos**, con tope.
- Botones de compra **×1 / ×10 / ×máx** desde el principio.
- Simulador: toca cuando le conviene, caza una fracción de los fenómenos (no un jugador perfecto) y usa la autocompra.

### Frente 2 — Mejoras con identidad

- 2–3 mejoras extra por era, de cuatro tipos: **sinergia** (un generador potencia a otro según cantidad), **puente entre eras** (una era nueva potencia una vieja), **abaratar** (el costo de un generador crece más lento), **fenómeno mejorado** (el fenómeno de la era da algo extra).
- Cada mejora deja un **cambio permanente en el universo**, con una transición breve al comprarla (maquetas en el spec del frente).
- Los ×2 de generador actuales se quedan.

### Frentes 3 y 5 — Duración y eras

- **Actualizado el 17/12/2026 por pedido del autor:** ~6 h activas, priorizando que siempre haya algo nuevo (ver el spec del frente 5). El objetivo original era ~15–20 h activas, ~4–7 días reales con 1 h por día. Primera era en ~4–5 min; cada era siguiente ~1,5–2× más larga.
- **Frente 3 (19/12/2026):** curva por era 4,5 · 8 · 15 · 40 · 55 · 100 · 120 min (la galáctica pasó a 62 min por decisión del autor); crunch con la primera galaxia; fenómenos cada 120 s por 60 s; autocompra offline. Ver spec del frente 3. Valores medidos finales (21/12/2026, cerrado por el frente 8): eras 4,6 · 8,1 · 16,8 · 67,9 · 55,9 · 100,7 · 123,2 min; final 6,28 h; Tierra 4,01 h; primer crunch real 1,05 h (disponible a 0,58 h); 8 crunches; tres mayores huecos sin novedad 24 · 21 · 20 min; jugador atento 0,76 del base. La guarda `noveltyGapMinutes` ya es `it` normal. **22/12/2026:** cada era empieza sin fenómenos; se retocaron costos y los valores vigentes están en la última adenda del spec del frente 3.
- **7 eras**: Cuántica → Nucleosíntesis → Estelar → **Galáctica** (nueva) → **Sistema solar** (nueva) → Planeta (pasa a tener generadores) → **Tierra viva** (nueva: océanos, química prebiótica, primera célula). Hay que actualizar el reloj cósmico.

### Frente 4 — Diario

- **Actualizado el 22/12/2026:** 26 entradas; metas por era según lo medido (100 de un generador casi no ocurre). Ver
  `2026-12-22-frente-4-diario-design.md`.
- ~3–4 entradas por era (~25) más arquetipos: 2–3 rápidas y después espaciadas, ligadas a hitos profundos (100 de un generador, la autocompra de la era, cazar 10 fenómenos de la era, primer crunch, un arquetipo).
- Las entradas bloqueadas se **ven con pista y barra de progreso** ("??? · Cazá 10 destellos cuánticos · 6/10").

### Frente 6 — Final

- **Actualizado el 22/12/2026:** sigue desde la Tierra azul (enfriarse y los océanos ya son la transición a Tierra viva):
  célula, orilla y ciudades, alejamiento hasta la galaxia y vuelta. Pasa **una sola vez** y cierra con una pantalla de
  agradecimiento; se vuelve a ver desde Ajustes. Ver `2026-12-22-frente-6-final-design.md`.
- El juego termina en la **primera vida**: el planeta rocoso se enfría, aparecen los océanos (Tierra azul), acercamiento a la primera célula, el reloj cósmico corre hasta hoy (13.800 millones de años).
- **El juego sigue** después del final (crunches, diario, arquetipos pendientes); el final se puede volver a ver en Ajustes > Ver animaciones.

Se mantiene: `src/engine` puro con TDD, números `Decimal`, contenido como datos, todo texto por i18n, animaciones fundidas con el shader y con su botón en Ajustes > Ver animaciones.
