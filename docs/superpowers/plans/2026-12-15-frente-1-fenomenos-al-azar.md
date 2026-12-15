# Fase 6b · Frente 1 — Fenómenos al azar (ampliación del cierre)

**Objetivo:** que los fenómenos se sientan aleatorios: a veces dos casi juntos, a veces un rato largo sin ninguno. La mejora "Frecuencia de fenómenos" (Singularidades, ya existe) los hace más seguidos y, por eso mismo, más veces simultáneos.

**Pedido y aprobado por el autor** el 2026-12-15, después de probar el frente en el celular.

## Diseño

### Reglas
- Cada fenómeno llega **por su cuenta**: el próximo se programa cuando aparece uno, no cuando se va. Ya no importa si el anterior se cazó.
- La espera sale de una distribución exponencial con media `intervalSeconds` × mejora de frecuencia: `-ln(1 - u) × media`, acotada a [`minDelaySeconds`, `maxDelayFactor` × media]. `u` es el pseudoaleatorio determinista de hoy (`phenomenonRandom(crunches, phenomenaSeen)`): el engine sigue puro y los tests, reproducibles.
- El **primer fenómeno de cada universo** llega a los `firstDelaySeconds`: quien compra la mejora tiene que ver enseguida qué compró.
- Como mucho `maxVisible` a la vez. Si toca uno y no hay lugar, ese se pierde y se programa el siguiente.
- Cada uno vive sus `visibleSeconds` y se va solo. Cazar uno no toca a los demás ni cambia cuándo llega el próximo.
- Comprar la mejora de fenómenos de una era nueva no echa a los que están a la vista: los próximos salen de la era nueva.
- Lugares: la zona se divide en cuatro cuadrantes (`PHENOMENON_SLOTS = 4`); cada fenómeno ocupa uno libre, al azar, y su punto exacto sale de su id dentro del cuadrante. El cuadrante se guarda en el fenómeno: cazar uno no mueve a los otros.
- Sin cambios: era que los genera (`phenomenaEra`), premio, sin fenómenos offline, conteo por era.
- **Al volver de un salto** (un tick mayor que `visibleSeconds`, o una ausencia offline): los visibles se van y el próximo **conserva la espera que le faltaba**: `próximo_nuevo = ahora_después + max(minDelaySeconds, próximo - ahora_antes)`. Así las sesiones cortas suman en vez de reprogramar siempre la misma espera. Sin un próximo válido se programa como siempre. El offline no crea ni gasta fenómenos: `phenomenaSeen` no cambia. `phenomenaSeen` por encima de 2^52 se rechaza (carga como 0).

### Números (`PHENOMENON`)
`intervalSeconds: 45` (ahora es la media), `minDelaySeconds: 2`, `maxDelayFactor: 3`, `firstDelaySeconds: 10`, `maxVisible: 3`, `visibleSeconds: 10`, `rewardSeconds: 22`. `jitter` desaparece.

Prototipo en una copia del engine, sin crunch, a 1 s por paso y sin `firstDelaySeconds` (cazando 1 de 2; entre paréntesis, hoy): era 2 a 11,1 min (11,1), estelar 70,8 (70,7), planeta 77,3 (78,1). Espera mediana 36 s, 10 % de menos de 6 s, 10 % de más de 117 s, tope 135 s. Cazando todos: planeta 68,1 min (66,6).

### Estado
```ts
export interface ActivePhenomenon {
  era: EraId;
  appearedAt: number;
  /** Número de orden en el universo (`phenomenaSeen` al aparecer): lo identifica. */
  n: number;
  /** Cuadrante que ocupa, 0..PHENOMENON_SLOTS - 1. Dos visibles nunca comparten. */
  slot: number;
}
// stats
phenomena: readonly ActivePhenomenon[]; // por orden de aparición
nextPhenomenonAt: number | null;
phenomenaSeen: number;
```
`catchPhenomenon(state, n)` caza ese; misma referencia si no está, venció o su era no está abierta.

El guardado sigue en v3 (no se publicó): `stats.phenomena` reemplaza a `stats.phenomenon`. Un guardado con el campo viejo carga sin fenómenos visibles. Cada elemento se valida por separado y el que no tiene sentido se descarta (era desconocida, tiempo inválido o futuro, `n` o `slot` fuera de rango, `n` o `slot` repetido, más de `maxVisible`): nunca invalida el slot.

## Tareas (secuenciales, un commit cada una, `jest` y `tsc` verdes en todas)

