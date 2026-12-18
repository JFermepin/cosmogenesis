import { SKSL_COMMON, SKSL_UNIFORMS } from './scene-common';
import { CLEAR_OLD_SCENE, LAYER_TIME_PERIOD, PHEN_LANES } from './scene-uniforms';

/** Radianes por segundo de un ciclo por período del reloj de las capas (ver `tw`). */
export const DEEP_TURN = (2 * Math.PI) / LAYER_TIME_PERIOD;

/**
 * El programa de las eras nuevas (galáctica, solar, planetaria, Tierra viva): los mismos uniformes que
 * `COSMOS_SKSL` más el bloque deep (`DEEP_UNIFORM_ORDER`). Dibuja en su propia superficie, con el píxel
 * de la calidad gráfica: `deepA.x` convierte el píxel de la superficie a celdas de mundo (las de 4 dp
 * en que el renderer escribe todas las posiciones).
 *
 * Todo lo que se mueve usa `tw(m)`: m vueltas enteras por período del reloj (`deepA.y`, que da la
 * vuelta cada `LAYER_TIME_PERIOD` s), así la vuelta no salta.
 *
 * Escenas: 3 la gran galaxia (`galactic`); las eras que todavía no tienen la suya dibujan la interina
 * (la nebulosa tenue con un núcleo, el aspecto de la vieja escena 3).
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

// Ruido de valor con el hash de la app (el de la maqueta con sin pierde precisión en el celular).
float vnoise(float2 p) {
  float2 i = floor(p);
  float2 f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + float2(1.0, 0.0)), f.x),
    mix(hash21(i + float2(0.0, 1.0)), hash21(i + float2(1.0, 1.0)), f.x), f.y);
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

// Tinte de la escena (cunas rosas de los brazos): lo lee main.
float tint = 0.0;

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

// Escena interina de las eras que todavía no tienen la suya: la nebulosa tenue con un núcleo.
float interimField(float2 cell) {
  float r = length(cell + 0.5 - center) / width;
  return nebula(cell, phase) * 0.45 + max(0.0, 0.5 - r * 2.2);
}

// El fondo de la escena id en la celda de mundo cell0 (puede tener fracción); px es el píxel deep.
// Los rasgos y los ×2 son los de la escena actual o, si id es la de la que viene, los de antes.
float deepValue(float id, float f, float2 cell0, float2 px) {
  tint = 0.0;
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
  if (id < 3.5) {
    v = galactic((cell + 0.5 - center) * (108.0 / width), px, feat, boost, bp, deepA.w, ident,
      own ? idB.z : 0.0);
  } else {
    v = interimField(cell);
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
  float3 color = old ? fromPalette[0] : palette[0];
  for (int i = 1; i < 6; ++i) {
    if (float(i) <= level) color = old ? fromPalette[i] : palette[i];
  }
  // Las cunas rosas de los brazos (nunca sobre un fenómeno).
  if (tint > threshold && tint * clearOfPhenomena(cell + 0.5) > threshold) {
    color = level > 3.5 ? float3(1.0, 0.66, 0.78) : float3(0.82, 0.28, 0.52);
  }
  if (crunchA.z > 0.0) {
    color = mix(color, float3(1.0, 0.28, 0.14) * (0.2 + 0.8 * level / 5.0), crunchA.z * 0.45);
  }
  return half4(half3(color), 1.0);
}
`;
