# Observaciones del autor tras probar la parte 2 del frente 5 (19/12/2026)

Pruebas en Expo Go (modo desarrollo) y en el APK `perf` (HEAD `386e001`). El autor las deja anotadas para no olvidarlas: **no se aplican ahora**. Este documento dice dónde va cada una. Lo que toca mecánicas o contenido nuevo pasa por `superpowers:brainstorming` antes de planificar (CLAUDE.md); los errores, por `superpowers:systematic-debugging`.

Lo que ya anda bien, según el autor: la app en el APK `perf` "funciona todo perfecto"; las animaciones de las eras nuevas "están buenas"; las transiciones "están buenas".

## Resumen: qué va dónde

| #   | Observación                                                                                                                        | Tipo                         | Va en                                                              |
| --- | ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- | ------------------------------------------------------------------ |
| 1a  | Los botones de Ver animaciones deben mostrar la transición real (era de origen → era destino)                                      | Arreglo chico de herramienta | **Hecho** (`8391e34`, `751e968`)                                   |
| 1b  | Ordenar el menú de Ajustes                                                                                                         | Interfaz                     | **Hecho** (`5151d49`, `0ca4116`), frente 7                         |
| 1c  | La transición a la Galáctica se trabó un poco                                                                                      | Rendimiento                  | Se mide en el APK `perf`; hipótesis en 1a                          |
| 2   | Llevar el estilo nuevo a las eras y transiciones anteriores (incluye Big Bang y Big Crunch); rehacer la transición a la planetaria | Gráficos                     | Frente nuevo "Eras viejas y transiciones", junto al repaso gráfico |
| 3   | Los fenómenos no siguen en las eras siguientes; cada era arranca de cero                                                           | Mecánica y balance           | **Hecho** (22/12/2026, `fase-6b-5`), a confirmar en el teléfono    |
| 4   | La card de mecánica de la era anterior no tiene que aparecer                                                                       | Interfaz                     | **Hecho** (`7a52b60`, `44e2f39`), frente 7                         |
| 5   | El mensaje de progreso sin conexión muestra solo los recursos de la era actual                                                     | Interfaz / presentación      | **Hecho** (`fc48203`), frente 7                                    |
| 6   | El planeta de la era planetaria se ve mal dibujado por momentos (cortes bruscos)                                                   | Error visual                 | **Hecho** (`0ea956f`), a confirmar en el teléfono                  |
| 7   | Sacar o rehacer el "ya adquirida" de las cards (quizá solo la card en verde)                                                       | Interfaz                     | **Hecho** (`e9b6c55`, `e737f9b`), frente 7                         |

## Detalle

### 1a. Vistas previas con la transición real

**Hecho (19/12/2026, `8391e34` y `751e968`).** El autor lo probó en Expo Go: "mucho mejor", y la transición a la Galáctica ya no se trabó (1c queda resuelta en Expo Go; la fluidez de verdad se sigue midiendo en el APK `perf`).

- **Hoy:** cada botón de Ajustes > Ver animaciones corre la animación sobre la era en que estás parado y no la muestra hasta el final. Para ver la transición entre las eras que corresponden hay que repetir todo el recorrido.
- **Pedido:** el botón muestra la transición de verdad: de la era anterior a la era destino, completa, sin importar en cuál estés.
- **Cómo:** la vista previa tiene que armar la escena de origen y la de destino por sí misma (mecánica de `scene` e identidad de vista previa, ya existente), hacer la disolución entera y devolver el juego a su estado.
- **Hipótesis sobre 1c:** la revisión R1 de la parte 2 anotó (Minor) que el programa nuevo se precompila solo desde la era estelar. Si la vista previa se pide desde una era vieja, se compila en el primer cuadro de la disolución, y eso podría ser el tirón. Con 1a resuelto debería desaparecer; si no, medir en el APK `perf`.
- **Dónde:** Ajustes es una herramienta de desarrollo (`__DEV__`), así que no cambia nada para el jugador. Es un arreglo chico y se puede hacer antes que lo demás.

### 1b. Ordenar el menú de Ajustes

**Hecho (19/12/2026, frente 7, `5151d49` y `0ca4116`):** Ajustes quedó ordenado, con las herramientas de cada build en secciones plegables, y los botones chicos llegan a 48 dp de área táctil sin solaparse. Pendiente de confirmar en el celular.

Hoy mezcla idioma, avisos, calidad, herramientas de la build `perf`, velocidad de desarrollo, vistas previas (transiciones, fenómenos, mejoras, lente), reinicio y Sentry en una sola lista. Agrupar y ordenar: lo del jugador arriba (idioma, avisos, calidad gráfica) y las herramientas de desarrollo y medición en secciones separadas y plegables. Va en el frente 7, junto al rediseño de la interfaz.

### 2. Estilo nuevo en eras y transiciones anteriores

- Llevar al estilo de las eras nuevas (perspectiva, 3 dp, calidad ajustable) las escenas viejas **y también sus transiciones**: las que ya existían y las de Big Bang y Big Crunch, donde el autor ve "mucho potencial desbloqueado".
- Rehacer la transición a la era planetaria (`disk`): quedó rara frente a las nuevas.
- Esto **ya estaba decidido** como "repaso gráfico de las tres eras viejas" en Pulido final. Se amplía con las transiciones, Big Bang y Big Crunch. Es un frente propio, con `frontend-design`, maquetas y plan, y con el OK del autor sobre el estilo antes de implementar.

### 3. Los fenómenos no deben seguir en las eras siguientes

