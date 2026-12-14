# Fase 6b — Progresión y contenido: prompt de arranque

Pegar esto en un chat nuevo, con el modelo en **Opus** (diseño). Es una fase de diseño y después de ejecución; el brainstorming va primero.

---

Estamos en **Cosmogenesis** (lee `CLAUDE.md` y `docs/superpowers/specs/2026-12-03-cosmogenesis-design.md`). La Fase 6 está cerrada y fusionada en `main`. Esta es la **Fase 6b, entre la 6 y la 7 (Rendimiento)**: mejorar la progresión y sumar contenido, sobre el MVP que ya tenemos.

## El problema, dicho por el autor
- El progreso se siente lento, sobre todo al arranque: hay que tocar muchísimo para comprar unas pocas mejoras, y las cosas tardan en llegar.
- El juego es demasiado "tocar y tocar y listo para comprar". Quiero que sea más disfrutable y adictivo: más cosas para decidir y comprar, sensación constante de avance, no estancamiento.
- Mantener el ritmo global parecido (no regalar el juego): que la **sensación** de avance sea mayor, no que el universo se complete antes. Si hace falta que avance algo más rápido y agregar eras, está permitido.

## Lo que ya probamos o discutimos (no repetir sin pensarlo)
- Reescalar los generadores ×3 (más baratos, más débiles, costo creciendo más lento) **se probó y al autor no le gustó**; se revirtió (commits b656b9c y 5345078). Sirve de referencia, no de camino.
- Ideas que quedaron sobre la mesa: unas pocas mejoras cuánticas baratas al principio, un toque más fuerte al comienzo, botones de compra ×10 y ×máx, y que un detalle de desbloqueo (`confinement` aparece más tarde de lo que se puede pagar).
- Medidas del arranque con 5 toques/s: primer generador ~8 s, 12 generadores ~97 s, primera mejora ~147 s, 4 mejoras en ~7 min, Era 2 a ~11 min.
- Hoy el toque paga el recurso base de todas las eras desbloqueadas (`max(1, 5 % de su tasa)` por toque); el simulador siempre toca.
- Línea base de balance (guardas en `src/engine/sim/balance.test.ts`, `npm run balance`): Era 2 a 10,8 min, primer crunch a 1,38 h, 4 crunches, planeta a 5,8 h (el objetivo era 6–10 h, queda un poco corto).

## Cómo trabajar
0. **Antes de diseñar nada, correr el simulador de balance** (`npm run balance`, `src/engine/sim`) sobre el juego tal como está hoy y mostrarle al autor el resultado: cuánto tarda cada era, el primer crunch, los crunches siguientes, el planeta, y cuánto de eso es toque y cuánto producción. Esa línea base es el punto de partida del brainstorming y lo que se compara después. Además, medir el arranque (primeros 15 minutos): tiempo hasta cada compra y cuántas compras hay disponibles por minuto, para cuantificar el "estancamiento".
1. `superpowers:brainstorming` después de esa medición (usá el compañero visual si ayuda; el autor aprueba con maquetas). Una pregunta por vez; proponé 2–3 enfoques con recomendación. Posibles ejes: ritmo del arranque, más cosas que comprar a lo largo de la partida, nuevas eras o contenido, un uso del toque que sea más que repetir, sinergias entre generadores y constantes, objetivos a corto plazo (tipo hitos o rachas) que den "una cosa más".
2. Spec en `docs/superpowers/specs/` y después `superpowers:writing-plans`; ejecución con subagentes (`sonnet` para implementar con código completo, `opus` para revisión de cierre) y el flujo de `CLAUDE.md`.
3. Engine con TDD y números en `Decimal`; contenido como datos en `src/engine/content`; todo texto por i18n (es y en). Volver a correr el simulador de balance y actualizar las guardas.
4. Toda animación nueva se funde con el fondo del shader y suma su botón en Ajustes > Ver animaciones.
5. Avisá siempre que haya que probar algo en el celular. Un commit por tarea verificada; antes de cerrar, `superpowers:verification-before-completion` (`npx jest --no-cache`, `npx tsc --noEmit`) y revisión de cierre de fase.

## Antes de la Fase 7
Los 8 paquetes con parche de SDK (`npx expo install --check`) quedan para después de esta fase y antes de la 8; la medición de fps con el APK `perf` es de la Fase 7.
