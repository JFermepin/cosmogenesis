import { PHENOMENON_SLOTS, type EraId } from '@/engine';

/** Escena de cada era en el shader. */
export const SCENE_IDS: Readonly<Record<EraId, number>> = {
  quantum: 0,
  nucleosynthesis: 1,
  stellar: 2,
  planet: 3,
};

/** Aristas, luces de estrellas y floats de la telaraña de `darkAges` (ver `webEdges`, `webLit`, `webA`). */
export const WEB_EDGES = 12;
export const WEB_LIGHTS = 9;
/** Floats de `diskA`, el último bloque de uniformes (la transición `disk`). */
export const DISK_UNIFORM_FLOATS = 4;
/** Floats de `bangA` y `bangB`, el último bloque (el vacío agrietado, el destello y el temblor del Big Bang). */
export const BANG_UNIFORM_FLOATS = 6;
/** Floats de `crunchA`, el último bloque (el remolino, el rojo y la luz del Big Crunch). */
export const CRUNCH_UNIFORM_FLOATS = 4;
/** Floats del bloque de capas por mejora (`layerA`, `layerB`, `pulseA`, `pulseB`: 4 float4). */
export const LAYER_UNIFORM_FLOATS = 16;
/**
 * Carriles del fenómeno en el shader: uno vivo por cuadrante y, aparte, uno de estallido por
 * cuadrante (los primeros `PHENOMENON_SLOTS` son los vivos; los siguientes, los estallidos). Separar
 * los estallidos deja que uno que dura 0,9 s y un fenómeno nuevo del mismo cuadrante se vean a la vez.
 */
export const PHEN_LANES = PHENOMENON_SLOTS * 2;
/** Floats del bloque del fenómeno (`phenA[]`, `phenB[]`): va entre las capas y las transiciones. */
export const PHEN_UNIFORM_FLOATS = PHEN_LANES * 8;
/** Float de `front`, el último uniforme (el frente de onda cuántica a nucleosíntesis de `cooling`). */
export const FRONT_UNIFORM_FLOATS = 1;
export const UNIFORM_COUNT =
  12 +
  18 +
  18 +
  LAYER_UNIFORM_FLOATS +
  PHEN_UNIFORM_FLOATS +
  8 +
  WEB_EDGES * 4 +
  WEB_LIGHTS * 3 +
  2 +
  DISK_UNIFORM_FLOATS +
  BANG_UNIFORM_FLOATS +
  CRUNCH_UNIFORM_FLOATS +
  FRONT_UNIFORM_FLOATS;

/**
 * Las capas usan un reloj que da la vuelta cada `LAYER_TIME_PERIOD` segundos (el tiempo sin límite
 * hace perder precisión a `sin(dot())` en las GPU móviles). Las frecuencias de los senos son
 * múltiplos exactos de 2π / período, así que la vuelta no se nota; las de `fract`/`floor` (espuma y
 * rayos) dividen al período.
 */
export const LAYER_TIME_PERIOD = 1200;
/** Frecuencia (rad/s) de `m` ciclos por período, como texto para el SkSL. */
const cycles = (m: number): string => ((2 * Math.PI * m) / LAYER_TIME_PERIOD).toFixed(5);

/** Dirección de la banda de galaxias (estelar): la comparten el shader y los puntos de la capa. */
export const BAND_ANGLE = -0.6;
export const BAND_DX = Math.cos(BAND_ANGLE);
export const BAND_DY = Math.sin(BAND_ANGLE);

/** Los uniformes en orden, para el test que lo verifica contra el SkSL. */
export const UNIFORM_ORDER = [
  'width',
  'center',
  'phase',
  'heat',
  'crunch',
  'scene',
  'fog',
  'fromScene',
  'fromFog',
  'dissolve',
  'glow',
  'palette',
  'fromPalette',
  'layerA',
  'layerB',
  'pulseA',
  'pulseB',
  'phenA',
  'phenB',
  'fxA',
  'fxB',
  'webEdges',
  'webLit',
  'webA',
  'diskA',
  'bangA',
  'bangB',
  'crunchA',
  'front',
] as const;

/** Índice del primer float de `layerA`: las capas van antes de las transiciones, que se limpian en cada frame. */
export const LAYER_UNIFORM_AT = 12 + 18 + 18;
/** Índice del primer float de `phenA`: lo escribe el renderer en cada frame (todo en 0, nada). */
export const PHEN_UNIFORM_AT = LAYER_UNIFORM_AT + LAYER_UNIFORM_FLOATS;
/** Índice del primer float de `fxA` en el arreglo de uniformes. */
export const FX_UNIFORM_AT = PHEN_UNIFORM_AT + PHEN_UNIFORM_FLOATS;
/** Índice del primer float de `diskA`. */
export const DISK_UNIFORM_AT =
  UNIFORM_COUNT -
  DISK_UNIFORM_FLOATS -
  BANG_UNIFORM_FLOATS -
  CRUNCH_UNIFORM_FLOATS -
  FRONT_UNIFORM_FLOATS;
