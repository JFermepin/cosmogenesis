# Fase 6b, frente 7: interfaz

Diseño aprobado por el autor el 19/12/2026, en un brainstorming con maquetas en el compañero visual. Las maquetas elegidas están en `docs/superpowers/specs/prototipos/2026-12-19-frente-7-*.html`. Son fragmentos del compañero visual: se ven bien servidos por él y legibles como HTML suelto. Donde este documento y una maqueta difieren, manda el documento, porque recoge los cambios que pidió el autor después de cada maqueta.

## Por qué

El autor probó el juego en el celular con las siete eras y encontró que la interfaz se le pierde:

- El nombre de la era es chico y en la Era cuántica se confunde con el fondo.
- No se sabe qué viene después.
- Los recursos de la tira "se pierden entre tantas cosas": no se entiende cuánto hay de cada uno ni qué se está generando.
- Ajustes es un caos.
- Aparecen cosas de eras pasadas donde ya no importan: tarjetas de mecánica y recursos en el aviso sin conexión.

Este frente pone orden antes del rebalanceo (frente 3).

## Objetivos

1. **Nombre de la era más visible y tocable**, con los años desde el Big Bang y una miniatura de la línea de tiempo.
2. **Línea de tiempo** que se abre tocando el nombre de la era: las eras pasadas, la actual y las que faltan, estas últimas en misterio.
3. **Recursos legibles**: un recuadro con cantidad y ritmo de cada uno, que se encoge a la tira de hoy al deslizar.
4. **Singularidades siempre a la vista en Constantes** al deslizar hacia las mejoras permanentes.
5. **Tarjetas de mejora**: sin "Ya adquirida"; lo importante de cada descripción, resaltado.
6. **Punto de aviso en Mejoras** cuando hay una que alcanza para comprar.
7. **Constantes bloqueada** hasta la Era estelar.
8. **Ajustes ordenado**: lo del jugador arriba; las herramientas, en secciones plegables que solo existen donde corresponden.
9. **Solo la era en pantalla**: la tarjeta de mecánica de cada era aparece solo en la vista de su era. El aviso sin conexión muestra solo los recursos de la era actual.
10. **Observaciones de interfaz de la parte 1 del frente 5** (Pulido final).

## Fuera de alcance

- **Engine y balance.** Nada de este frente toca `src/engine` ni el simulador. Las mecánicas siguen disponibles en su era (el jugador vuelve a ella con el selector), así que la política del simulador, que las usa en todas las eras, sigue siendo algo que un jugador puede hacer.
- **El reajuste general de textos**, que viene al final de la fase. Los textos nuevos de este frente tienen que ser claros, pero no se reescriben los existentes, salvo para marcar el resaltado.
- **La página "Hoy" de la línea de tiempo**, que se suma con el final (frente 6).
- **Fenómenos por era** (observación 3), que va al frente 3.

## Cosas que no deben pasar

- Que la interfaz nueva tape el cosmos más que hoy con la hoja baja.
- Que una tarjeta salte de lugar al comprarla o desbloquearla: el orden de las listas sigue siendo fijo.
- Que la build de Play muestre alguna herramienta de desarrollo.
- Que la línea de tiempo adelante algo de una era no descubierta, salvo su fecha.
- Que el texto de Constantes bloqueada nombre Singularidades o el Big Crunch.

## Restricciones

Las de `CLAUDE.md`:

- Todo texto visible pasa por i18n, en es y en en.
- Los números son `Decimal`, formateados con `useFormat`.
- `src/engine` no se toca.
- Accesibilidad como hoy: etiquetas, áreas táctiles de 48 dp y movimiento reducido.

## Approaches considerados

- **Ubicación de los recursos.** Se probaron siete variantes:
  - Una lista fija en el HUD: el autor la descartó porque ocupa mucha pantalla.
  - Una grilla fija en la hoja.
  - Una barra pegada al borde de la hoja.
  - Una bandeja plegable sobre la hoja.
  - Una tira flotante con ficha de era.
  - Una tira actual con un renglón extra para eras viejas.
  - Un recuadro que se encoge al deslizar: **elegido**.

  Las variantes que sacaban los recursos de la hoja chocaban con el selector de eras: los recursos quedaban sueltos de la era que se mira. El recuadro que se encoge los deja ligados a los chips de era, como hoy, y se lee bien arriba de todo.
