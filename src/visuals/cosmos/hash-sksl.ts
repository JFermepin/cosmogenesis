/**
 * El hash y los ruidos de todos los shaders, con cuentas enteras exactas en float32.
 *
 * El de antes (`fract(sin(dot(p, k)) * 43758.5)`) amplifica el redondeo: el compilador de la GPU puede
 * calcular `hash(i + 1)` con otro orden de sumas que `hash(i)`, y el mismo vértice de la red daba
 * otro valor visto desde la celda vecina. El ruido saltaba en el borde: cortes rectos en el fondo. Acá
 * cada paso es un polinomio módulo un primo y ningún producto pasa de 2^21, así que cualquier orden da
 * lo mismo; el `+ 0.5` deja el `floor` lejos del borde aunque la división no sea exacta.
 *
 * Las entradas tienen que ser ENTERAS (celdas, índices, píxeles): para separar dos usos sobre la misma
 * celda, sumar un entero, nunca una fracción. La copia en JS de estas cuentas está en `hash-sksl.test.ts`.
 */
export const SKSL_HASH = `
// Resto centrado (-509..509) y permutación cúbica módulo 1019.
float hashWrap(float x) { return x - 1019.0 * floor(x / 1019.0 + 0.5); }
float hashCube(float x) { return hashWrap(hashWrap(x * x) * x); }
// 0..1 a partir de dos enteros, con un millón de valores distintos.
float hash21(float2 p) {
  float x = hashWrap(p.x);
  float a = hashCube(hashCube(x) + hashWrap(p.y));
  float b = hashCube(a + x);
  return (b + 509.0 + (a + 509.5) / 1019.0) / 1019.0;
}

// Los vértices de los ruidos: una permutación más barata, módulo 127 (la red se repite cada 127 celdas).
float2 latWrap(float2 x) { return x - 127.0 * floor(x / 127.0 + 0.5); }
float2 latPerm(float2 u) { return latWrap((u * 30.0 + 13.0) * u); }
float4 latPerm(float4 u) {
  u = (u * 30.0 + 13.0) * u;
  return u - 127.0 * floor(u / 127.0 + 0.5);
}

// Ruido de valor 2D, 0..1.
float vnoise(float2 p) {
  float2 i = floor(p);
  float2 f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  i = latWrap(i);
  float2 x = latPerm(float2(i.x, i.x + 1.0));
  float4 n = latPerm(float4(x, x) + float4(i.y, i.y, i.y + 1.0, i.y + 1.0));
  float2 m = mix(n.xz, n.yw, f.x);
  return (mix(m.x, m.y, f.y) + 63.5) / 127.0;
}

// Ruido de valor 3D, 0..1 (los 8 vértices de la red).
float vnoise3(float3 p) {
  float3 i = floor(p);
  float3 f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  i = float3(latWrap(i.xy), latWrap(i.zz).x);
  float2 z = latPerm(float2(i.z, i.z + 1.0));
  float4 x = latPerm(float4(z, z) + float4(i.x, i.x, i.x + 1.0, i.x + 1.0));
  float4 a = latPerm(x + i.y);
  float4 b = latPerm(x + i.y + 1.0);
  float4 y = mix(a, b, f.y);
  float2 m = mix(y.xy, y.zw, f.x);
  return (mix(m.x, m.y, f.z) + 63.5) / 127.0;
}
`;