/** Índice del primer float de `bangA`. */
export const BANG_UNIFORM_AT =
  UNIFORM_COUNT - BANG_UNIFORM_FLOATS - CRUNCH_UNIFORM_FLOATS - FRONT_UNIFORM_FLOATS;
/** Índice del primer float de `crunchA`. */
export const CRUNCH_UNIFORM_AT = UNIFORM_COUNT - CRUNCH_UNIFORM_FLOATS - FRONT_UNIFORM_FLOATS;
/** Índice de `front`, el último float. */
export const FRONT_UNIFORM_AT = UNIFORM_COUNT - FRONT_UNIFORM_FLOATS;

/**
 * Las cuatro escenas del prototipo en SkSL, con tramado Bayer 4×4 sobre 6 niveles de la paleta
 * de la era. Cada fragmento es un píxel gordo de la superficie chica. Durante una disolución, las
 * celdas cuyo umbral Bayer supera el avance siguen mostrando la escena vieja con su paleta.
 * SkSL no deja indexar un array con un valor calculado: de ahí el bucle para elegir el color.
 *
 * La escena -1 es el vacío del prólogo (antes del Big Bang). Uniforms, en este orden: width, center (x, y), phase, heat, crunch, scene, fog, fromScene,
 * fromFog, dissolve, glow, palette (6 × rgb), fromPalette (6 × rgb), layerA, layerB, pulseA, pulseB,
 * phenA, phenB, fxA, fxB, webEdges, webLit, webA, diskA, bangA, bangB, crunchA.
 *
 * `layerA`, `layerB`, `pulseA` y `pulseB` son las capas por mejora (todo en 0, nada): las capas
 * modulan el propio fondo. layerA = (espuma, enfriamiento, nubes de gas, banda de galaxias) y
 * layerB = (escena a la que pertenecen, tiempo, rayos, polvo dorado); `pulseA` y `pulseB` son dos
 * pulsos (x, y, avance 0..1, fuerza): en la escena 0 son los ecos de un toque y en la 3 los
 * destellos de kilonova. Solo se aplican a la escena `layerB.x` (así una disolución entre eras no
 * mezcla las capas de una con la otra). Los números de cada capa están en `cosmos/layers`.
 *
 * `phenA[]` y `phenB[]` son los fenómenos del frente 1 (todo en 0, nada), `PHEN_LANES` carriles de
 * cada uno (primero los `PHENOMENON_SLOTS` vivos, uno por cuadrante, y después sus estallidos): phenA =
 * (x, y en celdas, vida 0..1, estallido 0..1) y phenB = (escena a la que pertenece, tipo, radio en
 * celdas, segundos desde que apareció o desde el estallido). En la memoria de uniformes primero van
 * los `PHEN_LANES` phenA y después los `PHEN_LANES` phenB. Tipo 0: burbuja de espuma cuántica; 1:
 * destello de fusión; 2: nube que colapsa. Iluminan el propio fondo de su escena, como las capas.
 *
 * `fxA` y `fxB` son el fondo de las transiciones (en 0, la escena de siempre): fxA = (pulso de
 * brillo, radio de la onda, fuerza de la onda, oscurecimiento) y fxB = (calor, x e y del impacto, sol).
 * `cooling` usa todo; `darkAges` solo el pulso (la inundación de luz) y el oscurecimiento.
 *
 * `webEdges`, `webLit` y `webA` son la telaraña de `darkAges` (todo en 0, nada): 12 aristas (x1, y1,
 * x2, y2), 9 luces de estrellas (x, y, segundos desde que se encendió; 0 = apagada) y (crecimiento,
 * brillo). El arco y el escalonado de las aristas replican a `edgeX`/`edgeY`/`edgeGrowth` de
 * `sequences/dark-ages.ts`: si uno cambia, cambia el otro.
 *
 * `diskA` es el fondo de `disk` (todo en 0, nada): (zoom, brillo del anillo de polvo, tamaño del
 * anillo en unidades de ancho, brasa). El zoom oscurece los bordes y enciende el centro (la estrella
 * joven); el anillo es una elipse (aplastada 0,27) que gira; la brasa es un resplandor rojo vivo que
 * se enfría. Los choques de los grumos usan la onda de `fxA` y `fxB` (como los golpes de `cooling`).
 *
 * `bangA` es el vacío agrietado y el destello del Big Bang (todo en 0, nada): (avance de las grietas,
 * brillo de las grietas, blanco, apagón del vacío). Las grietas son los bordes de una red de Voronoi que
 * crece desde el punto; el blanco inunda la pantalla tramado (una celda es blanca si el valor supera su
 * umbral Bayer: con 1 o más, toda); el apagón deja el vacío en negro sin tocar la escena real, que ya
 * puede estar debajo. `bangB` (dx, dy) es el temblor: desplaza todo el contenido de la escena en celdas
 * enteras (el tramado queda fijo a la pantalla). La onda y el pulso del vacío usan `fxA` y `fxB` (como los golpes de `cooling`), y
 * la caída del colapso usa `crunch` (el vacío se contrae hacia el punto).
 *
 * `crunchA` es el fondo del Big Crunch (todo en 0, nada): (giro, estiramiento, rojo, luz). El giro y el
 * estiramiento muestrean el fondo girado y más lejos del centro (más giro cerca del centro), así toda
 * la escena se contrae en remolino hacia el punto; el rojo tiñe la paleta de la era; la luz es un
 * punto cada vez más chico y brillante en el centro. Las ondas que convergen y el oscurecimiento
 * (hasta el negro del silencio) usan `fxA` y `fxB` (como los golpes de `cooling`).
 *
 * `front` (0 = nada) es el frente de onda de `cooling`: su radio, en anchos, desde el centro. Dentro
 * del frente el fondo es la nucleosíntesis (con `fromPalette`); por delante sigue la cuántica (con
 * `palette`); el borde es un anillo brillante tramado. El renderer deja `scene` en 0 y `dissolve` en 1
 * mientras dura. Con `front` en 0 la escena es la de siempre.
 */