### E1 · Engine, guardado y simulador
Archivos: `src/engine/{state,phenomena,validate,tick,offline,prestige}.ts`, `content/balance.ts`, `sim/policy.ts` y quien lo use, `src/persistence/serialize.ts` y su fixture v3, `src/store/{game-store,use-game-loop}.ts`, tests.
- Reglas y números de arriba. `advancePhenomena` devuelve la misma referencia si no cambia nada (corre en cada tick) y no puede crear más de un fenómeno por llamada.
- `nextPhenomenonAt` más lejos que la espera máxima posible se reprograma, como hoy.
- Políticas del simulador por fenómeno: `(p: ActivePhenomenon) => boolean`; "1 de 2" caza los de `n` impar.
- Para que compile, lo visual usa por ahora el primero de la lista; E2 y E3 lo completan.
- Tests: determinismo; media, mínimo y máximo de la espera sobre muchas muestras; que existan simultáneos y huecos largos; tope de visibles; cuadrantes distintos; cazar uno no altera a los otros ni al próximo; primero a los 10 s; comprar la mejora nueva no echa a los visibles; guardado ida y vuelta con 3 y con datos corruptos; Big Crunch y offline.
- `npm run balance`: las guardas no se aflojan. Si alguna falla, parar y reportar. Commitear el reporte regenerado.

### E2 · Shader y renderer: hasta 4 lugares
Archivos: `src/visuals/cosmos/scene-shader.ts`, `layers/phenomenon.ts`, `renderer.ts`, `types.ts`, `src/visuals/phenomenon-spot.ts`, tests (incluido `scene-shader-compile.test.ts`).
- `phenA` y `phenB` pasan a arreglos de 4 (`uniform float4 phenA[4]`), un lugar por cuadrante. Las funciones `phenRadius/phenLight/phenShade` reciben sus `float4` por parámetro; bucle de cota constante, sin mezclar int y float. El corte temprano por distancia se mantiene y un lugar vacío no cuesta cuentas de brillo.
- Primero se aplican los fosos de todos (multiplican) y después las luces (suman), para que dos cercanos no se borren. El recorte final no cambia. **El aspecto de un fenómeno solo no cambia**: mismo resultado que hoy.
- **Hecho así:** ocho carriles (`PHEN_LANES = 2 × PHENOMENON_SLOTS`): cuatro vivos y cuatro de estallido, cada uno con su `float4 phenA[8]`/`phenB[8]`, para que un estallido (0,9 s) y un fenómeno nuevo del mismo cuadrante se vean a la vez. Un fenómeno solo da píxeles idénticos al shader anterior (576 casos comparados con CanvasKit). `phenomenonSeed(crunches, n)` es el id visual.
- Un `PhenomenonTrack` por cuadrante, cada uno con su reloj y su estallido. Todo lo resuelto en el frente se conserva: sincronización con el `input` vivo aunque la escena esté congelada, sin retroceder; sin estallido con movimiento reducido; nada en el prólogo.
- `SceneInput.phenomena: readonly ScenePhenomenon[]` reemplaza a `phenomenon`; `ScenePhenomenon` suma `slot`. El evento `phenomenonCaught` suma `slot`.
- `phenomenonSpot(id, slot)`: punto dentro del cuadrante, con un margen entre cuadrantes y los márgenes exteriores de hoy.
- Verificar con el SkSL real (CanvasKit): compila, uno solo se ve igual que antes, tres a la vez se distinguen, en todas las escenas. Dejar un PNG.

### E3 · Caza, botones, vista previa y textos
Archivos: `src/visuals/{scene-input,phenomenon-catch,tap,phenomenon-preview,use-phenomenon-preview}.ts`, `src/screens/universe/cosmos-zone.tsx`, `src/screens/settings/index.tsx`, `src/screens/constants/frequency-row.tsx`, i18n, spec, tests.
- Un toque caza **uno**: el más cercano entre los que tienen el dedo dentro de `PHENOMENON_HIT_DP`. Lo que se ve es lo que se caza, con la misma regla única.
- Un botón accesible por fenómeno visible, cada uno caza el suyo; claves estables. Un anuncio por fenómeno nuevo, una sola vez.
- `sameSceneInput` compara la lista de ids: aparecer o irse uno cambia la escena; el paso del tiempo no.
- Vista previa en Ajustes (desarrollo): las tres de hoy y una nueva, "Varios a la vez", con los tres tipos en cuadrantes distintos. No tapa a uno real.
- La fila de frecuencia dice que el tiempo es en promedio y que pueden coincidir varios. Actualizar el spec del frente (sección 3: reglas, valores, estado, API y frecuencia).

## Revisión
Cumplimiento y calidad después de cada tarea; calidad con `opus` en las tres (guardado, shader y ciclo de vida). Al final, prueba del autor en el celular: cambia el shader, así que hay que estar atento a un cosmos en blanco.
