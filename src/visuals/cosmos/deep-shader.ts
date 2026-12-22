import { EMBRYOS, embryoTurns } from '../embryo-orbit';
import { SKSL_COMMON, SKSL_UNIFORMS } from './scene-common';
import { CLEAR_OLD_SCENE, IDENTITY_LIGHTS, LAYER_TIME_PERIOD, PHEN_LANES } from './scene-uniforms';

/** Radianes por segundo de un ciclo por período del reloj de las capas (ver `tw`). */
export const DEEP_TURN = (2 * Math.PI) / LAYER_TIME_PERIOD;

/** Un valor por embrión (0, 1, 2) como la cadena de ternarios de SkSL sobre `fi`; los mismos de `embryo-orbit`. */
const byEmbryo = (pick: (i: number) => number): string =>
  `(fi < 0.5 ? ${pick(0).toFixed(4)} : (fi < 1.5 ? ${pick(1).toFixed(4)} : ${pick(2).toFixed(4)}))`;
/** Las expansiones de SkSL, entre paréntesis porque se usan dentro de sumas. Las lee el test que las ata a `embryo-orbit`. */
export const EMB_SKSL = {
  radius: byEmbryo((i) => EMBRYOS[i].radius),
  size: byEmbryo((i) => EMBRYOS[i].size),
  phase: byEmbryo((i) => EMBRYOS[i].phase),
  turns: byEmbryo((i) => embryoTurns(i)),
};
const EMB_RADIUS = EMB_SKSL.radius;
const EMB_SIZE = EMB_SKSL.size;
const EMB_PHASE = EMB_SKSL.phase;
const EMB_TURNS = EMB_SKSL.turns;

/**
 * El programa de las eras nuevas (galáctica, solar, planetaria, Tierra viva): los mismos uniformes que
 * `COSMOS_SKSL` más el bloque deep (`DEEP_UNIFORM_ORDER`). Dibuja en su propia superficie, con el píxel
 * de la calidad gráfica: `deepA.x` convierte el píxel de la superficie a celdas de mundo (las de 4 dp
 * en que el renderer escribe todas las posiciones).
 *
 * Todo lo que se mueve usa `tw(m)`: m vueltas enteras por período del reloj (`deepA.y`, que da la
 * vuelta cada `LAYER_TIME_PERIOD` s), así la vuelta no salta.
 *
 * Escenas: 3 la gran galaxia (`galactic`), 4 el disco solar (`solar`), 5 el globo de lava (`planet`) y
 * 6 la Tierra con sus mares (`livingEarth`).
 */