- **Línea de tiempo.** Se compararon una lista vertical con todas las eras y una cinta horizontal deslizable. El autor eligió la cinta, sobre el cosmos de la era actual.
- **Tarjetas de mejora.** Se probaron tres rediseños:
  - Compradas finitas.
  - Agrupadas por estado.
  - Botón a la derecha.

  El autor los descartó porque no quiere perder la descripción. Queda la tarjeta de hoy con dos cambios: sin "Ya adquirida" y con resaltado.
- **Cómo se construye la línea de tiempo.** Hay dos caminos:
  - Una capa dentro de la pantalla principal: **elegida**. El cosmos sigue animándose detrás.
  - Una ruta aparte de expo-router, como Ajustes. La pantalla principal pausa el canvas cuando la ruta no es `/`, y quedaría un fondo quieto.
- **Cómo se resalta el texto.** Hay dos caminos:
  - Marcas explícitas en cada texto de i18n: **elegida**.
  - Resaltar automáticamente los valores interpolados. No puede marcar palabras como "cometas" o "autocompra".

## Diseño

### 1. Título de la era (HUD)

Maqueta: `2026-12-19-frente-7-titulo-era.html`.

- **Bloque.** Nombre de la era, años desde el Big Bang y, debajo de los años, una fila de 7 puntitos (uno por era). Todo el bloque es un solo elemento tocable que abre la línea de tiempo.
- **Barra lateral.** Una línea vertical rosa (`colors.accent`) de 4 dp a la izquierda, que une todo el bloque.
- **Nombre.** Un tamaño más grande que hoy, intermedio: no debe crecer más de ~4 dp sobre `type.heading`. El autor no quiere que ocupe media pantalla. Lleva contorno oscuro de 1 dp además de la sombra dura de 2 dp, y un "▸" rosa a continuación.
- **Años.** Pasan a blanco con contorno, para que se lean sobre el fondo claro de la Cuántica.
- **Puntitos.**

  | Eras    | Color             | Tamaño       |
  | ------- | ----------------- | ------------ |
  | Pasadas | `textMuted`       | normal       |
  | Actual  | `accent`          | más grande   |
  | Futuras | `border` apagado  | normal       |

  Todos con un aro oscuro de 2 dp.
- **Accesibilidad.** Rol botón, con etiqueta del estilo "Era solar, 9.230 millones de años. Abrir línea de tiempo".
- **Toque.** El área táctil cubre todo el bloque (mínimo 48 dp de alto). Los toques fuera del bloque siguen pasando al cosmos.
- **Recurso héroe.** Sigue debajo, sin cambios.

### 2. Línea de tiempo

Maqueta: `2026-12-19-frente-7-linea-tiempo.html`.

- **Apertura.** Es una capa a pantalla completa dentro de `MainScreen`, encima del HUD y de la hoja y debajo de `FxLayer`/CRT. Se abre solo tocando el título de la era. Mientras está abierta:
  - el canvas sigue activo y se ve detrás de un velo oscuro (degradado más denso abajo);
  - los toques no llegan al cosmos;
  - el modo contemplar no baja la hoja.
- **Arriba.** Solo un botón "◂ Atrás", sin título. El botón atrás de Android también cierra.
- **Cinta horizontal**, paginada: una página por punto, en este orden:
  1. Big Bang.
  2. Las 7 eras.

  Abre centrada en la era actual y se ancla en cada página al deslizar.
- **Cada página tiene**:
  - la fecha arriba (`era.<id>.time`; "0 s" para el Big Bang);
  - un tramo de línea con un nodo en el centro;
  - el nombre debajo;
  - una ficha con una frase.
- **Línea y nodos.**

  | Punto         | Línea                     | Nodo                                    |
  | ------------- | ------------------------- | --------------------------------------- |
  | Big Bang      | —                         | blanco con brillo                       |
  | Eras pasadas  | sólida, `textMuted`       | relleno                                 |
  | Era actual    | —                         | `accent` más grande con brillo          |
  | Eras futuras  | punteada, `border`        | vacío con borde punteado y "?"          |

  La línea entre la actual y la siguiente va mitad sólida, mitad punteada.