- **Hoy:** los fenómenos de una era siguen apareciendo en las siguientes (los cuánticos en Nucleosíntesis, etc.).
- **Pedido:** en cada era se empieza de cero; hay que comprar las mejoras hasta llegar a la que activa el fenómeno de **esa** era, y solo aparecen los de la era actual.
- **Es cambio de mecánica y de balance** (engine, simulador y `docs/balance`): toca la escalera del frente 1 (paso 3, "Fenómenos: empiezan a aparecer los fenómenos de esa era") y el producto adelantado que dan. Pasa por brainstorming y después por el frente 3 de rebalanceo.
- **Preguntas para el brainstorming:** ¿se pierde el beneficio de los fenómenos anteriores también en la producción, o solo dejan de verse y aparecer?; ¿qué pasa con la frecuencia de fenómenos de Singularidades?; ¿cuenta igual para los fenómenos del cometa, el meteorito y la tormenta de las eras nuevas?

### 4. La card de mecánica de la era anterior no va

**Hecho (19/12/2026, frente 7, `7a52b60` y `44e2f39`):** cada era muestra solo su propia mecánica; de paso se arreglaron el aviso al tocar la órbita, el doble toque en Fusionar, el costo de la próxima era bloqueada, la nota de presión llena y la entrada en cascada continua. Pendiente de confirmar en el celular.

Ejemplo del autor: "Canibalismo galáctico" aparece en la Era Solar. Solo se muestra la card de la mecánica de la **era actual**. Ya estaba anotado en Pulido final ("las tarjetas de mecánicas se ven en todas las eras y tapan los generadores"); esta observación confirma la decisión. Va en el frente 7.

### 5. Progreso sin conexión: solo la era actual

**Hecho (19/12/2026, frente 7, `fc48203`):** el resumen sin conexión lista solo los recursos de la era actual. Pendiente de confirmar en el celular.

El mensaje de recursos obtenidos al volver muestra únicamente los de la era actual; los de las anteriores ya no importan. Es de presentación (no cambia lo que se produce). Va en el frente 7.

### 6. El planeta de la era planetaria se ve mal por momentos

**Confirmado por el autor (19/12/2026):** "ahora sí se ve bien, muchísimo mejor y más realista". Frente 5, parte 2, cerrado.

**Segunda vuelta (`29f3625`):** el autor siguió viendo cortes bruscos entre zonas oscuras y lava. Dos causas: (1) el ruido 3D de `0ea956f` hasheaba el vértice compartido por dos celdas con distinto orden de suma y dejaba costuras finas (error mío, corregido); (2) el paso corteza→lava era duro (`smoothstep` de 0,1 de ancho baja 3 de 6 escalones de la paleta en 2-3 píxeles). Ahora `LAVA_EDGE = 0,09` (probados 0,05 / 0,09 / 0,125 / 0,175; 0,125 más suave pero la lava brilla menos). Si sigue duro, subir `LAVA_EDGE` a 0,125.

**Arreglado (19/12/2026, `0ea956f`), a confirmar en el teléfono.** Causa raíz: `n3` (deep-shader.ts) sumaba tres ruidos de valor 2D, uno por plano, en vez de ser un ruido 3D; en la esfera la lava formaba manchas con bordes rectos paralelos a los ejes y, con el giro, la superficie parecía cortarse. Ahora es un ruido de valor 3D (8 vértices, mismo hash). El autor lo había visto en Expo Go con calidad Automática, solo el planeta girando. Tierra viva comparte `n3`: sus continentes y nubes cambian de forma (misma composición), para que la transición `ocean` siga continua; hay que mirarla.

- **Síntoma:** cortes bruscos, "como si el modelado de los píxeles no estuviera bien hecho". Lo vio en Expo Go, **no** en el APK `perf` (dato del autor, 19/12). Expo Go corre en modo desarrollo, mucho más lento: la calidad automática pudo bajar a Baja (4 dp) y eso explicaría los escalones. **A confirmar en el APK `perf`** antes de depurar; si ahí se ve bien, se cierra como falso positivo de Expo Go.
- **Sospechas, a verificar:** el píxel de 3 dp de la calidad elegida (si dibuja el globo con escalones al girar), el borde del globo con la luna pasando por delante y por detrás, los cráteres que giran con el planeta, el programa nuevo a distinta calidad.
- **Cómo:** `superpowers:systematic-debugging` (opus) antes de proponer arreglo. Datos que faltan del autor: la calidad con que lo vio (Automática, Alta, Media o Baja), si pasa en el APK `perf` y qué estaba pasando en ese momento (luna, grietas, un meteorito, una transición).

### 7. "Ya adquirida" en las cards

**Hecho (19/12/2026, frente 7, `e9b6c55` y `e737f9b`):** las cards de mejoras sacaron la etiqueta "ya adquirida" y muestran el valor actual en línea; `e737f9b` resalta con marcas `<hl>` lo importante de las descripciones. Pendiente de confirmar en el celular.

No le gusta cómo quedó. Probar que solo la card se vuelva verde y sacar el texto. Va en el rediseño de tarjetas del frente 7.

## Orden sugerido

1. **1a** (arreglo chico, ayuda a ver lo demás) y **6** (error visual, con datos del autor).
2. **Frente 7** (1b, 4, 5, 7 y las observaciones de interfaz que ya había en Pulido final): un solo brainstorming con maquetas.
3. **Frente 3 con la observación 3**: brainstorming primero, porque cambia el balance.
4. **Frente de gráficos de eras viejas y transiciones** (2).
5. Las mediciones de rendimiento (1c) del APK `perf` siguen en curso y no esperan a nada.