export const DEEP_SKSL = `${SKSL_UNIFORMS}uniform float4 deepA;
uniform float4 deepB;
uniform float4 featA;
uniform float4 boostA;
uniform float4 boostP;
uniform float4 mechA;
uniform float4 featB;
uniform float4 boostB;
uniform float4 mechB;
uniform float4 apprA;
uniform float4 earthA;
${SKSL_COMMON}
// Ángulo de m vueltas por período del reloj de las capas.
float tw(float m) {
  return deepA.y * ${DEEP_TURN.toFixed(7)} * m;
}

// Capa kilonovaFlashes (galáctica): un destello lejano, un halo y un anillo que se apagan.
float kiloLight(float2 p, float4 e) {
  if (e.w <= 0.0) return 0.0;
  float d = length(p - e.xy);
  float x = (d - (3.0 + 26.0 * e.z)) / 1.3;
  return e.w * (0.7 * exp(-d * d / (14.0 + 60.0 * e.z)) + 0.45 * exp(-x * x));
}


// Rotación de la maqueta (GLSL rot(a) * v).
float2 rotm(float2 v, float a) {
  float c = cos(a);
  float s = sin(a);
  return float2(c * v.x + s * v.y, c * v.y - s * v.x);
}


// Una galaxia chica: bulbo y halo, aplastada por su inclinación.
float smallGal(float2 d, float a, float size, float incl) {
  d = rotm(d, a);
  d.y /= incl;
  float r = length(d) / size;
  return 0.95 * exp(-r * r * 5.0) + 0.5 * exp(-r * 1.9);
}

// Estrellas sueltas de una celda del píxel deep: dens ajusta la cantidad al tamaño del píxel (con
// píxeles más chicos el cielo no se llena más). Cada una titila con su propio ritmo entero.
float deepStars(float2 c, float dens) {
  float s = hash21(floor(c));
  float q = 1.0 - 0.009 * dens;
  return s > q ? 0.35 + 0.35 * sin(tw(115.0 + floor(fract(s * 977.0) * 96.0)) + s * 900.0) : 0.0;
}

// Tinte de la escena: cuánto (lo lee main) y de qué color. tcol negativo es el rosa de las cunas de los
// brazos (galáctica); si no, la rampa de la maqueta: blanqueado arriba, el color en el medio y oscuro abajo.
float tint = 0.0;
float3 tcol = float3(-1.0);
// Tinte de los fenómenos que tienen color propio (cometa celeste, meteorito verdoso, tormenta violeta).
float ptint = 0.0;
float3 pcol = float3(0.0);
// Suma un tinte de color c si es más fuerte que el que hay.
void addTint(float amount, float3 c) {
  if (amount > tint) {
    tint = amount;
    tcol = c;
  }
}

// Una fusión (Canibalismo): fu son los segundos desde que empezó (-1 si no hay) y eaten el satélite que
// cae. Cuánto cayó el satélite f hace ago segundos (0 en órbita, 1 ya en el núcleo).
float eatX(float f, float ago, float fu, float eaten) {
  return abs(f - eaten) < 0.5 && fu >= 0.0 ? clamp((fu - ago) / 3.5, 0.0, 1.0) : 0.0;
}
// El satélite que cayó desaparece en el núcleo y reaparece, de a poco, en su órbita.
float satBack(float f, float fu, float eaten) {
  if (abs(f - eaten) > 0.5 || fu < 0.0) return 1.0;
  return fu < 3.6 ? 1.0 - smoothstep(3.45, 3.6, fu) : smoothstep(6.0, 8.5, fu);
}
// El golpe de luz del núcleo cuando llega el satélite.
float hitv(float fu) {
  return fu >= 0.0 ? smoothstep(3.4, 3.7, fu) * (1.0 - smoothstep(3.7, 5.5, fu)) : 0.0;
}
// Posición 3D del satélite f hace ago segundos: órbitas inclinadas distintas, que caen en espiral.
float3 sat3(float f, float ago, float fu, float eaten) {
  float x = eatX(f, ago, fu, eaten);
  float a = tw(31.0) - ago * 0.16232 + f * 2.2 + 2.6 * x * x * x;
  float R = (43.0 + f * 5.0) * (1.0 - x * x);
  float inc = 0.45 + f * 0.42;
  float3 P = R * float3(cos(a), sin(a) * sin(inc), sin(a) * cos(inc));
  float2 xz = rotm(P.xz, f * 2.1);
  return float3(xz.x, P.y, xz.y);
}
// Proyección de la cámara: (x, y) en la pantalla de la maqueta y la profundidad.
float3 projg(float3 P, float3 ro, float3 fw, float3 uu) {
  float3 e = P - ro;
  float z = dot(e, fw);
  return float3(e.x * 142.0 / z, -dot(e, uu) * 142.0 / z, z);
}

// La gran galaxia (escena 3): un disco de tres capas de altura visto por una cámara, con franja de
// polvo, núcleo que tapa y es tapado, y estrellas a dos profundidades. q0: el punto en unidades de la
// maqueta desde el centro de la escena; px: el píxel deep. feat, boost, bp: rasgos, ×2 y sus pulsos
// (halo y tamaño del disco, galaxias enanas, núcleo, destellos de kilonova).
float galactic(float2 q0, float2 px, float4 feat, float4 boost, float4 bp, float E, float4 ident,
    float sur) {
  float sway = deepA.z;
  // Identidad: satélites (Canibalismo), brazos y chorro; sur es el brote del chorro.
  float sats = ident.x;
  float arms = ident.y;
  float jet = ident.z;
  float fu = sats > 0.0 && deepB.y > 0.0 ? deepB.y : -1.0;
  float eaten = mechA.x;
  // La lente gravitatoria del primer halo oscuro: la luz de atrás se curva alrededor de un centro
  // invisible unos segundos.
  float lens = deepB.x > 0.0 ? smoothstep(0.0, 0.6, deepB.x) * (1.0 - smoothstep(2.2, 3.1, deepB.x)) : 0.0;
  float2 lc = q0 - float2(0.0, 2.0);
  float lr = length(lc);
  if (lens > 0.0) q0 = mix(q0, float2(0.0, 2.0) + lc * (1.0 - 729.0 / max(lr * lr, 60.0)), lens);
  float dist = mix(6.0, 142.0, E);
  float el = mix(0.06, 0.40, E) + 0.035 * sin(tw(42.0)) * E * sway;
  float roll = 0.42 + 0.02 * sin(tw(32.0)) * sway;
  float2 s0 = rotm(q0, roll);
  float3 fw = float3(0.0, -sin(el), cos(el));
  float3 uu = float3(0.0, cos(el), sin(el));
  float3 ro = -fw * dist;
  float3 rd = fw * 142.0 + float3(s0.x, 0.0, 0.0) - uu * s0.y;
  float2 drift = 3.8 * float2(cos(tw(1.0)), sin(tw(1.0)));
  float v = 0.045 + 0.07 * vnoise((q0 + float2(54.0, 74.0)) * 0.04 + drift);
  float tr = 1.0;
  float op = 0.0;
  float zP = 100000.0;
  float dk = 0.0;
  // darkHalo: el disco crece; su ×2, un poco más.
  float size = 0.88 + 0.14 * feat.x + 0.05 * boost.x;
  for (int i = 0; i < 3; ++i) {
    float lay = 1.0 - float(i);
    float T = (lay * 1.7 - ro.y) / rd.y;
    if (T > 0.0) {
      float3 P = ro + rd * T;
      float2 q = P.xz / size;
      float r = length(q);
      if (r < 92.0) {
        float z = T * 142.0;
        float2 sq = rotm(q, -tw(13.0));
        float ph = 2.0 * atan(q.y, q.x + 0.001) - 4.6 * log(max(r, 1.0) / 6.0) + tw(48.0);
        float cs = 0.5 + 0.5 * cos(ph);
        float arm = pow(cs, 2.5) * smoothstep(7.0, 15.0, r);
        float n = vnoise(sq * 0.13 + lay * 0.6) * vnoise(sq * 0.31 + 9.0);
        float fine = vnoise(sq * 0.85 + lay * 3.0);
        float edge = smoothstep(64.0, 42.0, r);
        float fade = smoothstep(3.0, 16.0, z);
        float clump = 0.35 + 1.7 * n + 0.5 * fine * fine;
        float shape = mix(0.62, 0.30 + 1.15 * arm, arms);
        float thin = lay * lay > 0.5 ? 0.72 * step(0.16, arm * n * 2.0) : 1.0;
        dk += tr * 0.5 * exp(-r / 36.0) * clump * shape * edge * fade * thin;
        if (i == 1) {
          float lane = pow(0.5 + 0.5 * cos(ph + 1.15), 3.0) * smoothstep(8.0, 16.0, r) * edge
            * smoothstep(0.25, 0.6, fine * 0.6 + n * 0.9);
          tr *= 1.0 - 0.72 * lane * fade;
          zP = z;
          op = edge * (0.35 + 0.4 * arm) * fade;
          float kn = arms * smoothstep(0.55, 0.9, arm) * smoothstep(0.62, 0.76, vnoise(sq * 0.22 + 31.0))
            * smoothstep(56.0, 40.0, r) * fade;
          tint = max(tint, kn);
          dk += 0.3 * kn;
          // rProcess: el polvo dorado brilla sobre las crestas del disco, girando con él.
          if (layerB.w > 0.0 && abs(layerB.x - 3.0) < 0.5) {
            dk += layerB.w * 0.16 * smoothstep(0.6, 0.95, cs) * smoothstep(10.0, 18.0, r) * edge
              * smoothstep(0.45, 0.8, fine) * fade;
          }
          // Fusionar: la onda del golpe recorre el plano del disco.
          if (fu > 3.5) {
            float wx = (r - (fu - 3.5) * 34.0) / 3.2;
            dk += 0.75 * exp(-wx * wx) * (1.0 - smoothstep(4.5, 5.5, fu)) * (0.5 + 0.8 * fine);
          }
          // neutronMerger: destellos de kilonova sobre el plano del disco (uno, dos o tres según el
          // rasgo), que suben en medio segundo y se apagan en uno y medio, sin parpadeo.
          for (int k = 0; k < 3; ++k) {
            float fk = float(k);
            float on = clamp(feat.w * 3.0 - fk, 0.0, 1.0);
            if (on > 0.0) {
              float per = 8.0 + 2.0 * fk;
              float c = deepA.y / per;
              float cyc = floor(c);
              float u = fract(c) * per;
              float rad = 12.0 + 30.0 * hash21(float2(cyc, fk + 3.0));
              float ang = 6.2832 * hash21(float2(cyc, fk + 7.0));
              float2 kd = q - rad * float2(cos(ang), sin(ang));
              float env = smoothstep(0.0, 0.5, u) * exp(-max(u - 0.5, 0.0) / 0.6);
              dk += on * env * (0.55 + 0.35 * boost.w) * exp(-dot(kd, kd) / 7.0) * fade;
            }
          }
        }
      }
    }
  }
  // Núcleo: una bola de luz; el polvo de adelante la cruza y ella tapa el disco de atrás. galaxyMerger
  // lo agranda y lo enciende.
  float3 rn = normalize(rd * float3(1.0, 1.5, 1.0));
  float3 o2 = ro * float3(1.0, 1.5, 1.0);
  float b = length(cross(o2, rn));
  float coreSize = 46.0 * (0.8 + 0.3 * feat.z + 0.1 * boost.z);
  float core = exp(-b * b / coreSize) + 0.35 * exp(-b / 9.0);
  float front = step(zP, dist);
  float coreGain = 0.92 * (0.85 + 0.2 * feat.z + 0.1 * boost.z + 0.5 * bp.z);
  float hit = hitv(fu);
  v += dk * (1.0 - 0.55 * core * (1.0 - front))
    + coreGain * core * mix(1.0, tr * 0.9 + 0.1, front) * (1.0 + 0.9 * hit);
  v += hit * 0.5 * exp(-b / 16.0);
  // Chorro relativista: sale por el eje del disco hacia los dos lados (la mitad de abajo pasa detrás
  // del disco) y se alarga durante el brote.
  if (jet > 0.0) {
    float y = abs(s0.y);
    float w = 0.75 + y * 0.028;
    float L = 30.0 + 30.0 * sur;
    float behind = s0.y > 0.0 ? 1.0 - 0.8 * min(1.0, op * 1.5) : 1.0;
    v += jet * behind * exp(-s0.x * s0.x / (w * w)) * smoothstep(3.0, 8.0, y) * smoothstep(L + 6.0, L - 12.0, y)
      * (0.34 + 0.5 * sur + 0.16 * sin(y * 0.5 - tw(764.0)));
    v += sur * 0.14 * exp(-b / 22.0);
  }
  // darkHalo: un halo ancho y tenue alrededor de todo.
  v += (0.06 * feat.x + 0.05 * boost.x + 0.3 * bp.x) * exp(-b / 40.0);
  // Estrellas en dos profundidades: las de adelante se corren más con el vaivén.
  float dp = 4.0 * deepA.x;
  float2 sh = float2(66.8 * cos(tw(1.0)), 9.0 * sin(tw(42.0))) * (4.0 / dp) * sway;
  float bg = deepStars(px + floor(sh * 0.25), dp * dp / 16.0) * 0.8
    + deepStars(px + 400.0 + floor(sh), dp * dp / 52.0) * 1.3;
  float clear = (1.0 - min(1.0, op * 1.5));
  v += bg * clear * step(0.12, 1.0 - core);
  // Canibalismo: tres galaxias satélite en órbitas inclinadas, más chicas cuanto más lejos, con su
  // estela; pasan por delante y por detrás del disco.
  if (sats > 0.0) {
    for (int i = 0; i < 3; ++i) {
      float f = float(i);
      float3 g = projg(sat3(f, 0.0, fu, eaten), ro, fw, uu);
      if (g.z > 5.0) {
        float k = 142.0 / g.z;
        float hid = g.z > zP ? (1.0 - op) * tr : 1.0;
        float2 d = s0 - g.xy;
        float back = satBack(f, fu, eaten);
        v += sats * back * hid * smallGal(d, tw(31.0) + f * 2.2, (3.6 + f * 0.7) * k, 0.6);
        float2 prev = d;
        float tail = 0.0;
        for (int j = 1; j < 9; ++j) {
          float a = float(j);
          float ago = a * 0.09 + a * a * 0.06;
          float3 w = projg(sat3(f, ago, fu, eaten), ro, fw, uu);
          float2 e = s0 - w.xy;
          float2 ab = e - prev;
          float m = clamp(-dot(prev, ab) / max(dot(ab, ab), 0.01), 0.0, 1.0);
          float2 c = prev + ab * m;
          float ww = (1.1 + a * 0.2) * 142.0 / max(w.z, 12.0);
          tail = max(tail, (1.0 - a / 9.0) * exp(-dot(c, c) / (ww * ww)));
          prev = e;
        }
        v += 0.5 * sats * back * hid * tail * E;
      }
    }
  }
  // La lente: el anillo de luz curvada.
  if (lens > 0.0) v += lens * 0.12 * exp(-(lr - 27.0) * (lr - 27.0) / 49.0);
  // dwarfGalaxy: galaxias enanas lejanas, detrás del disco (hasta seis, según el rasgo).
  float dwarfs = feat.y + 0.3 * boost.y;
  for (int k = 0; k < 6; ++k) {
    float fk = float(k);
    float on = clamp(dwarfs * 6.0 - fk, 0.0, 1.0);
    if (on > 0.0) {
      float2 c = float2(hash21(float2(fk, 1.0)) * 100.0 - 50.0, hash21(float2(fk, 2.0)) * 140.0 - 70.0);
      float z = hash21(float2(fk, 3.0));
      float g = smallGal(q0 - c, hash21(float2(fk, 5.0)) * 3.14 + tw(6.0), 2.0 + z * z * 5.0,
        0.28 + 0.6 * hash21(float2(fk, 7.0)));
      v += on * (0.22 + 0.3 * z) * g * clear * (0.8 + 0.8 * bp.y);
    }
  }
  return v;
}

// Ruido del polvo de los anillos (maqueta solar): cada anillo de 1,6 de ancho gira a su velocidad, más
// rápido adentro (vueltas enteras por período: 1719 / (k*1,6+6)^1,2).
float ringDust(float r, float a) {
  float k = floor(r / 1.6);
  float w = a + tw(floor(1719.0 / pow(k * 1.6 + 6.0, 1.2))) + hash21(float2(k, 2.0)) * 6.28;
  return vnoise(float2(cos(w), sin(w)) * (2.0 + r * 0.28) + k * 7.3);
}
float ringGap(float r, float c, float w) {
  float x = (r - c) / w;
  return exp(-x * x);
}

// La era solar (escena 4): el disco de polvo alrededor del Sol, con sus anillos y surcos, en
// perspectiva. q0: el punto en unidades de la maqueta desde el centro; px: el píxel deep; feat, boost,
// bp: rasgos (densidad del polvo, grumos en los anillos, escarcha afuera, protoplanetas en los surcos),
// ×2 y pulsos. E: la entrada de la cámara; negativa, el Sol todavía apagado (la transición dawn).
// orbit: la órbita de Júpiter, 0 adentro y 1 afuera. emb: la capa de los tres embriones (0..1). apprA: la
// cámara de la transición approach: zoom (telefoto, el ángulo se cierra) sobre el punto (x, z) del disco que
// sigue; con zoom 0 (sin transición) es la cámara de siempre, mirando al Sol.
float solar(float2 q0, float2 px, float4 feat, float4 boost, float4 bp, float E, float4 ident,
    float orbit, float emb) {
  float sway = deepA.z;
  orbit = orbit * orbit * (3.0 - 2.0 * orbit);
  float sunOn = clamp(1.0 + E, 0.0, 1.0);
  float cam = max(E, 0.0);
  cam = cam * cam * (3.0 - 2.0 * cam);
  float J = ident.x;
  float grains = ident.y;
  float belt = ident.z;
  // Cámara: desde adentro del disco (cam 0) hasta casi de frente, con un vaivén lento.
  float dist = mix(62.0, 150.0, cam);
  float el = mix(0.06, 1.08, cam) + 0.03 * sin(tw(36.0)) * sway * cam;
  float2 s0 = rotm(q0, 0.015 * sin(tw(28.0)) * sway);
  float3 fw = float3(0.0, -sin(el), cos(el));
  float3 uu = float3(0.0, cos(el), sin(el));
  float zoomA = max(apprA.x, 1.0);
  float3 ro = float3(apprA.y, 0.0, apprA.z) - fw * dist;
  float3 rd = fw * 142.0 + (float3(s0.x, 0.0, 0.0) - uu * s0.y) / zoomA;
  emb = max(emb, apprA.w);
  float2 drift = 3.0 * float2(cos(tw(1.0)), sin(tw(1.0)));
  float v = 0.03 + 0.06 * vnoise((q0 + float2(54.0, 74.0)) * 0.05 + drift);
  float r = 1000.0;
  float hitT = 1000000.0;
  float disk = 0.0;
  float rj = mix(21.0, 38.0, orbit);
  float aj = tw(57.0);
  float T = -ro.y / rd.y;
  if (T > 0.0) {
    float3 P = ro + rd * T;
    float2 q = P.xz;
    r = length(q);
    hitT = T * length(rd);
    float a = atan(q.y, q.x + 0.001);
    float prof = smoothstep(6.0, 11.0, r) * smoothstep(56.0, 46.0, r);
    if (prof > 0.0) {
      // Los tres surcos; Júpiter barre los suyos y abre el propio, con ondas que arrastra.
      float g = 1.0 - (0.8 * ringGap(r, 17.0, 1.8) + 0.75 * ringGap(r, 29.0, 2.4) + 0.6 * ringGap(r, 42.0, 2.0)) * (1.0 - J);
      g *= 1.0 - 0.93 * J * exp(-pow((r - rj) / 6.2, 4.0));
      float dd = ringDust(r, a);
      // solarNebula: el polvo es más denso; su ×2, un poco más.
      float dens = 0.72 + 0.3 * feat.x + 0.1 * boost.x + 0.3 * bp.x;
      disk = g * prof * (0.18 + 0.5 * exp(-r / 26.0)) * (0.45 + 1.1 * dd) * dens;
      // Júpiter: brilla más el lado del disco que su órbita potencia (adentro la acreción, afuera el hielo).
      disk *= 1.0 + J * (0.3 * (1.0 - orbit) * smoothstep(rj, rj - 5.0, r) + 0.35 * orbit * smoothstep(rj, rj + 5.0, r));
      if (J > 0.0) {
        float da = a - aj;
        float out1 = r - rj;
        float lag = da + out1 * 0.075;
        lag = lag - 6.28318 * floor((lag + 3.14159) / 6.28318);
        disk += J * prof * 0.5 * exp(-lag * lag / 0.03) * exp(-abs(out1) / 13.0) * step(4.0, abs(out1));
      }
      // accretion: grumos que brillan sobre los anillos, girando con el polvo.
      float knot = smoothstep(0.72, 0.9, vnoise(rotm(q, tw(9.0)) * 0.32 + 17.0)) * g;
      disk += (0.3 * feat.y + 0.1 * boost.y + 0.4 * bp.y) * knot * prof;
      // iceLine: escarcha en la mitad de afuera, motas claras con un tinte frío.
      float frost = smoothstep(28.0, 36.0, r) * prof * step(0.93, hash21(floor(q * 1.4)));
      float fz = feat.z + 0.3 * boost.z + bp.z;
      disk += 0.18 * fz * frost;
      addTint(0.45 * min(1.0, fz) * frost, float3(0.62, 0.84, 0.95));
      // nearbySupernova: granos radiactivos violetas que titilan y giran con el polvo.
      if (grains > 0.0) {
        float k = floor(r / 2.2);
        float w = a + tw(floor(1719.0 / pow(k * 2.2 + 6.0, 1.2)));
        float seg = floor(k * 3.0 + 6.0);
        float s = floor((w / 6.28318 + 20.0) * seg);
        float hh = hash21(float2(s, k));
        float twk = 0.55 + 0.45 * sin(tw(150.0 + floor(hh * 300.0)) + hh * 70.0);
        float on1 = grains * step(0.9, hh) * smoothstep(9.0, 13.0, r) * smoothstep(52.0, 47.0, r) * max(0.25, g);
        disk += on1 * 0.38 * twk;
        addTint(on1 * (0.45 + 0.55 * twk), float3(0.8, 0.42, 0.95));
      }
      // planetEmbryo: protoplanetas chicos en los surcos (hasta tres, según el rasgo).
      for (int i = 0; i < 3; ++i) {
        float fi = float(i);
        float on = clamp((feat.w + 0.3 * boost.w) * 3.0 - fi, 0.0, 1.0) * (1.0 - emb);
        if (on > 0.0) {
          float rr = fi < 0.5 ? 17.0 : (fi < 1.5 ? 29.0 : 42.0);
          float an = tw(floor(1719.0 / pow(rr + 6.0, 1.2))) + fi * 2.1;
          float2 e = q - rr * float2(cos(an), sin(an));
          disk += on * (0.75 + 0.5 * bp.w) * exp(-dot(e, e) / 1.6);
        }
      }
    }
    // splitComet: un cinturón de hielo celeste en el borde del disco.
    if (belt > 0.0) {
      float k = floor(r / 1.5);
      float w = a - tw(8.0);
      float n = vnoise(float2(cos(w), sin(w)) * 13.0 + k * 3.1);
      float b = belt * exp(-pow((r - 50.5) / 2.6, 2.0)) * smoothstep(0.35, 0.75, n);
      v += b * 0.42;
      if (b > 0.05) addTint(min(1.0, b * 1.5), float3(0.36, 0.62, 0.78));
    }
  }
  v += disk;
  // Estrellas lejos del disco.
  float dp = 4.0 * deepA.x;
  float2 sh = float2(40.0 * cos(tw(1.0)), 6.0 * sin(tw(36.0))) * (4.0 / dp) * sway;
  float bg = deepStars(px + floor(sh * 0.25), dp * dp / 16.0) * 0.8
    + deepStars(px + 400.0 + floor(sh), dp * dp / 52.0) * 1.2;
  v += bg * smoothstep(50.0, 58.0, r);
  // El Sol, en el centro de la mira: tapa lo que hay detrás.
  float rr = length(s0) * dist / 142.0;
  if (apprA.x > 0.0) {
    // La cámara sigue a otro punto: el Sol ya no está en la mira, sino a lo que pasa el rayo de su centro.
    float3 ndS = normalize(rd);
    float bS = dot(ro, ndS);
    rr = bS < 0.0 ? sqrt(max(dot(ro, ro) - bS * bS, 0.0)) : 1000.0;
  }
  float sun = sunOn * (1.2 * exp(-pow(rr / 6.0, 4.0)) + 0.55 * exp(-rr / 10.8));
  v += sun;
  if (rr < 9.0) tint *= 1.0 - sunOn;
  // Júpiter: una esfera en el plano del disco, iluminada por el Sol, que tapa el polvo de atrás.
  if (J > 0.0) {
    float3 c = float3(cos(aj), 0.0, sin(aj)) * rj;
    float3 nd = normalize(rd);
    float3 oc = ro - c;
    float bb = dot(oc, nd);
    float R0 = 6.2;
    float disc = bb * bb - dot(oc, oc) + R0 * R0;
    if (disc > 0.0) {
      float tj = -bb - sqrt(disc);
      if (tj > 0.0 && tj < hitT) {
        float3 N = (ro + nd * tj - c) / R0;
        float lit = smoothstep(-0.7, 0.8, dot(N, normalize(-c)) * sunOn);
        v = mix(v, 0.26 + 0.42 * lit, J);
        tint = 0.0;
        if (sin(N.y * 11.0 + 0.6) > -0.1) addTint(J, float3(0.9, 0.46, 0.28));
      }
    }
  }
  // habitableZone: tres embriones dentro de la órbita interior de Júpiter, con la velocidad angular del
  // polvo a su radio (las mismas cuentas de embryo-orbit.ts). Los de los costados, rocosos y oscuros;
  // el del medio, más grande, con el resplandor tibio de la lava. Sin agua.
  if (emb > 0.0) {
    float3 nd = normalize(rd);
    float tSun = -dot(ro, nd);
    for (int i = 0; i < 3; ++i) {
      float fi = float(i);
      float er = ${EMB_RADIUS};
      float es = ${EMB_SIZE};
      float ea = ${EMB_PHASE} + tw(${EMB_TURNS});
      float3 c = float3(cos(ea), 0.0, sin(ea)) * er;
      float3 oc = ro - c;
      float bb = dot(oc, nd);
      float miss2 = max(dot(oc, oc) - bb * bb, 0.0);
      float mid = (fi > 0.5 && fi < 1.5) ? 1.0 : 0.0;
      if (mid > 0.5 && bb < 0.0) {
        float halo = exp(-max(sqrt(miss2) - es, 0.0) / 1.1);
        v += emb * 0.4 * halo;
        addTint(emb * 0.8 * halo, float3(1.0, 0.55, 0.22));
      }
      float disc = es * es - miss2;
      if (disc > 0.0) {
        float tj = -bb - sqrt(disc);
        if (tj > 0.0 && (tj < tSun || rr > 9.0)) {
          float3 N = (ro + nd * tj - c) / es;
          float lit = smoothstep(-0.7, 0.8, dot(N, normalize(-c)) * sunOn);
          float rock = vnoise(N.xy * 3.2 + fi * 5.0 + N.z * 2.0);
          float body = 0.05 + 0.3 * lit * (0.5 + 0.7 * rock);
          float lava = mid * smoothstep(0.55, 0.78, vnoise(N.xy * 4.5 + 9.0 + N.z * 3.0 + float2(cos(tw(5.0)), sin(tw(5.0)))));
          body += lava * 0.5;
          v = mix(v, body, emb);
          tint = mix(tint, 0.0, emb);
          addTint(emb * (0.35 + 0.65 * lava) * mid, float3(1.0, 0.5, 0.2));
        }
      }
    }
  }
  return v;
}

// Ruido de valor 3D de verdad (8 vértices de la red, con el hash de la app) y el giro del globo
// alrededor de su eje. Antes era la suma de tres ruidos 2D, uno por plano: cada uno es constante a lo
// largo de un eje y en la esfera dibujaba manchas estiradas con bordes rectos que "cortaban" la
// superficie al girar. Cada capa z corre el hash en (1.618, 2.414) para no repetir la de al lado. El
// contraste se baja a 0.6 para que la lava cubra lo mismo que con el promedio de tres ruidos.
// h3 hashea el vértice entero c siempre con la misma cuenta: si cada celda sumara sus desplazamientos
// en otro orden, el redondeo daría otro hash para el vértice compartido y el ruido saltaría en las
// caras de la red (costuras rectas en la lava).
float h3(float3 c) {
  return hash21(c.xy + c.z * float2(1.618, 2.414));
}
float n3(float3 q) {
  float3 i = floor(q);
  float3 f = q - i;
  f = f * f * (3.0 - 2.0 * f);
  float a = mix(mix(h3(i), h3(i + float3(1.0, 0.0, 0.0)), f.x),
    mix(h3(i + float3(0.0, 1.0, 0.0)), h3(i + float3(1.0, 1.0, 0.0)), f.x), f.y);
  float c = mix(mix(h3(i + float3(0.0, 0.0, 1.0)), h3(i + float3(1.0, 0.0, 1.0)), f.x),
    mix(h3(i + float3(0.0, 1.0, 1.0)), h3(i + float3(1.0, 1.0, 1.0)), f.x), f.y);
  return 0.5 + (mix(a, c, f.z) - 0.5) * 0.6;
}
// Medio ancho (en valor del ruido) del paso de la corteza oscura a la lava, alrededor del umbral. Más
// chico: bordes más duros; más grande: más suave pero la lava pierde brillo. Probados: 0.05 (el de
// antes, duro), 0.09, 0.125 y 0.175 (lavado). La cantidad de lava casi no cambia.
const float LAVA_EDGE = 0.09;
float3 spinY(float3 q, float a) {
  float c = cos(a);
  float s = sin(a);
  return float3(q.x * c + q.z * s, q.y, q.z * c - q.x * s);
}
// Un punto de la esfera unidad por latitud y longitud.
float3 spherePt(float la, float lo) {
  return float3(cos(la) * sin(lo), sin(la), cos(la) * cos(lo));
}
// Distancia del rayo (ro, rd normalizado) a una esfera de centro c y radio R, o -1 si no la toca.
float hitSphere(float3 ro, float3 rd, float3 c, float R) {
  float3 oc = ro - c;
  float b = dot(oc, rd);
  float disc = b * b - dot(oc, oc) + R * R;
  if (disc < 0.0) return -1.0;
  return -b - sqrt(disc);
}

// La era planetaria (escena 5): el globo de lava entero, que gira, visto por una cámara con perspectiva.
// Coordenadas de la maqueta: x a la derecha, y hacia abajo, z hacia la cámara. q0: el punto en unidades
// de la maqueta desde el centro; feat, boost, bp: rasgos (cantidad de lava, resplandor del borde, placas
// de corteza oscura, puntos de erupción), ×2 y pulsos. E: el tamaño del globo (la brasa de "disk" que
// crece hasta 1). pressure: la presión (0..1); released: segundos desde que se liberó (0: nada);
// formed: segundos desde La Tierra (0: todavía no; desde ahí, un borde azul fino). craters: cuántos.
// aur: la capa de auroras de los polos (0..1).
float planet(float2 q0, float2 px, float4 feat, float4 boost, float4 bp, float E, float4 ident,
    float pressure, float released, float formed, float craters, float aur) {
  float sway = deepA.z;
  float size = mix(0.1, 1.0, E);
  float Rs = 10.0 * size;
  float D = 36.9;
  float yaw = 0.06 * sin(tw(36.0)) * sway;
  float3 ro = spinY(float3(0.0, 0.0, D), yaw);
  float3 rd = spinY(normalize(float3(q0.x, q0.y, -142.0)), yaw);
  float3 L = normalize(float3(-0.55, -0.6, 0.45));
  float spin = tw(17.0);
  float tect = ident.x;
  float moon = ident.y;
  float crat = ident.z;
  float er = released > 0.0 ? exp(-released * 1.3) : 0.0;
  // Radio del globo en la pantalla (unidades de la maqueta) y el punto respecto de su centro.
  float Rp = 142.0 * Rs / sqrt(D * D - Rs * Rs);
  float r = length(q0) / Rp;
  float2 e = q0 / Rp;
  float v = 0.02 + 0.04 * vnoise(q0 * 0.05 + 3.0);
  float tg = hitSphere(ro, rd, float3(0.0), Rs);
  float glowK = 0.25 + 0.35 * min(1.2, feat.y + 0.3 * boost.y) + 0.4 * bp.y;
  if (tg > 0.0) {
    float3 N = (ro + rd * tg) / Rs;
    N = spinY(N, -yaw);
    float lit = smoothstep(-0.15, 0.9, dot(N, L));
    float3 P = spinY(N, spin);
    // bombardment: más lava; tectónica, un poco menos (la corteza se parte en placas).
    float lavaLo = 0.52 - 0.08 * min(1.2, feat.x + 0.3 * boost.x) + 0.06 * tect;
    float n = n3(P * 2.2) * 0.62 + n3(P * 6.0 + 5.0) * 0.38;
    float lava = smoothstep(lavaLo + 0.05 - LAVA_EDGE, lavaLo + 0.05 + LAVA_EDGE, n);
    float crust = 0.1 + 0.34 * lit * (0.45 + n3(P * 13.0));
    float3 flow = 0.6 * float3(sin(tw(23.0)), cos(tw(23.0)), 0.0);
    v = mix(crust, 0.46 + 0.46 * n3(P * 5.0 + flow) + 0.25 * bp.x, lava);
    // crust: placas de corteza oscura que tapan la lava.
    float fz = min(1.0, feat.z + 0.3 * boost.z);
    float plates = smoothstep(0.56, 0.6, n3(P * 1.6 + 31.0));
    v = mix(v, 0.06 + 0.12 * lit + 0.3 * bp.z, fz * 0.6 * plates);
    v *= 0.5 + 0.5 * smoothstep(0.0, 0.35, N.z);
    // Chico (la brasa que crece en "disk"), todavía al rojo.
    v = mix(v, 0.9, 0.75 * (1.0 - E));
    // volcano: puntos de erupción con un anillo de humo oscuro.
    for (int i = 0; i < 5; ++i) {
      float fi = float(i);
      float on = clamp((feat.w + 0.3 * boost.w) * 5.0 - fi, 0.0, 1.0);
      if (on > 0.0) {
        float3 Q = spherePt(hash21(float2(fi, 1.0)) * 1.5 - 0.75, fi * 1.3 + hash21(float2(fi, 2.0)));
        float g = distance(P, Q);
        float puff = 0.8 + 0.2 * sin(tw(90.0 + fi * 13.0));
        v += on * (0.55 + 0.4 * bp.w) * puff * exp(-g * g / 0.004);
        v *= 1.0 - on * 0.45 * exp(-pow((g - 0.13) / 0.04, 2.0));
      }
    }
    // plateTectonics: grietas que brillan con la presión y estallan al liberarla.
    if (tect > 0.0) {
      float n1 = n3(P * 1.9 + 11.0) - 0.5;
      float n2 = n3(P * 1.7 + float3(37.0, 5.0, 2.0)) - 0.5;
      float wd = 0.016 + 0.012 * pressure + 0.03 * er;
      float ln = max(exp(-n1 * n1 / (wd * wd)), exp(-n2 * n2 / (wd * wd)));
      v = mix(v, 0.5 + 0.35 * pressure + 0.6 * er, tect * ln * (0.75 + 0.25 * N.z));
    }
    // lateBombardment: los cráteres de los meteoritos cazados, que giran con el planeta.
    if (crat > 0.0) {
      float3 Ls = spinY(L, spin);
      for (int k = 0; k < ${IDENTITY_LIGHTS}; ++k) {
        float fk = float(k);
        if (fk >= craters) break;
        float3 Q = spherePt(hash21(float2(fk, 11.0)) * 2.0 - 1.0, fk * 2.4);
        float fresh = 0.0;
        float3 c = idLights[k];
        if (c.z >= 0.0) {
          // Cazado en esta sesión: donde cayó el meteorito, con el giro que tenía el globo entonces.
          float2 s = (c.xy + 0.5 - center) * (108.0 / width) / Rp;
          float sl = length(s);
          if (sl > 0.95) s *= 0.95 / sl;
          float3 N0 = float3(s, sqrt(max(0.0, 1.0 - dot(s, s))));
          Q = spinY(N0, c.z * ${DEEP_TURN.toFixed(7)} * 17.0);
          float ago = deepA.y - c.z;
          ago = ago < 0.0 ? ago + ${LAYER_TIME_PERIOD.toFixed(1)} : ago;
          fresh = exp(-ago * 0.7);
        }
        float sz = 0.1 + 0.1 * hash21(float2(fk, 14.0));
        float g = distance(P, Q) / sz;
        if (g < 3.4) {
          float bowl = smoothstep(1.0, 0.75, g);
          float side = dot(normalize(P - Q + 0.0001), Ls);
          v = mix(v, 0.1 + 0.16 * max(0.0, -side) + 1.1 * fresh, crat * bowl * 0.9);
          v += crat * exp(-pow((g - 1.12) / 0.2, 2.0)) * (0.2 + 0.24 * side + 0.6 * fresh);
        }
      }
    }
    // ironCore: el resplandor del borde.
    v += glowK * 0.6 * pow(1.0 - N.z, 3.0);
    // magneticField: óvalos de auroras verdes con el borde violeta en los dos polos; las cortinas
    // ondulan con ruido (quietas con movimiento reducido) y asoman por el limbo.
    if (aur > 0.0) {
      float colat = acos(clamp(abs(N.y), 0.0, 1.0));
      float phi = atan(N.z, N.x + 0.001);
      float2 wv = 1.5 * float2(cos(tw(37.0)), sin(tw(37.0))) * sway;
      float cur = 0.4 + 0.6 * vnoise(float2(phi * 2.6, colat * 9.0) + wv);
      float ag = exp(-pow((colat - 0.5) / 0.14, 2.0)) * cur;
      float av = exp(-pow((colat - 0.7) / 0.07, 2.0)) * cur;
      float vis = 0.35 + 0.65 * smoothstep(-0.1, 0.5, N.z);
      v += aur * vis * (0.5 * ag + 0.28 * av);
      addTint(aur * min(1.0, ag * 1.4), float3(0.25, 0.95, 0.55));
      addTint(aur * min(1.0, av * 1.6), float3(0.62, 0.4, 0.95));
    }
    // La Tierra: un pulso al nacer y un borde azul fino desde entonces.
    if (formed > 0.0) {
      float pulse = exp(-formed * 1.5);
      v += 0.5 * pulse * (0.4 + 0.6 * pow(1.0 - N.z, 2.0));
      float rim = smoothstep(0.94, 0.995, r) * (0.6 + 0.4 * dot(normalize(e + 0.0001), normalize(L.xy)));
      addTint(min(1.0, rim * 1.3 + pulse * 0.6), float3(0.3, 0.62, 0.98));
    }
  } else {
    // Afuera: estrellas y el resplandor de la lava alrededor del globo.
    float dp = 4.0 * deepA.x;
    float2 sh = float2(30.0 * cos(tw(1.0)), 6.0 * sin(tw(36.0))) * (4.0 / dp) * sway;
    v += deepStars(px + floor(sh * 0.25), dp * dp / 16.0) * 0.8
      + deepStars(px + 400.0 + floor(sh), dp * dp / 52.0) * 1.2;
    v += glowK * (1.2 + 2.0 * (1.0 - E)) * exp(-(r - 1.0) * Rp / 4.5) * (0.55 + 0.45 * dot(normalize(e), normalize(L.xy)));
    // magneticField: las cortinas asoman por el limbo, sobre los polos.
    if (aur > 0.0) {
      float up = smoothstep(0.55, 0.9, abs(e.y) / max(r, 0.001));
      float ax = e.x * Rp;
      float rayN = vnoise(float2(ax * 0.55, e.y < 0.0 ? 3.0 : 8.0) + 1.5 * float2(cos(tw(29.0)), sin(tw(29.0))) * sway);
      float c1 = aur * smoothstep(0.7, 1.0, E) * up * exp(-(r - 1.0) * Rp / 2.6) * exp(-pow(ax / (0.55 * Rp), 2.0)) * (0.35 + 0.9 * rayN);
      v += 0.5 * c1;
      addTint(min(1.0, c1 * 1.6), float3(0.25, 0.95, 0.55));
    }
    if (formed > 0.0) {
      float halo = exp(-(r - 1.0) * Rp / 0.8);
      v += 0.2 * halo;
      addTint(halo, float3(0.3, 0.62, 0.98));
    }
    // La liberación de la presión: chorros de lava que salen del borde.
    if (tect > 0.0 && er > 0.02) {
      for (int i = 0; i < 5; ++i) {
        float fi = float(i);
        float a = fi * 1.31 + 0.4;
        float2 ax = float2(cos(a), sin(a));
        float2 d = q0 - ax * Rp;
        float x = dot(d, ax);
        float y = dot(d, float2(-ax.y, ax.x));
        float w = 1.3 + max(x, 0.0) * 0.38;
        float front = released * 22.0;
        v += tect * 1.5 * exp(-y * y / (w * w)) * step(-1.0, x) * exp(-max(x, 0.0) / 9.0)
          * smoothstep(4.0 + front, front - 4.0, x) * (0.45 + 0.8 * vnoise(float2(x * 0.4 - released * 9.0, y * 0.5 + fi * 7.0)))
          * min(1.0, er * 1.8);
      }
    }
  }
  // Theia: la Luna, en una órbita inclinada; pasa por delante y por detrás del globo.
  if (moon > 0.0) {
    float a = tw(67.0) + 2.2;
    float Ro = 12.5 * size;
    float2 xy = rotm(float2(cos(a) * Ro, sin(a) * Ro * 0.37), -0.32);
    float3 M = float3(xy, sin(a) * Ro * 0.93);
    float Rm = 1.75 * size;
    float tm = hitSphere(ro, rd, M, Rm);
    if (tm > 0.0 && (tg < 0.0 || tm < tg)) {
      float3 Nm = spinY((ro + rd * tm - M) / Rm, -yaw);
      float ml = smoothstep(-0.2, 0.9, dot(Nm, L));
      float m = vnoise(Nm.xy * 2.3 + 4.0);
      v = mix(v, 0.1 + 0.78 * ml * (0.62 + 0.55 * smoothstep(0.35, 0.6, m)), moon);
      tint = 0.0;
      addTint(moon, float3(0.72, 0.74, 0.82));
    }
  }
  return v;
}

// La nubosidad del planeta en el punto P (rainfall: más nubes con más lluvia).
float cloudAt(float3 P, float more) {
  float3 w = P * 2.6 + float3(0.8 * sin(tw(3.0)), 0.0, 0.8 * cos(tw(3.0)));
  w += 0.55 * float3(n3(P * 3.1 + 9.0), n3(P * 2.7 + 21.0), n3(P * 3.3 + 2.0));
  float lo = 0.6 - 0.08 * more;
  return smoothstep(lo, lo + 0.15, n3(w * float3(1.0, 1.9, 1.0)) * 0.7 + n3(w * 3.1) * 0.3);
}

// Tierra viva (escena 6): el mismo planeta más cerca, con mares donde había lava, continentes y nubes.
// La cámara se acerca y mira por encima del globo: el horizonte curvo queda arriba. q0: el punto en
// unidades de la maqueta desde el centro; feat, boost, bp: rasgos (cantidad de nubes, brillos tibios en
// el fondo del mar, verde tenue en las costas, destellos en el agua), ×2 y pulsos. E: la transición
// "ocean" (0: el globo de lava de la era planetaria; la lava se apaga, salen las nubes, suben los mares
// y la cámara se acerca hasta 1). copy: la autocopia (0..1); surge: el brote del caldo primordial;
// tides: la capa de mareas (0..1): la Luna sobre el horizonte y el mar que respira.
float earth(float2 q0, float2 px, float4 feat, float4 boost, float4 bp, float E, float4 ident,
    float copy, float surge, float tides) {
  float sway = deepA.z;
  float cool = smoothstep(0.0, 0.45, E);
  float steam = smoothstep(0.3, 0.65, E);
  float wet = smoothstep(0.45, 0.95, E);
  float zoom = smoothstep(0.25, 0.95, E);
  zoom = zoom * zoom * (3.0 - 2.0 * zoom);
  float D = mix(36.9, 15.35, zoom);
  float pitch = mix(0.0, 0.594, zoom);
  float yaw = 0.05 * sin(tw(36.0)) * sway;
  float3 ro = spinY(float3(0.0, 0.0, D), yaw);
  float3 rd = normalize(float3(q0.x, q0.y, -142.0));
  float cp = cos(pitch);
  float sp = sin(pitch);
  rd = spinY(float3(rd.x, rd.y * cp + rd.z * sp, -rd.y * sp + rd.z * cp), yaw);
  float3 L = normalize(float3(-0.55, -0.6, 0.45));
  // El giro del globo pasa del de la planetaria al de la órbita baja (más lento).
  float spin = mix(tw(17.0), tw(4.0), zoom);
  float scale = mix(1.0, 2.1, zoom);
  float seas = ident.x;
  float swirls = ident.y;
  float pools = ident.z;
  float v = 0.02 + 0.04 * vnoise(q0 * 0.05 + 3.0);
  float tg = hitSphere(ro, rd, float3(0.0), 10.0);
  if (tg > 0.0) {
    float3 N = (ro + rd * tg) / 10.0;
    // La normal vista desde la cámara (para la luz, el brillo del mar y el borde).
    float3 Nv = spinY(N, -yaw);
    Nv = float3(Nv.x, Nv.y * cp - Nv.z * sp, Nv.y * sp + Nv.z * cp);
    float lit = smoothstep(-0.15, 0.9, dot(Nv, L));
    float3 P = spinY(spinY(N, -yaw), spin) * scale;
    float n = n3(P * 2.2) * 0.62 + n3(P * 6.0 + 5.0) * 0.38;
    float lava = smoothstep(0.55 - LAVA_EDGE, 0.55 + LAVA_EDGE, n);
    float crust = 0.1 + 0.34 * lit * (0.45 + n3(P * 13.0));
    float3 flow = 0.6 * float3(sin(tw(23.0)), cos(tw(23.0)), 0.0);
    v = mix(crust, 0.46 + 0.46 * n3(P * 5.0 + flow), lava * (1.0 - cool));
    // cometWater: los mares ganan terreno y reflejan más luz.
    // tides: el nivel del mar respira, un ciclo cada ~7 s (171 vueltas por período), quieto sin vaivén.
    float lv = 0.66 - 0.185 * wet - 0.035 * seas + tides * 0.008 * sin(tw(171.0)) * sway;
    float sea = smoothstep(lv, lv + 0.012, n) * step(0.001, wet);
    float deep = smoothstep(lv, lv + 0.14, n);
    float3 Hh = normalize(L + float3(0.0, 0.0, 1.0));
    float w = 0.13 + 0.4 * lit * (1.0 - 0.45 * deep) + 0.05 * vnoise(q0 * 0.6 + 3.0 * float2(cos(tw(40.0)), sin(tw(40.0)))) * lit;
    w += 0.55 * pow(max(dot(Nv, Hh), 0.0), 38.0);
    v = mix(v, w, sea);
    float land = (1.0 - sea) * cool;
    // Primera vida: los continentes reverdecen (y más abajo, las luces de ciudad).
    float grown = step(0.001, earthA.x) * step(0.5, earthA.x * 1.25 - 0.55 * n3(P * 2.2 + 9.0));
    addTint(land * (0.35 + 0.65 * lit) * step(0.001, wet),
      mix(float3(0.78, 0.52, 0.3), float3(0.36, 0.8, 0.4), grown));
    if (sea > 0.5) {
      tint = 0.0;
      v += seas * 0.1 * lit * smoothstep(0.45, 0.7, n3(P * 9.0 + float3(0.0, 0.0, tw(2.0))));
      // hydrothermalVent: brillos tibios en el fondo del mar.
      float fy = min(1.2, feat.y + 0.3 * boost.y) + bp.y;
      float vent = smoothstep(0.62, 0.7, n3(P * 7.0 + 61.0)) * smoothstep(0.03, 0.12, n - lv);
      v += fy * vent * (0.18 + 0.08 * sin(tw(70.0) + n * 40.0));
      addTint(min(1.0, fy) * vent * 0.9, float3(1.0, 0.66, 0.3));
      // protocell: destellos mínimos que titilan en el agua.
      float fw = min(1.2, feat.w + 0.3 * boost.w) + bp.w;
      float sh = hash21(floor(px));
      if (sh > 1.0 - 0.012 * fw) v += 0.35 * (0.5 + 0.5 * sin(tw(120.0 + floor(sh * 200.0)) + sh * 60.0)) * lit;
      // selfCopy: remolinos esmeralda, más cuanto más creció la autocopia.
      if (swirls > 0.0) {
        float3 q = P * 2.4 + 1.5 * float3(n3(P * 2.0 + float3(tw(2.0))), n3(P * 2.2 + 31.0), n3(P * 1.8 + 53.0));
        float f1 = n3(q * 2.3) - 0.5;
        float f2 = n3(q * 4.1 + 8.0) - 0.5;
        float area = smoothstep(0.66 - copy * 0.34, 0.78 - copy * 0.34, n3(P * 1.9 + 13.0));
        float b = swirls * area * max(exp(-f1 * f1 / 0.0012), 0.75 * exp(-f2 * f2 / 0.001));
        v += b * 0.26 * lit;
        addTint(b * 1.1 * (0.5 + 0.5 * lit), float3(0.22, 0.86, 0.5));
      }
    } else {
      // rnaWorld: verde tenue en las costas.
      float fz = min(1.2, feat.z + 0.3 * boost.z) + bp.z;
      float shore = exp(-pow((lv - n) / 0.03, 2.0)) * wet;
      float green = min(1.0, fz * shore * 1.5);
      if (green > 0.05 && tint > 0.0 && tcol.x >= 0.0) tcol = mix(tcol, float3(0.45, 0.8, 0.45), green);
      // primordialSoup: charcas tibias rosas; brillan más en el brote.
      if (pools > 0.0) {
        float m = n3(P * 26.0 + 23.0);
        float lim = 0.645 - 0.035 * surge;
        float b = pools * smoothstep(lim, lim + 0.02, m) * wet;
        v = mix(v, 0.5 + 0.45 * surge, b);
        addTint(b * 1.2, float3(1.0, 0.52, 0.62));
      }
    }
    // Las luces van después de las costas y las charcas: no las tiñen.
    float spark = hash21(floor(px) + 3.0);
    float city = earthA.x * step(0.5, land) * (1.0 - smoothstep(0.7, 0.95, lit))
      * smoothstep(0.54, 0.62, n3(P * 3.2 + 50.0)) * step(0.7, spark);
    if (city > 0.1) {
      v = max(v, 0.45 + 0.5 * city * spark);
      tint = 1.0;
      tcol = float3(1.0, 0.74, 0.32);
    }
    float shoreLight = exp(-pow((n - lv) / 0.01, 2.0)) * wet;
    v += 0.16 * shoreLight * lit;
    // tides: el borde húmedo de la costa brilla, del lado del mar.
    float wetEdge = exp(-pow((n - lv - 0.007) / 0.007, 2.0)) * wet * tides;
    v += 0.3 * wetEdge * (0.5 + 0.5 * lit) * (0.8 + 0.2 * sin(tw(171.0)) * sway);
    addTint(wetEdge * 0.5, float3(0.55, 0.85, 0.95));
    float cl = cloudAt(P, min(1.2, feat.x + 0.3 * boost.x) + bp.x) * steam;
    v = mix(v, 0.16 + 0.8 * lit, cl * 0.9);
    tint *= 1.0 - cl;
    v = v * (0.55 + 0.45 * smoothstep(0.0, 0.35, Nv.z)) + 0.26 * pow(1.0 - Nv.z, 3.0) * (0.35 + lit);
  } else {
    float dp = 4.0 * deepA.x;
    float2 sh = float2(20.0 * cos(tw(1.0)), 6.0 * sin(tw(36.0))) * (4.0 / dp) * sway;
    v += deepStars(px + floor(sh * 0.25), dp * dp / 16.0) * 0.8
      + deepStars(px + 400.0 + floor(sh), dp * dp / 52.0) * 1.2;
    // La atmósfera: el resplandor del borde, del lado del Sol.
    float3 oc = ro;
    float b0 = dot(oc, rd);
    float miss = sqrt(max(0.0, dot(oc, oc) - b0 * b0)) - 10.0;
    float rimUnits = miss * 142.0 / max(-b0, 1.0);
    float3 toward = normalize(ro + rd * (-b0));
    v += 0.55 * exp(-rimUnits / 4.5) * (0.5 + 0.5 * dot(normalize(float2(toward.x, toward.y) + 0.0001), normalize(L.xy)));
  }
  // tides: la Luna sobre el horizonte (el mismo dibujo y tinte que la de la planetaria, con la luz de la
  // escena), fija en la pantalla y en el cielo de arriba, con la cámara de la órbita baja.
  if (tides > 0.0 && zoom > 0.0) {
    float3 md = normalize(float3(-29.0, -56.0, -142.0));
    md = spinY(float3(md.x, md.y * cp + md.z * sp, -md.y * sp + md.z * cp), yaw);
    float3 M = ro + md * 70.0;
    float Rm = 3.0;
    float tm = hitSphere(ro, rd, M, Rm);
    if (tm > 0.0 && (tg < 0.0 || tm < tg)) {
      float3 Nm = spinY((ro + rd * tm - M) / Rm, -yaw);
      float ml = smoothstep(-0.2, 0.9, dot(Nm, L));
      float m = vnoise(Nm.xy * 2.3 + 4.0);
      float mk = tides * zoom;
      v = mix(v, 0.1 + 0.78 * ml * (0.62 + 0.55 * smoothstep(0.35, 0.6, m)), mk);
      tint = mix(tint, 0.0, mk);
      addTint(mk, float3(0.72, 0.74, 0.82));
    }
  }
  return v;
}

// El fondo de la escena id en la celda de mundo cell0 (puede tener fracción); px es el píxel deep.
// Los rasgos y los ×2 son los de la escena actual o, si id es la de la que viene, los de antes.
float deepValue(float id, float f, float2 cell0, float2 px) {
  tint = 0.0;
  tcol = float3(-1.0);
  ptint = 0.0;
  float2 cell = cell0;
  if (crunchA.x > 0.0 || crunchA.y > 0.0) cell = crunchWarp(cell0);
  float ring = fxA.z > 0.0 ? coolingRing(cell0) : 0.0;
  bool current = abs(id - scene) < 0.5;
  float4 feat = current ? featA : featB;
  float4 boost = current ? boostA : boostB;
  float4 bp = current ? boostP : float4(0.0);
  float v;
  // Las mejoras con identidad son solo de la escena de las capas.
  bool own = abs(id - layerB.x) < 0.5;
  float4 ident = own ? idA : float4(0.0);
  float4 mech = current ? mechA : mechB;
  float2 q0 = (cell + 0.5 - center) * (108.0 / width);
  if (id < 3.5) {
    v = galactic(q0, px, feat, boost, bp, current ? deepA.w : 1.0, ident, own ? idB.z : 0.0);
  } else if (id < 4.5) {
    v = solar(q0, px, feat, boost, bp, current ? deepA.w : 1.0, ident, mech.y, own ? idB.x : 0.0);
  } else if (id < 5.5) {
    v = planet(q0, px, feat, boost, bp, current ? deepA.w : 1.0, ident, mech.z,
      current ? deepB.z : 0.0, deepB.w, own ? idB.w : 0.0, own ? idB.x : 0.0);
  } else {
    v = earth(q0, px, feat, boost, bp, current ? deepA.w : 1.0, ident, mech.w, own ? idB.z : 0.0,
      own ? idB.x : 0.0);
  }
  v = v * (1.0 - crunch * 0.6) + heat * 0.12 + glow + ident.w;
  if (abs(id - layerB.x) < 0.5) {
    v += (kiloLight(cell + 0.5, pulseA) + kiloLight(cell + 0.5, pulseB)) * (1.0 - crunch);
  }
  float phenDark = 1.0;
  float phenGlow = 0.0;
  for (int i = 0; i < ${PHEN_LANES}; ++i) {
    float4 a = phenA[i];
    float4 b = phenB[i];
    if ((a.z > 0.0 || a.w > 0.0) && abs(id - b.x) < 0.5) {
      phenDark *= phenShade(cell + 0.5, a, b);
      phenGlow += phenLight(cell + 0.5, a, b);
      // El cometa es celeste y el meteorito verdoso, como los bólidos: la cola y la cabeza.
      if (a.z > 0.0 && b.y > 3.5 && b.y < 5.5) {
        float3 c = cometParts(cell + 0.5, a, b, phenRadius(b));
        float amount = a.z * min(1.0, 2.2 * c.y + 1.5 * c.z);
        if (amount > ptint) {
          ptint = amount;
          pcol = b.y > 4.5 ? float3(0.48, 0.92, 0.55) : float3(0.45, 0.78, 0.95);
        }
      }
      // La tormenta es violeta: la nube y su luz.
      if (a.z > 0.0 && b.y > 5.5) {
        float3 s = stormParts(cell + 0.5, a, b, phenRadius(b));
        float amount = a.z * max(s.x * 0.95, s.y * 0.8);
        if (amount > ptint) {
          ptint = amount;
          pcol = float3(0.8, 0.66, 1.0);
        }
      }
    }
  }
  v *= phenDark;
  v += phenGlow * (1.0 - crunch);
  float sun = fxB.w > 0.0 ? fxB.w * max(0.0, 0.5 - length(cell + 0.5 - fxB.yz) / width * 1.7) : 0.0;
  v = v * (1.0 - fxA.w) + fxA.x + ring + sun;
  if (crunchA.w > 0.0) v += crunchCore(cell0 + 0.5);
  if (diskA.x > 0.0) v *= 1.0 - 0.4 * diskA.x * min(1.0, length(cell + 0.5 - center) / width * 1.6);
  if (diskA.x > 0.0 || diskA.y > 0.0 || diskA.w > 0.0) v += diskLight(cell + 0.5);
  return clamp(v, 0.0, 0.999);
}

// La rampa de un tinte según el nivel del tramado: blanqueado arriba, el color en el medio, oscuro abajo.
float3 tintRamp(float3 c, float level) {
  return level > 4.5 ? mix(c, float3(1.0), 0.75) : (level > 2.5 ? c : c * 0.55);
}

half4 main(float2 coord) {
  float2 px = floor(coord);
  float threshold = bayer2(0.5 * px) * 0.25 + bayer2(px) + 0.03125;
  bool old = dissolve < 1.0 && threshold >= dissolve;
  // Disolución entre programas: la escena vieja ya está dibujada debajo con el suyo.
  if (old && fromScene < ${CLEAR_OLD_SCENE + 0.5}) return half4(0.0);
  // La celda de mundo de este píxel (con el temblor del crunch, en celdas de mundo).
  float2 cell = (px + 0.5) * deepA.x - 0.5 - bangB;
  float v = old ? deepValue(fromScene, fromFog, cell, px) : deepValue(scene, fog, cell, px);
  float scaled = v * 5.99;
  float level = floor(scaled);
  if (fract(scaled) > threshold) level += 1.0;
  level = min(level, 5.0);
  // "ocean": mientras la Tierra todavía es el globo de lava, la paleta de la planetaria (en
  // fromPalette) le cede el lugar a la del mar, celda por celda.
  bool lava = old || (scene > 5.5 && deepA.w < 1.0 && smoothstep(0.2, 0.6, deepA.w) <= threshold);
  float3 color = lava ? fromPalette[0] : palette[0];
  for (int i = 1; i < 6; ++i) {
    if (float(i) <= level) color = lava ? fromPalette[i] : palette[i];
  }
  // Las cunas rosas de los brazos (nunca sobre un fenómeno).
  // El tinte de las mejoras y los rasgos (nunca sobre un fenómeno): el rosa de las cunas de los brazos
  // o la rampa de su color.
  if (tint > threshold && tint * clearOfPhenomena(cell + 0.5) > threshold) {
    if (tcol.x < 0.0) color = level > 3.5 ? float3(1.0, 0.66, 0.78) : float3(0.82, 0.28, 0.52);
    else color = tintRamp(tcol, level);
  }
  // El color propio del fenómeno, encima de todo.
  if (ptint > threshold) color = tintRamp(pcol, level);
  if (crunchA.z > 0.0) {
    color = mix(color, float3(1.0, 0.28, 0.14) * (0.2 + 0.8 * level / 5.0), crunchA.z * 0.45);
  }
  return half4(half3(color), 1.0);
}
`;