export const COSMOS_SKSL = `
uniform float width;
uniform float2 center;
uniform float phase;
uniform float heat;
uniform float crunch;
uniform float scene;
uniform float fog;
uniform float fromScene;
uniform float fromFog;
uniform float dissolve;
uniform float glow;
uniform float3 palette[6];
uniform float3 fromPalette[6];
uniform float4 layerA;
uniform float4 layerB;
uniform float4 pulseA;
uniform float4 pulseB;
uniform float4 phenA[${PHEN_LANES}];
uniform float4 phenB[${PHEN_LANES}];
uniform float4 fxA;
uniform float4 fxB;
uniform float4 webEdges[12];
uniform float3 webLit[9];
uniform float2 webA;
uniform float4 diskA;
uniform float4 bangA;
uniform float2 bangB;
uniform float4 crunchA;
uniform float front;

float bayer2(float2 p) {
  p = floor(p);
  return fract(p.x * 0.5 + p.y * p.y * 0.75);
}

float nebula(float2 cell, float p) {
  float n = sin(cell.x * 0.09 + p * 0.3)
    + sin(cell.y * 0.12 - p * 0.2 + sin(cell.x * 0.05) * 2.0)
    + sin((cell.x + cell.y) * 0.06 + p * 0.16);
  float v = (n + 3.0) / 6.0;
  return v * v;
}

// Onda de un golpe de cooling: un anillo que se expande desde el impacto.
float coolingRing(float2 cell) {
  float x = (length(cell + 0.5 - fxB.yz) / width - fxA.y) / 0.07;
  return fxA.z * exp(-x * x);
}

// Telaraña de darkAges: cuánto ilumina el filamento (arco que crece desde sus nudos) a la celda p.
float webGlow(float2 p) {
  float g = 0.0;
  for (int i = 0; i < 12; ++i) {
    float4 e = webEdges[i];
    float2 ab = e.zw - e.xy;
    float len2 = dot(ab, ab);
    if (len2 > 0.5) {
      float len = sqrt(len2);
      float t = clamp(dot(p - e.xy, ab) / len2, 0.0, 1.0);
      float near = 1.0 - 2.0 * min(t, 1.0 - t);
      float reach = clamp(webA.x * 1.5 - fract(float(i) * 0.37) * 0.5, 0.0, 1.0);
      if (reach > 0.0 && 1.0 - near <= reach) {
        float side = mod(float(i), 2.0) * 2.0 - 1.0;
        float2 n = float2(-ab.y, ab.x) / len;
        float2 c = e.xy + ab * t + n * (side * 0.12 * len * sin(3.14159 * t));
        // La gravedad tira: el filamento se engrosa y brilla más cerca de los nudos.
        float w = 1.0 + 2.5 * near * near;
        float d = length(p - c);
        g += exp(-d * d / (w * w)) * (0.55 + 0.45 * near);
      }
    }
  }
  return min(g, 1.0);
}

// Cada estrella encendida de darkAges: un anillo que se expande desde su nudo y un halo que se apaga.
float starLight(float2 p) {
  float s = 0.0;
  for (int i = 0; i < 9; ++i) {
    float3 l = webLit[i];
    if (l.z > 0.0) {
      float dist = length(p - l.xy);
      float x = (dist / width - l.z * 0.4) / 0.04;
      s += 0.8 * exp(-x * x) * exp(-l.z * 2.5) + 0.7 * exp(-dist * dist / 18.0) * exp(-l.z * 1.2);
    }
  }
  return s;
}

// Luz de la transición disk en la celda p: el zoom enciende el centro, el anillo de polvo es una
// elipse que gira, y la brasa es un resplandor que se enfría.
float diskLight(float2 p) {
  float2 d = p - center;
  float r = length(d) / width;
  float g = diskA.x * max(0.0, 0.45 - r * 1.5);
  if (diskA.y > 0.0) {
    float q = length(float2(d.x, d.y / 0.27)) / width;
    float x = (q - diskA.z) / 0.07;
    float swirl = 0.65 + 0.35 * sin(atan(d.y, d.x + 0.0001) * 3.0 - phase * 2.0);
    g += diskA.y * exp(-x * x) * swirl;
  }
  g += diskA.w * 0.3 * max(0.0, 1.0 - r * 1.4);
  return g;
}

float hash21(float2 p) {
  return fract(sin(dot(p, float2(127.1, 311.7))) * 43758.5453);
}

// Capa foam (cuántica): burbujas en una grilla de 14 celdas, cada una nace, crece y estalla.
float foamLight(float2 p) {
  float2 g = floor(p / 14.0);
  float2 f = p - g * 14.0;
  float h = hash21(g);
  float h2 = hash21(g + 17.0);
  float2 c = float2(4.0 + 6.0 * h, 4.0 + 6.0 * h2);
  float k = layerB.y * 0.35 + h * 3.0;
  float life = fract(k);
  float alive = (hash21(g + floor(k)) < 0.2 + 0.5 * layerA.x) ? 1.0 : 0.0;
  float x = (length(f - c) - (0.5 + life * 3.5)) / 0.9;
  return 0.45 * alive * (1.0 - life) * exp(-x * x);
}

// Capa echoRings (cuántica): el eco de un toque, dos anillos que se expanden desde donde tocaste.
float echoLight(float2 p, float4 e) {
  if (e.w <= 0.0) return 0.0;
  float d = length(p - e.xy);
  float reach = e.z * 0.34 * width;
  float x1 = (d - reach) / 1.6;
  float x2 = (d - reach * 0.55) / 1.6;
  return e.w * (exp(-x1 * x1) + 0.6 * exp(-x2 * x2));
}

// Capa lightRays (nucleosíntesis): hasta 3 rayos rectos, uno cada ~3 s, que cruzan la escena.
float raysLight(float2 p) {
  float g = 0.0;
  for (int i = 0; i < 3; ++i) {
    float fi = float(i);
    float amp = clamp(layerB.z - fi, 0.0, 1.0);
    if (amp > 0.0) {
      float k = layerB.y / 3.0 + fi / 3.0;
      float cyc = floor(k);
      float a = (hash21(float2(cyc, fi)) - 0.5) * 1.6 + mod(cyc + fi, 2.0) * 3.14159;
      float2 dir = float2(cos(a), sin(a));
      float2 nrm = float2(-dir.y, dir.x);
      float2 start = center - dir * width * 0.6 + nrm * (hash21(float2(fi, cyc)) - 0.5) * width * 0.6;
      float2 rel = p - start;
      float behind = fract(k) * width * 1.4 - dot(rel, dir);
      float side = dot(rel, nrm);
      if (behind > 0.0 && behind < 28.0) {
        g += amp * 0.5 * (1.0 - behind / 28.0) * exp(-side * side / 1.2);
      }
    }
  }
  return g;
}

// Capa gasClouds (estelar): hasta 4 manchas anchas que derivan despacio sobre el negro.
float gasLight(float2 p) {
  float g = 0.0;
  for (int i = 0; i < 4; ++i) {
    float fi = float(i);
    float amp = clamp(layerA.z - fi, 0.0, 1.0);
    if (amp > 0.0) {
      float2 c = center + float2(sin(layerB.y * ${cycles(10)} + fi * 1.7) * 0.35 + (fi - 1.5) * 0.1,
                                 cos(layerB.y * ${cycles(8)} + fi * 2.3) * 0.3) * width;
      float2 d = p - c;
      float r = 0.2 * width;
      g += amp * 0.2 * exp(-dot(d, d) / (r * r)) * (0.75 + 0.25 * sin(layerB.y * ${cycles(57)} + fi));
    }
  }
  return g;
}

// Capa galaxyBand (estelar): una banda diagonal muy tenue al fondo.
float bandLight(float2 p) {
  float2 d = p - center;
  float along = dot(d, float2(${BAND_DX.toFixed(4)}, ${BAND_DY.toFixed(4)}));
  float perp = dot(d, float2(${(-BAND_DY).toFixed(4)}, ${BAND_DX.toFixed(4)}));
  float w = 0.07 * width;
  float body = max(0.0, 1.0 - abs(along) / (0.7 * width));
  return layerA.w * 0.2 * exp(-perp * perp / (w * w)) * body * (0.65 + 0.35 * sin(along * 0.11 + layerB.y * ${cycles(10)}));
}

// Capa kilonovaFlashes (planeta): un destello lejano, un halo y un anillo que se apagan.
float kiloLight(float2 p, float4 e) {
  if (e.w <= 0.0) return 0.0;
  float d = length(p - e.xy);
  float x = (d - (3.0 + 26.0 * e.z)) / 1.3;
  return e.w * (0.7 * exp(-d * d / (14.0 + 60.0 * e.z)) + 0.45 * exp(-x * x));
}

// Capa goldDust (planeta): el anillo de polvo del disco brilla dorado, girando.
float goldLight(float2 p) {
  float2 d = p - center;
  float x = (length(float2(d.x, d.y / 0.27)) - 18.0) / 8.0;
  float swirl = 0.7 + 0.3 * sin(atan(d.y, d.x + 0.0001) * 3.0 - layerB.y * ${cycles(115)});
  return layerB.w * 0.1 * exp(-x * x) * swirl;
}

// Fenómeno (frente 1): una zona del propio fondo que respira y brilla, y estalla al cazarlo. b.y
// elige el tipo: 0 burbuja de espuma, 1 destello de fusión, 2 nube que colapsa. Sin bucles ni enteros: cada carril le pasa sus dos float4.
// Cada tipo tiene su silueta y su movimiento: la burbuja un anillo que late (PHEN_GAIN_RING, solo ella),
// la fusión dos núcleos que chocan y destellan en estrella y la nube dos brazos en espiral.
// Para afinar en el celular: ganancias de luz (PHEN_GAIN_*), ritmos (PHEN_*_RATE), tamaños por tipo
// (PHEN_SCALE_*) y el foso oscuro que recorta al fenómeno contra el fondo (fuerza por tipo, borde
// parejo hasta INNER y suave hasta REACH, ambos en radios). El fondo se recorta a 0.999: el contraste
// sale de foso oscuro más luz.
const float PHEN_GAIN_RING = 1.4;
const float PHEN_RING_WIDTH = 0.9;
const float PHEN_GAIN_VEIL = 0.3;
const float PHEN_GAIN_SPARK = 1.8;
const float PHEN_GAIN_HALO = 0.6;
const float PHEN_GAIN_SWIRL = 1.0;
const float PHEN_GAIN_RAYS = 1.6;
const float PHEN_FUSION_RATE = 2.2;
const float PHEN_CLOUD_RATE = 3.5;
const float PHEN_GAIN_CORE = 1.0;
const float PHEN_MOAT_QUANTUM = 0.6;
const float PHEN_MOAT_OTHER = 0.75;
const float PHEN_MOAT_INNER = 0.5;
const float PHEN_MOAT_REACH = 1.6;
const float PHEN_SCALE_FUSION = 1.5;
const float PHEN_SCALE_CLOUD = 1.6;
const float PHEN_BREATH_BASE = 0.8;
const float PHEN_BREATH_AMP = 0.2;
// Radio visible del tipo, en celdas: fusión y nube son más grandes que la burbuja.
float phenRadius(float4 b) {
  float scale = b.y < 0.5 ? 1.0 : (b.y < 1.5 ? PHEN_SCALE_FUSION : PHEN_SCALE_CLOUD);
  return max(b.z, 1.0) * scale;
}
float phenLight(float2 p, float4 a, float4 b) {
  float2 d = p - a.xy;
  float r = phenRadius(b);
  float dist = length(d);
  // El estallido usa el radio base (sin escalar por tipo): con la escala de la nube ocuparía media
  // pantalla.
  float rb = max(b.z, 1.0);
  // Corte temprano: lo vivo llega a menos de 2 r (rayos de la fusión 1,3 r, cuerpo de la nube 1,1 r),
  // el anillo del estallido a 4 rb, y sus colas son despreciables 12 celdas después.
  if (dist > max(r * 2.0, rb * 4.0) + 12.0) {
    return 0.0;
  }
  float t = b.w;
  float breath = PHEN_BREATH_BASE + PHEN_BREATH_AMP * sin(t * 4.0);
  float g = 0.0;
  if (a.z <= 0.0) {
    // Solo el estallido: no hace falta calcular el brillo vivo.
    g = 0.0;
  } else {
    if (b.y < 0.5) {
      // Burbuja: un anillo fino que late y un velo adentro.
      float xr = (dist - r * breath) / PHEN_RING_WIDTH;
      g = PHEN_GAIN_RING * exp(-xr * xr) + PHEN_GAIN_VEIL * max(0.0, 1.0 - dist / (r * breath));
    } else if (b.y < 1.5) {
      // Fusión: dos núcleos que giran, caen uno sobre el otro y destellan en una estrella de cuatro puntas.
      float apart = abs(cos(t * PHEN_FUSION_RATE));
      float flash = smoothstep(0.25, 0.85, 1.0 - apart);
      float a = t * 1.7;
      float2 o = float2(cos(a), sin(a)) * r * 0.7 * apart;
      float2 s1 = d - o;
      float2 s2 = d + o;
      g = PHEN_GAIN_SPARK * (exp(-dot(s1, s1) / 10.0) + exp(-dot(s2, s2) / 10.0));
      float2 q = abs(d);
      float reach = r * (0.3 + 1.0 * flash);
      float rays = max(0.0, 1.0 - q.x / reach) * exp(-q.y * q.y / 4.0)
        + max(0.0, 1.0 - q.y / reach) * exp(-q.x * q.x / 4.0);
      g += PHEN_GAIN_RAYS * flash * rays + PHEN_GAIN_HALO * flash * exp(-dist * dist / (r * r * 0.12));
    } else {
      // Nube: dos brazos de gas en espiral, con huecos oscuros, que giran y caen hacia un núcleo chico.
      float ang = atan(d.y, d.x + 0.0001);
      float turn = ang * 2.0 + 4.2 * log(dist / r + 0.12) + t * PHEN_CLOUD_RATE;
      float arms = smoothstep(0.1, 0.85, 0.5 + 0.5 * cos(turn));
      float body = 1.0 - smoothstep(r * 0.45, r * 1.1, dist);
      g = PHEN_GAIN_SWIRL * arms * body + PHEN_GAIN_CORE * exp(-dist * dist / (r * r * 0.02));
    }
  }
  float glowV = a.z * g;
  // Estallido: un anillo que se expande y un destello que se apaga.
  float burst = 0.0;
  if (a.w > 0.0) {
    float k = 1.0 - a.w;
    float x = (dist - rb * (1.0 + 3.0 * k)) / (1.5 + 2.0 * k);
    burst = a.w * (0.9 * exp(-x * x) + 0.8 * a.w * exp(-dist * dist / (rb * rb)));
  }
  return glowV + burst;
}

// Foso oscuro de los tres tipos: el fondo se recorta a 0.999 y sumar luz sola no se ve, así que un
// disco más oscuro (parejo hasta INNER radios, suave hasta REACH) separa al fenómeno del fondo. Más
// fuerte en la burbuja cuántica, cuyo campo ya llega al tope. 1.0 es "sin cambio": sin vida visible
// (el estallido no oscurece) o fuera del foso.
float phenShade(float2 p, float4 a, float4 b) {
  if (a.z <= 0.0) {
    return 1.0;
  }
  float r = phenRadius(b);
  float dist = length(p - a.xy);
  float depth = b.y < 0.5 ? PHEN_MOAT_QUANTUM : PHEN_MOAT_OTHER;
  float edge = 1.0 - smoothstep(r * PHEN_MOAT_INNER, r * PHEN_MOAT_REACH, dist);
  return 1.0 - depth * a.z * edge;
}

// Grietas del vacío del prólogo: los bordes de una red de celdas de Voronoi (18 celdas de lado) brillan
// y crecen desde el punto con bangA.x; cada celda nace un poco antes o después. r es la distancia al
// punto en anchos.
float crackLight(float2 p, float r) {
  float2 q = p / 18.0;
  float2 g = floor(q);
  float2 f = q - g;
  float d1 = 9.0;
  float d2 = 9.0;
  float hid = 0.0;
  for (int i = 0; i < 9; ++i) {
    float fi = float(i);
    float2 o = float2(mod(fi, 3.0) - 1.0, floor(fi / 3.0) - 1.0);
    float2 h = float2(hash21(g + o), hash21(g + o + 31.7));
    float d = length(o + h - f);
    if (d < d1) {
      d2 = d1;
      d1 = d;
      hid = hash21(g + o + 7.3);
    } else if (d < d2) {
      d2 = d;
    }
  }
  float edge = (d2 - d1) * 18.0;
  float grow = clamp((bangA.x * 2.0 - r - hid * 0.4) * 5.0, 0.0, 1.0);
  float flicker = 0.75 + 0.25 * sin(phase * 5.0 + hid * 40.0);
  return grow * flicker * exp(-edge * edge / 1.2);
}

// Lo que las capas de la mejora suman al fondo de la escena id.
float layerLight(float id, float2 p) {
  float g = 0.0;
  if (id < 0.5) {
    if (layerA.x > 0.0) g += layerA.x * foamLight(p);
    g += echoLight(p, pulseA) + echoLight(p, pulseB);
  } else if (id < 1.5) {
    g += layerA.y * 0.06;
    if (layerB.z > 0.0) g += raysLight(p);
  } else if (id < 2.5) {
    if (layerA.z > 0.0) g += gasLight(p);
    if (layerA.w > 0.0) g += bandLight(p);
  } else {
    g += kiloLight(p, pulseA) + kiloLight(p, pulseB);
    if (layerB.w > 0.0) g += goldLight(p);
  }
  return g;
}

// Big Crunch: el punto de la escena que se ve en la celda p es uno girado y más lejano al centro (más giro
// cerca del centro), así todo parece caer en espiral hacia él.
float2 crunchWarp(float2 p) {
  float2 d = p + 0.5 - center;
  float rr = length(d) / width;
  float ang = crunchA.x * (1.0 + 1.5 * max(0.0, 1.0 - rr));
  float cs = cos(ang);
  float sn = sin(ang);
  float2 q = float2(d.x * cs + d.y * sn, d.y * cs - d.x * sn);
  return center + q * (1.0 + crunchA.y) - 0.5;
}

// Big Crunch: la luz que se concentra en el centro; cuanto más avanza, más chica y más brillante.
float crunchCore(float2 p) {
  float2 d = p - center;
  float s = width * (0.3 - 0.26 * crunchA.w);
  return crunchA.w * 1.1 * exp(-dot(d, d) / (s * s));
}

// Cuántica, la era más ardiente: plasma turbulento de alta frecuencia que hierve, con grano fino y
// nervioso, un núcleo casi blanco y destellos cortos que crepitan (bloques de 2 x 2 que saltan unas
// seis veces por segundo). Sin estructura: energía pura.
float quantumField(float2 cell, float p) {
  float2 d = cell + 0.5 - center;
  float r = length(d) / width * (1.0 + crunch * 2.5);
  float2 q = d * 0.17;
  float n = sin(q.x * 1.7 + sin(q.y * 2.3 + p * 2.1) * 1.6 + p * 1.3);
  n += sin(q.y * 2.1 - sin(q.x * 1.9 - p * 1.7) * 1.8 - p * 1.1);
  n += 0.6 * sin((q.x + q.y) * 3.4 + sin(r * 9.0 - p * 3.0) * 2.0 + p * 2.6);
  float grain = sin(cell.x * 1.3 + p * 9.0) * sin(cell.y * 1.1 - p * 8.0);
  float v = 0.5 + n * 0.19 + grain * 0.07;
  v = clamp((v - 0.5) * 1.5 + 0.5, 0.0, 1.0);
  float core = max(0.0, 1.0 - r * 2.0);
  v = v * max(0.35, 1.1 - r * 0.9) + core * core * 0.5;
  float tick = mod(floor(p * 4.0), 89.0);
  float2 bc = floor(cell / 2.0);
  float flash = hash21(bc + tick * 1.7) > 0.982 ? 0.55 : 0.0;
  float spark = hash21(bc * 1.7 + tick * 0.9 + 3.1) > 0.9 ? 0.12 : 0.0;
  return v + flash + spark;
}

// Nucleosíntesis, el horno de fusión: un fondo rojo-naranja oscuro lleno de chispas chicas. Cada
// celda de 7 x 7 tiene su propio ciclo (~1,3 s): dos chispas nacen lejos, se acercan una a la otra
// y, al juntarse, destellan (dos núcleos que se funden). Tramado fino, ritmo medio.
float furnaceField(float2 cell, float p) {
  float2 pc = cell + 0.5;
  float r = length(pc - center) / width;
  float base = 0.17 + 0.07 * sin(pc.x * 0.05 + p * 0.3) * sin(pc.y * 0.06 - p * 0.25)
    + 0.1 * max(0.0, 0.9 - r);
  float2 g = floor(pc / 7.0);
  float2 f = pc - g * 7.0;
  float h = hash21(g);
  float h2 = hash21(g + 11.3);
  float k = p * 1.1 + h * 5.0;
  float life = fract(k);
  float on = hash21(g + mod(floor(k), 37.0) * 1.3) < 0.5 ? 1.0 : 0.0;
  float ang = h2 * 6.2832 + floor(k);
  float2 dir = float2(cos(ang), sin(ang));
  float2 c = float2(3.0 + h, 3.0 + h2);
  float sep = 0.4 + 2.2 * clamp(1.0 - life / 0.7, 0.0, 1.0);
  float2 a = f - (c + dir * sep);
  float2 b = f - (c - dir * sep);
  float joining = life < 0.7 ? min(1.0, life * 8.0) : 0.0;
  float pairs = (exp(-dot(a, a) / 0.55) + exp(-dot(b, b) / 0.55)) * joining;
  float t = clamp((life - 0.7) / 0.3, 0.0, 1.0);
  float2 d = f - c;
  float burst = (life >= 0.7 ? 1.0 : 0.0) * (1.0 - t) * exp(-dot(d, d) / (1.5 + 5.0 * t));
  return base + on * (0.5 * pairs + 0.95 * burst);
}

float sceneValue(float id, float f, float2 cell0) {
  float v;
  float2 cell = cell0;
  if (crunchA.x > 0.0 || crunchA.y > 0.0) cell = crunchWarp(cell0);
  float ring = fxA.z > 0.0 ? coolingRing(cell0) : 0.0;
  if (id < -0.5) {
    // El vacío del prólogo: casi negro, con un velo tramado que se enciende cerca del punto de luz, las
    // grietas que crecen con los toques (el colapso las contrae hacia el punto) y la onda de cada toque.
    float2 d = cell + 0.5 - center;
    float r = length(d) / width;
    float veil = 0.015 + 0.09 * max(0.0, 1.0 - r * 3.0);
    float cr = (bangA.x > 0.0 && bangA.w < 1.0) ? crackLight(center + d * (1.0 + crunch * 3.0), r) : 0.0;
    float lit = 0.25 + 0.75 * bangA.y + 2.5 * ring;
    float voidV = (veil + cr * lit + fxA.x + ring * 0.35) * (1.0 - bangA.w);
    return clamp(voidV, 0.0, 0.999);
  } else if (id < 0.5) {
    v = quantumField(cell, phase * 2.0 + ring * 2.5);
  } else if (id < 1.5) {
    float mist = 0.1 + 0.05 * sin(cell.x * 0.4 + cell.y * 0.3 + phase * 0.3);
    v = furnaceField(cell, phase * 1.0 + ring * 2.5) * f + mist * (1.0 - f);
  } else if (id < 2.5) {
    v = nebula(cell, phase) * 1.1;
  } else {
    float r = length(cell + 0.5 - center) / width;
    v = nebula(cell, phase) * 0.45 + max(0.0, 0.5 - r * 2.2);
  }
  float hot = id < 1.5 ? 1.0 : 0.6;
  v = v * (1.0 - crunch * 0.6) + heat * 0.2 * hot + glow;
  // Capas de las mejoras: iluminan el propio fondo de su escena (antes de las transiciones, que las oscurecen).
  if (abs(id - layerB.x) < 0.5) v += layerLight(id, cell + 0.5) * (1.0 - crunch);
  // Fenómenos: iluminan el propio fondo de su escena, también antes de las transiciones. Primero los
  // fosos de todos (se multiplican) y después las luces (se suman), así dos cercanos no se borran.
  // Un carril sin vida ni estallido sale por la comprobación, antes de calcular distancias.
  float phenDark = 1.0;
  for (int i = 0; i < ${PHEN_LANES}; ++i) {
    if ((phenA[i].z > 0.0 || phenA[i].w > 0.0) && abs(id - phenB[i].x) < 0.5) {
      phenDark *= phenShade(cell + 0.5, phenA[i], phenB[i]);
    }
  }
  v *= phenDark;
  float phenGlow = 0.0;
  for (int i = 0; i < ${PHEN_LANES}; ++i) {
    if ((phenA[i].z > 0.0 || phenA[i].w > 0.0) && abs(id - phenB[i].x) < 0.5) {
      phenGlow += phenLight(cell + 0.5, phenA[i], phenB[i]);
    }
  }
  v += phenGlow * (1.0 - crunch);
  // cooling: más contraste con el calor, el universo que se apaga, el pulso, la onda y el sol.
  if (fxB.x > 0.0) v = mix(v, clamp((v - 0.4) * (1.0 + fxB.x * 1.6) + 0.4, 0.0, 1.0), fxB.x);
  float sun = fxB.w > 0.0 ? fxB.w * max(0.0, 0.5 - length(cell + 0.5 - fxB.yz) / width * 1.7) : 0.0;
  v = v * (1.0 - fxA.w) + fxA.x + ring + sun;
  // Big Crunch: el punto de luz va encima del oscurecimiento (en el silencio ya no hay).
  if (crunchA.w > 0.0) v += crunchCore(cell0 + 0.5);
  // darkAges: los filamentos y las estrellas iluminan el propio fondo.
  if (webA.y > 0.0) v += webA.y * (0.8 * webGlow(cell + 0.5) + starLight(cell + 0.5));
  // disk: la cámara se acerca (viñeteo), el anillo de polvo gira y la brasa se enfría.
  if (diskA.x > 0.0) v *= 1.0 - 0.4 * diskA.x * min(1.0, length(cell + 0.5 - center) / width * 1.6);
  if (diskA.x > 0.0 || diskA.y > 0.0 || diskA.w > 0.0) v += diskLight(cell + 0.5);
  return clamp(v, 0.0, 0.999);
}

half4 main(float2 coord) {
  float2 cell = floor(coord);
  // Con el calor del caos el tramado se hace más grueso (celdas de 2 × 2), bloque a bloque entre
  // 0,3 y 0,7 de calor para que no haya un salto.
  float2 block = floor(cell / 2.0);
  float2 tc = fxB.x > 0.3 + 0.4 * bayer2(block) ? block : cell;
  float threshold = bayer2(0.5 * tc) * 0.25 + bayer2(tc) + 0.03125;
  bool old = dissolve < 1.0 && threshold >= dissolve;
  float2 shaken = cell - bangB;
  float eraId = old ? fromScene : scene;
  float v;
  bool nuc = false;
  if (front > 0.0) {
    // cooling, el frente de onda: dentro del radio es la nucleosíntesis, por delante la cuántica; el
    // borde (tramado Bayer) es un anillo brillante.
    float edge = length(shaken + 0.5 - center) / width - front;
    nuc = edge + (bayer2(tc) - 0.5) * 0.06 < 0.0;
    if (nuc) {
      v = sceneValue(1.0, fog, shaken);
    } else {
      v = sceneValue(0.0, fog, shaken);
    }
    v += 0.8 * exp(-edge * edge / 0.0009);
  } else {
    v = old ? sceneValue(fromScene, fromFog, shaken) : sceneValue(scene, fog, shaken);
  }
  float scaled = v * 5.99;
  float level = floor(scaled);
  if (fract(scaled) > threshold) level += 1.0;
  level = min(level, 5.0);
  bool alt = old || nuc;
  float3 color = alt ? fromPalette[0] : palette[0];
  for (int i = 1; i < 6; ++i) {
    if (float(i) <= level) color = alt ? fromPalette[i] : palette[i];
  }
  // El tope de la cuántica es blanco incandescente (el resto de sus niveles, azul eléctrico).
  if (abs(eraId) < 0.5 && !nuc && level > 4.5) color = mix(color, float3(1.0, 1.0, 1.0), 0.6);
  if (fxB.x > 0.0) color = mix(color, float3(1.0, 0.82, 0.9), fxB.x * 0.55 * level / 5.0);
  // Capa coolPalette (nucleosíntesis): la paleta se enfría hacia tonos fríos.
  if (layerA.y > 0.0 && abs((old ? fromScene : scene) - layerB.x) < 0.5) {
    color = mix(color, float3(0.45, 0.72, 0.95) * (0.3 + 0.7 * level / 5.0), layerA.y * 0.25);
  }
  // Big Crunch: la paleta de la era se enrojece.
  if (crunchA.z > 0.0) {
    color = mix(color, float3(1.0, 0.28, 0.14) * (0.2 + 0.8 * level / 5.0), crunchA.z * 0.45);
  }
  // El destello del Big Bang: el blanco inunda la pantalla tramado, celda a celda.
  if (bangA.z > threshold) color = float3(1.0, 1.0, 1.0);
  return half4(half3(color), 1.0);
}
`;
