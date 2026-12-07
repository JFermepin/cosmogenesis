# Identidad visual y sonora: "Vacío CRT"

**Estado:** decidida el 2026-12-07.
**Reemplaza:** la dirección "Cuerpo negro" del brainstorm de la Fase 5 en lo que toca a la estética: paleta, tipografía, cómo se ve el cosmos, golosina y sonido.
**Sigue vigente:** todo lo demás de ese brainstorm que no contradiga este documento. Por ejemplo, `cosmos-stage.ts` puro y testeado, `sound-policy.ts` con la interfaz `audio-player.ts` y la facade `feedback`, la pausa del canvas fuera de foco y en background, `expo-haptics` y los volúmenes fijos.

**Prototipo de referencia:** [`prototipos/2026-12-07-vacio-crt-v2.html`](prototipos/2026-12-07-vacio-crt-v2.html). Se abre directamente en el navegador. Muestra la sensación buscada y no cómo implementarla: está hecho con Canvas 2D y WebAudio, no con Skia.

## Cómo se decidió

1. Se compararon cuatro identidades: Vacío CRT, Cuerpo negro, Fósforo vectorial y Nebulosa 16-bit.
2. Un consejo de cinco asesores propuso partir de la línea de Cuerpo negro: base espacial y relajada, con la intensidad atada a la temperatura.
3. Con un demo lado a lado de "cosmos térmico" contra "Vacío CRT", los jugadores consultados (familia y otras opiniones) prefirieron claramente la estética tipo Balatro.
4. El autor eligió Vacío CRT con tres condiciones:
   - Nada de referencias directas a Balatro. Se descarta, por ejemplo, la caja de fichas × multiplicador.
   - Más golosina.
   - Que cada etapa cambie la escena, no solo el color.

## Pilares

1. **Pixel art con CRT y un fondo animado hipnótico.**
2. **La paleta y la escena siguen la era.** El universo se enfría al avanzar y el Big Crunch lo recalienta.
3. **Golosina alta y propia.** Cada toque y cada compra producen una reacción visible y sonora. Nada copiado de Balatro en mecánicas ni en interfaz.
4. **El sonido acompaña la energía de la era.** Es enérgico en la Era cuántica y se calma hacia el planeta. La golosina visual se mantiene alta en todas las eras; lo que baja es el ritmo del fondo y del sonido.

## Visual

### Fondo y cosmos
- En la pestaña Universo, un **canvas Skia de pantalla completa** detrás de la interfaz. Se renderiza a **1/4 de resolución**, con el escalado sin suavizar, para que se vea el píxel.
  - La zona del cosmos ocupa los ~196 px de arriba, bajo el header, y responde al toque.
  - Las tarjetas van encima del fondo.
- **Tramado Bayer 4×4** sobre una **paleta de 8 colores por era**: 6 niveles para la escena y 2 acentos para partículas y actores.

| Era | Paleta (niveles 0→5 · acentos 6, 7) |
|---|---|
| Cuántica | `#0a0824 #16195a #243a9a #3f6fd8 #7fa8ff #c9d6ff` · `#ff4f9a #ffffff` |
| Nucleosíntesis | `#160a10 #3a1424 #6e2a3a #b0504a #e08a5a #ffcc94` · `#3fe0d0 #fff2d0` |
| Estelar | `#0c0618 #1e0d3a #3a1660 #6a2280 #b0408a #ff7ab0` · `#3fe0d0 #ffd23f` |
| Planeta | `#0a0604 #1e0c0a #3a1610 #64241a #a8402c #e5734f` · `#3fe0d0 #ffd23f` |

- **Filtro CRT:** líneas de barrido y viñeta como **capa superpuesta estática**. No lleva distorsión de barril ni un shader de posproceso.

### Escenas por etapa
Corresponden a las etapas de `cosmos-stage.ts`. La velocidad del fondo baja con la era: 1,25 → 0,7 → 0,35 → 0,22.

| Etapa | Escena | Actores (uno por compra) | Hito |
|---|---|---|---|
| Cuántica (`plasma`) | Plasma turbulento y rápido, con pares partícula-antipartícula que aparecen y se aniquilan | Chispas que orbitan el núcleo | Primeros hadrones: explosiones |
| Nucleosíntesis (`plasma` → `transparent`) | Niebla tibia | Átomos (núcleo con un electrón que gira) | **Recombinación:** la niebla se disuelve en tramado (~3 s) y queda el cielo oscuro con estrellas y átomos |
| Estelar (`nebula`/`stellar`) | Nebulosa tramada lenta con estrellas de fondo | Estrellas que nacen con un destello | Supernova: anillo expansivo y explosión |
| Planeta (`planet`) | Estrella central y disco de polvo | Polvo del disco | Se forma el planeta, que crece y orbita |

- **Cambio de era:** disolución tramada de la escena vieja a la nueva (~0,9 s), con el título que entra rebotando y una sacudida.
- **Big Crunch:** todo cae girando al centro (~1,4 s) y renace con un "¡Big Bang!": destello, explosión de partículas desde el centro y onda expansiva.
- **Las otras pestañas** (Mejoras, Constantes, Diario) las decide la Fase 5. Sugerencia: el mismo fondo de la era, más tenue y lento.

