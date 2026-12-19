# Offline y juego activo en idles móviles

Nota de método: se hicieron ~19 llamadas. Varias fuentes (Patreon de Subpixel, Eric Guan en la 2da pasada, fandom de Egg Inc, fandom de Cookie Clicker) devolvieron 402/403, así que parte de los datos viene de resúmenes de búsqueda y no de la página completa. Cada ítem está marcado como DATO (cifra de wiki/oficial), REPORTE (jugadores/guías) u OPINIÓN (diseñadores).

## 1. Topes y eficiencias offline en idles populares; cómo se amplían

### Takeaway
Los topes y eficiencias varían mucho: de "sin tope" (Clicker Heroes, solo DPS idle) a 2 h gratis (Egg Inc) o 6 h (Antimatter Dimensions en GitHub). El patrón común es eficiencia offline menor que online (50% en Egg Inc estándar, 5-91% según mejoras en Cookie Clicker), tope ampliable con mejoras in-game o pago, y duplicado por anuncio al volver. Lo de AdCap, Idle Miner, NGU, Tap Titans 2, Cell to Singularity y Realm Grinder (cifras) no se pudo confirmar.

### Cited Findings
- Egg Inc: cada silo guarda 1 h de ingresos base. La investigación "Silo Capacity" suma 6 min por nivel, 20 niveles, hasta +2 h por silo. Con permiso estándar el ingreso offline es 50% del online; con permiso "pro" es 100%. DATO de wiki comunitaria, sin patch notes actuales — [Egg Inc wiki, Grain Silo](https://egg-inc.fandom.com/wiki/Grain_Silo)
- Egg Inc: una reseña dice que la generación offline dura solo 2 h en juego gratis. REPORTE — [App Store / búsqueda sobre Egg Inc](https://apps.apple.com/us/app/id993492744)
- Clicker Heroes: sin tope de 24 h; offline solo cuenta DPS idle (autoclickers, habilidades activas y ancients de clic se ignoran); se acumula oro mientras el DPS pueda vencer enemigos; no se compra ni sube de nivel nada offline. DATO oficial — [Blog Clicker Heroes](https://blog.clickerheroes.com/offline-progression-in-clicker-heroes/)
- Realm Grinder: producción offline "pequeña pero no cero"; con varios hechizos multiplicativos activos online, lo offline es casi nada comparado. REPORTE de jugadores — [Steam Realm Grinder](https://steamcommunity.com/app/610080/discussions/0/2592234299545320459)
- Antimatter Dimensions: offline se simula por ticks (cada tick da producción por su duración y luego los autobuyers compran), con ticks máximos configurables (más ticks = más preciso y más lento al abrir; "Speed up" simula el resto con máx. ~1000 ticks). El wiki dice que no se pueden comprar Dimensions/Tickspeed offline y que el tope es 6 h en la versión GitHub (datos viejos). — [Búsqueda AD / wiki](https://antimatter-dimensions.fandom.com/wiki/Guide), [Reddit max offline ticks](https://red.127.pp.ua/r/AntimatterDimensions/comments/1kg34yc/max_offline_ticks)
- Cookie Clicker: Twin Gates of Transcendence es el primer upgrade que habilita producción offline; fuentes en conflicto sobre la tasa: una guía dice 5% del CpS hasta 1 h; la página Prestige del wiki (según resumen de búsqueda) dice 91% hasta 7 d 8 h con todas las mejoras. Poco fiable, verificar — [Cookie Clicker wiki, Prestige](https://cookieclicker.wiki.gg/wiki/Prestige), [fdaytalk](https://www.fdaytalk.com/cookie-clicker-ascension-guide/)
- AdVenture Capitalist: los managers hacen que el negocio corra offline; un hilo de Steam de 2015 dice 100% offline con managers. La tienda de iOS dice que un anuncio puede duplicar ganancias offline. No se halló tope en horas. REPORTE — [Steam AdCap](https://steamcommunity.com/app/346900/discussions/0/618458030649873752), [App Store](https://apps.apple.com/us/app/id927006017)
- Idle Miner Tycoon: ganancias offline con managers; existe IAP "Double Idle Cash"; guía dice que ver un anuncio duplica la recolección de super cash al volver y que un anuncio de 1 min da 4 h de multiplicador x2. Sin tope numérico hallado. REPORTE — [AppGamer](https://www.appgamer.com/idle-miner-tycoon/strategy-guide/idle-miner-hints-and-tips)
- Four Divine Abidings (indie, itch.io): tope offline mejorable hasta 52 h con cálculo justo, busca que el offline iguale al online. DATO de devlog — [Devlog](https://fourda.itch.io/four-divine-abidings-full/devlog/981439/active-or-idle)
- Melvor Idle: una guía dice 18 h de tope (el "24 h" del brief no se confirmó). REPORTE — [Epic Games guide](https://store.epicgames.com/news/melvor-idle-beginners-guide)
- Ejemplo de diseño (Eric Guan): estructuras con stash lleno que dejan de producir (Creamery: 5 h; vacas 20 min; Shipyards 2 días), como tope escalonado por tipo. — [Eric Guan](https://ericguan.substack.com/p/idle-game-design-principles)

### Inferences
- Rango de topes base observado en fuentes: 1-2 h (Egg Inc gratis), 6 h (AD), 18 h (Melvor), sin tope (Clicker Heroes). El 8 h de Cosmogenesis está en la franja media-alta, adecuado para "dormir".
- La eficiencia 50% base subiendo a ~100% coincide con Egg Inc (50% estándar, 100% pro). Es un patrón de progresión validado.
- Un tope ampliable por mejoras (Egg Inc +6 min/nivel; Four Divine Abidings hasta 52 h) y un x2 por anuncio al volver son las palancas estándar para monetización futura.

### Gaps
- No se hallaron cifras verificables para NGU Idle, Cell to Singularity, Tap Titans 2, ni el tope de AdCap; los intentos devolvieron bugs o foros viejos.
- Cookie Clicker offline: dos fuentes contradictorias, sin página primaria legible.

## 2. ¿Corre la automatización offline? ¿Cómo se calcula? Pantallas de bienvenida y "x2 con anuncio"

### Takeaway
En AdCap/Idle Miner los managers (automatización) son lo que hace que el negocio corra offline; en AD los autobuyers se simulan por ticks (aproximación) y en Clicker Heroes offline NO compra nada. Hay dos escuelas: cálculo cerrado (sin compras) o simulación por ticks. La pantalla "Welcome back" con "x2 con anuncio" es el estándar de monetización.

### Cited Findings
- AdCap: "una vez que un negocio tiene manager sigue corriendo con el juego cerrado". REPORTE — [Pocket Gamer](https://www.pocketgamer.com/adventure-capitalist/adventure-capitalist-tips-and-cheats-for-making-money/)
- Antimatter Dimensions: simulación por ticks con autobuyers; parte de lo ganado no depende de autobuyers y es exacta sin importar los ticks; con "skip" casi no hay ganancia por autobuyers. — [Reddit AD](https://red.127.pp.ua/r/AntimatterDimensions/comments/1kg34yc/max_offline_ticks)
- Clicker Heroes: nada se gasta ni compra offline; hay que volver a recoger. — [Blog CH](https://blog.clickerheroes.com/offline-progression-in-clicker-heroes/)
- Pecorella (GDC 2016, "Idle Chatter", Kongregate): alternativas a castigar el offline: calcularlo igual que online, dar elección online/offline, o usar el crecimiento exponencial como límite blando; tope por timer/porcentaje presiona a volver pero los juegos sin tope "tienen buena retención igual"; al volver hay un "momento celebratorio" y cuanto más tiempo fuera, mayor razón de volver. OPINIÓN de diseñador — [Slides](https://www.slideshare.net/slideshow/idle-chatter-gdc-2016-59734260/59734260)
- Clásico de la charla: loop "entrar, gastar todo, salir, volver en unas horas". — mismas slides.
- Idle Capitalist (otro juego): anuncio duplica ganancias por 4 h. REPORTE — [Búsqueda AdCap](https://www.wikipedia.org/wiki/Idle_game)

### Inferences
- Para Cosmogenesis (autocompra offline, tope e eficiencia iguales): lo más barato y seguro es cálculo en forma cerrada por tramos (o simulación por pasos grandes tipo AD con tope de ticks, p. ej. cientos a ~1000) sobre una producción que crece en cada compra. Pasos grandes subestiman la compra en cadena; hay que tomar eso como límite conservador, nunca como ventaja sobre online.
- Mostrar un resumen "Bienvenido de vuelta" con el desglose (producción + compras hechas) y un botón futuro "x2 con anuncio" que solo toca la parte de producción.

### Gaps
- Sin fuente primaria sobre cómo implementan el cálculo AdCap, Egg Inc o NGU.

## 3. Cuánto más rápido debe progresar un jugador activo; cómo se limita la ventaja

### Takeaway
Consenso de diseñadores: el juego activo debe ser más rápido que el idle, pero el óptimo no debe requerir clicar constantemente y las pausas deben costar poco. No hallé ratios numéricos publicados (Realm Grinder activo vs idle); el 35% de Cosmogenesis es una elección razonable pero sin dato comparable.

### Cited Findings
- Subpixel (OPINIÓN): el tiempo activo siempre debe recompensarse por encima del idle; el progreso debe ser más rápido al clicar y decidir mejoras. — [Subpixel, "10 rules"](https://www.patreon.com/Subpixel/posts/10-rules-for-160530914) (solo vía resumen de búsqueda; página dio 403)
- Pecorella: el óptimo no debería requerir clic constante; chequeos rápidos son muy rentables porque "suben la curva de crecimiento". — [Slides GDC](https://www.slideshare.net/slideshow/idle-chatter-gdc-2016-59734260/59734260)
- Eric Guan: la reinversión activa es la forma más rápida (como interés compuesto) pero "no pierdes tanto" con pausas. OPINIÓN — [Substack](https://ericguan.substack.com/p/idle-game-design-principles)
- Four Divine Abidings: busca que idle no sea mucho menos eficiente que activo, con cooldowns de clic para balancear cualquier estilo. — [Devlog](https://fourda.itch.io/four-divine-abidings-full/devlog/981439/active-or-idle)
- Clicker Heroes: el offline ignora autoclickers/habilidades; online con ellos va "mucho más rápido" (sin ratio). — [Blog CH](https://blog.clickerheroes.com/offline-progression-in-clicker-heroes/)
- TV Tropes: los muros de tiempo largos molestan por no ofrecer nada al estilo activo; se sugieren rendimientos decrecientes. REPORTE — [TV Tropes](https://tvtropes.org/pmwiki/pmwiki.php/SoYouWantTo/WriteAnIdleGame)
- Paper académico: balance entre reglas que incentivan irse y reglas que premian volver. — [NSF PAR](https://par.nsf.gov/servlets/purl/10174274)

### Inferences
- Mecanismos para acotar la ventaja activa: eventos con cooldown/tope, bonus acotados a segundos de producción (no multiplicadores permanentes), automatización que acerca lo idle al activo. Con +35% para jugador muy atento, Cosmogenesis queda en una zona razonable (activo gana, idle no queda bloqueado).

### Gaps
- No hallé ratios medidos de Realm Grinder activo vs idle ni cuota de ingresos de golden cookies; las búsquedas devolvieron guías cualitativas.

## 4. Eventos clicables aleatorios: frecuencia, duración, recompensa

### Takeaway
Cookie Clicker es el referente cuantificable: golden cookie cada ~5-15 min (media ~7,5 min), 13 s en pantalla, recompensas de hasta 15 min de CpS (Lucky) o x7 por 77 s (Frenzy). Los 45 s de media y 22 s de producción de Cosmogenesis son mucho más frecuentes y mucho menores por evento.

### Cited Findings
- Golden cookie: Tmin 300 s, Tmax 900 s, espera media ~446 s sin mejoras; 13 s en pantalla. DATO de wiki — [Cookie Clicker wiki, Golden Cookie](https://cookieclicker.wiki.gg/wiki/Golden_Cookie)
- Distribución de espera: P(t)=1-exp(-5t^6/(6T^5)), no uniforme (muy concentrada hacia el final). — [Spawning mechanism](https://cookieclicker.wiki.gg/wiki/Spawning_mechanism)
- Lucky (~40%): menor de 15% del banco o 15 min de CpS (+13 s). Frenzy (~40%): CpS x7 por 77 s (equivale a ~7,5 min extra de producción si se está en Frenzy). Click Frenzy (~3%): clic x777 por 13 s. — mismo wiki.
- Escalado con mejoras: Lucky Day y Serendipity dividen a la mitad los tiempos y duplican la duración en pantalla; Get lucky duplica duración del efecto; Golden Goose Egg x0,95 en tiempos; etc. — mismo wiki.
- Egg Inc: drones dan huevos de oro (3/6/12 regulares; 12/48 elite) con mejoras de frecuencia (+100% con un artefacto). REPORTE/garbled — [Egg Inc wiki](https://egg-inc.fandom.com/wiki/Grain_Silo) (vía búsqueda)

### Inferences
- Producción de un golden cookie por spawn: 15 min / ~7,5 min de espera media = hasta ~200% de la producción en la franja máxima; Frenzy 77 s x 6 extra por 7,5 min de espera = ~100% extra. O sea, Cookie Clicker deja que las cookies activas sumen del orden de +100% al ingreso (inferencia mía, no un dato publicado).
- Cosmogenesis: 22 s cada 45 s = ~49% de un ingreso de base por fenómenos si se cobraran todos, lo cual es notablemente más generoso que el techo de ~35% observado en jugador atento (porque no se cobran todos). Referencia: Cookie Clicker paga eventos más grandes y más raros; el riesgo del diseño de eventos chicos y frecuentes es que se vuelva clic compulsivo.
- Hacer que los eventos escalen con mejoras (frecuencia/duración/valor) es el patrón estándar.

### Gaps
- No hallé fuentes sobre hadas/cofres de otros juegos (Realm Grinder fairies, Tap Titans, Cell to Singularity) ni datos de Egg Inc en segundos de producción.

## 5. Patrones de sesión

### Takeaway
Los idles promediaron ~5 sesiones/día de ~8 min (GameAnalytics, 2020, datos viejos); los diseñadores asumen check-ins cada pocas horas y una sesión larga nocturna. Los números de 2024-25 son genéricos del móvil, no idle.

### Cited Findings
- Idle: ~5,3 sesiones/día, ~8 min por sesión, DAU/MAU 18% (vs hypercasual 4,6 sesiones, 4,5 min, 10,5%). DATO GameAnalytics 2020 — [Game World Observer](https://gameworldobserver.com/2020/12/22/gameanalytics-names-benchmark-engagement-metrics-idle-games)
- Top 10% idle: D1 45,55%, 5,82 sesiones; top 25%: D1 39,40%, 5,03 sesiones. — [GameAnalytics](https://www.gameanalytics.com/blog/how-to-keep-players-engaged-and-coming-back-to-your-idle-game)
- Benchmarks generales 2024: sesión media top 25% 8-9 min (mediana 5-6), ~4 sesiones/día (midcore 6-7), D1 top 25% 31-33% iOS / 25-27% Android. — [GameAnalytics 2025 Benchmarks](https://gamedevreports.substack.com/p/gameanalytics-mobile-gaming-benchmarks)
- Eric Guan (OPINIÓN): primera sesión 15-60 min; luego el compromiso decae de ~cada hora a un par al día a ~semanal; timers escalonados (20 min, 5 h, 2 días) para cada patrón; check-ins típicos: cada 15 min (pestaña abierta) o ocasionales (baño, antes de dormir). — [Substack](https://ericguan.substack.com/p/idle-game-design-principles)
- Pecorella: "log in, gastar todo, salir, volver en unas horas". — [Slides GDC](https://www.slideshare.net/slideshow/idle-chatter-gdc-2016-59734260/59734260)

### Inferences
- Un tope de 8 h cubre una noche; para el jugador de 3-5 check-ins/día un tope efectivo de 2-4 h ya es el que importa. La eficiencia debería premiar volver cada pocas horas más que el tope.
- Un evento cada ~45 s en una sesión de ~8 min equivale a ~10 eventos por sesión; con 5 sesiones, ~50 eventos/día potenciales.

### Gaps
- No hay benchmarks idle-específicos posteriores a 2020 hallados; no se hallaron estudios sobre anuncios "x2 al volver" (tasas de aceptación, ingresos) en esta pasada.