- **Fichas.**
  - Big Bang y eras descubiertas: una frase nueva por era (texto nuevo, i18n `timeline.<id>.summary`, más `timeline.bigBang.summary`).
  - Era actual: además, lo que falta para la próxima era, con su costo (`ERAS[next].cost`), el progreso "actual/objetivo" y una barra.
    - Si la próxima está bloqueada por una permanente, en lugar del costo va el mismo texto que la fila de próxima era.
    - En la última era no hay próxima, así que la ficha no lleva ese renglón.
- **Eras no descubiertas.** El nombre se reemplaza por "? ? ?", la fecha sí se muestra y la ficha dice "Todavía no llegaste acá." "Descubierta" = la era está en `game.unlocked.eras` o su orden es ≤ `prestige.furthestEra` (que se fija al colapsar). Así, en un universo nuevo, las eras ya vistas en universos anteriores no vuelven a ser un misterio. Es decisión del builder, y si el autor la cambia, alcanza con `unlocked.eras`.
- **Abajo.** Fila de puntitos, uno por página (8): Big Bang + 7 eras, con los mismos colores del título. Marca la página visible y sirve para saltar a otra.
- **Movimiento reducido.** Saltos sin animación de desplazamiento y velo fijo.
- **Toques.** La capa es una vista a pantalla completa por encima de `CosmosZone`: los toques no llegan al cosmos sin tener que apagar sus gestos.
- **Durante una secuencia** (transición de era, crunch) no se puede abrir, y si estaba abierta se cierra.

### 3. Recursos: recuadro que se encoge a tira

Maqueta: `2026-12-19-frente-7-recursos.html` (animada).

- **Dónde.** En la hoja, en las pestañas Generar y Mejoras, debajo de los chips de era. Muestra los recursos visibles de la **era elegida** en los chips, sin el héroe, como `ResourceStrip` hoy.
  - Orden en la hoja: secciones, chips de era, recursos.
  - Con una sola era desbloqueada no hay chips.
- **Arriba de todo (lista sin desplazar):**
  - recuadro de una columna, fondo oscuro translúcido, borde `colors.border`;
  - un renglón por recurso: nombre completo a la izquierda, cantidad en `colors.number` y ritmo en `colors.amount`;
  - sin título.
- **Al desplazar la lista** de tarjetas hacia abajo, en los primeros ~60 dp:
  - el recuadro se aplasta hacia arriba y se desvanece;
  - en su lugar aparece la tira de hoy: fichas con nombre, cantidad y ritmo, deslizable de costado si no entra;
  - la transición sigue al desplazamiento, no salta;
  - la tira queda fija arriba de la lista;
  - al volver arriba, se rearma el recuadro.

  Se implementa en el hilo de UI (Reanimated, con el desplazamiento de la lista como entrada), igual que la hoja.
- **Movimiento reducido.** Cambio directo de un estado al otro al pasar el umbral.
- **Error conocido a investigar.** La tira de hoy a veces aparece corrida hacia la izquierda, fuera de pantalla; el autor no sabe en qué casos. Pasa por `superpowers:systematic-debugging` antes de arreglarlo. La hipótesis: el desplazamiento horizontal conserva su posición cuando cambia el contenido (otra era, un recurso nuevo). La tira nueva tiene que quedar libre de ese error.
- **Cómo se conecta (decisión del diseñador tras la revisión).** El recuadro y la tira viven en la cabecera de la hoja (`bottom-sheet.tsx`), donde hoy está `ResourceStrip`, para quedar fijos arriba de la lista. Cada lista (Generar, Mejoras, Constantes) pasa a ser un `Animated.ScrollView` que escribe su desplazamiento en un valor compartido de Reanimated, en un registro de módulo como `layout-registry`. La cabecera lee ese valor para animar el colapso. Al cambiar de sección o de era, el valor vuelve a 0 y el recuadro se rearma. El orden en la cabecera cambia a propósito: primero los chips de era y después el recuadro, porque el recuadro es de la era elegida. La medida de la hoja baja (`topHeight`) no incluye ni chips ni recuadro, como hoy.
- **Ninguna tarjeta tapa el recuadro**, y el recuadro no tapa las tarjetas.
- **Alturas de la hoja.** Con la hoja baja no se ve, como hoy el contenido. A media altura el recuadro completo entra a la vista junto con al menos una tarjeta.

### 4. Constantes: Singularidades a la vista

Mismo patrón que los recursos:

