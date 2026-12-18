import { PHENOMENON_DRIFT_RADII, PHENOMENON_DRIFT_SECONDS } from '../phenomenon-spot';
import { IDENTITY_LIGHTS, PHEN_LANES } from './scene-uniforms';

/**
 * Lo que comparten los dos programas del cosmos (`COSMOS_SKSL` y `DEEP_SKSL`): los uniformes, en el
 * orden de `UNIFORM_ORDER`, y las funciones que usan los dos (tramado, transiciones, fenómenos, Big
 * Crunch). Cada programa los antepone a lo suyo.
 */
export const SKSL_UNIFORMS = `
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
uniform float4 idA;
uniform float4 idB;
uniform float4 idC;
uniform float3 idLights[${IDENTITY_LIGHTS}];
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
`;

export const SKSL_COMMON = `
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

// Ruido de valor con el hash de la app (el de la maqueta con sin pierde precisión en el celular).
float vnoise(float2 p) {
  float2 i = floor(p);
  float2 f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + float2(1.0, 0.0)), f.x),
    mix(hash21(i + float2(0.0, 1.0)), hash21(i + float2(1.0, 1.0)), f.x), f.y);
}

// Punto (x, y) de 0..1 de la zona del cosmos, en celdas.
float2 zoneAt(float2 q) {
  return float2(width * q.x, center.y + (q.y - 0.5) * idB.y);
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
// Cuásar (galáctica): el disco y el arco en unidades de la maqueta (el radio del fenómeno son 10), su
// brillo y cuánto de la sombra del agujero apaga el fondo.
const float PHEN_SCALE_QUASAR = 1.4;
const float PHEN_QUASAR_UNITS = 10.0;
const float PHEN_GAIN_QUASAR = 1.1;
const float PHEN_QUASAR_HOLE = 1.0;
// Los que se mueven (cometa y meteorito) caen hacia el centro de la escena: recorren PHEN_DRIFT_RADII
// radios base en PHEN_DRIFT_SECONDS, centrados en su lugar.
const float PHEN_DRIFT_RADII = ${PHENOMENON_DRIFT_RADII.toFixed(4)};
const float PHEN_DRIFT_SECONDS = ${PHENOMENON_DRIFT_SECONDS.toFixed(1)};
// Cometa (solar): la cabeza y la cola en unidades de la maqueta (el radio del fenómeno son 10).
const float PHEN_SCALE_COMET = 1.3;
const float PHEN_COMET_UNITS = 10.0;
const float PHEN_GAIN_COMET = 1.0;
// Tormenta (Tierra viva): las nubes en unidades de la maqueta (el radio del fenómeno son 12).
const float PHEN_SCALE_STORM = 1.2;
const float PHEN_STORM_UNITS = 12.0;
const float PHEN_GAIN_STORM = 1.0;
// Dónde está ahora el fenómeno: los que se mueven caen hacia el centro con su edad.
float2 phenAt(float4 a, float4 b) {
  if (b.y < 3.5 || b.y > 5.5) return a.xy;
  float2 to = center - a.xy;
  float u = clamp(b.w / PHEN_DRIFT_SECONDS, 0.0, 1.0) - 0.5;
  return a.xy + to / max(length(to), 0.001) * u * PHEN_DRIFT_RADII * max(b.z, 1.0);
}
// El cometa (tipo 4) o el meteorito (5) en el punto p: (cabeza, cola, halo de la cabeza), en unidades de
// la maqueta. La cola apunta en contra del centro de la escena (el Sol, el planeta); la del meteorito es
// más corta y ancha, y su cabeza es una roca de borde duro.
float3 cometParts(float2 p, float4 a, float4 b, float r) {
  float2 c = phenAt(a, b);
  float2 away = c - center;
  float2 ax = away / max(length(away), 0.001);
  float2 q = (p - c) * (PHEN_COMET_UNITS / r);
  float x = dot(q, ax);
  float y = dot(q, float2(-ax.y, ax.x));
  float qq = dot(q, q);
  if (b.y > 4.5) {
    float w = 2.6 * exp(-max(x, 0.0) / 9.0) + 0.4;
    float trail = step(0.0, x) * exp(-x / 10.0) * exp(-y * y / (w * w)) * (0.75 + 0.25 * sin(x * 1.3 - b.w * 7.0 + y));
    return float3(exp(-qq * qq / 168.0), trail, exp(-qq / 20.0));
  }
  float w = 1.3 + max(x, 0.0) * 0.15;
  float tail = step(0.0, x) * exp(-x / 15.0) * exp(-y * y / (w * w)) * (0.8 + 0.2 * sin(x * 0.9 - b.w * 5.0 + y));
  return float3(exp(-qq / 6.0), tail, exp(-qq / 14.0));
}
// Una de las nubes de la tormenta: f su número, reach cuánto se aleja del centro, wob el borde irregular.
// Devuelve (nube, luz de adentro).
float2 stormBlob(float2 d, float f, float reach, float seed, float wob, float age) {
  float ang = f * 1.047 + seed;
  float2 e = d - float2(cos(ang) * 9.5, sin(ang) * 5.4) * reach;
  e.y *= 1.2;
  float q = length(e) / (6.2 + 2.4 * hash21(float2(f, seed))) + wob;
  float k = 0.5 + 0.5 * sin(age * 1.5 + f * 2.4);
  return float2(smoothstep(1.2, 0.65, q) * (0.75 + 0.25 * smoothstep(2.0, -4.0, e.y)),
    k * k * k * exp(-dot(e, e) / 16.0));
}
// La tormenta en el punto p: (nube, luz de adentro, su halo). Seis nubes que se encienden por dentro,
// de a una y despacio, sin rayos ni parpadeo; cada lugar tiene su propio dibujo.
float3 stormParts(float2 p, float4 a, float4 b, float r) {
  float2 d = (p - a.xy) * (PHEN_STORM_UNITS / r);
  float seed = fract(a.x * 0.173 + a.y * 0.291) * 6.2832;
  float wob = 0.3 * (vnoise(d * 0.5 + seed) - 0.5);
  float2 s0 = stormBlob(d, 0.0, 1.0, seed, wob, b.w);
  float2 s1 = stormBlob(d, 1.0, 1.0, seed, wob, b.w);
  float2 s2 = stormBlob(d, 2.0, 1.0, seed, wob, b.w);
  float2 s3 = stormBlob(d, 3.0, 1.0, seed, wob, b.w);
  float2 s4 = stormBlob(d, 4.0, 1.0, seed, wob, b.w);
  float2 s5 = stormBlob(d, 5.0, 0.1, seed, wob, b.w);
  float m = max(max(max(s0.x, s1.x), max(s2.x, s3.x)), max(s4.x, s5.x));
  float g = s0.y + s1.y + s2.y + s3.y + s4.y + s5.y;
  return float3(m, min(g, 1.0), g * exp(-length(d) / 10.0));
}
// Cuásar en unidades de la maqueta, girado como el de la maqueta (-0,25 rad).
float2 quasarAt(float2 d, float r) {
  return float2(0.9689 * d.x - 0.2474 * d.y, 0.9689 * d.y + 0.2474 * d.x) * (PHEN_QUASAR_UNITS / r);
}
// La sombra del agujero del cuásar, 0..1.
float quasarHole(float2 q) {
  return smoothstep(4.9, 3.9, length(q)) * step(1.6, abs(q.y));
}
// Radio visible del tipo, en celdas: fusión y nube son más grandes que la burbuja.
float phenRadius(float4 b) {
  float scale = b.y < 0.5 ? 1.0 : (b.y < 1.5 ? PHEN_SCALE_FUSION
    : (b.y < 2.5 ? PHEN_SCALE_CLOUD : (b.y < 3.5 ? PHEN_SCALE_QUASAR
    : (b.y < 5.5 ? PHEN_SCALE_COMET : PHEN_SCALE_STORM))));
  return max(b.z, 1.0) * scale;
}
float phenLight(float2 p, float4 a, float4 b) {
  float2 d = p - phenAt(a, b);
  float r = phenRadius(b);
  float dist = length(d);
  // El estallido es donde se lo cazó (a.xy); lo vivo, donde está ahora.
  float burstDist = length(p - a.xy);
  // El estallido usa el radio base (sin escalar por tipo): con la escala de la nube ocuparía media
  // pantalla.
  float rb = max(b.z, 1.0);
  // Corte temprano: lo vivo llega a menos de 2 r (rayos de la fusión 1,3 r, cuerpo de la nube 1,1 r),
  // el anillo del estallido a 4 rb, y sus colas son despreciables 12 celdas después.
  // La cola del cometa y la estela del meteorito llegan a 4,5 r.
  float reach = b.y > 3.5 && b.y < 5.5 ? r * 4.5 : r * 2.0;
  if (min(dist - reach, burstDist - rb * 4.0) > 12.0) {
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
    } else if (b.y < 2.5) {
      // Nube: dos brazos de gas en espiral, con huecos oscuros, que giran y caen hacia un núcleo chico.
      float ang = atan(d.y, d.x + 0.0001);
      float turn = ang * 2.0 + 4.2 * log(dist / r + 0.12) + t * PHEN_CLOUD_RATE;
      float arms = smoothstep(0.1, 0.85, 0.5 + 0.5 * cos(turn));
      float body = 1.0 - smoothstep(r * 0.45, r * 1.1, dist);
      g = PHEN_GAIN_SWIRL * arms * body + PHEN_GAIN_CORE * exp(-dist * dist / (r * r * 0.02));
    } else if (b.y < 3.5) {
      // Cuásar: un disco fino inclinado y un arco de luz por encima de la sombra del agujero.
      float2 q = quasarAt(d, r);
      float qr = length(q);
      float k = PHEN_GAIN_QUASAR * (0.85 + 0.15 * sin(t * 5.0));
      float disk = exp(-q.y * q.y / 1.69) * exp(-pow(q.x / 10.0, 4.0));
      float arc = exp(-(qr - 5.6) * (qr - 5.6)) * (q.y < 0.0 ? 1.0 : 0.45);
      float open = 1.0 - quasarHole(q);
      g = k * max(disk, 0.9 * arc) * open + 0.16 * k * exp(-qr / 7.0) * open;
    } else if (b.y < 5.5) {
      // Cometa y meteorito: una cabeza y una cola que siempre apunta en contra del centro.
      float3 c = cometParts(p, a, b, r);
      g = PHEN_GAIN_COMET * (1.2 * c.x + 0.95 * c.y);
    } else {
      // Tormenta: las nubes se encienden por dentro.
      float3 s = stormParts(p, a, b, r);
      g = PHEN_GAIN_STORM * (s.x * 0.42 + s.y * s.x * 0.95 + 0.2 * s.z);
    }
  }
  float glowV = a.z * g;
  // Estallido: un anillo que se expande y un destello que se apaga.
  float burst = 0.0;
  if (a.w > 0.0) {
    float k = 1.0 - a.w;
    float x = (burstDist - rb * (1.0 + 3.0 * k)) / (1.5 + 2.0 * k);
    burst = a.w * (0.9 * exp(-x * x) + 0.8 * a.w * exp(-burstDist * burstDist / (rb * rb)));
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
  float dist = length(p - phenAt(a, b));
  float depth = b.y < 0.5 ? PHEN_MOAT_QUANTUM : PHEN_MOAT_OTHER;
  float edge = 1.0 - smoothstep(r * PHEN_MOAT_INNER, r * PHEN_MOAT_REACH, dist);
  float shade = 1.0 - depth * a.z * edge;
  // El agujero del cuásar es negro.
  if (b.y > 2.5 && b.y < 3.5) shade *= 1.0 - PHEN_QUASAR_HOLE * a.z * quasarHole(quasarAt(p - a.xy, r));
  return shade;
}

// 0 sobre un fenómeno, 1 lejos: las mejoras nunca lo tiñen.
float clearOfPhenomena(float2 p) {
  float k = 1.0;
  for (int i = 0; i < ${PHEN_LANES}; ++i) {
    float4 a = phenA[i];
    float4 b = phenB[i];
    if (a.z > 0.0) k *= phenShade(p, a, b);
  }
  return smoothstep(0.55, 0.95, k);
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
`;
