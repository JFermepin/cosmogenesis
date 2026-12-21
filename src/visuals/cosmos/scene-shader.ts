import { SKSL_COMMON, SKSL_UNIFORMS } from './scene-common';
import {
  BAND_DX,
  BAND_DY,
  CLEAR_OLD_SCENE,
  IDENTITY_LIGHTS,
  LAYER_TIME_PERIOD,
  PHEN_LANES,
  cycles,
} from './scene-uniforms';

export * from './scene-uniforms';

/**
 * Las escenas clásicas (prólogo, cuántica, nucleosíntesis, estelar) en SkSL, con tramado Bayer 4×4 sobre 6 niveles de la paleta
 * de la era. Cada fragmento es un píxel gordo de la superficie chica. Durante una disolución, las
 * celdas cuyo umbral Bayer supera el avance siguen mostrando la escena vieja con su paleta.
 * SkSL no deja indexar un array con un valor calculado: de ahí el bucle para elegir el color.
 *
 * La escena -1 es el vacío del prólogo (antes del Big Bang). Uniforms, en este orden: width, center (x, y), phase, heat, crunch, scene, fog, fromScene,
 * fromFog, dissolve, glow, palette (6 × rgb), fromPalette (6 × rgb), layerA, layerB, pulseA, pulseB,
 * phenA, phenB, idA, idB, idC, idLights, fxA, fxB, webEdges, webLit, webA, diskA, bangA, bangB, crunchA.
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
 * `idA`, `idB`, `idC` e `idLights[]` son las mejoras con identidad del frente 2 (todo en 0, nada), solo
 * en la escena `layerB.x`. idA = (tres intensidades, pulso de compra); las intensidades son, en la
 * cuántica, inflación, materialización y poros; en la nucleosíntesis, corrientes, islas y brasas; en la
 * estelar, gas iluminado, remanentes y cúmulos. idB = (segundos de la oleada de poros, 0 = no hay; alto
 * de la zona en celdas; fuerza del brote 0..1; libre); en solar, planetaria y Tierra viva, idB.x es el fade de la capa de embriones, auroras o mareas) e idC = (origen x, y, destino x, y de la oleada).
 * idLights = (x, y, fuerza) de cada brasa o estrella. Los números están en `cosmos/layers/identity.ts`.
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
export const COSMOS_SKSL = `${SKSL_UNIFORMS}${SKSL_COMMON}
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

// Mejoras con identidad (frente 2). Nunca un anillo brillante, una estrella de cuatro puntas ni una
// espiral: esas siluetas son de los fenómenos.

// Espuma en cascada: la oleada sale de la burbuja cazada y llega en 1,05 s a donde brota el eco.
// Detrás del frente los poros quedan abiertos un momento.
float poreWave(float2 p) {
  float c = idB.x;
  if (c <= 0.0 || c > 2.6) return 0.0;
  float2 path = idC.zw - idC.xy;
  float reach = max(length(path), 1.0);
  float2 dir = path / reach;
  float2 q = p - idC.xy;
  float along = dot(q, dir);
  float side = dot(q, float2(-dir.y, dir.x));
  float behind = c * max(reach, 30.0) / 1.05 - length(q);
  float edge = smoothstep(-5.0, 2.0, behind) * exp(-max(0.0, behind) / 26.0);
  float lane = exp(-side * side / 420.0) * smoothstep(-14.0, 2.0, along)
    * (1.0 - smoothstep(reach + 1.0, reach + 15.0, along));
  return edge * (0.25 + 0.95 * lane) * (1.0 - smoothstep(1.5, 2.6, c));
}

// El hueco donde nace el eco: se abre justo antes de que aparezca su anillo.
float poreNest(float2 p) {
  float c = idB.x;
  float o = smoothstep(0.75, 1.15, c) * (1.0 - smoothstep(1.3, 2.0, c));
  if (o <= 0.0) return 0.0;
  float rr = 13.0 * o;
  return 1.0 - smoothstep(rr - 1.5, rr + 1.0, length(p - idC.zw));
}

// Poros: huecos oscuros sin borde, en grupos, que laten despacio; con open se agrandan.
float poreHoles(float2 p, float open) {
  float s = 0.0;
  float2 g = floor(p / 11.0);
  for (int i = 0; i < 9; ++i) {
    float fi = float(i);
    float2 o = g + float2(mod(fi, 3.0) - 1.0, floor(fi / 3.0) - 1.0);
    float h = hash21(o);
    float h2 = hash21(o + 9.1);
    float2 c = (o + float2(0.2 + 0.6 * h, 0.2 + 0.6 * h2)) * 11.0;
    float group = smoothstep(-0.25, 0.4, sin(o.x * 0.9 + layerB.y * ${cycles(23)})
      * sin(o.y * 0.8 - layerB.y * ${cycles(19)} + 1.0));
    // Cada poro late a su ritmo: un número entero de vueltas por período del reloj.
    float beat = fract(layerB.y * floor(95.0 + 96.0 * h) / ${LAYER_TIME_PERIOD.toFixed(1)});
    float rest = group * (0.65 + 0.2 * sin(6.28318 * (beat + h2)));
    float rr = (2.2 + 3.0 * h2) * rest * (1.0 - min(1.0, open)) + (4.2 + 3.6 * h2) * min(1.1, open);
    if (rr > 0.6) s = max(s, 1.0 - smoothstep(rr - 0.9, rr + 0.5, length(p - c)));
  }
  return s;
}

// Materialización: dónde cuaja el plasma ahora (zonas anchas que derivan despacio), 0..1.
float matterZone(float2 p) {
  float zone = 0.5 + 0.5 * sin(p.x * 0.06 + layerB.y * ${cycles(29)} + 1.5 * sin(p.y * 0.04 - layerB.y * ${cycles(19)}));
  return smoothstep(0.25, 0.75, zone + idA.w * 1.7);
}

// Red de reacciones: columnas de calor que suben y serpentean.
float furnaceCurrent(float2 p) {
  float x = p.x * 0.11 + 1.1 * sin(p.y * 0.045 + layerB.y * ${cycles(172)})
    + 0.5 * sin(p.y * 0.11 + layerB.y * ${cycles(286)});
  float s = 0.5 + 0.5 * sin(x);
  return s * s * s * (0.75 + 0.25 * sin(p.y * 0.2 + layerB.y * ${cycles(573)} + p.x * 0.1));
}

// Asimetría: islas de antimateria que arden en el borde, encogen y se apagan. x = cuerpo, y = borde.
float2 antimatter(float2 p) {
  float body = 0.0;
  float rim = 0.0;
  for (int i = 0; i < 4; ++i) {
    float fi = float(i);
    float k = layerB.y * 0.085 + fi * 0.25;
    // 102 vueltas por período del reloj: el azar también da la vuelta.
    float n = mod(floor(k), 102.0);
    float f = fract(k);
    float2 c = zoneAt(float2(0.12 + 0.76 * hash21(float2(n, fi)), 0.1 + 0.8 * hash21(float2(fi, n + 5.0))));
    float big = 16.0 * smoothstep(0.0, 0.12, f) * (1.0 - smoothstep(0.2, 1.0, f));
    if (big > 1.0) {
      float a = atan(p.y - c.y, p.x - c.x + 0.001);
      float d = length(p - c) + 2.2 * sin(a * 3.0 + layerB.y * ${cycles(134)} + fi)
        + 1.3 * sin(a * 5.0 - layerB.y * ${cycles(191)});
      body = max(body, 1.0 - smoothstep(big - 2.5, big, d));
      float x = (d - big) / 1.7;
      rim = max(rim, exp(-x * x) * (0.75 + 0.25 * sin(a * 9.0 + layerB.y * ${cycles(1719)})));
    }
  }
  return float2(body, rim);
}

// Litio primordial: el resplandor de las brasas.
float emberGlow(float2 p) {
  float g = 0.0;
  for (int i = 0; i < ${IDENTITY_LIGHTS}; ++i) {
    float3 e = idLights[i];
    if (e.z > 0.0) {
      float2 d = p - e.xy;
      g += e.z * (0.85 + 0.15 * sin(layerB.y * ${cycles(248)} + float(i) * 2.1)) * exp(-dot(d, d) / 11.0);
    }
  }
  return min(g, 1.0);
}

// Reionización: el gas que enciende cada estrella brillante.
float starHalo(float2 p) {
  float g = 0.0;
  for (int i = 0; i < ${IDENTITY_LIGHTS}; ++i) {
    float3 e = idLights[i];
    if (e.z > 0.0) {
      float2 d = p - e.xy;
      float q = 10.5 * e.z;
      g += exp(-dot(d, d) / (q * q));
    }
  }
  return min(g, 1.2);
}

// Ondas de choque: cáscaras irregulares de supernova que crecen y se apagan.
float remnantShells(float2 p) {
  float g = 0.0;
  for (int i = 0; i < 3; ++i) {
    float fi = float(i);
    float k = layerB.y * 0.085 + fi / 3.0;
    float n = mod(floor(k), 102.0);
    float f = fract(k);
    float2 c = zoneAt(float2(0.18 + 0.64 * hash21(float2(n, fi + 2.0)), 0.15 + 0.7 * hash21(float2(fi, n + 9.0))));
    float a = atan(p.y - c.y, p.x - c.x + 0.001);
    float s = hash21(float2(n, fi)) * 6.28318;
    float grown = 3.0 + 27.0 * sqrt(f);
    float lump = 0.16 * sin(a * 3.0 + s) + 0.1 * sin(a * 5.0 - s * 2.0) + 0.05 * sin(a * 11.0 + s * 3.0);
    float dist = length(p - c);
    float d = dist - grown * (1.0 + lump);
    float knot = 0.5 + 0.5 * sin(a * 8.0 + s + 1.5 * sin(a * 3.0 + s));
    float shell = exp(-d * d / (d > 0.0 ? 2.5 : 14.0)) * (0.35 + 0.65 * knot * knot);
    g += pow(1.0 - f, 1.1) * shell * 0.85 + exp(-dist * dist / 14.0) * 1.3 * max(0.0, 1.0 - f * 14.0);
  }
  return g;
}

// Brote estelar: la luz de los 5 cúmulos (los centros son los de CLUSTER_HOMES en layers/identity.ts).
float clusterGlow(float2 p) {
  float g = 0.0;
  for (int i = 0; i < 5; ++i) {
    float fi = float(i);
    float2 c = fi < 0.5 ? float2(0.24, 0.2) : (fi < 1.5 ? float2(0.78, 0.3)
      : (fi < 2.5 ? float2(0.3, 0.55) : (fi < 3.5 ? float2(0.72, 0.68) : float2(0.28, 0.85))));
    float2 d = p - zoneAt(c);
    g += exp(-dot(d, d) / 75.0) * (0.85 + 0.15 * sin(layerB.y * ${cycles(286)} + fi * 2.0));
  }
  return g;
}

// El fondo v de la escena id con sus mejoras con identidad.
float identityLight(float id, float2 p, float v) {
  if (id < 0.5) {
    v = mix(v, v * 0.82 + 0.05, idA.x) * (1.0 - 0.18 * idA.y);
    if (idA.z > 0.0) v *= 1.0 - 0.88 * idA.z * max(poreHoles(p, poreWave(p) + idA.w * 2.0), poreNest(p));
  } else if (id < 1.5) {
    if (idA.x > 0.0) v += idA.x * 0.42 * furnaceCurrent(p);
    if (idA.y > 0.0) {
      float2 q = antimatter(p);
      v = mix(v, 0.2 + min(v, 0.6) * 0.42, idA.y * q.x) + idA.y * q.y * 0.45;
    }
    if (idA.z > 0.0) v += idA.z * emberGlow(p) * 0.16;
  } else if (id < 2.5) {
    if (idA.x > 0.0) v += starHalo(p) * idA.x * (0.14 + 0.12 * v);
    if (idA.y > 0.0) v = v * (1.0 - 0.15 * idA.y) + idA.y * remnantShells(p);
    if (idA.z > 0.0) {
      float live = idB.z * idA.z;
      v = v * (1.0 + 0.22 * live) + 0.05 * live + idA.z * clusterGlow(p) * (0.16 + 0.4 * idB.z);
    }
  }
  return v + idA.w;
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
  } else {
    if (layerA.z > 0.0) g += gasLight(p);
    if (layerA.w > 0.0) g += bandLight(p);
  }
  return g;
}

// Rampas de los tintes, por nivel de brillo del fondo.
float3 carmine(float level) {
  return level < 1.5 ? float3(0.36, 0.04, 0.2) : (level < 2.5 ? float3(0.64, 0.07, 0.3)
    : (level < 3.5 ? float3(0.95, 0.16, 0.42) : float3(1.0, 0.55, 0.66)));
}
float3 antiteal(float level) {
  return level < 1.5 ? float3(0.03, 0.17, 0.2) : (level < 2.5 ? float3(0.07, 0.36, 0.38)
    : (level < 3.5 ? float3(0.14, 0.6, 0.57) : float3(0.25, 0.88, 0.82)));
}
float3 litGas(float level) {
  return level < 1.5 ? float3(0.05, 0.2, 0.32) : (level < 2.5 ? float3(0.08, 0.38, 0.48)
    : (level < 3.5 ? float3(0.14, 0.62, 0.64) : float3(0.45, 0.93, 0.86)));
}

// Los tintes de las mejoras con identidad de la escena id, tramados con el umbral th de la celda. Se
// apagan con el oscurecimiento de las transiciones y con la caída del Big Crunch.
float3 identityTint(float id, float3 color, float level, float2 p, float th) {
  float amount = (1.0 - crunch) * (1.0 - fxA.w);
  if (amount <= 0.0) return color;
  if (id < 0.5) {
    // Las crestas del plasma cuajan: solo los niveles altos.
    if (idA.y > 0.0 && level > 2.5 && amount * idA.y * matterZone(p) * clearOfPhenomena(p) > th) {
      color = level > 4.5 ? float3(1.0, 0.82, 0.91)
        : (level > 3.5 ? float3(1.0, 0.31, 0.6) : float3(0.62, 0.18, 0.55));
    }
  } else if (id < 1.5) {
    if (idA.y > 0.0 || idA.z > 0.0) {
      amount *= clearOfPhenomena(p);
      float2 q = idA.y > 0.0 ? antimatter(p) : float2(0.0, 0.0);
      if (amount * idA.y * q.x * (1.0 - q.y) > th) color = antiteal(level);
      if (idA.z > 0.0 && amount * idA.z * emberGlow(p) * 1.2 > th) color = carmine(min(level, 3.0));
    }
  } else if (id < 2.5) {
    if (idA.x > 0.0 && level > 0.5 && amount * idA.x * starHalo(p) * 1.25 * clearOfPhenomena(p) > th) {
      color = litGas(level);
    }
  }
  return color;
}

// Cuántica, la era más ardiente: plasma turbulento de alta frecuencia que hierve, con grano fino y
// nervioso, un núcleo casi blanco y destellos cortos que crepitan (bloques de 2 x 2 que saltan unas
// seis veces por segundo). Sin estructura: energía pura.
float quantumField(float2 cell, float p) {
  float2 d = cell + 0.5 - center;
  float r = length(d) / width * (1.0 + crunch * 2.5);
  // Inflación cósmica: las formas del plasma quedan el doble de grandes.
  float stretch = abs(layerB.x) < 0.5 ? 0.5 * idA.x : 0.0;
  float2 q = d * 0.17 * (1.0 - stretch);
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
  } else {
    v = nebula(cell, phase) * 1.1;
  }
  // Mejoras con identidad: cambian el propio fondo de su escena, antes del calor y de los fenómenos.
  if (idA.x + idA.y + idA.z > 0.0 && abs(id - layerB.x) < 0.5) {
    v = mix(identityLight(id, cell + 0.5, v), v, crunch);
  }
  float hot = id < 1.5 ? 1.0 : 0.6;
  v = v * (1.0 - crunch * 0.6) + heat * 0.2 * hot + glow;
  // Capas de las mejoras: iluminan el propio fondo de su escena (antes de las transiciones, que las oscurecen).
  if (abs(id - layerB.x) < 0.5) v += layerLight(id, cell + 0.5) * (1.0 - crunch);
  // Fenómenos: iluminan el propio fondo de su escena, también antes de las transiciones. Los fosos de
  // todos se multiplican y las luces se suman por separado, y recién al final se aplican (el foso
  // primero), así dos cercanos no se borran.
  // Un carril sin vida ni estallido sale por la comprobación, antes de calcular distancias.
  float phenDark = 1.0;
  float phenGlow = 0.0;
  for (int i = 0; i < ${PHEN_LANES}; ++i) {
    float4 a = phenA[i];
    float4 b = phenB[i];
    if ((a.z > 0.0 || a.w > 0.0) && abs(id - b.x) < 0.5) {
      phenDark *= phenShade(cell + 0.5, a, b);
      phenGlow += phenLight(cell + 0.5, a, b);
    }
  }
  v *= phenDark;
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
  // Disolución entre programas: la escena vieja ya está dibujada debajo con el suyo.
  if (old && fromScene < ${CLEAR_OLD_SCENE + 0.5}) return half4(0.0);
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
  // Mejoras con identidad: materia, antimateria, brasas y gas iluminado tiñen el fondo de su escena.
  if (idA.x + idA.y + idA.z > 0.0 && !nuc && abs(eraId - layerB.x) < 0.5) {
    float2 idCell = shaken;
    if (crunchA.x > 0.0 || crunchA.y > 0.0) idCell = crunchWarp(shaken);
    color = identityTint(eraId, color, level, idCell + 0.5, threshold);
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
