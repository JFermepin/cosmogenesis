# Prestige y balance toque vs automatización en idles

## 1. Fórmulas de moneda de prestigio y regla de "cuándo resetear"

### Takeaway
Casi todas las fórmulas de prestigio son raíces fraccionarias (no logaritmos): AdCap p=150·√(c/1e15), Cookie Clicker ∛(c/1e12), Egg Inc (c/1e6)^0.14, Realm Grinder cuadrática inversa. Duplicar la moneda cuesta ~3-4x (AdCap, Realm Grinder), ~8x (Cookie Clicker) o ~128x (Egg Inc) la ganancia de la corrida previa. Eso fija cuánto más larga debe ser cada corrida y qué tan "plano" es el incentivo a seguir jugando.

### Cited Findings
- Fórmulas de Pecorella (Math of Idle Games III): Realm Grinder p=(√(1+8·c_max/1e12)−1)/2; AdCap p=150·√(c_vida/1e15); Cookie Clicker p=∛(c_vida/1e12); Egg Inc Δp=(c_corrida/1e6)^0.14 (~exponente 1/7) — [Game Developer, Math of Idle Games III](https://gamedeveloper.com/design/the-math-of-idle-games-part-iii)
- Para duplicar la moneda se necesita: ~4x los ingresos máx. previos (Realm Grinder), ~3-4x lifetime (AdCap), ~8x (Cookie Clicker), ~128x (Egg Inc) — [Game Developer III](https://gamedeveloper.com/design/the-math-of-idle-games-part-iii)
- Sistemas basados en lifetime (Cookie Clicker, AdCap) permiten resetear en el mismo punto repetidamente y ganar algo (cada vez menos); sistemas basados en "esta corrida" (Egg Inc, Clicker Heroes) dan lo mismo si repetís el mismo punto, y su curva plana hace óptimo no avanzar mucho más allá de cierto punto — [Game Developer III](https://gamedeveloper.com/design/the-math-of-idle-games-part-iii)
- Pecorella: "log" suele ser un malentendido; la mayoría usa exponentes fraccionarios; Clicker Heroes es la excepción — [Game Developer III](https://gamedeveloper.com/design/the-math-of-idle-games-part-iii)
- Pecorella: los jugadores resetean al llegar a hitos y siguen por un tramo rápido, así que los modelos de punto fijo de reset son inexactos; recomienda variar los ciclos (multiplicadores, ritmo de mejoras, ganancia de moneda) para progresión "bumpy" — [Game Developer III](https://gamedeveloper.com/design/the-math-of-idle-games-part-iii)
- Prestigio sirve a dos fines: efecto "escalera" y mantener los números en rango manejable para afinar mejoras — [Game Developer III](https://gamedeveloper.com/design/the-math-of-idle-games-part-iii)
- Cookie Clicker: nivel de prestigio = ∛(cookies totales/1e12) − prestigio actual; 1 Heavenly Chip por nivel (1:1); cada nivel +1% CpS aditivo — [Cookie Clicker Wiki, Prestige](https://cookieclicker.wiki.gg/wiki/Prestige)
- Cookie Clicker: primer hito de ascensión a ~365 chips (compra Legacy, dragón, Heavenly Cookies, ranura permanente); segundo hito ~2.185 prestigio — [Cookie Clicker Wiki, Prestige](https://cookieclicker.wiki.gg/wiki/Prestige)
- AdCap: guía de jugadores sugiere esperar a tener "doble o triple dígito" de ángeles; apuntar a 5-10x más ángeles en cada reinicio; esperar 1-2 h tras un gran multiplicador global — [Level Winner](https://www.levelwinner.com/adventure-capitalist-strategy-guide-5-tips-to-get-more-angel-investors/) (guía de terceros, opinión)
- Regla práctica de jugadores (Revolution Idle): resetear cuando la mejora del multiplicador de prestigio es 10x a 1000x; si llegar a 100x tarda 1 h, probablemente no conviene — [Steam Revolution Idle](https://steamcommunity.com/app/2763740/discussions/0/6955341154010347761) (opinión de foro)
- Clicker Heroes: 1 Hero Soul por cada 2.000 niveles acumulados de héroes en la corrida; Ancient Souls (transcendencia) = floor(5·log10(souls sacrificadas)) — [Blog oficial Clicker Heroes](https://blog.clickerheroes.com/clicker-heroes-hero-souls-complete-guide-to-power-up/), [Ancient Souls](https://blog.clickerheroes.com/ancient-souls-per-transcension-how-to-maximize-your-gain/)
- Egg Inc: Prophecy Egg sube +5% el bono de Soul Eggs; en late-game muchos solo prestigian en eventos 2x/3x; el prestigio se desbloquea al completar la primera misión de soul eggs — [Egg Inc Wiki, Egg of Prophecy](https://egg-inc.fandom.com/wiki/Egg_of_Prophecy?oldid=7373), [Touch Tap Play](https://www.touchtapplay.com/egg-inc-how-to-prestige/)
- Antimatter Dimensions: infinito al llegar a 1.8e308 antimateria; eternidad a 1e308 IP; la guía de la wiki estima la "Introduction Era" en 8 h a 2 días; logros con "infinito en <2 h" — [AD Wiki Guide](https://antimatter-dimensions.fandom.com/wiki/Guide) (solo vía snippet de búsqueda; la página no pudo leerse)
- AD: el progreso offline suele llevar solo hasta el siguiente prestigio — [Steam AD](https://steamcommunity.com/app/1399720/discussions/0/3770109979122515568) (snippet)

### Inferences
- Con exponente 1/3 o 1/2, "duplicar la moneda" exige 4-8x de progreso: para un juego de 7 resets con corridas de 8-60 min, una fórmula tipo raíz cuadrada (≈4x por duplicación) hace que cada reset sea perceptible sin alargar demasiado; ∛ o 0.14 alargaría mucho.
- Un reset basado en "máximo/corrida actual" evita farmear resets repetidos en el mismo punto, a costa de curva plana; con solo 7 resets fijos al final del juego, un diseño por hitos/umbral de contenido (no moneda infinita) es más adecuado que un Δp infinito. (Inferencia mía, no hay fuente directa.)

### Gaps
- No pude leer el texto completo de Part III con el reparto exacto de la regla "resetear cuando la ganancia duplica el total"; solo el resumen anterior.
- No encontré la fórmula de AdCap en fuentes distintas a Pecorella; el 2% de bono por ángel no lo pude verificar.
- Sin datos fiables de duración de la primera corrida en AdCap, Egg Inc, Realm Grinder, NGU Idle, Trimps, Magic Research, Cell to Singularity (las búsquedas no devolvieron cifras citables). La ascensión Cookie Clicker no tiene tiempo en reloj en la wiki. El "primer infinito" de AD solo se acota con "<2 h" como logro y "8 h–2 días" para la era introductoria.
- Cuántos resets hay antes de completar contenido por juego: no hallado con fuentes.

## 2. Trampas del prestigio y repetición rápida de contenido conocido

### Takeaway
Las quejas típicas: el prestigio temprano que da poco, el inicio lento de cada corrida, y los multiplicadores que escalan demasiado rápido. La mitigación habitual es dar impulso al inicio de cada corrida y hacer que el primer reset sea alcanzable y notable.

### Cited Findings
- Jugadores: "el inicio de cada prestigio es lento y aburrido", piden un impulso al comienzo de cada corrida; tras maximizar el árbol, los prestigios posteriores resultan menos gratificantes — [itch.io hilo de feedback](https://itch.io/t/5446445/feedback-prestige-loop-accelerates-to-endgame-levels-at-3-prestige-points) y posts relacionados (opiniones de foro, resumidas por buscador)
- Un desarrollador admite que multiplicadores de prestigio que escalan demasiado pronto/agresivo llevan a números enormes y progreso estancado — [itch.io feedback](https://itch.io/t/5446445/feedback-prestige-loop-accelerates-to-endgame-levels-at-3-prestige-points)
- Cookie Clicker: la primera ascensión compra Legacy a 1 chip y Heavenly Cookies a 3 chips, es decir mejoras baratas al inicio hacen que el primer reset ya sea útil — [Cookie Clicker Wiki](https://cookieclicker.wiki.gg/wiki/Prestige)
- Pecorella: variar los ciclos; mapear interacciones entre generadores y considerar varias monedas de prestigio — [Game Developer III](https://gamedeveloper.com/design/the-math-of-idle-games-part-iii)
- Offline: Egg Inc limita a 2 h de offline según Pecorella — [Game Developer III](https://gamedeveloper.com/design/the-math-of-idle-games-part-iii)

### Inferences
- Para el juego (universos de 8-60 min tras la primera hora): bonos de arranque (autocompra, generadores iniciales, "memoria" de mejoras) y desbloqueos automáticos de lo ya conocido son la herramienta estándar contra el grind; el primer reset debe dar un salto claramente visible (>=10x en la práctica de jugadores) y no una moneda irrisoria.
- Los muros de moneda de prestigio (contenido bloqueado hasta N) funcionan como el hito de 365 chips de Cookie Clicker si el hito es visible y alcanzable con 1-2 corridas.

### Gaps
- No hay datos cuantitativos sobre duración objetivo de corridas "de repetición" en juegos concretos ni encuestas de abandono por prestigio.
- Poco material formal (postmortems) sobre "memoria" y auto-desbloqueos; lo anterior viene de foros y de inferencia.

## 3. Toque/click vs automatización

### Takeaway
En el género el click empieza como la fuente principal y se automatiza; no hallé estadísticas fiables de qué % del ingreso representa el click. Hay una tensión de opinión: automatizar es la norma, pero un diseñador sostiene que el juego activo debe seguir ganando al pasivo.

### Cited Findings
- Los idles arrancan con una acción repetida que genera recurso, y las mejoras la automatizan; es el patrón central del género — [Wikipedia, Incremental game](https://www.wikipedia.org/wiki/Idle_game) (vía snippet de búsqueda)
- Cookie Clicker: Thousand Fingers suma +0,1 cookies por click por cada edificio no-cursor; tiers posteriores multiplican su efecto x5, x10 y x20; estos bonos entran a CpC, no a CpS — [Cookie Clicker Wiki, Cookies per Click](https://cookieclicker.fandom.com/wiki/Cookies_per_Click) (vía snippet)
- Anécdota: en una partida, el click fue ~1,5% de la producción total de cookies — [Straight Dope](https://boards.straightdope.com/t/so-ive-found-the-most-addicting-game-that-exists-on-the-internet-no-seriously/669356?page=33) (anecdótico, 1 jugador)
- Egg Inc: Pecorella señala que su diseño empuja a más juego activo y reduce la influencia del tiempo — [Game Developer III](https://gamedeveloper.com/design/the-math-of-idle-games-part-iii)
- Regla de un diseñador: el juego activo debe ir por delante del pasivo (más rápido al gestionar activamente) — [Patreon Subpixel, 10 rules](https://www.patreon.com/Subpixel/posts/10-rules-for-160530914) (solo vía snippet; opinión de un diseñador)
- Pecorella (Part I): una estrategia de compra óptima sería "demasiado micromanage" para un humano, por eso se compra en lotes (múltiplos de 100) — [Game Developer I](https://gamedeveloper.com/design/the-math-of-idle-games-part-i)

### Inferences
- Escalar el toque como % de la producción (idea de Cookie Clicker/Clicker Heroes, donde el click escala con DPS/CpS) mantiene el tap "vivo" sin que sea la fuente dominante; un tap fijo se vuelve irrelevante en pocos minutos. Esto es inferencia; no tengo cifras citables del % típico.
- Para móvil, boosts temporales activados por toque o eventos (estilo golden cookies) son la forma habitual de dar peso al tap; no pude citar fuente concreta de tasas.

### Gaps
- Sin datos citables de % de ingreso por click temprano vs tardío en ningún juego (solo una anécdota de 1,5%).
- No pude confirmar los upgrades de "% de CpS por click" de Cookie Clicker (Plastic mouse +1%, etc.) ni la mecánica de click de Clicker Heroes: las páginas dieron 402/403 o el buscador no los devolvió.
- Sin consejo explícito de GDC/postmortem sobre "la automatización debe reemplazar el trabajo manual".

## 4. Crecimiento de costos e hitos de multiplicador

### Takeaway
AdCap: coste_n = base·r^poseídos con r=1,07 para el primer generador; producción x2 en 25 y 50 poseídos (acumulables). El coste exponencial contra producción lineal da ingresos que superan los costos al inicio y costos prohibitivos después, lo que obliga al prestigio.

### Cited Findings
- cost_next = cost_base × r^owned; compra en lote: b·r^k(r^n−1)/(r−1); máximo comprable = floor(log_r(c(r−1)/(b·r^k)+1)) — [Game Developer I](https://gamedeveloper.com/design/the-math-of-idle-games-part-i)
- Lemonade Stand de AdCap: r=1,07; costo base ~4 (3,738 porque el primero es gratis); producción base 1,67/s; con 10 poseídos costo ≈7,87 y producción ≈16,7/s — [Game Developer I](https://gamedeveloper.com/design/the-math-of-idle-games-part-i)
- Hitos: producción x2 a los 25 y a los 50 poseídos, acumulables — [Game Developer I](https://gamedeveloper.com/design/the-math-of-idle-games-part-i)
- Ejemplo del modelo de la Parte III: multiplicadores a 300, 400 y 500 generadores con x16 a 500; corrida inicial de 120 min — [Game Developer III](https://gamedeveloper.com/design/the-math-of-idle-games-part-iii)

### Inferences
- El rango 1,07-1,15 que mencionó el encargo no aparece en el texto de la Parte I (solo 1,07 para el generador 1; los demás coeficientes están en imágenes). No lo cito como dato.
- Los hitos x2 a 25/50/100 hacen que el crecimiento percibido sea escalonado y premian comprar hasta el siguiente hito; son la palanca principal para ajustar el ritmo por era sin tocar la curva de costos.

### Gaps
- Coeficientes de costo de los demás generadores de AdCap (images en el artículo) y rango 1,07-1,15 general: sin fuente texto.
- El hito x2 a 100 y las tablas por generador: no verificados.

## Notas generales de calidad de fuentes
- Varias búsquedas devolvieron resúmenes (snippets) sin poder abrir la página (Patreon 403, wikis fandom 402); marcado "vía snippet". El buscador mostró páginas de terceros de baja calidad (SEO) que no cité, y una guía de PocketGamer con un ejemplo aritmético erróneo para Cookie Clicker (ignorado; vale la fórmula de la wiki).
- Nada de lo anterior es de 2026 específicamente; son fuentes del género estables (2016-2022).