- Arriba de todo queda la tarjeta del Big Crunch tal como hoy.
- Al desplazar hacia abajo, se encoge a un renglón fijo arriba de la lista (en la cabecera de la hoja, con el mismo valor compartido de desplazamiento del punto 3; hoy Constantes no tiene nada en la cabecera), con "✦ 42 Singularidades".
- Si el crunch está disponible, el renglón suma a la derecha "Big Crunch: +7 ▸", y tocarlo vuelve la lista arriba, a la tarjeta del Big Crunch.
- La animación sigue al desplazamiento, igual que en Generar.

### 5. Tarjetas de mejora

Maqueta: `2026-12-19-frente-7-tarjetas-mejora.html`. **La maqueta muestra un ✓ que el autor después descartó.**

- **Comprada:**
  - borde y sombra dura verdes (`colors.good`), como hoy;
  - sin el texto "Ya adquirida", sin ícono de check y sin el bloque de 48 dp donde iba el botón, así que la tarjeta se acorta;
  - el lector de pantalla sigue diciendo "Adquirida: …".
- **Valor que cambia con la partida** (`upgradeNow`, mejoras incrementales):
  - va entre paréntesis al final de la descripción, en la misma línea de texto, con el valor en amarillo: "…por cada protoplaneta (ahora ×3,2).";
  - aparece apenas se compra.
- **Resaltado en la descripción** de toda mejora (comprada, disponible o bloqueada):
  - Qué se resalta: multiplicadores, porcentajes, segundos y lo que la mejora desbloquea (fenómenos, autocompra, mecánicas).
  - Color: `colors.number` (amarillo), sin cambiar el tamaño.
  - Cómo: lo marca cada texto de i18n con una etiqueta (p. ej. `<hl>×{{value}}</hl>`), en es y en en.
  - Render: un componente que traduce las etiquetas a `Text` anidados (`Trans` de react-i18next con `components`, o un parser propio mínimo).
  - Etiqueta de accesibilidad: sin las marcas.
  - Esto vale para las mejoras de era. Las permanentes y las constantes quedan como están; se pueden sumar después si el autor lo pide.
- **Disponibles y bloqueadas** quedan como hoy.
- **Orden** fijo, como hoy.

### 6. Punto de aviso en Mejoras

- En el ícono de la pestaña Mejoras aparece el mismo punto que en Constantes (`crunch-dot`). Condición: hay al menos una mejora de era desbloqueada, sin comprar y que se puede pagar (`canBuyUpgrade`), de **cualquier era**.
- La etiqueta de accesibilidad de la pestaña lo dice, como `constantsReadyA11y`.
- Para no recalcular de más: un selector booleano sobre el store.

### 7. Constantes bloqueada

- **Antes de llegar.** Hasta que la Era estelar esté desbloqueada, la pestaña Constantes se ve atenuada y con candado.
  - Se puede tocar y muestra solo un mensaje: "Llegá a la Era estelar para desbloquear las Constantes." No nombra Singularidades ni el Big Crunch.
  - El lector de pantalla la anuncia como bloqueada.
- **Después.** Queda abierta si `game.unlocked.eras` incluye `stellar` (llegó en este universo) o si `prestige.crunches > 0`. Como el Big Crunch pide estrellas, después del primero nunca se vuelve a cerrar. No se usa `prestige.furthestEra`, que solo se actualiza al colapsar.
- **Tutorial.** Ningún paso señala Constantes (`src/tutorial`), así que no cambia.

### 8. Ajustes

Maqueta: `2026-12-19-frente-7-ajustes.html`.

- **Arriba, lo del jugador**, sin cambios de contenido:
  - Idioma.
  - Sonido y vibración: efectos, música, vibración y sacudidas.
  - Calidad gráfica, con su explicación.
- **Abajo, "Herramientas"**, separado por una línea, solo si hay alguna sección para mostrar. Son secciones plegables, cerradas al abrir Ajustes:
  - **Medición** (solo `PERF_ENABLED`): Prueba de rendimiento y Medir escenas.
  - **Ver animaciones** (solo `__DEV__`), en subgrupos con botones chicos que se acomodan en varias filas:
    - Transiciones, en orden de las eras: Big Bang, Enfriamiento, Edades oscuras, La gran galaxia, El amanecer del Sol, Disco protoplanetario, Los primeros mares y Big Crunch.
    - Fenómenos: los 7 y "varios".
    - Mejoras: las de identidad y la lente.
    - Intro: prólogo y retomar.
  - **Partida** (solo `__DEV__`): Velocidad (×1/×10/×100, con su explicación), Reiniciar tutorial y Reiniciar progreso. Este último va en rojo (`colors.bad`) y con la confirmación de hoy.
  - **Diagnóstico** (solo `__DEV__`): Enviar error de prueba a Sentry, o el aviso de que no está configurado.
