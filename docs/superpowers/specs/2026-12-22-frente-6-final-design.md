# Frente 6 (Fase 6b): final animado

Diseño aprobado por el autor el 22/12/2026. Rama `fase-6b-6`.
Maqueta aprobada: `prototipos/2026-12-22-frente-6-final.html` (se abre en cualquier navegador).
Shader ya portado y dibujado con CanvasKit: `prototipos/2026-12-22-frente-6-finale-shader.ts.txt`.

## Para qué

Comprar la primera célula termina el juego y hoy solo muestra unos estallidos y un aviso. Falta un cierre que recorra lo
construido, emocione y deje seguir jugando.

**Objetivos:** una secuencia de ~32 s fundida con el shader, que pasa **una sola vez** y termina en una pantalla de
cierre; se puede volver a ver desde Ajustes; el universo queda cambiado.

**No entra:** sonidos nuevos (frente de sonidos: se usan los actuales), créditos, contenido jugable después del final, el
rediseño de "Mi universo".

**Sería un fracaso si:** se siente como un video pegado encima, se traba, o el aviso de logro tapa la animación.

## Enfoques

Historia (maquetas A/B/C): **A** la Tierra despierta, **B** alguien mira el cielo, **C** un punto azul. El autor eligió
**C con las ciudades de B antes del alejamiento, y la Luna**. El planeta que se enfría y los océanos, previstos en el
rumbo, quedan afuera: ya son la transición `ocean`, que abre la Tierra viva ~2 h antes.

Construcción:

1. **Un programa SkSL propio, `FINALE_SKSL` (elegido).** Se dibuja en la misma superficie que las eras nuevas y se
   compila solo cerca del final. No agranda ni frena el programa que corre todo el juego.
2. Sumar las escenas a `DEEP_SKSL`: menos piezas, pero todas las eras nuevas pagan ese código en cada compilación.
3. Un video: pesa, no usa la paleta ni la calidad gráfica, y contradice la regla de fundirse con el fondo.

## La secuencia `finale`

| Fase    | ms          | Qué se ve                                                                                                                                           |
| ------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `dive`  | 0–2600      | Tu Tierra viva, con la Luna sobre el horizonte. La cámara se hunde en el mar.                                                                       |
| `cells` | 2600–9800   | Bajo el agua aparece la primera célula. Se divide en 2, en 4, y la colonia llena la pantalla.                                                       |
| `shore` | 9800–17400  | La orilla: pasan los días, crece el bosque, se enciende la ciudad. La Luna y su reflejo, la Vía Láctea y alguien que mira el cielo. La cámara sube. |
| `away`  | 17400–29200 | La Tierra de noche con sus luces y la Luna, el sistema solar y la galaxia, con un punto azul que late.                                              |
| `home`  | 29200–32200 | La cámara entra **por el punto azul** y vuelve a tu Tierra.                                                                                         |

- **La Luna se ve solo cerca de la Tierra:** al empezar, en la orilla, en el alejamiento y en la vuelta. Se apaga mientras
  la Tierra se achica. En el sistema solar y en la galaxia no está (pedido del autor).
- **Entrada y salida:** disoluciones de 0,5 s desde la escena real y hacia ella. No hace falta que los cuadros coincidan.
- **Diferencias con la maqueta:** la vuelta entra por el punto azul (en la maqueta la Tierra aparece en el centro), y al
  empezar el alejamiento se ve tierra con luces, no mar.
- **Ritmo:** ningún cambio de brillo de pantalla completa pasa de 1 ciclo por segundo; sin parpadeos.
- **Movimiento reducido:** el fundido de 500 ms de siempre, con el título "Hoy".

### Textos

- **Reloj:** aparece en `shore` y corre de 9,8 a 13,8 mil millones de años entre 9900 y 15400 ms, con el formato del HUD.
  Sigue en 13,8 durante `away` y se va en `home`.
- **"Hoy"** a los 15400 ms.
- **"Estás acá"** a los 26000 ms, sobre la galaxia.

### Cuándo se ve

- **Una sola vez:** con el hito `firstLife`, la primera vez que se compra `firstCell`. No se puede saltear.
- **En otro universo**, volver a comprar `firstCell` solo da un festejo corto (estallidos, título y sonido de hito), sin
  animación ni pantalla de cierre.
- Mientras corre, `NoticeHost` no muestra ningún aviso (hoy el del hito taparía la animación).
- Si se cierra la app a la mitad, al volver sale la pantalla de cierre y el final se ve desde Ajustes. Depende de que la
  compra se haya guardado, como cualquier otra.

### Pantalla de cierre

Reemplaza al aviso "¡La primera célula!" y sale al terminar la animación.

