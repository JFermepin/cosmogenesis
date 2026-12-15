// 0 el gas se abre, 1 gas iluminado, 2 remanentes, 3 velos, 4 cumulos, 5 pilares; tide = brote activo (0..1)
uniform vec3 emb[24];
uniform float tide;
float pulse(float len) { return tr < 0.0 ? 0.0 : exp(-tr * len) * min(1.0, tr * 12.0); }
float halo(float2 p, float R) {
  float g = 0.0;
  for (int i = 0; i < 24; ++i) { float3 e = emb[i]; if (e.z > 0.0) { float2 d = p - e.xy; float q = R * e.z; g += exp(-dot(d, d) / (q * q)); } }
  return min(g, 1.2);
}
float remnants(float2 p) {
  float g = 0.0;
  for (int i = 0; i < 3; ++i) {
    float fi = float(i); float k = clk * 0.085 + fi / 3.0; float n = floor(k); float f = fract(k);
    float2 c = float2(width * (0.18 + 0.64 * hash21(float2(n, fi + 2.0))), 130.0 * (0.15 + 0.7 * hash21(float2(fi, n + 9.0))));
    float a = atan(p.y - c.y, p.x - c.x + 0.001); float s = hash21(float2(n, fi)) * 6.28;
    float R = 3.0 + 27.0 * sqrt(f);
    float lump = 0.16 * sin(a * 3.0 + s) + 0.1 * sin(a * 5.0 - s * 2.0) + 0.05 * sin(a * 11.0 + s * 3.0);
    float dist = length(p - c); float d = dist - R * (1.0 + lump);
    float knots = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(a * 8.0 + s + 1.5 * sin(a * 3.0 + s)), 2.0);
    float shell = exp(-d * d / (d > 0.0 ? 2.5 : 14.0)) * knots;
    g += pow(1.0 - f, 1.1) * shell * 0.85 + exp(-dist * dist / 14.0) * 1.3 * max(0.0, 1.0 - f * 14.0);
  }
  return g;
}
float veils(float2 p) {
  float2 q = p * 0.052 + float2(0.7 * sin(p.y * 0.035 + clk * 0.06), 0.7 * sin(p.x * 0.04 - clk * 0.05));
  float n1 = sin(q.x * 1.7 + q.y * 1.1 + 1.4 * sin(q.y * 1.3 - q.x * 0.6 + clk * 0.05));
  float n2 = sin(q.x * 3.1 - q.y * 2.3 + 1.2 * sin(q.x * 1.9 + q.y + clk * 0.07) + 2.0);
  float a = pow(1.0 - abs(n1), 5.0); float b = pow(1.0 - abs(n2), 6.0);
  return a * 0.8 + b * 0.45 * (0.4 + 0.6 * (0.5 + 0.5 * n1));
}
float sweep(float2 p) {
  float k = fract(clk * 0.11); float d = dot(p, float2(0.83, 0.55)) - k * 190.0 + 20.0 + 5.0 * sin(p.y * 0.06 + p.x * 0.02);
  return exp(-d * d / (d > 0.0 ? 12.0 : 260.0));
}
float cradle(float2 p) {
  float g = 0.0;
  for (int i = 0; i < 5; ++i) {
    float fi = float(i);
    float2 c = i == 0 ? float2(0.24, 0.2) : (i == 1 ? float2(0.78, 0.3) : (i == 2 ? float2(0.3, 0.55) : (i == 3 ? float2(0.72, 0.68) : float2(0.28, 0.85))));
    float2 d = p - c * float2(width, 130.0); g += exp(-dot(d, d) / 75.0) * (0.85 + 0.15 * sin(clk * 1.5 + fi * 2.0));
  }
  return g;
}
// Pilares: x = cuerpo oscuro, y = borde iluminado.
float2 pillars(float2 p) {
  float body = 0.0; float rim = 0.0;
  for (int i = 0; i < 3; ++i) {
    float fi = float(i);
    float cx = width * (i == 0 ? 0.2 : (i == 1 ? 0.44 : 0.8)); float top = 130.0 * (i == 0 ? 0.66 : (i == 1 ? 0.76 : 0.71));
    float h = p.y - top;
    float axis = cx + (130.0 - p.y) * (i == 1 ? 0.1 : -0.12) + 1.6 * sin(p.y * 0.09 + fi * 2.0);
    float w = 3.6 + 0.16 * max(h, 0.0) + 0.7 * sin(p.y * 0.33 + fi * 2.0);
    // Punta redondeada: distancia con signo a una columna que empieza en un semicirculo.
    float dy = min(h - w, 0.0);
    float x = length(float2(p.x - axis, dy)) - w;
    body = max(body, 1.0 - smoothstep(-1.4, 0.2, x));
    rim = max(rim, exp(-x * x / (x > 0.0 ? 5.0 : 1.2)) * (0.15 + exp(-max(0.0, h) / 13.0)));
  }
  return float2(body, rim);
}
float upLight(float2 cell, float v) {
  float2 p = cell + 0.5; float r = length(p - center) / width;
  if (up[0] > 0.0) {
    float h = halo(p, 13.0) * up[0]; float open = smoothstep(0.3, 0.75, h);
    v *= 1.0 - 0.9 * open; v += 0.16 * exp(-pow((h - 0.3) / 0.14, 2.0)) * up[0];
    if (open > 0.6 && hash21(cell + 3.0) > 0.975) v = 0.4 + 0.4 * sin(clk * 2.0 + hash21(cell) * 40.0);
    v += pulse(2.4) * 0.3;
  }
  if (up[1] > 0.0) { v += halo(p, 10.5) * up[1] * (0.14 + 0.12 * v) + pulse(2.4) * 0.3; }
  if (up[2] > 0.0) v = v * (1.0 - 0.15 * up[2]) + up[2] * remnants(p) + pulse(2.4) * 0.35;
  if (up[3] > 0.0) { float w = veils(p); v = mix(v, v * 0.5 + w * (0.42 + 0.45 * sweep(p)), up[3]) + pulse(2.4) * 0.3; }
  float live = tide * max(up[4], up[5]);
  if (live > 0.0) v = v * (1.0 + 0.22 * live) + 0.05 * live;
  if (up[4] > 0.0) v += up[4] * cradle(p) * (0.16 + 0.4 * tide) + pulse(2.4) * 0.3;
  if (up[5] > 0.0) { float2 q = pillars(p); v = mix(v, 0.05, up[5] * q.x * 0.93) + up[5] * q.y * (0.5 + 0.6 * tide) + pulse(2.4) * 0.3; }
  return v;
}
float clearOf(float2 p) {
  float k = 1.0;
  for (int i = 0; i < 8; ++i) { if (phenA[i].z > 0.0) k *= phenShade(p, phenA[i], phenB[i]); }
  return smoothstep(0.55, 0.95, k);
}
float3 upTint(float3 color, float level, float2 cell) {
  if (up[1] > 0.0) {
    float2 p = cell + 0.5; float th = bayer2(0.5 * cell) * 0.25 + bayer2(cell) + 0.03125;
    if (clearOf(p) * up[1] * halo(p, 10.5) * 1.25 > th)
      color = level < 0.5 ? color : (level < 1.5 ? float3(0.05, 0.2, 0.32) : (level < 2.5 ? float3(0.08, 0.38, 0.48) : (level < 3.5 ? float3(0.14, 0.62, 0.64) : float3(0.45, 0.93, 0.86))));
  }
  return color;
}