- **Build de Play** (ni `__DEV__` ni perf): no se ve "Herramientas".
- **Botones chicos:** si un botón queda por debajo de 48 dp de alto, mantiene 48 dp de área táctil (`hitSlop`).

### 9. Solo la era en pantalla

- **Tarjetas de mecánica** (`MechanicCards`): se muestra solo la mecánica comprada cuya mejora es de la era elegida en los chips (`UPGRADES[id].era === era`). Es decir:
  - en la era actual, solo la de esa era;
  - para usar la de una era anterior, el jugador elige esa era en los chips.
- **Aviso sin conexión** (`OfflineBody`): la lista de ganancias se filtra a los recursos de la era actual (`ERA_RESOURCES[currentEra]`), que es la de la partida al mostrar el aviso. Los renglones de eras nuevas e hitos siguen igual. Si ningún recurso de la era actual subió, se muestra el texto de "nada", como hoy.

### 10. Observaciones de interfaz de la parte 1 del frente 5

- **Las tarjetas de mecánica tapan los generadores:** queda resuelto con el punto 9.
- **Un doble toque en Fusionar fusiona dos veces:** el botón ignora toques mientras la fusión anterior no terminó de aplicarse, por ejemplo con un bloqueo de un cuadro o hasta que `mergeStatus` cambie.
- **La fila de la Era solar bloqueada no muestra el costo:** la fila de próxima era bloqueada por una permanente muestra también el costo, además de lo que la bloquea.
- **La presión llena no da señal:** al llenarse, la tarjeta se ilumina (borde o brillo, sin moverse con movimiento reducido), el botón queda listo y aparece el texto "Llena · no sube con el juego cerrado". Texto nuevo, claro.
- **La órbita en espera solo suena al tocar el otro lado:** cualquier toque durante la espera da la misma respuesta de "todavía no" (sonido y vibración de compra fallida). Investigar antes cómo está hoy (`OrbitCard.onMove`).
- **La entrada en cascada se repite:** los índices de entrada (`Card index`) son continuos en toda la lista de Generar: mecánica, generadores, proyectos y próxima era. Así no hay dos tarjetas con la misma demora.

## Textos nuevos (es/en)

- Etiqueta de accesibilidad del título de la era.
- "Atrás".
- La frase de la ficha del Big Bang y de cada era.
- "? ? ?" y "Todavía no llegaste acá."
- El renglón "Para la próxima era: …".
- Las etiquetas de accesibilidad de la línea de tiempo.
- "✦ {{value}} Singularidades" y "Big Crunch: +{{value}}".
- La etiqueta de accesibilidad de Mejoras con aviso.
- El mensaje de Constantes bloqueada y su etiqueta de accesibilidad.
- "Herramientas" y los nombres de las secciones de Ajustes.
- "(ahora {{now}})".
- El texto de presión llena.
- Las marcas `<hl>` en las descripciones de las mejoras de era.

## Lo que decide el builder

- Los tamaños exactos, dentro de lo dicho.
- Los componentes y archivos.
- Si el colapso del recuadro y el de las Singularidades comparten un componente.
- El parser de `<hl>`.
- Cómo se mide la página visible de la cinta.
- La redacción de las frases de cada era: claras, una oración. El autor las revisa en el reajuste final.

## Verificación

- Tests de componentes (Jest + Testing Library) en cada pieza. Dónde hay lógica que no es de dibujo (qué eras están descubiertas, la condición del punto de Mejoras, el filtro del aviso sin conexión, el filtro de mecánicas por era y la condición de Constantes bloqueada), funciones puras con tests propios fuera de `src/engine`.
- Typecheck y lint limpios.
- **Prueba del autor en el celular**, al final. Hay que avisarle qué mirar:
  - el título sobre la Era cuántica;
  - la línea de tiempo con el cosmos detrás;
  - el recuadro que se encoge, en Generar, Mejoras y Constantes;
  - el punto de Mejoras;
  - Constantes bloqueada en un universo nuevo;
  - Ajustes en Expo Go y en la build `perf`.