### Interfaz
- **Tarjetas:** fondo `#1c0b33e6`, borde de 2 px `#7a3ea0`, radio 7 y sombra dura `0 4px 0 #07020f`. Se bambolean suave (±0,7°, ciclo de 3 s).
- **Botones disponibles:** magenta `#ff4f9a` con relieve (`0 3px 0 #9c1f5a`) y un **brillo que barre** cuando alcanza el saldo.
- **Botones no disponibles:** violeta apagado `#4f2a6e`.
- **Colores de texto:** números `#ffd23f` y cantidades `#3fe0d0`, siempre con sombra dura de 2 px. Texto secundario `#b79ad6`.
- **Tipografía:**
  - **Jersey 10** para títulos, números, botones y tarjetas. Hay que verificar que tenga acentos, ñ, ¿ y ¡.
  - El **texto largo del Diario** necesita una fuente pixel más legible o una sans neutra. Lo define la Fase 5 probando en el celular.
- **Ícono y splash:** se rehacen en pixel art. El concepto "Singularidad" del brainstorm anterior se puede mantener: un punto que se expande atravesando la paleta.

## Golosina

| Evento | Reacción |
|---|---|
| Toque | Partículas, onda de choque pixelada, el núcleo late, "+N" que salta girando, el contador salta y una sacudida leve |
| **Racha de calor** (tocar rápido) | Sube un "calor" de 0 a 1 que baja si dejás de tocar. Con más calor hay más brillo y más velocidad en el fondo, más partículas y el tono sube. Al llegar al máximo: "¡Al rojo vivo!" con explosión y destello. **Es solo visual:** la recompensa del toque no cambia sin pasar por el engine (ver Mecánicas) |
| Compra | La tarjeta se aplasta y rebota. El botón destella en blanco. La cantidad "x19" salta. Un proyectil pixelado vuela girando del botón al cosmos y, al impactar, aparece un actor nuevo con explosión y onda |
| Desbloqueo, hito, era | Título que rebota con rotación, sacudida, destello y explosiones (según el evento) |

**Requisito para la Fase 5:** el autor pide **más ímpetu en las animaciones** y que **las compras hagan más cosas**. Todo con capa visual, sin tocar el engine. Ideas:
- Pausa de impacto de 30–50 ms al comprar.
- Rebotes con más sobrepaso.
- Partículas que vuelan del cosmos al contador del recurso.
- **Celebraciones al llegar a 10, 25, 50 y 100 unidades** de un generador: escena más grande, actor especial y sonido propio.
- Que el número que se gastó "salga" del contador.

## Reducir movimiento y accesibilidad
- **Con "reducir movimiento":**
  - Sin sacudidas ni bamboleo de tarjetas.
  - Fondo casi quieto (~15 % de velocidad).
  - Sin partículas al tocar.
  - Transiciones de era en fundido de ~250 ms.
  - Títulos con fundido en vez de rebote.
- **Destellos:** opacidad máxima 0,6, salvo el Big Bang, que llega a 0,9 y dura más de 0,5 s. Nunca más de 3 destellos por segundo.
- **Ajuste propio "Sacudidas"** en Ajustes, independiente del sistema.

## Sonido
- **Chiptune generado por nosotros**, sin samples de terceros. Los sonidos se renderizan a archivos (WAV u OGG) con un script a partir de las mismas definiciones de síntesis del prototipo, y `expo-audio` los reproduce. Así se cumple la regla de "CC0 o generado".
- **Energía por era:**

| Era | Onda | Carácter | Loop musical |
|---|---|---|---|
| Cuántica | Cuadrada, octava alta | Notas cortas y brillantes | 150 BPM, semicorcheas |
| Nucleosíntesis | Cuadrada, octava media | Un poco más largas | 120 BPM |
| Estelar | Triangular | Suave, notas largas | 92 BPM, corcheas |
| Planeta | Triangular, grave | Calmo | 70 BPM |

- **Efectos:** toque (su tono sube con la racha), compra (arpegio más pausado en las eras frías), impacto del proyectil, compra fallida, "¡Al rojo vivo!", nueva era, hito (la supernova suma ruido grave) y Big Crunch (barrido descendente, ruido que crece y fanfarria del Big Bang).
- **La música en loop por era es opcional** y se activa desde Ajustes.

## Rendimiento: prueba previa obligatoria
Antes de construir la identidad, una prueba en un Android de gama media:
- Shader SkSL de escena a 1/4 de resolución, más la capa CRT y unas 300 partículas.
- **Criterio:** 60 fps sostenidos y temperatura aceptable después de 10 minutos.
- **Si no se cumple, en este orden:**
  1. Bajar el fondo a 1/6 de resolución.
  2. Animar el fondo a 30 fps.
  3. Reducir el tope de partículas.

## Mecánicas: fuera de esta fase
- **No se agregan mecánicas nuevas antes de publicar.** Reabren el engine y el balance, y el juego todavía no se probó con jugadores.
- Después de la prueba cerrada en Play, la retención del día 1 y del día 7 decide si se abre una fase de mecánicas. Candidatas:
  - Sinergias combinables ligadas a las 3 constantes del Big Crunch.
  - Bonificaciones por umbral de generadores.
  - Una racha de calor que sí dé recompensa.
- Cualquier mecánica nueva evita las referencias directas a Balatro: ni fichas × multiplicador, ni cartas, ni comodines con ese nombre.