```
        Gracias por jugar
  Llevaste el universo desde el vacío
  cuántico hasta alguien que lo mira.
  6 h 26 min · 9 universos · 25 de 26 entradas
  [ Quedarme en este universo ]
  [ Empezar un universo nuevo ]
  Conservás las Singularidades, las constantes…
```

- **Quedarme:** cierra la pantalla. También es lo que hace el botón Atrás de Android. Todo sigue produciendo y el Big
  Crunch sigue en Constantes.
- **Empezar un universo nuevo:** es un Big Crunch, con su animación. Se ofrece solo si el Big Crunch está disponible. La
  línea de abajo dice qué se conserva, con el mismo texto de la confirmación de Constantes.
- **Datos:** tiempo de juego (`prestige.lifetimeSeconds`, que incluye lo acreditado sin conexión), universos
  (`crunches + 1`) y entradas del Diario.
- "Borrar todo" no va acá.

### Volver a verlo

Ajustes > Ver animaciones existe solo en desarrollo. Por eso hay dos accesos:

- **Jugador:** sección "Tu historia" en Ajustes con el botón **"Ver el final"**. Aparece con el hito `firstLife` y se
  esconde durante el prólogo de un universo nuevo, donde no hay escena que reemplazar.
- **Desarrollo:** `finale` en `DEV_PREVIEWS`, como las demás.

Los dos usan la vista previa de transiciones con la escena forzada a Tierra viva y sin fenómenos, no tocan la partida, no
muestran la pantalla de cierre y siempre se pueden saltear. Al saltear, la escena vuelve con una disolución de 0,5 s.

## Lo que queda en el universo

Con `firstCell` comprada, y hasta el próximo Big Crunch, la escena de Tierra viva tiene **continentes verdes** y algunas
**luces de ciudad** en el costado menos iluminado (con esta cámara no se ve un lado oscuro). Va en `DEEP_SKSL` con un uniforme nuevo, `earthA.x` (0..1).

## Reloj cósmico

Hoy el reloj ya marca ~13,3 mil millones antes del final (estimado con 50 de cada generador y 12 mejoras).

- En Tierra viva el tope pasa a ser **9,8 mil millones de años** (la época aproximada de la primera vida) hasta comprar
  `FINAL_PROJECT`.
- Con `FINAL_PROJECT` comprado, `cosmicTimeSeconds` devuelve exactamente `COSMIC_NOW_SECONDS` (13,8).
- Un universo nuevo vuelve a empezar desde cero, como hoy.

## Técnica

- **Compilar sin trabas:** el programa se compila en un cuadro tranquilo de Tierra viva, cuando `firstCell` está
  desbloqueada. En la vista previa, durante los 400 ms de calentamiento. Se libera con el renderer.
- **Sobre el universo:** durante el final no se dibujan actores, partículas, anillos ni fenómenos; la partida sigue.
- **Reloj del shader:** todo sale de los segundos de la secuencia (0 a 32,2). No hay vuelta de reloj y cada cuadro se
  puede dibujar en un test.
- **Escena de abajo:** solo se dibuja durante las disoluciones de entrada y salida.
- **SkSL:** `pow` con base negativa no está definido; en la maqueta funcionaba por la GPU y en CanvasKit cortaba la loma.
  El shader portado usa cuadrados explícitos.
- **Funciones de cada cuadro** (cámara, mezclas) puras, en `sequences/finale.ts`, con tests.
- **Calidad gráfica:** usa el píxel del nivel elegido (3 o 4 dp).
- **Sonidos prestados:** `ignite` en las dos primeras divisiones, la fanfarria de Tierra viva en "Hoy" y el sonido de hito
  en "Estás acá".

## Cómo se comprueba

- `FINALE_SKSL` compila en CanvasKit y dibuja: cada fase da una imagen distinta, sin cuadros negros ni planos.
- La Luna: hay píxeles de su color cerca de la Tierra y ninguno en el sistema solar ni en la galaxia.
- La pantalla de cierre no aparece durante el final y sí después, una sola vez.
- Segundo universo: festejo corto, sin animación ni pantalla de cierre.
- Pantalla de cierre: los dos botones, y sin el segundo si el Big Crunch no está disponible.
- Reloj: menos de 9,8 antes del final y 13,8 después.
- **En el celular (autor):** fluidez, las disoluciones de entrada y salida, y el salteo.

## Relación con el frente 4

Comparten `es.json` y `en.json`. El plan hace primero esa parte común; después cada frente va en su
worktree. `milestones.ts` es solo del frente 4 y `notice-host.tsx` solo del frente 6.

## Decisiones tomadas al escribir (a revisar)

- El final pasa una sola vez (decidido por el autor); no se puede saltear aunque dure 32 s.
- "Empezar un universo nuevo" no pide otra confirmación.
- La figura que mira el cielo se queda.
- El nombre de la sección "Tu historia" y los textos "Hoy" y "Estás acá".
